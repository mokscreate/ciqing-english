import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { askJson, llmBlocked } from "@/lib/llm";
import type { Added } from "@/lib/log";
import { readData, updateData } from "@/lib/store";

// 读课文时点任意单词:给出这句话里的意思,可以加入复习。
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Found = { base: string; phon: string; meaning: string; here: string; parts?: string };

const SYSTEM = `你帮中国的英语学习者查词。给出这个词在给定句子里的用法。
base:词典原形(小写,专有名词保留大写);phon:必须是 base 原形的美式国际音标，和显示的词头一致，不要把复数或过去式的发音配给原形，音标只写一组;meaning:这个词最常用的中文释义,不超过 3 个;here:在这句话里具体是什么意思,一句中文,如果是固定搭配或短语要指出来。
parts: 用简短中文拆解词根、前缀、后缀或复合词，标明每部分含义；遇到屈折变化可补充原形和词尾。按构词顺序用「 + 」连接。现代英语里没有可靠拆法时，写「无常用拆分」，有把握时可附一句词源。禁止凭拼写猜测，词源与现代构词分别标明。
只输出 json 对象:{"base":"","phon":"","meaning":"","here":"","parts":""}`;

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const word = String(b.word ?? "").trim().slice(0, 40);
  const sentence = String(b.sentence ?? "").trim().slice(0, 600);
  if (!/^[A-Za-z][A-Za-z'’-]*$/.test(word) || !sentence) return NextResponse.json({ ok: false, reason: "这个词查不了。" }, { status: 400 });

  // 加入复习:带上原句,以后复习卡就用你读到它的那句话。
  if (b.add) {
    const item: Added = { word: String(b.base ?? word).trim().slice(0, 40) || word, meaning: String(b.meaning ?? "").slice(0, 100), en: sentence, zh: String(b.zh ?? "").slice(0, 600), from: String(b.from ?? "").slice(0, 100), at: new Date().toISOString() };
    try {
      await updateData<Added[]>("added", [], (all) => (all.some((x) => x.word.toLowerCase() === item.word.toLowerCase()) ? all : [...all, item]));
      return NextResponse.json({ ok: true });
    } catch {
      return NextResponse.json({ ok: false, reason: "没有保存成功。" });
    }
  }

  const key = `${word.toLowerCase()}|${createHash("sha1").update(sentence).digest("hex").slice(0, 12)}`;
  const cached = (await readData<Record<string, Found>>("lookups", {}))[key];
  if (cached?.parts) return NextResponse.json({ ok: true, found: cached });
  const blocked = llmBlocked();
  if (blocked) return NextResponse.json({ ok: false, reason: blocked });
  const r = await askJson(SYSTEM, `句子:${sentence}\n要查的词:${word}`, 30_000);
  if ("error" in r) return NextResponse.json({ ok: false, reason: r.error });
  const d = r.data as Record<string, unknown>;
  const found: Found = { base: String(d.base || word).slice(0, 40), phon: String(d.phon ?? ""), meaning: Array.isArray(d.meaning) ? d.meaning.join(";") : String(d.meaning ?? ""), here: String(d.here ?? ""), parts: typeof d.parts === "string" ? d.parts.trim().slice(0, 240) || "无常用拆分" : "无常用拆分" };
  if (!found.meaning) return NextResponse.json({ ok: false, reason: "没有查到,请再试一次。" });
  await updateData<Record<string, Found>>("lookups", {}, (all) => ({ ...all, [key]: found })).catch(() => {});
  return NextResponse.json({ ok: true, found });
}
