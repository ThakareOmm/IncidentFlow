import { z } from "zod";
import { priorities, stages, serviceIcons } from "../shared/incidents.js";

const label = (max) => z.string().trim().min(2).max(max);
export const id = z.string().regex(/^[a-f0-9]{24}$/, "Invalid record ID");
export const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z
    .string()
    .min(8)
    .refine((p) => Buffer.byteLength(p) <= 72, "Password exceeds 72 bytes"),
});
export const registration = credentials.extend({ name: label(48) });
export const serviceFields = z.strictObject({
  name: label(60),
  description: z.string().trim().max(300).default(""),
  icon: z.enum(serviceIcons).default("server"),
});
export const incidentQuery = z.strictObject({
  service: id.optional(),
  priority: z.enum(priorities).optional(),
  status: z.enum(stages).optional(),
  search: z.string().trim().max(120).optional(),
});
export const incidentFields = z.strictObject({
  title: label(120),
  description: z.string().trim().max(2000).default(""),
  priority: z.enum(priorities),
  service: id,
  assignedTo: id,
});
export const editFields = incidentFields.extend({
  version: z.int().nonnegative(),
});
export const updateFields = z
  .strictObject({
    message: z.string().trim().max(1200).default(""),
    status: z.enum(stages).optional(),
    published: z.boolean().default(false),
    version: z.int().nonnegative(),
  })
  .refine(
    (data) => data.message || data.status,
    "Write an update or advance the status",
  );
