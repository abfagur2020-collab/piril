// Hesap makinesi: calc() güvenli çözücü (öncelik, parantez, SI önekleri, paralel ∥, ×10^n, √, ², π; Hata/Tanımsız),
// SI biçimi; arayüz yalnız "Hesapla" sorularında, tuş sesi, klavye, Cevaba yaz → Doğru, Esc ile odak geri döner.
// Çalıştır: node tests/hesap.mjs [ekran-görüntüsü-klasörü]
import './_profil.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href, shots = process.argv[2];
const browser = await chromium.launch(), errors = [];
const near = (a, b, m) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.abs(b) + 1e-30, `${m}: ${a} ≠ ${b}`);
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: shots ? 2 : 1 });
  await page.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);

  // (a) calc birim testleri
  const r = await page.evaluate(() => Object.fromEntries(['2+3×4', '(2+3)×4', '−3+5', '-(2+3)', '4,7k', '2k∥3k', '1∥1∥1', '12/(2k)', '12÷2k', '1,6×10^-19', '1,6×10^−19', '√16', '3²', '1÷(8)',
    'π', '2π', '2^10', '10^−3', '3,3k×1,5m', '22µ+10µ', '2*3', '1.5+1,5', '(2+3', '1÷0', '0÷0', '1∥−1', '√−4', '2+', '(()', ')', '', '×3', '2,,3', 'abc', '1e5', '0∥0']
    .map(s => [s, calc(s)])));
  const ok = { '2+3×4': 14, '(2+3)×4': 20, '−3+5': 2, '-(2+3)': -5, '4,7k': 4700, '2k∥3k': 1200, '12/(2k)': .006, '12÷2k': .006, '1,6×10^-19': 1.6e-19, '1,6×10^−19': 1.6e-19, '√16': 4, '3²': 9, '1÷(8)': .125,
    'π': Math.PI, '2π': 2 * Math.PI, '2^10': 1024, '10^−3': .001, '3,3k×1,5m': 4.95, '22µ+10µ': 32e-6, '2*3': 6, '1.5+1,5': 3, '(2+3': 5, '0∥0': 0 };
  for (const [s, v] of Object.entries(ok)) near(r[s], v, s);
  near(r['1∥1∥1'], 1 / 3, '1∥1∥1');
  for (const s of ['1÷0', '0÷0', '1∥−1', '√−4']) assert.ok(!Number.isFinite(r[s]) && !Number.isNaN(r[s]), `${s} tanımsız`);
  for (const s of ['2+', '(()', ')', '', '×3', '2,,3', 'abc', '1e5']) assert.ok(Number.isNaN(r[s]), `${s} hata`);
  assert.equal(await page.evaluate(() => { try { return [calc(null), calc(undefined), calc('((((('), calc('√'), calc('^2')].every(Number.isNaN); } catch { return 'fırlattı'; } }), true, 'hiç fırlatmaz');
  const src = await page.evaluate(() => calc.toString());
  assert.doesNotMatch(src, /\beval\b|\bFunction\b|setTimeout|new\s+Function/, 'eval yok');
  // Biçim: en uygun SI öneki, Türkçe virgül; cevaba yazılan parseNum'dan aynı değere döner
  assert.deepEqual(await page.evaluate(() => [hsSI(.0047), hsSI(4700), hsSI(1.6e-19), hsSI(1200), hsSI(999.9999), hsSI(4.7e-9), hsSI(2.2e-11), hsSI(47), hsPlain(1.6e-19), hsPlain(1200), hsPlain(1 / 3)]),
    ['4,7 m', '4,7 k', '1,6×10⁻¹⁹', '1,2 k', '1 k', '4,7 n', '22 p', '47', '1,6×10⁻¹⁹', '1.200', '0,333333']);
  assert.equal(await page.evaluate(() => [1 / 3, 4700, 1.6e-19, -0.0047, 12 / 470 * 1000, 7200, 2.5e7, 2 / 3 * 1e-6].every(v => parseNum(hsN(v)).some(x => within(x, v)) && parseNum(hsN(v)).length === 1)), true, 'cevap parseNum ile döner');

  // (b) Arayüz yalnız num sorularında
  const ids = await page.evaluate(() => { const f = t => Object.keys(QUESTIONS).find(id => QUESTIONS[id].t === t); return { num: Object.keys(QUESTIONS).find(id => /6 kΩ ile 3 kΩ paralel/.test(QUESTIONS[id].q)), mc: f('mc'), sim: f('sim'), ariza: f('ariza'), sira: f('sira'), oku: f('oku'), kur: f('kur') }; });
  for (const t of ['mc', 'sim', 'ariza', 'sira', 'oku', 'kur']) {
    if (!ids[t]) continue;
    await page.evaluate(id => start([id], null, true), ids[t]); await page.waitForFunction(() => C && C.q);
    assert.equal(await page.locator('#hsb').count(), 0, `${t} sorusunda hesap makinesi yok`);
  }
  await page.evaluate(id => start([id], null, true), ids.num); await page.waitForFunction(() => C && C.q);
  const hsb = page.locator('#hsb'), hs = page.locator('#hs');
  assert.equal(await hsb.evaluate(b => [b.tagName, b.type, b.getAttribute('aria-expanded'), b.textContent.trim()].join()), 'BUTTON,button,false,Hesap');
  assert.equal(await hs.isVisible(), false);
  // Kapalıyken klavye çalınmaz
  await page.keyboard.press('7');
  assert.equal(await page.evaluate(() => HS === null || HS.t.length === 0), true, 'kapalıyken tuş alınmaz');
  // Satır içi Enter hâlâ çalışır: hesaplayıcıdan bağımsız
  const box = await page.locator('form.num').boundingBox(); assert.ok(box.width <= 358 + 1, 'form taşmaz');

  await page.evaluate(() => { const o = window.snd; window.__log = []; window.snd = (n, a) => { window.__log.push(n); return o(n, a); }; });
  await hsb.click();
  assert.equal(await hs.isVisible(), true);
  assert.equal(await hsb.getAttribute('aria-expanded'), 'true');
  assert.equal(await page.evaluate(() => document.getElementById('hs').contains(document.activeElement)), true, 'odak panele geçer');
  const sheet = await hs.boundingBox(); assert.ok(sheet.height < 844 * .63 && sheet.height > 844 * .4, `yarım ekran: ${sheet.height}`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'yatay kaydırma yok');
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})))); // açılış kayması bitince ölç
  const small = await page.$$eval('#hs .hk', bs => bs.filter(b => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map(b => b.dataset.k));
  assert.deepEqual(small, [], 'tuşlar ≥ 44 px');
  assert.equal(await page.locator('#hsr').getAttribute('aria-live'), 'polite');
  for (const [k, l] of [['∥', 'paralel'], ['e', 'çarpı on üzeri'], ['^', 'üssü'], ['⌫', 'sil'], ['√', 'karekök']]) assert.equal(await page.locator(`#hs [data-k="${k}"]`).getAttribute('aria-label'), l);

  const press = async ks => { for (const k of ks) await page.click(`#hs [data-k="${k}"]`); };
  await press(['6', 'k', '∥', '3', 'k']);
  assert.equal(await page.textContent('#hse'), '6k∥3k');
  assert.match(await page.textContent('#hsp'), /= 2\.000/);
  await press(['=']);
  assert.equal(await page.textContent('#hsr'), '= 2.000'); assert.equal(await page.textContent('#hss'), '2 k');
  assert.deepEqual(await page.evaluate(() => window.__log), ['tus', 'tus', 'tus', 'tus', 'tus', 'esit'], 'her tuşta tık sesi, = farklı');
  assert.equal(await page.locator('#hsh .hhi').count(), 1, 'geçmiş');
  // Sonuçla devam: ÷ 1000 → 2
  await press(['÷', '1', '0', '0', '0', '=']);
  assert.equal(await page.textContent('#hsr'), '= 2');
  // Hata ve Tanımsız; çökmez
  await press(['C', '5', '÷', '0', '=']); assert.equal(await page.textContent('#hsr'), 'Tanımsız');
  await press(['C', '(', '=']); assert.equal(await page.textContent('#hsr'), 'Hata');
  assert.equal(await page.isDisabled('#hsw'), true, 'hatada Cevaba yaz kapalı');
  // ×10ⁿ, negatif üs, ⌫
  await press(['C', '1', ',', '6', 'e', '−', '1', '9']);
  assert.equal(await page.textContent('#hse'), '1,6×10−19');
  assert.equal(await page.textContent('#hse sup'), '−19');
  assert.equal(await page.locator('#hse sup .cr').count(), 1, 'imleç üssün içinde');
  assert.match(await page.textContent('#hsp'), /1,6×10⁻¹⁹/);
  await press(['⌫', '⌫', '⌫', '⌫']); assert.equal(await page.textContent('#hse'), '1,6');
  // İmleç: ▶ üsten çıkar, rakam artık üsse girmez (10^5 sonra 2 → 10⁵·2); ◀ ile ortaya gidip araya yazılır, ⌫ imlecin solunu siler
  await press(['C', 'e', '5', 'rt', '+', '2']);
  assert.equal(await page.textContent('#hse sup'), '5'); assert.equal(await page.textContent('#hse'), '1×105+2');
  await press(['=']); assert.equal(await page.textContent('#hsr'), '= 100.002');
  await press(['C', '1', '0', 'e', '3', 'rt', '2', '=']); assert.equal(await page.textContent('#hsr'), '= 20.000', '10×10³ sonra 2 → ×2');
  await press(['C', '1', '2', '3', 'lt', 'lt', '9']); assert.equal(await page.textContent('#hse'), '1923');
  assert.equal(await page.evaluate(() => HS.c), 2);
  await press(['⌫']); assert.equal(await page.textContent('#hse'), '123');
  await press(['lt', 'lt', 'lt', 'lt', '5']); assert.equal(await page.textContent('#hse'), '5123', 'en başa kadar gider, taşmaz');
  // İşlem tuşu üssü kendiliğinden kapatır (eski alışkanlık): 2×10^3×2 = 4000
  await press(['C', '2', 'e', '3', '×', '2', '=']); assert.equal(await page.textContent('#hsr'), '= 4.000');
  // Sonuçtan sonra ◀ işlemi düzenlemeye döndürür
  await press(['lt', '1', '=']); assert.equal(await page.textContent('#hsr'), '= 24.000', '2×10³×2 → araya 1: ×12');
  // Klavye okları ve ekrana dokunma
  await press(['C', '4', '5', '6']); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.type('0');
  assert.equal(await page.textContent('#hse'), '4056');
  await page.click('#hse [data-i="0"]', { position: { x: 1, y: 5 } }); assert.equal(await page.evaluate(() => HS.c), 0);
  await page.keyboard.press('ArrowRight'); assert.equal(await page.evaluate(() => HS.c), 1);
  await press(['C', '^']); assert.equal(await page.textContent('#hse'), '0', 'taban yokken üs açılmaz');
  await press(['C', '2', '^']); assert.equal(await page.textContent('#hse sup .ph'), 'n', 'boş üs yer tutucusu');
  await press(['5', '=']); assert.equal(await page.textContent('#hsr'), '= 32');
  assert.equal(await page.textContent('#hse sup'), '5', 'üs gösterimi');
  await press(['C', '2', '^', '3', '^', '=']); assert.equal(await page.textContent('#hsr'), '= 8', 'üs içinde iç içe üs yoksayılır');
  await press(['C', '2', '^', '−', '3', '=']); assert.equal(await page.textContent('#hsr'), '= 0,125', 'negatif üs');
  await press(['C', '4', '^', '0', ',', '5', '=']); assert.equal(await page.textContent('#hsr'), '= 2', 'ondalık üs');
  await press(['C', '2', '^', '(', '1', '+', '2', ')', 'rt', '×', '3', '=']); assert.equal(await page.textContent('#hsr'), '= 24', 'üs içinde parantez');
  await press(['C', '2', '^', '√', '9', '=']); assert.equal(await page.textContent('#hsr'), '= 8', 'üs içinde karekök');
  await press(['C', '2', '^', '3', '+', '1', '=']); assert.equal(await page.textContent('#hsr'), '= 9', 'operatör üsten çıkar');
  await press(['^', '2', '=']); assert.equal(await page.textContent('#hsr'), '= 81', 'sonuçtan üs zincirleme');
  await press(['C', '2', '^', '5', '⌫', '⌫']); assert.equal(await page.textContent('#hse'), '2', 'silme boş üssü söker');
  for (const k of ['Delete', '3', '^', '4', 'Enter']) await page.keyboard.press(k);
  assert.equal(await page.textContent('#hsr'), '= 81', 'klavye ^ üs alma');
  assert.equal(await page.textContent('#hsh .hhi:first-child sup'), '4', 'geçmişte üs gösterimi');
  await press(['C', '1', '6', 'inv', '=']); assert.equal(await page.textContent('#hsr'), '= 0,0625');
  await press(['C', '2', '²', '+', '√', '9', '=']); assert.equal(await page.textContent('#hsr'), '= 7');
  // Klavye (panel açıkken)
  await page.keyboard.press('Delete');
  await page.keyboard.type('4,7k|4.7k');
  assert.equal(await page.textContent('#hse'), '4,7k∥4,7k');
  await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await page.keyboard.type('6');
  await page.keyboard.press('Delete'); await page.keyboard.type('6|3'); await page.keyboard.press('Enter');
  assert.equal(await page.textContent('#hsr'), '= 2');
  assert.equal(await page.locator('#hsh .hhi').count(), 3, 'son 3 hesap');
  // Tab ile gelinen tuşta Enter o tuşa basar (= değil); fareyle basılmış tuşta Enter = olur
  await page.keyboard.press('Delete'); await page.keyboard.press('Tab'); await page.focus('#hs [data-k="9"]'); await page.keyboard.press('Enter');
  assert.equal(await page.textContent('#hse'), '9');
  assert.equal(await page.textContent('#hsr'), '');
  // Geçmişten kullan
  await page.click('#hsh .hhi >> nth=1');
  assert.ok((await page.textContent('#hse')).length > 0);
  await page.keyboard.press('Delete'); await page.keyboard.type('6|3'); await page.keyboard.press('Enter');
  if (shots) {
    await page.keyboard.press('Delete'); await page.keyboard.type('4,7k|10k'); await page.keyboard.press('Enter');
    await page.keyboard.press('Delete'); await page.keyboard.type('12/(4,7k|10k)');
    await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/hesap-light.png` });
    await page.emulateMedia({ colorScheme: "dark" }); await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/hesap-dark.png` }); await page.emulateMedia({ colorScheme: 'light' });
    await page.keyboard.press('Delete'); await page.keyboard.type('6|3'); await page.keyboard.press('Enter');
  }
  // Esc kapatır, odak düğmeye döner; yeniden açınca ifade ve geçmiş durur
  await page.keyboard.press('Escape');
  assert.equal(await hs.isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'hsb', 'odak geri döner');
  assert.equal(await hsb.getAttribute('aria-expanded'), 'false');
  await page.keyboard.press('5'); assert.equal(await page.evaluate(() => HS.t.join('')), '6∥3', 'kapalıyken klavye alınmaz');
  await hsb.click(); assert.equal(await page.textContent('#hsr'), '= 2'); assert.equal(await page.locator('#hsh .hhi').count(), 3, 'geçmiş korunur');
  // Dinamik 3-2-1 değerlerini hesap makinesine yaz -> Cevaba yaz → #n dolar, Kontrol et açılır, odak kutuda, panel kapalı; doğru
  const par32 = await page.evaluate(() => { const m = /(\d+)\s*kΩ ile (\d+)\s*kΩ/.exec(C.q.q); return { expr: `${m[1]}|${m[2]}`, want: hsN(C.q.a) }; });
  await page.keyboard.press('Delete'); await page.keyboard.type(par32.expr); await page.keyboard.press('Enter');
  assert.equal(await page.isDisabled('#ok'), true);
  await page.click('#hsw');
  assert.equal(await hs.isVisible(), false);
  assert.equal(await page.inputValue('#n'), par32.want);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'n');
  assert.equal(await page.isDisabled('#ok'), false, 'Kontrol et açılır');
  await page.keyboard.press('Enter'); // satır içi Enter gönderir
  assert.match(await page.textContent('.fb h2'), /Doğru/);
  assert.equal(await hsb.isDisabled(), true, 'cevaptan sonra kilitli');

  // Ondalık sonuç: V / R → mA (V/R * 1000) Cevaba yaz ile doğru
  const id2 = await page.evaluate(() => Object.keys(QUESTIONS).find(id => /^470 Ω direnç 12 V/.test(QUESTIONS[id].q)));
  await page.evaluate(id => start([id], null, true), id2); await page.waitForFunction(() => C && C.q && !C.checked);
  const par21 = await page.evaluate(() => { const m = /(\d+)\s*Ω direnç (\d+)\s*V/.exec(C.q.q); return { expr: `${m[2]}/${m[1]}*1000`, want: hsN(C.q.a) }; });
  await page.click('#hsb'); assert.equal(await page.evaluate(() => HS.t.length), 0, 'yeni soru temiz başlar');
  await page.keyboard.type(par21.expr);
  await page.click('#hsw');
  assert.equal(await page.inputValue('#n'), par21.want);
  await page.click('#ok'); assert.match(await page.textContent('.fb h2'), /Doğru/);

  // Ders içinde sonraki soruya geçince panel kapanır; çıkınca da
  await page.evaluate(id => start([id, id], null, true), ids.num); await page.waitForFunction(() => C && C.q);
  await page.click('#hsb'); assert.equal(await hs.isVisible(), true);
  await page.evaluate(() => { location.hash = 'ana'; }); await page.waitForFunction(() => !document.getElementById('hsb'));
  assert.equal(await hs.isVisible(), false, 'ekran değişince kapanır');
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('hson')), false);

  // Azaltılmış hareket: panel kayarak gelmez, tuş parlamaz
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(id => start([id], null, true), ids.num); await page.waitForFunction(() => C && C.q);
  await page.click('#hsb'); await page.keyboard.press('7');
  assert.deepEqual(await page.evaluate(() => [getComputedStyle(hs).animationName, getComputedStyle(hs.querySelector('[data-k="7"]'), '::after').animationName, HS.t.join('')]), ['none', 'none', '7']);

  assert.deepEqual(errors, [], 'konsol hatası yok');
  // Birim çevirme: soru kΩ isterken 6k∥3k (temel birimde 2000) cevaba 2 olarak yazılır; öneksiz ifade olduğu gibi yazılır.
  const kid = await page.evaluate(() => Object.keys(QUESTIONS).find(id => QUESTIONS[id].t === 'num' && QUESTIONS[id].u === 'kΩ'));
  await page.evaluate(id => start([id], null, true), kid); await page.waitForSelector('#hsb');
  await page.click('#hsb'); for (const k of ['6', 'k', '|', '3', 'k', 'Enter']) await page.keyboard.press(k);
  assert.match(await page.textContent('#hsw'), /Cevaba yaz: 2 kΩ/, 'düğme birimi gösterir');
  await page.click('#hsw'); assert.equal(await page.inputValue('#n'), '2', 'kΩ sorusunda 6k∥3k → 2');
  await page.evaluate(id => start([id], null, true), kid); await page.waitForSelector('#hsb');
  await page.click('#hsb'); for (const k of ['Delete', '6', '|', '3', 'Enter']) await page.keyboard.press(k);
  assert.equal(await page.textContent('#hsw'), 'Cevaba yaz'); await page.click('#hsw'); assert.equal(await page.inputValue('#n'), '2', 'öneksiz 6∥3 → 2');
  console.log('hesap: hepsi geçti');
} finally { await browser.close(); }
