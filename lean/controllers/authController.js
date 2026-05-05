// ===================================================================
// 文件名：authController.js
// 作用：处理用户认证相关的业务逻辑（注册、登录、获取当前用户信息）
// ===================================================================

// 1. 从 models 目录中index.js导入我们定义的三个数据模型
//    User       - 用户表模型
//    Group      - 用户组表模型
//    UserGroup  - 用户和组的关联表模型（中间表）
const { UUID } = require("sequelize");
const { User, Group, UserGroup } = require("../models");
// 2. 导入 jsonwebtoken 库，用于生成和验证 JWT（JSON Web Token）
//    JWT 是一种用于在客户端和服务器之间安全传输用户信息的令牌
const jwt = require("jsonwebtoken");
// ===================================================================
// 辅助函数：生成 JWT 令牌
// 参数：user - 一个包含用户信息的对象（通常从数据库查出的 user 实例）
// 返回值：一个签名的 JWT 字符串
// ===================================================================
const generateToken = (user) => {
  // 3. 定义要放入令牌中的负载（payload）数据
  //    通常只放一些不敏感但能标识用户身份的信息，比如用户ID、用户名、状态
  const payload = {
    uuid: user.uuid, // 用户ID
    username: user.username, // 用户名
    status: user.status, // 账号状态（1=正常，0=禁用）
    phonenumber: user.phonenumber,
    is_admin: user.is_admin, // 是否管理员
  };
  // 4. 调用 jwt.sign() 方法生成令牌
  //    第一个参数：payload 负载数据
  //    第二个参数：JWT 密钥，从环境变量 process.env.JWT_SECRET 读取（绝对不能硬编码在代码里！）
  //    第三个参数：选项对象，这里设置令牌有效期为 7 天（'7d'）
  //    返回值：一个由三部分组成的字符串，例如 "xxxxx.yyyyy.zzzzz"
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "7d" });
};

// ===================================================================
// 导出对象：包含三个方法（register, login, getCurrentUser）
// 这些方法会作为路由的回调函数使用
// ===================================================================

// -------------------------------------------------------------------
// 方法1：用户注册
// 对应路由：POST /api/auth/register
// -------------------------------------------------------------------
//向外部导出一个名叫 register 的异步函数，这个函数专门用来处理客户端发来的请求 req 和回复用的响应 res
exports.register = async (req, res) => {
  // 5. 使用 try...catch 包裹异步操作，以便统一捕获错误
  try {
    // 6. 从请求体（req.body）中解构出前端提交的字段
    //    req.body 之所以有值，是因为在 app.js 中使用了 express.json() 中间件解析 JSON 请求体
    const { username, password, phonenumber } = req.body;

    // 7. 检查用户名是否已经被占用
    //    User.findOne() 是 Sequelize 提供的查询方法，它会返回第一个匹配的记录
    //    这里查询条件是 where: { username: username }
    const existingUser = await User.findOne({ where: { username } });

    // 8. 如果 existingUser 不为 null，说明用户名已存在
    if (existingUser) {
      // 9. 返回 HTTP 状态码 400（Bad Request）和错误信息，并立即终止函数执行
      return res.status(400).json({ message: "用户名已被占用" });
    }

    // 10. 创建新用户
    //     User.create() 会向数据库的 users 表插入一条新记录
    //     注意：这里的 password_hash 字段对应的是我们传入的 password 变量
    //     在 User 模型中定义了 beforeSave 钩子，会自动将明文密码加密后存入 password_hash 字段
    const newUser = await User.create({
      username, // 用户名
      password: password, // 明文密码（会被钩子加密）
      phonenumber, // 真实姓名（可选）
    });

    // 15. 调用 generateToken 函数为新注册的用户生成一个 JWT 令牌
    const token = generateToken(newUser);

    // 16. 返回 HTTP 状态码 201（Created）表示资源创建成功，并附带令牌和用户基本信息
    res.status(201).json({
      message: "注册成功",
      token, // JWT 令牌
      user: {
        uuid: newUser.uuid,
        username: newUser.username,
        phonenumber: newUser.phonenumber,
      },
    });
  } catch (error) {
    // 17. 如果 try 块中的任何异步操作出错（比如数据库连接失败、字段校验失败等），会跳到这里
    //     使用 console.error 打印详细错误信息，方便开发调试
    console.error("注册错误:", error);

    // 18. 返回 HTTP 状态码 500（Internal Server Error），提示服务器内部错误
    //     注意：生产环境中不应将具体错误信息返回给客户端，避免泄露敏感信息
    res.status(500).json({ message: "服务器内部错误" });
  }
};

// -------------------------------------------------------------------
// 方法2：用户登录
// 对应路由：POST /api/auth/login
// -------------------------------------------------------------------
exports.login = async (req, res) => {
  try {
    // 19. 从请求体中解构出用户名和密码
    const { username, password } = req.body;

    // 20. 根据用户名查找用户
    //     使用 findOne() 查询，同时通过 include 选项预加载用户所属的用户组信息
    //     这样查出来的 user 对  象会包含一个 groups 数组，存放该用户关联的所有组
    const user = await User.findOne({
      where: { username }, // 查询条件：用户名匹配
      include: {
        //关联查询
        model: Group, // 关联的模型是 Group
        as: "groups", // 使用我们在关联时定义的别名 "groups"
        attributes: ["id", "group_name", "path"], // 只返回组的这三个字段
        through: { attributes: [] }, // 不返回中间表（user_groups）的任何字段
      },
    });

    // 21. 如果 user 为 null，说明用户名不存在
    if (!user) {
      // 为了安全性，不明确提示是用户名错误还是密码错误，统一返回“用户名或密码错误”
      return res.status(401).json({ message: "用户名或密码错误" });
    }

    // 22. 检查账号状态是否为正常（status === 1）
    //     如果状态不为1（例如被管理员禁用），则拒绝登录
    if (user.status !== 1) {
      return res.status(403).json({ message: "账号已被停用，请联系管理员" });
    }

    // 23. 调用 User 模型实例上的 validatePassword 方法来验证密码
    //     这个方法是我们自己在 User.js 中定义的，内部使用 bcrypt.compare() 比较明文和哈希
    const isValid = await user.validatePassword(password);

    // 24. 如果密码不匹配
    if (!isValid) {
      return res.status(401).json({ message: "用户名或密码错误" });
    }

    // 25. 登录成功，生成新的 JWT 令牌
    const token = generateToken(user);

    // 26. 返回 200 状态码，携带令牌和用户信息（包含所属组）
    res.json({
      message: "登录成功",
      token,
      user: {
        uuid: user.uuid,
        username: user.username,
        phonenumber: user.phonenumber,
        groups: user.groups, // 用户所属的组列表，已在查询时通过 include 预加载
        status: user.status,
        is_admin: user.is_admin, // 是否管理员
      },
    });
  } catch (error) {
    // 27. 捕获并记录错误
    console.error("登录错误:", error);
    // 28. 返回服务器错误响应
    res.status(500).json({ message: "服务器内部错误" });
  }
};

// -------------------------------------------------------------------
// 方法3：获取当前登录用户的信息
// 对应路由：GET /api/auth/me （需要携带有效的 JWT 令牌）
// 注意：此方法必须在 authenticate 中间件之后执行，因为需要用到 req.user
// -------------------------------------------------------------------
exports.getCurrentUser = async (req, res) => {
  try {
    // 29. req.user 是由 authMiddleware 中间件在验证 JWT 后挂载的
    //     它包含了令牌负载中的信息，例如 { id, username, status }
    //     我们使用其中的 id 去数据库中查询最新的用户数据
    const user = await User.findByPk(req.user.uuid, {
      // 同样预加载用户组信息
      include: {
        model: Group,
        as: "groups",
        attributes: ["id", "group_name", "path"],
        through: { attributes: [] },
      },
    });

    // 30. 如果用户不存在（比如账号在生成令牌后被删除了）
    if (!user) {
      return res.status(404).json({ message: "用户不存在" });
    }

    // 31. 返回用户信息（不包含密码等敏感字段）
    res.json({
      user: {
        uuid: user.uuid,
        username: user.username,
        phonenumber: user.phonenumber,
        groups: user.groups,
        status: user.status,
        is_admin: user.is_admin,
      },
    });
  } catch (error) {
    // 32. 错误处理
    console.error("获取用户信息错误:", error);
    res.status(500).json({ message: "服务器内部错误" });
  }
};
