import type { PdfFontBytes, PdfRenderOptions } from "../pdf/engine";
import type { DocModel } from "../doc/types";

export type { PdfRenderOptions };

export async function loadFonts(): Promise<PdfFontBytes> {
  const base = import.meta.env.BASE_URL;
  const get = async (w: string): Promise<ArrayBuffer> =>
    (await fetch(`${base}fonts/Lahzeh-${w}.ttf`)).arrayBuffer();
  return { regular: await get("Regular"), medium: await get("Medium"), bold: await get("Bold") };
}

export async function makePdf(doc: DocModel, opts: PdfRenderOptions = {}): Promise<Uint8Array> {
  // The PDF engine (pdf-lib + fontkit, ~1MB) is loaded on demand.
  const [{ renderDocPdf }, fonts] = await Promise.all([import("../pdf/engine"), loadFonts()]);
  return renderDocPdf(doc, fonts, opts);
}

export async function sha256Hex(bytes: Uint8Array | ArrayBuffer): Promise<string> {
  const src: ArrayBuffer = bytes instanceof ArrayBuffer ? bytes : (new Uint8Array(bytes).buffer as ArrayBuffer);
  const buf = await crypto.subtle.digest("SHA-256", src);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Trigger a browser download of a generated PDF. */
export function downloadPdf(bytes: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
