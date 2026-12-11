import { NextResponse, type NextRequest } from "next/server";
import { getKey, KEY_NAMES, saveKey, type KeyName } from "@/lib/keys";
import { checkModel } from "@/lib/llm";
import { checkMemo } from "@/lib/memo";

export const dynamic = "force-dynamic";

const status = () => ({ editable: !process.env.VERCEL, filled: Object.fromEntries(KEY_NAMES.map((n) => [n, !!getKey(n)])) });

export async function GET() {
  return NextResponse.json(status());
}

// 只接受本机页面自己发来的请求,防止别的网页偷偷改密钥。
function fromThisComputer(req: NextRequest): boolean {
  const host = req.headers.get("host") ?? "";
  const origin = req.headers.get("origin");
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) && (!origin || origin === `http://${host}`) && !!req.headers.get("content-type")?.startsWith("application/json");
}

const fail = (message: string, code = 400) => NextResponse.json({ ok: false, message }, { status: code });

export async function POST(req: NextRequest) {
  if (process.env.VERCEL) return fail("线上版本请在 Vercel 的环境变量里设置。", 403);
  if (!fromThisComputer(req)) return fail("只能在这台电脑的本地网站里修改。", 403);
  const body = (await req.json().catch(() => null)) as { name?: string; value?: unknown } | null;
  const name = KEY_NAMES.find((n) => n === body?.name) as KeyName | undefined;
  const value = String(body?.value ?? "").trim();
  if (!name || !value || value.length > 500 || !/^[\x21-\x7e]+$/.test(value)) return fail("内容格式不对:请只粘贴密钥本身,不要带空格、引号或中文。");
  try {
    await saveKey(name, value);
  } catch {
    return fail("没有保存成功。", 500);
  }
  const problem = await (name === "CIQING_API_KEY" ? checkModel() : checkMemo());
  return NextResponse.json({ ok: true, message: problem ? `已保存,但测试没通过:${problem}` : "已保存,测试连接成功。", ...status() });
}
