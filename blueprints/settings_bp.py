from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from models import SettingsModel
from ai_service import test_prompt

settings_bp = Blueprint("settings", __name__)


@settings_bp.route("/api/settings", methods=["GET"])
@login_required
def get_settings():
    s = SettingsModel.get_settings(current_user.id)
    # 不返回完整 API Key，只显示前6位
    masked_key = ""
    if s.get("api_key"):
        k = s["api_key"]
        masked_key = k[:6] + "****" if len(k) > 6 else "****"
    s["api_key"] = masked_key  # 替换为脱敏版本
    return jsonify(s)


@settings_bp.route("/api/settings", methods=["POST"])
@login_required
def save_settings():
    data = request.get_json()
    api_key = (data.get("api_key") or "").strip()
    api_base_url = (data.get("api_base_url") or "https://api.openai.com/v1").strip()
    ai_model = (data.get("ai_model") or "gpt-3.5-turbo").strip()
    # 如果 api_key 包含 **** 说明用户没有修改，保留原来的
    if "****" in api_key:
        old = SettingsModel.get_settings(current_user.id)
        api_key = old.get("api_key", "")
    SettingsModel.save_settings(current_user.id, api_key, api_base_url, ai_model)
    return jsonify({"ok": True})


@settings_bp.route("/api/settings/test", methods=["POST"])
@login_required
def ai_test():
    data = request.get_json()
    prompt_content = (data.get("prompt") or "").strip()
    user_input = (data.get("input") or "").strip()
    if not prompt_content:
        return jsonify({"error": "Prompt 内容不能为空"}), 400
    if not user_input:
        return jsonify({"error": "请输入测试内容"}), 400
    settings = SettingsModel.get_settings(current_user.id)
    if not settings.get("api_key"):
        return jsonify({"error": "请先在设置中配置 API Key"}), 400
    try:
        result = test_prompt(
            api_key=settings["api_key"],
            base_url=settings["api_base_url"],
            model=settings["ai_model"],
            prompt_content=prompt_content,
            user_input=user_input
        )
        return jsonify({"ok": True, "response": result})
    except Exception as e:
        return jsonify({"error": f"AI 调用失败: {str(e)}"}), 500
