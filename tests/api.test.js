import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { createApp } from "../server/app.js";
import { Service, Incident, User } from "../server/models.js";
import { seedDemo } from "../server/seed.js";

const app = createApp({
  secret: "test-secret-for-ephemeral-database",
  demo: true,
  register: true,
  secure: false,
});
const credentials = {
  name: "Tester",
  email: "qa@example.com",
  password: "ExampleOnly12",
};
let db, agent, service, user;
const payload = () => ({
  title: "Checkout failures",
  description: "private debug data",
  service,
  assignedTo: user,
  priority: "P1",
});
const create = async (changes = {}) =>
  (
    await agent
      .post("/api/incidents")
      .send({ ...payload(), ...changes })
      .expect(201)
  ).body;
const update = (record, fields) =>
  agent
    .post("/api/incidents/" + record._id + "/updates")
    .send({ version: record.version, ...fields });

beforeAll(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
  await Promise.all([Service.init(), User.init(), Incident.init()]);
});
beforeEach(async () => {
  await Promise.all([
    Service.deleteMany({}),
    User.deleteMany({}),
    Incident.deleteMany({}),
  ]);
  agent = request.agent(app);
  user = (await agent.post("/api/auth/register").send(credentials).expect(201))
    .body._id;
  service = (
    await agent.post("/api/services").send({ name: "Checkout" }).expect(201)
  ).body._id;
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});

test("protects private routes, hashes passwords and clears sessions", async () => {
  await request(app).get("/api/services").expect(401);
  await request(app).get("/api/incidents").expect(401);
  const stored = await User.findById(user).select("+passwordHash");
  expect(stored.passwordHash).not.toBe(credentials.password);
  expect((await agent.get("/api/auth/me")).body).not.toHaveProperty(
    "passwordHash",
  );
  await agent.post("/api/auth/logout").expect(204);
  await agent.get("/api/auth/me").expect(401);
  await agent
    .post("/api/auth/login")
    .send({ email: credentials.email, password: "badpass12" })
    .expect(401);
  await agent
    .post("/api/auth/login")
    .send({ email: credentials.email, password: credentials.password })
    .expect(200);
  await agent.get("/api/auth/me").expect(200);
  await agent
    .post("/api/auth/register")
    .send({ ...credentials, email: "QA@example.com" })
    .expect(409);
});

test("rejects bad input, missing references, duplicate services and malformed JSON", async () => {
  await agent.post("/api/services").send({ name: "  " }).expect(400);
  await agent.post("/api/services").send({ name: "checkout" }).expect(409);
  await agent
    .post("/api/incidents")
    .send({ ...payload(), priority: "P5" })
    .expect(400);
  await agent
    .post("/api/incidents")
    .send({ ...payload(), assignedTo: new mongoose.Types.ObjectId() })
    .expect(400);
  await agent
    .post("/api/incidents")
    .send({ ...payload(), service: new mongoose.Types.ObjectId() })
    .expect(400);
  await agent.get("/api/incidents?priority=critical").expect(400);
  await agent.get("/api/incidents/bad").expect(400);
  await agent
    .get("/api/incidents/" + new mongoose.Types.ObjectId())
    .expect(404);
  await agent
    .post("/api/services")
    .set("Content-Type", "application/json")
    .send("{")
    .expect(400);
  expect(await Incident.countDocuments()).toBe(0);
});

test("editing a service or incident persists the change and records a private event", async () => {
  await agent
    .put("/api/services/" + service)
    .send({ name: "Billing" })
    .expect(200);
  const record = await create();
  await agent
    .put("/api/incidents/" + record._id)
    .send({ ...payload(), version: record.version, priority: "P2" })
    .expect(200);
  const detail = (await agent.get("/api/incidents/" + record._id)).body;
  expect(detail.timeline).toHaveLength(2);
  expect(detail.priority).toBe("P2");
  expect((await agent.get("/api/services")).body[0]).toMatchObject({
    name: "Billing",
    health: "Degraded performance",
  });
  expect(
    (await agent.get("/api/incidents?search=checkout&priority=P2")).body,
  ).toHaveLength(1);
  expect((await agent.get("/api/incidents?search=.*")).body).toHaveLength(0);
});

test("enforces lifecycle, timestamps resolution and recomputes health from remaining incidents", async () => {
  let record = await create();
  const other = await create({ priority: "P2" });
  await update(record, { status: "Resolved" }).expect(400);
  await update(record, { message: "   " }).expect(400);
  expect((await agent.get("/api/services")).body[0].health).toBe(
    "Major outage",
  );
  for (const status of ["Identified", "Monitoring", "Resolved"]) {
    record = (await update(record, { status }).expect(200)).body;
  }
  expect(Date.parse(record.resolvedAt)).toBeGreaterThanOrEqual(
    Date.parse(record.createdAt),
  );
  expect(record.timeline).toHaveLength(4);
  await update(record, { message: "Archived" }).expect(409);
  expect((await request(app).get("/api/status")).body.health).toBe(
    "Degraded performance",
  );
  expect((await agent.get("/api/services")).body[0]).toMatchObject({
    count: 1,
    health: "Degraded performance",
  });
  expect((await agent.get("/api/incidents?priority=P2")).body[0]._id).toBe(
    other._id,
  );
});

test("public page exposes only deliberately published updates", async () => {
  let record = await create();
  record = (await update(record, { message: "private note" }).expect(200)).body;
  await update(record, {
    message: "Investigating checkout",
    published: true,
  }).expect(200);
  const result = await request(app).get("/api/status").expect(200);
  expect(result.text).toContain("Investigating checkout");
  for (const field of [
    "private",
    "author",
    "assignedTo",
    user,
    "description",
    "email",
  ])
    expect(result.text).not.toContain(field);
});

test("concurrent creates get unique numbers and simultaneous edits cannot overwrite each other", async () => {
  const [a, b] = await Promise.all([create(), create()]);
  expect(a.number).not.toBe(b.number);
  const edits = await Promise.all([
    update(a, { message: "first" }),
    update(a, { message: "second" }),
  ]);
  expect(edits.map((r) => r.status).sort()).toEqual([200, 409]);
  expect((await Incident.findById(a._id)).timeline).toHaveLength(2);
});

test("demo data is repeatable and access can be switched off", async () => {
  await User.deleteMany({});
  await Service.deleteMany({});
  await seedDemo();
  await seedDemo();
  await request(app).post("/api/auth/demo").expect(200);
  expect(await User.countDocuments()).toBe(4);
  expect(await Incident.countDocuments({ status: { $ne: "Resolved" } })).toBe(
    4,
  );
  const locked = createApp({
    secret: "disabled-demo",
    demo: false,
    register: false,
  });
  await request(locked).post("/api/auth/demo").expect(403);
  await request(locked)
    .post("/api/auth/register")
    .send(credentials)
    .expect(403);
});
