import { NextResponse } from "next/server";
import type { SavedSentence } from "@/lib/sentenceFavorites";
import { BOOKS } from "@/lib/books";
import { appendCloudWords, memoBlocked } from "@/lib/memo";
import { readData, updateData } from "@/lib/store";

import type { Favorite } from "@/lib/starredWords";
const interval = 24 * 60 * 60 * 1000;
let running: Promise<number> | undefined;
export const dynamic = "force-dynamic";

function titleFor(from: string) {
  return BOOKS.find((book) => from.replace(/^《/, "").startsWith(book.title))?.title ?? "词境收藏";
}

async function sync(manual: boolean) {
  const all = await readData<Favorite[]>("lookup-favorites", []);
  const pending = all.filter((item) => !item.synced);
  if (!pending.length || (!manual && Date.now() - pending[0].at < interval)) return 0;
  if (memoBlocked()) throw new Error("请先连接墨墨。");
  let count = 0;
  for (const title of new Set(pending.map((item) => item.title))) {
    const group = pending.filter((item) => item.title === title);
    await appendCloudWords(title, group.map((item) => item.word));
    await updateData<Favorite[]>("lookup-favorites", [], (items) => items.map((item) =>
      group.some((saved) => saved.title === item.title && saved.word === item.word) ? { ...item, synced: true } : item));
    count += group.length;
  }
  return count;
}

export async function GET() {
  const [items, sentences] = await Promise.all([
    readData<Favorite[]>("lookup-favorites", []),
    readData<SavedSentence[]>("sentence-favorites", []),
  ]);
  return NextResponse.json({
    items: items.sort((a, b) => b.at - a.at),
    sentences: sentences.sort((a, b) => b.at - a.at),
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  try {
    if (body.action === "sync") {
      running ??= sync(body.manual === true).finally(() => { running = undefined; });
      return NextResponse.json({ ok: true, count: await running });
    }
    if (body.kind === "sentence") {
      const en = String(body.en ?? "").trim();
      const zh = String(body.zh ?? "").trim();
      const from = String(body.from ?? "").trim();
      if (!en || !zh || !from || en.length > 8000 || zh.length > 8000 || from.length > 500 ||
          !["save", "remove"].includes(body.action)) {
        return NextResponse.json({ ok: false, reason: "句子信息不完整。" }, { status: 400 });
      }
      const save = body.action === "save";
      await updateData<SavedSentence[]>("sentence-favorites", [], (items) => {
        const matches = (item: SavedSentence) => item.from === from && item.en === en;
        if (!save) return items.filter((item) => !matches(item));
        return items.some(matches) ? items : [...items, { en, zh, from, at: Date.now() }];
      });
      return NextResponse.json({ ok: true, saved: save });
    }
    const word = String(body.word ?? "").trim().toLowerCase();
    if (!/^[a-z]+(?:['’-][a-z]+)*$/.test(word) || word.length > 40) return NextResponse.json({ ok: false, reason: "这个词无法收藏。" }, { status: 400 });
    const title = titleFor(String(body.from ?? ""));
    if (body.action === "status") {
      const items = await readData<Favorite[]>("lookup-favorites", []);
      return NextResponse.json({ ok: true, saved: items.some((item) => item.title === title && item.word === word) });
    }
    if (body.action === "remove") {
      await running?.catch(() => {});
      await updateData<Favorite[]>("lookup-favorites", [], (items) =>
        items.filter((item) => item.title !== title || item.word !== word));
      return NextResponse.json({ ok: true, saved: false });
    }
    if (body.action !== "save") return NextResponse.json({ ok: false }, { status: 400 });
    await updateData<Favorite[]>("lookup-favorites", [], (items) =>
      items.some((item) => item.title === title && item.word === word) ? items : [...items, { word, title, at: Date.now(),
        en: String(body.en ?? "").slice(0, 8000), zh: String(body.zh ?? "").slice(0, 8000),
        from: String(body.from ?? "").slice(0, 500), phon: String(body.phon ?? '').slice(0, 100), meaning: String(body.meaning ?? '').slice(0, 200) }]);
    return NextResponse.json({ ok: true, saved: true });
  } catch {
    return NextResponse.json({ ok: false, reason: body.action === "sync" ? "墨墨同步未完成，可重试。" : "收藏未保存，请重试。" }, { status: 502 });
  }
}
