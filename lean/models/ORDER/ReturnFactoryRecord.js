/**
 * 返厂记录模型
 * 关联维修工单，记录寄出、工厂报价、客户确认、寄回的全过程
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const ReturnFactoryRecord = sequelize.define(
  "ReturnFactoryRecord",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: "主键",
    },
    repair_order_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "repair_orders",
        key: "id",
      },
      onDelete: "CASCADE",
      comment: "关联维修工单 ID",
    },
    tracking_out: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: "寄出快递单号",
    },
    factory_quote: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: "工厂报价金额",
    },
    customer_confirmed: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: "客户是否确认报价",
    },
    tracking_back: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: "寄回快递单号",
    },
    received_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "收货时间",
    },
    note: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "备注",
    },
  },
  {
    tableName: "return_factory_records",
    indexes: [{ fields: ["repair_order_id"] }],
  },
);

module.exports = ReturnFactoryRecord;
