// 情景对话陪练:模型扮演角色提问,学习者回答,当场改句子。
import { matcher } from "./forms";
import { learner } from "./lessonGen";
import { askJson } from "./llm";

export const TURNS = 5;

export type Scene = { title: string; role: string; me: string; goal: string; words: string[]; context: string };
export type Ask = { en: string; zh: string; idea: string; sample: string };
export type Judged = { pass: boolean; better: string; why: string; used: string[]; fromChinese: boolean };
export type Message = { who: "对方" | "我"; text: string };

const START = `你为中国的英语学习者设计一段口语对话练习。你扮演一个角色,学习者扮演另一个角色,一共 5 轮问答。
场景要具体、生活化,有一个要办成的事或要聊清楚的问题;给了故事材料就直接演故事里的情节(例如记者采访主角、角色之间对话),不要扯到别的话题或学习者喜欢的题材。
台词必须是母语者真会说的话,目标词放不自然就不用,不能生造搭配。
挑给定目标词里最适合开口用的 4 到 6 个。
title、role(你演谁)、me(学习者演谁)、goal(这次要聊成什么)用中文。
first 是你的第一句话:en 用口语化英文,不超过 20 词;zh 是中文意思;idea 用中文提示学习者可以回答什么;sample 是一个符合学习者水平的英文回答示例。
只输出 json 对象:{"title":"","role":"","me":"","goal":"","words":[""],"first":{"en":"","zh":"","idea":"","sample":""}}`;

const REPLY = `你在陪中国学习者练英语口语对话。保持你扮演的角色。
先评学习者最新这句:能听懂、没有明显语法错误就 pass=true。better 给出母语者口语里会怎么说(保留学习者的意思;本来就很好就原样返回)。why 用中文一两句,只讲最值得改的一点;很好就说好在哪。
如果学习者说的是中文,pass=false,fromChinese=true,better 给出这句中文的地道英文说法,why 提醒照着说一遍。
used 列出学习者这句里正确用上的目标词。
然后 next 是你接下来说的话:先自然回应对方说的内容,再问一个新问题,有机会就引导用上还没用过的目标词。你自己的台词里目标词放不自然就不要放,不能生造搭配(例如 crack open a plan)。en 不超过 28 词;zh、idea、sample 同样给出。
如果告诉你这是最后一轮,next.en 只做自然的结束语,不再提问。
只输出 json 对象:{"pass":true,"better":"","why":"","fromChinese":false,"used":[""],"next":{"en":"","zh":"","idea":"","sample":""}}`;

const str = (v: unknown, n = 400) => String(v ?? "").slice(0, n);
const ask = (v: unknown): Ask | null => {
  const a = v as Record<string, unknown>;
  return typeof a?.en === "string" && a.en.trim() ? { en: str(a.en), zh: str(a.zh), idea: str(a.idea), sample: str(a.sample) } : null;
};

export async function startTalk(words: string[], context: string): Promise<{ scene: Scene; first: Ask } | { error: string }> {
  const r = await askJson(START, `${await learner(false)}\n目标词:${words.join(", ")}${context ? `\n故事材料:\n${context}` : ""}`);
  if ("error" in r) return r;
  const d = r.data as Record<string, unknown>;
  const first = ask(d.first);
  if (!first || typeof d.title !== "string") return { error: "场景没有生成出来,请再试一次。" };
  const chosen = (Array.isArray(d.words) ? d.words : []).map(String).filter((w) => words.some((x) => x.toLowerCase() === w.toLowerCase())).slice(0, 6);
  return { scene: { title: str(d.title, 60), role: str(d.role, 60), me: str(d.me, 60), goal: str(d.goal, 200), words: chosen.length ? chosen : words.slice(0, 5), context }, first };
}

export async function reply(scene: Scene, history: Message[], answer: string, last: boolean): Promise<{ judged: Judged; next: Ask } | { error: string }> {
  const log = history.map((m) => `${m.who}: ${m.text}`).join("\n");
  const r = await askJson(REPLY, `${await learner(false)}\n场景:${scene.title}。你演:${scene.role}。学习者演:${scene.me}。目标:${scene.goal}\n目标词:${scene.words.join(", ")}${scene.context ? `\n故事材料:\n${scene.context.slice(0, 3000)}` : ""}\n对话记录:\n${log}\n学习者最新这句:${answer}${last ? "\n这是最后一轮。" : ""}`);
  if ("error" in r) return r;
  const d = r.data as Record<string, unknown>;
  const next = ask(d.next);
  if (!next || typeof d.better !== "string") return { error: "对方没接上话,请再发一次。" };
  const fromChinese = /[一-鿿]/.test(answer);
  const said = matcher(answer);
  const used = (Array.isArray(d.used) ? d.used : []).map(String).filter((w) => scene.words.some((x) => x.toLowerCase() === w.toLowerCase()) && said(w));
  return { judged: { pass: !fromChinese && d.pass === true, better: str(d.better), why: str(d.why), used, fromChinese }, next };
}
