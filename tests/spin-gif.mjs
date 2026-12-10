/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/spin-gif.mjs pairwise.json */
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
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 1440, height: 960 } });
  const errors = [];
  const outsideRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
    if (route.request().url().startsWith('blob:')) return route.continue();
    outsideRequests.push(route.request().url());
    return route.abort();
  });
  await page.goto('http://127.0.0.1:' + server.address().port + '/?debug=1');
  await page.setInputFiles('#gpv-files', [{ name: 'Ubiquitin.pdb', mimeType: 'text/plain',
    buffer: Buffer.from('EXPDTA    X-RAY DIFFRACTION\n' + fixture.query.pdb) }]);
  await page.waitForFunction(() => window.__viewerDebug?.activeEntry()?.atoms.length > 0);
  await page.click('[data-gpv-tab="annotate"]');
  await page.fill('#gpv-domain-name', 'Loop region');
  await page.fill('#gpv-domain-chain', 'A');
  await page.fill('#gpv-domain-range', '6-16');
  await page.locator('#gpv-domain-colour').fill('#d63a28');
  await page.click('#gpv-add-and-label-domain');
  await page.fill('#gpv-screen-text', 'Ubiquitin spin');
  await page.click('#gpv-add-screen-text');
  await page.click('[data-gpv-tab="publish"]');
  const state = () => page.evaluate(() => {
    const d = window.__viewerDebug;
    return {
      camera: [...d.viewer.getView()],
      motion: document.querySelector('#gpv-motion').value,
      mode: document.querySelector('#gpv-color-mode').value,
      labelCount: d.labelRecords().length,
      undo: d.undoDepth()
    };
  });
  const before = await state();
  async function download() {
    const done = page.waitForEvent('download', { timeout: 90000 });
    await page.click('#gpv-spin-gif');
    const file = await done;
    assert.equal(file.suggestedFilename(), 'protein-spin.gif');
    const bytes = await readFile(await file.path());
    assert.equal(bytes.subarray(0, 6).toString(), 'GIF89a');
    assert.ok(bytes.length > 20000, 'nontrivial encoded size');
    return { file, bytes, width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) };
  }
  const withLegend = await download();
  assert.match(await page.locator('#gpv-state').textContent(), /36 frames.*colour legend included/);
  assert.deepEqual(await state(), before);
  await page.uncheck('#gpv-spin-gif-legend');
  const without = await download();
  assert.doesNotMatch(await page.locator('#gpv-state').textContent(), /legend included/);
  assert.equal(withLegend.width, without.width);
  assert.ok(withLegend.height > without.height, 'legend adds a separate footer rather than covering the rendering');
  assert.deepEqual(await state(), before);
  assert.equal(await page.locator('#gpv-video').isEnabled(), true, 'WebM remains ready');
  assert.deepEqual(errors, []);
  assert.deepEqual(outsideRequests, []);
  if (process.env.PSV_EVIDENCE) {
    await withLegend.file.saveAs(process.env.PSV_EVIDENCE);
    await without.file.saveAs(process.env.PSV_EVIDENCE + '.no-legend.gif');
  }
  console.log('PASS: local GIF downloads with/without legend, ' +
    withLegend.width + '×' + withLegend.height + ' vs ' + without.width + '×' + without.height +
    '; camera, motion, colour mode, labels, undo and WebM unchanged; no offsite requests.');
} finally { await browser.close(); server.close(); }
