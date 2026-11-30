# Overlap

Sprint 5 prototype for CS 4261 (team Roommate Finder). React Native + Expo Router + Firebase.

## Setup

Needs Node 20+ and Java 11+ (for the Firebase emulators).

```bash
npm install
npm --prefix functions install
cp .env.example .env   # defaults point at the local emulators
cp functions/.env.example functions/.env
echo "EMAIL_SECRET=unset" > functions/.secret.local
```

## Run locally

Two terminals:

```bash
# 1. Firebase emulators (Auth, Firestore, Functions, Storage). UI at http://localhost:4000
npm run emulators

# 2. Expo dev server. Scan the QR code with Expo Go.
npx expo start
```

Your phone and laptop must be on the same Wi-Fi. The app finds the emulators using the same IP that Metro runs on.
Emulator data is saved to `emulator-data/` when you stop the emulators and loaded again next time.

`npm run emulators` builds the functions once on start. If you change code in `functions/`, run
`npm run functions:watch` in a third terminal so the emulator picks up changes.

## Test data (emulator only)

With the emulators running:

```bash
npm run seed              # adds 12 fake users in Seattle, WA and Atlanta, GA
npm run seed -- --remove  # deletes them
```

Set your stay to around Jun 7 – Aug 27, 2027 in either city to see a mix of full and partial
overlaps. To test chat from both sides, sign out and sign in as a seed user
(`seed-atl-01@example.com` etc., password in the comment at the top of `scripts/seed-emulator.ts`).
The seed script only talks to the emulators. Never put fake profiles in the real project.

## Verification emails

The functions send codes through `sendEmail()` in `functions/src/email.ts`. Pick the provider in `functions/.env` (copy it from `functions/.env.example`):

- `EMAIL_PROVIDER=console` (default): emulator only. The code is printed in the emulator logs
  (terminal 1, or the Logs tab at http://localhost:4000). No real email is sent.
- `EMAIL_PROVIDER=resend`: put the Resend API key in `functions/.secret.local` as `EMAIL_SECRET=...`.
  Without a verified domain, Resend only delivers to the email on your Resend account.
- `EMAIL_PROVIDER=gmail`: set `GMAIL_USER` and `EMAIL_FROM` to the Gmail address, and put a Gmail
  app password in `functions/.secret.local` as `EMAIL_SECRET=...`.

`functions/.secret.local` is git-ignored. For the real project the secret goes in Secret Manager
(`firebase functions:secrets:set EMAIL_SECRET`), covered in step 9.

Blocked domains, the domain to company map, admin uids, and matching thresholds are all in
`functions/src/config.ts`.

## Offer letter review

Uploaded letters wait for someone on the team to check them by hand.

1. Add your uid to `ADMIN_UIDS` in `functions/src/config.ts` (find it under Authentication in
   the Firebase console, or at http://localhost:4000/auth for the emulators).
2. In the app, go to your profile. A "Review offer letters" link shows up for admins only.
3. Open the file in the console under Storage (`offerLetters/<uid>/`), check it, then approve
   (type the company name) or reject.

Approving marks the user verified with `verificationMethod: "offer_letter"` and logs
`verify_completed`. Rejecting sends them back to the verify screens. Either way the file is deleted.
Admin accounts are also left out of the funnel numbers.

## Analysis scripts

They run against the emulators by default. Add `-- --project <id>` for the real project (run
`gcloud auth application-default login` first).

```bash
npm run funnel             # Sprint 5 metrics vs. targets, split by A/B group
npm run export-events      # writes exports/events-<date>.csv (git-ignored)
npm run delete-test-data -- --yes   # after the sprint: deletes every account and all data
```

Both scripts skip events from before `STUDY_START` in `scripts/lib/admin.ts` (the day Sprint 4
testing started), so dry runs don't count. Add `-- --since all` or `-- --since 2026-10-01` to change that.

The export replaces uids with participant ids (P01, P02, ... in sign-up order), including the
uids inside `otherUid` and `convId`. Each user's id is saved on their profile, so it stays the
same across exports. Add `--include-team` to either script to count admin accounts.

## Checks

```bash
npm run typecheck
npx expo lint
npm run test:rules   # Firestore + Storage security rules tests (starts its own emulators)
```

`test:rules` uses `firebase.test.json`, which runs on different ports, so it works while your
dev emulators are running.

## Event logging

Every study event goes through `logEvent(name, props)` in `src/lib/events.ts` and lands in the
`events` collection as `{ uid, name, props, ts }`. `verify_completed` is written by the
server when a code is confirmed. The app can only create events (no reads, edits, or deletes).

| Event | When |
|---|---|
| `signup` | account created |
| `variant_assigned` | server puts the new account in an A/B group (`required` or `optional`) |
| `verify_started` | work email code requested (or resent), or offer letter uploaded |
| `verify_skipped` | required group taps "Browse matches first" |
| `verify_completed` | server confirms the code or approves a letter |
| `code_fallback_shown` / `code_fallback_tap` | "No code yet?" card shown after 45s / tapped |
| `search` | matches list loaded, with `matchCount` (0 = zero-match search) and `access` |
| `feed_left` | matches list closed, with `durationMs` |
| `match_shown` | each match, the first time it shows in an app session, with `budgetFit` |
| `profile_view` | a match's profile opened, with `access` (`full` or `limited`) |
| `badge_tap` | badge definition opened, with the badge `method` |
| `locked_message_tap` | a user with limited access taps Message |
| `suggestion_shown` | suggested first message shown in an empty chat |
| `message_sent` | every message, with `isFirstInConversation`, `isReply`, `messageCount`, and `suggestion` (`unedited`, `edited`, `none`) |
| `checklist_started` | first checklist answer |
| `checklist_completed` | all 5 answered and saved the first time |
| `verify_reason` | Sprint 5: answer to "What's stopping you from verifying?" when skipping, with `reason` (fixed list, or `no_answer`) and `variant` |
| `stay_updated` | Sprint 5: stay saved from the edit screen, with `datesChanged`, `cityChanged`, `budgetChanged`, `housingChanged` |
| `match_rating` | Sprint 5: "good match?" answer (`yes`, `not_sure`, `no`) once both people in a chat have sent 2+ messages. Asked once per chat per device |
| `found_housing_set` | Sprint 5: "Found housing" turned on or off, with `foundHousing` |
| `match_alert_signup` | Sprint 5: "Email me when a match appears" on an empty list, with `city` |
| `email_alerts_set` | Sprint 5: message emails turned on or off, with `emailAlerts` |
| `alert_sent` | server, Sprint 5: an alert email went out, with `kind` (`message` or `new_match`) |
| `letter_reviewed` | server, on approve/reject: `reviewMinutes` (upload to decision), `handsOnSeconds`, `mismatches` |

The app's "What we log" page (`src/app/what-we-log.tsx`, linked from the welcome screen and the
profile) explains this list in plain words. Update it if you add an event.

## A/B test

`assignVariant` (`functions/src/experiment.ts`) puts each new profile in a group. Sign-ups are
taken in pairs: the first person in each pair gets a random group and the second gets the other
one, so groups stay even (state in `meta/experiment`):

- `required`: verify screens come first. "Browse matches first" gives limited access: match
  cards only, no full profiles, no messaging. These users don't show up in other people's lists
  until they verify.
- `optional`: full access right away, shown to others with a "Not verified" badge.

Limited users only read their own `matches/{uid}/items` docs, which carry a `card` (first name,
badge, dates, budget, housing status) written by `computeMatches`. The company is only on the card
when the viewer has full access, so a first name plus company can't be used to look someone up. The rules give full
profile reads and messaging to verified users and the optional group (`hasFullAccess()`).

## Email alerts (Sprint 5)

These run on the server, apart from the app (`functions/src/alerts.ts`), and use the same
`sendEmail()` as verification codes. They go to the email address on the user's account.

- **New message:** `alertOnMessage` runs when a message is created and emails the other person,
  at most once per conversation every `ALERTS.messageCooldownHours` (6). The email never includes
  the message text. Users can turn these off on their profile (`emailAlerts: false`).
- **New match:** users with no matches can tap "Email me when a match appears"
  (`notifyNewMatches: true`). When `computeMatches` adds their first new match, it sends one
  email and turns the sign-up off.

The link in the emails is `ALERTS.appUrl` in `functions/src/config.ts`.

## Found housing

"I've found housing" on the profile sets `foundHousing: true`. `computeMatches` then takes the
user out of everyone's lists. Starting a conversation needs a match, so no one new can message
them, but existing conversations keep working. The home screen shows a notice with an
"I'm still looking" button instead of the list.

## Sponsor page

`/sponsors` ("For employers and career centers", linked from the welcome screen) explains the
product and has a contact form. Anyone can send one, signed in or not. Inquiries are saved to
`sponsorInquiries`, which the app can't read. Read them in the Firebase console.

## Project layout

- `src/app/` routes (Expo Router). `(auth)` = welcome, sign in, sign up. `(app)` = signed-in screens:
  `verify/` (work email, code, offer letter), `stay` (city, dates, budget, bio), `checklist`, `profile`,
  and `index` (home, which sends new users through stay and checklist first).
- `src/components/` shared UI. `src/lib/theme.ts` has the colors and fonts from the Figma prototype.
- `src/lib/checklist.ts` the five checklist questions and how answers read on a profile.
- `src/lib/matches.ts` live matches for the signed-in user.
- `src/lib/chat.ts` conversations and messages. A conversation's id is the two uids sorted and
  joined with `_`. It's created with the first message, and only between matched users.
- `functions/src/matching.ts` `computeMatches`: rebuilds matches when a user's city, dates, or
  verified flag change. The overlap math is in `functions/src/overlap.ts`.
- `scripts/` seed script and analysis scripts. `scripts/lib/admin.ts` picks emulators vs. real project.
- `functions/src/offerLetters.ts` team-only offer letter review. The screen is `src/app/(app)/admin.tsx`.
- `src/lib/firebase.ts` Firebase setup and emulator connection.
- `src/lib/auth.tsx` auth state and sign up / sign in / sign out.
- `src/lib/profile.tsx` live profile + verification status for the signed-in user.
- `src/lib/verification.ts` calls the verification functions and uploads offer letters.
- `functions/` Cloud Functions (TypeScript). `config.ts` has all tunable values.
- `firestore.rules`, `storage.rules` security rules. Tests are in `tests/rules/`.

## Deploy (real project)

One-time setup:

1. Firebase console: create the project, upgrade it to Blaze (needed for Cloud Functions and
   Storage; a test this size stays inside the free quota), and set a $1 budget alert.
2. Turn on Authentication > Email/Password, create Firestore (location `nam5`), and create Storage.
3. Add a Web app, copy its config into `.env.production` (from `.env.production.example`), and
   add each value to EAS with `npx eas-cli env:create --environment production`.
4. `npx firebase login`. The `prod` alias in `.firebaserc` points at the project.
5. Email: copy `functions/.env.prod.example` to `functions/.env.prod` and fill in the Gmail
   address. Make a Gmail app password and store it with
   `npx firebase functions:secrets:set EMAIL_SECRET --project prod`.

Then deploy rules, indexes, functions, and the web version:

```bash
npm run deploy       # everything; the web app is built with .env.production first
npm run deploy:web   # web version only
```

The web version is served by Firebase Hosting at https://overlap-cs4261.web.app. It uses the
same Firebase project as the phone app, so accounts, matches, and messages are shared.

After the team signs up in the real app, put your uids in `ADMIN_UIDS` and deploy again.

## Publish for testers (EAS Update)

The Expo project belongs to an Expo organization. Since May 2026, Expo Go only opens published
updates for members of the organization that owns the project, so every tester needs a free
Expo account and an invite (Viewer role) to the organization. Testers then sign in to Expo Go with that account.

```bash
npx eas-cli login
npx eas-cli init             # first time only: links the project to the organization
npm run publish -- --message "what changed"
```

`publish` uses the `production` environment variables stored on EAS (the same values as
`.env.production`; EAS ignores `.env` files when an environment is set) and clears the Metro cache,
so the emulator settings can't end up in a tester build. If the Firebase config ever changes, update
them with `npx eas-cli env:update`. Testers open the app by scanning the update's QR code on the
project's expo.dev page.

Android fallback (no Expo account needed): `npx eas-cli build --profile preview --platform android`
makes an installable APK.

## Dry run (before inviting testers)

On a phone that has never run the app, using the published update:

1. Sign up, then verify with a real work email (the code should arrive within a minute).
2. Enter a stay, finish the checklist, and see a labeled match (use a second team account in the
   same city).
3. Open the profile, tap the badge, read the checklist, and send a message.
4. Upload an offer letter on another account and approve it from the admin screen.
5. `npm run funnel -- --project <id>` shows every step, and `npm run export-events -- --project <id>` writes the CSV.
6. Delete the team's test data before real testers start: leave the team accounts, or run
   `npm run delete-test-data -- --project <id> --yes` and sign up again.
