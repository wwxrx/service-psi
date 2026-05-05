// routes/purchaseOrderRoutes.js
// ===================================================================
// 进货工单管理路由
// 接口说明：
// 1. GET /api/purchase-orders — 获取进货单列表（分页+搜索，所有登录用户）
// 2. GET /api/purchase-orders/:id — 获取进货单详情
// 3. POST /api/admin/purchase-orders — 创建进货单（仅管理员）
// 4. PUT /api/admin/purchase-orders/:id — 更新进货单（仅管理员）
// 5. PUT /api/admin/purchase-orders/:id/receive — 确认到货（仅管理员）
// 6. DELETE /api/admin/purchase-orders/:id — 删除进货单（仅管理员）
// ===================================================================

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件
const { authenticate } = require("../middleware/authMiddleware");

// 导入进货单控制器
const purchaseOrderController = require("../controllers/purchaseOrderController");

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
router.get("/purchase-orders", authenticate, purchaseOrderController.list);
router.get(
  "/purchase-orders/:id",
  authenticate,
  purchaseOrderController.getById,
);

// ===================================================================
// 仅管理员可访问的路由
// ===================================================================
router.post(
  "/purchase-orders",
  authenticate,
  adminOnly,
  purchaseOrderController.create,
);
router.put(
  "/purchase-orders/:id",
  authenticate,
  adminOnly,
  purchaseOrderController.update,
);
router.put(
  "/purchase-orders/:id/receive",
  authenticate,
  adminOnly,
  purchaseOrderController.receive,
);
router.delete(
  "/purchase-orders/:id",
  authenticate,
  adminOnly,
  purchaseOrderController.remove,
);

// 导出路由对象
module.exports = router;
