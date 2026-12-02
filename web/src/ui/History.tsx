import { clock, dayLabel, duration } from "../format";
import { Icon } from "../icons";
import { usePrefs } from "../prefs";
import { useSession } from "../session";
import { EmptyCalls } from "./illustrations";

export function History({ onOpenChat }: { onOpenChat: () => void }) {
  const { t, locale } = usePrefs();
  const session = useSession();
  return (
    <section className="pane">
      <header className="list-head">
        <h1>{t("callHistory")}</h1>
      </header>
      <div className="people-block">
        {session.calls.length === 0 ? (
          <div className="empty-art">
            <EmptyCalls />
            <p>{t("noCalls")}</p>
          </div>
        ) : null}
        {session.calls.map((call) => {
          const others = call.participants.filter((person) => person.userId !== session.me.id);
          const title = others.map((person) => person.displayName).join(", ") || t("you");
          const statusLabel =
            call.status === "missed"
              ? t("missed")
              : call.status === "declined"
                ? t("declined")
                : call.status === "active"
                  ? t("active")
                  : call.status === "ringing"
                    ? t("ringing")
                    : t("ended");
          return (
            <article key={call.id}>
              <span className="call-glyph">
                <Icon name={call.kind === "video" ? "video" : "phone"} />
              </span>
              <span>
                <strong>{title}</strong>
                <em>
                  {statusLabel} · {dayLabel(call.createdAt, locale)} {clock(call.createdAt, locale)} {duration(call.startedAt, call.endedAt, locale)}
                </em>
              </span>
              <button
                type="button"
                onClick={() => {
                  void session.openConversation(call.conversationId).then(() => {
                    onOpenChat();
                    void session.startCall(call.kind, call.conversationId);
                  });
                }}
              >
                {t("callback")}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
