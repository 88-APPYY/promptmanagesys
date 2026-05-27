import jieba

STOPWORDS = {"的", "了", "在", "是", "我", "有", "和", "就", "不", "人",
             "都", "一", "一个", "上", "也", "很", "到", "说", "要", "去"}


def segment_query(raw_query: str) -> str:
    """
    Segment user's raw search string with jieba.
    Return FTS5-compatible MATCH expression.
    """
    words = jieba.lcut(raw_query)
    words = [w.strip() for w in words
             if w.strip() and w.strip() not in STOPWORDS]
    if not words:
        return raw_query
    return " ".join(words)


def search_prompts(conn, segmented_query, user_id, view="mine", category=None, limit=100):
    """
    Full-text search with snippet highlighting and BM25 ranking.
    """
    params = [segmented_query]

    if view == "shared":
        filter_clause = "AND p.visibility = 'public'"
        join_clause = """LEFT JOIN favorites fv ON fv.prompt_id = p.id AND fv.user_id = ?
                         LEFT JOIN users u ON u.id = p.user_id"""
        select_extra = ", CASE WHEN fv.id IS NOT NULL THEN 1 ELSE 0 END AS favorited, u.username AS author_name"
        params.insert(0, user_id)
    elif view == "favorites":
        filter_clause = ""
        join_clause = "INNER JOIN favorites f ON f.prompt_id = p.id AND f.user_id = ?"
        select_extra = ", 1 AS favorited"
        params.insert(0, user_id)
    else:
        filter_clause = "AND p.user_id = ?"
        join_clause = ""
        select_extra = ""
        params.append(user_id)

    if category:
        filter_clause += " AND p.category = ?"
        params.append(category)

    params.append(limit)

    sql = f"""
        SELECT p.* {select_extra},
               snippet(prompts_fts, 1, '<mark>', '</mark>', '...', 20) AS highlight_content,
               snippet(prompts_fts, 0, '<mark>', '</mark>', '...', 8) AS highlight_title,
               bm25(prompts_fts) AS rank
        FROM prompts_fts
        JOIN prompts p ON p.id = prompts_fts.rowid
        {join_clause}
        WHERE prompts_fts MATCH ? {filter_clause}
        ORDER BY rank
        LIMIT ?
    """

    rows = conn.execute(sql, params).fetchall()
    return [dict(r) for r in rows]
