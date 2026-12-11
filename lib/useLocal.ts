"use client";
import { useCallback, useEffect, useState } from "react";

// 带 localStorage 的 state。服务端渲染时用默认值,挂载后再读取,避免水合不一致。
export function useLocal<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [val, setVal] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("ciqing." + key);
      if (raw !== null) setVal(JSON.parse(raw) as T);
    } catch {}
  }, [key]);
  const set = useCallback(
    (v: T | ((p: T) => T)) => {
      setVal((prev) => {
        const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
        try {
          localStorage.setItem("ciqing." + key, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [key]
  );
  return [val, set];
}
