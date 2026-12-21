// Sunucu bildirimleri (Web Push). GitHub Actions saatte bir çalıştırır (.github/workflows/hatirlat.yml):
//   run     günlük hatırlatma, TR 19-21: hedefini tutturmayan aboneye. Karar sw.js'teki reminderText ile aynıdır
//           (Android'de telefonun kendi yaptığı kontrol), metin ve sıklık iki yerde aynı kalsın diye oradan okunur.
//   durtme  arkadaşının dürttüğü kişiye, TR 09-23, günde en çok 3 bildirim.
//   gece    serisi bu gece tehlikede olana, TR 21-23, günde bir.
// Belgelerdeki her alan kullanıcıdan gelir, güvenilmez: tek bozuk belge ötekileri durduramaz.
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const sw = fs.readFileSync(new URL('sw.js', root), 'utf8').replace(/\r\n/g, '\n'), html = fs.readFileSync(new URL('index.html', root), 'utf8').replace(/\r\n/g, '\n');
const src = /function reminderText[\s\S]*?\n}\n/.exec(sw)[0];
export const reminderText = new Function(src + 'return reminderText;')();
export const GOAL = +/GOAL = (\d+)/.exec(html)[1];
export const GOALS = [.../GOALS = (\[.*\]),/.exec(html)[1].matchAll(/\[\d+, (\d+)/g)].map(m => +m[1]); // seçilebilir hedefler (XP)
export const VAPID_PUBLIC = /const VAPID = '([^']+)'/.exec(html)[1];
// Dürtme mesajları: durt.m bu listenin numarasıdır (js/arkadas.js ile aynı olmalı, tests/durtme-sunucu.mjs denetler).
export const MESAJ = ['Hadi bugünü de yap!', 'Seni bekliyorum, tek ders yeter.', 'Serini bozma, 3 dakikan var mı?', 'Bu hafta beni geçebilir misin?', 'Devreyi birlikte tamamlayalım!'];

// Türkiye saatiyle bugünün gün numarası (uygulamadaki dayNum ile aynı ölçek) ve saat.
export function trNow(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
  return { today: Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5, hour: +p.hour };
}
// "Bugün" diyen bildirim ertesi güne kalmasın: gece yarısına (TR) kalan saniye, en çok 6 saat.
const omur = now => Math.min(6 * 3600, 86400 - Math.floor(now / 1000 + 10800) % 86400);

// Bugün vadesi gelen tekrar sorusu (box[id] = [seviye, gün]); kutusu olmayan eski kayıtta wrong listesi.
const due = (st, today) => st.box && typeof st.box === 'object' ? Object.values(st.box).filter(v => Array.isArray(v) && v[1] <= today).length : Array.isArray(st.wrong) ? st.wrong.length : 0;
const durum = s => { try { const o = JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const etkin = (st, today) => st.last >= today || (Array.isArray(st.ak) && st.ak.includes(today));

// Abonelik adresi kullanıcı verisidir: yalnız bilinen bildirim sunucularına istek atılır (SSRF). Adres, denetlenen hâliyle kullanılır.
const UC = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)+(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/;
export function abone(p) {
  try {
    const { endpoint, keys } = JSON.parse(p), u = new URL(endpoint);
    if (u.protocol !== 'https:' || u.port || u.username || u.password || !UC.test(u.hostname)) return null;
    return { endpoint: u.href, keys: { p256dh: String(keys.p256dh), auth: String(keys.auth) } };
  } catch { return null; }
}
// Arkadaşın kendi yazdığı ad: görünmez, yön değiştiren ve satır sonu karakterleri atılır, en çok 20 karakter.
export const temizAd = v => typeof v === 'string' ? [...v.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, 20).join('').trim() : '';

// 20'şerli gruplar: yavaş uç noktalar bütün sırayı bekletmesin. Bir öğenin hatası yalnız kendisini düşürür.
async function herbiri(xs, out, fn) {
  for (let i = 0; i < xs.length; i += 20) await Promise.all(xs.slice(i, i + 20).map(async x => { try { await fn(x); } catch { out.fail++; } }));
}
// Gönderir; true = gitti. Süresi dolmuş abonelikte sildir() çağrılır. bekle: yanıt vermeyen uç nokta sınırı (ms).
async function teslim(out, sub, veri, now, { send, bekle = 15e3 }, sildir) {
  let z;
  try {
    await Promise.race([send(sub, JSON.stringify({ title: 'Akımlı', url: '#ana', ...veri }), omur(now)), new Promise((_, no) => { z = setTimeout(no, bekle, new Error('zaman aşımı')); })]);
    return true;
  } catch (e) {
    if (e?.statusCode !== 404 && e?.statusCode !== 410) { out.fail++; return false; }
    await sildir(); out.gone++; return false;
  } finally { clearTimeout(z); }
}
const say = () => ({ sent: 0, skip: 0, gone: 0, fail: 0 });

// docs: [{ id, s, p, ps }]; send(sub, payload, ttl) atar ya da { statusCode } ile hata fırlatır; update(id, alanlar).
export async function run({ docs, update, now = new Date(), rnd = Math.random, ...g }) {
  const { today, hour } = trNow(now), out = say();
  await herbiri(docs, out, async d => {
    const st = durum(d.s), sub = abone(d.p);
    if (!st || !sub || durum(d.p).yerel) { out.skip++; return; } // yerel: bu telefon günlük hatırlatmayı kendisi yapıyor (index.html pushArm)
    const sum = { rem: st.rem, day: st.day, dayXp: st.dayXp, goal: GOALS.includes(st.goal) ? st.goal : GOAL, last: st.last, streak: st.streak, freeze: st.freeze, wrong: due(st, today) };
    const body = reminderText(sum, today, hour, typeof d.ps === 'number' ? d.ps : null, rnd());
    if (!body) { out.skip++; return; }
    if (await teslim(out, sub, { body, tag: 'hatirlat' }, now, g, () => update(d.id, { p: '' }))) { await update(d.id, { ps: today }); out.sent++; }
  });
  return out;
}

// sunucu/{uid} = { gun, durt: o gün giden dürtme bildirimi, gece: gece uyarısı gitti mi }. Kurallarda tanımsız yol: istemci ne okur ne yazar.
// users belgesinde durmaz: sunucunun eklediği alan, kuralların eski sürümünde kullanıcının kendi yedeğini reddettirirdi.
const sayac = async (oku, uid, today) => { const v = await oku('sunucu/' + uid); return v?.gun === today ? { gun: today, durt: +v.durt || 0, gece: +v.gece || 0 } : { gun: today, durt: 0, gece: 0 }; };

// durt: bugünün gon=false belgeleri [{ id, f, k, gun, m, gon }]; oku(yol) belge verisi ya da null; yaz(yol, alanlar).
// gon = true "işi bitti" demektir (bildirildi ya da bildirilmeyecek); geçici hatada false kalır, sonraki saat yeniden denenir.
export async function durtme({ durt, oku, yaz, now = new Date(), ...g }) {
  const { today, hour } = trNow(now), out = say(), alici = new Map();
  if (hour < 9) return out;
  for (const d of durt) if (d && typeof d.f === 'string' && typeof d.k === 'string' && d.id === d.f + '_' + d.k && d.gun === today && d.gon === false) alici.set(d.k, [...alici.get(d.k) || [], d]);
  await herbiri([...alici], out, async ([k, ds]) => {
    const u = await oku('users/' + k), st = durum(u?.s), sub = abone(u?.p), n1 = await sayac(oku, k, today);
    const bitti = xs => Promise.all(xs.map(d => yaz('durt/' + d.id, { gon: true })));
    if (!st || !sub || st.dd === false || etkin(st, today) || n1.durt >= 3) { out.skip++; await bitti(ds); return; }
    const dost = await Promise.all(ds.map(({ f }) => oku('dost/' + (f < k ? f + '_' + k : k + '_' + f))));
    const gecerli = ds.filter((d, i) => dost[i]);
    if (!gecerli.length) { out.skip++; await bitti(ds); return; }
    const ilk = gecerli[0], ad = temizAd((await oku('pub/' + ilk.f))?.ad) || 'Bir arkadaşın', n = gecerli.length;
    const body = n > 1 ? `${ad} ve ${n - 1} arkadaşın seni dürttü. ${MESAJ[0]}` : `${ad} seni dürttü: ${MESAJ[ilk.m] || MESAJ[0]}`;
    if (!await teslim(out, sub, { body, tag: 'durt' }, now, g, () => yaz('users/' + k, { p: '' }))) return;
    out.sent++; n1.durt++;
    await yaz('sunucu/' + k, n1); await bitti(ds);
  });
  return out;
}

// docs: [{ id, s, p }]; dostlar(uid): arkadaş uid'leri.
export async function gece({ docs, dostlar, oku, yaz, now = new Date(), ...g }) {
  const { today, hour } = trNow(now), out = say();
  if (hour < 21) return out;
  await herbiri(docs, out, async d => {
    const st = durum(d.s), sub = abone(d.p), gap = today - st?.last;
    const canli = gap === 1 || (gap === 2 && st.freeze);
    if (!st || !sub || !st.rem || st.gece === false || etkin(st, today) || !canli || !Number.isInteger(st.streak) || st.streak < 2) { out.skip++; return; }
    const n1 = await sayac(oku, d.id, today);
    if (n1.gece) { out.skip++; return; }
    let ad = ''; // bugünü gerçekten tamamlamış bir arkadaş; okunamazsa uyarı onsuz gider
    try {
      for (const f of (await dostlar(d.id)).slice(0, 20)) {
        const b = await oku('pub/' + f);
        if (b?.gun === today && b.mask & 1 && (ad = temizAd(b.ad))) break;
      }
    } catch {}
    // Dün çalışmış ve dondurma hakkı olan kişinin serisi bu gece bitmez: doğrusu söylenir.
    const seri = gap === 1 && st.freeze ? `Bugün boş geçerse ${st.streak} günlük serin dondurma hakkını harcar.` : `${st.streak} günlük serin gece yarısı bitiyor.`;
    const body = ad ? `${ad} bugünü tamamladı. ${seri}` : `${seri} Tek kısa ders yeter.`;
    if (!await teslim(out, sub, { body, tag: 'gece' }, now, g, () => yaz('users/' + d.id, { p: '' }))) return;
    n1.gece = 1; await yaz('sunucu/' + d.id, n1); out.sent++;
  });
  return out;
}

// Saatlik çalışma. db: firebase-admin Firestore; elle: Actions'tan elle başlatıldı (günlük hatırlatma 19'dan önce de denenir).
export async function saatlik({ db, send, now = new Date(), elle = false, log = console.log }) {
  const { today, hour } = trNow(now), simdi = new Set(); let sent = 0, fail = 0, hata = 0;
  if (hour < 9) { log('Gece yarısından sonra bildirim gönderilmez.'); return 0; }
  const oku = async yol => (await db.doc(yol).get()).data() || null;
  // Bu çalışmada bildirim alan kişiye aynı anda ikincisi gitmez; sonraki saat yeniden bakılır.
  const yaz = (yol, f) => {
    const [kol, id] = yol.split('/');
    if (f.ps || kol === 'sunucu') simdi.add(id);
    return kol === 'sunucu' ? db.doc(yol).set(f) : db.doc(yol).update(f); // sayaç belgesi henüz olmayabilir; ötekiler silindiyse yeniden doğmasın
  };
  const belgeler = s => s.docs.map(x => ({ ...x.data(), id: x.id }));
  const adim = async (ad, fn) => {
    try { const o = await fn(); sent += o.sent; fail += o.fail; log(`${ad}: gönderilen ${o.sent}, gerek yok ${o.skip}, süresi dolan ${o.gone}, hata ${o.fail}`); }
    catch (e) { hata++; log(`::error::${ad}: ${e.message}`); }
  };
  // İki eşitlik süzgeci: birleşik dizin gerekmez.
  await adim('Dürtme', async () => durtme({ durt: belgeler(await db.collection('durt').where('gun', '==', today).where('gon', '==', false).get()), oku, yaz, send, now }));
  if (hour >= 19 || elle) {
    let docs = [];
    await adim('Günlük hatırlatma', async () => {
      docs = belgeler(await db.collection('users').where('p', '>', '').get());
      return run({ docs: docs.filter(d => !simdi.has(d.id)), send, now, update: (id, f) => yaz('users/' + id, f) });
    });
    await adim('Gece uyarısı', () => gece({ docs: docs.filter(d => !simdi.has(d.id)), oku, yaz, send, now,
      dostlar: async uid => (await db.collection('dost').where('u', 'array-contains', uid).limit(20).get()).docs.flatMap(x => x.data().u.filter(v => v !== uid)) }));
  }
  await adim('Eski sayaçlar', async () => { // silinen hesapların sayacı da burada gider
    const l = (await db.collection('sunucu').where('gun', '<', today).limit(200).get()).docs;
    await Promise.all(l.map(x => db.doc('sunucu/' + x.id).delete())); return say();
  });
  // Bir iki kullanıcının bozuk aboneliği (kalıcı 403) işi her saat kırmızı yapmasın: uyarı yazılır. Çok hata ve hiç gönderim yoksa gerçek arızadır.
  if (fail && !sent) log(`::warning::${fail} bildirim gönderilemedi, giden yok.`);
  return hata || (fail >= 5 && !sent) ? 1 : 0;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const { initializeApp, cert } = await import('firebase-admin/app'), { getFirestore } = await import('firebase-admin/firestore'), { default: webpush } = await import('web-push');
  initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SA)) });
  webpush.setVapidDetails('https://abfagur2020-collab.github.io/piril/', VAPID_PUBLIC, process.env.VAPID_PRIVATE);
  process.exitCode = await saatlik({ db: getFirestore(), elle: process.env.GITHUB_EVENT_NAME === 'workflow_dispatch',
    send: (sub, payload, TTL) => webpush.sendNotification(sub, payload, { TTL, urgency: 'normal', timeout: 15e3 }) });
}
