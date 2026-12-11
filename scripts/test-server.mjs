// 测试用服务:数据读写指到另一个目录,不碰自己的 data/。密钥仍从 data/keys.json 读(只读)。
// 用法:node scripts/test-server.mjs <测试数据目录> [端口]
import { spawn } from "node:child_process";
import path from "node:path";

const dir = process.argv[2];
if (!dir) {
  console.error("缺少测试数据目录");
  process.exit(1);
}
const port = process.argv[3] ?? "3218";
const next = path.join("node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [next, "start", "-H", "127.0.0.1", "-p", port], {
  stdio: "inherit",
  env: { ...process.env, CIQING_DATA_DIR: path.resolve(dir), CIQING_DEBUG: "1" },
});
child.on("exit", (code) => process.exit(code ?? 0));
