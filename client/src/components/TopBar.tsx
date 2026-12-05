import { useState } from "react";
import type { ConnStatus, Peer } from "../lib/types";
import type { User } from "../lib/user";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

interface Props {
  code: string;
  name: string;
  setName(n: string): void;
  user: User;
  peers: Peer[];
  status: ConnStatus;
  aiOpen: boolean;
  onToggleAi(): void;
  onShare(): void;
  onExport(kind: "png" | "svg" | "json"): void;
  onLeave(): void;
}

const STATUS_TEXT: Record<ConnStatus, string> = {
  connected: "Live",
  connecting: "Connecting",
  offline: "Offline, edits will sync",
};

export function TopBar({ code, name, setName, user, peers, status, aiOpen, onToggleAi, onShare, onExport, onLeave }: Props) {
  const [exportOpen, setExportOpen] = useState(false);
  const shown = peers.slice(0, 4);
  const extra = peers.length - shown.length;
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="brand-mark" onClick={onLeave} title="Back to start" aria-label="Back to start">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="var(--accent)" />
            <path d="M9 22c3-9 6-12 8-9s3 5 6-4" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <input
          className="board-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Board name"
          maxLength={60}
          spellCheck={false}
        />
        <span className={`status status-${status}`} role="status">
          <i /> {STATUS_TEXT[status]}
        </span>
      </div>
      <div className="topbar-right">
        <div className="presence" aria-label={`${peers.length + 1} people on this board`}>
          {shown.map((p) => (
            <Avatar key={p.clientId} name={p.name} color={p.color} ring />
          ))}
          {extra > 0 && <span className="avatar avatar-more">+{extra}</span>}
          <Avatar name={`${user.name} (you)`} color={user.color} ring />
        </div>
        <span className="room-code" title="Room code">{code}</span>
        <div className="menu-wrap">
          <button className="btn btn-quiet" onClick={() => setExportOpen((v) => !v)} aria-expanded={exportOpen}>
            <Icon name="download" size={18} /> Export
          </button>
          {exportOpen && (
            <div className="menu" onMouseLeave={() => setExportOpen(false)}>
              {(["png", "svg", "json"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    setExportOpen(false);
                    onExport(k);
                  }}
                >
                  {k === "png" ? "PNG image" : k === "svg" ? "SVG vector" : "JSON data"}
                </button>
              ))}
            </div>
          )}
        </div>
        <button className="btn btn-quiet" onClick={onToggleAi} aria-pressed={aiOpen}>
          <Icon name="sparkle" size={18} /> AI cleanup
        </button>
        <button className="btn btn-primary" onClick={onShare}>
          <Icon name="share" size={18} /> Share
        </button>
      </div>
    </header>
  );
}
