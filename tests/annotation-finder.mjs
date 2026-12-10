/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/annotation-finder.mjs pairwise.json */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const fixture = JSON.parse(await readFile(process.argv[2]));
const html = (await readFile(new URL('../index.html', import.meta.url), 'utf8')).replace(
  /<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/(?:[^"]+\/)?([^"/]+\.js)"[^>]*><\/script>/g,
  (_, file) => '<script src="/vendor/' + file + '"></script>'
);
const server = createServer(async (req, res) => {
  if (req.url === '/?debug=1') { res.setHeader('Content-Type', 'text/html'); res.end(html); return; }
  try {
    if (!req.url.startsWith('/vendor/')) throw Error('not found');
    const data = await readFile(new URL('./vendor/' + basename(req.url), import.meta.url));
    res.setHeader('Content-Type', 'text/javascript'); res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({
  executablePath: process.env.PSV_CHROMIUM,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url + '/?debug=1');
  await page.setInputFiles('#gpv-files', [{
    name: 'Ubiquitin.pdb', mimeType: 'text/plain', buffer: Buffer.from('EXPDTA    X-RAY DIFFRACTION\n' + fixture.query.pdb)
  }]);
  await page.waitForFunction(() => window.__viewerDebug?.activeEntry()?.atoms.length > 0);
  await page.click('[data-gpv-tab="annotate"]');
  await page.fill('#gpv-screen-text', 'A. Ubiquitin overview');
  await page.click('#gpv-add-screen-text');
  await page.selectOption('#gpv-annotation-type', 'callout');
  await page.fill('#gpv-annotation-text', 'Flexible loop');
  await page.click('#gpv-annotate');
  await page.locator('#gpv-stage').scrollIntoViewIfNeeded();
  const projected = await page.evaluate(() => {
    const d = window.__viewerDebug;
    const atom = d.activeEntry().atoms.find(a => a.resi === 9 && a.atom === 'CA');
    const p = d.viewer.modelToScreen(atom);
    return [Math.round(p.x - scrollX), Math.round(p.y - scrollY)];
  });
  await page.mouse.move(...projected); await page.mouse.down(); await page.waitForTimeout(80); await page.mouse.up();
  const rows = page.locator('#gpv-annotation-list .gpv-entry');
  await rows.nth(1).waitFor();
  await page.click('#gpv-annotate');
  const search = page.locator('#gpv-annotation-search');
  const count = page.locator('#gpv-annotation-count');
  await search.fill('does not exist');
  assert.equal(await rows.count(), 0);
  assert.match(await count.textContent(), /0 of 2 annotations.*no matches/);
  await page.click('#gpv-annotation-reset-filter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'gpv-annotation-search');
  assert.equal(await rows.count(), 2);
  await page.selectOption('#gpv-annotation-filter', 'screen');
  assert.equal(await rows.count(), 1);
  assert.equal(await rows.locator('[data-control="anchor"]').count(), 0);
  await page.selectOption('#gpv-annotation-filter', 'callout');
  await search.fill('UBIQUITIN flexible');
  assert.match(await count.textContent(), /1 of 2 annotations/);
  assert.equal(await rows.count(), 1);
  assert.equal(await rows.locator('input[type="text"]').inputValue(), 'Flexible loop');
  await rows.first().scrollIntoViewIfNeeded();
  if (process.env.PSV_EVIDENCE) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: process.env.PSV_EVIDENCE, animations: 'disabled' });
  }
  const history = () => page.evaluate(() => {
    const d = window.__viewerDebug;
    return { undo: d.undoDepth(), measurement: d.measurementRecords().length, residue: d.selectedResidue() };
  });
  const before = await history();
  await rows.locator('[data-control="anchor"]').click();
  assert.match(await page.locator('#gpv-state').textContent(), /Annotation anchor: Ubiquitin.*A:\d+/);
  assert.deepEqual(await history(), before);
  await page.click('[data-gpv-tab="publish"]');
  const finished = page.waitForEvent('download');
  await page.click('#gpv-save-scene');
  const saved = JSON.parse(await readFile(await (await finished).path()));
  assert.deepEqual(saved.annotations.map(a => a.text), ['A. Ubiquitin overview', 'Flexible loop']);
  assert.deepEqual(errors, []);
  console.log('PASS: add screen text and residue callout; search text/model; kind filter; no-matches status; mouse/keyboard focus reset; jump without recording undo, measurement, or residue selection; scene retains both annotations.');
} finally {
  await browser.close();
  server.close();
}
