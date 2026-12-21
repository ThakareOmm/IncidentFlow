import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Eye,
  EyeOff,
  Play,
  Activity,
  CircleCheck,
} from "lucide-react";
import { Brand, ErrorBox, useSubmit } from "./ui";
import { api } from "./lib";

function Signal() {
  return (
    <aside className="signal">
      <div className="signal-art" aria-hidden="true">
        <svg viewBox="0 0 620 320" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="wave">
              <stop stopColor="#6141ff" stopOpacity="0" />
              <stop offset=".46" stopColor="#ac99ff" />
              <stop offset=".98" stopColor="#7954ff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {Array.from({ length: 27 }, (_, n) => (
            <path
              key={n}
              d={`M0 ${130 + n * 3} Q95 ${115 + n * 6} 198 ${159 + n} Q225 ${175 - n * 4} 247 ${135 + n * 2} L${292 + n * 1.4} ${25 + n * 5} L${343 + n} ${300 - n * 5} L398 ${130 + n * 1.8} Q440 ${210 - n * 2} 620 ${129 + n * 3}`}
              stroke="url(#wave)"
              strokeWidth={1.4}
              fill="none"
              opacity={1 - n * 0.027}
            />
          ))}
        </svg>
        <span className="float a">
          <Activity size={16} /> Incident detected
        </span>
        <span className="float b">
          <CircleCheck size={16} /> Service restored
        </span>
      </div>
      <div>
        <h2>From alert to resolution.</h2>
        <p>
          Track incidents, coordinate your team, and keep everyone updated in
          one place.
        </p>
      </div>
    </aside>
  );
}

export default function Auth({ options, onLogin }) {
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const { submit, busy, error } = useSubmit(async (data, mode) => {
    const endpoint = mode === "demo" ? "demo" : register ? "register" : "login";
    const result = await api.post(
      "/auth/" + endpoint,
      mode === "demo" ? {} : Object.fromEntries(data),
    );
    onLogin(result.data);
  });
  return (
    <main className="auth">
      <section>
        <Brand />
        <div className="login">
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p>
            {register
              ? "Join the shared IncidentFlow workspace."
              : "Sign in to your IncidentFlow workspace."}
          </p>
          <form onSubmit={submit}>
            {register && (
              <label>
                Full name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={48}
                  placeholder="Your name"
                />
              </label>
            )}
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@company.com"
              />
            </label>
            <label>
              Password
              <span className="password">
                <input
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                  minLength={8}
                  placeholder={
                    register ? "At least 8 characters" : "Enter your password"
                  }
                />
                <button
                  className="icon-button"
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            <ErrorBox message={error} />
            <button disabled={busy} className="btn primary">
              {register ? "Create account" : "Sign in"} <ArrowRight />
            </button>
            {options.demo && (
              <>
                <div className="or">or</div>
                <button
                  value="demo"
                  formNoValidate
                  disabled={busy}
                  className="btn"
                >
                  <Play />
                  Explore demo
                </button>
              </>
            )}
          </form>
          {options.register && (
            <p className="center">
              {register ? "Already have an account? " : "New to IncidentFlow? "}
              <button className="link" onClick={() => setRegister(!register)}>
                {register ? "Sign in" : "Create account"}
              </button>
            </p>
          )}
        </div>
        <Link to="/status" className="inline-flex items-center gap-2 muted">
          Public status page <ArrowUpRight size={15} />
        </Link>
      </section>
      <Signal />
    </main>
  );
}
