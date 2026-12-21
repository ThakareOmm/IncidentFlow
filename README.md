# IncidentFlow

IncidentFlow is a MERN application for small engineering teams handling outages. A responder can assign an incident, document an investigation and publish customer updates from the same timeline. A public status page shows which services are affected, even when several incidents overlap.

![IncidentFlow dashboard showing service health, incident trends and recent incidents](docs/images/dashboard.png)

[Sign in](docs/images/sign-in.png) · [Incident timeline](docs/images/timeline.png) · [Public status](docs/images/status.png) · [Mobile dashboard](docs/images/mobile.png) · [Engineering walkthrough](docs/walkthrough.md)

## Try it locally

Use Node.js 22.14 or later and npm. Run these commands in a terminal.

```sh
git clone https://github.com/ThakareOmm/IncidentFlow.git
cd IncidentFlow
npm ci
npm run build
npm start
```

Open [IncidentFlow](http://127.0.0.1:4000) and choose **Explore demo**. No account or external database is required for this mode. The first start downloads a platform-specific MongoDB executable, which can take several minutes. The server starts a real local MongoDB process bound to the loopback interface and stores data in `.data/` across restarts.

For live editing, run `npm run dev` instead of `npm start`. Open [the Vite development server](http://localhost:5173). Vite proxies `/api` to Express on port 4000.

### A two-minute tour

1. On **Dashboard**, compare active incidents, active P1s, resolved incidents and mean resolution time. Change the trend window between 7, 14 and 30 days.
2. Open **Services**. Payment Service has a P2 and a P3 incident. Keep the [public status page](http://127.0.0.1:4000/status) open in another window.
3. Open **Delayed payment confirmations**. Add an internal note, then publish a separate customer update. Refresh the public page to check which one appears.
4. Advance the incident through **Monitoring** to **Resolved**. Payment Service changes from degraded performance to minor issues because its P3 is still open.
5. Find the resolved timeline in **History**. Press Ctrl+K or Cmd+K to search by ID, title or service. Use **New incident** to assign another investigation.

## Features

- Sign up, sign in, sign out and reopen a protected route with an eight-hour JWT session. Passwords are hashed with bcrypt. The session cookie is HTTP-only.
- Add and edit services. Open a service's active incident list from the dashboard or service directory.
- Create and edit incidents, set priorities P1–P4 and assign a team member. Filter by service, status and priority.
- Move forward through **Investigating → Identified → Monitoring → Resolved**. Status changes are timestamped. Resolved records are read-only.
- Read current health, active incidents, public updates and the five latest resolutions at `/status` without signing in. The page refreshes every minute.
- Review input errors and stale-edit conflicts without silently overwriting another engineer's changes.

### Service health rules

| Highest open priority | Service health |
| --- | --- |
| P1 | Major outage |
| P2 | Degraded performance |
| P3 or P4 | Minor issues |
| None | Operational |

Health is derived from active incidents on each request. A monitoring incident remains active. Closing the final incident restores the service automatically.

## Architecture

```text
React + React Router + Axios
          │  /api
Express routes → Zod validation → Mongoose → MongoDB
          │
    Shared incident rules
```

| Location | Responsibility |
| --- | --- |
| `client/` | React screens, reusable forms, Tailwind CSS, Lucide icons and Recharts |
| `server/app.js` | Express middleware, public status, authenticated users and services |
| `server/auth.js` | Registration, sign-in, signed cookies and authentication checks |
| `server/incidents.js` | Incident creation, editing, transitions and timeline writes |
| `server/models.js` | User, Service and Incident schemas, indexes and version checks |
| `shared/incidents.js` | Priorities, stages and service health calculation |
| `tests/` and `scripts/` | Vitest, Supertest and Playwright browser tests |

Incident documents reference users and services by ID and embed their timeline. A single save records a status change and its timestamp. Version checks return HTTP 409 when the client has an outdated copy. The public endpoint explicitly selects the fields visitors can read.

### API

| Method and route | Purpose |
| --- | --- |
| `GET /api/status` | Public service health and published timeline entries |
| `GET /api/auth/options` | Available sign-in methods |
| `POST /api/auth/register`, `/login`, `/demo`, `/logout` | Account and session actions under `/api/auth` |
| `GET /api/auth/me`, `GET /api/users` | Current profile and assignable engineers |
| `GET, POST /api/services`, `PUT /api/services/:id` | List, create and update services |
| `GET, POST /api/incidents` | List summaries or create an incident. GET accepts search, priority, status and service filters |
| `GET, PUT /api/incidents/:id` | Read a timeline or edit incident fields |
| `POST /api/incidents/:id/updates` | Add a note, advance one stage or do both |

## Configuration and deployment

Copy `.env.example` to `.env` for overrides. Keep credentials out of Git.

| Variable | Behavior |
| --- | --- |
| `MONGODB_URI` | Connection string including the database name. Omit for local demo mode. Required in production |
| `JWT_SECRET` | At least 32 characters. Development generates a temporary key if omitted, so restarting signs users out |
| `PORT` | Defaults to 4000. Use the default for the Vite proxy |
| `SEED_DEMO` | Enables fictional seed data and one-click demo access. Defaults on only in local mode without a URI |
| `ALLOW_REGISTRATION` | Defaults on in development and off in production |
| `NODE_ENV` | Set to `production` for HTTPS hosting with secure cookies, an external database and a persistent secret |

For MongoDB Atlas, create a database user scoped to the project database, allow the application's outbound network address and set `MONGODB_URI` to the Atlas connection string with the database name. Use a separate, empty database if enabling demo mode. The seed script refuses to populate an unrelated, nonempty database.

For a Node web host, set the build command to `npm ci && npm run build` and the start command to `npm start`. Express serves both the React build and the API. Configure the production environment variables above and use HTTPS. Provision accounts in a controlled environment before closing registration. Use only fictional data for an openly accessible demo.

## Verification

```sh
npm test
npm run build
npm run test:browser
npm audit
```

Vitest and Supertest use a separate temporary MongoDB instance. They cover priority precedence, day boundaries, average resolution time, authentication, duplicate records, missing references, stale edits, lifecycle enforcement and public visibility. Tests never connect to the configured application database.

The browser test requires Google Chrome. Set `BROWSER_CHANNEL=msedge` to use Microsoft Edge. It starts an isolated app, exercises desktop and phone-sized layouts, and checks the public page in a signed-out browser context. Set `SCREENSHOTS=1` to regenerate the screenshots.

## AI development experience

I used [Code0 (CodeZero)](https://marketplace.visualstudio.com/items?itemName=frigga.code0) in VS Code with Codex as the provider for one read-only review of IncidentFlow. The review covered four development tasks.

| Task | How Code0 helped | Independent check and outcome |
| --- | --- | --- |
| Trace dashboard data | Mapped React state and Axios requests to Express | Confirmed that the server computes service health and the browser groups trends by local day. An incident spanning midnight counted on the correct days. |
| Review MongoDB schemas | Explained references, embedded events and version checks | Inspected the Mongoose schemas. Incident updates use optimistic concurrency, while service edits still lack a client version check. |
| Check API visibility | Identified public and protected routes | Counted 16 method and route combinations. Signed-out requests returned 200 for public status and 401 for four protected endpoints. |
| Test overlapping incidents | Walked through two Payment Service incidents | Confirmed that resolving a P2 leaves a monitoring P3 at **Minor issues** until it also resolves. |

The [Code0 development log](docs/code0.md) records the checks and results. OpenAI Codex also assisted with implementation, testing and documentation outside that review.

## Known limitations

- Each installation has one shared workspace. Every account can edit every active incident. Never enable public registration or demo access for private operational data.
- Titles, service names and status changes are public. Descriptions and unchecked notes are for signed-in team members.
- Responders report incidents manually. Updates use polling. The app does not monitor infrastructure or send alerts by email.
- The dashboard loads summary records and paginates in the browser. Large datasets would benefit from server-side analytics, pagination and a separate event collection.
- Local MongoDB needs internet access on first use. Set `MONGOMS_SYSTEM_BINARY` to an existing compatible `mongod` executable on an offline machine.
