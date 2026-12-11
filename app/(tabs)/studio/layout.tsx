import { redirect } from "next/navigation";
import { cleanSettings, DEFAULT_SETTINGS } from "@/lib/settings";
import { readData } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.VERCEL && !cleanSettings(await readData("settings", DEFAULT_SETTINGS).catch(() => DEFAULT_SETTINGS)).ready) redirect("/start");
  return children;
}
