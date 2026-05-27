import sqlite3
import os
from config import Config


def get_connection():
    conn = sqlite3.connect(Config.DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


MIGRATIONS = [
    # Migration 001: auth + shared library + favorites + api_settings + fts
    """
    -- Users table
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Add columns to prompts (safe for existing DB)
    ALTER TABLE prompts ADD COLUMN user_id INTEGER DEFAULT 1;
    ALTER TABLE prompts ADD COLUMN is_public INTEGER DEFAULT 0;
    ALTER TABLE prompts ADD COLUMN copy_count INTEGER DEFAULT 0;

    -- Favorites table
    CREATE TABLE IF NOT EXISTS favorites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        prompt_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (prompt_id) REFERENCES prompts(id) ON DELETE CASCADE,
        UNIQUE(user_id, prompt_id)
    );

    -- User API settings table
    CREATE TABLE IF NOT EXISTS user_api_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL UNIQUE,
        api_endpoint TEXT DEFAULT '',
        api_key_encrypted TEXT DEFAULT '',
        model_name TEXT DEFAULT '',
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Indexes
    CREATE INDEX IF NOT EXISTS idx_prompts_user_id ON prompts(user_id);
    CREATE INDEX IF NOT EXISTS idx_prompts_is_public ON prompts(is_public);
    CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON favorites(user_id);
    CREATE INDEX IF NOT EXISTS idx_favorites_prompt_id ON favorites(prompt_id);

    -- FTS5 virtual table
    CREATE VIRTUAL TABLE IF NOT EXISTS prompts_fts USING fts5(
        title, content, tags, category,
        content='prompts',
        content_rowid='id',
        tokenize='unicode61'
    );

    -- Insert system user if not exists
    INSERT OR IGNORE INTO users (id, username, email, password_hash)
    VALUES (1, 'system', 'system@local', 'noop');
    """
]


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
    conn.commit()
    conn.close()


def run_migrations():
    conn = get_connection()
    conn.execute(
        "CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY)"
    )
    current = conn.execute("SELECT MAX(version) as v FROM schema_version").fetchone()
    current_version = current["v"] if current and current["v"] is not None else 0
    conn.commit()

    for i, sql in enumerate(MIGRATIONS, start=1):
        if i > current_version:
            conn.executescript(sql)
            conn.execute(
                "INSERT OR REPLACE INTO schema_version (version) VALUES (?)", (i,)
            )
            conn.commit()
    conn.close()


def rebuild_fts():
    conn = get_connection()
    conn.execute("INSERT INTO prompts_fts(prompts_fts) VALUES ('rebuild')")
    conn.commit()
    conn.close()
