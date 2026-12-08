// Açılış kapağı: günün teması (özel gün > seri > mevsim, saate göre gökyüzü), ana sayfaya açılışta bir kez, dokunmayı engellemez.
// Çalıştır: node tests/kapak.mjs [ekran-görüntüsü-klasörü]
import './_profil.mjs';
import { secimHazir } from './_ui.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href, shots = process.argv[2];
const browser = await chromium.launch(), errors = [];
const open = async (hash = '', { hook = true, hos = true, ...opt } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opt }), page = await ctx.newPage();
  await page.addInitScript(([hook, hos]) => { if (hos) localStorage.setItem('piril-hos', '1'); if (hook) window.__kapak = true; }, [hook, hos]);
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url + hash);
  return page;
};
try {
  // 1. theme(): her özel gün, mevsim, saat ve seri durumu
  const page = await open();
  await page.waitForSelector('#kapak');
  // Kapak ~2,2 s sonra kendiliğinden söner: kapağa bağlı denetimler (2, 3) hemen, saf theme() denetimleri (1) sonra yapılır
  // 2. Açılışta kapak: günün teması, Pırıl, yazı; sekme simgesi SVG veri adresi; ana sayfa Pırıl'ı da giyinik
  assert.equal(await page.getAttribute('#kapak', 'data-tema'), await page.evaluate(() => theme().id));
  assert.equal(await page.locator('#kapak .pr3 svg').count(), 1);
  assert.ok((await page.textContent('#kapak .kb b')).length > 3);
  assert.equal(await page.getAttribute('#kapak', 'aria-hidden'), 'true');
  assert.match(await page.getAttribute('link[rel=icon]', 'href'), /^data:image\/svg\+xml,/);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#kapak')).pointerEvents), 'none');
  // 3. Dokunuş geçer: kapak görünürken ders pedine dokun, ders açılır; kapak hızla söner
  assert.equal(await page.locator('#kapak').count(), 1);
  await page.click('[data-go="konu-1-1"]', { timeout: 1000 });
  await page.waitForFunction(() => location.hash === '#konu-1-1' && !document.querySelector('.pcb'), null, { timeout: 2000 });
  await page.waitForSelector('#kapak', { state: 'detached', timeout: 1000 });
  // 1. (devam) theme() tabloları; kapak kapanmış olabilir, işlev sayfada duruyor
  const T = await page.evaluate(() => {
    const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h), base = fresh(), t = (dt, s = base) => theme(dt, s);
    const risk = dt => ({ ...fresh(), streak: 5, last: dayNum(dt) - 1, day: dayNum(dt) - 1, dayXp: 40 }), win = dt => ({ ...fresh(), streak: 7, last: dayNum(dt), day: dayNum(dt), dayXp: 10 });
    return {
      cum: t(at(2026, 10, 29)), anma: t(at(2026, 11, 10)), y31: t(at(2026, 12, 31)), y24: t(at(2026, 12, 24, 9)), y02: t(at(2027, 1, 2)), d23: t(at(2026, 12, 23)),
      pi: t(at(2027, 3, 14)), cocuk: t(at(2026, 4, 23)), genc: t(at(2026, 5, 19)), zafer: t(at(2026, 8, 30)),
      yaz: t(at(2026, 7, 15, 12)), yazGece: t(at(2026, 7, 15, 23)), kisGece: t(at(2027, 1, 15, 23)), bahar: t(at(2026, 4, 2, 8)), sonbahar: t(at(2026, 10, 5, 18)),
      kurtar: t(at(2026, 6, 10, 19), risk(at(2026, 6, 10, 19))), erken: t(at(2026, 6, 10, 15), risk(at(2026, 6, 10, 15))), ates: t(at(2026, 6, 10, 15), win(at(2026, 6, 10, 15))),
      bayramRisk: t(at(2026, 10, 29, 19), risk(at(2026, 10, 29, 19))), anmaRisk: t(at(2026, 11, 10, 20), risk(at(2026, 11, 10, 20))), now: theme().id
    };
  });
  assert.equal(T.cum.id, 'cumhuriyet'); assert.match(T.cum.say, /103\. yılı/); assert.equal(T.cum.acc, 'bayrak'); assert.match(T.cum.fx, /konfeti/); assert.ok(T.cum.snd);
  assert.equal(T.anma.id, 'anma'); assert.equal(T.anma.fx, ''); assert.equal(T.anma.acc, ''); assert.equal(T.anma.snd, false); assert.equal(T.anma.sky, 'anma'); assert.match(T.anma.say, /saygı ve özlemle/);
  for (const k of ['y31', 'y24', 'y02']) assert.equal(T[k].id, 'yilbasi', k);
  assert.equal(T.y31.hi + ' ' + T.y31.say, 'Mutlu yıllar! Yeni yıl, yeni devreler!'); assert.equal(T.y31.acc, 'sapka');
  assert.equal(T.d23.id, 'kis');
  assert.equal(T.pi.id, 'pi'); assert.match(T.pi.hi, /π günü/);
  assert.equal(T.cocuk.id, 'cocuk'); assert.equal(T.cocuk.fx, 'balon'); assert.equal(T.genc.id, 'genclik'); assert.equal(T.zafer.id, 'zafer'); assert.match(T.zafer.say, /104\./);
  assert.deepEqual([T.yaz.id, T.yaz.sky, T.yaz.acc], ['yaz', 'ogle', 'gozluk']);
  assert.deepEqual([T.yazGece.id, T.yazGece.fx, T.yazGece.glow], ['yaz', 'atesb', 'lit']);
  assert.deepEqual([T.kisGece.id, T.kisGece.sky, T.kisGece.acc, T.kisGece.fx, T.kisGece.glow, T.kisGece.hi], ['kis', 'gece', 'bere', 'kar', 'lit', 'Gece kuşu musun?']);
  assert.deepEqual([T.bahar.id, T.bahar.sky, T.bahar.hi], ['bahar', 'sabah', 'Günaydın!']);
  assert.deepEqual([T.sonbahar.id, T.sonbahar.sky, T.sonbahar.acc], ['sonbahar', 'aksam', 'yaprak']);
  assert.deepEqual([T.kurtar.id, T.kurtar.glow, T.kurtar.hi], ['kurtar', 'flick', 'Serini kurtaralım!']); assert.equal(T.kurtar.snd, false);
  assert.equal(T.erken.id, 'yaz', 'akşamdan önce kurtarma yok');
  assert.equal(T.ates.id, 'ates'); assert.match(T.ates.hi, /7 günlük seri/);
  assert.equal(T.bayramRisk.id, 'cumhuriyet', 'özel gün önce gelir'); assert.equal(T.anmaRisk.id, 'anma');
  // 4. Oturumda bir kez: ana sayfaya dönünce yeniden çıkmaz
  await page.evaluate(() => { location.hash = 'ayarlar'; }); await secimHazir(page, '#hedef');
  await page.evaluate(() => { location.hash = 'ana'; }); await page.waitForSelector('.pcb'); await page.waitForTimeout(300);
  assert.equal(await page.locator('#kapak').count(), 0, 'ikinci kez yok');
  // 5. Kendiliğinden söner (~2,2 s)
  const p2 = await open('#ana');
  await p2.waitForSelector('#kapak'); await p2.waitForSelector('#kapak', { state: 'detached', timeout: 3000 });
  // 6. Ders bağlantısıyla açılışta kapak yok
  const p3 = await open('#ders-1-1');
  await p3.waitForFunction(() => C && C.q); await p3.waitForTimeout(300);
  assert.equal(await p3.locator('#kapak').count(), 0, 'ders bağlantısında kapak yok');
  // 7. Hoş geldin ekranının üstüne çıkmaz
  const p4 = await open('', { hos: false });
  await p4.waitForSelector('.hos'); await p4.waitForTimeout(300);
  assert.equal(await p4.locator('#kapak').count(), 0, 'hoş geldinde kapak yok');
  // 8. Azaltılmış hareket: durağan, en çok 0,8 s
  const p5 = await open('', { reducedMotion: 'reduce' });
  await p5.waitForSelector('#kapak');
  assert.equal(await p5.evaluate(() => getComputedStyle(document.querySelector('#kapak')).opacity), '1');
  await p5.waitForSelector('#kapak', { state: 'detached', timeout: 1100 });
  // 9. Otomatik testlerde (kanca yoksa) kapak çıkmaz; diğer testler etkilenmez
  const p6 = await open('', { hook: false });
  await p6.waitForSelector('.pcb'); await p6.waitForTimeout(300);
  assert.equal(await p6.locator('#kapak').count(), 0);
  // 10. 390 px'te yatay kaydırma yok; ekran görüntüleri (açık + koyu, kapak ortasında)
  const p7 = await open('', { hook: false, deviceScaleFactor: 2 });
  await p7.waitForSelector('.pcb');
  const SC = { cumhuriyet: [2026, 10, 29, 12], yilbasi: [2026, 12, 31, 20], 'kis-gece': [2027, 1, 15, 23], 'yaz-sabah': [2026, 7, 15, 8], anma: [2026, 11, 10, 10], kurtar: [2026, 12, 9, 19], pi: [2027, 3, 14, 15], cocuk: [2026, 4, 23, 11] };
  for (const scheme of ['light', 'dark']) {
    await p7.emulateMedia({ colorScheme: scheme });
    for (const [name, [y, m, d, h]] of Object.entries(SC)) {
      await p7.evaluate(([y, m, d, h, k]) => { const dt = new Date(y, m - 1, d, h), s = { ...fresh(), streak: 12, last: dayNum(dt) - 1, day: dayNum(dt) - 1, dayXp: 30 }; kapak(theme(dt, k ? s : fresh())); }, [y, m, d, h, name === 'kurtar']);
      await p7.waitForTimeout(1100);
      assert.equal(await p7.evaluate(() => document.documentElement.scrollWidth), 390, name);
      if (shots) await p7.screenshot({ path: `${shots}/kapak-${name}-${scheme === 'light' ? 'acik' : 'koyu'}.png` });
    }
  }
  assert.deepEqual(errors, []);
  console.log('Hepsi geçti');
} catch (e) { console.error('BAŞARISIZ:', e.message, errors); process.exitCode = 1; }
finally { await browser.close(); }
