/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/save-view-png.mjs pairwise.json */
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
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/?debug=1');
  await page.click('#gpv-save-view-png');
  assert.match(await page.locator('#gpv-state').textContent(), /Show a model/);
  await page.setInputFiles('#gpv-files', [{ name: 'Ubiquitin.pdb', mimeType: 'text/plain',
    buffer: Buffer.from('EXPDTA    X-RAY DIFFRACTION\n' + fixture.query.pdb) }]);
  await page.waitForFunction(() => window.__viewerDebug?.activeEntry()?.atoms.length > 0);
  await page.click('[data-gpv-tab="annotate"]');
  const camera = () => page.evaluate(() => window.__viewerDebug.viewer.getView());
  const snapshot = () => page.evaluate(() => {
    const viewer = window.__viewerDebug.viewer; viewer.render();
    return viewer.getCanvas().toDataURL('image/png');
  });
  const initial = await camera();
  await page.fill('#gpv-goto', 'A:9');
  await page.click('#gpv-goto-run');
  await page.waitForTimeout(300);
  const framed = await camera();
  assert.notDeepEqual(framed, initial);
  const noAnnotation = await snapshot();
  await page.fill('#gpv-label-text', 'Residue 9 · flexible loop');
  await page.click('#gpv-add-label');
  const residueLabel = await snapshot();
  assert.notEqual(residueLabel, noAnnotation, 'residue label changes the canvas pixels');
  await page.fill('#gpv-screen-text', 'Ubiquitin · residue 9');
  await page.click('#gpv-add-screen-text');
  const labelled = await snapshot();
  assert.notEqual(labelled, residueLabel, 'screen text changes the canvas pixels');
  assert.deepEqual(await camera(), framed);

  const done = page.waitForEvent('download');
  await page.click('#gpv-save-view-png');
  const file = await done;
  assert.equal(file.suggestedFilename(), 'protein-current-view.png');
  const png = await readFile(await file.path());
  assert.deepEqual(png, Buffer.from(labelled.split(',')[1], 'base64'), 'downloads the exact zoomed canvas bytes, including both labels');
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  const width = png.readUInt32BE(16); const height = png.readUInt32BE(20);
  assert.ok(width > 200 && height > 100);
  assert.deepEqual(await camera(), framed, 'download does not move or zoom the camera');
  assert.deepEqual(errors, []);
  if (process.env.PSV_EVIDENCE) await file.saveAs(process.env.PSV_EVIDENCE);
  console.log('PASS: no-model feedback; exact zoomed PNG (' + width + ' × ' + height + '); residue label and screen text affect captured pixels; camera unchanged.');
} finally { await browser.close(); server.close(); }
