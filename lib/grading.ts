// 给顽固词标词频档次(指单词本身在英语里常不常见,不是背错了几次)。缺的自动补,不需要人核对。
import { GRADES, type Grades } from "./grades";
import { askJson, llmBlocked } from "./llm";
import { readData, updateData } from "./store";

const SYSTEM = `你按单词在现代英语里的实际使用频率(词频)给单词分档,和学习者背错几次无关。
高:日常交流、新闻、一般学习工作里经常遇到;中:阅读里常见,口语偶尔用;低:很少遇到、偏书面或生僻;专业:少见,而且基本只在某个专业领域内使用。
常见词即使经常出现在专业课本里,也按高或中算,不算专业。
每个词给一个简短中文意思。只输出 json 对象:{"items":[{"w":"原词","g":"高","m":"中文意思"}]},g 只能是 高、中、低、专业。`;

let running = false;

export async function gradeMissing(words: string[]): Promise<void> {
  if (running || llmBlocked()) return;
  running = true;
  try {
    for (;;) {
      const grades = await readData<Grades>("grades", {});
      const batch = words.filter((w) => !grades[w.toLowerCase()]).slice(0, 80);
      if (!batch.length) return;
      const r = await askJson(SYSTEM, `单词:${JSON.stringify(batch)}`);
      if ("error" in r) return;
      const wanted = new Set(batch.map((w) => w.toLowerCase()));
      const found = ((r.data as { items?: { w?: unknown; g?: unknown; m?: unknown }[] })?.items ?? []).flatMap((x) => {
        const k = String(x.w ?? "").toLowerCase();
        const g = GRADES.find((v) => v === x.g);
        return wanted.has(k) && g ? [{ k, g, m: String(x.m ?? "").slice(0, 40) }] : [];
      });
      if (!found.length) return;
      await updateData<Grades>("grades", {}, (all) => {
        found.forEach(({ k, g, m }) => (all[k] ??= { g, m, by: "model" }));
        return all;
      });
    }
  } finally {
    running = false;
  }
}
