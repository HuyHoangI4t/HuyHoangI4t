// Checks every card: valid XML, GitHub-safe (no scripts, no outside files, no hover),
// and renders a PNG of the resting state to profile/data/png/ for a quick look.
// Usage: node profile/check.mjs
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLValidator } from 'fast-xml-parser';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, 'cards');
const pngDir = join(here, 'data', 'png');
await mkdir(pngDir, { recursive: true });

let failed = 0;
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg')).sort();
for (const f of files) {
  const svg = await readFile(join(dir, f), 'utf8');
  const problems = [];
  const valid = XMLValidator.validate(svg);
  if (valid !== true) problems.push(`invalid XML: ${valid.err.msg} (line ${valid.err.line})`);
  if (/<script/i.test(svg)) problems.push('contains <script>');
  if (/:hover/.test(svg)) problems.push('uses :hover');
  if (/<foreignObject/i.test(svg)) problems.push('uses foreignObject');
  const refs = [...svg.matchAll(/(?:href|src)="([^"]*)"|url\(([^)]*)\)/g)].map((m) => (m[1] ?? m[2]).replace(/['"]/g, ''));
  const outside = refs.filter((r) => !r.startsWith('#') && !r.startsWith('data:'));
  if (outside.length) problems.push(`outside references: ${outside.join(', ')}`);
  if (!/<title/.test(svg)) problems.push('missing <title>');
  if (!/prefers-reduced-motion/.test(svg)) problems.push('missing reduced-motion rule');
  if (!/@font-face/.test(svg)) problems.push('no embedded font');
  try {
    await sharp(Buffer.from(svg)).png().toFile(join(pngDir, f.replace('.svg', '.png')));
  } catch (e) {
    problems.push(`does not render: ${e.message}`);
  }
  const kb = (Buffer.byteLength(svg) / 1024).toFixed(0);
  if (problems.length) {
    failed++;
    console.log(`FAIL ${f} (${kb} KB)\n  - ${problems.join('\n  - ')}`);
  } else console.log(`ok   ${f} (${kb} KB)`);
}
console.log(failed ? `\n${failed} card(s) failed.` : `\nAll ${files.length} cards are valid.`);
process.exit(failed ? 1 : 0);
