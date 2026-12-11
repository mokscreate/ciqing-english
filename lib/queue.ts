// 顽固词的背诵顺序:高频 → 中频 → 还没分级的;同级里先排最近没学过的,再按墨墨学习次数。
import type { Grade, Grades } from "./grades";
import { loadLog } from "./log";
import { allRecords, isSticking } from "./memo";
import { dayOf, states } from "./memory";
import { readData } from "./store";
import { cleanSettings, DEFAULT_SETTINGS } from "./settings";

export type Queued = { word: string; times: number; grade?: Grade };

const RANK: Record<string, number> = { 高: 0, 中: 1, 未分: 2, 低: 3, 专业: 4 };

// picked 不传时用设置里保存的词频档;还没标注的新词算中频。
export async function stubbornQueue(picked?: Grade[]): Promise<{ words: Queued[]; setAside: Set<string> }> {
  const freq = picked ?? cleanSettings(await readData("settings", DEFAULT_SETTINGS).catch(() => DEFAULT_SETTINGS)).freq;
  const grades = await readData<Grades>("grades", {});
  const { ratings, intros } = await loadLog();
  const memory = states(ratings, intros);
  const today = dayOf(Date.now());
  const used = new Map<string, number>();
  for (const i of intros) used.set(i.word.toLowerCase(), (used.get(i.word.toLowerCase()) ?? 0) + 1);
  const all: Queued[] = (await allRecords()).items.filter(isSticking).map((r) => ({ word: r.voc_spelling, times: r.study_count ?? 0, grade: grades[r.voc_spelling.toLowerCase()]?.g }));
  const aside = (w: Queued) => !freq.includes(w.grade ?? "中");
  const sortKey = (w: Queued) => {
    const k = w.word.toLowerCase();
    const state = memory.get(k);
    // 还没到复习日的排后面;忘过又没巩固的提前。
    const waiting = state && state.due > today ? 1 : 0;
    const weak = state && state.lapses && state.box < 3 ? -Math.min(state.lapses, 3) : 0;
    return [waiting, RANK[w.grade ?? "未分"], weak, used.get(k) ?? 0, -w.times];
  };
  const words = all
    .filter((w) => !aside(w))
    .map((w) => ({ w, s: sortKey(w) }))
    .sort((a, b) => a.s.reduce((d, v, i) => d || v - b.s[i], 0))
    .map((x) => x.w);
  return { words, setAside: new Set(all.filter(aside).map((w) => w.word.toLowerCase())) };
}
