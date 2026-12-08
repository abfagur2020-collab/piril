// Service Worker önbellek doğruluğu: (1) privacy.html gezintisi uygulama kabuğunu ezmez, çevrimdışı açılış uygulamayı gösterir;
// (2) betikler ağdan önce denenir: yeni yayınlanan JS, eski önbellek kopyası yerine ilk yenilemede gelir;
// (3) çevrimdışıyken betikler önbellekten gelir, uygulama açılır.
// Çalıştır: node tests/sw-onbellek.mjs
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

let jsMark = 0;
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const rel = decodeURIComponent(p === '/' ? '/index.html' : p);
  fs.readFile(path.join(root, rel), (e, b) => {
    if (e) { r.writeHead(404); return r.end(); }
    let body = b;
    if (rel === '/js/units.js' && jsMark) body = Buffer.from(b.toString('utf8') + `\nwindow.__jsMark = ${jsMark};\n`);
    r.writeHead(200, { 'content-type': types[path.extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;

const browser = await chromium.launch();
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e));

  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.ready.then(r => !!r.active));
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.waitForSelector('#fqbtn');

  // (2) Yeni JS yayını: ilk yenilemede ağdan gelir
  jsMark = 7;
  await page.reload();
  await page.waitForSelector('#fqbtn');
  assert.equal(await page.evaluate(() => window.__jsMark), 7, 'yeni yayınlanan betik ilk yenilemede çalışır (eski önbellek kopyası değil)');
  console.log('ok  betikler ağdan önce: yeni JS ilk yenilemede geliyor');

  // (1) Gizlilik sayfası çevrimiçi açılır, sonra çevrimdışı ana sayfa yine uygulamayı gösterir
  await page.goto(url + 'privacy.html');
  await page.waitForLoadState('load');
  await page.waitForTimeout(300); // önbelleğe yazma tamamlansın
  await ctx.setOffline(true);
  await page.goto(url);
  await page.waitForSelector('#fqbtn', { timeout: 10000 });
  console.log('ok  privacy.html gezintisi uygulama kabuğunu ezmiyor (çevrimdışı açılış uygulama)');

  // (3) Çevrimdışı: betikler önbellekten, son yayınlanan sürüm
  assert.equal(await page.evaluate(() => window.__jsMark), 7, 'çevrimdışı betik son önbellek kopyasından gelir');
  console.log('ok  çevrimdışı betikler önbellekten');

  // Çevrimdışı privacy.html de kendi sayfasını gösterir (uygulama kabuğunu değil)
  await page.goto(url + 'privacy.html');
  assert.equal(await page.evaluate(() => !!document.getElementById('fqbtn')), false, 'çevrimdışı privacy.html uygulama kabuğu değil');
  console.log('ok  çevrimdışı privacy.html kendi sayfası');
  await ctx.setOffline(false);

  assert.deepEqual(errors, [], 'sayfa hatası yok');
  console.log('Hepsi geçti');
} finally {
  await browser.close();
  srv.close();
}
