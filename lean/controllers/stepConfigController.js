// ===================================================================
// 文件名：stepConfigController.js
// 作用：处理步骤配置（StepConfig）的业务逻辑
//       定义维修工单各环节的默认负责组，支持动态调整
//       仅管理员可操作
// ===================================================================

const { StepConfig, Group } = require("../models");

// ===================================================================
// 辅助函数：校验组 ID 是否存在
// ===================================================================
const validateGroupId = async (groupId, fieldName) => {
  if (!groupId) return; // 允许为空
  const group = await Group.findByPk(groupId);
  if (!group) {
    throw new Error(`${fieldName} 对应的用户组不存在`);
  }
};

// ===================================================================
// 获取所有步骤配置列表（含关联的组信息）
// 对应路由：GET /api/admin/step-configs
// ===================================================================
exports.list = async (req, res) => {
  try {
    const configs = await StepConfig.findAll({
      include: [
        {
          model: Group,
          as: "defaultGroup",
          attributes: ["id", "group_name", "path"],
          required: false,
        },
        {
          model: Group,
          as: "currentGroup",
          attributes: ["id", "group_name", "path"],
          required: false,
        },
      ],
      order: [["order_index", "ASC"]],
    });

    res.json({ step_configs: configs });
  } catch (error) {
    console.error("获取步骤配置列表失败:", error);
    res.status(500).json({ message: "获取步骤配置列表失败" });
  }
};

// ===================================================================
// 创建步骤配置（仅管理员）
// 请求体：{ step_name, default_group_id, current_group_id, order_index }
// 对应路由：POST /api/admin/step-configs
// ===================================================================
exports.create = async (req, res) => {
  try {
    const { step_name, default_group_id, current_group_id, order_index } =
      req.body;

    // 校验必填字段
    if (!step_name) {
      return res.status(400).json({ message: "步骤名称为必填项" });
    }

    // 检查步骤名称唯一性
    const existing = await StepConfig.findOne({ where: { step_name } });
    if (existing) {
      return res.status(400).json({ message: "步骤名称已存在" });
    }

    // ✅ 校验传入的用户组 ID 是否存在
    await validateGroupId(default_group_id, "默认负责组");
    await validateGroupId(current_group_id, "当前负责组");

    // 创建配置
    const newConfig = await StepConfig.create({
      step_name,
      default_group_id: default_group_id || null,
      current_group_id: current_group_id || null,
      order_index: order_index || 0,
    });

    res.status(201).json({
      message: "步骤配置创建成功",
      step_config: newConfig,
    });
  } catch (error) {
    // ✅ 捕获组ID不存在的错误
    if (error.message.includes("对应的用户组不存在")) {
      return res.status(400).json({ message: error.message });
    }
    console.error("创建步骤配置失败:", error);
    res.status(500).json({ message: "创建步骤配置失败" });
  }
};

// ===================================================================
// 更新步骤配置（仅管理员）
// 对应路由：PUT /api/admin/step-configs/:id
// ===================================================================
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { step_name, default_group_id, current_group_id, order_index } =
      req.body;

    const config = await StepConfig.findByPk(id);
    if (!config) {
      return res.status(404).json({ message: "步骤配置不存在" });
    }

    // ✅ 校验传入的用户组 ID 是否存在（如果传了的话）
    if (default_group_id !== undefined) {
      await validateGroupId(default_group_id, "默认负责组");
    }
    if (current_group_id !== undefined) {
      await validateGroupId(current_group_id, "当前负责组");
    }

    const updateData = {};
    if (step_name !== undefined) updateData.step_name = step_name;
    if (default_group_id !== undefined)
      updateData.default_group_id = default_group_id;
    if (current_group_id !== undefined)
      updateData.current_group_id = current_group_id;
    if (order_index !== undefined) updateData.order_index = order_index;

    await config.update(updateData);

    res.json({
      message: "步骤配置更新成功",
      step_config: await StepConfig.findByPk(id),
    });
  } catch (error) {
    // ✅ 捕获组ID不存在的错误
    if (error.message.includes("对应的用户组不存在")) {
      return res.status(400).json({ message: error.message });
    }
    console.error("更新步骤配置失败:", error);
    res.status(500).json({ message: "更新步骤配置失败" });
  }
};

// ===================================================================
// 删除步骤配置（仅管理员）
// 对应路由：DELETE /api/admin/step-configs/:id
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;

    const config = await StepConfig.findByPk(id);
    if (!config) {
      return res.status(404).json({ message: "步骤配置不存在" });
    }

    await config.destroy();

    res.json({ message: "步骤配置已删除" });
  } catch (error) {
    console.error("删除步骤配置失败:", error);
    res.status(500).json({ message: "删除步骤配置失败" });
  }
};
