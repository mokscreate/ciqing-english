"use client";
import { useEffect, useState } from "react";
import type { Summary } from "./memo";
import { HARD_WORDS } from "./words";

// 读不到墨墨时用的示例数字,页面上会标明。
const SAMPLE: Summary = {
  at: "", due: 36, sticking: 12, books: 8, read: 0, total: 0,
  hard: HARD_WORDS.map((w) => ({ name: w.name, times: w.times })),
  week: [4, 6, 9, 3, 7, 5, 8].map((count, i) => ({ label: "今四五六日一二"[i], count })),
};

export function useSummary() {
  const [state, setState] = useState({ data: SAMPLE, live: false, loading: true });
  useEffect(() => {
    fetch("/api/memo/summary")
      .then((r) => r.json())
      .then((d) => setState(d.source === "memo" ? { data: d, live: true, loading: false } : { data: SAMPLE, live: false, loading: false }))
      .catch(() => setState({ data: SAMPLE, live: false, loading: false }));
  }, []);
  return state;
}

export const lessonFor = (words: string[]) => ({ pathname: "/lesson", query: { fmt: "小故事", len: "中", zh: "1", gen: "1", words: words.join(",") } });
