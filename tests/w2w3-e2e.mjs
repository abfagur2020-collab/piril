// Hafta 2 & 3 uçtan uca (E2E) testleri:
// 1. Offline-First & Service Worker (12 ünite/42 ders/248 soru IDB önbelleği, çevrimdışı ders çözme + kalıcı sync queue, online olunca çakışmasız Firestore senkronizasyonu)
// 2. Mobil-Native Ergonomi (SafeArea CSS, alt sekme çubuğu, tüm etkileşimli butonlarda >=44px dokunma alanı)
// 3. Haptic (Capacitor & Web Vibration) + Ses ayarları bağımsızlığı
// 4. SM-2 Aralıklı Tekrar önceliklendirme & Tekrar sekmesi UI
// 5. Seri Dondurma satın alma (40 jeton, maks 2 hak) & gün geçişi & saat dilimi atlaması
// 6. Günlük hatırlatma saat seçimi & Capacitor LocalNotifications soyutlaması
// 7. Global hata yakalayıcı (onerror / unhandledrejection) & huni telemetrisi
// Çalıştır: node tests/w2w3-e2e.mjs
import './_profil.mjs';
import { anahtar, secim, secimHazir } from './_ui.mjs';
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = path.join(root, decodeURIComponent(p === '/' ? '/index.html' : p));
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
    r.end(b);
  });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;

const MOCK_FB = {
  app: `export const initializeApp = c => ({ c });`,
  auth: `const st = window.__fb ||= { user: JSON.parse(localStorage.__fbuser || 'null'), cbs: [] };
    const fire = () => { localStorage.__fbuser = JSON.stringify(st.user); st.cbs.forEach(cb => cb(st.user)); };
    export const getAuth = () => ({ get currentUser() { return st.user; } });
    export function onAuthStateChanged(a, cb) { st.cbs.push(cb); setTimeout(() => cb(st.user)); }
    export class GoogleAuthProvider { static credential(t) { return t; } }
    export async function signInAnonymously() { st.user = { uid: 'u1', isAnonymous: true }; fire(); return { user: st.user }; }
    export async function signInWithCredential() { st.user = { uid: 'u1', isAnonymous: false, email: 'test@ornek.com' }; fire(); return { user: st.user }; }
    export async function linkWithCredential(u) { return { user: u }; }
    export async function signOut() { st.user = null; fire(); }
    export async function deleteUser() { st.user = null; fire(); }
    export async function reauthenticateWithPopup() {}`,
  firestore: `const db = () => JSON.parse(localStorage.__fbdb || '{}'), put = d => localStorage.__fbdb = JSON.stringify(d);
    export const getFirestore = () => ({});
    export const doc = (d, c, id) => c + '/' + id;
    export async function getDoc(p) { const d = db()[p]; return { exists: () => !!d, data: () => d }; }
    export async function setDoc(p, v, o) { const d = db(); d[p] = o?.merge ? { ...d[p], ...v } : v; put(d); window.__fbWrites = (window.__fbWrites || 0) + 1; }
    export async function deleteDoc(p) { const d = db(); delete d[p]; put(d); }`
};

const browser = await chromium.launch({ channel: 'chromium' });
const errors = [];

const answer = (page, right) => page.evaluate(right => {
  const q = C.q;
  C.ans = !right
    ? (q.t === 'mc' ? (q.a + 1) % q.o.length : q.t === 'sira' ? q.o.map((_, i) => q.o.length - 1 - i) : q.t === 'ariza' ? '__yok__' : q.t === 'kur' ? ['siyah', 'siyah', 'siyah'] : '999999')
    : (q.t === 'mc' || q.t === 'ariza' ? q.a : q.t === 'sira' ? q.o.map((_, i) => i) : q.t === 'kur' ? q.a : String(q.a).replace('.', ','));
  check();
}, right);

try {
  // 1. Offline-First & Service Worker & Sync Queue + Çakışmasız Senkronizasyon
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route('https://www.gstatic.com/firebasejs/**', r => {
      const m = /firebase-(\w+)\.js/.exec(r.request().url());
      r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: MOCK_FB[m[1]] || '' });
    });
    await ctx.addInitScript(() => {
      localStorage.setItem('piril-hos', '1');
      if (!localStorage.__fbuser) localStorage.__fbuser = JSON.stringify({ uid: 'u1', isAnonymous: true });
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));

    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.ready.then(r => !!r));
    // SW kontrolü için bir kez yenile
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);

    // IndexedDB içerik önbelleği (12 ünite, 42 ders, 248 soru) doğrulaması
    const idbCheck = await page.evaluate(async () => {
      await PirilOfflineSync.seedContent({ units: UNITS, lessons: LESSONS, questions: QUESTIONS, terms: TERMS });
      const bundle = await PirilOfflineSync.getCachedContent();
      return bundle && { u: bundle.unitCount, l: bundle.lessonCount, q: bundle.questionCount, c: bundle.circuitCount };
    });
    assert.deepEqual(idbCheck.u, 12, '12 ünite IDB önbellekte');
    assert.deepEqual(idbCheck.l, 42, '42 ders IDB önbellekte');
    assert.deepEqual(idbCheck.q, 248, '248 soru IDB önbellekte');
    assert.ok(idbCheck.c > 0, 'devre çizimleri IDB önbellekte');

    // Çevrimdışı moda geç: uygulama internet olmadan açılmalı ve ders çözülebilmeli
    await ctx.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.waitForSelector('#netpill:not([hidden])');
    assert.match(await page.textContent('#netpill'), /Çevrimdışı mod/);

    // Çevrimdışıyken sayfa yenilense bile SW önbelleğinden tüm js/* modülleriyle açılır
    await page.reload();
    await page.waitForSelector('.pcb');

    // Çevrimdışıyken 1-1 dersini çöz (XP kazan, kuyruğa yaz)
    await page.evaluate(() => { location.hash = 'ders-1-1'; });
    await page.waitForFunction(() => C && C.q);
    while (await page.evaluate(() => C.queue.length)) { await answer(page, true); await page.click('#nx'); }
    await page.waitForSelector('.end');

    const offState = await page.evaluate(async () => {
      const idbQ = await PirilOfflineSync.hydrateFromIdb();
      return { xp: S.xp, done: S.done['1-1'], qCount: PirilOfflineSync.peekCount(), idbLen: idbQ.length };
    });
    assert.ok(offState.xp > 0 && offState.done > 0, 'çevrimdışı ders çözüldü ve kaydedildi');
    assert.ok(offState.qCount > 0 && offState.idbLen > 0, 'değişiklikler kalıcı kuyruğa yazıldı');

    // Çakışma simülasyonu: başka cihaz buluta daha yüksek XP ve farklı tamamlanan ders (1-2) yazmış
    await page.evaluate(offXp => {
      const remote = fresh();
      remote.xp = offXp + 100;
      remote.done = { '1-2': 5 };
      remote.bestStreak = 12;
      localStorage.__fbdb = JSON.stringify({ 'users/u1': { s: JSON.stringify(remote), t: Date.now() + 6e4, xp: remote.xp } });
    }, offState.xp);

    // Bağlantı geri gelsin -> otomatik senkronize olur, 1-1 ve 1-2 birleşir, kuyruk temizlenir
    await ctx.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForFunction(() => PirilOfflineSync.peekCount() === 0 && (window.__fbWrites || 0) > 0, null, { timeout: 8000 });
    const synced = await page.evaluate(() => {
      const cloud = JSON.parse(JSON.parse(localStorage.__fbdb)['users/u1'].s);
      return { xp: S.xp, d1: S.done['1-1'], d2: S.done['1-2'], best: S.bestStreak, cloudDone: cloud.done, q: PirilOfflineSync.peekCount() };
    });
    assert.equal(synced.q, 0, 'senkronizasyon sonrası kuyruk boş');
    assert.ok(synced.d1 > 0 && synced.d2 === 5 && synced.best === 12, 'çakışmasız birleşim: iki ders ve en uzun seri korundu');
    assert.ok(synced.cloudDone['1-1'] > 0 && synced.cloudDone['1-2'] === 5, 'birleşen durum buluta yazıldı');
    await ctx.close();
    console.log('ok  offline-first, SW, IDB ve sync queue E2E');
  }

  // 2. Mobil-Native Ergonomi (>=44px dokunma alanı, SafeArea, alt sekme çubuğu) + Haptic + Ses + SM-2 + Seri Dondurma + Hatırlatıcı + Telemetri
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['notifications'] });
    await ctx.route('https://www.gstatic.com/**', r => r.abort());
    await ctx.addInitScript(() => {
      localStorage.setItem('piril-hos', '1');
      window.__vibs = [];
      navigator.vibrate = p => { window.__vibs.push(p); return true; };
      window.__capHaptics = [];
      window.__capNotifs = [];
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => { /* global onerror testinde beklenen hata yakalanır */ });

    await page.goto(url);
    await page.waitForSelector('.pcb');

    // Dokunma alanı & SafeArea denetimi
    for (const hash of ['#ana', '#tekrar', '#profil', '#ayarlar']) {
      await page.evaluate(h => { location.hash = h; }, hash.slice(1));
      await page.waitForSelector('nav');
      const erg = await page.evaluate(() => {
        const nav = document.querySelector('nav').getBoundingClientRect();
        const btns = [...document.querySelectorAll('main button, nav button, .fzbox button')].filter(b => {
          const cs = getComputedStyle(b);
          const r = b.getBoundingClientRect();
          return !b.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !b.classList.contains('term');
        });
        const small = btns.filter(b => {
          const r = b.getBoundingClientRect();
          return r.width < 43.5 || r.height < 43.5;
        }).map(b => `${b.tagName}#${b.id}.${b.className}:${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`);
        return { navBottom: nav.bottom, innerH: innerHeight, small, over: document.documentElement.scrollWidth - innerWidth };
      });
      assert.deepEqual(erg.small, [], `${hash} ekranında 44x44 altı buton yok`);
      assert.ok(erg.navBottom <= erg.innerH && erg.navBottom >= erg.innerH - 80, `${hash}: alt bar başparmak bölgesinde`);
      assert.ok(erg.over <= 0, `${hash}: yatay taşma yok`);
    }

    // Hesap makinesi ve Isınma notu butonları da >= 44px
    await page.evaluate(() => {
      const idNum = Object.keys(QUESTIONS).find(k => QUESTIONS[k].t === 'num');
      start([idNum], '1-2');
      C.nudge = true;
      question();
    });
    await page.click('#hsb');
    await page.waitForSelector('#hs:not([hidden])');
    const calcSmall = await page.evaluate(() => {
      const checkBtns = [...document.querySelectorAll('.nudge .ipb, #hs button')].filter(b => !b.hidden && b.getBoundingClientRect().width > 0);
      return checkBtns.filter(b => {
        const r = b.getBoundingClientRect();
        return r.width < 43.5 || r.height < 43.5;
      }).map(b => b.id || b.className);
    });
    assert.deepEqual(calcSmall, [], 'ısınma ve hesap makinesi butonları >= 44x44px');
    await page.click('#hsx');
    console.log('ok  mobil ergonomi (>=44px dokunma alanı & SafeArea) E2E');

    // Haptic ayarı ve ders tamamlama titreşimi
    await page.evaluate(() => { history.replaceState(null, '', '#ayarlar'); route(); });
    await page.locator('#hap + .ak-toggle').waitFor({ state: 'visible' });
    assert.equal(await page.isChecked('#hap'), true);
    await page.evaluate(() => { window.__vibs = []; });
    await anahtar(page, '#hap', false);
    assert.equal(await page.evaluate(() => S.haptic), false, 'haptic kapatıldı');
    await page.evaluate(() => { window.__vibs = []; buzz(null, 'correct'); });
    assert.equal(await page.evaluate(() => window.__vibs.length), 0, 'kapalıyken titreşim yok');
    await anahtar(page, '#hap', true);
    assert.equal(await page.evaluate(() => S.haptic), true, 'haptic yeniden açıldı');
    assert.ok(await page.evaluate(() => window.__vibs.length) > 0, 'açılınca titreşim tetiklendi');

    // Capacitor Haptics + Ders tamamlama titreşimi
    await page.evaluate(() => {
      window.Capacitor = {
        Plugins: {
          Haptics: {
            impact: async o => window.__capHaptics.push(['impact', o.style]),
            notification: async o => window.__capHaptics.push(['notify', o.type]),
            vibrate: async o => window.__capHaptics.push(['vibrate', o.duration])
          }
        }
      };
      start(['1-1-1'], '1-1');
    });
    await answer(page, true);
    await page.click('#nx');
    await page.waitForSelector('.end');
    const capH = await page.evaluate(() => window.__capHaptics);
    assert.ok(capH.some(x => x[0] === 'notify' && x[1] === 'SUCCESS'), 'doğruda Capacitor notification');
    assert.ok(capH.some(x => x[0] === 'vibrate' && x[1] === 90), 'ders tamamlamada Capacitor titreşim');
    await page.evaluate(() => { delete window.Capacitor; });
    console.log('ok  haptic & ses ayarları E2E');

    // SM-2 Öncelikli Tekrar E2E
    await page.evaluate(() => {
      const t = dayNum();
      S.box = { '1-1-1': [1, t], '1-1-2': [0, t - 3], '1-1-3': [2, t - 1] };
      S.sr = {
        '1-1-1': { ef: 2.5, rep: 1, ivl: 1, lapses: 1, last: t - 1, q: 4 },
        '1-1-2': { ef: 1.5, rep: 0, ivl: 0, lapses: 4, last: t - 3, q: 1 },
        '1-1-3': { ef: 2.2, rep: 2, ivl: 3, lapses: 1, last: t - 4, q: 4 }
      };
      save();
      location.hash = 'tekrar';
    });
    await page.click('.acl summary'); await page.waitForSelector('.rvtag');
    const firstDue = await page.evaluate(() => ({ due: dueIds(S, dayNum()), firstBadge: document.querySelector('.rvtag')?.textContent }));
    assert.equal(firstDue.due[0], '1-1-2', 'gecikmiş ve çok hatalı soru ilk sırada');
    assert.match(firstDue.firstBadge, /Gecikmiş \(3 gün\)/);
    await page.click('[data-go="tekrar-coz"]');
    await page.waitForFunction(() => C && C.q);
    assert.equal(await page.evaluate(() => C.queue[0]), '1-1-2', 'tekrar oturumu en öncelikli soruyla başlar');
    await answer(page, true);
    const updatedSr = await page.evaluate(() => S.sr['1-1-2']);
    assert.equal(updatedSr.rep, 1);
    assert.equal(updatedSr.ivl, 1);
    assert.ok(updatedSr.ef > 1.5);
    console.log('ok  SM-2 aralıklı tekrar önceliklendirmesi E2E');

    // Zayıf Konu Radarı (Profil -> "En çok takıldığın 3 konu" + ünite mini pratiği)
    await page.evaluate(() => {
      const t = dayNum();
      S.sr = {
        '5-1-1': { ef: 1.4, rep: 0, ivl: 0, lapses: 5, last: t - 2, q: 1 },
        '2-1-1': { ef: 1.8, rep: 0, ivl: 0, lapses: 3, last: t - 1, q: 1 },
        '3-1-1': { ef: 2.0, rep: 0, ivl: 0, lapses: 2, last: t - 1, q: 1 },
        '1-1-1': { ef: 2.3, rep: 1, ivl: 1, lapses: 1, last: t - 1, q: 4 }
      };
      S.box = { '5-1-1': [0, t - 2], '2-1-1': [0, t - 1], '3-1-1': [0, t - 1] };
      save();
      location.hash = 'profil';
    });
    await page.waitForSelector('#h-zk');
    await page.setViewportSize({ width: 360, height: 844 });
    const radar360 = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      smallBtns: [...document.querySelectorAll('[data-weak-lid]')].filter(b => {
        const r = b.getBoundingClientRect();
        return r.width < 43.5 || r.height < 43.5;
      }).map(b => b.dataset.weakLid)
    }));
    assert.ok(radar360.over <= 0, 'zayıf konu radarı 360px taşmıyor');
    assert.deepEqual(radar360.smallBtns, [], 'mini pratik butonları >=44px');
    await page.setViewportSize({ width: 390, height: 844 });
    const radar = await page.evaluate(() => ({
      title: document.querySelector('#h-zk')?.textContent,
      lids: [...document.querySelectorAll('[data-weak-lid]')].map(b => b.dataset.weakLid),
      over: document.documentElement.scrollWidth - innerWidth
    }));
    assert.equal(radar.title, 'En çok takıldığın 3 konu');
    assert.deepEqual(radar.lids, ['5-1', '2-1', '3-1']);
    assert.ok(radar.over <= 0, 'zayıf konu radarı 390px taşmıyor');
    await page.click('[data-weak-lid="5-1"]');
    await page.waitForFunction(() => C && C.q && C.practice === true);
    const prStart = await page.evaluate(() => ({ qid: C.queue[0], total: C.total, back: C.back }));
    assert.equal(prStart.qid, '5-1-1');
    assert.equal(prStart.total, 5);
    assert.equal(prStart.back, 'profil');
    await page.click('.top .x');
    await page.waitForSelector('#h-zk');
    await page.evaluate(() => { location.hash = 'ana'; });
    await page.waitForFunction(() => !C);
    console.log('ok  Zayıf Konu Radarı & tek dokunuş mini pratik E2E');

    // Seri Dondurma Satın Alma & Gün Geçişi E2E
    await page.evaluate(() => {
      const t = dayNum();
      S.coins = 90;
      S.freeze = true;
      S.freezeStock = 0;
      S.streak = 5;
      S.bestStreak = 5;
      S.last = t;
      S.lastActiveTs = Date.now();
      save();
      location.hash = 'profil';
    });
    await page.waitForSelector('#buyfreeze');
    assert.equal(await page.textContent('#fzdd'), 'Var (1/2)');
    await page.click('#buyfreeze');
    await page.waitForFunction(() => S.coins === 50 && S.freezeStock === 1);
    assert.equal(await page.textContent('#fzdd'), 'Var (2/2)');
    assert.equal(await page.isDisabled('#buyfreeze'), true, '2/2 stokta buton kilitli');
    // 1 gün kaçır (2 gün sonra): yedek stok devreye girer
    const afterMiss = await page.evaluate(() => {
      const t = dayNum() + 2;
      touchStreak(S, t, Date.now() + 48 * 3600 * 1000);
      return { streak: S.streak, freeze: S.freeze, stock: S.freezeStock };
    });
    assert.deepEqual(afterMiss, { streak: 6, freeze: true, stock: 0 }, 'gün kaçırınca yedek hak seriyi korudu ve stoktan tamamlandı');
    console.log('ok  seri dondurma satın alma & gün geçişi E2E');

    // Günlük Hatırlatma Saat Seçici & Capacitor LocalNotifications
    await page.evaluate(() => {
      window.Capacitor = {
        Plugins: {
          LocalNotifications: {
            checkPermissions: async () => ({ display: 'granted' }),
            cancel: async o => window.__capNotifs.push(['cancel', o.notifications[0].id]),
            schedule: async o => window.__capNotifs.push(['schedule', o.notifications[0].schedule.on])
          }
        }
      };
      location.hash = 'ayarlar';
    });
    await secimHazir(page, '#rem');
    await secim(page, '#rem', '1');
    await page.waitForSelector('#remtime:not([hidden])');
    await page.fill('#remtime', '08:45');
    await page.dispatchEvent('#remtime', 'change');
    await page.waitForFunction(() => S.remTime === '08:45');
    const remCheck = await page.evaluate(async () => {
      await new Promise(r => setTimeout(r, 150));
      const d = await (await caches.open('akimli-durum')).match('durum')?.then(r => r.json()).catch(() => null);
      return { remTime: S.remTime, cacheTime: d?.remTime, cap: window.__capNotifs };
    });
    assert.equal(remCheck.remTime, '08:45');
    assert.equal(remCheck.cacheTime, '08:45');
    assert.deepEqual(remCheck.cap.at(-1), ['schedule', { hour: 8, minute: 45 }]);
    await page.evaluate(() => { delete window.Capacitor; });
    console.log('ok  hatırlatma saat seçimi & Capacitor bildirim soyutlaması E2E');

    // Global Hata Yakalama & Huni Telemetrisi
    await page.evaluate(() => {
      setTimeout(() => { throw new Error('test-uncaught-boom'); }, 0);
      Promise.reject(new Error('test-unhandled-rej'));
    });
    await page.waitForFunction(() => PirilTelemetry.getFunnelReport().totalErrors >= 2);
    const tel = await page.evaluate(() => ({ report: PirilTelemetry.getFunnelReport(), summary: S.tel }));
    assert.ok(tel.report.recentErrors.some(e => e.message.includes('test-uncaught-boom')), 'global error yakalandı');
    assert.ok(tel.report.recentErrors.some(e => e.message.includes('test-unhandled-rej')), 'unhandledrejection yakalandı');
    assert.ok(tel.summary.ls >= 1 && tel.summary.lc >= 1 && tel.summary.sf >= 1 && tel.summary.err >= 2, 'huni sayaçları kaydedildi');
    console.log('ok  global hata yakalayıcı & huni telemetrisi E2E');
  }

  assert.deepEqual(errors, []);
  console.log('Hepsi geçti');
} catch (e) {
  console.error('BAŞARISIZ:', e.message || e, errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  srv.close();
}
