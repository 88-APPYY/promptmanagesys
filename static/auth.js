let isLogin = true;

const title = document.getElementById("auth-title");
const submitBtn = document.getElementById("auth-submit");
const switchText = document.getElementById("auth-switch-text");
const switchLink = document.getElementById("auth-switch-link");
const errorDiv = document.getElementById("auth-error");
const usernameInput = document.getElementById("auth-username");
const passwordInput = document.getElementById("auth-password");

function setMode(login) {
  isLogin = login;
  title.textContent = login ? "Login to Prompt Management System" : "Register New Account";
  submitBtn.textContent = login ? "Login" : "Register";
  switchText.textContent = login ? "No account?" : "Already have an account?";
  switchLink.textContent = login ? "Register" : "Login";
  errorDiv.style.display = "none";
}

switchLink.onclick = (e) => {
  e.preventDefault();
  setMode(!isLogin);
};

function showError(msg) {
  errorDiv.textContent = msg;
  errorDiv.style.display = "block";
}

submitBtn.onclick = async () => {
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  errorDiv.style.display = "none";

  if (!username || !password) {
    showError("Please enter both username and password");
    return;
  }

  const url = isLogin ? "/auth/login" : "/auth/register";
  submitBtn.disabled = true;
  submitBtn.textContent = "Please wait...";

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();

    if (!res.ok) {
      showError(data.error || "Operation failed");
      submitBtn.disabled = false;
      submitBtn.textContent = isLogin ? "Login" : "Register";
      return;
    }

    window.location.href = "/";
  } catch (e) {
    showError("Network error, please try again");
    submitBtn.disabled = false;
    submitBtn.textContent = isLogin ? "Login" : "Register";
  }
};

// Enter key submits
passwordInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") submitBtn.click();
});

// Check if already logged in
(async () => {
  const res = await fetch("/auth/status");
  const data = await res.json();
  if (data.authenticated) {
    window.location.href = "/";
  }
})();
