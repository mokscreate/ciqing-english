import assert from "node:assert/strict";
import { test } from "node:test";
import { phonetic } from "../lib/phonetic.ts";
import { selectedTextKind, splitLine } from "../lib/sentences.ts";

test("划选区分单词和整句，空白、标点以及跨句内容不触发", () => {
  const en = "“You must follow me carefully.";
  for (const text of ["", " ", ".", "carefully. I shall"]) assert.equal(selectedTextKind(text, en), null);
  for (const text of ["You", " carefully. "]) assert.equal(selectedTextKind(text, en), "word");
  for (const text of ["follow me", "must follow me carefully.", en]) assert.equal(selectedTextKind(text, en), "sentence");
  assert.equal(selectedTextKind("don't", "I don't know."), "word");
  assert.equal(selectedTextKind("See?", "See?"), "sentence");
});

test("音标只显示一对斜杠，空值不显示", () => {
  for (const value of ["dɪˈmenʃənz", " /dɪˈmenʃənz/ ", "[dɪˈmenʃənz]", "／/dɪˈmenʃənz/／"]) {
    assert.equal(phonetic(value), "/dɪˈmenʃənz/");
  }
  assert.equal(phonetic("[]"), "");
  assert.equal(phonetic(undefined), "");
});

test("对齐连续问句、引语和句号，保留原段落", () => {
  const result = splitLine({ en: "“So most people think. But wait a moment. Can an instantaneous cube exist?”", zh: "“大多数人都这么想。但等一下。一个瞬间的立方体能存在吗？”", p: true });
  assert.equal(result.length, 3);
  assert.equal(result[1].zh, "但等一下。");
  assert.equal(result[2].en, "Can an instantaneous cube exist?”");
  assert.deepEqual(result.map((s) => s.p), [true, false, false]);
  assert.equal(splitLine({en: "They taught you that? Neither has a mathematical plane.", zh: "他们教过你们这个吧？数学上的面也没有。"}).length, 2);
});

test("不在称呼或引语归属处分句，缺少对应译文时保留原配对", () => {
  for (const line of [
    {en: "Dr. Brown spoke.", zh: "布朗博士说话了。"},
    {en: "“Really?” said Filby.", zh: "“真的？”菲尔比说。"},
    {en: "Wait. Look.", zh: "等一下再看。"},
  ]) assert.deepEqual(splitLine(line), [line]);
});
