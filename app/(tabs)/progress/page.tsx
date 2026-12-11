"use client";
import { useEffect, useState } from "react";
import { MyProgress } from "@/components/MyProgress";

const CATS = ["熟知", "认识", "模糊", "忘记", "顽固", "未学"] as const;
const COLOR: Record<string, string> = { 熟知: "#15803D", 认识: "#6D28D9", 模糊: "#A78BFA", 忘记: "#FF6B0F", 顽固: "#B91C1C", 未学: "#C9C7D1" };
type Data = {
  at: number; read: number; total: number; matched: number;
  now: Record<string, number>;
  buckets: { label: string; count: number }[];
  history: ({ day: string } & Record<string, number | string>)[];
  site: { label: string; count: number }[];
  practice: { queue: number; done: number; lessons: number; perDay: number; days: number };
  words: { word: string; cat: string; times: number; days: number | null }[];
};

function Bar({ label, count, max, color, onClick, on }: { label: string; count: number; max: number; color: string; onClick?: () => void; on?: boolean }) {
  const body = (
    <>
      <span style={{ width: 92, flexShrink: 0, textAlign: "left" }}>{label}</span>
      <span style={{ flex: 1, height: 12, borderRadius: 999, background: "var(--soft)", overflow: "hidden" }}>
        <span style={{ display: "block", height: "100%", width: `${count ? Math.max((count / max) * 100, 2) : 0}%`, background: color }} />
      </span>
      <span style={{ width: 48, flexShrink: 0, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{count}</span>
    </>
  );
  const style = { display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "0 8px" };
  return onClick ? (
    <button className="fx" aria-pressed={on} onClick={onClick} style={{ ...style, minHeight: 44, border: 0, borderRadius: 12, cursor: "pointer", background: on ? "var(--p-soft)" : "transparent" }}>{body}</button>
  ) : (
    <div style={{ ...style, minHeight: 28 }}>{body}</div>
  );
}

export default function ProgressPage() {
  const [data, setData] = useState<Data | null>(null);
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(30);
  const [note, setNote] = useState("正在读取墨墨……第一次要读全部记录,大约两分钟。");
  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`/api/progress?${new URLSearchParams({ cat, q, limit: String(limit) })}`)
        .then((r) => r.json())
        .then((d) => { if (d.ok) { setData(d); setNote(""); } else setNote(d.reason); })
        .catch(() => setNote("读取失败,请刷新。"));
    }, 200);
    return () => clearTimeout(t);
  }, [cat, q, limit]);
  const max = (l: number[]) => Math.max(1, ...l);
  return (
    <>
      <header className="rise">
        <h1 className="h1">进度</h1>
        <div className="sub">{data ? `墨墨记录 ${data.total} 个词,学过 ${data.read - data.now["未学"]} 个。` : null}</div>
      </header>
      <MyProgress />
      <h2 className="t" style={{ fontSize: 22 }}>墨墨记录</h2>
      <div className="cap" role="status">{note}</div>
      {data && (
        <div className="grid">
          <div className="cap">数据时间 {new Date(data.at).toLocaleString("zh-CN")}{data.read < data.total ? ` · 只读到 ${data.read} / ${data.total}` : ""}</div>
          <section className="card tinted rise">
            <h2 className="t">词境里的顽固词(选中的词频)</h2>
            <div><span className="big" style={{ color: "var(--p)" }}>{data.practice.done}</span> / {data.practice.queue} 个已经在语境里练过,共 {data.practice.lessons} 篇。</div>
            <div className="cap">按每天一篇 {data.practice.perDay} 个新词算,全部过一遍还要约 {data.practice.days} 天(只算你选中的词频档)。</div>
          </section>
          <section className="card rise">
            <h2 className="t">记忆状态</h2>
            {CATS.map((c) => <Bar key={c} label={c} count={data.now[c]} max={max(CATS.map((x) => data.now[x]))} color={COLOR[c]} on={cat === c} onClick={() => { setCat(cat === c ? "" : c); setLimit(30); }} />)}
          </section>
          <section className="card rise">
            <h2 className="t">什么时候复习</h2>
            {data.buckets.map((b, i) => <Bar key={b.label} label={b.label} count={b.count} max={max(data.buckets.map((x) => x.count))} color={i ? "var(--p-mid)" : "var(--a)"} />)}
          </section>
          <section className="card rise">
            <h2 className="t">每天变化</h2>
            {data.history.length < 2 ? <div className="cap">暂无趋势数据</div> : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                  <thead><tr>{["日期", "熟知", "认识", "顽固", "待复习"].map((h) => <th key={h} style={{ padding: 6 }}>{h}</th>)}</tr></thead>
                  <tbody>{data.history.map((h) => <tr key={h.day} style={{ borderTop: "1px solid var(--line)" }}>{[h.day.slice(5), h["熟知"], h["认识"], h["顽固"], h.due].map((v, i) => <td key={i} style={{ padding: 6 }}>{v}</td>)}</tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
          <section className="card rise">
            <h2 className="t">在词境里的评分</h2>
            <div className="sub">{data.site.map((s) => `${s.label} ${s.count} 次`).join(" · ")}</div>
          </section>
          <section className="card rise">
            <h2 className="t">{cat || "全部"}单词 {data.matched}</h2>
            <input className="in" type="search" aria-label="查单词" placeholder="查单词" value={q} onChange={(e) => { setQ(e.target.value); setLimit(30); }} />
            {data.words.map((w) => (
              <div key={w.word} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                <div>
                  <div className="t">{w.word}</div>
                  <div className="cap"><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 99, background: COLOR[w.cat], marginRight: 6 }} />{w.cat} · 学 {w.times} 次</div>
                </div>
                <div className="cap" style={{ flexShrink: 0 }}>{w.days === null ? "未安排" : w.days < 0 ? `已过期 ${-w.days} 天` : w.days === 0 ? "今天复习" : `${w.days} 天后`}</div>
              </div>
            ))}
            {data.words.length < Math.min(data.matched, 600) && <button className="solid btn" onClick={() => setLimit(limit + 60)}>再看一些</button>}
          </section>
        </div>
      )}
    </>
  );
}
