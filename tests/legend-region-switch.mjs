/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/legend-region-switch.mjs pairwise.json */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { basename, resolve, sep } from 'node:path';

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
  const out = resolve(process.env.PSV_EVIDENCE_DIR || 'test-output/region-legend') + sep;
  await mkdir(out, { recursive: true });
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/?debug=1');
  await page.setInputFiles('#gpv-files', [{name:'1UBQ.pdb',mimeType:'text/plain',buffer:Buffer.from('EXPDTA    X-RAY DIFFRACTION\n'+fixture.query.pdb)}]);
  await page.waitForFunction(() => window.__viewerDebug?.activeEntry()?.atoms.length > 0);
  const tab=name=>page.click('[data-gpv-tab="'+name+'"]');
  await tab('annotate');
  await page.fill('#gpv-domain-name','N-terminal β-hairpin');
  await page.fill('#gpv-domain-chain','A');
  await page.fill('#gpv-domain-range','2-16');
  await page.locator('#gpv-domain-colour').fill('#087f8c');
  await page.selectOption('#gpv-domain-scope','model');
  await page.click('#gpv-add-and-label-domain');
  await page.fill('#gpv-goto','A:48'); await page.click('#gpv-goto-run');
  await page.locator('#gpv-picked-residue-colour').fill('#cc2578');
  await page.click('#gpv-picked-residue-apply');
  await page.fill('#gpv-label-text','Lys48');
  await page.click('#gpv-add-label');
  await page.selectOption('#gpv-label-style','plain');
  await tab('appearance');
  await page.selectOption('#gpv-background','white');
  await tab('annotate');
  await page.click('#gpv-fit');
  const rows=page.locator('#gpv-label-list .gpv-entry');
  for (let i=0;i<3;i++) await rows.nth(0).getByRole('button',{name:'Move label right',exact:true}).click();
  for (let i=0;i<3;i++) await rows.nth(1).getByRole('button',{name:'Move label left',exact:true}).click();
  const labels=await page.evaluate(()=>window.__viewerDebug.labelRecords().map(({text,resi,kind,color})=>({text,resi,kind,color})));
  assert.equal(labels.filter(l=>l.text==='N-terminal β-hairpin' && l.resi>=2&&l.resi<=16&&l.color==='#087f8c').length,1);
  assert.equal(labels.filter(l=>l.text==='Lys48'&&l.resi===48).length,1);
  const selected=await page.evaluate(()=>{const d=window.__viewerDebug;const e=d.activeEntry();return {atom:e.atoms.find(a=>a.atom==='CA'&&a.resi===48).resn,overrides:d.selectionRecords().map(r=>[r.chain,r.residues,r.color]), domains:d.domainSets(e,'annotated').items.map(r=>[r.name,r.tags.size,r.color])};});
  assert.deepEqual(selected,{atom:'LYS',overrides:[['A',[48],'#cc2578']],domains:[['N-terminal β-hairpin',15,'#087f8c']]});
  await page.locator('#gpv-picked-residue-apply').scrollIntoViewIfNeeded();
  await page.screenshot({path:out+'Regions_On_Structure.png',animations:'disabled'});
  await tab('publish');
  await page.check('#gpv-legend-regions-only');
  let legend=await page.inputValue('#gpv-legend-key-text');
  assert.match(legend,/N-terminal β-hairpin/);
  assert.doesNotMatch(legend,/Lys48/);
  await page.selectOption('#gpv-journal','85|300|7');
  async function download(selector,name) {
    const promise=page.waitForEvent('download',{timeout:60000});
    await page.click(selector);
    const file=await promise; await file.saveAs(out+name);
    return await readFile(out+name);
  }
  const included=(await download('#gpv-svg','With_Region_Swatch.svg')).toString();
  assert.match(included,/>Regions<\/text>/);
  assert.equal((included.match(/>N-terminal β-hairpin<\/text>/g)||[]).length,2);
  const mode=await page.inputValue('#gpv-color-mode');
  await page.uncheck('#gpv-legend-include-regions');
  assert.equal(await page.inputValue('#gpv-color-mode'),mode);
  assert.equal(await page.inputValue('#gpv-legend-key-text'),'');
  const omitted=(await download('#gpv-svg','Without_Region_Swatch.svg')).toString();
  assert.doesNotMatch(omitted,/id="legend"/);
  assert.equal((omitted.match(/>N-terminal β-hairpin<\/text>/g)||[]).length,1);
  assert.match(omitted,/>Lys48<\/text>/);
  const molecules=[included,omitted].map(x=>x.match(/<image[^>]*>/)?.[0]);
  assert.ok(molecules[0]&&molecules[1]);
  assert.equal(molecules[0],molecules[1],'toggle must not change rendered structure or region colours');
  const png=await download('#gpv-image','Without_Region_Swatch.png');
  assert.equal(png.subarray(1,4).toString(),'PNG');
  await page.locator('#gpv-legend-include-regions').scrollIntoViewIfNeeded();
  await page.screenshot({path:out+'Export_Legend_Control.png',animations:'disabled'});
  const scene=await download('#gpv-save-scene','Region_Example.scene.json');
  assert.equal(JSON.parse(scene).settings.legendIncludeRegions,false);
  await page.check('#gpv-legend-include-regions');
  await page.setInputFiles('#gpv-load-scene',{name:'scene.json',mimeType:'application/json',buffer:scene});
  await page.waitForFunction(()=>!document.querySelector('#gpv-legend-include-regions').checked);
  assert.deepEqual(errors,[]);
  console.log('PASS: optional region legend, structure raster byte-identical, both labels kept, native PNG/SVG and scene round-trip.');
} finally {await browser.close();server.close();}
