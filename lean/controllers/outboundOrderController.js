// ===================================================================
// 文件名：outboundOrderController.js
// 作用：处理出货单（OutboundOrder）的业务逻辑
//       记录从仓库发出的配件或机器，可关联维修工单或销售工单
//       CRUD 操作为管理员权限；查询类接口所有登录用户可访问
// ===================================================================

// 导入相关模型
const { OutboundOrder, Item, MachineSn } = require("../models");
// 导入 Sequelize 操作符
const { Op } = require("sequelize");

// ===================================================================
// 获取出货单列表（分页 + 可选搜索）
// 对应路由：GET /api/outbound-orders?page=1&pageSize=20&search=xxx
// ===================================================================
exports.list = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const search = req.query.search || "";

    const offset = (page - 1) * pageSize;

    const where = {};
    if (search) {
      where[Op.or] = [{ order_no: { [Op.like]: `%${search}%` } }];
    }

    const { count, rows } = await OutboundOrder.findAndCountAll({
      where,
      offset,
      limit: pageSize,
      include: [
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "model"],
        },
        {
          model: MachineSn,
          as: "sn",
          attributes: ["id", "sn", "current_status"],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    res.json({
      outbound_orders: rows,
      total: count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("获取出货单列表失败:", error);
    res.status(500).json({ message: "获取出货单列表失败" });
  }
};

// ===================================================================
// 获取单个出货单详情
// 对应路由：GET /api/outbound-orders/:id
// ===================================================================
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;

    const outboundOrder = await OutboundOrder.findByPk(id, {
      include: [
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "model", "category_path"],
        },
        {
          model: MachineSn,
          as: "sn",
          attributes: ["id", "sn", "current_status"],
        },
      ],
    });

    if (!outboundOrder) {
      return res.status(404).json({ message: "出货单不存在" });
    }

    res.json({ outbound_order: outboundOrder });
  } catch (error) {
    console.error("获取出货单详情失败:", error);
    res.status(500).json({ message: "获取出货单详情失败" });
  }
};

// ===================================================================
// 创建出货单（仅管理员）
// 请求体：{ item_id, sn_id, quantity, tracking_out, parent_order_type, parent_order_id }
// 对应路由：POST /api/admin/outbound-orders
// ===================================================================
exports.create = async (req, res) => {
  try {
    const {
      item_id,
      sn_id,
      quantity,
      tracking_out,
      parent_order_type,
      parent_order_id,
    } = req.body;

    // 校验必填字段
    if (!item_id) {
      return res.status(400).json({ message: "出货商品型号为必填项" });
    }

    // 生成出货单号：CH + 时间戳
    const now = new Date();
    const orderNo = `CH${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}${String(now.getMilliseconds()).padStart(3, "0")}`;

    const newOrder = await OutboundOrder.create({
      order_no: orderNo,
      item_id,
      sn_id: sn_id || null,
      quantity: quantity || 1,
      tracking_out: tracking_out || null,
      parent_order_type: parent_order_type || null,
      parent_order_id: parent_order_id || null,
      created_by: req.user.uuid,
      shipped_at: new Date(), // 创建时默认记录发货时间
    });

    res.status(201).json({
      message: "出货单创建成功",
      outbound_order: newOrder,
    });
  } catch (error) {
    console.error("创建出货单失败:", error);
    res.status(500).json({ message: "创建出货单失败" });
  }
};

// ===================================================================
// 更新出货单（仅管理员）
// 对应路由：PUT /api/admin/outbound-orders/:id
// ===================================================================
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { sn_id, quantity, tracking_out, shipped_at } = req.body;

    const order = await OutboundOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "出货单不存在" });
    }

    const updateData = {};
    if (sn_id !== undefined) updateData.sn_id = sn_id;
    if (quantity !== undefined) updateData.quantity = quantity;
    if (tracking_out !== undefined) updateData.tracking_out = tracking_out;
    if (shipped_at !== undefined) updateData.shipped_at = shipped_at;

    await order.update(updateData);

    res.json({
      message: "出货单更新成功",
      outbound_order: await OutboundOrder.findByPk(id, {
        include: [
          { model: Item, as: "item" },
          { model: MachineSn, as: "sn" },
        ],
      }),
    });
  } catch (error) {
    console.error("更新出货单失败:", error);
    res.status(500).json({ message: "更新出货单失败" });
  }
};

// ===================================================================
// 删除出货单（仅管理员）
// 对应路由：DELETE /api/admin/outbound-orders/:id
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await OutboundOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "出货单不存在" });
    }

    await order.destroy();

    res.json({ message: "出货单已删除" });
  } catch (error) {
    console.error("删除出货单失败:", error);
    res.status(500).json({ message: "删除出货单失败" });
  }
};
