import { NextResponse, type NextRequest } from "next/server";
import { lessons } from "@/lib/history";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const all = await lessons();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ ok: true, items: all.map((x) => ({ id: x.id, at: x.at, fmt: x.fmt, count: x.count, title: x.lesson.title })) });
  const found = all.find((x) => x.id === id);
  return found ? NextResponse.json({ ok: true, lesson: found.lesson }) : NextResponse.json({ ok: false }, { status: 404 });
}
