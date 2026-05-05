/**
 * ===========================================================================
 * 文件：models/associations/order.js
 * 作用：定义所有工单相关模型之间的关联关系
 *       包含：RepairOrder、PurchaseOrder、SalesOrder、
 *             ReturnFactoryRecord、OutboundOrder、RepairStep、StepConfig
 *      此文件在 models/index.js 中被 require 执行，无需手动导出
 * ===========================================================================
 */

// 导入关联涉及的所有模型
const Customer = require("../CUSTOMER/Customer");
const Item = require("../PRODUCT/Item");
const MachineSn = require("../PRODUCT/MachineSn");
const RepairOrder = require("../ORDER/RepairOrder");
const PurchaseOrder = require("../ORDER/PurchaseOrder");
const SalesOrder = require("../ORDER/SalesOrder");
const ReturnFactoryRecord = require("../ORDER/ReturnFactoryRecord");
const OutboundOrder = require("../ORDER/OutboundOrder");
const RepairStep = require("../ORDER/RepairStep");
const StepConfig = require("../ORDER/StepConfig");
const Group = require("../USER/Group");

// ---------- 0. StepConfig（步骤配置）关联 ----------
// StepConfig 的两个组ID字段分别关联到 Group 表
StepConfig.belongsTo(Group, {
  foreignKey: "default_group_id",
  as: "defaultGroup",
});
StepConfig.belongsTo(Group, {
  foreignKey: "current_group_id",
  as: "currentGroup",
});

// ---------- 1. RepairOrder（维修工单）关联 ----------
RepairOrder.belongsTo(Customer, {
  foreignKey: "customer_id",
  as: "customer",
});
Customer.hasMany(RepairOrder, {
  foreignKey: "customer_id",
  as: "repair_orders",
});

// ---------- 2. PurchaseOrder（进货工单）关联 ----------
PurchaseOrder.belongsTo(Item, {
  foreignKey: "item_id",
  as: "item",
});
Item.hasMany(PurchaseOrder, {
  foreignKey: "item_id",
  as: "purchase_orders",
});

// ---------- 3. SalesOrder（销售工单）关联 ----------
SalesOrder.belongsTo(Customer, {
  foreignKey: "customer_id",
  as: "customer",
});
Customer.hasMany(SalesOrder, {
  foreignKey: "customer_id",
  as: "sales_orders",
});
SalesOrder.belongsTo(Item, {
  foreignKey: "item_id",
  as: "item",
});
Item.hasMany(SalesOrder, {
  foreignKey: "item_id",
  as: "sales_orders",
});

// ---------- 4. ReturnFactoryRecord（返厂记录）关联 ----------
// 一个维修工单最多有一个返厂记录（一对一）
ReturnFactoryRecord.belongsTo(RepairOrder, {
  foreignKey: "repair_order_id",
  as: "repair_order",
});
RepairOrder.hasOne(ReturnFactoryRecord, {
  foreignKey: "repair_order_id",
  as: "return_factory_record",
});

// ---------- 5. OutboundOrder（出货单）关联 ----------
OutboundOrder.belongsTo(Item, {
  foreignKey: "item_id",
  as: "item",
});
Item.hasMany(OutboundOrder, {
  foreignKey: "item_id",
  as: "outbound_orders",
});
OutboundOrder.belongsTo(MachineSn, {
  foreignKey: "sn_id",
  as: "sn",
});
MachineSn.hasMany(OutboundOrder, {
  foreignKey: "sn_id",
  as: "outbound_orders",
});

// ---------- 6. RepairStep（维修步骤记录）关联 ----------
RepairStep.belongsTo(RepairOrder, {
  foreignKey: "repair_order_id",
  as: "repair_order",
});
RepairOrder.hasMany(RepairStep, {
  foreignKey: "repair_order_id",
  as: "steps",
});

// ---------- 7. StepConfig（步骤配置）关联 ----------
// 步骤配置关联用户组：默认负责组 和 当前生效负责组
StepConfig.belongsTo(Group, {
  foreignKey: "default_group_id",
  as: "defaultGroup",
});
Group.hasMany(StepConfig, {
  foreignKey: "default_group_id",
  as: "defaultStepConfigs",
});

StepConfig.belongsTo(Group, {
  foreignKey: "current_group_id",
  as: "currentGroup",
});
Group.hasMany(StepConfig, {
  foreignKey: "current_group_id",
  as: "currentStepConfigs",
});
