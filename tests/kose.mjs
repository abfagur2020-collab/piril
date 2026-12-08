// Sürekli köşe: Chromium'da corner-shape kuralları eklenir; Safari yolunda (window.__sqPoly) öğeler clip-path ile kırpılır,
// sabit kartta kenarlık SVG katmanı olur, rengi canlı değişen şıkta gerçek kenarlık kalır, dışa taşan ✓ rozeti olan şık kırpılmaz.
// Daire ve hap şekilleri dokunulmaz. Liquid Glass: Chromium'da kırılma filtresi (lgx). Çalıştır: node tests/kose.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const srv = createServer(async (req, res) => { const p = new URL(req.url, 'http://x').pathname; if (p === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(await readFile(new URL('../index.html', import.meta.url))); } if (p.startsWith('/js/') && !p.includes('..')) { try { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); return res.end(await readFile(new URL('..' + p, import.meta.url))); } catch {} } res.writeHead(404); res.end(); }).listen(0);
const url = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch(), errors = [];
const open = async poly => {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }] });
  p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.on('pageerror', e => errors.push(String(e)));
  await p.addInitScript(x => { localStorage.setItem('piril-hos', '1'); if (x) window.__sqPoly = 1; }, poly);
  await p.goto(url); await p.waitForFunction(() => typeof sqPath === 'function'); return p;
};
try {
  // Eğri: köşesiz kutu düz dikdörtgen; köşeli kutu kapalı yol, tepe noktası dairesel köşeyle aynı yerde
  const pg = await open(0);
  const g = await pg.evaluate(() => {
    const p = new Path2D(sqPath(100, 60, [12, 12, 12, 12])), c = document.createElement('canvas').getContext('2d');
    const a = 12 - 12 / Math.SQRT2; // dairesel köşenin 45° noktası
    return { rect: sqPath(100, 60, [0, 0, 0, 0]), apexIn: c.isPointInPath(p, a + .4, a + .4), apexOut: c.isPointInPath(p, a - .6, a - .6), mid: c.isPointInPath(p, 50, 30), corner: c.isPointInPath(p, .5, .5) };
  });
  assert.equal(g.rect, 'M100 0L100 60L0 60L0 0Z');
  assert.deepEqual([g.apexIn, g.apexOut, g.mid, g.corner], [true, false, true, false], 'tepe noktası dairesel köşeyle aynı');
  // Chromium: yerel kural, kırpma yok; cam çubukta kırılma
  assert.equal(await pg.evaluate(() => SQ_NATIVE), true);
  assert.match(await pg.evaluate(() => document.getElementById('sqcss').textContent), /\.btn\{corner-shape:superellipse\(1\.8\);border-radius:16px\}/);
  assert.equal(await pg.evaluate(() => getComputedStyle(document.querySelector('.btn')).cornerShape), 'superellipse(1.8)');
  assert.equal(await pg.evaluate(() => [...document.querySelectorAll('*')].some(e => e.style.clipPath)), false);
  assert.equal(await pg.evaluate(() => document.querySelector('nav').classList.contains('lgx') && !!document.getElementById('lgref')), true, 'kırılma filtresi');
  // Safari yolu
  const p = await open(1);
  assert.equal(await p.evaluate(() => SQ_NATIVE), false);
  await p.goto(url + '#ayarlar'); await p.waitForSelector('.sec'); await p.waitForTimeout(200);
  const sec = await p.evaluate(() => { const e = document.querySelector('.sec'); return [e.style.clipPath.startsWith('path('), e.style.borderColor, e.style.backgroundImage.startsWith('url("data:image/svg+xml')]; });
  assert.deepEqual(sec, [true, 'transparent', true], 'kart: kırpılır, kenarlık SVG');
  assert.equal(await p.evaluate(() => !!document.querySelector('nav').style.clipPath || !!document.querySelector('nav .pill').style.clipPath), false, 'hap şekline dokunulmaz');
  // Soru: yanlış cevap; doğru şıkta ✓ var ve kırpılmaz, yanlış şık kırpılır ama kenarlığı gerçek (rengi canlı)
  await p.goto(url + '#ana'); await p.evaluate(() => { const id = Object.keys(QUESTIONS).find(k => QUESTIONS[k].t === 'mc'); start([id], '1-1'); }); await p.waitForFunction(() => C && C.q && C.q.t === 'mc');
  await p.evaluate(() => { C.ans = (C.q.a + 1) % C.q.o.length; check(); }); await p.waitForTimeout(700);
  const o = await p.evaluate(() => { const g = document.querySelector('.opt.good'), b = document.querySelector('.opt.bad'); return [!!g.querySelector('.tick'), g.style.clipPath, b.style.clipPath.startsWith('path('), b.style.borderColor, getComputedStyle(b).borderTopColor === getComputedStyle(b).borderBottomColor && getComputedStyle(b).borderTopColor !== 'rgba(0, 0, 0, 0)']; });
  assert.deepEqual(o, [true, '', true, '', true], 'şıklar');
  // Keskin alt gölgeli köşeli öğede gölge kırpma yoluna eklenir (iki alt yol): yanlış şıkkın 0 3px 0 alt gölgesi.
  // (v2.4.1'den beri .btn hap biçimli cam düğme, keskin dış gölgesi yok: #nx hap olduğu için kırpılmaz.)
  assert.equal(await p.evaluate(() => (document.querySelector('.opt.bad').style.clipPath.match(/M/g) || []).length), 2, 'gölge kırpılmaz');
  assert.equal(await p.evaluate(() => document.querySelector('#nx').style.clipPath), '', 'hap düğmeye dokunulmaz');
  assert.deepEqual(errors, []);
  console.log('Hepsi geçti');
} catch (e) { console.error('BAŞARISIZ:', e.message, errors); process.exitCode = 1; }
finally { await browser.close(); srv.close(); }
