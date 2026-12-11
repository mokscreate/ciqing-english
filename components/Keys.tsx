"use client";
import { useEffect, useState } from "react";
import { Pill } from "@/components/ui";

const ITEMS = [
  { name: "MAIMEMO_API_TOKEN", title: "墨墨背单词 Token", desc: "用来读取你的词本和背词记录。" },
  { name: "CIQING_API_KEY", title: "DeepSeek API Key", desc: "用来生成语境和改写故事。" },
];
type Status = { editable: boolean; filled: Record<string, boolean> };

export function Keys({ onSaved }: { onSaved?: () => void }) {
  const [st, setSt] = useState<Status | null>(null);
  const [text, setText] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  useEffect(() => {
    fetch("/api/keys").then((r) => r.json()).then(setSt).catch(() => {});
  }, []);
  const save = async (name: string) => {
    setBusy(name);
    setNote((n) => ({ ...n, [name]: "保存并测试中……" }));
    try {
      const d = await (await fetch("/api/keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, value: text[name] }) })).json();
      setNote((n) => ({ ...n, [name]: d.message }));
      if (d.ok) { setSt(d); setText((t) => ({ ...t, [name]: "" })); onSaved?.(); }
    } catch {
      setNote((n) => ({ ...n, [name]: "没有保存成功。" }));
    }
    setBusy("");
  };
  return (
    <>
      {ITEMS.map(({ name, title, desc }) => (
        <section key={name} className="card rise">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2 className="t">{title}</h2>
            {st && <Pill bg={st.filled[name] ? "var(--ok-soft)" : "var(--a-soft)"} color={st.filled[name] ? "var(--ok)" : "var(--a-text)"}>{st.filled[name] ? "已填" : "未填"}</Pill>}
          </div>
          <div className="cap">{desc}</div>
          {st && !st.editable ? (
            <div className="cap">线上版本请在 Vercel 的环境变量里设置。</div>
          ) : (
            <form className="row" style={{ flexWrap: "wrap" }} onSubmit={(e) => { e.preventDefault(); save(name); }}>
              <input className="in" type="password" autoComplete="off" spellCheck={false} aria-label={title} placeholder={st?.filled[name] ? "已保存,粘贴新的可替换" : "粘贴到这里"} value={text[name] ?? ""} onChange={(e) => setText({ ...text, [name]: e.target.value })} />
              <button className="solid btn" disabled={!text[name]?.trim() || !!busy}>保存</button>
            </form>
          )}
          <div className="cap" role="status">{note[name]}</div>
        </section>
      ))}
    </>
  );
}
