"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_SETTINGS, type Settings } from "./settings";

// 朗读和课文页直接读浏览器缓存,所以语速和中文对照顺手抄一份过去。
const mirror = (s: Settings) => {
  localStorage.setItem("ciqing.pref.rate", JSON.stringify(s.rate));
  localStorage.setItem("ciqing.pref.zh", JSON.stringify(s.zh));
};

export type Save = (patch: Partial<Settings>) => Promise<boolean>;

export function useSettings() {
  const [s, setS] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState("");
  const pending = useRef<Partial<Settings>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const waiting = useRef<((ok: boolean) => void)[]>([]);
  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then((d: Settings) => { setS(d); mirror(d); setLoaded(true); }).catch(() => setNote("设置没有读到,请刷新。"));
  }, []);
  // 连续改动(比如打字)合并成一次保存。
  const save: Save = useCallback((patch) => {
    setS((old) => { const next = { ...old, ...patch }; mirror(next); return next; });
    Object.assign(pending.current, patch);
    if (patch.freq) Object.keys(localStorage).filter((k) => k.startsWith("review:")).forEach((k) => localStorage.removeItem(k));
    clearTimeout(timer.current);
    return new Promise<boolean>((done) => {
      waiting.current.push(done);
      timer.current = setTimeout(async () => {
        const body = pending.current;
        pending.current = {};
        const ok = await fetch("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.ok).catch(() => false);
        setNote(ok ? "已保存" : "没有保存成功");
        waiting.current.splice(0).forEach((f) => f(ok));
      }, 300);
    });
  }, []);
  return { s, loaded, save, note };
}
