import sqlite3
import os

DB_PATH = "prompts.db"


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = get_connection()

    # ── 用户表 ──────────────────────────────────────────
    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            username    TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # ── prompts 表 ─────────────────────────────────────
    conn.execute("""
        CREATE TABLE IF NOT EXISTS prompts (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            title       TEXT NOT NULL,
            content     TEXT NOT NULL,
            category    TEXT DEFAULT '',
            tags        TEXT DEFAULT '',
            user_id     INTEGER DEFAULT 1,
            is_public   INTEGER DEFAULT 0,
            usage_count INTEGER DEFAULT 0,
            created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    # ── 收藏表 ─────────────────────────────────────────
    conn.execute("""
        CREATE TABLE IF NOT EXISTS favorites (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    INTEGER NOT NULL,
            prompt_id  INTEGER NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, prompt_id),
            FOREIGN KEY (user_id)   REFERENCES users(id),
            FOREIGN KEY (prompt_id) REFERENCES prompts(id)
        )
    """)

    # ── 用户设置表 ─────────────────────────────────────
    conn.execute("""
        CREATE TABLE IF NOT EXISTS user_settings (
            user_id      INTEGER PRIMARY KEY,
            api_key      TEXT DEFAULT '',
            api_base_url TEXT DEFAULT 'https://api.openai.com/v1',
            ai_model     TEXT DEFAULT 'gpt-3.5-turbo',
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    # ── FTS5 全文搜索虚拟表 ─────────────────────────────
    try:
        conn.execute("""
            CREATE VIRTUAL TABLE IF NOT EXISTS prompts_fts USING fts5(
                title, content, tags,
                content='prompts',
                content_rowid='id',
                tokenize='unicode61'
            )
        """)
    except Exception:
        # 若 SQLite 不支持 FTS5，降级到 LIKE 搜索
        pass

    conn.commit()

    # ── 迁移：为已存在的 prompts 表添加新字段 ─────────────
    _migrate_prompts(conn)

    conn.close()


def _migrate_prompts(conn):
    """为旧版 prompts 表添加新字段（如果不存在）"""
    cols = [r["name"] for r in conn.execute("PRAGMA table_info(prompts)").fetchall()]
    migrations = {
        "user_id":     "ALTER TABLE prompts ADD COLUMN user_id INTEGER DEFAULT 1",
        "is_public":   "ALTER TABLE prompts ADD COLUMN is_public INTEGER DEFAULT 0",
        "usage_count": "ALTER TABLE prompts ADD COLUMN usage_count INTEGER DEFAULT 0",
    }
    for col, sql in migrations.items():
        if col not in cols:
            try:
                conn.execute(sql)
            except Exception:
                pass
    conn.commit()
