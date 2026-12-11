// 全部学习数据的一份拷贝,导出和导入前备份共用。不含密钥,也不含墨墨记录缓存。
import { lessons } from "./history";
import { readData } from "./store";

export async function snapshot() {
  return {
    settings: await readData("settings", null),
    lessons: await lessons(),
    ratings: await readData("ratings", []),
    activity: await readData("activity", []),
    reading: await readData("reading", []),
    progress: await readData("books-progress", {}),
    grades: await readData("grades", {}),
    tips: await readData("tips", {}),
    cards: await readData("cards", {}),
    added: await readData("added", []),
  };
}
