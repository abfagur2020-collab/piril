// Günün Devresi ve seri takvimi: saf işlevler + uçtan uca (tek hak, yarıda bırakma, gece yarısı, paylaşım, 0 XP, eski kayıt).
// Çalıştır: node tests/gunluk.mjs   (CEKIM=klasör verilirse ekran görüntüleri de alınır)
import './_profil.mjs';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), G = req('../js/gunluk.js'), { chromium } = req('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; }, j = JSON.stringify;

/* ---- Saf ---- */
const havuz = [0, 1, 2].map(z => Array.from({ length: 11 + z }, (_, i) => `${z}-${i}`));
const D = Date.UTC(2026, 11, 21) / 864e5; // Pazartesi
ok(j(G.sec(havuz, D)) === j(G.sec(havuz, D)) && G.sec(havuz, D).every((id, z) => id.startsWith(z + '-')), 'sec: günden türer, kolay-orta-zor sırası');
ok([0, 1, 2].every(z => new Set(Array.from({ length: 11 + z }, (_, i) => G.sec(havuz, D + i)[z])).size === 11 + z), 'sec: her düzeyde havuz bitmeden soru yinelenmez');
ok(j(havuz[0].slice()) !== j(Array.from({ length: 11 }, (_, i) => G.sec(havuz, 11 * 100 + i)[0])), 'sec: havuz sırasıyla değil, karışık gelir');
let g = G.isle([-1, '', 4], D, 0, true); ok(j(g) === j([D, '1', 4]), 'isle: yeni gün, ilk cevap');
ok(G.isle(g, D, 0, true) === g, 'isle: aynı soru ikinci kez işlenmez');
g = G.isle(g, D, 1, false); g = G.isle(g, D, 2, true); ok(j(g) === j([D, '101', 5]), 'isle: üçüncü cevapta toplam artar');
ok(G.isle(g, D, 3, true) === g && G.isle(g, D - 1, 0, true) === g, 'isle: bitmiş gün ve eski gün değişmez');
ok(j(G.isle([D - 1, '10', 5], D, 0, false)) === j([D, '0', 5]), 'isle: yarım kalan dün silinir, toplam kalır');
ok(G.gunAd(D) === '21 Aralık' && G.gunAd(Date.UTC(2028, 1, 29) / 864e5) === '29 Şubat', 'gunAd');
ok(G.kalan(D, +new Date(2026, 11, 21, 18, 48)) === '5 sa 12 dk' && G.kalan(D, +new Date(2026, 11, 21, 23, 59, 30)) === '1 dk' && G.kalan(D, +new Date(2026, 11, 21, 22)) === '2 sa' && G.kalan(D, +new Date(2026, 11, 22)) === '', 'kalan: yerel gece yarısına');
ok(G.metin([D, '110', 9], 'https://x.y/') === 'Akımlı Günün Devresi · 21 Aralık ⚡⚡🔌 2/3\nhttps://x.y/', 'metin');
const ay = 2026 * 12 + 11, T = G.takvim([D - 25, D - 6, D - 1, D], ay, D), h = n => T.gunler[n - 1];
ok(T.ad === 'Aralık 2026' && T.bos === 1 && T.gunler.length === 31 && T.say === 3, 'takvim: 1 Aralık 2026 Salı, ay dışı gün sayılmaz');
ok(h(20).on && h(21).on && h(21).bugun && !h(22).on && !h(21).sol && !h(20).sag, 'takvim: Pazar ile Pazartesi ayrı satırda, bağlanmaz');
const T2 = G.takvim([D, D + 1, D + 2], ay, D + 2); ok(T2.gunler[21].sol && T2.gunler[21].sag && T2.gunler[20].sag && !T2.gunler[20].sol && !T2.gunler[22].sag, 'takvim: art arda günler bağlı');
ok(G.takvim([], 2027 * 12 + 1, D).gunler.length === 28 && G.takvim([], 2027 * 12 + 1, D).bos === 0 && G.takvim([], 2028 * 12 + 1, D).gunler.length === 29, 'takvim: Şubat, artık yıl');
ok(G.ayNo(D) === ay && G.ayNo(D + 11) === ay + 1, 'ayNo');

/* ---- Uçtan uca ---- */
const url = new URL('../index.html', import.meta.url).href, KEY = 'piril-v1', NOW = new Date(2026, 11, 21, 18, 48), CEK = process.env.CEKIM;
const b = await chromium.launch(), errs = [];
async function ac(state, { w = 390, tema = 'light', hash = '', now = NOW, init, tz } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: tema, reducedMotion: 'reduce', timezoneId: tz });
  const p = await c.newPage(); await p.clock.install({ time: now });
  if (init) await p.addInitScript(init);
  p.on('pageerror', e => errs.push(e.message));
  // Kayıt başlangıç betiğiyle değil, boş bir sayfadan yazılır: betiğin erken erişimi yenilemede yazılanı kaybettirebiliyor (bkz. _profil.mjs).
  await p.goto(new URL('bos.html', import.meta.url).href); await p.evaluate(([k, s]) => { localStorage.setItem('piril-hos', '1'); if (s) localStorage.setItem(k, JSON.stringify(s)); }, [KEY, state]);
  await p.goto(url + hash); await p.waitForSelector('h1'); return p;
}
const st = p => p.evaluate(() => ({ gd: S.gd, xp: S.xp, coins: S.coins, last: S.last, ak: S.ak, streak: S.streak, box: Object.keys(S.box) }));
// Cevabı doğrudan motorun verdiği yerden geçer: dogru=false iken geçerli ama yanlış cevap.
const cevap = (p, dogru) => p.evaluate(d => { const q = C.q;
  answer(q.t === 'mc' ? (d ? q.a : (q.a + 1) % q.o.length) : q.t === 'num' || q.t === 'oku' ? String(d ? q.a : q.a * 7 + 3).replace('.', ',') : q.t === 'ariza' ? (d ? q.a : 'yok') : q.t === 'sira' ? q.o.map((_, i) => d ? i : q.o.length - 1 - i) : q.t === 'kur' ? (d ? [...q.a] : ['x', 'x', 'x']) : null);
  if (q.t === 'sim') { const m = SIMS[q.sim], lo = Object.fromEntries(m.s.map(s => [s[0], s[2]])); if (grade(q, lo, SIMS) !== d) throw Error('sim'); C.ans = lo; }
  check(); return document.querySelector('.foot h2').textContent; }, dogru);
const kal = { xp: 60, coins: 10, done: { '1-1': 3 }, last: D - 1, streak: 1, ak: [D - 1] };

let p = await ac(kal);
ok(/Günün Devresi/.test(await p.textContent('.gdc')) && (await p.textContent('.gdc')).includes('Başla'), 'ana sayfa: oynanmamış kart');
if (CEK) await p.screenshot({ path: CEK + '/gunluk-ana.png' });
const sorular = await p.evaluate(() => gdSoru(dayNum()));
ok(await p.evaluate(() => { const z = gdSoru(dayNum()).map(id => QUESTIONS[id].z); return z.join() === '1,2,3'; }), 'üç soru: kolay, orta, zor');
ok(await p.evaluate(() => { for (let d = 0; d < 400; d++) for (const id of gdSoru(20000 + d)) if (LESSONS.find(l => id.startsWith(l.id + '-')).op) return false; return true; }), 'kilitli sınav soruları çıkmaz');
await p.click('.gdc'); await p.waitForSelector('#ok');
ok(await p.textContent('.top output') === '1/3', 'ilerleme 1/3');
const q1 = await p.textContent('h1.q');
ok((await cevap(p, false)) === 'Yanlış', 'yanlış cevap: açıklama');
let s = await st(p); ok(j(s.gd) === j([D, '0', 0]) && s.last === D - 1 && s.box.includes(sorular[0]), 'işaret hemen kaydedilir; yanlış soru tekrar kutusunda');
// çıkış onayı
await p.click('#nx'); await p.click('.top .x'); await p.waitForSelector('#qd');
ok(/kayıtlı/.test(await p.textContent('#qdp')), 'çıkış onayı: cevapların kayıtlı');
await p.click('#qdc'); await p.waitForSelector('.gdc');
ok(/2 soru kaldı/.test(await p.textContent('.gdc')) && (await p.textContent('.gdc')).includes('Sürdür'), 'ana sayfa: yarım kart');
if (CEK) await p.screenshot({ path: CEK + '/gunluk-ana-yarim.png' });
await p.click('.gdc'); await p.waitForSelector('#ok');
await p.reload(); await p.waitForSelector('#ok');
ok(await p.textContent('.top output') === '2/3' && await p.textContent('h1.q') !== q1, 'yenileyince sıradaki sorudan sürer, ilk soru yeniden gelmez');
// Android geri tuşu
await cevap(p, true); await p.goBack(); await p.waitForSelector('#qd'); await p.click('#qdk'); await p.click('#nx');
ok(await p.textContent('.top output') === '3/3', 'yanlış soru kuyruğa geri dönmez');
await cevap(p, true); s = await st(p); ok(j(s.gd) === j([D, '011', 1]) && s.last === D && s.streak === 2, 'bitti: işaretler, toplam ve seri');
const jeton = s.coins, xp = s.xp;
ok(await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('piril-v1')); return o.gd[1] === '011' && o.coins === S.coins; }), 'kayda yazıldı');
await p.click('#nx'); await p.waitForSelector('.gds');
let tx = await p.textContent('.gds');
ok(/2\/3 doğru/.test(tx) && /\+5 jeton/.test(tx) && /Yenisi 5 sa 12 dk sonra/.test(tx) && /Biten devre\s*1/.test(tx), 'sonuç ekranı: puan, jeton, geri sayım, toplam');
ok(await p.locator('.gds .gdl i.on').count() === 2 && await p.locator('.gds .gdl i').count() === 3 && /1\. soru yanlış, 2\. soru doğru/.test(await p.getAttribute('.gds .gdl', 'aria-label')), 'üç ampul, metin karşılığı var');
if (CEK) await p.screenshot({ path: CEK + '/gunluk-sonuc.png' });
await p.reload(); await p.waitForSelector('.gds'); await p.evaluate(() => route());
s = await st(p); ok(s.coins === jeton && s.xp === xp && s.gd[2] === 1 && !/\+5 jeton/.test(await p.textContent('.gds')), 'bitmiş devre: yenileme yalnız sonucu gösterir, ödül yinelenmez');
await p.click('.foot [data-go="ana"]'); await p.waitForSelector('.gdc');
ok(/2\/3/.test(await p.textContent('.gdc')) && /Yenisi/.test(await p.textContent('.gdc')), 'ana sayfa: bitmiş kart');
if (CEK) await p.screenshot({ path: CEK + '/gunluk-ana-bitti.png' });
await p.clock.setFixedTime(new Date(2026, 11, 22, 9)); await p.click('.gdc'); await p.waitForSelector('#ok');
ok(await p.textContent('.top output') === '1/3' && j(await p.evaluate(() => C.queue)) !== j(sorular), 'ertesi gün yeni sorular');
await p.context().close();

// Ödül tam +5 (görev jetonları ayrı) ve hepsi yanlışken gün sayılır
p = await ac(kal, { hash: '#gunluk' }); await p.waitForSelector('#ok');
await p.evaluate(() => { questEv = () => ({ got: [], all: false, n: 0 }); });
for (let i = 0; i < 3; i++) { await cevap(p, false); await p.click('#nx'); }
await p.waitForSelector('.gds'); s = await st(p);
ok(s.coins === 15 && s.xp === 60 && s.last === D && s.streak === 2 && s.ak.includes(D) && s.gd[1] === '000', 'hepsi yanlış: XP yok, +5 jeton, seri yine sürer');
await p.context().close();

// Gece yarısı: işaret başladığı güne yazılır
p = await ac(kal, { hash: '#gunluk', now: new Date(2026, 11, 21, 23, 58) }); await p.waitForSelector('#ok');
await cevap(p, true); await p.click('#nx'); await p.clock.setFixedTime(new Date(2026, 11, 22, 0, 3));
await cevap(p, true); await p.click('#nx'); await cevap(p, true); await p.click('#nx'); await p.waitForSelector('.gds');
s = await st(p); ok(j(s.gd) === j([D, '111', 1]) && /Yeni devre hazır/.test(await p.textContent('.gds')) && /21 Aralık/.test(await p.textContent('.gds')), 'gece yarısı geçilirse işaretler başladığı günde');
await p.click('.foot [data-go="gunluk"]'); await p.waitForSelector('#ok'); ok(await p.evaluate(() => C.gd) === D + 1, 'yeni günün devresi açılır'); await p.context().close();

// Batıya yolculuk: yerel gün geri gelirse devre yeniden oynanmaz, toplam silinmez
p = await ac({ ...kal, gd: [D + 1, '101', 7] }, { hash: '#gunluk' }); await p.waitForSelector('.gds');
ok((await st(p)).gd[2] === 7, 'gün geri gelirse sonuç korunur'); await p.context().close();

// Öteki cihaz arada bitirdiyse ikinci ödül yok
p = await ac(kal, { hash: '#gunluk' }); await p.waitForSelector('#ok');
await p.evaluate(d => { questEv = () => ({ got: [], all: false, n: 0 }); S.gd = [d, '111', 3]; }, D); await cevap(p, false);
s = await st(p); ok(j(s.gd) === j([D, '111', 3]) && s.coins === 10, 'eşitlenen bitmiş devre ezilmez, ödül verilmez'); await p.context().close();

// Herkese aynı soru: farklı kullanıcı, farklı saklı karışım, aynı metinler
const metinler = async s0 => { const p = await ac(s0, { hash: '#gunluk' }), o = []; await p.waitForSelector('#ok');
  for (let i = 0; i < 3; i++) { o.push(await p.evaluate(() => C.q.q + '|' + [].concat(C.q.o || []).join() + '|' + C.q.a)); await cevap(p, true); await p.click('#nx'); } await p.context().close(); return o; };
const m1 = await metinler(kal), m2 = await metinler({ xp: 900, done: { '1-1': 1, '1-2': 1, '2-1': 2 } }), m3 = await metinler(kal);
ok(j(m1) === j(m2) && j(m1) === j(m3), 'herkese aynı sorular, aynı sayılar');

// Paylaşım: share, pano, görünür metin
const bit = { ...kal, gd: [D, '110', 4], last: D, ak: [D - 1, D], streak: 2 }, BEK = 'Akımlı Günün Devresi · 21 Aralık ⚡⚡🔌 2/3\nhttps://abfagur2020-collab.github.io/piril/';
const payla = async init => { const p = await ac(bit, { hash: '#gunluk', init }); await p.click('#gdpay'); await p.waitForTimeout(50); const r = await p.evaluate(() => ({ w: window.__w, n: document.querySelector('#gdpn').textContent, t: document.querySelector('#gdpt').hidden ? '' : document.querySelector('#gdpt').value })); await p.context().close(); return r; };
let r = await payla(() => { navigator.share = async d => { window.__w = d.text; }; }); ok(r.w === BEK && !r.t, 'paylaş: navigator.share');
r = await payla(() => { navigator.share = async () => { throw new DOMException('', 'AbortError'); }; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__w = t; } } }); }); ok(!r.w && !r.n, 'paylaş: vazgeçilirse hiçbir şey olmaz');
r = await payla(() => { navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__w = t; } } }); }); ok(r.w === BEK && /kopyalandı/.test(r.n), 'paylaş: pano');
r = await payla(() => { navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: undefined }); }); ok(r.t === BEK, 'paylaş: metin ekranda');

// 0 XP: kart yok, adresle de açılmaz
p = await ac(null, { hash: '#gunluk' }); ok(await p.locator('.gdc').count() === 0 && await p.locator('.cont').count() === 1, '0 XP: kart yok, ilk ders önce'); await p.context().close();

// Eski kayıt ve takvim
p = await ac({ xp: 80, last: D, streak: 5, done: { '1-1': 3 } }, { hash: '#profil' });
ok(await p.textContent('#tkoz') === 'Aralık 2026: 5 gün çalıştın' && await p.locator('.tkv td.on').count() === 5 && await p.isDisabled('[data-tk="1"]') && await p.isDisabled('[data-tk="-1"]'), 'eski kayıt: süren seri takvimde, gezinme sınırlı'); await p.context().close();
const ak = [...Array.from({ length: 12 }, (_, i) => D - 40 + i), D - 9, D - 8, D - 7, D - 5, D - 2, D - 1, D];
for (const tema of ['light', 'dark']) for (const w of [390, 320]) {
  p = await ac({ ...bit, ak }, { hash: '#profil', tema, w });
  await p.locator('.tkv').scrollIntoViewIfNeeded();
  ok(await p.locator('.tkv td.on').count() === 7 && await p.locator('.tkv td[aria-current="date"]').textContent().then(t => t.startsWith('21')), `takvim ${tema} ${w}: 7 gün, bugün işaretli`);
  const olc = await p.evaluate(() => ({ tas: document.querySelector('.tkv').scrollWidth - document.querySelector('.tkv').clientWidth, bt: [...document.querySelectorAll('.tkv button')].map(b => b.getBoundingClientRect()).every(r => r.width >= 44 && r.height >= 44) }));
  ok(olc.tas <= 0 && olc.bt, `takvim ${tema} ${w}: taşma yok, 44 px`);
  if (CEK) { await p.evaluate(() => document.querySelector('.tkv').scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await p.screenshot({ path: `${CEK}/gunluk-takvim-${tema}-${w}.png` }); }
  if (tema === 'light' && w === 390) {
    await p.click('[data-tk="-1"]'); ok(await p.textContent('#tkoz') === 'Kasım 2026: 12 gün çalıştın' && await p.isDisabled('[data-tk="-1"]') && await p.isEnabled('[data-tk="1"]') && await p.evaluate(() => document.activeElement.dataset.tk) === '1', 'önceki ay; sınırda odak öteki düğmede');
    await p.click('[data-tk="1"]'); ok(/^Aralık/.test(await p.textContent('#tkoz')), 'bugünün ayına dönüş');
  }
  await p.evaluate(() => nav('ana')); await p.waitForSelector('.gdc');
  const kart = await p.evaluate(() => { const r = document.querySelector('.gdc'); return r.scrollWidth <= r.clientWidth && r.offsetHeight >= 44 && r.offsetHeight <= 72; }); ok(kart, `kart ${tema} ${w}: sığıyor`);
  if (CEK) await p.screenshot({ path: `${CEK}/gunluk-ana-${tema}-${w}.png` });
  await p.evaluate(() => nav('gunluk')); await p.waitForSelector('.gds');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `sonuç ${tema} ${w}: taşma yok`);
  if (CEK) await p.screenshot({ path: `${CEK}/gunluk-sonuc-${tema}-${w}.png` });
  await p.context().close();
}
p = await ac({ ...bit, ak: Array.from({ length: 120 }, (_, i) => D - 119 + i) }, { hash: '#profil' });
for (let i = 0; i < 9 && await p.isEnabled('[data-tk="-1"]'); i++) await p.click('[data-tk="-1"]');
ok(await p.textContent('#tkoz') === 'Eylül 2026: 30 gün çalıştın', 'kayıt doluyken eksik kalan en eski ay gösterilmez'); await p.context().close();
for (const tz of ['Pacific/Auckland', 'America/Los_Angeles']) {
  p = await ac({ ...bit, gd: [-1, '', 0] }, { hash: '#profil', tz, now: new Date(Date.UTC(2026, 11, 21, 12)) });
  ok(await p.evaluate(() => +document.querySelector('.tkv td[aria-current="date"] b').textContent === new Date().getDate()), `takvim: ${tz} saat diliminde bugün doğru`); await p.context().close();
}
ok(!errs.length, 'sayfa hatası yok ' + errs);
await b.close(); console.log(fail ? `${fail} HATA` : 'Hepsi geçti'); process.exit(fail ? 1 : 0);
