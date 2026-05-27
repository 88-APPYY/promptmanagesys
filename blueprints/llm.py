from flask import Blueprint, request, jsonify, Response, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from models.api_settings import ApiSettingsModel

llm_bp = Blueprint("llm", __name__)


@llm_bp.route("/settings", methods=["GET"])
@jwt_required()
def get_settings():
    user_id = int(get_jwt_identity())
    settings = ApiSettingsModel.get_by_user(user_id)
    if not settings:
        return jsonify({
            "api_endpoint": "",
            "api_key_masked": "",
            "model_name": ""
        })
    return jsonify(settings)


@llm_bp.route("/settings", methods=["PUT"])
@jwt_required()
def save_settings():
    user_id = int(get_jwt_identity())
    data = request.get_json()
    api_endpoint = (data.get("api_endpoint") or "").strip()
    api_key = (data.get("api_key") or "").strip()
    model_name = (data.get("model_name") or "").strip()

    # If api_key is the preserve marker, keep existing key
    if api_key == "____preserve____":
        from database import get_connection
        import extensions
        conn = get_connection()
        row = conn.execute(
            "SELECT api_key_encrypted FROM user_api_settings WHERE user_id = ?", (user_id,)
        ).fetchone()
        conn.close()
        if row and row["api_key_encrypted"]:
            api_key = extensions.fernet.decrypt(row["api_key_encrypted"].encode()).decode()
        else:
            api_key = ""

    ApiSettingsModel.upsert(user_id, api_endpoint, api_key, model_name)
    return jsonify({"ok": True})


@llm_bp.route("/test", methods=["POST"])
@jwt_required()
def test_prompt():
    user_id = int(get_jwt_identity())
    data = request.get_json()
    content = (data.get("content") or "").strip()
    if not content:
        return jsonify({"error": "content is required"}), 400

    api_key = ApiSettingsModel.get_decrypted_key(user_id)
    if not api_key:
        return jsonify({"error": "API key not configured"}), 400

    settings = ApiSettingsModel.get_by_user(user_id)
    endpoint = settings.get("api_endpoint", "") or "https://api.openai.com/v1"
    model = settings.get("model_name", "") or "gpt-4o"

    import httpx
    try:
        resp = httpx.post(
            f"{endpoint.rstrip('/')}/chat/completions",
            headers={"Authorization": f"Bearer {api_key}"},
            json={
                "model": model,
                "messages": [{"role": "user", "content": content}],
                "stream": False
            },
            timeout=60.0
        )
        resp.raise_for_status()
        data = resp.json()
        answer = data.get("choices", [{}])[0].get("message", {}).get("content", "")
        return jsonify({"response": answer})
    except httpx.HTTPStatusError as e:
        return jsonify({"error": f"API error: {e.response.status_code}"}), 502
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@llm_bp.route("/test-stream", methods=["POST"])
@jwt_required()
def test_stream():
    user_id = int(get_jwt_identity())
    data = request.get_json()
    content = (data.get("content") or "").strip()
    if not content:
        return jsonify({"error": "content is required"}), 400

    api_key = ApiSettingsModel.get_decrypted_key(user_id)
    if not api_key:
        return jsonify({"error": "API key not configured"}), 400

    settings = ApiSettingsModel.get_by_user(user_id)
    endpoint = settings.get("api_endpoint", "") or "https://api.openai.com/v1"
    model = settings.get("model_name", "") or "gpt-4o"

    def generate():
        import httpx
        try:
            with httpx.stream(
                "POST",
                f"{endpoint.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": content}],
                    "stream": True
                },
                timeout=120.0
            ) as response:
                for line in response.iter_lines():
                    if line.startswith("data: "):
                        yield line + "\n\n"
        except Exception as e:
            yield f"data: {{\"error\": \"{str(e)}\"}}\n\n"

    return Response(generate(), mimetype="text/event-stream")
