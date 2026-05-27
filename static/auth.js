function switchTab(tab) {
  document.querySelectorAll(".auth-tab").forEach(t => t.classList.remove("active"));
  document.querySelector(`[data-tab="${tab}"]`).classList.add("active");
  document.getElementById("login-form").style.display = tab === "login" ? "flex" : "none";
  document.getElementById("register-form").style.display = tab === "register" ? "flex" : "none";
  document.getElementById("login-error").textContent = "";
  document.getElementById("register-error").textContent = "";
}

async function handleLogin(e) {
  e.preventDefault();
  const errEl = document.getElementById("login-error");
  errEl.textContent = "";
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;
  if (!username || !password) { errEl.textContent = "请填写用户名和密码"; return; }
  try {
    const r = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await r.json();
    if (r.ok) {
      window.location.href = "/";
    } else {
      errEl.textContent = data.error || "登录失败";
    }
  } catch {
    errEl.textContent = "网络错误，请重试";
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const errEl = document.getElementById("register-error");
  errEl.textContent = "";
  const username = document.getElementById("reg-username").value.trim();
  const password = document.getElementById("reg-password").value;
  const password2 = document.getElementById("reg-password2").value;
  if (!username || !password) { errEl.textContent = "请填写用户名和密码"; return; }
  if (password !== password2) { errEl.textContent = "两次输入的密码不一致"; return; }
  try {
    const r = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await r.json();
    if (r.ok) {
      window.location.href = "/";
    } else {
      errEl.textContent = data.error || "注册失败";
    }
  } catch {
    errEl.textContent = "网络错误，请重试";
  }
}
