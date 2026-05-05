// routes/machineSnRoutes.js
// ===================================================================
// 设备流转档案管理路由
// 接口说明：
// 1. GET /api/machine-sns — 获取设备列表（分页+搜索，所有登录用户）
// 2. GET /api/machine-sns/:id — 获取设备详情
// 3. GET /api/machine-sns/by-sn/:sn — 按序列号查询设备
// 4. POST /api/admin/machine-sns — 创建设备记录（仅管理员）
// 5. PUT /api/admin/machine-sns/:id — 更新设备记录（仅管理员）
// 6. DELETE /api/admin/machine-sns/:id — 删除设备记录（仅管理员）
// ===================================================================

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件
const { authenticate } = require("../middleware/authMiddleware");

// 导入设备管理控制器
const machineSnController = require("../controllers/machineSnController");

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
router.get("/machine-sns", authenticate, machineSnController.list);
router.get("/machine-sns/:id", authenticate, machineSnController.getById);
router.get("/machine-sns/by-sn/:sn", authenticate, machineSnController.getBySn);

// ===================================================================
// 仅管理员可访问的路由
// ===================================================================
router.post(
  "/machine-sns",
  authenticate,
  adminOnly,
  machineSnController.create,
);
router.put(
  "/machine-sns/:id",
  authenticate,
  adminOnly,
  machineSnController.update,
);
router.delete(
  "/machine-sns/:id",
  authenticate,
  adminOnly,
  machineSnController.remove,
);

// 导出路由对象
module.exports = router;
