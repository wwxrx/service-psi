/**
 * 设备流转档案表
 * 每一条记录代表一个具有唯一序列号的设备或配件（无论当前是否在库）
 * 通过 current_order_type + current_order_id 关联最后一个操作工单
 * 工单链的 parent_order 追溯可还原完整流转历史
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const MachineSn = sequelize.define(
  "MachineSn",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: "主键",
    },
    item_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "items",
        key: "id",
      },
      onDelete: "RESTRICT",
      comment: "关联的商品型号 ID（items.id）",
    },
    sn: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      comment: "设备唯一序列号",
    },
    current_status: {
      type: DataTypes.ENUM(
        "in_stock", // 在库
        "repairing", // 维修中
        "repaired", // 已维修
        "sold", // 已售
        "customer_property", // 客户财产（暂存）
        "scrapped", // 已报废
      ),
      defaultValue: "in_stock",
      comment: "当前状态",
    },
    current_order_type: {
      type: DataTypes.STRING(30),
      allowNull: true,
      comment: "最后关联工单类型（repair / purchase / sales）",
    },
    current_order_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "最后关联工单 ID",
    },
    customer_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "customers",
        key: "id",
      },
      onDelete: "SET NULL",
      comment: "当前归属客户 ID（若为客户财产）",
    },
    warranty_exp: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      comment: "保修到期日",
    },
    purchased_at: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      comment: "购入日期",
    },
    note: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "备注",
    },
  },
  {
    tableName: "machine_sns",
    indexes: [
      { fields: ["item_id"] },
      { fields: ["current_status"] },
      { fields: ["current_order_type", "current_order_id"] },
      { fields: ["customer_id"] },
    ],
  },
);

module.exports = MachineSn;
