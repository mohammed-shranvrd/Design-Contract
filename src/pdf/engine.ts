/**
 * Persian (RTL) PDF typesetting engine.
 *
 * Built on pdf-lib (PDF writing + font embedding), @pdf-lib/fontkit (OpenType
 * shaping: contextual Arabic/Persian letter forms, ligatures) and bidi-js (the
 * Unicode Bidirectional Algorithm, UAX #9). It is pure TypeScript with no DOM
 * dependency so it runs both in the browser and in the Supabase Edge Function.
 *
 * Responsibilities handled here (not delegated to the browser's print dialog):
 *  - true RTL paragraphs with embedded LTR runs (Latin, e-mail, URL, numbers)
 *  - correct glyph order per bidi run, mirroring of brackets in RTL runs
 *  - ZWNJ (نیم‌فاصله) — words are shaped in pieces so joining breaks correctly
 *    without drawing a visible space
 *  - line breaking, justification, hanging clause numbers
 *  - tables with wrapped cells, repeated header rows, rows never split
 *  - pagination with keep-with-next headings and widow/orphan control
 *  - header, footer, "page x of y", optional watermark
 */
import { PDFDocument, PDFFont, PDFPage, rgb, degrees, type RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import bidiFactory from 'bidi-js';
import type { Block, DocModel, Inline } from '../doc/types';

export interface PdfFontBytes {
  regular: Uint8Array | ArrayBuffer;
  medium: Uint8Array | ArrayBuffer;
  bold: Uint8Array | ArrayBuffer;
}

export interface PdfRenderOptions {
  /** Diagonal watermark on every page (e.g. for drafts). */
  watermark?: string;
  /** Small line printed in the footer (e.g. version + content hash). */
  footerNote?: string;
  /** Document title repeated in the page header. */
  headerTitle?: string;
  /** Reference shown at the left of the header (e.g. contract number). */
  headerRef?: string;
  /** Acceptance records printed in the final section (agreed versions). */
  acceptance?: {
    versionNo: number;
    contentHash: string;
    rows: { role: string; name: string; at: string }[];
    note?: string;
  };
  /** PDF metadata. */
  author?: string;
  creationDate?: Date;
}

const bidi = bidiFactory();

// ---------------------------------------------------------------------------
// Page geometry (A4, points)
// ---------------------------------------------------------------------------
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 56; // ~2 cm
const MARGIN_TOP = 70;
const MARGIN_BOTTOM = 66;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const RIGHT = PAGE_W - MARGIN_X;
const LEFT = MARGIN_X;

const C_TEXT = rgb(0.1, 0.1, 0.12);
const C_MUTED = rgb(0.4, 0.42, 0.46);
const C_ACCENT = rgb(0.13, 0.25, 0.4);
const C_LINE = rgb(0.82, 0.84, 0.87);
const C_FILL = rgb(0.955, 0.962, 0.972);
const C_NOTE = rgb(0.97, 0.955, 0.92);

const BODY_SIZE = 10.5;
const LINE_FACTOR = 1.85;

// ---------------------------------------------------------------------------
// Fonts + measurement
// ---------------------------------------------------------------------------
type FkFont = ReturnType<typeof fontkit.create>;

class Face {
  private widthCache = new Map<string, number>();
  private dirCache = new Map<string, 'ltr' | 'rtl'>();
  constructor(public pdf: PDFFont, private fk: FkFont) {}

  /** Advance width of a shaped string at size 1000/em units → points. */
  width(text: string, size: number): number {
    let w = this.widthCache.get(text);
    if (w === undefined) {
      const run = this.fk.layout(text);
      w = run.advanceWidth / this.fk.unitsPerEm;
      this.widthCache.set(text, w);
      const dir = (run as unknown as { direction?: string }).direction === 'rtl' ? 'rtl' : 'ltr';
      this.dirCache.set(text, dir);
    }
    return w * size;
  }

  /** Direction fontkit will lay the glyphs out in (it reverses glyphs for RTL scripts). */
  autoDirection(text: string): 'ltr' | 'rtl' {
    if (!this.dirCache.has(text)) this.width(text, 1);
    return this.dirCache.get(text)!;
  }

  ascent(size: number) {
    return (this.fk.ascent / this.fk.unitsPerEm) * size;
  }
}

interface Faces {
  regular: Face;
  medium: Face;
  bold: Face;
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------
const ZWNJ = '\u200c';
const isSpace = (ch: string) => ch === ' ' || ch === '\u00a0' || ch === '\t';

/** Normalise Arabic presentation of Persian letters and strip control chars. */
export function normalizeFa(s: string): string {
  return s
    .replace(/\u064a/g, '\u06cc') // ي → ی
    .replace(/\u0649/g, '\u06cc') // ى → ی
    .replace(/\u0643/g, '\u06a9') // ك → ک
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '') // explicit bidi controls are handled by UBA
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

/** One measurable/drawable piece of text (never contains a space or ZWNJ). */
interface Atom {
  text: string;
  face: Face;
  size: number;
  level: number;
  width: number;
  space: boolean;
  color: RGB;
  /** Draw char-by-char because fontkit's automatic direction disagrees with the bidi level. */
  charMode: boolean;
  /** No visual gap/joining with the previous atom (ZWNJ boundary). */
  newline?: boolean;
}

interface Line {
  atoms: Atom[];
  width: number;
  spaces: number;
  last: boolean; // last line of paragraph (not justified)
}

interface StyledRun {
  text: string;
  face: Face;
  color: RGB;
}

function atomize(runs: StyledRun[], size: number): Atom[] {
  const full = runs.map((r) => r.text).join('');
  if (!full) return [];
  const { levels } = bidi.getEmbeddingLevels(full, 'rtl');
  const charRun: number[] = [];
  runs.forEach((r, i) => {
    for (let k = 0; k < r.text.length; k++) charRun.push(i);
  });

  const atoms: Atom[] = [];
  let buf = '';
  let bufLevel = -1;
  let bufRun = -1;

  const flush = () => {
    if (!buf) return;
    const run = runs[bufRun];
    let text = buf;
    if (bufLevel % 2 === 1) {
      // mirror brackets etc. inside RTL runs
      let m = '';
      for (const ch of text) m += bidi.getMirroredCharacter(ch) ?? ch;
      text = m;
    }
    const want = bufLevel % 2 === 1 ? 'rtl' : 'ltr';
    const face = run.face;
    const charMode = [...text].length > 1 && face.autoDirection(text) !== want;
    atoms.push({
      text,
      face,
      size,
      level: bufLevel,
      width: face.width(text, size),
      space: false,
      color: run.color,
      charMode,
    });
    buf = '';
  };

  for (let i = 0; i < full.length; i++) {
    const ch = full[i];
    const lvl = levels[i];
    const ri = charRun[i];
    if (ch === '\n') {
      flush();
      atoms.push({ text: '', face: runs[ri].face, size, level: 0, width: 0, space: true, color: runs[ri].color, charMode: false, newline: true });
      continue;
    }
    if (isSpace(ch)) {
      flush();
      const face = runs[ri].face;
      atoms.push({ text: ' ', face, size, level: lvl, width: face.width(' ', size), space: true, color: runs[ri].color, charMode: false });
      continue;
    }
    if (ch === ZWNJ) {
      // break shaping here; ZWNJ itself is not drawn
      flush();
      continue;
    }
    // keep surrogate pairs together
    let unit = ch;
    const code = full.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < full.length) {
      unit = full.slice(i, i + 2);
      i++;
    }
    if (buf && (lvl !== bufLevel || ri !== bufRun)) flush();
    buf += unit;
    bufLevel = lvl;
    bufRun = ri;
  }
  flush();
  return atoms;
}

/** Split atoms into words (non-space atom groups). Spaces are kept between words. */
function breakLines(atoms: Atom[], maxWidth: number): Line[] {
  const lines: Line[] = [];
  let cur: Atom[] = [];
  let curW = 0;
  let i = 0;

  const pushLine = (last: boolean) => {
    // trim trailing spaces
    while (cur.length && cur[cur.length - 1].space) {
      curW -= cur[cur.length - 1].width;
      cur.pop();
    }
    // trim leading spaces
    while (cur.length && cur[0].space && !cur[0].newline) {
      curW -= cur[0].width;
      cur.shift();
    }
    lines.push({ atoms: cur, width: curW, spaces: cur.filter((a) => a.space).length, last });
    cur = [];
    curW = 0;
  };

  while (i < atoms.length) {
    const a = atoms[i];
    if (a.newline) {
      pushLine(true);
      i++;
      continue;
    }
    if (a.space) {
      if (cur.length) {
        cur.push(a);
        curW += a.width;
      }
      i++;
      continue;
    }
    // collect a word
    const word: Atom[] = [];
    let wW = 0;
    while (i < atoms.length && !atoms[i].space) {
      word.push(atoms[i]);
      wW += atoms[i].width;
      i++;
    }
    if (curW + wW <= maxWidth + 0.01 || cur.length === 0) {
      if (wW > maxWidth && cur.length === 0) {
        // overlong token (URL, long number): hard-split by characters
        for (const piece of splitOverlong(word, maxWidth)) {
          if (cur.length) pushLine(false);
          cur.push(...piece.atoms);
          curW += piece.width;
        }
      } else {
        cur.push(...word);
        curW += wW;
      }
    } else {
      pushLine(false);
      if (wW > maxWidth) {
        for (const piece of splitOverlong(word, maxWidth)) {
          if (cur.length) pushLine(false);
          cur.push(...piece.atoms);
          curW += piece.width;
        }
      } else {
        cur.push(...word);
        curW = wW;
      }
    }
  }
  if (cur.length || lines.length === 0) pushLine(true);
  if (lines.length) lines[lines.length - 1].last = true;
  return lines;
}

function splitOverlong(word: Atom[], maxWidth: number): { atoms: Atom[]; width: number }[] {
  const out: { atoms: Atom[]; width: number }[] = [];
  let cur: Atom[] = [];
  let w = 0;
  for (const a of word) {
    for (const ch of [...a.text]) {
      const cw = a.face.width(ch, a.size);
      if (w + cw > maxWidth && cur.length) {
        out.push({ atoms: cur, width: w });
        cur = [];
        w = 0;
      }
      cur.push({ ...a, text: ch, width: cw, charMode: false });
      w += cw;
    }
  }
  if (cur.length) out.push({ atoms: cur, width: w });
  return out;
}

/** UAX#9 rule L2: reverse runs from highest level down to the lowest odd level. */
function visualOrder(atoms: Atom[]): Atom[] {
  if (!atoms.length) return atoms;
  const items = atoms.map((a) => ({ a, level: a.space ? spaceLevel(a, atoms) : a.level }));
  let max = 0;
  let minOdd = 255;
  for (const it of items) {
    if (it.level > max) max = it.level;
    if (it.level % 2 === 1 && it.level < minOdd) minOdd = it.level;
  }
  if (minOdd === 255) return items.map((x) => x.a);
  for (let lvl = max; lvl >= minOdd; lvl--) {
    let i = 0;
    while (i < items.length) {
      if (items[i].level >= lvl) {
        let j = i;
        while (j + 1 < items.length && items[j + 1].level >= lvl) j++;
        const seg = items.slice(i, j + 1).reverse();
        items.splice(i, seg.length, ...seg);
        i = j + 1;
      } else i++;
    }
  }
  return items.map((x) => x.a);
}

function spaceLevel(a: Atom, _all: Atom[]): number {
  return a.level;
}

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
interface ParaStyle {
  face: Face;
  strongFace: Face;
  size: number;
  color: RGB;
  align: 'right' | 'center' | 'justify';
  lineFactor?: number;
}

class Renderer {
  pdf: PDFDocument;
  faces: Faces;
  page!: PDFPage;
  y = 0; // current baseline cursor (top-down, PDF coordinates)
  pages: PDFPage[] = [];
  opts: PdfRenderOptions;

  constructor(pdf: PDFDocument, faces: Faces, opts: PdfRenderOptions) {
    this.pdf = pdf;
    this.faces = faces;
    this.opts = opts;
    this.newPage();
  }

  newPage() {
    this.page = this.pdf.addPage([PAGE_W, PAGE_H]);
    this.pages.push(this.page);
    this.y = PAGE_H - MARGIN_TOP;
  }

  get remaining() {
    return this.y - MARGIN_BOTTOM;
  }

  ensure(h: number) {
    if (h > this.remaining) this.newPage();
  }

  lineHeight(size: number, factor = LINE_FACTOR) {
    return size * factor;
  }

  layoutParagraph(content: Inline[], style: ParaStyle, width: number): Line[] {
    const runs: StyledRun[] = content.map((c) => ({
      text: normalizeFa(c.text),
      face: c.strong ? style.strongFace : style.face,
      color: style.color,
    }));
    return breakLines(atomize(runs, style.size), width);
  }

  /** Draws one line whose right edge is `right`. */
  drawLine(page: PDFPage, line: Line, right: number, baseline: number, width: number, align: ParaStyle['align']) {
    const ordered = visualOrder(line.atoms);
    let extra = 0;
    if (align === 'justify' && !line.last && line.spaces > 0) {
      const slack = width - line.width;
      // avoid ugly rivers on very short lines
      if (slack > 0 && slack / line.spaces < line.atoms[0].size * 1.6) extra = slack / line.spaces;
    }
    const total = line.width + extra * line.spaces;
    let x = align === 'center' ? right - width + (width - total) / 2 : right - total;
    for (const a of ordered) {
      if (a.space) {
        x += a.width + extra;
        continue;
      }
      if (a.charMode) {
        const chars = [...a.text];
        if (a.level % 2 === 1) chars.reverse();
        for (const ch of chars) {
          const cw = a.face.width(ch, a.size);
          page.drawText(ch, { x, y: baseline, size: a.size, font: a.face.pdf, color: a.color });
          x += cw;
        }
      } else {
        page.drawText(a.text, { x, y: baseline, size: a.size, font: a.face.pdf, color: a.color });
        x += a.width;
      }
    }
  }

  /** Paragraph with optional hanging label on the right (clause number / bullet). */
  paragraph(
    content: Inline[],
    style: ParaStyle,
    opts: { label?: string; indent?: number; spaceBefore?: number; spaceAfter?: number; fill?: RGB } = {},
  ) {
    const lh = this.lineHeight(style.size, style.lineFactor);
    const labelW = opts.label ? Math.max(style.strongFace.width(normalizeFa(opts.label), style.size) + 8, 26) : 0;
    const indent = opts.indent ?? 0;
    const pad = opts.fill ? 8 : 0;
    const width = CONTENT_W - labelW - indent - pad * 2;
    const lines = this.layoutParagraph(content, style, width);
    if (opts.spaceBefore) {
      if (this.remaining > opts.spaceBefore + lh) this.y -= opts.spaceBefore;
    }

    let i = 0;
    while (i < lines.length) {
      let fit = Math.floor((this.remaining - pad * 2) / lh);
      const left = lines.length - i;
      if (fit <= 0 || (fit === 1 && left > 1)) {
        // orphan control: never leave a single first line at the bottom
        this.newPage();
        continue;
      }
      let take = Math.min(fit, left);
      if (take < left && left - take === 1 && take > 2) take -= 1; // widow control
      const blockTop = this.y;
      if (opts.fill) {
        const h = take * lh + pad * 2;
        this.page.drawRectangle({ x: LEFT + indent, y: blockTop - h + lh * 0.28, width: CONTENT_W - indent, height: h, color: opts.fill });
        this.y -= pad;
      }
      const right = RIGHT - indent - pad;
      for (let k = 0; k < take; k++) {
        const baseline = this.y - style.size * 1.15;
        if (i + k === 0 && opts.label) {
          const labelLine = this.layoutParagraph([{ text: opts.label, strong: true }], style, labelW)[0];
          this.drawLine(this.page, labelLine, right, baseline, labelW, 'right');
        }
        this.drawLine(this.page, lines[i + k], right - labelW, baseline, width, style.align);
        this.y -= lh;
      }
      if (opts.fill) this.y -= pad;
      i += take;
      if (i < lines.length) this.newPage();
    }
    if (opts.spaceAfter) this.y -= opts.spaceAfter;
  }

  heading(text: string, size: number, opts: { color?: RGB; spaceBefore?: number; keep?: number; align?: 'right' | 'center' } = {}) {
    const style: ParaStyle = { face: this.faces.bold, strongFace: this.faces.bold, size, color: opts.color ?? C_ACCENT, align: opts.align ?? 'right', lineFactor: 1.7 };
    const lines = this.layoutParagraph([{ text }], style, CONTENT_W);
    const lh = this.lineHeight(size, 1.7);
    const need = (opts.spaceBefore ?? 0) + lines.length * lh + (opts.keep ?? 0);
    if (need > this.remaining) this.newPage();
    else if (opts.spaceBefore) this.y -= opts.spaceBefore;
    for (const line of lines) {
      const baseline = this.y - size * 1.15;
      this.drawLine(this.page, line, RIGHT, baseline, CONTENT_W, style.align);
      this.y -= lh;
    }
  }

  table(head: string[] | undefined, rows: string[][], widths: number[] | undefined, kv = false, numericCols: number[] = []) {
    const cols = Math.max(head?.length ?? 0, ...rows.map((r) => r.length));
    const ratios = widths && widths.length === cols ? widths : Array(cols).fill(1);
    const sum = ratios.reduce((a, b) => a + b, 0);
    const colW = ratios.map((r) => (r / sum) * CONTENT_W);
    const size = BODY_SIZE - 0.5;
    const padX = 6;
    const padY = 4;
    const lh = this.lineHeight(size, 1.7);

    const layoutRow = (cells: string[], header: boolean) => {
      const laid = colW.map((w, c) => {
        const strong = header || (kv && c === 0);
        const style: ParaStyle = {
          face: strong ? this.faces.medium : this.faces.regular,
          strongFace: this.faces.bold,
          size,
          color: header ? C_ACCENT : C_TEXT,
          align: 'right',
        };
        return this.layoutParagraph([{ text: cells[c] ?? '' }], style, w - padX * 2);
      });
      const h = Math.max(...laid.map((l) => l.length)) * lh + padY * 2;
      return { laid, h, header };
    };

    const drawRow = (row: ReturnType<typeof layoutRow>) => {
      const top = this.y;
      let right = RIGHT;
      row.laid.forEach((lines, c) => {
        const w = colW[c];
        const x = right - w;
        const fill = row.header ? C_FILL : kv && c === 0 ? C_FILL : undefined;
        this.page.drawRectangle({ x, y: top - row.h, width: w, height: row.h, color: fill, borderColor: C_LINE, borderWidth: 0.6 });
        let yy = top - padY;
        const numeric = numericCols.includes(c) && !row.header;
        for (const line of lines) {
          const baseline = yy - size * 1.15;
          if (numeric) {
            // numbers: right aligned in RTL tables as well (start edge)
            this.drawLine(this.page, line, right - padX, baseline, w - padX * 2, 'right');
          } else this.drawLine(this.page, line, right - padX, baseline, w - padX * 2, 'right');
          yy -= lh;
        }
        right = x;
      });
      this.y -= row.h;
    };

    const headRow = head ? layoutRow(head, true) : null;
    const bodyRows = rows.map((r) => layoutRow(r, false));
    // header + first row must stay together
    const firstH = (headRow?.h ?? 0) + (bodyRows[0]?.h ?? 0);
    this.ensure(firstH);
    if (headRow) drawRow(headRow);
    for (const r of bodyRows) {
      if (r.h > this.remaining) {
        this.newPage();
        if (headRow) drawRow(headRow);
      }
      drawRow(r);
    }
  }

  block(b: Block, base: ParaStyle) {
    switch (b.t) {
      case 'p': {
        const style: ParaStyle = {
          ...base,
          color: b.tone === 'muted' ? C_MUTED : base.color,
          align: b.align === 'center' ? 'center' : base.align,
        };
        this.paragraph(b.content, style, {
          label: b.label,
          spaceAfter: 3,
          fill: b.tone === 'note' ? C_NOTE : undefined,
        });
        break;
      }
      case 'table':
        this.y -= 2;
        this.table(b.head, b.rows, b.widths, false, b.numericCols);
        this.y -= 8;
        break;
      case 'kv':
        this.y -= 2;
        this.table(undefined, b.rows, [0.34, 0.66], true);
        this.y -= 8;
        break;
    }
  }

  decorate(opts: PdfRenderOptions) {
    const total = this.pages.length;
    const small = 7.8;
    const muted: ParaStyle = { face: this.faces.regular, strongFace: this.faces.medium, size: small, color: C_MUTED, align: 'right' };
    this.pages.forEach((page, idx) => {
      // header
      if (opts.headerTitle) {
        const l = this.layoutParagraph([{ text: opts.headerTitle }], muted, CONTENT_W * 0.65)[0];
        this.drawLine(page, l, RIGHT, PAGE_H - 40, CONTENT_W * 0.65, 'right');
      }
      if (opts.headerRef) {
        const l = this.layoutParagraph([{ text: opts.headerRef }], muted, CONTENT_W * 0.33)[0];
        this.drawLine(page, l, LEFT + l.width, PAGE_H - 40, l.width, 'right');
      }
      page.drawLine({ start: { x: LEFT, y: PAGE_H - 48 }, end: { x: RIGHT, y: PAGE_H - 48 }, thickness: 0.5, color: C_LINE });
      // footer
      page.drawLine({ start: { x: LEFT, y: 46 }, end: { x: RIGHT, y: 46 }, thickness: 0.5, color: C_LINE });
      const pn = `صفحه ${toFaDigits(idx + 1)} از ${toFaDigits(total)}`;
      const pl = this.layoutParagraph([{ text: pn }], muted, CONTENT_W)[0];
      this.drawLine(page, pl, RIGHT, 32, CONTENT_W, 'center');
      const brand = this.layoutParagraph([{ text: 'تنظیم‌شده در سامانه «قرارداد طراحی»' }], muted, CONTENT_W * 0.4)[0];
      this.drawLine(page, brand, RIGHT, 32, CONTENT_W * 0.4, 'right');
      if (opts.footerNote) {
        const fl = this.layoutParagraph([{ text: opts.footerNote }], muted, CONTENT_W * 0.36)[0];
        this.drawLine(page, fl, LEFT + fl.width, 32, fl.width, 'right');
      }
      if (opts.watermark) {
        const size = 46;
        const wmStyle: ParaStyle = { face: this.faces.bold, strongFace: this.faces.bold, size, color: rgb(0.86, 0.3, 0.3), align: 'right' };
        const line = this.layoutParagraph([{ text: opts.watermark }], wmStyle, 2000)[0];
        // draw rotated: pdf-lib rotates each drawText around its own origin, so lay pieces along the diagonal
        const angle = 35;
        const rad = (angle * Math.PI) / 180;
        const cx = PAGE_W / 2;
        const cy = PAGE_H / 2;
        const ordered = visualOrder(line.atoms);
        let offset = -line.width / 2;
        for (const a of ordered) {
          if (!a.space) {
            const x = cx + offset * Math.cos(rad);
            const y = cy + offset * Math.sin(rad);
            page.drawText(a.text, { x, y, size, font: a.face.pdf, color: rgb(0.86, 0.3, 0.3), opacity: 0.12, rotate: degrees(angle) });
          }
          offset += a.width;
        }
      }
    });
  }
}

export function toFaDigits(v: string | number): string {
  return String(v).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export async function renderDocPdf(doc: DocModel, fonts: PdfFontBytes, opts: PdfRenderOptions = {}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const toU8 = (b: Uint8Array | ArrayBuffer) => (b instanceof Uint8Array ? b : new Uint8Array(b));
  const mk = async (bytes: Uint8Array | ArrayBuffer) => {
    const u8 = toU8(bytes);
    const fk = fontkit.create(u8 as unknown as Buffer);
    // Note: Lahzeh has no Latin-shaped digit glyphs (0–9 map to Persian-shaped
    // digits, including the lnum/tnum/onum variants), so all digits render Persian-style.
    return new Face(await pdf.embedFont(u8, { subset: true }), fk);
  };
  const faces: Faces = { regular: await mk(fonts.regular), medium: await mk(fonts.medium), bold: await mk(fonts.bold) };

  pdf.setTitle(normalizeFa(doc.title));
  pdf.setLanguage('fa-IR');
  pdf.setCreator('قرارداد طراحی');
  pdf.setProducer('Design-Contract PDF engine (pdf-lib)');
  if (opts.author) pdf.setAuthor(opts.author);
  const date = opts.creationDate ?? new Date();
  pdf.setCreationDate(date);
  pdf.setModificationDate(date);

  const r = new Renderer(pdf, faces, opts);
  const body: ParaStyle = { face: faces.regular, strongFace: faces.bold, size: BODY_SIZE, color: C_TEXT, align: 'justify' };

  // Title block
  r.heading(doc.title, 18, { align: 'center', color: C_TEXT });
  if (doc.subtitle) r.paragraph([{ text: doc.subtitle }], { ...body, color: C_MUTED, align: 'center', size: 10 }, { spaceAfter: 6 });
  if (doc.meta.length) r.block({ t: 'kv', rows: doc.meta }, body);


  const blocks = (list: Block[]) => {
    list.forEach((b, i) => {
      const next = list[i + 1];
      // keep a short lead-in paragraph together with the table that follows it
      if (b.t === 'p' && next && next.t !== 'p') r.ensure(r.lineHeight(BODY_SIZE) * 2 + 60);
      r.block(b, body);
    });
  };

  if (doc.summary.length) {
    r.heading('خلاصه توافق', 12, { spaceBefore: 6, keep: 80 });
    r.paragraph([{ text: 'این خلاصه برای مطالعه سریع است؛ در صورت هرگونه تفاوت، متن مواد قرارداد ملاک است.' }], { ...body, color: C_MUTED, size: 9 }, { spaceAfter: 2 });
    blocks(doc.summary);
  }

  blocks(doc.preamble);

  for (const art of doc.articles) {
    const mark = art.origin === 'custom' ? ' (بند اختصاصی)' : art.origin === 'edited' ? ' (ویرایش‌شده توسط ارائه‌دهنده)' : '';
    r.heading(`ماده ${toFaDigits(art.num)}: ${art.title}${mark}`, 12, { spaceBefore: 10, keep: r.lineHeight(BODY_SIZE) * 2 });
    blocks(art.blocks);
  }

  if (doc.closing.length) {
    r.y -= 8;
    blocks(doc.closing);
  }

  if (opts.acceptance) {
    const a = opts.acceptance;
    r.heading('ثبت پذیرش طرفین', 12, { spaceBefore: 14, keep: 120 });
    r.block({ t: 'table', head: ['طرف', 'نام واردشده هنگام پذیرش', 'زمان ثبت پذیرش'], rows: a.rows.map((x) => [x.role, x.name, x.at]), widths: [1, 1.8, 2] }, body);
    r.block({ t: 'kv', rows: [['شماره نسخه', toFaDigits(a.versionNo)], ['چکیده SHA-256 متن نسخه', a.contentHash]] }, body);
    if (a.note) r.block({ t: 'p', tone: 'note', content: [{ text: a.note }] }, body);
  }

  r.decorate(opts);
  return pdf.save({ useObjectStreams: true });
}
