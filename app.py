import os
import json
from flask import Flask, request, jsonify, render_template, session, Response
from database import init_db
from models import PromptModel, UserModel, FavoriteModel
from auth import login_required, get_current_user_id

app = Flask(__name__)

SECRET_KEY_PATH = "secret.key"


def _get_or_create_secret_key():
    if os.path.exists(SECRET_KEY_PATH):
        with open(SECRET_KEY_PATH, "rb") as f:
            return f.read()
    key = os.urandom(24)
    with open(SECRET_KEY_PATH, "wb") as f:
        f.write(key)
    return key


app.secret_key = _get_or_create_secret_key()


@app.route("/")
def index():
    return render_template("index.html")


# ── Auth ──────────────────────────────────────────────

@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.get_json()
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()
    if not username or not password:
        return jsonify({"error": "用户名和密码不能为空"}), 400
    if len(username) < 2 or len(username) > 20:
        return jsonify({"error": "用户名长度需在2-20字符之间"}), 400
    if len(password) < 6:
        return jsonify({"error": "密码长度至少6位"}), 400
    try:
        user_id = UserModel.create(username, password)
    except Exception:
        return jsonify({"error": "用户名已存在"}), 409
    session["user_id"] = user_id
    session["username"] = username
    return jsonify({"id": user_id, "username": username}), 201


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json()
    username = (data.get("username") or "").strip()
    password = (data.get("password") or "").strip()
    if not username or not password:
        return jsonify({"error": "用户名和密码不能为空"}), 400
    user = UserModel.authenticate(username, password)
    if not user:
        return jsonify({"error": "用户名或密码错误"}), 401
    session["user_id"] = user["id"]
    session["username"] = user["username"]
    return jsonify({"id": user["id"], "username": user["username"]})


@app.route("/api/auth/logout", methods=["POST"])
@login_required
def logout():
    session.clear()
    return jsonify({"ok": True})


@app.route("/api/auth/me", methods=["GET"])
def me():
    uid = get_current_user_id()
    if not uid:
        return jsonify({"user": None})
    user = UserModel.get_by_id(uid)
    return jsonify({"user": user})


# ── Prompts CRUD (user-scoped) ────────────────────────

@app.route("/api/prompts", methods=["GET"])
@login_required
def list_prompts():
    uid = get_current_user_id()
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    sort = request.args.get("sort", "updated_at").strip()
    prompts = PromptModel.get_all(uid, search or None, category or None, sort)
    return jsonify(prompts)


@app.route("/api/prompts/<int:prompt_id>", methods=["GET"])
@login_required
def get_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    uid = get_current_user_id()
    if prompt["user_id"] != uid and prompt["visibility"] != "public":
        return jsonify({"error": "无权限"}), 403
    return jsonify(prompt)


@app.route("/api/prompts", methods=["POST"])
@login_required
def create_prompt():
    uid = get_current_user_id()
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "title and content are required"}), 400
    new_id = PromptModel.create(
        uid, title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip(),
        data.get("visibility", "private").strip(),
    )
    return jsonify({"id": new_id}), 201


@app.route("/api/prompts/<int:prompt_id>", methods=["PUT"])
@login_required
def update_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if prompt["user_id"] != get_current_user_id():
        return jsonify({"error": "无权限"}), 403
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "title and content are required"}), 400
    PromptModel.update(
        prompt_id, title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip(),
        data.get("visibility", "private").strip(),
    )
    return jsonify({"ok": True})


@app.route("/api/prompts/<int:prompt_id>", methods=["DELETE"])
@login_required
def delete_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if prompt["user_id"] != get_current_user_id():
        return jsonify({"error": "无权限"}), 403
    PromptModel.delete(prompt_id)
    return jsonify({"ok": True})


@app.route("/api/prompts/<int:prompt_id>/copy", methods=["POST"])
@login_required
def copy_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    uid = get_current_user_id()
    if prompt["user_id"] != uid and prompt["visibility"] != "public":
        return jsonify({"error": "无权限"}), 403
    count = PromptModel.increment_copy_count(prompt_id)
    return jsonify({"copy_count": count})


@app.route("/api/categories", methods=["GET"])
@login_required
def list_categories():
    uid = get_current_user_id()
    return jsonify(PromptModel.get_categories(uid))


# ── Public Library ────────────────────────────────────

@app.route("/api/library", methods=["GET"])
@login_required
def list_library():
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    sort = request.args.get("sort", "updated_at").strip()
    prompts = PromptModel.get_public(search or None, category or None, sort)
    return jsonify(prompts)


@app.route("/api/library/categories", methods=["GET"])
@login_required
def list_library_categories():
    return jsonify(PromptModel.get_categories(user_id=None))


@app.route("/api/library/<int:prompt_id>/clone", methods=["POST"])
@login_required
def clone_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if prompt["visibility"] != "public":
        return jsonify({"error": "只能克隆公开的 Prompt"}), 400
    new_id = PromptModel.clone(prompt_id, get_current_user_id())
    return jsonify({"id": new_id}), 201


# ── Favorites ─────────────────────────────────────────

@app.route("/api/favorites", methods=["GET"])
@login_required
def list_favorites():
    uid = get_current_user_id()
    prompts = FavoriteModel.get_user_favorites(uid)
    return jsonify(prompts)


@app.route("/api/favorites/ids", methods=["GET"])
@login_required
def list_favorite_ids():
    uid = get_current_user_id()
    return jsonify(FavoriteModel.get_user_favorite_ids(uid))


@app.route("/api/favorites/<int:prompt_id>", methods=["POST"])
@login_required
def add_favorite(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    if prompt["visibility"] != "public":
        return jsonify({"error": "只能收藏公开的 Prompt"}), 400
    ok = FavoriteModel.add(get_current_user_id(), prompt_id)
    if not ok:
        return jsonify({"error": "已收藏"}), 400
    return jsonify({"ok": True}), 201


@app.route("/api/favorites/<int:prompt_id>", methods=["DELETE"])
@login_required
def remove_favorite(prompt_id):
    FavoriteModel.remove(get_current_user_id(), prompt_id)
    return jsonify({"ok": True})


# ── AI Settings & Test ────────────────────────────────

@app.route("/api/ai/settings", methods=["GET"])
@login_required
def get_ai_settings():
    settings = UserModel.get_api_settings(get_current_user_id())
    return jsonify({
        "api_base_url": settings["api_base_url"],
        "model_name": settings["model_name"],
        "has_key": bool(settings["api_key"]),
    })


@app.route("/api/ai/settings", methods=["PUT"])
@login_required
def update_ai_settings():
    data = request.get_json()
    uid = get_current_user_id()
    current = UserModel.get_api_settings(uid)
    api_key = data.get("api_key", "").strip()
    if not api_key:
        api_key = current["api_key"]
    UserModel.update_api_settings(
        uid,
        data.get("api_base_url", "").strip(),
        api_key,
        data.get("model_name", "").strip(),
    )
    return jsonify({"ok": True})


@app.route("/api/ai/test", methods=["POST"])
@login_required
def ai_test():
    import requests as req

    settings = UserModel.get_api_settings(get_current_user_id())
    if not settings["api_base_url"] or not settings["api_key"]:
        return jsonify({"error": "请先配置 API 设置"}), 400

    data = request.get_json()
    content = (data.get("content") or "").strip()
    if not content:
        return jsonify({"error": "内容不能为空"}), 400

    base_url = settings["api_base_url"].rstrip("/")

    def generate():
        try:
            resp = req.post(
                f"{base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings['api_key']}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings["model_name"],
                    "messages": [{"role": "user", "content": content}],
                    "stream": True,
                },
                stream=True,
                timeout=60,
            )
            if resp.status_code != 200:
                yield f"data: {json.dumps({'error': f'API 返回错误: {resp.status_code}'})}\n\n"
                return

            for line in resp.iter_lines():
                if not line:
                    continue
                decoded = line.decode("utf-8")
                if decoded.startswith("data: "):
                    chunk_data = decoded[6:]
                    if chunk_data.strip() == "[DONE]":
                        yield "data: [DONE]\n\n"
                        return
                    try:
                        chunk = json.loads(chunk_data)
                        delta = chunk.get("choices", [{}])[0].get("delta", {})
                        text = delta.get("content", "")
                        if text:
                            yield f"data: {json.dumps({'text': text})}\n\n"
                    except json.JSONDecodeError:
                        continue
        except req.exceptions.Timeout:
            yield f"data: {json.dumps({'error': '请求超时'})}\n\n"
        except req.exceptions.ConnectionError:
            yield f"data: {json.dumps({'error': '无法连接到 API 服务'})}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return Response(generate(), mimetype="text/event-stream")


if __name__ == "__main__":
    init_db()
    app.run(debug=True, port=5000, use_reloader=False)
