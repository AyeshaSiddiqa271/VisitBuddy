# VisitBuddy

Helps a family manage visits to the doctor. Mum writes the checklist, Dad ticks it off at the clinic, and every note, paper and recording ends up in one searchable place.

**Live:** https://visitbuddy.vercel.app (Vercel project `cod-agentic/visitbuddy`). Opens with the family access code (`ACCESS_CODE`).

## What it does

| Screen | What you do there |
|---|---|
| Landing page (`/welcome`) | Public page for new visitors: the problem, how it works, the benefits, with light medical animations. Opening the site without the code lands here |
| Home | Greeting, the next visit in a big card (day, checklist progress, allergy warning), quick actions, the family with photos, recent visits and papers |
| Side panel | Computers: a fixed panel with the main links and the family. Phones: the same panel slides in from the menu button; bottom tabs stay |
| Family member | Profile photo (tap the camera to add or change), a colour per person, blood group and allergy chips. Tabs: Overview, Visits, Papers, Emergency card |
| Emergency card | A one-page card with blood group, allergies and contacts, plus a QR code. Print it or send it on WhatsApp. Anyone who scans it sees only the card |
| New visit | Who, doctor, clinic, time, reason + checklist (Ask / Tell / Bring) |
| Visit | Tick the checklist, write the doctor's answers, record the doctor, scan papers with the camera, type notes (diagnosis, medicines, tests, follow-up), mark done, PDF, share |
| Share a visit | Sends a short summary and a read-only link on WhatsApp (a `wa.me` link, no WhatsApp API). The link works for 1, 7 or 30 days. "Stop sharing" cancels every link to that visit |
| Upload | Save old or new papers (photo, PDF, audio) with type, date, doctor, keywords. "Scan with camera" opens the camera in the app: one photo per page; several pages are saved as one PDF |
| Records | Keyword search over visits and papers, filter by person and type. The pencil on any paper edits its details |

- AI is optional and only runs on what a person pastes or asks (see "Access codes, admin and AI" below). Without an `OPENAI_API_KEY` the app works exactly as before and the AI screens say so.
- Look: cream background, teal for actions, coral for highlights. Each person gets their own colour (picked automatically, changeable in Edit), used on their photo circle, profile and visits.
- Profile photos are cropped to a square and shrunk to 512 px in the browser before upload (about 50-100 KB). They show on the printed emergency card, never on the public QR page.
- Every change saves on its own. Two phones can edit the same visit at once without overwriting each other.
- Open pages re-read the data every 20 seconds.

## How it is built

- Next.js 16 (App Router) on Vercel, Tailwind 4, lucide icons, jsPDF for the visit PDF.
- **Storage: one private Vercel Blob store** (`visitbuddy-files`):
  - `data/<environment>/family.json`: every member, visit and file record. Writes are read-modify-write with the ETag (`lib/server/store.ts`).
  - `uploads/<uuid>/<name>`: photos, PDFs and audio. The browser uploads straight to Blob (`/api/upload` issues the token). Files open through `/api/files/<id>`, which redirects to a 15-minute signed link.
  - `local`, `preview` and `production` each keep their own data document.
- Access-code login adapted from `medical-scribe-app`: signed httpOnly cookie, 30 days. It is checked in `proxy.ts`, in every API route and in the page layout.
- **Profile photos** live in the same Blob store (`uploads/<uuid>/photo.jpg`) and open through `/api/members/<id>/photo`. Replacing or removing a photo, or removing the person, deletes the old file. A stored file is never shared between a photo and a paper.
- **Share links** (`lib/server/links.ts`, `lib/server/sharing.ts`) are signed with a key made from `AUTH_SECRET`. They hold the visit or member id, an expiry and a version number, and are stored nowhere. Bumping the version ("Stop sharing", "New QR code") cancels old links. Public pages: `/s/<token>` (visit) and `/e/<token>` (emergency card). They need no code and show nothing else. `/welcome` is open too; without the code, `/` sends visitors there and every other page to `/login`.

## Environment variables

| Name | What |
|---|---|
| `ACCESS_CODE` | The family code, 12+ characters (case-insensitive) |
| `AUTH_SECRET` | Random, 32+ characters. Changing it signs everyone out |
| `BLOB_READ_WRITE_TOKEN` | Added by Vercel when the Blob store is connected |

## Run locally

```bash
npm install
vercel env pull .env.local   # Blob token; then add ACCESS_CODE and AUTH_SECRET
npm run dev                  # http://localhost:3300
```

Local data goes to `data/local/` in the same Blob store, away from production.

## Tests

```bash
npm test                                             # 105 unit + API tests, in-memory store, no network (~6 s)
npm run test:e2e                                     # 22-step browser run against http://localhost:3300
npm run test:e2e -- https://visitbuddy.vercel.app    # same, against the live site
npm run test:e2e:multi                               # access codes, admin panel, privacy between people, AI screens (16 steps with E2E_AI=1)
```

- **`npm test`** covers login and sessions, every family/visit/file rule, search, date formats, the API routes, share links (forged, expired, stopped), the emergency card QR reset, member colours, profile photos (set, replace, remove, wrong type, too big, shared files), the access gate (landing page vs login), and two phones saving at the same moment.
- **`test:e2e:multi`** signs in as the administrator, creates a code, signs in as that person on a phone, checks they cannot use the admin panel or see each other's data, organizes a note, ticks a to-do, listens, chats, checks the admin panel shows counts but no content, switches the code off (the person is locked out), on again, and deletes it.
- **`test:e2e`** drives the installed Edge or Chrome with a fake microphone and camera. It opens the landing page without the code, signs in as the administrator, adds a person and a profile photo, checks the side menu, plans a visit, ticks, answers and types notes, uploads a photo, records audio, scans two pages into one PDF, edits a paper, checks a second phone sees it all, shares the visit and opens the link without the code, stops sharing, downloads the PDF, searches, opens and resets the emergency card, and marks the visit done. Then it deletes everything it created.

## Deploy

```bash
vercel deploy --prod
```

## Access codes, admin and AI

**Sign in**
- Maurice (the administrator) signs in with the username (`ADMIN_USERNAME`, default `maurice`) and the master `ACCESS_CODE`. On the login page: "Administrator? Sign in with your username". The master code alone does not open anything.
- Everybody else types an access code Maurice made, such as `VB-7K2M-Q9XD-4HTA` (case, dashes and spaces do not matter).

**Privacy between people**
- Each code has its own workspace (`data/<env>/workspaces/<id>/family.json`). The workspace comes from the signed session cookie, never from the request, so a person cannot reach anyone else's records. Share links and emergency-card QR codes name their workspace inside the signed link.
- The admin panel shows counts and times only (people, visits, papers and notes saved, last active, a generic "last did", AI use). It never reads anyone's content.
- Switching a code off, or deleting it, locks that person out within about 5 seconds, including their share links. Deleting also removes their records and files.
- Codes are stored hashed (to find them) and encrypted (so Maurice can copy them again). Both keys come from `AUTH_SECRET`.

**Admin panel** (`/admin`, administrator only): create a code (name, optional end date), copy the code or an invite message, switch off or on, delete; usage tiles (codes, active now / 24 h / 7 days, AI requests today).

**AI** (OpenAI; set `OPENAI_API_KEY` on the server to switch it on)
- *Smart notes* (`/smart`): paste any text (up to 60,000 characters); the AI returns a structured record: patient, problems (with an icon and severity), medicines, notes, to-dos, open questions. Nothing is invented: unknown fields stay empty.
- *Ask* (`/ask`, and a chat on each smart note): questions answered only from that person's own records.
- *Listen*: a summary read aloud with OpenAI's voice, or the phone's built-in voice when AI is off or fails.
- Only the pasted text or question (and, for chat, that person's own records) is sent to OpenAI. Nothing is logged except status codes. Each code has a daily AI limit (`AI_DAILY_LIMIT`, default 60) so one person cannot run up the bill.
- Optional settings: `OPENAI_MODEL` (default `gpt-4o-mini`), `OPENAI_TTS_MODEL` (`gpt-4o-mini-tts`), `OPENAI_TTS_VOICE` (`alloy`), `OPENAI_BASE_URL`.

**Testing the AI without a key:** `node scripts/mock-openai.mjs`, then start the app with `OPENAI_API_KEY=sk-mock OPENAI_BASE_URL=http://localhost:3999/v1 npm start` and run `E2E_AI=1 npm run test:e2e:multi`.

## Limits and next steps

- **A code is a household, not a person:** everyone who has the same code sees the same family. Make one code per family.
- **One JSON document** is fine for one family's data. For many families, move to Postgres (Neon). Only `lib/server/store.ts` and `lib/server/family.ts` change.
- **Recordings are lost if the tab closes** before "Stop and save" finishes uploading. If the upload fails, the app offers Retry and Download.
- **The PDF covers Latin text only.** Urdu or Arabic text shows as "?".
- **A shared link can be forwarded.** Anyone holding it sees that visit until it expires or you tap "Stop sharing".
- **Next:** medicine reminders, follow-up reminders, vaccinations, AI transcription of recordings, OCR of scanned papers.
