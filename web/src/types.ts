export type User = {
  id: string;
  publicId?: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  lastSeenAt: string | null;
  createdAt?: string;
  email?: string | null;
  phone?: string | null;
  phoneDiscoverability?: "everyone" | "nobody";
};

export type Member = User & { role: "admin" | "member" };

export type Message = {
  id: string;
  conversationId: string;
  senderId: string | null;
  senderName: string | null;
  senderUsername: string | null;
  kind: "text" | "image" | "file" | "system";
  body: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  attachmentMime: string | null;
  attachmentSize: number | null;
  createdAt: string;
  tick: "sent" | "delivered" | "read" | null;
};

export type Conversation = {
  id: string;
  type: "direct" | "group";
  title: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  unread: number;
  members: Member[];
  lastMessage: {
    id: string;
    kind: Message["kind"];
    body: string | null;
    senderId: string | null;
    attachmentName: string | null;
    createdAt: string;
  } | null;
};

export type CallParticipant = {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  status: "invited" | "joined" | "declined" | "left" | "missed";
  muted?: boolean;
  camera?: boolean;
  sharing?: boolean;
};

export type CallSnapshot = {
  id: string;
  conversationId: string;
  kind: "voice" | "video";
  status: string;
  initiatorId: string;
  participants: CallParticipant[];
  offerTo?: string[];
};

export type CallRecord = {
  id: string;
  conversationId: string;
  initiatorId: string;
  kind: "voice" | "video";
  status: string;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  participants: {
    userId: string;
    displayName: string;
    username: string;
    avatarUrl: string | null;
    status: string;
  }[];
};
