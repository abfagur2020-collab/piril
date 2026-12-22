// 2.9.0: osiloskop tahmin yönleri hesapla tutar, ders sonu telafi turu, yanlış şık açıklamaları, denetimde bulunan arayüz hataları.
import './_profil.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium } = req('playwright');
const url = new URL('../index.html', import.meta.url).href;
req('../js/scope-sim.js'); const P = globalThis.PirilScope;
const olc = (t, v) => { if (t === 'buck') { const r = P.calcBuck(v['b-vin'], v['b-duty'], 100, v['b-l'], v['b-il']); return { di: r.deltaIL, vout: r.vout }; }
  if (t === 'rc') { const r = P.calcRcStep(v['r-vin'], v['r-r'] * 1e3, v['r-c'], 10); return { tau: r.tau, fc: r.fc }; }
  const r = P.calcOpAmpClip(v['o-vin'], v['o-av'], v['o-vcc'], 16); return { cikis: r.voutPeak, sinir: v['o-vcc'] / v['o-vin'] }; };
for (const [t, L] of Object.entries(P.TAHMIN)) L.forEach((q, i) => { const a = olc(t, q.s)[q.m], b = olc(t, { ...q.s, [q.k]: q.b })[q.m], d = Math.abs(b - a) < 1e-9 ? 2 : b > a ? 0 : 1; assert.equal(d, q.d, `${t} ${i + 1}: yön ${a} → ${b}`); });
console.log('ok  tahmin yönleri hesapla aynı');

const br = await chromium.launch(), hata = [];
const ac = async (hash, w = 390, tema) => { const c = await br.newContext({ viewport: { width: w, height: 844 }, hasTouch: true, isMobile: true, colorScheme: tema || 'light' }); await c.addInitScript(() => localStorage.setItem('piril-hos', '1')); const p = await c.newPage(); p.on('pageerror', e => hata.push(e.message)); await p.goto(url + hash); await p.waitForSelector('#app main', { state: 'attached' }); await p.evaluate(() => { kapakEnd?.(); }); p.setDefaultTimeout(8000); return p; };
const isler = {
  telafi: async () => {
    const p = await ac('#ana');
    const bilgi = await p.evaluate(() => { const ids = Object.keys(QUESTIONS).filter(i => QUESTIONS[i].t === 'mc').slice(0, 2); start(ids, LESSONS[0].id); return ids; });
    const cev = async dogru => { const a = await p.evaluate(() => C.q.a); await p.click(`.opt[data-i="${dogru ? a : (a + 1) % 3}"]`); await p.click('#ok'); await p.waitForSelector('#nx'); };
    assert.ok(await p.$eval('#ok', e => getComputedStyle(e).backgroundColor !== 'rgb(246, 185, 50)'), 'kapalı "Kontrol et" kapalı görünür');
    await cev(false); await p.click('#nx'); await cev(true);
    const once = await p.evaluate(l => ({ done: S.done[l], xp: S.xp, box: Object.keys(S.box).length }), await p.evaluate(() => C.lid));
    assert.equal(once.done, 1, 'ders ilk tur bitince kaydedilir, puan ilk cevaplardan');
    await p.click('#nx'); assert.match(await p.textContent('.kind .isin'), /Bir daha deneyelim/);
    assert.equal(await p.evaluate(() => C.queue[0]), bilgi[0], 'yanlış soru geri gelir');
    await cev(true); assert.match(await p.textContent('.fb'), /yarın Tekrar/);
    const s = await p.evaluate(id => ({ xp: S.xp, b: S.box[id], t: dayNum(), done: S.done[C.lid] }), bilgi[0]);
    assert.equal(s.xp, once.xp, 'telafi XP vermez'); assert.deepEqual(s.b, [0, s.t + 1], 'düzeltilen soru yarına kalır'); assert.equal(s.done, 1, 'ders puanı değişmez');
    await p.click('#nx'); await p.waitForSelector('.end'); assert.equal(await p.$('[data-go="tekrar-coz"]'), null, 'bugün tekrar yoksa düğme çıkmaz');
    // iki kez yanlış: sonsuz döngü yok
    await p.evaluate(() => start([Object.keys(QUESTIONS).find(i => QUESTIONS[i].t === 'mc')], LESSONS[1].id));
    for (let i = 0; i < 3; i++) { await cev(false); await p.click('#nx'); } await p.waitForSelector('.end');
    console.log('ok  ders sonu telafi turu');
  },
  siklar: async () => {
    const p = await ac('#ana');
    const r = await p.evaluate(() => { const k = [], K = PirilSiklar, mc = Object.keys(QUESTIONS).filter(i => QUESTIONS[i].t === 'mc'); for (const id in K) { const q = QUESTIONS[id]; if (!q || q.t !== 'mc') k.push('soru yok ' + id); else if (K[id].length !== q.o.length || K[id].some((x, i) => (i === q.a) !== !x) || K[id].some(x => x.length > 95)) k.push('bozuk ' + id); } return { k, n: Object.keys(K).length, mc: mc.length }; });
    assert.deepEqual(r.k, []); assert.ok(r.n >= 65, `açıklamalı soru ${r.n}/${r.mc}`);
    const id = await p.evaluate(() => { const i = Object.keys(PirilSiklar)[0]; start([i], LESSONS[0].id); return i; });
    const a = await p.evaluate(() => C.q.a), y = a ? 0 : 1; await p.click(`.opt[data-i="${y}"]`); await p.click('#ok');
    assert.ok((await p.textContent('.fb')).replace(/\s+/g, ' ').includes((await p.evaluate(([i, y]) => PirilSiklar[i][y], [id, y])).slice(0, 20)), 'seçilen şıkkın açıklaması görünür');
    console.log(`ok  yanlış şık açıklamaları (${r.n}/${r.mc} soru)`);
  },
  cevapyeri: async () => {
    // cevap verince seçenekler ekranda oynamaz, doğru şık çubuğun arkasında kalmaz
    const p = await ac('#ana'), k = [];
    const ids = await p.evaluate(() => Object.keys(QUESTIONS).filter(i => QUESTIONS[i].t === 'mc' && QUESTIONS[i].c));
    for (const id of ids) { const r = await p.evaluate(id => { start([id], LESSONS[0].id); const i = C.q.a ? 0 : 1; $(`.opt[data-i="${i}"]`).click(); $('#ok').click(); const g = $('.opt.good').getBoundingClientRect(), f = $('.foot').getBoundingClientRect(); return [g.bottom - f.top, g.top]; }, id); if (r[0] > 0 || r[1] < 0) k.push(id + ' ' + r.map(Math.round)); }
    assert.deepEqual(k, [], 'doğru şık görünür'); console.log(`ok  doğru şık her zaman görünür (${ids.length} devreli soru)`);
  },
  sim: async () => {
    const p = await ac('#ana'), k = [];
    for (const id of await p.evaluate(() => Object.keys(QUESTIONS).filter(i => QUESTIONS[i].t === 'sim'))) {
      await p.evaluate(id => start([id], LESSONS[0].id), id); await p.tap('[data-p="0"]'); await p.waitForTimeout(80);
      const r = await p.evaluate(() => { const f = $('.foot').getBoundingClientRect().top; return $$('.sl').map(s => s.getBoundingClientRect()).every(b => b.bottom <= f + 1 && b.top >= 0); }); if (!r) k.push(id);
      const a = await p.$eval('.sl input', e => +e.value); await p.tap('.sl [data-adm="1"]'); const b = await p.$eval('.sl input', e => +e.value); if (!(b > a)) { await p.tap('.sl [data-adm="-1"]'); if (!(await p.$eval('.sl input', e => +e.value) < b)) k.push(id + ' adım'); }
    }
    assert.deepEqual(k, [], 'kaydırıcılar çubuğun üstünde'); console.log('ok  simülasyon kaydırıcıları görünür, ince ayar çalışır');
  },
  osiloskop: async () => {
    for (const w of [390, 320]) { const p = await ac('#araclar', w); await p.waitForSelector('[data-ps-y]');
      for (const t of ['buck', 'rc', 'opamp']) { await p.tap(`[data-ps-tab="${t}"]`); const n = await p.evaluate(t => PirilScope.TAHMIN[t].length, t);
        for (let i = 0; i < n; i++) { const h = await p.$eval('.ps-root', e => e.offsetHeight); await p.tap('[data-ps-y="0"]'); await p.waitForTimeout(1300);
          const r = await p.evaluate(([t, i]) => { const q = PirilScope.TAHMIN[t][i]; return { v: +$(`[data-ps-in="${q.k}"]`).value, b: q.b, iyi: $$('[data-ps-y]').findIndex(x => x.className === 'iyi'), d: q.d, h: $('.ps-root').offsetHeight, iz: !!$('[data-ps-p=iz]').getAttribute('d') }; }, [t, i]);
          assert.ok(Math.abs(r.v - r.b) < .011, `${t} ${i}: kaydırıcı hedefte ${r.v}`); assert.equal(r.iyi, r.d); assert.equal(r.h, h, `${w}px ${t} ${i}: yükseklik sabit`); assert.ok(r.iz, 'eski eğri görünür'); await p.tap('[data-ps-son]'); } } }
    console.log('ok  osiloskop tahmini, yükseklik sabit');
  },
  ekranlar: async () => {
    const p = await ac('#ana');
    assert.equal(await p.$('#shkoy'), null, 'ana ekranda ikinci büyük eylem yok');
    await p.evaluate(() => { Object.keys(QUESTIONS).slice(0, 6).forEach(id => S.box[id] = [0, dayNum()]); S.done[LESSONS[0].id] = 1; save(); nav('tekrar'); });
    await p.waitForSelector('[data-spane="tekrar"] .acl'); const y = s => p.$eval('[data-spane="tekrar"] ' + s, e => e.getBoundingClientRect().top);
    assert.ok(await y('[data-go="tekrar-coz"]') < await y('[data-go="pratik-1"]'), 'vadesi gelen tekrar önce');
    await p.evaluate(() => nav('seviye')); await p.tap('[data-pgoal] >> nth=0'); await p.waitForSelector('[data-popt]');
    await p.evaluate(() => { const b = $('[data-popt]'); b.click(); b.click(); }); await p.waitForTimeout(350); assert.match(await p.textContent('.kind'), /2\/8/, 'çift dokunma tek cevap sayılır');
    await p.evaluate(() => nav('ana')); await p.waitForTimeout(200); await p.evaluate(() => nav('seviye')); await p.waitForSelector('[data-plvl]');
    const n = () => p.evaluate(() => Object.keys(S.done).length), a = await n(); await p.locator('[data-plvl]').last().tap(); assert.equal(await n(), a, 'ünite atlama ilk dokunuşta işlemez'); assert.match(await p.textContent('#plmsg'), /bir daha dokun/); await p.locator('[data-plvl]').last().tap(); assert.ok(await n() > a);
    await p.evaluate(() => karakter('hos')); await p.fill('#kname', 'Deniz'); await p.tap('[data-k=g][data-v=k]'); assert.ok(await p.evaluate(() => { const r = $('#ksave').getBoundingClientRect(); return r.bottom <= innerHeight && r.top > 0; }), 'ilk kayıtta düğme görünür'); await p.tap('#ksave'); assert.ok(await p.evaluate(() => profOk(S.prof)), 'yalnız ad ve cinsiyet yeter');
    console.log('ok  ana ekran, tekrar, seviye testi, ilk kayıt');
  }
};
const r = await Promise.allSettled(Object.values(isler).map(f => f())); await br.close();
const kotu = r.map((x, i) => x.status === 'rejected' && Object.keys(isler)[i] + ': ' + (x.reason.stack || x.reason)).filter(Boolean);
kotu.forEach(x => console.log('BAŞARISIZ', x)); assert.deepEqual(hata, [], 'sayfa hatası yok'); if (kotu.length) process.exit(1); console.log('Hepsi geçti');
