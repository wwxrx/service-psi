// routes/userManageRoutes.js
/**
 * 用户管理路由
 * 所有接口都需要管理员权限（authenticate + adminOnly 双重鉴权）
 */

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件（用于解析和验证 JWT 令牌）
const { authenticate } = require("../middleware/authMiddleware");

// 导入用户管理控制器
const userManageController = require("../controllers/userManageController");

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
// 路由定义：所有路由都经过 authenticate + adminOnly 双重鉴权
// ===================================================================

// GET /api/admin/groups — 获取所有用户组列表（用于新增/编辑时勾选）
router.get("/groups", authenticate, adminOnly, userManageController.listGroups);

// GET /api/admin/users — 获取用户列表（分页+搜索）
router.get("/users", authenticate, adminOnly, userManageController.list);

// POST /api/admin/users — 创建新用户
router.post("/users", authenticate, adminOnly, userManageController.create);

// PUT /api/admin/users/:uuid — 更新指定用户
router.put(
  "/users/:uuid",
  authenticate,
  adminOnly,
  userManageController.update,
);

// DELETE /api/admin/users/:uuid — 删除指定用户
router.delete(
  "/users/:uuid",
  authenticate,
  adminOnly,
  userManageController.remove,
);

// 导出路由对象，供 app.js 挂载
module.exports = router;
