"use client";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { logActivity } from "@/lib/activity";
import { saveRating } from "@/lib/rating";
import type { Question, Retell } from "@/lib/scene";
import { listen } from "@/lib/voice";

const card = { padding: 20, borderRadius: 24, background: "#fff", display: "flex", flexDirection: "column" as const, gap: 14, boxShadow: "0 1px 3px rgba(0,0,0,.05)" };
const post = (body: object) => fetch("/api/reading", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ ok: false, reason: "请求失败。" }));

// 读完之后:先答理解题确认读懂,再合上正文复述,逼自己开口。
export function Reading({ id, words, hidden, onHide }: { id: string; words: string[]; hidden: boolean; onHide: (v: boolean) => void }) {
  const [qs, setQs] = useState<Question[] | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [text, setText] = useState("");
  const [r, setR] = useState<Retell | null>(null);

  const ask = async () => {
    setBusy("quiz");
    setNote("");
    const d = await post({ id, action: "quiz" });
    if (d.ok) setQs(d.questions); else setNote(d.reason);
    setBusy("");
  };
  const choose = (i: number, k: number) => {
    if (!qs || picked[i] !== undefined) return;
    const next = [...picked];
    next[i] = k;
    setPicked(next);
    if (qs.every((_, n) => next[n] !== undefined)) post({ id, action: "score", right: qs.filter((q, n) => q.answer === next[n]).length, total: qs.length });
  };
  const check = async () => {
    setBusy("retell");
    setNote("");
    const d = await post({ id, action: "retell", answer: text });
    if (d.ok) {
      setR(d.result);
      onHide(false);
      logActivity("retell", id, d.result.used);
      // 遮住正文说出来的才算记住;看着原文写的只记模糊。
      (d.result.used as string[]).forEach((w) => saveRating(w, hidden ? "认识" : "模糊", "retell"));
    } else setNote(d.reason);
    setBusy("");
  };
  const done = !!qs && qs.every((_, n) => picked[n] !== undefined);

  return (
    <>
      <div style={card}>
        <h2 className="t">读懂了吗</h2>
        {!qs && <button className="solid btn" disabled={!!busy} onClick={ask} style={{ alignSelf: "flex-start" }}>{busy === "quiz" ? "出题中……" : "做 4 道理解题"}</button>}
        {qs?.map((q, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontWeight: 600 }}>{i + 1}. {q.q}</div>
            {q.options.map((o, k) => {
              const answered = picked[i] !== undefined;
              const right = answered && k === q.answer;
              const wrong = answered && k === picked[i] && k !== q.answer;
              return <button key={k} className="fx" aria-pressed={picked[i] === k} disabled={answered} onClick={() => choose(i, k)} style={{ textAlign: "left", minHeight: 44, padding: "10px 14px", borderRadius: 14, border: right ? "2px solid var(--ok)" : wrong ? "2px solid var(--a)" : "2px solid var(--line)", background: right ? "var(--ok-soft)" : wrong ? "var(--a-soft)" : "#fff", color: "var(--ink)", fontSize: 16, cursor: answered ? "default" : "pointer" }}>{right ? "✓ " : wrong ? "✗ " : ""}{o}</button>;
            })}
            {picked[i] !== undefined && <div className="sub">{q.why}{q.quote && <><br />原文:{q.quote}</>}</div>}
          </div>
        ))}
        {done && <div role="status" style={{ fontWeight: 600 }}>答对 {qs!.filter((q, n) => q.answer === picked[n]).length} / {qs!.length}</div>}
      </div>

      <div style={card}>
        <h2 className="t">合上书复述</h2>
        <div className="cap">先遮住正文,再用自己的话说 3 到 5 句英文。尽量用上:{words.slice(0, 6).join("、")}</div>
        <button className="solid btn" aria-pressed={hidden} onClick={() => onHide(!hidden)} style={{ alignSelf: "flex-start" }}>{hidden ? "翻开正文" : "遮住正文"}</button>
        <textarea className="in" rows={5} value={text} onChange={(e) => setText(e.target.value)} aria-label="英文复述" placeholder="This part is about…" style={{ paddingTop: 12, paddingBottom: 12, resize: "vertical", height: "auto" }} />
        <div className="row" style={{ justifyContent: "space-between" }}>
          <button className="solid round" onClick={() => listen("en-US", (t) => setText((p) => (p ? `${p} ${t}` : t)), setNote)} aria-label="语音输入"><Icon name="mic" /></button>
          <button className="solid tint btn" disabled={!!busy || !text.trim()} onClick={check}>{busy === "retell" ? "点评中……" : "点评复述"}</button>
        </div>
        {note && <div className="cap" role="alert">{note}</div>}
        {r && (
          <div role="status" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontWeight: 600 }}>{"★".repeat(r.score)}{"☆".repeat(5 - r.score)}</div>
            {!!r.covered.length && <div><span style={{ color: "var(--ok)", fontWeight: 600 }}>说到了:</span>{r.covered.join(";")}</div>}
            {!!r.missed.length && <div><span style={{ color: "var(--a-text)", fontWeight: 600 }}>漏了或不准:</span>{r.missed.join(";")}</div>}
            {r.errors.map((e, i) => (
              <div key={i} style={{ padding: 12, borderRadius: 14, background: "var(--a-soft)" }}>
                <div style={{ textDecoration: "line-through" }}>{e.was}</div>
                <div style={{ fontWeight: 600 }}>{e.better}</div>
                <div className="sub">{e.why}</div>
              </div>
            ))}
            {!!r.used.length && <div className="cap">用上的目标词:{r.used.join("、")}(已记入复习)</div>}
            <div style={{ padding: 14, borderRadius: 14, background: "var(--ok-soft)" }}>
              <div className="cap" style={{ color: "var(--ok)", fontWeight: 600 }}>可以这样说,念一遍</div>
              {r.model}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
