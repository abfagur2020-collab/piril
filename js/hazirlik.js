/**
 * Mülakat günü planı (#plan): tarih ve alan girilir, kalan dersler günlere bölünür. Kayıt yalnız bu cihazdadır (piril-plan).
 */
(function (root) {
  'use strict';
  var YER = 'piril-plan', SON = 3, COK = 5; // son 3 gün yeni ders yok · günde en çok 5 ders önerilir
  // unite: ALAN'a giren ünitelerin sırası (0'dan) · dalga: aynı alanın dalga şekilli mülakatı
  var ALAN = {
    guc: { ad: 'Güç elektroniği', unite: [2, 3, 4, 7, 8, 9], dalga: 'dalga-guc' },
    motor: { ad: 'Motor sürücü', unite: [2, 4, 7, 10], dalga: 'dalga-motor' },
    analog: { ad: 'Analog devre', unite: [2, 3, 4, 5, 6], dalga: 'dalga-analog' },
    karisik: { ad: 'Hepsi', unite: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], dalga: 'dalga' }
  };

  /* bugun, hedef: gün numarası · kalan: bitmemiş ders · yapilan: bugün biten ders · vade: tekrarı gelen soru · bitti: bugün yapılan işlerin kimlikleri
     Dönüş: {gun: kalan gün, mod: 'bitti'|'bugun'|'son'|'ders', yetismez: ders, isler: [{id, n, ok}]} */
  function plan(g) {
    var gun = g.hedef - g.bugun, b = g.bitti || [], isler = [], var_ = function (i) { return b.indexOf(i) >= 0; }, yetismez = 0;
    if (gun < 0) return { gun: gun, mod: 'bitti', yetismez: 0, isler: [] };
    if (gun === 0) return { gun: 0, mod: 'bugun', yetismez: 0, isler: [] };
    var sabah = g.kalan + (g.yapilan || 0), ders = gun > SON && sabah > 0;
    if (ders) { var n = Math.min(COK, Math.ceil(sabah / (gun - SON))); yetismez = Math.max(0, sabah - n * (gun - SON)); isler.push({ id: 'ders', n: n, ok: (g.yapilan || 0) >= n }); }
    if (g.vade || var_('tekrar')) isler.push({ id: 'tekrar', n: g.vade, ok: !g.vade });
    if (gun <= SON || !ders) { isler.push({ id: 'dalga', n: 1, ok: var_('dalga') }); isler.push(gun % 2 ? { id: 'prova', n: 1, ok: var_('prova') } : { id: 'ariza', n: 1, ok: var_('ariza') }); }
    else isler.push(gun % 2 ? { id: 'dalga', n: 1, ok: var_('dalga') } : { id: 'ariza', n: 1, ok: var_('ariza') });
    return { gun: gun, mod: gun <= SON ? 'son' : 'ders', yetismez: yetismez, isler: isler };
  }

  function oku() { try { var x = JSON.parse(root.localStorage.getItem(YER)); return x && Number.isInteger(x.hedef) && Object.prototype.hasOwnProperty.call(ALAN, x.alan) ? x : null; } catch (_) { return null; } }
  function yaz(x) { try { x ? root.localStorage.setItem(YER, JSON.stringify(x)) : root.localStorage.removeItem(YER); return true; } catch (_) { return false; } }
  // Günün başındaki durum: bugün kaç ders bittiği buradan bulunur. d: {bugun, dersler: [{id, unit, op}], done: {}, vade}
  function kalanlar(p, d) { return d.dersler.filter(function (l) { return !l.op && ALAN[p.alan].unite.indexOf(l.unit) >= 0 && !(l.id in d.done); }); }
  function gunluk(d) {
    var p = oku(); if (!p) return null;
    var k = kalanlar(p, d);
    if (p.gun !== d.bugun) { p.gun = d.bugun; p.basta = k.length; p.bitti = d.vade ? ['tekrar'] : []; yaz(p); }
    else if (!(p.basta >= k.length)) { p.basta = k.length; yaz(p); } // ilerleme sıfırlandıysa ya da yedekten döndüyse
    var s = plan({ bugun: d.bugun, hedef: p.hedef, kalan: k.length, yapilan: p.basta - k.length, vade: d.vade, bitti: Array.isArray(p.bitti) ? p.bitti : [] });
    s.alan = p.alan; s.hedef = p.hedef; s.kalan = k; return s;
  }
  function isaret(id, bugun) { var p = oku(); if (!p || p.gun !== bugun) return; if (!Array.isArray(p.bitti)) p.bitti = []; if (p.bitti.indexOf(id) < 0) { p.bitti.push(id); yaz(p); } }

  var TIK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var AD = { ders: function (n) { return n + ' ders bitir'; }, tekrar: function (n) { return n ? n + ' soruyu tekrar et' : 'Tekrarlar bitti'; }, dalga: function () { return 'Dalga şekilli mülakat'; }, ariza: function () { return 'Bir arıza bul'; }, prova: function () { return 'Görüntülü mülakat provası'; } };
  function baslik(s) { return s.mod === 'bugun' ? 'Mülakatın bugün' : s.gun === 1 ? 'Mülakatın yarın' : 'Mülakatına ' + s.gun + ' gün'; }
  /* Ana sayfa kartı; plan yoksa boş. c: gunluk() verisi + {ac(ders) → açık mı, git(ders) → adres, esc} */
  function kart(c) {
    var s = gunluk(c); if (!s) return '';
    if (s.mod === 'bitti') return '<section class="hz"><div class="hz-b"><h2>Mülakat günün geçti</h2></div><p>Yeni bir tarih varsa planı yenile.</p><button type="button" class="hz-i" data-go="plan"><span>Yeni tarih gir</span></button></section>';
    var ilk = s.kalan.find(c.ac), adres = { ders: ilk ? c.git(ilk) : 'ana', tekrar: 'tekrar', dalga: ALAN[s.alan].dalga, ariza: 'ariza', prova: 'mulakat-sim' };
    var not = s.mod === 'bugun' ? 'Yeni konu çalışma. Geçen karnelerine bak, erken çık. Başarılar!' : s.mod === 'son' ? 'Yeni konu yok. Bildiklerini anlatma günleri.' : s.yetismez ? s.yetismez + ' ders bu tarihe yetişmiyor. Sırayla ilerle.' : '';
    var tamam = s.isler.length && s.isler.every(function (i) { return i.ok; });
    return '<section class="hz" aria-labelledby="hzh"><div class="hz-b"><h2 id="hzh">' + baslik(s) + '</h2><button type="button" class="hz-d" data-go="plan">Değiştir</button></div>'
      + s.isler.map(function (i) { return '<button type="button" class="hz-i' + (i.ok ? ' ok' : '') + '" data-go="' + adres[i.id] + '"><i aria-hidden="true">' + (i.ok ? TIK : '') + '</i><span>' + AD[i.id](i.n) + '</span>' + (i.ok ? '<small>bitti</small>' : '') + '</button>'; }).join('')
      + (tamam ? '<p>Bugünün işi bitti. Yarın devam.</p>' : not ? '<p>' + not + '</p>' : '') + '</section>';
  }

  function tarihYaz(no) { return new Date(no * 864e5).toISOString().slice(0, 10); } // gün numarası yerel takvim gününü sayar
  function tarihOku(t) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t); return m ? Math.round(Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5) : NaN; }
  /* c: gunluk() verisi + {x, esc, git(adres)} */
  function ekran(app, c) {
    var p = oku(), alan = p ? p.alan : 'karisik', ileri = p && p.hedef > c.bugun;
    app.innerHTML = '<main class="scr"><div class="top"><button class="x" data-go="ana" aria-label="Geri">' + c.x + '</button><p class="kind">Yalnız bu cihazda saklanır</p></div><section class="sec"><h1 tabindex="-1">Mülakat günün ne zaman?</h1><p class="note">Kalan dersleri günlere böleriz. Son 3 gün yeni ders koymayız, prova yaparsın. Sınav için de kullanabilirsin.</p>'
      + '<label class="hz-t"><span>Tarih</span><input type="date" id="hzt" min="' + tarihYaz(c.bugun + 1) + '" max="' + tarihYaz(c.bugun + 365) + '" value="' + (ileri ? tarihYaz(p.hedef) : '') + '"></label>'
      + '<fieldset class="hz-a"><legend>Alan</legend>' + Object.keys(ALAN).map(function (k) { return '<label><input type="radio" name="hza" value="' + k + '"' + (k === alan ? ' checked' : '') + '><span>' + ALAN[k].ad + '</span></label>'; }).join('') + '</fieldset>'
      + '<p class="dm-son" id="hzo" role="status"></p><button type="button" class="btn" id="hzk">Planı kaydet</button>' + (p ? '<button type="button" class="btn alt" id="hzs">Planı sil</button>' : '') + '</section></main>';
    var q = function (s) { return app.querySelector(s); }, secili = function () { return q('[name=hza]:checked').value; };
    function hesap() {
      var h = tarihOku(q('#hzt').value), o = q('#hzo');
      if (!(h > c.bugun) || h > c.bugun + 365) { o.textContent = q('#hzt').value ? 'Yarın ya da sonrası için bir tarih seç.' : ''; return null; }
      var k = kalanlar({ alan: secili() }, c).length, s = plan({ bugun: c.bugun, hedef: h, kalan: k, vade: 0 }), d = s.isler.find(function (i) { return i.id === 'ders'; });
      o.textContent = !k ? 'Bu alandaki derslerin bitmiş. Her gün prova ve arıza çalışırsın.' : !d ? s.gun + ' gün kaldı. Yeni ders yok, prova yaparsın.' : s.gun + ' gün, ' + k + ' ders: günde ' + d.n + ' ders.' + (s.yetismez ? ' ' + s.yetismez + ' ders yetişmiyor.' : '');
      return h;
    }
    q('#hzt').oninput = hesap; Array.prototype.forEach.call(app.querySelectorAll('[name=hza]'), function (r) { r.onchange = hesap; }); hesap();
    q('#hzk').onclick = function () {
      var h = hesap(); if (h === null) { q('#hzo').textContent = 'Yarın ya da sonrası için bir tarih seç.'; return q('#hzt').focus(); }
      if (!yaz({ hedef: h, alan: secili() })) { q('#hzo').textContent = 'Kaydedilemedi. Tarayıcının depolama iznini kontrol et.'; return; }
      c.nav('ana');
    };
    if (p) q('#hzs').onclick = function () { yaz(null); c.nav('ana'); };
    root.scrollTo(0, 0); q('h1').focus({ preventScroll: true });
  }
  var API = { ALAN: ALAN, plan: plan, oku: oku, gunluk: gunluk, isaret: isaret, kart: kart, ekran: ekran, temizle: function () { yaz(null); } };
  root.PirilHazirlik = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
}(typeof globalThis !== 'undefined' ? globalThis : this));
