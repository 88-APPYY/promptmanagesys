from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, verify_jwt_in_request
from models.prompt import PromptModel

prompts_bp = Blueprint("prompts", __name__)


def _get_optional_user_id():
    try:
        verify_jwt_in_request(optional=True)
        uid = get_jwt_identity()
        return int(uid) if uid else None
    except Exception:
        return None


@prompts_bp.route("", methods=["GET"])
def list_prompts():
    user_id = _get_optional_user_id()
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    sort = request.args.get("sort", "updated_at").strip()
    prompts = PromptModel.get_all(
        search=search or None,
        category=category or None,
        user_id=user_id,
        sort=sort
    )
    return jsonify(prompts)


@prompts_bp.route("/public", methods=["GET"])
def list_public():
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    sort = request.args.get("sort", "copy_count").strip()
    prompts = PromptModel.get_public(
        search=search or None,
        category=category or None,
        sort=sort
    )
    return jsonify(prompts)


@prompts_bp.route("/favorites", methods=["GET"])
@jwt_required()
def list_favorites():
    from models.favorite import FavoriteModel
    user_id = int(get_jwt_identity())
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    sort = request.args.get("sort", "updated_at").strip()
    prompts = FavoriteModel.list_by_user(
        user_id,
        search=search or None,
        category=category or None,
        sort=sort
    )
    return jsonify(prompts)


@prompts_bp.route("/<int:prompt_id>", methods=["GET"])
def get_prompt(prompt_id):
    user_id = _get_optional_user_id()
    prompt = PromptModel.get_by_id(prompt_id, user_id=user_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    return jsonify(prompt)


@prompts_bp.route("", methods=["POST"])
@jwt_required()
def create_prompt():
    user_id = int(get_jwt_identity())
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "title and content are required"}), 400
    is_public = 1 if data.get("is_public") else 0
    new_id = PromptModel.create(
        title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip(),
        user_id=user_id,
        is_public=is_public
    )
    return jsonify({"id": new_id}), 201


@prompts_bp.route("/<int:prompt_id>", methods=["PUT"])
@jwt_required()
def update_prompt(prompt_id):
    user_id = int(get_jwt_identity())
    prompt = PromptModel.get_by_id(prompt_id, user_id=user_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if prompt["user_id"] != user_id:
        return jsonify({"error": "Permission denied"}), 403
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "title and content are required"}), 400
    PromptModel.update(
        prompt_id, title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip(),
        is_public=data.get("is_public")
    )
    return jsonify({"ok": True})


@prompts_bp.route("/<int:prompt_id>", methods=["DELETE"])
@jwt_required()
def delete_prompt(prompt_id):
    user_id = int(get_jwt_identity())
    prompt = PromptModel.get_by_id(prompt_id, user_id=user_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if prompt["user_id"] != user_id:
        return jsonify({"error": "Permission denied"}), 403
    PromptModel.delete(prompt_id)
    return jsonify({"ok": True})


@prompts_bp.route("/<int:prompt_id>/visibility", methods=["PATCH"])
@jwt_required()
def toggle_visibility(prompt_id):
    user_id = int(get_jwt_identity())
    new_val = PromptModel.toggle_visibility(prompt_id, user_id)
    if new_val is None:
        return jsonify({"error": "Not found or not owner"}), 404
    return jsonify({"is_public": new_val})


@prompts_bp.route("/<int:prompt_id>/copy", methods=["POST"])
@jwt_required()
def increment_copy(prompt_id):
    PromptModel.increment_copy_count(prompt_id)
    return jsonify({"ok": True})


@prompts_bp.route("/<int:prompt_id>/clone", methods=["POST"])
@jwt_required()
def clone_prompt(prompt_id):
    user_id = int(get_jwt_identity())
    new_id = PromptModel.clone(prompt_id, user_id)
    if new_id is None:
        return jsonify({"error": "Not found or not accessible"}), 404
    return jsonify({"id": new_id}), 201


@prompts_bp.route("/<int:prompt_id>/favorite", methods=["POST"])
@jwt_required()
def toggle_favorite(prompt_id):
    from models.favorite import FavoriteModel
    user_id = int(get_jwt_identity())
    result = FavoriteModel.toggle(user_id, prompt_id)
    return jsonify({"favorited": result})


@prompts_bp.route("/categories", methods=["GET"])
def list_categories():
    user_id = _get_optional_user_id()
    categories = PromptModel.get_categories(user_id=user_id)
    return jsonify(categories)
