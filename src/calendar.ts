/** 다음 답이 화면에 올라오는 날: 측정 주(일요일)의 다음 주 월요일 저녁 8시(한국) */
export function nextLook(week: string): Date {
  const d = new Date(`${week}T11:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 8);
  return d;
}

const DAY = 86_400_000;

/** 새 답이 올라올 때를 넘긴 날 수. 다음 주 월요일 저녁 8시에서 하루가 지나면 1이다. */
export function late(week: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - nextLook(week).getTime()) / DAY));
}

/** 지금 뒤로 가장 가까운, 답이 올라오는 월요일 저녁 8시 */
export function upcoming(week: string, now: Date): Date {
  const d = nextLook(week);
  while (d <= now) d.setUTCDate(d.getUTCDate() + 7);
  return d;
}

/** 오늘부터 그날까지 달력으로 며칠인지. 같은 날이면 0. 시각이 아니라 날짜로 센다(월요일 낮에 다음 월요일 저녁은 8일이 아니라 7일 뒤다) */
export const daysTo = (at: Date, now: Date): number => Math.round((new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / DAY);
/** 남은 날을 말로 */
export const inDays = (left: number): string => (left > 1 ? `${left}일 뒤` : left === 1 ? "내일" : "곧");

const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const esc = (s: string) => s.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");

export function ics(week: string, url: string, at = nextLook(week), title = "이번 주 숏츠 이야깃거리 보기"): string {
  const end = new Date(at.getTime() + 10 * 60_000);
  const memo = `AI들의 새 답으로 이야깃거리가 바뀌는 날입니다.\n${url}`;
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//six-signs//KO", "BEGIN:VEVENT", `UID:signs-${stamp(at).slice(0, 8)}@six-signs`, `DTSTAMP:${stamp(at)}`, `DTSTART:${stamp(at)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(memo)}`, `URL:${url}`, "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0M", `DESCRIPTION:${esc("팻말 들어")}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
