/**
 * 步骤配置表
 * 定义维修工单各环节的默认负责组，支持动态调整
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const StepConfig = sequelize.define(
  "StepConfig",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: "主键",
    },
    step_name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      comment: "步骤名称（如 create / check / repair / ship 等）",
    },
    default_group_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "默认负责的用户组 ID",
    },
    current_group_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "当前生效的负责组 ID（可动态修改）",
    },
    order_index: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "排序顺序",
    },
  },
  {
    tableName: "step_configs",
    indexes: [{ fields: ["step_name"] }],
  },
);

module.exports = StepConfig;
