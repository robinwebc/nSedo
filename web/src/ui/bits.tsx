import type { ReactNode } from "react";
import { initials, tone } from "../format";
import { Icon } from "../icons";

export function Avatar({
  id,
  name,
  url,
  size = 48,
  online,
}: {
  id: string;
  name: string;
  url?: string | null;
  size?: number;
  online?: boolean;
}) {
  return (
    <span className={`avatar ${tone(id)}`} style={{ width: `calc(var(--icon) * ${size / 22})`, height: `calc(var(--icon) * ${size / 22})` }}>
      {url ? <img src={url} alt="" /> : initials(name)}
      {online ? <i className="presence" /> : null}
    </span>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="overlay" role="presentation" onMouseDown={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={title}>
            <Icon name="close" size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
