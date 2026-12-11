import { NextResponse } from "next/server";
import { snapshot } from "@/lib/backup";

export const dynamic = "force-dynamic";

// 导出本机保存的学习数据,不包含任何密钥。
export async function GET() {
  return NextResponse.json(await snapshot());
}
