# Edu Bharat — technical audit

Audit date: 23 December 2026. Scope: the existing preview in this workspace. Nothing was redesigned or deleted for this report.

Verdict: this is a **single responsive website** (one React app, five role desks) with a **real Postgres schema** and **server-checked writes**. It is **not** three Android apps, and an APK **cannot** be built from the current files. Several screens persist real rows. Several others only look complete. Invited parents and students are **not linked to a child**, so those roles do not work for a second account the way the school-owner demo does.

---

## 1. Technology stack

| Layer | What is actually installed |
|---|---|
| UI | React 19, Tailwind CSS 4, Radix UI, Recharts, Lucide icons |
| App framework | TanStack Start `^1.168.60` (installed **1.170.1**, above the 1.168.60 security floor), TanStack Router, TanStack Query |
| Server | Nitro (Vite plugin). Server functions, not a separate FastAPI/Express API |
| Auth | Better Auth ~1.6.30. Sign-in is **Grok / Google / X via the broker**. Email+password is **off** (`emailAndPasswordEnabled = false`) |
| Database | Kysely is a dependency but queries are raw SQL. **Neon Postgres** when `DATABASE_URL` is set; **PGLite** (in-process) in the live preview. Preview data is wiped when the process restarts |
| Validation | Zod is installed. Campus actions are validated by a hand-written `parseAction` in `src/lib/edubharat/domain.ts`, not Zod |
| Tests | Node test runner. Domain unit tests in `src/lib/edubharat/domain.test.ts` (age bands, roles, parent visibility, plans, quiz scoring, consent, AI safety stop). No browser test of the desks in this audit |
| Mobile | Phone layout (bottom nav, large tap targets). Platform PWA chrome exists (`public/__grok`, manifest injection). **No Capacitor, no Gradle, no `android/` project** |
| AI | Server call to `https://api.x.ai/v1/chat/completions`, model `grok-4.5`, only if `XAI_API_KEY` is present. Daily cap 20. Safety keyword stop before the model |
| Not present | Redis, SMS, email delivery, FCM/push, Razorpay/UPI verification, GPS, barcode, payroll tax, native Android/iOS projects |

Deploy target of this workspace is **Vercel** (web). `vercel.json` only sets the install command. Migrations run on `npm run build`.

---

## 2. Project file structure (application code)

Platform files (`scripts/`, `server/middleware/grok-pwa.ts`, `public/__grok/`, `src/lib/auth/*`, `src/lib/db.ts`) are the host shell. Edu Bharat itself is small:

```
migrations/0001_auth.sql          Better Auth users, sessions, accounts
migrations/0002_edubharat.sql     All school tables + seed curriculum
src/routes/index.tsx              Public marketing + live prices
src/routes/login.tsx              Broker sign-in
src/routes/register.tsx           School registration form
src/routes/app.tsx                Signed-in shell
src/routes/api/auth/$.ts          Better Auth HTTP handler
src/components/edu/bits.tsx       Buttons, fields, cards
src/components/edu/provider.tsx   Session gate, workspace query, offline queue
src/components/edu/shell.tsx      Role nav
src/components/edu/student.tsx    Student desk
src/components/edu/desks.tsx      Parent, teacher, school, platform desks
src/lib/edubharat/api.ts          All server functions (~1415 lines)
src/lib/edubharat/domain.ts       Rules, action parser, quiz scoring
src/lib/edubharat/types.ts        Shared types
src/lib/edubharat/seed.ts         Sample campus for the first platform admin
src/lib/edubharat/i18n.ts         English / Hindi labels
src/lib/edubharat/domain.test.ts  Unit tests
DEVELOPMENT_STATUS.md             Previous status note (optimistic vs this audit)
```

There is **one route** for every role: `/app?section=…`. There are no `/student`, `/parent`, `/teacher`, or `/admin` apps.

---

## 3. Frontend pages and components

| Route | What the user sees |
|---|---|
| `/` | Tagline, age bands, Dausa founding seats, prices loaded from `plans` |
| `/login` | Continue with Grok providers. Redirects to `/app` if already signed in |
| `/register` | School form. Requires sign-in, then `school.register` |
| `/app` | Role desk. Section is a query param, not a separate page |

Role navigation (`shell.tsx`):

- **Student:** Home, Learn, AI, Progress, Profile
- **Parent:** Home (attendance + results), Fees, Messages, Notices, Profile
- **Teacher:** Today, Class (attendance), Homework, Marks. No profile tab
- **School:** Overview chart, People, Academics (reuses the teacher attendance screen), Fees, Operations, Records
- **Platform:** Overview counts, Schools directory, Plans, Safety/audit

Shared pieces: `CampusGate` (sign-in wall), offline queue in `localStorage` (`eb-queue-v1`), last workspace cache (`eb-ws-v1`), Hindi/English toggle, light/dark toggle, learner switcher.

---

## 4. Backend and “API”

There is no REST router such as `/api/students`. Four TanStack server functions in `src/lib/edubharat/api.ts`, plus Better Auth at `/api/auth/*`.

| Function | Auth | Purpose |
|---|---|---|
| `getPublicCatalog` | **None** | Plans, boards, founding seats left |
| `getWorkspace` | Yes | Entire campus payload for the signed-in user |
| `perform` | Yes | One POST that switches on `action.type` |
| `askTeacher` | Yes | AI teacher |

`perform` action types that **write the database** (validated, then role-checked):

`profile`, `attendance`, `homework.create`, `homework.submit`, `homework.review`, `notice.create`, `fee.create`, `fee.pay`, `assessment.create`, `score.save`, `progress.toggle`, `quiz.submit`, `planner.add`, `planner.toggle`, `message.send`, `learner.admit`, `learner.remove`, `sample.clear`, `staff.add`, `plan.update`, `school.register`, `library.toggle`, `expense.add`, `inventory.adjust`, `leave.request`, `leave.decide`, `route.add`, `hostel.add`, `certificate.issue`, `event.add`, `salary.pay`, `salary.add`, `document.add`, `material.add`, `timetable.add`, `invite.create`, `invite.accept`, `notification.read`

Unknown types are rejected by `parseAction`.

---

## 5. Database and schema

`migrations/0002_edubharat.sql`. Application isolation is by `school_id` + `owner_user_id` columns. **No Postgres row-level security.**

Reference data (shared, not per school): `boards`, `plans`, `curriculum_nodes`, `practice_questions`, `scholarships`, `career_notes`.

Per account: `profiles`.

Per school: `schools`, `memberships`, `invites`, `learners`, `staff`, `attendance_marks`, `homework`, `homework_submissions`, `fee_invoices`, `notices`, `assessments`, `assessment_scores`, `lesson_progress`, `quiz_attempts`, `planner_tasks`, `teacher_materials`, `messages`, `notifications`, `ai_messages`, `ai_logs`, `audit_logs`, `timetable_slots`, `library_books`, `bus_routes`, `hostel_rooms`, `inventory_items`, `expenses`, `leave_requests`, `salary_slips`, `certificates`, `school_events`, `documents`.

Identity tables (Better Auth, quoted camelCase): `"user"`, `"session"`, `"account"`, `"verification"`.

Curriculum seed is **original short notes**, not the RBSE/CBSE textbooks: about **16 lessons** and **8 practice questions** (UKG, class 5, 8, 10, 12 science/commerce/humanities, plus three skill notes). Two scholarship rows point at scholarships.gov.in.

---

## 6. Authentication

- `getWorkspace`, `perform`, and `askTeacher` use `authMiddleware` → verified `context.userId`. The client does not choose the user id.
- Sign-in UI only offers broker providers (Google, X, and the other Grok providers wired in `src/lib/auth/providers.ts`).
- Email and password sign-up is **not built**.
- First profile ever created becomes **`is_platform_admin = true`** and receives the sample campus (`ensureProfile` in `api.ts`). There is no separate super-admin invite.
- Preview sessions live in PGLite and disappear on process restart. A published app uses the injected Postgres.

---

## 7. Role-based access — what is enforced

Write checks (`campusRole` + `assertCan`):

| Bucket | Who |
|---|---|
| Desk (admit, fees create, ops, invites, certificates, salary) | School owner, or membership `school` |
| Teach (attendance, homework create, marks, notices, materials, timetable) | Owner, `school`, `teacher` |
| Study (submit homework, planner, quiz) | Owner, `school`, `teacher`, `student` |
| Parent receipt | Membership `parent` **and** `learners.guardian_user_id` equals that user, or desk staff |
| Plan prices | `profiles.is_platform_admin` only |

A school **owner** is also granted student, parent, teacher, and school in the role switcher (`availableRoles`), even with no membership row. That is why the demo can open every desk from one login.

`visibleLearners` hides other families from a parent membership and hides other students from a student membership. **That filter is not applied to payroll and operations tables** (see security).

`teacherSeesClass` exists and is unit-tested. **Nothing in the API or the teacher UI calls it.** A teacher membership sees every class.

---

## 8. School tenant isolation

Writes that include `schoolId` call `campusRole`. A user who is not owner and has no membership gets “You cannot change another school's records.” Learner ids are checked against that school before attendance, fees, marks, homework submit, and certificates.

Platform admins get a **directory of campus names, district, plan, status, and student counts**. They do not receive other campuses’ student name lists through that directory query. They do receive the last 40 audit lines from **all** schools.

Reads are weaker than writes. `getWorkspace` loads every operational table for every school the user belongs to, then filters only learner-tied rows (attendance, submissions, invoices, scores, certificates, messages). See item 13.

There is no second database per school. Multi-school means many `schools` rows in one Postgres database.

---

## 9. Features that actually persist

These were traced from the button → `perform` → `INSERT`/`UPDATE`. They are real for the **campus owner** (and for a membership that passes the role check).

- Register a school. Dausa + open founding seat → 365 days, status `founding`. Anyone else → 14-day `trial`. Plan picked from student count (starts at 1 → Starter, cap 200).
- Admit a student **only if** the consent checkbox is true. Cap is enforced.
- Remove a student. Clear sample students.
- Add a staff **name** (not a login).
- Create an invite code. Accepting it inserts a `memberships` row.
- Mark attendance (present / absent / late), upsert per student per day.
- Create homework, submit a note plus a small `data:image` photo, accept with feedback.
- Create a fee invoice. Record a receipt (status `paid`, receipt number). **No money moves.**
- Create an assessment and save marks (cannot exceed max).
- Toggle lesson progress. Score a quiz **on the server** (answer key never sent in `getWorkspace`).
- Planner add/toggle.
- Send a message row.
- Library add/issue/return, route add, hostel room add, expense add, leave request/approve, salary mark-paid, certificate text, notice, teacher note, timetable slot.
- Change plan price (platform admin).
- Profile: name, language, theme, active role, notification toggles, low-data flag.
- Offline: failed or offline `perform` calls sit in `localStorage` and retry when the browser fires `online`. Lesson “Save offline” stores that one lesson JSON locally.
- AI teacher: if the key exists, the reply is stored in `ai_messages` and counted in `ai_logs`. Self-harm and sexual keyword blocks return a fixed message and do not call the model. Device `speechSynthesis` reads the answer aloud. Photo questions are sent as an image URL to the model.

Public prices and founding-seat count are live queries, not hardcoded in the homepage component.

---

## 10. Features that are only a demonstration

| Screen claim | Reality |
|---|---|
| Three Android apps | One website. Bottom nav is CSS, not an APK |
| Parent / student “app” for a real second person | Invite sets a role and **does not set** `guardian_user_id` or `linked_user_id`. An invited parent sees no child. An invited student cannot pass `canActAsLearner` |
| Fee “payment” | A text field. Parent or office can mark paid. No UPI, no receipt from a bank |
| Notifications | Homework and notices insert a row for the **author**, not for students or parents. The notify checkboxes are saved and never read. No SMS, email, or push |
| Backup | Platform safety screen says offsite backup is not configured. CSV is a browser download of names the office already sees |
| Certificates | Generated paragraph. UI says it is not valid until a principal signs the printout. `window.print()` only |
| GPS buses, barcode library, payroll tax, government attestation | Not implemented. DEVELOPMENT_STATUS.md already says this |
| Full board syllabus | 16 original notes. Most chapters have **no** practice questions, so quiz submit returns “no practice set yet” |
| Teacher limited to assigned classes | Data column exists. UI class picker lists every class that has a student |

Operations buttons that **do** write, but with **fixed text** (still a demo of the form, not of a proper editor): “Village route”, room `A1`, expense ₹500 “Cash book”, leave reason defaulting to “Personal”, staff always saved as Teacher / General / all classes. `salary.add`, `inventory.adjust`, `document.add`, `event.add`, and `timetable.add` have server handlers. The school UI does not expose a real form for salary create, stock adjust, documents, or events (sample rows come from the seed).

---

## 11. Sample or hardcoded data

- **Database seed (shared):** two boards, five plans with rupee prices, 16 lessons, 8 questions, 2 scholarship blurbs, 5 career notes. Inserted by migration `on conflict do nothing`.
- **Sample campus** only for the first platform admin: “Kalyan Vidya Mandir”, Dausa, five named students, three staff, two homework items, two fee rows (one paid `R-SAMPLE-5`), one exam score, one notice, one event, three books, one bus route, chalk stock, one expense, one pending leave, one draft salary, a two-period timetable, two planner tasks. Flagged `sample = true`. Can be deleted with sample clear.
- **UI defaults** (not saved until the button is pressed): January fee ₹500, class “10”, “Chapter test”, “Village route”, room A1.
- **AI** is not mocked. Missing `XAI_API_KEY` returns “AI teacher is not available in this environment yet.”
- Scholarship dates in the seed are a written note that 31 October 2026 has passed. They are not a live scrape of the portal.

---

## 12. Incomplete features (needed for the product you described)

1. No link from an invite or a phone number to one learner. This blocks a real Parent app and Student app.
2. Staff rows are not user accounts. A teacher login is a school-wide role, not “Neha Verma”.
3. No edit/delete for homework, notices, routes, books, fees (except pay), or staff.
4. Notifications do not fan out. No device push token table.
5. No payment provider, no fee concessions, no receipt PDF, no due reminders.
6. Exams are a marks grid only. No timetable for an exam, no report card PDF, no grade rules.
7. Curriculum is a sample, not Play–12 coverage.
8. AI has no retrieval of the student’s own lesson, no parent visibility controls, no audit of the model prompt beyond stored chat text.
9. Trial end date is stored and **never enforced** (expired trials can still write).
10. Founding seat count is a simple `count(*)` with no lock. Two registers at once can both pass.
11. No rate limit on invites, AI, or `perform`.
12. No file storage. Photos are base64 inside Postgres (cap ~160 KB homework, ~1.5 MB AI image).
13. Workspace is one giant payload. It will not scale past a small campus, and it ships salary rows to the browser (see below).
14. No Android project, no Play Console config, no signing keystore.

---

## 13. Security vulnerabilities and missing protections

Ordered by how much they matter before real student data is entered.

1. **Role leak inside a school (high).** Any membership (student, parent, or teacher) receives that school’s `staff`, `salary_slips`, `expenses`, `leave_requests`, `inventory_items`, `documents`, `library_books`, `bus_routes`, `hostel_rooms`, all-class `homework`, `notices`, `assessments`, and `teacher_materials` in `getWorkspace`. Learner names are filtered; payroll is not. Fix: split the payload by role before this is used with real families.

2. **Invites are bearer tokens with no expiry and no single use (high).** 8 hex characters, reusable (`on conflict do nothing` leaves the code). No throttle. A leaked or guessed code joins that role forever. Accept does not attach the user to a student, so the join is both too strong (whole-school read of ops data) and too weak (no child link).

3. **First account is super admin (high on a fresh database).** `ensureProfile` promotes the first profile and seeds a campus. On a published empty database, whoever signs in first owns plan prices and the cross-school directory.

4. **Message role is client-supplied (medium).** `message.send` stores `action.fromRole` after checking only that the string is a known role. A student membership can store `fromRole: "school"`. The UI sends `"parent"` but the server does not force it.

5. **Quiz and planner do not check the learner link (medium).** `quiz.submit` and `planner.add` allow any study-role user to target any learner id in the school. Quiz rows are stored under the caller’s user id, so this is integrity more than a grade leak, but it is the wrong check.

6. **Owner can act as every role (medium, by design of the demo).** A principal login can open every child’s lessons, AI chat, and fees. Fine for a walkthrough. Wrong for a shared office login.

7. **Receipts are not payments (medium, product honesty).** `fee.pay` sets `paid` with no gateway confirmation. A parent can clear a debt in the database.

8. **Homework photos and the full workspace sit in `localStorage` (medium).** Any script that runs on the origin can read guardian names, phones, and image data URLs. There is no app CSP beyond the host page. Photos are rendered with `<img src={attachmentData}>` after a `data:image/` check, which blocks `javascript:` URLs but keeps images in the HTML payload.

9. **No row-level security (medium).** A single missed `school_id` filter in a future query exposes another campus. Isolation is only in application code.

10. **Platform admin audit feed (low/medium).** Last 40 audit details from every school, which can include student names (`learner.admit` logs the name).

11. **AI images and prompts go to xAI (expected, must be disclosed).** Guardian phone numbers are not in the prompt. Class label and stream are. Daily cap is per user, not per school, and is checked without a transaction lock (a burst can exceed 20).

12. **Trial and plan price are not a billing control.** Changing `price_inr` does not charge anyone. Student cap is the only hard limit.

13. **No rate limiting, no audit of failed auth, no 2FA, no email verification of the school phone.**

SQL in `rowsFor` interpolates table names, but every caller passes a fixed string, not user input. Values in tagged templates are parameterized. This is not an open SQL injection today.

---

## 14. Can it be deployed?

**As a website, yes**, through this workspace’s publish path, provided the host injects `DATABASE_URL` and the Better Auth broker secrets. `npm run build` applies migrations to that database.

**As a production school system, not yet.**

- Preview uses PGLite. Publishing without `DATABASE_URL` must not be treated as durable (the host is expected to inject it; an empty URL falls back to PGLite, which does not survive on Vercel the way a phone user would expect).
- The first production sign-in becomes super admin.
- Invited families are not linked.
- Payroll is readable by any member.
- There is no payment, SMS, or push provider.
- Photos in Postgres will bloat the database.
- Offsite backup is explicitly not configured.

`@tanstack/react-start` in this workspace is **1.170.1**, which is not below the 1.168.60 deploy block.

---

## 15. Can an Android APK be generated from this codebase?

**No.**

Checked: no `android/` directory, no `capacitor.config`, no Gradle files, no React Native / Expo project. Dependencies do not include Capacitor or Cordova.

What you have instead:

- A mobile **browser** layout.
- A host PWA install path (Add to Home screen / the platform install tutorial). That is a website shortcut, not a Play Store APK, and it still needs the site to be published on the internet.

A later APK would be a **wrapper** (Trusted Web Activity or Capacitor) around the **published** site, plus a Play Console account, a signing key, and a build machine with the Android SDK. This environment cannot compile that APK (no Android SDK, package installs that need native compilers are constrained). Building it on a phone alone is not realistic; a cloud build or a desktop is required when that phase starts. Do not block the school product on an APK. The same roles should be finished in the phone browser first.

---

## Prioritized plan (do not start until you confirm)

Work stays inside this project. No second backend. No rewrite of working owner flows.

### Phase 0 — Stop the data leaks (do this before real students)

- Workspace payload by role: students/parents never receive salary, expenses, leave, inventory, documents, or other families.
- Teachers receive only assigned classes once staff is linked to their user; until then, keep teacher data but still hide salary from teacher role.
- Invite: single-use, expiry, longer code, rate limit.
- Force `fromRole` from the server role, not the client.
- `canActAsLearner` on quiz and planner.
- Stop auto-promoting every fresh database’s first user, or gate it behind an explicit bootstrap secret. Keep the current sample campus behaviour only for a deliberate demo flag.

### Phase 1 — Real people, still one website

- Link invite or a “claim” step to one learner: set `linked_user_id` / `guardian_user_id`.
- School screen: pick the child when creating a parent or student invite.
- Staff: optional “this login is this teacher”.
- Then the Student, Parent, and Teacher desks become real second accounts. They stay the same screens. This is the “Android app” experience on a phone browser until an APK exists.

### Phase 2 — School admin panel completeness

- Editable forms instead of hardcoded ops buttons.
- Fan-out in-app notifications to the right users, honouring the notify flags.
- Enforce trial end and student cap with a clear screen.
- Exam report for one child (print), not only a marks grid.
- CSV already exists; add attendance and fee CSV.

### Phase 3 — Fees, attendance, exams, notifications (honest scope)

- Fees stay “record a receipt” until you name a payment partner. Do not pretend UPI works.
- Attendance already works; add a month view and a parent alert row.
- Notifications: in-app first. SMS/push only after a provider is chosen (cannot be faked).

### Phase 4 — AI personal teacher

- Already calls xAI when the key exists. Next: include the open lesson text, keep the safety stop, store a school-level on/off, and do not send guardian phone numbers (already true).
- Show the same thread on the student desk only, not to other students.

### Phase 5 — Super admin

- Directory already hides student lists. Add: disable a campus, transfer ownership, read-only health. Do not add a button that opens another school’s children.

### Phase 6 — APK

- Only after the site is published and Phase 0–1 are in place.
- Wrapper around that URL. Not a third copy of the business logic.

---

## Suggested first build, when you say so

**Phase 0 + the parent/student link in Phase 1**, in small edits to `api.ts`, `domain.ts`, and the People invite card. No new visual system. After that, a second phone can sign in, enter a code, and see only that child.

I will not start that until you reply to start Phase 0.
