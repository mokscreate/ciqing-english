// 公版原著:从古登堡计划的镜像站下载到本机 data/books/,按段落切成每节约 600 词。
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DATA_DIR } from "./store";

export const BOOKS = [
  { id: "oz", gid: 55, title: "绿野仙踪", author: "L. F. 鲍姆", level: "最容易读", tags: ["奇幻", "冒险", "成长"], from: "Dorothy lived in the midst of" },
  { id: "alice", gid: 11, title: "爱丽丝梦游仙境", author: "刘易斯·卡罗尔", level: "较容易,文字游戏多", tags: ["奇幻", "成长"], from: "Alice was beginning to get very tired" },
  { id: "garden", gid: 113, title: "秘密花园", author: "伯内特", level: "较容易", tags: ["成长"], from: "When Mary Lennox was sent to" },
  { id: "wild", gid: 215, title: "野性的呼唤", author: "杰克·伦敦", level: "中等", tags: ["动物", "冒险"], from: "Buck did not read the newspapers" },
  { id: "sawyer", gid: 74, title: "汤姆·索亚历险记", author: "马克·吐温", level: "中等,口语多", tags: ["冒险", "成长"], from: "TOM!" },
  { id: "eighty", gid: 103, title: "八十天环游地球", author: "凡尔纳(英译)", level: "中等偏难", tags: ["冒险"], from: "Mr. Phileas Fogg lived" },
  { id: "time", gid: 35, title: "时间机器", author: "H. G. 威尔斯", level: "中等偏难,篇幅短", tags: ["科幻"], from: "The Time Traveller (for so it will" },
  { id: "holmes", gid: 1661, title: "福尔摩斯冒险史", author: "柯南·道尔", level: "偏难,短篇", tags: ["悬疑推理"], from: "To Sherlock Holmes she is always" },
  { id: "treasure", gid: 120, title: "金银岛", author: "斯蒂文森", level: "偏难", tags: ["冒险"], from: "Squire Trelawney, Dr. Livesey" },
  { id: "pride", gid: 1342, title: "傲慢与偏见", author: "简·奥斯汀", level: "难", tags: ["爱情"], from: "is a truth universally acknowledged" },
  { id: "gatsby", gid: 64317, title: "了不起的盖茨比", author: "菲茨杰拉德", level: "难,文学性强", tags: ["爱情"], from: "In my younger and more vulnerable" },
] as const;

const file = (id: string) => path.join(DATA_DIR, "books", `${id}.txt`);
const cache = new Map<string, string[]>();

export function split(raw: string, from_ = ""): string[] {
  const text = raw.replace(/\r/g, "");
  const from = text.search(/\*\*\* ?START OF/);
  const to = text.search(/\*\*\* ?END OF/);
  const body = text.slice(from < 0 ? 0 : text.indexOf("\n", from), to < 0 ? undefined : to);
  const paras = body.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter((p) => p && !/^\[Illustration/i.test(p));
  const size = (p: string) => p.split(" ").length;
  // 从指定的正文首句开始,跳过版权页、目录和序言;找不到就从第一个长段落开始。
  const marked = from_ ? paras.findIndex((p) => p.toLowerCase().includes(from_.toLowerCase())) : -1;
  const start = marked >= 0 ? marked : Math.max(0, paras.findIndex((p) => size(p) >= 60));
  const parts: string[] = [];
  let cur: string[] = [];
  let n = 0;
  for (const p of paras.slice(start)) {
    cur.push(p);
    n += size(p);
    if (n >= 600) {
      parts.push(cur.join("\n"));
      cur = [];
      n = 0;
    }
  }
  if (cur.length) parts.push(cur.join("\n"));
  return parts;
}

export async function sections(id: string): Promise<string[] | null> {
  const hit = cache.get(id);
  if (hit) return hit;
  try {
    const parts = split(await readFile(file(id), "utf8"), BOOKS.find((b) => b.id === id)?.from);
    cache.set(id, parts);
    return parts;
  } catch {
    return null;
  }
}

export async function download(id: string): Promise<void> {
  const b = BOOKS.find((x) => x.id === id);
  if (!b) throw new Error("unknown");
  const r = await fetch(`https://gutenberg.pglaf.org/cache/epub/${b.gid}/pg${b.gid}.txt`, { cache: "no-store", signal: AbortSignal.timeout(90_000) });
  if (!r.ok) throw new Error(`http-${r.status}`);
  const text = await r.text();
  if (text.length < 50_000 || text.length > 5_000_000 || !/\*\*\* ?START OF/.test(text)) throw new Error("bad-file");
  await mkdir(path.dirname(file(id)), { recursive: true });
  await writeFile(file(id), text, "utf8");
  cache.delete(id);
}

export const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

export { matcher } from "./forms";
