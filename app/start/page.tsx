"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { BookPicker } from "@/components/BookPicker";
import { DifficultyFields, PrefFields } from "@/components/Fields";
import { Keys } from "@/components/Keys";
import { Pill } from "@/components/ui";
import type { Step } from "@/lib/settings";
import { useSettings } from "@/lib/useSettings";

function Head({ n, title, done, extra }: { n: number; title: string; done: boolean; extra?: string }) {
  return (
    <div className="row" style={{ justifyContent: "space-between" }}>
      <h2 className="t">{n}. {title}</h2>
      <Pill bg={done ? "var(--ok-soft)" : "var(--a-soft)"} color={done ? "var(--ok)" : "var(--a-text)"}>{extra ?? (done ? "已完成" : "未完成")}</Pill>
    </div>
  );
}

function Section({ k, flag, children }: { k: Step; flag: Step | ""; children: ReactNode }) {
  return (
    <section id={`step-${k}`} className={flag === k ? "card rise need" : "card rise"}>
      {flag === k && <div className="needmsg" role="alert">这一步还没做完。{k === "book" ? "请点一本书右边的「选这本」。" : "看一下选项,然后点下面的确认按钮。"}</div>}
      {children}
    </section>
  );
}

export default function StartPage() {
  const { s, loaded, save, note } = useSettings();
  const [keys, setKeys] = useState<Record<string, boolean> | null>(null);
  const [fail, setFail] = useState("");
  const [tried, setTried] = useState<Step | "">("");
  const [entering, setEntering] = useState(false);
  const readKeys = useCallback(() => { fetch("/api/keys").then((r) => r.json()).then((d) => setKeys(d.filled)).catch(() => {}); }, []);
  useEffect(readKeys, [readKeys]);
  const connected = !!keys?.MAIMEMO_API_TOKEN && !!keys?.CIQING_API_KEY;

  const has = (k: Step) => s.confirmed.includes(k);
  const confirm = (k: Step) => save({ confirmed: [...new Set([...s.confirmed, k])] });
  const missing = [!connected && "连接账号", !has("difficulty") && "难度", !has("prefs") && "学习习惯", !(has("book") && s.book) && "选书"].filter(Boolean);
  const done: Record<Step, boolean> = { difficulty: has("difficulty"), prefs: has("prefs"), book: has("book") && !!s.book };
  const todo = (["difficulty", "prefs", "book"] as const).find((k) => !done[k]);
  // 做过一次尝试后,红框跟着第一个没做完的步骤走。
  const flag = tried && todo ? todo : "";
  const enter = async () => {
    if (todo) {
      setTried(todo);
      const el = document.getElementById(`step-${todo}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.animate([{ boxShadow: "0 0 0 0 rgba(217,45,32,.55)" }, { boxShadow: "0 0 0 10px rgba(217,45,32,0)" }], { duration: 600, iterations: 4 });
      return;
    }
    setEntering(true);
    setFail("");
    if (await save({ ready: true })) window.location.assign("/studio");
    else { setEntering(false); setFail("没有保存成功,请再点一次。"); }
  };

  if (!loaded) return <main className="content" style={{ margin: "0 auto" }}><div className="sub" role="status">{note || "读取中……"}</div></main>;
  return (
    <main className="content" style={{ margin: "0 auto" }}>
      <header className="rise">
        <h1 className="h1">开始之前</h1>
      </header>
      <div className="grid">
        <div className="cap" role="status">{missing.length ? `还差:${missing.join("、")}` : "都设好了。"}</div>

        <section className="card rise">
          <Head n={1} title="连接账号" done={connected} />
          <div className="cap">墨墨 Token:{keys?.MAIMEMO_API_TOKEN ? "已填" : "未填"} · DeepSeek Key:{keys?.CIQING_API_KEY ? "已填" : "未填"}</div>
        </section>
        {!connected && <Keys onSaved={readKeys} />}

        <Section k="difficulty" flag={flag}>
          <Head n={2} title="难度和题材" done={has("difficulty")} />
          <DifficultyFields s={s} save={save} />
          <button className="solid btn" onClick={() => confirm("difficulty")}>{has("difficulty") ? "已确认" : "就按这个难度"}</button>
        </Section>

        <Section k="prefs" flag={flag}>
          <Head n={3} title="学习习惯" done={has("prefs")} />
          <PrefFields s={s} save={save} />
          <button className="solid btn" onClick={() => confirm("prefs")}>{has("prefs") ? "已确认" : "就按这个习惯"}</button>
        </Section>

        <Section k="book" flag={flag}>
          <Head n={4} title="选一本书连续读" done={has("book") && !!s.book} />
          <BookPicker s={s} save={save} />
        </Section>

        {flag && <div className="needmsg" role="alert">还不能进入,还差:{missing.filter((m) => m !== "连接账号").join("、")}。已经跳到第一个没做完的地方。</div>}
        <button className="solid tint btn" disabled={entering} onClick={enter}>{entering ? "正在进入……" : "进入学习"}</button>
        {!connected && <div className="cap">账号没连好也能进,但只能看示例内容。</div>}
        <div className="cap" role="status">{fail || note}</div>
      </div>
    </main>
  );
}
