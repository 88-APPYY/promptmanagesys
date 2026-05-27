from flask import Blueprint, request, jsonify
from flask_login import login_user, logout_user, current_user, UserMixin
from werkzeug.security import generate_password_hash, check_password_hash
from models import UserModel
from auth.decorators import api_login_required
from utils.crypto import encrypt_key, decrypt_key

auth_bp = Blueprint("auth", __name__)


class User(UserMixin):
    def __init__(self, user_id, username, display_name):
        self.id = user_id
        self.username = username
        self.display_name = display_name


@auth_bp.route("/auth/status")
def auth_status():
    if current_user.is_authenticated:
        return jsonify({
            "authenticated": True,
            "id": current_user.id,
            "username": current_user.username,
            "display_name": current_user.display_name
        })
    return jsonify({"authenticated": False})


@auth_bp.route("/auth/register", methods=["POST"])
def register():
    data = request.get_json()
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()

    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters"}), 400
    if UserModel.get_by_username(username):
        return jsonify({"error": "Username already exists"}), 409

    password_hash = generate_password_hash(password)
    user_id = UserModel.create(username, password_hash, username)
    user = User(user_id, username, username)
    login_user(user)
    return jsonify({"id": user_id, "username": username}), 201


@auth_bp.route("/auth/login", methods=["POST"])
def login():
    data = request.get_json()
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()

    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400

    user_row = UserModel.get_by_username(username)
    if not user_row or not check_password_hash(user_row["password_hash"], password):
        return jsonify({"error": "Invalid username or password"}), 401

    user = User(user_row["id"], user_row["username"], user_row["display_name"])
    login_user(user)
    return jsonify({"id": user_row["id"], "username": user_row["username"]})


@auth_bp.route("/auth/logout", methods=["POST"])
def logout():
    logout_user()
    return jsonify({"ok": True})


@auth_bp.route("/api/settings", methods=["GET"])
@api_login_required
def get_settings():
    config = UserModel.get_api_config(current_user.id)
    masked_key = ""
    if config and config["api_key_encrypted"]:
        try:
            plain = decrypt_key(config["api_key_encrypted"])
            masked_key = plain[:6] + "..." + plain[-4:] if len(plain) > 10 else "***"
        except Exception:
            masked_key = "(decryption error)"
    return jsonify({
        "api_key_masked": masked_key,
        "api_base_url": config["api_base_url"] if config else ""
    })


@auth_bp.route("/api/settings", methods=["PUT"])
@api_login_required
def save_settings():
    data = request.get_json()
    api_key = (data.get("api_key") or "").strip()
    base_url = (data.get("api_base_url") or "").strip()
    encrypted = encrypt_key(api_key) if api_key else ""
    if not base_url:
        base_url = "https://api.openai.com/v1"
    UserModel.update_api_config(current_user.id, encrypted, base_url)
    return jsonify({"ok": True})
