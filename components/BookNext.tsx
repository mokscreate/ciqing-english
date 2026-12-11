"use client";
import Link from "next/link";
import { BookModes } from "@/components/BookModes";
import { useBooks } from "@/lib/useBooks";

// 名著课文末尾:接着读下一节,或回头做广播剧复习。
export function BookNext({ id }: { id: string }) {
  const { data, busy, note, open } = useBooks();
  const b = data?.books.find((x) => x.id === id);
  if (!b?.parts) return null;
  return (
    <section className="card tinted">
      <h2 className="t">接下来</h2>
      <BookModes b={b} busy={busy} open={open} />
      <div className="cap" role="status">{note[b.id]}</div>
      <Link className="solid btn" href="/studio" style={{ alignSelf: "flex-start" }}>回到语境</Link>
    </section>
  );
}
