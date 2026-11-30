// Clicks through every feature once and reports what happened.
import { chromium } from 'playwright';
import { readFileSync, copyFileSync } from 'node:fs';
const bm = readFileSync(new URL('../dist/bookmarklet.txt', import.meta.url), 'utf8');
const out = p => new URL(p, import.meta.url).pathname;
const b = await chromium.launch({ executablePath: process.env.CHROME });
for (const scheme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: 1900, height: 1400 }, timezoneId: 'America/Denver', colorScheme: scheme, acceptDownloads: true });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-11-12T10:13:00-07:00') });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8123/');
  await p.evaluate(u => { location.href = u; }, bm); await p.clock.runFor(100);
  await p.waitForFunction(() => document.querySelector('#syllabuddy-panel')?.shadowRoot.querySelector('[data-w]'), null, { timeout: 8000 });
  const R = p.locator('#syllabuddy-panel'), log = (...a) => scheme === 'light' && console.log(...a);
  const dl = async click => { const [d] = await Promise.all([p.waitForEvent('download'), click()]); return d; };
  log('lock tag:', await R.locator('.tag.lock').allInnerTexts());
  await R.locator('.body > .item:has-text("Discussion 20") .chk').click();
  log('check-off → hidden:', await R.locator('.body > .item:has-text("Discussion 20")').count() === 0, '| undo bar:', await R.locator('.undo').count(), '| bars:', await R.locator('.plist div').first().innerText());
  await R.locator('#undo').click(); log('undo → back:', await R.locator('.body > .item:has-text("Discussion 20")').count());
  await R.locator('#done').check(); log('show done → done items shown:', await R.locator('.body > .item.done').count()); await R.locator('#done').uncheck();
  for (const w of [2, 4]) { await R.locator(`[data-w="${w}"]`).click(); log(`${w} wk:`, await R.locator('.plist div').first().innerText()); }
  await R.locator('[data-w="1"]').click();
  const ics = await dl(() => R.locator('#ics').click()); log('calendar file events:', (readFileSync(await ics.path(), 'utf8').match(/BEGIN:VEVENT/g) || []).length);
  const x = await dl(() => R.locator('#xlsx').click()); copyFileSync(await x.path(), out(`./map-${scheme}.xlsx`)); log('excel:', x.suggestedFilename());
  await p.locator('.panel').screenshot({ path: out(`./due-${scheme}.png`) });
  await R.locator('nav button[data-tab="grades"]').click(); await R.locator('details.grade summary').first().click();
  log('need on final:', await R.locator('details.grade[open] .needout').innerText());
  await p.locator('.panel').screenshot({ path: out(`./grades-${scheme}.png`) });
  await R.locator('nav button[data-tab="files"]').click();
  await p.waitForFunction(() => !document.querySelector('#syllabuddy-panel').shadowRoot.querySelector('#body').innerText.includes('Finding files'), null, { timeout: 15000 });
  log('files:', (await R.locator('.cset:has-text("HIST 2100") .meta').first().innerText()));
  const z = await dl(() => R.locator('.cset:has-text("HIST 2100") [data-zip]').click()); copyFileSync(await z.path(), out('./class.zip'));
  await p.locator('.panel').screenshot({ path: out(`./files-${scheme}.png`) });
  await R.locator('#gear').click();
  await R.locator('.cset:has(.meta:text("ECON 2010-002 Fall 2026 Principles of Economics")) [data-show]').uncheck();
  await R.locator('#gear').click(); await R.locator('nav button[data-tab="due"]').click();
  log('hide ECON → gone from chips:', !(await R.locator('.chips').innerText()).includes('ECON'));
  await R.locator('#gear').click(); await p.locator('.panel').screenshot({ path: out(`./settings-${scheme}.png`) });
  console.log(scheme, 'errors:', errs.length ? errs : 'none');
  await ctx.close();
}
await b.close();
