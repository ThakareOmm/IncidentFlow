import mongoose from "mongoose";
import { priorities, serviceIcons, stages } from "../shared/incidents.js";

const { Schema, model } = mongoose;
const ref = (name) => ({
  type: Schema.Types.ObjectId,
  ref: name,
  required: true,
});
const text = { type: String, required: true, trim: true };
const settings = {
  timestamps: true,
  optimisticConcurrency: true,
  toJSON: { versionKey: false, virtuals: true },
};

export const User = model(
  "User",
  new Schema(
    {
      name: text,
      email: { ...text, lowercase: true, unique: true },
      passwordHash: { type: String, select: false, required: true },
    },
    settings,
  ),
);

export const Service = model(
  "Service",
  new Schema(
    {
      name: {
        ...text,
        index: { unique: true, collation: { locale: "en", strength: 2 } },
      },
      description: { type: String, default: "" },
      icon: { type: String, enum: serviceIcons, default: "server" },
    },
    settings,
  ),
);

const event = new Schema(
  {
    author: ref("User"),
    message: text,
    status: { type: String, enum: stages, required: true },
    published: { type: Boolean, default: false },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const incident = new Schema(
  {
    number: { type: Number, required: true, unique: true },
    title: text,
    description: { type: String, default: "" },
    priority: { type: String, enum: priorities, required: true },
    status: { type: String, enum: stages, default: stages[0] },
    service: ref("Service"),
    assignedTo: ref("User"),
    createdBy: ref("User"),
    timeline: [event],
    resolvedAt: { type: Date, default: null },
  },
  settings,
);
incident.index({ service: 1, status: 1 });
incident.index({ createdAt: -1 });
incident.virtual("version").get(function () {
  return this.__v;
});
export const Incident = model("Incident", incident);
