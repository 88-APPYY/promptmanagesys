from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from models import PromptModel, FavoriteModel
from search import search_prompts_fts

prompt_bp = Blueprint("prompts", __name__)


@prompt_bp.route("/api/prompts", methods=["GET"])
@login_required
def list_prompts():
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    scope = request.args.get("scope", "mine").strip()
    sort_by = request.args.get("sort", "updated").strip()

    # 优先使用 FTS5 全文搜索
    fts_results = search_prompts_fts(current_user.id, search, scope) if search else None
    if fts_results is not None:
        prompts = fts_results
    else:
        prompts = PromptModel.get_all(current_user.id, search or None, category or None, scope, sort_by)

    # 附加收藏状态
    fav_ids = set(FavoriteModel.get_user_favorite_ids(current_user.id))
    for p in prompts:
        p["is_favorite"] = p["id"] in fav_ids
    return jsonify(prompts)


@prompt_bp.route("/api/prompts/<int:prompt_id>", methods=["GET"])
@login_required
def get_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    # 私密 prompt 只有作者可看
    if not prompt["is_public"] and prompt["user_id"] != current_user.id:
        return jsonify({"error": "无权访问"}), 403
    prompt["is_favorite"] = FavoriteModel.is_favorite(current_user.id, prompt_id)
    return jsonify(prompt)


@prompt_bp.route("/api/prompts", methods=["POST"])
@login_required
def create_prompt():
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "标题和内容不能为空"}), 400
    new_id = PromptModel.create(
        title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip(),
        user_id=current_user.id,
        is_public=1 if data.get("is_public") else 0
    )
    return jsonify({"id": new_id}), 201


@prompt_bp.route("/api/prompts/<int:prompt_id>", methods=["PUT"])
@login_required
def update_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if prompt["user_id"] != current_user.id:
        return jsonify({"error": "无权修改他人 Prompt"}), 403
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "标题和内容不能为空"}), 400
    PromptModel.update(
        prompt_id, title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip(),
        is_public=1 if data.get("is_public") else 0
    )
    return jsonify({"ok": True})


@prompt_bp.route("/api/prompts/<int:prompt_id>", methods=["DELETE"])
@login_required
def delete_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if prompt["user_id"] != current_user.id:
        return jsonify({"error": "无权删除他人 Prompt"}), 403
    PromptModel.delete(prompt_id)
    return jsonify({"ok": True})


@prompt_bp.route("/api/prompts/<int:prompt_id>/copy", methods=["POST"])
@login_required
def copy_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if not prompt["is_public"] and prompt["user_id"] != current_user.id:
        return jsonify({"error": "无权访问"}), 403
    PromptModel.increment_usage(prompt_id)
    return jsonify({"ok": True, "usage_count": prompt["usage_count"] + 1})


@prompt_bp.route("/api/prompts/<int:prompt_id>/clone", methods=["POST"])
@login_required
def clone_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if not prompt["is_public"]:
        return jsonify({"error": "只能克隆公开的 Prompt"}), 403
    new_id = PromptModel.clone(prompt_id, current_user.id)
    return jsonify({"ok": True, "id": new_id}), 201


@prompt_bp.route("/api/prompts/<int:prompt_id>/favorite", methods=["POST"])
@login_required
def toggle_favorite(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    is_fav = FavoriteModel.toggle(current_user.id, prompt_id)
    return jsonify({"ok": True, "is_favorite": is_fav})


@prompt_bp.route("/api/categories", methods=["GET"])
@login_required
def list_categories():
    scope = request.args.get("scope", "mine").strip()
    return jsonify(PromptModel.get_categories(current_user.id, scope))
