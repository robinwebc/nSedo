import type { ReactNode } from "react";

/** Quiet line drawings. Ink stroke, one cobalt accent. Not a stock illustration pack. */
function Frame({ children }: { children: ReactNode }) {
  return (
    <svg className="illu" viewBox="0 0 160 120" fill="none" aria-hidden="true">
      {children}
    </svg>
  );
}

const stroke = {
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function EmptyChats() {
  return (
    <Frame>
      <rect x="28" y="26" width="72" height="52" rx="6" {...stroke} />
      <path d="M88 26.8 104 42H88.4V26.8Z" fill="none" stroke="#2457E6" strokeWidth="1.75" />
      <path d="M40 46h40M40 58h26" {...stroke} />
      <path d="M78 78h42c4 0 7 3 7 7v8H70v-8c0-4 3-7 8-7Z" {...stroke} />
    </Frame>
  );
}

export function EmptyCalls() {
  return (
    <Frame>
      <circle cx="58" cy="58" r="28" {...stroke} />
      <path d="M48 50.5c6-2 8 1 9 4 .4 1.2.2 2-.2 2.6l-1.2 1.2a16 16 0 0 0 8.2 8.2l1.2-1.2c.6-.4 1.4-.6 2.6-.2 3 1 6 3 4 9-1 2.4-3.2 3.2-6 2.6-12-2-22-12-24-24-.6-2.8.2-5 2.6-6Z" {...stroke} />
      <path d="M102 36v28M92 46h20" stroke="#2457E6" strokeWidth="1.75" strokeLinecap="round" />
    </Frame>
  );
}

export function EmptySearch() {
  return (
    <Frame>
      <circle cx="68" cy="54" r="22" {...stroke} />
      <path d="m84 70 18 18" {...stroke} />
      <path d="M60 54h16" stroke="#2457E6" strokeWidth="1.75" strokeLinecap="round" />
    </Frame>
  );
}

export function WelcomeArt() {
  return (
    <Frame>
      <path d="M34 86V36h18l22 28V36h18v50H74L52 58v28H34Z" fill="currentColor" />
      <rect x="108" y="28" width="14" height="14" rx="3" fill="#2457E6" />
    </Frame>
  );
}
