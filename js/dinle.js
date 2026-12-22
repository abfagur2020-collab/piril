/**
 * Konu kartını sesli okuma: telefonun Türkçe sesiyle, çevrimdışı. okunus() formül simgelerini ve birimleri okunur Türkçeye çevirir.
 */
(function (root) {
  'use strict';
  var BIRIM = { 'µV': 'mikrovolt', mV: 'milivolt', kV: 'kilovolt', V: 'volt', 'µA': 'mikroamper', nA: 'nanoamper', mA: 'miliamper', kA: 'kiloamper', A: 'amper', mAh: 'miliamper saat', Ah: 'amper saat',
    kWh: 'kilovat saat', Wh: 'vat saat', mW: 'milivat', kW: 'kilovat', W: 'vat', 'µΩ': 'mikroohm', 'mΩ': 'miliohm', 'kΩ': 'kiloohm', 'MΩ': 'megaohm', 'Ω': 'ohm', pF: 'pikofarad', nF: 'nanofarad', 'µF': 'mikrofarad', mF: 'milifarad', F: 'farad',
    pC: 'pikokulon', nC: 'nanokulon', 'µC': 'mikrokulon', mC: 'milikulon', C: 'kulon', 'µH': 'mikrohenri', mH: 'milihenri', H: 'henri', mJ: 'milijul', J: 'jul', kJ: 'kilojul', Hz: 'hertz', kHz: 'kilohertz', MHz: 'megahertz', GHz: 'gigahertz',
    'µs': 'mikrosaniye', ms: 'milisaniye', ns: 'nanosaniye', s: 'saniye', dB: 'desibel', '°C': 'santigrat derece', '°': 'derece', rad: 'radyan', rpm: 'devir', Nm: 'niyuton metre', T: 'tesla', mm: 'milimetre', cm: 'santimetre' };
  var YUNAN = { 'α': 'alfa', 'β': 'beta', 'τ': 'tau', 'ω': 'omega', 'η': 'eta', 'π': 'pi', 'Φ': 'fi', 'φ': 'fi', 'λ': 'lamda', 'Δ': 'delta', 'Σ': 'toplam', 'µ': 'mikro' };
  var UST = '⁰¹²³⁴⁵⁶⁷⁸⁹', ALT = '₀₁₂₃₄₅₆₇₈₉', K = "['’]", HARF = 'A-Za-zÇĞİÖŞÜçğıöşüαβτωηπΦφλΔΩµ';
  var AD = Object.keys(BIRIM).sort(function (a, b) { return b.length - a.length; }).join('|');
  var SAYI = new RegExp('(\\d|[∞)])([ \\u00a0]*)(' + AD + ')(?:\\/(' + AD + '))?(?:' + K + '([a-zçğıöşü]+))?(?![' + HARF + '\\d_])', 'g');
  var YALIN = new RegExp('(^|[^' + HARF + '\\d_])(' + AD + ')(?:\\/(' + AD + '))?(?:' + K + '([a-zçğıöşü]+))?(?![' + HARF + '\\d_])', 'g');

  function okunus(m) {
    var s = String(m).normalize('NFC').replace(/<[^>]+>/g, '').replace(/μ/g, 'µ').replace(/\u00a0/g, ' ').replace(/(\d) (?=\d{3}(?!\d))/g, '$1');
    s = s.replace(/%\s?(\d)/g, 'yüzde $1').replace(/%/g, 'yüzde ');
    s = s.replace(/([⁺⁻]?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, function (_, i, n, yer, t) {
      n = n.replace(/./g, function (x) { return UST.indexOf(x); });
      if (!i && !/\d/.test(t[yer - 1] || '')) { if (n === '2') return ' kare '; if (n === '3') return ' küp '; }
      return ' üzeri ' + (i === '⁻' ? 'eksi ' : '') + n + ' ';
    }).replace(/ⁿ/g, ' üzeri n ');
    s = s.replace(/(\d) ?\/ ?(?=°|k?Ω)/g, '$1 bölü ').replace(/coulomb/g, 'kulon').replace(/Coulomb/g, 'Kulon');
    // Hız ve oranlar: "C oranı" (0,5C) bitişik yazılır, birim boşlukla yazılır.
    s = s.replace(SAYI, function (h, once, bos, a, b, e) { if (a === 'C' && !bos && !b && once !== ')') return once + ' ce' + (e || ''); return once + ' ' + BIRIM[a] + (b ? ' bölü ' + BIRIM[b] : '') + (e || ''); });
    // Sayısız geçen birim yalnız iki harfli ya da bölümlüyse çevrilir; tek harf (V, C, A) değişken adı olabilir.
    s = s.replace(YALIN, function (h, once, a, b, e) { return b || a.length > 1 || a === 'Ω' || a === '°' ? once + BIRIM[a] + (b ? ' bölü ' + BIRIM[b] : '') + (e || '') : h; });
    s = s.replace(/_/g, ' ').replace(/[₀-₉]/g, function (x) { return ' ' + ALT.indexOf(x); }).replace(/₊/g, ' artı ').replace(/₋/g, ' eksi ');
    s = s.replace(new RegExp('([αβτωηπΦφλΔΣµ])' + K + '?', 'g'), function (h, x) { return (/\S/.test(h) ? ' ' : '') + YUNAN[x] + (h.length > 1 ? '' : ' '); });
    s = s.replace(/√/g, ' karekök ').replace(/∥/g, ' paralel ').replace(/∠/g, ' açı ').replace(/∞/g, ' sonsuz ').replace(/½/g, ' yarım ').replace(/¼/g, ' çeyrek ').replace(/∝/g, ' orantılı ').replace(/∫/g, ' integral ');
    s = s.replace(/±/g, ' artı eksi ').replace(/≈/g, ' yaklaşık ').replace(/≫/g, ' çok büyüktür ').replace(/≥/g, ' büyük eşittir ').replace(/≤/g, ' küçük eşittir ').replace(/>/g, ' büyüktür ').replace(/</g, ' küçüktür ').replace(/→/g, ', sonra ');
    s = s.replace(/[·×]/g, ' çarpı ').replace(/=/g, ' eşittir ').replace(/\+/g, ' artı ').replace(/−/g, ' eksi ');
    s = s.replace(/(\d) ?– ?(\d)/g, '$1 ile $2').replace(/[–—]/g, ' ');
    s = s.replace(/([\d)]|(?:^|[^\p{L}])\p{L}\d?|(?:^|[^\p{L}])[dΔ]\p{L}|(?:alfa|beta|delta|tau|omega) ?)\/(?=[\d(]|d?\p{L}\d?(?!\p{L}))/gu, '$1 bölü ').replace(/\//g, ' ');
    return s.replace(/[|∣^]/g, ' ').replace(/…/g, '.').replace(/ +([,.;:!?)])/g, '$1').replace(/\( +/g, '(').replace(/\s+/g, ' ').trim();
  }

  /* ---------- Okuma ---------- */
  var sira = [], calan = null, no = 0;
  function motor() { return root.speechSynthesis && typeof root.SpeechSynthesisUtterance === 'function' ? root.speechSynthesis : null; }
  function turkce() { return motor().getVoices().filter(function (v) { return /^tr\b/i.test(v.lang); }); }
  function etiket(b, on) { b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Durdur' : 'Dinle'; }
  function dur() { no++; sira = []; var m = motor(); if (m) m.cancel(); if (calan) { etiket(calan, false); calan = null; } }
  // Uzun metin bazı telefonlarda yarıda kesilir; cümle cümle okunur.
  function basla(b, metin, uyar) {
    dur();
    var m = motor(), hepsi = m.getVoices(), tr = turkce(), bu = no;
    if (hepsi.length && !tr.length) return uyar('Telefonunda Türkçe ses yok. Telefon ayarlarında metin okuma bölümünden Türkçe sesi indir.');
    calan = b; etiket(b, true); uyar('');
    sira = okunus(metin).match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+(?=\S)[^.!?]*)*[.!?]*/g) || [];
    (function sonraki() {
      if (bu !== no) return;
      var c = sira.shift(); if (c === undefined) return dur();
      var u = new root.SpeechSynthesisUtterance(c.trim()); u.lang = 'tr-TR'; u.rate = 0.98; if (tr[0]) u.voice = tr[0];
      u.onend = sonraki;
      u.onerror = function () { if (bu !== no) return; dur(); uyar('Ses okunamadı. Telefonun sesini ve Türkçe metin okuma ayarını kontrol et.'); };
      m.speak(u);
    }());
  }
  var SIMGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  function dugme(i) { return motor() ? '<button type="button" class="dnl" data-dnl="' + i + '" aria-pressed="false">' + SIMGE + '<span>Dinle</span></button><p class="note dnl-not" role="status"></p>' : ''; }
  function bagla(kok, metin) {
    Array.prototype.forEach.call(kok.querySelectorAll('[data-dnl]'), function (b) {
      b.onclick = function () { b === calan ? dur() : basla(b, metin(+b.getAttribute('data-dnl')), function (t) { b.nextElementSibling.textContent = t; }); };
    });
  }
  if (root.addEventListener && root.document) {
    root.addEventListener('hashchange', function () { if (calan) dur(); });
    root.addEventListener('pagehide', function () { if (calan) dur(); });
    root.document.addEventListener('visibilitychange', function () { if (root.document.hidden && calan) dur(); });
    if (motor()) motor().getVoices(); // Chrome ses listesini ilk istekte yüklemeye başlar
  }
  var API = { okunus: okunus, dugme: dugme, bagla: bagla, dur: dur };
  root.PirilDinle = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
}(typeof globalThis !== 'undefined' ? globalThis : this));
