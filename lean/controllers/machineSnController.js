// ===================================================================
// 文件名：machineSnController.js
// 作用：处理设备流转档案（MachineSn）管理相关的业务逻辑
//       每台有序列号的设备在入库/销售/维修/报废时均在此表记录
//       CRUD 操作为管理员权限；查询类接口所有登录用户可访问
// ===================================================================

// 导入 MachineSn、Item、Customer 模型
const { MachineSn, Item, Customer } = require("../models");
// 导入 Sequelize 操作符
const { Op } = require("sequelize");

// ===================================================================
// 获取设备列表（分页 + 可选搜索 + 按状态/类型筛选）
// 对应路由：GET /api/machine-sns?page=1&pageSize=20&search=xxx&status=xxx
// ===================================================================
exports.list = async (req, res) => {
  try {
    // 分页参数
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 20;
    const search = req.query.search || "";
    const status = req.query.status || ""; // 状态筛选
    const itemId = req.query.item_id || ""; // 商品型号筛选

    const offset = (page - 1) * pageSize;

    // 构建查询条件
    const where = {};
    if (search) {
      // 按序列号模糊搜索
      where[Op.or] = [{ sn: { [Op.like]: `%${search}%` } }];
    }
    if (status) {
      where.current_status = status;
    }
    if (itemId) {
      where.item_id = parseInt(itemId);
    }

    // 执行分页查询（同时加载关联的商品型号和客户信息）
    const { count, rows } = await MachineSn.findAndCountAll({
      where,
      offset,
      limit: pageSize,
      include: [
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "model", "category_path"],
        },
        {
          model: Customer,
          as: "customer",
          attributes: ["id", "name", "phone"],
        },
      ],
      order: [["created_at", "DESC"]], // 最新创建的在前面
    });

    res.json({
      machine_sns: rows,
      total: count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("获取设备列表失败:", error);
    res.status(500).json({ message: "获取设备列表失败" });
  }
};

// ===================================================================
// 获取单个设备详情（通过 ID）
// 对应路由：GET /api/machine-sns/:id
// ===================================================================
exports.getById = async (req, res) => {
  try {
    const { id } = req.params;

    const machineSn = await MachineSn.findByPk(id, {
      include: [
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "model", "category_path"],
        },
        {
          model: Customer,
          as: "customer",
          attributes: ["id", "name", "phone"],
        },
      ],
    });

    if (!machineSn) {
      return res.status(404).json({ message: "设备记录不存在" });
    }

    res.json({ machine_sn: machineSn });
  } catch (error) {
    console.error("获取设备详情失败:", error);
    res.status(500).json({ message: "获取设备详情失败" });
  }
};

// ===================================================================
// 按序列号精确查找设备
// 对应路由：GET /api/machine-sns/by-sn/:sn
// ===================================================================
exports.getBySn = async (req, res) => {
  try {
    const { sn } = req.params;

    const machineSn = await MachineSn.findOne({
      where: { sn },
      include: [
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "model", "category_path"],
        },
        {
          model: Customer,
          as: "customer",
          attributes: ["id", "name", "phone"],
        },
      ],
    });

    if (!machineSn) {
      return res.status(404).json({ message: "序列号不存在" });
    }

    res.json({ machine_sn: machineSn });
  } catch (error) {
    console.error("查询设备失败:", error);
    res.status(500).json({ message: "查询设备失败" });
  }
};

// ===================================================================
// 创建新设备记录（仅管理员）
// 请求体：{ item_id, sn, current_status, customer_id, warranty_exp, purchased_at, note }
// 对应路由：POST /api/admin/machine-sns
// ===================================================================
exports.create = async (req, res) => {
  try {
    const {
      item_id,
      sn,
      current_status,
      customer_id,
      warranty_exp,
      purchased_at,
      note,
    } = req.body;

    // 校验必填字段
    if (!item_id || !sn) {
      return res.status(400).json({ message: "商品型号和序列号为必填项" });
    }

    // 检查序列号唯一性
    const existing = await MachineSn.findOne({ where: { sn } });
    if (existing) {
      return res.status(400).json({ message: "序列号已存在" });
    }

    // 检查关联的商品型号是否存在
    const item = await Item.findByPk(item_id);
    if (!item) {
      return res.status(400).json({ message: "关联的商品型号不存在" });
    }

    // 创建设备记录
    const newMachineSn = await MachineSn.create({
      item_id,
      sn,
      current_status: current_status || "in_stock", // 默认为在库
      customer_id: customer_id || null,
      warranty_exp: warranty_exp || null,
      purchased_at: purchased_at || null,
      note: note || null,
    });

    res.status(201).json({
      message: "设备记录创建成功",
      machine_sn: newMachineSn,
    });
  } catch (error) {
    console.error("创建设备记录失败:", error);
    res.status(500).json({ message: "创建设备记录失败" });
  }
};

// ===================================================================
// 更新设备记录（仅管理员）
// 注意：序列号（sn）一旦创建通常不建议修改；如需修改需校验唯一性
// 对应路由：PUT /api/admin/machine-sns/:id
// ===================================================================
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      item_id,
      sn,
      current_status,
      current_order_type,
      current_order_id,
      customer_id,
      warranty_exp,
      purchased_at,
      note,
    } = req.body;

    // 查找设备记录
    const machineSn = await MachineSn.findByPk(id);
    if (!machineSn) {
      return res.status(404).json({ message: "设备记录不存在" });
    }

    // 准备更新字段
    const updateData = {};
    if (item_id !== undefined) updateData.item_id = item_id;
    if (sn !== undefined) {
      // 如果修改了序列号，检查唯一性
      if (sn !== machineSn.sn) {
        const existing = await MachineSn.findOne({ where: { sn } });
        if (existing) {
          return res.status(400).json({ message: "序列号已被占用" });
        }
      }
      updateData.sn = sn;
    }
    if (current_status !== undefined)
      updateData.current_status = current_status;
    if (current_order_type !== undefined)
      updateData.current_order_type = current_order_type;
    if (current_order_id !== undefined)
      updateData.current_order_id = current_order_id;
    if (customer_id !== undefined) updateData.customer_id = customer_id;
    if (warranty_exp !== undefined) updateData.warranty_exp = warranty_exp;
    if (purchased_at !== undefined) updateData.purchased_at = purchased_at;
    if (note !== undefined) updateData.note = note;

    // 执行更新
    await machineSn.update(updateData);

    // 返回更新后的完整信息
    const updated = await MachineSn.findByPk(id, {
      include: [
        {
          model: Item,
          as: "item",
          attributes: ["id", "name", "type", "model"],
        },
        {
          model: Customer,
          as: "customer",
          attributes: ["id", "name", "phone"],
        },
      ],
    });

    res.json({
      message: "设备记录更新成功",
      machine_sn: updated,
    });
  } catch (error) {
    console.error("更新设备记录失败:", error);
    res.status(500).json({ message: "更新设备记录失败" });
  }
};

// ===================================================================
// 删除设备记录（仅管理员）
// 对应路由：DELETE /api/admin/machine-sns/:id
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;

    const machineSn = await MachineSn.findByPk(id);
    if (!machineSn) {
      return res.status(404).json({ message: "设备记录不存在" });
    }

    // 检查设备状态：如果在库可删除，其他状态建议保留记录
    if (machineSn.current_status !== "in_stock") {
      return res
        .status(400)
        .json({ message: "非在库状态的设备记录不可删除，建议改为作废标记" });
    }

    await machineSn.destroy();

    res.json({ message: "设备记录已删除" });
  } catch (error) {
    console.error("删除设备记录失败:", error);
    res.status(500).json({ message: "删除设备记录失败" });
  }
};
