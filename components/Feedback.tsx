"use client";
import { useState } from "react";

type Result = { ok: boolean; reason?: string; pass?: boolean; comment?: string; better?: string };

export function Feedback({ zh, reference, word, answer, onResult }: { zh: string; reference: string; word?: string; answer: string; onResult?: (pass: boolean) => void }) {
  const [r, setR] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState("");
  const check = async () => {
    setBusy(true);
    setAsked(answer);
    const result: Result = await fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ zh, reference, word, answer }) }).then((x) => x.json()).catch(() => ({ ok: false, reason: "请求失败。" }));
    setR(result);
    if (result.ok) onResult?.(!!result.pass);
    setBusy(false);
  };
  if (!answer.trim()) return null;
  return (
    <>
      <button className="solid btn" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={check}>{busy ? "点评中……" : "点评我这句"}</button>
      {r && asked === answer && (
        <div role="status" style={{ padding: 14, borderRadius: 14, background: r.pass ? "var(--ok-soft)" : "var(--a-soft)" }}>
          {r.ok ? (
            <>
              <div style={{ fontWeight: 600, color: r.pass ? "var(--ok)" : "var(--a-text)" }}>{r.pass ? "过关" : "再改改"}</div>
              <div>{r.comment}</div>
              {r.better && <div className="sub">改后:{r.better}</div>}
            </>
          ) : r.reason}
        </div>
      )}
    </>
  );
}
