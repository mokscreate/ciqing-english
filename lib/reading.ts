// 阅读检查:理解题和复述点评。
import type { Saved } from "./history";
import { learner } from "./lessonGen";
import { askJson } from "./llm";
import { matcher } from "./forms";
import type { Question, Retell } from "./scene";
import { updateData } from "./store";

const QUIZ = `你给中国的英语学习者出阅读理解题。根据给你的英文短文出 4 道单选题:一道主旨、两道细节、一道推断。
题干和选项用简单英文,难度不超过原文。每题 4 个选项,只有一个对,错误选项要像那么回事,不能靠常识排除。answer 是正确选项的序号(0 到 3),正确答案的位置要打散。
why 用中文说明依据,quote 抄原文里的依据句。
只输出 json 对象:{"questions":[{"q":"...","options":["..","..","..",".."],"answer":0,"why":"...","quote":"..."}]}`;

const RETELL = `你是英语老师。学习者读完一段英文后,合上书用自己的话复述。对照原文点评。
score 是 1 到 5 的整数(内容是否抓住主线,表达是否让人看得懂)。
covered 用中文列出复述到的要点,missed 用中文列出漏掉或说错的重要情节,各最多 3 条。
errors 列最多 4 处最值得改的语言错误:was 抄学习者原话,better 是改法,why 用中文一句话。没有错误给空数组。
used 是学习者正确用上的目标词。
model 给一版地道、难度和学习者水平相当的复述,尽量沿用学习者的思路。
只输出 json 对象:{"score":3,"covered":[""],"missed":[""],"errors":[{"was":"","better":"","why":""}],"used":[""],"model":""}`;

const text = (l: Saved) => l.lesson.lines.map((x) => (x.who ? `${x.who}: ${x.en}` : x.en)).join("\n");
const strings = (v: unknown, n: number) => (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, n);

export function cleanQuestions(v: unknown): Question[] {
  const list = (v as { questions?: unknown })?.questions;
  return (Array.isArray(list) ? list : [])
    .filter((q) => typeof q?.q === "string" && Array.isArray(q.options) && q.options.length === 4 && q.options.every((o: unknown) => typeof o === "string") && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
    .map((q) => ({ q: q.q, options: q.options, answer: q.answer, why: String(q.why ?? ""), quote: String(q.quote ?? "") }))
    .slice(0, 4);
}

// 题目出过就存在课文里,不重复花额度。
export async function quiz(l: Saved): Promise<{ questions: Question[] } | { error: string }> {
  if (l.lesson.quiz?.length) return { questions: l.lesson.quiz };
  const r = await askJson(QUIZ, text(l));
  if ("error" in r) return r;
  const questions = cleanQuestions(r.data);
  if (questions.length < 3) return { error: "题目没有出完整,请再试一次。" };
  await updateData<Saved[]>("lessons", [], (all) => all.map((x) => (x.id === l.id ? { ...x, lesson: { ...x.lesson, quiz: questions } } : x)));
  return { questions };
}

export async function retell(l: Saved, answer: string): Promise<{ result: Retell } | { error: string }> {
  const words = l.lesson.words.map((w) => w.word);
  const r = await askJson(RETELL, `${await learner(false)}\n目标词:${words.join(", ")}\n原文:\n${text(l)}\n\n学习者的复述:\n${answer}`);
  if ("error" in r) return r;
  const d = r.data as Record<string, unknown>;
  const score = Math.round(Number(d.score));
  if (!(score >= 1 && score <= 5) || typeof d.model !== "string") return { error: "点评没有读出来,请再试一次。" };
  const errors = (Array.isArray(d.errors) ? d.errors : []).filter((e) => typeof e?.was === "string" && typeof e.better === "string").map((e) => ({ was: e.was, better: e.better, why: String(e.why ?? "") })).slice(0, 4);
  // 只认目标词里、且复述里真的出现了的词。
  const said = matcher(answer);
  const used = strings(d.used, 30).filter((w) => words.some((x) => x.toLowerCase() === w.toLowerCase()) && said(w));
  return { result: { score, covered: strings(d.covered, 3), missed: strings(d.missed, 3), errors, used, model: d.model } };
}
