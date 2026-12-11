import { NextResponse, type NextRequest } from "next/server";
import { sentences } from "@/lib/cards";
import type { Grades } from "@/lib/grades";
import { askJson, llmBlocked } from "@/lib/llm";
import { loadLog } from "@/lib/log";
import { addDays, calendar, dayOf, isHard, isKnown, levelAdvice, states, summaryOfDays } from "@/lib/memory";
import type { ReadingScore } from "@/lib/scene";
import { readData, updateData } from "@/lib/store";

// 词境自己记下的学习情况:记忆分布、未来到期、最近一周、阅读正确率、难词本。
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Tip = { root: string; link: string; phrase: string; confuse: string };

export async function GET() {
  try {
    const { ratings, activity, intros, saved, added } = await loadLog();
    const today = dayOf(Date.now());
    const all = [...states(ratings, intros).values()];
    const grades = await readData<Grades>("grades", {});
    const tips = await readData<Record<string, Tip>>("tips", {});
    const scores = await readData<ReadingScore[]>("reading", []);
    const hard = all.filter(isHard).sort((a, b) => b.lapses - a.lapses);
    const found = new Map([...added.map((a) => [a.word.toLowerCase(), a.meaning] as const), ...saved.flatMap((l) => l.lesson.words.map((w) => [w.word.toLowerCase(), w.meaning] as const))]);
    return NextResponse.json({
      ok: true,
      total: all.length,
      known: all.filter(isKnown).length,
      hard: hard.map((s) => { const k = s.word.toLowerCase(); return { word: s.word, lapses: s.lapses, meaning: grades[k]?.m || found.get(k) || "", tip: tips[k] ?? null }; }),
      forecast: Array.from({ length: 7 }, (_, i) => { const day = addDays(today, i); return { day, count: all.filter((s) => (i ? s.due === day : s.due <= day)).length }; }),
      week: summaryOfDays({ ratings, activity, intros }, today, 7),
      calendar: calendar({ ratings, activity }, today),
      reading: { count: scores.length, advice: levelAdvice(scores.slice(-5)) },
    });
  } catch {
    return NextResponse.json({ ok: false });
  }
}

const TIP = `你帮中国学习者记住一个总忘的英语单词。全部用中文说明,简短具体,不要编造不存在的词源。
root:词根词缀拆解;没有可靠的词根就给一个读音或字形联想,并说明是联想。
link:一个日常生活里的记忆画面,一句话,直接体现最常用的那个词义;不要为了串起词根硬编离奇情节。
phrase:2 个最常用的搭配,英文加中文。
confuse:最容易混的词和区别;没有就填空字符串。
只输出 json 对象:{"root":"","link":"","phrase":"","confuse":""}`;

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { word?: unknown };
  const word = String(b.word ?? "").trim().slice(0, 40);
  if (!word) return NextResponse.json({ ok: false }, { status: 400 });
  const key = word.toLowerCase();
  const cached = (await readData<Record<string, Tip>>("tips", {}))[key];
  if (cached) return NextResponse.json({ ok: true, tip: cached });
  const blocked = llmBlocked();
  if (blocked) return NextResponse.json({ ok: false, reason: blocked });
  const example = (await sentences([{ word, box: 0 }], (await loadLog()).saved).catch(() => new Map())).get(key)?.en ?? "";
  const r = await askJson(TIP, `单词:${word}${example ? `\n学习者见过它的句子:${example}` : ""}`);
  if ("error" in r) return NextResponse.json({ ok: false, reason: r.error });
  const d = r.data as Record<string, unknown>;
  const tip: Tip = { root: String(d.root ?? ""), link: String(d.link ?? ""), phrase: Array.isArray(d.phrase) ? d.phrase.join(";") : String(d.phrase ?? ""), confuse: String(d.confuse ?? "") };
  if (!tip.link && !tip.root) return NextResponse.json({ ok: false, reason: "没有生成出来,请再试一次。" });
  await updateData<Record<string, Tip>>("tips", {}, (all) => ({ ...all, [key]: tip }));
  return NextResponse.json({ ok: true, tip });
}
