// Hızlı Formül & Konu Arama ve Service Worker Güncelleme Çubuğu E2E testleri (360px & 390px).
// Çalıştır: node tests/ux-search-update.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json'
};

let swVersion = 1;
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const rel = decodeURIComponent(p === '/' ? '/index.html' : p);
  const f = path.join(root, rel);
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); return r.end(); }
    let body = b;
    if (rel === '/sw.js' && swVersion > 1) {
      body = Buffer.from(b.toString('utf8') + `\n// sw-bump-${swVersion}\n`, 'utf8');
    }
    r.writeHead(200, {
      'content-type': types[path.extname(f)] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    r.end(body);
  });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;

const browser = await chromium.launch({ channel: 'chromium' });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(url);
  await page.waitForSelector('#fqbtn');

  // 1. Hızlı Formül & Konu Arama: 360px & 390px taşma + >=44px + Buck / Zener / Faz payı atlamaları
  for (const w of [360, 390]) {
    await page.setViewportSize({ width: w, height: 844 });
    const homeCheck = await page.evaluate(() => {
      const r = document.getElementById('fqbtn').getBoundingClientRect();
      return { over: document.documentElement.scrollWidth - innerWidth, w: r.width, h: r.height };
    });
    assert.ok(homeCheck.over <= 0, `${w}px ana sayfa taşmıyor`);
    assert.ok(homeCheck.h >= 43.5 && homeCheck.w >= 43.5, `${w}px arama butonu >=44px`);
  }

  await page.click('#fqbtn');
  await page.waitForSelector('#fqo #fqin');
  for (const w of [360, 390]) {
    await page.setViewportSize({ width: w, height: 844 });
    const dlg = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      small: [...document.querySelectorAll('#fqo button')].filter(b => {
        const r = b.getBoundingClientRect();
        return r.width < 43.5 || r.height < 43.5;
      }).map(b => b.id || b.className)
    }));
    assert.ok(dlg.over <= 0, `${w}px arama penceresi taşmıyor`);
    assert.deepEqual(dlg.small, [], `${w}px arama penceresi butonları >=44px`);
  }

  // Esc ile kapanır ve odak #fqbtn'ye döner
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#fqo').count(), 0, 'Esc aramayı kapatır');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'fqbtn', 'odak arama butonuna döner');

  // Buck -> konu kartına doğrudan atlama
  for (const [query, expectRe] of [['Buck', /Buck/i], ['Zener', /Zener/i], ['faz payi', /Faz payı/i]]) {
    await page.click('#fqbtn');
    await page.waitForSelector('#fqin');
    await page.fill('#fqin', query);
    await page.waitForSelector('#fqres .fqitem');
    await page.click('#fqres .fqitem >> nth=0');
    await page.waitForSelector('.kart.on');
    const cardText = await page.evaluate(() => ({
      text: document.querySelector('.kart.on')?.textContent || '',
      over: document.documentElement.scrollWidth - innerWidth
    }));
    assert.match(cardText.text, expectRe, `${query} araması ilgili konu kartını vurgular`);
    assert.ok(cardText.over <= 0, `${query} kartı taşmıyor`);
    await page.click('.top .x');
    await page.waitForSelector('#fqbtn');
  }
  console.log('ok  Hızlı Formül & Konu Arama (Buck, Zener, Faz payı) E2E');

  // 2. Gerçek Service Worker waiting -> "Yeni sürüm geldi · Yenile" -> SKIP_WAITING + temiz yenileme
  await page.waitForFunction(() => navigator.serviceWorker.ready.then(r => !!r));
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.evaluate(() => { window.__beforeUpdate = true; });

  // Yeni SW sürümü yayınla ve güncelleme denetimi tetikle
  swVersion = 2;
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg.update();
  });
  await page.waitForSelector('#upbar:not([hidden])', { timeout: 10000 });

  for (const w of [360, 390]) {
    await page.setViewportSize({ width: w, height: 844 });
    const barCheck = await page.evaluate(() => {
      const b = document.getElementById('upbar');
      const br = b.getBoundingClientRect();
      const btn = document.getElementById('upbtn').getBoundingClientRect();
      return {
        text: b.textContent,
        over: document.documentElement.scrollWidth - innerWidth,
        bw: btn.width,
        bh: btn.height,
        inside: btn.right <= br.right + 1 && btn.left >= br.left - 1
      };
    });
    assert.match(barCheck.text, /Yeni sürüm geldi/);
    assert.match(barCheck.text, /Yenile/);
    assert.ok(barCheck.over <= 0, `${w}px güncelleme çubuğu taşmıyor`);
    assert.ok(barCheck.bw >= 43.5 && barCheck.bh >= 43.5, `${w}px Yenile butonu >=44px`);
    assert.equal(barCheck.inside, true, `${w}px Yenile butonu çubuğun içinde kalır`);
  }

  // Yenile'ye tıkla -> SKIP_WAITING gönderilir ve sayfa temiz yenilenir
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'load', timeout: 10000 }),
    page.click('#upbtn')
  ]);
  await page.waitForSelector('#fqbtn');
  assert.equal(await page.evaluate(() => !!window.__beforeUpdate), false, 'sayfa SKIP_WAITING sonrası temiz yenilendi');
  assert.equal(await page.evaluate(() => document.getElementById('upbar')?.hidden !== false), true, 'yenileme sonrası güncelleme çubuğu gizli');
  console.log('ok  SW waiting güncelleme bildirimi + SKIP_WAITING yenileme E2E');

  assert.deepEqual(errors, [], 'konsol/sayfa hatası yok');
  console.log('Hepsi geçti');
} finally {
  await browser.close();
  srv.close();
}
