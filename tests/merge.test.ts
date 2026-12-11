import assert from "node:assert/strict";
import { test } from "node:test";
import { findForm, matcher } from "../lib/forms.ts";
import { active, levelAdvice, todayTasks } from "../lib/memory.ts";
import { mergeList, mergeMap, mergeProgress } from "../lib/merge.ts";
import { reminderFile } from "../lib/reminder.ts";
import { pickSentence } from "../lib/rotate.ts";

test("合并列表:重复只留一份,坏数据丢掉", () => {
  const out = mergeList([{ id: "a" }], [{ id: "a" }, { id: "b" }, { id: "b" }, null, { id: "" }], (x) => x.id, (x) => !!x.id);
  assert.deepEqual(out.map((x) => x.id), ["a", "b"]);
  assert.equal(mergeList([], "不是列表", String, () => true).length, 0);
});

test("合并字典:本机优先,忽略危险键", () => {
  const out = mergeMap<number>({ a: 1 }, JSON.parse('{"a":2,"b":3,"__proto__":{"x":1}}'));
  assert.deepEqual(out, { a: 1, b: 3 });
  assert.equal(({} as Record<string, unknown>).x, undefined);
});

test("合并读书进度:两边读过的节都保留", () => {
  const out = mergeProgress({ time: { "0": { novel: 1 } } }, { time: { "0": { drama: 2 }, "1": { novel: 3 } }, oz: { "0": { novel: 4 } } });
  assert.deepEqual(out.time, { "0": { drama: 2, novel: 1 }, "1": { novel: 3 } });
  assert.deepEqual(out.oz, { "0": { novel: 4 } });
});

test("词形匹配和挖空", () => {
  assert.equal(findForm("She instructed us.", "instruct"), "instructed");
  assert.equal(findForm("He tried twice.", "try"), "tried");
  assert.equal(findForm("The classroom was full.", "class"), "");
  assert.equal(matcher("She stopped.")("stop"), true);
});

test("理解题正确率给难度建议", () => {
  const s = (right: number) => ({ right, total: 4 });
  assert.equal(levelAdvice([s(4), s(4)]).kind, "none");
  assert.equal(levelAdvice([s(4), s(4), s(4)]).kind, "up");
  assert.equal(levelAdvice([s(1), s(2), s(1)]).kind, "down");
  assert.equal(levelAdvice([s(3), s(3), s(3)]).kind, "keep");
});

test("日历提醒文件每天重复", () => {
  const ics = reminderFile("07:05", "http://localhost:3217", new Date("2026-12-04T10:00:00"));
  assert.match(ics, /DTSTART:20261204T070500\r\n/);
  assert.match(ics, /RRULE:FREQ=DAILY/);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
});

test("熟练度升高后轮换例句", () => {
  const list = ["a", "b", "c"].map((en) => ({ en, zh: "", from: "" }));
  assert.deepEqual([0, 1, 2, 3, 4].map((box) => pickSentence(list, box)!.en), ["a", "a", "b", "c", "a"]);
  assert.equal(pickSentence([], 3), undefined);
});

test("到期的词全复习完了,不满 10 个也算打卡", () => {
  const intros = [{ word: "case", at: "2026-12-01T10:00:00" }];
  const ratings = [{ word: "case", rating: "认识", from: "review", at: "2026-12-02T10:00:00" }];
  assert.equal(active({ ratings, activity: [], intros }, "2026-12-02"), true);
  const more = [...intros, { word: "crack", at: "2026-12-01T10:00:00" }];
  assert.equal(active({ ratings, activity: [], intros: more }, "2026-12-02"), false);
});

test("复习积压超过两天的量,新词目标减半并说明", () => {
  const words = (n: number) => Array.from({ length: n }, (_, i) => ({ word: `w${i}`, at: "2026-12-01T10:00:00" }));
  const log = { ratings: [], activity: [] };
  const few = todayTasks(log, words(20), "标准", "2026-12-04");
  assert.equal(few[1].target, 10);
  assert.equal(few[0].note, undefined);
  const many = todayTasks(log, words(80), "标准", "2026-12-04");
  assert.equal(many[0].target, 30);
  assert.match(many[0].note!, /80/);
  assert.equal(many[1].target, 5);
});
