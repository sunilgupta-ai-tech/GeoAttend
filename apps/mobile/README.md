# GeoAttend Mobile App (React Native + Expo)

Government-style mobile app for GeoAttend. One codebase runs on **Android and iOS**.
Demo version: dummy data, mock Aadhaar/face verification, real GPS + 500m geofence
decision by the backend server.

## Structure (standard, easy to modify)

```text
apps/mobile/
  App.tsx                  entry -> src/navigation/AppRoot
  app.json                 Expo config, permissions, package ids
  src/
    navigation/AppRoot.tsx state routing + bottom tabs + session restore
    screens/
      AuthScreens.tsx      Welcome, Login (OTP), Registration, Pending approval
      MainScreens.tsx      Dashboard, History, Profile, Admin/Nodal Report
    components/ui.tsx      Govt header, cards, fields, buttons, chips, pills
    services/
      api.ts               backend API client + base URL resolution
      storage.ts           AsyncStorage session + device id
    theme/index.ts         colours / spacing
    types/index.ts         shared TypeScript types
    utils/validation.ts    mobile/OTP/Aadhaar validation, distance, formatting
```

## Run on your phone (step by step)

Prerequisites: Node.js 20+, Git, **Expo Go** app on phone (Play Store / App Store).
Phone and computer must be on the **same Wi-Fi**.

Terminal 1 — backend (repo root):

```bash
cd GeoAttend
npm install
npm start
```

Terminal 2 — mobile app:

```bash
cd GeoAttend/apps/mobile
npm install
npx expo start
```

Scan the QR code with Expo Go (Android) or Camera app (iPhone).
The app auto-connects to the backend on the same computer IP, port 3000.
If the backend runs on another machine, copy `.env.example` to `.env` and set
`EXPO_PUBLIC_API_BASE_URL=http://<computer-IP>:3000`, then restart Expo.

Dummy login details are in the root README. Registration creates a pending
employee; approve it from the Admin/Nodal login → Report tab.

## Checks

```bash
npm run typecheck
npx expo config
```

## Production notes

- Aadhaar face mode: integrate UIDAI Face RD after AUA/Sub-AUA approval.
- Own face mode: department face service with liveness + encrypted templates.
- Replace demo OTP with SMS provider; build store binaries with EAS Build.
