/**
 * DocModel — the frozen, presentation-neutral representation of a contract text.
 *
 * The same DocModel is rendered as HTML (preview / client page) and as PDF
 * (browser preview + server-side archival PDF). When a version is sent, the
 * DocModel is stored immutably in the database and hashed (SHA-256) by Postgres,
 * so what the client reads, what both parties accept and what the PDF shows are
 * the same bytes of content.
 */

export interface Inline {
  text: string;
  strong?: boolean;
}

export type Block =
  /** Paragraph. `label` is an automatic clause number such as «۳-۲» or a bullet «•». */
  | { t: 'p'; content: Inline[]; label?: string; tone?: 'normal' | 'note' | 'muted'; align?: 'start' | 'center' }
  /** Table with optional header row. Cells are plain text. */
  | { t: 'table'; head?: string[]; rows: string[][]; widths?: number[]; numericCols?: number[] }
  /** Two-column label/value table. */
  | { t: 'kv'; rows: [string, string][] };

export interface Article {
  /** Stable key (template key or custom id). */
  key: string;
  /** Automatic sequential article number (1-based). */
  num: number;
  title: string;
  blocks: Block[];
  /** Transparency flags shown to the client. */
  origin: 'template' | 'edited' | 'custom';
}

export interface DocChoice {
  /** Payment option key (matches payment plan id). */
  key: string;
  label: string;
  lines: string[];
}

export interface DocModel {
  docVersion: 1;
  title: string;
  subtitle: string;
  /** Contract reference (display only) and other header meta. */
  meta: [string, string][];
  /** Short plain-language summary for the client (part of the hashed content). */
  summary: Block[];
  preamble: Block[];
  articles: Article[];
  closing: Block[];
  /** When the provider offered several payment plans, describes the plan this variant represents. */
  choice?: DocChoice;
}

export type DocVariants = Record<string, DocModel>;
