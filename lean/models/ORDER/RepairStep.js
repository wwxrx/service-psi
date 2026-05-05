/**
 * 维修工单步骤流转记录
 * 每完成一步操作，在此表中插入一条记录，以便追溯历史
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const RepairStep = sequelize.define(
  "RepairStep",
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
    step_name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      comment: "步骤名称（如 建单、检测、维修、发货等）",
    },
    group_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "负责此步骤的用户组 ID",
    },
    operator_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: "操作人 ID",
    },
    action: {
      type: DataTypes.STRING(50),
      allowNull: false,
      comment: "执行动作（如 submit / approve / complete）",
    },
    comment: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "操作备注",
    },
  },
  {
    tableName: "repair_steps",
    indexes: [
      { fields: ["repair_order_id"] },
      { fields: ["operator_id"] },
      { fields: ["created_at"] },
    ],
  },
);

module.exports = RepairStep;
