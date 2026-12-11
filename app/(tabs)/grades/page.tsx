import { redirect } from "next/navigation";

// 分级不再需要人工核对,改在语境页直接按词频选。旧地址跳过去。
export default function GradesPage() {
  redirect("/studio");
}
