from database import get_connection


class FavoriteModel:

    @staticmethod
    def add(user_id, prompt_id):
        conn = get_connection()
        try:
            conn.execute(
                "INSERT INTO favorites (user_id, prompt_id) VALUES (?, ?)",
                (user_id, prompt_id)
            )
            conn.commit()
            conn.close()
            return True
        except Exception:
            conn.close()
            return False

    @staticmethod
    def remove(user_id, prompt_id):
        conn = get_connection()
        conn.execute(
            "DELETE FROM favorites WHERE user_id = ? AND prompt_id = ?",
            (user_id, prompt_id)
        )
        conn.commit()
        conn.close()

    @staticmethod
    def is_favorited(user_id, prompt_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT 1 FROM favorites WHERE user_id = ? AND prompt_id = ?",
            (user_id, prompt_id)
        ).fetchone()
        conn.close()
        return row is not None

    @staticmethod
    def toggle(user_id, prompt_id):
        if FavoriteModel.is_favorited(user_id, prompt_id):
            FavoriteModel.remove(user_id, prompt_id)
            return False
        else:
            FavoriteModel.add(user_id, prompt_id)
            return True

    @staticmethod
    def list_by_user(user_id, search=None, category=None, sort="updated_at"):
        conn = get_connection()
        query = """SELECT p.* FROM prompts p
                   JOIN favorites f ON f.prompt_id = p.id
                   WHERE f.user_id = ?"""
        params = [user_id]

        if search:
            query += " AND (p.title LIKE ? OR p.content LIKE ? OR p.tags LIKE ?)"
            params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])
        if category:
            query += " AND p.category = ?"
            params.append(category)

        valid_sorts = {"updated_at", "copy_count", "created_at"}
        if sort in valid_sorts and sort != "updated_at":
            query += f" ORDER BY p.{sort} DESC"
        else:
            query += " ORDER BY f.created_at DESC"

        rows = conn.execute(query, params).fetchall()
        conn.close()
        return [dict(r) for r in rows]
