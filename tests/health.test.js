import { test, expect } from "vitest";
import { serviceHealth } from "../shared/incidents.js";

test.each([
  [[], "Operational"],
  [["P4"], "Minor issues"],
  [["P3", "P2"], "Degraded performance"],
  [["P1", "P2"], "Major outage"],
  [["P3", "P1"], "Major outage"],
])("health for %j uses the worst active priority", (priorities, result) => {
  const incidents = priorities.map((priority) => ({
    priority,
    status: "Monitoring",
  }));
  expect(
    serviceHealth([...incidents, { priority: "P1", status: "Resolved" }]),
  ).toBe(result);
});
