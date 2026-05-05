// js/index.js
/**
 * 仪表盘页面逻辑
 * 检查登录状态、加载用户信息、显示用户组、处理退出登录
 * 管理员用户：额外显示用户管理入口和功能区域
 */

// DOM 加载完成后立即执行
document.addEventListener("DOMContentLoaded", async () => {
  // ---------- 1. 检查登录状态 ----------
  const token = getToken(); // 从 localStorage 获取 token
  if (!token) {
    // 没有 token，说明未登录，重定向到登录页
    window.location.href = "login.html";
    return;
  }

  // ---------- 2. 获取当前用户信息 ----------
  try {
    // 调用 /api/auth/me 接口，并要求携带 Authorization 头（auth: true）
    const data = await request("/api/auth/me", { auth: true });
    // 使用返回的用户数据渲染界面
    renderUserInterface(data.user);
  } catch (error) {
    // 如果获取失败（例如 token 过期），打印错误并提示用户，然后跳转到登录页
    console.error("获取用户信息失败:", error);
    showToast(error.message || "登录已过期，请重新登录", "error");
    setTimeout(() => {
      window.location.href = "login.html";
    }, 1500);
    return; // 终止后续执行
  }

  // ---------- 3. 绑定退出登录按钮 ----------
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      // 清除本地 token
      removeToken();
      // 提示已退出
      showToast("您已退出登录", "info");
      // 短暂延迟后跳转到登录页面
      setTimeout(() => {
        window.location.href = "login.html";
      }, 500);
    });
  }

  // ---------- 4. 绑定侧边栏导航按钮切换页面 ----------
  /**
   * 切换页面视图：隐藏所有 .page-view，只显示当前选中的那个
   * @param {string} pageId - 要显示的页面元素的 id（如 "pageViewHome"）
   */
  function switchPage(pageId) {
    // 获取所有 page-view 容器
    const pages = document.querySelectorAll(".page-view");
    pages.forEach((p) => p.classList.remove("active")); // 全部隐藏
    // 取消所有 sidebar-btn 的激活状态
    const sidebarBtns = document.querySelectorAll(".sidebar-btn");
    sidebarBtns.forEach((btn) => btn.classList.remove("active"));

    // 显示目标页面
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
      targetPage.classList.add("active"); // 显示目标页面
    }

    // 找到对应的侧边栏按钮并激活
    let targetBtnId = "";
    if (pageId === "pageViewHome") {
      targetBtnId = "sidebarHome";
    } else if (pageId === "pageViewGroups") {
      targetBtnId = "sidebarGroups";
    } else if (pageId === "pageViewUserManage") {
      targetBtnId = "sidebarUserManage";
    }
    const targetBtn = document.getElementById(targetBtnId);
    if (targetBtn) {
      targetBtn.classList.add("active"); // 激活按钮样式
    }
  }

  // 绑定主页按钮点击事件
  const sidebarHome = document.getElementById("sidebarHome");
  if (sidebarHome) {
    sidebarHome.addEventListener("click", () => {
      switchPage("pageViewHome"); // 切回主页视图
    });
  }

  // 绑定用户组管理按钮点击事件（所有登录用户可见）
  const sidebarGroups = document.getElementById("sidebarGroups");
  if (sidebarGroups) {
    sidebarGroups.addEventListener("click", () => {
      switchPage("pageViewGroups"); // 切换到用户组管理视图
      // 加载用户组树
      if (typeof loadGroupTree === "function") {
        loadGroupTree();
      }
    });
  }

  // 绑定用户管理按钮点击事件
  const sidebarUserManage = document.getElementById("sidebarUserManage");
  if (sidebarUserManage) {
    sidebarUserManage.addEventListener("click", () => {
      switchPage("pageViewUserManage"); // 切换到用户管理视图
      // 加载用户列表
      if (typeof loadUserList === "function") {
        loadUserList();
      }
    });
  }

  // ---------- 5. 定义页面渲染函数 ----------
  /**
   * 根据用户数据渲染页面各个部分
   * @param {object} user 从服务端返回的用户对象，包含 uuid, username, phonenumber, groups, status, is_admin
   */
  function renderUserInterface(user) {
    // --- 更新顶部欢迎语 ---
    const welcomeMessage = document.getElementById("welcomeMessage");
    if (welcomeMessage) {
      welcomeMessage.textContent = `欢迎回来，${user.username}！`;
    }

    // --- 更新头部导航栏中的用户名和头像 ---
    const headerUserName = document.getElementById("headerUserName");
    if (headerUserName) {
      headerUserName.textContent = user.username;
    }
    const userAvatar = document.getElementById("userAvatar");
    if (userAvatar) {
      // 头像显示用户名的第一个字符，并转为大写
      userAvatar.textContent = user.username.charAt(0).toUpperCase();
    }

    // ======== 用户组管理相关 ========
    // 设置 group-manage.js 中的 isAdmin 全局变量
    // 这样在渲染树节点时，管理员能看到增删改按钮，普通用户只能查看
    if (typeof isAdmin !== "undefined") {
      isAdmin = user.is_admin === 1;
    }

    // 如果当前用户是管理员，显示"新增根组"按钮
    if (user.is_admin === 1) {
      const btnAddRoot = document.getElementById("btnAddRootGroup");
      if (btnAddRoot) {
        btnAddRoot.style.display = ""; // 恢复显示
        // 绑定点击事件：打开新增模态框，无父组（创建根节点）
        btnAddRoot.addEventListener("click", () => {
          if (typeof openGroupModal === "function") {
            openGroupModal("create", null, null);
          }
        });
      }
    }

    // ======== 用户管理 ========
    // 管理员权限处理：显示用户管理入口
    if (user.is_admin === 1) {
      // 显示侧边栏中的"用户管理"按钮
      const sidebarUserManage = document.getElementById("sidebarUserManage");
      if (sidebarUserManage) {
        sidebarUserManage.style.display = ""; // 恢复显示
      }
      // 预先加载用户列表数据
      if (typeof loadUserList === "function") {
        loadUserList();
      }
    }

    // 默认激活主页视图
    switchPage("pageViewHome");

    // --- 渲染"个人信息"卡片 ---
    const userInfoBody = document.getElementById("userInfoBody");
    if (userInfoBody) {
      userInfoBody.innerHTML = `
        <div class="info-row">
            <span class="info-label">用户名</span>
            <span class="info-value">${escapeHTML(user.username)}</span>
        </div>
        <div class="info-row">
            <span class="info-label">手机号</span>
            <span class="info-value">${escapeHTML(user.phonenumber)}</span>
        </div>
        <div class="info-row">
            <span class="info-label">状态</span>
            <span class="info-value">
                <span class="status-badge ${user.status === 1 ? "active" : "disabled"}">
                    ${user.status === 1 ? "正常" : "已禁用"}
                </span>
            </span>
        </div>
        <div class="info-row">
            <span class="info-label">ID</span>
            <span class="info-value" style="font-size:0.75rem; word-break:break-all;">${escapeHTML(user.uuid)}</span>
        </div>
      `;
    }

    // --- 渲染"所属用户组"卡片 ---
    const groupsBody = document.getElementById("groupsBody");
    if (groupsBody) {
      if (user.groups && user.groups.length > 0) {
        const tags = user.groups
          .map(
            (group) => `
              <span class="group-tag">
                  <span class="tag-dot"></span>
                  ${escapeHTML(group.group_name)}
              </span>
            `,
          )
          .join("");
        groupsBody.innerHTML = `<div class="groups-list">${tags}</div>`;
      } else {
        groupsBody.innerHTML = '<p class="no-groups">暂无所属用户组</p>';
      }
    }
  }

  /**
   * 简单转义 HTML 特殊字符，防止 XSS 攻击
   * @param {string} str 需要转义的字符串
   * @returns {string} 转义后的字符串
   */
  function escapeHTML(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&" + "amp;")
      .replace(/</g, "&" + "lt;")
      .replace(/>/g, "&" + "gt;")
      .replace(/"/g, "&" + "quot;")
      .replace(/'/g, "&" + "#39;");
  }
});
