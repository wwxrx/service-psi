// js/group-manage.js
/**
 * 用户组管理页面逻辑
 * 处理用户组树形展示、组下用户查看、新增/编辑/删除用户组
 * 树形查看和组下用户所有登录用户可见；增删改仅管理员操作
 */

// 当前选中的用户组 ID（用于展示组下用户、编辑/删除）
let selectedGroupId = null;

// 当前登录用户是否为管理员（从 index.js 的全局变量注入）
// 由 index.js 在加载用户信息后设置
let isAdmin = false;

// DOM 加载完成后绑定事件
document.addEventListener("DOMContentLoaded", () => {
  // 绑定左侧树搜索框
  const treeSearch = document.getElementById("groupTreeSearch");
  if (treeSearch) {
    let debounceTimer;
    treeSearch.addEventListener("input", () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        filterTree(treeSearch.value.trim()); // 筛选树节点
      }, 300);
    });
  }

  // 绑定模态框取消按钮
  const btnCancel = document.getElementById("btnGroupModalCancel");
  if (btnCancel) {
    btnCancel.addEventListener("click", () => {
      closeGroupModal();
    });
  }

  // 点击模态框遮罩层关闭
  const modalOverlay = document.getElementById("groupModal");
  if (modalOverlay) {
    modalOverlay.addEventListener("click", (e) => {
      if (e.target === modalOverlay) {
        closeGroupModal();
      }
    });
  }

  // 绑定表单提交
  const groupForm = document.getElementById("groupForm");
  if (groupForm) {
    groupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      await handleGroupFormSubmit();
    });
  }
});

// ===================================================================
// 加载用户组树形结构
// 发送 GET /api/groups/tree，渲染左侧树
// ===================================================================
async function loadGroupTree() {
  try {
    const data = await request("/api/groups/tree", { auth: true });
    renderTree(
      data.groups || [],
      document.getElementById("groupTreeContainer"),
    );
  } catch (error) {
    console.error("加载用户组树形结构失败:", error);
    const container = document.getElementById("groupTreeContainer");
    if (container) {
      container.innerHTML =
        '<p class="tree-empty-text">加载失败，请刷新重试</p>';
    }
  }
}

// ===================================================================
// 渲染树形结构（递归函数）
// @param {Array} nodes - 当前层级的节点数组（每个节点包含 id, group_name, children）
// @param {HTMLElement} parentEl - 父容器
// @param {number} [level=0] - 当前层级缩进级别
// ===================================================================
function renderTree(nodes, parentEl, level = 0) {
  if (!parentEl) return;

  // 如果节点数组为空，显示空状态提示
  if (!nodes || nodes.length === 0) {
    if (level === 0) {
      parentEl.innerHTML = '<p class="tree-empty-text">暂无用户组</p>';
    }
    return;
  }

  // 遍历当前层级的每个节点，生成 HTML
  nodes.forEach((node) => {
    // 创建树节点容器
    const nodeDiv = document.createElement("div");
    nodeDiv.className = "tree-node";
    nodeDiv.style.paddingLeft = `${12 + level * 20}px`; // 每层缩进 20px

    // === 节点头部（展开/折叠图标 + 名称 + 操作按钮） ===
    const headerDiv = document.createElement("div");
    headerDiv.className = "tree-node-header";

    // 展开/折叠图标（仅当有子节点时显示）
    const toggleIcon = document.createElement("span");
    toggleIcon.className = "tree-toggle-icon";
    if (node.children && node.children.length > 0) {
      toggleIcon.innerHTML = "▼"; // 有子节点时显示向下箭头
      toggleIcon.style.cursor = "pointer";
    } else {
      toggleIcon.innerHTML = " "; // 无子节点时留空占位
    }
    toggleIcon.addEventListener("click", (e) => {
      e.stopPropagation();
      // 切换子节点的显示状态
      const childrenContainer = nodeDiv.querySelector(".tree-children");
      if (childrenContainer) {
        const isHidden = childrenContainer.style.display === "none";
        childrenContainer.style.display = isHidden ? "" : "none";
        toggleIcon.innerHTML = isHidden ? "▼" : "▶";
      }
    });

    // 节点名称
    const nameSpan = document.createElement("span");
    nameSpan.className = "tree-node-name";
    nameSpan.textContent = node.group_name;

    // 点击节点名称：选中该组，加载组下用户
    nameSpan.addEventListener("click", () => {
      selectGroupNode(nodeDiv, node);
    });

    // 节点操作按钮（仅管理员显示）
    const actionsSpan = document.createElement("span");
    actionsSpan.className = "tree-node-actions";
    if (isAdmin) {
      // 新增子组按钮
      const addBtn = document.createElement("button");
      addBtn.className = "tree-action-btn";
      addBtn.innerHTML = "➕";
      addBtn.title = "新增子组";
      addBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openGroupModal("create", node.id);
      });
      actionsSpan.appendChild(addBtn);

      // 编辑按钮
      const editBtn = document.createElement("button");
      editBtn.className = "tree-action-btn";
      editBtn.innerHTML = "✏️";
      editBtn.title = "编辑";
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openGroupModal("edit", null, node);
      });
      actionsSpan.appendChild(editBtn);

      // 删除按钮
      const delBtn = document.createElement("button");
      delBtn.className = "tree-action-btn tree-action-btn-danger";
      delBtn.innerHTML = "🗑️";
      delBtn.title = "删除";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        confirmDeleteGroup(node);
      });
      actionsSpan.appendChild(delBtn);
    }

    // 组装头部
    headerDiv.appendChild(toggleIcon);
    headerDiv.appendChild(nameSpan);
    headerDiv.appendChild(actionsSpan);
    nodeDiv.appendChild(headerDiv);

    // === 子节点容器（用于折叠/展开） ===
    if (node.children && node.children.length > 0) {
      const childrenContainer = document.createElement("div");
      childrenContainer.className = "tree-children";
      // 递归渲染子节点
      renderTree(node.children, childrenContainer, level + 1);
      nodeDiv.appendChild(childrenContainer);
    }

    parentEl.appendChild(nodeDiv);
  });
}

// ===================================================================
// 选中某个用户组节点
// 高亮该节点，记录 selectedGroupId，加载组下用户
// ===================================================================
function selectGroupNode(nodeDiv, node) {
  // 清除其他节点的高亮状态
  document.querySelectorAll(".tree-node-header.selected").forEach((el) => {
    el.classList.remove("selected");
  });

  // 高亮当前节点
  const header = nodeDiv.querySelector(".tree-node-header");
  if (header) {
    header.classList.add("selected");
  }

  // 记录选中的组ID
  selectedGroupId = node.id;

  // 更新右侧标题
  const title = document.getElementById("groupUsersTitle");
  if (title) {
    title.textContent = `"${node.group_name}" 下的用户`;
  }

  // 加载该组下的用户
  loadGroupUsers(node.id);
}

// ===================================================================
// 筛选树节点（根据搜索关键词过滤显示）
// @param {string} keyword - 搜索关键词
// ===================================================================
function filterTree(keyword) {
  const container = document.getElementById("groupTreeContainer");
  if (!container) return;

  // 获取所有树节点
  const allNodes = container.querySelectorAll(".tree-node");
  allNodes.forEach((node) => {
    const nameEl = node.querySelector(".tree-node-name");
    if (!nameEl) return;

    const name = nameEl.textContent || "";
    if (!keyword) {
      // 无关键词时全部显示
      node.style.display = "";
    } else if (name.includes(keyword)) {
      // 匹配到关键词，显示该节点及其所有祖先节点
      node.style.display = "";
      // 向上遍历父节点，确保它们也可见
      let parent = node.parentElement;
      while (parent && parent !== container) {
        if (parent.classList.contains("tree-node")) {
          parent.style.display = "";
          // 展开子节点容器
          const childrenContainer = parent.querySelector(".tree-children");
          if (childrenContainer) {
            childrenContainer.style.display = "";
          }
        }
        parent = parent.parentElement;
      }
    } else {
      // 不匹配，隐藏
      node.style.display = "none";
    }
  });
}

// ===================================================================
// 加载指定用户组下的用户列表
// @param {number} groupId - 用户组ID
// ===================================================================
async function loadGroupUsers(groupId) {
  const tbody = document.getElementById("groupUsersTableBody");
  const emptyMsg = document.getElementById("groupUsersEmpty");
  if (!tbody) return;

  // 显示加载骨架屏
  tbody.innerHTML = `
    <tr><td colspan="4"><div class="skeleton-line" style="margin:8px 0"></div></td></tr>
    <tr><td colspan="4"><div class="skeleton-line medium" style="margin:8px 0"></div></td></tr>
  `;
  if (emptyMsg) emptyMsg.style.display = "none";

  try {
    const data = await request(`/api/groups/${groupId}/users`, { auth: true });
    const users = data.users || [];

    // 更新用户计数
    const countEl = document.getElementById("groupUsersCount");
    if (countEl) {
      countEl.textContent = `${users.length} 位成员`;
    }

    if (users.length === 0) {
      // 无用户时显示空状态
      tbody.innerHTML = "";
      if (emptyMsg) emptyMsg.style.display = "block";
      return;
    }

    if (emptyMsg) emptyMsg.style.display = "none";

    // 渲染用户列表
    tbody.innerHTML = users
      .map((user) => {
        const statusText = user.status === 1 ? "正常" : "已禁用";
        const statusClass = user.status === 1 ? "active" : "disabled";
        const adminText = user.is_admin === 1 ? "是" : "否";

        return `
          <tr>
            <td><strong>${escapeHTML(user.username)}</strong></td>
            <td>${escapeHTML(user.phonenumber || "—")}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td><span class="status-badge ${adminText === "是" ? "active" : "disabled"}">${adminText}</span></td>
          </tr>
        `;
      })
      .join("");
  } catch (error) {
    console.error("加载组用户失败:", error);
    tbody.innerHTML = `<tr><td colspan="4" class="table-empty">加载失败</td></tr>`;
  }
}

// ===================================================================
// 打开用户组模态框（新增或编辑模式）
// @param {string} mode - "create" 或 "edit"
// @param {number} [parentId] - 新增模式时，父组ID（可选，为null表示创建根组）
// @param {object} [group] - 编辑模式时，当前组的数据对象
// ===================================================================
function openGroupModal(mode, parentId, group) {
  const modal = document.getElementById("groupModal");
  const title = document.getElementById("groupModalTitle");
  const submitBtn = document.getElementById("btnGroupModalSubmit");
  const formMessage = document.getElementById("groupModalFormMessage");
  const parentInfo = document.getElementById("groupModalParentInfo");

  // 重置表单
  document.getElementById("groupForm").reset();
  formMessage.style.display = "none";

  if (mode === "create") {
    // 新增模式
    title.textContent = parentId ? "新增子用户组" : "新增根用户组";
    submitBtn.textContent = "创建";
    document.getElementById("groupModalId").value = ""; // 清空编辑ID
    document.getElementById("groupModalParentId").value = parentId || "";

    // 显示父组信息
    if (parentId) {
      parentInfo.textContent = `父组ID: ${parentId}`;
      parentInfo.style.display = "block";
    } else {
      parentInfo.style.display = "none";
    }
  } else if (mode === "edit" && group) {
    // 编辑模式
    title.textContent = "编辑用户组";
    submitBtn.textContent = "保存修改";
    document.getElementById("groupModalId").value = group.id;
    document.getElementById("groupModalParentId").value = group.parent_id || "";
    document.getElementById("groupModalName").value = group.group_name || "";
    document.getElementById("groupModalDesc").value = group.description || "";

    // 显示父组信息
    if (group.parent_id) {
      parentInfo.textContent = `父组ID: ${group.parent_id}`;
      parentInfo.style.display = "block";
    } else {
      parentInfo.textContent = "根用户组（无父组）";
      parentInfo.style.display = "block";
    }
  }

  modal.classList.add("show");
}

// ===================================================================
// 关闭用户组模态框
// ===================================================================
function closeGroupModal() {
  const modal = document.getElementById("groupModal");
  if (modal) {
    modal.classList.remove("show");
  }
}

// ===================================================================
// 处理用户组表单提交（新增/编辑保存）
// ===================================================================
async function handleGroupFormSubmit() {
  const id = document.getElementById("groupModalId").value;
  const parent_id = document.getElementById("groupModalParentId").value;
  const group_name = document.getElementById("groupModalName").value.trim();
  const description = document.getElementById("groupModalDesc").value.trim();
  const formMessage = document.getElementById("groupModalFormMessage");

  // 前端校验
  if (!group_name) {
    formMessage.textContent = "请输入用户组名称";
    formMessage.className = "form-message error";
    formMessage.style.display = "block";
    return;
  }

  formMessage.style.display = "none";

  try {
    if (id) {
      // 编辑模式：PUT /api/admin/groups/:id
      await request(`/api/admin/groups/${id}`, {
        method: "PUT",
        body: { group_name, description },
        auth: true,
      });
      showToast("用户组更新成功", "success");
    } else {
      // 新增模式：POST /api/admin/groups
      const body = { group_name, description };
      // 如果指定了父组，传递 parent_id
      if (parent_id) {
        body.parent_id = parseInt(parent_id, 10);
      }
      await request("/api/admin/groups", {
        method: "POST",
        body,
        auth: true,
      });
      showToast("用户组创建成功", "success");
    }

    // 操作成功，关闭模态框并刷新树
    closeGroupModal();
    refreshGroupTree();
  } catch (error) {
    formMessage.textContent = error.message || "操作失败";
    formMessage.className = "form-message error";
    formMessage.style.display = "block";
  }
}

// ===================================================================
// 确认删除用户组
// ===================================================================
async function confirmDeleteGroup(node) {
  if (
    !confirm(
      `确定要删除用户组"${node.group_name}"吗？\n其子组会自动提升到上级。该组下的用户关联关系将被移除。`,
    )
  ) {
    return;
  }

  try {
    await request(`/api/admin/groups/${node.id}`, {
      method: "DELETE",
      auth: true,
    });
    showToast(`用户组"${node.group_name}"已删除`, "success");

    // 如果删除的是当前选中的组，清除右侧显示
    if (selectedGroupId === node.id) {
      selectedGroupId = null;
      const tbody = document.getElementById("groupUsersTableBody");
      const emptyMsg = document.getElementById("groupUsersEmpty");
      const title = document.getElementById("groupUsersTitle");
      const countEl = document.getElementById("groupUsersCount");
      if (tbody) tbody.innerHTML = "";
      if (emptyMsg) emptyMsg.style.display = "block";
      if (title) title.textContent = "用户组下用户";
      if (countEl) countEl.textContent = "0 位成员";
    }

    // 刷新树
    refreshGroupTree();
  } catch (error) {
    showToast(error.message || "删除失败", "error");
  }
}

// ===================================================================
// 刷新树结构（清空并重新加载）
// ===================================================================
function refreshGroupTree() {
  const container = document.getElementById("groupTreeContainer");
  if (container) {
    container.innerHTML = ""; // 清空
  }
  loadGroupTree(); // 重新加载
}

// ===================================================================
// 简单的 HTML 转义函数（与 index.js 一致）
// ===================================================================
function escapeHTML(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;")
    .replace(/'/g, "&" + "#39;");
}
