import { NextResponse } from "next/server";
import { loadLog } from "@/lib/log";
import { calendar, dayOf, dueWords, PACE, states, streak, todayTasks } from "@/lib/memory";
import { cleanSettings, DEFAULT_SETTINGS } from "@/lib/settings";
import { readData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const me = cleanSettings(await readData("settings", DEFAULT_SETTINGS).catch(() => DEFAULT_SETTINGS));
    const { ratings, activity, intros, saved } = await loadLog();
    const today = dayOf(Date.now());
    const log = { ratings, activity, intros };
    // 今天读过、还没做广播剧或复述的最新一节,给「开口练一次」当材料。
    const latest = saved.find((l) => l.lesson.kind === "novel") ?? saved[0];
    return NextResponse.json({
      ok: true,
      pace: me.pace,
      minutes: PACE[me.pace].minutes,
      tasks: todayTasks(log, intros, me.pace, today),
      streak: streak(log, today),
      calendar: calendar(log, today),
      due: dueWords(states(ratings, intros), today).length,
      latest: latest ? { id: latest.id, title: latest.lesson.title } : null,
    });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
