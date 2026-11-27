// Rasterises PDF pages to PNG (used for visual QA of the PDF engine).
// usage: node scripts/pdf-to-png.mjs file.pdf outPrefix [scale]
import { readFile, writeFile } from 'node:fs/promises';
import { createCanvas } from '@napi-rs/canvas';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

const [file, prefix, scaleArg] = process.argv.slice(2);
const data = new Uint8Array(await readFile(file));
const doc = await pdfjs.getDocument({ data, disableFontFace: true, useSystemFonts: false }).promise;
console.log('pages', doc.numPages);
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const viewport = page.getViewport({ scale: Number(scaleArg || 1.5) });
  const canvas = createCanvas(viewport.width, viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, viewport.width, viewport.height);
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  await writeFile(`${prefix}-${p}.png`, canvas.toBuffer('image/png'));
  const text = await page.getTextContent();
  if (p === 1) console.log('text sample:', text.items.slice(0, 12).map(i => i.str).join(' | '));
}
