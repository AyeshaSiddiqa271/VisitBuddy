import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeOrganized, buildContext } from '@/lib/server/ai';
import { createAccessCode } from '@/lib/server/access';
import { createMember } from '@/lib/server/family';
import { chat, createSmartNote, deleteSmartNote, speech, updateSmartNote } from '@/lib/server/smart';
import { readData, runInWorkspace } from '@/lib/server/store';
import { useMemoryStore } from './helpers/memory-store';

let store: ReturnType<typeof useMemoryStore>;
const realFetch = globalThis.fetch;
const calls: { url: string; body: any }[] = [];

const ORGANIZED = {
  title: 'Ali - throat infection',
  summary: 'Ali has a sore throat and fever.',
  patient: { name: 'Ali', age: '7', gender: 'male', contact: '', visitDate: '5 Dec', doctor: 'Dr Sara', place: 'City Clinic' },
  problems: [
    { title: 'Fever', detail: '38.5 since Monday', category: 'fever', severity: 'medium' },
    { title: 'Sore throat', detail: '', category: 'nonsense', severity: 'weird' },
  ],
  medicines: [{ name: 'Paracetamol', dose: '5 ml', instructions: 'every 6 hours, 3 days' }],
  notes: [{ heading: 'Doctor said', text: 'Rest and fluids.' }],
  actionItems: [{ text: 'Come back Sunday if fever stays', due: 'Sunday' }],
  questions: ['Can he go to school?'],
};

function fakeOpenAI(overrides: { organize?: unknown; status?: number } = {}) {
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    calls.push({ url: String(url), body });
    if (overrides.status) return new Response('{}', { status: overrides.status });
    if (String(url).endsWith('/audio/speech')) return new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'audio/mpeg' } });
    const content = body.response_format ? JSON.stringify(overrides.organize ?? ORGANIZED) : 'Ali had a fever on Monday.';
    return Response.json({ choices: [{ message: { content } }] });
  }) as typeof fetch;
}

before(() => {
  process.env.AUTH_SECRET = 's'.repeat(40);
});
after(() => {
  delete process.env.AUTH_SECRET;
  globalThis.fetch = realFetch;
});
beforeEach(() => {
  store = useMemoryStore();
  calls.length = 0;
  process.env.OPENAI_API_KEY = 'sk-test';
  fakeOpenAI();
});
afterEach(() => {
  store.reset();
  delete process.env.OPENAI_API_KEY;
  globalThis.fetch = realFetch;
});

const longText = 'Ali had fever since Monday 38.5, sore throat. Dr Sara said rest. Paracetamol 5ml every 6 hours.';

describe('smart notes', () => {
  it('organizes pasted text and saves it, cleaning odd AI values', async () => {
    const note = await createSmartNote({ text: longText });
    assert.equal(note.result.title, 'Ali - throat infection');
    assert.equal(note.result.problems[1].category, 'other', 'unknown category falls back');
    assert.equal(note.result.problems[1].severity, 'medium', 'unknown severity falls back');
    assert.equal(note.result.actionItems[0].done, false);
    assert.equal((await readData()).smartNotes.length, 1);
    const sent = calls[0].body;
    assert.equal(sent.response_format.json_schema.strict, true);
    assert.match(sent.messages[1].content, /fever since Monday/);
  });

  it('sends the key, and never the access code or anyone else\'s data', async () => {
    const other = await createAccessCode({ label: 'Other' });
    await runInWorkspace(other.id, () => createMember({ name: 'Secret Stranger' }));
    await createSmartNote({ text: longText });
    const everything = JSON.stringify(calls.map((c) => c.body));
    assert.ok(!everything.includes('Secret Stranger'));
    assert.ok(!everything.includes(other.code));
  });

  it('refuses very short or very long text, and unknown people', async () => {
    await assert.rejects(createSmartNote({ text: 'hi' }), /at least a sentence/);
    await assert.rejects(createSmartNote({ text: 'x'.repeat(60_001) }), /too long/);
    await assert.rejects(createSmartNote({ text: longText, memberId: 'nobody' }), /not found/);
    assert.equal(calls.length, 0, 'nothing is sent to the AI for rejected input');
  });

  it('says plainly when the AI is not switched on', async () => {
    delete process.env.OPENAI_API_KEY;
    await assert.rejects(createSmartNote({ text: longText }), /not switched on/);
  });

  it('turns AI failures into readable messages', async () => {
    fakeOpenAI({ status: 401 });
    await assert.rejects(createSmartNote({ text: longText }), /key on the server was not accepted/);
    fakeOpenAI({ status: 429 });
    await assert.rejects(createSmartNote({ text: longText }), /busy or out of credit/);
    fakeOpenAI({ status: 500 });
    await assert.rejects(createSmartNote({ text: longText }), /had a problem/);
  });

  it('ticks to-dos, links a person, and deletes', async () => {
    const ali = await createMember({ name: 'Ali' });
    const note = await createSmartNote({ text: longText });
    const ticked = await updateSmartNote(note.id, { actionIndex: 0, done: true });
    assert.equal(ticked.result.actionItems[0].done, true);
    assert.equal((await updateSmartNote(note.id, { memberId: ali.id })).memberId, ali.id);
    await assert.rejects(updateSmartNote(note.id, { memberId: 'nobody' }), /not found/);
    await assert.rejects(updateSmartNote(note.id, { actionIndex: 9, done: true }), /not found/);
    await deleteSmartNote(note.id);
    assert.equal((await readData()).smartNotes.length, 0);
    await assert.rejects(deleteSmartNote(note.id), /not found/);
  });

  it('keeps one person\'s notes out of another\'s workspace', async () => {
    const other = await createAccessCode({ label: 'Other' });
    const note = await createSmartNote({ text: longText });
    assert.equal((await runInWorkspace(other.id, () => readData())).smartNotes.length, 0);
    await assert.rejects(runInWorkspace(other.id, () => deleteSmartNote(note.id)), /not found/);
  });

  it('counts AI use against the daily limit', async () => {
    process.env.AI_DAILY_LIMIT = '2';
    try {
      await createSmartNote({ text: longText });
      await chat({ question: 'What happened?' });
      await assert.rejects(createSmartNote({ text: longText }), /AI requests/);
      await assert.rejects(speech({ text: 'hello there' }), /AI requests/);
    } finally {
      delete process.env.AI_DAILY_LIMIT;
    }
  });
});

describe('chat and listening', () => {
  it('answers from the person\'s own records only', async () => {
    const other = await createAccessCode({ label: 'Other' });
    await runInWorkspace(other.id, () => createMember({ name: 'Secret Stranger' }));
    await createMember({ name: 'Ali', allergies: 'Penicillin' });
    const { answer } = await chat({ question: 'Who has allergies?', history: [{ role: 'user', content: 'hi' }, { role: 'bogus', content: 'x' }] });
    assert.equal(answer, 'Ali had a fever on Monday.');
    const system = calls[0].body.messages[0].content as string;
    assert.match(system, /PERSON Ali/);
    assert.match(system, /Penicillin/);
    assert.ok(!system.includes('Secret Stranger'));
    assert.equal(calls[0].body.messages.length, 3, 'system + one valid history turn + the question');
  });

  it('can be limited to one smart note', async () => {
    await createMember({ name: 'Unrelated Person' });
    const note = await createSmartNote({ text: longText });
    await chat({ question: 'What medicines?', noteId: note.id });
    const system = calls.at(-1)!.body.messages[0].content as string;
    assert.match(system, /Paracetamol/);
    assert.match(system, /ORIGINAL TEXT/);
    assert.ok(!system.includes('Unrelated Person'));
    await assert.rejects(chat({ question: 'x', noteId: 'missing' }), /not found/);
  });

  it('validates questions', async () => {
    await assert.rejects(chat({ question: '  ' }), /Type a question/);
    await assert.rejects(chat({ question: 'x'.repeat(1001) }), /too long/);
  });

  it('turns text into audio', async () => {
    const audio = await speech({ text: 'Ali has a fever.' });
    assert.equal(audio.byteLength, 3);
    assert.ok(calls[0].url.endsWith('/audio/speech'));
    await assert.rejects(speech({ text: '' }), /nothing to read/);
    await assert.rejects(speech({ text: 'x'.repeat(4001) }), /too long/);
  });
});

describe('helpers', () => {
  it('sanitizeOrganized survives junk', () => {
    const clean = sanitizeOrganized('not an object');
    assert.equal(clean.title, 'Organized notes');
    assert.deepEqual(clean.problems, []);
    const odd = sanitizeOrganized({ problems: [null, 'x', { title: '' }, { title: 'Cough', category: 'breathing', severity: 'high' }], questions: [1, 'Why?'] });
    assert.deepEqual(odd.problems.map((p) => p.title), ['Cough']);
    assert.deepEqual(odd.questions, ['Why?']);
  });

  it('buildContext says so when there is nothing yet, and stays within its size', async () => {
    assert.equal(buildContext(await readData()), 'There are no saved records yet.');
    for (let i = 0; i < 30; i++) await createMember({ name: `Person ${i}`, notes: 'n'.repeat(1500) });
    assert.ok(buildContext(await readData(), undefined, 5000).length <= 5000);
  });
});
