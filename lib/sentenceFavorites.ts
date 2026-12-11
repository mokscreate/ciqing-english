export type SavedSentence = { en: string; zh: string; from: string; at: number };

export async function setSentenceFavorite(item: Omit<SavedSentence, "at">, save: boolean) {
  const response = await fetch("/api/favorites", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...item, kind: "sentence", action: save ? "save" : "remove" }),
  });
  if (!response.ok || !(await response.json()).ok) throw new Error("收藏未保存");
}
