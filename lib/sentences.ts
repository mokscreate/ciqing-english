import type { Line } from "./scene";

// 拖选至少两个词才扩展到整句。只有一个词的句子可连同句末标点一起划选。
export function selectedTextKind(selection: string, sentence: string) {
  const text = selection.trim();
  if (!text || !sentence.includes(text)) return null;
  const words = text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g);
  if (!words) return null;
  if (words.length > 1 || (text === sentence.trim() && /[.!?]/.test(text))) return "sentence";
  return "word";
}

// 旧课文有时把连续几句合存在一行。中英边界能对齐时才拆开，避免配错译文。
export function splitLine(line: Line): Line[] {
  const en = line.en.trim().split(/(?<=[.!?][”"’']?)\s+(?=[“"‘']?[A-Z0-9])/u);
  if (en.length < 2 || en.slice(0, -1).some((part) => /\b(?:Mr|Mrs|Ms|Dr|Prof|St|[A-Z])\.$/.test(part))) return [line];
  const zh = line.zh.trim().split(/(?<=[。！？!?][”』」"]?)\s*(?![”』」"—])/u);
  if (zh.length !== en.length || zh.some((part) => !part.trim())) return [line];
  return en.map((part, i) => ({ ...line, en: part, zh: zh[i].trim(), p: i === 0 && line.p }));
}
