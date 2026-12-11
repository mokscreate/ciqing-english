// 名著改写:选位置 → 审一遍 → 写正文 → 不够就逐句补词 → 通读校对。
import { matcher } from "./books";
import { makeLesson } from "./lessonGen";
import { askJson } from "./llm";
import type { BookKind, Lesson, Line, Word } from "./scene";
import type { Swap } from "./settings";

const NOVEL = `这次是改编名著,写成小说正文:按给你的原文节选改写,保留人名、地点、情节顺序和重要细节,不添加原文没有的情节。上面「先想好情节」的要求这次不适用。
必须是连贯的小说叙述,和读书一样:叙述为主,人物说的话用引号写在叙述句里。每一句的 who 都填空字符串,不要写成剧本,不要出现「旁白」。
每个自然段第一句额外加 "p": true。
把超出学习者水平的难词和长句换成简单说法;在意思合适的地方,把目标词换进去或自然地写进去。
目标词要尽量全部用上。不能为了用词而增加新的事件、人物或改变情节;搭配和词义必须是英语母语者会这么写的。
words 只列正文里实际用到的目标词,meaning 写它在本文里的意思;如果不是最常见的词义,在 tip 里说明常见词义。speak、blanks、tasks 也围绕这些词。
speak 只要 8 到 10 句,不必每个词一句。
正文 30 到 40 句,title 写这一节讲了什么。`;

const DRAMA = `这次是把一节已经读过的小说改成广播剧,给学习者做第二遍复习。上面「先想好情节」的要求这次不适用,情节以给你的小说正文为准,不添加新情节。
必须是至少两个角色的一问一答,不能一个人连着说超过 2 句。who 是说话人的中文名。旁白最多 3 句,只用来交代场景。
如果这一节原文只有一个人物或全是心理活动,就加一个「主持人」向主角提问,主角回答,问答内容仍然只来自小说正文。
台词要口语化:用日常聊天的说法改述原来书面的句子,多用缩略形式、短语动词和常见口头表达,但不超出学习者水平,不用粗俗俚语。
目标词是小说版里出现过的词,尽量全部在台词里再用一次。
speak 和 tasks 练口语说法,speak 只要 8 到 10 句。title 写这一节讲了什么。
json 里额外给 oral 字段:5 到 8 条,格式 [{"say":"台词里的口语说法","plain":"对应的书面说法","zh":"中文意思和什么场合说"}],say 必须是正文台词里出现过的表达,而且确实比 plain 更口语;两者一样的不要列。`;

const PLAN = `你是英语母语编辑。给你一节小说原文和一批候选单词,请为尽量多的候选词在原文里找到放进去的位置,目标是 18 到 22 个。
办法依次是:替换原文里意思相近的词或短语;用这个词的另一个常见词义(例如 contract 的「收缩」、stock 的「存货」、sort 的「整理」);把原句换个说法;在已有的动作、景物或心理上补半句细节。
不能增加新事件、新人物或改变情节,不能出现和故事时代不符的事物,搭配和词义必须是母语者会这么写的,别扭的词不要选。原文里本来就有的词也算。
只输出一个 json 对象:{"edits":[{"word":"候选词","original":"原文里的那一句","revised":"用上该词后的英文句子"}]}`;

const REVIEW = `你是英语母语编辑。下面每条是为了放进某个单词而改过的小说句子。
大多数应当保留。只有两种情况才处理:词义用错或搭配不成立(例如 ran square across、no report of any kind、practical to say it over);出现和故事时代不符的事物。
有问题的,优先把句子改对并继续用这个词;实在改不好才删掉。读起来只是比原文正式或略有不同的,不算问题。
只输出一个 json 对象:{"drop":["删掉的单词"],"fix":[{"word":"单词","revised":"改好的句子"}]}`;

const INSERT = `你是英语母语编辑。给你一篇带行号的小说改写稿和一批还没用上的候选词。逐句看,把候选词放进合适的句子:替换意思相近的词、用它的另一个常见词义、或补半句细节。
只改需要的句子,每句最多放一个新词。不要为了放词硬接比喻或类比(例如在句尾加 like a resident of the place),那种情况直接跳过这个词。原句里已经有的内容和单词要保留。不增加新事件,不出现和故事时代不符的事物,搭配和词义必须地道。放不进去的词跳过。
只输出一个 json 对象:{"edits":[{"line":行号,"word":"候选词","en":"改好的整句英文","zh":"整句中文","meaning":"这个词在句中的中文意思","tip":"一条简短用法提示"}]}`;

const PROOF = `你是英语母语校对。给你带行号的英文,只找出确实错误的句子:语法错误(例如 would found、silly good practice)、词义用错、搭配不成立。风格偏好不算错。
尽量保留句中原有的单词,改成正确用法;实在用错的词可以换掉。
只输出一个 json 对象:{"fix":[{"line":行号,"en":"改正后的整句","zh":"整句中文"}]},没有错误就给空数组。`;

const STRENGTH = {
  自然: { pool: 100, cap: 22, goal: 12, plan: "", review: "", write: "" },
  多换: {
    pool: 140,
    cap: 30,
    goal: 18,
    plan: "\n这次要多换:目标改为 26 到 30 个。可以补一整句人物心理或景物细节来容纳单词,稍微不如原文自然也可以,但词义和语法必须正确,不能增加新事件。",
    review: "\n这次以多换为先:只有词义完全错误、语法不通或时代明显不符才处理,略显生硬的保留。",
    write: "\n这次要多换词:可以补一句人物心理或景物细节来容纳,但不改变情节。正文 34 到 42 句。",
  },
} as const;

export const poolSize = (swap: Swap) => STRENGTH[swap].pool;

type Edit = { word: string; original?: string; revised: string };
type LineEdit = { line: number; en: string; zh: string; word?: string; meaning?: string; tip?: string };
const HAN = /[一-鿿]/;
const low = (s: string) => s.toLowerCase();
const numbered = (lines: Line[]) => lines.map((l, i) => `${i + 1}. ${l.who ? l.who + ": " : ""}${l.en}`).join("\n");

async function plan(part: string, candidates: string[], swap: Swap): Promise<Edit[]> {
  const r = await askJson(PLAN + STRENGTH[swap].plan, `候选单词:${candidates.join(", ")}\n原文:\n${part}`, 100_000);
  if ("error" in r) return [];
  const edits = (r.data as { edits?: Edit[] })?.edits;
  const wanted = new Set(candidates.map(low));
  return (Array.isArray(edits) ? edits : []).filter((e) => typeof e?.word === "string" && typeof e.revised === "string" && wanted.has(low(e.word)) && matcher(e.revised)(e.word)).slice(0, STRENGTH[swap].cap);
}

// 只去掉真正用错的;能改好的就改好留下。要求太严会把换进去的词几乎全打回。
async function review(edits: Edit[], swap: Swap): Promise<Edit[]> {
  if (!edits.length) return edits;
  const r = await askJson(REVIEW + STRENGTH[swap].review, edits.map((e) => `${e.word}\n原句:${e.original ?? ""}\n改后:${e.revised}`).join("\n\n"), 60_000);
  if ("error" in r) return edits;
  const d = r.data as { drop?: unknown; fix?: { word?: unknown; revised?: unknown }[] };
  const dropped = new Set((Array.isArray(d.drop) ? d.drop : []).map((w) => low(String(w))));
  const fixed = new Map((Array.isArray(d.fix) ? d.fix : []).flatMap((f) => (typeof f?.word === "string" && typeof f.revised === "string" && matcher(f.revised)(f.word) ? [[low(f.word), f.revised] as const] : [])));
  return edits.filter((e) => !dropped.has(low(e.word))).map((e) => ({ ...e, revised: fixed.get(low(e.word)) ?? e.revised }));
}

const usable = (e: LineEdit, lines: Line[]) => {
  const old = lines[e?.line - 1];
  if (!old || typeof e.en !== "string" || typeof e.zh !== "string" || HAN.test(e.en) || !HAN.test(e.zh)) return false;
  const ratio = e.en.length / Math.max(old.en.length, 1);
  return ratio > 0.5 && ratio < 2.2;
};

// 成稿后按行号补词,比让模型整篇重写稳定得多。原句里已有的目标词不能弄丢。
export async function insertWords(lines: Line[], have: Word[], candidates: string[], need: number): Promise<{ lines: Line[]; added: Word[] }> {
  const rest = candidates.filter((c) => !have.some((w) => low(w.word) === low(c))).filter((c) => !matcher(lines.map((l) => l.en).join("\n"))(c)).slice(0, 70);
  if (!rest.length) return { lines, added: [] };
  const r = await askJson(INSERT, `大约还要放进 ${need} 到 ${need + 4} 个词。\n候选词:${rest.join(", ")}\n稿子:\n${numbered(lines)}`, 90_000);
  const edits = "error" in r ? [] : (r.data as { edits?: LineEdit[] })?.edits;
  const out = lines.map((l) => ({ ...l }));
  const added: Word[] = [];
  if (process.env.CIQING_DEBUG) console.log("insert candidates", rest.length, "edits", Array.isArray(edits) ? edits.length : edits, "error" in r ? r.error : "", JSON.stringify((Array.isArray(edits) ? edits : []).slice(0, 4)));
  const wanted = new Set(rest.map(low));
  const touched = new Set<number>();
  for (const e of Array.isArray(edits) ? edits : []) {
    if (!usable(e, out) || touched.has(e.line) || typeof e.word !== "string" || !wanted.has(low(e.word)) || !matcher(e.en)(e.word)) continue;
    const old = out[e.line - 1];
    const kept = [...have, ...added].filter((w) => matcher(old.en)(w.word));
    if (!kept.every((w) => matcher(e.en)(w.word))) continue;
    out[e.line - 1] = { ...old, en: e.en, zh: e.zh };
    touched.add(e.line);
    wanted.delete(low(e.word));
    added.push({ word: e.word, meaning: String(e.meaning ?? ""), tip: String(e.tip ?? "") });
  }
  return { lines: out, added: added.filter((w) => w.meaning) };
}

export async function proofread(lines: Line[]): Promise<Line[]> {
  const r = await askJson(PROOF, numbered(lines), 60_000);
  const fixes = "error" in r ? [] : (r.data as { fix?: LineEdit[] })?.fix;
  const out = lines.map((l) => ({ ...l }));
  for (const f of Array.isArray(fixes) ? fixes : []) {
    if (!usable(f, out)) continue;
    // 模型偶尔把说话人也写进句子里,去掉。
    const who = out[f.line - 1].who;
    const en = who && f.en.startsWith(`${who}:`) ? f.en.slice(who.length + 1).trim() : f.en;
    out[f.line - 1] = { ...out[f.line - 1], en, zh: f.zh };
  }
  return out;
}

type Input = { head: string; kind: BookKind; swap: Swap; part: string; targets: string[]; source?: Lesson; reviewPassage?: boolean };

export async function rewrite({ head, kind, swap, part, targets, source, reviewPassage }: Input): Promise<{ lesson: Lesson; words: Word[] } | { error: string }> {
  if (reviewPassage) {
    const r = await makeLesson(
      `${head}\n复习词：${targets.join(", ")}\n原文节选：\n${part}`,
      NOVEL + "\n本次是原文的轻度改编。沿用原文段落与句子顺序，保留原文英文措辞，只在合适处换成复习词，或补一句与现有景物、动作或心理直接相关的细节。保留原文未修改的句子，不为了凑词数改变文章，也不要为了满足固定句数而改写原文。中文逐句保留方向、程度等原文信息。",
      110_000,
    );
    if ("error" in r) return r;
    const lines = r.lesson.lines.map((line) => ({ ...line, who: "" }));
    const present = matcher(lines.map((line) => line.en).join(" "));
    const wanted = new Set(targets.map(low));
    const words = r.lesson.words.filter((word) => wanted.has(low(word.word)) && present(word.word));
    return { lesson: { ...r.lesson, lines, words }, words };
  }
  const strength = STRENGTH[swap];
  const edits = source ? [] : await review(await plan(part, targets, swap), swap);
  const chosen = edits.length ? edits.map((e) => e.word) : targets.slice(0, source ? targets.length : 30);
  const how = edits.length ? `\n已经定好的改法,正文里要照着用上这些词(句子可以按学习者水平再简化,但保留这个词):\n${edits.map((e) => `${e.word}: ${e.revised}`).join("\n")}` : "";
  const text = source ? `小说版正文:\n${source.lines.map((l) => l.en).join(" ")}` : `原文节选:\n${part}`;
  const r = await makeLesson(`${head}\n目标词:${chosen.join(", ")}\n${text}${how}`, source ? DRAMA : NOVEL + strength.write, 150_000);
  if ("error" in r) return r;
  const wanted = new Set(targets.map(low));
  let lines = kind === "novel" ? r.lesson.lines.map((l) => ({ ...l, who: "" })) : r.lesson.lines;
  const present = (list: Word[], body: Line[]) => {
    const has = matcher(body.map((l) => l.en).join("\n"));
    const seen = new Set<string>();
    return list.filter((w) => wanted.has(low(w.word)) && has(w.word) && !seen.has(low(w.word)) && !!seen.add(low(w.word)));
  };
  let words = present(r.lesson.words, lines);
  const log = (...a: unknown[]) => { if (process.env.CIQING_DEBUG) console.log(...a); };
  log("planned", edits.length, "draft", words.length);
  if (kind === "novel") {
    for (let round = 0; round < 2 && words.length < strength.goal; round++) {
      const more = await insertWords(lines, words, targets, strength.goal - words.length);
      log("round", round, "added", more.added.length);
      if (!more.added.length) break;
      lines = more.lines;
      words = present([...words, ...more.added], lines);
    }
  }
  lines = await proofread(lines);
  words = present(words, lines);
  log("after proof", words.length);
  return { lesson: { ...r.lesson, lines, words }, words };
}
