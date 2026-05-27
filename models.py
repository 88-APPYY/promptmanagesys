from database import get_connection


class UserModel:

    @staticmethod
    def create(username, password_hash, display_name=""):
        conn = get_connection()
        cur = conn.execute(
            "INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)",
            (username, password_hash, display_name)
        )
        conn.commit()
        new_id = cur.lastrowid
        conn.close()
        return new_id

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
    def update_api_config(user_id, api_key_encrypted, api_base_url):
        conn = get_connection()
        conn.execute(
            """UPDATE users SET api_key_encrypted = ?, api_base_url = ?
               WHERE id = ?""",
            (api_key_encrypted, api_base_url, user_id)
        )
        conn.commit()
        conn.close()

    @staticmethod
    def get_api_config(user_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT api_key_encrypted, api_base_url FROM users WHERE id = ?",
            (user_id,)
        ).fetchone()
        conn.close()
        return dict(row) if row else None


class PromptModel:

    @staticmethod
    def get_all(user_id, search=None, category=None, view="mine", sort_by="updated_at"):
        conn = get_connection()
        params = []

        if view == "favorites":
            query = """SELECT p.*, CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END AS favorited
                       FROM prompts p
                       INNER JOIN favorites f ON f.prompt_id = p.id AND f.user_id = ?
                       WHERE 1=1"""
            params.append(user_id)
        elif view == "shared":
            query = """SELECT p.*, CASE WHEN fv.id IS NOT NULL THEN 1 ELSE 0 END AS favorited,
                       u.username AS author_name
                       FROM prompts p
                       LEFT JOIN favorites fv ON fv.prompt_id = p.id AND fv.user_id = ?
                       LEFT JOIN users u ON u.id = p.user_id
                       WHERE p.visibility = 'public'"""
            params.append(user_id)
        else:  # mine
            query = "SELECT p.* FROM prompts p WHERE p.user_id = ?"
            params.append(user_id)

        if search:
            query += " AND (p.title LIKE ? OR p.content LIKE ? OR p.tags LIKE ?)"
            params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])
        if category:
            query += " AND p.category = ?"
            params.append(category)

        sort_col = "p.usage_count DESC" if sort_by == "usage_count" else "p.updated_at DESC"
        query += f" ORDER BY {sort_col}"

        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [dict(r) for r in rows]

    @staticmethod
    def get_by_id(prompt_id):
        conn = get_connection()
        row = conn.execute("SELECT * FROM prompts WHERE id = ?", (prompt_id,)).fetchone()
        conn.close()
        return dict(row) if row else None

    @staticmethod
    def verify_owner(prompt_id, user_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT * FROM prompts WHERE id = ? AND user_id = ?",
            (prompt_id, user_id)
        ).fetchone()
        conn.close()
        return dict(row) if row else None

    @staticmethod
    def create(title, content, category="", tags="", user_id=1, visibility="private"):
        conn = get_connection()
        cur = conn.execute(
            """INSERT INTO prompts (title, content, category, tags, user_id, visibility)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (title, content, category, tags, user_id, visibility)
        )
        conn.commit()
        new_id = cur.lastrowid
        conn.close()
        return new_id

    @staticmethod
    def update(prompt_id, user_id, title, content, category="", tags="", visibility="private"):
        conn = get_connection()
        conn.execute(
            """UPDATE prompts SET title=?, content=?, category=?, tags=?,
               visibility=?, updated_at=CURRENT_TIMESTAMP
               WHERE id=? AND user_id=?""",
            (title, content, category, tags, visibility, prompt_id, user_id)
        )
        conn.commit()
        conn.close()

    @staticmethod
    def delete(prompt_id, user_id):
        conn = get_connection()
        conn.execute("DELETE FROM prompts WHERE id = ? AND user_id = ?",
                     (prompt_id, user_id))
        conn.commit()
        conn.close()

    @staticmethod
    def toggle_visibility(prompt_id, user_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT visibility FROM prompts WHERE id = ? AND user_id = ?",
            (prompt_id, user_id)
        ).fetchone()
        if not row:
            conn.close()
            return None
        new_vis = "public" if row["visibility"] == "private" else "private"
        conn.execute(
            "UPDATE prompts SET visibility = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (new_vis, prompt_id)
        )
        conn.commit()
        conn.close()
        return new_vis

    @staticmethod
    def clone(prompt_id, user_id):
        conn = get_connection()
        original = conn.execute("SELECT * FROM prompts WHERE id = ?", (prompt_id,)).fetchone()
        if not original:
            conn.close()
            return None
        cur = conn.execute(
            """INSERT INTO prompts (title, content, category, tags, user_id,
               visibility, original_id)
               VALUES (?, ?, ?, ?, ?, 'private', ?)""",
            (original["title"] + " (clone)", original["content"],
             original["category"], original["tags"], user_id, prompt_id)
        )
        conn.execute("UPDATE prompts SET usage_count = usage_count + 1 WHERE id = ?",
                     (prompt_id,))
        conn.commit()
        new_id = cur.lastrowid
        conn.close()
        return new_id

    @staticmethod
    def toggle_favorite(user_id, prompt_id):
        conn = get_connection()
        existing = conn.execute(
            "SELECT id FROM favorites WHERE user_id=? AND prompt_id=?",
            (user_id, prompt_id)
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM favorites WHERE id = ?", (existing["id"],))
            conn.commit()
            conn.close()
            return False
        else:
            conn.execute("INSERT INTO favorites (user_id, prompt_id) VALUES (?, ?)",
                         (user_id, prompt_id))
            conn.commit()
            conn.close()
            return True

    @staticmethod
    def increment_usage(prompt_id):
        conn = get_connection()
        conn.execute("UPDATE prompts SET usage_count = usage_count + 1 WHERE id = ?",
                     (prompt_id,))
        conn.commit()
        conn.close()

    @staticmethod
    def get_categories(user_id=None, view="mine"):
        conn = get_connection()
        if view == "shared":
            rows = conn.execute(
                "SELECT DISTINCT p.category FROM prompts p WHERE p.visibility = 'public' AND p.category != '' ORDER BY p.category"
            ).fetchall()
        elif view == "favorites":
            rows = conn.execute(
                """SELECT DISTINCT p.category FROM prompts p
                   INNER JOIN favorites f ON f.prompt_id = p.id AND f.user_id = ?
                   WHERE p.category != '' ORDER BY p.category""",
                (user_id,)
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT DISTINCT category FROM prompts WHERE user_id = ? AND category != '' ORDER BY category",
                (user_id,)
            ).fetchall()
        conn.close()
        return [r["category"] for r in rows]
