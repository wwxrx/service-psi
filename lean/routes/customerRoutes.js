// routes/customerRoutes.js
// ===================================================================
// 客户管理路由
// 接口说明：
// 1. GET /api/customers — 获取客户列表（分页+搜索，所有登录用户）
// 2. GET /api/customers/:id — 获取客户详情
// 3. GET /api/customers/by-phone/:phone — 按手机号查询客户
// 4. POST /api/admin/customers — 创建客户（仅管理员）
// 5. PUT /api/admin/customers/:id — 更新客户（仅管理员）
// 6. DELETE /api/admin/customers/:id — 删除客户（仅管理员）
// ===================================================================

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件
const { authenticate } = require("../middleware/authMiddleware");

// 导入客户管理控制器
const customerController = require("../controllers/customerController");

// ===================================================================
// 自定义中间件：管理员鉴权
// ===================================================================
const adminOnly = (req, res, next) => {
  if (!req.user || req.user.is_admin !== 1) {
    return res.status(403).json({ message: "权限不足，仅管理员可操作" });
  }
  next();
};

// ===================================================================
// 所有登录用户可访问的路由
// ===================================================================
router.get("/customers", authenticate, customerController.list);
router.get("/customers/:id", authenticate, customerController.getById);
router.get(
  "/customers/by-phone/:phone",
  authenticate,
  customerController.getByPhone,
);

// ===================================================================
// 仅管理员可访问的路由
// ===================================================================
router.post("/customers", authenticate, adminOnly, customerController.create);
router.put(
  "/customers/:id",
  authenticate,
  adminOnly,
  customerController.update,
);
router.delete(
  "/customers/:id",
  authenticate,
  adminOnly,
  customerController.remove,
);

// 导出路由对象
module.exports = router;
