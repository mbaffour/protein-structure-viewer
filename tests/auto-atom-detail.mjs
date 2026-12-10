/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/auto-atom-detail.mjs pairwise.json */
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
  const camera = () => page.evaluate(() => window.__viewerDebug.viewer.getView());
  const atoms = () => page.evaluate(() => {
    const e = window.__viewerDebug.activeEntry();
    const count = e.atoms.filter(a => a.style?.stick && !a.hetflag).length;
    return { count, total: e.atoms.length, cartoon: e.atoms.some(a => a.style?.cartoon) };
  });
  const zoom = factor => page.evaluate(factor => {
    const v=window.__viewerDebug.viewer;
    v.zoom(factor); v.render();
  }, factor);
  await page.click('[data-gpv-tab="annotate"]');
  await page.fill('#gpv-goto', 'A:9');
  await page.click('#gpv-goto-run');
  await page.click('[data-gpv-tab="appearance"]');
  await page.selectOption('#gpv-style', 'cartoon');
  const control = page.locator('#gpv-auto-atom-detail');
  assert.equal(await control.isChecked(), false);
  assert.equal((await atoms()).count, 0);
  const selectedCamera = await camera();
  await control.check();
  const status = page.locator('#gpv-auto-atom-detail-status');
  await status.filter({ hasText: 'Close-up: sticks around THR A:9' }).waitFor({ timeout: 8000 });
  assert.deepEqual(await camera(), selectedCamera, 'turning on detail does not reframe');
  const visible = await atoms();
  assert.ok(visible.count > 20 && visible.count < visible.total && visible.cartoon, JSON.stringify(visible));
  if (process.env.PSV_EVIDENCE) await page.screenshot({ path: process.env.PSV_EVIDENCE, animations: 'disabled' });
  await zoom(0.1);
  await status.filter({ hasText: 'Zoom in to show nearby atoms' }).waitFor({ timeout: 8000 });
  assert.equal((await atoms()).count, 0);
  await zoom(10);
  await status.filter({ hasText: 'Close-up: sticks around THR A:9' }).waitFor({ timeout: 8000 });
  assert.ok((await atoms()).count > 20);
  await control.uncheck();
  assert.equal((await atoms()).count, 0);
  assert.deepEqual(errors, []);
  console.log('PASS: opt-in, shows nearby atom sticks over the existing cartoon, preserves camera on toggle, removes sticks on zoom-out, restores detail on zoom-in, and clears when off.');
} finally {
  await browser.close();
  server.close();
}
