from database import get_connection


def _segment(text):
    """jieba pre-tokenization for Chinese text, fallback to raw text."""
    try:
        from config import Config
        if Config.JIEBA_ENABLED:
            import jieba
            return " ".join(jieba.cut(text))
    except Exception:
        pass
    return text


class PromptModel:

    @staticmethod
    def get_all(search=None, category=None, user_id=None, sort="updated_at"):
        conn = get_connection()
        query = "SELECT * FROM prompts WHERE 1=1"
        params = []

        # Visibility filter
        if user_id is not None:
            query += " AND (is_public = 1 OR user_id = ?)"
            params.append(user_id)
        else:
            query += " AND is_public = 1"

        if search:
            query += " AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)"
            params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])
        if category:
            query += " AND category = ?"
            params.append(category)

        valid_sorts = {"updated_at", "copy_count", "created_at"}
        sort = sort if sort in valid_sorts else "updated_at"
        query += f" ORDER BY {sort} DESC"

        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [dict(r) for r in rows]

    @staticmethod
    def get_public(search=None, category=None, sort="copy_count"):
        conn = get_connection()
        query = "SELECT * FROM prompts WHERE is_public = 1"
        params = []
        if search:
            query += " AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)"
            params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])
        if category:
            query += " AND category = ?"
            params.append(category)
        valid_sorts = {"updated_at", "copy_count", "created_at"}
        sort = sort if sort in valid_sorts else "copy_count"
        query += f" ORDER BY {sort} DESC"
        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [dict(r) for r in rows]

    @staticmethod
    def get_by_id(prompt_id, user_id=None):
        conn = get_connection()
        row = conn.execute("SELECT * FROM prompts WHERE id = ?", (prompt_id,)).fetchone()
        conn.close()
        if not row:
            return None
        p = dict(row)
        if user_id is not None:
            if p["is_public"] != 1 and p["user_id"] != user_id:
                return None
        else:
            if p["is_public"] != 1:
                return None
        return p

    @staticmethod
    def create(title, content, category="", tags="", user_id=1, is_public=0):
        conn = get_connection()
        cur = conn.execute(
            "INSERT INTO prompts (title, content, category, tags, user_id, is_public) VALUES (?, ?, ?, ?, ?, ?)",
            (title, content, category, tags, user_id, is_public)
        )
        new_id = cur.lastrowid
        # Sync FTS
        seg_title = _segment(title)
        seg_content = _segment(content)
        seg_tags = _segment(tags)
        seg_category = _segment(category)
        conn.execute(
            "INSERT INTO prompts_fts (rowid, title, content, tags, category) VALUES (?, ?, ?, ?, ?)",
            (new_id, seg_title, seg_content, seg_tags, seg_category)
        )
        conn.commit()
        conn.close()
        return new_id

    @staticmethod
    def update(prompt_id, title, content, category="", tags="", is_public=None):
        conn = get_connection()
        if is_public is not None:
            conn.execute(
                """UPDATE prompts SET title=?, content=?, category=?, tags=?,
                   is_public=?, updated_at=CURRENT_TIMESTAMP WHERE id=?""",
                (title, content, category, tags, is_public, prompt_id)
            )
        else:
            conn.execute(
                """UPDATE prompts SET title=?, content=?, category=?, tags=?,
                   updated_at=CURRENT_TIMESTAMP WHERE id=?""",
                (title, content, category, tags, prompt_id)
            )
        # Sync FTS: delete old, insert new
        conn.execute(
            "INSERT INTO prompts_fts(prompts_fts, rowid, title, content, tags, category) VALUES ('delete', ?, ?, ?, ?, ?)",
            (prompt_id, "", "", "", "")
        )
        seg_title = _segment(title)
        seg_content = _segment(content)
        seg_tags = _segment(tags)
        seg_category = _segment(category)
        conn.execute(
            "INSERT INTO prompts_fts (rowid, title, content, tags, category) VALUES (?, ?, ?, ?, ?)",
            (prompt_id, seg_title, seg_content, seg_tags, seg_category)
        )
        conn.commit()
        conn.close()

    @staticmethod
    def delete(prompt_id):
        conn = get_connection()
        conn.execute(
            "INSERT INTO prompts_fts(prompts_fts, rowid, title, content, tags, category) VALUES ('delete', ?, ?, ?, ?, ?)",
            (prompt_id, "", "", "", "")
        )
        conn.execute("DELETE FROM prompts WHERE id = ?", (prompt_id,))
        conn.commit()
        conn.close()

    @staticmethod
    def toggle_visibility(prompt_id, user_id):
        conn = get_connection()
        row = conn.execute("SELECT is_public FROM prompts WHERE id = ? AND user_id = ?",
                           (prompt_id, user_id)).fetchone()
        if not row:
            conn.close()
            return None
        new_val = 0 if row["is_public"] else 1
        conn.execute("UPDATE prompts SET is_public = ? WHERE id = ?", (new_val, prompt_id))
        conn.commit()
        conn.close()
        return new_val

    @staticmethod
    def increment_copy_count(prompt_id):
        conn = get_connection()
        conn.execute("UPDATE prompts SET copy_count = copy_count + 1 WHERE id = ?", (prompt_id,))
        conn.commit()
        conn.close()

    @staticmethod
    def clone(prompt_id, user_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT * FROM prompts WHERE id = ? AND (is_public = 1 OR user_id = ?)",
            (prompt_id, user_id)
        ).fetchone()
        if not row:
            conn.close()
            return None
        p = dict(row)
        cur = conn.execute(
            "INSERT INTO prompts (title, content, category, tags, user_id, is_public, copy_count) VALUES (?, ?, ?, ?, ?, 0, 0)",
            (p["title"], p["content"], p["category"], p["tags"], user_id)
        )
        new_id = cur.lastrowid
        seg_title = _segment(p["title"])
        seg_content = _segment(p["content"])
        seg_tags = _segment(p["tags"])
        seg_category = _segment(p["category"])
        conn.execute(
            "INSERT INTO prompts_fts (rowid, title, content, tags, category) VALUES (?, ?, ?, ?, ?)",
            (new_id, seg_title, seg_content, seg_tags, seg_category)
        )
        conn.commit()
        conn.close()
        return new_id

    @staticmethod
    def get_categories(user_id=None):
        conn = get_connection()
        if user_id is not None:
            rows = conn.execute(
                "SELECT DISTINCT category FROM prompts WHERE category != '' AND (is_public = 1 OR user_id = ?) ORDER BY category",
                (user_id,)
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT DISTINCT category FROM prompts WHERE category != '' AND is_public = 1 ORDER BY category"
            ).fetchall()
        conn.close()
        return [r["category"] for r in rows]
