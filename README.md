# Ability Connect: mobile app

The phone app for KNUST students registered with the **Gender Inclusion and Vulnerability (GIV) Office**. Built by
the **Responsible AI Lab (RAIL), KNUST**, with Expo (React Native).

Students can:

- see where their registration is up to, what happens next, and GIV's latest message (it updates live);
- confirm once a semester that their needs haven't changed;
- send support requests, follow the conversation with GIV, reply and withdraw;
- get a **notification** on their phone when GIV replies or updates their registration or a request;
- call, WhatsApp or email the GIV Office, and read about it.

The full registration form stays on the web for now: the app opens the student portal (`pwd-frontend`) for it.

It uses the same backend as the web apps (`pwd-giv-backend`, on Convex) and the same accounts: students sign in with
their Student ID and password today, and with KNUST single sign-on once UITS connects it.

## Run it

Start the backend first (in `pwd-giv-backend`: `npm run dev`, then `npm run seed:sample`). Then here:

```bash
npm install
npm start            # then press a (Android), i (iOS simulator, macOS only) or w (web)
```

Sign in with a demo student from the backend README (Student ID `20761234`, password `ability2026`).

On a real phone, `127.0.0.1` is the phone itself, so set `EXPO_PUBLIC_CONVEX_URL` in `.env.local` to your
computer's network address (see [`.env.example`](.env.example)).

| Script                | What it does                                                                   |
| --------------------- | ------------------------------------------------------------------------------ |
| `npm start`         | Expo dev server (Expo Go, a development build, or the web)                     |
| `npm run web`       | The app in a browser (handy for quick checks; phone-only features are skipped) |
| `npm run typecheck` | Type-check                                                                     |
| `npm run doctor`    | Expo's project checks                                                          |
| `npm run icons`     | Rebuild the app icons in `assets/images/`                                    |

## Notifications

Phone notifications use Expo's push service; the backend sends them (`convex/push.ts`). They never include the
student's details, only "New reply from the GIV Office" and the screen to open.

The app asks for notifications once, on the welcome screens the first time it opens. It asks for no other
permission: calls and emails open the phone's own apps. Students can change their mind later under **Me**.

To receive them:

1. The EAS project exists already (`extra.eas.projectId` in `app.json`).
2. **Android needs Firebase Cloud Messaging (FCM)**, which Expo's push service delivers through. Without it, turning
   notifications on fails with "Notifications aren't set up in this version of the app yet". Once per app:
   1. In the [Firebase console](https://console.firebase.google.com), create a project (use a KNUST or RAIL account),
      then add an **Android app** with the package name `gh.edu.knust.rail.abilityconnect`.
   2. Download **`google-services.json`** and put it in this folder (next to `app.json`). [`app.config.js`](app.config.js)
      adds it to the build. EAS only uploads files git tracks, so commit it (Firebase says it is safe to commit), or
      upload it as an EAS file variable named `GOOGLE_SERVICES_JSON` instead.
   3. In Firebase: Project settings → Service accounts → **Generate new private key**. This file *is* secret: never
      commit it.
   4. Give that key to EAS: `npx eas-cli@latest credentials` → Android → preview (and production) → Google Service
      Account → **Push notifications (FCM V1)** → upload the key.
   5. Build a new APK (`npx eas-cli@latest build --profile preview --platform android`).
3. Use a real phone and a build from EAS, not Expo Go (Expo Go can't receive push notifications on Android).

## Build for testers and the stores

**Follow [docs/BUILD-AND-TEST.md](docs/BUILD-AND-TEST.md)**: step by step from a quick check in Expo Go to Android
and iPhone test builds and the Play Store and App Store, with a testing checklist and troubleshooting.

App id: `gh.edu.knust.rail.abilityconnect` (Android and iOS).

## Structure

```
src/
  app/          screens (Expo Router): welcome (first open), (auth)/sign-in, accessibility, (tabs)/ Home · Requests · Me, requests/new, requests/[id], assistant (the "Ask a question" chat), about
  api/          client.ts (backend functions, sign-in storage), live.ts (live data), schema.ts (copy of the contract)
  auth/         sign-in (Convex Auth)
  components/   ui.tsx (text, buttons, fields, cards, badges, notices), VoiceNotes (record your answer), RichText (assistant answers),
                Logo, NotificationsCard, RequestStatusBadge
  content/      options.ts and site.ts (copies of the web portal's labels and GIV office details)
  lib/          notifications, registration rules, dates
  theme.ts      colours (light and dark), spacing
```

`src/api/schema.ts`, `src/content/options.ts` and `src/content/site.ts` are copies of the web portal's files, so
students see the same words on the phone and on the web. Change the master copy first (the backend's
`src/contract/schema.ts`; the portal's content files), then copy it here.

## Accessibility

- Every control has a screen-reader role and label (TalkBack and VoiceOver); headings are marked as headings.
- Text follows the phone's font size setting; touch targets are at least 48dp.
- Colours meet WCAG AA contrast in light and dark mode; statuses use words and icons, not colour alone.
- New replies and status changes that arrive while the app is open are announced to screen readers.
- **Accessibility settings** (Me → Accessibility, or the button on Sign in), the same as the web portal's panel:
  text size (4 steps, on top of the phone's own), light/dark, high contrast, easy-read font (Atkinson Hyperlegible),
  wider spacing, underlined links and reduce motion (also follows the phone's own setting). Code: `src/a11y/`.
  Saved on the phone and, once signed in, to the student's account (`student:savePreferences`), so they apply on
  the web too. Settings changed on the phone before signing in win over the account's.
- **Listen** (read aloud) on Home and on each request, with the phone's own voice (`expo-speech`, no permission).
- **Record your answer** on a new request and in replies (`src/components/VoiceNotes.tsx`, `expo-audio`): the
  student speaks, the backend turns the recording into text with Google Gemini, and the words are added to the box to
  check. The recording goes to GIV with the answer (staff can listen if the words come out wrong), and the student
  can play or delete it. This needs the **microphone permission**, so the app must be rebuilt (a new development or
  EAS build) after pulling this change; Expo Go already has it. The phone keyboard's own dictation still works too.
  **Live preview** (`expo-speech-recognition`, Android 13+ and iOS): the words appear while the student speaks, and the
  same native session saves the recording (WAV) that goes to Gemini and GIV. Gemini's text replaces the preview when
  they stop (the preview is used if Gemini fails). It's a native module, so it needs a new development or EAS build;
  older builds, older Android and the web record without the preview.
- **Ask a question** (Home): a chat with the assistant, a Gemini chatbot that answers general questions about GIV,
  support and the app. It can't see the student's records. The conversation is shared with the web portal, can be
  cleared, and each answer has **Listen**.
