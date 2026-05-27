from database import get_connection
from werkzeug.security import generate_password_hash, check_password_hash

try:
    import jieba
    _jieba_loaded = True
except ImportError:
    _jieba_loaded = False


def _segment(text):
    if not _jieba_loaded or not text:
        return text or ""
    return " ".join(jieba.cut(text))


def _fts_available(conn):
    row = conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='prompts_fts'"
    ).fetchone()
    return row is not None


class UserModel:

    @staticmethod
    def create(username, password):
        conn = get_connection()
        try:
            cur = conn.execute(
                "INSERT INTO users (username, password_hash) VALUES (?, ?)",
                (username, generate_password_hash(password)),
            )
            conn.commit()
            return cur.lastrowid
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    @staticmethod
    def authenticate(username, password):
        conn = get_connection()
        row = conn.execute("SELECT * FROM users WHERE username=?", (username,)).fetchone()
        conn.close()
        if row and check_password_hash(row["password_hash"], password):
            return dict(row)
        return None

    @staticmethod
    def get_by_id(user_id):
        conn = get_connection()
        row = conn.execute("SELECT id, username, created_at FROM users WHERE id=?", (user_id,)).fetchone()
        conn.close()
        return dict(row) if row else None

    @staticmethod
    def get_api_settings(user_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT api_base_url, api_key, model_name FROM users WHERE id=?", (user_id,)
        ).fetchone()
        conn.close()
        if not row:
            return {"api_base_url": "", "api_key": "", "model_name": ""}
        return dict(row)

    @staticmethod
    def update_api_settings(user_id, api_base_url, api_key, model_name):
        conn = get_connection()
        conn.execute(
            "UPDATE users SET api_base_url=?, api_key=?, model_name=? WHERE id=?",
            (api_base_url, api_key, model_name, user_id),
        )
        conn.commit()
        conn.close()


class PromptModel:

    @staticmethod
    def get_all(user_id, search=None, category=None, sort="updated_at"):
        conn = get_connection()
        use_fts = search and _fts_available(conn) and _jieba_loaded

        if use_fts:
            seg_query = _segment(search)
            query = """
                SELECT p.*, snippet(prompts_fts, 0, '<mark>', '</mark>', '...', 32) as title_snippet,
                       snippet(prompts_fts, 1, '<mark>', '</mark>', '...', 64) as content_snippet
                FROM prompts p
                JOIN prompts_fts ON p.id = prompts_fts.rowid
                WHERE prompts_fts MATCH ? AND p.user_id = ?
            """
            params = [seg_query, user_id]
        else:
            query = "SELECT * FROM prompts WHERE user_id = ?"
            params = [user_id]
            if search:
                query += " AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)"
                w = f"%{search}%"
                params.extend([w, w, w])

        if category:
            query += " AND category = ?"
            params.append(category)

        order = "copy_count DESC" if sort == "copy_count" else "updated_at DESC"
        query += f" ORDER BY {order}"

        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [dict(r) for r in rows]

    @staticmethod
    def get_public(search=None, category=None, sort="updated_at"):
        conn = get_connection()
        use_fts = search and _fts_available(conn) and _jieba_loaded

        if use_fts:
            seg_query = _segment(search)
            query = """
                SELECT p.*, u.username as author,
                       snippet(prompts_fts, 0, '<mark>', '</mark>', '...', 32) as title_snippet,
                       snippet(prompts_fts, 1, '<mark>', '</mark>', '...', 64) as content_snippet
                FROM prompts p
                JOIN prompts_fts ON p.id = prompts_fts.rowid
                JOIN users u ON p.user_id = u.id
                WHERE prompts_fts MATCH ? AND p.visibility = 'public'
            """
            params = [seg_query]
        else:
            query = """
                SELECT p.*, u.username as author
                FROM prompts p JOIN users u ON p.user_id = u.id
                WHERE p.visibility = 'public'
            """
            params = []
            if search:
                query += " AND (p.title LIKE ? OR p.content LIKE ? OR p.tags LIKE ?)"
                w = f"%{search}%"
                params.extend([w, w, w])

        if category:
            query += " AND p.category = ?"
            params.append(category)

        order = "p.copy_count DESC" if sort == "copy_count" else "p.updated_at DESC"
        query += f" ORDER BY {order}"

        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [dict(r) for r in rows]

    @staticmethod
    def get_by_id(prompt_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT p.*, u.username as author FROM prompts p LEFT JOIN users u ON p.user_id=u.id WHERE p.id=?",
            (prompt_id,),
        ).fetchone()
        conn.close()
        return dict(row) if row else None

    @staticmethod
    def create(user_id, title, content, category="", tags="", visibility="private"):
        conn = get_connection()
        cur = conn.execute(
            "INSERT INTO prompts (user_id, title, content, category, tags, visibility) VALUES (?, ?, ?, ?, ?, ?)",
            (user_id, title, content, category, tags, visibility),
        )
        new_id = cur.lastrowid

        if _fts_available(conn):
            conn.execute(
                "INSERT INTO prompts_fts(rowid, title, content, tags) VALUES (?, ?, ?, ?)",
                (new_id, _segment(title), _segment(content), _segment(tags)),
            )

        conn.commit()
        conn.close()
        return new_id

    @staticmethod
    def update(prompt_id, title, content, category="", tags="", visibility="private"):
        conn = get_connection()

        if _fts_available(conn):
            conn.execute("DELETE FROM prompts_fts WHERE rowid=?", (prompt_id,))

        conn.execute(
            """UPDATE prompts SET title=?, content=?, category=?, tags=?, visibility=?,
               updated_at=CURRENT_TIMESTAMP WHERE id=?""",
            (title, content, category, tags, visibility, prompt_id),
        )

        if _fts_available(conn):
            conn.execute(
                "INSERT INTO prompts_fts(rowid, title, content, tags) VALUES (?, ?, ?, ?)",
                (prompt_id, _segment(title), _segment(content), _segment(tags)),
            )

        conn.commit()
        conn.close()

    @staticmethod
    def delete(prompt_id):
        conn = get_connection()

        if _fts_available(conn):
            conn.execute("DELETE FROM prompts_fts WHERE rowid=?", (prompt_id,))

        conn.execute("DELETE FROM favorites WHERE prompt_id=?", (prompt_id,))
        conn.execute("DELETE FROM prompts WHERE id=?", (prompt_id,))
        conn.commit()
        conn.close()

    @staticmethod
    def increment_copy_count(prompt_id):
        conn = get_connection()
        conn.execute("UPDATE prompts SET copy_count = copy_count + 1 WHERE id=?", (prompt_id,))
        conn.commit()
        row = conn.execute("SELECT copy_count FROM prompts WHERE id=?", (prompt_id,)).fetchone()
        conn.close()
        return row["copy_count"] if row else 0

    @staticmethod
    def clone(prompt_id, target_user_id):
        conn = get_connection()
        src = conn.execute("SELECT title, content, category, tags FROM prompts WHERE id=?", (prompt_id,)).fetchone()
        if not src:
            conn.close()
            return None
        cur = conn.execute(
            "INSERT INTO prompts (user_id, title, content, category, tags, visibility) VALUES (?, ?, ?, ?, ?, 'private')",
            (target_user_id, src["title"], src["content"], src["category"], src["tags"]),
        )
        new_id = cur.lastrowid

        if _fts_available(conn):
            conn.execute(
                "INSERT INTO prompts_fts(rowid, title, content, tags) VALUES (?, ?, ?, ?)",
                (new_id, _segment(src["title"]), _segment(src["content"]), _segment(src["tags"])),
            )

        conn.commit()
        conn.close()
        return new_id

    @staticmethod
    def get_categories(user_id=None):
        conn = get_connection()
        if user_id:
            rows = conn.execute(
                "SELECT DISTINCT category FROM prompts WHERE category != '' AND user_id=? ORDER BY category",
                (user_id,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT DISTINCT category FROM prompts WHERE category != '' AND visibility='public' ORDER BY category"
            ).fetchall()
        conn.close()
        return [r["category"] for r in rows]


class FavoriteModel:

    @staticmethod
    def add(user_id, prompt_id):
        conn = get_connection()
        try:
            conn.execute(
                "INSERT INTO favorites (user_id, prompt_id) VALUES (?, ?)",
                (user_id, prompt_id),
            )
            conn.commit()
            return True
        except Exception:
            conn.rollback()
            return False
        finally:
            conn.close()

    @staticmethod
    def remove(user_id, prompt_id):
        conn = get_connection()
        conn.execute("DELETE FROM favorites WHERE user_id=? AND prompt_id=?", (user_id, prompt_id))
        conn.commit()
        conn.close()

    @staticmethod
    def get_user_favorites(user_id):
        conn = get_connection()
        rows = conn.execute("""
            SELECT p.*, u.username as author
            FROM favorites f
            JOIN prompts p ON f.prompt_id = p.id
            JOIN users u ON p.user_id = u.id
            WHERE f.user_id = ?
            ORDER BY f.created_at DESC
        """, (user_id,)).fetchall()
        conn.close()
        return [dict(r) for r in rows]

    @staticmethod
    def get_user_favorite_ids(user_id):
        conn = get_connection()
        rows = conn.execute("SELECT prompt_id FROM favorites WHERE user_id=?", (user_id,)).fetchall()
        conn.close()
        return [r["prompt_id"] for r in rows]
