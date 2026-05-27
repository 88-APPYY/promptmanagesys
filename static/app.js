// Check auth on load
if (!Auth.isAuthenticated()) {
  window.location.href = "/login";
}

const api = {
  async _fetch(url, opts = {}) {
    opts.headers = { ...(opts.headers || {}), ...Auth.addAuthHeader({}) };
    const r = await fetch(url, opts);
    if (r.status === 401) { Auth.logout(); return null; }
    return r.json();
  },
  async get(url) { return this._fetch(url); },
  async post(url, body) {
    return this._fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  },
  async put(url, body) {
    return this._fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  },
  async del(url) { return this._fetch(url, { method: "DELETE" }); },
  async patch(url, body) {
    return this._fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  }
};

let state = {
  prompts: [],
  categories: [],
  activeCategory: "",
  activeView: "all",
  editingId: null,
  currentDetailId: null
};

// DOM refs
const cardList = document.getElementById("card-list");
const searchInput = document.getElementById("search-input");
const sortSelect = document.getElementById("sort-select");
const catList = document.getElementById("cat-list");
const formModal = document.getElementById("form-modal");
const detailOverlay = document.getElementById("detail-overlay");

// ── Header User Menu ────────────────────────────────
function renderHeader() {
  const user = Auth.getUser();
  const el = document.getElementById("header-right");
  if (!user) { el.innerHTML = ""; return; }
  el.innerHTML = `
    <div class="user-menu">
      <span class="user-name">${esc(user.username)}</span>
      <div class="user-dropdown">
        <div class="dropdown-item" onclick="openApiSettings()">API 设置</div>
        <div class="dropdown-item" onclick="Auth.logout()">退出登录</div>
      </div>
    </div>`;
}

// ── View Switching ──────────────────────────────────
function switchView(view) {
  state.activeView = view;
  state.activeCategory = "";
  document.querySelectorAll("[data-view]").forEach(el => {
    el.classList.toggle("active", el.dataset.view === view);
  });
  loadAll();
}

// ── Load ────────────────────────────────────────────
async function loadAll() {
  const search = searchInput.value.trim();
  const sort = sortSelect.value;
  const params = new URLSearchParams();

  if (state.activeView === "public") {
    if (search) params.set("search", search);
    if (state.activeCategory) params.set("category", state.activeCategory);
    params.set("sort", sort);
    state.prompts = await api.get("/api/prompts/public?" + params);
  } else if (state.activeView === "favorites") {
    if (search) params.set("search", search);
    if (state.activeCategory) params.set("category", state.activeCategory);
    params.set("sort", sort);
    state.prompts = await api.get("/api/prompts/favorites?" + params);
  } else {
    if (search) params.set("search", search);
    if (state.activeCategory) params.set("category", state.activeCategory);
    params.set("sort", sort);
    state.prompts = await api.get("/api/prompts?" + params);
  }

  state.categories = await api.get("/api/prompts/categories");
  renderSidebar();
  renderCards();
}

// ── Sidebar ────────────────────────────────────────
function renderSidebar() {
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

// ── Cards ──────────────────────────────────────────
function renderCards() {
  cardList.innerHTML = "";
  if (!state.prompts.length) {
    const msg = state.activeView === "public"
      ? "公共库暂无 Prompt"
      : state.activeView === "favorites"
        ? "暂无收藏"
        : "暂无 Prompt，点击「新建」添加";
    cardList.innerHTML = `<div class="empty">${msg}</div>`;
    return;
  }
  const isSearching = searchInput.value.trim().length > 0;
  state.prompts.forEach(p => {
    const card = document.createElement("div");
    card.className = "card";

    const isOwner = Auth.getUser() && p.user_id === Auth.getUser().id;
    const visIcon = p.is_public ? "🌐" : "🔒";
    const favIcon = p._favorited ? "★" : "☆";

    // Use snippet for search results, normal content for non-search
    const titleHtml = isSearching && p.title_snippet
      ? Search.sanitizeSnippet(p.title_snippet)
      : esc(p.title);
    const previewHtml = isSearching && p.content_snippet
      ? Search.sanitizeSnippet(p.content_snippet)
      : esc(p.content);

    card.innerHTML = `
      <div class="card-top-row">
        <div class="card-title">${titleHtml}</div>
        ${isOwner ? `<span class="vis-icon" title="${p.is_public ? '公开' : '私密'}">${visIcon}</span>` : ""}
      </div>
      <div class="card-preview">${previewHtml}</div>
      <div class="card-meta">
        ${p.category ? `<span class="cat-badge">${esc(p.category)}</span>` : ""}
        ${(p.tags || "").split(",").filter(Boolean).map(t => `<span class="tag">${esc(t.trim())}</span>`).join("")}
        <span class="copy-count-badge" title="复制次数">📋 ${p.copy_count || 0}</span>
        <span class="card-date">${p.updated_at ? p.updated_at.slice(0, 16) : ""}</span>
      </div>
      <div class="card-actions">
        ${!isOwner ? `<button class="btn btn-fav" onclick="toggleFavorite(event,${p.id})">${favIcon}</button>` : ""}
        ${isOwner ? `<button class="btn btn-edit" onclick="openEdit(event,${p.id})">编辑</button>` : ""}
        ${isOwner ? `<button class="btn btn-danger" onclick="deletePrompt(event,${p.id})">删除</button>` : ""}
        ${!isOwner && p.is_public ? `<button class="btn btn-clone" onclick="clonePrompt(event,${p.id})">克隆</button>` : ""}
      </div>`;
    card.addEventListener("click", () => openDetail(p.id));
    cardList.appendChild(card);
  });
}

function esc(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ── Detail ─────────────────────────────────────────
async function openDetail(id) {
  const p = await api.get(`/api/prompts/${id}`);
  if (!p) return;
  state.currentDetailId = id;
  const isOwner = Auth.getUser() && p.user_id === Auth.getUser().id;

  document.getElementById("detail-title").textContent = p.title;
  document.getElementById("detail-category").textContent = p.category || "";
  document.getElementById("detail-tags").innerHTML = (p.tags || "").split(",").filter(Boolean)
    .map(t => `<span class="tag">${esc(t.trim())}</span>`).join("");
  document.getElementById("detail-content").textContent = p.content;
  document.getElementById("detail-date").textContent = p.updated_at ? p.updated_at.slice(0, 16) : "";
  document.getElementById("detail-copy-count").textContent = `📋 ${p.copy_count || 0}`;

  // Visibility toggle
  const visEl = document.getElementById("detail-visibility");
  if (isOwner) {
    visEl.innerHTML = `<label class="switch"><input type="checkbox" id="vis-toggle" ${p.is_public ? "checked" : ""} /><span class="slider"></span></label><span>${p.is_public ? "公开" : "私密"}</span>`;
    document.getElementById("vis-toggle").onchange = async (e) => {
      const result = await api.patch(`/api/prompts/${id}/visibility`);
      if (result) {
        visEl.querySelector("span:last-child").textContent = result.is_public ? "公开" : "私密";
        loadAll();
      }
    };
  } else {
    visEl.innerHTML = "";
  }

  // Favorite & Clone buttons
  const favBtn = document.getElementById("fav-btn");
  favBtn.style.display = isOwner ? "none" : "";
  favBtn.textContent = "☆ 收藏";
  favBtn.onclick = async () => {
    const result = await api.post(`/api/prompts/${id}/favorite`);
    if (result) favBtn.textContent = result.favorited ? "★ 已收藏" : "☆ 收藏";
  };

  const cloneBtn = document.getElementById("clone-btn");
  cloneBtn.style.display = isOwner || !p.is_public ? "none" : "";

  detailOverlay.classList.add("open");
}

document.getElementById("close-detail").onclick = () => detailOverlay.classList.remove("open");
detailOverlay.addEventListener("click", e => { if (e.target === detailOverlay) detailOverlay.classList.remove("open"); });

// Copy with count increment
document.getElementById("copy-btn").onclick = () => {
  const text = document.getElementById("detail-content").textContent;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById("copy-btn");
    btn.textContent = "已复制 ✓";
    setTimeout(() => btn.textContent = "复制内容", 1500);
  });
  // Increment copy count
  if (state.currentDetailId) {
    api.post(`/api/prompts/${state.currentDetailId}/copy`);
  }
};

// Clone
document.getElementById("clone-btn").onclick = async () => {
  if (!state.currentDetailId) return;
  if (!confirm("克隆此 Prompt 到你的空间？")) return;
  const result = await api.post(`/api/prompts/${state.currentDetailId}/clone`);
  if (result && result.id) {
    alert("克隆成功！");
    detailOverlay.classList.remove("open");
    loadAll();
  }
};

// ── Favorite toggle on card ─────────────────────────
async function toggleFavorite(e, id) {
  e.stopPropagation();
  await api.post(`/api/prompts/${id}/favorite`);
  loadAll();
}

// ── Clone on card ──────────────────────────────────
async function clonePrompt(e, id) {
  e.stopPropagation();
  if (!confirm("克隆此 Prompt 到你的空间？")) return;
  const result = await api.post(`/api/prompts/${id}/clone`);
  if (result && result.id) {
    alert("克隆成功！");
    loadAll();
  }
}

// ── Form Modal ─────────────────────────────────────
document.getElementById("new-btn").onclick = () => openForm(null);

function openForm(id) {
  state.editingId = id;
  document.getElementById("modal-title").textContent = id ? "编辑 Prompt" : "新建 Prompt";
  document.getElementById("f-title").value = "";
  document.getElementById("f-content").value = "";
  document.getElementById("f-category").value = "";
  document.getElementById("f-tags").value = "";
  document.getElementById("f-public").checked = false;

  if (id) {
    api.get(`/api/prompts/${id}`).then(p => {
      document.getElementById("f-title").value = p.title;
      document.getElementById("f-content").value = p.content;
      document.getElementById("f-category").value = p.category || "";
      document.getElementById("f-tags").value = p.tags || "";
      document.getElementById("f-public").checked = !!p.is_public;
    });
  }
  formModal.classList.add("open");
}

function openEdit(e, id) { e.stopPropagation(); openForm(id); }

document.getElementById("cancel-btn").onclick = () => formModal.classList.remove("open");
formModal.addEventListener("click", e => { if (e.target === formModal) formModal.classList.remove("open"); });

document.getElementById("save-btn").onclick = async () => {
  const body = {
    title: document.getElementById("f-title").value.trim(),
    content: document.getElementById("f-content").value.trim(),
    category: document.getElementById("f-category").value.trim(),
    tags: document.getElementById("f-tags").value.trim(),
    is_public: document.getElementById("f-public").checked ? 1 : 0
  };
  if (!body.title || !body.content) { alert("标题和内容不能为空"); return; }

  if (state.editingId) {
    await api.put(`/api/prompts/${state.editingId}`, body);
  } else {
    await api.post("/api/prompts", body);
  }
  formModal.classList.remove("open");
  loadAll();
};

// ── Delete ─────────────────────────────────────────
async function deletePrompt(e, id) {
  e.stopPropagation();
  if (!confirm("确认删除该 Prompt？")) return;
  await api.del(`/api/prompts/${id}`);
  loadAll();
}

// ── Search (FTS) ──────────────────────────────────
let searchTimer;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadAll, 300);
});

// ── Sort ──────────────────────────────────────────
sortSelect.addEventListener("change", loadAll);

// ── API Settings Modal ─────────────────────────────
async function openApiSettings() {
  const modal = document.getElementById("api-settings-modal");
  const settings = await LLM.getSettings();
  document.getElementById("s-endpoint").value = settings?.api_endpoint || "";
  document.getElementById("s-apikey").value = settings?.api_key_masked || "";
  document.getElementById("s-model").value = settings?.model_name || "";
  // Mark key as masked so we don't accidentally overwrite
  document.getElementById("s-apikey").dataset.masked = settings?.api_key_masked ? "1" : "0";
  modal.classList.add("open");
}

document.getElementById("api-cancel-btn").onclick = () => {
  document.getElementById("api-settings-modal").classList.remove("open");
};
document.getElementById("api-settings-modal").addEventListener("click", e => {
  if (e.target === document.getElementById("api-settings-modal"))
    document.getElementById("api-settings-modal").classList.remove("open");
});

document.getElementById("api-save-btn").onclick = async () => {
  const endpoint = document.getElementById("s-endpoint").value.trim();
  let apiKey = document.getElementById("s-apikey").value.trim();
  const model = document.getElementById("s-model").value.trim();
  // If key wasn't changed (still masked), send masked value so backend preserves it
  const masked = document.getElementById("s-apikey").dataset.masked === "1";
  if (masked && apiKey.includes("****")) {
    apiKey = "____preserve____";
  }
  await LLM.saveSettings(endpoint, apiKey, model);
  document.getElementById("api-settings-modal").classList.remove("open");
  alert("API 设置已保存");
};

// ── LLM Test Panel ─────────────────────────────────
document.getElementById("test-llm-btn").onclick = () => {
  const content = document.getElementById("detail-content").textContent;
  document.getElementById("llm-input").value = content;
  document.getElementById("llm-response").textContent = "";
  document.getElementById("llm-panel").classList.add("open");
};

document.getElementById("llm-close-btn").onclick = () => {
  LLM.stop();
  document.getElementById("llm-panel").classList.remove("open");
};

document.getElementById("llm-send-btn").onclick = () => {
  const content = document.getElementById("llm-input").value.trim();
  if (!content) return;
  const respEl = document.getElementById("llm-response");
  respEl.textContent = "";
  document.getElementById("llm-send-btn").style.display = "none";
  document.getElementById("llm-stop-btn").style.display = "";

  LLM.testStream(
    content,
    (delta) => { respEl.textContent += delta; },
    () => {
      document.getElementById("llm-send-btn").style.display = "";
      document.getElementById("llm-stop-btn").style.display = "none";
    },
    (err) => {
      respEl.textContent += "\n[Error] " + err;
      document.getElementById("llm-send-btn").style.display = "";
      document.getElementById("llm-stop-btn").style.display = "none";
    }
  );
};

document.getElementById("llm-stop-btn").onclick = () => {
  LLM.stop();
  document.getElementById("llm-send-btn").style.display = "";
  document.getElementById("llm-stop-btn").style.display = "none";
};

// ── Init ──────────────────────────────────────────
renderHeader();
loadAll();
