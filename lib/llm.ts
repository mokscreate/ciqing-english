// 调模型(默认 DeepSeek,兼容 OpenAI 格式)。密钥只在服务端读取。
// 用项目自己的变量名,避免误用电脑里为别的工具设置的密钥。
import { getKey } from "./keys";

const baseUrl = () => process.env.CIQING_API_BASE || "https://api.deepseek.com";

// 只查询模型列表,用来确认密钥可用,不产生费用。
export async function checkModel(): Promise<string> {
  try {
    const r = await fetch(`${baseUrl()}/models`, { headers: { Authorization: `Bearer ${getKey("CIQING_API_KEY")}` }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
    return r.ok ? "" : r.status === 401 ? "模型密钥不对。" : `模型接口返回错误 ${r.status}。`;
  } catch {
    return "连不上模型接口,请检查网络。";
  }
}

export function llmBlocked(): string {
  if (!getKey("CIQING_API_KEY")) return "还没有填模型密钥,下面是示例内容。";
  // 线上没设访问密码时不调用模型,免得陌生人花你的额度。
  if (process.env.VERCEL && !process.env.SITE_PASSWORD) return "网站没有设访问密码,已停用生成。";
  return "";
}

export async function askJson(system: string, user: string, timeout = 55_000): Promise<{ data: unknown } | { error: string }> {
  const base = baseUrl();
  try {
    const r = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${getKey("CIQING_API_KEY")}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeout),
      body: JSON.stringify({
        model: process.env.CIQING_MODEL || "deepseek-flash",
        response_format: { type: "json_object" },
        max_tokens: 8000,
        // 编练习不需要长时间思考,关掉更快更省。
        ...(base.includes("deepseek") ? { thinking: { type: "disabled" } } : {}),
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      }),
    });
    if (r.status === 401) return { error: "模型密钥不对,请检查。" };
    if (r.status === 402) return { error: "模型账户余额不足。" };
    if (r.status === 429) return { error: "请求太频繁或额度不够,稍后再试。" };
    if (!r.ok) return { error: `模型接口返回错误 ${r.status}。` };
    const choice = (await r.json()).choices?.[0];
    if (choice?.message?.refusal) return { error: "模型没有生成这个内容,换个主题试试。" };
    if (choice?.finish_reason === "length") return { error: "内容太长没写完,请选短一点的篇幅或少几个词。" };
    return { data: JSON.parse(choice.message.content) };
  } catch {
    return { error: "连不上模型接口或结果读不出来,请检查网络后重试。" };
  }
}
