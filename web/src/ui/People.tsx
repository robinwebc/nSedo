import { useEffect, useState } from "react";
import { Icon } from "../icons";
import { usePrefs } from "../prefs";
import { useSession } from "../session";
import type { User } from "../types";
import { Avatar } from "./bits";

export function People({ onOpenChat }: { onOpenChat: () => void }) {
  const { t } = usePrefs();
  const session = useSession();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<User[]>([]);

  useEffect(() => {
    if (query.trim().length < 1) {
      setFound([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void session.searchPeople(query).then(setFound).catch(() => setFound([]));
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const known = new Set(session.contacts.map((person) => person.id));

  return (
    <section className="pane">
      <header className="list-head">
        <h1>{t("people")}</h1>
      </header>
      <label className="search wide">
        <Icon name="search" size={18} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchPeople")} />
      </label>
      {query.trim() ? (
        <div className="people-block">
          {found.length === 0 ? <p className="empty">{t("noPeople")}</p> : null}
          {found.map((person) => (
            <article key={person.id}>
              <Avatar id={person.id} name={person.displayName} url={person.avatarUrl} />
              <span>
                <strong>{person.displayName}</strong>
                <em>@{person.username}</em>
              </span>
              <button type="button" onClick={() => void session.startDirect(person.id).then(onOpenChat)}>
                {t("message")}
              </button>
              {known.has(person.id) ? (
                <button type="button" onClick={() => void session.removeContact(person.id)}>
                  {t("remove")}
                </button>
              ) : (
                <button type="button" onClick={() => void session.addContact(person.username)}>
                  {t("addContact")}
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="people-block">
          <h2>{t("contacts")}</h2>
          {session.contacts.length === 0 ? <p className="empty">{t("noContacts")}</p> : null}
          {session.contacts.map((person) => (
            <article key={person.id}>
              <Avatar id={person.id} name={person.displayName} url={person.avatarUrl} online={session.presence[person.id]?.online} />
              <span>
                <strong>{person.displayName}</strong>
                <em>@{person.username}</em>
              </span>
              <button type="button" onClick={() => void session.startDirect(person.id).then(onOpenChat)}>
                {t("message")}
              </button>
              <button type="button" onClick={() => void session.removeContact(person.id)}>
                {t("remove")}
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
