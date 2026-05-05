// routes/salesOrderRoutes.js
// ===================================================================
// 销售工单管理路由
// 接口说明：
// 1. GET /api/sales-orders — 获取销售单列表（分页+搜索，所有登录用户）
// 2. GET /api/sales-orders/:id — 获取销售单详情
// 3. POST /api/admin/sales-orders — 创建销售单（仅管理员）
// 4. PUT /api/admin/sales-orders/:id — 更新销售单（仅管理员）
// 5. DELETE /api/admin/sales-orders/:id — 删除销售单（仅管理员）
// ===================================================================

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件
const { authenticate } = require("../middleware/authMiddleware");

// 导入销售单控制器
const salesOrderController = require("../controllers/salesOrderController");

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
router.get("/sales-orders", authenticate, salesOrderController.list);
router.get("/sales-orders/:id", authenticate, salesOrderController.getById);

// ===================================================================
// 仅管理员可访问的路由
// ===================================================================
router.post(
  "/sales-orders",
  authenticate,
  adminOnly,
  salesOrderController.create,
);
router.put(
  "/sales-orders/:id",
  authenticate,
  adminOnly,
  salesOrderController.update,
);
router.delete(
  "/sales-orders/:id",
  authenticate,
  adminOnly,
  salesOrderController.remove,
);

// 导出路由对象
module.exports = router;
