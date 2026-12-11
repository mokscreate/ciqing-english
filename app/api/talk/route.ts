import { NextResponse, type NextRequest } from "next/server";
import { llmBlocked } from "@/lib/llm";
import { loadLog } from "@/lib/log";
import { memoBlocked } from "@/lib/memo";
import { dayOf, dueWords, states } from "@/lib/memory";
import { stubbornQueue } from "@/lib/queue";
import { reply, startTalk, TURNS, type Message, type Scene } from "@/lib/talk";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (reason: string) => NextResponse.json({ ok: false, reason });
const str = (v: unknown, n: number) => String(v ?? "").slice(0, n);

export async function POST(req: NextRequest) {
  const blocked = llmBlocked();
  if (blocked) return fail(blocked);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  if (b.action === "start") {
    const { ratings, intros, saved } = await loadLog();
    const lesson = saved.find((x) => x.id === b.id)?.lesson;
    // 有课文就聊课文;没有就拿到期词,再不够拿顽固词队列。
    let words = lesson?.words.map((w) => w.word) ?? dueWords(states(ratings, intros), dayOf(Date.now())).slice(0, 8).map((s) => s.word);
    if (words.length < 4 && !memoBlocked()) words = [...words, ...((await stubbornQueue().catch(() => null))?.words.slice(0, 8).map((w) => w.word) ?? [])];
    if (!words.length) return fail("还没有可练的词,先去学一篇语境。");
    const context = lesson ? lesson.lines.map((l) => (l.who ? `${l.who}: ${l.en}` : l.en)).join("\n").slice(0, 3500) : "";
    const r = await startTalk(words.slice(0, 14), context);
    return "error" in r ? fail(r.error) : NextResponse.json({ ok: true, ...r, turns: TURNS });
  }

  const s = (b.scene ?? {}) as Record<string, unknown>;
  const scene: Scene = { title: str(s.title, 60), role: str(s.role, 60), me: str(s.me, 60), goal: str(s.goal, 200), words: (Array.isArray(s.words) ? s.words : []).map((w) => str(w, 40)).slice(0, 8), context: str(s.context, 3500) };
  const history: Message[] = (Array.isArray(b.history) ? b.history : []).slice(-12).map((m) => ({ who: m?.who === "我" ? "我" : "对方", text: str(m?.text, 400) }));
  const answer = str(b.answer, 400).trim();
  if (!answer || !scene.title) return fail("先说一句。");
  const r = await reply(scene, history, answer, b.last === true);
  return "error" in r ? fail(r.error) : NextResponse.json({ ok: true, ...r });
}
