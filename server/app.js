import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { resolve } from "node:path";
import { check, errors } from "./errors.js";
import { authentication } from "./auth.js";
import { User, Incident, Service } from "./models.js";
import { serviceFields, id } from "./validation.js";
import { incidents } from "./incidents.js";
import { serviceHealth } from "../shared/incidents.js";

const serviceCatalog = () =>
  Service.find().sort({ createdAt: 1, _id: 1 }).lean();
const openIncidents = () => Incident.find({ status: { $ne: "Resolved" } });

function withHealth(services, active) {
  const byService = Map.groupBy(active, (incident) => String(incident.service));
  return services.map(({ _id, name, description, icon }) => {
    const affected = byService.get(String(_id)) ?? [];
    return {
      _id,
      name,
      description,
      icon,
      health: serviceHealth(affected),
      count: affected.length,
    };
  });
}

export function createApp(options) {
  const app = express();
  const { router, requireUser } = authentication(options);
  app.use(
    helmet({
      strictTransportSecurity: options.secure ? undefined : false,
      contentSecurityPolicy: {
        directives: { "upgrade-insecure-requests": options.secure ? [] : null },
      },
    }),
  );
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      if (req.method !== "GET" && req.get("sec-fetch-site") === "cross-site")
        return res.sendStatus(403);
      next();
    },
    express.json({ limit: "32kb" }),
    cookieParser(),
  );
  app.use("/api/auth", router);

  app.get("/api/status", async (req, res) => {
    const [services, active, recent] = await Promise.all([
      serviceCatalog(),
      openIncidents().sort({ createdAt: -1 }).lean(),
      Incident.find({ status: "Resolved" })
        .sort({ resolvedAt: -1 })
        .limit(5)
        .lean(),
    ]);
    // Explicit allowlist keeps internal notes, user IDs and descriptions private.
    res.json({
      health: serviceHealth(active),
      services: withHealth(services, active).map(
        ({ _id, name, icon, health }) => ({
          _id,
          name,
          icon,
          health,
        }),
      ),
      incidents: [...active, ...recent].map(
        ({
          number,
          title,
          service,
          status,
          createdAt,
          resolvedAt,
          timeline,
        }) => ({
          number,
          title,
          service,
          status,
          createdAt,
          resolvedAt,
          timeline: timeline
            .filter((e) => e.published)
            .map(({ message, at, status }) => ({ message, at, status })),
        }),
      ),
    });
  });
  app.use("/api", requireUser);
  app.get("/api/users", async (req, res) =>
    res.json(await User.find().select("name").sort({ name: 1 })),
  );
  app.get("/api/services", async (req, res) => {
    const [services, active] = await Promise.all([
      serviceCatalog(),
      openIncidents().select("priority service status").lean(),
    ]);
    res.json(withHealth(services, active));
  });
  app.post("/api/services", async (req, res) => {
    res.status(201).json(await Service.create(serviceFields.parse(req.body)));
  });
  app.put("/api/services/:id", async (req, res) => {
    const service = await Service.findByIdAndUpdate(
      id.parse(req.params.id),
      serviceFields.parse(req.body),
      { returnDocument: "after", runValidators: true },
    );
    check(service, 404, "Service not found.");
    res.json(service);
  });
  app.use("/api/incidents", incidents);
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Endpoint not found." }),
  );
  app.use(express.static(resolve("dist")));
  app.get("/{*path}", (req, res) => res.sendFile(resolve("dist/index.html")));
  app.use(errors);
  return app;
}
