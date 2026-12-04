(() => {
  "use strict";

  function initAdminAuth() {
    const admin = document.getElementById("admin");
    if (!admin || admin.dataset.authReady === "true") return;
    admin.dataset.authReady = "true";

    // Keep the existing organiser dashboard intact, but hide it until the API confirms a session.
    const dashboard = document.createElement("div");
    dashboard.id = "adminDashboard";
    dashboard.hidden = true;
    while (admin.firstChild) dashboard.appendChild(admin.firstChild);

    const login = document.createElement("div");
    login.id = "adminLogin";
    login.className = "panel admin-auth-panel";
    login.innerHTML = `
      <a class="pill admin-back" href="index.html">← Back to Guestbook</a>
      <h2 class="sect-t neon t">ORGANISER BOOTH</h2>
      <p class="hint admin-auth-intro">Sign in with your organiser password to access the recording library.</p>
      <form id="adminLoginForm" class="admin-auth-form">
        <label class="f" for="adminPassword">Admin password</label>
        <input id="adminPassword" type="password" autocomplete="current-password" required>
        <button class="btn" id="adminLoginButton" type="submit">SIGN IN</button>
        <p id="adminLoginMessage" class="hint" role="status" aria-live="polite"></p>
      </form>`;
    admin.append(login, dashboard);

    const form = document.getElementById("adminLoginForm");
    const password = document.getElementById("adminPassword");
    const message = document.getElementById("adminLoginMessage");
    const button = document.getElementById("adminLoginButton");

    function showLogin(text = "") {
      window.__ADMIN_READY__ = false;
      dashboard.hidden = true;
      login.hidden = false;
      message.textContent = text;
      password.value = "";
    }

    function showDashboard() {
      login.hidden = true;
      dashboard.hidden = false;
      window.__ADMIN_READY__ = true;
      window.dispatchEvent(new Event("admin-ready"));
    }

    async function checkSession() {
      try {
        const response = await fetch("/api/admin/me", {
          credentials: "same-origin",
          cache: "no-store"
        });
        const result = await response.json();
        if (response.ok && result.authenticated) showDashboard();
        else showLogin();
      } catch (_) {
        showLogin("Unable to verify your session. Refresh the page and try again.");
      }
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.textContent = "";
      button.disabled = true;
      button.textContent = "SIGNING IN…";
      try {
        const response = await fetch("/api/admin/login", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: password.value })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          message.textContent = result.error || "Incorrect password. Please try again.";
          password.value = "";
          password.focus();
          return;
        }
        password.value = "";
        showDashboard();
      } catch (_) {
        message.textContent = "Could not connect. Please try again.";
      } finally {
        button.disabled = false;
        button.textContent = "SIGN IN";
      }
    });

    const logout = document.createElement("button");
    logout.type = "button";
    logout.className = "pill admin-logout";
    logout.textContent = "LOG OUT";
    const heading = document.createElement("div");
    heading.className = "admin-auth-heading";
    heading.appendChild(logout);
    dashboard.prepend(heading);

    logout.addEventListener("click", async () => {
      logout.disabled = true;
      try {
        await fetch("/api/admin/logout", {
          method: "POST",
          credentials: "same-origin"
        });
      } finally {
        showLogin("You have been signed out.");
        logout.disabled = false;
      }
    });

    showLogin();
    checkSession();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAdminAuth, { once: true });
  } else {
    initAdminAuth();
  }
})();
