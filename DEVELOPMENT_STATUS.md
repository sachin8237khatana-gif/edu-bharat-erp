# Edu Bharat — development status

Web platform for students, parents, teachers, school offices and the platform team. Launch framing: Dausa district, Rajasthan, then other states.

## Phase 0 (security)

- A student or parent workspace does not receive salary slips, expenses, leave, stock, library, routes, hostel, or office documents. A parent or student membership also cannot see other families or other classes' homework.
- A teacher workspace does not receive salary or the other office tables.
- A parent workspace only receives the child whose `guardian_user_id` is that login. A student workspace only receives the child whose `linked_user_id` is that login. Homework, quizzes, and planner writes use that same student link. The school desk still sees every child.
- A parent or student invite must name one child. Accepting it sets that one link and does not replace a child who is already linked to someone else. The code expires in 7 days and works once.
- Production Postgres uses the Neon serverless driver on port 443 (pooled HTTPS for queries and sign-in, a websocket only for migrations and transactions). Do not put `DATABASE_URL` in the repo. Set it in the host's environment, using the Neon pooled connection string.
- Invite codes are 20 characters, expire after 7 days, work once, and are not written into the audit log.
- Message sender is the server role. Quiz and planner writes require the same student link as homework.
- On a hosted database the first signup is a normal school account, not a platform admin. The preview still gives the first account the sample campus.
- The published site signs in with email and password. Google and X still need the auth broker, so those buttons stay on the sandbox only. There is no verification email.
- A trial campus can add records through `trial_ends_on`, then new writes pause. Founding and active campuses stay open. The header shows the trial date.
- The public page does not say "Dausa first". A visitor can request a school, but that request does not open a campus. The platform owner approves it at `/super-admin`, issues an Organization ID such as `EB-482931`, and can show or hide the school on the public page.
- Sign-in starts with that Organization ID, then a role. The server checks the school is live and that the account really has that role. Parents and students use the registered mobile plus the one-time invite. WhatsApp OTP is not connected. Teachers get a Teacher ID and a temporary password from the office, then must set their own password.
- The platform owner is not the first signup. Set `SUPER_ADMIN_EMAIL` on the host, then create that account from `/super-admin`. A random visitor cannot self-create a live school.

## School office tools in this build

- Register scanner: a staff photo of an admission form or register page is sent to the server vision model. Names stay in an editable table until the school desk confirms them. The scan is logged. If the model cannot read a row, nothing is invented.
- CSV import for students, staff, fees, and marks, with column matching and a skipped-row report. Excel files should be saved as CSV first. There is no separate `.xlsx` reader.
- CSV export for students, fee defaulters, attendance, and marks. Print or save PDF uses the browser print dialog. That is not a generated Hindi PDF file.
- Backup JSON of students, attendance, and fee rows. Restore adds rows and does not delete what is already there. Paper files are not inside the backup.
- Printouts: report card, fee receipt, and QR student cards with a photo. The UPI QR is the school's own `upi://` link. Edu Bharat does not collect the money.
- Fast attendance: mark a whole class present, or scan a card QR. The code is signed for that school.
- Staff can open a one-parent link (`wa.me` and the phone's message app). Automatic WhatsApp is described at the end of this file.
- Student papers: checklist, camera or file upload, JPG/PNG/PDF up to 1.2 MB, photos reduced on the phone, private database storage (not a public file link), verify or reject, masked Aadhaar-like numbers, download folder as a zip, access log. A file saved while offline is uploaded when the network returns.
- A parent or student invite can name one child. Accepting that code links the account to that child. Papers and the family desk only open a linked child. The campus owner can still open every child.
- Platform desk, AI setup: providers, model aliases, prompts, usage counts, and suspend or reopen a campus. API keys are encrypted only when the host sets `EDU_BHARAT_KEY_SECRET`. They are never sent back to the browser. School AI calls go through the server gateway, with a daily cap, and try the next provider on a busy or failed response. If no provider is saved, the built-in teacher uses the platform key.

## Control room, principal's desk and small children (December 2026)

- Platform desk, AI control: add, change, test, order or remove an AI company and its key; ask the company which models the key can use; daily limits; one switch for all AI. Calls: change the Fast2SMS and WhatsApp keys. A key saved in the app is used before the one on the host. Keys are encrypted with `EDU_BHARAT_KEY_SECRET`, or with `BETTER_AUTH_SECRET` where that is not set. If the secret used changes, saved keys must be pasted again.
- Platform desk, Schools: board, plan, status, trial date, student cap and nine features per school. Changing the board moves that school's children to the new board's books and lessons. The approval page asks for the board.
- Only the office can mark a fee paid. A parent sends a UPI or bank reference, and the office accepts or refuses it. A receipt has a private link (`/receipt/<token>`), a WhatsApp share, and a direct WhatsApp send that needs a Meta-approved template with six body blanks: school, child, fee, amount, receipt number, link.
- Who is absent most: ranking, days in a row, class and weekday rates. The AI advice gets student codes, never names, and the ranking itself does not need AI.
- An approved leave note stops the absence call and SMS for those days.
- Live classes use the teacher's own Meet, Zoom or YouTube link, or a public meet.jit.si room, where the teacher signs in first. The app does not carry the video itself.
- Government data makes a UDISE+ student file and a class and category count. The app does not log in to UDISE+ or Shala Darpan. An Aadhaar number is not asked for or stored.
- New session moves every class up in one step and can be taken back for 7 days. Class 12 stays for its transfer certificates.
- Little learners (Nursery to class 1) speaks with the phone's own voice. A phone without a Hindi voice shows how to add one.
- The class-wise book list holds names only. NCERT's notice does not let another website or app host its textbooks, and asks for written permission to link, so no NCERT PDF is in this app and the link button is off until the platform owner turns it on.
- Photos in `public/photos` are from Unsplash under its free licence: T921iC2fkJk, CoVhe91yY0E, Rd01U0tPmQI, asviIGR3CPE. They show no child.

## Office desks and logins

- A family's first login needs the school's code, the registered mobile and a password they choose. After that the mobile and password are enough on any phone. A new code sets a new password and signs old phones out. Before this, a used code locked a family out for good. Someone who signed in with only a code has that code as their password.
- People, Login codes: slips for a whole class (30 days) or one child (7 days). Two students on one mobile get separate logins with different passwords.
- A school can reset only logins made for that school. The platform owner can reset a school office. A signed-in phone may keep an old session for up to 5 minutes after a reset.
- Staff and salary: classes, mobile, joining date and pay for each person, daily attendance, leave, a monthly slip with an editable cut, and closing the login of someone who left. Marking pay writes one Salary line in the cash book. No money is sent and PF, ESI and TDS are not worked out.
- A teacher receives only the classes the office picked, in the workspace and on every write.
- Messages between a family and the school, timetable by day with a check that one teacher is not in two classes, and marks for a whole class on one screen.
- Fees: a part payment gets its own receipt and the rest stays due. A concession lowers the fee and is kept with its reason.
- Operations: library loans by student, spending, stock moves, hostel beds, visitors, transport.
- Reports: month register, money between two dates, class strength; each prints and downloads as CSV.
- Backup holds 38 registers, fetched in parts. Restore brings back students, attendance and fees; it matches a child by class, section, roll number and name.

## Studio and the first page

- The first page is a drawing of the whole school, in Hindi and English. Tapping a room, the bus or the home opens the app's real screen for that work. The pictures are in `public/home/<place>-<en|hi>.webp`, taken from a sample school with made-up names. No attendance is shown there.
- `src/components/edu/art.tsx` holds every drawing (people, bus, home, school, desk scenes). A desk shows its scene until the school adds its own front photo.
- `hueOf()` in `nav.ts` gives each section one colour, used in the menu, the home shortcuts and beside the page title.
- Sign-in, the school request and the admission form are in Hindi and English. The phone remembers the last Organization ID.
- OMR sheets: up to 60 questions with A to D, two sheets on an A4 page, each with the child's name and a printed code. The phone reads them by camera or from photos, on the phone itself; the photo is not uploaded. A row with two marks is flagged for a person to check. Print at 100% size. Tested with generated photos (tilted, dim, sideways) and a recorded camera picture, not yet with real paper.
- Whiteboard: pen, highlighter, shapes, text, eraser, undo, five papers, up to 40 pages, PNG. A board is private until the teacher shares it. A live board reaches the class by asking the server every 3 seconds.
- Slides: five kinds of slide, photos, full screen, print to PDF, and a first draft by AI when a key is set.
- School website at `/school/<six digits>`: only what the office wrote, photos it picked after confirming permission, and, if chosen, notices meant for everyone. It opens after the school is live and closes when taken down.
- Posters are drawn on the phone and are not uploaded or stored.

## Textbooks and the daily bill

- A book PDF (up to 100 MB) goes from the browser straight to a private Vercel Blob store. Postgres keeps its path, size, and page count. Set `BLOB_READ_WRITE_TOKEN` on the host, from a Blob store created as Private. Without it, PDF upload stops with a message and page photos still work.
- A reader never gets the file address. Each slice is checked again for school, class, and board.
- `staff.assigned_classes` is `*` for a new teacher. That means the office has not picked a class, so the teacher cannot add a book. The office picks classes in Books.
- `/api/cron/day-bill` writes one bill notice per school for each finished day in India. Set `CRON_SECRET` on the host. If the job does not run, the notice is written when the school office next opens the app.

## Working from earlier builds

- Public site, sign-in, and role workspaces.
- Sample campus for the first preview account (Kalyan Vidya Mandir). It is not a government enrolment.
- Lessons, homework, planner, scholarships, and the AI teacher with a safety stop.
- Fees as school records, not card charges.
- Library, routes, hostel, inventory, expenses, leave, salary, certificates, and notices.

## Not in this build

- Separate Android or iOS store apps. Use the phone browser. An installable wrapper is later work.
- A live payment, SMS, or email provider.
- A real Hindi PDF generator. Use the browser's print or save PDF.
- Cloud object storage for student papers. They stay in the private database. Only textbook PDFs use Vercel Blob.
- A rupee cost for AI tokens. The usage screen shows the provider's token count only.
- A legal opinion or a DPDP certification.

## How to try it

Open the campus, switch the workspace to School, then use People (scanner and child invites), Data, Papers, Print, Fees, and Records. A parent or student sees Papers only after an invite that names their child. The platform administrator uses AI setup.

## Hindi and English

- Every page has the language button: the app's header, the account panel, and the pages before sign-in. The page changes on the tap and the choice is saved to the login after it. The choice made at sign-in carries into the app.
- Older pages wrap their English in `tr("…")` (`src/components/edu/words.ts`). The Hindi is in `words-hi.ts`, which a phone downloads only for Hindi. Newer pages use `t("English", "हिंदी")`.
- `words.test.ts` fails when a `tr()` line has no Hindi or a blank such as `{0}` is lost.
- Errors from the server are shown in the reader's language by `trLine`. Saved notices and activity use `trNote`, which knows only the app's own lines, so a person's own words are never changed.
- Still in English: phone push messages, and whatever a school typed itself (homework, book names, notices).

## Automatic WhatsApp updates

- One Edu Bharat number sends for every school through Meta's Cloud API. The owner sets it up once under Platform, WhatsApp setup: keys (locked with `EDU_BHARAT_KEY_SECRET`), delivery reports, 8 wordings for Meta's approval, a test, then the switch. Each school switches it on for itself after its parents agree, and picks which updates go.
- Only absence and fees go on WhatsApp: absent (2 minutes after the mark, dropped if the mark is corrected, followed by a correction if it had gone), fee receipt, new fee, and reminders 3 days before, on the day and 7 days after. Notices, homework, marks, leave, live classes and messages stay in the app.
- Any number of schools can join. All share one number, so all share Meta's daily limit. Absence goes first when it is short. Fee reminders are marked done school by school, so a long list carries on in the next run.
- Only approved wordings are used, in the parent's language. Messages go from 7 am to 9 pm India time. A parent stops them by replying STOP or in the app's profile. The sample school never sends.
- The line is the `wa_messages` table. It moves when something happens, when any staff screen is open, and at three daily Vercel crons (`/api/cron/whatsapp/*`, which need `CRON_SECRET`). A number over Meta's daily limit waits. When Meta refuses every message, the line is held for half an hour and the owner sees the reason.
- Only messages Meta accepted are added to the school's bill. One that Meta later reports as failed is taken off.
- Tested against a stand-in for Meta, not with a real account.

## From the first enquiry to the transfer certificate

- Migration `0027` renames the table `learners` to `learners_all` and makes `learners` a view of the children who are here. A child who leaves with a TC keeps the whole record and disappears from every desk.
- The school's front page opens from its Organization ID. A student logs in the first time with register number, class and birth date, then makes a password. A birth date alone never opens a login that already has a password. A forgotten password uses a WhatsApp code to the mobile in the register (template `eb_login_code_v1`, category authentication).
- One admission form for one school. A second school needs the first form taken back.
- Certificates: TC, bonafide, character and fee, numbered, in both languages.
- Scan: old student list, a month of attendance, a result sheet. The AI only reads. A person checks every page before it is saved.
- Subjects belong to a class and can be added or removed. Results are written by subject or by child. Slides can be shown inside a live class. Syllabus, students' questions, a timetable made by rules, fees in parts.

## School in numbers, reports and social media

- `insight.server.ts` counts a day, a month or everything for the office. The most absent child stands on top and opens a full page. "Speak to these families" uses fixed rules in `insight.ts`, not a prediction. The AI gets numbers and codes, never a name.
- Reports are written once for each day and month in `school_reports` by `/api/cron/reports` (needs `CRON_SECRET`) or by any open staff screen after 5 pm. The notice is in the app and by push, never by WhatsApp.
- Social media: each school joins its own Facebook page, Instagram and Telegram channel. Keys are locked and belong to that school only. Facebook and Instagram need the owner's Meta app, Business verification and App Review before schools outside the app's own roles can connect. YouTube, X, LinkedIn and WhatsApp channels are links and the phone's share button.
- Tested against stand-ins for Meta, Telegram and the AI, not with real accounts.
- Not here: online payment gateway, PF and ESI, Tally, fingerprint or RFID attendance, one head office over many branches, a Play Store app.

## The first page

- It says one thing first: one app, and the principal, teachers, parents and students each see their own work in it. Then it follows one job (fee, homework, exam, admission, bus) from hand to hand, lists who does what, names everything in the app, and shows how to start. The code is in `front-story.tsx`, `front-parts.tsx` and `routes/index.tsx`.
- The phone pictures in `public/front` are the app's own screens, taken from the demo school under another name. No drawn dashboard, no sample label, no attendance numbers.
- Nothing on it is invented: prices, the contact numbers, schools' own words and the two photos stay off the page until the platform owner writes them under Platform, First page and calls.
- The list of schools leaves out the demo school and the older sample schools.

## Demo school

- The platform owner makes it at `/super-admin` with one button, in eight steps so that no single request does everything. It has 1,000 made-up children from LKG to 12, 44 staff, about five months of attendance, fees, exams, papers and every other desk filled. New names come each time. "Make it fresh again" and "Take the demo school away" touch only the school whose `is_demo` is true.
- One login, `demo@edubharat.app`, is the principal, a teacher, a parent of three, a student and the driver. A strip on top changes the person, and the server treats the login as that person (`demo-role.ts`). Only the scrypt hash of the shared password is in the code; making the school fresh puts that password back.
- Nothing goes out from it. Calls, SMS, WhatsApp, OTP and social posts are refused, and its phone numbers begin with 5, which no Indian mobile does. Every document says SAMPLE and that it is not real, and the children's faces are drawn.
- When it is opened after some days, the missing attendance is filled and homework, live classes and exam dates move forward.
- Anyone who has the login can change what is in it.

## A school of a thousand

- The first answer of the app holds today's register and open fees, not the whole history. Marks and old attendance are fetched by the desk that shows them. A family's login asks the database only for its own children's rows. With 1,000 children the office's first answer is about 1.2 MB before compression.
- One attendance tap changes one mark and does not load the school again.
- The sums behind the principal's report read the register once. The older form could take minutes on a fresh table.
- A teacher's phone is no longer sent any fee rows, or homework and exams of classes the office did not give them.

## Stable login and speed

- The session is asked again each time a person returns to the tab. Only the first answer may show a waiting page; before, every check for a signed-out person took the login form away with everything typed in it. A failed check is not treated as signed out.
- The school and the kind of person are in the address (`/login?org=482931&as=teacher`), so the phone's back button and a reload land in the right place. The typed ID, mobile, class and the waiting WhatsApp code screen are kept in the tab's session storage for 20 minutes and removed after sign-in. A password or a code is never stored. See `login-draft.ts`.
- `HoldPlace` undoes only a step back that the phone makes within 1.5 seconds of returning to the app. It no longer sends anyone from the first page or the login page to an old desk. The installed app opens on the last screen, or on the desk when this phone is signed in.
- The saved copy of the workspace belongs to one login (`eb-ws-v2`) and is removed on sign out and at every new sign-in. The app opens with it at once and brings it up to date.
- Attendance shows on the tap. `MarkLine` tells the server behind it, one mark at a time for each child; a refused mark goes back to the last saved one.
- Database: statements asked for in the same instant go to Neon in one HTTPS request (`one-trip.ts`). A refused statement does not take the others with it. Reads are tried once more after a broken connection, writes are not. Better Auth uses the same HTTPS way (`neon-dialect.ts`) and opens no websocket.
- `buildWorkspace` asks in two rounds: what belongs to the login, then what belongs to its schools. Salaries, expenses, leave, stock, documents and messages are not read for it any more; the desks that show them ask for them.
- Each desk is a separate file (`later.tsx`). The first file for `/app` went from 770 KB to about 105 KB. The rest is fetched quietly after the first screen, not when the phone is saving data. `useLoad(key, load, name)` shows the last list at once and refreshes it; the memory is kept apart by login, desk, school and child, and is not used where the answer fills a form.
- Pages without personal data are kept at Vercel's edge for 10 minutes (`server/middleware/edge-cache.ts`). Personal data is always asked for from the browser afterwards.
- The build reads the place of the database from the host name in `DATABASE_URL` and puts the Vercel functions in the same city (`db-region.ts`). An unknown host leaves the project's own setting. Platform desk, AI control, "Speed of the app" measures it on the live site.
- Measured with 1,000 children and 60 ms for each trip to a stand-in database, not on the live site: sign in to home 4.0 s before, 0.9 to 1.4 s after; opening the app again 3.2 s before, 1.2 s after; one attendance tap 1.2 s before, at once after.
- The home screen asks the database for the three most absent children. It does not build the full 30-day report. Homework photos stay out of the first answer and open one at a time. A school of more than 400 children is not copied onto the phone. Desks are fetched when they are opened, not all at once after the first screen.
