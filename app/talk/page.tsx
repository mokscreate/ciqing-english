"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { NextTask } from "@/components/NextTask";
import { logActivity } from "@/lib/activity";
import { saveRating } from "@/lib/rating";
import type { Ask, Judged, Scene } from "@/lib/talk";
import { listen, speak, useNaturalVoice } from "@/lib/voice";

type Turn = { ask: Ask; answer?: string; judged?: Judged; repeated?: boolean };
const post = (body: object) => fetch("/api/talk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ ok: false, reason: "请求失败,请检查网络。" }));
const bubble = { padding: "14px 16px", borderRadius: 20, maxWidth: "88%", display: "flex", flexDirection: "column" as const, gap: 6 };
// 跟读对照:忽略大小写和标点,看说对了多少个词。
const norm = (s: string) => s.toLowerCase().match(/[a-z']+/g) ?? [];
const match = (said: string, target: string) => {
  const a = new Set(norm(said));
  const t = norm(target);
  return t.length ? t.filter((w) => a.has(w)).length / t.length : 0;
};

export default function TalkPage() {
  const [scene, setScene] = useState<Scene | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [max, setMax] = useState(5);
  const [text, setText] = useState("");
  const [help, setHelp] = useState(0);
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [showZh, setShowZh] = useState(false);
  const voiced = useNaturalVoice();
  const ref = useRef("");
  const bottom = useRef<HTMLDivElement>(null);

  const start = useCallback(async () => {
    setError("");
    setScene(null);
    setTurns([]);
    const id = new URLSearchParams(window.location.search).get("id") ?? "";
    ref.current = `${id || "free"}-${Date.now()}`;
    const d = await post({ action: "start", id });
    if (!d.ok) return setError(d.reason);
    setScene(d.scene);
    setMax(d.turns);
    setTurns([{ ask: d.first }]);
  }, []);
  const started = useRef(false);
  useEffect(() => { if (!started.current) { started.current = true; start(); } }, [start]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [turns.length, busy]);

  const answered = turns.filter((t) => t.judged).length;
  const finished = answered >= max;
  const current = turns[turns.length - 1];
  const used = [...new Set(turns.flatMap((t) => t.judged?.used ?? []))];

  const send = async () => {
    if (!scene || !current || !text.trim() || busy) return;
    setBusy(true);
    setNote("");
    const history = turns.flatMap((t) => [{ who: "对方", text: t.ask.en }, ...(t.answer ? [{ who: "我", text: t.answer }] : [])]);
    const last = answered + 1 >= max;
    const d = await post({ scene, history, answer: text.trim(), last });
    setBusy(false);
    if (!d.ok) return setNote(d.reason);
    const judged: Judged = d.judged;
    // 说中文求助时这一轮不算,照着英文再说一遍。
    if (judged.fromChinese) {
      setAgain("");
      return setTurns((list) => list.map((t, i) => (i === list.length - 1 ? { ...t, judged: undefined, answer: undefined, ask: { ...t.ask, sample: judged.better, idea: "照着下面这句说一遍" } } : t))), setHelp(2), setText("");
    }
    setTurns((list) => [...list.map((t, i) => (i === list.length - 1 ? { ...t, answer: text.trim(), judged } : t)), { ask: d.next }]);
    // 看过英文示例再照抄,不算自己会说,只记模糊。
    judged.used.forEach((w) => saveRating(w, judged.pass && help < 2 ? "认识" : "模糊", "talk"));
    setText("");
    setHelp(0);
    setAgain("");
    if (answered + 1 >= 3) logActivity("talk", ref.current, [...used, ...judged.used]);
  };

  const say = (en: string) => voiced && <button className="solid round" onClick={() => setNote(speak(en))} aria-label="朗读"><Icon name="speaker" /></button>;

  return (
    <div className="immersive">
      <main>
        <div className="row" style={{ gap: 16 }}>
          <Link className="solid round" href="/studio" aria-label="关闭,回到语境"><Icon name="close" size={20} sw={2.4} /></Link>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={answered} style={{ flex: 1, height: 10, borderRadius: 999, background: "var(--soft)", overflow: "hidden" }}>
            <div className="bar" style={{ height: "100%", width: `${(answered / max) * 100}%`, borderRadius: 999, background: "var(--p)" }} />
          </div>
          <span className="sub">{answered} / {max}</span>
        </div>

        {!scene && !error && <div className="sub" role="status" style={{ textAlign: "center", padding: 40 }}>正在布置场景……</div>}
        {error && (
          <div className="card" style={{ alignItems: "center" }}>
            <div className="t" role="alert">{error}</div>
            <button className="solid tint btn" onClick={start}>重试</button>
          </div>
        )}

        {scene && (
          <>
            <header className="rise">
              <div className="cap">口语陪练 · 你演{scene.me},对方是{scene.role}</div>
              <h1 className="h1" style={{ marginTop: 4, fontSize: 26 }}>{scene.title}</h1>
              <div className="sub">{scene.goal}</div>
              <div className="wrap" style={{ marginTop: 10 }}>
                {scene.words.map((w) => <span key={w} className="pill" style={{ background: used.includes(w) ? "var(--ok-soft)" : "var(--soft)", color: used.includes(w) ? "var(--ok)" : "var(--ink)" }}>{used.includes(w) ? "✓ " : ""}{w}</span>)}
              </div>
            </header>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {turns.map((t, i) => (
                <div key={i} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ ...bubble, alignSelf: "flex-start", background: "#fff", border: "1px solid var(--line)" }}>
                    <div className="row" style={{ justifyContent: "space-between" }}><span style={{ fontSize: 17 }}>{t.ask.en}</span>{say(t.ask.en)}</div>
                    {showZh && <div className="sub">{t.ask.zh}</div>}
                  </div>
                  {t.answer && <div style={{ ...bubble, alignSelf: "flex-end", background: "var(--p)", color: "#fff", fontSize: 17 }}>{t.answer}</div>}
                  {t.judged && (
                    <div style={{ ...bubble, alignSelf: "flex-end", background: t.judged.pass ? "var(--ok-soft)" : "var(--a-soft)" }}>
                      <div style={{ fontWeight: 600, color: t.judged.pass ? "var(--ok)" : "var(--a-text)" }}>{t.judged.pass ? "说得通" : "改一下"}</div>
                      {t.judged.better && t.judged.better !== t.answer && <div className="row" style={{ justifyContent: "space-between" }}><span style={{ fontWeight: 600 }}>{t.judged.better}</span>{say(t.judged.better)}</div>}
                      <div className="sub">{t.judged.why}</div>
                    </div>
                  )}
                </div>
              ))}
              {busy && <div className="sub" role="status">对方在想……</div>}
            </div>

            {!finished && current && (
              <section className="card">
                {(() => {
                  const prev = turns[turns.length - 2];
                  const better = prev?.judged && !prev.judged.pass ? prev.judged.better : "";
                  if (!better) return null;
                  const score = match(again, better);
                  return (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, borderBottom: "1px solid var(--line)", paddingBottom: 12 }}>
                      <div className="cap">先把改好的那句说一遍:<b>{better}</b></div>
                      <div className="row" style={{ gap: 8 }}>
                        <input className="in" type="text" value={again} onChange={(e) => setAgain(e.target.value)} aria-label="跟说改好的句子" placeholder="跟着说或打一遍" />
                        <button className="solid round" onClick={() => listen("en-US", setAgain, setNote)} aria-label="语音跟说"><Icon name="mic" /></button>
                      </div>
                      {!!again.trim() && <div className="cap" role="status" style={{ color: score >= 0.85 ? "var(--ok)" : "var(--a-text)" }}>{score >= 0.85 ? "跟上了" : `对上了 ${Math.round(score * 100)}% 的词`}</div>}
                    </div>
                  );
                })()}
                <div className="row" style={{ gap: 8 }}>
                  <input className="in" type="text" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) send(); }} aria-label="你的回答" placeholder="用英语回答;不会说就先打中文" />
                  <button className="solid round" onClick={() => listen("en-US", setText, setNote)} aria-label="语音回答"><Icon name="mic" /></button>
                </div>
                <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <button className="solid btn" onClick={() => setShowZh(!showZh)} aria-pressed={showZh}>{showZh ? "藏中文" : "看中文"}</button>
                    <button className="solid btn" onClick={() => setHelp(Math.min(help + 1, 2))} disabled={help >= 2}>{help ? "看示例" : "提示"}</button>
                  </div>
                  <button className="solid tint btn" onClick={send} disabled={busy || !text.trim()}>发送</button>
                </div>
                {help >= 1 && <div className="sub">可以这么答:{current.ask.idea}</div>}
                {help >= 2 && current.ask.sample && <div style={{ fontWeight: 600 }}>{current.ask.sample}</div>}
                {note && <div className="cap" role="alert">{note}</div>}
              </section>
            )}

            {finished && (
              <section className="card pop">
                <h2 className="t">这一场练完了</h2>
                <div className="sub">{max} 轮里 {turns.filter((t) => t.judged?.pass).length} 句一次说通,用上目标词 {used.length} / {scene.words.length} 个。</div>
                {turns.some((t) => t.judged && !t.judged.pass) && (
                  <>
                    <div className="cap">值得再念几遍的句子</div>
                    {turns.filter((t) => t.judged && !t.judged.pass).map((t, i) => <div key={i} style={{ fontWeight: 600 }}>{t.judged!.better}</div>)}
                  </>
                )}
                <div className="row" style={{ flexWrap: "wrap" }}>
                  <NextTask just="speak" />
                  <button className="solid btn" onClick={start}>换个场景再练</button>
                </div>
              </section>
            )}
            <div ref={bottom} />
          </>
        )}
      </main>
    </div>
  );
}
