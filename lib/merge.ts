// 把另一台电脑导出的学习数据并进来。只增不删:同一条记录只保留一份,本机已有的优先。
export function mergeList<T>(mine: T[], theirs: unknown, key: (x: T) => string, ok: (x: T) => boolean): T[] {
  const seen = new Set(mine.map(key));
  const add = (Array.isArray(theirs) ? (theirs as T[]) : []).filter((x) => !!x && ok(x) && !seen.has(key(x)) && !!seen.add(key(x)));
  return [...mine, ...add];
}

const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export function mergeMap<T>(mine: Record<string, T>, theirs: unknown): Record<string, T> {
  if (!plain(theirs)) return mine;
  const safe = Object.fromEntries(Object.entries(theirs).filter(([k]) => !["__proto__", "constructor", "prototype"].includes(k))) as Record<string, T>;
  return { ...safe, ...mine };
}

// 书的进度是两层:书 → 节。
export function mergeProgress(mine: Record<string, Record<string, object>>, theirs: unknown): Record<string, Record<string, object>> {
  const out = { ...mergeMap(mine, theirs) };
  if (!plain(theirs)) return out;
  for (const book of Object.keys(out)) {
    const other = theirs[book];
    if (!plain(other)) continue;
    const parts = new Set([...Object.keys(mine[book] ?? {}), ...Object.keys(other)]);
    out[book] = Object.fromEntries([...parts].map((i) => [i, { ...(other[i] as object), ...mine[book]?.[i] }]));
  }
  return out;
}
