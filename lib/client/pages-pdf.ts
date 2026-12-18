'use client';

/**
 * Puts several photographed pages into one PDF (one A4 page each, fitted and
 * centred), so a 3-page lab report is saved as one paper, not three photos.
 */
export async function pagesToPdf(pages: Blob[], filename: string): Promise<File> {
  const { jsPDF } = await import('jspdf');
  let doc: InstanceType<typeof jsPDF> | null = null;

  for (const page of pages) {
    const bytes = new Uint8Array(await page.arrayBuffer());
    const { width, height } = await imageSize(page);
    const landscape = width > height;
    if (!doc) doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: landscape ? 'landscape' : 'portrait' });
    else doc.addPage('a4', landscape ? 'landscape' : 'portrait');

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 18;
    const scale = Math.min((pageWidth - margin * 2) / width, (pageHeight - margin * 2) / height);
    const w = width * scale;
    const h = height * scale;
    doc.addImage(bytes, 'JPEG', (pageWidth - w) / 2, (pageHeight - h) / 2, w, h, undefined, 'FAST');
  }
  if (!doc) throw new Error('No pages to save.');
  return new File([doc.output('blob')], filename, { type: 'application/pdf' });
}

async function imageSize(blob: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(blob);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}
