/* Run after node tests/vendor.mjs: PSV_CHROMIUM=/usr/bin/chromium node tests/touch-label-drag.mjs pairwise.json */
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
  const width = Number(process.env.PSV_WIDTH) || 390;
  const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url + '/?debug=1');
  await page.setInputFiles('#gpv-files', [{
    name: 'Ubiquitin.pdb', mimeType: 'text/plain', buffer: Buffer.from('EXPDTA    X-RAY DIFFRACTION\n' + fixture.query.pdb)
  }]);
  await page.waitForFunction(() => window.__viewerDebug?.activeEntry()?.atoms.length > 0);
  const stage=page.locator('#gpv-stage');
  await page.tap('[data-gpv-tab="annotate"]');
  await page.fill('#gpv-goto','A:9');
  await page.tap('#gpv-goto-run');
  await page.fill('#gpv-label-text','Thr 9');
  await page.tap('#gpv-add-label');
  await page.selectOption('#gpv-label-style','plain');
  await stage.scrollIntoViewIfNeeded();
  const cdp=await page.context().newCDPSession(page);
  const touch=async(type,xy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:xy||[]});
  const camera=()=>page.evaluate(()=>window.__viewerDebug.viewer.getView());
  const label=()=>page.evaluate(() => {
    const d=window.__viewerDebug;
    const label=d.labelRecords()[0];
    const pos=d.labelScreenBox(label);
    return { x:pos.x-scrollX,y:pos.y-scrollY,offset:label.offset,residue:label.resi,steps:d.rememberedSteps() };
  });
  const before=await label();const cam=await camera();
  const pt=(x,y)=>({x:Math.round(x),y:Math.round(y),id:7});
  assert.ok(before.x>10&&before.x<width-10&&before.y>10&&before.y<810,JSON.stringify(before));
  const dx=before.x>width*0.55?-42:42;
  const dy=32;
  await touch('touchStart',[pt(before.x,before.y)]);
  for(const f of [0.25,0.5,0.75,1]) await touch('touchMove',[pt(before.x+dx*f,before.y+dy*f)]);
  await touch('touchEnd');
  const after=await label();
  assert.ok(Math.abs(after.x-before.x-dx)<3&&Math.abs(after.y-before.y-dy)<3,JSON.stringify({before,after,dx,dy}));
  assert.equal(after.residue,9);
  assert.equal(after.steps,before.steps+1);
  assert.deepEqual(await camera(),cam,'camera changed while moving label');
  assert.equal(await page.locator('#gpv-label-editor').isVisible(),false);
  if(process.env.PSV_EVIDENCE) await page.screenshot({path:process.env.PSV_EVIDENCE,animations:'disabled'});
  await page.touchscreen.tap(Math.round(after.x),Math.round(after.y));
  assert.equal(await page.locator('#gpv-label-editor').isVisible(),true);
  assert.equal((await label()).steps,after.steps);
  await page.locator('#gpv-undo').evaluate(e=>e.click());
  assert.deepEqual((await label()).offset,before.offset,'undo must restore exact label offset');
  await stage.scrollIntoViewIfNeeded();
  const r=await stage.boundingBox(), x=r.x+r.width*.22,y=r.y+r.height*.65;
  const blank=await page.evaluate(([x,y])=>!window.__viewerDebug.labelHitAt(x+scrollX,y+scrollY),[x,y]);assert.ok(blank);
  const preRotate=await camera();
  await touch('touchStart',[pt(x,y)]);
  for(const f of [0.25,0.5,0.75,1]) await touch('touchMove',[pt(x+52*f,y-34*f)]);
  await touch('touchEnd');
  assert.notDeepEqual(await camera(),preRotate,'drag away from text stopped rotating the model');
  assert.deepEqual(errors,[]);
  console.log('PASS: '+width+' px touch: direct drag over '+dx+','+dy+' px, stable camera and residue, one undo, tap to edit, normal rotation away from text.');
} finally {
  await browser.close(); server.close();
}
