"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "./icons";

const ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/studio", label: "语境", icon: "studio" },
  { href: "/words", label: "词库", icon: "words" },
  { href: "/review", label: "复习", icon: "review" },
  { href: "/favorites", label: "收藏", icon: "star" },
  { href: "/progress", label: "进度", icon: "progress" },
  { href: "/me", label: "我的", icon: "me" },
];

// 手机在底部,电脑在左侧;共用导航项、图标和选中样式。
export default function Nav() {
  const path = usePathname();
  const [left, setLeft] = useState(0);
  // 今天还剩几件事,挂在「语境」上提醒。
  useEffect(() => {
    fetch("/api/today").then((r) => r.json()).then((d) => { if (d.ok) setLeft(d.tasks.filter((t: { finished: boolean }) => !t.finished).length); }).catch(() => {});
  }, [path]);
  return (
    <nav className="nav" aria-label="主导航">
      {ITEMS.map((it) => (
        <Link key={it.href} href={it.href} aria-current={path.startsWith(it.href) ? "page" : undefined}>
          <Icon name={it.icon} sw={1.8} />
          <span>{it.label}</span>
          {it.href === "/studio" && left > 0 && <em className="dot" aria-label={`今天还剩 ${left} 件事`}>{left}</em>}
        </Link>
      ))}
    </nav>
  );
}
