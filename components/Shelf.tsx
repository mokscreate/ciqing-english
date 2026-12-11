"use client";
import Link from "next/link";
import type { Settings } from "@/lib/settings";
import { BookModes } from "@/components/BookModes";
import { bookSize, useBooks } from "@/lib/useBooks";
import type { Save } from "@/lib/useSettings";

export function Shelf({ s, save }: { s: Settings; save: Save }) {
  const { data, busy, note, download, open } = useBooks();
  const books = data ? [...data.books].sort((a, b) => Number(b.id === s.book) - Number(a.id === s.book)) : [];
  return (
    <>
      <div className="cap" role="status">{note._ ?? (data ? `待学顽固词 ${data.stubborn} 个` : "读取中……")}</div>
      {books.map((b) => (
        <section key={b.id} className="card rise">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <h2 className="t">{b.title}</h2>
              <div className="cap">{b.author} · {b.level}</div>
            </div>
            {s.book === b.id && <span className="pill" style={{ background: "var(--a-soft)", color: "var(--a-text)", flexShrink: 0 }}>在读</span>}
          </div>
          {!!b.parts && <div className="cap">{bookSize(b)}</div>}
          {!!b.parts && !!data?.stubborn && <div className="cap">原文含顽固词 {b.covered} 个 · 已练 {b.practised} 个</div>}
          {!b.parts ? (
            <button className="solid btn" disabled={!!busy} onClick={() => download(b.id)}>下载原文</button>
          ) : s.book === b.id ? (
            <BookModes b={b} busy={busy} open={open} />
          ) : (
            <button className="solid btn" style={{ alignSelf: "flex-start" }} onClick={() => save({ book: b.id })}>设为在读</button>
          )}
          {([["小说", b.novel], ["广播剧", b.drama], ["旧版", b.old]] as const).map(([name, list]) => !!list.length && (
            <div key={name} className="wrap">
              <span className="cap" style={{ alignSelf: "center" }}>{name}</span>
              {list.map((r) => <Link key={r.index} className="chip fx" href={`/lesson?id=${r.lesson}`} style={{ background: "var(--soft)" }}>第 {r.index + 1} 节</Link>)}
            </div>
          ))}
          <div className="cap" role="status">{note[b.id]}</div>
        </section>
      ))}
    </>
  );
}
