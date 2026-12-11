"use client";
import { useState } from "react";

export type TipText = { root: string; link: string; phrase: string; confuse: string };

export function TipBody({ tip }: { tip: TipText }) {
  return (
    <div style={{ fontSize: 15, display: "flex", flexDirection: "column", gap: 4 }}>
      {tip.root && <div><b>拆开看:</b>{tip.root}</div>}
      {tip.link && <div><b>想画面:</b>{tip.link}</div>}
      {tip.phrase && <div><b>常用搭配:</b>{tip.phrase}</div>}
      {tip.confuse && <div><b>别混了:</b>{tip.confuse}</div>}
    </div>
  );
}

// 总忘的词,当场给记法。
export function TipButton({ word }: { word: string }) {
  const [tip, setTip] = useState<TipText | null>(null);
  const [state, setState] = useState("");
  const ask = async () => {
    setState("想办法中……");
    const r = await fetch("/api/mine", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word }) }).then((x) => x.json()).catch(() => ({ ok: false, reason: "请求失败。" }));
    if (r.ok) setTip(r.tip);
    setState(r.ok ? "" : r.reason);
  };
  if (tip) return <div style={{ padding: 14, borderRadius: 14, background: "var(--soft)" }}><TipBody tip={tip} /></div>;
  return (
    <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
      <button className="solid btn" onClick={ask} disabled={state === "想办法中……"}>帮我记住它</button>
      <span className="cap" role="status">{state}</span>
    </div>
  );
}
