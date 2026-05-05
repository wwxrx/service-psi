// routes/outboundOrderRoutes.js
// ===================================================================
// 出货单管理路由
// 接口说明：
// 1. GET /api/outbound-orders — 获取出货单列表（分页+搜索，所有登录用户）
// 2. GET /api/outbound-orders/:id — 获取出货单详情
// 3. POST /api/admin/outbound-orders — 创建出货单（仅管理员）
// 4. PUT /api/admin/outbound-orders/:id — 更新出货单（仅管理员）
// 5. DELETE /api/admin/outbound-orders/:id — 删除出货单（仅管理员）
// ===================================================================

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件
const { authenticate } = require("../middleware/authMiddleware");

// 导入出货单控制器
const outboundOrderController = require("../controllers/outboundOrderController");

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
router.get("/outbound-orders", authenticate, outboundOrderController.list);
router.get(
  "/outbound-orders/:id",
  authenticate,
  outboundOrderController.getById,
);

// ===================================================================
// 仅管理员可访问的路由
// ===================================================================
router.post(
  "/outbound-orders",
  authenticate,
  adminOnly,
  outboundOrderController.create,
);
router.put(
  "/outbound-orders/:id",
  authenticate,
  adminOnly,
  outboundOrderController.update,
);
router.delete(
  "/outbound-orders/:id",
  authenticate,
  adminOnly,
  outboundOrderController.remove,
);

// 导出路由对象
module.exports = router;
