# Prompt 管理系统

一个基于 Flask + SQLite + 原生 HTML/CSS/JS 的本地 Prompt 管理工具，支持增删改查、分类筛选、关键词搜索和一键复制。

## 技术栈

- 后端：Python + Flask
- 数据库：SQLite（本地文件，无需额外配置）
- 前端：原生 HTML / CSS / JavaScript（MVC 架构）

## 项目结构

```
promptmanagesys/
├── app.py              # Controller：Flask 路由 & REST API
├── models.py           # Model：Prompt 数据操作
├── database.py         # 数据库初始化 & 连接
├── requirements.txt
├── static/
│   ├── style.css       # 样式
│   └── app.js          # View 逻辑（前端交互）
└── templates/
    └── index.html      # 页面模板
```

## 快速开始

**1. 安装依赖**

```bash
pip install -r requirements.txt
```

**2. 启动服务**

```bash
python app.py
```

**3. 打开浏览器**

访问 [http://localhost:5000](http://localhost:5000)

> 首次运行会自动创建 `prompts.db` 数据库文件。

## 功能

- 新建 / 编辑 / 删除 Prompt
- 按分类浏览（侧边栏）
- 关键词搜索（标题、内容、标签）
- 点击卡片查看详情并一键复制内容
- 支持标签（逗号分隔）和自定义分类

## API 接口

| 方法   | 路径                    | 说明         |
|--------|-------------------------|--------------|
| GET    | `/api/prompts`          | 获取列表（支持 `search` / `category` 参数） |
| GET    | `/api/prompts/:id`      | 获取单条     |
| POST   | `/api/prompts`          | 新建         |
| PUT    | `/api/prompts/:id`      | 更新         |
| DELETE | `/api/prompts/:id`      | 删除         |
| GET    | `/api/categories`       | 获取所有分类 |

## 数据结构

```json
{
  "id": 1,
  "title": "代码审查助手",
  "content": "你是一个资深工程师，请审查以下代码...",
  "category": "编程",
  "tags": "代码审查, Python",
  "created_at": "2026-04-29 10:00:00",
  "updated_at": "2026-04-29 10:00:00"
}
```
