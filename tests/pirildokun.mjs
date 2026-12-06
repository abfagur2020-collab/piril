// Pırıl'a dokun: ana sayfadaki Pırıl gerçek bir düğme; her dokunuş rastgele bir tepki, kısa balon ve ses verir.
// 5 hızlı dokunuşta başı döner, art arda dokunuşlar düğüm biriktirmez, azaltılmış harekette yalnız balon kalır, bazı cümleler bağlama göredir.
// Çalıştır: node tests/pirildokun.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../index.html', import.meta.url).href;
const browser = await chromium.launch(), errors = [];
async function open(o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...o });
  await ctx.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => m.type() === 'error' && !/Failed to load resource|ERR_FAILED|firebase|gstatic|accounts\.google/i.test(m.text()) && errors.push(m.text()));
  await page.goto(url); await page.waitForSelector('#pt');
  await page.evaluate(() => { window.__s = []; snd = n => __s.push(n); }); // ses casusu
  return [ctx, page];
}
const state = page => page.evaluate(() => { const b = document.querySelector('#pt'), pb = document.querySelector('#pb');
  return { cls: [...b.classList].filter(c => c.startsWith('r-')), text: pb.textContent, on: pb.classList.contains('on'), snd: __s.at(-1) }; });
const R = ['r-zipla', 'r-don', 'r-kanat', 'r-isik', 'r-kipir'];

try {
  for (const dark of [false, true]) {
    const [ctx, page] = await open({ colorScheme: dark ? 'dark' : 'light' });
    // Düğme ve canlı bölge
    assert.deepEqual(await page.evaluate(() => { const b = document.querySelector('.hello #pt'), pb = document.querySelector('.hello #pb');
      return [b.tagName, b.getAttribute('aria-label'), b.type, !!b.querySelector('svg'), pb.getAttribute('aria-live'), pb.textContent]; }), ['BUTTON', 'Pırıl\'a dokun', 'button', true, 'polite', '']);
    assert.equal(await page.getByRole('button', { name: 'Pırıl\'a dokun' }).count(), 1);
    // Tek dokunuş: bir tepki sınıfı, balon metni, ses
    const lines = await page.evaluate(() => [...PT_SOZ, ...ptLines()]), seen = new Set(), sounds = new Set();
    for (let i = 0; i < 8; i++) {
      await page.click('#pt'); const s = await state(page);
      assert.equal(s.cls.length, 1, 'tek tepki'); assert.ok(R.includes(s.cls[0]), s.cls[0]);
      assert.ok(lines.includes(s.text), s.text); assert.ok(s.on); assert.match(s.snd, /^piril[123]$/);
      seen.add(s.cls[0]); sounds.add(s.snd);
      await page.waitForTimeout(720); // hızlı dokunuş sayılmasın
    }
    assert.ok(seen.size >= 3, `tepkiler çeşitli: ${[...seen]}`);
    assert.equal(await page.evaluate(() => PT_SOZ.length), 20);
    // Klavye: Enter da tepki verir
    await page.waitForTimeout(720); await page.focus('#pt'); await page.keyboard.press('Enter');
    assert.equal((await state(page)).cls.length, 1);
    // 5 hızlı dokunuş: baş dönmesi
    await page.waitForTimeout(720);
    for (let i = 0; i < 5; i++) await page.click('#pt', { delay: 0 });
    const dz = await state(page);
    assert.deepEqual(dz.cls, ['r-dizzy']); assert.equal(dz.snd, 'piril4');
    assert.ok((await page.evaluate(() => PT_DZ)).includes(dz.text), dz.text);
    // Art arda 30 dokunuş: hata yok, düğüm birikmez, tek tepki sınıfı
    await page.evaluate(() => { for (let i = 0; i < 30; i++) document.querySelector('#pt').click(); });
    assert.deepEqual(await page.evaluate(() => { const b = document.querySelector('#pt');
      return [b.querySelectorAll('svg').length, b.querySelectorAll('.tfx i').length, b.querySelectorAll('.tdz i').length, document.querySelectorAll('#pb').length, [...b.classList].filter(c => c.startsWith('r-')).length]; }), [1, 8, 3, 1, 1]);
    // Balon kendiliğinden kapanır, tepki sınıfı temizlenir
    await page.waitForTimeout(3000);
    assert.deepEqual(await state(page).then(s => [s.cls, s.on, s.text]), [[], false, '']);
    // Bağlama göre cümleler (rnd sabit: bağlam cümlesi seçilir)
    const ctxLine = await page.evaluate(async () => { rnd = () => 0; const t = dayNum(), out = [];
      Object.assign(S, { last: t, streak: 5, day: t, dayXp: 0, pledge: [] }); document.querySelector('#pt').click(); out.push(document.querySelector('#pb').textContent);
      await new Promise(r => setTimeout(r, 750));
      Object.assign(S, { last: t - 9, streak: 0, day: t, dayXp: S.goal }); document.querySelector('#pt').click(); out.push(document.querySelector('#pb').textContent);
      await new Promise(r => setTimeout(r, 750));
      Object.assign(S, { day: t - 1, plen: 14, pledge: [t - 9, 9, t - 1, 0] }); document.querySelector('#pt').click(); out.push(document.querySelector('#pb').textContent);
      await new Promise(r => setTimeout(r, 750));
      rnd = () => .99; Object.assign(S, { pledge: [] }); document.querySelector('#pt').click(); out.push(document.querySelector('#pb').textContent);
      return out; });
    assert.deepEqual(ctxLine.slice(0, 3), ['5 günlük seri! Alev alev!', 'Hedefi bitirdin, şimdi biraz dinlen ya da bir ders daha?', 'Seri hedefin 9/14. Adım adım gidiyoruz!']);
    assert.ok(lines.includes(ctxLine[3]), 'bağlam yoksa genel cümle');
    assert.doesNotMatch((await page.evaluate(() => PT_SOZ.join(' '))), /kaybettin|ayıp|neden çalışmadın|üzdün/i, 'suçlayıcı cümle yok');
    // Sesler kısa (≤ 0,4 s)
    assert.deepEqual(await page.evaluate(() => ['piril1', 'piril2', 'piril3', 'piril4'].map(k => Math.max(...SND[k].map(x => x[1] + x[2])) <= .4)), [true, true, true, true]);
    await ctx.close();
  }
  // Azaltılmış hareket: yalnız balon, hareket sınıfı yok; ses yine çalar (ayar açıksa)
  {
    const [ctx, page] = await open({ reducedMotion: 'reduce' });
    await page.click('#pt'); const s = await state(page);
    assert.deepEqual([s.cls, s.on, !!s.text, /^piril/.test(s.snd)], [[], true, true, true]);
    for (let i = 0; i < 5; i++) await page.click('#pt', { delay: 0 });
    assert.deepEqual((await state(page)).cls, [], 'baş dönmesinde de hareket yok');
    await ctx.close();
  }
  // Ses kapalıyken gerçek snd sessiz kalır (ayar saygısı)
  {
    const ctx = await browser.newContext(); await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); localStorage.setItem('piril-hos', '1'); });
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
    await page.goto(url); await page.waitForSelector('#pt');
    assert.equal(await page.evaluate(() => { S.snd = false; let n = 0; const A = window.AudioContext; window.AudioContext = function () { n++; return new A(); }; actx = null; document.querySelector('#pt').click(); return n; }), 0);
    await ctx.close();
  }
  assert.deepEqual(errors, []);
  console.log('Hepsi geçti');
} catch (e) { console.error('BAŞARISIZ:', e.message, e.stack.split('\n').find(l => l.includes('pirildokun.mjs')), errors); process.exitCode = 1; }
finally { await browser.close(); }
