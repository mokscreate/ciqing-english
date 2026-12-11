// 读出记忆引擎需要的三样东西:评分、完成记录、学过的新词(来自保存的课文)。
import { lessons, type Saved } from "./history";
import type { Activity, Intro, RatingEvent } from "./memory";
import { readData } from "./store";

import { reviewEntries, type Added, type Favorite } from "./starredWords";
export type { Added } from "./starredWords";

export async function reviewWords() {
  const [legacy, stars] = await Promise.all([
    readData<Added[]>("added", []), readData<Favorite[]>("lookup-favorites", []),
  ]);
  return reviewEntries(legacy, stars);
}

export async function loadLog(): Promise<{ ratings: RatingEvent[]; activity: Activity[]; intros: Intro[]; saved: Saved[]; added: Added[] }> {
  const [ratings, activity, saved] = await Promise.all([readData<RatingEvent[]>("ratings", []), readData<Activity[]>("activity", []), lessons()]);
  const added = await reviewWords();
  const intros = [...saved.flatMap((l) => l.lesson.words.map((w) => ({ word: w.word, at: l.at }))), ...added];
  return { ratings, activity, intros, saved, added };
}
