/**
 * 商品主表模型
 * 用于统一管理所有商品类型（耗材、机器型号、配件型号）
 * 通过 type 字段区分，has_sn 标记是否需要序列号管理
 * 树状分类通过 category_path（物化路径）实现，parent_id 留作冗余
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const Item = sequelize.define(
  "Item",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: "主键",
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: "商品名称（如 A300E、五防热敏纸）",
    },
    type: {
      type: DataTypes.ENUM(
        "consumable", // 耗材
        "machine_model", // 机器型号
        "part_with_sn", // 带 SN 配件
        "part_no_sn", // 无 SN 配件
      ),
      allowNull: false,
      comment: "商品类型：耗材/机器型号/带SN配件/无SN配件",
    },
    category_path: {
      type: DataTypes.STRING(255),
      allowNull: false,
      comment: "树状分类路径，例如 耗材/热敏纸/五防热敏纸",
    },
    has_sn: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: "是否需要序列号管理（机器型号、带SN配件为 true）",
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "库存数量（仅无SN商品使用）",
    },
    model: {
      type: DataTypes.STRING(50),
      allowNull: true,
      comment: "机器型号标识（仅 machine_model 类型使用，如 A300E）",
    },
    parent_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "父分类 ID（冗余，用于辅助重建树形，不强制外键）",
    },
  },
  {
    tableName: "items",
    indexes: [
      { fields: ["type"] },
      { fields: ["category_path"] },
      { fields: ["model"] },
      { fields: ["has_sn"] },
    ],
  },
);

module.exports = Item;
