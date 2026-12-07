/**
 * PirilUI24 — Akımlı Sürüm 2.4.0 iOS 26 Liquid Glass Evrensel UI Kütüphanesi
 * Build gerektirmeyen saf IIFE modülü (Browser global + Node CommonJS uyumlu).
 * Kapsam: .ak-btn dokunma fiziği, .ak-sheet alt çekmece, morfolojik cam menü,
 * .ak-subpage alt sayfa yöneticisi, merkezi updateScrollLock(), tema segmented control,
 * iOS 26 hap toggle fiziği, yuvarlanan sayaç/ilerleme parıltısı ve dinamik CHANGELOG.
 */
(function (root, factory) {
  'use strict';
  var api = factory(typeof globalThis !== 'undefined' ? globalThis : root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilUI24 = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function (root) {
  'use strict';

  var THEME_KEY = 'akimli-theme-pref';

  var CHANGELOG = [
    {
      version: '2.4.0',
      current: true,
      items: [
        'Özelleştirilebilir saydam cam, renk seçenekleri ve iOS 26 dokunma şişme/yaylanma animasyonlu evrensel hap (.ak-btn) buton kütüphanesine geçildi.',
        'Ana sekmeler arasına yatay kaydırma geçişi, aktif sekmeye dokununca yukarı kaydırma ve alt navigasyon barına parmağı takip eden sıvı mercek animasyonu eklendi.',
        "Hesap silme, çıkış yapma ve hedef bırakma işlemleri için ekranın en fazla %40'ını kaplayan çift butonlu iOS alt çekmecesi eklendi.",
        'Günlük hedef ve hatırlatıcı seçicileri için butondan genişleyen morfolojik Liquid Glass menü eklendi.',
        'Ayarlar anahtarları yatay uzatılmış iOS hap (pill) formuna güncellendi.',
        'Yatay kayma animasyonlu, arka plan kaydırma kilitli ve cam geri butonlu evrensel alt sayfa (.ak-subpage) sistemi eklendi.',
        'Ayarlar sekmesine Açık, Koyu ve Sistem Varsayılanı tema seçenekleri eklendi.',
        'Profil rozetleri için özet görünüm, ilerleme barlı özel Rozetler sayfası ve yuvarlanan sayaç animasyonları oluşturuldu.',
        'Tüm sekmeler için üst güvenli alan başlık boşlukları iyileştirildi ve dinamik Sürüm Notları sayfası eklendi.'
      ]
    },
    {
      version: '2.3.0',
      items: [
        'Etkileşimli 3D Pırıl asistanı, Türkçe seslendirmeler ve sesli/görüntülü mülakat simülatörü eklendi.',
        'İnteraktif osiloskop simülatörü, devre analizi, mühendislik hesaplayıcıları ve multimetre araçları geliştirildi.',
        'Yeni ders üniteleri, dinamik soru üretici, seviye belirleme testi ve zayıf konu analiz sistemi eklendi.',
        'Dokunsal titreşim desteği, yerel giriş, çevrimdışı bulut eşitleme ve otomatik hatırlatıcı altyapısı kuruldu.',
        'Sözlük arama deneyimi iyileştirildi ve Android mobil paketleme yapısı entegre edildi.'
      ]
    },
    {
      version: '2.2.0',
      items: [
        'Alt navigasyon barı için çok katmanlı Liquid Glass kırılma ve ışık yansıması iyileştirildi.',
        'Ayarlar anahtarlarına dokunma ve sürükleme destekli dinamik cam damlası efekti eklendi.',
        'Sayfa üstü çekmelerde doğal iOS esneme (rubber-band) fiziği tanımlandı.'
      ]
    },
    {
      version: '2.1.0',
      items: [
        'Ana içerik kartları Apple iOS köşe oranlarıyla yuvarlatıldı ve derinlik vurguları eklendi.',
        'Ayarlar menü seçicileri iOS tarzı açılır menülere dönüştürüldü ve sayfa kaydırma alt bar arkasına uzatıldı.'
      ]
    },
    {
      version: '2.0.0',
      items: [
        'Uygulama arayüzü Apple İnsan Arayüzü Yönergeleri (HIG) temel alınarak yeniden kurgulandı.',
        'Yüzen kapsül alt navigasyon barı ve koyu tema katman hiyerarşisi oluşturuldu.'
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

  /* -------------------------------------------------------------------------
   * 1. EVRENSEL .ak-btn BUTON OLUŞTURUCU & DOKUNMA ŞİŞME/YAYLANMA FİZİĞİ
   * ------------------------------------------------------------------------- */
  function renderBtn(opts) {
    var o = opts || {};
    var cls = ['ak-btn'];
    if (o.size) cls.push('ak-btn--' + o.size);
    if (o.variant) cls.push('ak-btn--' + o.variant);
    if (o.block) cls.push('ak-btn--block');
    if (o.className) cls.push(o.className);
    var styleParts = [];
    if (o.tint) styleParts.push('--btn-tint:' + o.tint);
    if (o.border) styleParts.push('--btn-border:' + o.border);
    var idAttr = o.id ? ' id="' + esc(o.id) + '"' : '';
    var styleAttr = styleParts.length ? ' style="' + styleParts.join(';') + '"' : '';
    var extra = o.attrs ? ' ' + o.attrs : '';
    var icon = o.icon ? '<span class="ak-btn-ic" aria-hidden="true">' + o.icon + '</span>' : '';
    return '<button type="button" class="' + cls.join(' ') + '"' + idAttr + styleAttr + extra + '>' + icon + '<span>' + esc(o.label || '') + '</span></button>';
  }

  var btnPhysicsBound = false;
  function initButtonPhysics() {
    if (!doc || btnPhysicsBound) return;
    btnPhysicsBound = true;
    var activeBtn = null;
    function clearPress() {
      if (activeBtn) { activeBtn.classList.remove('is-pressed'); activeBtn = null; }
    }
    doc.addEventListener('pointerdown', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.ak-btn, .btn, .x') : null;
      if (!b || b.disabled) return;
      clearPress();
      activeBtn = b;
      b.classList.add('is-pressed');
    }, { passive: true });
    doc.addEventListener('pointerup', clearPress, { passive: true });
    doc.addEventListener('pointercancel', clearPress, { passive: true });
    doc.addEventListener('pointerleave', clearPress, { passive: true });
    if (win) win.addEventListener('blur', clearPress);
  }

  /* -------------------------------------------------------------------------
   * 2. MERKEZİ ARKA PLAN KAYDIRMA KİLİDİ (updateScrollLock)
   * ------------------------------------------------------------------------- */
  function hasOpenOverlay() {
    if (!doc) return false;
    return Boolean(
      doc.querySelector('.ak-subpage.is-open, .ak-sheet-wrap.is-open, .ak-morph-wrap.is-open')
    );
  }

  function updateScrollLock() {
    if (!doc) return false;
    var locked = hasOpenOverlay();
    doc.documentElement.classList.toggle('ak-scroll-locked', locked);
    doc.body.classList.toggle('ak-scroll-locked', locked);
    var panes = doc.querySelectorAll('.ak-pane');
    for (var i = 0; i < panes.length; i++) {
      panes[i].style.overflowY = locked ? 'hidden' : 'auto';
    }
    return locked;
  }

  /* -------------------------------------------------------------------------
   * 3. EVRENSEL ALT SAYFA (.ak-subpage) YÖNETİCİSİ
   * ------------------------------------------------------------------------- */
  function openSubPage(id, title, bodyHTML, onMount) {
    if (!doc) return null;
    var existing = doc.getElementById('ak-sub-' + id);
    if (existing) existing.remove();

    var backIcon = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
    var el = doc.createElement('section');
    el.id = 'ak-sub-' + id;
    el.className = 'ak-subpage';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', title || id);
    el.innerHTML = [
      '<div class="ak-sub-inner">',
      '  <header class="ak-sub-head">',
      '    ' + renderBtn({ label: 'Geri', size: 'sm', icon: backIcon, className: 'ak-sub-back', attrs: 'aria-label="Geri"' }),
      '    <h1 class="ak-sub-title" tabindex="-1">' + esc(title || '') + '</h1>',
      '    <span class="ak-sub-sp" aria-hidden="true"></span>',
      '  </header>',
      '  <div class="ak-sub-body">' + (bodyHTML || '') + '</div>',
      '</div>'
    ].join('');

    doc.body.appendChild(el);
    var backBtn = el.querySelector('.ak-sub-back');
    if (backBtn) backBtn.onclick = function () { closeSubPage(id); };

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        el.classList.add('is-open');
        updateScrollLock();
        animateProgressBars(el);
        if (typeof onMount === 'function') onMount(el);
      });
    });
    return el;
  }

  function closeSubPage(id) {
    if (!doc) return;
    var el = id ? doc.getElementById('ak-sub-' + id) : doc.querySelector('.ak-subpage.is-open');
    if (!el) return;
    el.classList.remove('is-open');
    updateScrollLock();
    setTimeout(function () {
      if (el && el.parentNode && !el.classList.contains('is-open')) el.remove();
      updateScrollLock();
    }, 360);
  }

  /* -------------------------------------------------------------------------
   * 4. iOS AŞAĞI ÇEKİLEBİLİR ALT ÇEKMECE (.ak-sheet)
   * ------------------------------------------------------------------------- */
  function openConfirmSheet(opts) {
    if (!doc) return null;
    var o = opts || {};
    var prev = doc.getElementById('ak-sheet-wrap');
    if (prev) prev.remove();

    var wrap = doc.createElement('div');
    wrap.id = 'ak-sheet-wrap';
    wrap.className = 'ak-sheet-wrap';
    wrap.innerHTML = [
      '<div class="ak-sheet-bg" data-sheet-close></div>',
      '<div class="ak-sheet" role="dialog" aria-modal="true" aria-label="' + esc(o.title || 'Onay') + '">',
      '  <div class="ak-sheet-grab" aria-hidden="true"><span></span></div>',
      '  <h2 class="ak-sheet-title">' + esc(o.title || 'Emin misin?') + '</h2>',
      o.desc ? '  <p class="ak-sheet-desc">' + esc(o.desc) + '</p>' : '',
      '  <div class="ak-sheet-actions">',
      '    ' + renderBtn({ label: o.confirmLabel || 'Onayla', variant: o.confirmVariant || 'danger', size: 'md', block: true, id: 'ak-sheet-ok' }),
      '    ' + renderBtn({ label: o.cancelLabel || 'Vazgeç', size: 'md', block: true, id: 'ak-sheet-no' }),
      '  </div>',
      '</div>'
    ].join('');

    doc.body.appendChild(wrap);
    var sheet = wrap.querySelector('.ak-sheet');
    var closed = false;

    function close() {
      if (closed) return;
      closed = true;
      wrap.classList.remove('is-open');
      sheet.style.transform = '';
      updateScrollLock();
      setTimeout(function () { if (wrap.parentNode) wrap.remove(); updateScrollLock(); }, 320);
    }

    wrap.querySelector('[data-sheet-close]').onclick = close;
    wrap.querySelector('#ak-sheet-no').onclick = close;
    wrap.querySelector('#ak-sheet-ok').onclick = function () {
      close();
      if (typeof o.onConfirm === 'function') o.onConfirm();
    };

    // Parmağı 1:1 takip eden aşağı sürükleme (%30 eşik)
    var startY = 0, dy = 0, dragging = false;
    sheet.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      dragging = true;
      startY = e.clientY;
      dy = 0;
      sheet.style.transition = 'none';
      if (sheet.setPointerCapture) { try { sheet.setPointerCapture(e.pointerId); } catch (_) {} }
    });
    sheet.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = 'translateY(' + dy + 'px)';
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      sheet.style.transition = '';
      var h = sheet.offsetHeight || 220;
      if (dy > h * 0.30) close();
      else sheet.style.transform = '';
    }
    sheet.addEventListener('pointerup', endDrag);
    sheet.addEventListener('pointercancel', endDrag);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        wrap.classList.add('is-open');
        updateScrollLock();
      });
    });
    return { close: close };
  }

  /* -------------------------------------------------------------------------
   * 5. BUTONDAN GENİŞLEYEN MORFOLOJİK CAM MENÜ (.ak-morph-menu)
   * ------------------------------------------------------------------------- */
  function openMorphMenu(triggerEl, options, selectedValue, onSelect) {
    if (!doc || !triggerEl) return null;
    var prev = doc.getElementById('ak-morph-wrap');
    if (prev) prev.remove();

    var rect = triggerEl.getBoundingClientRect();
    var vw = win ? win.innerWidth : 390;
    var vh = win ? win.innerHeight : 844;
    var menuW = Math.min(280, vw - 32);
    var left = Math.max(16, Math.min(vw - menuW - 16, rect.right - menuW));
    var top = Math.min(vh - 240, Math.max(16, rect.top));
    var originX = Math.max(12, Math.min(menuW - 12, (rect.left + rect.width / 2) - left));
    var originY = Math.max(12, Math.min(180, (rect.top + rect.height / 2) - top));

    var wrap = doc.createElement('div');
    wrap.id = 'ak-morph-wrap';
    wrap.className = 'ak-morph-wrap';
    wrap.innerHTML = [
      '<div class="ak-morph-bg" data-morph-close></div>',
      '<div class="ak-morph-menu" role="listbox" style="width:' + menuW + 'px;left:' + Math.round(left) + 'px;top:' + Math.round(top) + 'px;transform-origin:' + Math.round(originX) + 'px ' + Math.round(originY) + 'px">',
      (options || []).map(function (opt) {
        var sel = String(opt.value) === String(selectedValue);
        return '<button type="button" class="ak-morph-item' + (sel ? ' is-selected' : '') + '" data-mval="' + esc(opt.value) + '" role="option" aria-selected="' + sel + '"><span class="ak-morph-ck" aria-hidden="true">' + (sel ? '✓' : '') + '</span><span>' + esc(opt.label) + '</span></button>';
      }).join(''),
      '</div>'
    ].join('');

    doc.body.appendChild(wrap);
    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      wrap.classList.remove('is-open');
      updateScrollLock();
      setTimeout(function () { if (wrap.parentNode) wrap.remove(); updateScrollLock(); }, 300);
    }

    wrap.querySelector('[data-morph-close]').onclick = close;
    var items = wrap.querySelectorAll('.ak-morph-item');
    for (var i = 0; i < items.length; i++) {
      items[i].onclick = function () {
        var val = this.getAttribute('data-mval');
        close();
        if (typeof onSelect === 'function') onSelect(val);
      };
    }

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        wrap.classList.add('is-open');
        updateScrollLock();
      });
    });
    return { close: close };
  }

  /* -------------------------------------------------------------------------
   * 6. TEMA YÖNETİMİ (AÇIK / KOYU / SİSTEM VARSAYILANI) + THEME-COLOR SENKRONU
   * ------------------------------------------------------------------------- */
  function getThemePref() {
    try {
      var v = root.localStorage && root.localStorage.getItem(THEME_KEY);
      return (v === 'light' || v === 'dark' || v === 'system') ? v : 'system';
    } catch (_) {
      return 'system';
    }
  }

  function resolveEffectiveTheme(pref) {
    var p = pref || getThemePref();
    if (p === 'dark' || p === 'light') return p;
    var mq = win && win.matchMedia ? win.matchMedia('(prefers-color-scheme: dark)') : null;
    return mq && mq.matches ? 'dark' : 'light';
  }

  function applyThemePref(pref) {
    var p = (pref === 'light' || pref === 'dark' || pref === 'system') ? pref : getThemePref();
    try { if (root.localStorage) root.localStorage.setItem(THEME_KEY, p); } catch (_) {}
    var eff = resolveEffectiveTheme(p);
    if (doc && doc.documentElement) {
      if (p === 'system') doc.documentElement.removeAttribute('data-theme');
      else doc.documentElement.setAttribute('data-theme', p);
      // <meta name="theme-color"> anlık güncelle
      var metas = doc.querySelectorAll('meta[name="theme-color"]');
      var bgHex = eff === 'dark' ? '#0b1c1a' : '#eef3ee';
      if (metas.length) {
        for (var i = 0; i < metas.length; i++) metas[i].setAttribute('content', bgHex);
      } else {
        var m = doc.createElement('meta');
        m.name = 'theme-color';
        m.content = bgHex;
        doc.head.appendChild(m);
      }
    }
    return { pref: p, effective: eff };
  }

  var themeListenerBound = false;
  function initThemeSystem() {
    applyThemePref(getThemePref());
    if (!themeListenerBound && win && win.matchMedia) {
      themeListenerBound = true;
      var mq = win.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () { if (getThemePref() === 'system') applyThemePref('system'); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  function renderThemeControlHTML() {
    var cur = getThemePref();
    var opts = [
      { id: 'light', label: 'Açık' },
      { id: 'dark', label: 'Koyu' },
      { id: 'system', label: 'Sistem Varsayılanı' }
    ];
    var idx = cur === 'dark' ? 1 : (cur === 'system' ? 2 : 0);
    return [
      '<div class="ak-seg" data-ak-theme-seg style="--seg-i:' + idx + '" role="radiogroup" aria-label="Tema seçimi">',
      '  <span class="ak-seg-pill" aria-hidden="true"></span>',
      opts.map(function (o, i) {
        return '<button type="button" class="ak-seg-btn' + (o.id === cur ? ' is-active' : '') + '" data-tpref="' + o.id + '" data-tidx="' + i + '" role="radio" aria-checked="' + (o.id === cur) + '">' + o.label + '</button>';
      }).join(''),
      '</div>'
    ].join('');
  }

  function bindThemeControl(container) {
    if (!container) return;
    var seg = container.querySelector('[data-ak-theme-seg]');
    if (!seg) return;
    var btns = seg.querySelectorAll('[data-tpref]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].onclick = function (e) {
        e.stopPropagation();
        var pref = this.getAttribute('data-tpref');
        var idx = this.getAttribute('data-tidx');
        seg.style.setProperty('--seg-i', idx);
        for (var j = 0; j < btns.length; j++) {
          var on = btns[j] === this;
          btns[j].classList.toggle('is-active', on);
          btns[j].setAttribute('aria-checked', on);
        }
        applyThemePref(pref);
      };
    }
  }

  /* -------------------------------------------------------------------------
   * 7. iOS 26 HAP (PILL) TOGGLE FİZİĞİ (TAP + SÜRÜKLEME + CAM DAMLASI)
   * ------------------------------------------------------------------------- */
  function upgradePillToggles(container) {
    if (!container || !doc) return;
    var inputs = container.querySelectorAll('input.sw[type="checkbox"]');
    for (var i = 0; i < inputs.length; i++) {
      (function (inp) {
        if (inp.dataset.akUpgraded) return;
        inp.dataset.akUpgraded = '1';
        inp.classList.add('ak-toggle-native');

        var track = doc.createElement('span');
        track.className = 'ak-toggle' + (inp.checked ? ' is-on' : '');
        track.innerHTML = '<span class="ak-toggle-thumb"></span>';
        inp.parentNode.insertBefore(track, inp.nextSibling);

        function sync() { track.classList.toggle('is-on', inp.checked); }
        inp.addEventListener('change', sync);

        var startX = 0, moved = false, dragging = false;
        track.addEventListener('pointerdown', function (e) {
          e.stopPropagation();
          dragging = true;
          moved = false;
          startX = e.clientX;
          track.classList.add('is-held');
          if (track.setPointerCapture) { try { track.setPointerCapture(e.pointerId); } catch (_) {} }
        });
        track.addEventListener('pointermove', function (e) {
          if (!dragging) return;
          e.stopPropagation();
          var dx = e.clientX - startX;
          if (Math.abs(dx) > 6) moved = true;
          if (moved) {
            var wantOn = dx > 0;
            if (inp.checked !== wantOn) {
              inp.checked = wantOn;
              sync();
              inp.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
        });
        function endToggle(e) {
          if (!dragging) return;
          if (e && e.stopPropagation) e.stopPropagation();
          dragging = false;
          track.classList.remove('is-held');
          if (!moved) {
            inp.checked = !inp.checked;
            sync();
            inp.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        track.addEventListener('pointerup', endToggle);
        track.addEventListener('pointercancel', function () { dragging = false; track.classList.remove('is-held'); });
      })(inputs[i]);
    }
  }

  /* -------------------------------------------------------------------------
   * 8. YUVARLANAN SAYAÇ & İLERLEME PARILTISI + ROZET / SÜRÜM NOTLARI SAYFALARI
   * ------------------------------------------------------------------------- */
  function animateRollingNumber(el, fromVal, toVal, suffix) {
    if (!el || fromVal === toVal) return;
    var dur = 420, start = Date.now(), sfx = suffix || '';
    function step() {
      var p = Math.min(1, (Date.now() - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      var cur = Math.round(fromVal + (toVal - fromVal) * eased);
      el.textContent = cur + sfx;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = toVal + sfx;
    }
    el.classList.add('ak-roll');
    requestAnimationFrame(step);
    setTimeout(function () { el.classList.remove('ak-roll'); }, dur + 40);
  }

  function animateProgressBars(rootEl) {
    if (!rootEl) return;
    var bars = rootEl.querySelectorAll('[data-ak-fill]');
    for (var i = 0; i < bars.length; i++) {
      (function (bar) {
        var target = bar.getAttribute('data-ak-fill') || '0%';
        bar.style.width = '0%';
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            bar.style.width = target;
          });
        });
      })(bars[i]);
    }
  }

  function renderBadgesSubPageHTML(badges, state, badgeSvgFn) {
    var earned = [], locked = [];
    for (var i = 0; i < badges.length; i++) {
      var b = badges[i];
      var isEarned = Boolean(b[2](state));
      var entry = { idx: i, name: b[0], desc: b[1], earned: isEarned, pct: isEarned ? 100 : Math.min(85, Math.max(10, Math.round(((state.xp || 0) % 100) * 0.7))) };
      if (isEarned) earned.push(entry);
      else locked.push(entry);
    }
    // En son kazanılan en başta (dizi sırasının tersi)
    earned.reverse();
    var ordered = earned.concat(locked);

    return [
      '<p class="note" style="margin-bottom:14px"><b>' + earned.length + ' / ' + badges.length + ' Rozet Kazanıldı</b></p>',
      '<div class="ak-bdg-grid">',
      ordered.map(function (item) {
        return [
          '<article class="ak-bdg-card' + (item.earned ? ' is-earned' : '') + '">',
          '  <div class="ak-bdg-ic">' + (typeof badgeSvgFn === 'function' ? badgeSvgFn(item.earned) : '') + '</div>',
          '  <h3>' + esc(item.name) + '</h3>',
          '  <p>' + esc(item.desc) + '</p>',
          '  <div class="ak-prog"><i data-ak-fill="' + item.pct + '%"></i></div>',
          '  <small>' + (item.earned ? 'Kazanıldı · %100' : '%' + item.pct) + '</small>',
          '</article>'
        ].join('');
      }).join(''),
      '</div>'
    ].join('');
  }

  function renderChangelogSubPageHTML() {
    return CHANGELOG.map(function (rel) {
      return [
        '<section class="sec ak-rel-card">',
        '  <div style="display:flex;justify-content:space-between;align-items:center">',
        '    <h2>Sürüm ' + esc(rel.version) + '</h2>',
        rel.current ? '    <span class="rvtag">Güncel</span>' : '',
        '  </div>',
        '  <ul class="ak-rel-list">',
        rel.items.map(function (it) { return '<li>' + esc(it) + '</li>'; }).join(''),
        '  </ul>',
        '</section>'
      ].join('');
    }).join('');
  }

  return {
    APP_VERSION: APP_VERSION,
    CHANGELOG: CHANGELOG,
    renderBtn: renderBtn,
    initButtonPhysics: initButtonPhysics,
    hasOpenOverlay: hasOpenOverlay,
    updateScrollLock: updateScrollLock,
    openSubPage: openSubPage,
    closeSubPage: closeSubPage,
    openConfirmSheet: openConfirmSheet,
    openMorphMenu: openMorphMenu,
    getThemePref: getThemePref,
    resolveEffectiveTheme: resolveEffectiveTheme,
    applyThemePref: applyThemePref,
    initThemeSystem: initThemeSystem,
    renderThemeControlHTML: renderThemeControlHTML,
    bindThemeControl: bindThemeControl,
    upgradePillToggles: upgradePillToggles,
    animateRollingNumber: animateRollingNumber,
    animateProgressBars: animateProgressBars,
    renderBadgesSubPageHTML: renderBadgesSubPageHTML,
    renderChangelogSubPageHTML: renderChangelogSubPageHTML
  };
}));
