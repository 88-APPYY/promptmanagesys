// ── API helpers ──────────────────────────────────────
async function apiFetch(url, options = {}) {
  const r = await fetch(url, options);
  if (r.status === 401 && !url.includes("/api/auth/")) {
    state.user = null;
    renderApp();
    return null;
  }
  return r;
}

const api = {
  async get(url) {
    const r = await apiFetch(url);
    return r ? r.json() : null;
  },
  async post(url, body) {
    const r = await apiFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return r ? r.json() : null;
  },
  async put(url, body) {
    const r = await apiFetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return r ? r.json() : null;
  },
  async del(url) {
    const r = await apiFetch(url, { method: "DELETE" });
    return r ? r.json() : null;
  },
};

// ── State ────────────────────────────────────────────
let state = {
  user: null,
  prompts: [],
  categories: [],
  activeCategory: "",
  editingId: null,
  activeTab: "my",
  sortBy: "updated_at",
  favoriteIds: new Set(),
  currentDetailPrompt: null,
  aiAbortController: null,
};

// ── DOM refs ─────────────────────────────────────────
const authView = document.getElementById("auth-view");
const appView = document.getElementById("app-view");
const cardList = document.getElementById("card-list");
const searchInput = document.getElementById("search-input");
const catList = document.getElementById("cat-list");
const formModal = document.getElementById("form-modal");
const detailOverlay = document.getElementById("detail-overlay");
const settingsModal = document.getElementById("settings-modal");
const sortBtn = document.getElementById("sort-btn");

// ── Render app based on auth state ───────────────────
function renderApp() {
  if (state.user) {
    authView.style.display = "none";
    appView.style.display = "block";
    document.getElementById("user-menu-btn").textContent = state.user.username + " ▾";
    loadAll();
    loadFavoriteIds();
  } else {
    authView.style.display = "flex";
    appView.style.display = "none";
  }
}

// ── Auth: tabs ───────────────────────────────────────
document.querySelectorAll(".auth-tab").forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll(".auth-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    const target = tab.dataset.tab;
    document.getElementById("auth-login").style.display = target === "login" ? "flex" : "none";
    document.getElementById("auth-register").style.display = target === "register" ? "flex" : "none";
    document.getElementById("login-error").textContent = "";
    document.getElementById("reg-error").textContent = "";
  };
});

// ── Auth: login ──────────────────────────────────────
document.getElementById("login-btn").onclick = async () => {
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;
  const errEl = document.getElementById("login-error");
  errEl.textContent = "";
  if (!username || !password) { errEl.textContent = "请输入用户名和密码"; return; }
  const r = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await r.json();
  if (!r.ok) { errEl.textContent = data.error; return; }
  state.user = data;
  renderApp();
};

document.getElementById("login-password").addEventListener("keydown", (e) => {
  if (e.key === "Enter") document.getElementById("login-btn").click();
});

// ── Auth: register ───────────────────────────────────
document.getElementById("reg-btn").onclick = async () => {
  const username = document.getElementById("reg-username").value.trim();
  const password = document.getElementById("reg-password").value;
  const password2 = document.getElementById("reg-password2").value;
  const errEl = document.getElementById("reg-error");
  errEl.textContent = "";
  if (!username || !password) { errEl.textContent = "请输入用户名和密码"; return; }
  if (password !== password2) { errEl.textContent = "两次密码不一致"; return; }
  const r = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await r.json();
  if (!r.ok) { errEl.textContent = data.error; return; }
  state.user = data;
  renderApp();
};

document.getElementById("reg-password2").addEventListener("keydown", (e) => {
  if (e.key === "Enter") document.getElementById("reg-btn").click();
});

// ── User menu ────────────────────────────────────────
document.getElementById("user-menu-btn").onclick = (e) => {
  e.stopPropagation();
  document.getElementById("user-dropdown").classList.toggle("open");
};
document.addEventListener("click", () => {
  document.getElementById("user-dropdown").classList.remove("open");
});
document.getElementById("logout-btn").onclick = async () => {
  await api.post("/api/auth/logout", {});
  state.user = null;
  state.prompts = [];
  state.categories = [];
  state.favoriteIds.clear();
  renderApp();
};

// ── Tab bar ──────────────────────────────────────────
document.querySelectorAll(".tab-item").forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll(".tab-item").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    state.activeTab = tab.dataset.tab;
    state.activeCategory = "";
    searchInput.value = "";
    document.getElementById("new-btn").style.display = state.activeTab === "my" ? "" : "none";
    loadAll();
  };
});

// ── Sort toggle ──────────────────────────────────────
sortBtn.onclick = () => {
  if (state.sortBy === "updated_at") {
    state.sortBy = "copy_count";
    sortBtn.textContent = "按使用量";
    sortBtn.classList.add("active");
  } else {
    state.sortBy = "updated_at";
    sortBtn.textContent = "按时间";
    sortBtn.classList.remove("active");
  }
  loadAll();
};

// ── Load data ────────────────────────────────────────
async function loadAll() {
  const search = searchInput.value.trim();
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (state.activeCategory) params.set("category", state.activeCategory);
  params.set("sort", state.sortBy);

  let prompts, categories;
  if (state.activeTab === "my") {
    [prompts, categories] = await Promise.all([
      api.get("/api/prompts?" + params),
      api.get("/api/categories"),
    ]);
  } else if (state.activeTab === "library") {
    [prompts, categories] = await Promise.all([
      api.get("/api/library?" + params),
      api.get("/api/library/categories"),
    ]);
  } else {
    prompts = await api.get("/api/favorites");
    categories = [];
  }

  if (!prompts) return;
  state.prompts = prompts;
  state.categories = categories || [];
  renderSidebar();
  renderCards();
}

async function loadFavoriteIds() {
  const ids = await api.get("/api/favorites/ids");
  if (ids) state.favoriteIds = new Set(ids);
}

// ── Sidebar ──────────────────────────────────────────
function renderSidebar() {
  catList.innerHTML = "";
  if (state.activeTab === "favorites") return;

  const all = document.createElement("div");
  all.className = "cat-item" + (state.activeCategory === "" ? " active" : "");
  all.textContent = "全部";
  all.onclick = () => { state.activeCategory = ""; loadAll(); };
  catList.appendChild(all);

  state.categories.forEach((cat) => {
    const el = document.createElement("div");
    el.className = "cat-item" + (state.activeCategory === cat ? " active" : "");
    el.textContent = cat;
    el.onclick = () => { state.activeCategory = cat; loadAll(); };
    catList.appendChild(el);
  });
}

// ── Cards ────────────────────────────────────────────
function esc(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function allowMark(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/&lt;mark&gt;/g, "<mark>")
    .replace(/&lt;\/mark&gt;/g, "</mark>");
}

function renderCards() {
  cardList.innerHTML = "";
  if (!state.prompts.length) {
    const msg = state.activeTab === "my"
      ? '暂无 Prompt，点击「新建」添加'
      : state.activeTab === "library"
      ? "公共库暂无内容"
      : "暂无收藏";
    cardList.innerHTML = `<div class="empty">${msg}</div>`;
    return;
  }
  state.prompts.forEach((p) => {
    const card = document.createElement("div");
    card.className = "card";

    const hasSearch = searchInput.value.trim();
    const previewText = hasSearch && p.content_snippet
      ? allowMark(p.content_snippet)
      : esc(p.content);

    let titleExtra = "";
    if (state.activeTab === "my") {
      titleExtra = p.visibility === "public"
        ? '<span class="visibility-icon" title="公开">🌐</span>'
        : '<span class="visibility-icon" title="私有">🔒</span>';
    }

    let metaExtra = "";
    if (p.copy_count > 0) {
      metaExtra += `<span class="copy-count-badge">📋 ${p.copy_count}</span>`;
    }
    if ((state.activeTab === "library" || state.activeTab === "favorites") && p.author) {
      metaExtra += `<span class="author-badge">${esc(p.author)}</span>`;
    }

    let actions = "";
    if (state.activeTab === "my") {
      actions = `
        <button class="btn btn-edit" onclick="openEdit(event,${p.id})">编辑</button>
        <button class="btn btn-danger" onclick="deletePrompt(event,${p.id})">删除</button>`;
    } else if (state.activeTab === "library") {
      const isFav = state.favoriteIds.has(p.id);
      actions = `
        <button class="btn-fav ${isFav ? "active" : ""}" onclick="toggleFav(event,${p.id})">${isFav ? "❤ 已收藏" : "♡ 收藏"}</button>
        <button class="btn btn-clone" onclick="clonePrompt(event,${p.id})">克隆</button>`;
    } else {
      actions = `<button class="btn-fav active" onclick="toggleFav(event,${p.id})">❤ 取消收藏</button>`;
    }

    card.innerHTML = `
      <div class="card-title">${titleExtra}${esc(p.title)}</div>
      <div class="card-preview">${previewText}</div>
      <div class="card-meta">
        ${p.category ? `<span class="cat-badge">${esc(p.category)}</span>` : ""}
        ${(p.tags || "").split(",").filter(Boolean).map((t) => `<span class="tag">${esc(t.trim())}</span>`).join("")}
        ${metaExtra}
        <span class="card-date">${p.updated_at ? p.updated_at.slice(0, 16) : ""}</span>
      </div>
      <div class="card-actions">${actions}</div>`;
    card.addEventListener("click", () => openDetail(p.id));
    cardList.appendChild(card);
  });
}

// ── Favorites ────────────────────────────────────────
async function toggleFav(e, id) {
  e.stopPropagation();
  if (state.favoriteIds.has(id)) {
    await api.del(`/api/favorites/${id}`);
    state.favoriteIds.delete(id);
  } else {
    await api.post(`/api/favorites/${id}`, {});
    state.favoriteIds.add(id);
  }
  if (state.activeTab === "favorites") {
    loadAll();
  } else {
    renderCards();
  }
}

// ── Clone ────────────────────────────────────────────
async function clonePrompt(e, id) {
  e.stopPropagation();
  const result = await api.post(`/api/library/${id}/clone`, {});
  if (result && result.id) {
    alert("已克隆到我的空间");
  }
}

// ── Detail ───────────────────────────────────────────
async function openDetail(id) {
  const p = await api.get(`/api/prompts/${id}`);
  if (!p) return;
  state.currentDetailPrompt = p;

  document.getElementById("detail-title").textContent = p.title;
  document.getElementById("detail-category").textContent = p.category || "";
  document.getElementById("detail-tags").innerHTML = (p.tags || "")
    .split(",")
    .filter(Boolean)
    .map((t) => `<span class="tag">${esc(t.trim())}</span>`)
    .join("");
  document.getElementById("detail-content").textContent = p.content;
  document.getElementById("detail-date").textContent = p.updated_at ? p.updated_at.slice(0, 16) : "";
  document.getElementById("detail-copy-count").textContent = p.copy_count ? `📋 已使用 ${p.copy_count} 次` : "";
  document.getElementById("detail-author").textContent = p.author ? `作者: ${p.author}` : "";

  const isOwn = state.user && p.user_id === state.user.id;
  const isPublic = p.visibility === "public";

  document.getElementById("ai-test-btn").style.display = "";
  document.getElementById("ai-test-area").style.display = "none";
  document.getElementById("ai-response").textContent = "";

  const favBtn = document.getElementById("detail-fav-btn");
  const cloneBtn = document.getElementById("detail-clone-btn");
  if (!isOwn && isPublic) {
    favBtn.style.display = "";
    cloneBtn.style.display = "";
    const isFav = state.favoriteIds.has(p.id);
    favBtn.textContent = isFav ? "❤ 已收藏" : "♡ 收藏";
    favBtn.className = "btn-fav" + (isFav ? " active" : "");
  } else {
    favBtn.style.display = "none";
    cloneBtn.style.display = "none";
  }

  detailOverlay.classList.add("open");
}

document.getElementById("close-detail").onclick = () => {
  detailOverlay.classList.remove("open");
  if (state.aiAbortController) {
    state.aiAbortController.abort();
    state.aiAbortController = null;
  }
};
detailOverlay.addEventListener("click", (e) => {
  if (e.target === detailOverlay) {
    detailOverlay.classList.remove("open");
    if (state.aiAbortController) {
      state.aiAbortController.abort();
      state.aiAbortController = null;
    }
  }
});

// ── Detail: favorite button ──────────────────────────
document.getElementById("detail-fav-btn").onclick = async () => {
  const p = state.currentDetailPrompt;
  if (!p) return;
  if (state.favoriteIds.has(p.id)) {
    await api.del(`/api/favorites/${p.id}`);
    state.favoriteIds.delete(p.id);
  } else {
    await api.post(`/api/favorites/${p.id}`, {});
    state.favoriteIds.add(p.id);
  }
  const isFav = state.favoriteIds.has(p.id);
  const btn = document.getElementById("detail-fav-btn");
  btn.textContent = isFav ? "❤ 已收藏" : "♡ 收藏";
  btn.className = "btn-fav" + (isFav ? " active" : "");
  renderCards();
};

// ── Detail: clone button ─────────────────────────────
document.getElementById("detail-clone-btn").onclick = async () => {
  const p = state.currentDetailPrompt;
  if (!p) return;
  const result = await api.post(`/api/library/${p.id}/clone`, {});
  if (result && result.id) {
    alert("已克隆到我的空间");
  }
};

// ── Copy with tracking ──────────────────────────────
document.getElementById("copy-btn").onclick = async () => {
  const text = document.getElementById("detail-content").textContent;
  const p = state.currentDetailPrompt;
  try {
    await navigator.clipboard.writeText(text);
    const btn = document.getElementById("copy-btn");
    btn.textContent = "已复制 ✓";
    setTimeout(() => (btn.textContent = "复制内容"), 1500);
  } catch (_) {}
  if (p) {
    const result = await api.post(`/api/prompts/${p.id}/copy`, {});
    if (result) {
      p.copy_count = result.copy_count;
      document.getElementById("detail-copy-count").textContent = `📋 已使用 ${result.copy_count} 次`;
    }
  }
};

// ── AI Test ──────────────────────────────────────────
document.getElementById("ai-test-btn").onclick = async () => {
  const p = state.currentDetailPrompt;
  if (!p) return;

  const settings = await api.get("/api/ai/settings");
  if (!settings || (!settings.has_key && !settings.api_base_url)) {
    if (confirm("尚未配置 API，是否现在去设置？")) openSettings();
    return;
  }

  document.getElementById("ai-test-area").style.display = "block";
  const responseEl = document.getElementById("ai-response");
  responseEl.textContent = "";
  responseEl.classList.add("streaming");
  document.getElementById("ai-stop-btn").style.display = "";

  const controller = new AbortController();
  state.aiAbortController = controller;

  try {
    const resp = await fetch("/api/ai/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: p.content }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const err = await resp.json();
      responseEl.textContent = err.error || "请求失败";
      responseEl.classList.remove("streaming");
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const payload = line.slice(6).trim();
        if (payload === "[DONE]") break;
        try {
          const obj = JSON.parse(payload);
          if (obj.error) {
            responseEl.textContent += "\n[错误] " + obj.error;
          } else if (obj.text) {
            responseEl.textContent += obj.text;
          }
        } catch (_) {}
      }
    }
  } catch (e) {
    if (e.name !== "AbortError") {
      responseEl.textContent += "\n[错误] " + e.message;
    }
  } finally {
    responseEl.classList.remove("streaming");
    document.getElementById("ai-stop-btn").style.display = "none";
    state.aiAbortController = null;
  }
};

document.getElementById("ai-stop-btn").onclick = () => {
  if (state.aiAbortController) {
    state.aiAbortController.abort();
    state.aiAbortController = null;
  }
};

// ── Form Modal ───────────────────────────────────────
document.getElementById("new-btn").onclick = () => openForm(null);

function openForm(id) {
  state.editingId = id;
  document.getElementById("modal-title").textContent = id ? "编辑 Prompt" : "新建 Prompt";
  document.getElementById("f-title").value = "";
  document.getElementById("f-content").value = "";
  document.getElementById("f-category").value = "";
  document.getElementById("f-tags").value = "";
  document.querySelector('input[name="visibility"][value="private"]').checked = true;

  if (id) {
    api.get(`/api/prompts/${id}`).then((p) => {
      if (!p) return;
      document.getElementById("f-title").value = p.title;
      document.getElementById("f-content").value = p.content;
      document.getElementById("f-category").value = p.category || "";
      document.getElementById("f-tags").value = p.tags || "";
      const vis = p.visibility || "private";
      const radio = document.querySelector(`input[name="visibility"][value="${vis}"]`);
      if (radio) radio.checked = true;
    });
  }
  formModal.classList.add("open");
}

function openEdit(e, id) {
  e.stopPropagation();
  openForm(id);
}

document.getElementById("cancel-btn").onclick = () => formModal.classList.remove("open");
formModal.addEventListener("click", (e) => {
  if (e.target === formModal) formModal.classList.remove("open");
});

document.getElementById("save-btn").onclick = async () => {
  const body = {
    title: document.getElementById("f-title").value.trim(),
    content: document.getElementById("f-content").value.trim(),
    category: document.getElementById("f-category").value.trim(),
    tags: document.getElementById("f-tags").value.trim(),
    visibility: document.querySelector('input[name="visibility"]:checked').value,
  };
  if (!body.title || !body.content) {
    alert("标题和内容不能为空");
    return;
  }

  if (state.editingId) {
    await api.put(`/api/prompts/${state.editingId}`, body);
  } else {
    await api.post("/api/prompts", body);
  }
  formModal.classList.remove("open");
  loadAll();
};

// ── Delete ────────────────────────────────────────────
async function deletePrompt(e, id) {
  e.stopPropagation();
  if (!confirm("确认删除该 Prompt？")) return;
  await api.del(`/api/prompts/${id}`);
  loadAll();
}

// ── Search ────────────────────────────────────────────
let searchTimer;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadAll, 300);
});

// ── Settings Modal ───────────────────────────────────
document.getElementById("settings-btn").onclick = () => openSettings();

async function openSettings() {
  document.getElementById("user-dropdown").classList.remove("open");
  const settings = await api.get("/api/ai/settings");
  if (settings) {
    document.getElementById("s-base-url").value = settings.api_base_url || "";
    document.getElementById("s-model").value = settings.model_name || "";
    document.getElementById("s-api-key").value = "";
    document.getElementById("s-api-key").placeholder = settings.has_key
      ? "已设置（留空保持不变）"
      : "输入 API Key";
  }
  settingsModal.classList.add("open");
}

document.getElementById("settings-cancel").onclick = () => settingsModal.classList.remove("open");
settingsModal.addEventListener("click", (e) => {
  if (e.target === settingsModal) settingsModal.classList.remove("open");
});

document.getElementById("settings-save").onclick = async () => {
  const body = {
    api_base_url: document.getElementById("s-base-url").value.trim(),
    api_key: document.getElementById("s-api-key").value,
    model_name: document.getElementById("s-model").value.trim(),
  };
  await api.put("/api/ai/settings", body);
  settingsModal.classList.remove("open");
};

// ── Init ──────────────────────────────────────────────
async function init() {
  const result = await api.get("/api/auth/me");
  if (result && result.user) {
    state.user = result.user;
  }
  renderApp();
}

init();
