from flask import Blueprint, request, jsonify, Response
from flask_login import current_user
from auth.decorators import api_login_required
from models import UserModel
from utils.crypto import decrypt_key
import httpx

api_test_bp = Blueprint("api_test", __name__)


@api_test_bp.route("/api/test-prompt", methods=["POST"])
@api_login_required
def test_prompt():
    """Proxy: forward prompt to user's configured OpenAI-compatible API via SSE."""
    data = request.get_json()
    system_prompt = data.get("system_prompt", "")
    user_message = data.get("user_message", "Hello")
    model = data.get("model", "gpt-4o-mini")

    config = UserModel.get_api_config(current_user.id)
    if not config or not config["api_key_encrypted"]:
        return jsonify({"error": "Please configure API key in Settings first"}), 400

    try:
        api_key = decrypt_key(config["api_key_encrypted"])
    except Exception:
        return jsonify({"error": "API key decryption failed, please reconfigure"}), 500

    base_url = (config["api_base_url"] or "https://api.openai.com/v1").rstrip("/")

    def generate():
        with httpx.Client(timeout=120.0) as client:
            try:
                with client.stream(
                    "POST",
                    f"{base_url}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model,
                        "stream": True,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_message},
                        ],
                    },
                ) as resp:
                    if resp.status_code != 200:
                        body = resp.read().decode()
                        yield f"data: {{\"error\": {repr(body)}}}\n\n"
                        return
                    for line in resp.iter_lines():
                        if line.startswith("data: "):
                            yield f"{line}\n\n"
                    yield "data: [DONE]\n\n"
            except httpx.ConnectError as e:
                yield f"data: {{\"error\": \"Connection failed: {str(e)}\"}}\n\n"
            except Exception as e:
                yield f"data: {{\"error\": \"{str(e)}\"}}\n\n"

    return Response(generate(), mimetype="text/event-stream")
