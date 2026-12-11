export type Sentence = { en: string; zh: string; from: string; meaning?: string };

// 刚学时(熟练度 0、1)固定用最熟悉的那句,之后每升一级换下一句。
export function pickSentence(list: Sentence[], box: number): Sentence | undefined {
  return list[box <= 1 ? 0 : (box - 1) % list.length];
}
