import { HARD_WORDS } from "./words";

// 示例语境:固定用这 5 个词手写。接入模型后按用户选的词、形式和主题生成。
// 中文要像人平时说话:一句只练一个知识点,宁可多几句。
export const FORMATS = [
  { name: "一问一答", desc: "每个词一组问和答" },
  { name: "对话", desc: "两个人连着聊下去" },
  { name: "小故事", desc: "讲别人的一段经历" },
  { name: "主题故事", desc: "用「我」围绕主题讲" },
] as const;
export type Format = (typeof FORMATS)[number]["name"];

export type Line = { who?: string; en: string; zh: string; p?: boolean };
// 名著课文的两种读法:小说通读、广播剧复习。
export type BookKind = "novel" | "drama";
export const KIND_NAME: Record<BookKind, string> = { novel: "小说通读", drama: "广播剧复习" };
export type Oral = { say: string; plain: string; zh: string };
export type Question = { q: string; options: string[]; answer: number; why: string; quote: string };
export type Retell = { score: number; covered: string[]; missed: string[]; errors: { was: string; better: string; why: string }[]; used: string[]; model: string };
export type ReadingScore = { lesson: string; right: number; total: number; at: string };
export type Word = { word: string; meaning: string; tip: string; times?: number };
export type Lesson = {
  title: string;
  kind?: BookKind;
  reviewWords?: string[];
  book?: { id: string; index: number };
  oral?: Oral[];
  quiz?: Question[];
  lines: Line[];
  words: Word[];
  speak: Line[];
  blanks: { zh: string; before: string; answer: string; after: string }[];
  tasks: { ask: string; say: string; word: string; sample: string }[];
};

export const SCENES: Record<Format, { title: string; lines: Line[] }> = {
  一问一答: {
    title: "五个词,五组问答",
    lines: [
      { who: "问", en: "Is the meeting virtual?", zh: "这个会是在线上开吗?" },
      { who: "答", en: "Yes, we will meet online.", zh: "对,在网上开。" },
      { who: "问", en: "What is the seminar about?", zh: "这场研讨会讲什么?" },
      { who: "答", en: "It is about bank loans.", zh: "讲银行贷款。" },
      { who: "问", en: "Who instructed you?", zh: "是谁教你们的?" },
      { who: "答", en: "A teacher from the business school.", zh: "商学院的一位老师。" },
      { who: "问", en: "Did you craft the plan yourself?", zh: "这份计划是你自己写的吗?" },
      { who: "答", en: "Yes. I changed it three times.", zh: "是的,我改了三遍。" },
      { who: "问", en: "Did you get the loan?", zh: "贷款批下来了吗?" },
      { who: "答", en: "Not yet. I am still waiting.", zh: "还没有,我还在等。" },
    ],
  },
  对话: {
    title: "同事聊研讨会",
    lines: [
      { who: "Amy", en: "Did you join the virtual seminar this morning?", zh: "你参加今天早上的线上研讨会了吗?" },
      { who: "Ben", en: "Yes, I did.", zh: "参加了。" },
      { who: "Amy", en: "How was it?", zh: "怎么样?" },
      { who: "Ben", en: "Very useful. The teacher instructed us on how to apply for a loan.", zh: "很有用。老师教了我们怎么申请贷款。" },
      { who: "Amy", en: "Is it hard?", zh: "难吗?" },
      { who: "Ben", en: "A little. First, you need to craft a clear plan.", zh: "有一点。首先要写好一份清楚的计划。" },
    ],
  },
  小故事: {
    title: "小林想开咖啡店",
    lines: [
      { en: "Lin wanted to open a small coffee shop.", zh: "小林想开一家小咖啡店。" },
      { en: "But she needed a loan.", zh: "但是她需要一笔贷款。" },
      { en: "One morning, she joined a virtual seminar.", zh: "一天早上,她参加了一场线上研讨会。" },
      { en: "A teacher instructed everyone on how to talk to the bank.", zh: "一位老师教大家怎么跟银行沟通。" },
      { en: "That night, Lin began to craft her business plan.", zh: "那天晚上,小林开始认真写开店计划。" },
      { en: "A week later, she took it to the bank.", zh: "一周后,她带着计划去了银行。" },
    ],
  },
  主题故事: {
    title: "主题:我第一次申请贷款",
    lines: [
      { en: "Today I applied for my first loan.", zh: "今天我第一次申请贷款。" },
      { en: "I was a little nervous.", zh: "我有点紧张。" },
      { en: "Luckily, I had joined a virtual seminar about it.", zh: "还好,我之前听过一场这方面的线上研讨会。" },
      { en: "The speaker instructed us to get our papers ready early.", zh: "主讲人让我们早点把材料准备好。" },
      { en: "So I had crafted a simple budget.", zh: "所以我认真做了一份简单的预算。" },
      { en: "The bank clerk read it and smiled.", zh: "银行职员看完笑了。" },
    ],
  },
};

export const SPEAK: Line[] = [
  { en: "Did you join the virtual seminar this morning?", zh: "你参加今天早上的线上研讨会了吗?" },
  { en: "The seminar was very useful.", zh: "这场研讨会很有用。" },
  { en: "There is another seminar next week.", zh: "下周还有一场研讨会。" },
  { en: "The teacher instructed us on how to apply for a loan.", zh: "老师教了我们怎么申请贷款。" },
  { en: "I want to apply for a loan.", zh: "我想申请一笔贷款。" },
  { en: "The bank approved my loan.", zh: "银行批准了我的贷款。" },
  { en: "I spent a long time crafting this plan.", zh: "这份计划我花了很长时间来写。" },
];

export const BLANKS = [
  { zh: "这是一场线上研讨会。", before: "It is a", answer: "virtual", after: "seminar." },
  { zh: "下周还有一场研讨会。", before: "There is another", answer: "seminar", after: "next week." },
  { zh: "老师教了我们怎么申请贷款。", before: "The teacher", answer: "instructed", after: "us on how to apply for a loan." },
  { zh: "我想申请一笔贷款。", before: "I want to apply for a", answer: "loan", after: "." },
  { zh: "她在认真写一份计划。", before: "She is", answer: "crafting", after: "a plan." },
];

export const TASKS = [
  { ask: "同事问你:「今天的研讨会讲了什么?」", say: "老师教了我们怎么申请贷款。", word: "instruct", sample: "The teacher instructed us on how to apply for a loan." },
  { ask: "同事又问:「那你打算怎么办?」", say: "我打算下周去银行问一问。", word: "loan", sample: "I will ask the bank about a loan next week." },
];

export const sampleLesson = (fmt: Format): Lesson => ({ ...SCENES[fmt], words: HARD_WORDS.map(({ name, ...w }) => ({ word: name, ...w })), speak: SPEAK, blanks: BLANKS, tasks: TASKS });
