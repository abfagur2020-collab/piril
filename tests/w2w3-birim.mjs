// Hafta 2 & 3 modül birim testleri: offline kuyruk & senkronizasyon, haptic köprüsü, SM-2 öncelikli tekrar,
// seri dondurma & saat dilimine dayanıklı gün geçişi, hatırlatma saat seçimi, telemetri & hata yakalama.
// Çalıştır: node tests/w2w3-birim.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Sahte localStorage & minimal tarayıcı global'leri
function createMemoryStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    clear: () => m.clear(),
    _map: m
  };
}

globalThis.localStorage = createMemoryStorage();
const navMock = { vibrate: undefined };
Object.defineProperty(globalThis, 'navigator', { value: navMock, configurable: true, writable: true });
globalThis.matchMedia = () => ({ matches: false });

const OfflineSync = require('../js/offline-sync.js');
const Haptics = require('../js/haptics.js');
const SR = require('../js/spaced-rep.js');
const Streak = require('../js/streak.js');
const Reminders = require('../js/reminders.js');
const Telemetry = require('../js/telemetry.js');

// 1. Offline-First & Sync Queue
{
  localStorage.clear();
  OfflineSync.resetForTests();

  const units = Array.from({ length: 12 }, (_, i) => ({ name: 'U' + (i + 1) }));
  const lessons = Array.from({ length: 42 }, (_, i) => ({ id: `${Math.floor(i / 4) + 1}-${(i % 4) + 1}`, unit: Math.floor(i / 4), name: 'D' + (i + 1), z: 1, qs: Array(6).fill({}) }));
  const questions = Object.fromEntries(Array.from({ length: 248 }, (_, i) => ['q-' + (i + 1), { t: 'mc', c: i < 40 ? [['R', 0, 0, 10, 0]] : null }]));
  const terms = [['Akım', 'akım*', 'Tanım']];

  const meta = await OfflineSync.seedContent({ units, lessons, questions, terms });
  assert.equal(meta.unitCount, 12);
  assert.equal(meta.lessonCount, 42);
  assert.equal(meta.questionCount, 248);
  assert.equal(meta.circuitCount, 40);
  assert.ok(meta.version.startsWith('v1-'));
  assert.equal(OfflineSync.getContentMeta().version, meta.version);

  // Kuyruğa ekleme ve snapshot birleştirme
  OfflineSync.enqueue('state_snapshot', { xp: 10 }, { day: 100 });
  OfflineSync.enqueue('lesson_complete', { lid: '1-1' }, { day: 100 });
  const snap2 = OfflineSync.enqueue('state_snapshot', { xp: 24 }, { day: 100 });
  const pending = OfflineSync.getPending();
  assert.equal(pending.length, 2, 'ardışık snapshotlar birleşir, ayrık olay korunur');
  assert.equal(pending[1].payload.xp, 24);

  // Offline iken flush atlanır ve kuyruk korunur
  const skipped = await OfflineSync.flush({ isOnline: false, canSync: true, syncFn: async () => { throw new Error('çağrılmamalı'); } });
  assert.deepEqual(skipped, { flushed: 0, pending: 2, skipped: true });
  assert.equal(OfflineSync.peekCount(), 2);

  // Senkronizasyon hata verirse deneme sayısı artar ve kuyruk korunur
  const failed = await OfflineSync.flush({ isOnline: true, canSync: true, syncFn: async () => { throw new Error('network timeout'); } });
  assert.equal(failed.flushed, 0);
  assert.equal(failed.pending, 2);
  assert.equal(OfflineSync.getPending()[0].attempts, 1);
  assert.match(OfflineSync.getPending()[0].lastError, /network timeout/);

  // Bağlantı gelip senkronizasyon başarılı olunca kuyruk temizlenir (ancak flush sırasında eklenen yeni rev korunur)
  const flushed = await OfflineSync.flush({
    isOnline: true,
    canSync: true,
    syncFn: async q => {
      assert.equal(q.length, 2);
      // Flush sürerken yeni bir değişiklik kuyruğa girerse silinmemeli!
      OfflineSync.enqueue('state_snapshot', { xp: 30 }, { day: 100 });
    }
  });
  assert.equal(flushed.flushed, 2);
  assert.equal(flushed.rev, snap2.rev);
  assert.equal(OfflineSync.peekCount(), 1);
  assert.equal(OfflineSync.getPending()[0].payload.xp, 30);

  // Bozuk localStorage JSON'u çökertmez
  localStorage.setItem(OfflineSync.LS_QUEUE, '{bozuk');
  assert.deepEqual(OfflineSync.getPending(), []);
  console.log('ok  offline-sync birim testleri');
}

// 2. Haptics Soyutlaması (Web Vibration + Capacitor Haptics)
{
  const vibs = [];
  navMock.vibrate = p => { vibs.push(p); return true; };
  globalThis.Capacitor = undefined;

  assert.equal(Haptics.isNative(), false);
  assert.equal(Haptics.trigger('correct', { enabled: true }), true);
  assert.equal(Haptics.trigger('wrong', { enabled: true }), true);
  assert.equal(Haptics.trigger('lesson_complete', { enabled: true }), true);
  assert.deepEqual(vibs, [[12], [20, 40, 20], [15, 50, 25]]);

  // Kullanıcı ayarı kapalıyken titreşim çalışmaz
  assert.equal(Haptics.trigger('correct', { enabled: false }), false);
  assert.equal(vibs.length, 3);

  // Azaltılmış hareket açıkken titreşim çalışmaz
  globalThis.matchMedia = () => ({ matches: true });
  assert.equal(Haptics.trigger('correct', { enabled: true }), false);
  globalThis.matchMedia = () => ({ matches: false });

  // Capacitor Plugins.Haptics varken önceliklidir
  const capCalls = [];
  globalThis.Capacitor = {
    Plugins: {
      Haptics: {
        impact: async o => capCalls.push(['impact', o.style]),
        notification: async o => capCalls.push(['notification', o.type]),
        vibrate: async o => capCalls.push(['vibrate', o.duration])
      }
    }
  };
  assert.equal(Haptics.isNative(), true);
  Haptics.impact('medium', { enabled: true });
  Haptics.notification('error', { enabled: true });
  Haptics.trigger('lesson_complete', { enabled: true });
  assert.deepEqual(capCalls, [['impact', 'MEDIUM'], ['notification', 'ERROR'], ['vibrate', 90]]);
  globalThis.Capacitor = undefined;
  console.log('ok  haptics birim testleri');
}

// 3. SM-2 Aralıklı Tekrar ve Önceliklendirme
{
  assert.equal(SR.qualityFromAttempt(false, 0), 1);
  assert.equal(SR.qualityFromAttempt(true, 2), 3);
  assert.equal(SR.qualityFromAttempt(true, 1), 4);
  assert.equal(SR.qualityFromAttempt(true, 0), 5);

  let e = SR.updateSM2(null, 1, 100); // yanlış -> lapse 1, ef 2.3, ivl 0
  assert.deepEqual(e, { ef: 2.3, rep: 0, ivl: 0, lapses: 1, last: 100, q: 1 });
  e = SR.updateSM2(e, 5, 100); // 1. doğru -> ivl 1, ef +0.1 = 2.4
  assert.deepEqual(e, { ef: 2.4, rep: 1, ivl: 1, lapses: 1, last: 100, q: 5 });
  e = SR.updateSM2(e, 4, 101); // 2. doğru -> ivl 3, ef 2.4
  assert.deepEqual(e, { ef: 2.4, rep: 2, ivl: 3, lapses: 1, last: 101, q: 4 });
  e = SR.updateSM2(e, 5, 104); // 3. doğru -> ivl 7, ef 2.5
  assert.deepEqual(e, { ef: 2.5, rep: 3, ivl: 7, lapses: 1, last: 104, q: 5 });
  e = SR.updateSM2(e, 5, 111); // 4. doğru -> ivl round(7 * 2.5) = 18
  assert.equal(e.ivl, 18);

  // Öncelik sırası: gecikmiş + çok hatalı soru önde
  const box = {
    '1-1-1': [1, 105], // vadesi bugün, 1 hata
    '1-1-2': [0, 102], // 3 gün gecikmiş, 3 hata
    '1-1-3': [2, 104], // 1 gün gecikmiş, 1 hata
    '1-1-4': [1, 108]  // vadesi gelmedi
  };
  const sr = {
    '1-1-1': { ef: 2.5, rep: 1, ivl: 1, lapses: 1, last: 104, q: 4 },
    '1-1-2': { ef: 1.7, rep: 0, ivl: 0, lapses: 3, last: 102, q: 1 },
    '1-1-3': { ef: 2.3, rep: 2, ivl: 3, lapses: 1, last: 101, q: 4 }
  };
  const ordered = SR.prioritizeDue(box, sr, 105, { '1-1-1': { z: 1 }, '1-1-2': { z: 2 }, '1-1-3': { z: 3 } });
  assert.deepEqual(ordered, ['1-1-2', '1-1-3', '1-1-1']);
  assert.match(SR.describeItem(box['1-1-2'], sr['1-1-2'], 105).badge, /Gecikmiş \(3 gün\)/);

  // mergeSR: zayıf EF/rep ve yüksek lapse kazanır
  const merged = SR.mergeSR(
    { '1-1-2': { ef: 2.4, rep: 2, ivl: 3, lapses: 1, last: 101, q: 4 } },
    { '1-1-2': { ef: 1.8, rep: 0, ivl: 0, lapses: 3, last: 102, q: 1 } },
    { '1-1-2': [0, 102] }
  );
  assert.deepEqual(merged['1-1-2'], { ef: 1.8, rep: 0, ivl: 0, lapses: 3, last: 102, q: 1 });

  // weakTopics: S.sr (lapses & ef) verisinden en çok takılınan 3 konuyu ve ünite pratiği ID'lerini çıkarır
  const sampleUnits = [{ name: 'Temel' }, { name: 'Devreler' }, { name: 'BJT' }, { name: 'Op-amp' }];
  const sampleLessons = [
    { id: '1-1', unit: 0, name: 'Yük', qs: [{}, {}, {}] },
    { id: '2-1', unit: 1, name: 'Thévenin', qs: [{}, {}, {}, {}] },
    { id: '2-2', unit: 1, name: 'Süperpozisyon', qs: [{}, {}, {}] },
    { id: '3-1', unit: 2, name: 'Kutuplama', qs: [{}, {}, {}, {}] },
    { id: '4-1', unit: 3, name: 'Eviren', qs: [{}, {}, {}] }
  ];
  const weak = SR.weakTopics({
    sr: {
      '1-1-1': { ef: 2.3, lapses: 1, rep: 0, ivl: 0, last: 100, q: 1 },
      '2-1-2': { ef: 1.4, lapses: 5, rep: 0, ivl: 0, last: 100, q: 1 },
      '3-1-1': { ef: 1.7, lapses: 3, rep: 0, ivl: 0, last: 100, q: 1 },
      '4-1-1': { ef: 2.1, lapses: 2, rep: 0, ivl: 0, last: 100, q: 1 }
    },
    box: { '2-1-2': [0, 98], '3-1-1': [0, 99] },
    lessons: sampleLessons,
    units: sampleUnits,
    today: 105,
    limit: 3,
    maxPractice: 5
  });
  assert.deepEqual(weak.map(x => x.lid), ['2-1', '3-1', '4-1']);
  assert.equal(weak[0].totalLapses, 5);
  assert.equal(weak[0].minEf, 1.4);
  assert.equal(weak[0].practiceIds.length, 5);
  assert.equal(weak[0].practiceIds[0], '2-1-2');
  assert.ok(weak[0].practiceIds.every(id => id.startsWith('2-')));
  console.log('ok  spaced-rep (SM-2) birim testleri');
}

// 4. Seri Dondurma & Saat Dilimine Dayanıklı Gün Hesaplaması
{
  // DST günü testi (29 Mart 2026 Avrupa yaz saati ve 1 Kasım 2026 ABD kış saati)
  const d1 = Streak.dayNum(new Date(2026, 2, 28, 23, 55));
  const d2 = Streak.dayNum(new Date(2026, 2, 29, 0, 5));
  const d3 = Streak.dayNum(new Date(2026, 2, 30, 0, 5));
  assert.equal(d2 - d1, 1);
  assert.equal(d3 - d2, 1);

  // Jeton ile satın alma ve maks 2 stok
  const s = { coins: 100, freeze: true, freezeStock: 0, refill: 0, last: 100, streak: 5, bestStreak: 5, lastActiveTs: 1000 };
  assert.equal(Streak.totalFreezes(s), 1);
  const b1 = Streak.buyFreeze(s);
  assert.equal(b1.ok, true);
  assert.equal(s.coins, 60);
  assert.equal(s.freezeStock, 1);
  assert.equal(Streak.totalFreezes(s), 2);
  // Maksimum 2 hakta yeni alım reddedilir
  const b2 = Streak.buyFreeze(s);
  assert.equal(b2.ok, false);
  assert.equal(b2.reason, 'max_stock');
  assert.equal(s.coins, 60);

  // 1 gün kaçırınca (gap === 2): önce aktif hak harcanır, freezeStock anında yerine geçer!
  const t0 = Date.UTC(2026, 10, 1, 20, 0);
  s.lastActiveTs = t0;
  Streak.touchStreak(s, 102, t0 + 48 * 3600 * 1000);
  assert.equal(s.streak, 6);
  assert.equal(s.freeze, true, 'yedek stok anında aktif hakka geçti');
  assert.equal(s.freezeStock, 0);
  assert.equal(s.refill, 0);

  // Yedek yokken 1 gün daha kaçırınca aktif hak tükenir ve 7 günlük dolum başlar
  Streak.touchStreak(s, 104, t0 + 96 * 3600 * 1000);
  assert.equal(s.streak, 7);
  assert.equal(s.freeze, false);
  assert.equal(s.refill, 7);

  // Yetersiz jeton (< 40) ile satın alma reddedilir
  s.coins = 39;
  const b3 = Streak.buyFreeze(s);
  assert.equal(b3.ok, false);
  assert.equal(b3.reason, 'insufficient_coins');
  assert.equal(b3.need, 1);

  // Yeterli jetonla hakkı yokken alınca doğrudan freeze=true olur
  s.coins = 45;
  const b4 = Streak.buyFreeze(s);
  assert.equal(b4.ok, true);
  assert.equal(s.coins, 5);
  assert.equal(s.freeze, true);
  assert.equal(s.refill, 0);

  // Saat dilimi sıçraması koruması: doğuya uçup takvim 2 gün atlasa bile < 42 gerçek saatte freeze yanmaz!
  const tzState = { streak: 10, bestStreak: 10, last: 200, lastActiveTs: 1_700_000_000_000, freeze: true, freezeStock: 0, refill: 0 };
  assert.equal(Streak.effectiveGap(tzState, 202, 1_700_000_000_000 + 20 * 3600 * 1000), 1);
  Streak.touchStreak(tzState, 202, 1_700_000_000_000 + 20 * 3600 * 1000);
  assert.equal(tzState.streak, 11);
  assert.equal(tzState.freeze, true, 'saat dilimi atlamasında dondurma harcanmadı');

  // Batıya uçunca (today < last): seri bozulmaz, last geri gitmez
  assert.equal(Streak.effectiveGap(tzState, 201, 1_700_000_000_000 + 25 * 3600 * 1000), 0);
  assert.equal(Streak.liveStreak(tzState, 201, 1_700_000_000_000 + 25 * 3600 * 1000), 11);
  console.log('ok  streak & timezone birim testleri');
}

// 5. Günlük Hatırlatma Saati & Capacitor LocalNotifications + sw.js
{
  assert.deepEqual(Reminders.parseTime('08:30'), { hour: 8, minute: 30, text: '08:30' });
  assert.deepEqual(Reminders.parseTime('99:99'), { hour: 20, minute: 0, text: '20:00' });
  assert.equal(Reminders.isValidTime('21:45'), true);
  assert.equal(Reminders.isValidTime('24:00'), false);

  const now = new Date(2026, 11, 7, 18, 0, 0);
  const t1 = Reminders.nextTriggerAt('20:30', now, false, 1);
  assert.equal(t1.getDate(), 7); assert.equal(t1.getHours(), 20); assert.equal(t1.getMinutes(), 30);
  const t2 = Reminders.nextTriggerAt('17:00', now, false, 1);
  assert.equal(t2.getDate(), 8); assert.equal(t2.getHours(), 17);
  const t3 = Reminders.nextTriggerAt('20:30', now, true, 2);
  assert.equal(t3.getDate(), 9);

  // Capacitor LocalNotifications mock testi
  const lnLog = [];
  globalThis.Capacitor = {
    Plugins: {
      LocalNotifications: {
        checkPermissions: async () => ({ display: 'granted' }),
        cancel: async o => lnLog.push(['cancel', o.notifications[0].id]),
        schedule: async o => lnLog.push(['schedule', o.notifications[0].schedule.on])
      }
    }
  };
  const r = await Reminders.syncSchedule({ rem: 1, remTime: '09:15', ask: false });
  assert.equal(r.mode, 'capacitor');
  assert.equal(r.status, 'capacitor');
  assert.deepEqual(lnLog, [['cancel', 1001], ['schedule', { hour: 9, minute: 15 }]]);
  globalThis.Capacitor = undefined;

  // sw.js isBeforeReminderTime doğrulaması
  const swText = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const fnSrc = /function isBeforeReminderTime[\s\S]*?\n}\n/.exec(swText)[0];
  const isBefore = new Function(fnSrc + 'return isBeforeReminderTime;')();
  assert.equal(isBefore('20:30', 19, 59), true);
  assert.equal(isBefore('20:30', 20, 29), true);
  assert.equal(isBefore('20:30', 20, 30), false);
  assert.equal(isBefore('20:30', 21, 0), false);
  console.log('ok  reminders & sw.js saat birim testleri');
}

// 6. Telemetri & Hata Yakalama
{
  localStorage.clear();
  Telemetry.resetForTests();
  const sum = Telemetry.emptySummary();

  Telemetry.track('onboarding_complete', { email: 'gizli@ornek.com', note: '<script>x</script>' }, sum);
  Telemetry.track('lesson_start', { lid: '1-1' }, sum);
  Telemetry.track('lesson_complete', { lid: '1-1', xpGain: 40 }, sum);
  Telemetry.captureError(new Error('Test hatası user@ornek.com'), 'unhandledrejection', {}, sum);

  assert.deepEqual(sum, { ob: 1, ls: 1, lc: 1, lq: 0, rs: 0, rc: 0, sf: 0, err: 1 });
  const rep = Telemetry.getFunnelReport();
  assert.equal(rep.totalEvents, 4);
  assert.equal(rep.totalErrors, 1);
  assert.equal(rep.lessonCompletionRate, 100);
  assert.doesNotMatch(JSON.stringify(rep), /gizli@ornek\.com|user@ornek\.com|<script>/, 'PII ve HTML temizlenir');

  // Ring-buffer taşma sınırı
  for (let i = 0; i < 120; i++) Telemetry.track('answer_submit', { i }, sum);
  for (let i = 0; i < 40; i++) Telemetry.captureError(new Error('E' + i), 'error', {}, sum);
  const rep2 = Telemetry.getFunnelReport();
  assert.equal(rep2.totalEvents, Telemetry.MAX_EVENTS);
  assert.equal(rep2.totalErrors, Telemetry.MAX_ERRORS);

  const m = Telemetry.mergeSummary({ ob: 1, ls: 3, lc: 2, err: 1 }, { ob: 0, ls: 2, lc: 4, err: 2 });
  assert.deepEqual(m, { ob: 1, ls: 3, lc: 4, lq: 0, rs: 0, rc: 0, sf: 0, err: 2 });
  console.log('ok  telemetry & error tracking birim testleri');
}

// 7. Capacitor Android kabuğu ve eklenti yapılandırma tutarlılığı
{
  const capCfg = JSON.parse(fs.readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const manifest = fs.readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  assert.equal(capCfg.appId, 'com.akimli.piril');
  assert.equal(capCfg.webDir, 'www');
  assert.equal(capCfg.server?.androidScheme, 'https');
  assert.ok(pkg.dependencies['@capacitor/android'] && pkg.dependencies['@capacitor/haptics'] && pkg.dependencies['@capacitor/local-notifications']);
  assert.match(manifest, /android\.permission\.VIBRATE/);
  assert.match(manifest, /android\.permission\.POST_NOTIFICATIONS/);
  console.log('ok  Capacitor Android yapılandırma birim testleri');
}

console.log('Hepsi geçti');
