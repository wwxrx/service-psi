// ===================================================================
// 文件名：userManageController.js
// 作用：处理用户管理相关的业务逻辑（列表、新增、编辑、删除）
// 仅管理员可调用，前端需在路由层鉴权
// ===================================================================

// 导入 User、Group、UserGroup 模型，用于查询用户、用户组和关联关系
const { User, Group, UserGroup } = require("../models");

// ===================================================================
// 列出所有用户组（用于前端勾选分配用户组）
// 对应路由：GET /api/admin/groups
// ===================================================================
exports.listGroups = async (req, res) => {
  try {
    // 查询所有用户组，按 group_name 排序
    const groups = await Group.findAll({
      attributes: ["id", "group_name", "description"], // 只返回需要的字段
      order: [["group_name", "ASC"]], // 按组名升序排列
    });
    res.json({ groups }); // 返回组列表
  } catch (error) {
    console.error("获取用户组列表失败:", error);
    res.status(500).json({ message: "获取用户组列表失败" });
  }
};

// ===================================================================
// 导出对象：包含五个方法（listGroups, list, create, update, remove）
// ===================================================================

// -------------------------------------------------------------------
// 方法1：获取用户列表（分页 + 可选搜索）
// 对应路由：GET /api/admin/users?page=1&pageSize=10&search=xxx
// -------------------------------------------------------------------
exports.list = async (req, res) => {
  try {
    // page：当前页码，默认第1页
    const page = parseInt(req.query.page) || 1;
    // pageSize：每页条数，默认20条
    const pageSize = parseInt(req.query.pageSize) || 20;
    // search：可选搜索关键词，用于模糊匹配用户名或手机号
    const search = req.query.search || "";

    // 计算查询偏移量（跳过的记录数）
    const offset = (page - 1) * pageSize;

    // 构建查询条件对象
    const where = {};
    if (search) {
      const { Op } = require("sequelize");
      // [Op.or] 表示"或"条件，匹配用户名或手机号包含搜索词的记录
      where[Op.or] = [
        { username: { [Op.like]: `%${search}%` } },
        { phonenumber: { [Op.like]: `%${search}%` } },
      ];
    }

    // 执行查询：count + rows 一次查出总数和分页数据
    const { count, rows } = await User.findAndCountAll({
      where,
      offset,
      limit: pageSize,
      attributes: { exclude: ["password"] }, // 排除密码字段，安全返回
      include: {
        // 同时预加载用户所属的用户组
        model: Group,
        as: "groups",
        attributes: ["id", "group_name"],
        through: { attributes: [] }, // 不返回中间表字段
      },
      order: [["created_at", "DESC"]], // 按创建时间降序排列（最新在前）
    });

    // 返回分页数据
    res.json({
      users: rows,
      total: count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("获取用户列表失败:", error);
    res.status(500).json({ message: "获取用户列表失败" });
  }
};

// -------------------------------------------------------------------
// 方法2：创建新用户（管理员手动添加，可选分配用户组）
// 对应路由：POST /api/admin/users
// 请求体示例：{ username, password, phonenumber, is_admin, group_ids: [1,2,3] }
// group_ids 为可选参数，传入后将自动创建用户与组的关联关系
// -------------------------------------------------------------------
exports.create = async (req, res) => {
  try {
    // 从请求体中解构字段，包括 group_ids（要分配的组ID数组）
    const { username, password, phonenumber, is_admin, group_ids } = req.body;

    // 校验必填字段
    if (!username || !password || !phonenumber) {
      return res.status(400).json({ message: "用户名、密码和手机号为必填项" });
    }

    // 检查用户名是否已存在
    const existing = await User.findOne({ where: { username } });
    if (existing) {
      return res.status(400).json({ message: "用户名已被占用" });
    }

    // 创建用户（密码由 User 模型的 beforeSave 钩子自动加密）
    const newUser = await User.create({
      username,
      password,
      phonenumber,
      is_admin: is_admin || 0, // 默认为普通用户
      status: 1, // 默认正常状态
    });

    // ---------- 如果传入了 group_ids，为用户分配用户组 ----------
    if (group_ids && Array.isArray(group_ids) && group_ids.length > 0) {
      // 批量创建 UserGroup 关联记录
      const userGroupRecords = group_ids.map((groupId) => ({
        user_id: newUser.uuid, // 用户的 UUID（UserGroup.user_id 引用了 users.uuid）
        group_id: groupId, // 组的 ID
      }));
      await UserGroup.bulkCreate(userGroupRecords); // 批量插入中间表
    }

    // 重新查询用户（带上关联的用户组信息返回给前端）
    const createdUser = await User.findByPk(newUser.uuid, {
      attributes: { exclude: ["password"] },
      include: {
        model: Group,
        as: "groups",
        attributes: ["id", "group_name"],
        through: { attributes: [] },
      },
    });

    // 返回创建成功的信息
    res.status(201).json({
      message: "用户创建成功",
      user: createdUser,
    });
  } catch (error) {
    console.error("创建用户失败:", error);
    res.status(500).json({ message: "创建用户失败" });
  }
};

// -------------------------------------------------------------------
// 方法3：更新用户信息（包括重新分配用户组）
// 对应路由：PUT /api/admin/users/:uuid
// 请求体可选包含 group_ids，传入后将替换该用户原有的所有组关联
// -------------------------------------------------------------------
exports.update = async (req, res) => {
  try {
    // 从 URL 参数中获取用户 UUID
    const { uuid } = req.params;
    // 从请求体中获取要更新的字段，包括 group_ids
    const { username, phonenumber, status, is_admin, password, group_ids } =
      req.body;

    // 查找用户是否存在
    const user = await User.findByPk(uuid);
    if (!user) {
      return res.status(404).json({ message: "用户不存在" });
    }

    // 如果要修改用户名，检查新用户名是否已被其他用户使用
    if (username && username !== user.username) {
      const existing = await User.findOne({ where: { username } });
      if (existing) {
        return res.status(400).json({ message: "用户名已被占用" });
      }
    }

    // 准备要更新的字段对象
    const updateData = {};
    if (username !== undefined) updateData.username = username;
    if (phonenumber !== undefined) updateData.phonenumber = phonenumber;
    if (status !== undefined) updateData.status = status;
    if (is_admin !== undefined) updateData.is_admin = is_admin;
    if (password) updateData.password = password;

    // 执行用户基本信息更新
    await user.update(updateData);

    // ---------- 如果传入了 group_ids，重新分配用户组 ----------
    // 先清除该用户原有的所有组关联，再创建新的关联
    if (group_ids !== undefined) {
      // 删除该用户的所有 UserGroup 关联记录
      await UserGroup.destroy({ where: { user_id: uuid } });

      // 如果传入了新的组ID数组且不为空，则创建新的关联
      if (Array.isArray(group_ids) && group_ids.length > 0) {
        const userGroupRecords = group_ids.map((groupId) => ({
          user_id: uuid,
          group_id: groupId,
        }));
        await UserGroup.bulkCreate(userGroupRecords);
      }
    }

    // 重新查询更新后的用户信息（带上关联的组）
    const updatedUser = await User.findByPk(uuid, {
      attributes: { exclude: ["password"] },
      include: {
        model: Group,
        as: "groups",
        attributes: ["id", "group_name"],
        through: { attributes: [] },
      },
    });

    res.json({
      message: "用户更新成功",
      user: updatedUser,
    });
  } catch (error) {
    console.error("更新用户失败:", error);
    res.status(500).json({ message: "更新用户失败" });
  }
};

// -------------------------------------------------------------------
// 方法4：删除用户
// 对应路由：DELETE /api/admin/users/:uuid
// 关联的 UserGroup 记录因数据库设置了 CASCADE 会级联自动删除
// -------------------------------------------------------------------
exports.remove = async (req, res) => {
  try {
    const { uuid } = req.params;

    // 查找用户
    const user = await User.findByPk(uuid);
    if (!user) {
      return res.status(404).json({ message: "用户不存在" });
    }

    // 禁止删除自己（管理员不能删除自己的账号）
    if (uuid === req.user.uuid) {
      return res.status(400).json({ message: "不能删除自己的账号" });
    }

    // 执行删除（关联的 UserGroup 记录因 CASCADE 会自动删除）
    await user.destroy();

    res.json({ message: "用户已删除" });
  } catch (error) {
    console.error("删除用户失败:", error);
    res.status(500).json({ message: "删除用户失败" });
  }
};
