import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, calendar, dayOf, dueWords, modeOf, states, streak, todayTasks, type Activity, type RatingEvent } from "../lib/memory.ts";

const at = (day: string, h = 10) => new Date(`${day}T${String(h).padStart(2, "0")}:00:00`).toISOString();
const r = (word: string, rating: string, day: string, h = 10, from = "review"): RatingEvent => ({ word, rating, from, at: at(day, h) });

test("日期加减跨月", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("学过的新词第二天到期", () => {
  const m = states([], [{ word: "loan", at: at("2026-12-01") }]);
  assert.equal(dueWords(m, "2026-12-01").length, 0);
  assert.equal(dueWords(m, "2026-12-02").length, 1);
});

test("按期答对,间隔越来越长", () => {
  const list = [r("loan", "认识", "2026-12-01"), r("loan", "认识", "2026-12-02"), r("loan", "认识", "2026-12-04")];
  const s = states(list, []).get("loan")!;
  assert.equal(s.box, 3);
  assert.equal(s.due, "2026-12-08");
});

test("同一天连点认识不升级", () => {
  const s = states([r("loan", "认识", "2026-12-01", 9), r("loan", "认识", "2026-12-01", 11), r("loan", "认识", "2026-12-01", 12)], []).get("loan")!;
  assert.equal(s.box, 1);
});

test("忘记后当天答对也要明天再看", () => {
  const list = [r("loan", "认识", "2026-12-01"), r("loan", "忘记", "2026-12-02", 9), r("loan", "认识", "2026-12-02", 10)];
  const s = states(list, []).get("loan")!;
  assert.equal(s.due, "2026-12-03");
  assert.equal(s.box, 1);
  assert.equal(s.lapses, 1);
});

test("忘记仍算今天到期,同一天只记一次遗忘", () => {
  const s = states([r("loan", "忘记", "2026-12-02", 9), r("loan", "忘记", "2026-12-02", 10)], []).get("loan")!;
  assert.equal(s.due, "2026-12-02");
  assert.equal(s.lapses, 1);
});

test("模糊退一级", () => {
  const list = [r("a", "认识", "2026-12-01"), r("a", "认识", "2026-12-02"), r("a", "认识", "2026-12-04"), r("a", "模糊", "2026-12-08")];
  const s = states(list, []).get("a")!;
  assert.equal(s.box, 2);
  assert.equal(s.due, "2026-12-09");
});

test("题型随熟练度变难", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 7].map(modeOf), ["认词", "认词", "填词", "填词", "造句", "造句"]);
});

test("今日任务:复习目标跟着到期量走", () => {
  const intros = ["a", "b", "c"].map((word) => ({ word, at: at("2026-12-01") }));
  const before = todayTasks({ ratings: [], activity: [] }, intros, "标准", "2026-12-02")[0];
  assert.deepEqual([before.done, before.target, before.finished], [0, 3, false]);
  const after = todayTasks({ ratings: intros.map((i) => r(i.word, "认识", "2026-12-02")), activity: [] }, intros, "标准", "2026-12-02")[0];
  assert.deepEqual([after.done, after.target, after.finished], [3, 3, true]);
});

test("没有到期词时复习任务算完成", () => {
  assert.equal(todayTasks({ ratings: [], activity: [] }, [], "标准", "2026-12-02")[0].finished, true);
});

test("新词和阅读按完成记录算", () => {
  const activity: Activity[] = [{ type: "novel", words: ["a", "b", "A"], at: at("2026-12-02") }];
  const t = todayTasks({ ratings: [], activity }, [], "轻松", "2026-12-02");
  assert.equal(t[1].done, 2);
  assert.equal(t[2].finished, true);
  assert.equal(t[3].finished, false);
});

test("连续打卡:今天还没做也保留昨天为止的天数", () => {
  const activity: Activity[] = ["2026-12-01", "2026-12-02", "2026-12-03"].map((d) => ({ type: "talk", at: at(d) }));
  assert.equal(streak({ ratings: [], activity }, "2026-12-04"), 3);
  assert.equal(streak({ ratings: [], activity }, "2026-12-03"), 3);
  assert.equal(streak({ ratings: [], activity }, "2026-12-06"), 0);
});

test("打卡格子按天给出强度", () => {
  const cells = calendar({ ratings: [r("a", "认识", "2026-12-04")], activity: [{ type: "talk", at: at("2026-12-04") }] }, "2026-12-04", 7);
  assert.equal(cells.length, 7);
  assert.equal(cells[6].level, 2);
  assert.equal(cells[0].day, "2026-11-28");
  assert.equal(dayOf(at("2026-12-04", 23)), "2026-12-04");
});
