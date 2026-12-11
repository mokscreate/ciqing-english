"use client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Seg, Switch } from "@/components/ui";
import { DAILY, useSources, useTags, type Tag } from "@/lib/sources";
import { listen } from "@/lib/voice";
import { FORMATS } from "@/lib/scene";
import { Level } from "@/components/Level";
import { Library } from "@/components/Library";
import { Shelf } from "@/components/Shelf";
import { useSettings } from "@/lib/useSettings";
import { Today } from "@/components/Today";
import { FreqChips, FREQ_NAME } from "@/components/FreqChips";
import type { Grade } from "@/lib/grades";
import { useSummary } from "@/lib/useSummary";

function Chip({ on, onClick, name, count }: { on: boolean; onClick: () => void; name: string; count?: number }) {
  return (
    <button className="chip fx" aria-pressed={on} onClick={onClick} style={{ background: on ? "var(--p)" : "var(--soft)", color: on ? "#fff" : "var(--ink)" }}>
      {name}
      {count !== undefined && <span style={{ marginLeft: 8, fontWeight: 400, opacity: 0.7 }}>{count}</span>}
    </button>
  );
}

export default function StudioPage() {
  const [tab, setTab] = useState<"名著" | "短语境" | "语境库">("名著");
  const { s: my, save, note: savedNote } = useSettings();
  const [picked, setOn] = useState<Record<string, boolean> | null>(null);
  const [pickedCount, setCount] = useState<number | null>(null);
  const count = Math.min(pickedCount ?? my.count, 20);
  const [fmt, setFmt] = useState("小故事");
  const [theme, setTheme] = useState("");
  const [mine, setMine] = useState("");
  const [len, setLen] = useState<"短" | "中" | "长">("中");
  const [prio, setPrio] = useState(true);
  const [skip, setSkip] = useState(false);
  const [note, setNote] = useState("");
  const [more, setMore] = useState(false);
  const { sources, live } = useSources();
  const stats = useSummary();
  const STATES = [
    { name: "顽固词", count: stats.data.sticking },
    { name: "到期待复习", count: stats.data.due },
  ];
  const { tagOf } = useTags();

  const groups: Tag[] = ["专业", "日常", "未分类"];
  const byTag = (t: Tag) => sources.filter((s) => tagOf(s.name) === t);
  const all = [...sources.map((s) => ({ name: s.name })), ...STATES];
  const presets = ["全部", "专业", "日常", "顽固"] as const;
  const namesFor = (p: (typeof presets)[number]) => {
    if (p === "全部") return [DAILY, ...all.map((a) => a.name)];
    if (p === "专业") return byTag("专业").map((s) => s.name);
    if (p === "日常") return [DAILY, ...byTag("日常").map((s) => s.name)];
    return ["顽固词"];
  };
  const only = (names: string[]) => Object.fromEntries(names.map((n) => [n, true]));
  // 没手动改过时,用开启页里定的默认范围。
  const on = picked ?? only(namesFor(my.source));
  const toggle = (n: string) => setOn({ ...on, [n]: !on[n] });
  const preset = (p: (typeof presets)[number]) => setOn(only(namesFor(p)));
  // 点词频档:选中的顽固词就是接下来要学的;选择会记住,复习和读书也按它来。
  const pickFreq = (g: Grade) => {
    const freq = !on["顽固词"] ? [g] : my.freq.includes(g) ? my.freq.filter((x) => x !== g) : [...my.freq, g];
    setOn({ ...on, 顽固词: freq.length > 0 });
    save({ freq });
  };

  return (
    <>
      <header className="rise">
        <h1 className="h1">语境</h1>
      </header>
      <Today s={my} save={save} onRead={() => { setTab("名著"); setTimeout(() => document.getElementById("zone")?.scrollIntoView({ behavior: "smooth" }), 50); }} />
      <div id="zone" style={{ alignSelf: "flex-start" }}>
        <Seg options={["名著", "短语境", "语境库"] as const} value={tab} onChange={setTab} label="语境分区" />
      </div>

      {tab === "短语境" && (
        <>
          <section className="card rise">
            {stats.loading ? (
              <div className="sub" role="status">正在读取墨墨……第一次要读全部记录,大约两分钟。</div>
            ) : (
              <>
                <div className="stats">
                  <div><div className="big" style={{ color: "var(--p)" }}>{stats.data.due}</div><div className="cap">到期待复习</div></div>
                  <div><div className="big" style={{ color: "var(--a-text)" }}>{stats.data.sticking}</div><div className="cap">顽固词</div></div>
                  <div><div className="big">{stats.data.books}</div><div className="cap">词本</div></div>
                </div>
                {!stats.live && <div className="cap">没有读到墨墨,以上是示例数字。</div>}
                {stats.live && stats.data.read < stats.data.total && <div className="cap" style={{ color: "var(--a-text)" }}>背词记录只读到 {stats.data.read} / {stats.data.total} 条,上面的数字偏少。</div>}
              </>
            )}
          </section>
        </>
      )}

      {tab === "名著" && <Shelf s={my} save={save} />}

      {tab === "短语境" && (
        <>
          <section className="card rise">
            <h2 className="t">① 从哪些词里选</h2>
            <div className="seg" role="group" aria-label="快速选择" style={{ alignSelf: "flex-start" }}>
              {presets.map((p) => {
                const active = namesFor(p).join() === Object.keys(on).filter((k) => on[k]).join();
                return <button key={p} className="fx" aria-pressed={active} onClick={() => preset(p)} style={{ minHeight: 40, padding: "0 16px", background: active ? "var(--p)" : "transparent", color: active ? "#fff" : "var(--ink)" }}>{p}</button>;
              })}
            </div>
            <div className="cap">顽固词,按单词本身的词频选</div>
            <FreqChips selected={on["顽固词"] ? my.freq : []} onToggle={pickFreq} />
            <div className="cap">按记忆状态</div>
            <div className="wrap">
              {STATES.filter((s) => s.name !== "顽固词").map((s) => <Chip key={s.name} name={s.name} count={s.count} on={!!on[s.name]} onClick={() => toggle(s.name)} />)}
            </div>
            {groups.map((g) =>
              byTag(g).length || g === "日常" ? (
                <div key={g} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div className="cap">{g}词本</div>
                  <div className="wrap">
                    {g === "日常" && <Chip name={DAILY} on={!!on[DAILY]} onClick={() => toggle(DAILY)} />}
                    {byTag(g).map((s) => <Chip key={s.id} name={s.name} count={s.count} on={!!on[s.name]} onClick={() => toggle(s.name)} />)}
                  </div>
                </div>
              ) : null
            )}
          </section>

          <section className="card rise">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h2 className="t">② 几个词、什么形式</h2>
              <div className="big">{count}<span className="cap" style={{ marginLeft: 6 }}>个</span></div>
            </div>
            <input type="range" min={3} max={20} step={1} value={count} onChange={(e) => setCount(parseInt(e.target.value, 10))} aria-label="词数" style={{ width: "100%", height: 32, accentColor: "var(--p)", cursor: "pointer" }} />
            <div className="wrap">
              {[5, 10, 15, 20].map((n) => (
                <button key={n} className="chip fx" onClick={() => setCount(n)} style={{ background: count === n ? "var(--p)" : "var(--soft)", color: count === n ? "#fff" : "var(--ink)" }}>{n}</button>
              ))}
            </div>
            {([["阅读型:像读小说", ["小故事", "主题故事"]], ["对话型:像话剧,一问一答", ["一问一答", "对话"]]] as const).map(([title, names]) => (
            <div key={title} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="cap">{title}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 }}>
              {FORMATS.filter((f) => (names as readonly string[]).includes(f.name)).map((f) => (
                <button key={f.name} className="fx" aria-pressed={fmt === f.name} onClick={() => setFmt(f.name)} style={{ textAlign: "left", padding: "14px 16px", border: fmt === f.name ? "2px solid var(--p)" : "2px solid var(--line)", borderRadius: 20, cursor: "pointer", background: fmt === f.name ? "var(--p-soft)" : "#fff", display: "flex", flexDirection: "column", gap: 2 }}>
                  <span className="t">{f.name}</span>
                  <span className="cap">{f.desc}</span>
                </button>
              ))}
            </div>
            </div>
            ))}
          </section>

          <button className="solid btn" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "收起更多设置" : "更多设置:指定单词、主题、篇幅、难度"}</button>
          {more && (
            <>
              <section className="card rise">
                <h2 className="t">指定单词</h2>
                <input className="in" type="text" value={mine} onChange={(e) => setMine(e.target.value)} placeholder="例如 deadline, refund, commute" aria-label="指定单词" />
                <div className="cap">用逗号分开,最多 20 个。填了就只练这些。</div>
              </section>
          <section className="card rise">
            <h2 className="t">主题与篇幅</h2>
            <div className="row">
              <input className="in" type="text" value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="主题或场景,可留空" aria-label="主题" />
              <button className="solid round" onClick={() => listen("zh-CN", setTheme, setNote)} aria-label="语音输入主题"><Icon name="mic" /></button>
            </div>
            {note && <div className="cap">{note}</div>}
            <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
              <span className="sub">篇幅</span>
              <Seg options={["短", "中", "长"] as const} value={len} onChange={setLen} label="篇幅" />
            </div>
          </section>

          <section className="card rise">
            <h2 className="t">更多选项</h2>
            <Switch on={prio} onChange={setPrio} label="优先顽固词" />
            <Switch on={skip} onChange={setSkip} label="排除已熟知的词" />
          </section>

          <Level s={my} save={save} note={savedNote} />
            </>
          )}

          <div className="sumbar">
            <div>
              <div style={{ fontWeight: 600 }}>{count} 个词 · {fmt} · {len}篇幅</div>
              <div className="cap">{mine.trim() ? "只练指定单词" : on["顽固词"] && my.freq.length ? "顽固词:" + my.freq.map((g) => FREQ_NAME[g]).join("、") : live ? "从勾选范围里抽词" : "示例词"}{theme ? " · " + theme : ""}</div>
            </div>
            <Link className="solid tint btn" href={{ pathname: "/lesson", query: {
              fmt, theme, len, words: mine, n: count, gen: "1",
              ids: sources.filter((s) => on[s.name]).map((s) => s.id).join(","),
              pro: byTag("专业").map((s) => s.id).join(","),
              daily: on[DAILY] ? "1" : "", st: on["顽固词"] ? "1" : "", due: on["到期待复习"] ? "1" : "", prio: prio ? "1" : "", skip: skip ? "1" : "", freq: my.freq.join(","),
            } }} style={{ flexShrink: 0 }}>生成语境</Link>
          </div>
        </>
      )}

      {tab === "语境库" && <Library />}
    </>
  );
}
