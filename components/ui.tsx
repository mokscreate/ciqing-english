"use client";
import type { ReactNode } from "react";
import { Icon } from "./icons";

export function Seg<T extends string>({ options, value, onChange, label, small }: { options: readonly T[]; value: T; onChange: (v: T) => void; label: string; small?: boolean }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o}
          className="fx"
          onClick={() => onChange(o)}
          style={{ background: value === o ? "var(--p)" : "transparent", color: value === o ? "#fff" : "var(--ink)", ...(small ? { minHeight: 36, padding: "0 14px" } : {}) }}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div className="row" style={{ justifyContent: "space-between" }}>
      <span>{label}</span>
      <button className="sw" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} style={{ background: on ? "var(--p)" : "#C9C7D1" }}>
        <span style={{ left: on ? 22 : 2 }} />
      </button>
    </div>
  );
}

// 手机从底部升起,电脑居中弹出,内容与关闭方式一致。
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function CloseBtn({ onClick }: { onClick: () => void }) {
  return (
    <button className="solid round" onClick={onClick} aria-label="关闭">
      <Icon name="close" size={20} sw={2.4} />
    </button>
  );
}

export function Pill({ children, bg, color }: { children: ReactNode; bg: string; color?: string }) {
  return (
    <span className="pill" style={{ background: bg, color }}>
      {children}
    </span>
  );
}
