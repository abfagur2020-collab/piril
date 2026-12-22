// Akımlı Pro ödeme sunucusu (Cloudflare Worker, bağımlılık yok). Kurulum: odeme/KURULUM.md. Test: node tests/odeme-sunucu.mjs
// Kart bilgisi buraya hiç gelmez: kullanıcı iyzico'nun kendi sayfasında öder.
// GET /planlar · POST /basla (Firebase kimliğiyle) · POST /donus (iyzico, kullanıcının tarayıcısıyla) · POST /bildirim (iyzico webhook)
const SOZLESME = '2026-12-22'; // kosullar.html değişince güncelle: siparişe hangi metnin onaylandığı yazılır
const metin = new TextEncoder();
class Hata extends Error { constructor(durum, kod) { super(kod); this.durum = durum; } }

export default {
  async fetch(req, env) {
    const yol = `${req.method} ${new URL(req.url).pathname}`, izinli = env.UYGULAMA && new URL(env.UYGULAMA).origin;
    const cors = izinli ? { 'access-control-allow-origin': izinli, vary: 'origin' } : {};
    const yanit = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });
    try {
      if (!['FIREBASE_SA', 'IYZICO_API', 'IYZICO_GIZLI', 'IYZICO_ADRES', 'UYGULAMA', 'PLANLAR'].every(k => env[k])) throw new Hata(503, 'kurulmadi');
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' } });
      if (yol === 'GET /planlar') return yanit({ planlar: JSON.parse(env.PLANLAR) });
      if (yol === 'POST /basla') {
        if (req.headers.get('origin') !== izinli) throw new Hata(403, 'koken');
        return yanit(await basla(req, env));
      }
      if (yol === 'POST /donus') {
        const token = new URLSearchParams(await govde(req)).get('token');
        const sonuc = await sonuclandir(env, token).catch(e => (console.error('donus', e.message), 'bekliyor')); // para çekilmiş olabilir: "olmadı" denmez, bildirim yeniden dener
        return new Response(null, { status: 303, headers: { location: `${env.UYGULAMA}#pro-${sonuc}`, 'cache-control': 'no-store' } });
      }
      if (yol === 'POST /bildirim') {
        // Gövdeye güvenilmez, yalnız token alınır; sonuç iyzico'ya sorulur. Bu yüzden bildirim imzasına gerek yok.
        const b = nesne(await govde(req));
        if (typeof b.token === 'string') await sonuclandir(env, b.token);
        return yanit({ tamam: true });
      }
      throw new Hata(404, 'yok');
    } catch (e) {
      if (!(e instanceof Hata)) console.error(yol, e.message);
      return yanit({ hata: e instanceof Hata ? e.message : 'sunucu' }, e.durum || 500); // 5xx: iyzico bildirimi 15 dakikada bir yeniden dener
    }
  }
};

async function govde(req) {
  if (+req.headers.get('content-length') > 16384) throw new Hata(413, 'buyuk');
  const t = await req.text();
  if (t.length > 16384) throw new Hata(413, 'buyuk');
  return t;
}
function nesne(t) { let o; try { o = JSON.parse(t); } catch {} if (!o || typeof o !== 'object') throw new Hata(400, 'govde'); return o; }
function alan(v, az, cok, ad) {
  const t = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim() : '';
  if (t.length < az || t.length > cok) throw new Hata(400, ad);
  return t;
}

async function basla(req, env) {
  const kim = await kimlik(req.headers.get('authorization')?.replace(/^Bearer /, ''), JSON.parse(env.FIREBASE_SA).project_id);
  if (env.SINIR && !(await env.SINIR.limit({ key: kim.sub })).success) throw new Hata(429, 'sik');
  const b = nesne(await govde(req)), plan = JSON.parse(env.PLANLAR).find(p => p.id === b.plan);
  if (!plan) throw new Hata(400, 'plan');
  if (b.onay !== true) throw new Hata(400, 'onay');
  const ad = alan(b.ad, 2, 50, 'ad'), soyad = alan(b.soyad, 2, 50, 'soyad'), il = alan(b.il, 2, 40, 'il'), adres = alan(b.adres, 10, 200, 'adres');
  const tel = /^(?:90|0)?(5\d{9})$/.exec(String(b.tel).replace(/[\s()+-]/g, ''))?.[1];
  if (!tel) throw new Hata(400, 'tel');

  const id = crypto.randomUUID(), tutar = plan.kurus / 100, yer = { address: adres, city: il, country: 'Turkey' };
  await yaz(env, [{ yol: 'siparis/' + id, veri: { uid: kim.sub, plan: plan.id, gun: plan.gun, kurus: plan.kurus, t: Date.now(), durum: 'bekliyor', sozlesme: SOZLESME }, kosul: { exists: false } }]);
  const r = await iyzico(env, '/payment/iyzipos/checkoutform/initialize/auth/ecom', {
    locale: 'tr', conversationId: id, basketId: id, price: tutar, paidPrice: tutar, currency: 'TRY', paymentGroup: 'PRODUCT', enabledInstallments: [1],
    callbackUrl: new URL('/donus', req.url).href,
    // TC kimlik no toplanmaz: iyzico alanı zorunlu tuttuğu için kimlik vermeyen nihai tüketici numarası gönderilir (KURULUM.md, 3. adım).
    buyer: { id: kim.sub, name: ad, surname: soyad, identityNumber: '11111111111', email: kim.email, gsmNumber: '+90' + tel, registrationAddress: adres, city: il, country: 'Turkey', ip: req.headers.get('cf-connecting-ip') || '0.0.0.0' },
    billingAddress: { ...yer, contactName: `${ad} ${soyad}` },
    shippingAddress: { ...yer, contactName: `${ad} ${soyad}` },
    basketItems: [{ id: plan.id, name: `Akımlı Pro ${plan.ad}`, category1: 'Eğitim', itemType: 'VIRTUAL', price: tutar }]
  });
  if (r.status !== 'success' || !await imzaTamam(env.IYZICO_GIZLI, [r.conversationId, r.token], r.signature)) { console.error('baslatma', r.errorCode, r.errorMessage); throw new Hata(502, 'iyzico'); }
  return { url: r.paymentPageUrl };
}

// Dönüş: 'tamam' (hak yazıldı), 'bekliyor' (para çekilmiş olabilir, bakılmalı), 'hata' (ödeme yok). Yazılamazsa hata fırlatır.
async function sonuclandir(env, token) {
  if (!token || token.length > 100) return 'hata';
  const r = await iyzico(env, '/payment/iyzipos/checkoutform/auth/ecom/detail', { locale: 'tr', conversationId: crypto.randomUUID(), token });
  if (r.status !== 'success' || r.paymentStatus !== 'SUCCESS') return 'hata';
  if (!await imzaTamam(env.IYZICO_GIZLI, [r.paymentStatus, r.paymentId, r.currency, r.basketId, r.conversationId, r.paidPrice, r.price, r.token], r.signature)) throw new Error('imza tutmadi');
  if (r.fraudStatus === -1) return 'hata';
  if (r.fraudStatus !== 1) return 'bekliyor'; // iyzico incelemesi bitince bildirim yine gelir
  for (let i = 0; i < 5; i++) {
    const s = await oku(env, 'siparis/' + encodeURIComponent(r.basketId));
    if (!s || r.currency !== 'TRY' || Math.round(r.paidPrice * 100) !== s.veri.kurus) { console.error('siparis tutmadi', r.paymentId, r.basketId); return 'bekliyor'; }
    if (s.veri.durum === 'odendi') return 'tamam';
    const h = await oku(env, 'hak/' + s.veri.uid), t = Date.now();
    // İki belge tek işlemde, okunduğu hâldeyse yazılır: dönüş ve bildirim aynı anda gelse de süre bir kez eklenir.
    if (await yaz(env, [
      { yol: 'siparis/' + r.basketId, veri: { durum: 'odendi', odeme: String(r.paymentId), odendiT: t }, kosul: { updateTime: s.surum } },
      { yol: 'hak/' + s.veri.uid, veri: { bitis: Math.max(t, h?.veri.bitis || 0) + s.veri.gun * 864e5, plan: s.veri.plan, t }, kosul: h ? { updateTime: h.surum } : { exists: false } }
    ], true)) return 'tamam';
  }
  throw new Error('cakisma');
}

/* ---------- iyzico ---------- */
const hmac = (gizli, is) => crypto.subtle.importKey('raw', metin.encode(gizli), { name: 'HMAC', hash: 'SHA-256' }, false, [is]);
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
// JSON sayısı metne çevrilince sondaki sıfırlar düşer (399.90 → "399.9"); iyzico'nun imza kuralı da budur.
export async function imzaTamam(gizli, parca, imza) {
  if (typeof imza !== 'string' || !/^[0-9a-f]{64}$/i.test(imza)) return false;
  return crypto.subtle.verify('HMAC', await hmac(gizli, 'verify'), Uint8Array.from(imza.match(/../g), x => parseInt(x, 16)), metin.encode(parca.join(':')));
}
async function iyzico(env, yol, veri) {
  const body = JSON.stringify(veri), rnd = crypto.randomUUID();
  const imza = hex(await crypto.subtle.sign('HMAC', await hmac(env.IYZICO_GIZLI, 'sign'), metin.encode(rnd + yol + body)));
  const r = await fetch(env.IYZICO_ADRES + yol, { method: 'POST', body, signal: AbortSignal.timeout(20e3), headers: { 'content-type': 'application/json', 'x-iyzi-rnd': rnd, authorization: 'IYZWSv2 ' + btoa(`apiKey:${env.IYZICO_API}&randomKey:${rnd}&signature:${imza}`) } });
  if (r.status >= 500) throw new Error('iyzico ' + r.status);
  return r.json();
}

/* ---------- Firebase kimliği ---------- */
const RS = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const coz = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let jwk = { son: 0, keys: [] };
async function kimlik(tok, proje) {
  let bas, k, imza;
  try { const p = tok.split('.'); if (p.length !== 3) throw 0; const oku = s => JSON.parse(new TextDecoder().decode(coz(s))); bas = oku(p[0]); k = oku(p[1]); imza = coz(p[2]); tok = `${p[0]}.${p[1]}`; } catch { throw new Hata(401, 'kimlik'); }
  if (jwk.son < Date.now()) {
    const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
    if (!r.ok) throw new Error('jwk ' + r.status);
    jwk = { son: Date.now() + 36e5, keys: (await r.json()).keys };
  }
  const anahtar = bas.alg === 'RS256' && jwk.keys.find(x => x.kid === bas.kid), s = Date.now() / 1000;
  if (!anahtar || !await crypto.subtle.verify(RS, await crypto.subtle.importKey('jwk', anahtar, RS, false, ['verify']), imza, metin.encode(tok))
    || k.aud !== proje || k.iss !== 'https://securetoken.google.com/' + proje || !(k.exp > s) || !(k.iat <= s + 60) || typeof k.sub !== 'string' || !/^[\w-]{1,128}$/.test(k.sub)) throw new Hata(401, 'kimlik');
  // Anonim hesap cihaz silinince kaybolur; satın alınan hak da kaybolurdu.
  if (k.firebase?.sign_in_provider !== 'google.com' || !k.email) throw new Hata(403, 'google');
  return k;
}

/* ---------- Firestore (hizmet hesabıyla; kurallar istemciye siparis'i kapatır, hak'ı yalnız okutur) ---------- */
let erisim = { son: 0 };
async function belirtec(sa) {
  if (erisim.son > Date.now()) return erisim.tok;
  const b64 = v => btoa(typeof v === 'string' ? v : String.fromCharCode(...new Uint8Array(v))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const s = Math.floor(Date.now() / 1000), g = `${b64('{"alg":"RS256","typ":"JWT"}')}.${b64(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: s, exp: s + 3600 }))}`;
  const anahtar = await crypto.subtle.importKey('pkcs8', coz(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), RS, false, ['sign']);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${g}.${b64(await crypto.subtle.sign(RS, anahtar, metin.encode(g)))}` }) });
  if (!r.ok) throw new Error('belirtec ' + r.status);
  const j = await r.json(); erisim = { tok: j.access_token, son: Date.now() + (j.expires_in - 120) * 1000 };
  return erisim.tok;
}
async function fs(env, ek, body) {
  const sa = JSON.parse(env.FIREBASE_SA), kok = `projects/${sa.project_id}/databases/(default)/documents`;
  return fetch('https://firestore.googleapis.com/v1/' + kok + ek, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + await belirtec(sa), 'content-type': 'application/json' }, body: body && JSON.stringify(body(kok)) });
}
async function oku(env, yol) {
  const r = await fs(env, '/' + yol);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('firestore oku ' + r.status);
  const d = await r.json();
  return { surum: d.updateTime, veri: Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, 'integerValue' in v ? +v.integerValue : v.stringValue])) };
}
// kosulla: ön koşul tutmazsa false döner (yeniden okunup denenir); başka hata fırlatılır.
async function yaz(env, isler, kosulla) {
  const r = await fs(env, ':commit', kok => ({ writes: isler.map(({ yol, veri, kosul }) => ({
    update: { name: `${kok}/${yol}`, fields: Object.fromEntries(Object.entries(veri).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }])) },
    updateMask: { fieldPaths: Object.keys(veri) }, currentDocument: kosul })) }));
  if (r.ok) return true;
  const durum = (await r.json().catch(() => ({}))).error?.status;
  if (kosulla && ['ABORTED', 'FAILED_PRECONDITION', 'ALREADY_EXISTS', 'NOT_FOUND'].includes(durum)) return false;
  throw new Error(`firestore yaz ${r.status} ${durum}`);
}
