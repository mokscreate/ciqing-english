"use client";
import { useState } from "react";
import { DifficultyFields } from "@/components/Fields";
import type { Settings } from "@/lib/settings";
import type { Save } from "@/lib/useSettings";

// 语境页上的「我的难度」,改动后自动保存。
export function Level({ s, save, note }: { s: Settings; save: Save; note: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card rise">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h2 className="t">我的难度</h2>
          <div className="cap">{s.age} · {s.level}{s.likes ? " · " + s.likes : ""}</div>
        </div>
        <button className="solid btn" aria-expanded={open} onClick={() => setOpen(!open)} style={{ flexShrink: 0 }}>{open ? "收起" : "修改"}</button>
      </div>
      {open && <DifficultyFields s={s} save={save} />}
      <div className="cap" role="status">{note}</div>
    </section>
  );
}
