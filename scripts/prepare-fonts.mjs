// Copies the original Lahzeh font files from the repository root (kept untouched)
// into public/fonts and generates WOFF2 versions for the web UI.
// TTF copies are used by the PDF engine (browser preview + Edge Function).
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import wawoff2 from 'wawoff2';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'fonts');
export const WEIGHTS = [
  ['Thin', 100], ['ExtraLight', 200], ['Light', 300], ['Regular', 400], ['Medium', 500],
  ['SemiBold', 600], ['Bold', 700], ['ExtraBold', 800], ['Black', 900],
];

await mkdir(out, { recursive: true });
let missing = [];
for (const [name] of WEIGHTS) {
  const src = path.join(root, `Lahzeh-${name}.ttf`);
  if (!existsSync(src)) { missing.push(src); continue; }
  const ttfOut = path.join(out, `Lahzeh-${name}.ttf`);
  const woffOut = path.join(out, `Lahzeh-${name}.woff2`);
  const srcStat = await stat(src);
  if (existsSync(woffOut) && existsSync(ttfOut) && (await stat(woffOut)).mtimeMs >= srcStat.mtimeMs) continue;
  const buf = await readFile(src);
  await writeFile(ttfOut, buf);
  const woff2 = await wawoff2.compress(buf);
  await writeFile(woffOut, woff2);
  console.log(`fonts: Lahzeh-${name} -> ttf ${buf.length}B, woff2 ${woff2.length}B`);
}
if (missing.length) {
  console.error('Missing font files:\n' + missing.join('\n'));
  process.exit(1);
}
