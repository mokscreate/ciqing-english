"use client";

import { useState } from "react";
import { saveRating } from "@/lib/rating";
import type { Word } from "@/lib/scene";

type Props = {
  item: Pick<Word, "word" | "meaning"> & Partial<Pick<Word, "tip" | "times">>;
  source: "review" | "lesson";
  sample?: boolean;
};

const choices = [
  ["认识", "var(--ok)", "var(--ok-soft)"],
  ["模糊", "var(--p)", "var(--p-soft)"],
  ["忘记", "var(--a-text)", "var(--a-soft)"],
];

export function RecallCard({ item, source, sample }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState("");
  const [note, setNote] = useState("");
  const [meaning, setMeaning] = useState(item.meaning);

  async function reveal() {
    setOpen(!open);
    if (open || meaning || busy) return;
    setNote("");
    setBusy(true);
    try {
      const response = await fetch("/api/lookup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word: item.word, sentence: item.word }),
      });
      const data = await response.json();
      if (data.ok) setMeaning(data.found.meaning);
      else setNote("查词失败");
    } catch {
      setNote("查词失败");
    } finally {
      setBusy(false);
    }
  }

  async function choose(label: string) {
    if (busy || rating) return;
    setBusy(true);
    const saved = sample || await saveRating(item.word, label, source);
    if (saved) {
      setRating(label);
      setNote("");
    } else setNote("评分未保存，请重试");
    setBusy(false);
  }

  return <div className={"recall-card " + source}>
    <button type="button" className="recall-front" aria-expanded={open} onClick={reveal}>
      <b>{item.word}</b>
      {open && <>
        <span>{meaning || (busy ? "正在查词…" : "暂无释义")}</span>
        {item.tip && <span className="sub">{item.tip}</span>}
        {!!item.times && <span className="cap">墨墨学习 {item.times} 次</span>}
      </>}
    </button>
    {open && <div className="recall-actions">
      {choices.map(([label, color, background]) => <button key={label} type="button"
        className="chip fx" disabled={busy || !!rating || !meaning} aria-pressed={rating === label}
        style={{ color, background }} onClick={() => choose(label)}>{label}</button>)}
      {note && <span className="cap" role="status">{note}</span>}
    </div>}
  </div>;
}
