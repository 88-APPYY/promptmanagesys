const Auth = {
  TOKEN_KEY: "prompt_mgr_token",
  USER_KEY: "prompt_mgr_user",

  async login(username, password) {
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const data = await r.json();
      if (r.ok) {
        localStorage.setItem(this.TOKEN_KEY, data.access_token);
        localStorage.setItem(this.USER_KEY, JSON.stringify(data.user));
        return data;
      }
      return { error: data.error || "登录失败" };
    } catch (e) {
      return { error: "网络错误" };
    }
  },

  async register(username, email, password) {
    try {
      const r = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password })
      });
      const data = await r.json();
      if (r.ok) {
        localStorage.setItem(this.TOKEN_KEY, data.access_token);
        localStorage.setItem(this.USER_KEY, JSON.stringify(data.user));
        return data;
      }
      return { error: data.error || "注册失败" };
    } catch (e) {
      return { error: "网络错误" };
    }
  },

  getToken() {
    return localStorage.getItem(this.TOKEN_KEY);
  },

  getUser() {
    const raw = localStorage.getItem(this.USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },

  isAuthenticated() {
    const token = this.getToken();
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      return payload.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  },

  logout() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    window.location.href = "/login";
  },

  addAuthHeader(headers = {}) {
    const token = this.getToken();
    if (token) {
      headers["Authorization"] = "Bearer " + token;
    }
    return headers;
  }
};
