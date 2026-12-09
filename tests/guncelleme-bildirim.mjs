// Güncelleme bildirimi (kullanıcı güncellemenin olup olmadığını bilsin):
// 1. Yeni sürüm -> "Yeni sürüm geldi · Yenile"; Yenile'ye basınca çubuğun içi soldan dolar ("Yenileniyor…"),
//    sayfa yenilenince "✓ Güncelleme tamamlandı · Sürüm X" + "uygulamayı kapatıp yeniden aç" bildirimi; Tamam kapatır, bir daha çıkmaz.
// 2. Arka planda sessizce yeni sürüme geçildiyse (kayıtlı sürüm eskiyse) açılışta aynı bildirim; ilk kurulumda bildirim yok.
// 3. Açık uygulamaya geri dönülünce (visibilitychange) güncelleme denetlenir; 1 dakikadan sık değil.
// 4. Hareket azaltma: dolum anında, yenileme yine olur.
// Çalıştır: node tests/guncelleme-bildirim.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let swVer = 1;
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname, rel = decodeURIComponent(p === '/' ? '/index.html' : p);
  fs.readFile(path.join(root, rel), (e, b) => {
    if (e) { r.writeHead(404); return r.end(); }
    const body = rel === '/sw.js' ? Buffer.from(b.toString('utf8') + `\n// bump-${swVer}\n`) : b;
    r.writeHead(200, { 'content-type': types[path.extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch();
const errors = [];
const VER = await (async () => { const src = fs.readFileSync(path.join(root, 'js/ui-kit.js'), 'utf8'); return /version:\s*'([\d.]+)'/.exec(src)[1]; })();

async function ctxAc(name, opts = {}, init) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  await ctx.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e}`));
  page.on('console', m => { if (m.type() === 'error' && !/ServiceWorker/.test(m.text())) errors.push(`${name} console: ${m.text()}`); });
  return { ctx, page };
}
const gorunur = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; }, sel);

try {
  // 1. Yenile: dolum + tamamlandı bildirimi
  for (const reduce of [false, true]) {
    swVer++;
    const { ctx, page } = await ctxAc('akış' + (reduce ? '-azalt' : ''), reduce ? { reducedMotion: 'reduce' } : {});
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.ready.then(r => !!r.active));
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert.equal(await gorunur(page, '#upok'), false, 'ilk kurulumda "tamamlandı" bildirimi yok');
    assert.equal(await page.evaluate(() => localStorage.getItem('piril-surum')), VER, 'sürüm kaydedildi');
    swVer++;
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await page.waitForSelector('#upbar:not([hidden])', { timeout: 10000 });
    assert.match(await page.textContent('#upbar'), /Yeni sürüm geldi/);
    await page.evaluate(() => { window.__eski = true; });
    const nav = page.waitForEvent('framenavigated', { timeout: 6000 });
    await page.click('#upbtn');
    const dol = await page.evaluate(async () => {
      const b = document.getElementById('upbar'), f = b.querySelector('.upfill'), out = [];
      for (let i = 0; i < 5; i++) { out.push(f.getBoundingClientRect().width / b.getBoundingClientRect().width); await new Promise(r => setTimeout(r, 100)); }
      return { out, txt: b.textContent, busy: b.classList.contains('busy') };
    });
    {
      assert.ok(dol.busy, 'çubuk dolum durumunda');
      assert.match(dol.txt, /Yenileniyor/);
      if (reduce) assert.ok(dol.out[0] > .85, 'hareket azaltmada dolum anında');
      else assert.ok(dol.out[dol.out.length - 1] > dol.out[0] && dol.out[dol.out.length - 1] > .05, `çubuğun içi doluyor ${dol.out.map(x => x.toFixed(2))}`);
    }
    await nav; await page.waitForLoadState('load');
    await page.waitForSelector('#upok:not([hidden])', { timeout: 6000 });
    assert.equal(await page.evaluate(() => !!window.__eski), false, 'sayfa yenilendi');
    const t = await page.textContent('#upok');
    assert.match(t, new RegExp(`Güncelleme tamamlandı · Sürüm ${VER.replace(/\./g, '\\.')}`));
    assert.match(t, /kapatıp yeniden aç/);
    assert.equal(await gorunur(page, '#upbar'), false, 'yenile çubuğu gizli');
    const k = await page.evaluate(() => { const b = document.getElementById('upokbtn').getBoundingClientRect(); return { w: b.width, h: b.height, over: document.documentElement.scrollWidth - innerWidth }; });
    assert.ok(k.w >= 44 && k.h >= 44 && k.over <= 0, 'Tamam >= 44px, taşma yok');
    await page.waitForTimeout(1500);
    assert.equal(await gorunur(page, '#upok'), true, 'bildirim Tamam\'a basılana kadar durur');
    await page.click('#upokbtn');
    assert.equal(await gorunur(page, '#upok'), false, 'Tamam kapatır');
    await page.reload(); await page.waitForSelector('#ak-fixed-nav nav'); await page.waitForTimeout(300);
    assert.equal(await gorunur(page, '#upok'), false, 'sonraki açılışta tekrar çıkmaz');
    await ctx.close();
  }
  console.log('ok  Yenile: çubuk dolar, "Güncelleme tamamlandı · Sürüm" bildirimi, Tamam kapatır (hareket azaltma dahil)');

  // 2. Sessiz güncelleme: kayıtlı sürüm eski -> açılışta bildirim; kayıt güncellenir
  {
    const { ctx, page } = await ctxAc('sessiz', { serviceWorkers: 'block' }, () => { if (!sessionStorage.getItem('__x')) { localStorage.setItem('piril-surum', '0.0.1'); sessionStorage.setItem('__x', '1'); } });
    await page.goto(url); await page.waitForSelector('#upok:not([hidden])');
    assert.match(await page.textContent('#upok'), /Güncelleme tamamlandı/);
    assert.equal(await page.evaluate(() => localStorage.getItem('piril-surum')), VER);
    await page.reload(); await page.waitForSelector('#ak-fixed-nav nav'); await page.waitForTimeout(300);
    assert.equal(await gorunur(page, '#upok'), false, 'aynı sürümde tekrar çıkmaz');
    await ctx.close();
  }
  console.log('ok  arka planda güncellenen sürüm açılışta bildirilir, bir kez');

  // 3. Geri dönünce güncelleme denetimi (1 dk'dan sık değil)
  {
    const { ctx, page } = await ctxAc('denetim');
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.ready.then(r => !!r.active));
    await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const n = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration(); let c = 0; const u = reg.update.bind(reg);
      ServiceWorkerRegistration.prototype.update = function () { c++; return u(); };
      const vis = () => document.dispatchEvent(new Event('visibilitychange'));
      vis(); const hemen = c; // açılıştan hemen sonra: denetim yok (1 dk)
      const now = Date.now; Date.now = () => now() + 120e3; vis(); const sonra = c; vis(); const ust = c; Date.now = now;
      return [hemen, sonra, ust];
    });
    assert.deepEqual(n, [0, 1, 1], 'geri dönünce bir kez denetler, art arda dönüşte tekrarlamaz');
    await ctx.close();
  }
  console.log('ok  uygulamaya geri dönünce güncelleme denetlenir');

  assert.deepEqual(errors, [], 'sayfa hatası yok');
  console.log('Hepsi geçti');
} finally {
  await browser.close();
  srv.close();
}
