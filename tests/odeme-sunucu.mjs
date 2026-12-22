// Ödeme sunucusu (odeme/worker.mjs): sahte Google, Firestore ve iyzico ile uçtan uca ve saldırı denemeleri. İnternet gerekmez.
// Çalıştır: node tests/odeme-sunucu.mjs
import { createHmac, generateKeyPairSync, createSign, createVerify } from 'node:crypto';
import worker, { imzaTamam } from '../odeme/worker.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'HATA ') + m); if (!c) fail++; };

const google = generateKeyPairSync('rsa', { modulusLength: 2048 }), sahte = generateKeyPairSync('rsa', { modulusLength: 2048 }), sa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const PROJE = 'demo-akimli', GIZLI = 'sandbox-gizli', APP = 'https://uygulama.ornek/', KOK = 'https://odeme.ornek';
const env = {
  FIREBASE_SA: JSON.stringify({ project_id: PROJE, client_email: 'sa@ornek', private_key: sa.privateKey.export({ type: 'pkcs8', format: 'pem' }) }),
  IYZICO_API: 'sandbox-api', IYZICO_GIZLI: GIZLI, IYZICO_ADRES: 'https://sandbox-api.iyzipay.com', UYGULAMA: APP,
  PLANLAR: JSON.stringify([{ id: 'yil', ad: '1 yıl', gun: 365, kurus: 39990 }, { id: 'ay', ad: '1 ay', gun: 30, kurus: 7990 }])
};
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function kimlik(ek = {}, anahtar = google.privateKey, bas = { alg: 'RS256', kid: 'k1' }) {
  const s = Math.floor(Date.now() / 1000), g = `${b64(bas)}.${b64({ iss: 'https://securetoken.google.com/' + PROJE, aud: PROJE, sub: 'u1', iat: s - 5, auth_time: s - 5, exp: s + 3600, email: 'ayse@ornek.com', firebase: { sign_in_provider: 'google.com' }, ...ek })}`;
  return `${g}.${createSign('RSA-SHA256').update(g).sign(anahtar, 'base64url')}`;
}

// ---- Sahte dış dünya ----
let db = new Map(), sayac = 0, odemeler = new Map(), istekler = [], cakisma = 0, fsKapali = false;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
const imza = (...p) => createHmac('sha256', GIZLI).update(p.join(':')).digest('hex');
globalThis.fetch = async (url, o = {}) => {
  url = String(url); istekler.push(url);
  if (url.includes('/jwk/securetoken@')) return json({ keys: [{ ...google.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] });
  if (url === 'https://oauth2.googleapis.com/token') {
    const [h, p, s] = new URLSearchParams(String(o.body)).get('assertion').split('.');
    if (!createVerify('RSA-SHA256').update(`${h}.${p}`).verify(sa.publicKey, s, 'base64url')) return json({}, 401);
    return json({ access_token: 'erisim', expires_in: 3600 });
  }
  const fs = /^https:\/\/firestore\.googleapis\.com\/v1\/(projects\/demo-akimli\/databases\/\(default\)\/documents)(.*)$/.exec(url);
  if (fs) {
    if (fsKapali) return json({}, 503);
    if (o.headers.authorization !== 'Bearer erisim') return json({}, 401);
    if (fs[2] !== ':commit') { const d = db.get(fs[1] + fs[2]); return d ? json({ name: fs[1] + fs[2], ...d }) : json({}, 404); }
    const { writes } = JSON.parse(o.body);
    if (cakisma-- > 0) return json({ error: { status: 'ABORTED' } }, 409);
    for (const w of writes) {
      const d = db.get(w.update.name), k = w.currentDocument || {};
      if ((k.exists === false && d) || (k.updateTime && d?.updateTime !== k.updateTime)) return json({ error: { status: 'FAILED_PRECONDITION' } }, 400);
    }
    for (const w of writes) db.set(w.update.name, { fields: { ...(w.updateMask ? db.get(w.update.name)?.fields : {}), ...w.update.fields }, updateTime: 't' + ++sayac });
    return json({});
  }
  if (url.startsWith('https://sandbox-api.iyzipay.com')) {
    const [tur, k] = o.headers.authorization.split(' '), alan = Object.fromEntries(Buffer.from(k, 'base64').toString().split('&').map(x => [x.slice(0, x.indexOf(':')), x.slice(x.indexOf(':') + 1)]));
    if (tur !== 'IYZWSv2' || alan.apiKey !== 'sandbox-api' || alan.signature !== createHmac('sha256', GIZLI).update(alan.randomKey + new URL(url).pathname + o.body).digest('hex')) return json({ status: 'failure', errorCode: '1000' });
    const b = JSON.parse(o.body);
    if (url.endsWith('/initialize/auth/ecom')) {
      const token = 'tok-' + (odemeler.size + 1); odemeler.set(token, { istek: b, paymentStatus: 'INIT', ek: {} });
      return json({ status: 'success', conversationId: b.conversationId, token, paymentPageUrl: 'https://sandbox-cpp.iyzipay.com?token=' + token, signature: imza(b.conversationId, token) });
    }
    const p = odemeler.get(b.token); if (!p) return json({ status: 'failure', errorCode: '5' });
    const r = { status: 'success', paymentStatus: p.paymentStatus, paymentId: '99', currency: 'TRY', basketId: p.istek.basketId, conversationId: b.conversationId, paidPrice: p.istek.paidPrice, price: p.istek.price, token: b.token, fraudStatus: 1, ...p.ek };
    r.signature = p.kotuImza ? 'ab'.repeat(32) : imza(r.paymentStatus, r.paymentId, r.currency, r.basketId, r.conversationId, r.paidPrice, r.price, r.token);
    return json(r);
  }
  throw new Error('beklenmeyen istek ' + url);
};
const sus = console.error; console.error = () => {}; // sunucu günlükleri test çıktısını doldurmasın

const FORM = { plan: 'yil', ad: 'Ayşe', soyad: 'Yılmaz', tel: '0532 111 22 33', il: 'Ankara', adres: 'Örnek Mah. 1. Sok. No 2', onay: true };
const cagir = (yol, o = {}, e = env) => worker.fetch(new Request(KOK + yol, o), e);
const basla = (govde = FORM, tok = kimlik(), ek = {}, e = env) => cagir('/basla', { method: 'POST', headers: { origin: 'https://uygulama.ornek', 'content-type': 'application/json', authorization: 'Bearer ' + tok, 'cf-connecting-ip': '1.2.3.4', ...ek }, body: JSON.stringify(govde) }, e);
const donus = t => cagir('/donus', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'token=' + encodeURIComponent(t) }).then(r => r.headers.get('location'));
const bildirim = g => cagir('/bildirim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(g) }).then(r => r.status);
const bitis = (u = 'u1') => +(db.get(`projects/${PROJE}/databases/(default)/documents/hak/${u}`)?.fields.bitis.integerValue || 0);
const gun = ms => Math.round((ms - Date.now()) / 864e5);
const yeni = async (g = FORM, tok) => new URL((await (await basla(g, tok)).json()).url).searchParams.get('token');

// ---- iyzico belgesindeki örnek imza ----
ok(await imzaTamam('sandbox-qaIiLIxhjMgx3LSKIVvp6j17NunHOFtD', ['22416032', 'TRY', 'basketId', 'conversationId', 10.5, 10.5], '836c3a6c8db86c81043f2ca74edb13518b54a813f454f8dd762f0dd658610173'), 'imza: iyzico belgesindeki örnek doğrulanır');
ok(!await imzaTamam(GIZLI, ['a'], 'zz') && !await imzaTamam(GIZLI, ['a'], undefined), 'imza: bozuk ya da eksik imza reddedilir');

// ---- Planlar ----
{ const r = await cagir('/planlar', { headers: { origin: 'https://uygulama.ornek' } }), j = await r.json();
  ok(j.planlar.length === 2 && j.planlar[0].kurus === 39990 && r.headers.get('access-control-allow-origin') === 'https://uygulama.ornek', 'planlar: fiyat sunucudan gelir, CORS yalnız uygulamaya açık');
  ok((await cagir('/planlar', {}, {})).status === 503, 'gizli anahtarlar girilmemişse 503'); }

// ---- Başlatma ----
{ const r = await basla(), j = await r.json(), p = odemeler.get('tok-1')?.istek;
  ok(r.status === 200 && j.url === 'https://sandbox-cpp.iyzipay.com?token=tok-1', 'başlat: ödeme sayfası adresi döner');
  ok(p.price === 399.9 && p.paidPrice === 399.9 && p.currency === 'TRY' && p.buyer.id === 'u1' && p.buyer.email === 'ayse@ornek.com' && p.buyer.gsmNumber === '+905321112233' && p.buyer.ip === '1.2.3.4', 'başlat: tutar plandan, e-posta kimlikten gelir');
  const s = JSON.stringify([...db].find(([k]) => k.includes('/siparis/'))[1]);
  ok(s.includes('bekliyor') && !/Yılmaz|Örnek Mah|5321112233/.test(s), 'başlat: sipariş kaydında ad, adres, telefon yok');
  ok(bitis() === 0, 'başlat: ödeme olmadan hak verilmez'); }
for (const [ad, bek, f] of [
  ['kimliksiz', 401, () => basla(FORM, '')], ['başkasının anahtarıyla imzalı kimlik', 401, () => basla(FORM, kimlik({}, sahte.privateKey))],
  ['alg:none', 401, () => basla(FORM, kimlik({}, google.privateKey, { alg: 'none', kid: 'k1' }))], ['bilinmeyen kid', 401, () => basla(FORM, kimlik({}, google.privateKey, { alg: 'RS256', kid: 'x' }))],
  ['süresi geçmiş kimlik', 401, () => basla(FORM, kimlik({ exp: 1 }))], ['başka projenin kimliği', 401, () => basla(FORM, kimlik({ aud: 'baska' }))],
  ['anonim hesap', 403, () => basla(FORM, kimlik({ firebase: { sign_in_provider: 'anonymous' } }))],
  ['başka siteden istek', 403, () => basla(FORM, kimlik(), { origin: 'https://kotu.ornek' })], ['olmayan plan', 400, () => basla({ ...FORM, plan: 'bedava' })],
  ['onaysız', 400, () => basla({ ...FORM, onay: 'evet' })], ['bozuk telefon', 400, () => basla({ ...FORM, tel: '123' })], ['metin yerine nesne', 400, () => basla({ ...FORM, ad: { a: 1 } })],
  ['dev gövde', 413, () => basla({ ...FORM, adres: 'x'.repeat(2e4) })], ['çok sık istek', 429, () => basla(FORM, kimlik(), {}, { ...env, SINIR: { limit: async () => ({ success: false }) } })]
]) { const s = (await f()).status; ok(s === bek, `SALDIRI başlat: ${ad} → ${s}`); }
{ await basla({ ...FORM, kurus: 1, fiyat: 1, price: 1, uid: 'u2' }); const p = [...odemeler.values()].at(-1).istek; ok(p.price === 399.9 && p.buyer.id === 'u1', 'SALDIRI başlat: istemcinin yolladığı fiyat ve uid yok sayılır'); }

// ---- Sonuç ----
ok(await donus('tok-1') === APP + '#pro-hata' && bitis() === 0, 'dönüş: ödenmemiş form hak vermez');
ok(await donus('uydurma') === APP + '#pro-hata' && await donus('') === APP + '#pro-hata' && bitis() === 0, 'SALDIRI dönüş: uydurma token hak vermez');
odemeler.get('tok-1').paymentStatus = 'SUCCESS';
odemeler.get('tok-1').kotuImza = true; ok(await donus('tok-1') === APP + '#pro-bekliyor' && bitis() === 0, 'SALDIRI dönüş: imzası tutmayan yanıt hak vermez');
odemeler.get('tok-1').kotuImza = false;
for (const [ad, ek, son] of [['eksik tutar', { paidPrice: 1 }, 'bekliyor'], ['başka para birimi', { currency: 'USD' }, 'bekliyor'], ['başka sipariş', { basketId: 'yok' }, 'bekliyor'], ['incelemede', { fraudStatus: 0 }, 'bekliyor'], ['riskli', { fraudStatus: -1 }, 'hata']]) {
  odemeler.get('tok-1').ek = ek; const l = await donus('tok-1'); ok(l === APP + '#pro-' + son && bitis() === 0, `SALDIRI dönüş: ${ad} hak vermez (${son})`);
}
odemeler.get('tok-1').ek = {};
fsKapali = true; ok(await bildirim({ token: 'tok-1', status: 'SUCCESS' }) === 500 && await donus('tok-1') === APP + '#pro-bekliyor', 'kayıt yazılamazsa bildirim 500 döner: iyzico yeniden dener'); fsKapali = false;
ok(await donus('tok-1') === APP + '#pro-tamam' && gun(bitis()) === 365, 'dönüş: ödenince 365 gün hak yazılır');
{ const b = bitis(); await donus('tok-1'); await bildirim({ token: 'tok-1' }); await Promise.all([donus('tok-1'), bildirim({ token: 'tok-1' })]); ok(bitis() === b, 'aynı ödeme yinelenirse süre bir daha eklenmez'); }
{ const t = await yeni({ ...FORM, plan: 'ay' }); odemeler.get(t).paymentStatus = 'SUCCESS'; cakisma = 2; ok(await bildirim({ token: t }) === 200 && gun(bitis()) === 395, 'yenileme: kalan sürenin üstüne eklenir, çakışmada yeniden denenir'); }
{ const t = await yeni(FORM, kimlik({ sub: 'u3' })); odemeler.get(t).paymentStatus = 'SUCCESS'; cakisma = 0; await Promise.all([donus(t), bildirim({ token: t }), donus(t)]); ok(gun(bitis('u3')) === 365, 'eşzamanlı dönüş ve bildirim: tek süre'); }
ok(await bildirim({ token: 5 }) === 200 && await bildirim({ iyziEventType: 'BALANCE' }) === 200, 'bildirim: tokensız olay sessizce kabul edilir');
ok((await cagir('/baska')).status === 404 && (await cagir('/basla')).status === 404, 'bilinmeyen yol ve yöntem 404');
{ const r = await cagir('/basla', { method: 'OPTIONS', headers: { origin: 'https://uygulama.ornek' } }); ok(r.status === 204 && /authorization/.test(r.headers.get('access-control-allow-headers')), 'CORS ön isteği'); }
{ const e = { ...env, UYGULAMA: 'https://a.ornek/piril/' }, r = await cagir('/planlar', { headers: { origin: 'https://a.ornek' } }, e); ok(r.headers.get('access-control-allow-origin') === 'https://a.ornek', 'alt klasördeki uygulama adresinin kökeni doğru hesaplanır'); }
console.error = sus;
console.log(fail ? `\n${fail} HATA` : '\nHepsi geçti'); process.exit(fail ? 1 : 0);
