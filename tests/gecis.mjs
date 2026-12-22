// Soru geçişi ve geri bildirim animasyonları: yalnız görünüm. İçerik anında değişir ve hemen dokunulabilir; süsler dokunmayı engellemez ve kendiliğinden kalkar.
// Çalıştır: node tests/gecis.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href;
const browser = await chromium.launch(), errors = [];
const open = async (opt = {}) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, ...opt });
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  // Üç çoktan seçmeli ve bir sayı sorusu; ilk dersin kimliğiyle (önceki ders yok, ısınma sorusu araya girmez)
  await page.evaluate(() => {
    const ids = Object.keys(QUESTIONS), mc = ids.filter(id => QUESTIONS[id].t === 'mc' && QUESTIONS[id].o.length >= 3), num = ids.find(id => QUESTIONS[id].t === 'num');
    start([mc[0], mc[1], num, mc[2]], LESSONS[0].id);
  });
  return page;
};
const anim = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].map(e => getComputedStyle(e).animationName), sel);
const bar = page => page.evaluate(() => { const b = document.querySelector('.top .bar'); return { v: b.getAttribute('aria-valuenow'), w: b.querySelector('i').style.width, surge: b.classList.contains('surge'), glow: getComputedStyle(b.querySelector('i'), '::after').animationName }; });
const deco = page => page.evaluate(() => [...document.querySelectorAll('.xpfly,.bzap')].map(e => [e.className, getComputedStyle(e).pointerEvents, e.getAttribute('aria-hidden')]));
try {
  const page = await open();
  // 1. İlk soru: genel ekran girişi (sağdan kayma yalnız Devam'la)
  assert.deepEqual(await anim(page, 'main'), ['scr-in']);
  assert.equal(await page.locator('.qi').count(), 0);
  assert.deepEqual(await bar(page), { v: '0', w: '0%', surge: false, glow: 'none' });

  // 2. Doğru şık: yeşil nabız, köşede çizilen onay, çubuk akar, XP çipi uçar
  const a1 = await page.evaluate(() => C.q.a);
  await page.click(`.opt[data-i="${a1}"]`);
  assert.equal(await page.getAttribute(`.opt[data-i="${a1}"]`, 'aria-pressed'), 'true');
  assert.match((await anim(page, '.opt[aria-pressed=true]'))[0], /none|q-in/);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.opt[aria-pressed=true]')).transform !== 'none'), true, 'seçili şık hafif büyür');
  await page.click('#ok');
  assert.deepEqual(await anim(page, '.opt.good'), ['okpop']);
  assert.equal(await page.locator('.opt.good .tick').count(), 1, 'onay işareti');
  assert.deepEqual(await anim(page, '.opt.good .tick path'), ['tick']);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.opt.good .tick path')).strokeDasharray), '21px');
  assert.deepEqual(await bar(page), { v: '1', w: '25%', surge: true, glow: 'surge' });
  assert.deepEqual(await anim(page, '.top .bar'), ['barglow']);
  assert.deepEqual(await deco(page), [['xpfly', 'none', 'true']]);
  assert.match(await page.textContent('.xpfly'), /^\+\d+$/);
  assert.deepEqual(await anim(page, '.foot .fb'), ['none'], 'doğruda sarsıntı yok');

  // 3. Devam: sıradaki soru eşzamanlı çizilir, sağdan sırayla kayar; şık 50 ms içinde tıklanabilir
  // Süre sayfanın içinde ölçülür (Devam tıklaması → şık dokunulabilir): Playwright'ın tarayıcıya gidip gelme süresi
  // (paralel test yükünde 60+ ms) uygulamanın tepki süresine karışmasın.
  await page.evaluate(() => {
    window.__t = []; window.__hazir = null;
    document.addEventListener('click', e => __t.push([e.target.closest('button')?.id || e.target.closest('.opt')?.dataset.i, performance.now()]), true);
    document.addEventListener('click', e => {
      if (e.target.closest('button')?.id !== 'nx') return;
      const t0 = performance.now();
      const bak = () => { const o = document.querySelector('.opt[data-i="0"]'); if (o) { const r = o.getBoundingClientRect(); if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.opt') === o) return void (__hazir = performance.now() - t0); } if (performance.now() - t0 < 1000) setTimeout(bak, 0); };
      bak();
    });
  });
  await page.click('#nx');
  const st = await page.evaluate(() => { const o = document.querySelector('.opt[data-i="0"]'), r = o.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return { x, y, hit: document.elementFromPoint(x, y)?.closest('.opt') === o }; });
  await page.mouse.click(st.x, st.y);
  const t = await page.evaluate(() => __t);
  assert.ok(st.hit, 'şık animasyon sırasında da dokunulabilir');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'kayarken yatay taşma yok');
  assert.equal(t.length, 2); assert.equal(t[0][0], 'nx'); assert.equal(t[1][0], '0');
  const hazir = await page.evaluate(() => __hazir);
  console.log(`Devam → şık dokunulabilir: ${hazir?.toFixed(1)} ms (Playwright ile tıklama arası ${(t[1][1] - t[0][1]).toFixed(1)} ms)`);
  assert.ok(hazir !== null && hazir < 50, 'şık 50 ms içinde tıklanabilir');
  assert.equal(await page.getAttribute('.opt[data-i="0"]', 'aria-pressed'), 'true', 'tıklama işlendi');
  assert.equal(await page.isDisabled('#ok'), false);
  assert.deepEqual(await anim(page, 'main'), ['none']);
  assert.deepEqual(await anim(page, '.top'), ['none'], 'üst çubuk yerinde durur');
  for (const s of ['.kind', 'h1.q', '.opt']) assert.ok((await anim(page, s)).every(n => n === 'q-in'), s);
  const order = await page.evaluate(() => [...document.querySelectorAll('.qi')].map(e => +e.style.getPropertyValue('--i')));
  assert.deepEqual(order, order.map((_, i) => Math.min(i, 7)), 'sıralı gecikme');
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('.qi')].every(e => document.querySelector('.kind').compareDocumentPosition(e) & 4 || e.matches('.kind'))), 'tür satırı ilk');
  assert.deepEqual(await bar(page), { v: '1', w: '25%', surge: false, glow: 'none' }, 'yeni soru aynı genişlikte');

  await page.waitForTimeout(1000);
  assert.deepEqual(await deco(page), [], 'XP çipi ~1 sn içinde kalktı');
  // 4. Yanlış şık: seçilen sarsılır, doğrusu yumuşakça yanar ve onaylanır; çubuk ikinci kez sarsılmaz
  const a2 = await page.evaluate(() => C.q.a), w2 = a2 === 0 ? 1 : 0;
  await page.click(`.opt[data-i="${w2}"]`); await page.click('#ok');
  assert.deepEqual(await anim(page, '.opt.bad'), ['shake']);
  assert.deepEqual(await anim(page, '.opt.good'), ['okglow']);
  assert.equal(await page.locator(`.opt.good[data-i="${a2}"] .tick`).count(), 1);
  assert.equal(await page.evaluate(() => document.querySelector('.foot').classList.contains('own')), true);
  assert.deepEqual(await anim(page, '.foot .fb'), ['none'], 'tek sarsıntı');
  assert.deepEqual(await anim(page, '.foot'), ['rise']);
  assert.equal((await bar(page)).v, '2', 'derste yanlış da ilerletir');
  assert.deepEqual(await deco(page), [], 'yanlışta XP çipi yok');

  // 5. Sayı sorusu: yanlışta kutu kırmızı parlar ve sarsılır
  await page.click('#nx');
  assert.equal(await page.evaluate(() => C.q.t), 'num');
  assert.ok((await anim(page, 'form.num')).every(n => n === 'q-in'));
  await page.fill('#n', '987654'); await page.click('#ok');
  assert.deepEqual(await anim(page, '#n.bad'), ['nflash, shake']);
  assert.deepEqual(await anim(page, '.foot .fb'), ['none']);

  // 6. Son soru doğru: çubuk dolar, uçta kıvılcım; süsler ~1 sn içinde kalkar
  await page.click('#nx');
  await page.click(`.opt[data-i="${await page.evaluate(() => C.q.a)}"]`); await page.click('#ok');
  assert.deepEqual(await bar(page), { v: '4', w: '100%', surge: true, glow: 'surge' });
  assert.deepEqual((await deco(page)).sort(), [['bzap', 'none', 'true'], ['xpfly', 'none', 'true']]);
  assert.equal(await page.locator('.bzap i').count(), 8);
  assert.deepEqual(await anim(page, '.bzap i'), Array(8).fill('spark'));
  await page.waitForTimeout(1000);
  assert.deepEqual(await deco(page), [], 'süsler kalktı');
  await page.click('#nx');
  while (await page.evaluate(() => C?.fin && !!document.querySelector('#ok'))) { // telafi turu: yanlışlar bir kez daha sorulur
    await page.evaluate(() => { const q = C.q; if (q.t === 'num') { document.querySelector('#n').value = String(q.a).replace('.', ','); document.querySelector('#n').dispatchEvent(new Event('input', { bubbles: true })); } else document.querySelector(`.opt[data-i="${q.a}"]`).click(); });
    await page.click('#ok'); await page.click('#nx');
  }
  await page.waitForSelector('.end, .fin, #xpn');
  await page.close();

  // 7. Azaltılmış hareket: animasyon yok, süs öğesi eklenmez; içerik aynı çalışır
  const calm = await open({ reducedMotion: 'reduce' });
  await calm.click(`.opt[data-i="${await calm.evaluate(() => C.q.a)}"]`); await calm.click('#ok');
  assert.ok((await anim(calm, '.opt, .opt .tick path, .top .bar, .foot')).every(n => n === 'none'));
  assert.equal(await calm.evaluate(() => getComputedStyle(document.querySelector('.top .bar i'), '::after').animationName), 'none');
  assert.deepEqual(await deco(calm), []);
  assert.equal((await bar(calm)).v, '1');
  await calm.click('#nx');
  assert.ok((await anim(calm, 'main, .qi')).every(n => n === 'none'));
  await calm.close();

  assert.deepEqual(errors, []);
  console.log('gecis: tamam');
} finally { await browser.close(); }
