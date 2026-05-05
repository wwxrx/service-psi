/**
 * 客户表（经销商和普通客户）
 * 用于工单关联、设备归属及客户自助查询
 * 通过 type 字段区分类型，phone 作为唯一查询标识
 */
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");
const bcrypt = require("bcryptjs");

const Customer = sequelize.define(
  "Customer",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      comment: "主键",
    },
    type: {
      type: DataTypes.ENUM("dealer", "normal"),
      allowNull: false,
      defaultValue: "normal",
      comment: "客户类型：dealer-经销商，normal-普通客户",
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      comment: "客户名称",
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
      comment: "手机号码（唯一，用于查询）",
    },
    address: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "地址",
    },
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: true,
      comment: "登录密码密文（客户自助查询用，可选）",
    },
    status: {
      type: DataTypes.TINYINT,
      defaultValue: 1,
      comment: "状态：1-正常，0-禁用",
    },
  },
  {
    tableName: "customers",
    hooks: {
      // 保存前自动加密密码
      beforeSave: async (customer) => {
        if (customer.changed("password_hash") && customer.password_hash) {
          const salt = await bcrypt.genSalt(10);
          customer.password_hash = await bcrypt.hash(
            customer.password_hash,
            salt,
          );
        }
      },
    },
  },
);

/**
 * 验证客户密码
 * @param {string} inputPassword 明文密码
 * @returns {boolean}
 */
Customer.prototype.validatePassword = async function (inputPassword) {
  if (!this.password_hash) return false;
  return bcrypt.compare(inputPassword, this.password_hash);
};

module.exports = Customer;
