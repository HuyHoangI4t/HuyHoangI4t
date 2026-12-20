// Local preview: shows README.md in light and dark at GitHub's README width.
// Usage: node profile/preview.mjs   then open http://localhost:4173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 4173;

// README with <picture> forced to one mode (GitHub picks via prefers-color-scheme).
const forceMode = (html, mode) =>
  html
    .replace(/<source[^>]*>/g, '')
    .replace(/-light\.svg/g, `-${mode}.svg`)
    .replace(/<!--[\s\S]*?-->/g, '');

async function page() {
  const readme = await readFile(join(root, 'README.md'), 'utf8');
  const column = (mode, title) => `
    <section class="col ${mode}">
      <h2>${title}</h2>
      <div class="box"><article class="markdown-body">${forceMode(readme, mode)}</article></div>
    </section>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile cards preview</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;background:#f6f8fa;color:#1f2328}
  header{padding:16px 24px;border-bottom:1px solid #d0d7de;background:#fff;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
  header b{font-size:16px}
  header span{color:#59636e}
  .cols{display:flex;flex-wrap:wrap;gap:24px;padding:24px;justify-content:center}
  .col{flex:0 0 auto}
  .col h2{font-size:14px;margin:0 0 8px;font-weight:600}
  .col.dark h2{color:#1f2328}
  /* GitHub profile README box: ~880px wide with 24px padding, so content is ~830px. */
  .box{width:880px;max-width:calc(100vw - 48px);border:1px solid #d0d7de;border-radius:6px;padding:24px;background:#fff}
  .dark .box{background:#0d1117;border-color:#3d444d}
  .markdown-body p{margin:0 0 16px}
  .markdown-body img{max-width:100%;box-sizing:content-box;vertical-align:middle;border-style:none}
  .markdown-body a{text-decoration:none}
</style></head>
<body>
  <header><b>Profile cards preview</b><span>README.md rendered at GitHub's width, light and dark. Cards loop every 12s. Reload after <code>npm run render</code>.</span></header>
  <div class="cols">${column('light', 'Light')}${column('dark', 'Dark')}</div>
</body></html>`;
}

const types = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (url === '/' || url === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(await page());
    }
    const file = normalize(join(root, url));
    const ext = file.slice(file.lastIndexOf('.'));
    if (!file.startsWith(join(root, 'profile')) || !types[ext]) throw new Error('not found');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[ext], 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(port, () => console.log(`Preview: http://localhost:${port}`));
