import { PDFDocument, PDFName } from "pdf-lib";

export const maxCoverBytes = 1024 * 1024;
export const maxPdfBytes = 6 * 1024 * 1024;

export class BookError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export function validateCover(bytes: Buffer) {
  if (bytes.length < 5 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff ||
      bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    throw new BookError(422, "INVALID_COVER", "Upload a JPEG cover.");
  }
}

export async function preparePdf(bytes: Buffer, samplePages: number) {
  if (bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new BookError(422, "INVALID_PDF", "Upload a readable PDF.");
  }
  let document: PDFDocument;
  try {
    document = await PDFDocument.load(bytes, { throwOnInvalidObject: true, updateMetadata: false });
  } catch {
    throw new BookError(422, "INVALID_PDF", "Upload a readable, unencrypted PDF.");
  }

  const pageCount = document.getPageCount();
  if (!pageCount || pageCount > 1_000 || samplePages >= pageCount) {
    throw new BookError(422, "INVALID_SAMPLE_PAGES", "Use a 1–1000 page PDF and keep the sample shorter than the book.");
  }
  if (!samplePages) return { pageCount, sample: undefined };
  const preview = await PDFDocument.create();
  const indices = Array.from({ length: samplePages }, (_, index) => index);
  for (const index of indices) {
    const page = document.getPage(index);
    page.node.delete(PDFName.of("Annots"));
    page.node.delete(PDFName.of("AA"));
  }
  const pages = await preview.copyPages(document, indices);
  for (const page of pages) preview.addPage(page);
  return { pageCount, sample: await preview.save() };
}
