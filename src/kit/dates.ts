const MONTHS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

const pad = (n: number) => String(n).padStart(2, "0");

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "05:32", in the browser's local time. */
export function formatTimeRu(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "28 ноя", or "31 дек 2025" when the year is not `now`'s. */
const dateRu = (d: Date, now: Date) =>
  `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`}`;

/** The calendar day in the browser's local time: "Сегодня", "Вчера, 27 ноя", "26 ноя", "31 дек 2025". */
export function formatDayRu(d: Date, now: Date): string {
  if (sameDay(d, now)) return "Сегодня";
  // Date(y, m, d - 1) rolls over month and year borders and DST shifts on its own.
  const yesterday = sameDay(d, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  return yesterday ? `Вчера, ${dateRu(d, now)}` : dateRu(d, now);
}

/** An absolute stamp, never "Сегодня": "28 ноя, 05:32" or "31 дек 2025, 23:10". */
export function formatDateTimeRu(d: Date, now: Date): string {
  return `${dateRu(d, now)}, ${formatTimeRu(d)}`;
}
