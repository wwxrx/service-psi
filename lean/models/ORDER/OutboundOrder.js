/**
 * 出货单模型
 * 记录从仓库发出的配件或机器，可关联维修工单或销售工单
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const OutboundOrder = sequelize.define(
  "OutboundOrder",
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
      comment: "出货单号",
    },
    parent_order_type: {
      type: DataTypes.STRING(30),
      allowNull: true,
      comment: "关联工单类型（repair / sales 等）",
    },
    parent_order_id: {
      type: DataTypes.STRING(36),
      allowNull: true,
      comment: "关联工单 ID",
    },
    item_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "items",
        key: "id",
      },
      onDelete: "RESTRICT",
      comment: "出货商品型号 ID",
    },
    sn_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "machine_sns",
        key: "id",
      },
      onDelete: "SET NULL",
      comment: "具体发出的 SN ID（若该型号有序列号管理）",
    },
    quantity: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
      comment: "出货数量",
    },
    tracking_out: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: "发货快递单号",
    },
    shipped_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "实际发货时间",
    },
    created_by: {
      type: DataTypes.STRING(36),
      allowNull: false,
      comment: "创建人 ID",
    },
  },
  {
    tableName: "outbound_orders",
    indexes: [
      { fields: ["order_no"] },
      { fields: ["item_id"] },
      { fields: ["sn_id"] },
      { fields: ["parent_order_type", "parent_order_id"] },
    ],
  },
);

module.exports = OutboundOrder;
