/* İngilizce arıza masası: adres (# liste, #led devre) ile PirilAriza ekranlarını açar. */
(function () {
  'use strict';
  var A = PirilAriza, app = document.getElementById('app'), cozdu = false;
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var tx = function (s) { return esc(s).replace(/(\p{L})_([\p{L}\d]+)/gu, '$1<sub>$2</sub>'); };
  var X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  A.paket(PirilArizaEn);

  var form = document.documentElement.dataset.form || ''; if (!/^https:\/\//.test(form)) form = '';
  function daha() { // ilgi formu yalnız bir arıza çözülünce görünür
    var y = app.querySelector('[data-az-son]') || app.querySelector('main');
    if (!form || !cozdu || !y || y.querySelector('[data-form-git]')) return;
    y.insertAdjacentHTML('beforeend', '<div class="daha"><p>More circuits are on the way.</p><a class="btn alt" data-form-git target="_blank" rel="noopener noreferrer" href="' + esc(form) + '">Get the full app when it launches</a></div>');
  }
  function ac() {
    A.ekran(app, { id: location.hash.slice(1), tek: true, esc: esc, tx: tx, x: X, buzz: function () {}, bitti: function () { cozdu = true; setTimeout(daha); } });
    if (app.querySelector('.az-liste')) { if (parseInt(app.querySelector('.dm-top b').textContent, 10)) cozdu = true; daha(); }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-go]'); if (!b) return;
    location.hash = b.dataset.go.replace(/^ariza-?/, '');
  });
  addEventListener('hashchange', ac); ac();
}());
