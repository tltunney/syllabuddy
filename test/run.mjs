// Runs the built bookmarklet against the fake Canvas, in Mountain time on Thu Nov 12 2026.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const bm = readFileSync(new URL('../dist/bookmarklet.txt', import.meta.url), 'utf8');
const b = await chromium.launch({ executablePath: process.env.CHROME });
const ctx = await b.newContext({ viewport: { width: 1900, height: 1400 }, timezoneId: 'America/Denver' });
const p = await ctx.newPage();
await p.clock.install({ time: new Date('2026-11-12T10:13:00-07:00') });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8123/');
// leftovers from older versions: saved settings + an old window still open
await p.evaluate(() => {
  localStorage.setItem('canvasDue.tab', '"plan"'); localStorage.setItem('canvasDue.classes', '{"1":{"hidden":true}}');
  localStorage.setItem('canvasDue.checked', '["/courses/3/discussion_topics/20|1794549540000"]');
  const old = document.createElement('div'); old.id = 'canvas-due-dates-panel'; old.textContent = 'OLD WINDOW'; document.body.appendChild(old);
});
await p.evaluate(u => { location.href = u; }, bm);
await p.clock.runFor(100);
await p.waitForFunction(() => document.querySelector('#syllabuddy-panel')?.shadowRoot.querySelector('[data-w]'), null, { timeout: 8000 });
const R = p.locator('#syllabuddy-panel');
const list = await R.locator('.body').evaluate(b => [...b.querySelectorAll('.week, h3, .body > .item')].map(e =>
  e.classList.contains('item') ? '      • ' + e.querySelector('.title').innerText + '  (' + e.querySelector('.meta').innerText.replace(/\s+/g, ' ').trim() + ')' : (e.tagName === 'H3' ? '   ' : '▬ ') + e.innerText));
console.log('old window closed:', await p.evaluate(() => !document.getElementById('canvas-due-dates-panel')), '| opens on tab:', await R.locator('nav button.on').innerText(), '| old hidden class ignored:', (await R.locator('.chips').innerText()).includes('HIST 2100'));
console.log('BARS:', await R.locator('.plist div').first().innerText(), '|', (await R.locator('.pbar').allInnerTexts()).map(t => t.replace(/\n+/g, ' ')).join(' | '));
console.log('LIST:\n' + list.join('\n'));
const open = (await R.locator('.body > .item').count());
console.log('items shown (not done):', open);
await R.locator('details.missing summary').click();
console.log('MISSING dropdown:', await R.locator('details.missing .item .title').allInnerTexts());
await p.locator('.panel').screenshot({ path: new URL('./shot-due.png', import.meta.url).pathname });
// GPA
await R.locator('nav button[data-tab="grades"]').click();
const gpa = async () => `${await R.locator('#gpa').innerText()} (${await R.locator('.gpa .muted').innerText()})`;
await R.locator('details.add summary').first().click();
const rows = async () => (await R.locator('table.calc tr').allInnerTexts()).slice(1).map(t => t.replace(/\s+/g, ' ').trim());
console.log('GPA standard:', await gpa()); console.log('  rows:', await rows());
console.log('  what-if letters:', (await R.locator('table.calc select').first().locator('option').allInnerTexts()).slice(1).join(' '));
await R.locator('details.grade summary').filter({ hasText: 'HIST 2100' }).click();
console.log('  HIST 2100 dropdown:', await R.locator('details.grade[open] .list > p.meta').first().innerText());
await p.locator('.panel').screenshot({ path: new URL('./shot-grades.png', import.meta.url).pathname });
// Each GPA scale: pick it in ⚙ Settings, then read the GPA and each class's letter.
const pickScale = async (value, edit) => {
  await R.locator('#gear').click();
  await R.locator('#scale').selectOption(value);
  if (edit) await edit();
  const note = await R.locator('#scale + p.muted').innerText();
  if (value === 'custom') await p.locator('.panel').screenshot({ path: new URL('./shot-settings.png', import.meta.url).pathname });
  await R.locator('#gear').click();
  await R.locator('details.add summary').first().click();
  console.log(`GPA [${value}]:`, await gpa(), '\n  note:', note.slice(0, 90), '\n  rows:', await rows());
  console.log('  what-if letters:', (await R.locator('table.calc select').first().locator('option').allInnerTexts()).slice(1).join(' '));
};
await pickScale('utah');
await pickScale('simple');
await pickScale('aplus43');
await pickScale('custom', async () => {
  await R.locator('#cname').fill('State University');
  await R.locator('[data-pts="A-"]').fill('3.67');
  await R.locator('[data-cut="D"]').fill('55');
});
console.log('errors:', errs.length ? errs : 'none');
await b.close();
