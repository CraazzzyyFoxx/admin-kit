import { describe, expect, it } from "vitest";

import { formatDateTimeRu, formatDayRu, formatTimeRu } from "./dates.js";

describe("Russian date formatters", () => {
  it("writes the time as hh:mm", () => {
    expect(formatTimeRu(new Date(2026, 10, 28, 5, 2))).toBe("05:02");
  });

  it("names today and yesterday by the calendar day", () => {
    const now = new Date(2026, 10, 28, 0, 10);
    expect(formatDayRu(new Date(2026, 10, 28, 0, 5), now)).toBe("Сегодня");
    expect(formatDayRu(new Date(2026, 10, 27, 23, 59), now)).toBe("Вчера, 27 ноя");
    expect(formatDayRu(new Date(2026, 10, 26, 12, 0), now)).toBe("26 ноя");
  });

  it("adds the year only for another year", () => {
    expect(formatDayRu(new Date(2025, 11, 31), new Date(2026, 0, 2))).toBe("31 дек 2025");
    expect(formatDayRu(new Date(2026, 4, 3), new Date(2026, 10, 28))).toBe("3 мая");
  });

  it("crosses month and year borders when naming yesterday", () => {
    expect(formatDayRu(new Date(2025, 11, 31, 23, 0), new Date(2026, 0, 1, 0, 5))).toBe("Вчера, 31 дек 2025");
    expect(formatDayRu(new Date(2026, 10, 30), new Date(2026, 11, 1))).toBe("Вчера, 30 ноя");
  });

  it("joins day and time", () => {
    expect(formatDateTimeRu(new Date(2026, 10, 28, 5, 32), new Date(2026, 10, 28))).toBe("28 ноя, 05:32");
    expect(formatDateTimeRu(new Date(2025, 11, 31, 23, 10), new Date(2026, 0, 1))).toBe("31 дек 2025, 23:10");
  });
});
