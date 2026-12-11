import { NextResponse, type NextRequest } from "next/server";
import { FORMATS, type Lesson } from "@/lib/scene";
import { llmBlocked } from "@/lib/llm";
import { makeLesson } from "@/lib/lessonGen";
import { BOOKS, sections } from "@/lib/books";
import { rewrite } from "@/lib/rewrite";
import { cleanSettings, DEFAULT_SETTINGS } from "@/lib/settings";
import { readData } from "@/lib/store";
import { lessons, saveLesson } from "@/lib/history";

// 按选的形式、主题和单词生成一课,默认走 DeepSeek(兼容 OpenAI 格式的接口)。密钥只在服务端读取,不会发到浏览器。
// 用项目自己的变量名,避免误用电脑里为别的工具设置的密钥。
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const STYLE: Record<string, string> = {
  一问一答: "每个目标词一组问答:who 依次为「问」「答」,组与组之间不必连贯。",
  对话: "两个人(英文名)围绕同一件事连续聊天,who 是说话人的名字,前后要接得上。",
  小故事: "第三人称讲一个有开头、转折和结尾的小故事,who 填空字符串。",
  主题故事: "用第一人称「我」讲,紧扣给定主题;没给主题就自己定一个并写进标题。who 填空字符串。",
};
const LENGTH: Record<string, string> = { 短: "6 到 8 句", 中: "10 到 12 句", 长: "16 到 20 句" };

const fail = (reason: string) => NextResponse.json({ ok: false, reason });

export async function POST(req: NextRequest) {
  const blocked = llmBlocked();
  if (blocked) return fail(blocked);

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const fmt = FORMATS.find((f) => f.name === body.fmt)?.name ?? "小故事";
  const theme = String(body.theme ?? "").slice(0, 80);
  const len = LENGTH[String(body.len)] ?? LENGTH["中"];
  const review = body.review === true;
  const words = (Array.isArray(body.words) ? body.words : []).map((w) => String(w).trim().slice(0, 40)).filter(Boolean).slice(0, review ? 60 : 20);
  if (!words.length) return fail("没有要练的单词。");

  if (review) return reviewArticle(words);

  const r = await makeLesson(`形式:${fmt}。${STYLE[fmt]}\n正文长度:${len},目标词多时可以更长,保证每个词都用上。\n主题:${theme || "不限,选贴近日常生活或工作的场景"}\n目标词(正文里每个都要用到):${words.join(", ")}`);
  if ("error" in r) return fail(r.error);
  const times = (body.times ?? {}) as Record<string, unknown>;
  const story = fmt === "小故事" || fmt === "主题故事";
  const lesson: Lesson = { ...r.lesson, lines: story ? r.lesson.lines.map((l) => ({ ...l, who: "" })) : r.lesson.lines, words: r.lesson.words.map((w) => ({ ...w, times: Number(times[w.word.toLowerCase()]) || undefined })) };
  // 保存失败(比如线上写不了文件)不影响这次练习。
  const id = await saveLesson(lesson, fmt, words.length).catch(() => "");
  return NextResponse.json({ ok: true, lesson, id });
}

async function reviewArticle(words: string[]) {
  const settings = cleanSettings(await readData("settings", DEFAULT_SETTINGS));
  const book = BOOKS.find((item) => item.id === settings.book) ?? BOOKS.find((item) => item.id === "oz")!;
  const parts = await sections(book.id);
  if (!parts?.length) return fail(`《${book.title}》原文暂不可用，请先在「名著」下载。`);
  const progress = await readData<Record<string, Record<string, { novel?: unknown }>>>("books-progress", {});
  const read = Object.entries(progress[book.id] ?? {}).filter(([, entry]) => entry.novel).map(([index]) => Number(index));
  const index = Math.min(read.length ? Math.max(...read) + 1 : 0, parts.length - 1);
  const saved = (await lessons()).find((entry) =>
    entry.lesson.book?.id === book.id && entry.lesson.book.index === index &&
    entry.lesson.reviewWords?.join("\n") === words.join("\n"));
  if (saved) return NextResponse.json({ ok: true, id: saved.id, lesson: saved.lesson });

  const source = `《${book.title}》第 ${index + 1} 节`;
  const result = await rewrite({
    head: `原文来源：${source}，作者 ${book.author}。`,
    kind: "novel", swap: settings.swap, part: parts[index], targets: words, reviewPassage: true,
  });
  if ("error" in result) return fail(result.error);
  const lesson: Lesson = {
    ...result.lesson, title: `${source} · ${result.lesson.title}`,
    kind: "novel", book: { id: book.id, index }, reviewWords: words,
  };
  const id = await saveLesson(lesson, "原文改编", result.words.length);
  return NextResponse.json({ ok: true, id, lesson });
}
