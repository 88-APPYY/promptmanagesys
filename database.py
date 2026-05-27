import sqlite3
import os

DB_PATH = "prompts.db"


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def _table_exists(conn, name):
    row = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (name,)
    ).fetchone()
    return row is not None


def _column_exists(conn, table, column):
    cols = conn.execute(f"PRAGMA table_info({table})").fetchall()
    return any(c["name"] == column for c in cols)


def init_db():
    conn = get_connection()

    conn.execute("""
        CREATE TABLE IF NOT EXISTS prompts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            category TEXT DEFAULT '',
            tags TEXT DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    need_migration = not _table_exists(conn, "users")

    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            api_base_url TEXT DEFAULT '',
            api_key TEXT DEFAULT '',
            model_name TEXT DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    conn.execute("""
        CREATE TABLE IF NOT EXISTS favorites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            prompt_id INTEGER NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, prompt_id)
        )
    """)

    if not _column_exists(conn, "prompts", "user_id"):
        conn.execute("ALTER TABLE prompts ADD COLUMN user_id INTEGER DEFAULT NULL REFERENCES users(id)")

    if not _column_exists(conn, "prompts", "visibility"):
        conn.execute("ALTER TABLE prompts ADD COLUMN visibility TEXT DEFAULT 'private'")

    if not _column_exists(conn, "prompts", "copy_count"):
        conn.execute("ALTER TABLE prompts ADD COLUMN copy_count INTEGER DEFAULT 0")

    if need_migration:
        from werkzeug.security import generate_password_hash
        existing = conn.execute("SELECT COUNT(*) as cnt FROM users WHERE username='admin'").fetchone()
        if existing["cnt"] == 0:
            conn.execute(
                "INSERT INTO users (username, password_hash) VALUES (?, ?)",
                ("admin", generate_password_hash("admin123")),
            )
        admin = conn.execute("SELECT id FROM users WHERE username='admin'").fetchone()
        if admin:
            conn.execute(
                "UPDATE prompts SET user_id=?, visibility='public' WHERE user_id IS NULL",
                (admin["id"],),
            )

    conn.commit()

    _init_fts(conn)

    conn.close()


def _init_fts(conn):
    has_fts = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='prompts_fts'"
    ).fetchone()

    if has_fts:
        return

    try:
        conn.execute("CREATE VIRTUAL TABLE IF NOT EXISTS prompts_fts USING fts5(title, content, tags)")
    except sqlite3.OperationalError:
        print("[WARNING] FTS5 not available, full-text search disabled")
        return

    try:
        import jieba
        jieba.initialize()
        rows = conn.execute("SELECT id, title, content, tags FROM prompts").fetchall()
        for r in rows:
            conn.execute(
                "INSERT INTO prompts_fts(rowid, title, content, tags) VALUES (?, ?, ?, ?)",
                (r["id"],
                 " ".join(jieba.cut(r["title"] or "")),
                 " ".join(jieba.cut(r["content"] or "")),
                 " ".join(jieba.cut(r["tags"] or ""))),
            )
        conn.commit()
    except ImportError:
        print("[WARNING] jieba not installed, FTS index not populated")
