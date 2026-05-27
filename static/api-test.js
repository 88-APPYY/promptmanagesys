async function testPrompt(systemPrompt) {
  const responseArea = document.getElementById("test-response");
  const sendBtn = document.getElementById("test-send-btn");
  const statusDiv = document.getElementById("test-status");
  responseArea.textContent = "";
  statusDiv.textContent = "";
  sendBtn.disabled = true;
  sendBtn.textContent = "Sending...";

  try {
    const response = await fetch("/api/test-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_prompt: systemPrompt,
        user_message: document.getElementById("test-message").value,
        model: document.getElementById("test-model").value
      })
    });

    if (!response.ok) {
      const err = await response.json();
      statusDiv.textContent = "Error: " + (err.error || "Request failed");
      statusDiv.className = "test-status test-error";
      return;
    }

    statusDiv.textContent = "Generating...";
    statusDiv.className = "test-status test-loading";

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      for (const line of chunk.split("\n")) {
        if (line.startsWith("data: ") && line !== "data: [DONE]") {
          try {
            const json = JSON.parse(line.slice(6));
            if (json.error) {
              statusDiv.textContent = "Error: " + json.error;
              statusDiv.className = "test-status test-error";
              return;
            }
            const delta = json.choices?.[0]?.delta?.content || "";
            responseArea.textContent += delta;
            responseArea.scrollTop = responseArea.scrollHeight;
          } catch(e) {}
        }
      }
    }

    statusDiv.textContent = "Done";
    statusDiv.className = "test-status test-done";
  } catch(e) {
    statusDiv.textContent = "Network error";
    statusDiv.className = "test-status test-error";
  } finally {
    sendBtn.disabled = false;
    sendBtn.textContent = "Send";
  }
}

function initTestPanel() {
  const sendBtn = document.getElementById("test-send-btn");
  if (sendBtn) {
    sendBtn.onclick = () => {
      const systemPrompt = document.getElementById("detail-content").textContent;
      testPrompt(systemPrompt);
    };
  }
}
