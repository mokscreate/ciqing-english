// 访问密码:登录后发一个带有效期的签名 Cookie,用 SITE_PASSWORD 做签名密钥。
// 改掉密码,旧的登录状态会全部失效。只在服务端和中间件里使用。
export const COOKIE = "ciqing_session";
export const MAX_AGE = 60 * 60 * 24 * 30; // 30 天

const enc = new TextEncoder();

async function sign(key: string, msg: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const buf = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

// 逐位比较完再返回,避免从耗时里猜出内容。
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkPassword(input: string, password: string): Promise<boolean> {
  return same(await sign(input || " ", "ciqing:check"), await sign(password, "ciqing:check"));
}

export async function createSession(password: string): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  return `${exp}.${await sign(password, `ciqing:session:${exp}`)}`;
}

export async function verifySession(value: string | undefined, password: string): Promise<boolean> {
  const [exp, mac] = (value ?? "").split(".");
  if (!exp || !mac || !(Number(exp) > Date.now() / 1000)) return false;
  return same(mac, await sign(password, `ciqing:session:${exp}`));
}
