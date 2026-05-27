from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from database import get_connection

search_bp = Blueprint("search", __name__)


def _segment_query(text):
    try:
        if current_app.config.get("JIEBA_ENABLED", True):
            import jieba
            return " ".join(jieba.cut(text))
    except Exception:
        pass
    return text


def _get_optional_user_id():
    try:
        verify_jwt_in_request(optional=True)
        uid = get_jwt_identity()
        return int(uid) if uid else None
    except Exception:
        return None


@search_bp.route("", methods=["GET"])
def search():
    q = request.args.get("q", "").strip()
    limit = min(int(request.args.get("limit", 20)), 100)
    offset = int(request.args.get("offset", 0))

    if not q:
        return jsonify([])

    user_id = _get_optional_user_id()
    q_segmented = _segment_query(q)

    conn = get_connection()

    visibility_filter = "AND (p.is_public = 1"
    params = []
    if user_id is not None:
        visibility_filter += " OR p.user_id = ?"
        params.append(user_id)
    visibility_filter += ")"

    query = f"""
        SELECT p.*,
               snippet(prompts_fts, 0, '<mark>', '</mark>', '...', 20) AS title_snippet,
               snippet(prompts_fts, 1, '<mark>', '</mark>', '...', 40) AS content_snippet,
               snippet(prompts_fts, 2, '<mark>', '</mark>', '...', 10) AS tags_snippet
        FROM prompts_fts f
        JOIN prompts p ON p.id = f.rowid
        WHERE prompts_fts MATCH ? {visibility_filter}
        ORDER BY bm25(prompts_fts) DESC
        LIMIT ? OFFSET ?
    """

    all_params = [q_segmented] + params + [limit, offset]
    rows = conn.execute(query, all_params).fetchall()
    conn.close()

    return jsonify([dict(r) for r in rows])
