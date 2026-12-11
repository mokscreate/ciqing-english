import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewEntries } from "../lib/starredWords.ts";
import { states, dueWords } from "../lib/memory.ts";

const at = new Date(2026, 11, 11, 12).getTime();
const star = { word: "expound", title: "时间机器", meaning: "阐述", en: "He was expounding a matter.", zh: "他正在阐述一个问题。", at };
test("星标保留原句，次日到期，跨书收藏只排一次", () => {
  const entries = reviewEntries([], [star, { ...star, title: "另一本书", at: at + 86400000 }]);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].en, star.en);
  assert.equal(entries[0].zh, star.zh);
  const map = states([], entries);
  assert.equal(dueWords(map, "2026-12-11").length, 0);
  assert.equal(dueWords(map, "2026-12-12")[0]?.word, star.word);
});
test("旧收藏兼容，摘星不清除旧复习词和评分", () => {
  const legacy = { ...star, word: "Expound", from: "旧卡", at: new Date(at - 86400000).toISOString() };
  assert.equal(reviewEntries([legacy], [star])[0].from, "旧卡");
  assert.deepEqual(reviewEntries([legacy], []), [legacy]);
  assert.equal(reviewEntries([], [{ word: "bake", title: "绿野仙踪", at }])[0].word, "bake");
  assert.equal(reviewEntries([], []).length, 0);
  assert.equal(states([{ word: "bake", at: legacy.at, rating: "认识" }], reviewEntries([], [])).get("bake")?.seen, 1);
});
