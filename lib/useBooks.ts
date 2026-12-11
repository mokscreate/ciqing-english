"use client";
import { useCallback, useEffect, useState } from "react";
import type { BookKind } from "./scene";
import type { Swap } from "./settings";

type Ref = { index: number; lesson: string };
export type Book = { id: string; title: string; author: string; level: string; tags: string[]; parts: number; words: number; next: number; nextDrama: number; covered: number; practised: number; novel: Ref[]; drama: Ref[]; old: Ref[] };

// 全书原文词数换算:每节原文多少词,改写后读一节、读完全书大约多久。
// 实测小说版一节 500 到 700 词,按每分钟 100 词边看边查估算。
export function bookSize(b: Book): string {
  if (!b.parts) return "";
  const each = Math.round(b.words / b.parts / 10) * 10;
  const hours = Math.round((b.parts * 6) / 6) / 10;
  return `原文约 ${(b.words / 10000).toFixed(1)} 万词,分 ${b.parts} 节,每节原文约 ${each} 词。改写版一节约 600 词,读完约 6 分钟,连练习约 15 到 20 分钟;只读小说版读完全书约 ${hours} 小时。`;
}

export function useBooks() {
  const [data, setData] = useState<{ books: Book[]; stubborn: number } | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<Record<string, string>>({});
  const load = useCallback(() => fetch("/api/books").then((r) => r.json()).then(setData).catch(() => setNote({ _: "书架没有读到,请刷新。" })), []);
  useEffect(() => { load(); }, [load]);
  const post = async (id: string, body: object, wait: string): Promise<boolean> => {
    setBusy(id);
    setNote({ [id]: wait });
    const d = await fetch("/api/books", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...body }) }).then((r) => r.json()).catch(() => ({ reason: "请求失败。" }));
    setNote({ [id]: d.ok ? "" : d.reason });
    // 整页跳转:从课文页打开下一节时也能重新读取。
    if (d.ok && d.lesson) window.location.assign(`/lesson?id=${d.lesson}`);
    else { await load(); setBusy(""); }
    return !!d.ok;
  };
  const download = (id: string) => post(id, { action: "add" }, "正在下载原文……");
  const open = (id: string, index: number, kind: BookKind, swap?: Swap) => post(id, { action: "open", index, kind, swap }, `DeepSeek 正在${kind === "drama" ? "改成广播剧" : "改写这一节"},大约半分钟到两分钟……`);
  return { data, busy, note, download, open };
}
