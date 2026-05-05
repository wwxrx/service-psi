/**
 * 售后维修工单模型
 * 记录客户的维修请求及处理过程
 * status 驱动流程，repair_path 决定走哪条维修路径
 * parent_order 用于追溯上游工单（如进货单）
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const RepairOrder = sequelize.define(
  "RepairOrder",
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
      comment: "工单编号（自动生成）",
    },
    status: {
      type: DataTypes.ENUM(
        "created", // 已建单
        "checking", // 检测中
        "pending_confirm", // 待客户确认
        "repairing", // 维修中
        "repaired", // 已维修
        "shipped", // 已发货
        "closed", // 已闭单
      ),
      defaultValue: "created",
      comment: "工单状态",
    },
    warranty_type: {
      type: DataTypes.ENUM("in_warranty", "out_warranty", "unknown"),
      defaultValue: "unknown",
      comment: "保修类型",
    },
    repair_path: {
      type: DataTypes.ENUM(
        "direct", // 直接维修
        "return_factory", // 返厂维修
        "order_parts", // 订货维修
        "existing_parts", // 现有配件维修
      ),
      allowNull: true,
      comment: "维修路径",
    },
    parent_order_type: {
      type: DataTypes.STRING(30),
      allowNull: true,
      comment: "父工单类型（如 purchase / sales）",
    },
    parent_order_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "父工单 ID",
    },
    customer_id: {
      type: DataTypes.STRING(36),
      allowNull: true,
      references: {
        model: "customers",
        key: "id",
      },
      onDelete: "SET NULL",
      comment: "客户 ID",
    },
    machine_model: {
      type: DataTypes.STRING(50),
      allowNull: false,
      comment: "机器型号",
    },
    machine_sn: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: "机器 SN（允许不在库）",
    },
    problem_description: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "客户问题描述",
    },
    check_result: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "检测结果",
    },
    repair_note: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "维修备注",
    },
    quoted_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: "报价金额",
    },
    final_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      comment: "最终收费",
    },
    is_paid: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: "是否已收款",
    },
    tracking_out: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: "发货快递单号",
    },
    factory_platform_done: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: "工厂平台是否已填写",
    },
    assigned_to: {
      type: DataTypes.STRING(36),
      allowNull: true,
      comment: "当前负责人（users.id）",
    },
    created_by: {
      type: DataTypes.STRING(36),
      allowNull: false,
      comment: "建单人 ID",
    },
    closed_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "闭单时间",
    },
  },
  {
    tableName: "repair_orders",
    indexes: [
      { fields: ["order_no"] },
      { fields: ["status"] },
      { fields: ["customer_id"] },
      { fields: ["machine_sn"] },
      { fields: ["assigned_to"] },
      { fields: ["parent_order_type", "parent_order_id"] },
    ],
  },
);

module.exports = RepairOrder;
