"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TipBody, type TipText } from "./Tip";

type Tip = TipText;
type Data = {
  total: number; known: number;
  hard: { word: string; lapses: number; meaning: string; tip: Tip | null }[];
  forecast: { day: string; count: number }[];
  week: { reviewed: number; fresh: number; read: number; speak: number; days: number; accuracy: number | null };
  reading: { count: number; advice: { kind: string; text: string } };
};

export function MyProgress() {
  const [d, setD] = useState<Data | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    fetch("/api/mine").then((r) => r.json()).then((x) => (x.ok ? setD(x) : setNote("学习记录没有读到。"))).catch(() => setNote("学习记录没有读到。"));
  }, []);
  if (!d) return <div className="cap" role="status">{note || "正在读取学习记录……"}</div>;
  const max = Math.max(1, ...d.forecast.map((f) => f.count));
  const explain = async (word: string) => {
    setBusy(word);
    setNote("");
    const r = await fetch("/api/mine", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word }) }).then((x) => x.json()).catch(() => ({ ok: false, reason: "请求失败。" }));
    if (r.ok) setD((old) => old && { ...old, hard: old.hard.map((h) => (h.word === word ? { ...h, tip: r.tip } : h)) });
    else setNote(r.reason);
    setBusy("");
  };
  const copy = () => navigator.clipboard.writeText(d.hard.map((h) => h.word).join("\n")).then(() => setNote("已复制,可以粘贴到墨墨的云词本里。"), () => setNote("复制没有成功。"));
  const stat = (n: string | number, label: string, color?: string) => <div><div className="big" style={{ color }}>{n}</div><div className="cap">{label}</div></div>;

  return (
    <div className="grid">
      <section className="card rise">
        <h2 className="t">最近 7 天</h2>
        <div className="stats">
          {stat(d.week.days, "打卡天数", "var(--a-text)")}
          {stat(d.week.reviewed, "复习词次", "var(--p)")}
          {stat(d.week.fresh, "学的新词")}
        </div>
        <div className="sub">读完 {d.week.read} 节 · 开口练 {d.week.speak} 次 · 复习一次答对率 {d.week.accuracy === null ? "还没有数据" : `${d.week.accuracy}%`}</div>
      </section>
      <section className="card rise">
        <h2 className="t">词境里记住了多少</h2>
        <div className="stats">
          {stat(d.total, "练过的词")}
          {stat(d.known, "记牢(间隔两周以上)", "var(--ok)")}
          {stat(d.hard.length, "难词", "var(--a-text)")}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 90 }}>
          {d.forecast.map((f, i) => (
            <div key={f.day} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 4, height: "100%" }}>
              <span className="cap">{f.count}</span>
              <div style={{ width: "100%", height: 4 + Math.round((f.count / max) * 48), borderRadius: 8, background: i ? "var(--p-mid)" : "var(--a)" }} />
              <span className="cap">{i ? f.day.slice(8) : "今"}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="card rise">
        <h2 className="t">阅读难度</h2>
        <div className="sub">{d.reading.advice.text}</div>
        {(d.reading.advice.kind === "up" || d.reading.advice.kind === "down") && <Link className="solid btn" href="/me" style={{ alignSelf: "flex-start" }}>去「我的」调整水平</Link>}
      </section>
      <section className="card rise">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 className="t">难词本 {d.hard.length}</h2>
          {!!d.hard.length && <button className="solid btn" onClick={copy}>复制清单</button>}
        </div>
        {!d.hard.length && <div className="cap">忘过两次以上、还没巩固回来的词会进这里。</div>}
        {d.hard.slice(0, 20).map((h) => (
          <div key={h.word} style={{ borderTop: "1px solid var(--line)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div><span className="t">{h.word}</span> <span className="cap">{h.meaning} · 忘过 {h.lapses} 次</span></div>
              {!h.tip && <button className="solid btn" disabled={!!busy} onClick={() => explain(h.word)} style={{ flexShrink: 0 }}>{busy === h.word ? "想办法中……" : "帮我记"}</button>}
            </div>
            {h.tip && <TipBody tip={h.tip} />}
          </div>
        ))}
        {d.hard.length > 20 && <div className="cap">只列忘得最多的 20 个,复制清单包含全部。</div>}
        <div className="cap" role="status">{note}</div>
      </section>
    </div>
  );
}
