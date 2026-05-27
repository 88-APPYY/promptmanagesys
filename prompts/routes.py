from flask import Blueprint, request, jsonify
from flask_login import current_user
from auth.decorators import api_login_required
from models import PromptModel
from database import get_connection

prompts_bp = Blueprint("prompts", __name__)


@prompts_bp.route("/api/prompts", methods=["GET"])
@api_login_required
def list_prompts():
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    view = request.args.get("view", "mine")
    sort = request.args.get("sort", "updated_at")

    if search:
        try:
            from prompts.search import segment_query, search_prompts
            conn = get_connection()
            segmented = segment_query(search)
            prompts = search_prompts(conn, segmented, current_user.id, view, category)
            conn.close()
            return jsonify(prompts)
        except Exception:
            pass  # fallback to LIKE search if FTS5 unavailable

    prompts = PromptModel.get_all(
        user_id=current_user.id,
        category=category or None,
        search=search or None,
        view=view,
        sort_by=sort
    )
    return jsonify(prompts)


@prompts_bp.route("/api/prompts/<int:prompt_id>", methods=["GET"])
@api_login_required
def get_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    # Allow viewing own prompts and public prompts
    if prompt["user_id"] != current_user.id and prompt["visibility"] != "public":
        return jsonify({"error": "Not found"}), 404
    return jsonify(prompt)


@prompts_bp.route("/api/prompts", methods=["POST"])
@api_login_required
def create_prompt():
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "title and content are required"}), 400
    visibility = data.get("visibility", "private").strip()
    if visibility not in ("private", "public"):
        visibility = "private"
    new_id = PromptModel.create(
        title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip(),
        user_id=current_user.id,
        visibility=visibility
    )
    return jsonify({"id": new_id}), 201


@prompts_bp.route("/api/prompts/<int:prompt_id>", methods=["PUT"])
@api_login_required
def update_prompt(prompt_id):
    if not PromptModel.verify_owner(prompt_id, current_user.id):
        return jsonify({"error": "Not found"}), 404
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "title and content are required"}), 400
    visibility = data.get("visibility", "private").strip()
    if visibility not in ("private", "public"):
        visibility = "private"
    PromptModel.update(
        prompt_id, current_user.id, title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip(),
        visibility=visibility
    )
    return jsonify({"ok": True})


@prompts_bp.route("/api/prompts/<int:prompt_id>", methods=["DELETE"])
@api_login_required
def delete_prompt(prompt_id):
    if not PromptModel.verify_owner(prompt_id, current_user.id):
        return jsonify({"error": "Not found"}), 404
    PromptModel.delete(prompt_id, current_user.id)
    return jsonify({"ok": True})


@prompts_bp.route("/api/prompts/<int:prompt_id>/visibility", methods=["PATCH"])
@api_login_required
def toggle_visibility(prompt_id):
    new_vis = PromptModel.toggle_visibility(prompt_id, current_user.id)
    if new_vis is None:
        return jsonify({"error": "Not found"}), 404
    return jsonify({"visibility": new_vis})


@prompts_bp.route("/api/prompts/<int:prompt_id>/clone", methods=["POST"])
@api_login_required
def clone_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt or prompt["visibility"] != "public":
        return jsonify({"error": "Not found"}), 404
    new_id = PromptModel.clone(prompt_id, current_user.id)
    return jsonify({"id": new_id}), 201


@prompts_bp.route("/api/prompts/<int:prompt_id>/favorite", methods=["POST"])
@api_login_required
def toggle_favorite(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    favorited = PromptModel.toggle_favorite(current_user.id, prompt_id)
    return jsonify({"favorited": favorited})


@prompts_bp.route("/api/prompts/<int:prompt_id>/copy", methods=["POST"])
@api_login_required
def track_copy(prompt_id):
    PromptModel.increment_usage(prompt_id)
    return jsonify({"ok": True})


@prompts_bp.route("/api/categories", methods=["GET"])
@api_login_required
def list_categories():
    view = request.args.get("view", "mine")
    return jsonify(PromptModel.get_categories(user_id=current_user.id, view=view))
