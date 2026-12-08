// Genel tarama: uygulamanın her dersi, her sorusu ve her ekranı gerçek arayüzle gezilir; her adımda ortak denetim:
// konsol/sayfa hatası yok, yatay taşma yok, ekranda "undefined/NaN/[object" yok, her düğmenin okunur adı var, kimlikler tekil.
// Her soru doğru cevapla çözülür ve doğru sayılmalı (cevap anahtarı ile değerlendirme tutarlı). Çalıştır: node tests/genel.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href;
const bos = new URL('bos.html', import.meta.url).href;

let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('HATA ' + m); } };
const browser = await chromium.launch();
const PROF = { ad: 'Tarama', lakap: 'Test', g: 'k', ten: 2, sac: 'uzun', sr: 3, kost: 'pdevre', aks: 'kulaklik', at: 5 };

async function open({ w = 390, h = 844, dark = false, state } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light' });
  await ctx.route('https://**/*', r => r.abort()); // Google ve Firebase bu taramada yüklenmez (kendi testleri var)
  const p = await ctx.newPage(), errs = [];
  p.on('console', m => m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET_DISCONNECTED/.test(m.text()) && errs.push(m.text()));
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.dismiss());
  await p.goto(bos); // test verisi uygulama açılmadan yazılır (bkz. profil.mjs)
  await p.evaluate(s => { localStorage.setItem('piril-hos', '1'); localStorage.setItem('piril-tanit', '1'); localStorage.setItem('piril-v1', JSON.stringify(s)); }, { prof: PROF, ...state });
  return [p, errs, ctx];
}
// Ekranın ortak denetimi; yer: hata mesajında hangi ekran olduğu.
async function audit(p, errs, yer) {
  // Giriş/çıkış animasyonları bitsin (sonsuz döngüdeki süsler hariç): ölçüm kaymış öğeyi taşma sanmasın.
  // Önce iki kare: yeni ekranın geçişleri başlamış olsun; sonra çalışan sonlu animasyon ve geçişlerin bitmesi.
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await p.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, 3000))]));
  const r = await p.evaluate(() => {
    const vis = e => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 0 && b.height > 0; };
    const txt = document.body.innerText;
    const bad = (txt.match(/[^\n]{0,30}(undefined|NaN|\[object|null\b|function\s*\()[^\n]{0,30}/) || [])[0] || '';
    const over = document.documentElement.scrollWidth - innerWidth;
    // Sekme rayı (v2.4.1): dört sekme yan yana, ray %400 genişlikte ve overflow:hidden sabit pencerede kırpılır; yalnız ekrandaki sekme görünür.
    // Ray kendisi ve ekran dışındaki sekmelerin içeriği sayılmaz; ekrandaki sekmenin içeriği yine denetlenir.
    const offPane = e => { if (e.classList.contains('ak-swipe-track')) return true; const p = e.closest('.ak-swipe-pane'); if (!p) return false; const b = p.getBoundingClientRect(); return b.right <= 1 || b.left >= innerWidth - 1; };
    const wide = [...document.querySelectorAll('#app *')].filter(e => vis(e) && !e.closest('.road,svg,.hscr,[style*="overflow"]') && !offPane(e) && e.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed')
      .slice(0, 3).map(e => e.tagName + '.' + e.className);
    const noname = [...document.querySelectorAll('button, [role=button], a[href]')].filter(b => vis(b) && !(b.getAttribute('aria-label') || b.textContent.trim() || b.title || b.getAttribute('aria-labelledby')))
      .slice(0, 3).map(b => b.outerHTML.slice(0, 80));
    const ids = [...document.querySelectorAll('[id]')].map(e => e.id), dup = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
    const noalt = [...document.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).length;
    return { bad, over, wide, noname, dup, noalt, h1: document.querySelector('h1')?.textContent || '' };
  });
  ok(!errs.length, `${yer}: konsol/sayfa hatası yok: ${errs.splice(0).join(' | ')}`);
  ok(!r.bad, `${yer}: ekranda bozuk metin yok: "${r.bad}"`);
  ok(r.over <= 0, `${yer}: sayfa yatay taşmıyor (${r.over}px)`);
  ok(!r.wide.length, `${yer}: hiçbir öğe ekrandan taşmıyor: ${r.wide}`);
  ok(!r.noname.length, `${yer}: her düğmenin adı var: ${r.noname}`);
  ok(!r.dup.length, `${yer}: kimlikler tekil: ${r.dup}`);
  ok(!r.noalt, `${yer}: her resmin alt metni var`);
  return r;
}

try {
  // 1. Her ders: konu anlatımı + her soru doğru cevapla, arayüz üzerinden. Önceki dersler bitmiş sayılır ki hepsi açık olsun.
  const lessons = await (async () => { const [p, , ctx] = await open(); await p.goto(url); await p.waitForSelector('main'); const l = await p.evaluate(() => LESSONS.map(l => ({ id: l.id, k: !!l.k, n: l.qs.length }))); await ctx.close(); return l; })();
  const done = Object.fromEntries(lessons.map(l => [l.id, 1]));
  let soru = 0;
  // 3 sekme paralel: her biri sıradaki dersi alır (her ders kendi bağlamında, birbirini etkilemez)
  const sira = [...lessons];
  await Promise.all([0, 1, 2].map(async () => { for (let l; (l = sira.shift());) {
    const [p, errs, ctx] = await open({ state: { xp: 10, done: Object.fromEntries(lessons.filter(x => x.id !== l.id).map(x => [x.id, 1])) } });
    if (l.k) { await p.goto(url + '#konu-' + l.id); await p.waitForSelector('main'); await audit(p, errs, `konu ${l.id}`); }
    await p.goto(url + '#ders-' + l.id); await p.waitForFunction(() => C && C.q && C.lid);
    for (let i = 0; i < 40; i++) {
      const q = await p.evaluate(() => ({ id: C.queue[0], t: C.q.t, a: C.q.a, sim: C.q.sim }));
      await audit(p, errs, `soru ${q.id} (${q.t})`);
      if (q.t === 'mc') { await p.click(`.opt[data-i="${q.a}"]`); await p.click('#ok'); }
      else if (q.t === 'num' || q.t === 'oku') { await p.fill('#n', String(q.a).replace('.', ',')); await p.click('#ok'); }
      else await p.evaluate(() => { // sira/kur/ariza/sim: arayüzün kendi answer() yolu; sim için kaydırıcı ızgarasında doğru ayar aranır
        const q = C.q;
        if (q.t === 'sira') answer(q.o.map((_, i) => i)); else if (q.t === 'kur') answer([...q.a]); else if (q.t === 'ariza') answer(q.a);
        else { const m = SIMS[q.sim], [a, b] = m.s, steps = s => Array.from({ length: Math.round((s[3] - s[2]) / s[4]) + 1 }, (_, k) => +(s[2] + k * s[4]).toFixed(6));
          outer: for (const x of steps(a)) for (const y of steps(b)) { const v = { [a[0]]: x, [b[0]]: y }; if (grade(q, v, SIMS)) { answer(v); break outer; } } }
        check();
      });
      const r = await p.evaluate(() => ({ ok: grade(C.q, C.ans, SIMS) === true, fb: !!document.querySelector('.fb h2'), left: C.queue.length }));
      ok(r.ok && r.fb, `soru ${q.id} (${q.t}): doğru cevap doğru sayılır ve geri bildirim görünür`);
      await audit(p, errs, `soru ${q.id} geri bildirim`); soru++;
      if (!r.left) break;
      await p.click('#nx');
    }
    await p.waitForSelector('.fb, main'); await audit(p, errs, `ders ${l.id} sonu`);
    ok(await p.evaluate(id => id in S.done, l.id), `ders ${l.id} bitti olarak kaydedildi`);
    await ctx.close();
  } }));
  const toplam = await (async () => { const [p, , ctx] = await open(); await p.goto(url); await p.waitForSelector('main'); const n = await p.evaluate(() => Object.keys(QUESTIONS).length); await ctx.close(); return n; })();
  ok(soru >= toplam, `bütün sorular çözüldü: ${soru} / ${toplam}`);

  // 2. Her ekran × 3 telefon genişliği × açık/koyu: sekmeler, sözlük, karakter, tanıtım, pratik, tekrar
  const box = { '1-1-1': [0, 0], '1-1-2': [1, 0] };
  for (const [w, h] of [[320, 568], [390, 844], [430, 932]]) for (const dark of [false, true]) {
    const [p, errs, ctx] = await open({ w, h, dark, state: { xp: 120, done, box, streak: 3, last: 0 } });
    for (const [hash, sel] of [['', '.node'], ['#ana', '.node'], ['#tekrar', 'main'], ['#profil', '.kme'], ['#ayarlar', '[data-go=tanitim]'], ['#sozluk', 'main'],
      ['#karakter', '#kname'], ['#tanitim', '.tnt'], ['#pratik-1', '.foot'], ['#pratik-2', '.foot'], ['#pratik-3', '.foot'], ['#tekrar-coz', '.foot'], ['#yok-boyle', 'main']]) {
      await p.goto(url + '#ana'); await p.waitForFunction(() => !C); await p.goto(url + hash); await p.waitForSelector(sel);
      await audit(p, errs, `${hash || 'açılış'} ${w}px ${dark ? 'koyu' : 'açık'}`);
    }
    // Alt sekme çubuğu: her sekmeye dokununca doğru ekran
    await p.goto(url + '#ana'); await p.waitForSelector('nav');
    for (const t of ['tekrar', 'profil', 'ayarlar', 'ana']) { await p.click(`nav [data-go=${t}]`); await p.waitForFunction(t => location.hash === '#' + t, t); await audit(p, errs, `sekme ${t} ${w}px`); }
    // Sekme hapı kayarken (yay ve esneme dahil) hiçbir karede kapsülün dışına taşmaz: iki uç sekme arası iki yön
    for (const [from, to] of [['ana', 'ayarlar'], ['ayarlar', 'ana'], ['ana', 'profil']]) {
      await p.goto(url + '#' + from); await p.waitForSelector('nav'); await p.waitForTimeout(700);
      await p.evaluate(() => { const out = window.__pk = [], t0 = performance.now(), f = () => { const a = document.querySelector('nav .pill')?.getBoundingClientRect(), n = document.querySelector('nav').getBoundingClientRect();
        if (a) out.push(Math.max(n.left - a.left, a.right - n.right)); if (performance.now() - t0 < 1000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await p.click(`nav [data-go=${to}]`); await p.waitForTimeout(1100);
      const k = await p.evaluate(() => window.__pk);
      ok(k.length > 20 && Math.max(...k) <= 0.5, `${w}px ${from}→${to}: sekme hapı kayarken taşmaz (en çok ${Math.max(...k).toFixed(1)} px, ${k.length} kare)`);
    }
    await ctx.close();
  }

  // 3. Yanlış cevap yolu: her soru tipinde yanlış cevap yanlış sayılır, uygulama çökmez
  {
    const [p, errs, ctx] = await open({ state: { xp: 10, done } });
    await p.goto(url); await p.waitForSelector('main');
    const ids = await p.evaluate(() => { const by = {}; for (const [id, q] of Object.entries(QUESTIONS)) by[q.t] ||= id; return Object.values(by); });
    for (const id of ids) {
      await p.evaluate(id => { start([id], null, true); }, id); await p.waitForSelector('.foot');
      const r = await p.evaluate(() => { const q = C.q;
        const w = q.t === 'mc' || q.t === 'ariza' ? (typeof q.a === 'number' ? (q.a + 1) % q.o.length : '__yok') : q.t === 'sira' ? q.o.map((_, i) => q.o.length - 1 - i) : q.t === 'kur' ? q.a.map(x => x === 'siyah' ? 'beyaz' : 'siyah')
          : q.t === 'sim' ? Object.fromEntries(SIMS[q.sim].s.map(s => [s[0], s[2]])) : '999999';
        answer(w); check(); return { t: q.t, g: grade(q, w, SIMS) }; });
      ok(r.g === false, `${r.t}: yanlış cevap yanlış sayılır`);
      await audit(p, errs, `yanlış cevap ${r.t}`);
    }
    await ctx.close();
  }
} catch (e) { fail++; console.log('BAŞARISIZ:', e.message.split('\n')[0]); }
finally { await browser.close(); }
console.log(fail ? `${fail} hata (${pass} denetim geçti)` : `Hepsi geçti: ${pass} denetim`);
process.exit(fail ? 1 : 0);
