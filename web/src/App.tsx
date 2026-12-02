import { useEffect, useState } from "react";
import { api, token } from "./api";
import { Mark } from "./icons";
import { PrefsProvider } from "./prefs";
import { SessionProvider } from "./session";
import type { User } from "./types";
import { AuthScreen } from "./ui/AuthScreen";
import { Shell } from "./ui/Shell";

export function App() {
  return (
    <PrefsProvider>
      <Gate />
    </PrefsProvider>
  );
}

function Gate() {
  const [me, setMe] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    if (!token()) {
      setBooting(false);
      return;
    }
    api<{ user: User }>("/api/me")
      .then((data) => setMe(data.user))
      .catch(() => setMe(null))
      .finally(() => setBooting(false));
  }, []);

  if (booting) {
    return (
      <div className="boot">
        <Mark size={48} />
      </div>
    );
  }
  if (!me) return <AuthScreen onAuth={setMe} />;
  return (
    <SessionProvider me={me} onMe={setMe} onLogout={() => setMe(null)}>
      <Shell />
    </SessionProvider>
  );
}
