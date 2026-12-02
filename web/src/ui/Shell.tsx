import { useState } from "react";
import { Icon, Mark, type IconName } from "../icons";
import { usePrefs } from "../prefs";
import { useSession } from "../session";
import { CallStage, IncomingCall } from "./CallStage";
import { ChatPane } from "./ChatPane";
import { History } from "./History";
import { People } from "./People";
import { Settings } from "./Settings";

type Tab = "chats" | "people" | "calls" | "settings";

const tabs: { id: Tab; icon: IconName }[] = [
  { id: "chats", icon: "chat" },
  { id: "people", icon: "people" },
  { id: "calls", icon: "phone" },
  { id: "settings", icon: "settings" },
];

export function Shell() {
  const { t } = usePrefs();
  const session = useSession();
  const [tab, setTab] = useState<Tab>("chats");
  return (
    <div className={`app tab-${tab} ${session.activeId && tab === "chats" ? "has-thread" : ""}`}>
      <nav className="rail">
        <div className="brand" aria-hidden="true">
          <Mark size={30} />
        </div>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? "rail-btn active" : "rail-btn"}
            aria-label={t(item.id)}
            onClick={() => setTab(item.id)}
          >
            <Icon name={item.icon} />
          </button>
        ))}
        <span className={`link-dot ${session.connected ? "on" : ""}`} title={session.connected ? t("connected") : t("connecting")} />
      </nav>
      {tab === "chats" ? <ChatPane /> : null}
      {tab === "people" ? <People onOpenChat={() => setTab("chats")} /> : null}
      {tab === "calls" ? <History onOpenChat={() => setTab("chats")} /> : null}
      {tab === "settings" ? <Settings /> : null}
      <IncomingCall />
      <CallStage />
      {session.toast ? <div className="toast">{session.toast}</div> : null}
    </div>
  );
}
