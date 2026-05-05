/**
 * ===========================================================================
 * 文件：models/associations/user.js
 * 作用：定义用户（User）与用户组（Group）之间的多对多关联关系
 *      通过 UserGroup 中间表实现
 *      此文件在 models/index.js 中被 require 执行，无需手动导出
 * ===========================================================================
 */

// 导入关联涉及的所有模型
const User = require("../USER/User");
const Group = require("../USER/Group");
const UserGroup = require("../USER/UserGroup");

// ---------- User ↔ Group 多对多 ----------
User.belongsToMany(Group, {
  through: UserGroup, // 指定中间表模型
  foreignKey: "user_id", // 中间表中指向 User 的外键
  otherKey: "group_id", // 中间表中指向 Group 的外键
  as: "groups", // 别名：user.getGroups()、user.addGroups()
});

Group.belongsToMany(User, {
  through: UserGroup,
  foreignKey: "group_id",
  otherKey: "user_id",
  as: "users", // 别名：group.getUsers()、group.addUsers()
});
