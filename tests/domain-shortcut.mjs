/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/domain-shortcut.mjs pairwise.json */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const fixture = JSON.parse(await readFile(process.argv[2]));
const inputHtml = process.env.PSV_TEST_HTML || new URL('../index.html', import.meta.url);
const html = (await readFile(inputHtml, 'utf8')).replace(
  /<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/(?:[^"]+\/)?([^"/]+\.js)"[^>]*><\/script>/g,
  (_, file) => '<script src="/vendor/' + file + '"></script>'
);
const server = createServer(async (req, res) => {
  if (req.url === '/?debug=1') { res.setHeader('Content-Type', 'text/html'); res.end(html); return; }
  try {
    if (!req.url.startsWith('/vendor/')) throw Error('not found');
    res.setHeader('Content-Type', 'text/javascript');
    res.end(await readFile(new URL('./vendor/' + basename(req.url), import.meta.url)));
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({
  executablePath: process.env.PSV_CHROMIUM,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/?debug=1');
  await page.setInputFiles('#gpv-files', [
    { name: '1UBQ.pdb', mimeType: 'text/plain', buffer: Buffer.from('EXPDTA    X-RAY DIFFRACTION\n' + fixture.query.pdb) },
    { name: '1D3Z.pdb', mimeType: 'text/plain', buffer: Buffer.from('EXPDTA    SOLUTION NMR\n' + fixture.target.pdb) }
  ]);
  await page.waitForFunction(() => window.__viewerDebug?.entries().length === 2 && window.__viewerDebug?.activeEntry()?.atoms.length > 0);
  await page.click('[data-gpv-tab="annotate"]');
  await page.fill('#gpv-goto', 'A:9');
  await page.click('#gpv-goto-run');
  await page.fill('#gpv-label-text', 'Keep this manual label');
  await page.click('#gpv-add-label');

  const state = () => page.evaluate(() => {
    const d = window.__viewerDebug;
    const active = d.activeEntry();
    const other = d.entries().find(item => item !== active);
    return { mode: document.querySelector('#gpv-color-mode').value, history: d.undoDepth(),
      labels: d.labelRecords().map(r => ({ text: r.text, kind: r.kind, resi: r.resi, color: r.color })),
      domains: d.domainSets(active, 'annotated').items.map(item => ({ name: item.name, color: item.color, tags: [...item.tags] })),
      otherDomains: d.domainSets(other, 'annotated').items.map(item => item.name) };
  });

  const before = await state();
  assert.equal(before.labels[0].resi, 9);
  assert.equal(before.labels[0].text, 'Keep this manual label');
  await page.fill('#gpv-domain-name', 'Example region');
  await page.fill('#gpv-domain-chain', 'ZZ');
  await page.fill('#gpv-domain-range', '6-16');
  await page.locator('#gpv-domain-colour').fill('#d63a28');
  await page.selectOption('#gpv-domain-scope', 'model');
  const quick = page.locator('#gpv-add-and-label-domain');
  await quick.click();
  assert.match(await page.locator('#gpv-state').textContent(), /No protein Cα atoms on chain ZZ/);
  assert.deepEqual(await state(), before);
  await page.fill('#gpv-domain-chain', 'A');
  await page.fill('#gpv-domain-range', '9000-9002');
  await quick.click();
  assert.match(await page.locator('#gpv-state').textContent(), /No observed Cα/);
  assert.deepEqual(await state(), before);
  await page.fill('#gpv-domain-range', '9');
  await quick.click();
  assert.match(await page.locator('#gpv-state').textContent(), /already has a text label/);
  assert.deepEqual(await state(), before);
  await page.fill('#gpv-domain-range', '6-16');
  await quick.click();

  const after = await state();
  assert.equal(after.mode, 'annotated');
  assert.equal(after.history, before.history + 1);
  assert.deepEqual(after.labels[0], before.labels[0], 'preserves the existing manual label');
  assert.equal(after.labels[1].text, 'Example region');
  assert.equal(after.labels[1].color, '#d63a28');
  assert.equal(after.labels[1].kind, 'domain');
  assert.ok(after.labels[1].resi >= 6 && after.labels[1].resi <= 16 && after.labels[1].resi !== 9);
  assert.deepEqual(after.domains, [{ name: 'Example region', color: '#d63a28', tags: Array.from({ length: 11 }, (_, i) => 'A|' + (i + 6)) }]);
  assert.deepEqual(after.otherDomains, [], 'This model scope does not affect the other model');
  if (process.env.PSV_EVIDENCE) {
    await page.click('[data-gpv-tab="models"]');
    await page.selectOption('#gpv-view-mode', 'single');
    await page.click('[data-gpv-tab="annotate"]');
    await page.click('#gpv-fit');
    await page.locator('#gpv-toasts .gpv-toast').first().waitFor({ state: 'hidden' });
    await page.locator('#gpv-domain-list').scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.PSV_EVIDENCE, animations: 'disabled' });
  }
  await page.click('#gpv-undo');
  assert.deepEqual(await state(), before, 'one undo restores label, domain and colour mode');
  await page.click('#gpv-redo');
  assert.deepEqual(await state(), after, 'one redo restores the combined action');
  assert.deepEqual(errors, []);
  console.log('PASS: invalid chain/range, existing-label protection, 11-residue domain with matching label colour, model-only scope, atomic undo/redo with colour scheme.');
} finally { await browser.close(); server.close(); }
