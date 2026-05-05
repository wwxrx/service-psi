// routes/repairOrderRoutes.js
// ===================================================================
// 维修工单管理路由
// 接口说明：
// 1. GET /api/repair-orders — 获取工单列表（分页+搜索，所有登录用户）
// 2. GET /api/repair-orders/:id — 获取工单详情（含步骤+返厂记录）
// 3. GET /api/repair-orders/:id/steps — 获取工单步骤记录
// 4. GET /api/repair-orders/:repairOrderId/return-factory — 获取返厂记录
// 5. POST /api/admin/repair-orders — 创建工单（仅管理员）
// 6. PUT /api/admin/repair-orders/:id — 更新工单（仅管理员）
// 7. DELETE /api/admin/repair-orders/:id — 删除工单（仅管理员）
// 8. POST /api/admin/repair-orders/:id/steps — 添加步骤记录（仅管理员）
// 9. POST /api/admin/repair-orders/:repairOrderId/return-factory — 创建/更新返厂记录
// 10. DELETE /api/admin/repair-orders/:repairOrderId/return-factory — 删除返厂记录
// ===================================================================

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件
const { authenticate } = require("../middleware/authMiddleware");

// 导入相关控制器
const repairOrderController = require("../controllers/repairOrderController");
const returnFactoryController = require("../controllers/returnFactoryController");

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
router.get("/repair-orders", authenticate, repairOrderController.list);
router.get("/repair-orders/:id", authenticate, repairOrderController.getById);
router.get(
  "/repair-orders/:id/steps",
  authenticate,
  repairOrderController.getSteps,
);
router.get(
  "/repair-orders/:repairOrderId/return-factory",
  authenticate,
  returnFactoryController.getByRepairOrder,
);

// ===================================================================
// 仅管理员可访问的路由
// ===================================================================
router.post(
  "/repair-orders",
  authenticate,
  adminOnly,
  repairOrderController.create,
);
router.put(
  "/repair-orders/:id",
  authenticate,
  adminOnly,
  repairOrderController.update,
);
router.delete(
  "/repair-orders/:id",
  authenticate,
  adminOnly,
  repairOrderController.remove,
);
router.post(
  "/repair-orders/:id/steps",
  authenticate,
  adminOnly,
  repairOrderController.addStep,
);
router.post(
  "/repair-orders/:repairOrderId/return-factory",
  authenticate,
  adminOnly,
  returnFactoryController.upsert,
);
router.delete(
  "/repair-orders/:repairOrderId/return-factory",
  authenticate,
  adminOnly,
  returnFactoryController.remove,
);

// 导出路由对象
module.exports = router;
