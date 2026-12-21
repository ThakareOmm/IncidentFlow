# Code0 review checklist

These prompts describe the proposed review. Each entry needs the actual Code0 suggestion, the independent check and the resulting decision before it can be reported as completed work.

## 1. Service health and overlapping incidents

> Review the service health rules in shared/incidents.js. What should happen if a P1 is resolved while a P2 is still open? Suggest three edge cases. Give advice only.

Check priority ordering, the monitoring state and the last resolution with `tests/health.test.js` and the lifecycle test in `tests/api.test.js`.

## 2. Incident lifecycle and simultaneous writes

> Review server/incidents.js for invalid lifecycle transitions and simultaneous edits. Suggest Supertest cases that prove the API handles both. Give advice only.

Check that a skipped stage fails with HTTP 400. Submit two updates at the same version and verify that one saves, the other returns HTTP 409 and only one new event exists.

## 3. Public status privacy

> Review server/app.js and tests/api.test.js for accidental disclosure of private data on /api/status. Suggest one extra regression test. Give advice only.

Check the unauthenticated response for private notes, internal descriptions and user IDs. Confirm in a separate browser session that an explicitly published update is visible.
