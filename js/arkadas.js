/* Arkadaşlar: davet, dürtme, haftalık sıralama, ortak seri. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilArkadas = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';
  return {};
});
