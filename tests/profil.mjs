// Tanıtım, zorunlu karakter (profil), karakter ekranı, Google düğmesi zemini ve ders pedi halkası. Çalıştır: node tests/profil.mjs
// Bu test _profil.mjs düzeneğini KULLANMAZ: karakter boş başlar, uygulamanın kendisi sınanır.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href;

let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };
const browser = await chromium.launch(), errs = [];
// Test verisi (seed) uygulama açılmadan önce boş bir sayfadan (aynı file:// kökeni) bir kez yazılır. Başlangıç betiğiyle
// (addInitScript) belge başında localStorage'a dokunmak Chromium'da yeniden yüklemede ara sıra eski anlık görüntüyü okutuyordu.
async function open({ w = 390, h = 844, dark = false, init, seed } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light' });
  await ctx.route('https://**/*', r => r.abort()); // Google ve Firebase bu testte yüklenmez
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('console', m => m.type() === 'error' && !/ERR_FAILED/.test(m.text()) && errs.push(m.text()));
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => d.accept());
  if (seed) { await page.goto(new URL('bos.html', import.meta.url).href); await page.evaluate(o => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, seed); }
  return page;
}
// Ekranda görünen başlık: v2.4 sekme rayında dört sekme de DOM'dadır, yalnız etkin olanı görünür (diğerleri yatayda ekran dışı)
const h1 = p => p.evaluate(() => { const v = [...document.querySelectorAll('h1')].find(e => { const r = e.getBoundingClientRect(); return r.width && r.right > 0 && r.left < innerWidth; }); return (v || document.querySelector('h1'))?.textContent ?? null; });
const FULL = { ad: 'Elif', lakap: 'Volt', g: 'k', ten: 2, sac: 'uzun', sr: 3, kost: 'pdevre', aks: 'kulaklik', at: 5 };

try {
  // 1. Tanıtım: ilk açılışta 4 sayfa, ileri/geri, sonra Pırıl karşılar
  {
    const p = await open(); await p.goto(url); await p.waitForSelector('.tnt');
    const titles = [];
    for (let i = 0; i < 4; i++) {
      titles.push(await h1(p));
      ok(await p.locator('.tdots li').count() === 4 && await p.locator('.tdots li.on').count() === 1, `tanıtım ${i + 1}: 4 nokta, biri seçili`);
      if (i === 1) { await p.click('#tback'); ok(await h1(p) === titles[0], 'Geri önceki sayfaya döner'); await p.click('#tnext'); }
      if (i < 3) await p.click('#tnext');
    }
    ok(JSON.stringify(titles) === JSON.stringify(['Akımlı nedir?', 'Ne öğreneceksin?', 'Her gün biraz', 'Önce karakterin']), 'tanıtım başlıkları: ' + titles.join(' | '));
    const say = await p.evaluate(() => [UNITS.length, LESSONS.length, Object.keys(QUESTIONS).length]);
    await p.click('#tback'); await p.click('#tback');
    ok((await p.textContent('.tx')).includes(`${say[0]} ünitede ${say[1]} ders ve ${say[2]} soru`), 'sayılar gerçek içerikten: ' + say.join('/'));
    await p.click('#tnext'); await p.click('#tnext');
    ok(await p.locator('.tart svg.avt').count() === 2, 'son sayfada iki örnek karakter');
    ok(await p.textContent('#tnext') === 'Başlayalım', 'son düğme Başlayalım');
    await p.click('#tnext'); ok(/Pırıl/.test(await h1(p)) && await p.locator('[data-h]').count() === 2, 'tanıtımdan sonra hoş geldin');
    await p.evaluate(() => welcome()); await p.click('#tskip'); ok(/Pırıl/.test(await h1(p)), 'Tanıtımı geç doğrudan hoş geldine');

    // 2. Ben yeniyim → karakter: eksikler söylenir, tamamlanınca günlük hedefe geçilir
    await p.click('[data-h="k"]'); ok(await h1(p) === 'Karakterini oluştur', 'Ben yeniyim → karakter ekranı');
    ok(await p.locator('#kvaz').count() === 0 && await p.locator('nav').count() === 0, 'ilk kurulumda vazgeç ve sekme çubuğu yok');
    await p.click('#ksave');
    const e1 = await p.textContent('#kerr');
    ok(/karakter adı/.test(e1) && /cinsiyet/.test(e1) && !/lakap/.test(e1), 'boş kayıtta eksikler: ' + e1);
    ok(await p.evaluate(() => profOk(S.prof)) === false && /Karakterini/.test(await h1(p)), 'eksikken kaydedilmez, ekran kalır');
    await p.fill('#kname', 'E'); await p.evaluate(() => { const d = document.querySelector('#kozel'); if (d) d.open = true; }); await p.fill('#knick', ' Volt  Kraliçe');
    await p.click('[data-k=g][data-v=k]');
    ok(await p.evaluate(() => [document.querySelector('[data-k=kost][aria-pressed=true]')?.dataset.v, document.querySelector('[data-k=sac][aria-pressed=true]')?.dataset.v].join()) === 'pdevre,uzun', 'Kadın: pembe set ve uzun saç önerilir');
    const groups = await p.$$eval('#kkost h3', h => h.map(x => x.textContent));
    const first = await p.$$eval('#kkost .kgrid:first-of-type .kopt', b => b.map(x => x.dataset.v));
    ok(groups.join() === 'Sana önerilenler,Diğer kombinler' && first.join() === 'pdevre,lhoodie,felbise,plab,mtulum', 'kadın seti önce: ' + first);
    ok(await p.locator('#kkost .kopt').count() === 10 && await p.locator('#kkost .kopt[aria-disabled=true]').count() === 8, '10 kostüm (5 + 5) görünür; 0 XP’de iki devre tişörtü açık, 8’i XP ile açılır');
    await p.click('[data-k=g][data-v=e]');
    const firstE = await p.$$eval('#kkost .kgrid:first-of-type .kopt', b => b.map(x => x.dataset.v));
    ok(firstE[0] === 'mdevre' && await p.evaluate(() => document.querySelector('[data-k=kost][aria-pressed=true]').dataset.v) === 'mdevre', 'Erkek: mavi/kırmızı/siyah set öne gelir: ' + firstE);
    await p.click('[data-k=kost][data-v=mdevre]'); await p.click('[data-k=sac][data-v=kisa]'); await p.click('[data-k=g][data-v=k]');
    ok(await p.evaluate(() => [document.querySelector('[data-k=kost][aria-pressed=true]').dataset.v, document.querySelector('[data-k=sac][aria-pressed=true]').dataset.v].join()) === 'mdevre,kisa', 'kendi seçilen kostüm ve saç cinsiyet değişince korunur');
    await p.click('[data-k=ten][data-v="5"]'); await p.click('[data-k=sr][data-v="6"]'); await p.click('[data-k=aks][data-v=havya]', { force: true });
    ok(await p.locator('.ksw [aria-pressed=true]').count() === 2 && await p.locator('[data-k=aks][aria-pressed=true]').count() === 1 && await p.getAttribute('[data-k=aks][data-v=yok]', 'aria-pressed') === 'true', 'ten, saç rengi, aksesuar tek seçim; kilitli Havya (250 XP) seçilmez');
    const lbl = await p.getAttribute('#kprev svg', 'aria-label');
    ok(/kadın/.test(lbl) && /kısa pembe saç/.test(lbl) && /Mavi devre tişört/.test(lbl) && !/Havya/.test(lbl), 'önizleme etiketi seçimleri söyler: ' + lbl);
    ok(await p.evaluate(() => document.querySelector('#kprev svg').innerHTML.includes(TEN[5])), 'önizleme seçilen ten rengiyle çizilir');
    await p.click('#ksave'); ok(/en az 2 harf/.test(await p.textContent('#kerr')), 'tek harfli ad reddedilir');
    await p.fill('#kname', 'Elif'); await p.click('#ksave');
    ok(/Günde ne kadar/.test(await h1(p)), 'kayıttan sonra günlük hedef adımı');
    const sp = await p.evaluate(() => JSON.parse(localStorage.getItem('piril-v1')).prof);
    ok(sp.ad === 'Elif' && sp.lakap === 'Volt Kraliçe' && sp.g === 'k' && sp.ten === 5 && sp.sr === 6 && sp.kost === 'mdevre' && sp.aks === 'yok' && sp.sac === 'kisa' && sp.at > 0, 'karakter kaydedildi ve boşluklar temizlendi: ' + JSON.stringify(sp));
    await p.context().close();
  }

  // 2b. Uygulamayı daha önce kullanan (hoş geldini geçmiş) kişi de tanıtımı bir kez görür; sonra karakter; Ayarlar'dan yeniden izlenir
  {
    const p = await open({ seed: { 'piril-hos': '1', 'piril-v1': { xp: 50, done: { '1-1': 4 } } } });
    await p.goto(url); await p.waitForSelector('main');
    ok(await h1(p) === 'Akımlı nedir?', 'eski kullanıcı: açılışta tanıtım');
    for (let i = 0; i < 3; i++) await p.click('#tnext');
    await p.click('#tnext'); ok(await h1(p) === 'Önce karakterini oluştur', 'tanıtım bitince zorunlu karakter');
    await p.reload(); await p.waitForSelector('main');
    ok(await h1(p) === 'Önce karakterini oluştur', 'tanıtım bir kez gösterilir');
    await p.fill('#kname', 'Can'); await p.evaluate(() => { const d = document.querySelector('#kozel'); if (d) d.open = true; }); await p.fill('#knick', 'Diyot'); await p.click('[data-k=g][data-v=e]'); await p.click('#ksave');
    await p.waitForSelector('.pcb'); ok(await p.evaluate(() => S.xp) === 50, 'sonra ana sayfa, ilerleme yerinde');
    await p.goto(url + '#ayarlar'); await p.waitForSelector('[data-go=tanitim]');
    await p.click('[data-go=tanitim]'); await p.waitForSelector('.tnt'); ok(await h1(p) === 'Akımlı nedir?', 'Ayarlar → Tanıtımı yeniden izle');
    await p.click('#tskip'); await p.waitForSelector('[data-go=tanitim]'); ok(await h1(p) === 'Ayarlar', 'tanıtımdan Ayarlar’a dönülür');
    await p.context().close();
  }

  // 3. Zorunlu profil: ilerlemesi olan eski kullanıcı karakter doldurmadan hiçbir ekranı açamaz
  for (const hash of ['', '#profil', '#ayarlar', '#tekrar', '#ders-1-1', '#sozluk']) {
    const p = await open({ seed: { 'piril-hos': '1', 'piril-tanit': '1', 'piril-v1': { xp: 77, done: { '1-1': 5 } } } });
    await p.goto(url + hash); await p.waitForSelector('main');
    ok(await h1(p) === 'Önce karakterini oluştur' && await p.locator('nav, #kvaz').count() === 0, `${hash || 'ana'}: karakter ekranı zorunlu, kaçış yok`);
    if (hash === '#profil') {
      await p.evaluate(() => location.hash = 'ana'); await p.waitForTimeout(100);
      ok(await h1(p) === 'Önce karakterini oluştur', 'adres değişse de karakter ekranı kalır');
      await p.evaluate(() => location.hash = 'profil'); await p.waitForTimeout(100);
      await p.fill('#kname', 'Ali'); await p.evaluate(() => { const d = document.querySelector('#kozel'); if (d) d.open = true; }); await p.fill('#knick', 'Ohm'); await p.click('[data-k=g][data-v=e]'); await p.click('#ksave');
      await p.waitForSelector('.kme');
      ok(await h1(p) === 'Profil' && await p.evaluate(() => S.xp) === 77, 'kayıttan sonra istenen ekran açılır, ilerleme yerinde (77 XP)');
      ok(await p.textContent('#h-kr') === 'Ali' && (await p.textContent('.kmt')).includes('“Ohm”') && (await p.textContent('.kmt')).includes('Mavi devre tişört'), 'Profil ekranında karakter: ad, lakap, kostüm');
      ok(/Ali: erkek, kısa/.test(await p.getAttribute('.kmini svg', 'aria-label')), 'profil resmi erişilebilir etiketli');
      // Düzenleme: Vazgeç değiştirmez, Kaydet değiştirir
      await p.click('[data-go=karakter]'); await p.waitForSelector('#kvaz');
      ok(await h1(p) === 'Karakteri düzenle' && await p.inputValue('#kname') === 'Ali', 'düzenleme mevcut karakterle açılır');
      await p.click('[data-k=ten][data-v="4"]'); await p.click('#kvaz'); await p.waitForSelector('.kme');
      ok(await p.evaluate(() => S.prof.ten) === 1, 'Vazgeç değişikliği kaydetmez');
      await p.evaluate(() => { S.xp = 400; save(); }); // ceket 350, multimetre 400 XP'de açılır
      await p.click('[data-go=karakter]'); await p.waitForSelector('#kvaz');
      await p.click('[data-k=ten][data-v="4"]'); await p.click('[data-k=kost][data-v=sceket]'); await p.click('[data-k=aks][data-v=multimetre]'); await p.click('#ksave'); await p.waitForSelector('.kme');
      ok(await p.evaluate(() => [S.prof.ten, S.prof.kost, S.prof.aks].join()) === '4,sceket,multimetre' && (await p.textContent('.kmt')).includes('Siyah çip ceket · Multimetre'), 'düzenleme kaydedilir ve Profil’de görünür');
      await p.reload(); await p.waitForSelector('main');
      ok(await h1(p) === 'Profil', 'yeniden açılınca karakter kalıcı, ekran serbest: ' + await h1(p) + ' ' + await p.evaluate(() => location.hash));
    }
    await p.context().close();
  }

  // 4. Güvenlik ve kayıt: ad/lakap ayıklanır, bozuk profil düzeltilir, cihazlar birleşir, yedek karakteri silmez
  {
    const p = await open({ seed: { 'piril-hos': '1', 'piril-tanit': '1' } }); await p.goto(url); await p.waitForSelector('main');
    await p.evaluate(() => window.__x = 0);
    await p.fill('#kname', '<img src=x onerror="window.__x=1">'); await p.evaluate(() => { const d = document.querySelector('#kozel'); if (d) d.open = true; }); await p.fill('#knick', 'a"b');
    ok(await p.inputValue('#kname') !== '' && await p.evaluate(() => !document.querySelector('#kprev img, #kad img')), 'ad HTML olarak işlenmez');
    await p.click('[data-k=g][data-v=k]'); await p.click('#ksave'); await p.waitForSelector('.pcb');
    const ad = await p.evaluate(() => S.prof.ad);
    ok(!/[<>]/.test(ad) && ad.length <= 20 && ad.length >= 2, 'ad: < > atıldı, en çok 20 karakter: ' + ad);
    await p.goto(url + '#karakter'); await p.waitForSelector('#kname');
    ok(await p.inputValue('#knick') === 'a"b' && await p.evaluate(() => window.__x) === 0, 'tırnaklı lakap alan değerini bozmaz, betik çalışmaz');
    const r = await p.evaluate(F => {
      const fx = profFix({ ad: 5, lakap: 'x'.repeat(40), g: 'z', ten: 99, sac: 'mor', sr: -1, kost: 'yok-boyle', aks: '<b>', at: 1e20 });
      const a = fresh(), b = fresh(); a.prof = profFix(F); b.prof = profFix({ ...F, ad: 'Yeni', at: F.at + 1 });
      const c = fresh(); c.xp = 999; // c'nin karakteri boş: XP'si yüksek olsa da tamam olan karakter kalır
      return { fx, nw: mergeState(a, b).prof.ad, keep: mergeState(c, a).prof.ad, keep2: mergeState(a, c).prof.ad,
        parsed: parseState(JSON.stringify({ xp: 1, done: {}, prof: 'bozuk' }), Object.keys(QUESTIONS)).prof, old: parseState(JSON.stringify({ xp: 1, done: {} }), []).prof };
    }, FULL);
    ok(JSON.stringify(r.fx) === JSON.stringify({ ad: '', lakap: 'x'.repeat(16), g: '', ten: 1, sac: '', sr: 1, kost: '', aks: 'yok', at: 0 }), 'profFix bozuk alanları düzeltir: ' + JSON.stringify(r.fx));
    ok(r.nw === 'Yeni' && r.keep === 'Elif' && r.keep2 === 'Elif', 'birleşmede yeni düzenlenen / tamam olan karakter kalır');
    ok(r.parsed.ad === '' && r.old.ad === '' && r.old.aks === 'yok', 'eski ve bozuk kayıtta boş karakter (zorunlu ekran açılır)');
    // Karaktersiz eski yedek yüklenince bu cihazdaki karakter kalır
    await p.goto(url + '#ayarlar'); await p.waitForSelector('#yfile', { state: 'attached' });
    const before = await p.evaluate(() => S.prof.ad);
    await p.setInputFiles('#yfile', { name: 'y.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ xp: 40, done: { '1-1': 2 } })) });
    await p.waitForFunction(() => document.querySelector('#yst')?.textContent === 'Yedek yüklendi.');
    ok(await p.evaluate(() => S.xp) === 40 && await p.evaluate(() => S.prof.ad) === before, 'karaktersiz yedek: ilerleme geldi, karakter kaldı');
    // Tüm kostüm × aksesuar × saç × cinsiyet × ten çizimleri geçerli SVG
    const bad = await p.evaluate(() => { const out = [];
      for (const k of KOST) for (const [a] of AKS) for (const sac of ['uzun', 'kisa']) for (const g of ['k', 'e']) for (let ten = 0; ten < TEN.length; ten++) {
        const svg = avatar({ ad: 'A', lakap: 'B', g, ten, sac, sr: ten % SAC_R.length, kost: k[0], aks: a }, 'x');
        const d = new DOMParser().parseFromString(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), 'image/svg+xml');
        if (d.querySelector('parsererror') || /undefined|NaN/.test(svg)) out.push([k[0], a, sac, g, ten].join());
      } return out; });
    ok(!bad.length, `${10 * 8 * 2 * 2 * 6} karakter çizimi geçerli SVG` + (bad.length ? ': ' + bad.slice(0, 3) : ''));
    await p.context().close();
  }

  // 5. Google düğmesi: koyu temada bile kapsayıcı ve iframe açık şemada (iframe saydam kalır, köşede zemin görünmez)
  for (const dark of [false, true]) {
    const p = await open({ dark, seed: { 'piril-hos': '1', 'piril-tanit': '1', 'piril-v1': { prof: { ad: 'Ali', lakap: 'Ohm', g: 'e', sac: 'kisa', kost: 'mdevre' } } } });
    await p.goto(url + '#ayarlar'); await p.waitForSelector('#hesap');
    const cs = await p.evaluate(() => { const g = document.getElementById('gbtn'), f = document.createElement('iframe'); g.hidden = false; g.append(f);
      return [getComputedStyle(document.documentElement).colorScheme, getComputedStyle(g).colorScheme, getComputedStyle(f).colorScheme, getComputedStyle(f).backgroundColor]; });
    ok(cs[1] === 'light' && cs[2] === 'light' && cs[3] === 'rgba(0, 0, 0, 0)', `${dark ? 'koyu' : 'açık'} tema: sayfa ${cs[0]}, düğme kapsayıcısı ${cs[1]}, iframe ${cs[2]} ve saydam`);
    await p.context().close();
  }

  // 6. Ana sayfadaki sıradaki ders pedi: halka (8 px) ve dokunma ışıması iPhone genişliklerinde kartın içinde, ekran taşmaz
  for (const [ad, w, h] of [['iPhone SE 1', 320, 568], ['iPhone SE/8', 375, 667], ['iPhone 12–14', 390, 844], ['iPhone 15/16', 393, 852], ['Pro Max', 430, 932]]) {
    const p = await open({ w, h, seed: { 'piril-hos': '1', 'piril-tanit': '1', 'piril-v1': { prof: { ad: 'Ali', lakap: 'Ohm', g: 'e', sac: 'kisa', kost: 'mdevre' } } } });
    await p.goto(url); await p.waitForSelector('.node.next');
    const g = await p.evaluate(() => {
      const n = document.querySelector('.node.next'), pad = n.querySelector('.pad').getBoundingClientRect(), card = n.closest('.pcb').getBoundingClientRect(), hd = n.closest('.pcb').querySelector('header').getBoundingClientRect();
      const ring = 8, glow = 12; // halka: 5 + 3 px; ışıma: 4 px yayılma + 8 px bulanıklık
      const nb = n.getBoundingClientRect(), gl2 = 12; // iPhone Safari <button> içeriğini düğme kutusunda kırpar: halka ve ışıma düğmenin içinde olmalı
      const inBtn = [pad.left - gl2 - nb.left, pad.top - gl2 - nb.top, nb.bottom - (pad.bottom + 4) - 8, nb.right - pad.right - gl2].map(v => +v.toFixed(1));
      return { inBtn, l: pad.left - ring - card.left, t: pad.top - ring - hd.bottom, gl: pad.left - glow - card.left, sw: document.documentElement.scrollWidth, iw: innerWidth,
        shadow: getComputedStyle(n.querySelector('.pad')).boxShadow };
    });
    ok(/8px/.test(g.shadow), `${ad}: sıradaki ders halkası çizili`);
    ok(g.inBtn.every(v => v >= 0), `${ad}: halka ve ışıma ped düğmesinin kutusu içinde (iPhone kırpmaz): ${g.inBtn}`);
    ok(g.l >= 12 && g.t >= 8 && g.gl >= 0 && g.sw <= g.iw, `${ad} (${w}px): halka karttan ${g.l.toFixed(0)} px, başlıktan ${g.t.toFixed(0)} px içeride; ışıma payı ${g.gl.toFixed(0)} px; taşma yok`);
    await p.context().close();
  }
} catch (e) { fail++; console.log('BAŞARISIZ:', e.message); }
ok(!errs.length, 'konsol hatası yok' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fail ? `${fail} hata` : 'hepsi geçti');
process.exit(fail ? 1 : 0);
