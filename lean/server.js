//这句话是让 Node.js 去执行一遍 app.js 文件里的代码，然后把该文件即（module.exports) 导出的那个东西，赋值给常量 app。”
const app = require("./app.js");
const sequelize = require("./config/database.js");

// 定义端口号（优先使用环境变量
const PORT = process.env.PORT;

// 启动服务器，让它开始监听请求
app.listen(PORT, "::", () => {
  console.log(`🚀 服务器已启动，访问地址：http://web.wwxrx.top:${PORT}`);
});
