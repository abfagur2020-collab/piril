// Kostüm dolabı: kostüm ve aksesuarlar toplam XP eşiğiyle açılır (XP harcanmaz). Eşik tablosu, kilitli eşyaya dokunma,
// 0 XP'de ilk karakter, eski kayıtta giyilen eşyanın korunması, açılış bildiriminin bir kez gelmesi, kayıt/ayıklama/birleşme.
// Çalıştır: node tests/kostum-xp.mjs   (_profil.mjs düzeneği kullanılmaz: karakter kaydı test içinde yazılır)
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href;

let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };
const browser = await chromium.launch(), errs = [];
async function open({ seed, dark = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: dark ? 'dark' : 'light' });
  await ctx.route('https://**/*', r => r.abort()); // Google ve Firebase bu testte yüklenmez
  const page = await ctx.newPage();
  page.on('console', m => m.type() === 'error' && !/ERR_FAILED/.test(m.text()) && errs.push(m.text()));
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => d.accept());
  await page.goto(new URL('bos.html', import.meta.url).href);
  await page.evaluate(o => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, { 'piril-hos': '1', 'piril-tanit': '1', ...seed });
  return page;
}
const PROF = { ad: 'Elif', lakap: 'Volt', g: 'k', ten: 1, sac: 'uzun', sr: 1, kost: 'pdevre', aks: 'yok', at: 5 };
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('piril-v1')));

try {
  // 1. Eşik tablosu ve saf mantık
  {
    const p = await open(); await p.goto(url); await p.waitForFunction(() => typeof dolapYeni === 'function');
    const r = await p.evaluate(PROF => {
      const ids = [...KOST.map(k => k[0]), ...AKS.map(a => a[0])], s = fresh();
      s.prof = profFix({ g: 'k' });
      const free = ids.filter(id => kAcik(id, s));
      s.xp = 250; const at250 = ids.filter(id => kAcik(id, s)).length;
      const t = fresh(); t.prof = profFix({ g: 'k' }); t.xp = 120;
      const y1 = dolapYeni(t).map(x => x[1]), y2 = dolapYeni(t).map(x => x[1]), a1 = t.acik;
      t.xp = 1000; const y3 = dolapYeni(t).length;
      const e = fresh(); e.prof = profFix({ g: 'e' }); e.xp = 100; const ye = dolapYeni(e).map(x => x[1]);
      return { allIds: ids.every(id => id in KILIT) && Object.keys(KILIT).length === ids.length, free, at250, maxE: Math.max(...Object.values(KILIT)),
        setFree: ['k', 'e'].every(g => KOST.some(k => k[2] === g && kEsik(k[0]) === 0)), y1, y2, a1, y3, ye,
        fx: profFix({ ...PROF, kost: 'felbise', aks: 'kolye' }) };
    }, PROF);
    ok(r.allIds, 'her kostüm ve aksesuarın tek bir eşiği var (KILIT tablosu)');
    ok(r.free.sort().join() === 'mdevre,pdevre,yok', '0 XP’de açık: iki devre tişörtü ve Aksesuarsız: ' + r.free);
    ok(r.setFree, 'iki setin de 0 XP’lik kostümü var (ilk karakter tamamlanır)');
    ok(r.at250 === 10 && r.maxE <= 1200, '250 XP’de 10 eşya açık, en pahalısı ulaşılabilir (' + r.maxE + ' XP)');
    ok(r.y1.join() === 'kulaklik,lhoodie,khoodie' && !r.y2.length && r.a1 === 120, '120 XP: açılanlar bir kez, kendi seti önce: ' + r.y1);
    ok(r.y3 === 12, '1000 XP’ye çıkınca kalan 12 eşya açıldı');
    ok(r.ye.join() === 'kulaklik,khoodie,lhoodie', 'erkek karakterde kendi kombini önce: ' + r.ye);
    ok(r.fx.kost === 'felbise' && r.fx.aks === 'kolye', 'profFix kilitli eşiğin üstündeki eşyayı silmez (eski kayıt korunur)');
    // ayıklama ve bulut birleşmesi
    const s = await p.evaluate(P => {
      const ids = Object.keys(QUESTIONS), ps = o => parseState(JSON.stringify(o), ids).acik;
      const a = fresh(), b = fresh(); a.xp = 300; a.acik = 120; b.xp = 200; b.acik = 200; a.prof = profFix({ ...P, kost: 'felbise' });
      const m = mergeState(a, b), m2 = mergeState(b, a);
      const c = fresh(); c.xp = 50; c.acik = 50; const d = fresh(); d.xp = 40; d.acik = 40;
      return { old: ps({ xp: 500 }), fresh: ps({}), clamp: ps({ xp: 100, acik: 900 }), neg: ps({ xp: 60, acik: -3 }), str: ps({ xp: 70, acik: 'x' }), frac: ps({ xp: 70, acik: 1.5 }), keep: ps({ xp: 400, acik: 150 }),
        m: [m.acik, m2.acik, m.xp], mc: mergeState(c, d).acik, freshAcik: fresh().acik, mp: m.prof.kost };
    }, PROF);
    ok(s.freshAcik === 0 && s.fresh === 0, 'yeni kayıtta acik 0');
    ok(s.old === 500, 'eski kayıt (acik yok): o ana kadar açılanlar duyurulmuş sayılır, bildirim yağmuru yok');
    ok(s.clamp === 100 && s.neg === 60 && s.str === 70 && s.frac === 70 && s.keep === 150, 'bozuk acik ayıklanır (XP’yi aşamaz): ' + [s.clamp, s.neg, s.str, s.frac, s.keep]);
    ok(s.m.join() === '200,200,300' && s.mc === 50 && s.mp === 'felbise', 'bulut birleşmesi: en büyük duyurulan düzey kalır: ' + s.m + ' / ' + s.mc);
    await p.context().close();
  }

  // 2. İlk açılış, 0 XP: kilitli eşyalar görünür ama seçilmez; karakter yine tamamlanır
  {
    const p = await open(); await p.goto(url); await p.waitForSelector('#kname');
    ok(await p.locator('h1').first().textContent() === 'Önce karakterini oluştur', '0 XP, karakter yok: zorunlu karakter ekranı');
    await p.fill('#kname', 'Can'); await p.fill('#knick', 'Diyot'); await p.click('[data-k=g][data-v=e]');
    ok(await p.locator('.kopt[data-k=kost][aria-disabled=true]').count() === 8 && await p.locator('.kopt[data-k=aks][aria-disabled=true]').count() === 7, '8 kostüm ve 7 aksesuar kilitli');
    const hv = p.locator('[data-k=aks][data-v=havya]');
    const t = await hv.textContent(), al = await hv.getAttribute('aria-label');
    ok(/🔒 250 XP/.test(t) && /250 XP kaldı/.test(t), 'kilitli kartta kilit, eşik ve kalan XP yazılı: ' + t.trim());
    ok(al === 'Havya, kilitli: 250 XP’de açılır, 250 XP kaldı', 'erişilebilir ad gereksinimi söyler: ' + al);
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('[data-k=aks][data-v=havya] .kth')).filter.includes('grayscale')), 'kilitli resim soluk');
    const box = await hv.boundingBox(); ok(box.height >= 44 && box.width >= 44, 'kilitli kart en az 44 px');
    await hv.click({ force: true });
    ok(await hv.getAttribute('aria-pressed') === 'false' && await p.getAttribute('[data-k=aks][data-v=yok]', 'aria-pressed') === 'true', 'kilitli aksesuara dokunmak seçmez');
    await p.waitForFunction(() => /Havya 250 XP’de açılır\. 250 XP kaldı/.test(document.getElementById('qlive').textContent));
    ok(await p.locator('.qtoast.kkl').count() === 1, 'nazik geri bildirim: kısa kilit bildirimi ve canlı bölge');
    await p.click('[data-k=kost][data-v=sceket]', { force: true });
    ok(await p.getAttribute('[data-k=kost][data-v=mdevre]', 'aria-pressed') === 'true' && !/Siyah çip ceket/.test(await p.getAttribute('#kprev svg', 'aria-label')), 'kilitli kostüm seçilmez, önizleme değişmez');
    ok(/Kostüm dolabı: 3\/18 açık/.test(await p.textContent('#kdol')), 'karakter ekranında dolap özeti: ' + await p.textContent('#kdol'));
    await p.click('#ksave'); await p.waitForSelector('.pcb');
    const sp = (await state(p)).prof;
    ok(sp.kost === 'mdevre' && sp.aks === 'yok' && await p.evaluate(() => profOk(S.prof)), '0 XP’de karakter tamamlandı: ' + sp.kost + ', ' + sp.aks);
    await p.context().close();
  }

  // 3. Eski kullanıcı: kilitli eşiğin altında ama giydiği eşya korunur; çıkarırsa yeniden kilitlenir. Profil'de dolap özeti.
  {
    const p = await open({ seed: { 'piril-v1': { xp: 30, prof: { ...PROF, kost: 'felbise', aks: 'kolye' } } } });
    await p.goto(url + '#profil'); await p.waitForSelector('.kme');
    ok(await p.evaluate(() => [S.prof.kost, S.prof.aks].join()) === 'felbise,kolye', 'açılışta giyilen kilitli eşya silinmedi');
    const ozet = await p.textContent('.kdolp');
    ok(/Kostüm dolabı: 5\/18 açık/.test(ozet) && /Sıradaki: LED’li kulaklık, 20 XP kaldı/.test(ozet), 'Profil’de dolap özeti: ' + ozet);
    await p.click('[data-go=karakter]'); await p.waitForSelector('#kvaz');
    ok(await p.getAttribute('[data-k=kost][data-v=felbise]', 'aria-pressed') === 'true' && await p.getAttribute('[data-k=kost][data-v=felbise]', 'aria-disabled') === null
      && await p.getAttribute('[data-k=aks][data-v=kolye]', 'aria-pressed') === 'true', 'karakter ekranında giyilenler açık ve seçili');
    await p.click('[data-k=ten][data-v="3"]'); await p.click('#ksave'); await p.waitForSelector('.kme');
    ok(await p.evaluate(() => [S.prof.kost, S.prof.aks, S.prof.ten].join()) === 'felbise,kolye,3', 'başka bir şey düzenleyip kaydedince giyilenler kalır');
    await p.click('[data-go=karakter]'); await p.waitForSelector('#kvaz');
    await p.click('[data-k=kost][data-v=pdevre]'); await p.click('[data-k=aks][data-v=yok]');
    ok(await p.getAttribute('[data-k=kost][data-v=felbise]', 'aria-disabled') === null, 'kaydetmeden önce eski kostüme geri dönülebilir');
    await p.click('#ksave'); await p.waitForSelector('.kme');
    await p.click('[data-go=karakter]'); await p.waitForSelector('#kvaz');
    ok(await p.getAttribute('[data-k=kost][data-v=felbise]', 'aria-disabled') === 'true', 'çıkarılıp kaydedilen eşya eşiğe ulaşılana dek yine kilitli');
    await p.reload(); await p.waitForSelector('main');
    ok(await p.evaluate(() => S.prof.kost) === 'pdevre', 'kayıt kalıcı');
    await p.context().close();
  }

  // 4. Ders çözerken eşik geçilince bir kez "Yeni aksesuar açıldı"; ikinci kez gelmez, kayıtta kalır
  {
    const p = await open({ seed: { 'piril-v1': { xp: 48, prof: PROF } } });
    await p.goto(url + '#ana'); await p.waitForSelector('.node');
    ok(await p.evaluate(() => S.acik) === 48, 'eski kayıt: acik XP’ye eşitlendi');
    await p.evaluate(() => { window.__kac = 0; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.classList?.contains('kac') && window.__kac++))).observe(document.body, { childList: true }); });
    await p.goto(url + '#ders-1-1'); await p.waitForFunction(() => C && C.q && C.lid && C.n === 0);
    const answer = () => p.evaluate(() => { const q = C.q; C.ans = q.t === 'mc' || q.t === 'ariza' ? q.a : q.t === 'sira' ? q.o.map((_, i) => i) : String(q.a).replace('.', ','); check(); });
    await answer();
    ok(await p.evaluate(() => S.xp >= 50 && S.acik === S.xp), 'XP 50’yi geçti, duyurulan düzey güncellendi');
    await p.waitForFunction(() => window.__kac === 1, null, { timeout: 8000 });
    ok(/Yeni aksesuar açıldı!/.test(await p.textContent('.qtoast.kac')) && /LED’li kulaklık/.test(await p.textContent('.qtoast.kac')), 'bildirim: Yeni aksesuar açıldı: LED’li kulaklık');
    await p.waitForFunction(() => /Yeni aksesuar açıldı: LED’li kulaklık!/.test(document.getElementById('qlive').textContent));
    ok(true, 'ekran okuyucuya canlı bölgeden söylendi');
    ok((await state(p)).acik === await p.evaluate(() => S.xp), 'duyurulan düzey kaydedildi');
    await p.click('#nx'); await p.waitForFunction(() => C && C.q && !C.checked);
    await answer(); await p.waitForTimeout(3500);
    ok(await p.evaluate(() => window.__kac) === 1, 'sonraki XP’de aynı açılış yeniden duyurulmaz');
    await p.goto(url + '#ana'); await p.reload(); await p.waitForSelector('.node');
    ok(await p.evaluate(() => S.acik === S.xp && dolapYeni(S).length === 0), 'yeniden açılınca da duyurulmuş sayılır');
    await p.goto(url + '#karakter'); await p.waitForSelector('#kvaz');
    ok(await p.getAttribute('[data-k=aks][data-v=kulaklik]', 'aria-disabled') === null, 'açılan aksesuar artık seçilebilir');
    await p.click('[data-k=aks][data-v=kulaklik]');
    ok(await p.getAttribute('[data-k=aks][data-v=kulaklik]', 'aria-pressed') === 'true', 'kulaklık seçildi');
    await p.context().close();
  }

  // 5. Koyu temada kilitli kart okunur (eşik yazısı ile zemin arasında yeterli kontrast)
  for (const dark of [false, true]) {
    const p = await open({ dark, seed: { 'piril-v1': { xp: 0, prof: PROF } } });
    await p.goto(url + '#karakter'); await p.waitForSelector('#kvaz');
    const c = await p.evaluate(() => {
      const rgb = s => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
      const L = a => { const [r, g, b] = a.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
      const cr = (a, b) => { const [x, y] = [L(rgb(a)), L(rgb(b))].sort((m, n) => n - m); return (x + .05) / (y + .05); };
      const b = document.querySelector('.kopt[aria-disabled=true]'), k = b.querySelector('.klk'), r = b.querySelector('.kkal');
      return [cr(getComputedStyle(k).color, getComputedStyle(k).backgroundColor), cr(getComputedStyle(r).color, getComputedStyle(b).backgroundColor)];
    });
    ok(c.every(x => x >= 4.5), `${dark ? 'koyu' : 'açık'} tema: kilit etiketleri kontrastı ${c.map(x => x.toFixed(1))}`);
    await p.context().close();
  }
} catch (e) { console.log('BAŞARISIZ: ' + (e.stack || e)); fail++; }
ok(!errs.length, 'sayfa hatası yok' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fail ? `${fail} hata` : 'hepsi geçti');
process.exit(fail ? 1 : 0);
