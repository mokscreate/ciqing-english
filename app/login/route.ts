import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, MAX_AGE, checkPassword, createSession } from "@/lib/auth";

// 登录页是独立的一段 HTML,不依赖任何被密码保护的脚本和样式。
export const dynamic = "force-dynamic";

function page(error: string, status = 200) {
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#F7F7FA">
<meta name="apple-mobile-web-app-capable" content="yes">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon.svg">
<title>词境 · 登录</title>
<style>
*{box-sizing:border-box;font-family:"DengXian","等线","PingFang SC","Microsoft YaHei UI",sans-serif}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;color:#17141F;background:#F7F7FA}
form{width:100%;max-width:360px;display:flex;flex-direction:column;gap:14px;padding:28px;border-radius:28px;background:#fff;border:1px solid #EAE8F0}
h1{margin:0;font-size:28px;font-weight:600}
p{margin:0;font-size:15px;color:#66627A}
input,button{min-height:48px;border:0;font-size:16px}
input{width:100%;padding:0 16px;border-radius:14px;background:#F1F0F5}
button{border-radius:999px;background:#6D28D9;color:#fff;font-weight:600;cursor:pointer}
input:focus-visible,button:focus-visible{outline:3px solid #FF6B0F;outline-offset:3px}
.err{color:#C4001A}
</style>
</head>
<body>
<form method="post" action="/login">
<h1>词境</h1>
<p>输入访问密码继续。</p>
<input type="password" name="password" aria-label="访问密码" autocomplete="current-password" required autofocus>
${error ? `<p class="err" role="alert">${error}</p>` : ""}
<button type="submit">进入</button>
</form>
</body>
</html>`;
  return new NextResponse(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

function toToday() {
  return new NextResponse(null, { status: 303, headers: { Location: "/studio" } });
}

export async function GET() {
  return process.env.SITE_PASSWORD ? page("") : toToday();
}

export async function POST(req: NextRequest) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return toToday();
  const form = await req.formData().catch(() => null);
  if (!(await checkPassword(String(form?.get("password") ?? ""), password))) {
    await new Promise((r) => setTimeout(r, 1000));
    return page("密码不对,再试一次。", 401);
  }
  const res = toToday();
  const https = (req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol).startsWith("https");
  res.cookies.set(COOKIE, await createSession(password), { httpOnly: true, secure: https, sameSite: "lax", path: "/", maxAge: MAX_AGE });
  return res;
}
