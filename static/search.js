const Search = {
  async search(query, limit = 20, offset = 0) {
    if (!query.trim()) return [];
    const params = new URLSearchParams({ q: query, limit, offset });
    const headers = Auth.addAuthHeader({});
    const r = await fetch("/api/search?" + params, { headers });
    if (r.status === 401) { Auth.logout(); return []; }
    return r.json();
  },

  sanitizeSnippet(html) {
    // Only allow <mark> and </mark> tags, strip everything else
    return html
      .replace(/<(?!\/?mark\b)[^>]*>/gi, "")
      .replace(/<mark>/gi, '<mark class="highlight">')
      .replace(/<\/mark>/gi, "</mark>");
  }
};
