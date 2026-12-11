// 单词词形匹配,服务端和浏览器共用。
// 单词在一段英文里是否出现(含常见词形变化)。
export function matcher(text: string): (word: string) => boolean {
  const lower = text.toLowerCase();
  const tokens = new Set(lower.match(/[a-z]+/g) ?? []);
  return (word) => {
    const w = word.toLowerCase();
    if (!/^[a-z]+$/.test(w)) return lower.includes(w);
    const stem = w.replace(/e$/, "");
    const forms = [w, w + "s", w + "es", w + "d", stem + "ed", stem + "ing", w + w.slice(-1) + "ed", w + w.slice(-1) + "ing"];
    if (w.endsWith("y")) forms.push(w.slice(0, -1) + "ies", w.slice(0, -1) + "ied");
    return forms.some((f) => tokens.has(f));
  };
}

// 句子里实际出现的那个词形,用来挖空;没找到返回空串。
export function findForm(sentence: string, word: string): string {
  const tokens = sentence.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) ?? [];
  const lower = word.toLowerCase();
  if (!/^[a-z]+$/.test(lower)) {
    const at = sentence.toLowerCase().indexOf(lower);
    return at < 0 ? "" : sentence.slice(at, at + word.length);
  }
  const stem = lower.replace(/e$/, "");
  const forms = [lower, lower + "s", lower + "es", lower + "d", stem + "ed", stem + "ing", lower + lower.slice(-1) + "ed", lower + lower.slice(-1) + "ing"];
  if (lower.endsWith("y")) forms.push(lower.slice(0, -1) + "ies", lower.slice(0, -1) + "ied");
  return tokens.find((t) => forms.includes(t.toLowerCase())) ?? "";
}
