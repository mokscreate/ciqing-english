import { NextResponse, type NextRequest } from "next/server";
import { lessons, type Saved } from "@/lib/history";
import type { Added } from "@/lib/log";
import type { Activity, RatingEvent } from "@/lib/memory";
import { mergeList, mergeMap, mergeProgress } from "@/lib/merge";
import type { ReadingScore } from "@/lib/scene";
import { readData, updateData, writeData } from "@/lib/store";
import { snapshot } from "@/lib/backup";

export const dynamic = "force-dynamic";

const fail = (reason: string) => NextResponse.json({ ok: false, reason });
const time = (v: unknown) => typeof v === "string" && !Number.isNaN(Date.parse(v));

// 把导出文件并进本机。动手前先把现有数据另存一份。
export async function POST(req: NextRequest) {
  if (process.env.VERCEL) return fail("导入只在本机版本可用。");
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || !Array.isArray(b.ratings) || !Array.isArray(b.lessons)) return fail("这个文件不是词境导出的数据。");
  try {
    await writeData(`backup-${Date.now()}`, await snapshot());
    const before = { lessons: (await lessons()).length, ratings: (await readData<unknown[]>("ratings", [])).length };
    await updateData<RatingEvent[]>("ratings", [], (all) => mergeList(all, b.ratings, (x) => `${x.word}|${x.at}|${x.rating}`, (x) => typeof x.word === "string" && ["认识", "模糊", "忘记"].includes(x.rating) && time(x.at)).sort((x, y) => Date.parse(x.at) - Date.parse(y.at)));
    await updateData<Saved[]>("lessons", [], (all) => mergeList(all, b.lessons, (x) => x.id, (x) => typeof x.id === "string" && time(x.at) && Array.isArray(x.lesson?.lines) && Array.isArray(x.lesson?.words) && typeof x.lesson.title === "string").sort((x, y) => Date.parse(y.at) - Date.parse(x.at)));
    await updateData<Activity[]>("activity", [], (all) => mergeList(all, b.activity, (x) => `${x.type}|${x.ref}|${x.at}`, (x) => typeof x.type === "string" && time(x.at)));
    await updateData<ReadingScore[]>("reading", [], (all) => mergeList(all, b.reading, (x) => x.lesson, (x) => typeof x.lesson === "string" && x.total > 0));
    await updateData<Added[]>("added", [], (all) => mergeList(all, b.added, (x) => x.word.toLowerCase(), (x) => typeof x.word === "string" && typeof x.en === "string" && time(x.at)));
    await updateData("books-progress", {}, (all: Record<string, Record<string, object>>) => mergeProgress(all, b.progress));
    for (const name of ["grades", "tips", "cards"] as const) await updateData<Record<string, unknown>>(name, {}, (all) => mergeMap(all, b[name]));
    return NextResponse.json({ ok: true, lessons: (await lessons()).length - before.lessons, ratings: (await readData<unknown[]>("ratings", [])).length - before.ratings });
  } catch {
    return fail("导入没有完成。导入前的数据已另存在 data 目录里。");
  }
}
