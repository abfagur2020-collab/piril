// İlerleme çubuklarının dolumu (yalnız görünüm): ana sayfa günlük hedef ve görev çubukları, Rozetler (Profil) çubukları, ders
// ilerleme çubuğu ilk görünüşte %0'dan hedefe ~1,2 sn içinde dolar; sekmeye her girişte yeniden dolar; aşağıda kalan çubuk
// ancak kaydırılıp görününce dolar; değer değişince eski değerden yeniye akar; azaltılmış harekette anında son değerdedir.
// style.width ve aria-valuenow her an son değerdir (canlanma görsel). Yatay taşma yok.
// Çalıştır: node tests/bar-dolum.mjs
import './_profil.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href;
const browser = await chromium.launch(), errors = [];

// Sayfa başından itibaren ana sayfa hedef çubuğunu her karede kaydeder (ilk görünüş anını kaçırmamak için).
const REC = () => {
  window.__rec = [];
  let t0 = 0;
  const f = () => {
    const el = document.querySelector('[data-spane="ana"] .goal .bar > i');
    if (el) {
      const now = performance.now(); if (!t0) t0 = now;
      const p = el.parentNode.getBoundingClientRect().width;
      if (now - t0 < 2000) window.__rec.push({ t: now - t0, w: p ? el.getBoundingClientRect().width / p * 100 : -1, sw: el.style.width, v: el.parentNode.getAttribute('aria-valuenow') });
    }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};
// Durum bir kurulum sayfasında hazırlanır; ölçülen sayfa onu localStorage'a yazmadan, yalnız okumayı değiştirerek alır
// (başlangıç betiğinde localStorage'a yazmak ve sayfalar arası yazı Chromium'da ara sıra kayboluyor; bkz. _profil.mjs).
let STATE = null;
async function state() {
  if (STATE) return STATE;
  const setup = await browser.newPage();
  await setup.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  await setup.goto(url + '#ana');
  await setup.waitForSelector('[data-spane="ana"] .goal .bar');
  // Bugün 15/30 XP (hedef %50), 250 XP (Beş yüz rozeti %50), 10 zor doğru (Zor iş %50), hedef günü 1, en uzun seri 2
  STATE = await setup.evaluate(() => { S.day = dayNum(); S.dayXp = 15; S.xp = 250; S.ok = { ...(S.ok || {}), z3: 10 }; S.goalDays = 1; S.bestStreak = Math.max(S.bestStreak || 0, 2); return JSON.stringify(S); });
  await setup.context().close();
  return STATE;
}
async function open(opt = {}) {
  const st = await state();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opt });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|firebase|gstatic|accounts\.google/i.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(st => {
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) { return k === 'piril-v1' ? st : k === 'piril-hos' ? '1' : get.call(this, k); };
  }, st);
  await page.addInitScript(REC);
  await page.goto(url + '#ana');
  await page.waitForSelector('[data-spane="ana"] .goal .bar');
  assert.equal(await page.getAttribute('[data-spane="ana"] .goal .bar', 'aria-valuenow'), '15', 'durum yüklendi');
  return page;
}
// Eylemi çalıştırır, sonra seçilen çubuğun görünen yüzdesini her karede ms boyunca örnekler.
const act = (page, code, sel, ms = 1400) => page.evaluate(({ code, sel, ms }) => new Promise(res => {
  (0, eval)(code);
  const out = [], t0 = performance.now();
  const f = () => {
    const el = typeof sel === 'string' ? document.querySelector(sel) : null, now = performance.now() - t0;
    if (el) { const p = el.parentNode.getBoundingClientRect().width; out.push({ t: now, w: p ? el.getBoundingClientRect().width / p * 100 : -1, sw: el.style.width, v: el.parentNode.getAttribute('aria-valuenow') }); }
    if (now < ms) requestAnimationFrame(f); else res(out);
  };
  f();
}), { code, sel, ms });
const near = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;
const at = (s, t) => s.find(x => x.t >= t) || s[s.length - 1];
const fills = (s, target, msg, from = 0) => {
  assert.ok(s.length > 5, msg + ': örnek var');
  assert.ok(s.every(x => x.sw === target + '%'), msg + ': style.width hep son değer ' + JSON.stringify(s.slice(0, 2)));
  assert.ok(near(s[0].w, from, 3), `${msg}: ${from}% civarından başlar (ilk ${s[0].w.toFixed(1)})`);
  assert.ok(s.some(x => x.w > from + 1 && x.w < target - 1), msg + ': arada değerler (yumuşak)');
  assert.ok(near(at(s, 1200).w, target), `${msg}: 1,2 sn içinde hedefte (${at(s, 1200).w.toFixed(1)} / ${target})`);
  for (let i = 1; i < s.length; i++) assert.ok(target >= from ? s[i].w >= s[i - 1].w - 0.5 : s[i].w <= s[i - 1].w + 0.5, msg + ': geri gitmez');
};
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.ak-swipe-pane, .ak-subpage .ak-sub-body')].every(p => p.scrollWidth <= p.clientWidth + 1));

try {
  // 1. İlk açılış: ana sayfa hedef çubuğu %0'dan %50'ye; aria ve style.width baştan son değer
  const page = await open();
  await page.waitForTimeout(1600);
  const rec = await page.evaluate(() => window.__rec);
  fills(rec, 50, 'açılışta hedef çubuğu');
  assert.ok(rec.every(x => x.v === '15'), 'aria-valuenow baştan 15');
  assert.ok(await noOverflow(page), 'yatay taşma yok');

  // 2. Değer artışı (XP kazanıldı, aynı ekran yeniden çizildi): eski değerden (%50) yeniye (%80)
  const up = await act(page, 'S.dayXp = 24; save(); route();', '[data-spane="ana"] .goal .bar > i');
  fills(up, 80, 'XP artışı', 50);
  assert.ok(up.every(x => x.v === '24'), 'aria-valuenow hemen 24');
  // aynı değerle yeniden çizim sessizdir (her tıklamada baştan dolmaz)
  const same = await act(page, 'route();', '[data-spane="ana"] .goal .bar > i', 300);
  assert.ok(same.every(x => near(x.w, 80)), 'aynı değerde yeniden çizim sabit');

  // 3. Sekmeye giriş: Profil'e geçip Ana'ya dönünce görev ve hedef çubukları %0'dan yeniden dolar (sıralı)
  await page.click('#ak-fixed-nav nav button:nth-child(3)');
  await page.waitForTimeout(500);
  const back = await act(page, "document.querySelector('#ak-fixed-nav nav button').click();", '[data-spane="ana"] .goal .bar > i');
  fills(back, 80, 'sekmeye dönüşte hedef çubuğu');
  const quests = await page.evaluate(() => [...document.querySelectorAll('[data-spane="ana"] .qst .bar > i')].map(i => [i.style.width, i.parentNode.getBoundingClientRect().width ? i.getBoundingClientRect().width / i.parentNode.getBoundingClientRect().width * 100 : 0]));
  assert.ok(quests.length >= 1, 'görev çubukları var');
  for (const [sw, w] of quests) assert.ok(near(w, parseFloat(sw)), `görev çubuğu son değerde (${w} / ${sw})`);

  // 3b. Seri hedefi (söz) noktaları: yanan günler soldan sırayla belirir, sonunda hepsi görünür; yeniden çizimde sessiz
  const dotsAnim = await page.evaluate(() => {
    const t = dayNum(); S.plen = 7; S.last = t - 1; S.streak = 3; S.pledge = [t - 3, 3, t - 1, 0]; save(); route();
    const on = [...document.querySelectorAll('[data-spane="ana"] .soz ol li.on')];
    return { n: on.length, hidden: on.filter(li => getComputedStyle(li).opacity === '0').length, anims: on.map(li => li.getAnimations().length) };
  });
  assert.equal(dotsAnim.n, 3, 'üç yanan gün');
  assert.equal(dotsAnim.hidden, 3, 'görünmeden önce sırayla belirmek için bekler');
  await page.evaluate(() => document.querySelector('[data-spane="ana"] .soz').scrollIntoView({ block: 'center' })); // kart görevlerin altında; noktalar görününce canlanır
  await page.waitForTimeout(1300);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-spane="ana"] .soz ol li.on')].map(li => [li.className, getComputedStyle(li).opacity, li.getAnimations().length])), [['on', '1', 0], ['on', '1', 0], ['on', '1', 0]], 'noktalar yandı');
  assert.equal(await page.evaluate(() => { route(); return [...document.querySelectorAll('[data-spane="ana"] .soz ol li.on')].filter(li => li.classList.contains('ak-sp') || li.getAnimations().length).length; }), 0, 'aynı değerde yeniden çizim sessiz');

  // 4. Rozetler alt sayfası (Profil): görünür çubuklar dolar; aşağıda kalan çubuk kaydırılmadan dolmaz, görününce dolar
  await page.click('#ak-fixed-nav nav button:nth-child(3)');
  await page.waitForTimeout(500);
  await page.click('#bdgmore');
  await page.waitForSelector('#badges-page.is-open .ak-bdg-card .bar');
  await page.waitForTimeout(1500);
  const bd = await page.evaluate(() => {
    const vis = (i) => { const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    const w = i => i.getBoundingClientRect().width / i.parentNode.getBoundingClientRect().width * 100;
    const all = [...document.querySelectorAll('#badges-page .ak-bdg-card .bar > i')];
    all.forEach((i, k) => i.dataset.k = k);
    const below = all.filter(i => parseFloat(i.style.width) > 0 && !vis(i));
    return { shown: all.filter(i => vis(i) && i.style.width !== '0%').map(i => [parseFloat(i.style.width), w(i)]), below: below.map(i => [i.dataset.k, parseFloat(i.style.width), w(i), i.parentNode.getAttribute('aria-valuenow')]) };
  });
  assert.ok(bd.shown.length >= 1, 'görünür rozet çubuğu var');
  for (const [t, w] of bd.shown) assert.ok(near(w, t), `görünür rozet çubuğu doldu (${w} / ${t})`);
  assert.ok(bd.below.length >= 1, 'aşağıda kalan dolu rozet çubuğu var: ' + JSON.stringify(bd.below));
  const [k, tgt, w0, aria] = bd.below.at(-1);
  assert.ok(w0 < 1, `aşağıdaki çubuk görünmeden dolmadı (${w0})`);
  assert.equal(aria, String(tgt), 'aşağıdaki çubuğun aria-valuenow son değerde');
  const sc = await act(page, `document.querySelector('#badges-page [data-k="${k}"]').scrollIntoView({ block: 'center' });`, `#badges-page [data-k="${k}"]`);
  fills(sc.filter(x => x.t > 40 || x.w < 1), tgt, 'kaydırılınca rozet çubuğu');
  assert.ok(await noOverflow(page), 'rozetlerde yatay taşma yok');
  await page.keyboard.press('Escape');
  await page.context().close();

  // 5. Ders ilerleme çubuğu: cevapta eski değerden (%25) yeniye (%50) akar, %0'dan değil; style.width ve aria hemen son değer
  const lp = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await lp.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  lp.on('pageerror', e => errors.push(String(e)));
  await lp.goto(url);
  await lp.evaluate(() => { const ids = Object.keys(QUESTIONS), mc = ids.filter(id => QUESTIONS[id].t === 'mc' && QUESTIONS[id].o.length >= 3); start([mc[0], mc[1], mc[2], mc[3]], LESSONS[0].id); });
  await lp.waitForTimeout(400);
  const a1 = await act(lp, 'C.ans = C.q.a; check();', '.top .bar > i');
  fills(a1, 25, 'ilk cevapta ders çubuğu', 0);
  assert.ok(a1.every(x => x.v === '1'), 'ders çubuğu aria hemen 1');
  const nx = await act(lp, "document.querySelector('#nx').click();", '.top .bar > i', 300);
  assert.ok(nx.every(x => near(x.w, 25)), 'sıradaki soru aynı genişlikte (yeniden dolmaz)');
  const a2 = await act(lp, 'C.ans = C.q.a; check();', '.top .bar > i');
  fills(a2, 50, 'ikinci cevapta ders çubuğu', 25);
  assert.ok(a2.every(x => x.v === '2'), 'ders çubuğu aria hemen 2');
  await lp.close();

  // 6. Azaltılmış hareket: hedef çubuğu ilk karede son değerde, ders çubuğu cevapta anında
  const rm = await open({ reducedMotion: 'reduce' });
  await rm.waitForTimeout(600);
  const rr = await rm.evaluate(() => window.__rec);
  assert.ok(rr.length && rr.every(x => near(x.w, 50) && x.sw === '50%' && x.v === '15'), 'azaltılmış harekette anında: ' + JSON.stringify(rr.slice(0, 2)));
  const rb = await act(rm, "document.querySelector('#ak-fixed-nav nav button:nth-child(2)').click(); setTimeout(() => document.querySelector('#ak-fixed-nav nav button').click(), 50);", '[data-spane="ana"] .goal .bar > i', 600);
  assert.ok(rb.every(x => near(x.w, 50)), 'azaltılmış harekette sekme dönüşü yeniden dolmaz');
  await rm.evaluate(() => { const ids = Object.keys(QUESTIONS), mc = ids.filter(id => QUESTIONS[id].t === 'mc' && QUESTIONS[id].o.length >= 3); start([mc[0], mc[1], mc[2], mc[3]], LESSONS[0].id); });
  const ra = await act(rm, 'C.ans = C.q.a; check();', '.top .bar > i', 300);
  assert.ok(ra.every(x => near(x.w, 25)), 'azaltılmış harekette ders çubuğu anında');
  assert.equal(await rm.evaluate(() => document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.bar, .duo-prog, .sbar, .dots') && !(a instanceof CSSAnimation) && !(a instanceof CSSTransition)).length), 0, 'azaltılmış harekette çubuk canlanması yok');
  await rm.context().close();

  assert.deepEqual(errors, [], 'konsol hatası yok');
  console.log('bar-dolum: tamam');
} catch (e) {
  console.log('HATA', e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
