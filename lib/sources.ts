"use client";
import { useEffect, useState } from "react";
import { useLocal } from "./useLocal";

export type Source = { id: string; name: string; count: number };
export const TAGS = ["专业", "日常", "未分类"] as const;
export type Tag = (typeof TAGS)[number];

// 没有连接墨墨时使用的示例词本(以下均为演示数据)。
export const SAMPLE_SOURCES: Source[] = [
  { id: "s1", name: "学术写作", count: 120 },
  { id: "s2", name: "建筑与城市", count: 95 },
  { id: "s3", name: "课堂讨论", count: 80 },
  { id: "s4", name: "工程英语", count: 64 },
  { id: "s5", name: "旅行英语", count: 52 },
  { id: "s6", name: "小说摘词", count: 45 },
  { id: "s7", name: "新闻阅读", count: 36 },
  { id: "s8", name: "听力练习", count: 28 },
];

// 日常词大多没有单独建词本:取背单词记录里、不在专业词本中的词。
export const DAILY = "背词记录里的日常词";

const SAMPLE_TAGS: Record<string, Tag> = {
  "学术写作": "专业",
  "建筑与城市": "专业",
  "课堂讨论": "专业",
  "工程英语": "专业",
  "旅行英语": "日常",
  "小说摘词": "日常",
  "新闻阅读": "日常",
  "听力练习": "日常",
};

export function useSources() {
  const [sources, setSources] = useState<Source[]>(SAMPLE_SOURCES);
  const [live, setLive] = useState(false);
  useEffect(() => {
    fetch("/api/memo/notepads")
      .then((r) => r.json())
      .then((d) => {
        if (d && d.source === "memo" && Array.isArray(d.items) && d.items.length) {
          setSources(d.items as Source[]);
          setLive(true);
        }
      })
      .catch(() => {});
  }, []);
  return { sources, live };
}

// 标签由用户自己定,存在本机;没设置过的词本用示例标签或「未分类」。
export function useTags() {
  const [tags, setTags] = useLocal<Record<string, Tag>>("tags", {});
  const tagOf = (name: string): Tag => tags[name] ?? SAMPLE_TAGS[name] ?? "未分类";
  const cycle = (name: string) => {
    const cur = tagOf(name);
    const next = TAGS[(TAGS.indexOf(cur) + 1) % TAGS.length];
    setTags((p) => ({ ...p, [name]: next }));
  };
  return { tagOf, cycle };
}

export const TAG_BG: Record<Tag, string> = { 专业: "var(--p-soft)", 日常: "var(--a-soft)", 未分类: "var(--soft)" };

export { HARD_WORDS } from "./words";
