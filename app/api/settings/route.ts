import { NextResponse, type NextRequest } from "next/server";
import { cleanSettings, DEFAULT_SETTINGS } from "@/lib/settings";
import { readData, updateData } from "@/lib/store";

export const dynamic = "force-dynamic";

const current = async () => cleanSettings(await readData("settings", DEFAULT_SETTINGS).catch(() => DEFAULT_SETTINGS));

export async function GET() {
  return NextResponse.json(await current());
}

// 只改传来的那几项,其余保持原样。
export async function POST(req: NextRequest) {
  const patch = (await req.json().catch(() => ({}))) as object;
  try {
    await updateData<object>("settings", DEFAULT_SETTINGS, (old) => cleanSettings({ ...old, ...patch }));
    return NextResponse.json({ ok: true, settings: await current() });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
