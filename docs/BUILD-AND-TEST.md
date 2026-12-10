# Building and testing Ability Connect (mobile)

How to get the app from this repo onto Android phones and iPhones, from a first check to the Play Store and App
Store. Do the stages in order; each one tests more than the last.

| Stage | What you get | Needs |
|---|---|---|
| [1. Quick check in Expo Go](#1-quick-check-in-expo-go) | The app running from your computer | A phone |
| [2. Android test build](#2-android-test-build-apk) | An installable APK, notifications included | Expo account, Firebase (once) |
| [3. iPhone simulator](#3-iphone-simulator-mac) | The real iOS build on a Mac | A Mac with Xcode |
| [4. iPhone test build](#4-iphone-test-build) | The app on real iPhones, notifications included | Apple Developer account |
| [5. Release to the stores](#5-release-to-the-stores) | Play Store and App Store | Store accounts |

The [testing checklist](#testing-checklist) applies to every stage. If something goes wrong, see
[Troubleshooting](#troubleshooting).

---

## Before you start

**Tools**

- Node.js (current LTS) and Git.
- This repo, then `npm install` in it.
- The EAS command line runs through `npx eas-cli@latest …`; nothing else to install.

**Accounts and access**

- **Expo:** an account at [expo.dev](https://expo.dev), added to the `ability-connect` project by its owner. Sign in
  once with `npx eas-cli@latest login`.
- **Backend:** builds talk to the Convex deployment set in [`eas.json`](../eas.json). **Test builds use the live
  backend**, so test with test student accounts, not real students.

**Rules that keep builds working**

- Add or update packages only with `npx expo install <package>`. Plain `npm install <package>` can pull versions
  that don't match Expo.
- Before building, `package.json` must show `"expo": "~58.1.x"` (any 58.1 version). Run `npx expo install --check`: it must say
  *Dependencies are up to date*.
- Run `npm run typecheck` before every build; it must show no errors.

**Settings**

| Where | What | Used by |
|---|---|---|
| `.env.local` (not in git, copy [`.env.example`](../.env.example)) | `EXPO_PUBLIC_CONVEX_URL`, `EXPO_PUBLIC_PORTAL_URL` | Stage 1 only |
| [`eas.json`](../eas.json), each profile's `env` | The same two settings | Every EAS build (stages 2 to 5) |

Build profiles in `eas.json`:

| Profile | Builds | Stage |
|---|---|---|
| `preview` | Android APK / iPhone build for registered phones | 2, 4 |
| `ios-simulator` | iPhone simulator build | 3 |
| `development` | A development build (for debugging native code) | Optional |
| `production` | Store builds (version number goes up by itself) | 5 |

---

## 1. Quick check in Expo Go

Runs the app straight from your computer. Good for checking screens and flows after a change. It can't test
notifications, so don't judge those here.

1. Install **Expo Go** on the phone (Play Store or App Store).
2. Create `.env.local` from `.env.example` and fill in the backend and portal addresses.
3. Start it:
   ```bash
   npx expo start --go
   ```
   `--go` is needed because the project includes `expo-dev-client`.
4. Scan the QR code: Android with Expo Go, iPhone with the Camera app. Phone and computer must be on the same
   Wi-Fi; if they can't connect (common on campus Wi-Fi), use `npx expo start --go --tunnel`.

Changes you save appear on the phone straight away.

---

## 2. Android test build (APK)

### Once per project: Firebase, for notifications

Android delivers notifications through Firebase Cloud Messaging. Without it the app works, but turning
notifications on says *"Notifications aren't set up in this version of the app yet."*

1. In the [Firebase console](https://console.firebase.google.com), create a project. A personal account is fine for
   testing; use a KNUST or RAIL account before release.
2. Add an **Android app** with the package name `gh.edu.knust.rail.abilityconnect`. **Type it**; a pasted space or
   hidden character makes Firebase reject it. Leave the nickname and SHA-1 empty.
3. Download **`google-services.json`** into the repo folder (next to `app.json`) and **commit it**. EAS only uploads
   files git tracks. The file only identifies the app, so it is safe to commit. ([`app.config.js`](../app.config.js)
   adds it to the build.)
4. In Firebase: *Project settings → Service accounts → Generate new private key*. **This file is secret: never
   commit it** (`.gitignore` already blocks the default name).
5. Give it to EAS: `npx eas-cli@latest credentials` → Android → `preview` → Google Service Account →
   **Push notifications (FCM V1)** → upload the key. Repeat for `production`.

### Build and install

```bash
npx eas-cli@latest build --profile preview --platform android
```

- The first build asks to create a keystore (the app's signing key): say **yes**. EAS keeps it; don't lose access
  to the Expo project, because store updates must be signed with the same key.
- When it finishes (10 to 20 minutes), open the link or scan the QR code on the phone, download the APK and allow
  installing from that source.
- To test the first-open welcome and the notifications question, **uninstall the old app first**, then install.

Share the build link with testers. It needs no account to install.

---

## 3. iPhone simulator (Mac)

The real iOS app on the Mac's iPhone simulator. No iPhone and no Apple Developer account needed. The simulator has
no notifications and no vibration; everything else (VoiceOver, text size, dark mode) behaves like an iPhone.

1. On the Mac, install **Xcode** from the Mac App Store, open it once, accept the licence and let it install the iOS
   simulator.
2. Build (from the Mac or any computer):
   ```bash
   npx eas-cli@latest build --profile ios-simulator --platform ios
   ```
3. On the Mac, install and open it in the simulator:
   ```bash
   npx eas-cli@latest build:run -p ios --latest
   ```
   Or download the build from expo.dev, unzip it, and drag the `.app` onto the simulator.

---

## 4. iPhone test build

Installing your own builds on real iPhones needs an **Apple Developer Program** account ($99 a year). For the real
app it should belong to KNUST or RAIL, not a person.

1. **Register each test iPhone** (once per phone):
   ```bash
   npx eas-cli@latest device:create
   ```
   Open the link it gives on that iPhone and install the profile.
2. **Build:**
   ```bash
   npx eas-cli@latest build --profile preview --platform ios
   ```
   Sign in with the Apple account when asked and let EAS create the certificates. When it asks about **push
   notifications**, say **yes**. iPhones don't use Firebase; EAS sets up Apple's push key.
3. **Install:** open the build link or QR code on the iPhone. On iOS 16 or later, turn on
   *Settings → Privacy & Security → Developer Mode* (the phone restarts).

A phone added after a build needs a new build before it can install it.

*Without a paid account:* on a Mac, `npx expo run:ios --device` installs from Xcode with a free Apple ID (phone
connected by cable). The app stops working after 7 days and can't receive notifications, so use it only for a quick
look.

---

## 5. Release to the stores

Do this once stages 2 to 4 pass the checklist. Store accounts should belong to KNUST or RAIL.

**Before every release**

1. If the backend changed, deploy it first (`npx convex deploy` in `pwd-giv-backend`), so the new app never calls
   functions the backend doesn't have yet.
2. Check the `production` profile in `eas.json` points at the production backend and portal.
3. Raise `"version"` in `app.json` for a release students will see (e.g. `1.0.0` → `1.1.0`). Build numbers go up
   by themselves.

### Android: Google Play

1. Create the app in the [Play Console](https://play.google.com/console) (package
   `gh.edu.knust.rail.abilityconnect`) and complete the store listing, **Data safety** form and content rating.
   It needs a privacy policy link.
2. Build: `npx eas-cli@latest build --profile production --platform android` (makes an `.aab`).
3. **The first upload must be by hand**: download the `.aab` from expo.dev and upload it to the **Internal testing**
   track in the Play Console.
4. Later releases: `npx eas-cli@latest submit --platform android --latest`. Set this up once with a Google service
   account key (the EAS submit prompts explain how).
5. Move a release from Internal testing → Closed testing → Production when testers are happy.

### iPhone: App Store

1. Build: `npx eas-cli@latest build --profile production --platform ios`.
2. Send it to TestFlight: `npx eas-cli@latest submit --platform ios --latest`. The first time, this creates the app
   in App Store Connect.
3. Test it through **TestFlight** (testers install the TestFlight app; no device registration needed).
4. In App Store Connect, complete the listing, **App Privacy** answers and screenshots, then submit for review.
   Review usually takes one to three days.

---

## Testing checklist

Run through this on each new build, on at least one Android phone and one iPhone. Mark anything that fails, with
the phone model and what you did.

**Getting in**

- [ ] First open (fresh install) shows the welcome, then the notifications question. "Allow" brings up the
      phone's own pop-up; "Not now" goes to Sign in.
- [ ] Second open goes straight to Sign in or Home.
- [ ] Sign in with a test Student ID and password. A wrong password shows a clear message.
- [ ] "Show password" works.

**Using it**

- [ ] Home shows the registration status, the step tracker and what happens next.
- [ ] Call GIV opens the phone's dialler; My details opens the portal.
- [ ] Send a new request (try each kind). It appears under Requests → Open.
- [ ] Reply on the request; the message appears at once.
- [ ] Reply as GIV from the staff app: the reply appears on the phone **without refreshing**, with a "New" badge.
- [ ] Withdraw a request: it asks first, then moves to Finished.
- [ ] Me shows the student record. Sign out asks first.

**Notifications** (stages 2 and 4 only)

- [ ] The switch under Me turns them on with no error.
- [ ] With the app closed, reply as GIV: a notification arrives, says nothing personal, and tapping it opens that
      request.
- [ ] Turned off under Me, no more notifications arrive.

**Accessibility** (this app is for students with disabilities: don't skip these)

- [ ] **Screen reader** (TalkBack on Android, VoiceOver on iPhone): every button and field is read with a clear
      name; the step tracker reads e.g. "Step 2 of 4"; a new GIV reply is announced.
- [ ] **Largest text size** in the phone's settings: nothing is cut off or overlapping; pages scroll.
- [ ] **Dark mode**: everything readable.
- [ ] **Accessibility settings** (Me → Accessibility, and the button on Sign in): each text size, light/dark, high
      contrast, easy-read font, wider spacing, underlined links and reduce motion change the whole app.
- [ ] Change a setting in the app, then sign in to the web portal: the same setting applies there.
- [ ] **Listen** on Home and on a request reads it aloud; Stop stops it.
- [ ] Every button is easy to hit with one thumb.

**Problems**

- [ ] Airplane mode: the app shows a clear message instead of breaking; it recovers when back online.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Build fails at **"Bundle JavaScript"** | Package versions slipped. Check `package.json` shows `"expo": "~58.1.x"` (any 58.1 version), `"convex": "^1.51.0"`, `"@convex-dev/auth": "^2.1.0"`; fix them, `npm install`, then `npx expo install --check`. Reproduce locally with `npx expo export --platform android`. |
| *"Notifications aren't set up in this version of the app yet"* | Firebase is missing from the Android build: see stage 2, then build again. |
| Notifications turned on but never arrive | Check the FCM V1 key is uploaded for that profile (`npx eas-cli@latest credentials`), and that the phone isn't in battery saver or Do Not Disturb. |
| Firebase rejects the package name | Type `gh.edu.knust.rail.abilityconnect` by hand; a pasted space or hidden character causes this. |
| Expo Go can't connect | Same Wi-Fi for phone and computer, or `npx expo start --go --tunnel`. |
| The welcome doesn't show | It shows once per install. Uninstall, then install again. |
| iPhone says it can't install | The phone isn't registered (`device:create`), or the build was made before it was; build again. Turn on Developer Mode. |
| A code change isn't in the installed app | Test builds don't update themselves. Make a new build. |
