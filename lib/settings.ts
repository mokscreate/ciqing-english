import { GRADES, type Grade } from "./grades";
import { PACES, type Pace } from "./memory";

// 长期保存的默认设置(开启页和「我的」里改),存在本机 data/settings.json。
export const AGES = ["14–16 岁", "16–18 岁", "18–22 岁", "22 岁以上"] as const;
export const LEVELS = ["四级", "六级", "雅思 5–5.5", "雅思 6–6.5", "雅思 7 以上"] as const;
export const COUNTS = [5, 10, 15, 20] as const;
export const SOURCES = ["顽固", "全部", "专业", "日常"] as const;
export const STEPS = ["difficulty", "prefs", "book"] as const;
export type Step = (typeof STEPS)[number];
export const SWAPS = ["自然", "多换"] as const;
export type Swap = (typeof SWAPS)[number];

export type Settings = {
  age: (typeof AGES)[number];
  level: (typeof LEVELS)[number];
  likes: string;
  count: number;
  zh: boolean;
  rate: number;
  source: (typeof SOURCES)[number];
  book: string;
  freq: Grade[]; // 顽固词里要背哪几档词频
  swap: Swap; // 名著小说版的换词力度
  pace: Pace; // 每天的任务量
  confirmed: Step[]; // 本人确认过的设置项
  ready: boolean; // 开启页走完了没有
};

export const DEFAULT_SETTINGS: Settings = { age: "18–22 岁", level: "雅思 6–6.5", likes: "", count: 10, zh: true, rate: 1, source: "顽固", book: "", freq: ["高"], swap: "自然", pace: "标准", confirmed: [], ready: false };

export function cleanSettings(v: unknown): Settings {
  const o = (v ?? {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const rate = Number(o.rate);
  return {
    age: AGES.find((a) => a === o.age) ?? d.age,
    level: LEVELS.find((l) => l === o.level) ?? d.level,
    likes: String(o.likes ?? "").slice(0, 100),
    count: COUNTS.find((c) => c === o.count) ?? d.count,
    zh: typeof o.zh === "boolean" ? o.zh : d.zh,
    rate: rate >= 0.6 && rate <= 1.4 ? rate : d.rate,
    source: SOURCES.find((s) => s === o.source) ?? d.source,
    book: String(o.book ?? "").slice(0, 20),
    freq: Array.isArray(o.freq) ? GRADES.filter((g) => (o.freq as unknown[]).includes(g)) : d.freq,
    swap: SWAPS.find((w) => w === o.swap) ?? d.swap,
    pace: PACES.find((x) => x === o.pace) ?? d.pace,
    confirmed: STEPS.filter((s) => Array.isArray(o.confirmed) && o.confirmed.includes(s)),
    ready: o.ready === true,
  };
}
