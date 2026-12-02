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
  | "emoji"
  | "screen";

/**
 * nSedo icon family. 24px grid, 1.75 stroke, round joins.
 * Forms share a cut-corner sheet, not a stock speech bubble or a feather set.
 */
const paths: Record<IconName, ReactNode> = {
  chat: (
    <>
      <path d="M5 6.2h9.2L18.2 10v8.2c0 .9-.7 1.6-1.6 1.6H5c-.9 0-1.6-.7-1.6-1.6V7.8c0-.9.7-1.6 1.6-1.6Z" />
      <path className="accent" d="M14.2 6.4V10h3.6" />
      <path d="M7 12.2h7.2M7 15.2h4.4" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8.2" r="2.15" />
      <path d="M4.8 17.8c.6-2.5 2.3-3.7 4.2-3.7s3.6 1.2 4.2 3.7" />
      <circle cx="16.1" cy="9.1" r="1.7" />
      <path d="M13.4 15.1c.55-.4 1.3-.7 2.2-.7 1.4 0 2.6.75 3.2 2.4" />
    </>
  ),
  phone: (
    <>
      <path d="M8 5h2.2c.5 0 .9.4.8 1l-.4 2.2a1 1 0 0 1-.7.7l-1 .3a8.6 8.6 0 0 0 4.9 4.9l.3-1a1 1 0 0 1 .7-.7l2.2-.4c.6-.1 1 .3 1 .8V14.6A1.8 1.8 0 0 1 16.2 16.4 12.4 12.4 0 0 1 6.6 6.8 1.8 1.8 0 0 1 8 5Z" />
    </>
  ),
  video: (
    <>
      <rect x="3.2" y="7" width="11.4" height="10" rx="2" />
      <path d="M14.6 10.1 20.4 7.6v8.8l-5.8-2.5v-3.8Z" />
    </>
  ),
  settings: (
    <>
      <path d="M4 8h9.2" />
      <path d="M16.4 8H20" />
      <circle cx="14.8" cy="8" r="1.7" />
      <path d="M4 16h4.4" />
      <path d="M11.2 16H20" />
      <circle cx="9.4" cy="16" r="1.7" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="5.1" />
      <path d="m14.8 14.8 4.2 4.2" />
    </>
  ),
  send: (
    <>
      <path d="M4.5 12h11" />
      <path d="M11.4 7.2 17.6 12l-6.2 4.8" />
    </>
  ),
  attach: <path d="M8.6 12.7 13.6 7.7a2.5 2.5 0 0 1 3.5 3.5l-6.4 6.4a3.5 3.5 0 0 1-5-5l6-6" />,
  image: (
    <>
      <rect x="4" y="5.2" width="16" height="13.6" rx="2" />
      <path d="m4.6 15.2 4.2-4 2.8 2.7 2.2-2 5.4 4.2" />
      <circle cx="9" cy="9" r="1" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3.6" width="6" height="9.6" rx="3" />
      <path d="M6.8 11a5.2 5.2 0 0 0 10.4 0" />
      <path d="M12 16.2V20" />
      <path d="M9.2 20h5.6" />
    </>
  ),
  micOff: (
    <>
      <path d="M9.4 9.2V13a2.6 2.6 0 0 0 4.2 2" />
      <path d="M15 11V6.6a3 3 0 0 0-5.1-2.1" />
      <path d="M6.8 11a5.2 5.2 0 0 0 8 4.4" />
      <path d="M12 16.2V20M9.2 20h5.6" />
      <path d="M5 5.2 19 18.6" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.6h3.2l1.3-2h7l1.3 2H20v9H4v-9Z" />
      <circle cx="12" cy="13" r="2.5" />
    </>
  ),
  cameraOff: (
    <>
      <path d="M8.4 6.6h6l1.3 2H20v7" />
      <path d="M16.2 16.6H4V8.6h2.4" />
      <path d="M10.2 12.4a2.3 2.3 0 0 0 3 2.1" />
      <path d="M5 5.2 19 18.6" />
    </>
  ),
  switch: (
    <>
      <path d="M7.4 8.4A5.1 5.1 0 0 1 16.4 10" />
      <path d="M16.6 15.6A5.1 5.1 0 0 1 7.6 14" />
      <path d="M16.2 6.6v3.2h-3.2" />
      <path d="M7.8 17.4v-3.2h3.2" />
    </>
  ),
  speaker: (
    <>
      <path d="M4.4 10h3.2L12 6.4v11.2L7.6 14H4.4v-4Z" />
      <path d="M15 9.4a3 3 0 0 1 0 5.2" />
      <path d="M16.7 7.2a5.6 5.6 0 0 1 0 9.6" />
    </>
  ),
  speakerOff: (
    <>
      <path d="M4.4 10h3.2L12 6.4v11.2L7.6 14H4.4v-4Z" />
      <path d="M16 9.6 20 14.4M20 9.6 16 14.4" />
    </>
  ),
  check: <path d="M5 12.6 9.2 16.6 19 7.4" />,
  checks: (
    <>
      <path d="M2.8 12.7 6.6 16.3 14.6 8.4" />
      <path d="M8.8 12.7 12.4 16.3 20.4 8.4" />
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
      <path d="M14.6 6.4 8.6 12l6 5.6" />
      <path d="M9.2 12H19" />
    </>
  ),
  more: (
    <>
      <circle cx="12" cy="6.2" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="17.8" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  close: (
    <>
      <path d="m7 7 10 10" />
      <path d="M17 7 7 17" />
    </>
  ),
  moon: <path d="M15.4 4.8A6.8 6.8 0 1 0 19 15.8 5.2 5.2 0 0 1 15.4 4.8Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M12 3.8v1.8M12 18.4v1.8M4.6 12H2.8M21.2 12h-1.8M6.2 6.2l1.3 1.3M16.5 16.5l1.3 1.3M17.8 6.2l-1.3 1.3M7.5 16.5 6.2 17.8" />
    </>
  ),
  logout: (
    <>
      <path d="M9.2 7.2V6A1.6 1.6 0 0 1 10.8 4.4h6.4A1.6 1.6 0 0 1 18.8 6v12a1.6 1.6 0 0 1-1.6 1.6h-6.4A1.6 1.6 0 0 1 9.2 18v-1.2" />
      <path d="M4.2 12h9" />
      <path d="m10.4 8.8 3.2 3.2-3.2 3.2" />
    </>
  ),
  file: (
    <>
      <path d="M7.2 4.6h5.4l3.6 3.6V19c0 .9-.7 1.6-1.6 1.6H7.2A1.6 1.6 0 0 1 5.6 19V6.2c0-.9.7-1.6 1.6-1.6Z" />
      <path d="M12.4 4.8v3.6h3.6" />
    </>
  ),
  download: (
    <>
      <path d="M12 4.4v10" />
      <path d="m8.3 11.2 3.7 3.7 3.7-3.7" />
      <path d="M5.4 19.2h13.2" />
    </>
  ),
  end: <path d="M5.2 14.8c2.2-1.1 3.6-.4 4.2.6.4.6.3 1.3-.2 1.8l-.7.6a11 11 0 0 0 6.8 0l.7-.6c.5-.5.6-1.2-.2-1.8.6-1 2-1.7 4.2-.6 1.1.5 1.5 1.5.9 2.5a2.6 2.6 0 0 1-2.5 1.4c-5.6.4-10.2-4.2-9.8-9.8a2.6 2.6 0 0 1 2.5-2.5c1-.6 2-.2 2.5.9" />,
  leave: (
    <>
      <path d="m14 7.4 4.4 4.6L14 16.6" />
      <path d="M18 12H8.8" />
      <path d="M6 5.6v12.8" />
    </>
  ),
  diamond: <path d="m12 4.6 6.8 7.4L12 19.4 5.2 12 12 4.6Z" />,
  bell: (
    <>
      <path d="M6.5 16.4h11l-1-1.5V10.2a4.5 4.5 0 0 0-9 0v4.7l-1 1.5Z" />
      <path d="M10 16.6a2 2 0 0 0 4 0" />
    </>
  ),
  language: (
    <>
      <circle cx="12" cy="12" r="7.1" />
      <path d="M5 12h14" />
      <path d="M12 4.9c1.9 2 2.8 4.4 2.8 7.1s-.9 5.1-2.8 7.1c-1.9-2-2.8-4.4-2.8-7.1s.9-5.1 2.8-7.1Z" />
    </>
  ),
  link: (
    <>
      <path d="M10.2 13.6 8.8 15a2.8 2.8 0 0 1-4-4l1.6-1.6" />
      <path d="m13.8 10.4 1.4-1.4a2.8 2.8 0 0 1 4 4L17.6 14.6" />
      <path d="m9.6 14.4 4.8-4.8" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="9" r="2.5" />
      <path d="M6.4 18.4c.8-2.5 2.7-3.8 5.6-3.8s4.8 1.3 5.6 3.8" />
    </>
  ),
  trash: (
    <>
      <path d="M5.4 7.6h13.2" />
      <path d="M9.2 7.5V5.8h5.6v1.7" />
      <path d="m7.4 7.6.8 10.6h7.6l.8-10.6" />
    </>
  ),
  emoji: (
    <>
      <circle cx="12" cy="12" r="7.15" />
      <path d="M8.7 10.2h.01M15.3 10.2h.01" />
      <path className="accent" d="M8.8 14.1c.9 1.2 2 1.8 3.2 1.8s2.3-.6 3.2-1.8" />
    </>
  ),
  screen: (
    <>
      <rect x="3.4" y="4.8" width="17.2" height="11.2" rx="2" />
      <path d="M8 19.4h8M12 16v3.4" />
      <path className="accent" d="M8.2 10.4h7.6" />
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
      className={`ico ico-${name}`}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

/** Wordmark mark: an n with a cobalt fold cut into the right stem. */
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M5 26V7.5h6.8l8.4 11.2V7.5H27V26h-6.8L11.8 14.8V26H5z M22.2 8h3.6v3.6h-3.6z"
      />
      <rect x="22.2" y="8" width="3.6" height="3.6" fill="var(--cobalt)" />
    </svg>
  );
}
