import { NextResponse, type NextRequest } from "next/server";
import { askJson, llmBlocked } from "@/lib/llm";
import { learner } from "@/lib/lessonGen";

// 点评学习者自己写的英文。
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SYSTEM = `你是英语老师,点评中国学习者写的一句英文。意思对、语法没错就算过关,不要求和参考答案一样。
comment 用中文,最多两句,先说对不对,再指出最要紧的一个问题;没问题就说哪里好。better 给出在学习者原句基础上改好的英文。
只输出 json 对象:{"pass":true,"comment":"...","better":"..."}`;

const fail = (reason: string) => NextResponse.json({ ok: false, reason });

export async function POST(req: NextRequest) {
  const blocked = llmBlocked();
  if (blocked) return fail(blocked);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clip = (v: unknown) => String(v ?? "").slice(0, 300);
  if (!clip(b.answer).trim()) return fail("先写一句再点评。");
  const r = await askJson(SYSTEM, `${await learner()}\n要表达的意思:${clip(b.zh)}\n应当用上的词:${clip(b.word) || "不限"}\n参考答案:${clip(b.reference)}\n学习者写的:${clip(b.answer)}`);
  if ("error" in r) return fail(r.error);
  const d = r.data as { pass?: unknown; comment?: unknown; better?: unknown };
  return typeof d.comment === "string" ? NextResponse.json({ ok: true, pass: d.pass === true, comment: d.comment, better: String(d.better ?? "") }) : fail("点评没有读出来,请再试一次。");
}
