const api = {
  async get(url) {
    const r = await fetch(url, { credentials: "include" }); return r.json();
  },
  async post(url, body) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "include" });
    return r.json();
  },
  async put(url, body) {
    const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "include" });
    return r.json();
  },
  async del(url) {
    const r = await fetch(url, { method: "DELETE", credentials: "include" }); return r.json();
  }
};

let state = {
  prompts: [], categories: [], activeCategory: "", editingId: null,
  scope: "mine", sortBy: "updated", currentUser: null,
  currentDetailId: null, currentPrompt: null, formVisibility: 0
};

// ── Init ─────────────────────────────────────────────────
async function init() {
  try {
    state.currentUser = await api.get("/api/auth/me");
    if (state.currentUser.error) { window.location.href = "/login"; return; }
  } catch { window.location.href = "/login"; return; }
  document.getElementById("current-user").textContent = "👤 " + state.currentUser.username;
  loadAll();
}

// ── Load ─────────────────────────────────────────────────
async function loadAll() {
  const search = document.getElementById("search-input").value.trim();
  state.sortBy = document.getElementById("sort-select").value;
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (state.activeCategory) params.set("category", state.activeCategory);
  params.set("scope", state.scope);
  params.set("sort", state.sortBy);
  [state.prompts, state.categories] = await Promise.all([
    api.get("/api/prompts?" + params),
    api.get("/api/categories?scope=" + state.scope)
  ]);
  renderSidebar();
  renderCards(search);
}

// ── Scope Switch ─────────────────────────────────────────
function switchScope(scope) {
  state.scope = scope;
  state.activeCategory = "";
  document.querySelectorAll("#scope-list .cat-item").forEach(el => {
    el.classList.toggle("active", el.dataset.scope === scope);
  });
  // 公共库/收藏模式下隐藏"新建"按钮
  document.getElementById("new-btn").style.display = scope === "mine" ? "" : "none";
  loadAll();
}

// ── Sidebar ──────────────────────────────────────────────
function renderSidebar() {
  const catList = document.getElementById("cat-list");
  catList.innerHTML = "";
  const all = document.createElement("div");
  all.className = "cat-item" + (state.activeCategory === "" ? " active" : "");
  all.textContent = "全部";
  all.onclick = () => { state.activeCategory = ""; loadAll(); };
  catList.appendChild(all);
  state.categories.forEach(cat => {
    const el = document.createElement("div");
    el.className = "cat-item" + (state.activeCategory === cat ? " active" : "");
    el.textContent = cat;
    el.onclick = () => { state.activeCategory = cat; loadAll(); };
    catList.appendChild(el);
  });
}

// ── Cards ────────────────────────────────────────────────
function renderCards(searchQuery) {
  const cardList = document.getElementById("card-list");
  cardList.innerHTML = "";
  if (!state.prompts.length) {
    const emptyMsg = state.scope === "mine" ? "暂无 Prompt，点击「新建」添加"
      : state.scope === "public" ? "公共库暂无 Prompt"
      : "暂无收藏的 Prompt";
    cardList.innerHTML = `<div class="empty">${emptyMsg}</div>`;
    return;
  }
  state.prompts.forEach(p => {
    const card = document.createElement("div");
    card.className = "card";
    const titleHtml = searchQuery ? highlightHTML(p.title, searchQuery) : esc(p.title);
    const previewHtml = searchQuery ? highlightHTML(p.content, searchQuery) : esc(p.content);
    const visIcon = p.is_public ? "🌐" : "🔒";
    const favIcon = p.is_favorite ? "★" : "☆";
    card.innerHTML = `
      <div class="card-title-row">
        <span class="card-title">${titleHtml}</span>
        <span class="vis-icon" title="${p.is_public ? '公开' : '私密'}">${visIcon}</span>
      </div>
      <div class="card-preview">${previewHtml}</div>
      <div class="card-meta">
        ${p.category ? `<span class="cat-badge">${esc(p.category)}</span>` : ""}
        ${(p.tags || "").split(",").filter(Boolean).map(t => `<span class="tag">${esc(t.trim())}</span>`).join("")}
        <span class="usage-badge" title="使用次数">📋 ${p.usage_count || 0}</span>
        ${state.scope !== "mine" && p.author_name ? `<span class="author-badge">👤 ${esc(p.author_name)}</span>` : ""}
        <span class="card-date">${p.updated_at ? p.updated_at.slice(0,16) : ""}</span>
      </div>
      <div class="card-actions">
        ${state.scope === "mine" ? `
          <button class="btn btn-edit" onclick="openEdit(event,${p.id})">编辑</button>
          <button class="btn btn-danger" onclick="deletePrompt(event,${p.id})">删除</button>
        ` : `
          <button class="btn btn-fav-sm" onclick="toggleFavCard(event,${p.id},${p.is_favorite})">${favIcon} 收藏</button>
          <button class="btn btn-clone-sm" onclick="cloneFromCard(event,${p.id})">📎 克隆</button>
        `}
      </div>`;
    card.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      openDetail(p.id);
    });
    cardList.appendChild(card);
  });
}

// ── Highlight ────────────────────────────────────────────
function highlightHTML(text, query) {
  if (!query) return esc(text);
  const escaped = esc(text);
  // 简单的关键词高亮（按字符匹配）
  const words = query.split(/\s+/).filter(w => w.length > 0);
  if (!words.length) return escaped;
  let result = escaped;
  words.forEach(w => {
    const re = new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, "gi");
    result = result.replace(re, "<mark>$1</mark>");
  });
  return result;
}

function esc(str) {
  return String(str || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// ── Detail ───────────────────────────────────────────────
async function openDetail(id) {
  const p = await api.get(`/api/prompts/${id}`);
  if (p.error) { alert(p.error); return; }
  state.currentDetailId = id;
  state.currentPrompt = p;
  document.getElementById("detail-title").textContent = p.title;
  document.getElementById("detail-visibility").textContent = p.is_public ? "🌐 公开" : "🔒 私密";
  document.getElementById("detail-visibility").className = "vis-badge " + (p.is_public ? "vis-public" : "vis-private");
  document.getElementById("detail-category").textContent = p.category || "";
  document.getElementById("detail-category").style.display = p.category ? "" : "none";
  document.getElementById("detail-tags").innerHTML = (p.tags || "").split(",").filter(Boolean)
    .map(t => `<span class="tag">${esc(t.trim())}</span>`).join("");
  document.getElementById("detail-content").textContent = p.content;
  document.getElementById("detail-date").textContent = p.updated_at ? p.updated_at.slice(0,16) : "";
  document.getElementById("detail-usage").textContent = "📋 使用 " + (p.usage_count || 0) + " 次";

  const isOwner = p.user_id === state.currentUser.id;
  document.getElementById("edit-btn").style.display = isOwner ? "" : "none";
  document.getElementById("del-btn").style.display = isOwner ? "" : "none";
  document.getElementById("test-btn").style.display = isOwner ? "" : "none";
  document.getElementById("clone-btn").style.display = (!isOwner && p.is_public) ? "" : "none";
  document.getElementById("fav-btn").style.display = isOwner ? "none" : "";
  document.getElementById("fav-btn").textContent = p.is_favorite ? "★ 已收藏" : "☆ 收藏";

  document.getElementById("detail-overlay").classList.add("open");
}

function closeDetail() {
  document.getElementById("detail-overlay").classList.remove("open");
}

document.getElementById("detail-overlay").addEventListener("click", e => {
  if (e.target.id === "detail-overlay") closeDetail();
});

async function copyAndTrack() {
  const text = document.getElementById("detail-content").textContent;
  await navigator.clipboard.writeText(text);
  const btn = document.getElementById("copy-btn");
  btn.textContent = "已复制 ✓";
  setTimeout(() => btn.textContent = "📋 复制内容", 1500);
  // 记录使用次数
  if (state.currentDetailId) {
    const r = await api.post(`/api/prompts/${state.currentDetailId}/copy`, {});
    if (r.ok) {
      document.getElementById("detail-usage").textContent = "📋 使用 " + r.usage_count + " 次";
    }
  }
}

async function toggleFav() {
  if (!state.currentDetailId) return;
  const r = await api.post(`/api/prompts/${state.currentDetailId}/favorite`, {});
  if (r.ok) {
    document.getElementById("fav-btn").textContent = r.is_favorite ? "★ 已收藏" : "☆ 收藏";
    if (state.scope === "favorites") loadAll();
  }
}

async function toggleFavCard(e, id, currentFav) {
  e.stopPropagation();
  const r = await api.post(`/api/prompts/${id}/favorite`, {});
  if (r.ok) loadAll();
}

async function cloneFromCard(e, id) {
  e.stopPropagation();
  const r = await api.post(`/api/prompts/${id}/clone`, {});
  if (r.ok) {
    alert("已克隆到我的 Prompt 库！");
    if (state.scope === "mine") loadAll();
  } else {
    alert(r.error || "克隆失败");
  }
}

async function cloneCurrent() {
  if (!state.currentDetailId) return;
  const r = await api.post(`/api/prompts/${state.currentDetailId}/clone`, {});
  if (r.ok) {
    alert("已克隆到我的 Prompt 库！");
    closeDetail();
    if (state.scope === "mine") loadAll();
  } else {
    alert(r.error || "克隆失败");
  }
}

function editFromDetail() {
  closeDetail();
  openForm(state.currentDetailId);
}

async function deleteFromDetail() {
  if (!state.currentDetailId) return;
  if (!confirm("确认删除该 Prompt？")) return;
  await api.del(`/api/prompts/${state.currentDetailId}`);
  closeDetail();
  loadAll();
}

// ── Form Modal ───────────────────────────────────────────
function openForm(id) {
  state.editingId = id;
  state.formVisibility = 0;
  document.getElementById("modal-title").textContent = id ? "编辑 Prompt" : "新建 Prompt";
  document.getElementById("f-title").value = "";
  document.getElementById("f-content").value = "";
  document.getElementById("f-category").value = "";
  document.getElementById("f-tags").value = "";
  setVisibility(0);
  if (id) {
    api.get(`/api/prompts/${id}`).then(p => {
      document.getElementById("f-title").value = p.title;
      document.getElementById("f-content").value = p.content;
      document.getElementById("f-category").value = p.category || "";
      document.getElementById("f-tags").value = p.tags || "";
      setVisibility(p.is_public ? 1 : 0);
    });
  }
  document.getElementById("form-modal").classList.add("open");
}

function closeForm() {
  document.getElementById("form-modal").classList.remove("open");
}

function openEdit(e, id) { e.stopPropagation(); openForm(id); }

document.getElementById("form-modal").addEventListener("click", e => {
  if (e.target.id === "form-modal") closeForm();
});

function setVisibility(v) {
  state.formVisibility = v;
  document.querySelectorAll(".vis-btn").forEach(btn => {
    btn.classList.toggle("active", parseInt(btn.dataset.vis) === v);
  });
}

async function savePrompt() {
  const body = {
    title:    document.getElementById("f-title").value.trim(),
    content:  document.getElementById("f-content").value.trim(),
    category: document.getElementById("f-category").value.trim(),
    tags:     document.getElementById("f-tags").value.trim(),
    is_public: state.formVisibility
  };
  if (!body.title || !body.content) { alert("标题和内容不能为空"); return; }
  if (state.editingId) {
    await api.put(`/api/prompts/${state.editingId}`, body);
  } else {
    await api.post("/api/prompts", body);
  }
  closeForm();
  loadAll();
}

// ── Delete ───────────────────────────────────────────────
async function deletePrompt(e, id) {
  e.stopPropagation();
  if (!confirm("确认删除该 Prompt？")) return;
  await api.del(`/api/prompts/${id}`);
  loadAll();
}

// ── Search ───────────────────────────────────────────────
let searchTimer;
document.getElementById("search-input").addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadAll, 300);
});

// ── AI Test Panel ────────────────────────────────────────
function openTestPanel() {
  if (!state.currentPrompt) return;
  document.getElementById("test-prompt-content").textContent = state.currentPrompt.content;
  document.getElementById("test-input").value = "";
  document.getElementById("test-result-section").style.display = "none";
  document.getElementById("test-result").textContent = "";
  document.getElementById("test-overlay").classList.add("open");
}

function closeTestPanel() {
  document.getElementById("test-overlay").classList.remove("open");
}

document.getElementById("test-overlay").addEventListener("click", e => {
  if (e.target.id === "test-overlay") closeTestPanel();
});

async function runAITest() {
  const input = document.getElementById("test-input").value.trim();
  if (!input) { alert("请输入测试内容"); return; }
  const btn = document.getElementById("test-send-btn");
  const resultSection = document.getElementById("test-result-section");
  const resultEl = document.getElementById("test-result");
  btn.disabled = true;
  btn.textContent = "⏳ 请求中...";
  resultSection.style.display = "flex";
  resultEl.textContent = "正在等待 AI 响应...";
  try {
    const r = await api.post("/api/settings/test", {
      prompt: state.currentPrompt.content,
      input: input
    });
    if (r.ok) {
      resultEl.textContent = r.response;
    } else {
      resultEl.textContent = "❌ " + (r.error || "请求失败");
      resultEl.classList.add("test-error");
    }
  } catch (e) {
    resultEl.textContent = "❌ 网络错误: " + e.message;
    resultEl.classList.add("test-error");
  }
  btn.disabled = false;
  btn.textContent = "🚀 发送测试";
}

// ── Settings ─────────────────────────────────────────────
async function openSettings() {
  const s = await api.get("/api/settings");
  document.getElementById("s-base-url").value = s.api_base_url || "https://api.openai.com/v1";
  document.getElementById("s-api-key").value = s.api_key || "";
  document.getElementById("s-model").value = s.ai_model || "gpt-3.5-turbo";
  document.getElementById("settings-msg").textContent = "";
  document.getElementById("settings-modal").classList.add("open");
}

function closeSettings() {
  document.getElementById("settings-modal").classList.remove("open");
}

document.getElementById("settings-modal").addEventListener("click", e => {
  if (e.target.id === "settings-modal") closeSettings();
});

async function saveSettings() {
  const msgEl = document.getElementById("settings-msg");
  const body = {
    api_key: document.getElementById("s-api-key").value.trim(),
    api_base_url: document.getElementById("s-base-url").value.trim(),
    ai_model: document.getElementById("s-model").value.trim()
  };
  const r = await api.post("/api/settings", body);
  if (r.ok) {
    msgEl.textContent = "";
    closeSettings();
  } else {
    msgEl.textContent = r.error || "保存失败";
  }
}

// ── Logout ───────────────────────────────────────────────
async function logout() {
  await api.post("/api/auth/logout", {});
  window.location.href = "/login";
}

// ── Start ────────────────────────────────────────────────
init();
