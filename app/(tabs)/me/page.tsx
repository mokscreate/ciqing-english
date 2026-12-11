"use client";
import Link from "next/link";
import { BookPicker } from "@/components/BookPicker";
import { Data } from "@/components/Data";
import { DifficultyFields, PrefFields } from "@/components/Fields";
import { Keys } from "@/components/Keys";
import { useSettings } from "@/lib/useSettings";

export default function MePage() {
  const { s, loaded, save, note } = useSettings();
  return (
    <>
      <header className="rise">
        <h1 className="h1">我的</h1>
      </header>
      <div className="grid">
        <Keys />
        {loaded && (
          <>
            <section className="card rise">
              <h2 className="t">难度和题材</h2>
              <DifficultyFields s={s} save={save} />
            </section>
            <section className="card rise">
              <h2 className="t">学习习惯</h2>
              <PrefFields s={s} save={save} />
            </section>
            <section className="card rise">
              <h2 className="t">在读的书</h2>
              <BookPicker s={s} save={save} />
            </section>
          </>
        )}
        <div className="cap" role="status">{note}</div>
        <Link className="solid btn" href="/start">重新看开启页</Link>
        <Data />
      </div>
    </>
  );
}
