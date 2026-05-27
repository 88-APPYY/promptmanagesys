from database import get_connection
from werkzeug.security import generate_password_hash, check_password_hash
from config import FERNET


# ── 用户模型 ──────────────────────────────────────────────
class UserModel:

    @staticmethod
    def create_user(username, password):
        conn = get_connection()
        try:
            pw_hash = generate_password_hash(password)
            cur = conn.execute(
                "INSERT INTO users (username, password_hash) VALUES (?, ?)",
                (username, pw_hash)
            )
            conn.commit()
            return cur.lastrowid
        except Exception as e:
            conn.rollback()
            raise e
        finally:
            conn.close()

    @staticmethod
    def get_by_username(username):
        conn = get_connection()
        row = conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
        conn.close()
        return dict(row) if row else None

    @staticmethod
    def get_by_id(user_id):
        conn = get_connection()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        conn.close()
        return dict(row) if row else None

    @staticmethod
    def verify_password(user, password):
        return check_password_hash(user["password_hash"], password)


# ── Prompt 模型 ────────────────────────────────────────────
class PromptModel:

    @staticmethod
    def get_all(user_id, search=None, category=None, scope="mine", sort_by="updated"):
        conn = get_connection()

        if scope == "favorites":
            query = """
                SELECT p.* FROM prompts p
                INNER JOIN favorites f ON f.prompt_id = p.id
                WHERE f.user_id = ?
            """
            params = [user_id]
        elif scope == "public":
            query = "SELECT p.*, u.username as author_name FROM prompts p LEFT JOIN users u ON p.user_id = u.id WHERE p.is_public = 1"
            params = []
        else:  # mine
            query = "SELECT * FROM prompts WHERE user_id = ?"
            params = [user_id]

        if search:
            query += " AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)"
            params.extend([f"%{search}%"] * 3)
        if category:
            query += " AND category = ?"
            params.append(category)

        if sort_by == "usage":
            query += " ORDER BY usage_count DESC, updated_at DESC"
        else:
            query += " ORDER BY updated_at DESC"

        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [dict(r) for r in rows]

    @staticmethod
    def get_by_id(prompt_id):
        conn = get_connection()
        row = conn.execute("""
            SELECT p.*, u.username as author_name
            FROM prompts p
            LEFT JOIN users u ON p.user_id = u.id
            WHERE p.id = ?
        """, (prompt_id,)).fetchone()
        conn.close()
        return dict(row) if row else None

    @staticmethod
    def create(title, content, category="", tags="", user_id=1, is_public=0):
        conn = get_connection()
        cur = conn.execute(
            """INSERT INTO prompts (title, content, category, tags, user_id, is_public)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (title, content, category, tags, user_id, is_public)
        )
        conn.commit()
        new_id = cur.lastrowid
        # 同步到 FTS5
        _sync_fts(conn, new_id)
        conn.close()
        return new_id

    @staticmethod
    def update(prompt_id, title, content, category="", tags="", is_public=0):
        conn = get_connection()
        conn.execute(
            """UPDATE prompts SET title=?, content=?, category=?, tags=?,
               is_public=?, updated_at=CURRENT_TIMESTAMP WHERE id=?""",
            (title, content, category, tags, is_public, prompt_id)
        )
        conn.commit()
        _sync_fts(conn, prompt_id)
        conn.close()

    @staticmethod
    def delete(prompt_id):
        conn = get_connection()
        conn.execute("DELETE FROM prompts WHERE id = ?", (prompt_id,))
        conn.execute("DELETE FROM prompts_fts WHERE rowid = ?", (prompt_id,))
        conn.execute("DELETE FROM favorites WHERE prompt_id = ?", (prompt_id,))
        conn.commit()
        conn.close()

    @staticmethod
    def get_categories(user_id, scope="mine"):
        conn = get_connection()
        if scope == "public":
            rows = conn.execute(
                "SELECT DISTINCT category FROM prompts WHERE is_public = 1 AND category != '' ORDER BY category"
            ).fetchall()
        elif scope == "favorites":
            rows = conn.execute(
                """SELECT DISTINCT p.category FROM prompts p
                   INNER JOIN favorites f ON f.prompt_id = p.id
                   WHERE f.user_id = ? AND p.category != '' ORDER BY p.category""",
                (user_id,)
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT DISTINCT category FROM prompts WHERE user_id = ? AND category != '' ORDER BY category",
                (user_id,)
            ).fetchall()
        conn.close()
        return [r["category"] for r in rows]

    @staticmethod
    def increment_usage(prompt_id):
        conn = get_connection()
        conn.execute("UPDATE prompts SET usage_count = usage_count + 1 WHERE id = ?", (prompt_id,))
        conn.commit()
        conn.close()

    @staticmethod
    def clone(prompt_id, new_user_id):
        original = PromptModel.get_by_id(prompt_id)
        if not original:
            return None
        conn = get_connection()
        cur = conn.execute(
            """INSERT INTO prompts (title, content, category, tags, user_id, is_public)
               VALUES (?, ?, ?, ?, ?, 0)""",
            (original["title"], original["content"], original["category"],
             original["tags"], new_user_id)
        )
        conn.commit()
        new_id = cur.lastrowid
        _sync_fts(conn, new_id)
        conn.close()
        return new_id


# ── 收藏模型 ──────────────────────────────────────────────
class FavoriteModel:

    @staticmethod
    def toggle(user_id, prompt_id):
        conn = get_connection()
        existing = conn.execute(
            "SELECT id FROM favorites WHERE user_id = ? AND prompt_id = ?",
            (user_id, prompt_id)
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM favorites WHERE id = ?", (existing["id"],))
            result = False  # 已取消
        else:
            conn.execute(
                "INSERT INTO favorites (user_id, prompt_id) VALUES (?, ?)",
                (user_id, prompt_id)
            )
            result = True  # 已收藏
        conn.commit()
        conn.close()
        return result

    @staticmethod
    def is_favorite(user_id, prompt_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT id FROM favorites WHERE user_id = ? AND prompt_id = ?",
            (user_id, prompt_id)
        ).fetchone()
        conn.close()
        return row is not None

    @staticmethod
    def get_user_favorite_ids(user_id):
        conn = get_connection()
        rows = conn.execute(
            "SELECT prompt_id FROM favorites WHERE user_id = ?", (user_id,)
        ).fetchall()
        conn.close()
        return [r["prompt_id"] for r in rows]


# ── 用户设置模型 ──────────────────────────────────────────
class SettingsModel:

    @staticmethod
    def get_settings(user_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT * FROM user_settings WHERE user_id = ?", (user_id,)
        ).fetchone()
        conn.close()
        if not row:
            return {"user_id": user_id, "api_key": "", "api_base_url": "https://api.openai.com/v1", "ai_model": "gpt-3.5-turbo"}
        d = dict(row)
        # 解密 API Key
        if d.get("api_key"):
            try:
                d["api_key"] = FERNET.decrypt(d["api_key"].encode()).decode()
            except Exception:
                d["api_key"] = ""
        return d

    @staticmethod
    def save_settings(user_id, api_key="", api_base_url="https://api.openai.com/v1", ai_model="gpt-3.5-turbo"):
        conn = get_connection()
        # 加密 API Key
        encrypted_key = ""
        if api_key:
            encrypted_key = FERNET.encrypt(api_key.encode()).decode()
        conn.execute("""
            INSERT INTO user_settings (user_id, api_key, api_base_url, ai_model)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                api_key = excluded.api_key,
                api_base_url = excluded.api_base_url,
                ai_model = excluded.ai_model
        """, (user_id, encrypted_key, api_base_url, ai_model))
        conn.commit()
        conn.close()


# ── FTS5 辅助 ─────────────────────────────────────────────
def _sync_fts(conn, prompt_id):
    """同步 FTS5 索引（使用 rebuild 保证一致性）"""
    try:
        conn.execute("INSERT INTO prompts_fts(prompts_fts) VALUES('rebuild')")
    except Exception:
        pass  # FTS5 不可用时静默忽略
