/**
 * ===========================================================================
 * 文件：models/index.js
 * 作用：Sequelize 模型汇总入口
 *      负责：
 *        1. 导入所有模型
 *        2. 执行模型关联定义（通过 ./associations/ 下的文件）
 *        3. 提供数据库同步函数 syncDB
 *        4. 默认管理员账号初始化
 *      被 app.js 通过 const { syncDB } = require("./models") 引入
 * ===========================================================================
 */

const sequelize = require("../config/database");

// ==================== 导入所有模型 ====================
const User = require("./USER/User");
const Group = require("./USER/Group");
const UserGroup = require("./USER/UserGroup");

const Item = require("./PRODUCT/Item");
const MachineSn = require("./PRODUCT/MachineSn");
const MachinePartLink = require("./PRODUCT/MachinePartLink");

const Customer = require("./CUSTOMER/Customer");

const RepairOrder = require("./ORDER/RepairOrder");
const PurchaseOrder = require("./ORDER/PurchaseOrder");
const SalesOrder = require("./ORDER/SalesOrder");
const ReturnFactoryRecord = require("./ORDER/ReturnFactoryRecord");
const OutboundOrder = require("./ORDER/OutboundOrder");
const RepairStep = require("./ORDER/RepairStep");
const StepConfig = require("./ORDER/StepConfig");

// ==================== 执行关联定义 ====================
// 关联关系已拆分至 associations/ 目录，此处按模块引入执行
require("./associations/user");
require("./associations/product");
require("./associations/order");

// ==================== 数据库同步函数 ====================
/**
 * syncDB - 同步所有模型到数据库
 * 使用 alter: true 自动更新表结构（仅开发环境使用）
 * 同时检查并创建默认管理员账号
 */
const syncDB = async () => {
  try {
    // 1. 同步所有模型（建表/更新表结构）
    await sequelize.sync({ alter: true });
    console.log("✅ FROM：model/index——所有模型已同步到数据库（alter 模式）");

    // 2. 初始化默认管理员用户
    const adminUser = process.env.DEFAULT_ADMIN_USERNAME;
    const adminPass = process.env.DEFAULT_ADMIN_PASSWORD;
    const adminPhone = process.env.DEFAULT_ADMIN_PHONE;

    if (adminUser && adminPass && adminPhone) {
      const existingUser = await User.findOne({ where: { username: "wwxrx" } });
      if (!existingUser) {
        await User.create({
          username: adminUser,
          password: adminPass, // 明文密码，beforeSave 钩子自动加密
          phonenumber: adminPhone,
          status: 1,
        });
        console.log(`✅ 默认管理员 '${adminUser}' 已创建`);
      } else {
        console.log(`ℹ️ 默认管理员 '${adminUser}' 已存在，跳过创建`);
      }
    }
  } catch (error) {
    console.error("❌ FROM：model/index——数据库连接或同步失败:", error);
    throw error; // 向上抛出，让 app.js 中的 catch 捕获
  }
};

// ==================== 统一导出 ====================
module.exports = {
  // 数据库连接实例
  sequelize,

  // USER 模块
  User,
  Group,
  UserGroup,

  // PRODUCT 模块
  Item,
  MachineSn,
  MachinePartLink,

  // CUSTOMER 模块
  Customer,

  // ORDER 模块
  RepairOrder,
  PurchaseOrder,
  SalesOrder,
  ReturnFactoryRecord,
  OutboundOrder,
  RepairStep,
  StepConfig,

  // 同步函数
  syncDB,
};
