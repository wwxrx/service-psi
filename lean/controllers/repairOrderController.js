// ===================================================================
// 文件名：repairOrderController.js
// 作用：处理售后维修工单（RepairOrder）的业务逻辑
//       维修工单包含完整的生命周期管理：建单 → 检测 → 客户确认 → 维修 → 发货 → 闭单
//       支持多种维修路径（直接维修/返厂/订货维修/现有配件维修）
//       CRUD 操作为管理员权限；查询类接口所有登录用户可访问
// ===================================================================

// 导入相关模型
const {
  RepairOrder,
  Customer,
  RepairStep,
  ReturnFactoryRecord,
} = require("../models");
// 导入 Sequelize 操作符
const { Op } = require("sequelize");

// ===================================================================
// 获取维修工单列表（分页 + 可选搜索 + 按状态/客户筛选）
// 对应路由：GET /api/repair-orders?page=1&pageSize=20&search=xxx&status=xxx
// ===================================================================
exports.list = async (req, res) => {
  try {
    // 分页参数
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const search = req.query.search || "";
    const status = req.query.status || ""; // 按状态筛选
    const customerId = req.query.customer_id || ""; // 按客户筛选

    const offset = (page - 1) * pageSize;

    // 构建查询条件
    const where = {};
    if (search) {
      where[Op.or] = [
        { order_no: { [Op.like]: `%${search}%` } },
        { machine_sn: { [Op.like]: `%${search}%` } },
        { machine_model: { [Op.like]: `%${search}%` } },
      ];
    }
    if (status) {
      where.status = status;
    }
    if (customerId) {
      where.customer_id = parseInt(customerId);
    }

    // 执行分页查询（同时加载关联的客户信息）
    const { count, rows } = await RepairOrder.findAndCountAll({
      where,
      offset,
      limit: pageSize,
      include: [
        {
          model: Customer,
          as: "customer",
          attributes: ["id", "name", "phone", "type"],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    res.json({
      repair_orders: rows,
      total: count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("获取维修工单列表失败:", error);
    res.status(500).json({ message: "获取维修工单列表失败" });
  }
};

// ===================================================================
// 获取单个维修工单详情（包含客户信息、维修步骤、返厂记录）
// 对应路由：GET /api/repair-orders/:id
// ===================================================================
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;

    const repairOrder = await RepairOrder.findByPk(id, {
      include: [
        {
          model: Customer,
          as: "customer",
          attributes: ["id", "name", "phone", "type", "address"],
        },
        {
          model: RepairStep,
          as: "steps",
          order: [["created_at", "ASC"]], // 按时间正序排列
        },
        {
          model: ReturnFactoryRecord,
          as: "return_factory_record",
        },
      ],
    });

    if (!repairOrder) {
      return res.status(404).json({ message: "维修工单不存在" });
    }

    res.json({ repair_order: repairOrder });
  } catch (error) {
    console.error("获取维修工单详情失败:", error);
    res.status(500).json({ message: "获取维修工单详情失败" });
  }
};

// ===================================================================
// 创建维修工单（仅管理员）
// 请求体：{ customer_id, machine_model, machine_sn, problem_description, warranty_type, assigned_to }
// 对应路由：POST /api/admin/repair-orders
// ===================================================================
exports.create = async (req, res) => {
  try {
    const {
      customer_id,
      machine_model,
      machine_sn,
      problem_description,
      warranty_type,
      assigned_to,
    } = req.body;

    // 校验必填字段
    if (!machine_model) {
      return res.status(400).json({ message: "机器型号为必填项" });
    }

    // 生成工单编号：RX + 年月日时分秒毫秒（唯一性保障）
    const now = new Date();
    const orderNo = `RX${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}${String(now.getMilliseconds()).padStart(3, "0")}`;

    // 创建工单
    const newOrder = await RepairOrder.create({
      order_no: orderNo,
      status: "created", // 初始状态：已建单
      warranty_type: warranty_type || "unknown",
      customer_id: customer_id || null,
      machine_model,
      machine_sn: machine_sn || null,
      problem_description: problem_description || null,
      created_by: req.user.uuid, // 从 JWT 中获取当前用户
    });

    // 记录建单步骤
    await RepairStep.create({
      repair_order_id: newOrder.id,
      step_name: "创建工单",
      operator_id: req.user.uuid,
      action: "create",
      comment: "工单已创建",
    });

    res.status(201).json({
      message: "维修工单创建成功",
      repair_order: newOrder,
    });
  } catch (error) {
    console.error("创建维修工单失败:", error);
    res.status(500).json({ message: "创建维修工单失败" });
  }
};

// ===================================================================
// 更新维修工单信息（仅管理员）
// 对应路由：PUT /api/admin/repair-orders/:id
// ===================================================================
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      warranty_type,
      repair_path,
      machine_model,
      machine_sn,
      problem_description,
      check_result,
      repair_note,
      quoted_price,
      final_price,
      is_paid,
      tracking_out,
      factory_platform_done,
      assigned_to,
    } = req.body;

    // 查找工单
    const order = await RepairOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "维修工单不存在" });
    }

    // 准备更新字段
    const updateData = {};
    if (status !== undefined) updateData.status = status;
    if (warranty_type !== undefined) updateData.warranty_type = warranty_type;
    if (repair_path !== undefined) updateData.repair_path = repair_path;
    if (machine_model !== undefined) updateData.machine_model = machine_model;
    if (machine_sn !== undefined) updateData.machine_sn = machine_sn;
    if (problem_description !== undefined)
      updateData.problem_description = problem_description;
    if (check_result !== undefined) updateData.check_result = check_result;
    if (repair_note !== undefined) updateData.repair_note = repair_note;
    if (quoted_price !== undefined) updateData.quoted_price = quoted_price;
    if (final_price !== undefined) updateData.final_price = final_price;
    if (is_paid !== undefined) updateData.is_paid = is_paid;
    if (tracking_out !== undefined) updateData.tracking_out = tracking_out;
    if (factory_platform_done !== undefined)
      updateData.factory_platform_done = factory_platform_done;
    if (assigned_to !== undefined) updateData.assigned_to = assigned_to;
    // 如果状态变为 "closed"，记录闭单时间
    if (status === "closed") {
      updateData.closed_at = new Date();
    }

    // 执行更新
    await order.update(updateData);

    // 如果提供了新状态，同时记录步骤
    if (status) {
      await RepairStep.create({
        repair_order_id: order.id,
        step_name: `状态变更: ${status}`,
        operator_id: req.user.uuid,
        action: "update_status",
        comment: `工单状态变更为 ${status}`,
      });
    }

    res.json({
      message: "维修工单更新成功",
      repair_order: await RepairOrder.findByPk(id, {
        include: [{ model: Customer, as: "customer" }],
      }),
    });
  } catch (error) {
    console.error("更新维修工单失败:", error);
    res.status(500).json({ message: "更新维修工单失败" });
  }
};

// ===================================================================
// 删除维修工单（仅管理员）
// 对应路由：DELETE /api/admin/repair-orders/:id
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await RepairOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "维修工单不存在" });
    }

    await order.destroy();

    res.json({ message: "维修工单已删除" });
  } catch (error) {
    console.error("删除维修工单失败:", error);
    res.status(500).json({ message: "删除维修工单失败" });
  }
};

// ===================================================================
// 获取维修工单的步骤记录
// 对应路由：GET /api/repair-orders/:id/steps
// ===================================================================
exports.getSteps = async (req, res) => {
  try {
    const { id } = req.params;

    const steps = await RepairStep.findAll({
      where: { repair_order_id: id },
      order: [["created_at", "ASC"]],
    });

    res.json({ steps });
  } catch (error) {
    console.error("获取工单步骤失败:", error);
    res.status(500).json({ message: "获取工单步骤失败" });
  }
};

// ===================================================================
// 添加维修工单的步骤记录（仅管理员）
// 请求体：{ step_name, action, comment }
// 对应路由：POST /api/admin/repair-orders/:id/steps
// ===================================================================
exports.addStep = async (req, res) => {
  try {
    const { id } = req.params;
    const { step_name, action, comment } = req.body;

    // 校验必填字段
    if (!step_name || !action) {
      return res.status(400).json({ message: "步骤名称和动作为必填项" });
    }

    // 检查工单是否存在
    const order = await RepairOrder.findByPk(id);
    if (!order) {
      return res.status(404).json({ message: "维修工单不存在" });
    }

    // 创建步骤记录
    const step = await RepairStep.create({
      repair_order_id: parseInt(id),
      step_name,
      operator_id: req.user.uuid,
      action,
      comment: comment || null,
    });

    res.status(201).json({
      message: "步骤记录添加成功",
      step,
    });
  } catch (error) {
    console.error("添加步骤记录失败:", error);
    res.status(500).json({ message: "添加步骤记录失败" });
  }
};
