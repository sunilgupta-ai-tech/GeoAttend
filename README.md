# GeoAttend

Production-structured biometric attendance application for **one Jharkhand government department** (~100 employees across district / block / circle / office / school / hospital locations).

Phase 1 local version uses **dummy data** and **mock identity adapters** so it can be checked on mobile/laptop immediately. Real Aadhaar/UIDAI, SMS OTP and face-service integration points are isolated in `src/services/identity.js`.

## Scenario

```text
Admin setup: Department -> District -> Block/Circle -> Office/School/Hospital
             every location has centre point + 500m radius
Employee registration: details + Aadhaar last-4 (demo) -> nodal approval -> Employee ID
Login: mobile + OTP -> device binding
Attendance: Check-in -> GPS 500m check -> face mode -> server decision -> save
            Check-out -> same process
Admin/Nodal: daily report, pending approvals, exception approval, audit log
```

Both modes are included:

1. **Aadhaar face authentication mode** (`aadhaar_face`) - production: UIDAI Face RD + AUA/Sub-AUA via ASA.
2. **Own face system mode** (`own_face`) - production: Aadhaar-verified registration once, then department face service with liveness.

> Security rule: full Aadhaar number is never asked/stored in this app. Only last-4 + reference key in demo; production must use Aadhaar Data Vault reference keys.

## Technology

| Layer | Phase 1 local | Production path |
|---|---|---|
| Mobile | React Native (Expo) app in `apps/mobile` + mobile-first PWA | Same app, EAS store builds |
| Backend | Node.js + Express | Same, behind HTTPS/load balancer |
| Auth | OTP (dummy `123456`) + JWT | SMS OTP provider + JWT |
| Database | In-memory dummy seed (no setup) | PostgreSQL + PostGIS (`db/migrations/001_init.sql`) |
| Geofence | Haversine + GPS accuracy rule | PostGIS `ST_DWithin` + same accuracy rule |
| Face/Aadhaar | Mock adapters | UIDAI Face RD / own face service |
| Admin | Built-in web panel | Same panel, role-based |
| Deploy | `npm start` | Docker + docker-compose / govt cloud / NIC DC |

GPS decision rule (server decides):

- Pass: `distance + accuracy <= 500`
- Uncertain: inside by distance but accuracy crosses radius -> nodal exception approval
- Fail: `distance - accuracy > 500`

## Run locally (Windows / Mac / Linux)

Prerequisite: Node.js 20+ from https://nodejs.org

```powershell
cd geoattend
npm install
npm start
```

Open in browser / mobile browser on same Wi-Fi:

```text
http://localhost:3000
```

For phone on same Wi-Fi, use your computer IP, for example `http://192.168.1.10:3000` (allow Node.js in Windows Firewall if asked).

### Dummy logins (OTP: `123456`)

| Role | Mobile |
|---|---|
| Admin | `9999999999` |
| Nodal Officer | `8888888888` |
| Employee | `7777777777` |

Try: Login as employee -> **Use demo location: inside office** -> **Check In** -> **Check Out**. Then login as Admin -> **Load today's report**.

## Run the mobile app (Android + iOS, step by step)

Prerequisites: Node.js 20+, Git, and the free **Expo Go** app on your phone.
Phone and computer must be on the **same Wi-Fi**.

Step 1 — get the code (first time) or update it:

```bash
git clone https://github.com/sunilgupta-ai-tech/GeoAttend.git
cd GeoAttend
# later updates: git pull
```

Step 2 — start the backend (Terminal 1, repo root):

```bash
npm install
npm start
```

Step 3 — start the mobile app (Terminal 2):

```bash
cd apps/mobile
npm install
npx expo start
```

Step 4 — scan the QR code with **Expo Go** (Android) or the Camera app (iPhone).
GeoAttend opens on your phone. It auto-connects to the backend running on the
same computer (port 3000). If the backend is on another machine, set
`EXPO_PUBLIC_API_BASE_URL` in `apps/mobile/.env` (see `.env.example`).

Step 5 — try the flow: Welcome -> Login with a dummy login above (OTP is shown
on screen in demo mode) -> Dashboard -> Demo location: andar -> Check-In ->
Check-Out -> History. New Registration stays pending until Admin/Nodal approves
it from the Report tab.

Mobile checks: `cd apps/mobile && npm run typecheck`. Full mobile structure and
notes: `apps/mobile/README.md`.

Demo registrations are saved automatically to `data/db.json`, so an employee
registered in the app can log in later even after the backend restarts
(after Admin/Nodal approval). Delete `data/db.json` to reset to dummy seed
data, or set `GEOATTEND_PERSIST=0` to disable saving.

## Tests

```powershell
npm test
```

Covers geofence pass/uncertain/fail, OTP login, check-in/out, duplicate check-in, outside-radius rejection, mock-location rejection, registration approval, admin report.

## Docker / PostgreSQL production path

```powershell
docker compose up --build
```

This starts the app + PostGIS database and applies `db/migrations/001_init.sql`. The current demo store is in-memory; replace `src/data/store.js` with a PostgreSQL repository using `DATABASE_URL` for production persistence.

## Git workflow

```powershell
git clone <your-repo-url>
cd geoattend
npm install
npm start
# later updates:
git pull
npm install
npm start
```

## Project structure

```text
src/
  server.js          entry point
  app.js             Express app, helmet/cors/rate-limit/static PWA
  config.js          environment config
  routes/api.js      REST APIs: auth, locations, employees, attendance, reports, exceptions, audit
  middleware/auth.js JWT + role-based access
  services/identity.js  Aadhaar / face / SMS adapters (mock now, production points marked)
  data/seed.js       dummy hierarchy + employees
  data/store.js      demo store (replace with Postgres repository in production)
  utils/geofence.js  haversine + GPS accuracy decision
public/              mobile-first PWA (login, register, attendance, admin)
apps/mobile/         React Native (Expo) app: src/screens, components, services, theme, utils, types
db/migrations/       PostgreSQL/PostGIS schema
tests/               node:test unit + API tests
Dockerfile, docker-compose.yml
```

## Remaining for real production

1. Department approval + UIDAI AUA/Sub-AUA onboarding through ASA; Face RD integration; CERT-In empanelled security audit.
2. SMS OTP provider integration in `sendOtp()`.
3. Own-face service (enrollment, liveness, encrypted templates) if that mode is selected.
4. PostgreSQL repository implementation + HRMS employee import/sync.
5. Store builds of the React Native app via EAS (Play Integrity / App Attest, mock-location detection, offline queue).
6. Hosting on government cloud/NIC data centre, HTTPS, backups, monitoring, log retention.
7. Leave/tour/holiday/shift rules as per department order.
