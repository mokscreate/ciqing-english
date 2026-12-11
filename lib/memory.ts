// 记忆引擎:从练习记录推出每个词记到什么程度、哪天该复习,以及今天的任务和连续打卡。
// 全是纯函数,方便单独测试(npm test)。日期按本机时区算。

export type Rating = "认识" | "模糊" | "忘记";
export type RatingEvent = { word: string; rating: string; from?: string; at: string };
export type Intro = { word: string; at: string };
export type Activity = { type: ActivityType; ref?: string; words?: string[]; at: string };
export const ACTIVITY_TYPES = ["lesson", "novel", "drama", "retell", "talk"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

// 记忆等级对应的间隔天数。答对升一级,模糊退一级,忘记回到 0。
export const INTERVALS = [0, 1, 2, 4, 7, 15, 30, 60];
export const KNOWN_BOX = 5;

export type State = { word: string; box: number; due: string; lapses: number; seen: number; lastForgot: string };
export type Mode = "认词" | "填词" | "造句";

export function dayOf(at: string | number | Date): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayOf(new Date(y, m - 1, d + n, 12));
}

export function states(ratings: RatingEvent[], intros: Intro[]): Map<string, State> {
  const events = [
    ...intros.map((i) => ({ word: i.word, at: i.at, rating: "" })),
    ...ratings,
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const map = new Map<string, State>();
  for (const e of events) {
    const key = e.word.toLowerCase();
    const day = dayOf(e.at);
    let s = map.get(key);
    if (!s) {
      // 刚见过的词第二天开始复习。
      s = { word: e.word, box: 0, due: addDays(day, 1), lapses: 0, seen: 0, lastForgot: "" };
      map.set(key, s);
    }
    if (!e.rating) continue;
    s.seen++;
    if (e.rating === "忘记") {
      if (s.lastForgot !== day) s.lapses++;
      s.lastForgot = day;
      s.box = 0;
      s.due = day;
    } else if (e.rating === "模糊") {
      s.box = Math.max(1, s.box - 1);
      s.due = addDays(day, 1);
    } else if (e.rating === "认识") {
      if (s.lastForgot === day) {
        // 当天刚忘过,马上答对不算记住,明天再看。
        s.box = Math.max(s.box, 1);
        s.due = addDays(day, 1);
      } else if (s.box === 0 || day >= s.due) {
        // 没到期就连点「认识」不升级。
        s.box = Math.min(s.box + 1, INTERVALS.length - 1);
        s.due = addDays(day, INTERVALS[s.box]);
      }
    }
  }
  return map;
}

export const isKnown = (s: State) => s.box >= KNOWN_BOX;
export const isHard = (s: State) => s.lapses >= 2 && s.box < 3;
// 题型随熟练度加难:先认得出,再拼得出,最后说得出整句。
export const modeOf = (box: number): Mode => (box <= 1 ? "认词" : box <= 3 ? "填词" : "造句");

export function dueWords(map: Map<string, State>, today: string): State[] {
  return [...map.values()]
    .filter((s) => s.due <= today)
    .sort((a, b) => Number(isHard(b)) - Number(isHard(a)) || a.due.localeCompare(b.due) || a.box - b.box);
}

export const PACES = ["轻松", "标准", "冲刺"] as const;
export type Pace = (typeof PACES)[number];
export const PACE: Record<Pace, { review: number; fresh: number; minutes: number }> = {
  轻松: { review: 15, fresh: 5, minutes: 15 },
  标准: { review: 30, fresh: 10, minutes: 30 },
  冲刺: { review: 60, fresh: 20, minutes: 50 },
};

export type Task = { id: "review" | "fresh" | "read" | "speak"; name: string; done: number; target: number; finished: boolean; note?: string };

type Log = { ratings: RatingEvent[]; activity: Activity[]; intros?: Intro[] };

const onDay = <T extends { at: string }>(list: T[], day: string) => list.filter((x) => dayOf(x.at) === day);
const unique = (words: string[]) => new Set(words.map((w) => w.toLowerCase())).size;

function counts(log: Log, day: string) {
  const ratings = onDay(log.ratings, day);
  const acts = onDay(log.activity, day);
  return {
    reviewed: unique(ratings.filter((r) => r.from === "review").map((r) => r.word)),
    fresh: unique(acts.filter((a) => a.type === "lesson" || a.type === "novel").flatMap((a) => a.words ?? [])),
    read: acts.filter((a) => a.type === "novel").length,
    speak: acts.filter((a) => a.type === "talk" || a.type === "retell" || a.type === "drama").length,
    lessons: acts.filter((a) => a.type === "lesson").length,
  };
}

export function todayTasks(log: Log, intros: Intro[], pace: Pace, today: string): Task[] {
  const c = counts(log, today);
  const due = dueWords(states(log.ratings, intros), today).length;
  const goal = PACE[pace];
  // 复习目标 = 今天实际该复习的量,封顶为档位上限。
  const review = Math.min(goal.review, c.reviewed + due);
  const task = (id: Task["id"], name: string, done: number, target: number, note?: string): Task => ({ id, name, done: Math.min(done, target), target, finished: done >= target, ...(note ? { note } : {}) });
  // 欠的复习超过两天的量时,新词减半,先别让雪球越滚越大。
  const behind = c.reviewed + due > goal.review * 2;
  return [
    task("review", "复习到期的词", c.reviewed, review, due > goal.review ? `一共欠 ${due} 个,忘过多的排在前面` : undefined),
    task("fresh", "学一批新词", c.fresh, behind ? Math.ceil(goal.fresh / 2) : goal.fresh, behind ? "复习欠得多,今天新词减半" : undefined),
    task("read", "读一节名著", c.read, 1),
    task("speak", "开口练一次", c.speak, 1),
  ];
}

// 打卡标准:当天复习满 10 个词,或完整做完任意一项练习。
export function active(log: Log, day: string): boolean {
  const c = counts(log, day);
  if (c.reviewed >= 10 || c.read + c.speak + c.lessons > 0) return true;
  // 到期的本来就不到 10 个:那天全部复习完了也算。
  if (!c.reviewed || !log.intros) return false;
  const until = <T extends { at: string }>(list: T[]) => list.filter((x) => dayOf(x.at) <= day);
  return dueWords(states(until(log.ratings), until(log.intros)), day).length === 0;
}

export function streak(log: Log, today: string): number {
  let day = active(log, today) ? today : addDays(today, -1);
  let n = 0;
  while (active(log, day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

// 最近若干天的合计。答对率只看每个词每天第一次复习,避免忘了重练把比例拉高。
export function summaryOfDays(log: Log, today: string, days: number) {
  const list = Array.from({ length: days }, (_, i) => addDays(today, -i));
  const each = list.map((day) => counts(log, day));
  const first = new Map<string, string>();
  for (const r of [...log.ratings].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const day = dayOf(r.at);
    const key = `${day}|${r.word.toLowerCase()}`;
    if (r.from === "review" && list.includes(day) && !first.has(key)) first.set(key, r.rating);
  }
  const total = (k: "reviewed" | "fresh" | "read" | "speak") => each.reduce((n, c) => n + c[k], 0);
  return {
    reviewed: total("reviewed"),
    fresh: total("fresh"),
    read: total("read"),
    speak: total("speak"),
    days: list.filter((day) => active(log, day)).length,
    accuracy: first.size ? Math.round(([...first.values()].filter((x) => x === "认识").length / first.size) * 100) : null,
  };
}

// 用最近几次理解题的正确率判断课文难度合不合适。
export function levelAdvice(recent: { right: number; total: number }[]): { kind: "none" | "up" | "down" | "keep"; text: string } {
  if (recent.length < 3) return { kind: "none", text: `读完课文做理解题,做满 3 篇后这里会判断难度合不合适(现在 ${recent.length} 篇)。` };
  const rate = recent.reduce((n, s) => n + s.right, 0) / recent.reduce((n, s) => n + s.total, 0);
  const pct = Math.round(rate * 100);
  if (rate >= 0.9) return { kind: "up", text: `最近 ${recent.length} 篇理解题正确率 ${pct}%,偏容易了,可以把英语水平调高一档。` };
  if (rate <= 0.55) return { kind: "down", text: `最近 ${recent.length} 篇理解题正确率 ${pct}%,偏难,建议调低一档,或每篇少放几个新词。` };
  return { kind: "keep", text: `最近 ${recent.length} 篇理解题正确率 ${pct}%,难度合适。` };
}

// 最近若干天每天做了几类事(0–4),给打卡格子用。
export function calendar(log: Log, today: string, days = 28): { day: string; level: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - days + 1);
    const c = counts(log, day);
    return { day, level: [c.reviewed > 0, c.fresh > 0, c.read > 0, c.speak > 0].filter(Boolean).length };
  });
}
