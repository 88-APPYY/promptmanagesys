from database import get_connection

class PromptModel:

    @staticmethod
    def get_all(search=None, category=None):
        conn = get_connection()
        query = "SELECT * FROM prompts WHERE 1=1"
        params = []
        if search:
            query += " AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)"
            params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])
        if category:
            query += " AND category = ?"
            params.append(category)
        query += " ORDER BY updated_at DESC"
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
    def create(title, content, category="", tags=""):
        conn = get_connection()
        cur = conn.execute(
            "INSERT INTO prompts (title, content, category, tags) VALUES (?, ?, ?, ?)",
            (title, content, category, tags)
        )
        conn.commit()
        new_id = cur.lastrowid
        conn.close()
        return new_id

    @staticmethod
    def update(prompt_id, title, content, category="", tags=""):
        conn = get_connection()
        conn.execute(
            """UPDATE prompts SET title=?, content=?, category=?, tags=?,
               updated_at=CURRENT_TIMESTAMP WHERE id=?""",
            (title, content, category, tags, prompt_id)
        )
        conn.commit()
        conn.close()

    @staticmethod
    def delete(prompt_id):
        conn = get_connection()
        conn.execute("DELETE FROM prompts WHERE id = ?", (prompt_id,))
        conn.commit()
        conn.close()

    @staticmethod
    def get_categories():
        conn = get_connection()
        rows = conn.execute(
            "SELECT DISTINCT category FROM prompts WHERE category != '' ORDER BY category"
        ).fetchall()
        conn.close()
        return [r["category"] for r in rows]
