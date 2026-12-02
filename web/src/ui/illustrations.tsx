import type { ReactNode } from "react";

function Frame({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <svg className={wide ? "illu illu-wide" : "illu"} viewBox="0 0 220 150" fill="none" aria-hidden="true">
      {children}
    </svg>
  );
}

const ink = {
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function EmptyChats() {
  return (
    <Frame>
      <rect x="36" y="28" width="92" height="68" rx="8" {...ink} />
      <path d="M108 28.6 128 48H108.6V28.6Z" className="cobalt" />
      <path d="M52 52h52M52 66h34" {...ink} />
      <rect x="118" y="78" width="62" height="40" rx="8" {...ink} />
      <path d="M132 94h34M132 106h20" {...ink} />
    </Frame>
  );
}

export function EmptyCalls() {
  return (
    <Frame>
      <rect x="28" y="36" width="70" height="78" rx="10" {...ink} />
      <rect x="112" y="36" width="70" height="78" rx="10" {...ink} />
      <circle cx="63" cy="68" r="12" {...ink} />
      <path d="M48 96c2-8 8-12 15-12s13 4 15 12" {...ink} />
      <path d="M134 62h26M134 74h18" className="cobalt" />
      <path d="M147 96h18" {...ink} />
    </Frame>
  );
}

export function EmptySearch() {
  return (
    <Frame>
      <rect x="34" y="34" width="104" height="72" rx="10" {...ink} />
      <circle cx="70" cy="66" r="14" {...ink} />
      <path d="m80 76 10 10" {...ink} />
      <path d="M108 58h22M108 74h16" className="cobalt" />
    </Frame>
  );
}

export function WelcomeArt() {
  return (
    <svg className="welcome-mark" viewBox="0 0 86 72" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M4 68V8h16l20 26V8h18v60H40L20 42v26H4z M44 10h10v10H44z"
      />
      <rect className="cobalt-fill" x="44" y="10" width="10" height="10" rx="2" />
    </svg>
  );
}
