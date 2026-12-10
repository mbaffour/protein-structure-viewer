/* Run: node tests/vendor.mjs && node tests/named-region-legend.mjs <1UBQ.pdb> [evidence.png]. */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, copyFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const [fixture, evidence] = process.argv.slice(2);
if (!fixture) throw new Error('Pass a 1UBQ PDB fixture (with chain A residues 8–12).');
const src = process.env.PSV_TEST_HTML || new URL('../index.html', import.meta.url);
const serve = createServer(async(req,res) => {
 try {
   if (req.url === '/') {
     const html = (await readFile(src, 'utf8')).replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/(?:[^"]+\/)?([^"/]+\.js)"[^>]*><\/script>/g, (_, file) => '<script src="/vendor/' + file + '"></script>');
     res.setHeader('Content-Type','text/html');res.end(html);
   } else if (/^\/vendor\/[A-Za-z0-9.-]+$/.test(req.url)) {
     res.setHeader('Content-Type','text/javascript');res.end(await readFile(new URL('.' + req.url, import.meta.url)));
   } else res.writeHead(404).end();
 } catch(e) {res.writeHead(500).end(e.message);}
});
await new Promise(r=>serve.listen(0,'127.0.0.1',r));
const browser = await chromium.launch({executablePath: process.env.PSV_CHROMIUM,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try {
 const p = await browser.newPage({acceptDownloads:true,viewport:{width:1380,height:1000}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:'+serve.address().port);
 await p.setInputFiles('#gpv-files',fixture);
 await p.locator('#gpv-list .gpv-entry').first().waitFor();
 const tab = name=>p.click('[data-gpv-tab="'+name+'"]');
 await tab('annotate');
 async function domain(name, chain, range) {
   await p.fill('#gpv-domain-name',name);await p.fill('#gpv-domain-chain',chain);
   await p.fill('#gpv-domain-range',range);await p.click('#gpv-add-domain');
 }
 await domain('Named loop','A','8-12');
 await domain('Absent chain','Z','15-22');
 await p.click('#gpv-domain-paint');
 await tab('publish');
 await p.check('#gpv-legend-regions-only');
 const text = await p.inputValue('#gpv-legend-key-text');
 assert.match(text,/Named loop/);assert.doesNotMatch(text,/Absent chain/);
 const dl = async id=>{const [file] = await Promise.all([p.waitForEvent('download',{timeout:45000}),p.click(id)]); return file.path();};
 const svg = await readFile(await dl('#gpv-legend-key-svg'),'utf8');
 assert.match(svg,/>Named loop<\/text>/);assert.doesNotMatch(svg,/Absent chain/);
 const png = await readFile(await dl('#gpv-legend-key'));
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 const figureSvg = await readFile(await dl('#gpv-svg'),'utf8');
 assert.match(figureSvg,/>Named loop<\/text>/);assert.doesNotMatch(figureSvg,/Absent chain/);
 const figurePng = await dl('#gpv-image');
 assert.equal((await readFile(figurePng)).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 if (evidence) await copyFile(figurePng,evidence);
 const scene = await readFile(await dl('#gpv-save-scene'));
 assert.equal(JSON.parse(scene).settings.legendRegionsOnly,true);
 await p.uncheck('#gpv-legend-regions-only');
 await p.setInputFiles('#gpv-load-scene',{name:'scene.json',mimeType:'application/json',buffer:scene});
 await p.waitForFunction(() => document.querySelector('#gpv-legend-regions-only').checked);
 await tab('appearance');
 await p.selectOption('#gpv-color-mode','chain');
 await tab('publish');
 assert.equal(await p.inputValue('#gpv-legend-key-text'),'');
 assert.match(await p.getAttribute('#gpv-legend-key-text','placeholder'),/No named regions/);
 await p.uncheck('#gpv-legend-regions-only');
 assert.match(await p.inputValue('#gpv-legend-key-text'),/Chain:.*A/);
 assert.deepEqual(errors,[]);
 console.log('PASS: scoped named-domain legend excludes absent chain, standalone key PNG and SVG, full figure PNG and SVG, focused empty state, default chain legend restored, scene preference round-trip.');
} finally {await browser.close();serve.close();}
