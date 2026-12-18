# Family Doctor-Visit App: Build Plan (no AI for now)

**Idea:** The wife prepares the visit, the dad carries it to the doctor, notes and records get saved, and the whole family can find everything later.
**Hosting:** Vercel (Next.js) + Neon Postgres + private Vercel Blob storage for photos, PDFs and audio.
**App type:** PWA (an installable web app) so it works on phones and can use the camera, the mic and notifications.

---

## 1. Accounts & family
- Sign up and sign in, with optional two-factor.
- Family group: invite your spouse or others with the roles Owner and Member.
- Member profiles (kids, parents): name, date of birth, blood group, allergies, conditions, current medicines, usual doctors.

## 2. Before the visit (the core problem)
- The wife creates a visit: who, which doctor or clinic, date and time, reason.
- **Checklist**: questions to ask, things to tell the doctor, things to bring.
- The dad opens it at the clinic and ticks items off. The wife sees the ticks.
- Reminder before the visit.

## 3. During the visit (scribe-like, no AI)
- **Record** the conversation, with a consent checkbox.
- **Upload** an audio file or an old recording.
- **Typed visit note** with simple sections: doctor said / diagnosis / medicines (name, dose, times, days) / tests / follow-up date / warnings.
- Photograph the prescription right there.
- Optional: the browser's built-in dictation (free, no AI key).

## 4. After the visit
- A visit summary is shared with the family right away.
- Medicines entered in the note become a medicine schedule.
- The follow-up date becomes a reminder.
- Export to PDF or Word, or share a link (or send it to WhatsApp).

## 5. Records vault
- Scan or upload: prescriptions, lab reports, bills, X-ray and MRI reports, discharge papers, vaccination cards.
- Upload audio and old records.
- Tag each file: member, type, date, doctor, hospital, keywords.
- **Search** by keyword and filter by member, type, date or doctor (Postgres full-text search on the tags and notes).
- A timeline for each member showing all visits, files and medicines.

## 6. Medicines & health tracking
- Medicine list for each member, dose times, "Mark as taken", missed-dose alert to the family.
- Refill reminder.
- Kids' vaccination schedule and growth log (height and weight).

## 7. Sharing, safety, data
- Read-only share link for a doctor, with an expiry date.
- Emergency card: allergies, blood group, medicines and contacts, with a QR code.
- Audit log of who viewed or changed what.
- Download all my data; delete my account.
- All files are private and encrypted, and only family members can see them.

---

## What to copy from `D:\CodAgentic\medical scribe sohail\medical-scribe-v2`

Same stack: Next.js 16, Drizzle, Neon, better-auth, Vercel Blob, jsPDF, docx. Vercel deployment already works there.

| Need | Copy from v2 | Change |
|---|---|---|
| Sign-in, sessions, 2FA, idle sign-out | `lib/server/auth.ts`, `app/api/auth`, `components/account`, `components/app/SessionGuard.tsx` | Allow self sign-up |
| Database + deploy | `lib/server/db`, `drizzle/`, `scripts/local.ts`, `scripts/vercel-setup.ts`, `vercel.json` | New schema (family, member, visit, checklist, document, medicine, dose) |
| Family members | `data/patients.ts`, `PatientSearch`, `AddPatientDialog`, `PatientView` (timeline) | Patient becomes Member, clinic becomes Family |
| Family invites | `data/team.ts`, `TeamView` | Doctors become family members |
| Visits | `data/visits.ts`, `NewVisitView`, `VisitView`, `VisitRow` | Add the checklist |
| Record / upload audio | `RecordingScreen`, `MicPicker`, `UploadScreen`, `capture/CaptureProvider`, `api/blob-upload`, `audio-type.ts` | **Keep the audio** (v2 deletes it after 1 day); also accept images and PDFs |
| Note editing + autosave | `SoapSectionCard`, `lib/client/note-saver.ts` | Family sections instead of SOAP |
| PDF / Word export | `lib/export-note.ts` | New layout |
| Search + filters | `api/notes/search`, `NotesView` | Search documents too |
| Audit + export all | `data/audit.ts`, `AuditView`, `data/export.ts` | None |

**Leave out:** `openai.ts`, `gemini.ts`, `claude.ts`, `note-prompt.ts`, `transcribe`, ICD codes, signing, addenda and void (these are for clinics).

---

## Vercel notes
- Uploads over 4.5 MB must go from the browser straight to Blob (v2 already does this).
- Medicine reminders at exact times need Vercel **Pro** cron, or an external scheduler, because Hobby cron runs once a day.
- Phone notifications use web push. On iPhone this works only after the app is added to the Home Screen.

---

## Phases
1. **MVP:** accounts and family, member profiles, visit and checklist, visit note, record or upload audio, photos and documents, search, PDF.
2. **Care:** medicines and reminders, follow-ups, vaccinations, emergency card, doctor share link.
3. **AI (decide later):** audio to text, auto summary, read text from photos (OCR), smart search.
