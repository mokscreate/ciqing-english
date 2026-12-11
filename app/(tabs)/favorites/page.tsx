"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { phonetic } from "@/lib/phonetic";
import { setSentenceFavorite, type SavedSentence } from "@/lib/sentenceFavorites";
import { FavoriteSync } from "@/components/FavoriteSync";

type Favorite = { word: string; title: string; at: number; synced?: boolean; phon?: string; meaning?: string };

export default function FavoritesPage() {
  const [sentences, setSentences] = useState<SavedSentence[]>([]);
  const [removing, setRemoving] = useState(false);
  const [message, setMessage] = useState("");
  const [items, setItems] = useState<Favorite[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/favorites", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const result = await response.json();
      setItems(result.items);
      setSentences(result.sentences);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);
  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  async function remove(item: SavedSentence) {
    setRemoving(true);
    setMessage("");
    try {
      await setSentenceFavorite(item, false);
      setSentences((all) => all.filter((entry) => entry.en !== item.en || entry.from !== item.from));
    } catch {
      setMessage("取消收藏失败，请重试");
    } finally {
      setRemoving(false);
    }
  }
  const groups = new Map<string, Favorite[]>();
  for (const item of items) {
    const group = groups.get(item.title) ?? [];
    group.push(item);
    groups.set(item.title, group);
  }

  return <>
    <header className="rise"><h1 className="h1">收藏</h1></header>
    {state === "loading" && <p role="status">读取收藏中…</p>}
    {state === "error" && <div role="alert">收藏暂时无法读取。 <button className="solid btn" onClick={refresh}>重试</button></div>}
    {state === "ready" && !items.length && !sentences.length && <section className="card">
      <p>还没有收藏。</p>
      <Link href="/review" className="solid btn">去复习页划词</Link>
    </section>}
    {!!sentences.length && <section className="card">
      <h2 className="t">句子 · {sentences.length}</h2>
      {message && <span role="alert">{message}</span>}
      {sentences.map((item) => <div className="row saved-line" key={item.from + item.en}>
        <div style={{ flex: 1 }}>
          <details><summary>{item.en}</summary><div className="sub">{item.zh}</div></details>
          <span className="cap">{item.from}</span>
        </div>
        <button className="solid round" disabled={removing} aria-label="取消收藏句子" onClick={() => remove(item)}>★</button>
      </div>)}
    </section>}
    {!!items.length && <h2 className="t">单词 · {items.length}</h2>}
    <FavoriteSync onSynced={refresh} showButton={state === "ready" && items.some((item) => !item.synced)} />
    {[...groups].map(([title, group]) => <section className="card" key={title}>
      <h2 className="t">{title} · {group.length} 个词</h2>
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {group.map((item) => <li className="row" key={item.word} style={{ justifyContent: "space-between", padding: "10px 0", borderTop: "1px solid var(--line)" }}>
          <div><b>{item.word}</b> {item.phon && <span className="cap">{phonetic(item.phon)}</span>}
            {item.meaning && <div>{item.meaning}</div>}
          </div>
          <span className="cap">{item.synced ? "已同步" : "待同步"}</span>
        </li>)}
      </ul>
    </section>)}
  </>;
}
