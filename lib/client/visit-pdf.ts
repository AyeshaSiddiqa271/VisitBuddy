'use client';

import { ageFrom, formatDate, formatDateTime, kindLabel, todayLocal } from '@/lib/format';
import { CHECKLIST_KINDS, NOTE_FIELDS, type Member, type RecordFile, type Visit } from '@/lib/types';

/** The PDF's built-in font covers Latin-1 only: swap common symbols, mark the rest. */
function latin(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/•/g, '-')
    .replace(/[^\n\r\t\x20-\x7E\xA0-\xFF]/g, '?');
}

/** A one-page (or more) visit summary to keep, print or send to the doctor. */
export async function downloadVisitPdf(visit: Visit, member: Member, files: RecordFile[]): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const width = pageWidth - margin * 2;
  let y = margin;

  const ensure = (height: number) => {
    if (y + height > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const lines = (text: string, size: number, style: 'normal' | 'bold' = 'normal', indent = 0, color = 30) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(color);
    const lineHeight = size * 1.35;
    for (const line of doc.splitTextToSize(latin(text), width - indent) as string[]) {
      ensure(lineHeight);
      doc.text(line, margin + indent, y + size);
      y += lineHeight;
    }
  };

  const heading = (text: string) => {
    y += 10;
    ensure(30);
    doc.setDrawColor(15, 118, 110);
    doc.setLineWidth(1);
    doc.line(margin, y, margin + width, y);
    y += 6;
    lines(text, 12, 'bold', 0, 15);
    y += 2;
  };

  // Title block
  doc.setTextColor(15, 118, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Doctor visit summary', margin, y + 18);
  y += 30;

  const age = ageFrom(member.birthDate);
  lines(`${member.name}${age ? `, ${age}` : ''}${member.bloodGroup ? ` · Blood group ${member.bloodGroup}` : ''}`, 12, 'bold');
  lines(
    [formatDateTime(visit.dateTime), visit.doctor, visit.clinic].filter(Boolean).join('  ·  '),
    11
  );
  if (member.allergies) lines(`Allergies: ${member.allergies}`, 11, 'bold');
  if (member.conditions) lines(`Conditions: ${member.conditions}`, 11);
  if (member.medicines) lines(`Regular medicines: ${member.medicines}`, 11);
  if (visit.reason) {
    y += 4;
    lines(`Reason for visit: ${visit.reason}`, 11);
  }

  // Notes
  const filledNotes = NOTE_FIELDS.filter((f) => visit.notes?.[f.id]?.trim());
  if (filledNotes.length || visit.followUpDate) {
    heading('Visit notes');
    for (const field of filledNotes) {
      lines(field.label, 10, 'bold', 0, 80);
      lines(visit.notes[field.id], 11, 'normal', 0);
      y += 4;
    }
    if (visit.followUpDate) lines(`Follow-up date: ${formatDate(visit.followUpDate)}`, 11, 'bold');
  }

  // Checklist
  if (visit.checklist.length) {
    heading('Checklist');
    for (const group of CHECKLIST_KINDS) {
      const items = visit.checklist.filter((i) => i.kind === group.id);
      if (!items.length) continue;
      lines(group.label, 10, 'bold', 0, 80);
      for (const item of items) {
        lines(`${item.done ? '[x]' : '[  ]'}  ${item.text}`, 11, 'normal', 6);
        if (item.answer) lines(`Answer: ${item.answer}`, 11, 'normal', 24, 70);
      }
      y += 4;
    }
  }

  // Attached papers
  if (files.length) {
    heading('Papers and recordings saved in VisitBuddy');
    for (const file of files) {
      lines(`- ${file.title} (${kindLabel(file.kind)}, ${formatDate(file.date)})`, 11);
    }
  }

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text(
      latin(`${member.name} · visit of ${formatDate(visit.dateTime)} · made ${formatDate(todayLocal())} · page ${i} of ${pages}`),
      margin,
      pageHeight - 24
    );
  }

  const safeName = member.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'visit';
  doc.save(`visit-${safeName}-${visit.dateTime.slice(0, 10)}.pdf`);
}
