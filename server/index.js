import { randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { seedDemo } from "./seed.js";
import { User, Service, Incident } from "./models.js";

const production = process.env.NODE_ENV === "production";
const demo =
  process.env.SEED_DEMO === "true" ||
  (!production &&
    !process.env.MONGODB_URI &&
    process.env.SEED_DEMO !== "false");
const register =
  process.env.ALLOW_REGISTRATION === "true" ||
  (!production && process.env.ALLOW_REGISTRATION !== "false");
const secret =
  process.env.JWT_SECRET || (!production && randomBytes(32).toString("hex"));
const port = Number(process.env.PORT || 4000);
let local;
let server;

async function start() {
  if (!secret || secret.length < 32)
    throw new Error("Set a JWT_SECRET of at least 32 characters.");
  let uri = process.env.MONGODB_URI;
  if (!uri) {
    if (production) throw new Error("Set MONGODB_URI in production.");
    const { MongoMemoryServer } = await import("mongodb-memory-server-core");
    const dbPath = resolve(".data");
    await mkdir(dbPath, { recursive: true });
    local = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: "wiredTiger", ip: "127.0.0.1" },
    });
    uri = local.getUri("incidentflow");
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([User.init(), Service.init(), Incident.init()]);
  if (demo) await seedDemo();
  const app = createApp({ secret, register, demo, secure: production });
  server = app.listen(port, production ? "0.0.0.0" : "127.0.0.1", () =>
    console.log("IncidentFlow listening on port", port),
  );
}

async function stop() {
  server?.close();
  await mongoose.disconnect();
  await local?.stop({ doCleanup: false });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
start().catch(async (err) => {
  console.error("Startup failed:", err.message);
  await stop();
  process.exitCode = 1;
});
