# Mobile development build (seven-rc-mobile)

Expo Go cannot finish Google sign-in for this app: Clerk only sends the session back to
redirect URLs on its native allowlist (`seven-rc-mobile://oauth-native-callback`), and
Expo Go only answers `exp://…`. The browser tab then spins forever. A development build
is the app itself (package `com.seventeensuit.sevenrc`, scheme `seven-rc-mobile`) with the
dev menu: OAuth, deep links and secure-store behave as in production, and JavaScript
still comes from your Metro with hot reload.

Build it **locally** (default, no queue, no monthly limit). EAS cloud builds are for
sharing a build with someone else or for store releases.

## Local build (Android)

### One-time setup

1. JDK 17 (React Native 0.88 compiles with Java 17):

   ```bash
   sudo apt install -y openjdk-17-jdk-headless
   ```

2. Android SDK in `~/Android/Sdk`, without Android Studio. Download the command-line
   tools from <https://developer.android.com/studio#command-tools> and unpack them as
   `~/Android/Sdk/cmdline-tools/latest`, then:

   ```bash
   export ANDROID_HOME=$HOME/Android/Sdk
   $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
   $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --install \
     "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "ndk;27.1.12297006" "cmake;3.22.1"
   ```

   Versions follow the Expo SDK (here SDK 58: compileSdk 37, build-tools 37.0.0,
   NDK 27.1, CMake 3.22.1). With the licenses accepted, Gradle also downloads any missing
   package on the first build. Newer cmdline-tools print that `sdkmanager` is deprecated in
   favor of `android sdk`; the commands above still work.

3. Keep `ANDROID_HOME` in your shell (`~/.zshrc` or `~/.bashrc`):

   ```bash
   export ANDROID_HOME=$HOME/Android/Sdk
   export PATH=$ANDROID_HOME/platform-tools:$PATH
   ```

### Build and install

With the phone on USB (`adb devices` lists it):

```bash
pnpm --filter @17suit/seven-rc-mobile run android
```

This generates `apps/seven-rc-mobile/android/` from `app.json` (ignored by git, never
edit it by hand), compiles the debug APK, installs it on the phone and starts Metro. The
first build compiles every native module (about 50 minutes on a laptop); later ones reuse
the Gradle cache and take a few minutes.

Rebuild only when native code changes: a new package with native code, an `app.json`
plugin, or an Expo SDK upgrade. JavaScript changes never need a rebuild. After changing
`app.json` plugins, regenerate with `pnpm exec expo prebuild --clean --platform android`
(inside `apps/seven-rc-mobile`).

## Daily use

```bash
./dev.sh seven-rc               # or: pnpm --filter @17suit/seven-rc-mobile run dev
adb reverse tcp:8087 tcp:8087   # USB: the phone reaches Metro on localhost
adb reverse tcp:4000 tcp:4000   # USB: ...and the API (the app derives it from the Metro host)
```

Open **Seven Reservations Club** (the dev build, not Expo Go) and pick the server, or
press `a` in the Metro window. `run dev:go` still starts Metro for Expo Go when you only
need quick UI work without Google sign-in.

## EAS cloud build (sharing, stores)

The app is linked to the EAS project `@3fe3le/seven-rc-mobile` (`extra.eas.projectId`).

```bash
npx eas-cli@latest login         # in a terminal; `--device --non-interactive` without one
pnpm --filter @17suit/seven-rc-mobile run build:dev:android
```

The free plan queues builds (often around an hour) and caps builds per month; install the
APK from the link EAS prints, or with `adb install <file>.apk`.

## Clerk

The dev instance must list `seven-rc-mobile://oauth-native-callback` under
_Native applications → Allowlist for mobile SSO redirect_. Expo Go URLs
(`exp://<ip>:8087/--/oauth-native-callback`) change with the network and are not needed
once you use the development build.
