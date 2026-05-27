from database import get_connection
import extensions


class ApiSettingsModel:

    @staticmethod
    def get_by_user(user_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT * FROM user_api_settings WHERE user_id = ?", (user_id,)
        ).fetchone()
        conn.close()
        if not row:
            return None
        result = dict(row)
        # Mask the API key for frontend display
        if result.get("api_key_encrypted"):
            try:
                decrypted = extensions.fernet.decrypt(
                    result["api_key_encrypted"].encode()
                ).decode()
                result["api_key_masked"] = decrypted[:4] + "****" + decrypted[-4:] if len(decrypted) > 8 else "****"
            except Exception:
                result["api_key_masked"] = "****"
        else:
            result["api_key_masked"] = ""
        # Don't expose encrypted key to frontend
        result.pop("api_key_encrypted", None)
        return result

    @staticmethod
    def upsert(user_id, api_endpoint, api_key, model_name):
        conn = get_connection()
        encrypted_key = ""
        if api_key:
            encrypted_key = extensions.fernet.encrypt(api_key.encode()).decode()

        existing = conn.execute(
            "SELECT id FROM user_api_settings WHERE user_id = ?", (user_id,)
        ).fetchone()

        if existing:
            conn.execute(
                """UPDATE user_api_settings
                   SET api_endpoint=?, api_key_encrypted=?, model_name=?, updated_at=CURRENT_TIMESTAMP
                   WHERE user_id=?""",
                (api_endpoint, encrypted_key, model_name, user_id)
            )
        else:
            conn.execute(
                """INSERT INTO user_api_settings (user_id, api_endpoint, api_key_encrypted, model_name)
                   VALUES (?, ?, ?, ?)""",
                (user_id, api_endpoint, encrypted_key, model_name)
            )
        conn.commit()
        conn.close()

    @staticmethod
    def get_decrypted_key(user_id):
        conn = get_connection()
        row = conn.execute(
            "SELECT api_key_encrypted FROM user_api_settings WHERE user_id = ?", (user_id,)
        ).fetchone()
        conn.close()
        if not row or not row["api_key_encrypted"]:
            return None
        try:
            return extensions.fernet.decrypt(row["api_key_encrypted"].encode()).decode()
        except Exception:
            return None
