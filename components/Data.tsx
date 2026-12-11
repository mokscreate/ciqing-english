"use client";
import { useState } from "react";

export function Data() {
  const [note, setNote] = useState("");
  const exportAll = async () => {
    try {
      const r = await fetch("/api/export");
      if (!r.ok) throw new Error();
      const browser = Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith("ciqing.")));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...(await r.json()), browser }, null, 2)], { type: "application/json" }));
      a.download = "词境数据.json";
      a.click();
      URL.revokeObjectURL(a.href);
      setNote("已导出到浏览器的下载位置,不含密钥。");
    } catch {
      setNote("导出失败。");
    }
  };
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setNote("正在导入……");
    try {
      const d = await fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: await file.text() }).then((r) => r.json());
      setNote(d.ok ? `导入完成:新增语境 ${d.lessons} 篇、评分 ${d.ratings} 条。` : d.reason);
    } catch {
      setNote("导入失败。");
    }
  };
  const clearCache = () => {
    Object.keys(sessionStorage).filter((k) => k.startsWith("lesson:")).forEach((k) => sessionStorage.removeItem(k));
    Object.keys(localStorage).filter((k) => k.startsWith("review:")).forEach((k) => localStorage.removeItem(k));
    setNote("已清除。保存的语境、评分、难度和偏好不受影响;今天的复习卡会重新生成。");
  };
  return (
    <section className="card rise">
      <h2 className="t">我的数据</h2>
      <div className="row" style={{ flexWrap: "wrap" }}>
        <button className="solid btn" onClick={exportAll}>导出我的数据</button>
        <label className="solid btn" style={{ cursor: "pointer" }}>导入数据<input type="file" accept="application/json,.json" onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ""; }} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} /></label>
        <button className="solid btn" onClick={clearCache}>清除临时缓存</button>
      </div>
      <div className="cap">导入前自动备份，导入时合并学习记录。</div>
      <div className="cap" role="status">{note}</div>
    </section>
  );
}
