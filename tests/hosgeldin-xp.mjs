// Hoş geldin "Hızlı Isınma" sorusu: doğru cevap gerçekten +10 XP verir (mesajla tutarlı), yanlış cevap XP vermez, hata yok.
// Çalıştır: node tests/hosgeldin-xp.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const srv = http.createServer((q, r) => { const p = new URL(q.url, 'http://x').pathname, rel = decodeURIComponent(p === '/' ? '/index.html' : p);
  fs.readFile(path.join(root, rel), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': rel.endsWith('.html') ? 'text/html; charset=utf-8' : rel.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(b); }); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  await page.goto(url); await page.waitForSelector('#ak-fixed-nav nav');
  await page.evaluate(() => { S.xp = 0; S.dayXp = 0; welcome(0); });
  await page.click('[data-mq="3"]');
  assert.equal(await page.evaluate(() => S.xp), 0, 'yanlış cevap XP vermez');
  await page.click('[data-mq="9"]');
  assert.match(await page.textContent('#mqmsg'), /\+10 XP/);
  const st = await page.evaluate(() => ({ xp: S.xp, dayXp: S.dayXp, day: S.day, today: dayNum(), kayit: JSON.parse(localStorage.getItem('piril-v1')).xp }));
  assert.equal(st.xp, 10, 'doğru cevap +10 XP');
  assert.equal(st.dayXp, 10, 'günlük hedefe de sayılır');
  assert.equal(st.day, st.today);
  assert.equal(st.kayit, 10, 'kayda yazıldı');
  await page.click('[data-mq="9"]');
  assert.equal(await page.evaluate(() => S.xp), 10, 'ikinci kez XP verilmez');
  assert.deepEqual(errs, [], 'sayfa hatası yok');
  console.log('ok  hoş geldin ısınma sorusu +10 XP verir (bir kez)');
  console.log('Hepsi geçti');
} finally { await browser.close(); srv.close(); }
