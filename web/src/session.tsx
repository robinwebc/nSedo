import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";
import { api, apiBase, setToken, token } from "./api";
import { MeshSession, startRing, type SignalPayload } from "./call/mesh";
import { explainError } from "./i18n";
import { nativeNotify, prepareNativeCall } from "./native";
import { usePrefs } from "./prefs";
import type { CallRecord, CallSnapshot, Conversation, Message, User } from "./types";

export type LiveCall = CallSnapshot & { phase: "incoming" | "outgoing" | "active" };

type Session = {
  me: User;
  connected: boolean;
  conversations: Conversation[];
  activeId: string | null;
  active: Conversation | undefined;
  messages: Message[];
  hasMore: boolean;
  typingNames: string[];
  presence: Record<string, { online: boolean; lastSeenAt: string | null }>;
  contacts: User[];
  calls: CallRecord[];
  live: LiveCall | null;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  muted: boolean;
  cameraOn: boolean;
  speakerOn: boolean;
  toast: string | null;
  openConversation: (id: string) => Promise<void>;
  closeConversation: () => void;
  loadOlder: () => Promise<void>;
  sendText: (body: string) => Promise<void>;
  sendFile: (file: File) => Promise<void>;
  noteTyping: () => void;
  refreshContacts: () => Promise<void>;
  searchPeople: (query: string) => Promise<User[]>;
  addContact: (username: string) => Promise<void>;
  removeContact: (userId: string) => Promise<void>;
  startDirect: (userId: string) => Promise<void>;
  createGroup: (title: string, memberIds: string[]) => Promise<void>;
  renameGroup: (title: string) => Promise<void>;
  addMember: (userId: string) => Promise<void>;
  removeMember: (userId: string) => Promise<void>;
  promote: (userId: string) => Promise<void>;
  refreshCalls: () => Promise<void>;
  startCall: (kind: "voice" | "video", conversationId?: string) => Promise<void>;
  acceptCall: () => Promise<void>;
  declineCall: () => Promise<void>;
  hangup: () => void;
  toggleMute: () => void;
  toggleCamera: () => Promise<void>;
  switchCamera: () => Promise<void>;
  toggleSpeaker: () => Promise<void>;
  toggleShare: () => Promise<void>;
  sharing: boolean;
  saveProfile: (patch: {
    displayName?: string;
    username?: string;
    email?: string | null;
    phone?: string | null;
    phoneDiscoverability?: "everyone" | "nobody";
    currentPassword?: string;
  }) => Promise<void>;
  discoverPhones: (phones: string[]) => Promise<User[]>;
  saveAvatar: (file: File) => Promise<void>;
  logout: () => void;
};

const Ctx = createContext<Session | null>(null);

export function SessionProvider({
  me,
  onMe,
  onLogout,
  children,
}: {
  me: User;
  onMe: (user: User) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const { locale, t } = usePrefs();
  const [connected, setConnected] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [typing, setTyping] = useState<Record<string, number>>({});
  const [presence, setPresence] = useState<Record<string, { online: boolean; lastSeenAt: string | null }>>({});
  const [contacts, setContacts] = useState<User[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [live, setLive] = useState<LiveCall | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const sessionRef = useRef<MeshSession | null>(null);
  const activeRef = useRef<string | null>(null);
  const liveRef = useRef<LiveCall | null>(null);
  const meRef = useRef(me);
  const iceRef = useRef<RTCIceServer[]>([{ urls: "stun:stun.l.google.com:19302" }]);
  const ringRef = useRef<(() => void) | null>(null);
  const typingTimer = useRef<number | null>(null);
  const sharingRef = useRef(false);
  activeRef.current = activeId;
  liveRef.current = live;
  meRef.current = me;

  function flash(error: unknown) {
    setToast(explainError(locale, error));
    window.setTimeout(() => setToast(null), 3400);
  }

  function stopRing() {
    ringRef.current?.();
    ringRef.current = null;
  }

  function playRing() {
    if (ringRef.current) return;
    ringRef.current = startRing();
  }

  async function refreshConversations() {
    const data = await api<{ conversations: Conversation[] }>("/api/conversations");
    setConversations(data.conversations);
  }

  async function refreshContacts() {
    const data = await api<{ contacts: User[] }>("/api/contacts");
    setContacts(data.contacts);
  }

  async function refreshCalls() {
    const data = await api<{ calls: CallRecord[] }>("/api/calls");
    setCalls(data.calls);
  }

  function upsert(conversation: Conversation | null) {
    if (!conversation) return;
    setConversations((prev) => {
      const rest = prev.filter((item) => item.id !== conversation.id);
      return [conversation, ...rest].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  }

  function rememberMessage(message: Message) {
    if (message.conversationId !== activeRef.current) return;
    setMessages((prev) => {
      const index = prev.findIndex((item) => item.id === message.id);
      if (index === -1) return [...prev, message];
      const next = prev.slice();
      next[index] = message;
      return next;
    });
  }

  function ensureSession() {
    if (sessionRef.current) return sessionRef.current;
    const session = new MeshSession(iceRef.current, (targetUserId, payload) => {
      const call = liveRef.current;
      if (!call) return;
      socketRef.current?.emit("call:signal", { callId: call.id, targetUserId, payload });
    });
    session.onLocal(setLocalStream);
    session.onRemote((userId, stream) => {
      setRemoteStreams((prev) => {
        const next = { ...prev };
        if (stream) next[userId] = stream;
        else delete next[userId];
        return next;
      });
    });
    sessionRef.current = session;
    return session;
  }

  function clearCall() {
    stopRing();
    sessionRef.current?.hangup();
    sessionRef.current = null;
    setLive(null);
    setRemoteStreams({});
    setMuted(false);
    setCameraOn(false);
    sharingRef.current = false;
    setSharing(false);
  }

  useEffect(() => {
    void api<{ iceServers: RTCIceServer[] }>("/api/rtc")
      .then((data) => {
        if (data.iceServers?.length) iceRef.current = data.iceServers;
      })
      .catch(() => undefined);
    void refreshConversations().catch(flash);
    void refreshContacts().catch(() => undefined);
    void refreshCalls().catch(() => undefined);
    const socket = io(apiBase(), {
      auth: { token: token() },
      transports: ["websocket", "polling"],
      timeout: 60_000,
    });
    socketRef.current = socket;
    socket.on("connect", () => {
      setConnected(true);
      const id = activeRef.current;
      if (id) socket.emit("conversation:open", { conversationId: id });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("ready", (body: { onlineUserIds?: string[] }) => {
      const next: Record<string, { online: boolean; lastSeenAt: string | null }> = {};
      for (const id of body.onlineUserIds ?? []) next[id] = { online: true, lastSeenAt: null };
      setPresence(next);
    });
    socket.on("presence", (body: { userId: string; online: boolean; lastSeenAt: string | null }) => {
      setPresence((prev) => ({ ...prev, [body.userId]: { online: body.online, lastSeenAt: body.lastSeenAt } }));
    });
    socket.on("message:new", (message: Message) => {
      rememberMessage(message);
      void refreshConversations().catch(() => undefined);
      if (message.senderId && message.senderId !== meRef.current.id && message.kind !== "system") {
        const title = message.senderName || "nSedo";
        const body = message.kind === "image" ? t("photo") : message.kind === "file" ? message.attachmentName || t("file") : message.body || "";
        if (document.hidden) {
          void nativeNotify(title, body).then((sent) => {
            if (!sent && Notification.permission === "granted") new Notification(title, { body });
          });
        }
      }
    });
    socket.on("receipt", (body: { messageId: string; tick: Message["tick"] }) => {
      setMessages((prev) => prev.map((item) => (item.id === body.messageId ? { ...item, tick: body.tick } : item)));
    });
    socket.on("typing", (body: { conversationId: string; userId: string; active: boolean }) => {
      if (body.conversationId !== activeRef.current || body.userId === meRef.current.id) return;
      setTyping((prev) => {
        const next = { ...prev };
        if (body.active) next[body.userId] = Date.now();
        else delete next[body.userId];
        return next;
      });
    });
    socket.on("call:incoming", (call: CallSnapshot) => {
      if (liveRef.current?.id === call.id && liveRef.current.phase !== "incoming") return;
      playRing();
      setLive({ ...call, phase: "incoming" });
    });
    socket.on("call:state", (call: CallSnapshot) => {
      setLive((current) => {
        if (!current || current.id !== call.id) return current;
        if (current.phase === "incoming") return { ...call, phase: "incoming" };
        const someone = call.participants.some((person) => person.userId !== meRef.current.id && person.status === "joined");
        const phase = current.phase === "outgoing" && !someone ? "outgoing" : "active";
        if (phase === "active") stopRing();
        return { ...call, phase };
      });
    });
    socket.on("call:peer", (body: { userId: string; muted: boolean; camera: boolean; sharing?: boolean }) => {
      setLive((current) => {
        if (!current) return current;
        return {
          ...current,
          participants: current.participants.map((person) =>
            person.userId === body.userId
              ? { ...person, muted: body.muted, camera: body.camera, sharing: Boolean(body.sharing) }
              : person,
          ),
        };
      });
    });
    socket.on("call:signal", async (body: { fromUserId: string; payload: SignalPayload }) => {
      await sessionRef.current?.handleSignal(body.fromUserId, body.payload);
    });
    socket.on("call:ended", () => {
      clearCall();
      void refreshCalls().catch(() => undefined);
    });
    const sweep = window.setInterval(() => {
      setTyping((prev) => {
        const next: Record<string, number> = {};
        for (const [id, at] of Object.entries(prev)) if (Date.now() - at < 2500) next[id] = at;
        return next;
      });
    }, 800);
    return () => {
      window.clearInterval(sweep);
      socket.close();
      clearCall();
    };
    // The socket lives for the signed-in user. Refresh helpers close over the latest setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.id]);

  async function openConversation(id: string) {
    setActiveId(id);
    setMessages([]);
    setConversations((prev) => prev.map((item) => (item.id === id ? { ...item, unread: 0 } : item)));
    socketRef.current?.emit("conversation:open", { conversationId: id });
    try {
      const page = await api<{ messages: Message[]; hasMore: boolean }>(`/api/conversations/${id}/messages?limit=40`);
      if (activeRef.current !== id) return;
      setMessages(page.messages);
      setHasMore(page.hasMore);
      void refreshConversations().catch(() => undefined);
    } catch (error) {
      flash(error);
    }
  }

  function closeConversation() {
    if (activeId) socketRef.current?.emit("conversation:close", { conversationId: activeId });
    setActiveId(null);
    setMessages([]);
  }

  async function loadOlder() {
    const id = activeId;
    const oldest = messages[0];
    if (!id || !oldest || !hasMore) return;
    const page = await api<{ messages: Message[]; hasMore: boolean }>(
      `/api/conversations/${id}/messages?limit=40&before=${encodeURIComponent(oldest.createdAt)}&beforeId=${oldest.id}`,
    );
    if (activeRef.current !== id) return;
    setHasMore(page.hasMore);
    setMessages((prev) => {
      const seen = new Set(prev.map((item) => item.id));
      return [...page.messages.filter((item) => !seen.has(item.id)), ...prev];
    });
  }

  async function sendText(body: string) {
    if (!activeId) return;
    try {
      const data = await api<{ message: Message }>(`/api/conversations/${activeId}/messages`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      rememberMessage(data.message);
      socketRef.current?.emit("typing", { conversationId: activeId, active: false });
      void refreshConversations().catch(() => undefined);
    } catch (error) {
      flash(error);
      throw error;
    }
  }

  async function sendFile(file: File) {
    if (!activeId) return;
    try {
      const form = new FormData();
      form.set("file", file);
      const data = await api<{ message: Message }>(`/api/conversations/${activeId}/messages`, { method: "POST", body: form });
      rememberMessage(data.message);
      void refreshConversations().catch(() => undefined);
    } catch (error) {
      flash(error);
    }
  }

  function noteTyping() {
    if (!activeId) return;
    socketRef.current?.emit("typing", { conversationId: activeId, active: true });
    if (typingTimer.current) window.clearTimeout(typingTimer.current);
    const id = activeId;
    typingTimer.current = window.setTimeout(() => {
      socketRef.current?.emit("typing", { conversationId: id, active: false });
    }, 1600);
  }

  async function searchPeople(query: string) {
    const data = await api<{ users: User[] }>(`/api/users/search?q=${encodeURIComponent(query)}`);
    return data.users;
  }

  async function addContact(username: string) {
    await api("/api/contacts", { method: "POST", body: JSON.stringify({ username }) });
    await refreshContacts();
  }

  async function removeContact(userId: string) {
    await api(`/api/contacts/${userId}`, { method: "DELETE" });
    await refreshContacts();
  }

  async function startDirect(userId: string) {
    const data = await api<{ conversation: Conversation }>("/api/conversations/direct", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
    upsert(data.conversation);
    await openConversation(data.conversation.id);
  }

  async function createGroup(title: string, memberIds: string[]) {
    const data = await api<{ conversation: Conversation }>("/api/conversations/group", {
      method: "POST",
      body: JSON.stringify({ title, memberIds }),
    });
    upsert(data.conversation);
    await openConversation(data.conversation.id);
  }

  async function renameGroup(title: string) {
    if (!activeId) return;
    const data = await api<{ conversation: Conversation }>(`/api/conversations/${activeId}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    });
    upsert(data.conversation);
  }

  async function addMember(userId: string) {
    if (!activeId) return;
    const data = await api<{ conversation: Conversation }>(`/api/conversations/${activeId}/members`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
    upsert(data.conversation);
  }

  async function removeMember(userId: string) {
    if (!activeId) return;
    const data = await api<{ conversation: Conversation | null }>(`/api/conversations/${activeId}/members/${userId}`, {
      method: "DELETE",
    });
    if (!data.conversation || userId === me.id) {
      setConversations((prev) => prev.filter((item) => item.id !== activeId));
      closeConversation();
      return;
    }
    upsert(data.conversation);
  }

  async function promote(userId: string) {
    if (!activeId) return;
    const data = await api<{ conversation: Conversation }>(`/api/conversations/${activeId}/admins`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
    upsert(data.conversation);
  }

  async function offerAll(call: CallSnapshot) {
    const session = sessionRef.current;
    if (!session || !call.offerTo?.length) return;
    for (const id of call.offerTo) await session.offer(id);
  }

  async function startCall(kind: "voice" | "video", conversationId?: string) {
    const id = conversationId || activeId;
    if (!id) return;
    try {
      await prepareNativeCall();
      const session = ensureSession();
      await session.open(kind);
      setCameraOn(kind === "video");
      setMuted(false);
      const response = await ack<{ call: CallSnapshot }>("call:start", { conversationId: id, kind });
      const someone = response.call.participants.some((person) => person.userId !== me.id && person.status === "joined");
      const phase = response.call.offerTo?.length || someone ? "active" : "outgoing";
      const next = { ...response.call, phase } as LiveCall;
      liveRef.current = next;
      setLive(next);
      if (phase === "outgoing") playRing();
      await offerAll(response.call);
    } catch (error) {
      clearCall();
      flash(error);
    }
  }

  async function acceptCall() {
    const call = liveRef.current;
    if (!call) return;
    try {
      stopRing();
      await prepareNativeCall();
      const session = ensureSession();
      await session.open(call.kind);
      setCameraOn(call.kind === "video");
      const response = await ack<{ call: CallSnapshot }>("call:respond", { callId: call.id, accept: true });
      const next = { ...response.call, phase: "active" as const };
      liveRef.current = next;
      setLive(next);
      setActiveId(response.call.conversationId);
      await offerAll(response.call);
    } catch (error) {
      clearCall();
      flash(error);
    }
  }

  async function declineCall() {
    const call = liveRef.current;
    if (!call) return;
    try {
      await ack("call:respond", { callId: call.id, accept: false });
    } catch {
      /* The banner still closes. */
    }
    clearCall();
    void refreshCalls().catch(() => undefined);
  }

  function hangup() {
    const call = liveRef.current;
    if (call) socketRef.current?.emit("call:leave", { callId: call.id });
    clearCall();
    void refreshCalls().catch(() => undefined);
  }

  function publishState(nextMuted: boolean, nextCamera: boolean, nextSharing = sharingRef.current) {
    const call = liveRef.current;
    if (!call) return;
    socketRef.current?.emit("call:state", { callId: call.id, muted: nextMuted, camera: nextCamera, sharing: nextSharing });
  }

  async function toggleShare() {
    const session = sessionRef.current;
    if (!session) return;
    try {
      if (sharingRef.current) {
        await session.restoreCamera();
        sharingRef.current = false;
        setSharing(false);
        publishState(muted, cameraOn, false);
        return;
      }
      await session.shareDisplay();
      sharingRef.current = true;
      setSharing(true);
      setCameraOn(true);
      publishState(muted, true, true);
    } catch (error) {
      sharingRef.current = false;
      setSharing(false);
      flash(error);
    }
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    sessionRef.current?.setMuted(next);
    publishState(next, cameraOn);
  }

  async function toggleCamera() {
    const next = !cameraOn;
    await sessionRef.current?.setCamera(next);
    setCameraOn(next);
    publishState(muted, next);
  }

  async function switchCamera() {
    await sessionRef.current?.switchCamera();
    setCameraOn(true);
    publishState(muted, true);
  }

  async function toggleSpeaker() {
    const next = !speakerOn;
    setSpeakerOn(next);
    await sessionRef.current?.setSpeaker(next);
  }

  async function saveProfile(patch: {
    displayName?: string;
    username?: string;
    email?: string | null;
    phone?: string | null;
    phoneDiscoverability?: "everyone" | "nobody";
    currentPassword?: string;
  }) {
    const data = await api<{ user: User; token?: string }>("/api/me", { method: "PATCH", body: JSON.stringify(patch) });
    if (data.token) setToken(data.token);
    onMe(data.user);
    void refreshConversations().catch(() => undefined);
  }

  async function discoverPhones(phones: string[]) {
    const data = await api<{ users: User[] }>("/api/users/discover", {
      method: "POST",
      body: JSON.stringify({ phones }),
    });
    return data.users;
  }

  async function saveAvatar(file: File) {
    const form = new FormData();
    form.set("file", file);
    const data = await api<{ user: User }>("/api/me/avatar", { method: "POST", body: form });
    onMe(data.user);
  }

  function ack<T>(event: string, payload: unknown) {
    const socket = socketRef.current;
    if (!socket) return Promise.reject(new Error("offline"));
    return new Promise<T>((resolve, reject) => {
      socket.timeout(20_000).emit(event, payload, (error: Error | null, body: T & { ok?: boolean; error?: string; code?: string }) => {
        if (error) reject(error);
        else if (body && body.ok === false) reject(Object.assign(new Error(body.error || "failed"), { code: body.code }));
        else resolve(body);
      });
    });
  }

  const active = conversations.find((item) => item.id === activeId);
  const typingNames = Object.keys(typing)
    .map((id) => active?.members.find((member) => member.id === id)?.displayName)
    .filter((name): name is string => Boolean(name));

  const value: Session = {
    me,
    connected,
    conversations,
    activeId,
    active,
    messages,
    hasMore,
    typingNames,
    presence,
    contacts,
    calls,
    live,
    localStream,
    remoteStreams,
    muted,
    cameraOn,
    speakerOn,
    toast,
    openConversation,
    closeConversation,
    loadOlder,
    sendText,
    sendFile,
    noteTyping,
    refreshContacts,
    searchPeople,
    addContact,
    removeContact,
    startDirect,
    createGroup,
    renameGroup,
    addMember,
    removeMember,
    promote,
    refreshCalls,
    startCall,
    acceptCall,
    declineCall,
    hangup,
    toggleMute,
    toggleCamera,
    switchCamera,
    toggleSpeaker,
    toggleShare,
    sharing,
    saveProfile,
    discoverPhones,
    saveAvatar,
    logout: onLogout,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const value = useContext(Ctx);
  if (!value) throw new Error("Session missing");
  return value;
}
