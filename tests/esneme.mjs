// iOS esnemesi: sekme sayfası en üstteyken aşağı çekince içerik logaritmik dirençle en çok 42 px iner, bırakınca yayla 0'a döner.
// Sayfa kaydırılmışken, yukarı çekerken ve ders ekranında esneme yok. Çalıştır: node tests/esneme.mjs
import './_profil.mjs';
import { secimHazir } from './_ui.mjs';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const srv = createServer(async (req, res) => { const p = new URL(req.url, 'http://x').pathname; if (p === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(await readFile(new URL('../index.html', import.meta.url))); } if (p.startsWith('/js/') && !p.includes('..')) { try { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); return res.end(await readFile(new URL('..' + p, import.meta.url))); } catch {} } res.writeHead(404); res.end(); }).listen(0);
const url = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch(), errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, y, x = 200) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  // Esneyen içerik: sekmeler yatay rayda (UI Kit), Ayarlar sekmesinin <main>'i; ders ekranında #app>main
  const ty = () => page.evaluate(() => { const t = getComputedStyle(document.querySelector('[data-spane=ayarlar]>main, #app>main')).transform; return t === 'none' ? 0 : +t.split(',')[5].replace(')', ''); });
  const pull = async (from, to, x = 200) => { await touch('touchStart', from, x); for (let k = 1; k <= 10; k++) await touch('touchMove', from + (to - from) * k / 10, x); };

  await page.goto(url + '#ayarlar'); await secimHazir(page, '#hedef'); await page.waitForTimeout(400);
  await pull(200, 260); const a = await ty();
  // Kaydırma başlayınca Chromium touchmove'u eşzamansız (seyreltilerek) gönderir: olay işlenene dek bekle, sonra ölç.
  await touch('touchMove', 700);
  await page.waitForFunction(a => { const t = getComputedStyle(document.querySelector('[data-spane=ayarlar]>main, #app>main')).transform; return t !== 'none' && +t.split(',')[5].replace(')', '') > a; }, a, { timeout: 3000 }).catch(() => {});
  const b = await ty();
  assert.ok(a > 15 && a < 35, `kısa çekiş dirençli: ${a}`);
  assert.ok(b > a && b <= 42, `uzun çekiş en çok 42: ${b}`);
  await touch('touchEnd'); await page.waitForTimeout(450);
  assert.equal(await ty(), 0, 'bırakınca yerine döner');
  assert.equal(await page.evaluate(() => document.querySelector('[data-spane=ayarlar]>main, #app>main').style.transition), '');

  // Yukarı çekiş (normal kaydırma) esnetmez
  await pull(600, 300); assert.equal(await ty(), 0); await touch('touchEnd');
  // Kaydırılmışken esneme yok
  // Sekme kendi içinde kayar (.ak-swipe-pane)
  await page.evaluate(() => document.querySelector('[data-spane="ayarlar"]').scrollTo(0, 200)); await page.waitForTimeout(100);
  assert.ok(await page.evaluate(() => document.querySelector('[data-spane="ayarlar"]').scrollTop) > 0, 'sekme kaydırıldı');
  await pull(200, 500); assert.equal(await ty(), 0); await touch('touchEnd');
  // Ders ekranı (sekme değil): esneme yok
  await page.evaluate(() => location.hash = 'ders-1-1'); await page.waitForSelector('.top .x'); await page.waitForTimeout(400);
  await pull(300, 600); assert.equal(await ty(), 0); await touch('touchEnd');

  // iPhone (WebKit, -webkit-touch-callout tanır): sistemin kendi esnemesi çalışır, JS esnemesi devreye girmez (çift zıplama yok)
  const ip = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  ip.on('pageerror', e => errors.push(String(e)));
  await ip.addInitScript(() => { localStorage.setItem('piril-hos', '1'); const f = CSS.supports.bind(CSS); CSS.supports = (p, v) => p === '-webkit-touch-callout' ? true : f(p, v); });
  const c2 = await ip.context().newCDPSession(ip);
  await ip.goto(url + '#ayarlar'); await secimHazir(ip, '#hedef'); await ip.waitForTimeout(400);
  await c2.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 200 }] });
  for (let k = 1; k <= 10; k++) await c2.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 200 + 40 * k }] });
  assert.equal(await ip.evaluate(() => getComputedStyle(document.querySelector('[data-spane=ayarlar]>main, #app>main')).transform), 'none', 'iPhone yolunda JS esnemesi yok');
  await c2.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // CSS: @supports kuralı yerinde (WebKit'te html'in esnemesi açılır)
  assert.ok(await page.evaluate(() => [...document.styleSheets].some(sh => [...sh.cssRules].some(r => /-webkit-touch-callout: ?none/.test(r.conditionText) && /overscroll-behavior-y: auto/.test(r.cssText)))));

  assert.deepEqual(errors, []);
  console.log('esneme: tamam');
} catch (e) { console.error('BAŞARISIZ:', e.message, errors); process.exitCode = 1; }
finally { await browser.close(); srv.close(); }
