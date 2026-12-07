# Mobile development build (seven-rc-mobile)

Expo Go cannot finish Google sign-in for this app: Clerk only sends the session back to
redirect URLs on its native allowlist (`seven-rc-mobile://oauth-native-callback`), and
Expo Go only answers `exp://…`. The browser tab then spins forever. A development build
is the app itself (package `com.seventeensuit.sevenrc`, scheme `seven-rc-mobile`) with the
dev menu: OAuth, deep links and secure-store behave as in production, and JavaScript
still comes from your Metro with hot reload.

## One-time setup

1. Link the EAS project (needs your Expo account; writes `extra.eas.projectId` to
   `app.json`, commit it):

   ```bash
   cd 17s-client/apps/seven-rc-mobile
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

2. Build the Android APK in the cloud (no Android SDK needed on the laptop):

   ```bash
   pnpm --filter @17suit/seven-rc-mobile run build:dev:android
   ```

3. Install it on the phone: open the link EAS prints on the phone, or download the APK
   and run `adb install <file>.apk`.

Rebuild only when native dependencies or `app.json` plugins change. JavaScript changes
never need a rebuild.

## Daily use

```bash
./dev.sh seven-rc            # or: pnpm --filter @17suit/seven-rc-mobile run dev
adb reverse tcp:8087 tcp:8087   # USB: the phone reaches Metro on localhost
```

Open **Seven Reservations Club** (the dev build, not Expo Go) and pick the server, or
press `a` in the Metro window. `run dev:go` still starts Metro for Expo Go when you only
need quick UI work without Google sign-in.

## Clerk

The dev instance must list `seven-rc-mobile://oauth-native-callback` under
_Native applications → Allowlist for mobile SSO redirect_. Expo Go URLs
(`exp://<ip>:8087/--/oauth-native-callback`) change with the network and are not needed
once you use the development build.
