// 记下一次完整练习。keepalive:点链接离开页面时请求也能发完。
import type { ActivityType } from "./memory";

export function logActivity(type: ActivityType, ref: string, words: string[] = []): void {
  fetch("/api/activity", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, ref, words }) }).catch(() => {});
}
