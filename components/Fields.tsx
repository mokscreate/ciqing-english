"use client";
import { useState } from "react";
import { AGES, COUNTS, LEVELS, SOURCES, type Settings } from "@/lib/settings";
import type { Save } from "@/lib/useSettings";
import { speak, useNaturalVoice } from "@/lib/voice";
import { FreqChips } from "@/components/FreqChips";
import { PACE, PACES } from "@/lib/memory";

const GENRES = ["悬疑推理", "冒险", "奇幻", "科幻", "爱情", "成长", "动物"];

export function Pick<T extends string | number>({ options, value, onPick, label }: { options: readonly T[]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <>
      <div className="cap">{label}</div>
      <div className="wrap" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o} className="chip fx" aria-pressed={value === o} onClick={() => onPick(o)} style={{ background: value === o ? "var(--p)" : "var(--soft)", color: value === o ? "#fff" : "var(--ink)" }}>{o}</button>
        ))}
      </div>
    </>
  );
}

export function DifficultyFields({ s, save }: { s: Settings; save: Save }) {
  const likes = s.likes.split("、").filter(Boolean);
  const toggle = (g: string) => save({ likes: (likes.includes(g) ? likes.filter((x) => x !== g) : [...likes, g]).join("、") });
  return (
    <>
      <Pick label="年龄段" options={AGES} value={s.age} onPick={(age) => save({ age })} />
      <Pick label="英语水平" options={LEVELS} value={s.level} onPick={(level) => save({ level })} />
      <div className="cap">喜欢的题材(可多选,也可以自己写,用顿号分开)</div>
      <div className="wrap">
        {GENRES.map((g) => (
          <button key={g} className="chip fx" aria-pressed={likes.includes(g)} onClick={() => toggle(g)} style={{ background: likes.includes(g) ? "var(--p)" : "var(--soft)", color: likes.includes(g) ? "#fff" : "var(--ink)" }}>{g}</button>
        ))}
      </div>
      <input className="in" type="text" value={s.likes} onChange={(e) => save({ likes: e.target.value })} aria-label="喜欢的题材" placeholder="例如 悬疑推理、职场" />
    </>
  );
}

export function PrefFields({ s, save }: { s: Settings; save: Save }) {
  const [voice, setVoice] = useState("");
  const voiced = useNaturalVoice();
  return (
    <>
      <Pick label="默认从哪些词里背" options={SOURCES} value={s.source} onPick={(source) => save({ source })} />
      <div className="cap">顽固词先背哪几档词频</div>
      <FreqChips selected={s.freq} onToggle={(g) => save({ freq: s.freq.includes(g) ? s.freq.filter((x) => x !== g) : [...s.freq, g] })} />
      <Pick label="每天任务量" options={PACES} value={s.pace} onPick={(pace) => save({ pace })} />
      <div className="cap">{s.pace}:复习最多 {PACE[s.pace].review} 词,新词 {PACE[s.pace].fresh} 个,读一节,开口一次,约 {PACE[s.pace].minutes} 分钟。</div>
      <Pick label="一篇练几个词" options={COUNTS} value={s.count} onPick={(count) => save({ count })} />
      {voiced && (
        <>
          <div className="row" style={{ justifyContent: "space-between" }}><span>朗读语速</span><span className="cap">{s.rate} 倍</span></div>
          <input type="range" min={0.6} max={1.4} step={0.1} value={s.rate} onChange={(e) => save({ rate: parseFloat(e.target.value) })} aria-label="朗读语速" style={{ width: "100%", height: 32, accentColor: "var(--p)", cursor: "pointer" }} />
          <div className="row">
            <button className="solid btn" onClick={() => setVoice(speak("The speaker tried to instruct us on how to craft a proposal.", s.rate))}>试听</button>
            <span className="cap">{voice}</span>
          </div>
        </>
      )}
    </>
  );
}
