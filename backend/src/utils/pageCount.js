import { PDFDocument } from 'pdf-lib';

export async function getReliablePageCount(buffer, mime) {
  if (mime === 'application/pdf') {
    try {
      const pdf = await PDFDocument.load(buffer, { ignoreEncryption: true, throwOnInvalidObject: false });
      return pdf.getPageCount() || null;
    } catch {
      return null;
    }
  }

  if (mime === 'image/jpeg' || mime === 'image/png') return 1;
  return null;
}
