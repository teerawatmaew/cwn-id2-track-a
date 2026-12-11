# RoadCount integration test · B13

Run in `/workspace/plans/roadcount/app` on 2026-12-11. This records the actual Compose run and mock-mode integration results.

## Integration changes

- `docker-compose.yml`: run the standalone startup wrapper after migration instead of `npm run start` (`next start`).
- `web/Dockerfile`: include Dispatcher source and its `rules.ts` dependency in the standalone image; launch the wrapper under Node type stripping.
- `web/start.mjs` (new): create the PostgreSQL pool, start the Dispatcher in the web process, then start the standalone Next server.
- `.env`: created from `.env.example` as requested.
- `results/test-fixtures/`: generated real JPEG fixtures for the 30-item run, R1–R4 edge cases, and G5.

The initial build showed that starting the Dispatcher from Next instrumentation caused `pg` Node built-ins to be bundled. The final wrapper starts it directly in the Node process. That image built successfully.

## Commands and results

1. `cp .env.example .env && docker compose up -d --build` — **PASS**. All images built and services started; Postgres became healthy; migration seeded the test accounts. `curl -i http://127.0.0.1:3430/api/health` returned **HTTP 200** and `{"status":"ok"}` about 5 seconds after web startup (within 600 seconds).
2. Mock integration — reset with `POST /api/test/reset` (`X-Test-Key: hw-test-key`), logged in as `staff1` (`Hw-test-pass`), submitted 30 real `c5_b0_t0_lb01..lb30.jpg` images to `/api/submit`: **201**, count **30**, submit time **0.081 s**. Database verification showed all 30 `OK`; first create to last completion took **1.92 s** (within 60 seconds).
3. R1–R4 edge upload through web, Dispatcher, NGINX and mock — observed expected statuses:
   - R1: `c15` OK, `c16/c17/c30` WARN, `c31/c32` ALERT.
   - R2: `c7_b3` and `c6_b4` OK (40% does not exceed threshold); `c5_b5` WARN.
   - R3: `c9_b0_t7` WARN; `c8_b0_t8` and `c7_b0_t9` ALERT.
   - R4 and priority: 640×319 INVALID; 640×320 and 640×321 OK; `c2_b0_t8_s319` INVALID despite truck ALERT counts.
4. G5 — `ok` → OK/1 attempt; `fail2` → OK/3 attempts (HTTP 500, 500, 200); `poison` → ERROR/3 attempts (all HTTP 500, no fourth attempt). Re-submitting poison created a new row, also ERROR after 3 attempts.
5. Upstream distribution — `upstream_stats`: `mock-ai-0` count **28**, `mock-ai-1` count **28** (both > 0). The 30-image batch itself split evenly, 15 each.

## Limitation

No assigned nonce is present in `NONCE` or `hw/nonce.txt` under the app folder. I did not invent or hard-code one; `.env.example`'s `STUDENT_TAG=hw-2a-<nonce6>` placeholder remains. Set the assigned 12-character `NONCE` and matching `STUDENT_TAG` when available. All listed B13 mock integration criteria passed; the assigned-tag requirement remains unverified because its input is unavailable.
