// ===================================================================
// 文件名：customerController.js
// 作用：处理客户（Customer）管理相关的业务逻辑
//       客户类型分为经销商（dealer）和普通客户（normal）
//       CRUD 操作为管理员权限；查询类接口所有登录用户可访问
// ===================================================================

// 导入 Customer 模型
const { Customer } = require("../models");
// 导入 Sequelize 操作符
const { Op } = require("sequelize");

// ===================================================================
// 获取客户列表（分页 + 可选搜索 + 按类型筛选）
// 对应路由：GET /api/customers?page=1&pageSize=20&search=xxx&type=xxx
// ===================================================================
exports.list = async (req, res) => {
  try {
    // 分页参数
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const search = req.query.search || "";
    const type = req.query.type || ""; // 客户类型筛选

    const offset = (page - 1) * pageSize;

    // 构建查询条件
    const where = {};
    if (search) {
      // 按客户名称或手机号模糊搜索
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } },
      ];
    }
    if (type) {
      where.type = type; // 按类型筛选
    }

    // 执行分页查询
    const { count, rows } = await Customer.findAndCountAll({
      where,
      offset,
      limit: pageSize,
      attributes: { exclude: ["password_hash"] }, // 不返回密码密文
      order: [["created_at", "DESC"]],
    });

    res.json({
      customers: rows,
      total: count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("获取客户列表失败:", error);
    res.status(500).json({ message: "获取客户列表失败" });
  }
};

// ===================================================================
// 获取单个客户详情
// 对应路由：GET /api/customers/:id
// ===================================================================
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;

    const customer = await Customer.findByPk(id, {
      attributes: { exclude: ["password_hash"] },
    });

    if (!customer) {
      return res.status(404).json({ message: "客户不存在" });
    }

    res.json({ customer });
  } catch (error) {
    console.error("获取客户详情失败:", error);
    res.status(500).json({ message: "获取客户详情失败" });
  }
};

// ===================================================================
// 按手机号查询客户（快速检索）
// 对应路由：GET /api/customers/by-phone/:phone
// ===================================================================
exports.getByPhone = async (req, res) => {
  try {
    const { phone } = req.params;

    const customer = await Customer.findOne({
      where: { phone },
      attributes: { exclude: ["password_hash"] },
    });

    if (!customer) {
      return res.status(404).json({ message: "未找到该手机号的客户" });
    }

    res.json({ customer });
  } catch (error) {
    console.error("查询客户失败:", error);
    res.status(500).json({ message: "查询客户失败" });
  }
};

// ===================================================================
// 创建新客户（仅管理员）
// 请求体：{ type, name, phone, address, status }
// 对应路由：POST /api/admin/customers
// ===================================================================
exports.create = async (req, res) => {
  try {
    const { type, name, phone, address, status } = req.body;

    // 校验必填字段
    if (!name || !phone) {
      return res.status(400).json({ message: "客户名称和手机号为必填项" });
    }

    // 检查手机号唯一性
    const existing = await Customer.findOne({ where: { phone } });
    if (existing) {
      return res.status(400).json({ message: "该手机号已被注册" });
    }

    // 校验客户类型
    if (type && !["dealer", "normal"].includes(type)) {
      return res.status(400).json({ message: "无效的客户类型" });
    }

    // 创建客户
    const newCustomer = await Customer.create({
      type: type || "normal",
      name,
      phone,
      address: address || null,
      status: status !== undefined ? status : 1,
    });

    res.status(201).json({
      message: "客户创建成功",
      customer: {
        id: newCustomer.id,
        type: newCustomer.type,
        name: newCustomer.name,
        phone: newCustomer.phone,
        address: newCustomer.address,
        status: newCustomer.status,
      },
    });
  } catch (error) {
    console.error("创建客户失败:", error);
    res.status(500).json({ message: "创建客户失败" });
  }
};

// ===================================================================
// 更新客户信息（仅管理员）
// 对应路由：PUT /api/admin/customers/:id
// ===================================================================
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, name, phone, address, status } = req.body;

    // 查找客户
    const customer = await Customer.findByPk(id);
    if (!customer) {
      return res.status(404).json({ message: "客户不存在" });
    }

    // 如果修改手机号，检查唯一性
    if (phone && phone !== customer.phone) {
      const existing = await Customer.findOne({ where: { phone } });
      if (existing) {
        return res.status(400).json({ message: "该手机号已被其他客户使用" });
      }
    }

    // 准备更新字段
    const updateData = {};
    if (type !== undefined) {
      if (!["dealer", "normal"].includes(type)) {
        return res.status(400).json({ message: "无效的客户类型" });
      }
      updateData.type = type;
    }
    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (address !== undefined) updateData.address = address;
    if (status !== undefined) updateData.status = status;

    // 执行更新
    await customer.update(updateData);

    // 返回更新后的信息
    res.json({
      message: "客户更新成功",
      customer: await Customer.findByPk(id, {
        attributes: { exclude: ["password_hash"] },
      }),
    });
  } catch (error) {
    console.error("更新客户失败:", error);
    res.status(500).json({ message: "更新客户失败" });
  }
};

// ===================================================================
// 删除客户（仅管理员）
// 注意：有关联工单或设备的客户不能删除
// 对应路由：DELETE /api/admin/customers/:id
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;

    const customer = await Customer.findByPk(id);
    if (!customer) {
      return res.status(404).json({ message: "客户不存在" });
    }

    await customer.destroy();

    res.json({ message: "客户已删除" });
  } catch (error) {
    // 外键约束错误（有关联的工单或设备）
    if (error.name === "SequelizeForeignKeyConstraintError") {
      return res
        .status(400)
        .json({ message: "该客户存在关联的工单或设备记录，无法删除" });
    }
    console.error("删除客户失败:", error);
    res.status(500).json({ message: "删除客户失败" });
  }
};
