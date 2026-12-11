"use client";

import Link from "next/link";
import { RecallCard } from "./RecallCard";
import { useCallback, useEffect, useState } from "react";

type Word = { word: string; meaning: string };

export function ReviewReading({ onDrill }: { onDrill: () => void }) {
  const [words, setWords] = useState<Word[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const response = await fetch("/api/review-words");
      const data = await response.json();
      if (!data.ok) throw new Error();
      setWords(data.words);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return <section className="card" aria-labelledby="review-word-list">
    <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
      <h2 className="t" id="review-word-list">今日扫词{words?.length ? ` · ${words.length} 词` : ""}</h2>
    </div>
    {error ? <div role="alert">词表读取失败。 <button className="solid btn" onClick={load}>重试</button></div>
      : !words ? <p role="status">正在读取词表…</p>
      : !words.length ? <p>暂无可复习的词。</p>
      : <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 205px), 1fr))", gap: "6px 16px" }}>
        {words.map((item) => <li key={item.word}><RecallCard item={item} source="review" /></li>)}
      </ul>}
    <div className="row" style={{ flexWrap: "wrap" }}>
      {!!words?.length && <Link className="solid tint btn" href={{
        pathname: "/lesson", query: { gen: "1", review: "1", words: words.map((item) => item.word).join(",") },
      }}>读今天的文章</Link>}
      <button className="solid btn" onClick={onDrill}>逐词练习</button>
    </div>
  </section>;
}
