import { useEffect, useRef, useState } from "react";
import { clock, conversationTitle, dayLabel, digits, fileSize, isImage, otherMember, previewText, relative, sameDay, systemLine } from "../format";
import { Icon } from "../icons";
import { usePrefs } from "../prefs";
import { useSession } from "../session";
import type { User } from "../types";
import { Avatar, Dialog } from "./bits";
import { EmptyChats, EmptySearch } from "./illustrations";

export function ChatPane() {
  const { t, locale } = usePrefs();
  const session = useSession();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [found, setFound] = useState<User[]>([]);
  const visible = session.conversations.filter((conversation) => {
    const title = conversationTitle(conversation, session.me.id).toLowerCase();
    return title.includes(query.trim().toLowerCase());
  });

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setFound([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void session.searchPeople(q).then(setFound).catch(() => setFound([]));
    }, 220);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const looking = query.trim().length > 0;
  return (
    <>
      <section className="list">
        <header className="list-head">
          <h1>{t("chats")}</h1>
          <button type="button" className="icon-btn" aria-label={t("newChat")} onClick={() => setCreating(true)}>
            <Icon name="plus" />
          </button>
        </header>
        <label className="search">
          <Icon name="search" size={18} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchPeople")} />
        </label>
        <div className="rows">
          {looking ? (
            <div className="find-block">
              {found.length === 0 ? (
                <div className="empty-art">
                  <EmptySearch />
                  <p>{query.trim().length < 3 && !/^(\+|0|\d{5,})/.test(query.trim()) ? t("searchShort") : t("noResults")}</p>
                </div>
              ) : null}
              {found.map((person) => (
                <button
                  type="button"
                  key={person.id}
                  className="chat-row"
                  onClick={() => void session.startDirect(person.id)}
                >
                  <Avatar id={person.id} name={person.displayName} url={person.avatarUrl} />
                  <span>
                    <strong>{person.displayName}</strong>
                    <em>@{person.username}</em>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {!looking && visible.length === 0 ? (
            <div className="empty-art">
              <EmptyChats />
              <p>{t("noChats")}</p>
            </div>
          ) : null}
          {(looking ? visible : visible).map((conversation) => {
            const title = conversationTitle(conversation, session.me.id);
            const other = otherMember(conversation, session.me.id);
            const online = conversation.type === "direct" && other ? session.presence[other.id]?.online : false;
            return (
              <button
                type="button"
                key={conversation.id}
                className={conversation.id === session.activeId ? "chat-row active" : "chat-row"}
                onClick={() => void session.openConversation(conversation.id)}
              >
                <Avatar
                  id={conversation.type === "group" ? conversation.id : other?.id || conversation.id}
                  name={title}
                  url={conversation.type === "direct" ? other?.avatarUrl : null}
                  online={online}
                />
                <span>
                  <strong>{title}</strong>
                  <em>{previewText(conversation.lastMessage, locale)}</em>
                </span>
                <span className="row-meta">
                  {conversation.lastMessage ? <time>{clock(conversation.lastMessage.createdAt, locale)}</time> : null}
                  {conversation.unread > 0 ? <b>{conversation.unread}</b> : null}
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <Thread />
      {creating ? <NewChat onClose={() => setCreating(false)} /> : null}
    </>
  );
}

function Thread() {
  const { t, locale } = usePrefs();
  const session = useSession();
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [text, setText] = useState("");
  const [details, setDetails] = useState(false);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const conversation = session.active;

  useEffect(() => {
    setText("");
    setDetails(false);
    stick.current = true;
  }, [session.activeId]);

  useEffect(() => {
    const node = scroller.current;
    if (node && stick.current) node.scrollTop = node.scrollHeight;
  }, [session.messages, session.typingNames.length]);

  if (!conversation) {
    return (
      <section className="thread empty-stage">
        <EmptyChats />
        <h2>{t("pickChat")}</h2>
        <p>{t("tagline")}</p>
      </section>
    );
  }
  const title = conversationTitle(conversation, session.me.id);
  const other = otherMember(conversation, session.me.id);
  const online = conversation.type === "direct" && other ? session.presence[other.id]?.online : false;
  const lastSeen = conversation.type === "direct" && other ? session.presence[other.id]?.lastSeenAt || other.lastSeenAt : null;
  const status = session.typingNames.length
    ? `${session.typingNames.join(", ")} ${t("typing")}`
    : conversation.type === "group"
      ? `${digits(locale, conversation.members.length)} ${t("members")}`
      : online
        ? t("online")
        : relative(lastSeen, locale);

  async function submit() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setText("");
    try {
      await session.sendText(body);
    } catch {
      setText(body);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="thread">
      <header className="thread-head">
        <button type="button" className="icon-btn mobile-back" onClick={session.closeConversation} aria-label={t("back")}>
          <Icon name="back" />
        </button>
        <Avatar
          id={conversation.type === "group" ? conversation.id : other?.id || conversation.id}
          name={title}
          url={conversation.type === "direct" ? other?.avatarUrl : null}
          size={42}
          online={online}
        />
        <div className="who">
          <strong>{title}</strong>
          <small className={online ? "live" : ""}>{status}</small>
        </div>
        <button type="button" className="icon-btn" aria-label={t("voice")} onClick={() => void session.startCall("voice")}>
          <Icon name="phone" />
        </button>
        <button type="button" className="icon-btn" aria-label={t("video")} onClick={() => void session.startCall("video")}>
          <Icon name="video" />
        </button>
        <button type="button" className="icon-btn" aria-label={t("info")} onClick={() => setDetails(true)}>
          <Icon name="more" />
        </button>
      </header>
      <div
        className="log"
        ref={scroller}
        onScroll={() => {
          const node = scroller.current;
          if (!node) return;
          stick.current = node.scrollHeight - node.scrollTop - node.clientHeight < 90;
          if (node.scrollTop < 48) {
            const before = node.scrollHeight;
            void session.loadOlder().then(() => {
              node.scrollTop = node.scrollHeight - before;
            });
          }
        }}
      >
        {session.messages.length === 0 ? <p className="empty">{t("noMessages")}</p> : null}
        {session.messages.map((message, index) => {
          const previous = session.messages[index - 1];
          const mine = message.senderId === session.me.id;
          return (
            <div key={message.id}>
              {!previous || !sameDay(previous.createdAt, message.createdAt) ? (
                <p className="day">{dayLabel(message.createdAt, locale)}</p>
              ) : null}
              {message.kind === "system" ? (
                <p className="system">{systemLine(message.body, locale)}</p>
              ) : (
                <article className={mine ? "bubble out" : "bubble in"}>
                  {!mine && conversation.type === "group" ? <b>{message.senderName}</b> : null}
                  {isImage(message) && message.attachmentUrl ? <img src={message.attachmentUrl} alt={message.attachmentName || ""} /> : null}
                  {message.kind === "file" && message.attachmentUrl ? (
                    <a className="file-row" href={message.attachmentUrl} download={message.attachmentName || true}>
                      <Icon name="file" size={18} />
                      <span>
                        {message.attachmentName}
                        <small>{fileSize(message.attachmentSize)}</small>
                      </span>
                      <Icon name="download" size={16} />
                    </a>
                  ) : null}
                  {message.body ? <p>{message.body}</p> : null}
                  <span className="meta">
                    <time>{clock(message.createdAt, locale)}</time>
                    {mine && message.tick === "sent" ? <Icon name="check" size={14} /> : null}
                    {mine && message.tick === "delivered" ? <Icon name="checks" size={15} /> : null}
                    {mine && message.tick === "read" ? (
                      <span className="read">
                        <Icon name="checks" size={15} />
                      </span>
                    ) : null}
                  </span>
                </article>
              )}
            </div>
          );
        })}
      </div>
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <button
          type="button"
          className="icon-btn"
          aria-label="✶"
          onClick={() => setText((value) => `${value}✶`)}
        >
          <Icon name="emoji" />
        </button>
        <button type="button" className="icon-btn" aria-label={t("attach")} onClick={() => fileRef.current?.click()}>
          <Icon name="attach" />
        </button>
        <input
          ref={fileRef}
          type="file"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void session.sendFile(file);
          }}
        />
        <textarea
          rows={1}
          value={text}
          placeholder={t("typeMessage")}
          onChange={(event) => {
            setText(event.target.value);
            session.noteTyping();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
        />
        <button className="send" type="submit" aria-label={t("send")} disabled={!text.trim()}>
          <Icon name="send" />
        </button>
      </form>
      {details ? <Details onClose={() => setDetails(false)} /> : null}
    </section>
  );
}

function Details({ onClose }: { onClose: () => void }) {
  const { t } = usePrefs();
  const session = useSession();
  const conversation = session.active;
  const [title, setTitle] = useState(conversation?.title || "");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<User[]>([]);
  if (!conversation) return null;
  const me = conversation.members.find((member) => member.id === session.me.id);
  const admin = me?.role === "admin";
  return (
    <aside className="details">
      <header>
        <h2>{conversation.type === "group" ? t("members") : t("direct")}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t("close")}>
          <Icon name="close" size={18} />
        </button>
      </header>
      {conversation.type === "group" && admin ? (
        <form
          className="inline"
          onSubmit={(event) => {
            event.preventDefault();
            void session.renameGroup(title).catch(() => undefined);
          }}
        >
          <input value={title} onChange={(event) => setTitle(event.target.value)} aria-label={t("groupName")} />
          <button type="submit">{t("save")}</button>
        </form>
      ) : null}
      <ul>
        {conversation.members.map((member) => {
          const online = session.presence[member.id]?.online;
          return (
            <li key={member.id}>
              <Avatar id={member.id} name={member.displayName} url={member.avatarUrl} size={36} online={online} />
              <span>
                <strong>
                  {member.displayName} {member.id === session.me.id ? `(${t("you")})` : ""}
                </strong>
                <em>@{member.username}</em>
              </span>
              {member.role === "admin" ? <i className="role"><Icon name="diamond" size={14} /> {t("admin")}</i> : null}
              {conversation.type === "group" && admin && member.id !== session.me.id && member.role !== "admin" ? (
                <button type="button" onClick={() => void session.promote(member.id)}>
                  {t("promote")}
                </button>
              ) : null}
              {conversation.type === "group" && (admin || member.id === session.me.id) && !(member.role === "admin" && member.id === session.me.id && conversation.members.filter((item) => item.role === "admin").length === 1) ? (
                <button type="button" onClick={() => void session.removeMember(member.id)}>
                  {member.id === session.me.id ? t("leave") : t("remove")}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {conversation.type === "group" && admin ? (
        <div className="add-member">
          <input
            value={query}
            placeholder={t("searchPeople")}
            onChange={(event) => {
              const value = event.target.value;
              setQuery(value);
              if (value.trim().length < 1) {
                setFound([]);
                return;
              }
              void session.searchPeople(value).then(setFound).catch(() => setFound([]));
            }}
          />
          {found.map((person) => (
            <button type="button" key={person.id} onClick={() => void session.addMember(person.id)}>
              {person.displayName} <em>@{person.username}</em>
            </button>
          ))}
        </div>
      ) : null}
      {conversation.type === "group" && !admin ? (
        <button type="button" className="primary" onClick={() => void session.removeMember(session.me.id)}>
          {t("leave")}
        </button>
      ) : null}
    </aside>
  );
}

function NewChat({ onClose }: { onClose: () => void }) {
  const { t } = usePrefs();
  const session = useSession();
  const [group, setGroup] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<User[]>([]);
  const [picked, setPicked] = useState<User[]>([]);
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (query.trim().length < 1) {
      setFound([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void session.searchPeople(query).then(setFound).catch(() => setFound([]));
    }, 180);
    return () => window.clearTimeout(timer);
    // searchPeople is stable enough; the session object is a new value each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <Dialog title={group ? t("newGroup") : t("newChat")} onClose={onClose}>
      <div className="mode-switch">
        <button type="button" className={!group ? "on" : ""} onClick={() => setGroup(false)}>
          {t("message")}
        </button>
        <button type="button" className={group ? "on" : ""} onClick={() => setGroup(true)}>
          {t("newGroup")}
        </button>
      </div>
      {group ? <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t("groupName")} /> : null}
      <label className="search">
        <Icon name="search" size={18} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchPeople")} />
      </label>
      {group && picked.length ? (
        <div className="chips">
          {picked.map((person) => (
            <button type="button" key={person.id} onClick={() => setPicked(picked.filter((item) => item.id !== person.id))}>
              {person.displayName}
            </button>
          ))}
        </div>
      ) : null}
      <div className="results">
        {found.map((person) => (
          <button
            type="button"
            key={person.id}
            onClick={() => {
              if (!group) {
                void session.startDirect(person.id).then(onClose);
                return;
              }
              if (!picked.some((item) => item.id === person.id)) setPicked([...picked, person]);
            }}
          >
            <Avatar id={person.id} name={person.displayName} url={person.avatarUrl} size={36} />
            <span>
              <strong>{person.displayName}</strong>
              <em>@{person.username}</em>
            </span>
          </button>
        ))}
      </div>
      {group ? (
        <button
          type="button"
          className="primary"
          disabled={!title.trim()}
          onClick={() => void session.createGroup(title.trim(), picked.map((person) => person.id)).then(onClose)}
        >
          {t("create")}
        </button>
      ) : null}
    </Dialog>
  );
}
