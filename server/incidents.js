import { Router } from "express";
import { User, Service, Incident } from "./models.js";
import { check } from "./errors.js";
import { id, incidentFields, editFields, updateFields } from "./validation.js";
import { nextStage } from "../shared/incidents.js";

export const incidents = Router();

async function validateReferences(fields) {
  const [service, assignee] = await Promise.all([
    Service.exists({ _id: fields.service }),
    User.exists({ _id: fields.assignedTo }),
  ]);
  check(service, 400, "Select an existing service.");
  check(assignee, 400, "Select an existing engineer.");
}

async function load(idValue, version) {
  const incident = await Incident.findById(id.parse(idValue));
  check(incident, 404, "Incident not found.");
  if (version !== undefined) {
    check(
      version === incident.version,
      409,
      "This incident has changed. Refresh and try again.",
    );
    check(
      incident.status !== "Resolved",
      409,
      "Resolved incidents are archived.",
    );
  }
  return incident;
}

incidents.get("/", async (req, res) => {
  const { service, status, priority, search } = req.query;
  const filter = {};
  if (service) filter.service = id.parse(service);
  if (typeof status === "string") filter.status = status;
  if (typeof priority === "string") filter.priority = priority;
  if (typeof search === "string") {
    const term = search
      .trim()
      .slice(0, 120)
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.title = new RegExp(term, "i");
  }
  res.json(
    await Incident.find(filter)
      .select("-timeline -description")
      .sort({ createdAt: -1 }),
  );
});
incidents.get("/:id", async (req, res) => res.json(await load(req.params.id)));

incidents.post("/", async (req, res) => {
  const fields = incidentFields.parse(req.body);
  await validateReferences(fields);
  // A unique index arbitrates simultaneous requests for the same display number.
  for (let attempt = 0; attempt < 5; attempt++) {
    const latest = await Incident.findOne()
      .sort({ number: -1 })
      .select("number");
    try {
      const incident = await Incident.create({
        ...fields,
        number: (latest?.number ?? 1000) + 1,
        createdBy: req.user.id,
        timeline: [
          {
            author: req.user.id,
            message: "Investigation opened.",
            status: "Investigating",
            published: true,
          },
        ],
      });
      return res.status(201).json(incident);
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  res.status(409).json({ error: "Busy assigning a number. Please retry." });
});

incidents.put("/:id", async (req, res) => {
  const { version, ...fields } = editFields.parse(req.body);
  const incident = await load(req.params.id, version);
  await validateReferences(fields);
  const changes = Object.keys(fields).filter(
    (k) => String(incident[k]) !== fields[k],
  );
  check(changes.length, 400, "No fields have changed.");
  incident.set(fields);
  incident.timeline.push({
    author: req.user.id,
    message:
      "Edited " +
      changes.map((k) => (k === "assignedTo" ? "assignee" : k)).join(", ") +
      ".",
    status: incident.status,
  });
  res.json(await incident.save());
});

incidents.post("/:id/updates", async (req, res) => {
  const { status, published, message, version } = updateFields.parse(req.body);
  const incident = await load(req.params.id, version);
  if (status) {
    check(
      status === nextStage(incident.status),
      400,
      "Advance one stage at a time.",
    );
    incident.status = status;
    if (status === "Resolved") incident.resolvedAt = new Date();
    incident.timeline.push({
      author: req.user.id,
      status,
      published: true,
      message: "Status changed to " + status + ".",
    });
  }
  if (message)
    incident.timeline.push({
      author: req.user.id,
      status: incident.status,
      published,
      message,
    });
  res.json(await incident.save());
});
