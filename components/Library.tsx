"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Item = { id: string; at: string; fmt: string; count: number; title: string };

export function Library() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch("/api/lessons").then((r) => r.json()).then((d) => setItems(d.items)).catch(() => setFailed(true));
  }, []);
  return (
    <section className="card rise">
      <h2 className="t">语境库</h2>
      <div className="cap" role="status">{failed ? "没有读到保存的语境。" : !items ? "读取中……" : items.length ? null : "还没有保存的语境,去「名著」或「短语境」生成一篇。"}</div>
      {items?.map((l) => (
        <Link key={l.id} className="listrow" href={`/lesson?id=${l.id}`}>
          <span><span className="t" style={{ display: "block" }}>{l.title}</span><span className="cap">{l.fmt} · {l.count} 个词 · {new Date(l.at).toLocaleDateString("zh-CN", { month: "long", day: "numeric" })}</span></span>
          <span className="pill" style={{ background: "var(--p-soft)", color: "var(--p)" }}>练习</span>
        </Link>
      ))}
    </section>
  );
}
