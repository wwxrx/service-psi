// ===================================================================
// 文件名：purchaseOrderController.js
// 作用：处理进货工单（PurchaseOrder）的业务逻辑
//       记录配件/机器的采购入库，可关联上游工单（如维修驱动的订货）
//       支持进货状态流转：pending（待处理）→ ordered（已订购）→ received（已到货）
// ===================================================================

// 导入相关模型
const { PurchaseOrder, Item } = require("../models");
// 导入 Sequelize 操作符
const { Op } = require("sequelize");

// ===================================================================
// 获取进货工单列表（分页 + 可选搜索 + 按状态筛选）
// 对应路由：GET /api/purchase-orders?page=1&pageSize=20&search=xxx&status=xxx
// ===================================================================
exports.list = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const search = req.query.search || "";
    const status = req.query.status || "";

    const offset = (page - 1) * pageSize;

    const where = {};
    if (search) {
      where[Op.or] = [{ order_no: { [Op.like]: `%${search}%` } }];
    }
    if (status) {
      where.status = status;
    }

    const { count, rows } = await PurchaseOrder.findAndCountAll({
      where,
      offset,
      limit: pageSize,
      include: [
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "category_path"],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    res.json({
      purchase_orders: rows,
      total: count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("获取进货单列表失败:", error);
    res.status(500).json({ message: "获取进货单列表失败" });
  }
};

// ===================================================================
// 获取单个进货工单详情
// 对应路由：GET /api/purchase-orders/:id
// ===================================================================
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;

    const purchaseOrder = await PurchaseOrder.findByPk(id, {
      include: [
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "category_path", "model"],
        },
      ],
    });

    if (!purchaseOrder) {
      return res.status(404).json({ message: "进货工单不存在" });
    }

    res.json({ purchase_order: purchaseOrder });
  } catch (error) {
    console.error("获取进货单详情失败:", error);
    res.status(500).json({ message: "获取进货单详情失败" });
  }
};

// ===================================================================
// 创建进货工单（仅管理员）
// 请求体：{ item_id, quantity, supplier, parent_order_type, parent_order_id }
// 对应路由：POST /api/admin/purchase-orders
// ===================================================================
exports.create = async (req, res) => {
  try {
    const { item_id, quantity, supplier, parent_order_type, parent_order_id } =
      req.body;

    // 校验必填字段
    if (!item_id) {
      return res.status(400).json({ message: "进货商品型号为必填项" });
    }

    // 检查商品型号是否存在
    const item = await Item.findByPk(item_id);
    if (!item) {
      return res.status(400).json({ message: "关联的商品型号不存在" });
    }

    // 生成进货单号：CG + 时间戳
    const now = new Date();
    const orderNo = `CG${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}${String(now.getMilliseconds()).padStart(3, "0")}`;

    const newOrder = await PurchaseOrder.create({
      order_no: orderNo,
      item_id,
      quantity: quantity || 1,
      supplier: supplier || null,
      status: "pending",
      parent_order_type: parent_order_type || null,
      parent_order_id: parent_order_id || null,
      created_by: req.user.uuid,
    });

    res.status(201).json({
      message: "进货工单创建成功",
      purchase_order: newOrder,
    });
  } catch (error) {
    console.error("创建进货工单失败:", error);
    res.status(500).json({ message: "创建进货工单失败" });
  }
};

// ===================================================================
// 更新进货工单（仅管理员）
// 对应路由：PUT /api/admin/purchase-orders/:id
// ===================================================================
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, supplier, status } = req.body;

    const order = await PurchaseOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "进货工单不存在" });
    }

    const updateData = {};
    if (quantity !== undefined) updateData.quantity = quantity;
    if (supplier !== undefined) updateData.supplier = supplier;
    if (status !== undefined) {
      updateData.status = status;
      // 如果状态变为 "received"（已到货），记录到货时间
      if (status === "received") {
        updateData.received_at = new Date();
      }
    }

    await order.update(updateData);

    res.json({
      message: "进货工单更新成功",
      purchase_order: await PurchaseOrder.findByPk(id, {
        include: [{ model: Item, as: "item" }],
      }),
    });
  } catch (error) {
    console.error("更新进货工单失败:", error);
    res.status(500).json({ message: "更新进货工单失败" });
  }
};

// ===================================================================
// 删除进货工单（仅管理员）
// 对应路由：DELETE /api/admin/purchase-orders/:id
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await PurchaseOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "进货工单不存在" });
    }

    await order.destroy();

    res.json({ message: "进货工单已删除" });
  } catch (error) {
    console.error("删除进货工单失败:", error);
    res.status(500).json({ message: "删除进货工单失败" });
  }
};

// ===================================================================
// 确认到货（仅管理员）— 快捷操作，将状态设为 received 并记录到货时间
// 对应路由：PUT /api/admin/purchase-orders/:id/receive
// ===================================================================
exports.receive = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await PurchaseOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "进货工单不存在" });
    }

    if (order.status === "received") {
      return res.status(400).json({ message: "该进货单已确认到货" });
    }

    await order.update({
      status: "received",
      received_at: new Date(),
    });

    res.json({
      message: "已确认到货",
      purchase_order: order,
    });
  } catch (error) {
    console.error("确认到货失败:", error);
    res.status(500).json({ message: "确认到货失败" });
  }
};
