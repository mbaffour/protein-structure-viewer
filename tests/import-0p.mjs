/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/import-0p.mjs pairwise.json independent_rmsd */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const response = JSON.parse(await readFile(process.argv[2]));
const expectedRmsd = Number(process.argv[3]);
assert.ok(Number.isFinite(expectedRmsd), "Pass the independent reference RMSD from tests/reference-import-0p.py.");
const html = (await readFile(new URL('../index.html', import.meta.url), 'utf8')).replace(
  /<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/(?:[^"]+\/)?([^"/]+\.js)"[^>]*><\/script>/g,
  (_, file) => '<script src="/vendor/' + file + '"></script>'
);
const server = createServer(async (req, res) => {
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html'); res.end(html); return; }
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
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']
});
try {
  const page = await browser.newPage({ acceptDownloads: true });
  const errors = [], offsite = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    if (route.request().url().startsWith(url + '/')) return route.continue();
    offsite.push(route.request().url());
    return route.abort();
  });
  await page.goto(url);
  await page.setInputFiles('#gpv-files', ['query', 'target'].map(side => ({
    name: response[side].id + '.pdb', mimeType: 'text/plain', buffer: Buffer.from((response[side].id === '1UBQ' ? 'EXPDTA    X-RAY DIFFRACTION\n' : 'EXPDTA    SOLUTION NMR\n') + response[side].pdb)
  })));
  await page.waitForFunction(() => document.querySelectorAll('#gpv-reference option').length === 2);
  await page.selectOption('#gpv-view-mode', 'overlay');
  await page.click('[data-gpv-tab="compare"]');
  const [ref, target] = await page.locator('#gpv-reference option').evaluateAll(els => els.map(el => el.value));
  const state = page.locator('#gpv-import-alignment-state');
  const rows = page.locator('#gpv-alignment-results tr');
  const send = data => page.setInputFiles('#gpv-import-alignment-file', {
    name: 'alignment.json', mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data))
  });
  const ready = text => state.filter({ hasText: text }).waitFor();
  await page.selectOption('#gpv-reference', ref);
  const networkBefore = offsite.length;
  await send(response);
  await ready('Imported 0p pairs');
  const cells = await rows.first().locator('th,td').allTextContents();
  assert.equal(Number(cells[2]), response.aligned);
  assert.ok(Math.abs(Number(cells[4]) - expectedRmsd) <= 0.0005, JSON.stringify(cells));
  const coverage = len => response.aligned + '/' + len + ' (' + (100 * response.aligned / len).toFixed(1) + '%)';
  assert.ok(cells[7].includes('reference ' + coverage(response.query.L) + ', target ' + coverage(response.target.L)));
  assert.equal(offsite.length, networkBefore);
  if (process.env.PSV_EVIDENCE) {
    await state.scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await page.screenshot({ path: process.env.PSV_EVIDENCE, animations: 'disabled' });
  }
  const downloadPromise = page.waitForEvent('download');
  await page.click('#gpv-alignment-csv');
  const download = await downloadPromise;
  const csv = await readFile(await download.path(), 'utf8');
  assert.match(csv, /"reference_chain_ca","target_chain_ca"/);
  assert.ok(csv.endsWith('"' + response.query.L + '","' + response.target.L + '"'));
  await page.selectOption('#gpv-reference', target);
  await send(response);
  await ready('does not match');
  // Rejecting an import must not overwrite the alignment that was already on screen.
  assert.deepEqual(await rows.first().locator('th,td').allTextContents(), cells);
  await page.selectOption('#gpv-reference', ref);
  const duplicate = structuredClone(response);
  duplicate.path[1] = duplicate.path[0];
  await send(duplicate);
  await ready('in order, unique');
  assert.deepEqual(await rows.first().locator('th,td').allTextContents(), cells);
  await send('{invalid');
  await ready('not valid JSON');
  assert.equal(await rows.count(), 1);
  await page.click('#gpv-restore');
  assert.equal(await rows.count(), 0);
  await page.click('#gpv-align');
  assert.equal(await rows.count(), 1);
  assert.doesNotMatch(await rows.first().textContent(), /0p pairs/);
  const baseline = await rows.first().locator('th,td').allTextContents();
  console.log('Existing sequence-aware fit: ' + baseline[2] + ' pairs, ' + baseline[4] + ' Å, ' + baseline[3] + ' identity.');
  assert.deepEqual(errors, []);
  console.log('PASS: public 0p fit, coverage, CSV, local import, reversed-reference rejection, duplicate rejection, malformed JSON, restore, standard fit');
  console.log('0p RMSD: ' + response.superposition.rmsd + ' Å; viewer RMSD: ' + cells[4] + ' Å; independent least-squares RMSD: ' + expectedRmsd + ' Å');
} finally {
  await browser.close();
  server.close();
}
