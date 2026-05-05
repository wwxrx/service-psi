/**
 * 机器型号与配件多对多关联中间表
 * 记录某个机器型号（machine_model）兼容哪些配件（part_id）
 * machine_model 为字符串，对应 items 表中 type='machine_model' 的 model 字段
 * part_id 为配件型号在 items 表中的 ID
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const MachinePartLink = sequelize.define(
  "MachinePartLink",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: "主键",
    },
    machine_model: {
      type: DataTypes.STRING(50),
      allowNull: false,
      comment: "机器型号（如 A300E）",
    },
    part_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "items",
        key: "id",
      },
      onDelete: "CASCADE",
      comment: "配件型号 ID",
    },
  },
  {
    tableName: "machine_part_links",
    indexes: [
      {
        unique: true,
        fields: ["machine_model", "part_id"],
      },
    ],
  },
);

module.exports = MachinePartLink;
