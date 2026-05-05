/**
 * ===========================================================================
 * 文件：app.js
 * 测试文本
 * 作用：Express 应用的主入口文件（由 server.js 引入）
 *      负责：
 *        1. 加载环境变量
 *        2. 创建 Express 应用实例
 *        3. 注册全局中间件（日志、跨域、解析请求体等）
 *        4. 配置静态文件服务
 *        5. 挂载子路由（如认证路由）
 *        6. 同步数据库模型
 *        7. 配置 404 和全局错误处理
 * ===========================================================================
 */
// -------------------- 1. 加载环境变量 --------------------
// dotenv 模块会读取项目根目录下的 .env 文件，并将其中的键值对加载到 process.env 中。
// 例如 .env 中的 DB_PASSWORD=123456 可以通过 process.env.DB_PASSWORD 访问。
// 通常这是 app.js 中的第一行代码，确保后续所有地方都能使用环境变量。
require("dotenv").config();
// -------------------- 2. 导入第三方模块和内置模块 --------------------
const express = require("express"); //导入 Express 框架
const cors = require("cors"); //导入 cors 中间件
const morgan = require("morgan"); //	导入 morgan 日志中间件
const path = require("path"); //导入 Node.js 内置模块 path

// -------------------- 3. 导入自定义模块 --------------------
// 从 models 目录下的 index.js 导入数据库同步函数\
const { syncDB } = require("./models");

/* 创建 Express 应用实例
app 对象的主要方法：
app.use()：挂载中间件或子路由。
app.get()、app.post() 等：定义路由处理函数。
app.listen()：启动 HTTP 服务器（我们在 server.js 中使用）。*/
const app = express();

// ==================== 5. 注册全局中间件（按执行顺序排列） ====================
// 中间件本质上是一个函数，它在请求到达最终路由之前对请求/响应对象进行处理。
// 中间件的注册顺序非常重要：请求会依次经过下面每个 use 注册的中间件。

// --- 5.1 日志中间件 ---
// morgan 用于在控制台输出所有 HTTP 请求的简要信息，格式为 'dev'（带颜色和响应时间）。
// 例如：GET /api/auth/me 200 5.432 ms - 45
app.use(morgan("dev"));

// --- 5.2 跨域中间件 ---
// cors() 默认允许所有来源的跨域请求（开发阶段很方便，生产环境应配置具体白名单）。
// 它会在响应头中添加 Access-Control-Allow-Origin 等字段，解决浏览器同源策略限制。
app.use(cors());

// --- 5.3 请求体解析中间件 ---
// express.json() 会解析请求头中 Content-Type 为 application/json 的请求体，
// 并将解析后的 JavaScript 对象挂载到 req.body 上，方便在路由中直接使用。
app.use(express.json());

// express.urlencoded() 解析传统的表单提交数据（Content-Type: application/x-www-form-urlencoded），
// extended: true 允许解析复杂的嵌套对象。
app.use(express.urlencoded({ extended: true }));

// --- 5.4 静态文件服务中间件 ---
// express.static() 会托管指定目录下的静态资源（HTML、CSS、图片等）。
// 例如，当访问 http://localhost:3000/index.html 时，会自动返回 public/index.html 文件。
// path.join(__dirname, "public") 会生成一个绝对路径，确保在不同操作系统下都能正确工作。
app.use(express.static(path.join(__dirname, "public")));

// ==================== 6. 同步数据库模型 ====================
// 调用从 models/index.js 导入的 syncDB 异步函数。
// syncDB 会测试数据库连接并自动根据模型定义创建/更新表结构（因为使用了 alter: true）。
// 注意：这里没有 await，因为同步操作是异步的，但不需要等待它完成才继续往下执行。
//      服务器启动和数据库同步可以并行进行，同步失败不会影响服务器监听。
syncDB().catch((err) => {
  // 如果同步过程中出现致命错误（例如连接失败），会在控制台输出详细信息。
  console.error("数据库同步失败，请检查配置:", err);
});
// ==================== 7. 挂载业务路由 ====================
// ------------------------------------------
// 7.1 导入所有路由模块
// ------------------------------------------
const authRoutes = require("./routes/authRoutes");
const userManageRoutes = require("./routes/userManageRoutes");
const groupManageRoutes = require("./routes/groupManageRoutes");
const itemRoutes = require("./routes/itemRoutes");
const machineSnRoutes = require("./routes/machineSnRoutes");
const customerRoutes = require("./routes/customerRoutes");
const repairOrderRoutes = require("./routes/repairOrderRoutes");
const purchaseOrderRoutes = require("./routes/purchaseOrderRoutes");
const salesOrderRoutes = require("./routes/salesOrderRoutes");
const outboundOrderRoutes = require("./routes/outboundOrderRoutes");
const stepConfigRoutes = require("./routes/stepConfigRoutes");

// ------------------------------------------
// 7.2 挂载所有业务路由
// ------------------------------------------

// --- 认证模块（无需登录）---
app.use("/api/auth", authRoutes);

// --- 用户管理（管理员）---
app.use("/api/admin", userManageRoutes);

// --- 用户组管理（普通用户 + 管理员）---
app.use("/api/groups", groupManageRoutes);
app.use("/api/admin/groups", groupManageRoutes);

// --- 商品管理（所有登录用户可查，管理员CRUD）---
app.use("/api", itemRoutes);
app.use("/api/admin", itemRoutes);

// --- 设备流转档案管理（所有登录用户可查，管理员CRUD）---
app.use("/api", machineSnRoutes);
app.use("/api/admin", machineSnRoutes);

// --- 客户管理（所有登录用户可查，管理员CRUD）---
app.use("/api", customerRoutes);
app.use("/api/admin", customerRoutes);

// --- 维修工单管理（含步骤记录和返厂记录）---
app.use("/api", repairOrderRoutes);
app.use("/api/admin", repairOrderRoutes);

// --- 进货工单管理 ---
app.use("/api", purchaseOrderRoutes);
app.use("/api/admin", purchaseOrderRoutes);

// --- 销售工单管理 ---
app.use("/api", salesOrderRoutes);
app.use("/api/admin", salesOrderRoutes);

// --- 出货单管理 ---
app.use("/api", outboundOrderRoutes);
app.use("/api/admin", outboundOrderRoutes);

// --- 步骤配置管理（仅管理员）---
app.use("/api/admin", stepConfigRoutes);

// ==================== 404 处理 ====================
// 当所有路由和中间件都无法匹配客户端请求时，执行此中间件。
// 注意：这个中间件必须注册在所有路由的**最后**，因为它会拦截所有未处理的请求。
app.use((req, res, next) => {
  res.status(404).json({
    message: "请求的资源不存在",
    method: req.method,
    path: req.path,
  });
});

// ==================== 9. 全局错误处理中间件 ====================
// 这是一个特殊的中间件：它的函数签名有四个参数 (err, req, res, next)。
// Express 识别到四个参数时，会将其作为错误处理中间件，专门捕获前面所有中间件/路由中抛出的错误（例如通过 next(err) 传递的错误）。
// 这能防止服务器因未捕获的异常而崩溃。
app.use((err, req, res, next) => {
  // 在控制台打印完整的错误堆栈，方便开发人员定位问题。
  console.error("服务器内部错误：", err.stack);
  res.status(500).json({
    message: "服务器内部错误，请稍后重试",
  });
});

// -------------------- 10. 输出启动日志并导出 app --------------------
// 这行日志仅用于确认 app.js 被正确加载和执行（在 server.js require 时打印）。
console.log("✅ app.js 配置完成，中间件及路由已就绪。");

//被server.js引用时返回的app对象
module.exports = app;
