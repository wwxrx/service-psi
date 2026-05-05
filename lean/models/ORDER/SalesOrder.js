/**
 * 销售工单模型
 * 记录向客户出售商品（机器/配件）的信息
 * parent_order 可追溯至维修工单（若因维修产生销售）等
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const SalesOrder = sequelize.define(
  "SalesOrder",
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
      comment: "销售单号",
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
    customer_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "customers",
        key: "id",
      },
      onDelete: "RESTRICT",
      comment: "购买客户 ID",
    },
    item_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "items",
        key: "id",
      },
      onDelete: "SET NULL",
      comment: "销售商品型号 ID（可空，避免删除商品后报错）",
    },
    quantity: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
      comment: "销售数量",
    },
    unit_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: "单价",
    },
    total_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: "总价",
    },
    tracking_out: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: "发货快递单号",
    },
    is_paid: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: "是否已收款",
    },
    created_by: {
      type: DataTypes.STRING(36),
      allowNull: false,
      comment: "创建人 ID",
    },
    shipped_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "发货时间",
    },
  },
  {
    tableName: "sales_orders",
    indexes: [
      { fields: ["order_no"] },
      { fields: ["customer_id"] },
      { fields: ["parent_order_type", "parent_order_id"] },
    ],
  },
);

module.exports = SalesOrder;
