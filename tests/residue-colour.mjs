/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/residue-colour.mjs pairwise.json */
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
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    window.psvHaloSentinel = [];
    const save = CanvasRenderingContext2D.prototype.strokeText;
    CanvasRenderingContext2D.prototype.strokeText = function(text, ...rest) {
      if (text === 'Thr 9') window.psvHaloSentinel.push({ alpha: this.getImageData(0, 0, 1, 1).data[3], width: this.lineWidth });
      return save.call(this, text, ...rest);
    };
  });
  await page.goto(url + '/?debug=1');
  await page.setInputFiles('#gpv-files', [{
    name: 'Ubiquitin.pdb', mimeType: 'text/plain', buffer: Buffer.from('EXPDTA    X-RAY DIFFRACTION\n' + fixture.query.pdb)
  }]);
  await page.waitForFunction(() => window.__viewerDebug?.activeEntry()?.atoms.length > 0);
  await page.click('[data-gpv-tab="annotate"]');
  const apply = page.locator('#gpv-picked-residue-apply');
  const clear = page.locator('#gpv-picked-residue-clear');
  assert.equal(await apply.isDisabled(), true);
  await page.fill('#gpv-goto','A:9');
  await page.click('#gpv-goto-run');
  await page.keyboard.press('l');
  await page.locator('#gpv-label-editor').waitFor();
  await page.locator('#gpv-label-editor [aria-label="Close the editor"]').click();
  assert.equal(await apply.isEnabled(), true);
  const picker = page.locator('#gpv-picked-residue-colour');
  await picker.fill('#d31b8a');
  await apply.click();
  const records = () => page.evaluate(() => window.__viewerDebug.selectionRecords().map(({chain,residues,action,color}) => ({chain,residues,action,color})));
  assert.deepEqual(await records(), [{ chain: 'A', residues: [9], action: 'paint', color: '#d31b8a' }]);
  assert.match(await page.locator('#gpv-picked-residue-note').textContent(), /THR A:9.*#d31b8a/);
  await page.fill('#gpv-label-text','Thr 9');
  await page.click('#gpv-add-label');
  await page.selectOption('#gpv-label-style','plain');
  assert.deepEqual(await page.evaluate(() => window.__viewerDebug.labelRecords().map(l => [l.resi,l.text])), [[9,'Thr 9']]);
  if (process.env.PSV_EVIDENCE) {
    await apply.scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.PSV_EVIDENCE, animations: 'disabled' });
  }
  await clear.click();
  assert.deepEqual(await records(), []);
  await page.click('#gpv-undo');
  assert.deepEqual(await records(), [{ chain: 'A', residues: [9], action: 'paint', color: '#d31b8a' }]);
  await page.click('[data-gpv-tab="publish"]');
  const svgDownload = page.waitForEvent('download');
  await page.click('#gpv-svg');
  const svg = await readFile(await (await svgDownload).path(), 'utf8');
  const proof = await page.evaluate(svg => {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const t = [...doc.querySelectorAll('text')].find(t => t.textContent === 'Thr 9');
    return t ? { stroke: t.getAttribute('stroke'), rect: Boolean(t.parentElement.querySelector('rect')) } : null;
  },svg);
  assert.deepEqual(proof, { stroke: null, rect: false });
  await page.click('[data-gpv-tab="annotate"]');
  await page.selectOption('#gpv-label-style', 'outline');
  await page.waitForFunction(() => window.psvHaloSentinel.length > 0);
  assert.ok(await page.evaluate(() => window.psvHaloSentinel.every(s => s.alpha === 0 && s.width > 0)));
  await page.click('[data-gpv-tab="publish"]');
  const outlinedDownload = page.waitForEvent('download');
  await page.click('#gpv-svg');
  const outlined = await readFile(await (await outlinedDownload).path(), 'utf8');
  const halo = await page.evaluate(svg => {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const t = [...doc.querySelectorAll('text')].find(t => t.textContent === 'Thr 9');
    return t && t.hasAttribute('stroke') && t.getAttribute('paint-order') === 'stroke fill' && !t.parentElement.querySelector('rect');
  }, outlined);
  assert.equal(halo, true);
  assert.deepEqual(errors, []);
  console.log('PASS: persistent selected-residue controls work after closing the picker card; exact THR A:9 colour, separate text label, clear/undo; plain SVG has neither outline nor background; optional outlined text is stroked on the live canvas and exports as editable SVG without a box.');
} finally {
  await browser.close();
  server.close();
}
