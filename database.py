import sqlite3
from config import Config


def get_connection():
    conn = sqlite3.connect(Config.DATABASE)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = get_connection()

    # Users table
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

    # Prompts table (original + new columns)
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

    # Favorites join table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS favorites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id),
            prompt_id INTEGER NOT NULL REFERENCES prompts(id),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, prompt_id)
        )
    """)

    # FTS5 virtual table for full-text search
    _create_fts_if_supported(conn)

    conn.commit()
    conn.close()


def _create_fts_if_supported(conn):
    """Create FTS5 virtual table and sync triggers if SQLite supports FTS5."""
    try:
        conn.execute("""
            CREATE VIRTUAL TABLE IF NOT EXISTS prompts_fts USING fts5(
                title, content, tags,
                content='prompts',
                content_rowid='id',
                tokenize='unicode61'
            )
        """)

        # Auto-sync triggers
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
    except sqlite3.OperationalError as e:
        print(f"FTS5 not supported, skipping full-text search: {e}")
