import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { searchFamily } from '@/lib/search';
import { emptyNotes, type FamilyData } from '@/lib/types';

const base = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
const member = (id: string, name: string) => ({
  ...base, id, name, relation: 'Son' as const, birthDate: '', bloodGroup: '', allergies: '', conditions: '', medicines: '', notes: '',
});

const data: FamilyData = {
  version: 1,
  smartNotes: [],
  members: [member('m1', 'Ali'), member('m2', 'Dad')],
  visits: [
    {
      ...base, id: 'v1', memberId: 'm1', doctor: 'Dr. Sara', clinic: 'Kids Clinic', dateTime: '2026-03-01T10:00',
      reason: 'Fever', status: 'done', followUpDate: '',
      notes: { ...emptyNotes(), diagnosis: 'Viral throat infection' },
      checklist: [{ id: 'c1', kind: 'ask', text: 'School?', done: true, answer: 'After two days' }],
    },
    {
      ...base, id: 'v2', memberId: 'm2', doctor: 'Dr. Khan', clinic: 'Spine Center', dateTime: '2026-05-01T10:00',
      reason: 'Back pain', status: 'planned', followUpDate: '', notes: emptyNotes(), checklist: [],
    },
  ],
  files: [
    {
      id: 'f1', memberId: 'm2', visitId: null, kind: 'scan', title: 'MRI lower back', date: '2022-03-14',
      doctor: 'Dr. Khan', hospital: 'City Hospital', tags: 'surgery, spine', notes: '', pathname: 'uploads/x/a.pdf',
      contentType: 'application/pdf', size: 1, createdAt: base.createdAt,
    },
    {
      id: 'f2', memberId: 'm2', visitId: null, kind: 'discharge', title: 'Spine surgery discharge', date: '2022-03-20',
      doctor: '', hospital: 'City Hospital', tags: '', notes: '', pathname: 'uploads/y/b.pdf',
      contentType: 'application/pdf', size: 1, createdAt: base.createdAt,
    },
  ],
};

const ids = (q: string, memberId = '', kind = '') =>
  searchFamily(data, { q, memberId, kind }).map((r) => (r.type === 'visit' ? r.visit.id : r.file.id));

describe('search', () => {
  it('finds visits and papers by any word, newest first', () => {
    assert.deepEqual(ids('surgery'), ['f2', 'f1']);
    assert.deepEqual(ids('spine'), ['v2', 'f2', 'f1']);
    assert.deepEqual(ids(''), ['v2', 'v1', 'f2', 'f1']);
  });

  it('needs every word to match, in any case', () => {
    assert.deepEqual(ids('MRI SURGERY'), ['f1']);
    assert.deepEqual(ids('mri fever'), []);
  });

  it('searches notes, checklist answers and member names', () => {
    assert.deepEqual(ids('viral'), ['v1']);
    assert.deepEqual(ids('two days'), ['v1']);
    assert.deepEqual(ids('ali'), ['v1']);
  });

  it('filters by member and by type', () => {
    assert.deepEqual(ids('', 'm1'), ['v1']);
    assert.deepEqual(ids('', '', 'visit'), ['v2', 'v1']);
    assert.deepEqual(ids('', '', 'scan'), ['f1']);
    assert.deepEqual(ids('hospital', 'm2', 'discharge'), ['f2']);
  });
});
