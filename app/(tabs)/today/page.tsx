import { redirect } from "next/navigation";

// 「今日」页已并入语境页;保留跳转,旧书签和已添加到主屏幕的图标仍能打开。
export default function TodayPage() {
  redirect("/studio");
}
