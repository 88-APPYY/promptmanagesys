from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from extensions import bcrypt
from models.user import UserModel

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json()
    username = (data.get("username") or "").strip()
    email = (data.get("email") or "").strip()
    password = (data.get("password") or "").strip()

    if not username or not email or not password:
        return jsonify({"error": "username, email and password are required"}), 400
    if len(password) < 6:
        return jsonify({"error": "password must be at least 6 characters"}), 400

    if UserModel.get_by_username(username):
        return jsonify({"error": "username already exists"}), 409
    if UserModel.get_by_email(email):
        return jsonify({"error": "email already exists"}), 409

    password_hash = bcrypt.generate_password_hash(password).decode("utf-8")
    user_id = UserModel.create(username, email, password_hash)
    access_token = create_access_token(identity=str(user_id))

    return jsonify({
        "access_token": access_token,
        "user": {"id": user_id, "username": username, "email": email}
    }), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json()
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()

    if not username or not password:
        return jsonify({"error": "username and password are required"}), 400

    user = UserModel.get_by_username(username)
    if not user or not bcrypt.check_password_hash(user["password_hash"], password):
        return jsonify({"error": "invalid username or password"}), 401

    access_token = create_access_token(identity=str(user["id"]))
    return jsonify({
        "access_token": access_token,
        "user": {"id": user["id"], "username": user["username"], "email": user["email"]}
    })


@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    user_id = get_jwt_identity()
    user = UserModel.get_by_id(int(user_id))
    if not user:
        return jsonify({"error": "user not found"}), 404
    return jsonify({"id": user["id"], "username": user["username"], "email": user["email"]})
