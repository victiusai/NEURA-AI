import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const apiBaseUrl = window.NEURA_CONFIG?.apiBaseUrl
  ?? (["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://localhost:3001"
    : window.location.origin);
const authButton = document.getElementById("authButton");
const menuButton = document.getElementById("menuButton");
const navLinks = document.getElementById("navLinks");
const overlay = document.getElementById("authOverlay");
const closeButton = document.getElementById("authClose");
const form = document.getElementById("authForm");
const emailInput = document.getElementById("authEmail");
const passwordInput = document.getElementById("authPassword");
const title = document.getElementById("authTitle");
const message = document.getElementById("authMessage");
const submitButton = document.getElementById("authSubmit");
const tabs = [...document.querySelectorAll("[data-auth-mode]")];

let client;
let mode = "login";

function setMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
}

function setMode(nextMode) {
  mode = nextMode;
  const signup = mode === "signup";
  title.textContent = signup ? "Создать аккаунт" : "Войти в аккаунт";
  submitButton.textContent = signup ? "Зарегистрироваться" : "Войти";
  passwordInput.autocomplete = signup ? "new-password" : "current-password";
  tabs.forEach(tab => {
    const active = tab.dataset.authMode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  setMessage("");
}

function openDialog() {
  if (!client) {
    overlay.hidden = false;
    document.body.classList.add("menu-open");
    setMessage("Вход недоступен: backend не передал конфигурацию Supabase.", true);
    return;
  }
  overlay.hidden = false;
  document.body.classList.add("menu-open");
  emailInput.focus();
}

function closeDialog() {
  overlay.hidden = true;
  document.body.classList.remove("menu-open");
}

authButton.addEventListener("click", async () => {
  menuButton.classList.remove("active");
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Открыть меню");
  navLinks.classList.remove("open");
  document.body.classList.remove("menu-open");
  if (!client) {
    openDialog();
    return;
  }
  const { data: { session } } = await client.auth.getSession();
  if (session) {
    const { error } = await client.auth.signOut();
    if (error) setMessage(error.message, true);
  } else {
    openDialog();
  }
});

closeButton.addEventListener("click", closeDialog);
overlay.addEventListener("click", event => {
  if (event.target === overlay) closeDialog();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !overlay.hidden) closeDialog();
});
tabs.forEach(tab => tab.addEventListener("click", () => setMode(tab.dataset.authMode)));

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!client) return;
  submitButton.disabled = true;
  setMessage(mode === "signup" ? "Создаём аккаунт…" : "Выполняем вход…");

  try {
    const credentials = { email: emailInput.value.trim(), password: passwordInput.value };
    const result = mode === "signup"
      ? await client.auth.signUp(credentials)
      : await client.auth.signInWithPassword(credentials);
    if (result.error) throw result.error;
    if (mode === "signup" && !result.data.session) {
      setMessage("Проверьте почту и подтвердите адрес, затем войдите.");
      return;
    }
    setMessage("Вход выполнен.");
    window.setTimeout(closeDialog, 500);
  } catch (error) {
    setMessage(error instanceof Error ? error.message : "Не удалось выполнить запрос.", true);
  } finally {
    submitButton.disabled = false;
  }
});

try {
  const response = await fetch(`${apiBaseUrl}/api/public-config`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Backend configuration request failed (${response.status})`);
  const config = await response.json();
  if (config.supabase?.configured) {
    client = createClient(config.supabase.url, config.supabase.anonKey, {
      auth: {
        storage: window.sessionStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    client.auth.onAuthStateChange((_event, session) => {
      authButton.textContent = session ? "Выйти" : "Войти";
      authButton.setAttribute("aria-label", session ? `Выйти (${session.user.email})` : "Войти");
    });
  }
} catch (error) {
  console.error("NEURA AI auth configuration failed:", error);
}

window.NeuraAuth = Object.freeze({
  getClient: () => client,
  open: openDialog,
  close: closeDialog,
  async apiFetch(path, options = {}) {
    if (!client) throw new Error("Supabase is not configured");
    const apiOrigin = new URL(apiBaseUrl).origin;
    const endpoint = new URL(path, `${apiBaseUrl.replace(/\/$/, "")}/`);
    if (endpoint.origin !== apiOrigin || !endpoint.pathname.startsWith("/api/")) {
      throw new Error("Only NEURA AI API endpoints are allowed");
    }
    const { data: { session }, error } = await client.auth.getSession();
    if (error) throw error;
    if (!session) throw new Error("Authentication required");
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${session.access_token}`);
    return fetch(endpoint, {
      ...options,
      headers
    });
  }
});
