/** Shared data shapes and the fixed lists the app uses. */

export const RELATIONS = [
  'Son',
  'Daughter',
  'Me',
  'Wife',
  'Husband',
  'Father',
  'Mother',
  'Grandfather',
  'Grandmother',
  'Other',
] as const;
export type Relation = (typeof RELATIONS)[number];

export type ChecklistKind = 'ask' | 'tell' | 'bring';

export const CHECKLIST_KINDS: readonly {
  id: ChecklistKind;
  label: string;
  hint: string;
  placeholder: string;
}[] = [
  {
    id: 'ask',
    label: 'Ask the doctor',
    hint: 'Questions to ask',
    placeholder: 'e.g. Can she go to school tomorrow?',
  },
  {
    id: 'tell',
    label: 'Tell the doctor',
    hint: 'Things the doctor must know',
    placeholder: 'e.g. Fever started Monday night, 38.5 C',
  },
  {
    id: 'bring',
    label: 'Bring along',
    hint: 'Things to take',
    placeholder: 'e.g. Insurance card, last blood test',
  },
];

export const FILE_KINDS = [
  { id: 'prescription', label: 'Prescription' },
  { id: 'lab', label: 'Lab report' },
  { id: 'scan', label: 'X-ray / scan' },
  { id: 'discharge', label: 'Discharge summary' },
  { id: 'bill', label: 'Bill / receipt' },
  { id: 'vaccination', label: 'Vaccination' },
  { id: 'audio', label: 'Audio recording' },
  { id: 'other', label: 'Other' },
] as const;
export type FileKind = (typeof FILE_KINDS)[number]['id'];

export const NOTE_FIELDS = [
  {
    id: 'doctorSaid',
    label: 'What the doctor said',
    placeholder: 'The main points, in your own words',
    rows: 4,
  },
  { id: 'diagnosis', label: 'Diagnosis', placeholder: 'e.g. Viral throat infection', rows: 2 },
  {
    id: 'medicines',
    label: 'Medicines',
    placeholder:
      'Name - dose - how often - how many days\ne.g. Paracetamol syrup - 5 ml - every 6 hours if fever - 3 days',
    rows: 4,
  },
  { id: 'tests', label: 'Tests ordered', placeholder: 'e.g. Blood test (CBC), throat swab', rows: 2 },
  {
    id: 'followUp',
    label: 'Follow-up',
    placeholder: 'e.g. Come back in 1 week if the fever continues',
    rows: 2,
  },
  {
    id: 'warnings',
    label: 'Watch out for',
    placeholder: 'e.g. Go to the emergency room if breathing gets hard',
    rows: 2,
  },
] as const;
export type NoteField = (typeof NOTE_FIELDS)[number]['id'];
export type VisitNotes = Record<NoteField, string>;

export interface Member {
  id: string;
  name: string;
  relation: Relation;
  /** YYYY-MM-DD or '' */
  birthDate: string;
  bloodGroup: string;
  allergies: string;
  conditions: string;
  medicines: string;
  /** Who to call, e.g. "Mum: +966 5x xxx xxxx". */
  emergencyContacts?: string;
  notes: string;
  /** Raised to cancel every emergency-card QR code printed so far. */
  cardVersion?: number;
  /** Colour id from lib/colors.ts (avatar, visits, profile). */
  color?: string;
  /** Profile photo in the private Blob store. */
  photo?: MemberPhoto;
  createdAt: string;
  updatedAt: string;
}

export interface MemberPhoto {
  pathname: string;
  contentType: string;
  size: number;
  updatedAt: string;
}

/** What an avatar needs: enough to draw the photo or the coloured initial. */
export type AvatarPerson = Pick<Member, 'id' | 'name' | 'color' | 'photo'>;

export const photoSrc = (member: AvatarPerson): string | null =>
  member.photo ? `/api/members/${member.id}/photo?v=${encodeURIComponent(member.photo.updatedAt)}` : null;

export interface ChecklistItem {
  id: string;
  kind: ChecklistKind;
  text: string;
  done: boolean;
  /** What the doctor answered (for questions). */
  answer: string;
}

export type VisitStatus = 'planned' | 'done';

export interface Visit {
  id: string;
  memberId: string;
  doctor: string;
  clinic: string;
  /** Local wall-clock time, YYYY-MM-DDTHH:mm (no time zone on purpose). */
  dateTime: string;
  reason: string;
  status: VisitStatus;
  checklist: ChecklistItem[];
  notes: VisitNotes;
  /** YYYY-MM-DD or '' */
  followUpDate: string;
  /** Raised to cancel every share link sent so far. */
  shareVersion?: number;
  createdAt: string;
  updatedAt: string;
}

export interface RecordFile {
  id: string;
  memberId: string;
  visitId: string | null;
  kind: FileKind;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  doctor: string;
  hospital: string;
  tags: string;
  notes: string;
  /** Path inside the private Blob store. */
  pathname: string;
  contentType: string;
  size: number;
  createdAt: string;
}

export const PROBLEM_CATEGORIES = [
  'fever',
  'pain',
  'breathing',
  'stomach',
  'skin',
  'heart',
  'head',
  'injury',
  'allergy',
  'infection',
  'sleep',
  'eye-ear',
  'mental',
  'other',
] as const;
export type ProblemCategory = (typeof PROBLEM_CATEGORIES)[number];
export type Severity = 'low' | 'medium' | 'high';

/** What the AI made of a pasted text. Every field may be empty: nothing is invented. */
export interface OrganizedNote {
  title: string;
  summary: string;
  patient: { name: string; age: string; gender: string; contact: string; visitDate: string; doctor: string; place: string };
  problems: { title: string; detail: string; category: ProblemCategory; severity: Severity }[];
  medicines: { name: string; dose: string; instructions: string }[];
  notes: { heading: string; text: string }[];
  actionItems: { text: string; due: string; done: boolean }[];
  questions: string[];
}

/** A pasted text and its organized version. */
export interface SmartNote {
  id: string;
  /** The family member it belongs to, if the person chose one. */
  memberId: string | null;
  sourceText: string;
  result: OrganizedNote;
  createdAt: string;
}

export interface FamilyData {
  version: 1;
  members: Member[];
  visits: Visit[];
  files: RecordFile[];
  smartNotes: SmartNote[];
}

export const emptyNotes = (): VisitNotes => ({
  doctorSaid: '',
  diagnosis: '',
  medicines: '',
  tests: '',
  followUp: '',
  warnings: '',
});
