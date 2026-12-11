"use client";
import { useState, type MouseEvent } from "react";
import { Lookup, type Tap } from "./Lookup";

export function ReviewLookup({ en, zh, from, form, hide }: { en: string; zh: string; from: string; form: string; hide?: boolean }) {
  const [tap, setTap] = useState<(Tap & { x: number; y: number; bottom: number }) | null>(null);
  const at = form ? en.indexOf(form) : -1;
  function select(event: MouseEvent<HTMLSpanElement>) {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setTap({ word: event.currentTarget.textContent ?? "", en, zh, x: rect.left + rect.width / 2, y: rect.top, bottom: rect.bottom });
  }
  function words(value: string) {
    return value.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/).map((word, index) =>
      index % 2 ? <span key={index} data-lookup-word onClick={select} style={{ cursor: "pointer" }}>{word}</span> : word
    );
  }
  return <span onMouseUp={(event) => {
    const selection = window.getSelection();
    const word = selection?.toString().trim();
    if (!selection?.rangeCount || !word || !/^[A-Za-z]+(?:['’-][A-Za-z]+)*$/.test(word)) return;
    const range = selection.getRangeAt(0);
    if (!event.currentTarget.contains(range.commonAncestorContainer)) return;
    const rect = range.getBoundingClientRect();
    setTap({ word, en, zh, x: rect.left + rect.width / 2, y: rect.top, bottom: rect.bottom });
  }}>
    {at < 0 ? words(en) : <>
      {words(en.slice(0, at))}
      {hide ? <span aria-label="空格" style={{ display: "inline-block", minWidth: 72, borderBottom: "3px solid var(--p)" }}>&nbsp;</span> : <b style={{ color: "var(--p)" }}>{words(form)}</b>}
      {words(en.slice(at + form.length))}
    </>}
    {tap && <Lookup tap={tap} from={from} anchor={tap} onClose={() => { setTap(null); window.getSelection()?.removeAllRanges(); }} />}
  </span>;
}
