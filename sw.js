// KURAL: CHANGELOG'a yeni sürüm eklendiğinde bu önbellek sürümünü de artır.
// Sayfa ağdan önce denenir (3 sn), olmazsa önbellekten açılır; internet varken her açılış en yeni sürümdür.
const CACHE = 'piril-v2.11.0';
const FILES = [
  './',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './js/offline-sync.js',
  './js/haptics.js',
  './js/spaced-rep.js',
  './js/streak.js',
  './js/reminders.js',
  './js/telemetry.js',
  './js/circuits.js',
  './js/units.js',
  './js/question-gen.js',
  './js/siklar.js',
  './js/calc.js',
  './privacy.html',
  './kosullar.html',
  './js/native-auth.js',
  './js/telemetry-bridge.js',
  './js/tools.js',
  './js/placement.js',
  './js/weakness.js',
  './js/interview-sim.js',
  './js/scope-sim.js',
  './js/dalga-devre.js',
  './js/dalga-mulakat.js',
  './js/dalga-sorular.js',
  './js/ariza.js',
  './js/dinle.js',
  './js/hazirlik.js',
  './js/cv-interview.js',
  './js/interview-video.js',
  './js/ui-kit.js',
  './js/arkadas.js',
  './js/gunluk.js',
  './js/pro.js',
  './audio/tr/piril_intro.mp3',
  './audio/tr/piril_guc_1.mp3',
  './audio/tr/piril_motor_1.mp3',
  './audio/tr/piril_outro.mp3',
  './img/piril-3d-idle.jpg',
  './img/piril-3d-talk.jpg'
];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => { return self.skipWaiting(); })
));
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('piril-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const u = new URL(e.request.url);
  if (e.request.mode === 'navigate') {
    // Yalnız uygulama kabuğu './' anahtarına yazılır; privacy.html ve en/ gibi başka sayfalar kabuğu ezmez.
    const kok = new URL('./', location).pathname, shell = u.pathname === kok || u.pathname === kok + 'index.html';
    const key = shell ? './' : e.request;
    const net = fetch(e.request.url, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw r;
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(key, copy));
      return r;
    });
    const late = new Promise((_, no) => setTimeout(no, 3000));
    e.respondWith(Promise.race([net, late]).catch(() => caches.match(key, { cacheName: CACHE, ignoreSearch: true }).then(r => r || net)));
    return;
  }
  // Betikler ağdan önce denenir (3 sn): yeni HTML eski önbellekteki JS ile çalışmasın.
  if (e.request.destination === 'script') {
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw r;
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    });
    const late = new Promise((_, no) => setTimeout(no, 3000));
    e.respondWith(Promise.race([net, late]).catch(() => caches.match(e.request, { cacheName: CACHE, ignoreSearch: true }).then(r => r || net)));
    return;
  }
  // Modüller, ikonlar ve manifest önbellekten gelir, arkadan yenilenir; eski kopya bir sonraki açılışta düzelir.
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.match(e.request, { cacheName: CACHE, ignoreSearch: true }).then(r => r || net));
});

/* ---------- Hatırlatıcı: tarayıcı arka planda çağırır (Android, kurulu uygulama) ---------- */
function isBeforeReminderTime(remTime, hour, minute) {
  if (typeof remTime !== 'string') return false;
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(remTime.trim());
  if (!m) return false;
  return hour * 60 + minute < +m[1] * 60 + +m[2];
}
// d: sayfanın yazdığı özet, sent: son bildirimin günü. Gönderilmeyecekse null döner.
function reminderText(d, today, hour, sent, rnd) {
  if (!d || !d.rem || hour < 9 || hour >= 22) return null;
  if (sent != null && today - sent < d.rem) return null;
  const xp = d.day === today ? d.dayXp : 0;
  if (xp >= d.goal) return null;
  const gap = today - d.last, alive = d.last >= 0 && (gap <= 1 || (gap === 2 && d.freeze));
  if (alive && gap >= 1 && d.streak > 1) return `${d.streak} günlük serin var. Bugün bir ders çöz, bozulmasın.`;
  if (xp > 0) return `Hedefe ${d.goal - xp} XP kaldı. Kısa bir ders yeter.`;
  if (d.wrong > 0) return `Tekrar kutunda ${d.wrong} soru seni bekliyor.`;
  const any = ['Bugün daha devre kurmadın. 3 dakikan var mı?', 'Kondansatör dolu, sıra sende: günün dersi hazır.', 'Elektronlar seni bekliyor. Kısa bir ders?', 'Bugünkü akımını almadın. Bir ders, 3 dakika.'];
  return any[Math.floor(rnd * any.length)];
}
async function remind() {
  const c = await caches.open('akimli-durum'), r = await c.match('durum'), s = await c.match('gonderildi');
  const d = r && await r.json();
  const now = new Date(), today = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
  if (d?.remTime && isBeforeReminderTime(d.remTime, now.getHours(), now.getMinutes())) return;
  const body = reminderText(d, today, now.getHours(), s ? +(await s.text()) : null, Math.random());
  if (!body) return;
  await self.registration.showNotification('Akımlı', { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'hatirlat' });
  await c.put('gonderildi', new Response(String(today)));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'hatirlat') e.waitUntil(remind()); });
// Arka plan senkronizasyonu: bağlantı dönünce açık sayfalara kuyruğu boşaltma mesajı iletir.
self.addEventListener('sync', e => {
  if (e.tag !== 'akimli-sync') return;
  e.waitUntil(clients.matchAll({ type: 'window' }).then(ws => {
    for (const w of ws) w.postMessage({ type: 'AKIMLI_SYNC_REQUEST' });
  }));
});
// Sunucudan gelen bildirim (hatırlatma, dürtme, gece uyarısı): her push bir bildirim göstermek zorunda (userVisibleOnly).
self.addEventListener('push', e => {
  let d; try { d = e.data.json(); } catch {}
  d = d || {};
  const tag = d.tag === 'durt' || d.tag === 'gece' ? d.tag : 'hatirlat';
  const goster = self.registration.showNotification(d.title || 'Akımlı', { body: d.body || 'Bugünkü dersin seni bekliyor.', icon: 'icon-192.png', badge: 'icon-192.png', tag, data: { url: d.url } });
  // Günlük hatırlatma sunucudan geldiyse remind() aynı gün ikincisini göstermesin.
  const now = new Date(), kaydet = tag === 'hatirlat' && caches.open('akimli-durum').then(c => c.put('gonderildi', new Response(String(Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5))))).catch(() => {});
  e.waitUntil(Promise.all([goster, kaydet]));
});
// Yalnız uygulamanın kendi adresi açılır; yükteki başka adres yok sayılır. Açık pencere varsa süren ders bozulmasın diye yalnız öne gelir.
function guvenliAdres(url) {
  const kok = self.registration.scope;
  try { const u = new URL(url || './', kok).href; return u.startsWith(kok) ? u : kok; } catch { return kok; }
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(w => w.length ? w[0].focus() : clients.openWindow(guvenliAdres(e.notification.data?.url))));
});
