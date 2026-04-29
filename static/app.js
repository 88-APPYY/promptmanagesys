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

const templates = [
  {
    id: "blank",
    name: "空白模板",
    icon: "📄",
    description: "从头创建一个新的Prompt",
    category: "通用",
    title: "",
    content: "",
    tags: ""
  },
  {
    id: "writing",
    name: "写作助手",
    icon: "✍️",
    description: "帮助生成各种类型的文章、博客、故事等",
    category: "写作",
    title: "写作助手",
    content: `你是一位专业的写作助手。请根据以下要求帮助我完成写作任务：

【写作类型】：请在这里描述你要写的内容类型（如：博客文章、短篇小说、产品描述等）

【目标读者】：请描述目标读者群体

【核心要点】：
1. 要点一
2. 要点二
3. 要点三

【风格要求】：请描述期望的写作风格（如：正式、轻松、幽默等）

【字数要求】：请说明字数要求

请根据以上信息，帮我生成一篇高质量的文章。`,
    tags: "写作, 创作, 内容生成"
  },
  {
    id: "coding",
    name: "代码专家",
    icon: "💻",
    description: "用于代码编写、调试、优化和解释",
    category: "编程",
    title: "代码专家",
    content: `你是一位资深的软件工程师，精通多种编程语言和开发框架。请帮我处理以下代码任务：

【任务类型】：请选择/描述任务类型
- 代码编写：需要编写新功能
- 代码调试：需要解决bug
- 代码优化：需要改进现有代码
- 代码解释：需要理解现有代码
- 代码重构：需要重构代码结构

【编程语言】：请说明使用的编程语言

【需求描述】：请详细描述你的需求

【现有代码（如有）】：
\`\`\`
在此处粘贴现有代码
\`\`\`

【期望输出】：请描述你期望的结果

请提供详细的解决方案，包括代码实现和必要的解释。`,
    tags: "编程, 代码, 开发"
  },
  {
    id: "translation",
    name: "翻译专家",
    icon: "🌍",
    description: "专业的多语言翻译和本地化助手",
    category: "翻译",
    title: "翻译专家",
    content: `你是一位专业的翻译专家，精通多种语言，能够准确理解原文的语境和文化内涵。

【翻译任务类型】：
- 文档翻译：正式文档、合同、报告等
- 内容翻译：文章、博客、营销文案等
- 口语翻译：日常对话、商务交流等
- 本地化：软件界面、产品说明等

【源语言】：请输入源语言

【目标语言】：请输入目标语言

【原文内容】：
请在此处粘贴需要翻译的内容

【特殊要求】：
- 保持原文风格
- 使用专业术语
- 口语化表达
- 其他特殊要求

请提供准确、自然的翻译结果。`,
    tags: "翻译, 多语言, 本地化"
  },
  {
    id: "analysis",
    name: "数据分析",
    icon: "📊",
    description: "数据分析、可视化和洞察报告生成",
    category: "分析",
    title: "数据分析专家",
    content: `你是一位资深的数据分析师，擅长数据解读、统计分析和商业洞察。

【分析任务类型】：
- 数据描述：了解数据基本情况
- 趋势分析：分析数据变化趋势
- 对比分析：多维度数据对比
- 问题诊断：定位异常或问题原因
- 预测分析：基于历史数据预测

【数据概览】：
请描述你的数据情况：
- 数据来源：
- 数据规模：
- 时间范围：
- 数据字段：

【分析目标】：请详细描述你希望从数据中获得什么洞察

【关键问题】：
1. 问题一
2. 问题二
3. 问题三

请基于以上信息，提供专业的分析思路和方法建议。`,
    tags: "数据分析, 商业智能, 可视化"
  },
  {
    id: "learning",
    name: "学习导师",
    icon: "📚",
    description: "学习规划、知识点讲解和练习生成",
    category: "教育",
    title: "学习导师",
    content: `你是一位经验丰富的教育导师，擅长知识传授、学习规划和能力培养。

【学习主题】：请描述你想学习的主题或领域

【当前水平】：
- 初学者：完全不了解
- 入门级：了解基本概念
- 中级：有一定实践经验
- 高级：希望深入研究

【学习目标】：
- 掌握基础概念
- 能够实际应用
- 深入理解原理
- 解决特定问题

【可用时间】：请描述你每周可用于学习的时间

【偏好的学习方式】：
- 理论讲解为主
- 实践练习为主
- 案例分析为主
- 混合方式

请根据你的情况，制定一个合理的学习计划，并开始讲解核心知识点。`,
    tags: "学习, 教育, 知识"
  }
];

const STORAGE_KEY = "promptmanagesys_draft";

let state = { 
  prompts: [], 
  categories: [], 
  activeCategory: "", 
  editingId: null,
  viewMode: "card"
};

const cardList      = document.getElementById("card-list");
const searchInput   = document.getElementById("search-input");
const catList       = document.getElementById("cat-list");
const formModal     = document.getElementById("form-modal");
const detailOverlay = document.getElementById("detail-overlay");
const templateModal = document.getElementById("template-modal");
const templateList  = document.getElementById("template-list");

let autoSaveTimer = null;

function getDraft() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

function saveDraft(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...data,
      timestamp: Date.now()
    }));
  } catch {}
}

function clearDraft() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

function startAutoSave() {
  const inputs = ["f-title", "f-content", "f-category", "f-tags"];
  inputs.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => {
        clearTimeout(autoSaveTimer);
        autoSaveTimer = setTimeout(() => {
          const draft = {
            title: document.getElementById("f-title").value,
            content: document.getElementById("f-content").value,
            category: document.getElementById("f-category").value,
            tags: document.getElementById("f-tags").value
          };
          saveDraft(draft);
        }, 500);
      });
    }
  });
}

function loadDraftToForm() {
  const draft = getDraft();
  if (draft && draft.timestamp) {
    const age = Date.now() - draft.timestamp;
    if (age < 24 * 60 * 60 * 1000) {
      document.getElementById("f-title").value = draft.title || "";
      document.getElementById("f-content").value = draft.content || "";
      document.getElementById("f-category").value = draft.category || "";
      document.getElementById("f-tags").value = draft.tags || "";
      return true;
    }
  }
  return false;
}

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

function groupByCategory(prompts) {
  const groups = {};
  prompts.forEach(p => {
    const cat = p.category || "未分类";
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(p);
  });
  return groups;
}

function renderCards() {
  cardList.innerHTML = "";
  
  if (!state.prompts.length) {
    cardList.innerHTML = '<div class="empty">暂无 Prompt，点击「新建」添加</div>';
    return;
  }

  const groups = groupByCategory(state.prompts);
  const groupNames = Object.keys(groups).sort((a, b) => {
    if (a === "未分类") return 1;
    if (b === "未分类") return -1;
    return a.localeCompare(b);
  });

  groupNames.forEach(groupName => {
    const groupPrompts = groups[groupName];
    const groupEl = document.createElement("div");
    groupEl.className = "prompt-group";
    
    const headerEl = document.createElement("div");
    headerEl.className = "group-header";
    headerEl.innerHTML = `
      <span class="group-icon">📁</span>
      <span class="group-name">${esc(groupName)}</span>
      <span class="group-count">(${groupPrompts.length})</span>
      <span class="group-toggle">▼</span>
    `;
    
    const itemsEl = document.createElement("div");
    itemsEl.className = "group-items";
    
    groupPrompts.forEach(p => {
      const card = document.createElement("div");
      card.className = "tree-item";
      card.innerHTML = `
        <div class="tree-item-main">
          <span class="tree-icon">📄</span>
          <div class="tree-item-content">
            <div class="tree-item-title">${esc(p.title)}</div>
            <div class="tree-item-preview">${esc(p.content)}</div>
          </div>
        </div>
        <div class="tree-item-meta">
          ${(p.tags || "").split(",").filter(Boolean).map(t => `<span class="tag">${esc(t.trim())}</span>`).join("")}
          <span class="card-date">${p.updated_at ? p.updated_at.slice(0,16) : ""}</span>
          <div class="tree-item-actions">
            <button class="btn btn-edit" onclick="openEdit(event,${p.id})">编辑</button>
            <button class="btn btn-danger" onclick="deletePrompt(event,${p.id})">删除</button>
          </div>
        </div>
      `;
      card.addEventListener("click", () => openDetail(p.id));
      itemsEl.appendChild(card);
    });
    
    headerEl.onclick = () => {
      itemsEl.classList.toggle("collapsed");
      const toggle = headerEl.querySelector(".group-toggle");
      toggle.textContent = itemsEl.classList.contains("collapsed") ? "▶" : "▼";
    };
    
    groupEl.appendChild(headerEl);
    groupEl.appendChild(itemsEl);
    cardList.appendChild(groupEl);
  });
}

function esc(str) {
  return String(str || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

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

function renderTemplates() {
  templateList.innerHTML = "";
  templates.forEach(t => {
    const el = document.createElement("div");
    el.className = "template-item";
    el.innerHTML = `
      <div class="template-icon">${t.icon}</div>
      <div class="template-info">
        <div class="template-name">${esc(t.name)}</div>
        <div class="template-desc">${esc(t.description)}</div>
      </div>
      <div class="template-cat">${esc(t.category)}</div>
    `;
    el.onclick = () => selectTemplate(t);
    templateList.appendChild(el);
  });
}

function selectTemplate(template) {
  templateModal.classList.remove("open");
  
  const hasDraft = !state.editingId && getDraft();
  
  document.getElementById("modal-title").textContent = state.editingId ? "编辑 Prompt" : "新建 Prompt";
  document.getElementById("f-title").value = "";
  document.getElementById("f-content").value = "";
  document.getElementById("f-category").value = "";
  document.getElementById("f-tags").value = "";

  if (state.editingId) {
    api.get(`/api/prompts/${state.editingId}`).then(p => {
      document.getElementById("f-title").value = p.title;
      document.getElementById("f-content").value = p.content;
      document.getElementById("f-category").value = p.category || "";
      document.getElementById("f-tags").value = p.tags || "";
    });
  } else if (hasDraft && confirm("发现未保存的草稿，是否恢复？")) {
    loadDraftToForm();
  } else {
    document.getElementById("f-title").value = template.title || "";
    document.getElementById("f-content").value = template.content || "";
    document.getElementById("f-category").value = template.category || "";
    document.getElementById("f-tags").value = template.tags || "";
    clearDraft();
  }
  
  formModal.classList.add("open");
}

document.getElementById("new-btn").onclick = () => openForm(null);

function openForm(id) {
  state.editingId = id;
  if (!id) {
    renderTemplates();
    templateModal.classList.add("open");
  } else {
    renderTemplates();
    selectTemplate(templates[0]);
  }
}

function openEdit(e, id) { e.stopPropagation(); openForm(id); }

document.getElementById("cancel-btn").onclick = () => {
  formModal.classList.remove("open");
};
formModal.addEventListener("click", e => { if (e.target === formModal) formModal.classList.remove("open"); });

document.getElementById("template-cancel-btn").onclick = () => {
  templateModal.classList.remove("open");
};
templateModal.addEventListener("click", e => { if (e.target === templateModal) templateModal.classList.remove("open"); });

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
  clearDraft();
  loadAll();
};

async function deletePrompt(e, id) {
  e.stopPropagation();
  if (!confirm("确认删除该 Prompt？")) return;
  await api.del(`/api/prompts/${id}`);
  loadAll();
}

let searchTimer;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadAll, 300);
});

startAutoSave();
loadAll();
