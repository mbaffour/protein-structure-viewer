/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/multiple-alignment.mjs directory-containing-1UBQ-1D3Z-1A5R */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const folder = process.argv[2];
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
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url + '/?debug=1');
  await page.setInputFiles('#gpv-files', ['1UBQ.pdb', '1D3Z.pdb', '1A5R.pdb'].map(name => folder + '/' + name));
  await page.waitForFunction(() => document.querySelectorAll('#gpv-reference option').length === 3);
  await page.selectOption('#gpv-view-mode', 'overlay');
  await page.click('[data-gpv-tab="compare"]');
  const refs = await page.locator('#gpv-reference option').evaluateAll(options => options.map(o => ({ value: o.value, label: o.textContent })));
  await page.selectOption('#gpv-reference', refs.find(o => o.label.includes('1UBQ')).value);
  await page.click('#gpv-align');
  const rows = page.locator('#gpv-alignment-results tr');
  await rows.nth(1).waitFor();
  const cells = await rows.evaluateAll(rows => rows.map(row => [...row.querySelectorAll('th,td')].map(c => c.textContent)));
  assert.equal(cells.length, 2);
  for (const cell of cells) assert.equal(cell[1], '1UBQ.pdb');
  const close = cells.find(c => c[0] === '1D3Z.pdb');
  const divergent = cells.find(c => c[0] === '1A5R.pdb');
  assert.ok(close && Number(close[4]) < 1.0, JSON.stringify(cells));
  assert.ok(divergent && Number(divergent[4]) > 10 && /caution|large RMSD/.test(divergent[7]), JSON.stringify(cells));
  assert.deepEqual(errors, []);
  console.log('PASS: 3 loaded models, 1 reference and 2 separate fits. ' +
    '1D3Z ' + close[4] + ' Å, ' + divergent[0] + ' ' + divergent[4] + ' Å with caution.');
} finally {
  await browser.close();
  server.close();
}
