"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Task } from "@/lib/memory";

// 做完一项直接接下一项,不用自己找。
export function NextTask({ just }: { just: Task["id"] }) {
  const [d, setD] = useState<{ tasks: Task[]; streak: number; latest: { id: string } | null } | null>(null);
  useEffect(() => {
    // 稍等一下,让刚才的记录先保存好。
    const t = setTimeout(() => fetch("/api/today").then((r) => r.json()).then((x) => { if (x.ok) setD(x); }).catch(() => {}), 800);
    return () => clearTimeout(t);
  }, []);
  const home = <Link className="solid btn" href="/studio">回今天的任务</Link>;
  if (!d) return home;
  const left = d.tasks.filter((t) => !t.finished);
  const next = left.find((t) => t.id !== just) ?? left[0];
  if (!next) return <><div role="status" style={{ width: "100%", textAlign: "center", fontWeight: 600, color: "var(--ok)" }}>今天的任务全部完成,已连续 {d.streak} 天</div>{home}</>;
  const href = next.id === "review" ? "/review" : next.id === "speak" ? (d.latest ? `/talk?id=${d.latest.id}` : "/talk") : "/studio";
  return (
    <>
      <div className="cap" role="status" style={{ width: "100%", textAlign: "center" }}>今天还差 {left.length} 件事</div>
      {/* 复习页内跳回复习页需要整页刷新才会重新排卡 */}
      <a className="solid tint btn" href={href}>下一项:{next.name}</a>
      {href !== "/studio" && home}
    </>
  );
}
