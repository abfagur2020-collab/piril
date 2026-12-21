// Sunucu bildirimleri: saldırı belgeleri (tek kötü kayıt, SSRF, asılı uç nokta), dürtme, gece uyarısı, saatlik akış ve
// sw.js'in push/tıklama davranışı. Ağ yok, sahte veritabanı. Çalıştır: node tests/durtme-sunucu.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { run, durtme, gece, saatlik, abone, temizAd, trNow, MESAJ } from '../.github/hatirlat/gonder.mjs';
const ok = m => console.log('ok   ' + m);
const saat = h => new Date(Date.UTC(2026, 10, 26, h - 3, 37)), aksam = saat(19), { today } = trNow(aksam);
const UC = 'https://fcm.googleapis.com/fcm/send/', p = (id, uc = UC + id) => JSON.stringify({ endpoint: uc, keys: { p256dh: 'a', auth: 'b' } });
const st = o => JSON.stringify({ rem: 1, day: today - 1, dayXp: 0, last: today - 1, streak: 12, freeze: false, box: {}, ...o });
// Sahte Firestore: v = { 'yol': veri }. Gerçek yönetici SDK'sı gibi geçersiz yolda ve olmayan belgeyi güncellemede hata verir.
function dunya(v, hata = {}) {
  const giden = [], okunan = [];
  const oku = async y => { okunan.push(y); if (y.split('/').length !== 2) throw new Error('yol'); return v[y] || null; };
  const yaz = async (y, f) => { if (y.startsWith('sunucu/')) { v[y] = f; return; } if (!v[y] || hata.yaz === y) throw new Error('NOT_FOUND'); Object.assign(v[y], f); };
  const send = async (s, pl, ttl) => { const id = s.endpoint.split('/').pop(); if (hata[id]) return hata[id](); giden.push([id, JSON.parse(pl), ttl]); };
  const kol = (k, f = () => true) => ({ where: (a, op, d) => kol(k, x => f(x) && (op === '==' ? x[a] === d : op === '>' ? x[a] > d : op === '<' ? x[a] < d : x[a].includes(d))), limit: () => kol(k, f),
    get: async () => ({ docs: Object.entries(v).filter(([y, x]) => y.startsWith(k + '/') && f(x)).map(([y, x]) => ({ id: y.split('/')[1], data: () => x })) }) });
  const db = { doc: y => ({ get: async () => ({ data: () => v[y] }), update: async f => { if (!v[y]) throw new Error('NOT_FOUND'); Object.assign(v[y], f); }, set: async f => { v[y] = f; }, delete: async () => { delete v[y]; } }), collection: k => { okunan.push(k); return kol(k); } };
  return { v, giden, okunan, oku, yaz, send, db, metin: () => giden.map(x => x[0] + ': ' + x[1].body) };
}

// 1. Tek kötü belge ötekileri durduramaz
{
  const kotu = [null, { id: 'k1', s: 'null', p: p('k1') }, { id: 'k2', s: '5', p: p('k2') }, { id: 'k3', s: st({ box: { a: null, b: 7 }, wrong: 3 }), p: 'null' }, { id: 'k4', s: 7, p: 7 },
    { id: 'k5', s: st({ ak: 'x', goal: {}, streak: {} }), p: '{"endpoint":5}' }, { id: 'gitti', s: st(), p: p('gitti') }, { id: 'asili', s: st(), p: p('asili') }, { id: 'patlar', s: st(), p: p('patlar') }];
  const gitti = [], out = await run({ docs: [...kotu, { id: 'iyi', s: st(), p: p('iyi') }], now: aksam, bekle: 50,
    send: async s => { const id = s.endpoint.split('/').pop(); if (id === 'gitti') throw { statusCode: 410 }; if (id === 'asili') return new Promise(() => {}); if (id === 'patlar') throw null; gitti.push(id); },
    update: async id => { if (id === 'gitti') throw new Error('NOT_FOUND'); } });
  assert.deepEqual(gitti, ['iyi']); assert.equal(out.sent, 1); assert.equal(out.fail, 4);
  ok('s:"null", bozuk abonelik, 410 + silinmiş belge, asılı uç nokta: iyi kullanıcı bildirimini alır');
}
// 2. SSRF: yalnız bildirim sunucuları
for (const u of ['http://169.254.169.254/latest', 'http://fcm.googleapis.com/x', 'https://localhost/x', 'https://push.example/1', 'https://fcm.googleapis.com.kotu.com/x', 'https://kotu.com/fcm.googleapis.com', 'https://fcm.googleapis.com@kotu.com/x',
  'https://a:b@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://kotu.com\\@fcm.googleapis.com/', 'https://xfcm.googleapis.com/', 'https://kotupush.apple.com/x', 'https://push.apple.com.kotu.com/', 'https://kotu.com#.notify.windows.com', 'file:///etc/passwd', '', 5, null])
  assert.equal(abone(p('x', u)), null, 'reddedilmeli: ' + u);
for (const u of [UC + 'x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.equal(abone(p('x', u)).endpoint, u);
assert.equal(abone(p('x', 'https://FCM.googleapis.com\\x')).endpoint, 'https://fcm.googleapis.com/x', 'denetlenen adresle gidilen adres aynı');
ok('uç nokta izin listesi (18 saldırı, 4 gerçek sunucu)');
// 3. Ad temizliği
assert.equal(temizAd('  Ay\u202eşe\n\u200b  Ka\u0000ya '), 'Ay şe Ka ya'); assert.equal([...temizAd('😀'.repeat(50))].length, 20); assert.equal(temizAd({}), '');
ok('ad: yön/görünmez/satır karakteri yok, en çok 20');

// 4. Dürtme
{ const m = createRequire(import.meta.url)('../js/arkadas.js').MESAJ; if (m) { assert.deepEqual([...m], MESAJ); ok('mesaj listesi istemciyle aynı'); } else console.log('ATLANDI mesaj listesi karşılaştırması: js/arkadas.js henüz MESAJ vermiyor'); }
const D = (f, k, o) => ({ ['durt/' + f + '_' + k]: { f, k, gun: today, m: 0, gon: false, ...o } }), F = (a, b) => ({ ['dost/' + [a, b].sort().join('_')]: { u: [a, b].sort() } });
const U = (id, o, x) => ({ ['users/' + id]: { s: st(o), p: p(id), ...x } }), A = (id, o) => ({ ['pub/' + id]: { ad: id, gun: today, mask: 1, ...o } });
const N = (durt, gece) => ({ gun: today, durt, gece });
const durtler = w => Object.entries(w.v).filter(([y]) => y.startsWith('durt/')).map(([y, x]) => ({ ...x, id: y.slice(5) }));
const dene = (w, now = saat(14)) => durtme({ durt: durtler(w), now, bekle: 50, ...w });
{
  const w = dunya({ ...U('ali'), ...U('can'), ...A('Ayşe'), ...A('Bora'), ...D('Ayşe', 'ali'), ...F('Ayşe', 'ali'), ...D('Ayşe', 'can', { m: 3 }), ...D('Bora', 'can'), ...D('Ece', 'can'), ...F('Ayşe', 'can'), ...F('Bora', 'can'), ...F('Ece', 'can') });
  const out = await dene(w);
  assert.deepEqual(w.metin(), ['ali: Ayşe seni dürttü: Hadi bugünü de yap!', 'can: Ayşe ve 2 arkadaşın seni dürttü. Hadi bugünü de yap!']);
  assert.equal(w.giden[0][1].tag, 'durt'); assert.equal(out.sent, 2);
  assert.deepEqual(w.v['sunucu/ali'], N(1, 0)); assert.ok(!('pn' in w.v['users/ali']), 'users belgesine sayaç yazılmaz'); assert.ok(durtler(w).every(d => d.gon));
  await dene(w); assert.equal(w.giden.length, 2); ok('dürtme: tek ve toplu metin, ikinci çalışmada tekrar yok');
}
{
  const bir = async (kisi, durt = D('Ayşe', 'ali'), dost = F('Ayşe', 'ali'), now, hata) => { const w = dunya({ ...kisi, ...A('Ayşe'), ...durt, ...dost }, hata); const o = await dene(w, now); return [w.giden.length, w, o]; };
  assert.equal((await bir(U('ali', { dd: false })))[0], 0, 'dd kapalı');
  assert.equal((await bir(U('ali', { last: today })))[0], 0, 'bugün etkin (last)');
  assert.equal((await bir(U('ali', { ak: [today] })))[0], 0, 'bugün etkin (ak)');
  assert.equal((await bir(U('ali', {}, { p: '' })))[0], 0, 'abonelik yok'); assert.equal((await bir({}))[0], 0, 'hesap yok');
  assert.equal((await bir(U('ali'), undefined, {}))[0], 0, 'arkadaşlık bitmiş');
  assert.equal((await bir(U('ali'), D('Ayşe', 'ali', { gun: today - 1 })))[0], 0, 'dünkü dürtme');
  assert.equal((await bir({ ...U('ali'), 'sunucu/ali': N(3, 0) }))[0], 0, 'günde en çok 3');
  { const [n, w] = await bir({ ...U('ali'), 'sunucu/ali': { ...N(3, 1), gun: today - 1 } }); assert.equal(n, 1); assert.deepEqual(w.v['sunucu/ali'], N(1, 0), 'yeni gün sayacı sıfırlar'); }
  assert.equal((await bir(U('ali'), undefined, undefined, saat(8)))[0], 0, '08.37'); assert.equal((await bir(U('ali'), undefined, undefined, saat(24)))[0], 0, '00.37');
  assert.equal((await bir(U('ali'), undefined, undefined, saat(23)))[0], 1, '23.37'); assert.equal((await bir(U('ali', { rem: 0 })))[0], 1, 'günlük hatırlatma kapalıyken de');
  { const [, w] = await bir(U('ali'), D('Ayşe', 'ali', { m: 99 })); assert.ok(w.metin()[0].endsWith(MESAJ[0]), 'bilinmeyen mesaj numarası'); }
  { const [, w] = await bir(U('ali'), undefined, undefined, undefined, { ali: () => { throw { statusCode: 503 }; } }); assert.equal(w.v['durt/Ayşe_ali'].gon, false); assert.equal(w.v['sunucu/ali'], undefined); }
  { const [, w, o] = await bir(U('ali'), undefined, undefined, undefined, { ali: () => { throw { statusCode: 410 }; } }); assert.equal(w.v['users/ali'].p, ''); assert.equal(o.gone, 1); }
  { const [n, w] = await bir({ ...U('ali'), ...U('kotu', {}, { s: 'null' }), 'durt/a': { f: 'x', k: 'y/z/q', gun: today, gon: false } }, { ...D('Ayşe', 'kotu'), ...D('x', 'y/z'), ...D('Ayşe', 'ali') }); assert.equal(n, 1, 'bozuk dürtme'); assert.equal(w.giden[0][0], 'ali'); }
  ok('dürtme: dd, etkinlik, dostluk, gün, günde 3, saat, geçici hata, 410, bozuk kayıt');
}

// 5. Gece uyarısı
{
  const G = async (kisi, o = {}, h = 22, ekle = {}) => { const w = dunya({ ...U('ali', kisi, o), ...ekle }); const docs = [{ id: 'ali', ...w.v['users/ali'] }];
    await gece({ docs, now: saat(h), dostlar: async () => Object.keys(ekle).filter(y => y.startsWith('pub/')).map(y => y.slice(4)), ...w }); return [w.giden[0]?.[1].body, w]; };
  const [b, w] = await G({}); assert.equal(b, '12 günlük serin gece yarısı bitiyor. Tek kısa ders yeter.'); assert.deepEqual(w.v['sunucu/ali'], N(0, 1)); assert.equal(w.giden[0][2], 82 * 60 + 60, 'gece yarısından sonra teslim edilmez');
  assert.equal((await G({}, {}, 22, { ...A('Bora', { gun: today - 1 }), ...A('Ece', { mask: 2 }), ...A('Ayşe') }))[0], 'Ayşe bugünü tamamladı. 12 günlük serin gece yarısı bitiyor.');
  assert.equal((await G({ freeze: true }))[0], 'Bugün boş geçerse 12 günlük serin dondurma hakkını harcar. Tek kısa ders yeter.');
  assert.equal((await G({ freeze: true, last: today - 2 }))[0], '12 günlük serin gece yarısı bitiyor. Tek kısa ders yeter.');
  for (const [k, o, h, ad] of [[{ rem: 0 }, , , 'rem kapalı'], [{ gece: false }, , , 'gece kapalı'], [{ last: today }, , , 'etkin'], [{ ak: [today] }, , , 'etkin (ak)'], [{ streak: 1 }, , , 'seri 1'], [{ last: today - 2 }, , , 'seri bitmiş'], [{ last: -1 }, , , 'hiç başlamamış'],
    [{ streak: 'x<b>' }, , , 'metin seri'], [{}, , 20, 'saat 20'], [{}, , 24, 'gece yarısından sonra'], [{}, { s: 'null' }, , 'bozuk s']]) assert.equal((await G(k, o, h))[0], undefined, ad);
  assert.equal((await G({}, {}, 22, { 'sunucu/ali': N(0, 1) }))[0], undefined, 'bugün gitti');
  assert.deepEqual((await G({}, {}, 22, { 'sunucu/ali': N(2, 0) }))[1].v['sunucu/ali'], N(2, 1), 'dürtme sayacı korunur');
  ok('gece uyarısı: metinler, dondurma hakkı, günde bir, koşullar');
}

// 6. Saatlik akış
{
  const kur = () => dunya({ ...U('ali'), ...U('can'), ...A('Ayşe'), ...D('Ayşe', 'ali'), ...F('Ayşe', 'ali') }), calis = (w, h, o) => saatlik({ db: w.db, send: w.send, now: saat(h), log: () => {}, ...o });
  let w = kur(); assert.equal(await calis(w, 14), 0); assert.deepEqual(w.metin(), ['ali: Ayşe seni dürttü: Hadi bugünü de yap!']); assert.ok(!w.okunan.includes('users'), 'gündüz bütün kullanıcılar taranmaz');
  w = kur(); await calis(w, 14, { elle: true }); assert.equal(w.giden.length, 2, 'elle: günlük hatırlatma denenir'); assert.equal(w.v['users/can'].ps, today);
  w = kur(); for (const h of [19, 20, 21, 22, 23, 24]) await calis(w, h);
  assert.deepEqual(w.giden.map(x => x[0] + ' ' + x[1].tag), ['ali durt', 'can hatirlat', 'ali hatirlat', 'can gece', 'ali gece'], 'gün boyu her tür bir kez, aynı anda iki bildirim yok');
  w = kur(); assert.equal(await saatlik({ db: { ...w.db, collection: k => { if (k === 'durt') throw new Error('kota'); return w.db.collection(k); } }, send: w.send, now: aksam, log: () => {} }), 1); assert.equal(w.giden.length, 2, 'dürtme adımı düşse de hatırlatma gider');
  // Günlük hatırlatmayı kendisi yapan telefon (yerel): sunucudan ikincisi gitmez, dürtme ve gece uyarısı gider
  w = kur(); for (const id of ['ali', 'can']) w.v['users/' + id].p = JSON.stringify({ ...JSON.parse(p(id)), yerel: 1 });
  for (const h of [19, 20, 21, 22]) await calis(w, h); assert.deepEqual(w.giden.map(x => x[0] + ' ' + x[1].tag).sort(), ['ali durt', 'ali gece', 'can gece'], 'yerel abonelik');
  w = kur(); w.v['sunucu/eski'] = { ...N(1, 1), gun: today - 1 }; w.v['sunucu/ali'] = N(1, 0); await calis(w, 14); assert.deepEqual(Object.keys(w.v).filter(y => y.startsWith('sunucu/')), ['sunucu/ali'], 'dünkü sayaç silinir, bugünkü durur');
  // Kalıcı hatalı tek abonelik her saat kırmızı yapmaz; çok hata ve hiç gönderim yoksa yapar
  { const n = async k => { const w = dunya(Object.assign({}, ...Array.from({ length: k }, (_, i) => U('u' + i)))); return saatlik({ db: w.db, send: async () => { throw { statusCode: 403 }; }, now: aksam, log: () => {} }); }; assert.deepEqual([await n(1), await n(5)], [0, 1], 'çıkış kodu'); }
  ok('saatlik: tarama saatleri, tekrar yok, gece yarısından sonra hiçbir şey, adımlar bağımsız');
}

// 7. sw.js: push ve tıklama
{
  const kod = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const sw = () => { const ol = {}, bild = [], depo = {}, acilan = [], SCOPE = 'https://ornek.github.io/piril/';
    const self = { addEventListener: (t, f) => ol[t] = f, registration: { scope: SCOPE, showNotification: async (t, o) => bild.push([t, o]) } };
    vm.runInNewContext(kod, { self, location: { origin: 'https://ornek.github.io' }, URL, Response, Request: class {}, Date, Math, caches: { open: async () => ({ match: async k => depo[k] && new Response(depo[k]), put: async (k, r) => { depo[k] = await r.text(); } }) }, clients: { matchAll: async () => [], openWindow: async u => acilan.push(u) } });
    const olay = async (t, o) => { let b; ol[t]({ waitUntil: x => b = x, ...o }); await b; };
    return { bild, depo, acilan, SCOPE, push: d => olay('push', { data: d === undefined ? null : { json: () => JSON.parse(d) } }), tikla: data => olay('notificationclick', { notification: { close() {}, data } }), sync: () => olay('periodicsync', { tag: 'hatirlat' }) }; };
  const n = new Date(), bugun = String(Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5));
  let s = sw(); await s.push('{"title":"Akımlı","body":"x","tag":"hatirlat"}'); assert.equal(s.depo.gonderildi, bugun, 'günlük hatırlatma kaydedilir');
  s = sw(); await s.push('{"body":"x"}'); assert.equal(s.depo.gonderildi, bugun, 'etiketsiz eski yük de günlük sayılır'); assert.equal(s.bild[0][1].tag, 'hatirlat');
  s = sw(); await s.push('{"body":"Ayşe seni dürttü","tag":"durt","url":"#ana"}'); assert.equal(s.depo.gonderildi, undefined, 'dürtme günlük hatırlatmayı susturmaz'); assert.equal(s.bild[0][1].tag, 'durt'); assert.equal(s.bild[0][1].data.url, '#ana');
  for (const d of ['null', '{', undefined, '5']) { s = sw(); await s.push(d); assert.equal(s.bild.length, 1, 'bozuk yükte de bildirim: ' + d); }
  for (const u of ['https://kotu.com/', '//kotu.com', 'javascript:alert(1)', 'https://ornek.github.io/baska/', '../baska/', 'https://ornek.github.io.kotu.com/piril/', 'data:text/html,x', 'http://[', 5, {}, null, undefined]) { s = sw(); await s.tikla(u === undefined ? undefined : { url: u }); assert.equal(s.acilan.length, 1); assert.ok(s.acilan[0].startsWith(s.SCOPE), u + ' → ' + s.acilan[0]); }
  s = sw(); await s.tikla({ url: '#ana' }); assert.equal(s.acilan[0], s.SCOPE + '#ana');
  ok('sw: push kaydı, bozuk yük, dış adrese gidilmez');
}
console.log('Hepsi geçti');
