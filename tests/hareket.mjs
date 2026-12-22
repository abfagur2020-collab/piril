// Hareket kuralları ("20 Practical Animation Tips" videosu): stil sayfası taranır ve gerçek ekranlarda hesaplanan değerler ölçülür.
// Yeni bir animasyon eklenince: arayüz tepkisiyse UI listesine (en çok 300 ms), süsse SUS listesine gerekçesiyle yazılır.
// Çalıştır: node tests/hareket.mjs   (EKRAN=klasör verilirse animasyon ortası görüntüler oraya yazılır)
import './_profil.mjs';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const dosya = new URL('../index.html', import.meta.url), url = pathToFileURL(dosya.pathname).href, SHOT = process.env.EKRAN;
const html = readFileSync(dosya, 'utf8'), css = html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, ''), kit = readFileSync(new URL('../js/ui-kit.js', import.meta.url), 'utf8');
const browser = await chromium.launch(), errors = [];

// Arayüz tepkisi olan animasyonlar: en çok 300 ms
const UI = 'scr-in q-in hsin rise tpin qdf qdu rcard gpin gpout okpop okglow shake nflash knope nope zap halo dalga dm-gir pt-in tickpop tick akCkPop goo hkf'.split(' ');
// Süs: kutlama, ödül, Pırıl, açılış kapağı, sürekli döngüler. Dokunmayı engellemez ya da kullanıcı beklemez.
const SUS = ('flick ignite fly-in bob flap pjump pshade pspin pfloat ppulse pbulb phalo psprk pwig pdizzy pdzs porbit titre titreg kfade kcloud kfall krise kdrift twk kin glow crb ' + // Pırıl, seri alevi, kapak
  'spark cheer zip pfade pdance ring ptitle burst qtoast qspin zflash ucx ucy ucz fin-ignite fin-flick wiggle hop barglow surge ' + // kutlama, uçan XP, ders sonu, dolan çubuk parıltısı
  'rin1 rin2 rgrid relec rspark rfly rbl rhalo rpulse rsay rshad rring sflash sfront sbolt tear qbob ' + // ders öncesi sahne
  'vcpulse vcbar vcring vcbob vcblink vctalk vcrecpulse vcFlyIn vcHover3d duoFadeIn duoPop').split(' '); // görüntülü mülakat karakteri
// 300 ms'yi geçebilen geçişler: hepsi veri/süre gösteren dolumlar ya da ödül
const UZUN = { '.top .bar i': 'ders ilerlemesi dolar', '.gl .bar i': 'günlük hedef dolar', '.duo-prog i': 'ilerleme dolar', '.upbar.busy .upfill': 'güncelleme ilerlemesi', '.chest .lid': 'sandık kapağı (ödül)' };
// Sürekli will-change yalnız gerçekten hareket edenlerde
const WC = ['nav .pill', '.xpfly, .ucur > i', '.xpfly > b, .ucur svg', '.ak-sheet', '.ak-subpage', '.ak-swipe-track', '.ak-roll > i > b'];

const ac = async (opt = {}, hash = '#ana') => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, ...opt });
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  await page.goto(url + hash); await page.waitForSelector('[data-spane=ana] .scr'); await page.evaluate(() => kapakEnd?.());
  return page;
};
const cek = async (page, ad) => { if (SHOT) await page.screenshot({ path: `${SHOT}/hareket-${ad}.png` }); };
const dur = page => page.evaluate(() => document.getAnimations().forEach(a => a.pause())); // görüntü için dondur
const soru = (page, t = 'mc') => page.evaluate(t => { const ids = Object.keys(QUESTIONS).filter(id => QUESTIONS[id].t === t); start(ids.slice(0, 2), LESSONS[0].id); }, t);

try {
  const page = await ac();

  /* ---------------- Stil sayfası ---------------- */
  // 2: hiçbir şey sıfırdan büyümez (scaleX(0) çubuk/çizgi dolumudur, sayılmaz)
  for (const [ad, k] of [['index.html', css], ['ui-kit.js', kit]]) assert.deepEqual(k.match(/scale(3d)?\(\s*0(\.0+)?\s*[,)]/g) || [], [], ad + ': scale(0) yok');
  // 10: ease-in yok (yerleşik ya da eğriyle)
  assert.deepEqual(css.match(/[^;{}]*\bease-in(?!-out)[^;{}]*/g) || [], [], 'ease-in yok');
  const egri = (x1, y1, x2, y2) => { let a = 0, b = 1; const f = (t, p, q) => 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; f(m, x1, x2) < .5 ? a = m : b = m; } return f(a, y1, y2); };
  for (const m of (css + kit).matchAll(/cubic-bezier\(([^)]+)\)/g)) assert.ok(egri(...m[1].split(',').map(Number)) > .4, 'hızlanan (ease-in) eğri: ' + m[0]);

  const kural = await page.evaluate(() => {
    const kok = getComputedStyle(document.documentElement), coz = s => s.replace(/var\((--[et]-[\w-]+)\)/g, (_, v) => kok.getPropertyValue(v).trim()), out = [];
    const gez = (rs, med) => { for (const r of rs) { if (r.selectorText) { const st = r.style; out.push({ s: r.selectorText, med, tr: coz(st.transition || ''), an: coz(st.animation || ''), wc: st.willChange, tf: st.transform + st.scale + st.translate }); } else if (r.type !== CSSRule.KEYFRAMES_RULE && r.cssRules) gez(r.cssRules, med + ' ' + (r.conditionText || '')); } };
    for (const sh of document.styleSheets) if (sh.ownerNode.id !== 'sqcss') gez(sh.cssRules, '');
    return { out, vars: ['--e-out', '--e-io', '--e-yay', '--t-hizli', '--t-orta', '--t-uzun'].map(v => kok.getPropertyValue(v).trim()) };
  });
  assert.ok(kural.vars.every(Boolean), 'hareket değişkenleri tanımlı'); // 13
  const ms = t => parseFloat(t) * (/ms$/.test(t) ? 1 : 1000), parca = v => v.split(/,(?![^(]*\))/).map(x => x.trim()).filter(Boolean);
  const bilinmeyen = new Set();
  for (const r of kural.out) {
    // 5 ve 13: geçiş süresi en çok 300 ms, yerleşik eğri yok
    for (const p of parca(r.tr)) {
      if (/^none|none running none$/.test(p)) continue; // animation:none
      const t = p.replace(/calc\([^)]*\)+/g, '').match(/[\d.]+m?s\b/);
      if (t && !(r.s in UZUN)) assert.ok(ms(t[0]) <= 300, `${r.s}: geçiş ${t[0]} (${p})`);
      if (t) assert.match(p, /cubic-bezier|linear|steps/, `${r.s}: yerleşik eğri (${p})`);
    }
    for (const p of parca(r.an)) {
      const ad = p.split(/\s+/).find(w => UI.includes(w) || SUS.includes(w));
      if (/^none|none running none$/.test(p)) continue; // animation:none
      if (!ad) { bilinmeyen.add(`${r.s}: ${p}`); continue; }
      const t = p.match(/(?:^|\s)([\d.]+m?s)\b/); if (UI.includes(ad) && t) assert.ok(ms(t[1]) <= 300, `${r.s}: ${ad} ${t[1]}`);
    }
    // 12: hover yalnız gerçek işaretçide; 8: üstüne gelinen öğe kendisi oynamaz (titremez)
    if (/:hover/.test(r.s)) { assert.match(r.med, /hover:\s*hover/, `${r.s} dokunmatikte de çalışır`); assert.equal(r.tf, '', `${r.s} hover'da yer değiştirir`); }
    // 20: will-change yalnız listede
    if (r.wc) assert.ok(WC.includes(r.s), 'will-change: ' + r.s);
  }
  assert.deepEqual([...bilinmeyen], [], 'sınıflandırılmamış animasyon: UI ya da SUS listesine ekle');

  /* ---------------- 9: dokunma alanı 44 px ---------------- */
  const kucuk = () => page.evaluate(() => [...document.querySelectorAll('button,a[href],input,select,[role=switch]')].filter(e => {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || c.visibility === 'hidden' || c.pointerEvents === 'none' || e.closest('.sr') || e.matches('.term')) return false; // .term: cümle içindeki sözcük
    const a = getComputedStyle(e, '::after'), ek = a.content !== 'none' && a.position === 'absolute' ? Math.max(0, -parseFloat(a.top)) + Math.max(0, -parseFloat(a.bottom)) : 0;
    return r.height + ek < 43.9 || r.width < 43.9;
  }).map(e => `${e.className || e.id} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  assert.deepEqual(await kucuk(), [], 'dört sekme');
  await page.evaluate(() => { location.hash = 'araclar'; }); await page.waitForSelector('.pt-tab'); assert.deepEqual(await kucuk(), [], 'araçlar');
  for (const t of ['mc', 'num', 'sira', 'sim']) { await soru(page, t); assert.deepEqual(await kucuk(), [], 'soru ' + t); }

  /* ---------------- 1: basınca .97 ---------------- */
  const basili = async sel => { await page.locator(sel).first().evaluate(e => e.scrollIntoView({ block: 'center' })); const b = await page.locator(sel).first().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(260);
    const m = await page.locator(sel).first().evaluate(e => new DOMMatrix(getComputedStyle(e).transform).a); await page.mouse.move(b.x + b.width / 2, b.y - 60); await page.mouse.up(); return +m.toFixed(3); };
  await soru(page); await page.waitForTimeout(300);
  assert.equal(await basili('.opt[data-i="0"]'), .97, 'şık'); assert.equal(await basili('.x'), .97, 'kapat');
  await page.evaluate(() => { location.hash = 'ana'; }); await page.waitForSelector('[data-spane=ana] .cbtn'); await page.waitForTimeout(400);
  assert.equal(await basili('.cbtn'), .97, 'Devam et');
  await page.evaluate(() => akSwipeGo(3)); await page.waitForTimeout(350);
  assert.equal(await basili('#ydown'), .97, 'ayar düğmesi'); assert.equal(await basili('#hedef + .ak-select-trigger'), .97, 'seçici');

  /* ---------------- 6: klavyeyle gezinmede geçiş yok ---------------- */
  const trs = () => page.evaluate(() => getComputedStyle(document.querySelector('.ak-swipe-track')).transitionDuration);
  assert.equal(await trs(), '0.28s'); await page.keyboard.press('Tab'); assert.equal(await trs(), '0s', 'tuştan sonra anında');
  await page.focus('#hedef + .ak-select-trigger'); await page.keyboard.press('Enter'); await page.waitForSelector('.ak-morph-wrap.is-open');
  assert.equal(await page.$eval('.ak-morph-menu', e => new DOMMatrix(getComputedStyle(e).transform).a), 1, 'menü klavyeyle anında tam boy');
  await page.keyboard.press('Escape'); await page.waitForSelector('.ak-morph-wrap', { state: 'detached' });
  assert.equal(await page.evaluate(() => document.querySelector('#ak-svp').scrollLeft), 0, 'ray yana kaymadı'); await page.mouse.click(2, 400); assert.equal(await trs(), '0.28s', 'dokununca geri gelir');
  assert.equal(await page.evaluate(() => document.querySelector('[data-spane=ayarlar]>.scr').getAnimations().filter(a => a.playState === 'running').length), 0, 'dokununca giriş animasyonu baştan oynamaz');

  /* ---------------- 4: menü tetikleyiciden çıkar ---------------- */
  await page.click('#hedef + .ak-select-trigger'); await page.waitForSelector('.ak-morph-wrap.is-open'); await page.waitForTimeout(70); await cek(page, 'menu'); assert.equal(await page.evaluate(() => document.querySelector('#ak-svp').scrollLeft), 0, 'ray yana kaymadı');
  const org = await page.evaluate(() => { const m = document.querySelector('.ak-morph-menu'), t = document.querySelector('#hedef + .ak-select-trigger').getBoundingClientRect(), [ox, oy] = m.style.transformOrigin.split(' ').map(parseFloat); return [parseFloat(m.style.left) + ox - (t.left + t.width / 2), oy]; });
  assert.ok(Math.abs(org[0]) <= 13 && org[1] === 0, 'menü kökü düğmede: ' + org);
  await page.mouse.click(30, 300); await page.waitForSelector('.ak-morph-wrap', { state: 'detached' });

  /* ---------------- 3: açık karttan sonraki terim canlanmaz ---------------- */
  await page.evaluate(() => { location.hash = 'konu-1-1'; }); await page.waitForSelector('.term');
  const kart = i => page.evaluate(i => { document.querySelectorAll('.term')[i].click(); const e = document.getElementById('tpop'); return [e.hidden, getComputedStyle(e).animationName]; }, i);
  assert.deepEqual(await kart(0), [false, 'tpin']); assert.deepEqual(await kart(1), [false, 'none'], 'ikinci terim yerinde değişir');
  await page.click('#tpx'); assert.deepEqual(await kart(0), [false, 'tpin'], 'kapanıp açılınca yine kayar'); await page.click('#tpx');

  /* ---------------- 14: doğru cevap işareti ---------------- */
  await soru(page); await page.click(`.opt[data-i="${await page.evaluate(() => C.q.a)}"]`); await page.click('#ok');
  assert.match(await page.$eval('.tick', e => e.getAnimations()[0].effect.getKeyframes()[0].filter), /blur\(2px\)/);

  /* ---------------- 17 ve 18: uçan XP yay çizer, havada büyür ---------------- */
  const yol = await page.evaluate(() => { const d = document.querySelector('.xpfly'), b = d.firstElementChild, an = [...d.getAnimations(), ...b.getAnimations()], bak = k => { an.forEach(a => { a.pause(); a.currentTime = 220 + 500 * k; }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, +getComputedStyle(b).scale]; };
    const r = [bak(0), bak(.5), bak(.999)]; an.forEach(a => a.currentTime = 440); return r; });
  await cek(page, 'xp-yay');
  const [p0, p1, p2] = yol, sapma = Math.abs((p2[0] - p0[0]) * (p0[1] - p1[1]) - (p0[0] - p1[0]) * (p2[1] - p0[1])) / Math.hypot(p2[0] - p0[0], p2[1] - p0[1]);
  assert.ok(sapma > 12, `yol düz çizgi değil (sapma ${sapma.toFixed(0)} px)`); assert.ok(p1[2] > 1.25 && p2[2] < 1.05, 'havada 1,3 kat, inişte 1');

  /* ---------------- 15, 17: ders sonunda XP simgeleri çubuğa uçar; 16, 19: sandık yerinde açılır, jeton yuvarlanır ---------------- */
  await page.evaluate(() => { S.coins = 95; C.queue = [C.queue[0]]; question(); }); await page.click(`.opt[data-i="${await page.evaluate(() => C.q.a)}"]`); await page.click('#ok');
  await page.evaluate(() => { C.rw = { ms: [], chest: 1, dx: false }; }); await page.click('#nx'); await page.waitForSelector('#chest');
  const uc = await page.evaluate(() => [...document.querySelectorAll('.ucur>i')].map(e => getComputedStyle(e).animationDelay));
  assert.deepEqual(uc, ['0.2s', '0.27s', '0.34s'], '70 ms arayla'); await page.waitForTimeout(380); await dur(page); await cek(page, 'ders-sonu');
  await page.waitForTimeout(700); await page.evaluate(() => document.querySelectorAll('.party').forEach(e => e.remove()));
  const boy = () => page.$eval('#chest', e => [e.offsetTop, e.offsetHeight]), once = await boy();
  const roll = await page.evaluate(() => { document.querySelector('#chest').click(); const e = document.querySelector('.cw .rn'); return e && { metin: e.textContent, coins: String(S.coins), katman: e.querySelector('.ak-roll')?.getAttribute('aria-hidden'), n: e.querySelectorAll('.ak-roll i').length }; });
  if (roll) { assert.equal(roll.metin, roll.coins, 'metin hemen son değer'); assert.equal(roll.katman, 'true'); assert.equal(roll.n, roll.coins.length); }
  assert.deepEqual(await boy(), once, 'sandık açılınca yerleşim zıplamaz'); await page.waitForTimeout(260); await cek(page, 'sandik');

  /* ---------------- 19: ana ekran sayaçları; simge ve okuyucu metni yerinde ---------------- */
  await page.evaluate(() => { location.hash = 'ana'; }); await page.waitForSelector('.stat'); await page.waitForTimeout(900);
  const stat = () => page.evaluate(() => { const s = document.querySelector('.stat'); return { t: [...s.querySelectorAll('.rn')].map(e => e.textContent), jt: document.querySelector('.jt .rn').textContent, sr: s.querySelector('.sk .sr').textContent, svg: s.querySelectorAll('svg').length, r: document.querySelectorAll('.ak-roll').length, w: [...s.querySelectorAll('.rn')].map(e => Math.round(e.getBoundingClientRect().width)) }; });
  const y = await page.evaluate(() => { S.xp = 98; S.coins = 95; route(); S.xp = 1204; S.coins = 108; S.streak = 12; S.last = dayNum(); route(); return 0; }), s1 = await stat();
  assert.deepEqual([s1.t, s1.jt, s1.svg], [['12 günlük seri', '1204 XP'], '108', 2]); assert.match(s1.sr, /seri/i); assert.equal(s1.r, 3, 'üç sayaç yuvarlanır');
  await page.waitForTimeout(150); await dur(page); await cek(page, 'sayac'); await page.waitForTimeout(800);
  const s2 = await stat(); assert.equal(s2.r, 0, 'katman kalktı'); assert.deepEqual([s2.t, s2.w], [s1.t, s1.w], 'yuvarlanırken genişlik değişmez'); await cek(page, 'sayac-son');
  await page.close();

  /* ---------------- Azaltılmış hareket ---------------- */
  const calm = await ac({ reducedMotion: 'reduce' });
  await calm.evaluate(() => { S.xp = 98; route(); S.xp = 120; route(); });
  assert.equal(await calm.locator('.ak-roll').count(), 0); assert.equal(await calm.textContent('.stat>span+span .rn'), '120 XP');
  await calm.evaluate(() => akSwipeGo(2)); assert.equal(await calm.evaluate(() => document.getAnimations().length), 0, 'sekme geçişi anında');
  await soru(calm); await calm.click(`.opt[data-i="${await calm.evaluate(() => C.q.a)}"]`); await calm.click('#ok');
  assert.equal(await calm.locator('.xpfly,.ucur').count(), 0); assert.equal(await calm.evaluate(() => document.getAnimations().length), 0, 'cevapta hareket yok');
  await calm.close();

  assert.deepEqual(errors, []);
  console.log('hareket: tamam');
} finally { await browser.close(); }
