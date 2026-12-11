"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { phonetic } from "@/lib/phonetic";
import { Icon } from "./icons";

export type Tap = { word: string; en: string; zh: string };
type Found = { base: string; phon: string; meaning: string; here: string; parts?: string };

const post = (body: object) => fetch("/api/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ ok: false, reason: "请求失败。" }));

// 查词浮层,固定在底部操作条上方,不打断阅读位置。
export function Lookup({ tap, from, onClose, anchor }: { tap: Tap; from: string; onClose: () => void; anchor?: { x: number; y: number; bottom: number } }) {
  const dialog = useRef<HTMLDivElement>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [note, setNote] = useState("");
  const [added, setAdded] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const favorite = (action: string, word: string) => fetch("/api/favorites", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, word, from, en: tap.en, zh: tap.zh, phon: found?.phon, meaning: found?.meaning }),
  }).then((r) => r.json()).catch(() => ({ ok: false, reason: "收藏请求失败。" }));
  useEffect(() => {
    let live = true;
    setFound(null);
    setNote("");
    setAdded(null);
    post({ word: tap.word, sentence: tap.en }).then((d) => { if (live) { if (d.ok) setFound(d.found); else setNote(d.reason); } });
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && dialog.current && !dialog.current.contains(event.target)) onClose();
    };
    window.addEventListener("keydown", esc);
    document.addEventListener("pointerdown", outside, true);
    return () => {
      live = false;
      window.removeEventListener("keydown", esc);
      document.removeEventListener("pointerdown", outside, true);
    };
    // onClose 每次渲染都是新函数,只按点的词重新查。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tap]);
  const add = async () => {
    if (!found || added === null || saving) return;
    setSaving(true);
    const d = await favorite(added ? "remove" : "save", found.base);
    if (d.ok) { setAdded(d.saved); setNote(""); } else setNote(d.reason);
    setSaving(false);
  };
  useEffect(() => {
    if (!found) return;
    let active = true;
    favorite("status", found.base).then((d) => {
      if (!active) return;
      if (d.ok) setAdded(!!d.saved);
      else setNote("收藏状态读取失败，请重新查词");
    });
    return () => { active = false; };
  }, [anchor, found, from]);
  const [position, setPosition] = useState<React.CSSProperties>();
  const header = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!anchor || !dialog.current || !header.current || !body.current) return;
    const place = () => {
      const gap = 8;
      const edge = 12;
      const width = Math.min(360, window.innerWidth - edge * 2);
      const above = anchor.y - gap - edge;
      const below = window.innerHeight - anchor.bottom - gap - edge;
      const needed = (header.current?.offsetHeight ?? 0) + (body.current?.scrollHeight ?? 0) + 38;
      const putAbove = needed <= above || (needed > below && above >= below);
      setPosition({
        left: Math.max(edge, Math.min(anchor.x - width / 2, window.innerWidth - width - edge)),
        width,
        translate: "none",
        top: putAbove ? "auto" : Math.max(edge, anchor.bottom + gap),
        bottom: putAbove ? Math.max(edge, window.innerHeight - anchor.y + gap) : "auto",
        maxHeight: Math.max(0, putAbove ? above : below),
        overflow: "hidden",
      });
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(header.current);
    resize.observe(body.current);
    window.addEventListener("resize", place);
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [anchor, found, note]);
  return (
    <div ref={dialog} className="lookup pop" style={anchor ? position : undefined} role="dialog" aria-label={`${tap.word} 的解释`}>
      <div ref={header} className="row" style={{ justifyContent: "space-between", flexShrink: 0, flexWrap: "nowrap" }}>
        <div><span className="t" style={{ fontSize: 22 }}>{found?.base ?? tap.word}</span> <span className="cap">{phonetic(found?.phon)}</span></div>
        <div className="row" style={{ flexShrink: 0, flexWrap: "nowrap" }}>
          <button className="solid round" onClick={add} disabled={saving || !found || added === null} aria-pressed={!!added} title={added ? "取消收藏" : "收藏并加入复习"} aria-label={added ? "取消收藏" : "收藏并加入复习"} style={{ fontSize: 22 }}>{added ? "★" : "☆"}</button>
          <button className="solid round" onClick={onClose} aria-label="关闭解释"><Icon name="close" size={18} sw={2.4} /></button>
        </div>
      </div>
      <div ref={body} style={{ minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
      {!found && !note && <div className="cap" role="status">正在查……</div>}
      {found && (
        <>
          <div style={{ fontWeight: 600 }}>{found.meaning}</div>
          <div className="sub">{found.here}</div>
          {found.parts && <div className="cap"><b>构词</b> · {found.parts}</div>}
        </>
      )}
      {note && <div className="cap" role="alert">{note}</div>}
      </div>
    </div>
  );
}
