import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifySession } from "@/lib/auth";

// 配置了 SITE_PASSWORD 时,除登录页和「添加到主屏幕」需要的两个文件外,全部要求登录。
// 不设 matcher:页面脚本里带着示例词本数据,静态文件也要一起拦。
const OPEN = new Set(["/login", "/manifest.webmanifest", "/icon.svg"]);

export async function middleware(req: NextRequest) {
  const password = process.env.SITE_PASSWORD;
  const { pathname } = req.nextUrl;
  const host = req.headers.get("host") ?? "";
  // 本机没设密码时只认本机地址,防止别的网站借域名指向本机来读数据。
  if (!process.env.VERCEL && !password && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return new NextResponse("forbidden", { status: 403 });
  // 会改数据或花额度的接口,不接受其他网页发起的请求。
  if (pathname.startsWith("/api/") && req.method !== "GET") {
    const origin = req.headers.get("origin");
    const same = !origin || origin.replace(/^https?:\/\//, "") === host;
    if (!same || !req.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!password || OPEN.has(pathname)) return NextResponse.next();
  if (await verifySession(req.cookies.get(COOKIE)?.value, password)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.url));
}
