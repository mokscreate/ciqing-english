// 本地文件存储(data/ 目录,不进 Git)。上线前要换成云数据库:Vercel 上写不了文件。
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

// 测试时可以用环境变量把数据指到别处。
export const DATA_DIR = process.env.CIQING_DATA_DIR || path.join(process.cwd(), "data");
const file = (name: string) => path.join(DATA_DIR, `${name}.json`);

export async function readData<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file(name), "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e;
  }
}

export async function writeData(name: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(file(name)), { recursive: true });
  // 先写临时文件再改名,中途出错不会留下半个文件。
  const tmp = `${file(name)}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  await writeFile(tmp, JSON.stringify(value, null, 2), "utf8");
  await rename(tmp, file(name));
}

// 读出、修改、写回排队进行,避免两次保存互相覆盖。
const queue = new Map<string, Promise<unknown>>();
export function updateData<T>(name: string, fallback: T, change: (v: T) => T): Promise<void> {
  const next = (queue.get(name) ?? Promise.resolve()).catch(() => {}).then(async () => writeData(name, change(await readData(name, fallback))));
  queue.set(name, next);
  return next;
}
