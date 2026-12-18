import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ageFrom, fileCategory, fileSize, formatDate, formatDateTime, formatTime, greeting, kindLabel, relativeDay, todayLocal,
} from '@/lib/format';

describe('format helpers', () => {
  it('formats dates without shifting time zones', () => {
    assert.equal(formatDate('2026-12-04'), '4 Dec 2026');
    assert.equal(formatDate('2026-01-31T23:59'), '31 Jan 2026');
    assert.equal(formatDate(''), '');
  });

  it('formats times in 12-hour clock', () => {
    assert.equal(formatTime('2026-12-04T00:05'), '12:05 AM');
    assert.equal(formatTime('2026-12-04T12:00'), '12:00 PM');
    assert.equal(formatTime('2026-12-04T21:30'), '9:30 PM');
    assert.equal(formatDateTime('2026-12-04T09:00'), '4 Dec 2026, 9:00 AM');
    assert.equal(formatDateTime('2026-12-04'), '4 Dec 2026');
  });

  it('works out ages in months for babies and years after two', () => {
    const today = new Date(2026, 11, 4);
    assert.equal(ageFrom('2026-04-04', today), '8 months');
    assert.equal(ageFrom('2025-12-05', today), '11 months');
    assert.equal(ageFrom('2024-12-04', today), '2 yrs');
    assert.equal(ageFrom('2019-12-05', today), '6 yrs');
    assert.equal(ageFrom('2019-12-04', today), '7 yrs');
    assert.equal(ageFrom('2027-01-01', today), '');
    assert.equal(ageFrom('', today), '');
  });

  it('formats sizes, kinds and file categories', () => {
    assert.equal(fileSize(500), '1 KB');
    assert.equal(fileSize(5 * 1024 * 1024), '5.0 MB');
    assert.equal(fileSize(0), '');
    assert.equal(kindLabel('lab'), 'Lab report');
    assert.equal(kindLabel('nope'), 'Other');
    assert.equal(fileCategory('image/heic'), 'image');
    assert.equal(fileCategory('audio/webm'), 'audio');
    assert.equal(fileCategory('video/webm'), 'audio');
    assert.equal(fileCategory('application/pdf'), 'pdf');
    assert.equal(todayLocal(new Date(2026, 0, 5)), '2026-01-05');
  });
});

describe('relative days and greetings', () => {
  it('says today, tomorrow, yesterday and "in N days" from calendar days', () => {
    assert.equal(relativeDay('2026-12-06T23:30', '2026-12-06'), 'Today');
    assert.equal(relativeDay('2026-12-07T00:15', '2026-12-06'), 'Tomorrow');
    assert.equal(relativeDay('2026-12-05T10:00', '2026-12-06'), 'Yesterday');
    assert.equal(relativeDay('2026-12-09T10:00', '2026-12-06'), 'In 3 days');
    assert.equal(relativeDay('2026-12-01T10:00', '2026-12-06'), '5 days ago');
    assert.equal(relativeDay('2027-01-01T10:00', '2026-12-30'), 'In 2 days', 'across the new year');
    assert.equal(relativeDay('2027-02-01T10:00', '2026-12-06'), '');
    assert.equal(relativeDay('soon', '2026-12-06'), '');
  });

  it('greets by the time of day', () => {
    assert.equal(greeting(7), 'Good morning');
    assert.equal(greeting(13), 'Good afternoon');
    assert.equal(greeting(20), 'Good evening');
    assert.equal(greeting(2), 'Good evening');
  });
});
