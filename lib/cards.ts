// 复习卡的例句:优先用自己读过的课文原句。熟练度上来以后轮换不同的句子,
// 免得记住的是那一句话而不是那个词。不够的让模型编一张,编过的存下来不重复花额度。
import { matcher } from "./forms";
import type { Saved } from "./history";
import { learner } from "./lessonGen";
import { askJson, llmBlocked } from "./llm";
import { reviewWords, type Added } from "./log";
import { pickSentence, type Sentence } from "./rotate";
import { readData, updateData } from "./store";

export type { Sentence };
type Made = Record<string, { en: string; zh: string }>;

const SYSTEM = `你给一位中国的英语学习者编复习卡,每个单词一张。
zh 是一句中国人平时会说的短句,内容要是日常生活、学习或工作里真会遇到的事,不要为了有趣编离奇情节,不要翻译腔;en 是对应的地道英文,用上这个单词。一句只练一个知识点。
只输出 json 对象,格式:{"cards":[{"word":"...","zh":"...","en":"..."}]}`;

async function make(words: string[]): Promise<Made> {
  if (!words.length || llmBlocked()) return {};
  const r = await askJson(SYSTEM, `${await learner(false)}除目标词外,用词和句式匹配这个水平。\n单词:${words.join(", ")}`);
  if ("error" in r) return {};
  const cards = (r.data as { cards?: { word?: unknown; zh?: unknown; en?: unknown }[] })?.cards ?? [];
  const out: Made = {};
  for (const c of cards) if (typeof c.word === "string" && typeof c.zh === "string" && typeof c.en === "string" && matcher(c.en)(c.word)) out[c.word.toLowerCase()] = { en: c.en, zh: c.zh };
  if (Object.keys(out).length) await updateData<Made>("cards", {}, (all) => ({ ...all, ...out }));
  return out;
}

// 自己读到过的句子:点词加入的原句,加上课文里含这个词、长度适合做卡片的句子。
function seen(word: string, saved: Saved[], added: Map<string, Added>): Sentence[] {
  const key = word.toLowerCase();
  const list: Sentence[] = [];
  const own = added.get(key);
  if (own?.zh && own.en) list.push({ en: own.en, zh: own.zh, from: own.from, meaning: own.meaning });
  // saved 最新的在前。
  for (const l of saved) {
    const info = l.lesson.words.find((w) => w.word.toLowerCase() === key);
    if (!info) continue;
    const line = l.lesson.lines.find((x) => matcher(x.en)(word) && x.en.length <= 170);
    if (line && !list.some((s) => s.en === line.en)) list.push({ en: line.en, zh: line.zh, from: l.lesson.title, meaning: info.meaning });
  }
  return list;
}

export async function sentences(items: { word: string; box: number }[], saved: Saved[]): Promise<Map<string, Sentence>> {
  const added = new Map((await reviewWords()).map((a) => [a.word.toLowerCase(), a]));
  const cache = await readData<Made>("cards", {});
  const have = items.map((i) => ({ ...i, key: i.word.toLowerCase(), list: seen(i.word, saved, added) }));
  // 一句都没有的要编;熟练度 2 以上只有一句的,再编一句换着考。
  const missing = have.filter((h) => !cache[h.key] && (h.list.length === 0 || (h.box >= 2 && h.list.length < 2)));
  const fresh = await make(missing.sort((a, b) => a.list.length - b.list.length).slice(0, 20).map((h) => h.key));
  const found = new Map<string, Sentence>();
  for (const h of have) {
    const made = fresh[h.key] ?? cache[h.key];
    const meaning = h.list[0]?.meaning ?? added.get(h.key)?.meaning;
    const s = pickSentence(made ? [...h.list, { ...made, from: "", meaning }] : h.list, h.box);
    if (s) found.set(h.key, s);
  }
  return found;
}
