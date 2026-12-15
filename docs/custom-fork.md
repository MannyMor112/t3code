# Custom fork (MannyMor112/t3code)

A personal Android build of the mobile app. It is not affiliated with or supported by the
T3 Code maintainers; never open upstream PRs or issues from this fork.

## What differs from upstream

- **Project sections on Home.** Threads group under one header per project (icon, name,
  thread count), in the sidebar project order. Tap a header to collapse it; collapsed state
  is saved. Pinned threads stay on top; Snoozed and Settled stay below the sections. Turn
  grouping off with **Group by project** in the list options menu (or Settings > Labs).
  This reuses upstream's "boring sidebar" mode, switched on by default.
- **All machines by default.** Home always opens on All machines, and a Machine / Project
  chip row at the top of the list shows the current scope on Android as well as iOS.
- **Warm theme.** The default mobile theme uses a warm off-white / warm dark palette with a
  terracotta accent (`packages/shared/src/mobileTheme.ts`, then `vp run --filter
  @t3tools/mobile generate`). Rows have more vertical padding and no dividers.
- **Side-by-side install.** `APP_VARIANT=custom` builds `com.mannymor112.t3code.custom`
  named "T3 Code Custom", with OTA updates off.

## Sign-in and relay

The custom build has no Clerk key and no relay URL, so T3 Connect (sign-in, relay, cloud
environment discovery, push via relay) is unavailable. Connect to a server directly
instead: run `t3` (or the desktop app) on your computer, then pair the phone with the
pairing link/QR code over your LAN or Tailscale.

## Building

`.github/workflows/custom-android-apk.yml` runs on every push to `main` and on manual
dispatch. It builds a signed arm64 release APK, uploads it as an artifact, and attaches it
to a GitHub Release tagged `custom-v<date>-<run>`.

Release APKs are signed with `.github/custom-release.p12`, a PKCS12 keystore committed
encrypted (AES-256); key alias `t3custom`. Its password is the one repository secret the
build needs, `ANDROID_KEYSTORE_PASSWORD` (Settings > Secrets and variables > Actions). Keep
a copy of the password: GitHub cannot show a secret again.

Keep the same keystore: Android only installs an update signed with the same key. To
replace it, generate a new one with a long random password, commit it in place of the old
file, update the secret, and uninstall the old app once before installing the next build:

```bash
keytool -genkeypair -storetype PKCS12 -keystore .github/custom-release.p12 -alias t3custom \
  -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=T3 Code Custom"
```

## Updating from upstream

```bash
git remote add upstream https://github.com/pingdotgg/t3code.git  # once
git fetch upstream
git merge upstream/main
```

Upstream changes to deleted workflows show up as modify/delete conflicts; resolve them with
`git rm .github/workflows/<file>`. Push `main` and the workflow builds a new release.
