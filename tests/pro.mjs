// Akımlı Pro (js/pro.js): satış kapalıyken iz yok; açıkken haftalık ücretsiz görüşme, satın alma, dönüş, çıkış, Android. Sahte Firebase ve ödeme sunucusu.
// Çalıştır: node tests/pro.mjs   (EKRAN=klasör verilirse ekran görüntüsü yazar)
import './_profil.mjs';
import { onayla } from './_ui.mjs';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), API = 'https://odeme.ornek';
const tur = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
let satis = false;
const srv = createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname, ad = p === '/' ? 'index.html' : p.slice(1);
  try {
    let b = await readFile(join(root, ad));
    // Satışı açmak için yapılacak iki değişiklik: adres ve CSP (odeme/KURULUM.md).
    if (ad === 'index.html' && satis) b = String(b).replace(/const ODEME = '[^']*';/, `const ODEME = '${API}';`).replace("connect-src 'self'", `connect-src 'self' ${API}`);
    res.writeHead(200, { 'content-type': tur[extname(ad)] || 'application/octet-stream' }); res.end(b);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const url = `http://localhost:${srv.address().port}/`;
const FB = {
  app: 'export const initializeApp = c => ({ c });',
  auth: `const kisi = u => u && ({ ...u, getIdToken: async () => 'kimlik-' + u.uid }); const st = window.__fb ||= { user: kisi(JSON.parse(localStorage.__u || 'null')), cbs: [] };
    const koy = u => { st.user = kisi(u); localStorage.__u = JSON.stringify(u); st.cbs.forEach(f => f(st.user)); };
    export const getAuth = () => ({ get currentUser() { return st.user; } }); export function onAuthStateChanged(a, f) { st.cbs.push(f); setTimeout(() => f(st.user)); }
    export class GoogleAuthProvider { static credential(t) { return t; } } export async function signInAnonymously() { throw new Error('x'); } export async function linkWithCredential() { throw new Error('x'); }
    export async function signInWithCredential() { koy({ uid: 'u1', email: 'test@ornek.com', isAnonymous: false }); return { user: st.user }; } export async function signOut() { koy(null); }
    export async function deleteUser() { koy(null); } export async function reauthenticateWithPopup() {}`,
  firestore: `const db = () => JSON.parse(localStorage.__db || '{}'); export const getFirestore = () => ({}); export const doc = (d, c, id) => c + '/' + id;
    export const collection = (d, c) => c, where = () => 0, query = c => c, getDocs = async () => ({ docs: [] }), serverTimestamp = () => Date.now();
    export async function getDoc(p) { if (window.__kopuk) throw new Error('x'); const d = db()[p]; return { exists: () => !!d, data: () => d }; }
    export async function setDoc(p, v) { if (p.startsWith('hak/')) throw new Error('kural'); const d = db(); d[p] = v; localStorage.__db = JSON.stringify(d); } export async function deleteDoc(p) { const d = db(); delete d[p]; localStorage.__db = JSON.stringify(d); }`
};
const GIS = `window.google = { accounts: { id: { initialize(o) { window.__gis = o; }, renderButton(el) { const b = document.createElement('button'); b.id = 'gmock'; b.textContent = 'Google'; b.onclick = () => window.__gis.callback({ credential: 'tok' }); el.append(b); } } } };`;
const browser = await chromium.launch(), errs = [];
async function ac(hash = '', { native, tema } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: tema || 'light' });
  const st = { basla: [], yanit: { url: 'https://sandbox-cpp.iyzipay.com/?token=t1' }, durum: 200, gidilen: '' };
  await ctx.route('https://www.gstatic.com/firebasejs/**', r => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: FB[/firebase-(\w+)\.js/.exec(r.request().url())[1]] }));
  await ctx.route('https://accounts.google.com/gsi/client', r => r.fulfill({ contentType: 'text/javascript', body: GIS }));
  await ctx.route(API + '/**', r => {
    const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
    if (q.url().endsWith('/planlar')) return r.fulfill({ json: { planlar: [{ id: 'yil', ad: '1 yıl', gun: 365, kurus: 39990 }, { id: 'ay', ad: '1 ay', gun: 30, kurus: 7990 }] }, headers: h });
    st.basla.push({ kimlik: q.headers().authorization, ...q.postDataJSON() }); return r.fulfill({ status: st.durum, json: st.yanit, headers: h });
  });
  await ctx.route(/iyzipay\.com|kotu\.ornek/, r => { st.gidilen = r.request().url(); r.fulfill({ contentType: 'text/html', body: '<h1>odeme</h1>' }); });
  if (native) await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} }; });
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(url + hash); await page.waitForSelector('h1, h2');
  return [page, st, ctx];
}
const git = async (p, h) => { await p.evaluate(h => nav(h), h); await p.waitForTimeout(150); };
const hak = (p, ms) => p.evaluate(ms => { const d = JSON.parse(localStorage.__db || '{}'); d['hak/u1'] = { bitis: Date.now() + ms, plan: 'yil', t: Date.now() }; localStorage.__db = JSON.stringify(d); }, ms);
const foto = async (p, ad) => process.env.EKRAN && p.screenshot({ path: join(process.env.EKRAN, ad + '.png'), fullPage: true });
const yazi = p => p.evaluate(() => document.body.innerText);
const doldur = async p => { for (const [k, v] of [['ad', 'Ayşe'], ['soyad', 'Yılmaz'], ['tel', '0532 111 22 33'], ['il', 'Ankara'], ['adres', 'Örnek Mah. 1. Sok. No 2']]) await p.fill(`#pro-f [name=${k}]`, v); };

// ---- Satış kapalı ----
{ const [p,, ctx] = await ac('#ayarlar'); await p.waitForSelector('#ydown', { state: 'attached' });
  ok(!/Pro’yu|Akımlı Pro|Satış Koşulları/.test(await yazi(p)), 'kapalı: ayarlarda Pro ve satış koşulu görünmez');
  await git(p, 'pro'); ok(!await p.$('#pro-ek'), 'kapalı: #pro ana ekrana döner');
  for (let i = 0; i < 2; i++) { await git(p, 'mulakat-sim'); await p.click('[data-vtrack="cv"]'); await p.fill('#cvtext', 'STM32 ile BLDC FOC, KiCad Buck'); await p.click('#vcstart'); ok(!!await p.waitForSelector('.duo-ring'), `kapalı: CV görüşmesi sınırsız (${i + 1})`); await p.click('#vccancelring'); }
  // Eski hata: go() diye bir işlev yoktu, seviye seçince ana ekrana dönülmüyordu.
  await git(p, 'seviye'); const once = await p.evaluate(() => Object.keys(S.done).length); await p.click('[data-plvl] >> nth=1'); await p.waitForTimeout(700); ok(await p.evaluate(n => location.hash === '#seviye' && Object.keys(S.done).length === n && /bir daha dokun/.test(document.querySelector('#plmsg').textContent), once), 'ilk dokunuş ders atlatmaz, onay ister'); await p.click('[data-plvl] >> nth=1'); await p.waitForTimeout(1000); ok(await p.evaluate(() => location.hash === '#ana'), 'seviye seçince ana ekrana dönülür');
  await git(p, 'seviye'); await p.click('[data-pgoal] >> nth=0'); while (await p.waitForSelector('[data-popt]:enabled, #plapply').then(e => e.evaluate(x => !!x.dataset.popt))) await p.evaluate(() => document.querySelector('[data-popt]:enabled')?.click()); await p.click('#plapply'); await p.waitForTimeout(200); ok(await p.evaluate(() => location.hash === '#ana'), 'seviye raporundan derslere geçilir');
  await ctx.close(); }

satis = true;
// ---- Ücretsiz kullanım ----
{ const [p,, ctx] = await ac('#mulakat-sim'); await p.waitForSelector('#vcstart');
  ok(/ücretsiz görüşmen hazır/.test(await yazi(p)), 'açık: haftalık ücretsiz görüşme duyurulur');
  await p.click('#vcstart'); await p.waitForSelector('.duo-ring'); await p.click('#vccancelring');
  ok(/Pazartesi yenisi açılır/.test(await yazi(p)) && /Pro’yu incele/.test(await p.textContent('#vcstart')), 'açık: ikinci görüşme Pro ister'); await foto(p, 'mulakat-sinir');
  await p.click('#vcstart'); await p.waitForSelector('#pro-g'); ok(true, 'düğme Pro ekranını açar, girişsize Google düğmesi gösterilir');
  await p.evaluate(() => localStorage.setItem('piril-mulakat', '1')); await git(p, 'mulakat-sim'); ok(/hazır/.test(await yazi(p)), 'yeni hafta: hak yenilenir');
  await p.click('[data-vtrack="cv"]'); ok(/Pro üyeliğinde/.test(await yazi(p)), 'CV görüşmesi Pro ister'); await ctx.close(); }

// ---- Satın alma ----
{ const [p, st, ctx] = await ac('#pro'); await p.click('#gmock'); await p.waitForSelector('#pro-f');
  ok(/399,90 TL/.test(await yazi(p)) && /79,90 TL/.test(await yazi(p)), 'fiyatlar sunucudan gelir'); await foto(p, 'pro-form');
  await p.click('#pro-ode'); ok(/Adını/.test(await p.textContent('#pro-err')), 'boş form gönderilmez');
  await doldur(p); await p.click('#pro-ode'); ok(/sözleşmeyi onayla/.test(await p.textContent('#pro-err')) && !st.basla.length, 'onay kutusu işaretsizken gönderilmez');
  await p.check('[name=onay]');
  st.durum = 400; st.yanit = { hata: 'tel' }; await p.click('#pro-ode'); await p.waitForFunction(() => /Telefonu/.test(document.querySelector('#pro-err').textContent)); ok(await p.inputValue('[name=ad]') === 'Ayşe' && await p.isEnabled('#pro-ode'), 'sunucu hatası açıklanır, form korunur');
  st.durum = 200;
  for (const kotu of ['https://kotu.ornek/', 'javascript:alert(1)', 'https://iyzipay.com.kotu.ornek/', 'http://x.iyzipay.com/']) { st.yanit = { url: kotu }; await p.click('#pro-ode'); await p.waitForFunction(() => document.querySelector('#pro-err')?.textContent && !document.querySelector('#pro-ode').disabled); }
  ok(st.gidilen === '', 'SALDIRI: iyzico dışındaki ödeme adresine gidilmez');
  st.yanit = { url: 'https://sandbox-cpp.iyzipay.com/?token=t1' }; await p.click('#pro-ode'); await p.waitForURL(/iyzipay/); const g = st.basla.at(-1);
  ok(g.kimlik === 'Bearer kimlik-u1' && g.plan === 'yil' && g.onay === true && !('kurus' in g), 'ödeme isteği kimlikle gider, fiyat yollamaz');
  // Dönüş: hak birkaç saniye sonra yazılır.
  await p.goto(url + '#pro-hata'); await p.waitForSelector('#pro-f'); ok(/para çekilmedi/.test(await yazi(p)), 'dönüş hata: açıklanır, form yeniden sunulur');
  await p.goto(url + 'bos'); await p.goto(url + '#pro-tamam'); await p.waitForFunction(() => /kontrol ediliyor/.test(document.body.innerText)); await hak(p, 365 * 864e5 );
  await p.waitForFunction(() => /üyeliğin açıldı/.test(document.body.innerText), null, { timeout: 15e3 }); ok(/Üyeliğin açık/.test(await yazi(p)), 'dönüş tamam: üyelik açılınca söylenir'); await foto(p, 'pro-acik');
  await git(p, 'mulakat-sim'); await p.click('[data-vtrack="cv"]'); ok(!await p.$('#pronot') && /Görüntülü Ara/.test(await p.textContent('#vcstart')), 'Pro: CV görüşmesi açık');
  await p.evaluate(() => { window.__kopuk = true; }); await p.evaluate(() => PirilPro.yenile()); ok(await p.evaluate(() => PirilPro.aktif()), 'çevrimdışı: üyelik cihazdaki kopyayla sürer');
  await p.evaluate(() => { window.__kopuk = false; }); await hak(p, -1000); await p.evaluate(() => PirilPro.yenile()); ok(!await p.evaluate(() => PirilPro.aktif()), 'süre dolunca ya da iade edilince kapanır');
  await hak(p, 864e5); await p.evaluate(() => PirilPro.yenile()); await git(p, 'ayarlar'); await p.click('#cout'); await onayla(p, 'Çıkış yap'); await p.waitForSelector('#cin'); ok(await p.evaluate(() => !PirilPro.aktif() && localStorage.getItem('piril-pro') === null), 'çıkışta üyelik cihazdan silinir'); await ctx.close(); }

// ---- Android: satış yok ----
{ const [p,, ctx] = await ac('#pro', { native: true, tema: 'dark' }); await p.waitForFunction(() => document.querySelector('#pro-ek')?.textContent); const t = await yazi(p);
  ok(!await p.$('#pro-f, #pro-g') && !/TL|satın|öde|web/i.test(await p.textContent('#pro-ek')), 'Android: satın alma ve dışarı yönlendirme yok'); await foto(p, 'pro-android'); await ctx.close(); }

// ---- Koşullar sayfası ----
{ const [p,, ctx] = await ac('kosullar.html'); ok(/Ön bilgilendirme/.test(await yazi(p)) && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'koşullar sayfası açılır, yatay taşma yok'); await foto(p, 'kosullar'); await ctx.close(); }

ok(!errs.length, 'sayfa hatası yok ' + errs.join(' | '));
await browser.close(); srv.close();
console.log(fail ? `\n${fail} HATA` : '\nHepsi geçti'); process.exit(fail ? 1 : 0);
