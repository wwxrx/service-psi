// ===================================================================
// 文件名：salesOrderController.js
// 作用：处理销售工单（SalesOrder）的业务逻辑
//       记录向客户出售商品（机器/配件），可关联上游工单
//       CRUD 操作为管理员权限；查询类接口所有登录用户可访问
// ===================================================================

// 导入相关模型
const { SalesOrder, Customer, Item } = require("../models");
// 导入 Sequelize 操作符
const { Op } = require("sequelize");

// ===================================================================
// 获取销售工单列表（分页 + 可选搜索 + 按客户筛选）
// 对应路由：GET /api/sales-orders?page=1&pageSize=20&search=xxx&customer_id=xxx
// ===================================================================
exports.list = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const search = req.query.search || "";
    const customerId = req.query.customer_id || "";

    const offset = (page - 1) * pageSize;

    const where = {};
    if (search) {
      where[Op.or] = [{ order_no: { [Op.like]: `%${search}%` } }];
    }
    if (customerId) {
      where.customer_id = parseInt(customerId);
    }

    const { count, rows } = await SalesOrder.findAndCountAll({
      where,
      offset,
      limit: pageSize,
      include: [
        {
          model: Customer,
          as: "customer",
          attributes: ["id", "name", "phone", "type"],
        },
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "category_path", "model"],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    res.json({
      sales_orders: rows,
      total: count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("获取销售单列表失败:", error);
    res.status(500).json({ message: "获取销售单列表失败" });
  }
};

// ===================================================================
// 获取单个销售工单详情
// 对应路由：GET /api/sales-orders/:id
// ===================================================================
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;

    const salesOrder = await SalesOrder.findByPk(id, {
      include: [
        {
          model: Customer,
          as: "customer",
          attributes: ["id", "name", "phone", "type", "address"],
        },
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "category_path", "model"],
        },
      ],
    });

    if (!salesOrder) {
      return res.status(404).json({ message: "销售工单不存在" });
    }

    res.json({ sales_order: salesOrder });
  } catch (error) {
    console.error("获取销售单详情失败:", error);
    res.status(500).json({ message: "获取销售单详情失败" });
  }
};

// ===================================================================
// 创建销售工单（仅管理员）
// 请求体：{ customer_id, item_id, quantity, unit_price, total_price, parent_order_type, parent_order_id }
// 对应路由：POST /api/admin/sales-orders
// ===================================================================
exports.create = async (req, res) => {
  try {
    const {
      customer_id,
      item_id,
      quantity,
      unit_price,
      total_price,
      parent_order_type,
      parent_order_id,
    } = req.body;

    // 校验必填字段
    if (!customer_id) {
      return res.status(400).json({ message: "客户为必填项" });
    }

    // 生成销售单号：XS + 时间戳
    const now = new Date();
    const orderNo = `XS${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}${String(now.getMilliseconds()).padStart(3, "0")}`;

    const newOrder = await SalesOrder.create({
      order_no: orderNo,
      customer_id,
      item_id: item_id || null,
      quantity: quantity || 1,
      unit_price: unit_price || null,
      total_price: total_price || null,
      parent_order_type: parent_order_type || null,
      parent_order_id: parent_order_id || null,
      created_by: req.user.uuid,
    });

    res.status(201).json({
      message: "销售工单创建成功",
      sales_order: newOrder,
    });
  } catch (error) {
    console.error("创建销售工单失败:", error);
    res.status(500).json({ message: "创建销售工单失败" });
  }
};

// ===================================================================
// 更新销售工单（仅管理员）
// 对应路由：PUT /api/admin/sales-orders/:id
// ===================================================================
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      item_id,
      quantity,
      unit_price,
      total_price,
      tracking_out,
      is_paid,
      shipped_at,
    } = req.body;

    const order = await SalesOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "销售工单不存在" });
    }

    const updateData = {};
    if (item_id !== undefined) updateData.item_id = item_id;
    if (quantity !== undefined) updateData.quantity = quantity;
    if (unit_price !== undefined) updateData.unit_price = unit_price;
    if (total_price !== undefined) updateData.total_price = total_price;
    if (tracking_out !== undefined) updateData.tracking_out = tracking_out;
    if (is_paid !== undefined) updateData.is_paid = is_paid;
    if (shipped_at !== undefined) updateData.shipped_at = shipped_at;

    await order.update(updateData);

    res.json({
      message: "销售工单更新成功",
      sales_order: await SalesOrder.findByPk(id, {
        include: [
          { model: Customer, as: "customer" },
          { model: Item, as: "item" },
        ],
      }),
    });
  } catch (error) {
    console.error("更新销售工单失败:", error);
    res.status(500).json({ message: "更新销售工单失败" });
  }
};

// ===================================================================
// 删除销售工单（仅管理员）
// 对应路由：DELETE /api/admin/sales-orders/:id
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await SalesOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "销售工单不存在" });
    }

    await order.destroy();

    res.json({ message: "销售工单已删除" });
  } catch (error) {
    console.error("删除销售工单失败:", error);
    res.status(500).json({ message: "删除销售工单失败" });
  }
};
