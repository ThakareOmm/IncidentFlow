export const priorities = ["P1", "P2", "P3", "P4"];
export const stages = ["Investigating", "Identified", "Monitoring", "Resolved"];
export const impacts = [
  "Major outage",
  "Degraded performance",
  "Minor issues",
  "Operational",
];
export const serviceIcons = [
  "server",
  "database",
  "globe",
  "card",
  "shield",
  "cloud",
  "mail",
  "box",
  "network",
];

export function serviceHealth(incidents) {
  const active = new Set(
    incidents.filter((i) => i.status !== "Resolved").map((i) => i.priority),
  );
  if (active.has("P1")) return impacts[0];
  if (active.has("P2")) return impacts[1];
  return active.size ? impacts[2] : impacts[3];
}

export function nextStage(status) {
  return stages[stages.indexOf(status) + 1];
}
