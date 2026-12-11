"use client";
import { Seg } from "@/components/ui";
import type { BookKind } from "@/lib/scene";
import { SWAPS, type Swap } from "@/lib/settings";
import type { Book } from "@/lib/useBooks";
import { useSettings } from "@/lib/useSettings";

// 打开名著前先选读法:小说通读,或对读过的节做广播剧复习。
export function BookModes({ b, busy, open }: { b: Book; busy: string; open: (id: string, index: number, kind: BookKind, swap?: Swap) => void }) {
  const { s, loaded, save } = useSettings();
  const box = { display: "flex", flexDirection: "column" as const, gap: 8, padding: 14, borderRadius: 18, border: "2px solid var(--line)", background: "#fff" };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
      <div style={box}>
        <div className="t">第一步 · 小说通读</div>
        {b.next < b.parts && (
          <>
            <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <span className="cap">换词力度</span>
              <Seg options={SWAPS} value={s.swap} onChange={(swap: Swap) => save({ swap })} label="换词力度" />
            </div>
          </>
        )}
        {b.next < b.parts
          ? <button className="solid tint btn" disabled={!!busy} onClick={() => open(b.id, b.next, "novel", loaded ? s.swap : undefined)}>读小说第 {b.next + 1} 节</button>
          : <span className="sub">小说版读完了。</span>}
      </div>
      <div style={box}>
        <div className="t">第二步 · 广播剧复习</div>
        {b.nextDrama >= 0
          ? <button className="solid btn" disabled={!!busy} onClick={() => open(b.id, b.nextDrama, "drama")}>复习第 {b.nextDrama + 1} 节</button>
          : <span className="sub">{b.novel.length ? "读过的节都复习了。" : "先读一节小说,这里才能复习。"}</span>}
      </div>
    </div>
  );
}
