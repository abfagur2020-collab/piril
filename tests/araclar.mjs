// Cep Araçları, osiloskop ve dokunuş: yerleşim değerden bağımsız, kaydırma ince adımlı, her sekme yalnız kendi ayarını gösterir, basınca dalga.
// Çalıştır: node tests/araclar.mjs   (EKRAN=klasör verilirse ekran görüntüsü yazar)
import './_profil.mjs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const req = createRequire(import.meta.url), { chromium } = req('playwright'), Scope = req('../js/scope-sim.js');
const url = pathToFileURL(new URL('../index.html', import.meta.url).pathname).href, SHOT = process.env.EKRAN;

// DCM: kapasitör yük dengesi (ortalama bobin akımı = yük) ve sınırda süreklilik
for (const [vin, d, l, i] of [[24, 30, 22, .2], [48, 50, 10, 1], [12, 40, 47, .2]]) {
  const b = Scope.calcBuck(vin, d, 100, l, i), D = d / 100; assert.equal(b.mode, 'DCM');
  assert.ok(b.vout > vin * D, 'DCM çıkışı Vin·D üstünde'); const d2 = b.iPeak * l * 1e-6 * 1e5 / b.vout;
  assert.ok(Math.abs(b.iPeak * (D + d2) / 2 - i) < .01, `ortalama bobin akımı yüke eşit (${b.iPeak * (D + d2) / 2} / ${i})`);
}
const sinir = 12 * .6 * .4 / (1e5 * 47e-6) / 2, S1 = Scope.calcBuck(12, 40, 100, 47, sinir * 1.0001), S2 = Scope.calcBuck(12, 40, 100, 47, sinir * .999);
assert.ok(S1.mode === 'CCM' && S2.mode === 'DCM' && Math.abs(S1.vout - S2.vout) < .02, 'CCM/DCM sınırında çıkış sıçramaz');
console.log('ok  buck DCM hesabı');

const browser = await chromium.launch(), errs = [];
const ac = async (hash, w = 390, opt = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, hasTouch: true, isMobile: true, ...opt }); await ctx.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url + hash); await p.waitForSelector('main.scr', { state: 'attached' }); await p.evaluate(() => kapakEnd?.()); return p;
};
const foto = async (p, ad) => SHOT && p.screenshot({ path: `${SHOT}/arac-${ad}.png`, fullPage: true });
// Kaydırıcıyı uçtan uca gezdir: görünen her şeyin yeri aynı kalmalı, hiçbir değer kesilmemeli
const gez = (p, kok) => p.evaluate(async kok => {
  const R = document.querySelector(kok), P = R.querySelector('.pt-panel.is-active'), hata = new Set();
  const yer = () => [...P.querySelectorAll('input,button,dd,p,.pt-viz')].filter(e => !e.closest('[hidden],[inert]')).map(e => { const r = e.getBoundingClientRect(); return Math.round(r.top) + ':' + Math.round(r.height); }).join();
  const ilk = yer();
  for (const i of P.querySelectorAll('input[type=range]')) {
    if (i.closest('[hidden],[inert]')) continue; const v0 = i.value;
    for (let k = 0; k <= 24; k++) {
      i.value = +i.min + (i.max - i.min) * k / 24; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(requestAnimationFrame);
      if (yer() !== ilk) hata.add('oynadı: ' + (i.dataset.ptR || i.dataset.psIn) + '=' + i.value);
      for (const e of P.querySelectorAll('dd,.pt-out-main b')) if (e.scrollWidth > e.clientWidth + 1) hata.add('kesildi: ' + e.textContent);
    }
    i.value = v0; i.dispatchEvent(new Event('input', { bubbles: true }));
  }
  return [...hata];
}, kok);
try {
  for (const [w, genis] of [[390], [320], [390, true]]) {
    const p = await ac('#araclar', w); await p.waitForSelector('[data-pt-root]');
    if (genis) await p.addStyleTag({ content: ':root{--body:"DejaVu Sans",Verdana,sans-serif!important}' }); // geniş yazı tipli telefon
    const boy = () => p.$eval('[data-pt-root]', e => e.offsetHeight), b0 = await boy();
    for (const t of ['color', 'smd', 'led', 'divider', 'rc']) {
      await p.tap(`[data-pt-tab=${t}]`); await p.waitForTimeout(320);
      assert.equal(await p.$$eval('[data-pt-root] .pt-panel', ps => ps.filter(x => getComputedStyle(x).visibility === 'visible').length), 1);
      assert.deepEqual(await gez(p, '[data-pt-root]'), [], `${w}px ${t}`); assert.equal(await boy(), b0, `${w}px ${t}: araç yüksekliği sabit`); if (w === 390) await foto(p, t);
    }
    await p.tap('[data-pt-tab=divider]'); await p.tap('[data-pt-divmode=design]'); await p.waitForTimeout(400); assert.deepEqual(await gez(p, '[data-pt-root]'), [], `${w}px direnç öner`); assert.equal(await boy(), b0);
    for (const t of ['buck', 'rc', 'opamp']) {
      await p.tap(`[data-ps-tab=${t}]`); await p.waitForTimeout(320);
      const g = await p.$$eval('[data-ps-in]', is => is.filter(i => getComputedStyle(i).visibility === 'visible').map(i => [i.dataset.psIn[0], (i.max - i.min) / i.step]));
      assert.ok(g.length === (t === 'buck' ? 4 : 3) && g.every(x => x[0] === t[0]), `${t}: yalnız kendi ayarları görünür`); assert.ok(g.every(x => x[1] >= 89), `${t}: kaydırıcılar ince adımlı ${g}`);
      assert.deepEqual(await gez(p, '[data-ps-root]'), [], `${w}px osiloskop ${t}`); if (w === 390) await foto(p, 'osi-' + t);
    }
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}px yatay taşma yok`); await p.context().close();
  }
  console.log('ok  390, 320 px ve geniş yazı tipi: hiçbir değer yerleşimi oynatmıyor, kesilmiyor');

  const p = await ac('#araclar'); await p.waitForSelector('[data-pt-root]');
  const m = (o, k) => p.textContent(`[data-pt-out=${o}] [data-pt-c=${k}]`), yaz = (k, v) => p.fill(`[data-pt-n=${k}]`, v);
  // Renk: kahverengi siyah turuncu altın = 10 kΩ; seçince sıradaki banda geçer
  for (const r of ['kahverengi', 'siyah', 'turuncu', 'altin']) await p.tap(`[data-pt-renk=${r}]`); assert.equal(await m('color', 'ana'), '10 kΩ ±%5');
  await p.tap('[data-pt-bandmode="5"]'); assert.equal(await p.locator('.pt-bs:visible').count(), 5);
  await p.tap('[data-pt-tab=smd]'); await p.tap('[data-pt-smd-preset="01C"]'); assert.equal(await m('smd', 'ana'), '10 kΩ');
  await p.fill('[data-pt-smd-input]', '<b>x'); assert.ok(/Tanınmayan/.test(await m('smd', 'not')) && !await p.$('[data-pt-out=smd] p b b'), 'yazılan kod HTML olarak basılmaz');
  await p.tap('[data-pt-tab=led]'); await p.tap('[data-pt-led-vf="3.2"]'); await yaz('if', '20'); assert.equal(await m('led', 'ana'), '91 Ω'); await yaz('vs', '3'); assert.ok(/büyük olmalı/.test(await m('led', 'not')), 'hata yerinde yazılır');
  await p.tap('[data-pt-tab=divider]'); await yaz('vin', '3,3'); await yaz('r1', '10'); await yaz('r2', '10'); assert.equal(await m('divider', 'ana'), '1,65 V', 'virgüllü giriş');
  await p.tap('[data-pt-tab=rc]'); await yaz('rk', '1'); await yaz('cnf', '1000'); assert.equal(await m('rc', 'ana'), '159,15 Hz'.replace('159,15', await p.evaluate(() => PirilTools.formatUnit(159.155, '').trim().replace('.', ','))));
  await p.focus('[data-pt-tab=rc]'); await p.keyboard.press('ArrowRight'); assert.equal(await p.getAttribute('[data-pt-tab=color]', 'aria-selected'), 'true', 'ok tuşu sekme değiştirir');
  // RC basamakta eğri R ile gerçekten değişir
  await p.tap('[data-ps-tab=rc]'); const egri = () => p.getAttribute('[data-ps-p=a]', 'd'), e0 = await egri(); await p.$eval('[data-ps-in=r-r]', i => { i.value = 14; i.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(80); assert.notEqual(await egri(), e0, 'RC eğrisi R’ye tepki verir');
  console.log('ok  araç sonuçları');

  // Dokunuş: basar basmaz dalga ve küçülme; bırakınca iz kalmaz. Araç, dokunulan karttan büyüyerek açılır.
  await p.evaluate(() => nav('ana')); await p.waitForSelector('.qbar'); await p.waitForTimeout(400);
  for (const go of ['araclar', 'seviye', 'mulakat-sim']) {
    const bas = await p.evaluate(async go => {
      const b = document.querySelector(`.qbar [data-go="${go}"]`), r = b.getBoundingClientRect(), o = { bubbles: true, clientX: r.x + 30, clientY: r.y + 40 };
      b.dispatchEvent(new PointerEvent('pointerdown', o)); await new Promise(r => setTimeout(r, 130)); const x = [!!b.querySelector('.dalga'), new DOMMatrix(getComputedStyle(b).transform).a];
      b.dispatchEvent(new PointerEvent('pointerup', o)); await new Promise(r => setTimeout(r, 420)); return [...x, !!b.querySelector('.dalga'), b.classList.contains('is-pressed')];
    }, go);
    assert.ok(bas[0] && bas[1] < .96, `${go}: basınca dalga ve küçülme ${bas}`); assert.ok(!bas[2] && !bas[3], `${go}: bırakınca iz kalmaz`);
  }
  await p.evaluate(() => document.querySelector('.qbar [data-go=seviye]').click()); assert.ok(await p.$('.ak-buyut'), 'karttan büyüyerek açılır'); if (SHOT) { await p.waitForTimeout(40); await p.screenshot({ path: SHOT + '/arac-buyut.png' }); }
  await p.waitForFunction(() => !document.querySelector('.ak-buyut') && document.querySelector('[data-plvl]'));
  // Mülakat: alan seçimi ekranı baştan kurmaz, yazılan CV korunur
  await p.evaluate(() => nav('mulakat-sim')); await p.waitForSelector('[data-vtrack=cv]'); await p.evaluate(() => { document.querySelector('main').dataset.iz = 1; });
  await p.tap('[data-vtrack=cv]'); await p.fill('#cvtext', 'STM32 FOC'); await p.tap('[data-vtrack=motor]'); assert.ok(!await p.$('#cvtext')); await p.tap('[data-vtrack=cv]');
  assert.deepEqual(await p.evaluate(() => [document.querySelector('main').dataset.iz, document.querySelector('#cvtext').value, document.querySelector('[data-vtrack=cv]').getAttribute('aria-pressed')]), ['1', 'STM32 FOC', 'true']);
  // Ana ekran: araçlar ilk ekranda, Harita sıradaki derse iner
  await p.evaluate(() => nav('ana')); await p.waitForSelector('#cmap'); await p.waitForTimeout(300); assert.ok(await p.$eval('.qbar', e => e.getBoundingClientRect().bottom < 700), 'hızlı araçlar ilk ekranda');
  await p.tap('#cmap'); await p.waitForFunction(() => { const r = document.querySelector('.node.next').getBoundingClientRect(); return r.top > 100 && r.bottom < 760; });
  const k = await ac('#araclar', 390, { colorScheme: 'dark' }); await k.waitForSelector('[data-pt-root]'); await foto(k, 'koyu');
  assert.deepEqual(errs, []); console.log('ok  dokunuş, mülakat seçimi, ana ekran sırası\nHepsi geçti');
} catch (e) { console.log('BAŞARISIZ: ' + e.message); process.exitCode = 1; } finally { await browser.close(); }
