"use client";
import type { Settings } from "@/lib/settings";
import { bookSize, useBooks } from "@/lib/useBooks";
import type { Save } from "@/lib/useSettings";

// 选一本当前在读的书。合题材的排前面,没下载的选中时下载原文。
export function BookPicker({ s, save }: { s: Settings; save: Save }) {
  const { data, busy, note, download } = useBooks();
  const fits = (tags: string[]) => tags.some((t) => s.likes.includes(t));
  const books = data ? [...data.books].sort((a, b) => Number(fits(b.tags)) - Number(fits(a.tags))) : [];
  const choose = async (id: string, has: boolean) => {
    if (!has && !(await download(id))) return;
    save({ book: id, confirmed: [...new Set([...s.confirmed, "book" as const])] });
  };
  return (
    <>
      {!data && <div className="cap" role="status">{note._ ?? "正在读取书目……"}</div>}
      {books.map((b) => (
        <div key={b.id} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line)", paddingTop: 12 }}>
          <div>
            <div className="t">{b.title}</div>
            <div className="cap">{b.author} · {b.level} · {b.tags.join("、")}{fits(b.tags) ? " · 合你口味" : ""}</div>
            {!!b.parts && <div className="cap">{bookSize(b)}</div>}
            {!!b.covered && <div className="cap">原文含你的顽固词 {b.covered} 个</div>}
            {note[b.id] && <div className="cap" role="status">{note[b.id]}</div>}
          </div>
          <button className={s.book === b.id ? "solid tint btn" : "solid btn"} aria-pressed={s.book === b.id} disabled={!!busy} onClick={() => choose(b.id, !!b.parts)} style={{ flexShrink: 0 }}>{s.book === b.id ? "已选" : "选这本"}</button>
        </div>
      ))}
    </>
  );
}
