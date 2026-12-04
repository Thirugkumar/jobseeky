// Reads the text and the links out of a PDF, in the browser. Nothing is uploaded anywhere.

export type PdfContent = { text: string; links: string[] };

export async function readPdf(file: File): Promise<PdfContent> {
  // Legacy build = works on older phone browsers too. Loaded only when needed.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  let text = "";
  const links: string[] = [];
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      for (const item of content.items) {
        if ("str" in item) text += item.str + (item.hasEOL ? "\n" : "");
      }
      text += "\n";
      for (const a of await page.getAnnotations()) {
        if (a.subtype === "Link" && typeof a.url === "string") links.push(a.url);
      }
    }
  } finally {
    await task.destroy();
  }
  return { text, links };
}
