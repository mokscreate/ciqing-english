"use client";
import { useEffect, useState } from "react";
import { GRADES, type Grade } from "@/lib/grades";

export const FREQ_NAME: Record<Grade, string> = { 高: "高频", 中: "中频", 低: "低频", 专业: "专业词" };

// 顽固词按词频分档。新出现的顽固词由服务端自动补标,不需要核对。
export function FreqChips({ selected, onToggle }: { selected: Grade[]; onToggle: (g: Grade) => void }) {
  const [count, setCount] = useState<Partial<Record<Grade, number>> | null>(null);
  const [pending, setPending] = useState(0);
  useEffect(() => {
    fetch("/api/grades").then((r) => r.json()).then((d) => {
      if (!d.ok) return;
      const c: Partial<Record<Grade, number>> = {};
      for (const w of d.words as { g?: Grade }[]) if (w.g) c[w.g] = (c[w.g] ?? 0) + 1;
      setCount(c);
      setPending((d.words as { g?: Grade }[]).filter((w) => !w.g).length);
    }).catch(() => {});
  }, []);
  return (
    <>
      <div className="wrap" role="group" aria-label="顽固词词频">
        {GRADES.map((g) => {
          const on = selected.includes(g);
          return (
            <button key={g} className="chip fx" aria-pressed={on} onClick={() => onToggle(g)} style={{ background: on ? "var(--p)" : "var(--soft)", color: on ? "#fff" : "var(--ink)" }}>
              {FREQ_NAME[g]}
              {count && <span style={{ marginLeft: 8, fontWeight: 400, opacity: 0.7 }}>{count[g] ?? 0}</span>}
            </button>
          );
        })}
      </div>
      {!!pending && <div className="cap">还有 {pending} 个新顽固词正在自动标注,暂时算作中频。</div>}
    </>
  );
}
