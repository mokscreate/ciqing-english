// 两个密钥:本机运行时可以在「我的」页面填,明文存在 data/keys.json(不进 Git),
// 没填就用环境变量。线上(Vercel)只认环境变量。密钥只在服务端读取,从不发回浏览器。
import { readFileSync } from "node:fs";
import path from "node:path";
import { DATA_DIR, readData, writeData } from "./store";

export const KEY_NAMES = ["CIQING_API_KEY", "MAIMEMO_API_TOKEN"] as const;
export type KeyName = (typeof KEY_NAMES)[number];

function saved(): Partial<Record<KeyName, string>> {
  try {
    return JSON.parse(readFileSync(path.join(process.cwd(), "data", "keys.json"), "utf8"));
  } catch {
    return {};
  }
}

export function getKey(name: KeyName): string {
  return (process.env.VERCEL ? "" : saved()[name]) || process.env[name] || "";
}

export async function saveKey(name: KeyName, value: string): Promise<void> {
  // 测试服务不改密钥。
  if (DATA_DIR !== path.join(process.cwd(), "data")) throw new Error("test-server");
  const all = await readData<Partial<Record<KeyName, string>>>("keys", {});
  await writeData("keys", { ...all, [name]: value });
}
