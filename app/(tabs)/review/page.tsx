"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Feedback } from "@/components/Feedback";
import { Icon } from "@/components/icons";
import { ReviewReading } from "@/components/ReviewReading";
import { ReviewLookup } from "@/components/ReviewLookup";
import { FavoriteSync } from "@/components/FavoriteSync";
import { NextTask } from "@/components/NextTask";
import { TipButton } from "@/components/Tip";
import { Pill } from "@/components/ui";
import type { Card } from "@/app/api/practice/route";
import { findForm } from "@/lib/forms";
import { saveRating } from "@/lib/rating";
import { useSummary } from "@/lib/useSummary";
import { listen, speak, useNaturalVoice } from "@/lib/voice";

const sample = (word: string, meaning: string, zh: string, en: string, mode: Card["mode"]): Card => ({ word, meaning, zh, en, mode, from: "", box: 0, fresh: false, hard: false });
const SAMPLE = [
  sample("virtual", "线上的;虚拟的", "我参加了一场线上研讨会。", "I joined a virtual seminar.", "认词"),
  sample("loan", "贷款", "他去银行申请了一笔贷款。", "He applied for a loan at the bank.", "填词"),
  sample("instruct", "指导", "她教我们怎么写好方案。", "She instructed us on how to write a good proposal.", "造句"),
];
const RATINGS = [
  { label: "认识", bg: "var(--ok-soft)", color: "var(--ok)" },
  { label: "模糊", bg: "var(--p-soft)", color: "var(--p)" },
  { label: "忘记", bg: "var(--a-soft)", color: "var(--a-text)" },
] as const;
type Label = (typeof RATINGS)[number]["label"];
const ASK = { 认词: "这个词在句里是什么意思?", 填词: "把缺的词拼出来", 造句: "整句用英语说出来" };

// 把句子里的目标词标出来或挖掉。
function Sentence({ card, hide }: { card: Card; hide?: boolean }) {
  return <ReviewLookup en={card.en} zh={card.zh} from={card.from} form={findForm(card.en, card.word)} hide={hide} />;
}

export default function ReviewPage() {
  const [drill, setDrill] = useState(false);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [info, setInfo] = useState({ due: 0, reviewed: 0, target: 0, why: "" });
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [hint, setHint] = useState(false);
  const [tally, setTally] = useState<Record<Label, number>>({ 认识: 0, 模糊: 0, 忘记: 0 });
  const [note, setNote] = useState("");
  const voiced = useNaturalVoice();
  const { data, live } = useSummary();
  const isSample = cards?.[0] === SAMPLE[0];

  const load = useCallback((more: boolean) => {
    setCards(null);
    setI(0);
    setOpen(false);
    setTyped("");
    setHint(false);
    setTally({ 认识: 0, 模糊: 0, 忘记: 0 });
    fetch(`/api/practice${more ? "?more=1" : ""}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.ok) { setInfo({ due: 0, reviewed: 0, target: 0, why: d.reason + "下面是示例卡。" }); return setCards(SAMPLE); }
        setInfo({ due: d.due, reviewed: d.reviewed, target: d.target, why: "" });
        setCards(d.cards);
      })
      .catch(() => { setInfo({ due: 0, reviewed: 0, target: 0, why: "复习内容没有读到。下面是示例卡。" }); setCards(SAMPLE); });
  }, []);
  const started = useRef(false);
  useEffect(() => { if (drill && !started.current) { started.current = true; load(false); } }, [drill, load]);

  const card = cards?.[i];
  const form = card ? findForm(card.en, card.word) : "";
  // 例句里找不到这个词时没法挖空,退回认词。
  const mode = card?.mode === "填词" && !form ? "认词" : card?.mode;
  const answer = typed.trim().toLowerCase();
  const spelled = !!answer && (answer === form.toLowerCase() || answer === card?.word.toLowerCase());

  const rate = useCallback((label: Label) => {
    if (!card || !cards) return;
    if (!isSample) saveRating(card.word, label, "review").then((ok) => { if (!ok) setNote("有评分没有保存成功。"); });
    // 忘记的词排到本轮最后,换成认词再看一遍。
    if (label === "忘记") setCards([...cards, { ...card, mode: "认词" }]);
    setTally((t) => ({ ...t, [label]: t[label] + 1 }));
    setI((n) => n + 1);
    setOpen(false);
    setTyped("");
    setHint(false);
  }, [card, cards, isSample]);
  // 拼写题按作答结果给默认评分:对了认识,看过提示算模糊,错了忘记。
  const verdict: Label = spelled ? (hint ? "模糊" : "认识") : "忘记";

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!drill || (e.target as HTMLElement).tagName === "INPUT" || !card) return;
      if (!open && e.key === " " && mode !== "填词") { e.preventDefault(); setOpen(true); }
      // 拦住默认行为,否则按下的数字会打进下一张卡的输入框。
      else if (open && mode !== "填词" && ["1", "2", "3"].includes(e.key)) { e.preventDefault(); rate(RATINGS[Number(e.key) - 1].label); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [card, open, mode, rate, drill]);

  const box = { padding: 22, borderRadius: 24, background: "#fff", border: "1px solid var(--line)", display: "flex", flexDirection: "column" as const, gap: 14 };
  const total = cards?.length ?? 0;
  const max = Math.max(1, ...data.week.map((d) => d.count));

  return (
    <>
      <header className="rise">
        <h1 className="h1">复习</h1>
        <FavoriteSync />
      </header>
      {!drill && <ReviewReading onDrill={() => setDrill(true)} />}
      {drill && <>
      <button className="solid btn" onClick={() => setDrill(false)}>返回今日扫词</button>
      <div className="wrap">
        <Pill bg="var(--p-soft)" color="var(--p)">本轮还剩 {Math.max(total - i, 0)}</Pill>
        {!!info.target && <Pill bg="var(--soft)" color="var(--ink)">今天已复习 {info.reviewed + (isSample ? 0 : new Set(cards?.slice(0, i).map((c) => c.word)).size)} / 目标 {info.target}</Pill>}
        <Pill bg="var(--a-soft)" color="var(--a-text)">本轮忘记 {tally["忘记"]}</Pill>
      </div>
      {info.why && <div className="cap" role="status">{info.why}</div>}
      {!cards && <div className="sub" role="status">正在准备复习卡……</div>}

      {card && mode && (
        <section key={i} style={{ ...box, cursor: mode === "认词" && !open ? "pointer" : undefined }} aria-live="polite"
          onClick={(event) => {
            if (mode !== "认词" || open || window.getSelection()?.toString().trim()) return;
            if ((event.target as HTMLElement).closest("button, [role=dialog], [data-lookup-word]")) return;
            setOpen(true);
          }}>
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <span className="cap">{ASK[mode]}</span>
            <span className="cap" style={{ color: card.hard ? "var(--a-text)" : undefined }}>{card.hard ? "难词" : card.fresh ? "新词" : `熟练度 ${card.box}`}</span>
          </div>

          {mode === "认词" && (
            <>
              <div className="big" style={{ lineHeight: 1.5, fontSize: 24 }}><Sentence card={card} /></div>
              {open ? (
                <>
                  <div style={{ fontSize: 20, fontWeight: 600 }}>{card.word} · {card.meaning || "见下面的句意"}</div>
                  <div className="sub">{card.zh}</div>
                </>
              ) : (
                <button className="solid tint btn" onClick={() => setOpen(true)}>我想好了,看意思</button>
              )}
            </>
          )}

          {mode === "填词" && (
            <>
              <div style={{ fontSize: 17, fontWeight: 600 }}>{card.zh}</div>
              <div className="big" style={{ lineHeight: 1.6, fontSize: 22 }}><Sentence card={card} hide={!open} /></div>
              {!open ? (
                <form onSubmit={(e) => { e.preventDefault(); setOpen(true); }} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <input className="in" type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="缺的词" placeholder="输入缺的词" autoFocus />
                  {hint && <div className="cap" style={{ color: "var(--a-text)" }}>{form[0]}… 共 {form.length} 个字母 · {card.meaning}</div>}
                  <div className="row" style={{ justifyContent: "flex-end" }}>
                    <button type="button" className="solid btn" onClick={() => setHint(true)}>提示</button>
                    <button type="submit" className="solid tint btn">{typed.trim() ? "对答案" : "想不起来"}</button>
                  </div>
                </form>
              ) : (
                <>
                  <div role="status" style={{ fontWeight: 600, color: spelled ? "var(--ok)" : "var(--a-text)" }}>{spelled ? (hint ? "拼对了(用过提示,记为模糊)" : "拼对了") : `应该是 ${form}${typed.trim() ? `,你写的是 ${typed.trim()}` : ""}`}</div>
                  <div className="sub">{card.word} · {card.meaning}</div>
                  <div className="row" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
                    {!spelled && !!typed.trim() && <button className="solid btn" onClick={() => rate("模糊")}>只是手误,算模糊</button>}
                    <button className="solid tint btn" onClick={() => rate(verdict)} autoFocus>下一张</button>
                  </div>
                </>
              )}
            </>
          )}

          {mode === "造句" && (
            <>
              <div className="big" style={{ lineHeight: 1.5, fontSize: 24 }}>{card.zh}</div>
              <div className="cap">要用上:{open || hint ? <b style={{ color: "var(--p)" }}>{card.word}</b> : <button className="chip fx" onClick={() => setHint(true)} style={{ background: "var(--soft)" }}>想不起是哪个词</button>}</div>
              <div className="row" style={{ gap: 8 }}>
                <input className="in" type="text" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="你的英文" placeholder="先说出口,也可以打出来" />
                <button className="solid round" onClick={() => listen("en-US", setTyped, setNote)} aria-label="语音输入"><Icon name="mic" /></button>
              </div>
              {open ? (
                <>
                  <div style={{ fontSize: 19 }}><Sentence card={card} /></div>
                  <Feedback key={i} zh={card.zh} reference={card.en} word={card.word} answer={typed} />
                </>
              ) : (
                <button className="solid tint btn" onClick={() => setOpen(true)}>看参考说法</button>
              )}
            </>
          )}

          {open && (card.hard || (mode === "填词" && !spelled)) && <TipButton key={card.word} word={card.word} />}
          {open && voiced && <button className="solid btn" style={{ alignSelf: "flex-start", gap: 8 }} onClick={() => setNote(speak(card.en))}><Icon name="speaker" />朗读</button>}
          {open && mode !== "填词" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8 }}>
              {RATINGS.map((x) => (
                <button key={x.label} className="solid" onClick={() => rate(x.label)} style={{ background: x.bg, color: x.color, borderRadius: 20, minHeight: 64, fontWeight: 600, fontSize: 17 }}>{x.label}</button>
              ))}
            </div>
          )}
          {card.from && <div className="cap">例句来自:{card.from}</div>}
          {note && <div className="cap" role="status">{note}</div>}
        </section>
      )}

      {cards && !card && (
        <section className="card pop" style={{ alignItems: "center", textAlign: "center", padding: "36px 24px" }}>
          <div className="big">{total ? "这一轮完成了" : "现在没有到期的词"}</div>
          <div className="sub">{total ? `认识 ${tally["认识"]} · 模糊 ${tally["模糊"]} · 忘记 ${tally["忘记"]}` : "去学一批新词,明天它们会回到这里。"}</div>
          {info.due > total && <div className="cap">还有到期的词没轮到。</div>}
          <div className="row" style={{ flexWrap: "wrap", justifyContent: "center" }}>
            <NextTask just="review" />
            <button className="solid btn" onClick={() => load(true)}>再来一轮</button>
          </div>
        </section>
      )}


      </>}
      <section className="card rise">
        <h2 className="t">墨墨未来 7 天</h2>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 96 }}>
          {data.week.map((d, k) => (
            <div key={k} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, justifyContent: "flex-end", height: "100%" }}>
              <span className="cap">{d.count}</span>
              <div style={{ width: "100%", height: 6 + Math.round((d.count / max) * 52), borderRadius: 10, background: k === 0 ? "var(--a)" : "var(--p-mid)" }} />
              <span className="cap">{d.label}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
