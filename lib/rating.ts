export async function saveRating(word: string, rating: string, from: "review" | "lesson" | "blank" | "speak" | "talk" | "retell"): Promise<boolean> {
  try {
    return (await fetch("/api/ratings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ word, rating, from }) })).ok;
  } catch {
    return false;
  }
}
