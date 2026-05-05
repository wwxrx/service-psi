/**
 * 进货工单模型
 * 用于记录配件/机器的采购入库
 * parent_order 可关联维修工单（维修驱动的订货）或销售工单等
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const PurchaseOrder = sequelize.define(
  "PurchaseOrder",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: "主键",
    },
    order_no: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,
      comment: "进货单号",
    },
    parent_order_type: {
      type: DataTypes.STRING(30),
      allowNull: true,
      comment: "父工单类型（如 repair）",
    },
    parent_order_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "父工单 ID",
    },
    item_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "items",
        key: "id",
      },
      onDelete: "RESTRICT",
      comment: "进货商品型号 ID",
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      comment: "进货数量",
    },
    supplier: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: "供应商名称",
    },
    status: {
      type: DataTypes.ENUM("pending", "ordered", "received"),
      defaultValue: "pending",
      comment: "进货状态",
    },
    created_by: {
      type: DataTypes.STRING(36),
      allowNull: false,
      comment: "创建人 ID",
    },
    received_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "到货时间",
    },
  },
  {
    tableName: "purchase_orders",
    indexes: [
      { fields: ["order_no"] },
      { fields: ["item_id"] },
      { fields: ["status"] },
      { fields: ["parent_order_type", "parent_order_id"] },
    ],
  },
);

module.exports = PurchaseOrder;
