export type Favorite = {
  word: string; title: string; at: number; synced?: boolean;
  phon?: string; meaning?: string; en?: string; zh?: string; from?: string;
};
export type Added = { word: string; meaning: string; en: string; zh: string; from: string; at: string };

// 从当前收藏计算复习来源，取消星标时不会删掉原来单独加入的词或评分。
export function reviewEntries(legacy: Added[], favorites: Favorite[]): Added[] {
  const entries = new Map<string, Added>();
  for (const entry of legacy) entries.set(entry.word.toLowerCase(), { ...entry });
  for (const f of favorites) {
    const key = f.word.toLowerCase();
    const at = new Date(f.at).toISOString();
    const previous = entries.get(key);
    const useContext = !previous?.en && f.en && f.zh;
    entries.set(key, {
      word: key, at: previous && Date.parse(previous.at) < f.at ? previous.at : at,
      meaning: previous?.meaning || f.meaning || "",
      en: useContext ? f.en! : previous?.en || "",
      zh: useContext ? f.zh! : previous?.zh || "",
      from: useContext ? f.from || f.title : previous?.from || f.title,
    });
  }
  return [...entries.values()];
}
