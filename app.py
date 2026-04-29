from flask import Flask, request, jsonify, render_template
from database import init_db
from models import PromptModel

app = Flask(__name__)

# ── View ──────────────────────────────────────────────
@app.route("/")
def index():
    return render_template("index.html")

# ── API: Prompts CRUD ─────────────────────────────────
@app.route("/api/prompts", methods=["GET"])
def list_prompts():
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    prompts = PromptModel.get_all(search or None, category or None)
    return jsonify(prompts)

@app.route("/api/prompts/<int:prompt_id>", methods=["GET"])
def get_prompt(prompt_id):
    prompt = PromptModel.get_by_id(prompt_id)
    if not prompt:
        return jsonify({"error": "Not found"}), 404
    return jsonify(prompt)

@app.route("/api/prompts", methods=["POST"])
def create_prompt():
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "title and content are required"}), 400
    new_id = PromptModel.create(
        title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip()
    )
    return jsonify({"id": new_id}), 201

@app.route("/api/prompts/<int:prompt_id>", methods=["PUT"])
def update_prompt(prompt_id):
    if not PromptModel.get_by_id(prompt_id):
        return jsonify({"error": "Not found"}), 404
    data = request.get_json()
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()
    if not title or not content:
        return jsonify({"error": "title and content are required"}), 400
    PromptModel.update(
        prompt_id, title, content,
        data.get("category", "").strip(),
        data.get("tags", "").strip()
    )
    return jsonify({"ok": True})

@app.route("/api/prompts/<int:prompt_id>", methods=["DELETE"])
def delete_prompt(prompt_id):
    if not PromptModel.get_by_id(prompt_id):
        return jsonify({"error": "Not found"}), 404
    PromptModel.delete(prompt_id)
    return jsonify({"ok": True})

@app.route("/api/categories", methods=["GET"])
def list_categories():
    return jsonify(PromptModel.get_categories())

# ─────────────────────────────────────────────────────
if __name__ == "__main__":
    init_db()
    app.run(debug=True, port=5000)
