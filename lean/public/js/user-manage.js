// js/user-manage.js
/**
 * 用户管理页面逻辑
 * 处理用户列表展示、分页搜索、新增、编辑、删除等操作
 * 该文件仅在管理员登录后由 index.js 加载相关功能
 *
 * 用户组分配功能：新增/编辑用户时可以从所有用户组中勾选分配
 */

// 当前分页状态（用于在翻页、搜索时保持状态）
let currentPage = 1; // 当前页码
let currentSearch = ""; // 当前搜索关键词
let editingUuid = null; // 正在编辑的用户 UUID，null 表示新增模式

// 缓存所有用户组列表（用于在模态框中渲染复选框）
// 格式：[{ id: 1, group_name: "管理员组", description: "..." }, ...]
let allGroups = [];

// DOM 加载完成后绑定事件
document.addEventListener("DOMContentLoaded", () => {
  // ---------- 绑定用户管理相关 DOM 元素的事件 ----------
  // 获取各 DOM 元素引用

  // 搜索输入框 - 防抖搜索（输入后延迟300ms自动搜索）
  const searchInput = document.getElementById("userSearchInput");
  if (searchInput) {
    let debounceTimer; // 防抖定时器
    searchInput.addEventListener("input", () => {
      // 清除上一次的定时器
      clearTimeout(debounceTimer);
      // 设置新的定时器，300ms 后执行搜索
      debounceTimer = setTimeout(() => {
        currentSearch = searchInput.value.trim(); // 获取搜索关键词
        currentPage = 1; // 搜索时回到第一页
        loadUserList(); // 重新加载用户列表
      }, 300);
    });
  }

  // 新增用户按钮 - 打开新增模态框
  const btnCreate = document.getElementById("btnCreateUser");
  if (btnCreate) {
    btnCreate.addEventListener("click", () => {
      openModal("create"); // 以新增模式打开模态框
    });
  }

  // 模态框取消按钮 - 关闭模态框
  const btnCancel = document.getElementById("btnModalCancel");
  if (btnCancel) {
    btnCancel.addEventListener("click", () => {
      closeModal(); // 关闭模态框
    });
  }

  // 点击模态框遮罩层 - 关闭模态框
  const modalOverlay = document.getElementById("userModal");
  if (modalOverlay) {
    modalOverlay.addEventListener("click", (e) => {
      // 只有点击遮罩层本身（不是内容区域）时才关闭
      if (e.target === modalOverlay) {
        closeModal();
      }
    });
  }

  // 用户表单提交 - 处理新增/编辑保存
  const userForm = document.getElementById("userForm");
  if (userForm) {
    userForm.addEventListener("submit", async (e) => {
      e.preventDefault(); // 阻止表单默认提交行为
      await handleFormSubmit(); // 执行保存逻辑
    });
  }

  // ---------- 侧边栏导航点击事件现在由 index.js 的 switchPage 统一管理 ----------
  // 用户管理按钮的点击事件绑定在 index.js 中处理
});

// ===================================================================
// 加载所有用户组列表（用于模态框中的勾选）
// 发送 GET 请求到 /api/admin/groups
// 结果会缓存在 allGroups 变量中
// ===================================================================
async function loadAllGroups() {
  try {
    // 发送请求获取所有用户组
    const data = await request("/api/admin/groups", { auth: true });
    allGroups = data.groups || []; // 缓存到全局变量中
  } catch (error) {
    console.error("加载用户组列表失败:", error);
    allGroups = []; // 失败时设置为空数组
  }
}

// ===================================================================
// 在模态框中渲染所有用户组的复选框
// @param {Array} [selectedIds] - 当前已选中的组ID数组（编辑模式时传入，新增模式可不传）
// ===================================================================
function renderGroupCheckboxes(selectedIds) {
  const container = document.getElementById("groupCheckboxGroup");
  if (!container) return;

  // 如果 allGroups 为空，显示提示文字
  if (!allGroups || allGroups.length === 0) {
    container.innerHTML =
      '<span class="group-empty-text">暂无可分配的用户组</span>';
    return;
  }

  // 确保 selectedIds 是数组
  const selected = selectedIds || [];

  // 遍历所有用户组，生成复选框 HTML
  container.innerHTML = allGroups
    .map((group) => {
      // 判断该组是否在已选中列表中
      const isChecked = selected.includes(group.id);
      return `
        <label class="group-checkbox-item">
          <input type="checkbox" value="${group.id}" ${isChecked ? "checked" : ""} />
          <span>${escapeHTML(group.group_name)}</span>
        </label>
      `;
    })
    .join("");
}

// ===================================================================
// 获取当前勾选的用户组 ID 数组
// @returns {number[]} 选中的组ID数组
// ===================================================================
function getSelectedGroupIds() {
  const container = document.getElementById("groupCheckboxGroup");
  if (!container) return [];
  // 找到所有被勾选的复选框，提取其 value（组ID）
  const checkedBoxes = container.querySelectorAll(
    'input[type="checkbox"]:checked',
  );
  return Array.from(checkedBoxes).map((cb) => parseInt(cb.value, 10));
}

// ===================================================================
// 加载用户列表（发送 GET 请求到 /api/admin/users）
// ===================================================================
async function loadUserList() {
  try {
    // 构建请求 URL，附加分页和搜索参数
    const params = new URLSearchParams({
      page: currentPage,
      pageSize: 10, // 每页显示 10 条
    });
    // 如果有搜索关键词，添加到请求参数中
    if (currentSearch) {
      params.append("search", currentSearch);
    }

    // 发送 GET 请求，携带 auth token
    const data = await request(`/api/admin/users?${params.toString()}`, {
      auth: true,
    });

    // 渲染表格和分页
    renderTable(data.users || []); // 渲染用户列表
    renderPagination(data.total || 0, data.page || 1, data.pageSize || 10); // 渲染分页
  } catch (error) {
    // 请求失败，显示错误提示
    console.error("加载用户列表失败:", error);
    showToast(error.message || "加载用户列表失败", "error");
  }
}

// ===================================================================
// 渲染用户表格
// @param {Array} users - 用户对象数组
// ===================================================================
function renderTable(users) {
  const tbody = document.getElementById("userTableBody");
  if (!tbody) return;

  // 如果用户列表为空，显示空状态提示
  if (!users || users.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7" class="table-empty">暂无用户数据</td></tr>';
    return;
  }

  // 遍历用户数组，生成表格行 HTML
  tbody.innerHTML = users
    .map((user) => {
      // 判断用户状态：1=正常，0=禁用
      const statusText = user.status === 1 ? "正常" : "已禁用";
      const statusClass = user.status === 1 ? "active" : "disabled";

      // 判断是否管理员
      const adminText = user.is_admin === 1 ? "是" : "否";
      const adminClass = user.is_admin === 1 ? "active" : "disabled";

      // 获取用户组名称列表（如果有的话）
      let groupsText = "";
      if (user.groups && user.groups.length > 0) {
        groupsText = user.groups.map((g) => g.group_name).join(", ");
      } else {
        groupsText = "—"; // 无组时显示破折号
      }

      // 格式化创建时间
      let createdAt = "—";
      if (user.createdAt) {
        // 将日期字符串转为本地格式，只取年月日
        createdAt = new Date(user.createdAt).toLocaleDateString("zh-CN");
      }

      // 返回表格行 HTML（使用模板字符串）
      return `
        <tr>
          <td><strong>${escapeHTML(user.username)}</strong></td>
          <td>${escapeHTML(user.phonenumber || "—")}</td>
          <td><span class="status-badge ${statusClass}">${statusText}</span></td>
          <td><span class="status-badge ${adminClass}">${adminText}</span></td>
          <td style="font-size:0.8125rem;color:var(--color-text-secondary);">${escapeHTML(groupsText)}</td>
          <td style="font-size:0.8125rem;color:var(--color-text-muted);">${createdAt}</td>
          <td>
            <div class="table-actions">
              <!-- 编辑按钮：点击时打开编辑模态框，传入用户数据 -->
              <button class="btn-table-action btn-edit" onclick='openModal("edit", ${JSON.stringify(user).replace(/'/g, "&#39;")})'>
                <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
                  <path d="M13 3L17 7L7 17H3V13L13 3Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                编辑
              </button>
              <!-- 删除按钮：点击时弹出确认框 -->
              <button class="btn-table-action btn-delete" onclick="confirmDelete('${user.uuid}', '${escapeHTML(user.username)}')">
                <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
                  <path d="M3 5H17M8 5V3H12V5M6 5H14V16C14 16.5523 13.5523 17 13 17H7C6.44772 17 6 16.5523 6 16V5Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                </svg>
                删除
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join(""); // 将数组拼接成一个字符串
}

// ===================================================================
// 渲染分页栏
// @param {number} total - 总记录数
// @param {number} page - 当前页码
// @param {number} pageSize - 每页大小
// ===================================================================
function renderPagination(total, page, pageSize) {
  const infoEl = document.getElementById("paginationInfo");
  const btnsEl = document.getElementById("paginationBtns");
  if (!infoEl || !btnsEl) return;

  // 更新记录总数信息
  infoEl.textContent = `共 ${total} 条 第 ${page} 页`;

  // 计算总页数
  const totalPages = Math.ceil(total / pageSize) || 1;

  // 如果只有一页，不显示分页按钮
  if (totalPages <= 1) {
    btnsEl.innerHTML = "";
    return;
  }

  // 生成分页按钮 HTML
  let html = "";

  // 上一页按钮
  html += `<button class="pagination-btn" onclick="goToPage(${page - 1})" ${page <= 1 ? "disabled" : ""}>上一页</button>`;

  // 页码按钮（显示当前页附近的页码，最多5个）
  let startPage = Math.max(1, page - 2); // 起始页码
  let endPage = Math.min(totalPages, page + 2); // 结束页码
  // 如果当前页靠近末尾，调整起始位置
  if (endPage - startPage < 4) {
    if (page < totalPages / 2) {
      endPage = Math.min(totalPages, startPage + 4);
    } else {
      startPage = Math.max(1, endPage - 4);
    }
  }

  // 生成页码按钮
  for (let i = startPage; i <= endPage; i++) {
    html += `<button class="pagination-btn ${i === page ? "active" : ""}" onclick="goToPage(${i})">${i}</button>`;
  }

  // 下一页按钮
  html += `<button class="pagination-btn" onclick="goToPage(${page + 1})" ${page >= totalPages ? "disabled" : ""}>下一页</button>`;

  btnsEl.innerHTML = html;
}

// ===================================================================
// 跳转到指定页码
// @param {number} page - 目标页码
// ===================================================================
function goToPage(page) {
  // 更新当前页码
  currentPage = page;
  // 重新加载用户列表
  loadUserList();
  // 滚动到用户管理页面顶部
  const section = document.getElementById("pageViewUserManage");
  if (section) {
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

// ===================================================================
// 打开模态框（新增或编辑模式）
// 新增模式：先加载所有用户组，然后打开空表单
// 编辑模式：先加载所有用户组，然后填充表单并勾选用户已分配的组
// @param {string} mode - "create" 表示新增，"edit" 表示编辑
// @param {object} [user] - 编辑模式下需要传入的用户数据对象
// ===================================================================
async function openModal(mode, user) {
  const modal = document.getElementById("userModal");
  const title = document.getElementById("modalTitle");
  const submitBtn = document.getElementById("btnModalSubmit");
  const formMessage = document.getElementById("modalFormMessage");

  // 重置表单状态
  document.getElementById("userForm").reset(); // 重置表单
  formMessage.style.display = "none"; // 隐藏错误消息
  editingUuid = null; // 重置编辑 UUID

  // ---------- 每次打开模态框时重新加载用户组列表（保证最新数据） ----------
  await loadAllGroups();

  if (mode === "create") {
    // 新增模式
    title.textContent = "新增用户"; // 设置标题
    submitBtn.textContent = "创建"; // 设置按钮文字
    // 密码输入框设置为必填（通过修改 placeholder 提示）
    document.getElementById("modalPassword").placeholder =
      "至少6位字符（必填）";
    document.getElementById("modalPassword").required = true; // 必填
    document.getElementById("modalIsAdmin").checked = false; // 默认非管理员

    // 渲染用户组复选框（新增模式下全部未选中）
    renderGroupCheckboxes([]);
  } else if (mode === "edit" && user) {
    // 编辑模式
    title.textContent = "编辑用户"; // 设置标题
    submitBtn.textContent = "保存修改"; // 设置按钮文字
    editingUuid = user.uuid; // 保存正在编辑的用户 UUID

    // 填充现有用户数据到表单
    document.getElementById("modalUsername").value = user.username || "";
    document.getElementById("modalPhonenumber").value = user.phonenumber || "";
    // 编辑时密码留空表示不修改
    document.getElementById("modalPassword").value = "";
    document.getElementById("modalPassword").placeholder = "留空则不修改密码";
    document.getElementById("modalPassword").required = false; // 非必填
    document.getElementById("modalIsAdmin").checked = user.is_admin === 1; // 管理员标记

    // ---------- 渲染用户组复选框，并勾选该用户已分配的组 ----------
    // 从 user.groups 中提取当前用户所属的组ID数组
    const userGroupIds = (user.groups || []).map((g) => g.id);
    renderGroupCheckboxes(userGroupIds);
  }

  // 显示模态框
  modal.classList.add("show");
}

// ===================================================================
// 关闭模态框
// ===================================================================
function closeModal() {
  const modal = document.getElementById("userModal");
  if (modal) {
    modal.classList.remove("show"); // 隐藏模态框
  }
}

// ===================================================================
// 处理表单提交（新增/编辑保存）
// 收集表单数据 + 勾选的用户组 ID，发送到后端
// ===================================================================
async function handleFormSubmit() {
  // 获取表单数据
  const username = document.getElementById("modalUsername").value.trim();
  const phonenumber = document.getElementById("modalPhonenumber").value.trim();
  const password = document.getElementById("modalPassword").value;
  const is_admin = document.getElementById("modalIsAdmin").checked ? 1 : 0;
  const formMessage = document.getElementById("modalFormMessage");

  // 表单校验（前端简单校验）
  if (!username || username.length < 3 || username.length > 30) {
    showModalError("用户名需为3-30个字符");
    return;
  }
  if (!phonenumber) {
    showModalError("请输入手机号码");
    return;
  }
  // 新增模式时，密码必须填写
  if (!editingUuid && (!password || password.length < 6)) {
    showModalError("新增用户时密码至少6位");
    return;
  }

  // ---------- 获取当前勾选的用户组 ID ----------
  const group_ids = getSelectedGroupIds();

  // 隐藏之前的错误消息
  formMessage.style.display = "none";

  try {
    if (editingUuid) {
      // ======== 编辑模式：发送 PUT 请求 ========
      // 构建请求体（只发送有值的字段）
      const body = { username, phonenumber, is_admin, group_ids };
      // 如果填写了新密码，则包含密码字段
      if (password) {
        body.password = password;
      }

      await request(`/api/admin/users/${editingUuid}`, {
        method: "PUT",
        body,
        auth: true, // 需要管理员 token
      });

      showToast("用户更新成功", "success");
    } else {
      // ======== 新增模式：发送 POST 请求 ========
      await request("/api/admin/users", {
        method: "POST",
        body: { username, password, phonenumber, is_admin, group_ids },
        auth: true, // 需要管理员 token
      });

      showToast("用户创建成功", "success");
    }

    // 操作成功后关闭模态框并刷新列表
    closeModal();
    loadUserList(); // 重新加载列表
  } catch (error) {
    // 显示错误消息
    showModalError(error.message || "操作失败");
  }
}

// ===================================================================
// 在模态框中显示错误消息
// @param {string} message - 错误文本
// ===================================================================
function showModalError(message) {
  const formMessage = document.getElementById("modalFormMessage");
  if (formMessage) {
    formMessage.textContent = message;
    formMessage.className = "form-message error";
    formMessage.style.display = "block";
  }
}

// ===================================================================
// 确认删除用户
// @param {string} uuid - 用户 UUID
// @param {string} username - 用户名（用于确认提示）
// ===================================================================
async function confirmDelete(uuid, username) {
  // 使用 confirm 对话框让用户二次确认
  if (!confirm(`确定要删除用户"${username}"吗？此操作不可撤销。`)) {
    return; // 用户取消删除
  }

  try {
    // 发送 DELETE 请求
    await request(`/api/admin/users/${uuid}`, {
      method: "DELETE",
      auth: true, // 需要管理员 token
    });

    showToast(`用户"${username}"已删除`, "success");
    // 删除成功，重新加载列表（可能当前页为空，自动回到前一页）
    loadUserList();
  } catch (error) {
    // 删除失败
    showToast(error.message || "删除失败", "error");
  }
}

// ===================================================================
// 简单的 HTML 转义函数（与 index.js 中的一致，防止 XSS）
// 重定义此函数以确保 user-manage.js 独立运行时也能使用
// ===================================================================
function escapeHTML(str) {
  if (!str) return "";
  // 将特殊 HTML 字符替换为转义实体，防止 XSS 攻击
  return String(str)
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;")
    .replace(/'/g, "&" + "#39;");
}
