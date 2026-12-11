"use client";
import { useEffect, useState } from "react";
import { DAILY, HARD_WORDS, TAG_BG, useSources, useTags } from "@/lib/sources";
import { speak, useNaturalVoice } from "@/lib/voice";
import { CloseBtn, Pill, Seg, Sheet } from "@/components/ui";
import { Icon } from "@/components/icons";
import Link from "next/link";
import { lessonFor, useSummary } from "@/lib/useSummary";

export default function WordsPage() {
  const [tab, setTab] = useState<"来源" | "顽固词榜">("来源");
  const [q, setQ] = useState("");
  const voiced = useNaturalVoice();
  const [open, setOpen] = useState("");
  const [note, setNote] = useState("");
  const { sources, live } = useSources();
  const { tagOf, cycle } = useTags();
  const ql = q.trim().toLowerCase();
  const { data, live: real } = useSummary();
  const [meanings, setMeanings] = useState<Record<string, string>>({});
  useEffect(() => {
    fetch("/api/grades").then((r) => r.json()).then((d) => { if (d.ok) setMeanings(Object.fromEntries(d.words.map((w: { word: string; m?: string; g?: string }) => [w.word, w.m ? `${w.m}${w.g ? ` · ${w.g === "专业" ? "专业词" : w.g + "频"}` : ""}` : ""]))); }).catch(() => {});
  }, []);
  const hard = data.hard.map((w) => { const h = HARD_WORDS.find((x) => x.name === w.name); return { ...w, meaning: meanings[w.name] || h?.meaning || "", tip: h?.tip ?? "" }; });
  const list = hard.filter((w) => !ql || w.name.toLowerCase().includes(ql));
  const shown = sources.filter((s) => !ql || s.name.toLowerCase().includes(ql));
  const cur = hard.find((w) => w.name === open);

  return (
    <>
      <header className="rise">
        <h1 className="h1">词库</h1>
      </header>
      <input className="in" type="text" placeholder="搜索单词" aria-label="搜索单词" value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ alignSelf: "flex-start" }}>
        <Seg options={["来源", "顽固词榜"] as const} value={tab} onChange={setTab} label="词库分区" />
      </div>

      {tab === "来源" && (
          <section className="card rise">
            <h2 className="t">词本</h2>
            {!ql && (
              <div className="listrow" style={{ cursor: "default", padding: "10px 4px" }}>
                <span>{DAILY}<span className="cap" style={{ display: "block" }}>背单词列表里不属于专业词本的词,自动归为日常</span></span>
                <span className="pill" style={{ background: TAG_BG["日常"], flexShrink: 0 }}>日常</span>
              </div>
            )}
            {shown.map((s) => (
              <div className="listrow" key={s.id} style={{ cursor: "default" }}>
                <span>{s.name}</span>
                <span className="row">
                  <button className="pill fx" style={{ background: TAG_BG[tagOf(s.name)], border: 0, cursor: "pointer" }} onClick={() => cycle(s.name)} aria-label={`${s.name} 的标签:${tagOf(s.name)},点击切换`}>
                    {tagOf(s.name)}
                  </button>
                  <span className="cap" style={{ minWidth: 40, textAlign: "right" }}>{s.count}</span>
                </span>
              </div>
            ))}
            <div className="cap">{!live && "示例词本"}</div>
          </section>
      )}

      {tab === "顽固词榜" && (
        <section className="card rise">
          <h2 className="t">顽固词榜</h2>
          <div className="cap">{real ? "按学习次数排序 · 前 30 个" : "示例词"}</div>
          {list.map((w) => (
            <button key={w.name} className="listrow" onClick={() => { setOpen(w.name); setNote(""); }}>
              <span className="t">{w.name}</span>
              <span className="cap">学习 {w.times} 次</span>
            </button>
          ))}
        </section>
      )}
      <Sheet open={!!cur} onClose={() => setOpen("")} label="单词详情">
        {cur && (
          <>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="big">{cur.name}</div>
              <CloseBtn onClick={() => setOpen("")} />
            </div>
            <div className="cap" style={{ color: "var(--a-text)" }}>你在墨墨里学过 {cur.times} 次</div>
            <div className="t">{cur.meaning}</div>
            <div className="sub">{cur.tip}</div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              {voiced && <button className="solid btn" onClick={() => setNote(speak(cur.name))} style={{ gap: 8 }}><Icon name="speaker" />朗读</button>}
              <Link className="solid tint btn" href={lessonFor([cur.name])}>用这个词生成语境</Link>
            </div>
            <div className="cap" style={{ minHeight: 20 }}>{note}</div>
          </>
        )}
      </Sheet>
    </>
  );
}
