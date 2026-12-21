// Arkadaşlar: saf hesaplar (kod, maske, seri, sıralama, önbellek) ve iki kullanıcıyla davet, dürtme, çıkarma, silme.
// Sahte Firebase, kuralların (firestore.rules) reddedeceği yazımları burada da reddeder. Çalıştır: node tests/arkadas.mjs
import { onayla, secim, anahtar } from './_ui.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const A = require('../js/arkadas.js'), R = require('../js/reminders.js');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };
const eq = (a, b, m) => { try { assert.deepEqual(a, b); ok(true, m); } catch { ok(false, `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); } };

/* ---------- 1. Saf hesaplar ---------- */
{
  const kodlar = Array.from({ length: 400 }, A.kodUret), say = {};
  kodlar.join('').split('').forEach(h => say[h] = (say[h] || 0) + 1);
  ok(kodlar.every(k => /^[A-HJ-NP-Z2-9]{10}$/.test(k)) && new Set(kodlar).size === 400, 'kod: 10 karakter, karışan harf yok, tekrar yok');
  ok(Object.keys(say).length === 32 && Math.max(...Object.values(say)) < 200, 'kod: 32 harfin hepsi dengeli çıkar');
  eq([A.kodCoz(' abcde-fghjk '), A.kodCoz('https://x.y/piril/#davet=ABCDEFGHJK'), A.kodCoz('ABCDEFGHI1'), A.kodCoz('<img>'), A.kodCoz(null)], ['ABCDEFGHJK', 'ABCDEFGHJK', '', '', ''], 'kod okuma: küçük harf, boşluk, bağlantı; geçersiz olan boş');
  eq([A.cift('b', 'a'), A.cift('Zed', 'abc'), A.cift('a1', 'a')], ['a_b', 'Zed_abc', 'a_a1'], 'çift: düz karakter sırası (büyük harf önce)');
  eq([A.trGun(Date.UTC(2026, 11, 21, 20, 59)), A.trGun(Date.UTC(2026, 11, 21, 21, 0))].map(g => g - Date.UTC(2026, 11, 21) / 864e5), [0, 1], 'trGun: gün 21.00 UTC’de (00.00 TR) değişir');
  eq([A.haftaNo(4), A.haftaNo(10), A.haftaNo(11)], [1, 1, 2], 'hafta Pazartesi başlar');

  const S = { prof: { ad: 'Ayşe', lakap: 'Volt' }, streak: 3, ak: [100, 70, 71, 98, 99].sort((a, b) => a - b), hf: [A.haftaNo(100), 40] };
  eq(A.pub(S, 100), { ad: 'Ayşe', lakap: 'Volt', seri: 3, gun: 100, mask: 7 + 2 ** 29, hafta: A.haftaNo(100), hx: 40 }, 'pub: maske son etkin güne göre, 30. gün işaretli, artı işaretli');
  eq(A.pub({ prof: {}, streak: 9e9, ak: Array.from({ length: 120 }, (_, i) => i), hf: [-1, 0] }, 500), { ad: 'Arkadaş', lakap: '', seri: 5000, gun: 119, mask: 2 ** 30 - 1, hafta: A.haftaNo(500), hx: 0 }, 'pub: sınırlar kural aralığında');
  eq(A.pub({ prof: { ad: 'A', lakap: 'B' }, streak: 0, ak: [], hf: [A.haftaNo(5), 9e7] }, 5), { ad: 'A', lakap: 'B', seri: 0, gun: 0, mask: 0, hafta: A.haftaNo(5), hx: 20000 }, 'pub: hiç çalışmamış');

  const o = A.pubOku({ ad: '<img src=x onerror=1>\u202eab', lakap: 5, seri: -4, gun: 9e5, mask: 2 ** 31, hafta: 1.5, hx: '9' }, 100);
  eq(o, { ad: 'img src=x onerror=1a', lakap: '', seri: 0, gun: -1, mask: 0, hafta: -1, hx: 0 }, 'pub okuma: bozuk ya da ileri tarihli değer etkisiz');
  eq(A.pubOku(null, 1), null, 'pub okuma: belge yok');
  const f = (gun, seri = 5) => ({ gun, seri });
  eq([100, 99, 98, 97, -1].map(g => A.canliSeri(f(g), 100)), [5, 5, 5, 0, 0], 'seri: dün ve 1 kaçırma günü canlı, daha eskisi bitmiş');
  eq([A.ortakSeri({ gun: 100, mask: 7 }, { gun: 100, mask: 3 }, 100), A.ortakSeri({ gun: 100, mask: 7 }, { gun: 99, mask: 3 }, 100), A.ortakSeri({ gun: 100, mask: 7 }, { gun: 98, mask: 1 }, 100), A.ortakSeri({ gun: 100, mask: 2 ** 30 - 1 }, { gun: 100, mask: 2 ** 30 - 1 }, 100)], [2, 2, 0, 30], 'ortak seri: iki maskeden; bugün eksikse dünden sayılır');
  eq(A.sirala([{ id: 'a', ad: 'Zeki', hafta: 5, hx: 90 }, { id: 'b', ad: 'Can', hafta: 6, hx: 10 }, { id: 'c', ad: 'Ali', hafta: 6, hx: 10 }], 6).map(x => [x.id, x.xp]), [['c', 10], ['b', 10], ['a', 0]], 'sıralama: eski hafta 0 XP, eşitlikte ada göre');
  ok(A.MESAJ.length === 5 && A.MESAJ.includes('Hadi bugünü de yap!') && Object.isFrozen(A.MESAJ), '5 sabit dürtme mesajı');

  eq(A.oku('{bozuk', 'u', 100), A.bos('u'), 'önbellek: bozuk metin boş kayıt');
  eq(A.oku(JSON.stringify({ uid: 'x', t: 5, ark: [{ id: 'q', ad: 'Q' }] }), 'u', 100), A.bos('u'), 'önbellek: başka hesabınki okunmaz');
  const c = A.oku(JSON.stringify({ uid: 'u', t: 5, ark: [{ id: 'q', ad: 'Q<b>', gun: 99, seri: 2, mask: 1, hafta: 3, hx: 4 }, { id: '"><img>' }, 7], gelen: [{ f: 'q', m: 2 }, { f: 'q', m: 77 }], giden: ['q', 3], gun: 100, kod: 'x', kt: 1, yay: 4, kapat: 'a' }), 'u', 100);
  eq([c.ark.length, c.ark[0].ad, c.gelen, c.giden, c.kod, c.yay, c.kapat], [1, 'Qb', [{ f: 'q', m: 2 }], ['q'], '', '', -1], 'önbellek: yalnız geçerli alanlar kalır');
  eq([A.sahipAdi([{ id: 'a', ad: 'Ayşe' }], [{ f: 'a' }]), A.sahipAdi([{ id: 'a', ad: 'Ayşe' }, { id: 'b', ad: 'B' }, { id: 'c', ad: 'C' }], [{ f: 'a' }, { f: 'b' }, { f: 'c' }])], ['Ayşe seni dürttü', 'Ayşe ve 2 arkadaşın seni dürttü'], 'gelen dürtme başlığı');
}

/* ---------- 2. Android uygulaması: 22.00 seri uyarısı ---------- */
{
  let log = []; const at = () => log.filter(x => x[0] === 's').map(x => [x[1].getDate(), x[1].getHours(), x[2]]);
  globalThis.Capacitor = { Plugins: { LocalNotifications: { checkPermissions: async () => ({ display: 'granted' }), cancel: async o => log.push(['c', o.notifications[0].id]), schedule: async o => log.push(['s', o.notifications[0].schedule.at, o.notifications[0].body, o.notifications[0].id]) } } };
  const ogle = new Date(2026, 11, 21, 12), gece = new Date(2026, 11, 21, 23), tem = { rem: 1, gece: true, streak: 12, freeze: false, active: false, now: ogle };
  await R.geceKur(tem);
  ok(log.at(-1)[3] === 1002 && at()[0][0] === 21 && at()[0][1] === 22 && /12 günlük serin gece yarısı bitiyor/.test(at()[0][2]), 'bugün yapılmadı: bugün 22.00, kimlik 1002');
  const n = log.length; await R.geceKur(tem); ok(log.length === n, 'durum aynıysa yeniden kurulmaz');
  log = []; await R.geceKur({ ...tem, active: true }); ok(log[0][0] === 'c' && at()[0][0] === 22, 'bugün yapıldı: iptal, yarın 22.00');
  log = []; await R.geceKur({ ...tem, freeze: true }); ok(/^Bugün boş geçerse 12 günlük serin dondurma hakkını harcar/.test(at()[0][2]), 'dondurma hakkı varken "bitiyor" denmez');
  for (const [k, v] of Object.entries({ streak: 1, gece: false, rem: 0, now: gece })) { await R.geceKur({ ...tem, streak: 9 }); log = []; await R.geceKur({ ...tem, [k]: v }); ok(!at().length && log[0]?.[0] === 'c', `uyarı kurulmaz: ${k}=${k === 'now' ? '23.00' : v}`); }
  delete globalThis.Capacitor;
}

/* ---------- 3. Ortak sahte sunucu: iki tarayıcı bağlamı aynı veritabanını görür, planın kural tablosu burada uygulanır ---------- */
const DB = {}, sunucu = { ms: Date.now(), kapali: '' }; let yazim = [];
const red = c => { throw new Error('KOD:' + c); }, dostMu = (a, b) => !!DB['dost/' + A.cift(a, b)];
const tam = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, alan = (d, ...k) => Object.keys(d).sort().join() === k.sort().join();
function kural(op, uid, yol, v) {
  const [kol, id] = yol.split('/'), eski = DB[yol]; if (!uid) red('permission-denied');
  const izin = {
    users: () => id === uid,
    pub: () => op === 'get' ? id === uid || dostMu(uid, id) : id === uid && (op === 'delete' || (alan(v, 'ad', 'lakap', 'seri', 'gun', 'mask', 'hafta', 'hx', 't') && typeof v.ad === 'string' && v.ad.length <= 20 && v.lakap.length <= 16 && tam(v.seri, 0, 5000) && tam(v.gun, 0, 1e6) && tam(v.mask, 0, 2 ** 30 - 1) && tam(v.hafta, 0, 1e6) && tam(v.hx, 0, 20000) && tam(v.t, 0, 9e15))),
    davet: () => op === 'get' || (op === 'delete' ? eski?.uid === uid : !eski && /^[A-HJ-NP-Z2-9]{10}$/.test(id) && alan(v, 'uid', 'ad', 't') && v.uid === uid && v.t.__ts === sunucu.ms),
    dost: () => op === 'set' ? !eski && alan(v, 'u', 'kod', 't') && v.u.length === 2 && v.u[0] < v.u[1] && v.u.includes(uid) && id === v.u.join('_') && v.t.__ts === sunucu.ms && DB['davet/' + v.kod]?.uid === v.u.find(x => x !== uid) && sunucu.ms - DB['davet/' + v.kod].t.__ts < 30 * 864e5 : !!eski?.u.includes(uid),
    durt: () => op === 'set' ? alan(v, 'f', 'k', 'gun', 'm', 'gon') && v.f === uid && id === `${v.f}_${v.k}` && dostMu(v.f, v.k) && v.gun === A.trGun(sunucu.ms) && (!eski || eski.gun < v.gun) && tam(v.m, 0, 4) && v.gon === false : !!eski && [eski.f, eski.k].includes(uid) && (op === 'get' || !dostMu(eski.f, eski.k))
  }[kol];
  if (!izin?.()) red('permission-denied');
}
/* FIRESTORE_EMULATOR_HOST verilirse (kurulum: tests/kurallar-saldiri.mjs başı) uygulamanın her isteği gerçek kurallara da sorulur:
   sahte sunucu ile emülatör aynı kararı vermeli. KURAL=dosya ile başka kural dosyası denenir. */
const EMU = process.env.FIRESTORE_EMULATOR_HOST, KOK = 'projects/demo-arkadas/databases/(default)/documents';
if (EMU && !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU)) throw new Error('yalnız yerel emülatör');
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), kim = u => u === 'owner' ? u : `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: u, user_id: u, aud: 'demo-arkadas', iss: 'https://securetoken.google.com/demo-arkadas', iat: 1, exp: 4e9 })}.`;
const deger = v => v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'string' ? { stringValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: `${v}` } : { doubleValue: v })
  : Array.isArray(v) ? { arrayValue: { values: v.map(deger) } } : v.__ts ? { timestampValue: new Date(v.__ts).toISOString() } : { mapValue: { fields: alanlar(v) } };
const alanlar = o => Object.fromEntries(Object.entries(o).filter(([k, v]) => k !== '__merge' && v !== undefined && !v?.__sunucu).map(([k, v]) => [k, deger(v)]));
const emuIste = (u, yol, body, method = 'POST') => fetch(`http://${EMU}/v1/${KOK}${yol}`, { method, headers: { 'content-type': 'application/json', ...(u && { authorization: 'Bearer ' + kim(u) }) }, body: body && JSON.stringify(body) });
const emuYaz = (yol, v) => ({ update: { name: `${KOK}/${yol}`, fields: alanlar(v) }, ...(v.__merge && { updateMask: { fieldPaths: Object.keys(alanlar(v)) } }), ...(Object.values(v).some(x => x?.__sunucu) && { updateTransforms: Object.keys(v).filter(k => v[k]?.__sunucu).map(k => ({ fieldPath: k, setToServerValue: 'REQUEST_TIME' })) }) });
let kuyruk = Promise.resolve(), emuN = 0; const emuFark = [];
if (EMU) { const { readFileSync } = await import('node:fs'); const r = await fetch(`http://${EMU}/emulator/v1/projects/demo-arkadas:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: readFileSync(process.env.KURAL || new URL('../firestore.rules', import.meta.url), 'utf8') }] } }) }); ok(r.ok, 'emülatör: kurallar yüklendi'); }
async function emuSor(uid, op, yol, v, kosul) {
  await fetch(`http://${EMU}/emulator/v1/${KOK}`, { method: 'DELETE' });
  const hepsi = Object.entries(DB); if (hepsi.length) { const r = await emuIste('owner', ':commit', { writes: hepsi.map(([p, d]) => emuYaz(p, d)) }); if (!r.ok) throw new Error('emülatör eşleme ' + await r.text()); }
  const r = op === 'get' ? await emuIste(uid, '/' + yol, null, 'GET') : op === 'list' ? await emuIste(uid, ':runQuery', { structuredQuery: { from: [{ collectionId: yol }], where: { compositeFilter: { op: 'AND', filters: kosul.map(([a, o, b]) => ({ fieldFilter: { field: { fieldPath: a }, op: o === '==' ? 'EQUAL' : 'ARRAY_CONTAINS', value: deger(b) } })) } } } })
    : await emuIste(uid, ':commit', { writes: [op === 'delete' ? { delete: `${KOK}/${yol}` } : emuYaz(yol, v)] });
  await r.text(); return r.status === 200 || r.status === 404;
}
const istek = (...a) => (kuyruk = kuyruk.catch(() => {}).then(async () => { // sırayla: iki sunucu aynı veriyi görsün
  if (!EMU || (sunucu.kapali && a[2].startsWith(sunucu.kapali))) return istek1(...a);
  const izinli = await emuSor(...a); let r, h; try { r = istek1(...a); } catch (e) { h = e; }
  emuN++; if (izinli === !!h) emuFark.push(`${a[1]} ${a[2]} (${a[0]}): emülatör ${izinli ? 'izin' : 'red'}, sahte ${h ? 'red' : 'izin'} ${JSON.stringify(a[3])}`);
  if (h) throw h; return r;
}));
function istek1(uid, op, yol, v, kosul) {
  if (sunucu.kapali && yol.startsWith(sunucu.kapali)) red('unavailable');
  if (op === 'list') { // sorgu yalnız kuralın kabul ettiği koşulla
    const ok2 = yol === 'dost' ? kosul.some(k => k.join() === `u,array-contains,${uid}`) : yol === 'durt' && kosul.some(k => /^[fk]$/.test(k[0]) && k[2] === uid);
    if (!uid || !ok2) red('permission-denied');
    return Object.entries(DB).filter(([p, d]) => p.startsWith(yol + '/') && kosul.every(([a, o, b]) => o === '==' ? d[a] === b : d[a].includes(b))).map(x => x[1]);
  }
  const d = JSON.parse(JSON.stringify(v ?? null), (k, x) => x && x.__sunucu ? { __ts: sunucu.ms } : x);
  kural(op, uid, yol, d);
  if (op === 'get') return DB[yol] ?? null;
  yazim.push([op, yol, d]);
  if (op === 'delete') delete DB[yol]; else DB[yol] = v.__merge ? { ...DB[yol], ...d, __merge: undefined } : d;
  return null;
}
const MOCK = {
  app: 'export const initializeApp = c => ({ c });',
  auth: `const st = window.__fb ||= { user: JSON.parse(localStorage.__fbuser || 'null'), cbs: [] };
    const fire = () => { localStorage.__fbuser = JSON.stringify(st.user); st.cbs.forEach(cb => cb(st.user)); };
    const err = c => { const e = new Error(c); e.code = c; return e; };
    export const getAuth = () => ({ get currentUser() { return st.user; } });
    export function onAuthStateChanged(a, cb) { st.cbs.push(cb); setTimeout(() => cb(st.user)); }
    export class GoogleAuthProvider { static credential(t) { return t; } }
    export async function signInAnonymously() { if (window.__anonOff) throw err('auth/admin-restricted-operation'); st.user = { uid: window.__uid, isAnonymous: true }; fire(); return { user: st.user }; }
    export async function linkWithCredential() { throw err('auth/credential-already-in-use'); }
    export async function signInWithCredential() { st.user = { uid: 'google1', isAnonymous: false, email: 'g@ornek.com' }; fire(); return { user: st.user }; }
    export async function signOut() { st.user = null; fire(); } export async function deleteUser() { st.user = null; fire(); } export async function reauthenticateWithPopup() {}`,
  firestore: `const sar = d => d && JSON.parse(JSON.stringify(d), (k, x) => x && typeof x.__ts === 'number' ? { toMillis: () => x.__ts } : x);
    const git = async (...a) => { const e = c => Object.assign(new Error(c), { code: c }); if (!navigator.onLine) throw e('unavailable');
      try { return await window.__sunucu(window.__fb.user?.uid || null, ...a); } catch (x) { throw e(/KOD:([\\w-]+)/.exec(x.message)?.[1] || x.message); } };
    export const getFirestore = () => ({}), doc = (d, c, id) => c + '/' + id, collection = (d, c) => c, where = (...k) => k, query = (c, ...k) => ({ c, k }), serverTimestamp = () => ({ __sunucu: 1 });
    export async function getDoc(p) { const d = sar(await git('get', p)); return { exists: () => !!d, data: () => d }; }
    export async function getDocs(q) { const l = await git('list', q.c, null, q.k); return { docs: l.map(d => ({ data: () => sar(d) })) }; }
    export async function setDoc(p, v, o) { await git('set', p, o?.merge ? { ...v, __merge: 1 } : v); }
    export async function deleteDoc(p) { await git('delete', p); }`
};
const URL0 = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href, errs = [];
const browser = await chromium.launch();
const bugun = Math.floor(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) / 864e5), prof = (ad, lakap) => ({ ad, lakap, g: 'k', ten: 1, sac: 'uzun', sr: 1, kost: 'pdevre', aks: 'yok', at: 1 });
const gunler = (son, n) => Array.from({ length: n }, (_, i) => son - n + 1 + i);
const kayit = (ad, lakap, o = {}) => ({ xp: 120, done: { '1-1': 6 }, last: bugun - 1, streak: 4, bestStreak: 4, ak: gunler(bugun - 1, 4), hf: [A.haftaNo(bugun), 50], prof: prof(ad, lakap), ...o });
async function kisi(uid, S, init, w = 390) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 844 } });
  await ctx.exposeBinding('__sunucu', (_, uid2, ...a) => istek(uid2, ...a));
  await ctx.route('https://www.gstatic.com/firebasejs/**', r => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: MOCK[/firebase-(\w+)\.js/.exec(r.request().url())[1]] }));
  await ctx.route('https://accounts.google.com/gsi/client', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: "window.google = { accounts: { id: { initialize(o) { window.__gis = o; }, renderButton(el) { const b = document.createElement('button'); b.id = 'gmock'; b.textContent = 'Google'; b.onclick = () => window.__gis.callback({ credential: 'tok' }); el.append(b); } } } };" }));
  await ctx.addInitScript(u => { window.__uid = u; navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__pano = t; } } }); }, uid);
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  p.on('console', m => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|ServiceWorkerRegistration/.test(m.text()) && errs.push(uid + ': ' + m.text())); p.on('pageerror', e => !/ServiceWorkerRegistration/.test(e.message) && errs.push(uid + ': ' + e.message));
  await p.goto(new URL('bos.html', import.meta.url).href);
  await p.evaluate(o => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); }, { 'piril-hos': '1', 'piril-tanit': '1', ...(S && { 'piril-v1': JSON.stringify(S) }) });
  return p;
}
const git = async (p, h = '') => { await p.goto('about:blank'); await p.goto(URL0 + h); await p.waitForSelector('main'); };
const hazir = p => p.evaluate(async () => { while (!cloudUser) await new Promise(r => setTimeout(r, 30)); await cloudPushP; await PirilArkadas.yukle(true); await PirilArkadas.yayinla(); }); // önbellek değil, taze liste
const mesaj = (p, re) => p.waitForFunction(s => new RegExp(s).test(document.querySelector('.ark-ust .ark-msj').textContent), re.source);
const yollar = (...on) => Object.keys(DB).filter(k => on.some(x => k.startsWith(x))).sort();
const olsun = async f => { for (let i = 0; i < 200 && !f(); i++) await new Promise(r => setTimeout(r, 50)); };
const sheet = '.ak-sheet-wrap.is-open';

try {
  /* 3a. Yalnız kullanıcı: hiçbir şey yayımlanmaz; davet edince kod ve özet oluşur */
  const ayse = await kisi('ayse', kayit('Ayşe', 'Volt')); await git(ayse); await hazir(ayse); await ayse.waitForTimeout(200);
  eq(yollar('pub', 'davet', 'dost', 'durt'), [], 'arkadaş ve davet yokken pub yayımlanmaz');
  ok(await ayse.locator('.ark-davet').count() === 1, 'arkadaş yokken ana ekranda tek satır davet');
  await ayse.click('.ark-davet'); ok(await ayse.evaluate(() => location.hash) === '#profil', 'satır Profil › Arkadaşlar’a götürür');
  await ayse.click('[data-ark=davet]'); await mesaj(ayse, /kopyalandı/);
  const pano = await ayse.evaluate(() => window.__pano), kod = A.kodCoz(/#davet=.*$/.exec(pano)[0]);
  eq([!!kod, yollar('davet', 'pub'), Object.keys(DB['davet/' + kod]).sort()], [true, ['davet/' + kod, 'pub/ayse'], ['ad', 't', 'uid']], 'davet oluştu, özet şimdi yayımlandı');
  eq({ ...DB['pub/ayse'], t: 0 }, { ad: 'Ayşe', lakap: 'Volt', seri: 4, gun: bugun - 1, mask: 15, hafta: A.haftaNo(bugun), hx: 50, t: 0 }, 'pub alanları');
  yazim = []; await ayse.evaluate(() => cloudPush()); await ayse.evaluate(() => PirilArkadas.yayinla());
  ok(!yazim.some(y => y[1].startsWith('pub/')) && yazim.some(y => y[1] === 'users/ayse'), 'özet değişmediyse yeniden yazılmaz');
  await ayse.evaluate(k => { location.hash = 'davet=' + k; }, kod); await mesaj(ayse, /senin davetin/);
  ok(await ayse.evaluate(() => location.hash) !== '#davet=' + kod && !await ayse.evaluate(() => sessionStorage.getItem('piril-davet')), 'kendi davetin: açıklama, adres temiz');

  /* 3b. Bağlantıyı yeni kullanıcı açar: kod karakter bitene kadar bekler, kendiliğinden kabul edilmez */
  const mert = await kisi('mert', { ...kayit('', ''), prof: {} }); await git(mert, '#davet=' + kod.toLowerCase()); await mert.waitForSelector('#kname');
  ok(!(await mert.evaluate(() => location.hash)) && await mert.evaluate(() => sessionStorage.getItem('piril-davet')) === kod, 'karakter ekranında kod oturumda bekler');
  await mert.fill('#kname', 'Mert'); await mert.fill('#knick', 'Amper'); await mert.click('[data-k=g][data-v=e]'); await mert.click('#ksave');
  await mert.waitForSelector(sheet);
  ok(/^Ayşe seninle/.test(await mert.textContent(sheet + ' .ak-sheet-title')) && /serisini, haftalık XP/.test(await mert.textContent(sheet)) && !yollar('dost').length, 'davet edenin adı ve paylaşılanlar gösterilir; kabul etmeden dost olunmaz');
  await mert.click('#ak-sh-no'); await mert.locator('.ak-sheet-wrap').waitFor({ state: 'detached' });
  await mert.reload(); await hazir(mert); await mert.waitForTimeout(300);
  ok(!yollar('dost', 'pub/mert').length && !await mert.locator('.ak-sheet-wrap').count(), 'vazgeçince dost yok, özet yok, yenileyince yeniden sorulmaz');
  await mert.click('.ark-davet'); await mert.fill('#arkkod', 'ABC'); await mert.click('.ark-gir button'); await mesaj(mert, /10 harf/);
  await mert.fill('#arkkod', 'ZZZZZ ZZZZZ'); await mert.click('.ark-gir button'); await mesaj(mert, /geçersiz ya da yenilenmiş/);
  await mert.fill('#arkkod', `${kod.slice(0, 5)} ${kod.slice(5)}`.toLowerCase()); await mert.click('.ark-gir button'); await onayla(mert, 'Ayşe seninle arkadaş olmak istiyor'); await mesaj(mert, /artık arkadaşın/); await olsun(() => DB['pub/mert']); await mert.waitForSelector('.ark-gir button:enabled');
  eq([yollar('dost', 'pub'), DB['dost/ayse_mert'].u, DB['dost/ayse_mert'].kod], [['dost/ayse_mert', 'pub/ayse', 'pub/mert'], ['ayse', 'mert'], kod], 'elle kodla kabul: dost belgesi ve iki özet');
  await mert.fill('#arkkod', kod); await mert.click('.ark-gir button'); await mesaj(mert, /zaten arkadaşın/); ok(true, 'zaten arkadaş: açıklama');
  const eskiT = DB['davet/' + kod].t; DB['davet/' + kod].t = { __ts: Date.now() - 31 * 864e5 };
  const cem = await kisi('cem', kayit('Cem', 'Ohm')); await git(cem, '#davet=' + kod); await mesaj(cem, /süresi dolmuş/); ok(!yollar('dost').some(x => /cem/.test(x)), 'süresi dolmuş davet kabul edilmez'); DB['davet/' + kod].t = eskiT;

  /* 3c. Dürtme: seç, gönder, kilitlenir; hata olursa geri alınır; karşı taraf kartı görür */
  await git(ayse); await mesaj(ayse, /Mert artık arkadaşın/); ok(true, 'davet eden yeni arkadaşı öğrenir');
  ok(/Mert/.test(await ayse.textContent('.ark-ana')) && /Bugün yapmadı/.test(await ayse.textContent('.ark-ana')), 'ana ekranda bugün yapmayan arkadaş');
  sunucu.kapali = 'durt/'; await ayse.click('.ark-ana [data-ark=durt]'); await ayse.click('.ak-morph-opt[data-val="0"]'); await mesaj(ayse, /dürtülemedi/);
  ok(await ayse.locator('.ark-ana [data-ark=durt]').count() === 1 && !yollar('durt').length, 'yazılamayınca düğme geri gelir'); sunucu.kapali = '';
  await ayse.locator('.ak-morph-wrap').waitFor({ state: 'detached' });
  await ayse.click('.ark-ana [data-ark=durt]'); ok(await ayse.locator('.ak-morph-opt').count() === 5, 'beş sabit mesaj'); await ayse.click('.ak-morph-opt[data-val="3"]'); await mesaj(ayse, /Mert dürtüldü.*yaklaşık bir saat/);
  eq(DB['durt/ayse_mert'], { f: 'ayse', k: 'mert', gun: A.trGun(sunucu.ms), m: 3, gon: false }, 'durt alanları');
  ok(await ayse.locator('.ark-ana button:disabled').textContent() === 'Dürtüldü', 'gönderince kilitli'); await git(ayse); await hazir(ayse); ok(await ayse.locator('.ark-ana button:disabled').count() === 1, 'yeniden açınca da kilitli');
  await git(mert); await mert.waitForSelector('.ark-gelen'); ok(/Ayşe seni dürttü/.test(await mert.textContent('.ark-gelen')) && (await mert.textContent('.ark-gelen')).includes(A.MESAJ[3]), 'gelen dürtme kartı');
  await mert.click('.ark-gelen [data-ark=durt]'); await mert.click('.ak-morph-opt[data-val="1"]'); await mesaj(mert, /Ayşe dürtüldü/); ok(DB['durt/mert_ayse'].m === 1, 'karşılık verildi');
  await mert.click('.ark-gelen [data-ark=kapat]'); ok(!await mert.locator('.ark-gelen').count(), 'kart kapanır'); await git(mert); await hazir(mert); ok(!await mert.locator('.ark-gelen').count(), 'aynı gün yeniden çıkmaz');
  await mert.evaluate(() => { PirilArkadas.veri().kapat = -1; localStorage.setItem('piril-ark', JSON.stringify({ ...PirilArkadas.veri(), kapat: -1 })); }); DB['durt/ayse_mert'].gun--; await git(mert); await hazir(mert); ok(!await mert.locator('.ark-gelen').count(), 'dünkü dürtme gösterilmez'); DB['durt/ayse_mert'].gun++;
  await git(ayse); await ayse.waitForSelector('.ark-gelen'); await ayse.click('.ark-gelen [data-ark=basla]'); await ayse.waitForSelector('#ak-svp', { state: 'detached' }); ok(/^#(konu|ders)-/.test(await ayse.evaluate(() => location.hash)), 'karttan ders başlar');

  /* 3d. Bugün yapınca özet güncellenir; sıralama, ortak seri, eski hafta ve bitmiş seri */
  await git(mert); await mert.evaluate(() => { addXp(S, 30, dayNum()); save(); return cloudPush(); }); await mert.waitForFunction(() => PirilArkadas.yayinla().then(() => true));
  eq([DB['pub/mert'].gun, DB['pub/mert'].mask, DB['pub/mert'].seri, DB['pub/mert'].hx], [bugun, 31, 5, 80], 'ders sonrası özet güncellendi');
  await git(ayse, '#profil'); await hazir(ayse); let t = await ayse.locator('.ark-s li').allTextContents();
  ok(/^1Mert/.test(t[0]) && /80 XP/.test(t[0]) && /Bugün yaptı/.test(t[0]) && /ortak seri 4 gün/.test(t[0]) && /^2Sen/.test(t[1]) && !await ayse.locator('.ark-s [data-ark=durt]').count(), 'sıralama, ortak seri; bugün yapan dürtülmez');
  Object.assign(DB['pub/mert'], { hafta: A.haftaNo(bugun) - 1, gun: bugun - 3 }); await git(ayse, '#profil'); await hazir(ayse); t = await ayse.locator('.ark-s li').allTextContents();
  ok(/^2Mert/.test(t[1]) && /0 XP/.test(t[1]) && /seri yok/.test(t[1]), 'geçen haftanın XP’si 0, eski seri bitmiş sayılır');

  /* 3e. Saldırgan adlar: HTML çalışmaz, taşmaz (320 px) */
  const kotu = '<img src=x onerror=window.__xss=1>"\'', uzun = 'Wwwwwwwwwwwwwwwwwwww';
  Object.assign(DB['pub/mert'], { ad: kotu, lakap: kotu, seri: '<b>', hx: '<i>' }); Object.assign(DB, { 'dost/ayse_uzun': { u: ['ayse', 'uzun'], kod }, 'pub/uzun': { ad: uzun, lakap: uzun.slice(4), seri: 5000, gun: bugun - 1, mask: 1, hafta: A.haftaNo(bugun), hx: 20000, t: 1 }, 'davet/KKKKKKKKKK': { uid: 'kotu', ad: kotu, t: { __ts: Date.now() } }, 'durt/uzun_ayse': { f: 'uzun', k: 'ayse', gun: A.trGun(Date.now()), m: 0, gon: false } });
  for (const w of [320, 390]) { await ayse.setViewportSize({ width: w, height: 844 }); for (const h of ['', '#profil']) { await git(ayse, h); await hazir(ayse); await ayse.waitForTimeout(150);
    const r = await ayse.evaluate(() => { const p = [...document.querySelectorAll('.ak-swipe-pane')].find(x => Math.abs(x.getBoundingClientRect().left) < 2), kok = [...p.querySelectorAll('.ark-ust,.ark,#ark-sec')];
      return { tas: kok.flatMap(k => [...k.querySelectorAll('*')]).filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + .5; }).length, kucuk: kok.flatMap(k => [...k.querySelectorAll('button,input')]).filter(e => e.getBoundingClientRect().height < 43.5).map(e => e.outerHTML.slice(0, 80)), img: kok.some(k => k.querySelector('img,b img')) }; });
    ok(!r.tas && !r.kucuk.length && !r.img, `${w} px ${h || 'ana'}: taşma yok, düğmeler 44 px, HTML yok ${JSON.stringify(r)}`); } }
  await ayse.evaluate(() => { location.hash = 'davet=KKKKKKKKKK'; }); await ayse.waitForSelector(sheet); ok(!await ayse.locator(sheet + ' img').count() && !await ayse.evaluate(() => window.__xss), 'davet.ad ve pub adları HTML olarak çalışmaz');
  await ayse.evaluate(() => route()); await ayse.waitForTimeout(400); await ayse.waitForSelector(sheet).catch(() => {}); ok(await ayse.locator(sheet).count() === 1, 'ekran yeniden kurulunca davet sorusu kaybolmaz'); await ayse.click(sheet + ' #ak-sh-no');
  for (const k of ['dost/ayse_uzun', 'pub/uzun', 'davet/KKKKKKKKKK', 'durt/uzun_ayse']) delete DB[k];

  /* 3f. Çevrimdışı: son bilinen liste; hesabını silen arkadaş listeyi çökertmez */
  delete DB['pub/mert']; await git(ayse, '#profil'); await hazir(ayse); ok(/Profili görünmüyor/.test(await ayse.textContent('.ark-s')) && await ayse.locator('.ark-s [data-ark=cikar]').count() === 1, 'özeti silinmiş arkadaş: satır ve Çıkar durur');
  DB['pub/mert'] = { ad: 'Mert', lakap: 'Amper', seri: 4, gun: bugun - 1, mask: 15, hafta: A.haftaNo(bugun), hx: 50, t: 1 }; delete DB['durt/ayse_mert']; await git(ayse, '#profil'); await hazir(ayse); await ayse.waitForFunction(() => /Mert/.test(document.querySelector('.ark-s').textContent));
  await ayse.context().setOffline(true); await git(ayse, '#profil'); await ayse.waitForTimeout(200); ok(/Mert/.test(await ayse.textContent('.ark-s')), 'çevrimdışı: son bilinen liste');
  await ayse.click('[data-ark=davet]'); await mesaj(ayse, /İnternet yok/); await ayse.click('.ark-s [data-ark=durt]'); await ayse.click('.ak-morph-opt[data-val="0"]'); await mesaj(ayse, /İnternet yok/); ok(true, 'çevrimdışı eylem açıklama gösterir');
  await ayse.context().setOffline(false);

  /* 3g. Kota: sekme değişimi 60 sn içinde yeniden okumaz */
  await git(ayse); await hazir(ayse); await ayse.evaluate(() => { const g = cloud.fs.getDocs; window.__n = 0; cloud = { ...cloud, fs: { ...cloud.fs, getDocs: q => (window.__n++, g(q)) } }; });
  await ayse.evaluate(() => { akSwipeGo(2); akSwipeGo(0); akSwipeGo(2); }); await ayse.waitForTimeout(200); ok(await ayse.evaluate(() => window.__n) === 0, 'sekmeye girince 60 sn sınırı');

  /* 3h. Çıkarma: onay, dost ve dürtmeler silinir, eski kod ölür, kimse kalmayınca özet de silinir */
  await ayse.click('.ark-s [data-ark=cikar]'); await onayla(ayse, 'Arkadaşını çıkar'); await mesaj(ayse, /Mert listenden çıkarıldı/);
  eq(yollar('dost', 'durt', 'davet', 'pub/ayse'), [], 'çıkarınca dost, dürtmeler, eski kod ve kendi özeti silindi');
  await git(mert, '#davet=' + kod); await mesaj(mert, /geçersiz ya da yenilenmiş/); await hazir(mert); ok(!yollar('dost').length, 'çıkarılan arkadaş eski kodla geri giremez');
  ok(!await mert.locator('.ark-ana').count() && !DB['pub/mert'], 'karşı tarafın listesinden de çıktı, özeti silindi');

  /* 3i. Kod yenileme, sonra hesabı silme: her şey gider, sonradan geri yazılmaz */
  await ayse.click('[data-ark=davet]'); await mesaj(ayse, /kopyalandı/); const k1 = yollar('davet')[0]; await ayse.click('[data-ark=yenile]'); await onayla(ayse, 'Kodu yenile'); await mesaj(ayse, /yenilendi/);
  ok(yollar('davet').length === 1 && yollar('davet')[0] !== k1, 'kod yenilendi, eskisi silindi');
  await git(mert, '#davet=' + yollar('davet')[0].slice(6)); await onayla(mert, 'Ayşe seninle arkadaş olmak istiyor'); await mesaj(mert, /artık arkadaşın/); await mert.evaluate(() => akSwipeGo(0)); await mert.click('.ark-ana [data-ark=durt]'); await mert.click('.ak-morph-opt[data-val="4"]'); await mesaj(mert, /Ayşe dürtüldü/);
  await git(ayse, '#ayarlar'); await hazir(ayse); await ayse.click('#cdel'); await onayla(ayse, 'Hesabı sil'); await ayse.waitForFunction(() => /silindi/.test(document.getElementById('hesap').textContent)); await ayse.evaluate(() => save()); await ayse.waitForTimeout(300);
  eq([yollar('users/ayse', 'pub/ayse', 'davet', 'dost', 'durt'), await ayse.evaluate(() => localStorage.getItem('piril-ark'))], [[], null], 'hesap silinince bütün arkadaş kayıtları ve cihazdaki kopya gitti');
  await ayse.evaluate(() => akSwipeGo(2)); await ayse.click('[data-ark=davet]'); await mesaj(ayse, /Google ile giriş yap/); ok(true, 'hesapsız: giriş açıklaması');
  await git(mert, '#profil'); await hazir(mert); ok(!await mert.locator('.ark-s').count(), 'arkadaşı hesabını sildi: liste sorunsuz');

  /* 3j. Anonim kayıt var olan Google hesabına geçer: anonim arkadaş kayıtları sahipsiz kalmaz */
  await cem.evaluate(() => akSwipeGo(2)); await cem.click('[data-ark=davet]'); await mesaj(cem, /kopyalandı/); await git(mert, '#davet=' + yollar('davet')[0].slice(6)); await onayla(mert, 'Cem seninle arkadaş olmak istiyor'); await mesaj(mert, /artık arkadaşın/);
  await git(cem, '#ayarlar'); await hazir(cem); await cem.click('#cin'); await cem.click('#gmock'); await cem.waitForSelector('#cout'); await mesaj(cem, /yeniden ekle/); await cem.waitForTimeout(200);
  eq([yollar('users/cem', 'pub/cem', 'davet', 'dost'), !!DB['users/google1']], [[], true], 'anonim hesabın davet, dost ve özeti silindi');
  await cem.evaluate(() => localStorage.setItem('piril-ark', '{}')); await cem.click('#cout'); await onayla(cem, 'Çıkış yap'); await cem.waitForSelector('#cin'); ok(await cem.evaluate(() => localStorage.getItem('piril-ark')) === null, 'çıkışta arkadaş kopyası silinir');

  /* 3k. Anonim giriş kapalı, 0 XP, eski kayıt; ayar anahtarları */
  const yeni = await kisi('yeni', { xp: 0, prof: prof('Ece', 'Volt') }, () => { window.__anonOff = true; }); await git(yeni); await yeni.waitForTimeout(200);
  ok(!await yeni.locator('.ark-davet,.ark-ana,.ark-gelen').count(), '0 XP: ana ekranda arkadaş kartı yok');
  await yeni.evaluate(() => { location.hash = 'davet=ABCDEFGHJK'; }); await mesaj(yeni, /Google ile giriş yap/); ok(true, 'anonim giriş kapalı: açıklama');
  await git(yeni, '#ayarlar'); ok(await yeni.locator('#remek').isHidden(), 'hatırlatıcı kapalıyken alt ayarlar gizli'); await secim(yeni, '#rem', '1'); await anahtar(yeni, '#dd', false); await anahtar(yeni, '#gece', false);
  eq(await yeni.evaluate(() => { const s = JSON.parse(localStorage.getItem('piril-v1')); return [s.dd, s.gece, s.setAt2[2] > 0, s.setAt2[3] > 0]; }), [false, false, true, true], 'dd ve gece ayarı zamanıyla kaydedilir');
  eq(await yeni.evaluate(() => { const P = o => parseState(JSON.stringify(o), []); return [P({ xp: 1 }).dk, P({ dk: [['ABCDEFGHJK', 5], ['x', 1], 3] }).dk, mergeState(P({ dk: [['ABCDEFGHJK', 5]] }), P({ dk: [['BBCDEFGHJK', 4], ['ABCDEFGHJK', 5]] })).dk]; }), [[], [['ABCDEFGHJK', 5]], [['BBCDEFGHJK', 4], ['ABCDEFGHJK', 5]]], 'dk: eski kayıt boş, bozuk olan atılır, iki cihaz birleşir');

  /* 3k2. Geçici sorunda davet kaybolmaz; internet gelince kendiliğinden sorulur. Karşı taraf önce çıkardıysa Çıkar takılmaz. */
  DB['pub/can'] = { ...DB['pub/mert'], ad: 'Can' }; DB['davet/LLLLLLLLLL'] = { uid: 'can', ad: 'Can', t: { __ts: Date.now() } }; const bek = p => p.evaluate(() => sessionStorage.getItem('piril-davet'));
  await git(mert); await hazir(mert); sunucu.kapali = 'davet/'; await mert.evaluate(() => { location.hash = 'davet=LLLLLLLLLL'; }); await mesaj(mert, /Davet açılamadı/); ok(await bek(mert) === 'LLLLLLLLLL', 'sunucu yanıt vermezse davet saklanır');
  sunucu.kapali = ''; await mert.context().setOffline(true); await mert.context().setOffline(false); await mert.waitForSelector(sheet); const mt = await mert.textContent(sheet);
  ok(/^Can seninle/.test(await mert.textContent(sheet + ' .ak-sheet-title')) && /ana ekrandan kullanıyorsan.*LLLLL LLLLL/.test(mt), 'bağlantı gelince yeniden sorulur; tarayıcıda kod gösterilir');
  await onayla(mert, 'Can seninle arkadaş olmak istiyor'); await mesaj(mert, /Can artık arkadaşın/); ok(!await bek(mert), 'kabul edilince kod silinir');
  delete DB['dost/can_mert']; await mert.evaluate(() => akSwipeGo(2)); await mert.click('.ark-s [data-ark=cikar][data-id=can]'); await onayla(mert, 'Arkadaşını çıkar'); await mesaj(mert, /Can listenden çıkarıldı/); ok(!await mert.locator('.ark-s [data-id=can]').count(), 'karşı taraf önce çıkardı: listeden düşer'); delete DB['davet/LLLLLLLLLL'];
  ok(/alan herkes 30 gün/.test(await mert.textContent('#ark-sec')), 'davetin herkese açık olduğu yazar');
  eq(await yeni.evaluate(() => { const g = dayNum(), h = haftaNo(g + 1), s = parseState(JSON.stringify({ xp: 9, ak: [g - 1, g + 1, g + 2], hf: [h, 40] }), []); addXp(s, 5, g); return [s.ak.map(d => d - g), s.hf[0] === h, s.hf[1], cloudHata({ code: 'permission-denied' }, 'x'), cloudHata({}, 'x')]; }), [[-1, 0, 1], true, 45, 'Yedek reddedildi. Cihazının tarih ve saatini kontrol et.', 'x'], 'batıya yolculuk: gün ve haftalık XP silinmez; reddedilen yedek interneti suçlamaz');

  /* 3l. Android Chrome: periodicSync olsa da girişliyse push aboneliği yazılır */
  const r = await mert.evaluate(async () => { const g = []; cloud = { ...cloud, fs: { ...cloud.fs, setDoc: async (y, v) => { g.push(v.p); } } }; S.rem = 1; Object.defineProperty(window, 'Notification', { value: { permission: 'granted' }, configurable: true });
    const reg = { periodicSync: { register: async () => {}, getTags: async () => ['hatirlat'] }, pushManager: { getSubscription: async () => ({ toJSON: () => ({ endpoint: 'https://push.example/1' }) }) } };
    Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg) }, configurable: true }); navigator.permissions.query = async () => ({ state: 'granted' });
    const d = await armReminder(false); await new Promise(r => setTimeout(r, 300)); await armReminder(false); await new Promise(r => setTimeout(r, 200)); const ilk = g.filter(Boolean);
    const p = async v => { cloud = { ...cloud, fs: { ...cloud.fs, getDoc: async () => ({ exists: () => true, data: () => ({ s: JSON.stringify(S), t: 0, p: JSON.stringify(v) }) }) } }; g.length = 0; };
    await p({ endpoint: 'https://push.example/iphone' }); pushUid = ''; await pushSessiz(reg); const ezme = g.filter(Boolean);
    await p({ endpoint: 'https://push.example/iphone' }); await pushBirak(); const baska = g.includes('');
    await p({ endpoint: 'https://push.example/1', yerel: 1 }); await pushBirak(); return [d, ilk, ezme, baska, g.includes(''), pushUid]; });
  eq(r, ['tamam', ['{"endpoint":"https://push.example/1","yerel":1}'], [], false, true, ''], 'periodicSync + push: "yerel" abonelik bir kez yazılır, başka cihazınki ezilmez; çıkış yalnız bu cihazınkini siler');
} catch (e) { fail++; console.log('HATA akış durdu:', e.message.split('\n').slice(0, 6).join(' | '), e.stack.split('\n').find(l => /arkadas\.mjs/.test(l))); }
if (EMU) ok(emuN > 100 && !emuFark.length, `emülatör: ${emuN} istekte gerçek kurallar sahte sunucuyla aynı kararı verdi ${emuFark.slice(0, 5).join(' | ')}`);
ok(!errs.length, 'konsol hatası yok ' + errs.slice(0, 4).join(' | '));
await browser.close();
console.log(fail ? `${fail} hata` : 'Hepsi geçti'); process.exit(fail ? 1 : 0);
