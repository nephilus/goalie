# Auth, sign-in boundary, readiness, and liveness

## Sub-features

- `health-ready`: `GET /health` returns `200 {"status":"ready"}` only when the workspace row and bundled migration checksums are current; otherwise `503 {"status":"error"}`.
- `livez-alive`: `GET /livez` returns `200 {"status":"alive"}` without touching the database.
- `method-guards`: non-GET on `/health` and `/livez` returns `405` with `Allow: GET` and no database work.
- `unauth-redirect`: `GET /` without a session returns `302` to `/auth/login?returnTo=%2F`.
- `api-unauth`: `GET /api/work` and `GET /api/work/adrs` without a session return `401 {"error":"Sign-in required","code":"unauthenticated"}`.
- `oidc-login`: an isolated instance with Dex signs in a synthetic admin/editor/viewer through `/auth/login` and lands on `/` with a session.
- `sign-out`: header `Sign out` clears the session and returns to the sign-in flow.

## How to get to it (user POV)

1. Open `http://127.0.0.1:<app-port>/` in a browser; an unauthenticated visitor is redirected to `/auth/login`, which redirects to the loopback Dex login page.
2. Sign in with a synthetic `@example.test` identity from the private instance credentials; Goalie lands on All work (`/`) as that person with their role shown in the header.
3. Use the header `Sign out` button (`aria-label="Sign out"`) to end the session.
4. Readiness/liveness are operator endpoints (`/health`, `/livez`), not user pages.

## Driving it with verify-goalie

**Preconditions:** For the read-only surface, an explicitly authorized running synthetic instance (the owner's local app on `127.0.0.1:4310` is allowed read-only) or a helper-launched isolated instance. Do not use cookies or credentials. Direct loopback TCP may be blocked in the sandbox; the helper retries via the configured proxy.

1. Run the doctor and require exit 0:

   ```sh
   bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor \
     --base-url http://127.0.0.1:4310
   ```

   Observable: `PASS: GET /health -> 200 ready`, `PASS: GET /livez -> 200 alive`, `PASS: GET / -> 302 /auth/login?returnTo=%2F`, `PASS: GET /api/work -> 401 unauthenticated`, `PASS: GET /api/work/adrs -> 401 unauthenticated`, `PASS: POST /livez -> 405 Allow: GET`, and `PASS: doctor complete`.

2. Capture raw read-only evidence outside the instance directory:

   ```sh
   bash .agents/skills/verify-goalie/scripts/verify-goalie.sh drive \
     --base-url http://127.0.0.1:4310 \
     --feature health-auth \
     --out verification/artifacts/<date>-<slug>/skill-run
   ```

   Observable: exit 0 and `PASS` lines; `01-health-before.headers.txt`/`.body.txt` show `200` and `{"status":"ready"}`; `03-root-redirect.headers.txt` shows `location: /auth/login?returnTo=%2F`; `04-work-unauth.body.txt` and `05-adrs-unauth.body.txt` show `unauthenticated`; `06-livez-method.headers.txt` shows `405` and `Allow: GET`; `07-health-after.body.txt` is byte-identical to the before health body. The helper never calls `/auth/login`.

3. **Isolated-instance only:** drive real OIDC login with a browser (Playwright with an external Chrome module, or CDP/hypruse). Start with helper `launch`, run `doctor --instance-dir <instance>`, then:

   - Open `http://127.0.0.1:<app-port>/auth/login`; assert the browser reaches `http://127.0.0.1:<dex-port>/dex/auth?...`.
   - Fill `input[name="login"]` with the synthetic email from `<instance>/credentials.json` (read privately; never print it), fill `input[name="password"]`, click `button[type="submit"]`.
   - Observable: browser URL becomes `http://127.0.0.1:<app-port>/`; the page shows the signed-in user's name and role badge; no sign-in error; `GET /api/work` with that browser context returns `200` with a `csrfToken`.
   - Click `[aria-label="Sign out"]`; observable: session cleared and the app returns to the login redirect.

   There is no automated repository browser script for login alone; the ADR/workstream harnesses exercise this same login form. Do not claim authenticated proof from the read-only `drive` run.

## Gotchas

- `GET /auth/login` is a **write**: `beginLogin` deletes expired `pending_auth`/`sessions` and inserts a `pending_auth` row with a 10-minute TTL. Never call it on a live or unowned instance; the doctor and `drive health-auth` intentionally omit it.
- `/health` performs a database query and checks bundled migration checksums; it returns `503 {"status":"error"}` when the database is not initialized or has drifted. `/livez` is independent of the database.
- Unauthenticated API requests return `401` before reading a body or database; do not use them to test authorization of writes.
- Cookie names are `goalie_<sha256(origin)[:16]>_session|csrf|login`; host-scoped, so different loopback ports stay independent. Never log cookie values.
- `POST /livez` returns `405` with `Allow: GET` and does not touch PostgreSQL; it is safe for method-guard checks. Do not use `POST /api/work` as a probe.
- In nono, direct `curl http://127.0.0.1:...` may fail with `Failed to connect`; the helper's `--noproxy ''` proxy fallback uses the existing HTTP proxy. Do not alter sandbox profiles or publish ports.
- On first development load, Vite may return 504 for `/node_modules/.vite/deps/`; wait for optimization and reload. That is a dev-server warmup, not an app failure.
