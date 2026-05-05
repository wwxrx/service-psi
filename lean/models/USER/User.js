/* 用户模型定义
 * 存放于 models/USER/ 目录下
 * 用于映射数据库中的 users 表
 * 密码加密逻辑已移至 API 层处理，模型层仅存储加密后的密文
 */

// 导入已配置好的 Sequelize 数据库连接实例
const bcrypt = require("bcryptjs");
const sequelize = require("../../config/database");

// 从 sequelize 包中解构出 DataTypes 工具对象，用于定义字段类型
const { DataTypes } = require("sequelize");

// 调用 sequelize.define 方法定义模型
const User = sequelize.define(
  "User", // 模型名称（JavaScript 中使用）
  {
    uuid: {
      type: DataTypes.UUID, // 使用数据库原生 UUID 类型（存储 36 位字符串）
      defaultValue: DataTypes.UUIDV4, // 默认值自动生成 UUID v4，无需代码手动赋值
      primaryKey: true, // 设为主键
      comment: "用户唯一标识（UUID v4）",
    },
    username: {
      type: DataTypes.STRING(30), // 限制最大长度 30，与验证规则 len 上限一致
      allowNull: false, // 不允许为空
      unique: true, // 用户名唯一，自动创建唯一索引
      validate: {
        notEmpty: true, // 不能是空字符串
        len: [3, 30], // 长度必须在 3~30 之间
      },
      comment: "登录用户名，全局唯一",
    },
    password: {
      type: DataTypes.STRING(255), // bcrypt 哈希值固定 60 字符，预留足够长度
      allowNull: false,
      comment: "加密后的密码（bcrypt 哈希值）",
    },
    phonenumber: {
      type: DataTypes.STRING(20), // 国际号码可能较长，设置合理长度
      allowNull: false,
      comment: "手机号码",
    },
    status: {
      type: DataTypes.TINYINT,
      defaultValue: 1, // 1：正常，0：禁用
      comment: "账号状态：1-正常，0-禁用",
    },
    is_admin: {
      type: DataTypes.TINYINT,
      defaultValue: 0, // 0：普通用户，1：管理员
      comment: "是否管理员：0-普通用户，1-管理员",
    },
  },
  {
    tableName: "users", // 明确指定数据库表名
    hooks: {
      //钩子类型
      // 保存前自动加密密码（仅当密码字段被修改时）
      beforeSave: async (user) => {
        //保存数据前触发
        if (user.changed("password")) {
          //判断是否改了密码
          const salt = await bcrypt.genSalt(10); //生成一个复杂度10的盐
          user.password = await bcrypt.hash(user.password, salt); //将盐和密码一起hash计算，生成密文传入进去
        }
      },
    },
  },
);
// 给 User 模型的每一个实例 添加一个方法，用于验证用户输入的明文密码是否与数据库中存储的哈希密码匹配
User.prototype.validatePassword = async function (inputPassword) {
  return bcrypt.compare(inputPassword, this.password);
};
// 导出模型供其他模块使用
module.exports = User;
