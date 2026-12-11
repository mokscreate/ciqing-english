import { NextResponse, type NextRequest } from "next/server";
import { updateData } from "@/lib/store";

export const dynamic = "force-dynamic";

type Rating = { word: string; rating: string; from: string; at: string };

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const word = String(b?.word ?? "").trim().slice(0, 40);
  const rating = ["认识", "模糊", "忘记"].find((x) => x === b?.rating);
  if (!word || !rating) return NextResponse.json({ ok: false }, { status: 400 });
  const item = { word, rating, from: ["lesson", "blank", "speak", "talk", "retell"].find((x) => x === b?.from) ?? "review", at: new Date().toISOString() };
  try {
    await updateData<Rating[]>("ratings", [], (all) => [...all, item]);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
