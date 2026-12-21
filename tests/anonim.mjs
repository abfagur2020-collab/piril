// Anonim kayıt: Google'a girmeyen kullanıcının adı, lakabı, XP'si ve ilerlemesi de Firebase'e yazılır; Google ile girince
// aynı hesap bağlanır; çıkış/silme sonrası yeniden açılmaz; eski kurallarda ad/lakapsız yedeklenir. Sahte Firebase ile.
// Çalıştır: node tests/anonim.mjs  (_profil.mjs düzeneği kullanılmaz: karakter akışı gerçek)
import { onayla } from './_ui.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const src = fileURLToPath(new URL('../index.html', import.meta.url)), url = pathToFileURL(src).href;
const rules = fs.readFileSync(fileURLToPath(new URL('../firestore.rules', import.meta.url)), 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };

const MOCK = {
  app: `export const initializeApp = c => ({ c });`,
  auth: `const st = window.__fb ||= { user: JSON.parse(localStorage.__fbuser || 'null'), cbs: [] };
    const keep = () => localStorage.__fbuser = JSON.stringify(st.user), fire = () => { keep(); st.cbs.forEach(cb => cb(st.user)); };
    const err = c => { const e = new Error(c); e.code = c; return e; };
    export const getAuth = () => ({ get currentUser() { return st.user; } });
    export function onAuthStateChanged(a, cb) { st.cbs.push(cb); setTimeout(() => cb(st.user)); }
    export class GoogleAuthProvider { static credential(t) { return t; } }
    export async function signInAnonymously() { if (window.__anonOff) throw err('auth/admin-restricted-operation');
      const n = +(localStorage.__anonN || 0) + 1; localStorage.__anonN = n; st.user = { uid: 'anon' + n, isAnonymous: true }; fire(); return { user: st.user }; }
    export async function linkWithCredential(u, c) { if (c !== 'tok') throw err('auth/invalid-credential'); if (window.__inUse) throw err('auth/credential-already-in-use');
      st.user = { ...u, isAnonymous: false, email: 'test@ornek.com' }; keep(); return { user: st.user }; } // gerçek Firebase'de bağlama durum olayı tetiklemez
    export async function signInWithCredential(a, c) { if (c !== 'tok') throw err('auth/invalid-credential'); st.user = { uid: 'g1', isAnonymous: false, email: 'test@ornek.com' }; fire(); return { user: st.user }; }
    export async function signOut() { st.user = null; fire(); }
    export async function deleteUser(u) { (window.__del ||= []).push(u.uid); st.user = null; fire(); }
    export async function reauthenticateWithPopup() {}`,
  // Kurallar (firestore.rules) taklit edilir: bilinmeyen alan ya da uzun ad/lakap reddedilir; __oldRules: ad/lakap eski kurallarda yok.
  firestore: `const db = () => JSON.parse(localStorage.__fbdb || '{}'), put = d => localStorage.__fbdb = JSON.stringify(d);
    const deny = () => { const e = new Error('permission-denied'); e.code = 'permission-denied'; return e; };
    export const getFirestore = () => ({}); export const doc = (d, c, id) => c + '/' + id;
    export const collection = (d, c) => c, where = () => 0, query = c => c, getDocs = async () => ({ docs: [] }), serverTimestamp = () => Date.now(); // arkadaşlar: tests/arkadas.mjs
    export async function getDoc(p) { const d = db()[p]; return { exists: () => !!d, data: () => d }; }
    export async function setDoc(p, v, o) {
      const ok = window.__oldRules ? ['s', 't', 'xp', 'p', 'ps'] : ['s', 't', 'xp', 'ad', 'lakap', 'p', 'ps'];
      if (Object.keys(v).some(k => !ok.includes(k)) || ('ad' in v && (typeof v.ad !== 'string' || [...v.ad].length > 20)) || ('lakap' in v && (typeof v.lakap !== 'string' || [...v.lakap].length > 16))) throw deny();
      const d = db(); d[p] = o?.merge ? { ...d[p], ...v } : v; put(d); window.__writes = (window.__writes || 0) + 1; }
    export async function deleteDoc(p) { const d = db(); delete d[p]; put(d); }`
};
const GIS = `window.google = { accounts: { id: { initialize(o) { window.__gis = o; },
  renderButton(el) { const b = document.createElement('button'); b.id = 'gmock'; b.textContent = 'Google'; b.onclick = () => window.__gis.callback({ credential: 'tok' }); el.append(b); } } } };`;

const browser = await chromium.launch(), errs = [];
// seed: test verisi uygulama açılmadan boş sayfadan bir kez yazılır (başlangıç betiğinde localStorage'a dokunulmaz, bkz. profil.mjs).
async function open(init, seed = BASE) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const req = { fb: 0 };
  await ctx.route('https://www.gstatic.com/firebasejs/**', r => { req.fb++; r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: MOCK[/firebase-(\w+)\.js/.exec(r.request().url())[1]] }); });
  await ctx.route('https://accounts.google.com/gsi/client', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: GIS }));
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('console', m => m.type() === 'error' && errs.push(m.text())); page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  if (seed) { await page.goto(new URL('bos.html', import.meta.url).href); await page.evaluate(o => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); }, seed); }
  return [page, req, ctx];
}
const docs = p => p.evaluate(() => JSON.parse(localStorage.__fbdb || '{}'));
const user = p => p.evaluate(() => JSON.parse(localStorage.__fbuser || 'null'));
const meta = p => p.evaluate(() => JSON.parse(localStorage.getItem('piril-bulut') || '{}'));
const BASE = { 'piril-hos': '1', 'piril-tanit': '1' };
const makeChar = async (p, ad = 'Ayşe', lakap = 'Kondansatör') => { await p.fill('#kname', ad); await p.fill('#knick', lakap); await p.click('[data-k=g][data-v=k]'); await p.click('#ksave'); };

try {
  // 1. Karakter yokken Firebase'e hiç gidilmez; bilgilendirme görünür. Karakter kaydedilince anonim hesap ve belge oluşur.
  {
    const [p, req, ctx] = await open();
    await p.goto(url); await p.waitForSelector('#kname'); await p.waitForTimeout(300);
    ok(req.fb === 0 && !(await user(p)), 'karakter yokken Firebase yüklenmez, hesap açılmaz');
    ok(/adın, lakabın, XP’n ve ilerlemen buluta/.test(await p.textContent('#kvbilgi')) && /Ayarlar › Hesap/.test(await p.textContent('#kvbilgi')), 'karakter ekranında veri bilgilendirmesi');
    await makeChar(p);
    await p.waitForFunction(() => JSON.parse(localStorage.__fbdb || '{}')['users/anon1']);
    let d = (await docs(p))['users/anon1'];
    ok(d.ad === 'Ayşe' && d.lakap === 'Kondansatör' && d.xp === 0 && typeof d.s === 'string' && JSON.parse(d.s).prof.ad === 'Ayşe' && Number.isInteger(d.t), 'belgede ad, lakap, XP ve ilerleme: ' + JSON.stringify({ ad: d.ad, lakap: d.lakap, xp: d.xp }));
    ok((await user(p)).isAnonymous && (await meta(p)).g === false, 'anonim hesap; meta Google değil');
    ok(Object.keys(await docs(p)).length === 1, 'tek belge');

    // 2. Soru çözünce XP ve ilerleme buluta gider
    const w0 = await p.evaluate(() => window.__writes || 0);
    await p.evaluate(() => location.hash = 'ders-1-1'); await p.waitForFunction(() => C && C.q);
    const q = await p.evaluate(() => ({ t: C.q.t, a: C.q.a, n: C.q.o?.length || 0 }));
    if (q.t === 'mc') await p.click(`.opt[data-i="${q.a}"]`);
    else if (q.t === 'sira') { for (let i = 0; i < q.n; i++) await p.click(`.opt[data-i="${i}"]`); }
    else await p.fill('#n', String(q.a).replace('.', ','));
    await p.click('#ok');
    await p.waitForFunction(w => window.__writes > w, w0, { timeout: 8000 });
    d = (await docs(p))['users/anon1'];
    ok(d.xp > 0 && d.xp === await p.evaluate(() => S.xp) && JSON.parse(d.s).xp === d.xp, `cevaptan sonra XP buluta yazıldı (${d.xp})`);

    // 3. Lakap değişince bulut güncellenir
    await p.goto(url + '#karakter'); await p.waitForSelector('#knick'); await p.fill('#knick', 'Ohm Ustası'); await p.click('#ksave'); await p.waitForSelector('.kme');
    await p.waitForFunction(() => JSON.parse(localStorage.__fbdb)['users/anon1'].lakap === 'Ohm Ustası', null, { timeout: 8000 });
    ok(true, 'lakap değişikliği buluta gitti');

    // 4. Yeniden açılış: aynı anonim hesap, yeni hesap açılmaz
    await p.reload(); await p.waitForSelector('main'); await p.waitForTimeout(500);
    ok((await user(p)).uid === 'anon1' && Object.keys(await docs(p)).length === 1, 'yeniden açılınca aynı hesap (anon1)');

    // 5. Ayarlar: anonimken Google düğmesi, bilgi ve kaydı silme düğmesi
    await p.goto(url + '#ayarlar'); await p.waitForSelector('#anonbilgi');
    ok(/Google ile giriş yap/.test(await p.textContent('#hesap')) && await p.locator('#cdel').count() === 1 && await p.locator('#cout').count() === 0, 'anonim: Google ile giriş + buluttaki kaydı sil, çıkış yok');

    // 6. Google ile giriş: aynı uid Google'a bağlanır, belge yerinde
    await p.click('#cin'); await p.waitForSelector('#gmock'); await p.click('#gmock');
    await p.waitForSelector('#cout');
    ok((await user(p)).uid === 'anon1' && !(await user(p)).isAnonymous && /test@ornek\.com/.test(await p.textContent('#hesap')), 'Google bağlandı: aynı uid, e-posta görünür');
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('piril-bulut') || '{}').g === true, null, { timeout: 8000 });
    ok(Object.keys(await docs(p)).join() === 'users/anon1', 'ilerleme bölünmedi, tek belge');

    // 7. Çıkış: anonim hesap yeniden açılmaz
    await p.click('#cout'); await onayla(p, 'Çıkış yap'); await p.waitForSelector('#cin');
    await p.reload(); await p.waitForSelector('main'); await p.waitForTimeout(500);
    ok(!(await user(p)) && (await meta(p)).cikis === 1 && await p.evaluate(() => localStorage.__anonN) === '1', 'çıkıştan sonra anonim hesap açılmaz');
    await ctx.close();
  }

  // 8. Google hesabı daha önce kullanılmış: anonim kayıt silinir, Google hesabına girilir, ilerlemeler birleşir
  {
    const [p, , ctx] = await open(null, { ...BASE, __fbdb: JSON.stringify({ 'users/g1': { s: JSON.stringify({ xp: 500, done: { '1-1': 6 } }), t: Date.now() + 1e6, xp: 500 } }) });
    await p.goto(url); await p.waitForSelector('#kname'); await makeChar(p, 'Mert', 'Volt');
    await p.waitForFunction(() => JSON.parse(localStorage.__fbdb)['users/anon1']);
    await p.evaluate(() => window.__inUse = true);
    await p.goto(url + '#ayarlar'); await p.waitForSelector('#cin'); await p.click('#cin'); await p.waitForSelector('#gmock'); await p.click('#gmock');
    await p.waitForSelector('#cout'); await p.waitForFunction(() => S.xp === 500, null, { timeout: 8000 });
    const d = await docs(p);
    ok(!d['users/anon1'] && d['users/g1'] && (await p.evaluate(() => window.__del)).join() === 'anon1', 'anonim belge ve hesap silindi, Google hesabına geçildi');
    await p.waitForFunction(() => JSON.parse(localStorage.__fbdb)['users/g1'].ad === 'Mert', null, { timeout: 8000 });
    ok((await docs(p))['users/g1'].lakap === 'Volt' && await p.evaluate(() => S.prof.ad) === 'Mert', 'Google belgesine bu cihazın karakteri yazıldı, XP birleşti (500)');
    await ctx.close();
  }

  // 9. Anonim kullanıcı kaydını siler: belge ve hesap gider, yeniden açılmaz; cihazdaki ilerleme kalır
  {
    const [p, , ctx] = await open();
    await p.goto(url); await p.waitForSelector('#kname'); await makeChar(p);
    await p.waitForFunction(() => JSON.parse(localStorage.__fbdb || '{}')['users/anon1']);
    await p.goto(url + '#ayarlar'); await p.waitForSelector('#cdel'); await p.click('#cdel'); await onayla(p, 'Hesabı sil');
    await p.waitForFunction(() => /kaydın silindi/.test(document.getElementById('hesap').textContent));
    await p.reload(); await p.waitForSelector('main'); await p.waitForTimeout(500);
    ok(!Object.keys(await docs(p)).length && !(await user(p)) && await p.evaluate(() => localStorage.__anonN) === '1' && await p.evaluate(() => S.prof.ad) === 'Ayşe', 'silindi, yeniden açılmadı, karakter cihazda duruyor');
    await ctx.close();
  }

  // 10. Sunucu kuralları henüz eski: yedek ad/lakapsız yapılır (uygulama bozulmaz)
  {
    const [p, , ctx] = await open(() => { window.__oldRules = true; });
    await p.goto(url); await p.waitForSelector('#kname'); await makeChar(p);
    await p.waitForFunction(() => JSON.parse(localStorage.__fbdb || '{}')['users/anon1'], null, { timeout: 8000 });
    const d = (await docs(p))['users/anon1'];
    ok(!('ad' in d) && typeof d.s === 'string' && d.xp === 0, 'eski kurallarda ad/lakapsız yedek');
    await ctx.close();
  }

  // 11. Konsolda Anonymous kapalı: sessizce geçer, uygulama çalışır, hata yok
  {
    const [p, , ctx] = await open(() => { window.__anonOff = true; });
    await p.goto(url); await p.waitForSelector('#kname'); await makeChar(p); await p.waitForSelector('.pcb'); await p.waitForTimeout(500);
    ok(!(await user(p)) && !Object.keys(await docs(p)).length && await p.evaluate(() => S.prof.ad) === 'Ayşe', 'Anonymous kapalı: hesap yok, uygulama çalışıyor');
    await ctx.close();
  }

  // 12. İnternet yokken karakter kaydedilir; internet gelince anonim kayıt yapılır
  {
    const [p, , ctx] = await open();
    await p.goto(url); await p.waitForSelector('#kname');
    await ctx.setOffline(true); await makeChar(p); await p.waitForSelector('.pcb'); await p.waitForTimeout(300);
    ok(!(await user(p)), 'çevrimdışı: kayıt bekler');
    await ctx.setOffline(false);
    await p.waitForFunction(() => JSON.parse(localStorage.__fbdb || '{}')['users/anon1']?.ad === 'Ayşe', null, { timeout: 8000 });
    ok(true, 'internet gelince anonim kayıt yapıldı');
    await ctx.close();
  }

  // 13. Hoş geldin: yalnız Google ile girilmiş cihaz "hesabı var" sayılır
  {
    const [p, , ctx] = await open(null, { 'piril-bulut': JSON.stringify({ uid: 'anon9', t: 1, g: false }) });
    await p.goto(url); await p.waitForSelector('main');
    ok(await p.evaluate(() => needHos()), 'anonim meta hoş geldini atlatmaz');
    await p.evaluate(() => localStorage.setItem('piril-bulut', JSON.stringify({ uid: 'u1', t: 1 })));
    ok(!(await p.evaluate(() => needHos())), 'eski (Google) meta hoş geldini atlatır');
    await ctx.close();
  }

  // 14. Kural dosyası uygulamanın yazdığı alanlarla ve sınırlarla uyumlu
  ok(/hasOnly\(\['s', 't', 'xp', 'ad', 'lakap', 'p', 'ps', 'pn'\]\)/.test(rules) && /metin\(yeni\(\)\.ad, 20\)/.test(rules) && /metin\(yeni\(\)\.lakap, 16\)/.test(rules), 'firestore.rules: ad (≤20) ve lakap (≤16) alanları izinli');
} catch (e) { fail++; console.log('BAŞARISIZ:', e.message); }
ok(!errs.length, 'konsol hatası yok' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fail ? `${fail} hata` : 'Hepsi geçti'); process.exit(fail ? 1 : 0);
