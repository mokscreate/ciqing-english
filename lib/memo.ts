// 墨墨开放接口(只在服务端用)。文档:https://open.maimemo.com/
// 频控是 10 秒 20 次、60 秒 40 次,所以词本内容缓存 10 分钟。
import { createHash } from "node:crypto";
import { getKey } from "./keys";
import { readData, updateData, writeData } from "./store";

const base = () => process.env.MAIMEMO_API_BASE || "https://open.maimemo.com/open/api/v1/memo";

type Raw = Record<string, any>;

export type Notepad = { id: string; name: string; words: string[]; shape?: string };
export type StudyRecord = { voc_id?: string; voc_spelling: string; study_count?: number; next_study_date?: string; last_study_date?: string; first_study_date?: string; last_response?: string; tags?: string | string[] };

// 没配置 Token,或线上网站没设访问密码(等于公开)时,不读真实数据。本机运行只监听 127.0.0.1,不要求密码。
export function memoBlocked(): string {
  if (!getKey("MAIMEMO_API_TOKEN")) return "no-token";
  if (process.env.VERCEL && !process.env.SITE_PASSWORD) return "no-password";
  return "";
}

// 排队发请求,不超过墨墨的频控(10 秒 20 次、60 秒 40 次)。
const stamps: number[] = [];
async function throttle() {
  for (;;) {
    const now = Date.now();
    while (stamps.length && now - stamps[0] >= 60_000) stamps.shift();
    const recent = stamps.filter((t) => now - t < 10_000);
    if (stamps.length < 38 && recent.length < 18) return void stamps.push(now);
    const wait = stamps.length >= 38 ? stamps[0] + 60_000 - now : recent[0] + 10_000 - now;
    await new Promise((ok) => setTimeout(ok, wait + 50));
  }
}

async function call(path: string, body?: unknown): Promise<Raw> {
  await throttle();
  const r = await fetch(base() + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${getKey("MAIMEMO_API_TOKEN")}`, Accept: "application/json", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`http-${r.status}`);
  const raw = (await r.json()) as Raw;
  return raw.data ?? raw;
}

function wordsOf(n: Raw): string[] {
  const parsed: string[] = Array.isArray(n.list) ? n.list.map((x: Raw) => String(x?.data?.word ?? x?.word ?? "")) : [];
  const words = parsed.some(Boolean) ? parsed : String(n.content ?? "").split("\n").filter((l) => !/^\s*(#|\/\/)/.test(l));
  return [...new Set(words.map((w) => w.trim()).filter(Boolean))];
}

let cache: { at: number; items: Notepad[] } | null = null;

export async function notepads(): Promise<Notepad[]> {
  if (cache && Date.now() - cache.at < 600_000) return cache.items;
  const brief: Raw[] = (await call("/notepads?limit=10")).notepads ?? [];
  const items: Notepad[] = [];
  for (const b of brief) {
    const d = await call(`/notepads/${encodeURIComponent(b.id)}`);
    const full: Raw = d.notepad ?? d;
    const words = wordsOf(full);
    // 一个词都没读到时,记下返回结构(只有字段名和长度),方便排查。
    const shape = words.length ? undefined : `返回字段:${Object.keys(d).join(",")};词本字段:${Object.keys(full).join(",")};list ${full.list?.length ?? "无"};content ${full.content?.length ?? "无"}`;
    items.push({ id: String(b.id), name: String(b.title ?? "未命名"), words, shape });
  }
  cache = { at: Date.now(), items };
  return items;
}

// 换 Token 后清掉缓存,并读一次词本列表确认可用。
export async function checkMemo(): Promise<string> {
  cache = null;
  summaryCache = null;
  memory = null;
  try {
    await call("/notepads?limit=1");
    return "";
  } catch (e) {
    return e instanceof Error && e.message === "http-401" ? "墨墨 Token 不对或已过期。" : "暂时连不上墨墨。";
  }
}

// 接口一次最多给 1000 条,而且返回的并不按日期排序,没法翻页。
// 所以按「下次学习日期」切成区间:某段超过 1000 条就对半再切,直到每段能一次读完。
async function studyPage(filter: Record<string, unknown>): Promise<StudyRecord[]> {
  return (await call("/study/query_study_records", { ...filter, limit: 1000 })).records ?? [];
}

async function countOf(filter: Record<string, unknown>): Promise<number> {
  return Number((await call("/study/query_study_records", { ...filter, as_count: true })).count ?? 0);
}

const between = (a: number, b: number) => ({ next_study_date: { start: new Date(a).toISOString(), end: new Date(b).toISOString() } });

export type Records = { items: StudyRecord[]; total: number; at: number };

async function loadRecords(): Promise<Records> {
  const total = await countOf({});
  const seen = new Map<string, StudyRecord>();
  const visit = async (a: number, b: number, n: number): Promise<void> => {
    if (n <= 0) return;
    // 一小时内就超过 1000 条时切不动了,只能读一部分,会体现在「读到数 / 总数」里。
    if (n <= 1000 || b - a < 3_600_000) {
      (await studyPage(between(a, b))).forEach((r) => seen.set(r.voc_id ?? r.voc_spelling.toLowerCase(), r));
      return;
    }
    const mid = Math.floor((a + b) / 2);
    const left = await countOf(between(a, mid));
    await visit(a, mid, left);
    await visit(mid + 1, b, n - left);
  };
  const now = Date.now();
  const day = 86_400_000;
  const cuts = [Date.UTC(2000, 0, 1), now - 90 * day, now, now + 90 * day, now + 730 * day, Date.UTC(2400, 0, 1)];
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i] + (i ? 1 : 0);
    await visit(a, cuts[i + 1], await countOf(between(a, cuts[i + 1])));
  }
  return { items: [...seen.values()], total, at: Date.now() };
}

export const isSticking = (r: StudyRecord) => ([] as string[]).concat(r.tags ?? []).includes("STICKING");

export const CATEGORIES = ["熟知", "认识", "模糊", "忘记", "顽固", "未学"] as const;
export type Category = (typeof CATEGORIES)[number];

// 顽固标签优先,其余按最近一次的反馈归类。
export function categoryOf(r: StudyRecord): Category {
  if (isSticking(r)) return "顽固";
  if (([] as string[]).concat(r.tags ?? []).includes("WELL_FAMILIAR") || r.last_response === "WELL_FAMILIAR") return "熟知";
  if (!r.study_count) return "未学";
  if (r.last_response === "VAGUE") return "模糊";
  if (r.last_response === "FORGET") return "忘记";
  return "认识";
}

export const beijing = (t: number) => new Date(t + 8 * 3_600_000).toISOString().slice(0, 10);

export type Snapshot = { total: number; due: number } & Record<Category, number>;

export function snapshotOf(items: StudyRecord[]): Snapshot {
  const s = { total: items.length, due: 0, 熟知: 0, 认识: 0, 模糊: 0, 忘记: 0, 顽固: 0, 未学: 0 };
  const today = beijing(Date.now());
  for (const r of items) {
    s[categoryOf(r)]++;
    if (r.next_study_date && beijing(Date.parse(r.next_study_date)) <= today) s.due++;
  }
  return s;
}

// 全部记录读一遍要一两分钟(受频控限制),所以存一份在本机:10 分钟内直接用,
// 超过了先返回旧的,同时在后台重读。
type Stored = Records & { owner: string };
const owner = () => createHash("sha256").update(getKey("MAIMEMO_API_TOKEN")).digest("hex").slice(0, 12);
let memory: Stored | null = null;
let loading: Promise<Stored> | null = null;

function refresh(): Promise<Stored> {
  if (loading) return loading;
  const who = owner();
  loading = loadRecords()
    .then(async (r) => {
      const next = { ...r, owner: who };
      memory = next;
      summaryCache = null;
      // 本机保存和每天一份的进度快照;线上写不了文件,忽略。
      await writeData("records", next).catch(() => {});
      if (r.items.length >= r.total) await updateData<Record<string, Snapshot>>("snapshots", {}, (all) => ({ ...all, [beijing(r.at)]: snapshotOf(r.items) })).catch(() => {});
      return next;
    })
    .finally(() => (loading = null));
  return loading;
}

export async function allRecords(): Promise<Records> {
  if (memory?.owner !== owner()) memory = null;
  if (!memory) {
    const saved = await readData<Stored | null>("records", null).catch(() => null);
    if (saved?.owner === owner()) memory = saved;
  }
  if (!memory) return refresh();
  if (Date.now() - memory.at > 600_000) refresh().catch(() => {});
  return memory;
}

export type Summary = { at: string; due: number; sticking: number; books: number; read: number; total: number; hard: { name: string; times: number }[]; week: { label: string; count: number }[] };

let summaryCache: { at: number; data: Summary } | null = null;

const DAY = 86_400_000;

export async function summary(): Promise<Summary> {
  if (summaryCache && Date.now() - summaryCache.at < 600_000) return summaryCache.data;
  const now = Date.now();
  const books = ((await call("/notepads?limit=10")).notepads ?? []).length;
  const { items, total, at } = await allRecords();
  const stuck = items.filter(isSticking);
  const hard = stuck
    .map((r) => ({ name: r.voc_spelling, times: r.study_count ?? 0 }))
    .sort((a, b) => b.times - a.times)
    .slice(0, 30);
  // 今天含之前欠下的,后面 6 天只算当天到期的。
  const days = items.flatMap((r) => (r.next_study_date ? [beijing(Date.parse(r.next_study_date))] : []));
  const week: Summary["week"] = [];
  for (let i = 0; i < 7; i++) {
    const day = beijing(now + i * DAY);
    const count = days.filter((d) => (i ? d === day : d <= day)).length;
    week.push({ label: i ? "日一二三四五六"[new Date(day).getUTCDay()] : "今", count });
  }
  const data = { at: new Date(at).toISOString(), due: week[0].count, sticking: stuck.length, books, read: items.length, total, hard, week };
  summaryCache = { at: now, data };
  return data;
}

export async function appendCloudWords(title: string, words: string[]) {
  const matches: Raw[] = [];
  for (let offset = 0; ; offset += 10) {
    const page: Raw[] = (await call(`/notepads?limit=10&offset=${offset}`)).notepads ?? [];
    matches.push(...page.filter((item) => item.type === "NOTEPAD" && item.status !== "DELETED" && item.title === title));
    if (page.length < 10) break;
  }
  if (matches.length > 1) throw new Error("duplicate-notepad-title");
  const path = matches.length ? `/notepads/${encodeURIComponent(matches[0].id)}` : "/notepads";
  const existing = matches.length ? (await call(path)).notepad : { title, brief: "", tags: [], status: "UNPUBLISHED", content: "" };
  if (!existing || typeof existing.content !== "string") throw new Error("missing-notepad-content");
  const present = new Set(wordsOf(existing).map((word) => word.toLowerCase()));
  const added = [...new Set(words)].filter((word) => !present.has(word.toLowerCase()));
  if (!added.length) return;
  const content = existing.content + (existing.content && !existing.content.endsWith("\n") ? "\n" : "") + added.join("\n");
  const result = await call(path, { notepad: { title, brief: existing.brief, tags: existing.tags, status: existing.status, content } });
  if (!result.notepad?.id || !added.every((word) => wordsOf(result.notepad).some((saved) => saved.toLowerCase() === word.toLowerCase()))) {
    throw new Error("notepad-write-unconfirmed");
  }
  cache = null;
}
