// routes/groupManageRoutes.js
// ===================================================================
// 用户组管理路由
// 所有接口配置说明：
// 1. GET /api/groups/tree — 获取树形结构（所有登录用户可访问，经过 authenticate）
// 2. GET /api/groups/:id/users — 获取组下用户列表（所有登录用户可访问）
// 3. POST /api/admin/groups — 创建用户组（仅管理员）
// 4. PUT /api/admin/groups/:id — 编辑用户组（仅管理员）
// 5. DELETE /api/admin/groups/:id — 删除用户组（仅管理员）
// ===================================================================

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件（用于解析和验证 JWT 令牌）
const { authenticate } = require("../middleware/authMiddleware");

// 导入用户组管理控制器
const groupManageController = require("../controllers/groupManageController");

// ===================================================================
// 自定义中间件：校验当前登录用户是否为管理员
// 必须在 authenticate 之后使用，因为需要 req.user.is_admin
// ===================================================================
const adminOnly = (req, res, next) => {
  // 检查 JWT 解析后的用户信息中的 is_admin 标记
  if (!req.user || req.user.is_admin !== 1) {
    // 非管理员，返回 403 禁止访问
    return res.status(403).json({ message: "权限不足，仅管理员可操作" });
  }
  // 是管理员，继续执行后续的控制器函数
  next();
};

// ===================================================================
// 所有登录用户可访问的路由（仅需 authenticate）
// ===================================================================

// GET /api/groups/tree — 获取用户组树形结构
router.get("/tree", authenticate, groupManageController.getTree);

// GET /api/groups/:id/users — 获取指定组下的用户列表
router.get("/:id/users", authenticate, groupManageController.getGroupUsers);

// ===================================================================
// 仅管理员可访问的路由（authenticate + adminOnly）
// ===================================================================

// POST /api/admin/groups — 创建新用户组
router.post("/", authenticate, adminOnly, groupManageController.create);

// PUT /api/admin/groups/:id — 更新用户组
router.put("/:id", authenticate, adminOnly, groupManageController.update);

// DELETE /api/admin/groups/:id — 删除用户组
router.delete("/:id", authenticate, adminOnly, groupManageController.remove);

// 导出路由对象
module.exports = router;
