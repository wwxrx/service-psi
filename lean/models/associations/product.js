/**
 * ===========================================================================
 * 文件：models/associations/product.js
 * 作用：定义商品（Item）、设备流转档案（MachineSn）、
 *       机器型号-配件多对多中间表（MachinePartLink）之间的关联关系
 *      此文件在 models/index.js 中被 require 执行，无需手动导出
 * ===========================================================================
 */

// 导入关联涉及的所有模型
const Item = require("../PRODUCT/Item");
const MachineSn = require("../PRODUCT/MachineSn");
const MachinePartLink = require("../PRODUCT/MachinePartLink");
const Customer = require("../CUSTOMER/Customer");

// ---------- 1. 机器型号 ↔ 配件 多对多自关联 ----------
// 通过 MachinePartLink 中间表实现 Item 表自关联
// MachinePartLink 表中使用 machine_model（字符串）而不是 item.id，
// 因为配件需要兼容整个型号（例如所有 A300E），而非某个具体 ID
Item.belongsToMany(Item, {
  through: { model: MachinePartLink, unique: false },
  foreignKey: "part_id", // 中间表中配件的外键（指向 items.id）
  otherKey: "machine_model", // 中间表中机器型号字段（对应 items.model）
  as: "compatible_machines", // 配件.compatible_machines → 查询该配件能用在哪些机型
});

Item.belongsToMany(Item, {
  through: { model: MachinePartLink, unique: false },
  foreignKey: "machine_model",
  otherKey: "part_id",
  as: "compatible_parts", // 机型.compatible_parts → 查询该机型兼容哪些配件
});

// ---------- 2. MachineSn 关联 ----------
// 一台具体设备属于一个商品型号（item_id）
MachineSn.belongsTo(Item, {
  foreignKey: "item_id",
  as: "item",
});
Item.hasMany(MachineSn, {
  foreignKey: "item_id",
  as: "serial_numbers",
});

// 一台设备可能归属于某个客户（customer_id，可为空）
MachineSn.belongsTo(Customer, {
  foreignKey: "customer_id",
  as: "customer",
});
Customer.hasMany(MachineSn, {
  foreignKey: "customer_id",
  as: "devices",
});
