export function phonetic(raw?: string) {
  const value = raw?.trim().replace(/^[\/／\[\s]+|[\/／\]\s]+$/g, "");
  return value ? `/${value}/` : "";
}
