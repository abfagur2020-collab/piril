// Alt gezinme: 4 sekme (Dersler, Tekrar, Profil, Ayarlar). Dokununca sekme açılır ve vurgu (--x) eski yerden yenisine kayar;
// basılı tutup kaydırınca vurgu parmağı izler (drag sınıfı), bırakınca en yakın sekme açılır. Klavyeyle Enter de çalışır.
// Ayarlar ekranında ayar bölümleri, Profil'de istatistik ve rozetler kartlarda. Çalıştır: node tests/gezinme.mjs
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
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  await page.goto(url + '#ayarlar'); await secimHazir(page, '#hedef');
  assert.deepEqual(await page.$$eval('nav button', b => b.map(x => x.textContent)), ['Dersler', 'Tekrar', 'Profil', 'Ayarlar']);
  assert.equal(await page.textContent('nav [aria-current]'), 'Ayarlar');
  // Dört sekme yan yana kayan rayda (UI Kit): yalnız açık sekmenin bölümleri sayılır
  assert.deepEqual(await page.$$eval('[data-spane="ayarlar"] main .sec h2', h => h.map(x => x.textContent)), ['Tema', 'Günlük hedef', 'Ses', 'Hatırlatıcı', 'Hesap', 'Uygulama nasıl kullanılır?', 'Gizlilik ve Tanılama', 'Yedek']);
  const r = await page.locator('nav').boundingBox(), y = r.y + r.height / 2, tx = i => r.x + 5 + (r.width - 10) / 4 * (i + .5);
  const x = () => page.evaluate(() => getComputedStyle(document.querySelector('nav')).getPropertyValue('--x').trim());

  // Dokunma: Dersler açılır; yeni çubuk eski yerde (3) çizilir, sonra 0'a kayar
  await page.mouse.click(tx(0), y); await page.waitForFunction(() => document.querySelector('nav [aria-current]')?.textContent === 'Dersler');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('nav')).getPropertyValue('--x').trim() === '0');
  assert.equal(await page.textContent('nav [aria-current]'), 'Dersler');

  // Sürükleme: Dersler'den Profil'e; sürerken drag sınıfı ve kesirli konum
  await page.waitForTimeout(600);
  await page.mouse.move(tx(0), y); await page.mouse.down();
  assert.equal(await page.evaluate(() => document.querySelector('nav').classList.contains('drag')), true, 'seçili sekmeye basınca vurgu kalkar');
  await page.mouse.move((tx(1) + tx(2)) / 2 + 3, y, { steps: 8 });
  assert.ok(+await x() > 1 && +await x() < 2, 'vurgu parmağı izler');
  await page.mouse.move(tx(2), y, { steps: 4 }); await page.mouse.up();
  await page.waitForFunction(() => location.hash === '#profil' && document.querySelector('nav [aria-current]')?.textContent === 'Profil');
  assert.equal(await page.evaluate(() => document.querySelector('nav').classList.contains('drag')), false);
  assert.equal(await page.textContent('nav [aria-current]'), 'Profil');
  assert.deepEqual(await page.$$eval('[data-spane="profil"] main .sec h2', h => h.map(x => x.textContent.replace(/ \(.*/, ''))), ['Test', 'Arkadaşlar', 'İstatistikler', 'Seri takvimi', 'En çok takıldığın 3 konu', 'Seri hedefi', '12 Ünite Yetkinlik Haritası', 'Rozetler', 'Sözlük']);

  // Klavye
  await page.focus('nav button[data-go="tekrar"]'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.hash === '#tekrar');
  // Sayfa içeriği çubuğun altında kalmaz: en alttaki öğe çubuğun üstünde biter
  await page.goto(url + '#ayarlar'); await page.waitForSelector('#yup');
  // Sekme kendi içinde kayar (.ak-swipe-pane): açık sekmeyi en alta kaydır
  await page.evaluate(() => { const p = document.querySelector('[data-spane="ayarlar"]'); p.scrollTo(0, p.scrollHeight); }); await page.waitForTimeout(200);
  const [last, bar] = await page.evaluate(() => [document.querySelector('#yup').getBoundingClientRect().bottom, document.querySelector('nav').getBoundingClientRect().top]);
  assert.ok(last <= bar, `son düğme çubuğun üstünde (${last} <= ${bar})`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'yatay taşma yok');
  assert.deepEqual(errors, []);
  console.log('Hepsi geçti');
} catch (e) { console.error('BAŞARISIZ:', e.message, errors); process.exitCode = 1; }
finally { await browser.close(); srv.close(); }
