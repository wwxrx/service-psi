// ===================================================================
// 文件名：itemController.js
// 作用：处理商品（Item）管理相关的业务逻辑
//       商品类型包括：耗材（consumable）、机器型号（machine_model）、
//       带SN配件（part_with_sn）、无SN配件（part_no_sn）
//       CRUD 操作为管理员权限；查询类接口所有登录用户可访问
// ===================================================================

// 导入 Item、MachinePartLink 模型
const { Item, MachinePartLink } = require("../models");
// 导入 Sequelize 操作符（用于模糊搜索等）
const { Op } = require("sequelize");

// ===================================================================
// 获取商品列表（分页 + 可选搜索 + 按类型筛选）
// 对应路由：GET /api/items?page=1&pageSize=20&search=xxx&type=xxx
// ===================================================================
exports.list = async (req, res) => {
  try {
    // 从查询参数中获取分页、搜索、类型筛选条件
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const search = req.query.search || "";
    const type = req.query.type || ""; // 可选：按商品类型筛选

    // 计算偏移量
    const offset = (page - 1) * pageSize;

    // 构建查询条件
    const where = {};
    if (search) {
      // 模糊搜索商品名称或型号
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { model: { [Op.like]: `%${search}%` } },
        { category_path: { [Op.like]: `%${search}%` } },
      ];
    }
    if (type) {
      where.type = type; // 按类型精确筛选
    }

    // 执行分页查询
    const { count, rows } = await Item.findAndCountAll({
      where,
      offset,
      limit: pageSize,
      order: [["category_path", "ASC"]], // 按分类路径排序
    });

    // 返回分页数据
    res.json({
      items: rows,
      total: count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("获取商品列表失败:", error);
    res.status(500).json({ message: "获取商品列表失败" });
  }
};

// ===================================================================
// 获取单个商品详情（包含兼容配件信息，若为机器型号）
// 对应路由：GET /api/items/:id
// ===================================================================
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;

    // 查询商品
    const item = await Item.findByPk(id);
    if (!item) {
      return res.status(404).json({ message: "商品不存在" });
    }

    // 如果该商品是机器型号，同时查询其兼容配件列表
    let compatibleParts = [];
    if (item.type === "machine_model") {
      compatibleParts = await item.getCompatibleParts({
        attributes: ["id", "name", "type", "category_path"],
        through: { attributes: [] }, // 不返回中间表字段
      });
    }

    res.json({ item, compatible_parts: compatibleParts });
  } catch (error) {
    console.error("获取商品详情失败:", error);
    res.status(500).json({ message: "获取商品详情失败" });
  }
};

// ===================================================================
// 创建新商品（仅管理员）
// 请求体：{ name, type, category_path, has_sn, quantity, model, parent_id }
// 对应路由：POST /api/admin/items
// ===================================================================
exports.create = async (req, res) => {
  try {
    const { name, type, category_path, has_sn, quantity, model, parent_id } =
      req.body;

    // 校验必填字段
    if (!name || !type) {
      return res.status(400).json({ message: "商品名称和类型为必填项" });
    }

    // 校验商品类型是否合法
    const validTypes = [
      "consumable",
      "machine_model",
      "part_with_sn",
      "part_no_sn",
    ];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ message: "无效的商品类型" });
    }

    // 如果未提供分类路径，根据类型自动生成默认值
    const finalCategoryPath = category_path || type;

    // 创建商品记录
    const newItem = await Item.create({
      name,
      type,
      category_path: finalCategoryPath,
      has_sn: has_sn || false,
      quantity: type === "consumable" ? quantity || 0 : null, // 仅耗材记录库存
      model: model || null,
      parent_id: parent_id || null,
    });

    res.status(201).json({
      message: "商品创建成功",
      item: newItem,
    });
  } catch (error) {
    console.error("创建商品失败:", error);
    res.status(500).json({ message: "创建商品失败" });
  }
};

// ===================================================================
// 更新商品信息（仅管理员）
// 对应路由：PUT /api/admin/items/:id
// ===================================================================
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, type, category_path, has_sn, quantity, model, parent_id } =
      req.body;

    // 查找商品
    const item = await Item.findByPk(id);
    if (!item) {
      return res.status(404).json({ message: "商品不存在" });
    }

    // 准备更新字段
    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (type !== undefined) {
      const validTypes = [
        "consumable",
        "machine_model",
        "part_with_sn",
        "part_no_sn",
      ];
      if (!validTypes.includes(type)) {
        return res.status(400).json({ message: "无效的商品类型" });
      }
      updateData.type = type;
    }
    if (category_path !== undefined) updateData.category_path = category_path;
    if (has_sn !== undefined) updateData.has_sn = has_sn;
    if (quantity !== undefined) updateData.quantity = quantity;
    if (model !== undefined) updateData.model = model;
    if (parent_id !== undefined) updateData.parent_id = parent_id;

    // 执行更新
    await item.update(updateData);

    // 返回更新后的信息
    res.json({
      message: "商品更新成功",
      item: await Item.findByPk(id),
    });
  } catch (error) {
    console.error("更新商品失败:", error);
    res.status(500).json({ message: "更新商品失败" });
  }
};

// ===================================================================
// 删除商品（仅管理员）
// 注意：有序列号关联或工单引用的商品无法删除（外键约束）
// 对应路由：DELETE /api/admin/items/:id
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;

    // 查找商品
    const item = await Item.findByPk(id);
    if (!item) {
      return res.status(404).json({ message: "商品不存在" });
    }

    // 执行删除（如果有外键约束，会抛出异常）
    await item.destroy();

    res.json({ message: "商品已删除" });
  } catch (error) {
    // 外键约束错误（如有关联的序列号或工单）
    if (error.name === "SequelizeForeignKeyConstraintError") {
      return res
        .status(400)
        .json({ message: "该商品存在关联记录（序列号或工单），无法删除" });
    }
    console.error("删除商品失败:", error);
    res.status(500).json({ message: "删除商品失败" });
  }
};

// ===================================================================
// 配置机器型号的兼容配件（仅管理员）
// 请求体：{ part_ids: [1, 2, 3] } — 配件 ID 数组
// 对应路由：POST /api/admin/items/:id/parts
// 注意：只对 machine_model 类型的商品有效
// ===================================================================
exports.setCompatibleParts = async (req, res) => {
  try {
    const { id } = req.params;
    const { part_ids } = req.body; // 配件 ID 数组

    // 查找机器型号
    const item = await Item.findByPk(id);
    if (!item) {
      return res.status(404).json({ message: "商品不存在" });
    }
    if (item.type !== "machine_model") {
      return res.status(400).json({ message: "只有机器型号可以配置兼容配件" });
    }

    // 校验配件 ID 参数
    if (!Array.isArray(part_ids)) {
      return res.status(400).json({ message: "part_ids 必须为数组" });
    }

    // 清除该机器的旧配件关联
    await MachinePartLink.destroy({
      where: { machine_model: item.model },
    });

    // 如果传入了新配件 ID，批量创建关联
    if (part_ids.length > 0) {
      const records = part_ids.map((partId) => ({
        machine_model: item.model,
        part_id: partId,
      }));
      await MachinePartLink.bulkCreate(records);
    }

    // 查询更新后的兼容配件列表
    const updatedParts = await item.getCompatibleParts({
      attributes: ["id", "name", "type", "category_path"],
      through: { attributes: [] },
    });

    res.json({
      message: "兼容配件配置成功",
      compatible_parts: updatedParts,
    });
  } catch (error) {
    console.error("配置兼容配件失败:", error);
    res.status(500).json({ message: "配置兼容配件失败" });
  }
};

// ===================================================================
// 获取某个型号的兼容配件列表（所有登录用户可访问）
// 对应路由：GET /api/items/:id/parts
// ===================================================================
exports.getCompatibleParts = async (req, res) => {
  try {
    const { id } = req.params;

    const item = await Item.findByPk(id);
    if (!item) {
      return res.status(404).json({ message: "商品不存在" });
    }

    // 查询兼容配件
    const compatibleParts = await item.getCompatibleParts({
      attributes: ["id", "name", "type", "category_path", "model"],
      through: { attributes: [] },
    });

    res.json({ compatible_parts: compatibleParts });
  } catch (error) {
    console.error("获取兼容配件列表失败:", error);
    res.status(500).json({ message: "获取兼容配件列表失败" });
  }
};
