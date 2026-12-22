/**
 * Akımlı v2.4.0 — Evrensel UI Kit (js/ui-kit.js)
 * Saf Vanilla JS IIFE (window.AkUI + global openSubPage, closeSubPage, updateScrollLock, APP_VERSION, CHANGELOG)
 * Bağımlılık yok, build gerektirmez, Node --check uyumlu.
 */
(function (root, factory) {
  'use strict';
  var api = factory(typeof globalThis !== 'undefined' ? globalThis : root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AkUI = api;
  root.openSubPage = api.openSubPage;
  root.closeSubPage = api.closeSubPage;
  root.updateScrollLock = api.updateScrollLock;
  root.APP_VERSION = api.APP_VERSION;
  root.CHANGELOG = api.CHANGELOG;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function (root) {
  'use strict';

  var THEME_KEY = 'akimli-theme';
  var BADGE_TIME_KEY = 'akimli-badge-earned-at';

  var CHANGELOG = [
    {
      version: '2.11.0',
      items: [
        'Yeni: Arıza masası. Bozuk devreyi ölç, arızalı parçayı bul. 8 devre, 32 arıza (Cep Araçları).',
        'Dalga şekilli mülakat 30 soruya çıktı: boost, motor, MOSFET sürme ve ön şarj eklendi. Alanını seçebilirsin.',
        'Mülakat gününü gir, kalan dersleri günlere bölelim.',
        'Konu kartlarında Dinle düğmesi: formüller ve birimler Türkçe okunur.'
      ]
    },
    {
      version: '2.10.0',
      items: [
        'Yeni: Dalga şekilli mülakat. Ne olur, neden, şimdi tasarla; her cevabın sonucunu osiloskopta gör.',
        'Tasarım sorularında hedefi kaydırıcılarla tutturursun, uygulama hesapla kontrol eder.',
        'Osiloskopta eski ve yeni eğri artık hep aynı ölçekte çizilir.'
      ]
    },
    {
      version: '2.9.0',
      items: [
        'Yanlış yaptığın soru dersin sonunda bir kez daha gelir. Düzeltirsen yarın Tekrar’da pekiştirirsin.',
        'Çoktan seçmeli sorularda seçtiğin yanlış şıkkın nedeni açıklanır.',
        'Osiloskopta “Önce tahmin et”: cevabını ver, eğrinin değişimini eski eğriyle yan yana gör.',
        'Simülasyonlarda − ve + düğmeleri ile ince ayar yapılır.',
        'Ana ekran, Tekrar, Profil ve ilk kayıt sadeleşti.'
      ]
    },
    {
      version: '2.8.0',
      items: [
        'Cep Araçları baştan yapıldı: renk bandı paleti, SMD ve LED çizimi, bölücü seviyesi, RC filtre eğrisi. Değerler kaydırılarak ya da yazılarak girilir.',
        'Osiloskopta kaydırma akıcı, yazılar yerinde sabit. Her sekme yalnız kendi ayarlarını gösterir.',
        'Buck kesintili modda (DCM) çıkış gerilimi artık doğru hesaplanır.',
        'Kartlara basınca dalga yayılır, ekran dokunduğun yerden açılır.',
        'Ana ekranda hızlı araçlar ve arama yukarı alındı; Devam et kartındaki Harita düğmesi sıradaki derse götürür.'
      ]
    },
    {
      version: '2.7.1',
      items: [
        'Seviye testinde seviye seçince ya da “Başla”ya basınca ana ekrana dönmeme hatası düzeldi.',
        'Gizlilik politikası düzeltildi: hangi bilgiyi kimin görebildiği ve verinin nerede durduğu açık yazıldı.',
        'Ayarlar’daki yedek açıklaması bulut yedeğiyle uyumlu hâle getirildi.'
      ]
    },
    {
      version: '2.7.0',
      items: [
        'Arkadaşlar: davet bağlantısı gönder, haftalık XP sıralamasını ve ortak serini gör, bugün çalışmayan arkadaşını dürt.',
        'Gece seri uyarısı: hatırlatıcın açıksa serin bozulmadan önce haber gelir. Ayarlar’dan kapatabilirsin.',
        'Günün Devresi: her gün herkese aynı 3 soru, tek hak. Sonucunu cevapları göstermeden paylaş.',
        'Profilde seri takvimi: hangi günler çalıştığını ay ay gör.',
        'Hareketler hızlandı: düğmeler basınca küçülür, sayılar yuvarlanır, XP hedefe yay çizerek uçar.',
        'Güvenlik: bulut kuralları, bildirim sunucusu ve yedek yükleme sıkılaştırıldı.'
      ]
    },
    {
      version: '2.6.0',
      items: [
        'Ana sayfada "Devam et" kartı: sıradaki dersin ünitesi ve adı, tek dokunuşla derse başla.',
        'Ders yolu yenilendi: 3D disk pedler, bitmiş derste yeşil tik, kıvrımlı ince yol çizgisi.',
        'Seri ve XP göstergesi kapsül görünümünde; ders ilerleme çubuğu kalınlaştı.'
      ]
    },
    {
      version: '2.5.0',
      items: [
        'Kostüm ve aksesuarlar artık XP biriktirdikçe açılıyor (kostüm dolabı); yeni parça açılınca kutlama bildirimi geliyor.',
        'Tüm ilerleme çubukları yumuşakça doluyor; ekran kaydırılınca üstte buzlu cam şerit beliriyor; açılır menüler yaylanarak açılıyor.',
        'Dersten çıkınca ana ekran kaldığın yerden devam ediyor; uygulama ilk açılışta en üstten başlıyor.',
        'Güncelleme çubuğu yenilenirken doluyor, güncelleme bitince "Güncelleme tamamlandı" bildirimi çıkıyor; "Yenileniyor…" takılması giderildi.',
        'Hızlı araç kutucukları (Cep Araçları, Seviye Tespit, Mülakat) renklendi; alt menünün kaybolması ve çeşitli erişilebilirlik hataları düzeltildi.'
      ]
    },
    {
      version: '2.4.2',
      items: [
        'Açılır menüler alt navigasyon barıyla uyumlu yüksek şeffaf cam tasarımına ve kompakt boyuta kavuşturuldu.',
        'Alt navigasyon barına basılı tutunca büyüyen ve parmağı takip eden sıvı mercek animasyonu eklendi.',
        'Ana sayfadaki günlük XP çubuğu ve rozet ilerleme çubuklarına her sayfa girişinde sıfırdan dolma animasyonu eklendi.'
      ]
    },
    {
      version: '2.4.0',
      items: [
        'Tüm butonlar saydam cam tasarımına ve akıcı dokunma animasyonlarına kavuştu.',
        'Ayarlar sekmesine Açık, Koyu ve Sistem Varsayılanı tema seçenekleri eklendi.',
        'Günlük hedef ve hatırlatıcı seçimleri için açılır cam menüler ile yenilenmiş anahtarlar eklendi.',
        'Çıkış yapma, hesap silme ve hedef bırakma işlemleri için aşağı çekilebilir onay penceresi eklendi.',
        'Profil sayfasına özet rozet görünümü, detaylı Rozetler ekranı ve animasyonlu sayaçlar eklendi.',
        'Sözlük ve diğer alt sayfalar için yatay geçişli yeni sayfa yapısı ile Sürüm Notları ekranı oluşturuldu.'
      ]
    },
    {
      version: '2.3.0',
      items: [
        'Sesli ve görüntülü mülakat yapabileceğin 3D Pırıl asistanı eklendi.',
        'Osiloskop, devre analizi ve mühendislik hesaplama araçları geliştirildi.',
        'Yeni ders üniteleri, seviye tespit testi ve zayıf konu tekrar sistemi eklendi.',
        'Dokunsal titreşim desteği, çevrimdışı eşitleme ve günlük hatırlatıcılar eklendi.'
      ]
    },
    {
      version: '2.2.0',
      items: [
        'Alt navigasyon barının cam kırılma ve ışık yansıması görünümü iyileştirildi.',
        'Ayarlar anahtarlarına dokunma ve sürükleme efektleri eklendi.',
        'Sayfa kaydırma geçişleri daha akıcı hale getirildi.'
      ]
    },
    {
      version: '2.1.0',
      items: [
        'Kart tasarımları modern yuvarlatılmış köşelerle yenilendi.',
        'Ayarlar menüleri ve sayfa kaydırma deneyimi iyileştirildi.'
      ]
    },
    {
      version: '2.0.0',
      items: [
        'Uygulama arayüzü baştan sona modern iOS tasarım diliyle yenilendi.',
        'Yüzen alt navigasyon barı ve koyu tema desteği eklendi.'
      ]
    }
  ];

  var APP_VERSION = CHANGELOG[0].version;

  var doc = typeof document !== 'undefined' ? document : null;
  var win = typeof window !== 'undefined' ? window : null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function compareSemverDesc(a, b) {
    var pa = String(a || '0.0.0').split('.').map(Number);
    var pb = String(b || '0.0.0').split('.').map(Number);
    for (var i = 0; i < 3; i++) {
      var diff = (pb[i] || 0) - (pa[i] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  }

  /* =========================================================================
   * ÖZELLİK 1 — .ak-btn DOKUNMA FİZİĞİ (OLAY DELEGASYONU)
   * ========================================================================= */
  var btnPhysicsReady = false;
  function initButtonPhysics() {
    if (!doc || btnPhysicsReady) return;
    btnPhysicsReady = true;
    var pressed = null;
    var DALGA = '.qbar button,.gopt,.pt-tab,.pt-chip,.pt-seg-btn,.pt-bs,.pt-renk,.is-opt,.fqbtn,.gdc,#vcstart', basti = 0;
    // Hızlı dokunuşta da görülsün: basılı görünüm en az 110 ms sürer.
    function release() {
      if (!pressed) return;
      var b = pressed, kalan = Math.max(0, 110 - (Date.now() - basti)); pressed = null;
      setTimeout(function () { if (b !== pressed) b.classList.remove('is-pressed'); var d = b.querySelector(':scope>.dalga'); if (d) { d.classList.add('son'); setTimeout(function () { d.remove(); }, 220); } }, kalan);
    }
    // Dalga: parmağın değdiği noktadan büyür. Kendi kutusunda kırpılır, dokunuşu engellemez.
    function dalga(b, e) {
      var es = b.querySelector(':scope>.dalga'); if (es) es.remove();
      var r = b.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, c = 2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
      var d = doc.createElement('span'); d.className = 'dalga'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = '<i style="left:' + (x - c / 2) + 'px;top:' + (y - c / 2) + 'px;width:' + c + 'px;height:' + c + 'px"></i>'; b.append(d);
    }
    doc.addEventListener('pointerdown', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.ak-btn, .btn, .x, ' + DALGA) : null;
      if (b && b.closest && b.closest('nav')) return;
      if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
      release();
      pressed = b; basti = Date.now();
      b.classList.add('is-pressed');
      if (b.matches(DALGA)) dalga(b, e);
    }, { passive: true });
    doc.addEventListener('pointerup', release, { passive: true });
    doc.addEventListener('pointercancel', release, { passive: true });
    doc.addEventListener('pointerleave', release, { passive: true });
    if (win) win.addEventListener('blur', release);
  }

  // Açılan ekran dokunulan karttan büyür (iOS uygulama açılışı gibi). Yeni ekran beklemez, renk örtüsü üstünden açılıp söner.
  function buyut(b) {
    if (!doc || !b || !b.animate || doc.documentElement.classList.contains('kb') || (win.matchMedia && win.matchMedia('(prefers-reduced-motion:reduce)').matches)) return;
    var r = b.getBoundingClientRect(), cs = win.getComputedStyle(b), d = doc.createElement('div');
    d.className = 'ak-buyut'; d.setAttribute('aria-hidden', 'true'); d.style.background = b.closest('.qbar') ? cs.backgroundImage : 'var(--card)'; doc.body.append(d);
    var ic = 'inset(' + [r.top, win.innerWidth - r.right, win.innerHeight - r.bottom, r.left].map(function (v) { return Math.max(0, v) + 'px'; }).join(' ') + ' round 22px)';
    var an = d.animate([{ clipPath: ic, opacity: 1 }, { opacity: .92, offset: .45 }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.23,1,.32,1)' });
    an.onfinish = an.oncancel = function () { d.remove(); }; setTimeout(function () { d.remove(); }, 600);
  }

  /* =========================================================================
   * ÖZELLİK 4B — MERKEZİ SCROLL LOCK (updateScrollLock)
   * ========================================================================= */
  var scrollLocked = false;
  var savedScrollY = 0;

  function countOpenOverlays() {
    if (!doc) return 0;
    return doc.querySelectorAll('.ak-subpage.is-open, .ak-sheet-wrap.is-open, .ak-morph-wrap.is-open').length;
  }

  function updateScrollLock() {
    if (!doc || !win) return false;
    var openCount = countOpenOverlays();
    var swipeVp = doc.getElementById('ak-svp');
    if (swipeVp) {
      var panes = swipeVp.querySelectorAll('.ak-swipe-pane');
      for (var i = 0; i < panes.length; i++) {
        panes[i].style.overflowY = openCount > 0 ? 'hidden' : 'auto';
      }
      scrollLocked = openCount > 0;
      return scrollLocked;
    }
    if (openCount > 0 && !scrollLocked) {
      savedScrollY = win.scrollY || doc.documentElement.scrollTop || 0;
      scrollLocked = true;
      doc.body.style.position = 'fixed';
      doc.body.style.top = (-savedScrollY) + 'px';
      doc.body.style.width = '100%';
      doc.body.style.overflow = 'hidden';
    } else if (openCount === 0 && scrollLocked) {
      scrollLocked = false;
      doc.body.style.position = '';
      doc.body.style.top = '';
      doc.body.style.width = '';
      doc.body.style.overflow = '';
      win.scrollTo(0, savedScrollY);
    }
    return scrollLocked;
  }

  function closeAllOverlays() {
    if (!doc) return;
    if (activeSheetClose) activeSheetClose(false);
    if (activeMorphClose) activeMorphClose();
    var subs = doc.querySelectorAll('.ak-subpage');
    for (var i = 0; i < subs.length; i++) subs[i].remove();
    subPageStack.length = 0;
    updateScrollLock();
  }

  /* =========================================================================
   * ÖZELLİK 2 — AŞAĞI ÇEKİLEBİLİR ONAY ÇEKMECESİ (.ak-sheet)
   * ========================================================================= */
  var activeSheetClose = null;

  function openSheet(opts) {
    if (!doc) return Promise.resolve(false);
    var o = opts || {};
    if (activeSheetClose) activeSheetClose(false);

    return new Promise(function (resolve) {
      var wrap = doc.createElement('div');
      wrap.className = 'ak-sheet-wrap';
      wrap.innerHTML = [
        '<div class="ak-sheet-backdrop" data-ak-sheet-cancel></div>',
        '<div class="ak-sheet" role="dialog" aria-modal="true" aria-labelledby="ak-sh-t">',
        '  <div class="ak-sheet-drag-zone">',
        '    <div class="ak-sheet-grabber" aria-hidden="true"><span></span></div>',
        '    <h2 class="ak-sheet-title" id="ak-sh-t">' + esc(o.title || 'Onay') + '</h2>',
        '  </div>',
        o.message ? '  <p class="ak-sheet-msg">' + esc(o.message) + '</p>' : '',
        '  <div class="ak-sheet-grid">',
        '    <button type="button" class="ak-btn ak-btn--md ak-btn--block ' + esc(o.confirmClass || 'ak-btn--danger') + '" id="ak-sh-ok">' + esc(o.confirmLabel || 'Onayla') + '</button>',
        '    <button type="button" class="ak-btn ak-btn--md ak-btn--block" id="ak-sh-no">' + esc(o.cancelLabel || 'Vazgeç') + '</button>',
        '  </div>',
        '</div>'
      ].join('');

      doc.body.appendChild(wrap);
      var sheet = wrap.querySelector('.ak-sheet');
      var dragZone = wrap.querySelector('.ak-sheet-drag-zone');
      var settled = false;

      function finish(result) {
        if (settled) return;
        settled = true;
        activeSheetClose = null;
        if (doc) doc.removeEventListener('keydown', onKey);
        wrap.classList.remove('is-open');
        sheet.style.transform = '';
        updateScrollLock();
        setTimeout(function () {
          if (wrap.parentNode) wrap.remove();
          updateScrollLock();
        }, 320);
        resolve(Boolean(result));
      }

      activeSheetClose = finish;

      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); finish(false); }
      }
      doc.addEventListener('keydown', onKey);

      wrap.querySelector('[data-ak-sheet-cancel]').onclick = function () { finish(false); };
      wrap.querySelector('#ak-sh-no').onclick = function () { finish(false); };
      wrap.querySelector('#ak-sh-ok').onclick = function () { finish(true); };

      // Sürükleme yalnızca grabber/başlık alanından başlar (buton tıklamalarını bozmaz)
      var dragging = false, startY = 0, dy = 0;
      dragZone.addEventListener('pointerdown', function (e) {
        dragging = true; startY = e.clientY; dy = 0;
        sheet.style.transition = 'none';
        if (dragZone.setPointerCapture) { try { dragZone.setPointerCapture(e.pointerId); } catch (_) {} }
      });
      dragZone.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        dy = Math.max(0, e.clientY - startY);
        sheet.style.transform = 'translateY(' + dy + 'px)';
      });
      function endDrag() {
        if (!dragging) return;
        dragging = false;
        sheet.style.transition = '';
        var h = sheet.offsetHeight || 200;
        if (dy > h * 0.30) finish(false);
        else sheet.style.transform = '';
      }
      dragZone.addEventListener('pointerup', endDrag);
      dragZone.addEventListener('pointercancel', endDrag);

      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          wrap.classList.add('is-open');
          updateScrollLock();
        });
      });
    });
  }

  /* =========================================================================
   * ÖZELLİK 3 — BUTONDAN GENİŞLEYEN CAM MENÜ (GÜNLÜK HEDEF, HATIRLATICI)
   * ========================================================================= */
  var activeMorphClose = null;

  function openGlassMenu(triggerEl, selectEl) {
    if (!doc || !triggerEl || !selectEl) return null;
    if (activeMorphClose) activeMorphClose();

    var rect = triggerEl.getBoundingClientRect();
    var vw = win ? win.innerWidth : 390;
    var vh = win ? win.innerHeight : 844;
    var opts = Array.prototype.slice.call(selectEl.options || []);

    // v2.4.2: kompakt menü (max-content, 220–260 px); tetikleyici hapın hemen altında, sol kenarına hizalı.
    var wrap = doc.createElement('div');
    wrap.className = 'ak-morph-wrap';
    wrap.innerHTML = [
      '<div class="ak-morph-bg" data-morph-close></div>',
      '<div class="ak-morph-menu" role="listbox" tabindex="-1" style="left:16px;top:16px">',
      opts.map(function (op, i) {
        var sel = String(op.value) === String(selectEl.value);
        // --i: sıralı giriş gecikmesi (45 ms × sıra, CSS)
        return '<button type="button" class="ak-morph-opt' + (sel ? ' is-selected' : '') + '" role="option" aria-selected="' + sel + '" data-val="' + esc(op.value) + '" style="--i:' + i + '"><span class="ak-morph-ck" aria-hidden="true">' + (sel ? '✓' : '') + '</span><span>' + esc(op.textContent) + '</span></button>';
      }).join(''),
      '</div>'
    ].join('');

    doc.body.appendChild(wrap);
    var menuEl = wrap.querySelector('.ak-morph-menu');
    // offsetWidth/Height transform (scale) içermez: kapalı (küçük) haldeyken de gerçek boyut ölçülür.
    var menuWidth = menuEl.offsetWidth || 220;
    var menuH = menuEl.offsetHeight || Math.min(300, opts.length * 46 + 16);
    var left = Math.min(Math.max(16, rect.left), vw - menuWidth - 16);
    var below = rect.bottom + 8;
    var top = below + menuH <= vh - 16 ? below : Math.max(16, rect.top - menuH - 8);
    var originX = Math.max(12, Math.min(menuWidth - 12, (rect.left + rect.width / 2) - left));
    var originY = top >= rect.bottom ? 0 : menuH;
    menuEl.style.left = Math.round(left) + 'px';
    menuEl.style.top = Math.round(top) + 'px';
    menuEl.style.transformOrigin = Math.round(originX) + 'px ' + Math.round(originY) + 'px';
    // Yaylı açılış tetikleyiciden doğru kayar: menü altta ise yukarıdan, üstte ise aşağıdan gelir
    wrap.style.setProperty('--ty', originY ? '8px' : '-8px');

    var closed = false;

    function close(back) {
      if (closed) return;
      closed = true;
      activeMorphClose = null;
      doc.removeEventListener('keydown', onKey);
      triggerEl.setAttribute('aria-expanded', 'false');
      // Klavyeyle seçim/Escape sonrası odak tetikleyiciye döner (odak menüde kalıp kaybolmasın)
      if (back !== false && wrap.contains(doc.activeElement) && triggerEl.isConnected) triggerEl.focus({ preventScroll: true });
      wrap.classList.remove('is-open');
      updateScrollLock();
      // Kapanış geçişi 180 ms (azaltılmış harekette 120 ms solma): bitince kaldır
      var calmMq = win && win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(function () { if (wrap.parentNode) wrap.remove(); updateScrollLock(); }, calmMq ? 130 : 190);
    }

    activeMorphClose = close;
    var btns = wrap.querySelectorAll('.ak-morph-opt');
    // Liste kutusu klavye düzeni: oklar/Home/End seçenekler arasında gezer, Enter/Boşluk seçer (butonun kendi click'i), Escape kapatır.
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      var list = Array.prototype.slice.call(btns), k = list.indexOf(doc.activeElement), n = list.length;
      if (!n) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[k < 0 ? 0 : (k + (e.key === 'ArrowDown' ? 1 : n - 1)) % n].focus(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); list[e.key === 'Home' ? 0 : n - 1].focus(); }
      else if (e.key === 'Tab') close(false);
    }
    doc.addEventListener('keydown', onKey);

    wrap.querySelector('[data-morph-close]').onclick = function () { close(false); };
    for (var i = 0; i < btns.length; i++) {
      btns[i].onclick = function () {
        var nextVal = this.getAttribute('data-val');
        close();
        if (String(selectEl.value) !== String(nextVal)) {
          selectEl.value = nextVal;
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (typeof triggerEl._syncLabel === 'function') triggerEl._syncLabel();
      };
    }

    triggerEl.setAttribute('aria-expanded', 'true');
    var cur = wrap.querySelector('.ak-morph-opt.is-selected') || btns[0];
    if (cur) cur.focus({ preventScroll: true });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        wrap.classList.add('is-open');
        updateScrollLock();
      });
    });
    return close;
  }

  // Gizlenen yerel denetimin erişilebilir adını yerine konan öğeye taşır: aria-label / aria-labelledby, yoksa <label> (içindeki ilk <span> varsa o).
  var akLabelN = 0;
  function labelFrom(srcEl, dstEl, extraIds) {
    var ids = null;
    if (srcEl.getAttribute('aria-labelledby')) ids = srcEl.getAttribute('aria-labelledby');
    else if (srcEl.getAttribute('aria-label')) { dstEl.setAttribute('aria-label', srcEl.getAttribute('aria-label')); ids = null; }
    else {
      var lab = (srcEl.labels && srcEl.labels[0]) || (srcEl.closest && srcEl.closest('label'));
      if (lab) {
        var txt = lab.querySelector('span') || lab;
        if (!txt.id) txt.id = (srcEl.id || 'ak') + '-lbl' + (srcEl.id ? '' : ++akLabelN);
        ids = txt.id;
      }
    }
    if (extraIds) ids = ids ? ids + ' ' + extraIds : (dstEl.getAttribute('aria-label') ? null : extraIds);
    if (ids) dstEl.setAttribute('aria-labelledby', ids);
  }

  function enhanceSelect(selectEl) {
    if (!doc || !selectEl || selectEl.dataset.akEnhanced) return null;
    selectEl.dataset.akEnhanced = '1';
    selectEl.classList.add('ak-select-hidden');
    var oldGsel = selectEl.parentNode && selectEl.parentNode.querySelector('.gsel');
    if (oldGsel) oldGsel.style.setProperty('display', 'none', 'important');

    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'ak-btn ak-btn--md ak-select-trigger';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    if (selectEl.id) btn.id = selectEl.id + '-trig';
    labelFrom(selectEl, btn, btn.id || null);

    var chevron = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    btn._syncLabel = function () {
      var selOpt = selectEl.options[selectEl.selectedIndex];
      var txt = selOpt ? selOpt.textContent : '';
      btn.innerHTML = '<span>' + esc(txt) + '</span>' + chevron;
    };
    btn._syncLabel();

    selectEl.addEventListener('change', btn._syncLabel);
    btn.onclick = function (e) {
      e.preventDefault();
      openGlassMenu(btn, selectEl);
    };
    selectEl.parentNode.insertBefore(btn, selectEl.nextSibling);
    // Etiketin denetimi gizli <select> olduğundan yazıya dokunmak hiçbir şey yapmazdı: etiket de menüyü açar
    var lab = selectEl.closest ? selectEl.closest('label') : null;
    if (lab) lab.addEventListener('click', function (e) { if (btn.contains(e.target)) return; e.preventDefault(); btn.click(); });
    return btn;
  }

  /* =========================================================================
   * ÖZELLİK 4A — EVRENSEL ALT SAYFA (.ak-subpage) YÖNETİCİSİ
   * ========================================================================= */
  var subPageStack = [];
  var backBtnBound = false;

  function ensureBackListeners() {
    if (!doc || backBtnBound) return;
    backBtnBound = true;
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && subPageStack.length && !activeSheetClose && !activeMorphClose) {
        e.preventDefault();
        closeSubPage(subPageStack[subPageStack.length - 1]);
      }
    });
    if (win && win.Capacitor && win.Capacitor.Plugins && win.Capacitor.Plugins.App && typeof win.Capacitor.Plugins.App.addListener === 'function') {
      try {
        win.Capacitor.Plugins.App.addListener('backButton', function () {
          if (subPageStack.length) closeSubPage(subPageStack[subPageStack.length - 1]);
        });
      } catch (_) {}
    }
  }

  function openSubPage(id, opts) {
    if (!doc) return null;
    ensureBackListeners();
    var o = opts || {};
    var el = doc.getElementById(id);
    if (!el) {
      el = doc.createElement('section');
      el.className = 'ak-subpage';
      el.id = id;
      el.setAttribute('data-title', o.title || '');
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      doc.body.appendChild(el);
    } else if (o.title) {
      el.setAttribute('data-title', o.title);
    }

    var title = el.getAttribute('data-title') || o.title || '';
    var backSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
    var bodyHTML = o.html !== undefined ? o.html : (el.dataset.staticBody || el.innerHTML);

    barEp++; // alt sayfa girişi: içindeki çubuklar %0'dan dolar
    el.innerHTML = [
      '<div class="ak-sub-inner">',
      '  <header class="ak-sub-bar">',
      '    <button type="button" class="ak-btn ak-btn--sm ak-sub-back" aria-label="Geri">' + backSvg + '<span>Geri</span></button>',
      '    <h1 class="ak-sub-title" tabindex="-1">' + esc(title) + '</h1>',
      '    <span class="ak-sub-spacer" aria-hidden="true"></span>',
      '  </header>',
      '  <div class="ak-sub-body">' + bodyHTML + '</div>',
      '</div>'
    ].join('');

    el.querySelector('.ak-sub-back').onclick = function () { closeSubPage(id); };
    el._akOnClose = typeof o.onClose === 'function' ? o.onClose : null;
    el.hidden = false;
    el.setAttribute('aria-hidden', 'false');

    var idx = subPageStack.indexOf(id);
    if (idx !== -1) subPageStack.splice(idx, 1);
    subPageStack.push(id);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        el.classList.add('is-open');
        updateScrollLock();
        observeProgressBars(el);
        if (typeof o.onMount === 'function') o.onMount(el);
      });
    });
    return el;
  }

  function closeSubPage(id) {
    if (!doc) return;
    var targetId = id || subPageStack[subPageStack.length - 1];
    if (!targetId) return;
    var el = doc.getElementById(targetId);
    var idx = subPageStack.indexOf(targetId);
    if (idx !== -1) subPageStack.splice(idx, 1);
    if (!el) { updateScrollLock(); return; }

    var done = false;
    function cleanup() {
      if (done) return;
      done = true;
      el.removeEventListener('transitionend', onEnd);
      if (!el.classList.contains('is-open') && el.parentNode) {
        el.remove();
      }
      updateScrollLock();
      if (el._akOnClose && !el.classList.contains('is-open')) el._akOnClose(); // kapanış animasyonu bittikten sonra
    }
    function onEnd(e) { if (e.target === el) cleanup(); }
    el.style.pointerEvents = 'none';
    el.addEventListener('transitionend', onEnd);
    setTimeout(cleanup, 380);

    el.classList.remove('is-open');
    updateScrollLock();
  }

  /* =========================================================================
   * ÖZELLİK 5A — TEMA SİSTEMİ (akimli-theme: light | dark | system)
   * ========================================================================= */
  var mqObj = null;
  var mqHandler = null;

  function getTheme() {
    try {
      var v = root.localStorage && root.localStorage.getItem(THEME_KEY);
      return (v === 'light' || v === 'dark' || v === 'system') ? v : 'system';
    } catch (_) {
      return 'system';
    }
  }

  function syncThemeColorMeta() {
    if (!doc || !win || !win.getComputedStyle) return;
    var bg = win.getComputedStyle(doc.documentElement).getPropertyValue('--bg').trim()
      || win.getComputedStyle(doc.body).backgroundColor
      || '#0b1c1a';
    var metas = doc.querySelectorAll('meta[name="theme-color"]');
    if (metas.length) {
      for (var i = 0; i < metas.length; i++) metas[i].setAttribute('content', bg);
    } else {
      var m = doc.createElement('meta');
      m.name = 'theme-color';
      m.content = bg;
      doc.head.appendChild(m);
    }
  }

  function applyTheme(pref) {
    var mode = (pref === 'light' || pref === 'dark' || pref === 'system') ? pref : 'system';
    try { if (root.localStorage) root.localStorage.setItem(THEME_KEY, mode); } catch (_) {}

    if (mqObj && mqHandler) {
      if (mqObj.removeEventListener) mqObj.removeEventListener('change', mqHandler);
      else if (mqObj.removeListener) mqObj.removeListener(mqHandler);
      mqHandler = null;
    }

    var resolved = mode;
    if (mode === 'system' && win && win.matchMedia) {
      mqObj = win.matchMedia('(prefers-color-scheme: dark)');
      resolved = mqObj.matches ? 'dark' : 'light';
      mqHandler = function (ev) {
        if (doc && doc.documentElement) {
          doc.documentElement.dataset.theme = ev.matches ? 'dark' : 'light';
          syncThemeColorMeta();
        }
      };
      if (mqObj.addEventListener) mqObj.addEventListener('change', mqHandler);
      else if (mqObj.addListener) mqObj.addListener(mqHandler);
    } else if (mode === 'system') {
      resolved = 'light';
    }

    if (doc && doc.documentElement) {
      doc.documentElement.dataset.theme = resolved;
      syncThemeColorMeta();
    }
    return { mode: mode, resolved: resolved };
  }

  function renderThemeCardHTML() {
    var cur = getTheme();
    var opts = [
      { id: 'light', label: 'Açık' },
      { id: 'dark', label: 'Koyu' },
      { id: 'system', label: 'Sistem Varsayılanı' }
    ];
    var idx = cur === 'dark' ? 1 : (cur === 'system' ? 2 : 0);
    return [
      '<section class="sec" aria-labelledby="h-tm">',
      '  <h2 id="h-tm">Tema</h2>',
      '  <div class="ak-seg" data-ak-theme-seg style="--seg-i:' + idx + '" role="radiogroup" aria-label="Tema seçimi">',
      '    <span class="ak-seg-indicator" aria-hidden="true"></span>',
      opts.map(function (o, i) {
        return '<button type="button" class="ak-seg-opt' + (o.id === cur ? ' is-active' : '') + '" role="radio" aria-checked="' + (o.id === cur) + '" data-tmode="' + o.id + '" data-tidx="' + i + '">' + o.label + '</button>';
      }).join(''),
      '  </div>',
      '</section>'
    ].join('');
  }

  function bindThemeCard(container) {
    if (!container) return;
    var seg = container.querySelector('[data-ak-theme-seg]');
    if (!seg) return;
    var btns = seg.querySelectorAll('[data-tmode]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].onclick = function () {
        var m = this.getAttribute('data-tmode');
        var idx = this.getAttribute('data-tidx');
        seg.style.setProperty('--seg-i', idx);
        for (var j = 0; j < btns.length; j++) {
          var on = btns[j] === this;
          btns[j].classList.toggle('is-active', on);
          btns[j].setAttribute('aria-checked', String(on));
        }
        applyTheme(m);
      };
    }
  }

  /* =========================================================================
   * ÖZELLİK 5B — iOS HAP TOGGLE (54x31, TOPUZ 32x25, 0..16px, CAM DAMLASI)
   * ========================================================================= */
  function enhanceToggle(inputEl) {
    if (!doc || !inputEl || inputEl.dataset.akToggle) return null;
    inputEl.dataset.akToggle = '1';
    inputEl.classList.add('ak-toggle-hidden');

    var wrap = doc.createElement('span');
    wrap.className = 'ak-toggle' + (inputEl.checked ? ' is-on' : '') + (inputEl.disabled ? ' is-disabled' : '');
    wrap.setAttribute('role', 'switch');
    wrap.setAttribute('tabindex', inputEl.disabled ? '-1' : '0');
    wrap.setAttribute('aria-checked', String(Boolean(inputEl.checked)));
    if (inputEl.disabled) wrap.setAttribute('aria-disabled', 'true');
    wrap.innerHTML = '<span class="ak-toggle-thumb"></span>';
    labelFrom(inputEl, wrap);

    var thumb = wrap.querySelector('.ak-toggle-thumb');
    inputEl.parentNode.insertBefore(wrap, inputEl.nextSibling);

    function syncVisual() {
      var on = Boolean(inputEl.checked), off = Boolean(inputEl.disabled);
      wrap.classList.toggle('is-on', on);
      wrap.classList.toggle('is-disabled', off);
      wrap.setAttribute('aria-checked', String(on));
      wrap.setAttribute('tabindex', off ? '-1' : '0');
      if (off) wrap.setAttribute('aria-disabled', 'true'); else wrap.removeAttribute('aria-disabled');
      thumb.style.removeProperty('transform');
    }
    inputEl.addEventListener('change', syncVisual);
    // disabled sonradan değişirse (change olayı gelmez) anahtar da güncellenir
    if (root.MutationObserver) new root.MutationObserver(syncVisual).observe(inputEl, { attributes: true, attributeFilter: ['disabled'] });

    function setChecked(nextVal) {
      if (inputEl.disabled || Boolean(inputEl.checked) === Boolean(nextVal)) return;
      inputEl.checked = Boolean(nextVal);
      syncVisual();
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    }

    var dragging = false, startX = 0, basePos = 0, curPos = 0, moved = false, suppressClick = false;

    wrap.addEventListener('pointerdown', function (e) {
      if (inputEl.disabled || e.button) return;
      e.preventDefault();
      dragging = true;
      moved = false;
      startX = e.clientX;
      basePos = inputEl.checked ? 16 : 0;
      curPos = basePos;
      wrap.classList.add('is-held');
      thumb.style.setProperty('transform', 'translateX(' + curPos + 'px) scale(1.14,1.08)', 'important');
      if (wrap.setPointerCapture) { try { wrap.setPointerCapture(e.pointerId); } catch (_) {} }
    });

    wrap.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) >= 4) moved = true;
      curPos = Math.max(0, Math.min(16, basePos + dx));
      thumb.style.setProperty('transform', 'translateX(' + curPos + 'px) scale(1.14,1.08)', 'important');
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      wrap.classList.remove('is-held');
      thumb.style.removeProperty('transform');
      if (e && e.type === 'pointerup') {
        suppressClick = true;
        setTimeout(function () { suppressClick = false; }, 80);
        if (moved) setChecked(curPos > 8);
        else setChecked(!inputEl.checked);
      } else {
        syncVisual();
      }
    }
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);

    // Label click çift tetikleme koruması
    var parentLabel = inputEl.closest ? inputEl.closest('label') : null;
    if (parentLabel) {
      parentLabel.addEventListener('click', function (e) {
        if (suppressClick) { e.preventDefault(); e.stopPropagation(); }
      }, true);
    }

    wrap.addEventListener('keydown', function (e) {
      if (inputEl.disabled) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setChecked(!inputEl.checked);
      }
    });

    return wrap;
  }

  /* =========================================================================
   * ÖZELLİK 6 — ROZETLER ALT SAYFASI, ROLLING COUNTER & İLERLEME PARILTISI
   * ========================================================================= */
  function loadBadgeTimes() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(BADGE_TIME_KEY);
      var map = raw ? JSON.parse(raw) : null;
      return map && typeof map === 'object' ? map : {}; // bozuk kayıt (null, sayı) Rozetler sayfasını düşürmesin
    } catch (_) { return {}; }
  }

  function saveBadgeTimes(map) {
    try { if (root.localStorage) root.localStorage.setItem(BADGE_TIME_KEY, JSON.stringify(map)); } catch (_) {}
  }

  function computeBadgeProgress(name, isEarned, state) {
    if (isEarned) return 100;
    var s = state || {};
    var doneCount = s.done ? Object.keys(s.done).length : 0;
    var ok = s.ok || {};
    var ratio = null;
    if (name === 'İlk ışık') ratio = doneCount / 1;
    else if (name === 'Hatasız') ratio = (s.perfect || 0) / 1;
    else if (name === 'Günün akımı') ratio = (s.goalDays || 0) / 3;
    else if (name === 'Üç gün') ratio = (s.bestStreak || 0) / 3;
    else if (name === 'Tam hafta') ratio = (s.bestStreak || 0) / 7;
    else if (name === 'Renk ustası') ratio = ((ok.oku || 0) + (ok.kur || 0)) / 8;
    else if (name === 'Arıza avcısı') ratio = (ok.ariza || 0) / 7;
    else if (name === 'Tamirci') ratio = (s.fixed || 0) / 10;
    else if (name === 'Beş yüz') ratio = (s.xp || 0) / 500;
    else if (name === 'Zor iş') ratio = (ok.z3 || 0) / 20;
    else if (name === 'Tam devre') ratio = doneCount / 38;
    if (ratio === null || !isFinite(ratio)) return 0;
    return Math.max(0, Math.min(100, Math.round(ratio * 100)));
  }

  function renderBadgesPageHTML(badges, state, badgeSvgFn) {
    var times = loadBadgeTimes();
    var changed = false;
    var now = Date.now();
    var earned = [], locked = [];

    for (var i = 0; i < badges.length; i++) {
      var b = badges[i];
      var isEarned = Boolean(b[2](state));
      var pct = computeBadgeProgress(b[0], isEarned, state);
      if (isEarned && !times[b[0]]) {
        times[b[0]] = now + i;
        changed = true;
      }
      var item = { name: b[0], desc: b[1], earned: isEarned, pct: pct, earnedAt: times[b[0]] || 0, idx: i };
      if (isEarned) earned.push(item);
      else locked.push(item);
    }
    if (changed) saveBadgeTimes(times);

    // Kazanılanlar en son kazanılan en başta (earnedAt azalan), kazanılmayanlar mevcut sırada
    earned.sort(function (a, b) { return (b.earnedAt - a.earnedAt) || (b.idx - a.idx); });
    var all = earned.concat(locked);

    return [
      '<p class="note" style="margin-bottom:14px"><b>' + earned.length + ' / ' + badges.length + ' Rozet Kazanıldı</b></p>',
      '<div class="ak-bdg-grid">',
      all.map(function (it) {
        return [
          '<article class="ak-bdg-card' + (it.earned ? ' is-earned' : '') + '">',
          '  <div class="ak-bdg-ic">' + (typeof badgeSvgFn === 'function' ? badgeSvgFn(it.earned) : '') + '</div>',
          '  <h3>' + esc(it.name) + '</h3>',
          '  <p>' + esc(it.desc) + '</p>',
          '  <div class="bar ak-shimmer-bar" role="progressbar" aria-label="' + esc(it.name) + '" aria-valuenow="' + it.pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + it.pct + '%"></i></div>',
          '  <small>' + (it.earned ? 'Kazanıldı · %100' : '%' + it.pct) + '</small>',
          '</article>'
        ].join('');
      }).join(''),
      '</div>'
    ].join('');
  }

  // Sayı değişince rakamlar kendi sütununda yuvarlanır (birler basamağından başlayarak 70 ms arayla). Metin hemen son değerdir:
  // ekran okuyucu ve textContent hep doğru sayıyı görür. Yuvarlanan katman aria-hidden, rakamları CSS içeriğinden gelir.
  function rollNumber(el, from, to, suffix) {
    if (!el) return;
    var f = Math.max(0, Math.round(Number(from) || 0)), t = Math.max(0, Math.round(Number(to) || 0)), sfx = suffix || '';
    clearTimeout(el._akRoll);
    el.classList.remove('ak-rolling');
    el.classList.add('ak-tabular');
    el.textContent = t + sfx; // eski katmanı da kaldırır
    if (f === t || barReduce() || !el.animate) return;
    var a = String(f), b = String(t), n = b.length, lay = doc.createElement('span');
    lay.className = 'ak-roll'; lay.setAttribute('aria-hidden', 'true'); lay.setAttribute('data-s', sfx);
    lay.style.color = win.getComputedStyle(el).color;
    el.appendChild(lay);
    el.classList.add('ak-rolling');
    for (var i = 0; i < n; i++) {
      var col = doc.createElement('i'), s = doc.createElement('b'), o = a.charAt(a.length - n + i); // eski sayı kısaysa sütun boştan başlar
      var y0 = 'translateY(' + -(o === '' ? 0 : +o + 1) * 1.2 + 'em)', y1 = 'translateY(' + -(+b.charAt(i) + 1) * 1.2 + 'em)';
      s.style.transform = y1;
      col.appendChild(s); lay.appendChild(col);
      s.animate([{ transform: y0 }, { transform: y1 }], { duration: 520, delay: (n - 1 - i) * 70, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' });
    }
    el._akRoll = setTimeout(function () { lay.remove(); el.classList.remove('ak-rolling'); }, 540 + n * 70);
  }

  // v2.5: BÜTÜN ilerleme çubukları yumuşak dolar (yalnız görünüm; aria-* ve satır içi style.width hep son değerdir).
  // - İlk görünüşte ya da ekran/sekme/alt sayfa girişinde %0'dan hedefe (950 ms, yavaşlayan), birkaç çubuk hafif sıralı.
  // - Kaydırılan bölmede aşağıda kalan çubuk ekrana girince dolar (IntersectionObserver), her girişte bir kez.
  // - Görünürken değer değişirse (ders ilerlemesi, kazanılan XP) eski değerden yeniye akar; yeniden çizimde de
  //   aynı çubuğun (ekran + bağlam + ad) son değeri hatırlanır, artmışsa eskiden yeniye akar.
  // - Azaltılmış harekette hiçbir şey canlandırılmaz. Görsel değer Web Animations ile verilir; style.width'e dokunulmaz.
  var BAR_I = '.bar > i, .duo-prog > i';
  var BAR_SEG = 'ol.sbar, ol.dots';
  var BAR_ALL = BAR_I + ', ' + BAR_SEG;
  var BAR_FILL_MS = 950, BAR_CHG_MS = 600, BAR_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)', BAR_STEP = 70;
  var barMem = {}, barEp = 0, barHash = null, barIO = null, barMO = null;
  function barReduce() { return !!(win && win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function barClamp(n) { n = Number(n); return Math.max(0, Math.min(100, isFinite(n) ? n : 0)); }
  function barEntry() {
    var h = win && win.location ? win.location.hash : '';
    if (h !== barHash) { barHash = h; barEp++; } // adres değişti: yeni ekran girişi
    return h + '~' + barEp;
  }
  function barVal(el) {
    if (el.tagName === 'OL') return el.querySelectorAll('li.on').length;
    var w = el.style.width;
    if (!w) w = el.getAttribute('data-ak-target') || '0';
    return barClamp(parseFloat(w));
  }
  function barKey(el) {
    var sc = el.closest('[data-spane]'), sub = el.closest('.ak-subpage');
    var scope = sc ? sc.getAttribute('data-spane') : sub ? sub.id : 'app';
    var ctx = el.closest('.top, .gl, .goal, .rp, .qst li, .soz, .ak-bdg-card, .duo-prog');
    var box = el.tagName === 'OL' ? el : el.parentNode;
    var label = (box && box.getAttribute('aria-label')) || '';
    var c = ctx ? ctx.className.split(' ')[0] || ctx.tagName : '';
    return scope + '|' + c + '|' + label;
  }
  function barSegs(el) { var r = []; var li = el.children; for (var i = 0; i < li.length; i++) if (li[i].classList.contains('on')) r.push(li[i]); return r; }
  // Bekleme: çubuk görünene dek başlangıç değerinde çizilir (ilk karede son değer parlamasın)
  function barPend(el, from) {
    var b = el._akBar; b.from = from; b.pend = true;
    if (b.seg) { var s = barSegs(el); for (var i = 0; i < s.length; i++) s[i].classList.toggle('ak-sp', i >= from); return; }
    if (el._akAnim) { el._akAnim.cancel(); el._akAnim = null; }
    el.classList.remove('ak-ba');
    el.style.setProperty('--ak-from', from + '%');
    el.classList.add('ak-bp');
  }
  function barClear(el) {
    var b = el._akBar; if (b) b.pend = false;
    if (b && b.seg) { var s = el.querySelectorAll('li.ak-sp'); for (var i = 0; i < s.length; i++) s[i].classList.remove('ak-sp'); return; }
    if (el._akAnim) { el._akAnim.cancel(); el._akAnim = null; }
    el.classList.remove('ak-bp', 'ak-ba');
    el.style.removeProperty('--ak-from');
  }
  function barPlay(el, from, to, delay, dur) {
    var b = el._akBar; b.pend = false;
    barMem[b.key] = { v: to, ent: barEntry() }; // hatırlanan: kullanıcının gördüğü son değer
    if (b.seg) {
      var s = barSegs(el), n = Math.max(1, to - from), step = Math.min(80, 700 / n), dots = el.classList.contains('dots');
      for (var i = 0; i < s.length; i++) {
        var li = s[i]; li.classList.remove('ak-sp');
        if (i < from || !li.animate) continue;
        li.animate(dots ? [{ transform: 'scale(0.2)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 320, delay: delay + (i - from) * step, easing: BAR_EASE, fill: 'backwards' });
      }
      return;
    }
    el.classList.remove('ak-bp');
    el.style.removeProperty('--ak-from');
    if (!el.animate || from === to) { barClear(el); return; }
    if (el._akAnim) el._akAnim.cancel();
    el.classList.add('ak-ba'); // CSS geçişi kapalı: geçişler animasyonu ezer
    var a = el.animate([{ width: from + '%' }, { width: to + '%' }], { duration: dur, delay: delay, easing: BAR_EASE, fill: 'backwards' });
    el._akAnim = a;
    a.onfinish = function () { if (el._akAnim === a) { el._akAnim = null; el.classList.remove('ak-ba'); } };
  }
  function barNow(el) { // canlanma sürerken o anki görsel yüzde
    var p = el.parentNode, pw = p && p.getBoundingClientRect().width;
    return pw ? barClamp(el.getBoundingClientRect().width / pw * 100) : el._akBar.v;
  }
  function barOnIO(entries) {
    var go = [];
    for (var i = 0; i < entries.length; i++) {
      var el = entries[i].target, b = el._akBar;
      if (!b) continue;
      b.vis = entries[i].isIntersecting;
      if (b.vis && b.pend) go.push(el);
    }
    go.sort(function (x, y) { return x.compareDocumentPosition(y) & 4 ? -1 : 1; });
    for (var j = 0; j < go.length; j++) {
      var g = go[j], gb = g._akBar;
      barPlay(g, gb.from, gb.v, Math.min(j, 6) * BAR_STEP, gb.from > 0 && !gb.seg ? BAR_CHG_MS : BAR_FILL_MS);
    }
  }
  function barAdopt(el) {
    if (el._akBar) { if (barIO) barIO.observe(el); return; } // taşınan öğe
    var seg = el.tagName === 'OL', v = barVal(el), key = barKey(el), ent = barEntry(), m = barMem[key], fa = el.getAttribute('data-ak-from'), from;
    if (fa !== null) from = seg ? +fa || 0 : barClamp(fa);
    else if (!m) from = 0;
    else if (m.v === v) from = m.ent === ent ? v : 0; // aynı giriş: yeniden çizim sessiz; yeni giriş: baştan dolar
    else from = m.v < v ? m.v : 0; // arttıysa eskiden yeniye
    el._akBar = { key: key, v: v, seg: seg, from: from, pend: false, vis: false };
    if (barIO) barIO.observe(el);
    if (from !== v && !barReduce() && barIO) barPend(el, from); // görününce dolar (hatırlanan değer o an güncellenir)
    else barMem[key] = { v: v, ent: ent };
  }
  function barChanged(el) { // aynı öğede değer değişti (ör. ders çubuğu cevapta)
    var b = el._akBar, v = barVal(el);
    if (!b || v === b.v) return;
    var old = b.pend ? b.from : (el._akAnim ? barNow(el) : b.v);
    b.v = v;
    if (barReduce() || !barIO) { barMem[b.key] = { v: v, ent: barEntry() }; barClear(el); return; }
    if (b.pend) return; // görününce bekleyen başlangıçtan yeni değere dolar
    if (b.vis) barPlay(el, old, v, 0, BAR_CHG_MS);
    else barPend(el, old);
  }
  function barEach(node, fn) {
    if (!node || node.nodeType !== 1) return;
    if (node.matches && node.matches(BAR_ALL)) fn(node);
    var l = node.querySelectorAll(BAR_ALL);
    for (var i = 0; i < l.length; i++) fn(l[i]);
  }
  function barUnobserve(el) { if (barIO && el._akBar) barIO.unobserve(el); }
  function barInit() {
    if (barMO || !doc || !win || !win.MutationObserver) return;
    if (win.IntersectionObserver) barIO = new win.IntersectionObserver(barOnIO, { threshold: 0 });
    if (win.addEventListener) win.addEventListener('hashchange', function () { barEp++; });
    barMO = new win.MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var r = recs[i];
        if (r.type === 'attributes') { if (r.target._akBar) barChanged(r.target); continue; }
        for (var k = 0; k < r.removedNodes.length; k++) barEach(r.removedNodes[k], barUnobserve);
        for (var j = 0; j < r.addedNodes.length; j++) barEach(r.addedNodes[j], barAdopt);
      }
    });
    barMO.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    barEach(doc.documentElement, barAdopt);
  }
  // Ekran/sekme girişi: kökteki çubuklar %0'dan yeniden dolar (görünür olduklarında).
  function replayProgressBars(rootEl) {
    if (!rootEl || !doc || !rootEl.querySelectorAll) return;
    barInit();
    barEp++;
    var reduce = barReduce();
    barEach(rootEl, function (el) {
      if (!el._akBar) { barAdopt(el); return; }
      var b = el._akBar, m = barMem[b.key];
      if (reduce || !barIO || b.v === 0) return;
      barPend(el, m && m.v < b.v ? m.v : 0); // görülmemiş artış eskiden, yoksa %0'dan
      barIO.unobserve(el); barIO.observe(el); // ilk bildirim: şu an görünürse hemen dolar
    });
  }
  // Çizilen kökteki çubukları tanır (yeni olanlar zaten MutationObserver ile yakalanır).
  function observeProgressBars(rootEl) {
    barInit();
    if (rootEl) barEach(rootEl, barAdopt);
  }

  /* =========================================================================
   * ÖZELLİK 7 — SÜRÜM NOTLARI ALT SAYFASI (SEMVER AZALAN SIRALI)
   * ========================================================================= */
  function renderReleaseNotesHTML() {
    var sorted = CHANGELOG.slice().sort(function (a, b) { return compareSemverDesc(a.version, b.version); });
    return sorted.map(function (rel) {
      var isCur = rel.version === APP_VERSION;
      return [
        '<section class="sec ak-rel-card">',
        '  <h2>Sürüm ' + esc(rel.version) + (isCur ? ' (Güncel)' : '') + '</h2>',
        '  <ul class="ak-rel-list">',
        rel.items.map(function (it) { return '<li>' + esc(it) + '</li>'; }).join(''),
        '  </ul>',
        '</section>'
      ].join('');
    }).join('');
  }

  if (doc) {
    initButtonPhysics();
    applyTheme(getTheme());
    barInit();
  }

  return {
    APP_VERSION: APP_VERSION,
    CHANGELOG: CHANGELOG,
    buyut: buyut,
    initButtonPhysics: initButtonPhysics,
    openSheet: openSheet,
    openGlassMenu: openGlassMenu,
    enhanceSelect: enhanceSelect,
    openSubPage: openSubPage,
    closeSubPage: closeSubPage,
    updateScrollLock: updateScrollLock,
    closeAllOverlays: closeAllOverlays,
    getTheme: getTheme,
    applyTheme: applyTheme,
    renderThemeCardHTML: renderThemeCardHTML,
    bindThemeCard: bindThemeCard,
    enhanceToggle: enhanceToggle,
    renderBadgesPageHTML: renderBadgesPageHTML,
    rollNumber: rollNumber,
    observeProgressBars: observeProgressBars,
    replayProgressBars: replayProgressBars,
    renderReleaseNotesHTML: renderReleaseNotesHTML
  };
}));
