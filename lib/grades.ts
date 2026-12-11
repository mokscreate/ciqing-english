export const GRADES = ["高", "中", "低", "专业"] as const;
export type Grade = (typeof GRADES)[number];
// g:级别;m:中文意思;by:模型初分,还是本人确认过。
export type Graded = { g: Grade; m: string; by: "model" | "me" };
export type Grades = Record<string, Graded>;
