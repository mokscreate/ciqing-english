// 生成一个每天重复的日历提醒(.ics)。导入手机或电脑日历后,网页没开也能提醒。
export function reminderFile(time: string, url: string, now = new Date()): string {
  const [h, m] = time.split(":").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ciqing//daily//ZH",
    "BEGIN:VEVENT",
    "UID:ciqing-daily@localhost",
    `DTSTAMP:${stamp}`,
    `DTSTART:${day}T${pad(h)}${pad(m)}00`,
    "DURATION:PT30M",
    "RRULE:FREQ=DAILY",
    "SUMMARY:词境:完成今天的任务",
    `DESCRIPTION:复习到期的词、学新词、读一节、开口练一次。${url}`,
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:该学词了",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
