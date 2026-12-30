/** Money, dates, times, probabilities and relative labels (spec G-6). */
import { format } from "date-fns";

const dollars = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** `$25,000`. Use `Money` or `formatMoney` where the currency must show too. */
export function formatDollars(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded < 0 ? "-" : ""}$${dollars.format(Math.abs(rounded))}`;
}

/** `$25,000 USD` */
export function formatMoney(amount: number): string {
  return `${formatDollars(amount)} USD`;
}

/** `$20k`, `$1.2M`: for chart axes, which say USD in their subtitle. */
export function formatCompactMoney(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${trimZero(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${sign}$${trimZero(abs / 1_000)}k`;
  return `${sign}$${Math.round(abs)}`;
}

function trimZero(value: number): string {
  return value.toFixed(value >= 10 ? 0 : 1).replace(/\.0$/, "");
}

/** `50%` */
export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** A share between 0 and 1 as a percentage. */
export function formatShare(share: number): string {
  return formatPercent(share * 100);
}

/** Parses `2026-12-29` as a local calendar date, with no time zone shift. */
export function parseDate(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** `Dec 29, 2026` */
export function formatDate(iso: string): string {
  return format(parseDate(iso), "MMM d, yyyy");
}

/** `Tuesday` */
export function formatWeekday(iso: string): string {
  return format(parseDate(iso), "EEEE");
}

/** `Dec 29` */
export function formatDateShort(iso: string): string {
  return format(parseDate(iso), "MMM d");
}

/** `December 2026` */
export function formatMonthLong(month: string): string {
  return format(parseDate(`${month}-01`), "MMMM yyyy");
}

/** `Dec` from `2026-12` */
export function formatMonthShort(month: string): string {
  return format(parseDate(`${month}-01`), "MMM");
}

/** `2:30 pm`, in the browser's time zone. */
export function formatTime(iso: string): string {
  return format(new Date(iso), "h:mm a").toLowerCase();
}

/** The local calendar date (`2026-12-29`) of a moment. */
export function localDate(iso: string): string {
  return format(new Date(iso), "yyyy-MM-dd");
}

/** Whole days from one calendar date to another (`b` minus `a`). */
export function daysBetween(a: string, b: string): number {
  const first = parseDate(a);
  const second = parseDate(b);
  return Math.round((Date.UTC(second.getFullYear(), second.getMonth(), second.getDate()) - Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86_400_000);
}

/** `Today, 2:30 pm`, `Yesterday, 9:05 am` or `Dec 22, 2:30 pm`. */
export function formatWhen(iso: string, today: string): string {
  const diff = daysBetween(localDate(iso), today);
  const time = formatTime(iso);
  if (diff === 0) return `Today, ${time}`;
  if (diff === 1) return `Yesterday, ${time}`;
  const day = parseDate(localDate(iso));
  const sameYear = day.getFullYear() === parseDate(today).getFullYear();
  return `${format(day, sameYear ? "MMM d" : "MMM d, yyyy")}, ${time}`;
}

/** `Late by 1 day`, `Late by 11 days` */
export function formatLate(days: number): string {
  return `Late by ${days} ${days === 1 ? "day" : "days"}`;
}

/** The follow-up line in a timeline or list: `Follow-up Jan 5, overdue by 3 days`. */
export function formatFollowUp(
  date: string,
  state: "overdue" | "today" | "upcoming" | "done",
  daysFromToday: number | null,
): string {
  const when = formatDate(date);
  if (state === "done") return `Follow-up ${when}, done`;
  if (state === "today") return `Follow-up due today`;
  if (state === "overdue") {
    const days = Math.abs(daysFromToday ?? 0);
    return `Follow-up ${when}, overdue by ${days} ${days === 1 ? "day" : "days"}`;
  }
  return `Follow-up ${when}`;
}

/** The short due label in the follow-ups panel: `3 days overdue`, `Today`, `Jan 5`. */
export function formatDue(
  date: string,
  state: "overdue" | "today" | "upcoming" | "done",
  daysFromToday: number | null,
): string {
  if (state === "today") return "Today";
  if (state === "overdue") {
    const days = Math.abs(daysFromToday ?? 0);
    return `${days} ${days === 1 ? "day" : "days"} overdue`;
  }
  return formatDateShort(date);
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
