const apiKeyInput = document.getElementById("api-key");
const baseUrlInput = document.getElementById("api-base-url");
const toggleBtn = document.getElementById("toggle-key");
const currentKeySpan = document.getElementById("current-key");
const saveBtn = document.getElementById("save-settings");
const testBtn = document.getElementById("test-connection");
const msgDiv = document.getElementById("settings-msg");

// Toggle API key visibility
toggleBtn.onclick = () => {
  if (apiKeyInput.type === "password") {
    apiKeyInput.type = "text";
    toggleBtn.textContent = "Hide";
  } else {
    apiKeyInput.type = "password";
    toggleBtn.textContent = "Show";
  }
};

function showMsg(text, isError) {
  msgDiv.textContent = text;
  msgDiv.className = "settings-msg " + (isError ? "msg-error" : "msg-success");
  msgDiv.style.display = "block";
  setTimeout(() => { msgDiv.style.display = "none"; }, 4000);
}

// Load current settings
(async () => {
  try {
    const res = await fetch("/api/settings");
    if (res.status === 401) { window.location.href = "/login"; return; }
    const data = await res.json();
    if (data.api_key_masked) {
      currentKeySpan.textContent = "Current key: " + data.api_key_masked;
    }
    if (data.api_base_url) {
      baseUrlInput.value = data.api_base_url;
    }
  } catch (e) {
    showMsg("Failed to load settings", true);
  }
})();

// Save settings
saveBtn.onclick = async () => {
  const body = {};
  const key = apiKeyInput.value.trim();
  const url = baseUrlInput.value.trim();
  if (key) body.api_key = key;
  if (url) body.api_base_url = url;

  if (!body.api_key && !body.api_base_url) {
    showMsg("No changes to save", true);
    return;
  }

  try {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (res.ok) {
      showMsg("Settings saved!", false);
      apiKeyInput.value = "";
    } else {
      const data = await res.json();
      showMsg(data.error || "Save failed", true);
    }
  } catch (e) {
    showMsg("Network error", true);
  }
};

// Test connection
testBtn.onclick = async () => {
  testBtn.disabled = true;
  testBtn.textContent = "Testing...";
  try {
    const res = await fetch("/api/test-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_prompt: "You are a helpful assistant.",
        user_message: "Say hello in one sentence.",
        model: "gpt-4o-mini"
      })
    });
    if (res.ok) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        for (const line of chunk.split("\n")) {
          if (line.startsWith("data: ") && line !== "data: [DONE]") {
            try {
              const json = JSON.parse(line.slice(6));
              if (json.error) { showMsg("API Error: " + json.error, true); return; }
              const delta = json.choices?.[0]?.delta?.content || "";
              text += delta;
            } catch(e) {}
          }
        }
      }
      showMsg("Connection successful! Response: " + text.slice(0, 100), false);
    } else {
      const data = await res.json();
      showMsg(data.error || "Connection failed", true);
    }
  } catch (e) {
    showMsg("Network error: " + e.message, true);
  } finally {
    testBtn.disabled = false;
    testBtn.textContent = "Test Connection";
  }
};
