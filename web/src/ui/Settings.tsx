import { useState } from "react";
import { apiBase, setApiBase } from "../api";
import { Icon } from "../icons";
import { isNative, prepareNativeCall } from "../native";
import { usePrefs } from "../prefs";
import { useSession } from "../session";
import { Avatar } from "./bits";

export function Settings() {
  const { t, locale, setLocale, theme, setTheme } = usePrefs();
  const session = useSession();
  const [name, setName] = useState(session.me.displayName);
  const [server, setServer] = useState(apiBase());
  const [note, setNote] = useState("");
  const [alerts, setAlerts] = useState(typeof Notification !== "undefined" && Notification.permission === "granted");

  return (
    <section className="pane settings">
      <header className="list-head">
        <h1>{t("settings")}</h1>
      </header>
      <div className="settings-card">
        <h2>{t("profile")}</h2>
        <div className="profile-row">
          <Avatar id={session.me.id} name={name || session.me.displayName} url={session.me.avatarUrl} size={72} />
          <label className="text-btn">
            {t("changePhoto")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void session.saveAvatar(file);
              }}
            />
          </label>
        </div>
        <label>
          {t("displayName")}
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} />
        </label>
        <label>
          {t("username")}
          <input value={`@${session.me.username}`} readOnly />
        </label>
        <button
          type="button"
          className="primary"
          onClick={() =>
            void session.saveProfile(name).then(() => {
              setNote(t("saved"));
            })
          }
        >
          {t("save")}
        </button>
      </div>
      <div className="settings-card">
        <h2>{t("language")}</h2>
        <div className="mode-switch">
          <button type="button" className={locale === "bn" ? "on" : ""} onClick={() => setLocale("bn")}>
            বাংলা
          </button>
          <button type="button" className={locale === "en" ? "on" : ""} onClick={() => setLocale("en")}>
            English
          </button>
        </div>
        <h2>{t("theme")}</h2>
        <div className="mode-switch">
          <button type="button" className={theme === "light" ? "on" : ""} onClick={() => setTheme("light")}>
            <Icon name="sun" size={16} /> {t("light")}
          </button>
          <button type="button" className={theme === "dark" ? "on" : ""} onClick={() => setTheme("dark")}>
            <Icon name="moon" size={16} /> {t("dark")}
          </button>
        </div>
      </div>
      <div className="settings-card">
        <h2>{t("serverUrl")}</h2>
        <p className="hint">{t("serverHint")}</p>
        <label>
          <Icon name="link" size={16} />
          <input value={server} onChange={(event) => setServer(event.target.value)} placeholder="https://nsedo.onrender.com" />
        </label>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setApiBase(server);
            location.reload();
          }}
        >
          {t("save")}
        </button>
        <h2>{t("notifications")}</h2>
        <button
          type="button"
          onClick={() => {
            if (isNative()) {
              void prepareNativeCall().then(() => setAlerts(true));
              return;
            }
            if (typeof Notification === "undefined") return;
            void Notification.requestPermission().then((permission) => setAlerts(permission === "granted"));
          }}
        >
          <Icon name="bell" size={16} /> {alerts ? t("notificationsOn") : t("enableNotifications")}
        </button>
      </div>
      {note ? <p className="hint">{note}</p> : null}
      <button type="button" className="logout" onClick={session.logout}>
        <Icon name="logout" size={18} /> {t("logout")}
      </button>
    </section>
  );
}
