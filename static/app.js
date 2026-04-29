const api = {
  async get(url) {
    const r = await fetch(url); return r.json();
  },
  async post(url, body) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return r.json();
  },
  async put(url, body) {
    const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return r.json();
  },
  async del(url) {
    const r = await fetch(url, { method: "DELETE" }); return r.json();
  }
};

let state = { prompts: [], categories: [], activeCategory: "", editingId: null };

// ── DOM refs ──────────────────────────────────────────
const cardList      = document.getElementById("card-list");
const searchInput   = document.getElementById("search-input");
const catList       = document.getElementById("cat-list");
const formModal     = document.getElementById("form-modal");
const detailOverlay = document.getElementById("detail-overlay");

// ── Load ──────────────────────────────────────────────
async function loadAll() {
  const search = searchInput.value.trim();
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (state.activeCategory) params.set("category", state.activeCategory);
  [state.prompts, state.categories] = await Promise.all([
    api.get("/api/prompts?" + params),
    api.get("/api/categories")
  ]);
  renderSidebar();
  renderCards();
}

// ── Sidebar ───────────────────────────────────────────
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

// ── Cards ─────────────────────────────────────────────
function renderCards() {
  cardList.innerHTML = "";
  if (!state.prompts.length) {
    cardList.innerHTML = '<div class="empty">暂无 Prompt，点击「新建」添加</div>';
    return;
  }
  state.prompts.forEach(p => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="card-title">${esc(p.title)}</div>
      <div class="card-preview">${esc(p.content)}</div>
      <div class="card-meta">
        ${p.category ? `<span class="cat-badge">${esc(p.category)}</span>` : ""}
        ${(p.tags || "").split(",").filter(Boolean).map(t => `<span class="tag">${esc(t.trim())}</span>`).join("")}
        <span class="card-date">${p.updated_at ? p.updated_at.slice(0,16) : ""}</span>
      </div>
      <div class="card-actions">
        <button class="btn btn-edit" onclick="openEdit(event,${p.id})">编辑</button>
        <button class="btn btn-danger" onclick="deletePrompt(event,${p.id})">删除</button>
      </div>`;
    card.addEventListener("click", () => openDetail(p.id));
    cardList.appendChild(card);
  });
}

function esc(str) {
  return String(str || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// ── Detail ────────────────────────────────────────────
async function openDetail(id) {
  const p = await api.get(`/api/prompts/${id}`);
  document.getElementById("detail-title").textContent = p.title;
  document.getElementById("detail-category").textContent = p.category || "";
  document.getElementById("detail-tags").innerHTML = (p.tags || "").split(",").filter(Boolean)
    .map(t => `<span class="tag">${esc(t.trim())}</span>`).join("");
  document.getElementById("detail-content").textContent = p.content;
  document.getElementById("detail-date").textContent = p.updated_at ? p.updated_at.slice(0,16) : "";
  detailOverlay.classList.add("open");
}

document.getElementById("close-detail").onclick = () => detailOverlay.classList.remove("open");
detailOverlay.addEventListener("click", e => { if (e.target === detailOverlay) detailOverlay.classList.remove("open"); });

document.getElementById("copy-btn").onclick = () => {
  const text = document.getElementById("detail-content").textContent;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById("copy-btn");
    btn.textContent = "已复制 ✓";
    setTimeout(() => btn.textContent = "复制内容", 1500);
  });
};

// ── Form Modal ────────────────────────────────────────
document.getElementById("new-btn").onclick = () => openForm(null);

function openForm(id) {
  state.editingId = id;
  document.getElementById("modal-title").textContent = id ? "编辑 Prompt" : "新建 Prompt";
  document.getElementById("f-title").value = "";
  document.getElementById("f-content").value = "";
  document.getElementById("f-category").value = "";
  document.getElementById("f-tags").value = "";

  if (id) {
    api.get(`/api/prompts/${id}`).then(p => {
      document.getElementById("f-title").value = p.title;
      document.getElementById("f-content").value = p.content;
      document.getElementById("f-category").value = p.category || "";
      document.getElementById("f-tags").value = p.tags || "";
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

// ── Init ──────────────────────────────────────────────
loadAll();
