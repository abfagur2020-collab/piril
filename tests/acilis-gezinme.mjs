// Açılış ve gezinme dayanıklılığı (390px, dokunmatik):
// 1. İlk açılışta her şey en üstte: açılış sırasında sekmeler kaydırılmış olsa bile (WebView geri yüklemesi vb.) en üste döner.
// 2. Sözlük Geri/Esc ile kapanınca alt sekme çubuğu geri gelir.
// 3. Hızlı araç kutucukları (Cep Araçları, Seviye Tespit, Mülakat) hatasız açılır, kapanınca alt çubuk geri gelir; kutucuklar renkli ve büyük.
// 3b. Dersten/araçtan çıkınca sekmeler kaldığı yerden devam eder; yalnız ilk açılış en üstten.
// 4. Sabit tohumlu rastgele gezinme: sekme dokunma/kaydırma, kutucuk gir-çık, sözlük, sürüm notları, Esc, geri.
//    Her adımda: sekme rayı açıkken alt çubuk görünür ve tek; ray yokken alt çubuk yok; sayfa hatası yok.
// Çalıştır: node tests/acilis-gezinme.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname, rel = decodeURIComponent(p === '/' ? '/index.html' : p);
  fs.readFile(path.join(root, rel), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(rel)] || 'application/octet-stream' }); r.end(b); });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch();
const opts = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' };

async function yeni(init) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text()));
  await page.goto(url);
  await page.waitForSelector('#ak-fixed-nav nav');
  return { ctx, page, errs };
}
const durum = page => page.evaluate(() => {
  const rail = !!document.querySelector('#app #ak-svp'), n = document.querySelector('#ak-fixed-nav nav');
  let vis = false;
  if (n) { const r = n.getBoundingClientRect(), cs = getComputedStyle(n); vis = r.height > 20 && r.top >= 0 && r.bottom <= innerHeight + 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > .5; }
  return { rail, vis, navs: document.querySelectorAll('#ak-fixed-nav').length, sub: !!document.querySelector('.ak-subpage.is-open'), hash: location.hash };
});
const kural = (st, ne) => {
  assert.ok(st.navs <= 1, `${ne}: alt çubuk tek (${st.navs})`);
  if (st.rail && !st.sub) assert.ok(st.vis, `${ne}: sekme rayı açıkken alt çubuk görünür ${JSON.stringify(st)}`);
  if (!st.rail) assert.equal(st.navs, 0, `${ne}: ders/araç ekranında alt çubuk yok`);
};

try {
  // 1. İlk açılış en üstten: açılırken sekmeler aşağı kaydırılmış olsa bile
  {
    const { ctx, page, errs } = await yeni(() => {
      document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
        document.querySelectorAll('.ak-swipe-pane').forEach(p => { p.scrollTop = 600; });
        window.__kaydi = [...document.querySelectorAll('.ak-swipe-pane')].map(p => p.scrollTop);
      }, 0));
    });
    await page.waitForFunction(() => document.readyState === 'complete');
    await page.waitForTimeout(500);
    const st = await page.evaluate(() => ({ kaydi: window.__kaydi, panes: [...document.querySelectorAll('.ak-swipe-pane')].map(p => p.scrollTop), win: scrollY }));
    assert.ok(st.kaydi && st.kaydi[0] > 0, 'deneme: açılışta sekme gerçekten kaydırıldı');
    assert.deepEqual(st.panes, [0, 0, 0, 0], 'ilk açılışta bütün sekmeler en üstte');
    assert.equal(st.win, 0, 'sayfa en üstte');
    // Kullanıcı dokunup kaydırdıktan sonra zorla en üste atılmaz
    await page.locator('[data-spane="ana"] .qbar button').first().waitFor();
    await page.touchscreen.tap(195, 105); // boş yer: ilerleme satırı
    await page.evaluate(() => { document.querySelector('[data-spane="ana"]').scrollTop = 400; });
    await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => document.querySelector('[data-spane="ana"]').scrollTop) > 0, 'dokunduktan sonra kaydırma korunur');
    assert.deepEqual(errs, [], 'açılışta hata yok');
    await ctx.close();
    console.log('ok  ilk açılış en üstten, sonra kullanıcının kaydırması korunur');
  }

  const { ctx, page, errs } = await yeni();

  // 2. Sözlük Geri ve Esc ile kapanınca alt çubuk geri gelir
  for (const kapat of ['geri', 'esc']) {
    await page.locator('#ak-fixed-nav nav button').nth(2).tap();
    await page.waitForFunction(() => location.hash === '#profil');
    await page.locator('[data-spane="profil"] [data-go="sozluk"]').first().tap();
    await page.waitForSelector('#sozluk-page.is-open');
    if (kapat === 'geri') await page.tap('#sozluk-page .ak-sub-back'); else await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.ak-subpage.is-open') && !!document.querySelector('#ak-fixed-nav nav'));
    await page.waitForTimeout(400);
    const st = await durum(page); kural(st, 'sözlük ' + kapat);
    assert.equal(st.hash, '#profil', 'sözlük kapanınca Profil');
  }
  console.log('ok  sözlük Geri/Esc ile kapanınca alt çubuk geri gelir');

  // 3. Hızlı araç kutucukları: renkli, büyük, ikonlu; açılır ve kapanınca alt çubuk geri gelir
  await page.locator('#ak-fixed-nav nav button').nth(0).tap();
  await page.waitForFunction(() => location.hash === '#ana');
  const kutu = await page.$$eval('[data-spane="ana"] .qbar button', bs => bs.map(b => { const r = b.getBoundingClientRect(), cs = getComputedStyle(b); return { go: b.dataset.go, w: r.width, h: r.height, bg: cs.backgroundImage, renk: cs.color, ikon: !!b.querySelector('.qi svg') }; }));
  assert.deepEqual(kutu.map(k => k.go), ['araclar', 'seviye', 'mulakat-sim']);
  for (const k of kutu) {
    assert.ok(k.h >= 100 && k.w >= 90, `${k.go} kutusu büyük (${k.w}x${k.h})`);
    assert.match(k.bg, /linear-gradient/, `${k.go} renkli`);
    assert.equal(k.renk, 'rgb(255, 255, 255)', `${k.go} beyaz yazı`);
    assert.ok(k.ikon, `${k.go} ikonlu`);
  }
  assert.equal(new Set(kutu.map(k => k.bg)).size, 3, 'her kutunun kendi rengi');
  for (const go of ['araclar', 'seviye', 'mulakat-sim']) {
    await page.locator(`[data-spane="ana"] .qbar [data-go="${go}"]`).tap();
    await page.waitForFunction(g => location.hash === '#' + g && !document.querySelector('#app #ak-svp'), go);
    await page.waitForTimeout(300);
    kural(await durum(page), go + ' açık');
    await page.tap('#app .top .x');
    await page.waitForFunction(() => !!document.querySelector('#app #ak-svp'));
    await page.waitForTimeout(400);
    kural(await durum(page), go + ' kapandı');
  }
  assert.deepEqual(errs, [], 'kutucuklarda sayfa hatası yok');
  console.log('ok  hızlı araç kutucukları renkli/büyük, hatasız açılıp kapanıyor');

  // 3b. Dersten çarpıyla çıkınca ana ekran kaldığı yerden devam eder (en üste atmaz); başka sekmede de korunur
  await page.locator('#ak-fixed-nav nav button').nth(0).tap();
  await page.evaluate(() => { PirilPlacement.applyUnitUnlock(S, LESSONS, 1); save(); route(); });
  await page.evaluate(() => document.querySelector('[data-spane="ana"] [data-go="konu-2-1"]').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  const once = await page.evaluate(() => document.querySelector('[data-spane="ana"]').scrollTop);
  assert.ok(once > 400, 'deneme: ana ekran aşağı kaydırıldı');
  await page.locator('[data-spane="ana"] [data-go="konu-2-1"]').tap();
  await page.waitForFunction(() => !document.querySelector('#app #ak-svp'));
  await page.tap('#app .top .x');
  await page.waitForFunction(() => !!document.querySelector('#app #ak-svp')); await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => document.querySelector('[data-spane="ana"]').scrollTop), once, 'dersten çıkınca aynı yer');
  kural(await durum(page), 'dersten dönüş');
  // Profil'de kaydır, Cep Araçları'na girip çık: Profil de yerini korur
  await page.locator('#ak-fixed-nav nav button').nth(2).tap(); await page.waitForFunction(() => location.hash === '#profil');
  await page.evaluate(() => { document.querySelector('[data-spane="profil"]').scrollTop = 300; }); await page.waitForTimeout(200);
  const pOnce = await page.evaluate(() => document.querySelector('[data-spane="profil"]').scrollTop);
  await page.evaluate(() => { location.hash = 'araclar'; }); await page.waitForFunction(() => !document.querySelector('#app #ak-svp'));
  await page.evaluate(() => { location.hash = 'profil'; }); await page.waitForFunction(() => !!document.querySelector('#app #ak-svp')); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.querySelector('[data-spane="profil"]').scrollTop), pOnce, 'Profil de yerini korur');
  assert.equal(await page.evaluate(() => document.querySelector('[data-spane="ana"]').scrollTop), once, 'Dersler sekmesi de yerini korur');
  console.log('ok  dersten/araçtan çıkınca sekmeler kaldığı yerden devam eder');

  // 4. Sabit tohumlu rastgele gezinme
  for (const seed of [2, 5, 11]) {
    await page.goto(url + '#ana'); await page.waitForSelector('#ak-fixed-nav nav');
    let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const vis = sel => page.locator(sel).first();
    const acts = {
      tab: async () => page.locator('#ak-fixed-nav nav button').nth(Math.floor(rnd() * 4)).tap({ timeout: 2000 }).catch(() => {}),
      kaydir: async () => page.evaluate(d => { const vp = document.getElementById('ak-svp'); if (!vp) return; const ev = (t, x) => vp.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: 400, pointerId: 7, bubbles: true, pointerType: 'touch' })); ev('pointerdown', 200); for (let k = 1; k <= 6; k++) ev('pointermove', 200 + d * k * 30); ev('pointerup', 200 + d * 180); }, rnd() < .5 ? -1 : 1),
      kutu: async () => { const b = vis(`#app [data-go="${['araclar', 'seviye', 'mulakat-sim'][Math.floor(rnd() * 3)]}"]:visible`); if (await b.count()) await b.tap({ timeout: 2000 }).catch(() => {}); },
      kapat: async () => { const b = vis('#app .top .x:visible'); if (await b.count()) await b.tap({ timeout: 2000 }).catch(() => {}); },
      sozluk: async () => { const b = vis('#app [data-go="sozluk"]:visible'); if (await b.count()) await b.tap({ timeout: 2000 }).catch(() => {}); },
      altGeri: async () => { const b = vis('.ak-subpage.is-open .ak-sub-back'); if (await b.count()) await b.tap({ timeout: 2000 }).catch(() => {}); },
      surum: async () => { const b = vis('#verbtn:visible'); if (await b.count()) await b.tap({ timeout: 2000 }).catch(() => {}); },
      esc: async () => page.keyboard.press('Escape'),
      geri: async () => { if (await page.evaluate(() => history.length > 2)) await page.goBack({ timeout: 3000 }).catch(() => {}); }
    };
    const adlar = Object.keys(acts), iz = [];
    for (let i = 0; i < 60; i++) {
      const a = adlar[Math.floor(rnd() * adlar.length)];
      await acts[a](); await page.waitForTimeout(420);
      if (!page.url().startsWith(url)) { await page.goto(url + '#ana'); await page.waitForSelector('#ak-fixed-nav nav'); continue; }
      const st = await durum(page); iz.push(a + ' ' + st.hash);
      try { kural(st, `tohum ${seed} adım ${i} (${a})`); } catch (e) { e.message += '\nson adımlar: ' + iz.slice(-8).join(' → '); throw e; }
    }
  }
  assert.deepEqual(errs, [], 'rastgele gezinmede sayfa hatası yok');
  console.log('ok  rastgele gezinme (3 tohum x 60 adım): alt çubuk hiç kaybolmadı, hata yok');
  await ctx.close();
  console.log('Hepsi geçti');
} finally {
  await browser.close();
  srv.close();
}
