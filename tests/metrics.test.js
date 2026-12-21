import { expect, test } from "vitest";
import { average, dailyTrends } from "../client/metrics";

test("a midnight resolution belongs to the new day, independently of opening day", () => {
  const records = [
    {
      createdAt: "2026-03-15T23:55:00",
      resolvedAt: "2026-03-16T00:00:00",
      priority: "P1",
    },
    { createdAt: "2026-03-16T00:15:00", resolvedAt: null, priority: "P2" },
  ];
  const [yesterday, today] = dailyTrends(records, 2, new Date(2026, 2, 16, 10));
  expect(yesterday).toMatchObject({
    Opened: 1,
    Resolved: 0,
    Critical: 1,
    Average: 0,
  });
  expect(today).toMatchObject({
    Opened: 1,
    Resolved: 1,
    Critical: 0,
    Average: 300000,
  });
});

test("mean resolution time uses actual elapsed minutes", () => {
  expect(average([])).toBe(0);
  const createdAt = "2026-05-16T14:00:00Z";
  expect(
    average([
      { createdAt, resolvedAt: "2026-05-16T14:10:00Z" },
      { createdAt, resolvedAt: "2026-05-16T15:00:00Z" },
    ]),
  ).toBe(35 * 60_000);
});
