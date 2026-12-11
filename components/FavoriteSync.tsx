"use client";
import { useEffect, useState } from "react";

async function sync(manual: boolean) {
  return fetch("/api/favorites", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sync", manual }),
  }).then((r) => r.json()).catch(() => ({ ok: false, reason: "墨墨同步失败，可重试。" }));
}

export function FavoriteSync({ onSynced, showButton = true }: { onSynced?: () => void; showButton?: boolean }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const check = () => void sync(false).then((result) => { if (result.ok && result.count) onSynced?.(); });
    check();
    const timer = window.setInterval(check, 60 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [onSynced]);
  return <div className="row">
    {showButton && <button className="solid btn" disabled={busy} onClick={async () => {
      setBusy(true);
      const result = await sync(true);
      setNote(result.ok ? (result.count ? `已同步 ${result.count} 个词` : "没有待同步的收藏") : result.reason);
      onSynced?.();
      setBusy(false);
    }}>{busy ? "同步中…" : "同步收藏到墨墨"}</button>}
    {note && <span className="cap" role="status">{note}</span>}
  </div>;
}
