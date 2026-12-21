import mongoose from "mongoose";
import { ZodError } from "zod";

export function check(condition, status, message) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

export function errors(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) {
    const { path, message } = err.issues[0];
    return res
      .status(400)
      .json({ error: [path.join("."), message].filter(Boolean).join(": ") });
  }
  if (err.code === 11000)
    return res
      .status(409)
      .json({
        error: err.keyPattern?.email
          ? "This email is already registered."
          : "This service name is already in use.",
      });
  if (err instanceof mongoose.Error.VersionError)
    return res.status(409).json({
      error: "Another change was saved first. Refresh and try again.",
    });
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid JSON." });
  if (err.type === "entity.too.large")
    return res.status(413).json({ error: "Request too large." });
  if (err.status >= 400 && err.status < 500)
    return res.status(err.status).json({ error: err.message });
  console.error(err.name, err.code);
  res
    .status(500)
    .json({ error: "The server could not complete this request. Try again." });
}
