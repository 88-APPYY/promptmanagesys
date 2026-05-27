import re
import jieba
from database import get_connection


def search_prompts_fts(user_id, query, scope="mine"):
    """
    使用 FTS5 + jieba 进行全文搜索
    返回匹配的 prompt 列表
    """
    if not query:
        return None  # 返回 None 表示不用 FTS，退回到 LIKE 查询

    # jieba 分词
    words = [w for w in jieba.cut(query) if w.strip()]
    if not words:
        return None

    # 构建 FTS5 查询表达式（用 OR 连接各词）
    fts_query = " OR ".join(f'"{w}"' for w in words)

    conn = get_connection()
    try:
        # 确定基础查询范围
        if scope == "public":
            base_where = "p.is_public = 1"
            params = []
        elif scope == "favorites":
            base_where = "f.user_id = ?"
            params = [user_id]
        else:
            base_where = "p.user_id = ?"
            params = [user_id]

        if scope == "favorites":
            sql = f"""
                SELECT p.*, u.username as author_name,
                       rank
                FROM prompts_fts fts
                JOIN prompts p ON p.id = fts.rowid
                LEFT JOIN users u ON p.user_id = u.id
                LEFT JOIN favorites f ON f.prompt_id = p.id
                WHERE prompts_fts MATCH ? AND {base_where}
                ORDER BY rank
            """
        else:
            sql = f"""
                SELECT p.*, u.username as author_name,
                       rank
                FROM prompts_fts fts
                JOIN prompts p ON p.id = fts.rowid
                LEFT JOIN users u ON p.user_id = u.id
                WHERE prompts_fts MATCH ? AND {base_where}
                ORDER BY rank
            """

        rows = conn.execute(sql, [fts_query] + params).fetchall()
        return [dict(r) for r in rows]
    except Exception:
        return None  # FTS 查询失败，退回 LIKE
    finally:
        conn.close()


def highlight_text(text, query):
    """
    对文本中的搜索关键词进行高亮处理
    返回带 <mark> 标签的 HTML
    """
    if not query or not text:
        return _esc(text)

    words = [w for w in jieba.cut(query) if w.strip() and len(w) > 0]
    if not words:
        return _esc(text)

    # 按长度降序排列，优先匹配长词
    words.sort(key=len, reverse=True)
    pattern = "|".join(re.escape(w) for w in words)
    result = re.sub(f"({pattern})", r"<mark>\1</mark>", _esc(text), flags=re.IGNORECASE)
    return result


def _esc(text):
    """HTML 转义"""
    return (str(text or "")
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace('"', "&quot;"))
