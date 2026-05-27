from flask import Blueprint, request, jsonify, render_template
from flask_login import login_user, logout_user, login_required, current_user
from models import UserModel
from auth import User

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/login")
def login_page():
    return render_template("login.html")


@auth_bp.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json()
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()
    if not username or not password:
        return jsonify({"error": "用户名和密码不能为空"}), 400
    if len(username) < 2:
        return jsonify({"error": "用户名至少2个字符"}), 400
    if len(password) < 4:
        return jsonify({"error": "密码至少4个字符"}), 400
    if UserModel.get_by_username(username):
        return jsonify({"error": "用户名已存在"}), 409
    try:
        user_id = UserModel.create_user(username, password)
        user = User.get(user_id)
        login_user(user)
        return jsonify({"ok": True, "user": {"id": user.id, "username": user.username}}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400


@auth_bp.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json()
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()
    if not username or not password:
        return jsonify({"error": "用户名和密码不能为空"}), 400
    user_data = UserModel.get_by_username(username)
    if not user_data or not UserModel.verify_password(user_data, password):
        return jsonify({"error": "用户名或密码错误"}), 401
    user = User.get(user_data["id"])
    login_user(user)
    return jsonify({"ok": True, "user": {"id": user.id, "username": user.username}})


@auth_bp.route("/api/auth/logout", methods=["POST"])
@login_required
def logout():
    logout_user()
    return jsonify({"ok": True})


@auth_bp.route("/api/auth/me")
@login_required
def me():
    return jsonify({"id": current_user.id, "username": current_user.username})
