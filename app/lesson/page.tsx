"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { RecallCard } from "@/components/RecallCard";
import { Passage } from "@/components/Passage";
import { FORMATS, KIND_NAME, sampleLesson, type Lesson } from "@/lib/scene";
import { BookNext } from "@/components/BookNext";
import { HARD_WORDS } from "@/lib/words";
import { listen, speak, useNaturalVoice } from "@/lib/voice";
import { saveRating } from "@/lib/rating";
import { logActivity } from "@/lib/activity";
import { Reading } from "@/components/Reading";
import { matcher } from "@/lib/forms";
import { Feedback } from "@/components/Feedback";

const TITLES = ["你的语境", "先说", "挖空", "场景输出"];
const SUBS = ["先读一遍,不认识的词点一下就能查", "一句一句把中文说成英文", "看中文,补上缺的词", "用学到的词回答问题"];
const HINTS = ["读完再开始练。", "说完点「看答案」对一下。", "把缺的词补上。", "写完后看参考说法。"];
// 目标词(含 -s/-ed/-ing 等变形)标成紫色。
function highlight(words: string[]) {
  const stems = words.map((w) => w.replace(/e$/i, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).filter(Boolean);
  const re = new RegExp(`\\b((?:${stems.join("|") || "(?!)"})(?:e|es|ed|ing|s|d)?)\\b`, "gi");
  return (text: string) => text.split(re).map((part, index) =>
    index % 2 ? <b key={index} style={{ color: "var(--p)" }}>{part}</b> : part);
}

export default function LessonPage() {
  const [step, setStep] = useState(0);
  const voiced = useNaturalVoice();
  const [lesson, setLesson] = useState<Lesson>(() => sampleLesson("小故事"));
  const [generated, setGenerated] = useState(false);
  const [lid, setLid] = useState("");
  const [readDone, setReadDone] = useState(false);
  const [covered, setCovered] = useState(false);
  const rated = useRef(new Set<string>());
  const [loading, setLoading] = useState(false);
  const [why, setWhy] = useState("");
  const [error, setError] = useState("");
  const [word, setWord] = useState(0);
  const [said, setSaid] = useState<string[]>([]);
  const [shown, setShown] = useState<boolean[]>([]);
  const [b, setB] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [fb, setFb] = useState(false);
  const [ta, setTa] = useState<string[]>([]);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const q = new URLSearchParams(window.location.search);
    const fmt = FORMATS.find((x) => x.name === q.get("fmt"))?.name ?? "小故事";
    setLesson(sampleLesson(fmt));
    const id = q.get("id");
    if (id) {
      setLoading(true);
      const d = await fetch(`/api/lessons?id=${encodeURIComponent(id)}`).then((r) => r.json()).catch(() => null);
      if (d?.ok) { setLesson(d.lesson); setGenerated(true); setLid(id); } else setError("这篇语境没有读到,可能已经删除。");
      return;
    }
    if (q.get("gen") !== "1") return;
    // 同一次生成刷新页面时直接用缓存,不重复花额度。
    const key = "lesson:" + (q.get("review") === "1" ? "source-passage:" : "") + window.location.search;
    const cached = sessionStorage.getItem(key);
    if (cached) { setLesson(JSON.parse(cached)); setGenerated(true); return; }
    setLoading(true);
    setWhy("");
    setError("");
    const typed = (q.get("words") ?? "").split(/[,，、\n]+/).map((w) => w.trim()).filter(Boolean);
    const post = async (url: string, body: unknown) => (await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
    try {
      let picked: { word: string; times?: number }[] = typed.map((word) => ({ word }));
      let notice = "";
      if (!picked.length) {
        const list = (k: string) => (q.get(k) ?? "").split(",").filter(Boolean);
        const p = await post("/api/memo/pick", { ids: list("ids"), proIds: list("pro"), daily: !!q.get("daily"), sticking: !!q.get("st"), due: !!q.get("due"), prio: !!q.get("prio"), skip: !!q.get("skip"), freq: q.has("freq") ? list("freq") : undefined, count: Number(q.get("n")) });
        if (p.ok) picked = p.words;
        else if (String(p.reason).includes("还没有连接")) { notice = p.reason; picked = HARD_WORDS.map((w) => ({ word: w.name, times: w.times })); }
        else return setError(p.reason ?? "没有抽到单词。");
      }
      const times = Object.fromEntries(picked.map((w) => [w.word.toLowerCase(), w.times]));
      const d = await post("/api/generate", { fmt, theme: q.get("theme"), len: q.get("len"), words: picked.map((w) => w.word), times, review: q.get("review") === "1" });
      if (d.ok) {
        setLesson(d.lesson); setGenerated(true); setWhy(notice); sessionStorage.setItem(key, JSON.stringify(d.lesson));
        // 换成保存后的地址,刷新时直接读本地记录。
        if (d.id) { setLid(d.id); window.history.replaceState(null, "", `/lesson?id=${d.id}`); }
      } else setError(d.reason ?? "生成失败。");
    } catch {
      setError("生成请求没有成功,请检查网络。");
    }
    setLoading(false);
  }, []);
  const started = useRef(false);
  useEffect(() => { if (!started.current) { started.current = true; load().finally(() => setLoading(false)); } }, [load]);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const names = lesson.words.map((w) => w.word);
  const mark_ = highlight(names);
  const reviewWords = lesson.reviewWords;
  const inArticle = matcher(lesson.lines.map((line) => line.en).join(" "));
  const reviewHits = reviewWords?.filter(inArticle) ?? [];
  const cur = lesson.words[word] ?? lesson.words[0];
  const ok = (i: number) => (b[i] ?? "").trim().toLowerCase() === lesson.blanks[i].answer.trim().toLowerCase();
  // 练习结果自动记进记忆引擎;每个词每种练习在本页只记一次(第一次作答)。
  const record = (word: string, rating: string, from: "blank" | "speak") => {
    const key = from + word.toLowerCase();
    if (!generated || rated.current.has(key)) return;
    rated.current.add(key);
    saveRating(word, rating, from);
  };
  const wordsIn = (text: string) => names.filter((w) => matcher(text)(w));
  const check = () => {
    setChecked(true);
    lesson.blanks.forEach((x, i) => { if ((b[i] ?? "").trim()) wordsIn(x.answer).forEach((w) => record(w, ok(i) ? "认识" : "忘记", "blank")); });
  };
  const finishRead = () => {
    if (!generated || !lid || !lesson.kind) return;
    if (lesson.kind === "novel") { logActivity("novel", lid, names); setReadDone(true); }
  };
  const finish = () => { if (generated && lid) logActivity(lesson.kind ?? "lesson", lid, names); };
  const n = lesson.blanks.filter((_, i) => ok(i)).length;
  const border = (i: number) => (!checked ? "0" : ok(i) ? "2px solid var(--ok)" : "2px solid var(--a)");
  let hint = HINTS[step];
  let hintColor = "var(--ink)";
  if (step === 2 && checked) {
    hint = n === lesson.blanks.length ? "全对,太棒了" : `答对 ${n} / ${lesson.blanks.length},橙色的再想想`;
    hintColor = n === lesson.blanks.length ? "var(--ok)" : "var(--a-text)";
  }
  const sec = [
    null,
    { l: "全部答案", a: () => setShown(lesson.speak.map(() => true)) },
    { l: "检查", a: check },
    { l: "看参考", a: () => setFb(true) },
  ][step];
  const card = { padding: 20, borderRadius: 24, background: "#fff", display: "flex", flexDirection: "column" as const, gap: 16, boxShadow: "0 1px 3px rgba(0,0,0,.05)" };
  const blank = (i: number) => ({ width: 130, minHeight: 44, padding: "0 12px", borderRadius: 12, border: border(i), background: "var(--soft)", textAlign: "center" as const });
  const setAt = (list: string[], i: number, v: string) => { const next = [...list]; next[i] = v; return next; };

  if (loading) {
    return (
      <div className="immersive">
        <main style={{ justifyContent: "center", alignItems: "center", textAlign: "center" }}>
          <div className="t" role="status">正在生成语境……</div>
          <Link className="solid btn" href="/studio">取消</Link>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="immersive">
        <main style={{ justifyContent: "center", alignItems: "center", textAlign: "center" }}>
          <div className="t" role="alert">{error}</div>
          <div className="row" style={{ flexWrap: "wrap", justifyContent: "center" }}>
            <button className="solid tint btn" onClick={() => { load().finally(() => setLoading(false)); }}>重试</button>
            <Link className="solid btn" href="/studio">回到语境</Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="immersive">
      <main>
        <div className="row" style={{ gap: 16 }}>
          <Link className="solid round" href="/studio" aria-label="关闭,回到语境"><Icon name="close" size={20} sw={2.4} /></Link>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={step + 1} style={{ flex: 1, height: 10, borderRadius: 999, background: "var(--soft)", overflow: "hidden" }}>
            <div className="bar" style={{ height: "100%", width: `${(step + 1) * 25}%`, borderRadius: 999, background: "var(--p)" }} />
          </div>
          <span className="sub" style={{ minWidth: 36, textAlign: "right" }}>{step + 1} / 4</span>
        </div>
        <header className="rise">
          <div className="cap">场景 · {lesson.title}</div>
          <h1 className="h1" style={{ marginTop: 4 }}>{step === 0 && lesson.kind ? KIND_NAME[lesson.kind] : TITLES[step]}</h1>
          <div className="sub" style={{ marginTop: 4, fontSize: 17 }}>{step === 0 && reviewWords ? `本文出现 ${reviewHits.length} / ${reviewWords.length} 个复习词` : step === 0 && lesson.kind === "drama" ? "同一节故事换成口语对话,复习学过的词" : SUBS[step]}</div>
        </header>

        {step === 0 && (
          <section className="rise" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ ...card, gap: 14, fontSize: 17 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h2 className="t">{lesson.title}</h2>
                <span className="pill" style={{ background: generated ? "var(--p-soft)" : "var(--a-soft)", color: generated ? "var(--p)" : "var(--a-text)", flexShrink: 0 }}>{reviewWords && lesson.book ? "原文改编" : generated ? "模型生成" : "示例"}</span>
              </div>
              {covered ? <div className="sub">正文已遮住,凭记忆复述。</div> :
                <Passage key={lesson.title} lines={lesson.lines} title={lesson.title}
                  targets={reviewWords ?? names} prose={lesson.kind === "novel" || !!reviewWords} />}
              {why && <div role="alert" style={{ color: "var(--a-text)", fontSize: 15 }}>{why}</div>}
            </div>
            {voiced && (
              <div className="row">
                <button className="solid btn" onClick={() => setNote(speak(lesson.lines.map((l) => l.en).join(" ")))} style={{ gap: 8 }}><Icon name="speaker" />朗读全文</button>
                <span className="cap">{note}</span>
              </div>
            )}
            {!!lesson.oral?.length && (
              <div style={{ ...card, gap: 12 }}>
                <h2 className="t">这一节的口语说法</h2>
                {lesson.oral.map((o, i) => (
                  <div key={i}>
                    <div style={{ fontSize: 17, fontWeight: 600, color: "var(--p)" }}>{o.say}</div>
                    <div className="sub">书面说法:{o.plain}</div>
                    <details><summary className="cap">看翻译</summary>{o.zh}</details>
                  </div>
                ))}
              </div>
            )}
            <div className="wrap">
              {lesson.words.map((w, k) => (
                <button key={w.word} className="chip fx" aria-pressed={k === word} onClick={() => setWord(k)} style={{ fontSize: 17, background: k === word ? "var(--p)" : "var(--soft)", color: k === word ? "#fff" : "var(--ink)" }}>{w.word}</button>
              ))}
            </div>
            {cur && <div id="word-card">
              <RecallCard key={cur.word} item={cur} source="lesson" sample={!generated} />
            </div>}
            {generated && lid && <Reading key={lid} id={lid} words={names} hidden={covered} onHide={setCovered} />}
            {lesson.kind === "novel" && generated && (
              <button className={readDone ? "solid btn" : "solid tint btn"} disabled={readDone} onClick={finishRead}>{readDone ? "✓ 已记为读完" : "读完了,记一节"}</button>
            )}
            {lesson.book && !reviewWords && <BookNext id={lesson.book.id} />}
          </section>
        )}

        {step === 1 && (
          <section className="rise" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {lesson.speak.map((s, i) => (
              <div key={i} style={{ ...card, gap: 10 }}>
                <div style={{ fontSize: 17, fontWeight: 600 }}>{i + 1}. {s.zh}</div>
                <div className="row" style={{ gap: 8 }}>
                  <input className="in" type="text" aria-label={`第 ${i + 1} 句英文`} placeholder="试着用英语说……" value={said[i] ?? ""} onChange={(e) => setSaid(setAt(said, i, e.target.value))} />
                  <button className="solid round" onClick={() => listen("en-US", (t) => setSaid((p) => setAt(p, i, t)), setNote)} aria-label="语音输入"><Icon name="mic" /></button>
                </div>
                <Feedback zh={s.zh} reference={s.en} answer={said[i] ?? ""} onResult={(pass) => wordsIn(s.en).forEach((w) => record(w, pass ? "认识" : "模糊", "speak"))} />
                {shown[i] ? (
                  <div style={{ fontSize: 17 }}>{mark_(s.en)}</div>
                ) : (
                  <button className="solid btn" style={{ alignSelf: "flex-start" }} onClick={() => setShown((p) => { const next = [...p]; next[i] = true; return next; })}>看答案</button>
                )}
              </div>
            ))}
            <div className="cap">{note}</div>
          </section>
        )}

        {step === 2 && (
          <section className="rise" style={{ ...card, gap: 18, fontSize: 17 }}>
            {lesson.blanks.map((x, i) => (
              <div key={i}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div className="sub">{x.zh}</div>
                  {voiced && <button className="solid round" onClick={() => setNote(speak(`${x.before} ${x.answer} ${x.after}`))} aria-label={`听第 ${i + 1} 句`}><Icon name="speaker" /></button>}
                </div>
                <div style={{ lineHeight: 2.8 }}>{x.before} <input aria-label={`第 ${i + 1} 空`} value={b[i] ?? ""} onChange={(e) => { setB(setAt(b, i, e.target.value)); setChecked(false); }} style={blank(i)} /> {x.after}</div>
              </div>
            ))}
          </section>
        )}

        {step === 3 && (
          <section className="rise" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {lesson.tasks.map((t, i) => (
              <div key={i} style={{ ...card, gap: 10, fontSize: 17 }}>
                <div style={{ fontWeight: 600 }}>{t.ask}</div>
                <div>你想回答:{t.say}</div>
                <div className="cap">试着用上 <b style={{ color: "var(--p)" }}>{t.word}</b></div>
                <div className="row" style={{ gap: 8 }}>
                  <input className="in" type="text" aria-label={`第 ${i + 1} 个回答`} placeholder="用英语回答……" value={ta[i] ?? ""} onChange={(e) => setTa(setAt(ta, i, e.target.value))} />
                  <button className="solid round" onClick={() => listen("en-US", (v) => setTa((p) => setAt(p, i, v)), setNote)} aria-label="语音输入"><Icon name="mic" /></button>
                </div>
                <Feedback zh={t.say} reference={t.sample} word={t.word} answer={ta[i] ?? ""} onResult={(pass) => record(t.word, pass ? "认识" : "模糊", "speak")} />
                {fb && <div style={{ padding: 14, borderRadius: 14, background: "var(--ok-soft)" }}><div className="cap" style={{ color: "var(--ok)", fontWeight: 600 }}>参考说法</div>{t.sample}</div>}
              </div>
            ))}
            <div className="cap">{note}</div>
          </section>
        )}


        <div className="actionbar">
          <div style={{ fontWeight: 600, color: hintColor }}>{hint}</div>
          <div className="row" style={{ gap: 8, flexShrink: 0 }}>
            {sec && <button className="solid btn" onClick={sec.a}>{sec.l}</button>}
            {step < 3 ? (
              <button className="solid tint btn" onClick={() => { if (step === 0) finishRead(); setStep(step + 1); setNote(""); }}>{["开始练习", "下一步", "下一步"][step]}</button>
            ) : (
              <Link className="solid tint btn" href="/studio" onClick={finish}>完成</Link>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
