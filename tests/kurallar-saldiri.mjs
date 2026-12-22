// Firestore kurallarına saldırı denemesi: her saldırının yanında aynı işin izinli hâli de denenir (red doğru nedenle mi?).
// Yalnız yerel emülatöre konuşur, canlı projeye dokunmaz. Bağımlılık yok (düz REST, imzasız belirteç).
// Çalıştır (Java gerekir):
//   curl -o /tmp/fs.jar https://storage.googleapis.com/firebase-preview-drop/emulator/cloud-firestore-emulator-v1.19.8.jar
//   java -jar /tmp/fs.jar --host 127.0.0.1 --port 8181 &
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8181 node tests/kurallar-saldiri.mjs
// KURAL=dosya ile başka bir kural dosyası denenir (ör. eski sürüm).
import fs from 'node:fs';
const H = process.env.FIRESTORE_EMULATOR_HOST;
if (!H) {
  console.log('ATLANDI: FIRESTORE_EMULATOR_HOST yok, kurallar DENENMEDİ. Çalıştırma komutu bu dosyanın başında.');
  process.exit(0);
}
if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(H)) { console.log('HATA yalnız yerel emülatör: ' + H); process.exit(1); }
let fail = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };
const P = 'demo-akimli', DB = `projects/${P}/databases/(default)/documents`, U = `http://${H}/v1/${DB}`, SUNUCU = 'owner';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const kim = uid => `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: uid, user_id: uid, aud: P, iss: 'https://securetoken.google.com/' + P, iat: 1, exp: 4e9, firebase: { sign_in_provider: 'anonymous' } })}.`;
const val = v => v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'string' ? { stringValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : v instanceof Date ? { timestampValue: v.toISOString() } : Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : { mapValue: { fields: alan(v) } };
const alan = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
// Dönüş: HTTP durumu (200 izin, 403 red). uid null = girişsiz, SUNUCU = kuralları aşan yönetici.
async function istek(uid, method, url, body) {
  const headers = { 'content-type': 'application/json' };
  if (uid) headers.authorization = 'Bearer ' + (uid === SUNUCU ? uid : kim(uid));
  const r = await fetch(url, { method, headers, body: body && JSON.stringify(body) }), t = await r.text();
  if (![200, 403, 404].includes(r.status)) console.log('  beklenmeyen yanıt', r.status, t.slice(0, 300));
  return r.status;
}
const oku = (uid, yol) => istek(uid, 'GET', `${U}/${yol}`);
const liste = (uid, kol) => istek(uid, 'GET', `${U}/${kol}`);
const sil = (uid, yol) => istek(uid, 'POST', `${U}:commit`, { writes: [{ delete: `${DB}/${yol}` }] });
// o.t === ZAMAN ise sunucu saati (serverTimestamp). merge: yalnız verilen alanlar.
const ZAMAN = Symbol('serverTimestamp');
function yaz(uid, yol, o, merge) {
  const f = Object.fromEntries(Object.entries(o).filter(e => e[1] !== ZAMAN)), w = { update: { name: `${DB}/${yol}`, fields: alan(f) } };
  if (merge) w.updateMask = { fieldPaths: Object.keys(f) };
  const z = Object.keys(o).filter(k => o[k] === ZAMAN);
  if (z.length) w.updateTransforms = z.map(k => ({ fieldPath: k, setToServerValue: 'REQUEST_TIME' }));
  return istek(uid, 'POST', `${U}:commit`, { writes: [w] });
}
const sorgu = (uid, kol, alanAdi, op, v) => istek(uid, 'POST', `${U}:runQuery`, { structuredQuery: { from: [{ collectionId: kol }], where: { fieldFilter: { field: { fieldPath: alanAdi }, op, value: val(v) } } } });
const izin = async (p, m) => { const s = await p; ok(s === 200, `izin    ${m}${s === 200 ? '' : ' → ' + s}`); };
const red = async (p, m) => { const s = await p; ok(s === 403, `SALDIRI ${m}${s === 403 ? '' : ' → ' + s + ' (reddedilmeliydi)'}`); };

await fetch(`http://${H}/emulator/v1/${DB}`, { method: 'DELETE' });
const kural = fs.readFileSync(process.env.KURAL || new URL('../firestore.rules', import.meta.url), 'utf8');
const yukle = await fetch(`http://${H}/emulator/v1/projects/${P}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: kural }] } }) });
const yanit = await yukle.text(); ok(yukle.ok && !/ERROR|WARNING/.test(yanit), 'kurallar derlendi, uyarı yok ' + (yukle.ok ? '' : yanit));

const [A, B, C, X] = ['aaaAyse1', 'bbbBora2', 'cccCan3', 'xxxKotu9'], cift = (a, b) => a < b ? a + '_' + b : b + '_' + a;
const now = Date.now(), gun = Math.floor((now + 10800000) / 86400000), gunMs = 864e5;

// ---- users ----
const kayit = { s: '{"xp":5}', t: now, xp: 5, ad: 'Ayşe', lakap: 'Volt' };
await izin(yaz(A, `users/${A}`, kayit, true), 'users: ilk kayıt (merge)');
await izin(yaz(A, `users/${A}`, { p: '{"endpoint":"https://fcm.googleapis.com/x"}' }, true), 'users: yalnız p (merge)');
await izin(yaz(A, `users/${A}`, { s: '{}', t: now, xp: 6 }, true), 'users: ad/lakapsız yedek (merge)');
await izin(yaz(A, `users/${A}`, kayit), 'users: ps yokken bütün belgeyi yazma');
await izin(oku(A, `users/${A}`), 'users: kendi belgesini okuma');
await red(oku(X, `users/${A}`), 'users: başkasının belgesini okuma');
await red(oku(null, `users/${A}`), 'users: girişsiz okuma');
await red(liste(A, 'users'), 'users: bütün kullanıcıları listeleme');
await red(yaz(X, `users/${A}`, kayit, true), 'users: başkasının belgesine yazma');
await red(sil(X, `users/${A}`), 'users: başkasının belgesini silme');
for (const [k, v] of [['ps', 99999], ['pn', [gun, 0, 0]], ['ps', null]]) {
  await red(yaz(X, `users/${X}`, { ...kayit, [k]: v }), `users: ilk kayıtta ${k}=${JSON.stringify(v)} uydurma`);
  await red(yaz(A, `users/${A}`, { [k]: v }, true), `users: var olan belgeye ${k}=${JSON.stringify(v)} ekleme (merge)`);
}
await izin(yaz(X, `users/${X}`, kayit), 'users: aynı ilk kayıt ps olmadan');
await yaz(SUNUCU, `users/${A}`, { ps: gun }, true);
await yaz(SUNUCU, `sunucu/${A}`, { gun, durt: 3, gece: 1 });
await izin(yaz(A, `users/${A}`, { ...kayit, xp: 7 }, true), 'users: sunucu ps yazdıktan sonra yedek (merge)');
await izin(yaz(A, `users/${A}`, { p: '' }, true), 'users: sunucu ps yazdıktan sonra p (merge)');
await red(yaz(A, `users/${A}`, kayit), 'users: bütün belgeyi yazıp ps düşürme');
await red(yaz(A, `users/${A}`, { ps: 0 }, true), 'users: ps değiştirme (merge)');
await izin(yaz(A, `users/${A}`, { ...kayit, ps: gun }), 'users: ps aynı kalan tam yazma');
await red(oku(A, `sunucu/${A}`), 'sunucu: kendi bildirim sayacını okuma');
await red(yaz(A, `sunucu/${A}`, { gun, durt: 0, gece: 0 }), 'sunucu: kendi sayacını sıfırlama');
await red(yaz(X, `sunucu/${A}`, { gun, durt: 99, gece: 1 }), 'sunucu: başkasının bildirimini susturma');
await red(sil(A, `sunucu/${A}`), 'sunucu: sayacı silme');
for (const [k, v] of [['xp', -1], ['xp', 'çok'], ['t', now + 30 * gunMs], ['t', -5], ['t', 'x'], ['s', 5], ['s', 'x'.repeat(200000)], ['p', 'x'.repeat(4000)], ['p', { a: 1 }], ['ad', 'x'.repeat(21)], ['lakap', 'x'.repeat(17)], ['yetki', 'admin']])
  await red(yaz(A, `users/${A}`, { [k]: v }, true), `users: geçersiz ${k}=${JSON.stringify(v).slice(0, 20)}`);
await izin(yaz(A, `users/${A}`, { t: now + 3600e3 }, true), 'users: saati 1 saat ileri cihaz');

// ---- davet ----
const KOD = 'ABCDEFGH23', KODB = 'BBBBBBBB22', ESKI = 'ZZZZZZZZ99', davet = u => ({ uid: u, ad: 'Ayşe', t: ZAMAN });
await izin(yaz(A, `davet/${KOD}`, davet(A)), 'davet: kendi kodunu oluşturma');
await izin(yaz(B, `davet/${KODB}`, davet(B)), 'davet: ikinci kişinin kodu');
await izin(oku(X, `davet/${KOD}`), 'davet: girişli kişi kodu bilerek okur');
await red(oku(null, `davet/${KOD}`), 'davet: girişsiz okuma');
await red(liste(X, 'davet'), 'davet: kodları listeleme');
await red(sorgu(X, 'davet', 'uid', 'EQUAL', A), 'davet: kişiye göre kod arama');
await red(yaz(X, 'davet/XXXXXXXX22', davet(A)), 'davet: başkası adına kod');
await red(yaz(X, `davet/${KOD}`, davet(X)), 'davet: var olan kodu ele geçirme');
await red(yaz(A, `davet/${KOD}`, davet(A)), 'davet: kodun süresini tazeleme');
await red(yaz(X, 'davet/XXXXXXXX22', { ...davet(X), t: new Date(now + 300 * gunMs) }), 'davet: ileri tarihli kod');
await red(yaz(X, 'davet/XXXXXXXX22', { ...davet(X), not: 'x' }), 'davet: fazladan alan');
await red(yaz(X, 'davet/XXXXXXXX22', { ...davet(X), ad: 'x'.repeat(21) }), 'davet: uzun ad');
for (const k of ['kisa', 'ABCDEFGH01', 'abcdefgh23', 'ABCDEFGH234']) await red(yaz(X, `davet/${k}`, davet(X)), `davet: geçersiz kod ${k}`);
await izin(yaz(X, 'davet/XXXXXXXX22', davet(X)), 'davet: aynı kod kurala uygun hâliyle');
await red(sil(X, `davet/${KOD}`), 'davet: başkasının kodunu silme');

// ---- dost ----
const dost = (a, b, kod) => ({ u: [a, b].sort(), kod, t: ZAMAN }), AB = `dost/${cift(A, B)}`;
await yaz(SUNUCU, `davet/${ESKI}`, { uid: A, ad: 'Ayşe', t: new Date(now - 31 * gunMs) });
await yaz(SUNUCU, 'davet/YYYYYYYY99', { uid: A, ad: 'Ayşe', t: new Date(now - 29 * gunMs) });
await red(yaz(B, AB, dost(A, B, 'QQQQQQQQ22')), 'dost: olmayan kod');
await red(yaz(B, AB, dost(A, B, ESKI)), 'dost: 31 günlük kod');
await red(yaz(B, AB, dost(A, B, KODB)), 'dost: kendi koduyla karşıyı ekleme');
await red(yaz(X, AB, dost(A, B, KOD)), 'dost: iki kişiyi üçüncü kişi arkadaş yapar');
await red(yaz(X, `dost/${cift(B, X)}`, dost(B, X, KOD)), 'dost: A\'nın koduyla B\'ye arkadaş olma');
await red(yaz(X, `dost/${cift(A, X)}`, { ...dost(A, X, KOD), u: [A, B, X] }), 'dost: üç kişilik kayıt');
await red(yaz(B, AB, { ...dost(A, B, KOD), u: [A, B, X] }), 'dost: geçerli kodla üçüncü kişiyi de sokma');
await red(yaz(X, `dost/${cift(A, X)}`, { ...dost(A, X, KOD), u: [X, A] }), 'dost: ters sıralı u');
await red(yaz(X, `dost/${X}_${A}`, { ...dost(A, X, KOD), u: [X, A] }), 'dost: ters sıralı u ve yol (ikinci kayıt)');
await red(yaz(X, AB, dost(A, X, KOD)), 'dost: başka çiftin yoluna yazma');
await red(yaz(X, `dost/${X}_${A}`, dost(A, X, KOD)), 'dost: ters sıralı yol');
await red(yaz(X, `dost/${X}_${X}`, dost(X, X, 'XXXXXXXX22')), 'dost: kendisiyle arkadaşlık');
await red(yaz(B, AB, { ...dost(A, B, KOD), t: new Date(now - gunMs) }), 'dost: sahte zaman');
await red(yaz(B, AB, { ...dost(A, B, KOD), x: 1 }), 'dost: fazladan alan');
await red(yaz(B, AB, { ...dost(A, B, KOD), kod: '../users/' + A }), 'dost: kod yerine yol');
await izin(yaz(B, AB, dost(A, B, KOD)), 'dost: geçerli kodla arkadaşlık');
await izin(yaz(C, `dost/${cift(A, C)}`, dost(A, C, 'YYYYYYYY99')), 'dost: 29 günlük kodla arkadaşlık');
await izin(oku(A, AB), 'dost: kendi kaydını okuma');
await izin(sorgu(A, 'dost', 'u', 'ARRAY_CONTAINS', A), 'dost: kendi arkadaşlarını listeleme');
await red(oku(X, AB), 'dost: başkalarının arkadaşlığını okuma');
await red(sorgu(X, 'dost', 'u', 'ARRAY_CONTAINS', A), 'dost: başkasının arkadaşlarını listeleme');
await red(liste(X, 'dost'), 'dost: bütün kayıtları listeleme');
await red(yaz(B, AB, dost(A, B, KOD)), 'dost: kaydı güncelleme');
await red(sil(X, AB), 'dost: başkalarının arkadaşlığını silme');

// ---- pub ----
const pub = { ad: 'Ayşe', lakap: 'Volt', seri: 12, gun, mask: 1, hafta: Math.floor((gun + 3) / 7), hx: 40, t: now };
await izin(yaz(A, `pub/${A}`, pub), 'pub: kendi kartını yazma');
await izin(yaz(A, `pub/${A}`, { ...pub, mask: 2 ** 30 - 1, seri: 5000, hx: 20000 }), 'pub: üst sınırlar');
await izin(yaz(A, `pub/${A}`, { hx: 50, t: now }, true), 'pub: merge ile güncelleme');
await izin(oku(A, `pub/${A}`), 'pub: kendi kartını okuma');
await izin(oku(B, `pub/${A}`), 'pub: arkadaşın kartını okuma');
await izin(oku(C, `pub/${A}`), 'pub: ikinci arkadaşın okuması');
ok(await oku(A, `pub/${B}`) === 404, 'izin    pub: arkadaşın kartı yoksa red değil "yok"');
await red(oku(X, `pub/${A}`), 'pub: yabancının okuması');
await red(oku(B, `pub/${C}`), 'pub: arkadaşın arkadaşını okuma');
await red(oku(null, `pub/${A}`), 'pub: girişsiz okuma');
await red(liste(B, 'pub'), 'pub: kartları listeleme');
await red(yaz(B, `pub/${A}`, pub), 'pub: arkadaşın kartını değiştirme');
await red(sil(B, `pub/${A}`), 'pub: arkadaşın kartını silme');
for (const [k, v] of [['ad', 'x'.repeat(21)], ['ad', 5], ['lakap', 'x'.repeat(17)], ['seri', -1], ['seri', 5001], ['seri', 1.5], ['gun', gun + 9], ['gun', 'x'], ['mask', 2 ** 30], ['mask', -1], ['hafta', 999999], ['hx', 20001], ['hx', -1], ['t', 'x'], ['t', now + 30 * gunMs], ['uid', B]])
  await red(yaz(A, `pub/${A}`, { ...pub, [k]: v }), `pub: geçersiz ${k}=${JSON.stringify(v).slice(0, 14)}`);
{ const { seri, ...eksik } = pub; await red(yaz(A, `pub/${A}`, eksik), 'pub: eksik alan'); }

// ---- durt ----
const durt = (f, k, o) => ({ f, k, gun, m: 0, gon: false, ...o }), yBA = `durt/${B}_${A}`;
await red(yaz(X, `durt/${X}_${A}`, durt(X, A)), 'durt: arkadaş olmayanı dürtme');
await red(yaz(X, yBA, durt(B, A)), 'durt: başkası adına dürtme');
await red(yaz(X, `durt/${X}_${A}`, durt(B, A)), 'durt: kendi yolunda başkasının adı');
for (const [o, ad] of [[{ gun: gun - 1 }, 'dünün günü'], [{ gun: gun + 1 }, 'yarının günü'], [{ m: 5 }, 'olmayan mesaj'], [{ m: 'Hey <b>' }, 'serbest metin'], [{ m: -1 }, 'eksi mesaj'], [{ gon: true }, 'gon=true'], [{ not: 'x' }, 'fazladan alan'], [{ k: C }, 'yoldan farklı alıcı']])
  await red(yaz(B, yBA, durt(B, A, o)), 'durt: ' + ad);
await izin(yaz(B, yBA, durt(B, A)), 'durt: arkadaşını dürtme');
await red(yaz(B, `durt/${B}_${A}_2`, durt(B, A)), 'durt: başka yolla aynı gün ikinci dürtme');
await red(yaz(B, yBA, durt(B, A, { m: 1 })), 'durt: aynı gün ikinci dürtme');
await yaz(SUNUCU, yBA, { gon: true }, true);
await red(yaz(B, yBA, durt(B, A)), 'durt: gon sıfırlayıp yeniden bildirim');
await red(yaz(B, yBA, { gon: false }, true), 'durt: yalnız gon sıfırlama (merge)');
await red(yaz(A, yBA, { gon: false }, true), 'durt: alıcının değiştirmesi');
await red(sil(B, yBA), 'durt: arkadaşken silip yeniden dürtme');
await izin(oku(A, yBA), 'durt: alıcı okur'); await izin(oku(B, yBA), 'durt: gönderen okur');
await izin(sorgu(A, 'durt', 'k', 'EQUAL', A), 'durt: gelenleri listeleme'); await izin(sorgu(B, 'durt', 'f', 'EQUAL', B), 'durt: gidenleri listeleme');
await red(oku(X, yBA), 'durt: yabancının okuması');
await red(sorgu(X, 'durt', 'k', 'EQUAL', A), 'durt: başkasının dürtmelerini listeleme');
await red(liste(X, 'durt'), 'durt: hepsini listeleme');
await yaz(SUNUCU, yBA, { gun: gun - 1, gon: true }, true);
await izin(yaz(B, yBA, durt(B, A, { m: 4 })), 'durt: ertesi gün yeniden dürtme (sunucu gon=true bırakmışken)');
await yaz(SUNUCU, yBA, { gun: gun + 1 }, true);
await red(yaz(B, yBA, durt(B, A)), 'durt: gün geriye gidemez');

// ---- çıkarılan arkadaş ----
await izin(sil(A, AB), 'dost: taraflardan biri arkadaşlığı siler');
await red(oku(B, `pub/${A}`), 'çıkarılan arkadaş kartı okur');
await red(yaz(B, `durt/${B}_${A}`, durt(B, A)), 'çıkarılan arkadaş dürter');
await red(sil(X, yBA), 'durt: yabancı siler');
await izin(sil(A, yBA), 'durt: arkadaşlık bitince silinir');
await izin(sil(A, `davet/${KOD}`), 'davet: sahibi kodunu siler (yenileme)');
await red(yaz(B, AB, dost(A, B, KOD)), 'çıkarılan arkadaş silinmiş eski kodla geri girer');
await izin(yaz(A, 'davet/NNNNNNNN77', davet(A)), 'davet: yeni kod');
await izin(yaz(B, AB, dost(A, B, 'NNNNNNNN77')), 'dost: yeni geçerli kodla dönebilir');

// ---- hak (Pro üyelik), siparis ----
const hak = { bitis: now + 365 * gunMs, plan: 'yil', t: now };
await red(yaz(A, `hak/${A}`, hak), 'hak: kendine bedava üyelik yazar');
await izin(yaz(SUNUCU, `hak/${A}`, hak), 'hak: sunucu yazar'); await izin(oku(A, `hak/${A}`), 'hak: sahibi okur');
await red(yaz(A, `hak/${A}`, { bitis: now + 9999 * gunMs }, true), 'hak: süresini uzatır'); await red(sil(A, `hak/${A}`), 'hak: siler');
await red(oku(B, `hak/${A}`), 'hak: başkasınınkini okur'); await red(liste(A, 'hak'), 'hak: listeler'); await red(oku(null, `hak/${A}`), 'hak: girişsiz okur');
await izin(yaz(SUNUCU, 'siparis/s1', { uid: A, durum: 'bekliyor' }), 'siparis: sunucu yazar');
await red(oku(A, 'siparis/s1'), 'siparis: kendi siparişini okur'); await red(yaz(A, 'siparis/s1', { durum: 'odendi' }, true), 'siparis: ödendi yapar'); await red(liste(A, 'siparis'), 'siparis: listeler');

// ---- tanımsız yollar, hesap silme ----
for (const y of ['ayar/genel', `users/${A}/gizli/1`, `pub/${A}/alt/1`]) { await red(oku(A, y), `tanımsız yol okuma ${y}`); await red(yaz(A, y, { a: 1 }), `tanımsız yola yazma ${y}`); }
await izin(sil(A, `pub/${A}`), 'pub: sahibi siler'); await izin(sil(A, `users/${A}`), 'users: sahibi siler');
console.log(fail ? `${fail}/${n} HATA` : `Hepsi geçti (${n} deneme)`); process.exit(fail ? 1 : 0);
