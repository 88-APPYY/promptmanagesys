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
    tags: []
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
    tags: ["写作", "创作", "内容生成"]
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
    tags: ["编程", "代码", "开发"]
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
    tags: ["翻译", "多语言", "本地化"]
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
    tags: ["数据分析", "商业智能", "可视化"]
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
    tags: ["学习", "教育", "知识"]
  }
];

const STORAGE_KEY = "promptmanagesys_draft";

let state = { 
  prompts: [], 
  categories: [], 
  activeCategory: "", 
  editingId: null,
  viewMode: "card",
  currentTags: [],
  allTags: []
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
  const inputs = ["f-title", "f-content", "f-category"];
  inputs.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => {
        clearTimeout(autoSaveTimer);
        autoSaveTimer = setTimeout(() => {
          const draft = {
            title: document.getElementById("f-title").value,
            content: document.getElementById("f-content").value,
            category: getCurrentCategory(),
            tags: state.currentTags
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
      setCategory(draft.category || "");
      state.currentTags = [];
      if (Array.isArray(draft.tags)) {
        draft.tags.forEach(tag => addTag(tag, false));
      } else if (typeof draft.tags === "string") {
        draft.tags.split(",").filter(Boolean).forEach(tag => addTag(tag.trim(), false));
      }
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
  
  collectAllTags();
  renderSidebar();
  renderCards();
}

function collectAllTags() {
  const tagSet = new Set();
  state.prompts.forEach(p => {
    if (p.tags) {
      p.tags.split(",").filter(Boolean).forEach(t => tagSet.add(t.trim()));
    }
  });
  state.allTags = Array.from(tagSet).sort();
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

const SHOW_LIMIT = 8;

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

  groupNames.forEach((groupName, groupIndex) => {
    const groupPrompts = groups[groupName];
    const groupEl = document.createElement("div");
    groupEl.className = "prompt-group";
    
    const hasMore = groupPrompts.length > SHOW_LIMIT;
    const visibleCount = hasMore ? SHOW_LIMIT : groupPrompts.length;
    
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
    itemsEl.dataset.groupId = "group-" + groupIndex;
    itemsEl.dataset.expanded = "false";
    
    function renderGroupItems(showAll = false) {
      itemsEl.innerHTML = "";
      const displayCount = showAll ? groupPrompts.length : visibleCount;
      
      for (let i = 0; i < displayCount; i++) {
        const p = groupPrompts[i];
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
      }
      
      if (hasMore) {
        const showMoreEl = document.createElement("div");
        showMoreEl.className = "show-more-btn";
        const isExpanded = itemsEl.dataset.expanded === "true";
        const remaining = groupPrompts.length - visibleCount;
        
        if (isExpanded) {
          showMoreEl.innerHTML = `<span>收起 ↑</span>`;
          showMoreEl.onclick = (e) => {
            e.stopPropagation();
            itemsEl.dataset.expanded = "false";
            renderGroupItems(false);
          };
        } else {
          showMoreEl.innerHTML = `<span>显示更多（还有 ${remaining} 个） ↓</span>`;
          showMoreEl.onclick = (e) => {
            e.stopPropagation();
            itemsEl.dataset.expanded = "true";
            renderGroupItems(true);
          };
        }
        itemsEl.appendChild(showMoreEl);
      }
    }
    
    renderGroupItems(false);
    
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
  state.currentTags = [];
  renderTags();
  setCategory("");

  if (state.editingId) {
    api.get(`/api/prompts/${state.editingId}`).then(p => {
      document.getElementById("f-title").value = p.title;
      document.getElementById("f-content").value = p.content;
      setCategory(p.category || "");
      state.currentTags = [];
      (p.tags || "").split(",").filter(Boolean).forEach(t => addTag(t.trim(), false));
    });
  } else if (hasDraft && confirm("发现未保存的草稿，是否恢复？")) {
    loadDraftToForm();
  } else {
    document.getElementById("f-title").value = template.title || "";
    document.getElementById("f-content").value = template.content || "";
    setCategory(template.category || "");
    state.currentTags = [];
    if (Array.isArray(template.tags)) {
      template.tags.forEach(tag => addTag(tag, false));
    }
    clearDraft();
  }
  
  formModal.classList.add("open");
}

function initCategorySelect() {
  const select = document.getElementById("f-category-select");
  const input = document.getElementById("f-category");
  
  select.innerHTML = '<option value="">-- 选择分类 --</option>';
  state.categories.forEach(cat => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    select.appendChild(opt);
  });
  const newOpt = document.createElement("option");
  newOpt.value = "__new__";
  newOpt.textContent = "+ 新建分类";
  select.appendChild(newOpt);
  
  select.addEventListener("change", () => {
    if (select.value === "__new__") {
      input.style.display = "block";
      input.value = "";
      input.focus();
    } else {
      input.style.display = "none";
    }
  });
}

function setCategory(cat) {
  const select = document.getElementById("f-category-select");
  const input = document.getElementById("f-category");
  
  if (!cat) {
    select.value = "";
    input.style.display = "none";
    input.value = "";
    return;
  }
  
  let found = false;
  for (let i = 0; i < select.options.length; i++) {
    if (select.options[i].value === cat) {
      select.value = cat;
      input.style.display = "none";
      found = true;
      break;
    }
  }
  
  if (!found) {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    select.insertBefore(opt, select.options[select.options.length - 1]);
    select.value = cat;
    input.style.display = "none";
  }
}

function getCurrentCategory() {
  const select = document.getElementById("f-category-select");
  const input = document.getElementById("f-category");
  
  if (select.value === "__new__") {
    return input.value.trim();
  }
  return select.value || "";
}

function addTag(tag, triggerSave = true) {
  tag = tag.trim();
  if (!tag) return;
  if (state.currentTags.includes(tag)) return;
  
  state.currentTags.push(tag);
  renderTags();
  
  if (triggerSave) {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => {
      const draft = {
        title: document.getElementById("f-title").value,
        content: document.getElementById("f-content").value,
        category: getCurrentCategory(),
        tags: state.currentTags
      };
      saveDraft(draft);
    }, 500);
  }
}

function removeTag(tag) {
  const index = state.currentTags.indexOf(tag);
  if (index > -1) {
    state.currentTags.splice(index, 1);
    renderTags();
  }
}

function renderTags() {
  const tagsList = document.getElementById("tags-list");
  tagsList.innerHTML = state.currentTags.map(tag => `
    <span class="tag-item">
      <span class="tag-text">${esc(tag)}</span>
      <span class="tag-remove" data-tag="${esc(tag)}">×</span>
    </span>
  `).join("");
  
  tagsList.querySelectorAll(".tag-remove").forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      removeTag(btn.dataset.tag);
    };
  });
}

function showTagSuggestions(inputValue) {
  const dropdown = document.getElementById("tags-dropdown");
  const value = inputValue.toLowerCase();
  
  if (!value) {
    dropdown.style.display = "none";
    return;
  }
  
  const suggestions = state.allTags.filter(tag => 
    tag.toLowerCase().includes(value) && !state.currentTags.includes(tag)
  ).slice(0, 8);
  
  if (suggestions.length === 0) {
    dropdown.style.display = "none";
    return;
  }
  
  dropdown.innerHTML = suggestions.map(tag => `
    <div class="tag-suggestion" data-tag="${esc(tag)}">${esc(tag)}</div>
  `).join("");
  
  dropdown.style.display = "block";
  
  dropdown.querySelectorAll(".tag-suggestion").forEach(el => {
    el.onclick = () => {
      addTag(el.dataset.tag);
      document.getElementById("f-tag-input").value = "";
      dropdown.style.display = "none";
    };
  });
}

function initEditorToolbar() {
  const toolbar = document.getElementById("editor-toolbar");
  const textarea = document.getElementById("f-content");
  
  toolbar.querySelectorAll(".toolbar-btn").forEach(btn => {
    btn.onclick = () => {
      const action = btn.dataset.action;
      insertFormat(action, textarea);
    };
  });
}

function insertFormat(action, textarea) {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const text = textarea.value;
  const selected = text.substring(start, end) || "";
  
  let before = "";
  let after = "";
  let newText = selected;
  
  switch (action) {
    case "bold":
      before = "**";
      after = "**";
      if (!selected) newText = "粗体文字";
      break;
    case "italic":
      before = "*";
      after = "*";
      if (!selected) newText = "斜体文字";
      break;
    case "h1":
      before = "# ";
      after = "";
      if (!selected) newText = "一级标题";
      break;
    case "h2":
      before = "## ";
      after = "";
      if (!selected) newText = "二级标题";
      break;
    case "h3":
      before = "### ";
      after = "";
      if (!selected) newText = "三级标题";
      break;
    case "list":
      before = "- ";
      after = "";
      if (!selected) newText = "列表项";
      break;
    case "number":
      before = "1. ";
      after = "";
      if (!selected) newText = "列表项";
      break;
    case "quote":
      before = "> ";
      after = "";
      if (!selected) newText = "引用内容";
      break;
    case "code":
      if (selected.includes("\n")) {
        before = "```\n";
        after = "\n```";
      } else {
        before = "`";
        after = "`";
      }
      if (!selected) newText = "代码";
      break;
    case "link":
      before = "[";
      after = "](链接地址)";
      if (!selected) newText = "链接文字";
      break;
  }
  
  const insertText = before + newText + after;
  textarea.value = text.substring(0, start) + insertText + text.substring(end);
  textarea.focus();
  
  const newCursorPos = start + before.length + newText.length;
  textarea.setSelectionRange(newCursorPos, newCursorPos);
  textarea.dispatchEvent(new Event("input"));
}

document.getElementById("new-btn").onclick = () => openForm(null);

function openForm(id) {
  state.editingId = id;
  initCategorySelect();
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
    category: getCurrentCategory(),
    tags:     state.currentTags.join(", "),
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

function initTagInput() {
  const tagInput = document.getElementById("f-tag-input");
  const tagsWrapper = document.getElementById("tags-wrapper");
  const dropdown = document.getElementById("tags-dropdown");
  
  tagInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const value = tagInput.value.trim().replace(/,$/, "");
      if (value) {
        addTag(value);
        tagInput.value = "";
        dropdown.style.display = "none";
      }
    } else if (e.key === "Backspace" && !tagInput.value && state.currentTags.length > 0) {
      removeTag(state.currentTags[state.currentTags.length - 1]);
    }
  });
  
  tagInput.addEventListener("input", () => {
    showTagSuggestions(tagInput.value);
  });
  
  tagsWrapper.addEventListener("click", (e) => {
    if (e.target === tagsWrapper || e.target.id === "tags-list") {
      tagInput.focus();
    }
  });
  
  document.addEventListener("click", (e) => {
    if (!tagsWrapper.contains(e.target)) {
      dropdown.style.display = "none";
    }
  });
}

initEditorToolbar();
initTagInput();
startAutoSave();
loadAll();
