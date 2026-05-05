// routes/stepConfigRoutes.js
// ===================================================================
// 步骤配置管理路由
// 所有接口均需管理员权限
// 接口说明：
// 1. GET /api/admin/step-configs — 获取所有步骤配置列表
// 2. POST /api/admin/step-configs — 创建步骤配置
// 3. PUT /api/admin/step-configs/:id — 更新步骤配置
// 4. DELETE /api/admin/step-configs/:id — 删除步骤配置
// ===================================================================

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件
const { authenticate } = require("../middleware/authMiddleware");

// 导入步骤配置控制器
const stepConfigController = require("../controllers/stepConfigController");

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
// 所有路由均需管理员权限
// ===================================================================
router.get("/step-configs", authenticate, adminOnly, stepConfigController.list);
router.post(
  "/step-configs",
  authenticate,
  adminOnly,
  stepConfigController.create,
);
router.put(
  "/step-configs/:id",
  authenticate,
  adminOnly,
  stepConfigController.update,
);
router.delete(
  "/step-configs/:id",
  authenticate,
  adminOnly,
  stepConfigController.remove,
);

// 导出路由对象
module.exports = router;
