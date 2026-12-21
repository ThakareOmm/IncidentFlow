export function average(items) {
  if (!items.length) return 0;
  return (
    items.reduce(
      (sum, i) => sum + (Date.parse(i.resolvedAt) - Date.parse(i.createdAt)),
      0,
    ) / items.length
  );
}

export function dailyTrends(incidents, days, now = new Date()) {
  return Array.from({ length: days }, (_, n) => {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - days + 1 + n);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const inDay = (value) =>
      Date.parse(value) >= start && Date.parse(value) < end;
    const opened = incidents.filter((i) => inDay(i.createdAt));
    const closed = incidents.filter((i) => inDay(i.resolvedAt));
    return {
      date: start.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      Opened: opened.length,
      Resolved: closed.length,
      Critical: opened.filter((i) => i.priority === "P1").length,
      Average: average(closed),
    };
  });
}
