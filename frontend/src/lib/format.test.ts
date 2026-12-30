import { describe, expect, it } from "vitest";

import {
  daysBetween,
  formatCompactMoney,
  formatDate,
  formatDollars,
  formatFollowUp,
  formatDue,
  formatLate,
  formatMoney,
  formatPercent,
  formatShare,
  formatTime,
  formatWhen,
  plural,
} from "@/lib/format";

describe("money", () => {
  it("G-6: shows whole dollars with a thousands separator and the currency", () => {
    expect(formatMoney(25000)).toBe("$25,000 USD");
    expect(formatMoney(0)).toBe("$0 USD");
    expect(formatMoney(1234567)).toBe("$1,234,567 USD");
    expect(formatDollars(48000)).toBe("$48,000");
  });

  it("G-6: shortens chart axis labels", () => {
    expect(formatCompactMoney(0)).toBe("$0");
    expect(formatCompactMoney(20000)).toBe("$20k");
    expect(formatCompactMoney(2500)).toBe("$2.5k");
    expect(formatCompactMoney(1_200_000)).toBe("$1.2M");
  });
});

describe("percent", () => {
  it("G-6: reads 50%", () => {
    expect(formatPercent(50)).toBe("50%");
    expect(formatPercent(0)).toBe("0%");
    expect(formatShare(0.456)).toBe("46%");
  });
});

describe("dates and times", () => {
  it("G-6: dates read Dec 29, 2026", () => {
    expect(formatDate("2026-12-29")).toBe("Dec 29, 2026");
    expect(formatDate("2027-01-05")).toBe("Jan 5, 2027");
  });

  it("G-6: times read 2:30 pm", () => {
    const local = (hours: number, minutes: number) => new Date(2026, 11, 29, hours, minutes).toISOString();
    expect(formatTime(local(14, 30))).toBe("2:30 pm");
    expect(formatTime(local(9, 5))).toBe("9:05 am");
    expect(formatTime(local(0, 0))).toBe("12:00 am");
    expect(formatTime(local(12, 0))).toBe("12:00 pm");
  });

  it("counts whole days between calendar dates across month and year ends", () => {
    expect(daysBetween("2026-12-29", "2026-12-30")).toBe(1);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2026-03-01", "2026-02-28")).toBe(-1);
    expect(daysBetween("2026-12-29", "2026-12-29")).toBe(0);
  });
});

describe("relative labels", () => {
  const at = (day: number, hours: number, minutes: number) => new Date(2026, 11, day, hours, minutes).toISOString();

  it("G-6: names today and yesterday, then gives the date", () => {
    expect(formatWhen(at(29, 14, 30), "2026-12-29")).toBe("Today, 2:30 pm");
    expect(formatWhen(at(28, 9, 5), "2026-12-29")).toBe("Yesterday, 9:05 am");
    expect(formatWhen(at(22, 16, 10), "2026-12-29")).toBe("Dec 22, 4:10 pm");
    expect(formatWhen(new Date(2025, 10, 3, 10, 0).toISOString(), "2026-12-29")).toBe("Nov 3, 2025, 10:00 am");
  });

  it("DL-4: says how late, in the singular and the plural", () => {
    expect(formatLate(1)).toBe("Late by 1 day");
    expect(formatLate(11)).toBe("Late by 11 days");
  });

  it("describes a follow-up by its state", () => {
    expect(formatFollowUp("2027-01-05", "overdue", -3)).toBe("Follow-up Jan 5, 2027, overdue by 3 days");
    expect(formatFollowUp("2026-12-29", "today", 0)).toBe("Follow-up due today");
    expect(formatFollowUp("2027-01-05", "upcoming", 7)).toBe("Follow-up Jan 5, 2027");
    expect(formatFollowUp("2026-12-24", "done", -5)).toBe("Follow-up Dec 24, 2026, done");
    expect(formatDue("2026-12-28", "overdue", -1)).toBe("1 day overdue");
    expect(formatDue("2026-12-29", "today", 0)).toBe("Today");
    expect(formatDue("2027-01-05", "upcoming", 7)).toBe("Jan 5");
  });

  it("counts things in the singular and the plural", () => {
    expect(plural(1, "deal")).toBe("1 deal");
    expect(plural(3, "deal")).toBe("3 deals");
    expect(plural(0, "activity", "activities")).toBe("0 activities");
  });
});
