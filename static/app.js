const api = {
  async get(url) {
    const r = await fetch(url);
    if (r.status === 401) { window.location.href = "/login"; return null; }
    return r.json();
  },
  async post(url, body) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.status === 401) { window.location.href = "/login"; return null; }
    return r.json();
  },
  async put(url, body) {
    const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.status === 401) { window.location.href = "/login"; return null; }
    return r.json();
  },
  async patch(url, body) {
    const r = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    if (r.status === 401) { window.location.href = "/login"; return null; }
    return r.json();
  },
  async del(url) {
    const r = await fetch(url, { method: "DELETE" });
    if (r.status === 401) { window.location.href = "/login"; return null; }
    return r.json();
  }
};

let state = {
  prompts: [],
  categories: [],
  activeCategory: "",
  activeView: "mine",
  editingId: null,
  sort: "updated_at",
  detailPromptId: null
};

// ── DOM refs ──────────────────────────────────────────
const cardList      = document.getElementById("card-list");
const searchInput   = document.getElementById("search-input");
const catList       = document.getElementById("cat-list");
const formModal     = document.getElementById("form-modal");
const detailOverlay = document.getElementById("detail-overlay");
const sortSelect    = document.getElementById("sort-select");

// ── Auth ──────────────────────────────────────────────
(async function checkAuth() {
  const res = await fetch("/auth/status");
  const data = await res.json();
  if (!data.authenticated) {
    window.location.href = "/login";
    return;
  }
  document.getElementById("current-user").textContent = data.username;
  initTestPanel();
  loadAll();
})();

document.getElementById("logout-btn").onclick = async () => {
  await fetch("/auth/logout", { method: "POST" });
  window.location.href = "/login";
};

// ── Tabs ──────────────────────────────────────────────
document.querySelectorAll(".tab").forEach(tab => {
  tab.onclick = () => {
    state.activeView = tab.dataset.view;
    state.activeCategory = "";
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    loadAll();
  };
});

// ── Sort ──────────────────────────────────────────────
sortSelect.onchange = () => {
  state.sort = sortSelect.value;
  loadAll();
};

// ── Load ──────────────────────────────────────────────
async function loadAll() {
  const search = searchInput.value.trim();
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (state.activeCategory) params.set("category", state.activeCategory);
  params.set("view", state.activeView);
  params.set("sort", state.sort);

  const [prompts, categories] = await Promise.all([
    api.get("/api/prompts?" + params),
    api.get("/api/categories?view=" + state.activeView)
  ]);
  if (prompts) state.prompts = prompts;
  if (categories) state.categories = categories;
  renderSidebar();
  renderCards();
}

// ── Sidebar ───────────────────────────────────────────
function renderSidebar() {
  catList.innerHTML = "";
  const all = document.createElement("div");
  all.className = "cat-item" + (state.activeCategory === "" ? " active" : "");
  all.textContent = "All";
  all.onclick = () => { state.activeCategory = ""; loadAll(); };
  catList.appendChild(all);

  state.categories.forEach(cat => {
    const el = document.createElement("div");
    el.className = "cat-item" + (state.activeCategory === cat ? " active" : "");
    el.textContent = cat;
    el.onclick = () => { state.activeCategory = cat; loadAll(); };
    catList.appendChild(el);
  });

  // Show/hide "new" button based on view
  document.getElementById("new-btn").style.display =
    state.activeView === "mine" ? "" : "none";
}

// ── Cards ─────────────────────────────────────────────
function renderCards() {
  cardList.innerHTML = "";
  if (!state.prompts.length) {
    const msgs = {
      mine: "No prompts yet. Click \"+ New\" to create one.",
      shared: "No public prompts found.",
      favorites: "No favorites yet."
    };
    cardList.innerHTML = '<div class="empty">' + (msgs[state.activeView] || "No data") + '</div>';
    return;
  }

  state.prompts.forEach(p => {
    const card = document.createElement("div");
    card.className = "card";

    // Use highlighted text if available (from FTS5 search)
    const titleHtml = p.highlight_title || esc(p.title);
    const previewHtml = p.highlight_content || esc(p.content);
    const isOwnPrompt = state.activeView === "mine";
    const isShared = state.activeView === "shared";
    const isFav = p.favorited;

    let actionsHtml = "";
    if (isOwnPrompt) {
      actionsHtml = `
        <span class="vis-badge ${p.visibility === 'public' ? 'vis-public' : 'vis-private'}">${p.visibility === 'public' ? 'Public' : 'Private'}</span>
        <button class="btn btn-vis" onclick="toggleVis(event,${p.id})" title="Toggle visibility">${p.visibility === 'public' ? 'Make Private' : 'Publish'}</button>
        <button class="btn btn-edit" onclick="openEdit(event,${p.id})">Edit</button>
        <button class="btn btn-danger" onclick="deletePrompt(event,${p.id})">Delete</button>`;
    } else if (isShared) {
      actionsHtml = `
        <span class="author-name">@${esc(p.author_name || 'unknown')}</span>
        <button class="btn btn-fav ${isFav ? 'fav-active' : ''}" onclick="toggleFav(event,${p.id})">${isFav ? '&#9733;' : '&#9734;'} Fave</button>
        <button class="btn btn-clone" onclick="clonePrompt(event,${p.id})">Clone</button>`;
    } else {
      // favorites view
      actionsHtml = `
        <button class="btn btn-fav fav-active" onclick="toggleFav(event,${p.id})">&#9733; Unfave</button>
        <button class="btn btn-clone" onclick="clonePrompt(event,${p.id})">Clone</button>`;
    }

    card.innerHTML = `
      <div class="card-title">${titleHtml}</div>
      <div class="card-preview">${previewHtml}</div>
      <div class="card-meta">
        ${p.category ? `<span class="cat-badge">${esc(p.category)}</span>` : ""}
        ${(p.tags || "").split(",").filter(Boolean).map(t => `<span class="tag">${esc(t.trim())}</span>`).join("")}
        <span class="usage-badge" title="Usage count">&#x1F4CB; ${p.usage_count || 0}</span>
        <span class="card-date">${p.updated_at ? p.updated_at.slice(0,16) : ""}</span>
      </div>
      <div class="card-actions">${actionsHtml}</div>`;

    card.addEventListener("click", (e) => {
      if (!e.target.closest("button")) openDetail(p.id);
    });
    cardList.appendChild(card);
  });
}

function esc(str) {
  return String(str || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// ── Detail ────────────────────────────────────────────
async function openDetail(id) {
  state.detailPromptId = id;
  const p = await api.get(`/api/prompts/${id}`);
  if (!p) return;
  document.getElementById("detail-title").textContent = p.title;
  document.getElementById("detail-category").textContent = p.category || "";
  document.getElementById("detail-tags").innerHTML = (p.tags || "").split(",").filter(Boolean)
    .map(t => `<span class="tag">${esc(t.trim())}</span>`).join("");
  document.getElementById("detail-content").textContent = p.content;
  document.getElementById("detail-date").textContent = p.updated_at ? p.updated_at.slice(0,16) : "";

  const visEl = document.getElementById("detail-visibility");
  visEl.textContent = p.visibility === "public" ? "Public" : "Private";
  visEl.className = "vis-badge " + (p.visibility === "public" ? "vis-public" : "vis-private");

  document.getElementById("detail-usage").textContent = "Used " + (p.usage_count || 0) + " times";

  // Reset test panel
  document.getElementById("test-response").textContent = "";
  document.getElementById("test-status").textContent = "";
  document.getElementById("test-message").value = "";
  const testPanel = document.getElementById("test-panel");
  if (testPanel) testPanel.open = false;

  detailOverlay.classList.add("open");
}

document.getElementById("close-detail").onclick = () => detailOverlay.classList.remove("open");
detailOverlay.addEventListener("click", e => { if (e.target === detailOverlay) detailOverlay.classList.remove("open"); });

document.getElementById("copy-btn").onclick = () => {
  const text = document.getElementById("detail-content").textContent;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById("copy-btn");
    btn.textContent = "Copied!";
    setTimeout(() => btn.textContent = "Copy", 1500);
    // Track usage
    if (state.detailPromptId) {
      fetch(`/api/prompts/${state.detailPromptId}/copy`, { method: "POST" });
    }
  });
};

// ── Visibility Toggle ─────────────────────────────────
async function toggleVis(e, id) {
  e.stopPropagation();
  const result = await api.patch(`/api/prompts/${id}/visibility`);
  if (result) loadAll();
}

// ── Favorite ──────────────────────────────────────────
async function toggleFav(e, id) {
  e.stopPropagation();
  await api.post(`/api/prompts/${id}/favorite`);
  loadAll();
}

// ── Clone ─────────────────────────────────────────────
async function clonePrompt(e, id) {
  e.stopPropagation();
  const result = await api.post(`/api/prompts/${id}/clone`);
  if (result) {
    alert("Cloned to your prompts!");
    loadAll();
  }
}

// ── Form Modal ────────────────────────────────────────
document.getElementById("new-btn").onclick = () => openForm(null);

function openForm(id) {
  state.editingId = id;
  document.getElementById("modal-title").textContent = id ? "Edit Prompt" : "New Prompt";
  document.getElementById("f-title").value = "";
  document.getElementById("f-content").value = "";
  document.getElementById("f-category").value = "";
  document.getElementById("f-tags").value = "";
  document.getElementById("f-public").checked = false;

  if (id) {
    api.get(`/api/prompts/${id}`).then(p => {
      if (!p) return;
      document.getElementById("f-title").value = p.title;
      document.getElementById("f-content").value = p.content;
      document.getElementById("f-category").value = p.category || "";
      document.getElementById("f-tags").value = p.tags || "";
      document.getElementById("f-public").checked = p.visibility === "public";
    });
  }
  formModal.classList.add("open");
}

function openEdit(e, id) { e.stopPropagation(); openForm(id); }

document.getElementById("cancel-btn").onclick = () => formModal.classList.remove("open");
formModal.addEventListener("click", e => { if (e.target === formModal) formModal.classList.remove("open"); });

document.getElementById("save-btn").onclick = async () => {
  const body = {
    title:    document.getElementById("f-title").value.trim(),
    content:  document.getElementById("f-content").value.trim(),
    category: document.getElementById("f-category").value.trim(),
    tags:     document.getElementById("f-tags").value.trim(),
    visibility: document.getElementById("f-public").checked ? "public" : "private"
  };
  if (!body.title || !body.content) { alert("Title and content are required"); return; }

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
  if (!confirm("Are you sure you want to delete this prompt?")) return;
  await api.del(`/api/prompts/${id}`);
  loadAll();
}

// ── Search ────────────────────────────────────────────
let searchTimer;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadAll, 300);
});
