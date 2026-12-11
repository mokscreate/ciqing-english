"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { selectedTextKind, splitLine } from "@/lib/sentences";
import { findForm } from "@/lib/forms";
import type { Line } from "@/lib/scene";
import { setSentenceFavorite, type SavedSentence } from "@/lib/sentenceFavorites";
import { Lookup, type Tap } from "./Lookup";
import { Icon } from "./icons";

type Props = { lines: Line[]; title: string; targets: string[]; prose: boolean };
type Active = { line: Line; rect: DOMRect };

function paragraphs(lines: Line[], prose: boolean) {
  const marked = lines.some((line, i) => i > 0 && line.p);
  const groups: Line[][] = [];
  lines.forEach((line, i) => {
    if (!prose || i === 0 || (marked ? line.p : i % 5 === 0)) groups.push([line]);
    else groups[groups.length - 1].push(line);
  });
  return groups;
}

export function Passage({ lines, title, targets, prose }: Props) {
  const groups = useMemo(() => paragraphs(lines, prose).map((group) => group.flatMap(splitLine)), [lines, prose]);
  const [active, setActive] = useState<Active | null>(null);
  const [tap, setTap] = useState<Tap | null>(null);
  const [saved, setSaved] = useState<Set<string> | null>(null);
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const start = useRef<{ line: Line; element: HTMLElement } | null>(null);
  const selected = useRef<HTMLElement | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  function close() {
    const selection = window.getSelection();
    if (selection && selected.current?.contains(selection.anchorNode)) selection.removeAllRanges();
    selected.current = null;
    setActive(null);
    setNote("");
  }

  useEffect(() => {
    let live = true;
    const refresh = () => fetch("/api/favorites", { cache: "no-store" }).then((r) => r.json()).then((d) => {
      if (!live) return;
      setFailed(false);
      setSaved(new Set(d.sentences.filter((item: SavedSentence) => item.from === title.trim()).map((item: SavedSentence) => item.en)));
    }).catch(() => { if (live) setFailed(true); });
    void refresh();
    window.addEventListener("focus", refresh);
    function finishSelection(event: MouseEvent) {
      const origin = start.current;
      start.current = null;
      if (event.button !== 0 || !origin || !origin.element.isConnected) return;
      const selection = window.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) return;
      const { element, line } = origin;
      const text = selection.toString().trim();
      if (!selection.getRangeAt(0).intersectsNode(element)) return;
      const kind = selectedTextKind(text, line.en);
      if (kind === "word") {
        lookup(line, text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/)?.[0] ?? text);
      } else if (kind === "sentence") {
        selection.selectAllChildren(element);
        selected.current = element;
        setTap(null);
        setActive({ line, rect: element.getBoundingClientRect() });
      }
    }
    function outside(event: globalThis.PointerEvent) {
      start.current = null;
      if (!popup.current?.contains(event.target as Node)) close();
    }
    function escape(event: KeyboardEvent) { if (event.key === "Escape") close(); }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("mouseup", finishSelection);
    window.addEventListener("keydown", escape);
    window.addEventListener("scroll", close);
    window.addEventListener("resize", close);
    return () => {
      live = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("mouseup", finishSelection);
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [title]);

  function lookup(line: Line, word: string) {
    close();
    setTap({ word, en: line.en, zh: line.zh });
  }
  function renderLine(line: Line, index: number) {
    const forms = new Set(targets.map((target) => findForm(line.en, target).toLowerCase()).filter(Boolean));
    return <span key={index} className={active?.line === line ? "reading-line selected" : "reading-line"}
      onMouseDown={(event) => {
        if (event.button === 0) start.current = { line, element: event.currentTarget };
      }}>
      {line.en.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/).map((part, i) => {
        if (i % 2 === 0) return part;
        return <span key={i} className={forms.has(part.toLowerCase()) ? "tapword target" : "tapword"}
          onClick={() => { if (!window.getSelection()?.toString().trim()) lookup(line, part); }}>{part}</span>;
      })}
    </span>;
  }

  const starred = !!active && saved?.has(active.line.en.trim());
  async function toggle() {
    if (!active || saving) return;
    const { en, zh } = active.line;
    setSaving(true);
    setNote("");
    try {
      await setSentenceFavorite({ en, zh, from: title }, !starred);
      setSaved((current) => {
        const next = new Set(current);
        if (starred) next.delete(en.trim());
        else next.add(en.trim());
        return next;
      });
    } catch {
      setNote("收藏未保存，请重试");
    } finally {
      setSaving(false);
    }
  }

  const above = active && active.rect.top > window.innerHeight - active.rect.bottom;
  const inset = active ? Math.max(12, Math.min(window.innerHeight * .58 - 12,
    (above ? window.innerHeight - active.rect.top : active.rect.bottom) + 4)) : 12;
  return <>
    {groups.map((group, i) => <p key={i} className="reading-paragraph">
      {!prose && group[0].who && <b className="cap">{group[0].who} </b>}
      {group.map((line, k) => <span key={k}>{renderLine(line, k)} </span>)}
    </p>)}
    {active && !tap && createPortal(
      <div ref={popup} role="dialog" aria-label="本句翻译" className="lookup pop sentence-popup"
        style={above ? { bottom: inset } : { top: inset, bottom: "auto" }}>
        <div className="row">
          <div className="translation">{active.line.zh}</div>
          <button className="solid round" aria-label={starred ? "取消收藏句子" : "收藏句子"} aria-pressed={!!starred}
            disabled={!saved || saving} onClick={toggle}>{starred ? "★" : "☆"}</button>
          <button className="solid round" aria-label="关闭翻译" onClick={close}><Icon name="close" size={18} /></button>
        </div>
        {(note || failed) && <span role="status" className="cap">{note || "收藏读取失败，请刷新重试"}</span>}
      </div>, document.body)}
    {tap && createPortal(<Lookup key={tap.en + tap.word} tap={tap} from={title} onClose={() => { setTap(null); window.getSelection()?.removeAllRanges(); }} />, document.body)}
  </>;
}
