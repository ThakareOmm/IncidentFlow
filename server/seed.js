import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { User, Service, Incident } from "./models.js";
import { demoEmail } from "./auth.js";
import { stages } from "../shared/incidents.js";

const catalog = [
  ["API Gateway", "globe", "Routes customer requests to backend services."],
  ["Authentication", "shield", "Sign-in and access tokens."],
  ["Payment Service", "card", "Checkout and subscription billing."],
  ["Primary Database", "database", "Core application data."],
  ["Cloud Storage", "cloud", "File uploads and downloads."],
  ["Email Delivery", "mail", "Transactional email and alerts."],
];

const open = [
  [
    "Intermittent 502 errors on API requests",
    "P1",
    0,
    0,
    0,
    12,
    "Requests through the EU gateway are intermittently failing. The team is reviewing edge logs.",
  ],
  [
    "Delayed payment confirmations",
    "P2",
    2,
    1,
    1,
    47,
    "We identified a delay in the payment confirmation queue. Payments are being processed.",
  ],
  [
    "Slow database read queries",
    "P3",
    3,
    2,
    2,
    125,
    "A query plan update is in place. We are monitoring read latency.",
  ],
  [
    "Increased latency on checkout",
    "P3",
    2,
    3,
    2,
    183,
    "A fix for checkout latency has been deployed.",
  ],
];

const past = [
  "Elevated response times",
  "Intermittent timeouts",
  "Delayed background tasks",
  "Connection retries",
  "Regional latency",
  "Reduced throughput",
];

export async function seedDemo() {
  if (await User.exists({ email: demoEmail })) return;
  if (
    (await User.exists({})) ||
    (await Service.exists({})) ||
    (await Incident.exists({}))
  ) {
    throw new Error(
      "Demo seeding requires an empty database. Use SEED_DEMO=false.",
    );
  }
  const passwordHash = await bcrypt.hash(randomUUID(), 12);
  const users = await User.insertMany(
    ["Om Thakare", "Maya Chen", "Alex Morgan", "Riya Patel"].map((name, i) => ({
      name,
      email: i ? "engineer" + i + "@incidentflow.example" : demoEmail,
      passwordHash,
    })),
  );
  const services = await Service.insertMany(
    catalog.map(([name, icon, description]) => ({ name, icon, description })),
  );
  const records = [];
  function record(title, priority, service, owner, stage, start, end, message) {
    const author = users[owner]._id;
    const timeline = stages.slice(0, stage + 1).map((status, i) => ({
      author,
      status,
      published: true,
      message:
        i === stage
          ? message
          : i === 0
            ? "Investigation opened."
            : "Status changed to " + status + ".",
      at: new Date(start + ((end - start) * i) / (stage || 1)),
    }));
    records.push({
      title,
      priority,
      service: services[service]._id,
      assignedTo: author,
      createdBy: author,
      status: stages[stage],
      description: message,
      createdAt: new Date(start),
      updatedAt: new Date(end),
      resolvedAt: stage === 3 ? new Date(end) : null,
      timeline,
    });
  }
  const now = Date.now();
  const midnight = new Date().setHours(0, 0, 0, 0);
  const counts = [
    1, 2, 3, 1, 4, 2, 3, 5, 2, 4, 1, 3, 6, 2, 5, 3, 1, 3, 4, 2, 1, 4, 2, 5, 3,
    6, 2, 4, 3, 0,
  ];
  counts.forEach((count, index) => {
    for (let offset = 0; offset < count; offset++) {
      const n = records.length;
      const service = (n + offset) % catalog.length;
      const overnight = index < 28 && offset >= count - ((index * 5) % 4);
      const start =
        midnight -
        (29 - index) * 86400000 +
        (overnight ? 1430 + offset : 360 + offset * 120) * 60000;
      const minutes = [25, 71, 33, 48, 64, 156, 82, 37, 92][n % 9];
      record(
        past[(index + offset) % 6] + " on " + catalog[service][0],
        ["P2", "P3", "P4", "P1"][n % 4],
        service,
        n % 4,
        3,
        start,
        start + minutes * 60000,
        "Service has recovered. All systems are operating normally.",
      );
    }
  });
  for (const [title, priority, service, owner, stage, age, message] of [
    ...open,
  ].reverse()) {
    record(
      title,
      priority,
      service,
      owner,
      stage,
      now - age * 60000,
      now - (stage ? 5 : age) * 60000,
      message,
    );
  }
  await Incident.insertMany(
    records.map((item, i) => ({ ...item, number: 1001 + i })),
  );
}
