// ===================================================================
// 文件名：groupManageController.js
// 作用：处理用户组管理相关的业务逻辑（树形展示、新增、编辑、删除、查看组下用户）
// 树形列表和组下用户所有登录用户可查看；增删改仅管理员可操作
// ===================================================================

// 导入 User、Group、UserGroup 模型
const { User, Group, UserGroup } = require("../models");

// ===================================================================
// 获取用户组树形结构（所有登录用户可访问）
// 将扁平的 groups 表数据组装成嵌套树，返回根节点列表
// 对应路由：GET /api/groups/tree
// ===================================================================
exports.getTree = async (req, res) => {
  try {
    // 查询所有用户组（包含必要字段）
    const groups = await Group.findAll({
      attributes: ["id", "group_name", "parent_id", "path", "description"],
      order: [["path", "ASC"]], // 按路径排序，保证同级按创建顺序排列
    });

    // 构建 id -> group 的映射，同时为每个 group 添加 children 数组
    const groupMap = {};
    groups.forEach((g) => {
      groupMap[g.id] = {
        id: g.id,
        group_name: g.group_name,
        parent_id: g.parent_id,
        path: g.path,
        description: g.description,
        children: [], // 子节点数组，后续填充
      };
    });

    // 组装树结构：将每个节点放到其父节点的 children 中
    const roots = []; // 根节点列表（parent_id 为 null 的节点）
    groups.forEach((g) => {
      if (g.parent_id === null) {
        // 根节点，直接加入 roots 列表
        roots.push(groupMap[g.id]);
      } else {
        // 非根节点，找到其父节点并加入 children
        const parent = groupMap[g.parent_id];
        if (parent) {
          parent.children.push(groupMap[g.id]);
        } else {
          // 父节点不存在（数据异常），作为根节点处理
          roots.push(groupMap[g.id]);
        }
      }
    });

    res.json({ groups: roots }); // 返回树形结构
  } catch (error) {
    console.error("获取用户组树形结构失败:", error);
    res.status(500).json({ message: "获取用户组树形结构失败" });
  }
};

// ===================================================================
// 获取指定用户组下的所有用户（所有登录用户可访问）
// 对应路由：GET /api/groups/:id/users
// ===================================================================
exports.getGroupUsers = async (req, res) => {
  try {
    const { id } = req.params; // 组ID

    // 查找该组
    const group = await Group.findByPk(id);
    if (!group) {
      return res.status(404).json({ message: "用户组不存在" });
    }

    // 查询该组下的所有用户（通过 UserGroup 中间表关联）
    const users = await group.getUsers({
      attributes: ["uuid", "username", "phonenumber", "status", "is_admin"],
      through: { attributes: [] }, // 不返回中间表字段
    });

    res.json({ users });
  } catch (error) {
    console.error("获取组下用户失败:", error);
    res.status(500).json({ message: "获取组下用户失败" });
  }
};

// ===================================================================
// 创建新用户组（仅管理员）
// 请求体：{ group_name, parent_id?, description? }
// parent_id 为空表示创建根节点，有值表示创建子组
// 对应路由：POST /api/admin/groups
// ===================================================================
exports.create = async (req, res) => {
  try {
    // 从请求体中解构字段
    const { group_name, parent_id, description } = req.body;

    // 校验必填字段
    if (!group_name || group_name.trim().length === 0) {
      return res.status(400).json({ message: "用户组名称不能为空" });
    }
    if (group_name.length > 50) {
      return res.status(400).json({ message: "用户组名称不能超过50个字符" });
    }

    // 如果指定了父组，检查父组是否存在
    if (parent_id) {
      const parentGroup = await Group.findByPk(parent_id);
      if (!parentGroup) {
        return res.status(400).json({ message: "父用户组不存在" });
      }
    }

    // 使用事务：先创建组获取ID，再计算并更新 path
    const sequelize = require("../config/database");
    const transaction = await sequelize.transaction();

    try {
      // step1: 创建用户组（先不设置 path）
      const newGroup = await Group.create(
        {
          group_name: group_name.trim(),
          parent_id: parent_id || null,
          description: description || null,
          path: "0", // 临时值，后面更新
        },
        { transaction },
      );

      // step2: 计算 path
      // 如果没有父组，path 就是自己的 ID
      // 如果有父组，path = 父组.path + "." + 自己的ID
      let path = String(newGroup.id);
      if (parent_id) {
        const parentGroup = await Group.findByPk(parent_id, { transaction });
        if (parentGroup) {
          path = `${parentGroup.path}.${newGroup.id}`;
        }
      }

      // step3: 更新 path
      await newGroup.update({ path }, { transaction });

      // 提交事务
      await transaction.commit();

      // 返回创建成功的结果
      res.status(201).json({
        message: "用户组创建成功",
        group: {
          id: newGroup.id,
          group_name: newGroup.group_name,
          parent_id: newGroup.parent_id,
          path,
          description: newGroup.description,
        },
      });
    } catch (txError) {
      // 事务回滚
      await transaction.rollback();
      throw txError;
    }
  } catch (error) {
    console.error("创建用户组失败:", error);
    res.status(500).json({ message: "创建用户组失败" });
  }
};

// ===================================================================
// 更新用户组信息（仅管理员）
// 对应路由：PUT /api/admin/groups/:id
// ===================================================================
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { group_name, description } = req.body;

    // 查找组
    const group = await Group.findByPk(id);
    if (!group) {
      return res.status(404).json({ message: "用户组不存在" });
    }

    // 准备更新字段
    const updateData = {};
    if (group_name !== undefined) {
      if (group_name.trim().length === 0) {
        return res.status(400).json({ message: "用户组名称不能为空" });
      }
      updateData.group_name = group_name.trim();
    }
    if (description !== undefined) {
      updateData.description = description;
    }

    // 执行更新
    await group.update(updateData);

    // 返回更新后的信息
    const updatedGroup = await Group.findByPk(id);
    res.json({
      message: "用户组更新成功",
      group: {
        id: updatedGroup.id,
        group_name: updatedGroup.group_name,
        parent_id: updatedGroup.parent_id,
        path: updatedGroup.path,
        description: updatedGroup.description,
      },
    });
  } catch (error) {
    console.error("更新用户组失败:", error);
    res.status(500).json({ message: "更新用户组失败" });
  }
};

// ===================================================================
// 删除用户组（仅管理员）
// 删除组时，其子组将提升到被删除组的父级下
// 该组下的用户关联关系（UserGroup）会因 CASCADE 自动删除
// 对应路由：DELETE /api/admin/groups/:id
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { id } = req.params;

    // 查找组
    const group = await Group.findByPk(id);
    if (!group) {
      return res.status(404).json({ message: "用户组不存在" });
    }

    // 查找该组的直接子组
    const children = await Group.findAll({ where: { parent_id: id } });

    // 使用事务：删除组的同时，将子组的 parent_id 提升到被删组的父级
    const sequelize = require("../config/database");
    const transaction = await sequelize.transaction();

    try {
      if (children.length > 0) {
        // 有子组：将所有子组的 parent_id 改为被删组的 parent_id（提升一级）
        for (const child of children) {
          await child.update(
            { parent_id: group.parent_id },
            { transaction },
          );
        }
      }

      // 删除组（UserGroup 关联因 CASCADE 自动删除）
      await group.destroy({ transaction });

      await transaction.commit();

      res.json({ message: "用户组已删除" });
    } catch (txError) {
      await transaction.rollback();
      throw txError;
    }
  } catch (error) {
    console.error("删除用户组失败:", error);
    res.status(500).json({ message: "删除用户组失败" });
  }
};
