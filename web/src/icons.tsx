import type { ReactNode } from "react";

export type IconName =
  | "chat"
  | "people"
  | "phone"
  | "video"
  | "settings"
  | "search"
  | "send"
  | "attach"
  | "image"
  | "mic"
  | "micOff"
  | "camera"
  | "cameraOff"
  | "switch"
  | "speaker"
  | "speakerOff"
  | "check"
  | "checks"
  | "plus"
  | "back"
  | "more"
  | "close"
  | "moon"
  | "sun"
  | "logout"
  | "file"
  | "download"
  | "end"
  | "leave"
  | "diamond"
  | "bell"
  | "language"
  | "link"
  | "user"
  | "trash"
  | "emoji";

const paths: Record<IconName, ReactNode> = {
  chat: (
    <>
      <path d="M6.2 5.4h8.1L18.6 9.7V18a1.6 1.6 0 0 1-1.6 1.6H6.2A1.6 1.6 0 0 1 4.6 18V7a1.6 1.6 0 0 1 1.6-1.6Z" />
      <path d="M14.1 5.6v3.9h3.9" />
      <path d="M7.6 12.2h6.2" />
      <path d="M7.6 15.2h4" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8.4" r="2.15" />
      <circle cx="15.8" cy="9.1" r="1.7" />
      <path d="M4.7 18.3c.55-2.45 2.35-3.7 4.3-3.7s3.75 1.25 4.3 3.7" />
      <path d="M13.3 15.2c.65-.45 1.5-.75 2.45-.75 1.45 0 2.7.8 3.3 2.5" />
    </>
  ),
  phone: (
    <>
      <path d="M8.1 4.7h1.7c.5 0 .9.35.95.85l.4 2.35a1 1 0 0 1-.55.95l-1.15.5a8.4 8.4 0 0 0 4.2 4.2l.5-1.15a1 1 0 0 1 .95-.55l2.35.4c.5.08.85.5.85.98V14.6a1.9 1.9 0 0 1-2.05 1.9A12.2 12.2 0 0 1 6.5 7.75 1.9 1.9 0 0 1 8.1 4.7Z" />
    </>
  ),
  video: (
    <>
      <rect x="3.4" y="7" width="11.2" height="10" rx="2" />
      <path d="M14.6 10.2 20.2 7.7v8.6l-5.6-2.5v-3.6Z" />
    </>
  ),
  settings: (
    <>
      <path d="M4 8h9.5" />
      <path d="M16.2 8H20" />
      <circle cx="14.6" cy="8" r="1.7" />
      <path d="M4 16h4.2" />
      <path d="M10.8 16H20" />
      <circle cx="9.2" cy="16" r="1.7" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="5.25" />
      <path d="m15.1 15.1 3.7 3.7" />
    </>
  ),
  send: (
    <>
      <path d="M4.2 12h11.2" />
      <path d="M11.2 7.1 17.6 12l-6.4 4.9" />
    </>
  ),
  attach: <path d="M8.4 12.8 13.5 7.7a2.55 2.55 0 0 1 3.6 3.6l-6.5 6.5a3.55 3.55 0 0 1-5-5l6.1-6.1" />,
  image: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="m4.4 15.4 4.4-4.3 3 2.9 2.2-2.1L19.6 16" />
      <circle cx="9" cy="9" r="1.05" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3.6" width="6" height="10" rx="3" />
      <path d="M6.6 11.2a5.4 5.4 0 0 0 10.8 0" />
      <path d="M12 16.6V20" />
      <path d="M9.2 20h5.6" />
    </>
  ),
  micOff: (
    <>
      <path d="M9.2 9.1V13a2.8 2.8 0 0 0 4.5 2.2" />
      <path d="M15 11.2V6.6a3 3 0 0 0-5.2-2" />
      <path d="M6.6 11.2a5.4 5.4 0 0 0 8.2 4.6" />
      <path d="M12 16.6V20" />
      <path d="M9.2 20h5.6" />
      <path d="M5 5.4 19 18.6" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.6h3.1l1.3-2h7.2l1.3 2H20v9.1H4V8.6Z" />
      <circle cx="12" cy="13" r="2.55" />
    </>
  ),
  cameraOff: (
    <>
      <path d="M8.2 6.6h6.2l1.3 2H20v7.2" />
      <path d="M16.4 16.8H4V8.6h2.2" />
      <path d="M10 12.2a2.4 2.4 0 0 0 3.2 2.3" />
      <path d="M5 5.4 19 18.6" />
    </>
  ),
  switch: (
    <>
      <path d="M7.2 8.2A5.2 5.2 0 0 1 16.6 10" />
      <path d="M16.8 15.8A5.2 5.2 0 0 1 7.4 14" />
      <path d="M16.2 6.4v3.4h-3.4" />
      <path d="M7.8 17.6v-3.4h3.4" />
    </>
  ),
  speaker: (
    <>
      <path d="M4.4 10h3.1L12 6.4v11.2L7.5 14H4.4v-4Z" />
      <path d="M15 9.3a3.1 3.1 0 0 1 0 5.4" />
      <path d="M16.7 7.1a5.8 5.8 0 0 1 0 9.8" />
    </>
  ),
  speakerOff: (
    <>
      <path d="M4.4 10h3.1L12 6.4v11.2L7.5 14H4.4v-4Z" />
      <path d="M16 9.5 20 14.5" />
      <path d="M20 9.5 16 14.5" />
    </>
  ),
  check: <path d="M5 12.6 9.1 16.6 19 7.2" />,
  checks: (
    <>
      <path d="M2.8 12.7 6.6 16.3 14.8 8.2" />
      <path d="M8.6 12.7 12.3 16.3 20.6 8.2" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5.2v13.6" />
      <path d="M5.2 12h13.6" />
    </>
  ),
  back: (
    <>
      <path d="M14.8 6.2 8.4 12l6.4 5.8" />
      <path d="M9 12h10" />
    </>
  ),
  more: (
    <>
      <circle cx="12" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="18" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  close: (
    <>
      <path d="m7 7 10 10" />
      <path d="M17 7 7 17" />
    </>
  ),
  moon: <path d="M15.6 4.7A6.9 6.9 0 1 0 19.2 16 5.3 5.3 0 0 1 15.6 4.7Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="3.15" />
      <path d="M12 3.6v1.9M12 18.5v1.9M4.4 12H2.6M21.4 12h-1.8M6.1 6.1l1.3 1.3M16.6 16.6l1.3 1.3M17.9 6.1l-1.3 1.3M7.4 16.6 6.1 17.9" />
    </>
  ),
  logout: (
    <>
      <path d="M9.2 7.1V5.9A1.7 1.7 0 0 1 10.9 4.2h6.3A1.7 1.7 0 0 1 18.9 5.9v12.2a1.7 1.7 0 0 1-1.7 1.7h-6.3a1.7 1.7 0 0 1-1.7-1.7v-1.2" />
      <path d="M4 12h9.2" />
      <path d="m10.4 8.7 3.3 3.3-3.3 3.3" />
    </>
  ),
  file: (
    <>
      <path d="M7.2 4.4h5.6l3.8 3.8V19a1.5 1.5 0 0 1-1.5 1.5H7.2A1.5 1.5 0 0 1 5.7 19V5.9a1.5 1.5 0 0 1 1.5-1.5Z" />
      <path d="M12.6 4.6v3.7h3.7" />
    </>
  ),
  download: (
    <>
      <path d="M12 4.4v10.2" />
      <path d="m8.2 11.2 3.8 3.8 3.8-3.8" />
      <path d="M5.4 19.2h13.2" />
    </>
  ),
  end: <path d="M5.2 15.4c1.8-1 3.2-.5 4 .4.5.6.4 1.2-.1 1.7l-.5.5a11.6 11.6 0 0 0 6.8 0l.5-.5c.5-.5.6-1.1-.1-1.7.8-.9 2.2-1.4 4-.4 1 .5 1.4 1.4.8 2.3a2.7 2.7 0 0 1-2.4 1.4C12.4 19.6 7 15.2 6.4 9.4A2.7 2.7 0 0 1 8.8 7c.9-.5 1.8-.1 2.3.8" />,
  leave: (
    <>
      <path d="m14 7.4 4.4 4.6L14 16.6" />
      <path d="M18 12H8.6" />
      <path d="M6 5.4v13.2" />
    </>
  ),
  diamond: <path d="m12 4.4 7 7.6-7 7.6-7-7.6 7-7.6Z" />,
  bell: (
    <>
      <path d="M6.4 16.4h11.2l-1.05-1.55V10a4.55 4.55 0 0 0-9.1 0v4.85L6.4 16.4Z" />
      <path d="M10 16.6a2 2 0 0 0 4 0" />
    </>
  ),
  language: (
    <>
      <circle cx="12" cy="12" r="7.15" />
      <path d="M4.9 12h14.2" />
      <path d="M12 4.9c1.9 2 2.9 4.4 2.9 7.1s-1 5.1-2.9 7.1c-1.9-2-2.9-4.4-2.9-7.1s1-5.1 2.9-7.1Z" />
    </>
  ),
  link: (
    <>
      <path d="M10.2 13.6 8.7 15.1a2.9 2.9 0 0 1-4.1-4.1L6.2 9.4" />
      <path d="m13.8 10.4 1.5-1.5a2.9 2.9 0 0 1 4.1 4.1L17.8 14.6" />
      <path d="m9.6 14.4 4.8-4.8" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="9" r="2.55" />
      <path d="M6.3 18.4c.8-2.55 2.7-3.9 5.7-3.9s4.9 1.35 5.7 3.9" />
    </>
  ),
  trash: (
    <>
      <path d="M5.4 7.6h13.2" />
      <path d="M9.1 7.5V5.8h5.8v1.7" />
      <path d="m7.3 7.6.8 10.6h7.8l.8-10.6" />
    </>
  ),
  emoji: (
    <>
      <circle cx="12" cy="12" r="7.2" />
      <path d="M8.6 10.2h.2M15.2 10.2h.2" />
      <path d="M8.8 14.2c.9 1.3 2 1.9 3.2 1.9s2.3-.6 3.2-1.9" />
    </>
  ),
};

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path fill="currentColor" d="M4 26V8h6.6l8.8 11.8V8H26v18h-6.6L10.6 14.2V26H4Z" />
    </svg>
  );
}
