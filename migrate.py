"""
One-time idempotent migration script.
Run: python migrate.py

- Creates new tables (users, favorites, prompts_fts)
- Adds new columns to prompts table
- Creates default admin user if no users exist
- Backfills FTS index from existing data
- Enables WAL mode for better concurrency
Safe to run multiple times.
"""

import sqlite3
from werkzeug.security import generate_password_hash
from config import Config


def migrate():
    conn = sqlite3.connect(Config.DATABASE)
    conn.row_factory = sqlite3.Row

    # 1. Create users table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            display_name TEXT DEFAULT '',
            api_key_encrypted TEXT DEFAULT '',
            api_base_url TEXT DEFAULT 'https://api.openai.com/v1',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # 2. Create prompts table (for fresh installs)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS prompts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            category TEXT DEFAULT '',
            tags TEXT DEFAULT '',
            user_id INTEGER NOT NULL DEFAULT 1,
            visibility TEXT NOT NULL DEFAULT 'private',
            usage_count INTEGER NOT NULL DEFAULT 0,
            original_id INTEGER DEFAULT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # 3. Create favorites table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS favorites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id),
            prompt_id INTEGER NOT NULL REFERENCES prompts(id),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, prompt_id)
        )
    """)

    # 4. Add new columns to prompts (ignore "duplicate column" errors)
    alter_stmts = [
        "ALTER TABLE prompts ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE prompts ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private'",
        "ALTER TABLE prompts ADD COLUMN usage_count INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE prompts ADD COLUMN original_id INTEGER DEFAULT NULL",
    ]
    for stmt in alter_stmts:
        try:
            conn.execute(stmt)
        except sqlite3.OperationalError:
            pass  # column already exists

    # 4. Create default admin user if no users exist
    count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    if count == 0:
        conn.execute(
            "INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)",
            ("admin", generate_password_hash("admin123"), "Admin")
        )
        print("Created default user: admin / admin123")
    else:
        print(f"Users table already has {count} user(s), skipping default user creation")

    # 5. Create FTS5 virtual table and triggers
    try:
        conn.execute("""
            CREATE VIRTUAL TABLE IF NOT EXISTS prompts_fts USING fts5(
                title, content, tags,
                content='prompts',
                content_rowid='id',
                tokenize='unicode61'
            )
        """)

        conn.execute("DROP TRIGGER IF EXISTS prompts_ai")
        conn.execute("""
            CREATE TRIGGER prompts_ai AFTER INSERT ON prompts BEGIN
                INSERT INTO prompts_fts(rowid, title, content, tags)
                VALUES (new.id, new.title, new.content, new.tags);
            END
        """)

        conn.execute("DROP TRIGGER IF EXISTS prompts_ad")
        conn.execute("""
            CREATE TRIGGER prompts_ad AFTER DELETE ON prompts BEGIN
                INSERT INTO prompts_fts(prompts_fts, rowid, title, content, tags)
                VALUES ('delete', old.id, old.title, old.content, old.tags);
            END
        """)

        conn.execute("DROP TRIGGER IF EXISTS prompts_au")
        conn.execute("""
            CREATE TRIGGER prompts_au AFTER UPDATE ON prompts BEGIN
                INSERT INTO prompts_fts(prompts_fts, rowid, title, content, tags)
                VALUES ('delete', old.id, old.title, old.content, old.tags);
                INSERT INTO prompts_fts(rowid, title, content, tags)
                VALUES (new.id, new.title, new.content, new.tags);
            END
        """)

        # Backfill FTS index from existing prompt data
        conn.execute("INSERT INTO prompts_fts(prompts_fts) VALUES('rebuild')")
        print("FTS5 index rebuilt successfully")
    except sqlite3.OperationalError as e:
        print(f"FTS5 not available (SQLite may need recompilation): {e}")

    # 6. Enable WAL mode for better concurrency
    conn.execute("PRAGMA journal_mode=WAL")

    conn.commit()
    conn.close()
    print("Migration complete!")


if __name__ == "__main__":
    migrate()
