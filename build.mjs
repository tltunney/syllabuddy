// Builds dist/bookmarklet.txt and a simple dist/install.html (drag the button to your bookmarks bar)
// from src/syllabuddy.js.  Run: npm install && node build.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { minify } from 'terser';

const here = p => new URL(p, import.meta.url);
const src = await readFile(here('./src/syllabuddy.js'), 'utf8');
const { code } = await minify(src, { compress: { passes: 3, unsafe_arrows: true }, mangle: true, format: { comments: false } });
// Only escape what would break a URL (%, #, line breaks); keeps the bookmark well under browser limits.
const bookmarklet = 'javascript:' + code.replace(/[%#\r\n\t]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const js = v => JSON.stringify(v).replace(/</g, '\\u003c');

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Install Syllabuddy</title>
<style>
  :root { --bg:#fbfaf7; --fg:#1d1d1f; --muted:#5f5f66; --line:#e5e3dd; --accent:#c8322a; --code:#f2f1ec; }
  @media (prefers-color-scheme: dark) { :root { --bg:#121214; --fg:#f2f2f2; --muted:#a3a3ab; --line:#333338; --accent:#ff6b5e; --code:#26262a; } }
  body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 620px; margin: 0 auto; padding: 40px 16px; }
  h1 { margin: 0 0 6px; } .muted { color: var(--muted); }
  ol li { margin: 10px 0; }
  .drag { display: inline-block; margin: 6px 0; padding: 10px 20px; border-radius: 12px; background: var(--accent); color: #fff; font-weight: 700; text-decoration: none; cursor: grab; }
  kbd { font: 13px ui-monospace, monospace; background: var(--code); border: 1px solid var(--line); border-radius: 5px; padding: 1px 6px; }
  button { font: inherit; padding: 4px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--code); color: var(--fg); cursor: pointer; }
</style>
</head>
<body>
<main>
  <h1>📚 Syllabuddy</h1>
  <p class="muted">Your Canvas due dates, grades and class files in one click. It only reads from your Canvas tab, using your own login, and sends nothing anywhere.</p>
  <ol>
    <li>Show your bookmarks bar: <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>B</kbd> (Mac: <kbd>⌘</kbd>+<kbd>Shift</kbd>+<kbd>B</kbd>).</li>
    <li>Drag this button onto the bookmarks bar:<br>
      <a class="drag" href="${attr(bookmarklet)}" onclick="alert('Drag me up to your bookmarks bar instead of clicking.'); return false;">📚 Syllabuddy</a><br>
      <span class="muted">Can't drag? <button id="copy">Copy code</button> then make a bookmark (<kbd>Ctrl/⌘</kbd>+<kbd>D</kbd>), edit it, and paste the code as its URL.</span></li>
    <li>Open Canvas, log in, and click <b>📚 Syllabuddy</b>. Click it again or press <kbd>Esc</kbd> to close.</li>
  </ol>
  <p class="muted">If clicking the bookmark does nothing, <button id="copyRaw">Copy console version</button>, open Canvas, press <kbd>F12</kbd>,
    go to <b>Console</b>, paste and press Enter. Not affiliated with Instructure; Canvas is a trademark of Instructure, Inc.</p>
  <p class="muted" id="copied"></p>
</main>
<script>
  const code = ${js(bookmarklet)}, raw = ${js(code)};
  const copy = (t, m) => navigator.clipboard.writeText(t).then(() => { document.getElementById('copied').textContent = m; }, () => prompt('Copy this:', t));
  document.getElementById('copy').onclick = () => copy(code, 'Copied! Paste it as the bookmark URL.');
  document.getElementById('copyRaw').onclick = () => copy(raw, 'Copied the console version.');
</script>
</body>
</html>`;

await mkdir(here('./dist/'), { recursive: true });
await writeFile(here('./dist/bookmarklet.txt'), bookmarklet);
await writeFile(here('./dist/install.html'), page);
// The same page is the GitHub Pages site (https://tltunney.github.io/syllabuddy/), so people can drag the button without downloading.
await mkdir(here('./docs/'), { recursive: true });
await writeFile(here('./docs/index.html'), page);
console.log(`bookmarklet: ${bookmarklet.length} chars · install page: ${page.length} chars`);
