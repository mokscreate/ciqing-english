import type { Lesson } from "./scene";
import { askJson } from "./llm";
import { cleanSettings, DEFAULT_SETTINGS } from "./settings";
import { readData } from "./store";

// DeepSeek 的 JSON 模式要求提示词里出现 json,并给出格式样例。
const EXAMPLE = JSON.stringify({
  title: "标题",
  lines: [{ who: "", en: "...", zh: "..." }],
  words: [{ word: "...", meaning: "...", tip: "..." }],
  speak: [{ en: "...", zh: "..." }],
  blanks: [{ zh: "...", before: "...", answer: "...", after: "..." }],
  tasks: [{ ask: "...", say: "...", word: "...", sample: "..." }],
});
const FIELDS: Record<string, string[]> = { lines: ["en", "zh"], words: ["word", "meaning", "tip"], speak: ["en", "zh"], blanks: ["zh", "before", "answer", "after"], tasks: ["ask", "say", "word", "sample"] };

// 接口不保证字段齐全,缺了就当这次生成失败,避免页面出错。
function isLesson(v: unknown): v is Lesson {
  const o = v as Record<string, unknown>;
  return !!o && typeof o.title === "string" && Object.entries(FIELDS).every(([k, keys]) => {
    const a = o[k];
    return Array.isArray(a) && a.length > 0 && a.every((x) => keys.every((f) => typeof x?.[f] === "string"));
  });
}

// 模型偶尔会把中英文放反,按有没有汉字纠正;纠正后英文里还有汉字就算失败。
function fixLanguages(l: Lesson): boolean {
  const han = /[一-鿿]/;
  for (const x of [...l.lines, ...l.speak]) if (han.test(x.en) && !han.test(x.zh)) [x.en, x.zh] = [x.zh, x.en];
  return [...l.lines, ...l.speak].every((x) => !han.test(x.en) && han.test(x.zh));
}

const SYSTEM = `你给一位中国的英语学习者编练习材料。
中文必须是中国人平时会说的话:先想好中文怎么自然地说,不要照着英文语序硬翻,不要翻译腔;speaker 说成「主讲人」或「老师」。
先想好一个有悬念或冲突、有转折的情节,再把目标词放进去,不要写成互不相干的例句。
一句最多用一个目标词,不要把几层意思挤在一句里。英文用地道的说法,除目标词外的用词和句式要匹配学习者的水平。
title 用中文。所有名为 en 的字段只写英文,名为 zh 的字段只写中文。
各字段:
- lines:正文,逐句给英文和中文。
- words:每个目标词的中文意思和一条简短用法提示。
- speak:中译英短句,不少于 6 句,每个目标词至少一句;zh 是中文题目,en 是英文答案。
- blanks:5 道挖空题。before + answer + after 组成完整英文句子,answer 是目标词在句中的实际形式,zh 是整句中文。
- tasks:2 个情景问答。ask 是中文情景提问,say 是学习者想表达的中文,word 是要用上的目标词,sample 是参考英文。
只输出一个 json 对象,格式如下:
${EXAMPLE}`;

// 只有编故事时才带题材偏好;复习卡、对话、点评带上会把内容带跑。
export async function learner(themes = true): Promise<string> {
  const me = cleanSettings(await readData("settings", DEFAULT_SETTINGS).catch(() => DEFAULT_SETTINGS));
  return `学习者:${me.age},英语水平${me.level}${themes && me.likes ? `,喜欢的题材:${me.likes}` : ""}。`;
}

export async function makeLesson(prompt: string, extra = "", timeout?: number): Promise<{ lesson: Lesson } | { error: string }> {
  const r = await askJson(extra ? `${SYSTEM}\n${extra}` : SYSTEM, `${await learner()}\n${prompt}`, timeout);
  if ("error" in r) return r;
  return isLesson(r.data) && fixLanguages(r.data) ? { lesson: r.data } : { error: "模型返回的内容不完整,请再生成一次。" };
}
