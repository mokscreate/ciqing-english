// 生成过的课文,存在本机 data/lessons.json,最新的在前。
import type { Lesson } from "./scene";
import { readData, updateData } from "./store";

export type Saved = { id: string; at: string; fmt: string; count: number; lesson: Lesson };

export const lessons = () => readData<Saved[]>("lessons", []);

export async function saveLesson(lesson: Lesson, fmt: string, count: number): Promise<string> {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await updateData<Saved[]>("lessons", [], (all) => [{ id, at: new Date().toISOString(), fmt, count, lesson }, ...all]);
  return id;
}
