# How IncidentFlow works

## Follow a request through the application

1. `client/Forms.jsx` creates a form with an affected service and assignee. Their values are MongoDB IDs. The browser checks required fields and lengths.
2. Axios posts the JSON to `/api/incidents`. The browser sends the signed session cookie along with the request.
3. `server/auth.js` verifies the JWT and looks up the user. The API takes the creator from the authenticated session, so a client cannot choose a different creator.
4. `server/validation.js` validates the request shape with Zod. `server/incidents.js` checks that the service and engineer exist before writing anything.
5. MongoDB assigns an ObjectId. The separate, human-readable incident number has a unique index. If two creates choose the same number, the losing request tries the next number. Five collisions produce a retryable conflict.
6. The API returns the saved incident with HTTP 201. The app refreshes the lists and opens the new timeline.

## Why embed the timeline?

An update may change the status, add a public status event, add a private note, and record a resolution time. Storing all four changes in one document makes a single save atomic. Users and services are referenced, since many incidents share them.

The form sends its last seen version with every edit. The API rejects a stale version with HTTP 409. Mongoose's optimistic concurrency check also covers two requests that load the same version before either saves. The second writer has to reload and review the new timeline.

For long-running incidents with thousands of updates, a separate, paginated event collection would avoid unbounded document growth. That would need an explicit strategy for keeping the latest status and event history consistent.

## What determines service health?

`shared/incidents.js` ignores resolved incidents, then applies the highest remaining priority. A monitoring incident still affects customers. No service stores a separate health value that could drift out of sync.

To demonstrate this, open the seeded Payment Service in a second browser window at `/status`. Resolve the P2 payment confirmation incident. Refresh the second window. The remaining P3 checkout incident keeps the service at **Minor issues**. Resolve that incident and the service becomes **Operational**.

## What is public?

The public API constructs a limited response from selected fields. It includes service names, incident titles, state changes and explicitly published notes. It excludes internal descriptions, private timeline entries, email addresses and assignee names. Test this by posting two distinctive notes with and without the publish checkbox, then opening the status page in an incognito window.

Every signed-in account belongs to the same workspace. Anyone who can register or use the demo can see internal data. Run a public demonstration with fictional records only.

## Where do the metrics come from?

The dashboard counts active incidents and active P1s separately. It calculates mean resolution time from resolved records. Daily trends group openings and resolutions by the viewer's local calendar day. An incident opened before midnight and resolved after midnight contributes to two different days.

The client receives summaries without the timeline or internal description. It fetches the full document only on the detail screen. For a much larger installation, move pagination and analytical queries to MongoDB and return only the requested period.
