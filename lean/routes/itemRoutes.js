// routes/itemRoutes.js
// ===================================================================
// 商品管理路由
// 接口说明：
// 1. GET /api/items — 获取商品列表（分页+搜索，所有登录用户）
// 2. GET /api/items/:id — 获取商品详情（含兼容配件）
// 3. GET /api/items/:id/parts — 获取某型号的兼容配件列表
// 4. POST /api/admin/items — 创建商品（仅管理员）
// 5. PUT /api/admin/items/:id — 更新商品（仅管理员）
// 6. DELETE /api/admin/items/:id — 删除商品（仅管理员）
// 7. POST /api/admin/items/:id/parts — 配置兼容配件（仅管理员）
// ===================================================================

// 导入 Express 路由对象
const express = require("express");
const router = express.Router();

// 导入认证中间件
const { authenticate } = require("../middleware/authMiddleware");

// 导入商品管理控制器
const itemController = require("../controllers/itemController");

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
router.get("/items", authenticate, itemController.list);
router.get("/items/:id", authenticate, itemController.getById);
router.get("/items/:id/parts", authenticate, itemController.getCompatibleParts);

// ===================================================================
// 仅管理员可访问的路由
// ===================================================================
router.post("/items", authenticate, adminOnly, itemController.create);
router.put("/items/:id", authenticate, adminOnly, itemController.update);
router.delete("/items/:id", authenticate, adminOnly, itemController.remove);
router.post(
  "/items/:id/parts",
  authenticate,
  adminOnly,
  itemController.setCompatibleParts,
);

// 导出路由对象
module.exports = router;
