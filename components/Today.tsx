"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Seg } from "@/components/ui";
import { PACES, type Pace, type Task } from "@/lib/memory";
import { reminderFile } from "@/lib/reminder";
import type { Settings } from "@/lib/settings";
import type { Save } from "@/lib/useSettings";

type Data = { ok: boolean; minutes: number; tasks: Task[]; streak: number; due: number; calendar: { day: string; level: number }[]; latest: { id: string; title: string } | null };

const SHADE = ["var(--soft)", "#E4D6FB", "#C3A6F5", "#9B6CEB", "var(--p)"];

// 今天要做什么:四件事按记忆规律排好顺序,只突出下一步。
export function Today({ s, save, onRead }: { s: Settings; save: Save; onRead: () => void }) {
  const [d, setD] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState("20:30");
  const load = useCallback(() => fetch("/api/today").then((r) => r.json()).then((x) => (x.ok ? setD(x) : setFailed(true))).catch(() => setFailed(true)), []);
  useEffect(() => {
    load();
    // 从别的页面回来时刷新进度。
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);
  if (!d) return <section className="card rise"><div className="sub" role="status">{failed ? "今天的任务没有读到,请刷新。" : "正在排今天的任务……"}</div></section>;

  const left = d.tasks.filter((t) => !t.finished);
  const next = left[0];
  const todayLevel = d.calendar[d.calendar.length - 1]?.level ?? 0;
  const late = new Date().getHours() >= 20;
  const fresh = d.tasks.find((t) => t.id === "fresh")!;
  const n = Math.min(Math.max(fresh.target - fresh.done, 5), 20);
  const lesson = { pathname: "/lesson", query: { fmt: "小故事", len: "中", gen: "1", st: "1", prio: "1", n, freq: s.freq.join(",") } };
  const href = (id: Task["id"]) => (id === "review" ? "/review" : id === "fresh" ? lesson : id === "speak" ? (d.latest ? `/talk?id=${d.latest.id}` : "/talk") : null);
  const action = (id: Task["id"], label: string, cls: string) => {
    const to = href(id);
    return to ? <Link className={cls} href={to} style={{ flexShrink: 0 }}>{label}</Link> : <button className={cls} onClick={onRead} style={{ flexShrink: 0 }}>{label}</button>;
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([reminderFile(time, window.location.origin)], { type: "text/calendar" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "词境每日提醒.ics" });
    a.click();
    URL.revokeObjectURL(url);
  };
  const warn = !next ? "" : todayLevel === 0 && d.streak > 0 ? `${late ? "今天快结束了," : "今天还没开始,"}不做的话连续 ${d.streak} 天就断了。` : late ? `今天还差 ${left.length} 件事。` : "";

  return (
    <section className="card rise" aria-label="今天的任务">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h2 className="t">{next ? "今天的任务" : "今天全部完成"}</h2>
          <div className="cap">{d.tasks.length - left.length} / {d.tasks.length} 完成 · 全部做完约 {d.minutes} 分钟</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="big" style={{ color: "var(--a-text)" }}>{d.streak}</div>
          <div className="cap">连续天数</div>
        </div>
      </div>
      {warn && <div role="alert" style={{ color: "#B42318", fontWeight: 600, fontSize: 15 }}>{warn}</div>}
      {d.tasks.map((t, i) => (
        <div key={t.id} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line)", paddingTop: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, color: t.finished ? "var(--ok)" : "var(--ink)" }}>{t.finished ? "✓ " : `${i + 1}. `}{t.id === "review" ? "扫词后读文章" : t.name}</div>
            <div className="cap">{t.target === 0 ? "今天没有到期的词" : `${t.done} / ${t.target}`}</div>
          </div>
          {!t.finished && action(t.id, t.id === next?.id ? "去做" : "做这项", t.id === next?.id ? "solid tint btn" : "solid btn")}
        </div>
      ))}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(14,minmax(0,1fr))", gap: 4 }} role="img" aria-label={`最近 28 天打卡,连续 ${d.streak} 天`}>
        {d.calendar.map((c) => <div key={c.day} title={`${c.day}:完成 ${c.level} 类`} style={{ aspectRatio: "1", borderRadius: 5, background: SHADE[c.level] }} />)}
      </div>
      <details>
        <summary className="cap" style={{ cursor: "pointer", minHeight: 32 }}>调整任务量和每日提醒</summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 8 }}>
          <Seg options={PACES} value={s.pace} onChange={(pace: Pace) => { save({ pace }).then(load); }} label="每天任务量" />
          <div className="row" style={{ flexWrap: "wrap" }}>
            <input className="in" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="提醒时间" style={{ width: 130, flex: "none" }} />
            <button className="solid btn" onClick={download}>下载日历提醒</button>
          </div>
          <div className="cap">下载的文件导入手机或电脑日历,每天到点提醒,网页没开也有效。</div>
        </div>
      </details>
    </section>
  );
}
