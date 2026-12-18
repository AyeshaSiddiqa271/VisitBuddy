import { randomUUID } from 'node:crypto';
import type { SmartNote } from '@/lib/types';
import { countAiUse } from './access';
import {
  MAX_QUESTION_CHARS,
  MAX_SOURCE_CHARS,
  MAX_SPEECH_CHARS,
  answerQuestion,
  buildContext,
  organizeText,
  speak,
  type ChatTurn,
} from './ai';
import { ServiceError } from './errors';
import { currentWorkspace, readData, updateData } from './store';

/** Smart notes: pasted text, organized by the AI, kept with the person's records. */

type Body = Record<string, unknown>;
const MAX_NOTES = 500;

export async function createSmartNote(body: Body): Promise<SmartNote> {
  const text = typeof body.text === 'string' ? body.text.replace(/\r\n/g, '\n').trim() : '';
  if (text.length < 10) throw new ServiceError('Paste or type some notes first (at least a sentence).', 400);
  if (text.length > MAX_SOURCE_CHARS) {
    throw new ServiceError(`That is too long for one go (at most ${MAX_SOURCE_CHARS.toLocaleString('en')} characters). Split it in two.`, 400);
  }
  const memberId = typeof body.memberId === 'string' && body.memberId ? body.memberId : null;

  const data = await readData();
  if (memberId && !data.members.some((m) => m.id === memberId)) {
    throw new ServiceError('That family member was not found.', 404);
  }
  if (data.smartNotes.length >= MAX_NOTES) throw new ServiceError('Too many smart notes. Delete some old ones first.', 400);

  await countAiUse(await currentWorkspace(), 'organize');
  const result = await organizeText(text);
  const note: SmartNote = { id: randomUUID(), memberId, sourceText: text, result, createdAt: new Date().toISOString() };
  await updateData((d) => {
    d.smartNotes.push(note);
  });
  return note;
}

export async function updateSmartNote(id: string, body: Body): Promise<SmartNote> {
  return updateData((d) => {
    const note = d.smartNotes.find((n) => n.id === id);
    if (!note) throw new ServiceError('That note was not found.', 404);
    if (typeof body.actionIndex === 'number' && typeof body.done === 'boolean') {
      const item = note.result.actionItems[body.actionIndex];
      if (!item) throw new ServiceError('That to-do was not found.', 404);
      item.done = body.done;
    }
    if (body.memberId !== undefined) {
      if (body.memberId === null || body.memberId === '') note.memberId = null;
      else if (typeof body.memberId === 'string' && d.members.some((m) => m.id === body.memberId)) note.memberId = body.memberId;
      else throw new ServiceError('That family member was not found.', 404);
    }
    return note;
  });
}

export async function deleteSmartNote(id: string): Promise<{ ok: true }> {
  return updateData((d) => {
    if (!d.smartNotes.some((n) => n.id === id)) throw new ServiceError('That note was not found.', 404);
    d.smartNotes = d.smartNotes.filter((n) => n.id !== id);
    return { ok: true as const };
  });
}

export async function chat(body: Body): Promise<{ answer: string }> {
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  if (!question) throw new ServiceError('Type a question first.', 400);
  if (question.length > MAX_QUESTION_CHARS) throw new ServiceError('That question is too long.', 400);
  const history: ChatTurn[] = (Array.isArray(body.history) ? body.history : [])
    .filter((t): t is { role: 'user' | 'assistant'; content: string } =>
      Boolean(t) && typeof t === 'object' && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string'
    )
    .slice(-8)
    .map((t) => ({ role: t.role, content: t.content.slice(0, 3000) }));
  const noteId = typeof body.noteId === 'string' && body.noteId ? body.noteId : undefined;

  const context = buildContext(await readData(), noteId);
  await countAiUse(await currentWorkspace(), 'chat');
  return { answer: await answerQuestion(context, history, question) };
}

export async function speech(body: Body): Promise<ArrayBuffer> {
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) throw new ServiceError('There is nothing to read.', 400);
  if (text.length > MAX_SPEECH_CHARS) throw new ServiceError('That is too long to read aloud in one go.', 400);
  await countAiUse(await currentWorkspace(), 'speech');
  return speak(text);
}
