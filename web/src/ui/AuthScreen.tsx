import { useState, type FormEvent } from "react";
import { api, apiBase, setApiBase, setToken } from "../api";
import { explainError } from "../i18n";
import { Mark } from "../icons";
import { usePrefs } from "../prefs";
import type { User } from "../types";

export function AuthScreen({ onAuth }: { onAuth: (user: User) => void }) {
  const { t, locale, setLocale, theme, setTheme } = usePrefs();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [server, setServer] = useState(apiBase());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setApiBase(server);
    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body =
        mode === "login"
          ? { login: username.trim(), password }
          : { username: username.trim(), email: email.trim() || null, password, displayName: displayName.trim() || username.trim() };
      const result = await api<{ token: string; user: User }>(path, { method: "POST", body: JSON.stringify(body) });
      setToken(result.token);
      onAuth(result.user);
    } catch (err) {
      setError(explainError(locale, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <section className="auth-brand">
        <div>
          <Mark size={42} />
          <h1>nSedo</h1>
          <p>{t("tagline")}</p>
        </div>
        <div className="auth-switches">
          <button type="button" className={locale === "bn" ? "on" : ""} onClick={() => setLocale("bn")}>
            বাংলা
          </button>
          <button type="button" className={locale === "en" ? "on" : ""} onClick={() => setLocale("en")}>
            English
          </button>
          <button type="button" className={theme === "light" ? "on" : ""} onClick={() => setTheme("light")}>
            {t("light")}
          </button>
          <button type="button" className={theme === "dark" ? "on" : ""} onClick={() => setTheme("dark")}>
            {t("dark")}
          </button>
        </div>
      </section>
      <section className="auth-panel">
        <form onSubmit={submit}>
          <h2>{mode === "login" ? t("login") : t("register")}</h2>
          {mode === "register" ? (
            <label>
              {t("displayName")}
              <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={60} />
            </label>
          ) : null}
          <label>
            {mode === "login" ? `${t("username")} / ${t("email")}` : t("username")}
            <input value={username} onChange={(event) => setUsername(event.target.value)} autoCapitalize="none" required />
            {mode === "register" ? <small>{t("usernameHint")}</small> : null}
          </label>
          {mode === "register" ? (
            <label>
              {t("email")}
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
          ) : null}
          <label>
            {t("password")}
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} />
            <small>{t("passwordHint")}</small>
          </label>
          <label>
            {t("serverUrl")}
            <input value={server} onChange={(event) => setServer(event.target.value)} placeholder="http://localhost:4000" />
          </label>
          {error ? <p className="form-error">{error}</p> : null}
          <button className="primary" type="submit" disabled={busy}>
            {mode === "login" ? t("login") : t("create")}
          </button>
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
          >
            {mode === "login" ? t("noAccount") : t("haveAccount")}
          </button>
        </form>
      </section>
    </main>
  );
}
