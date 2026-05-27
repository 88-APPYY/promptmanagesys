const LLM = {
  _abortController: null,

  async getSettings() {
    const r = await fetch("/api/llm/settings", { headers: Auth.addAuthHeader({}) });
    if (r.status === 401) { Auth.logout(); return null; }
    return r.json();
  },

  async saveSettings(apiEndpoint, apiKey, modelName) {
    const r = await fetch("/api/llm/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...Auth.addAuthHeader({}) },
      body: JSON.stringify({
        api_endpoint: apiEndpoint,
        api_key: apiKey,
        model_name: modelName
      })
    });
    if (r.status === 401) { Auth.logout(); return null; }
    return r.json();
  },

  async testStream(content, onResponse, onDone, onError) {
    this._abortController = new AbortController();
    try {
      const response = await fetch("/api/llm/test-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...Auth.addAuthHeader({}) },
        body: JSON.stringify({ content }),
        signal: this._abortController.signal
      });

      if (!response.ok) {
        const err = await response.json();
        onError(err.error || "请求失败");
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (data === "[DONE]") { onDone(); return; }
            try {
              const json = JSON.parse(data);
              if (json.error) { onError(json.error); return; }
              const delta = json.choices?.[0]?.delta?.content || "";
              if (delta) onResponse(delta);
            } catch {}
          }
        }
      }
      onDone();
    } catch (e) {
      if (e.name !== "AbortError") onError(e.message);
    }
  },

  stop() {
    if (this._abortController) {
      this._abortController.abort();
      this._abortController = null;
    }
  }
};
