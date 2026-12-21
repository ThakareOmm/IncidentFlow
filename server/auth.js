import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { User } from "./models.js";
import { check } from "./errors.js";
import { credentials, registration } from "./validation.js";

export const demoEmail = "demo@incidentflow.example";
const profile = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
});

export function authentication({ secret, secure, demo, register }) {
  const router = Router();
  const cookie = { httpOnly: true, sameSite: "strict", secure, path: "/" };

  function signIn(user, res, code = 200) {
    const token = jwt.sign({}, secret, {
      subject: String(user._id),
      expiresIn: "8h",
    });
    res.cookie("session", token, { ...cookie, maxAge: 8 * 3600_000 });
    res.status(code).json(profile(user));
  }

  async function requireUser(req, res, next) {
    let payload;
    try {
      payload = jwt.verify(req.cookies.session, secret, {
        algorithms: ["HS256"],
      });
    } catch {
      return res.status(401).json({ error: "Please sign in again." });
    }
    req.user = await User.findById(payload.sub);
    check(req.user, 401, "Please sign in again.");
    next();
  }

  router.get("/options", (req, res) => res.json({ demo, register }));
  router.get("/me", requireUser, (req, res) => res.json(profile(req.user)));
  router.post("/logout", (req, res) =>
    res.clearCookie("session", cookie).sendStatus(204),
  );
  router.use(
    rateLimit({
      windowMs: 15 * 60_000,
      limit: 25,
      skipSuccessfulRequests: true,
      message: { error: "Too many attempts. Try again in 15 minutes." },
    }),
  );

  router.post("/register", async (req, res) => {
    check(register, 403, "Registration is closed.");
    const { name, email, password } = registration.parse(req.body);
    const user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
    });
    signIn(user, res, 201);
  });
  router.post("/login", async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await User.findOne({ email }).select("+passwordHash");
    check(
      user && (await bcrypt.compare(password, user.passwordHash)),
      401,
      "Incorrect email or password.",
    );
    signIn(user, res);
  });
  router.post("/demo", async (req, res) => {
    check(demo, 403, "Demo access is disabled.");
    const user = await User.findOne({ email: demoEmail });
    check(user, 404, "Demo user unavailable.");
    signIn(user, res);
  });
  return { router, requireUser };
}
