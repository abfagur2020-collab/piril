// Ortak UI Kit yardımcıları: testler gizlenmiş yerel <select>/<input> yerine kullanıcının gördüğü öğeyi kullanır.
// UI Kit (js/ui-kit.js) yerel select'i gizler (.ak-select-hidden) ve hemen ardına .ak-select-trigger butonu koyar;
// seçenekler .ak-morph-opt[data-val] olarak cam menüde açılır. input.sw ise role="switch" olan .ak-toggle ile değişir.

// sel: yerel select'in seçicisi (ör. '#hedef'), val: seçilecek option value.
export async function secim(page, sel, val) {
  const trig = page.locator(`${sel} + .ak-select-trigger`);
  await trig.waitFor({ state: 'visible' });
  await trig.click();
  const opt = page.locator(`.ak-morph-wrap.is-open .ak-morph-opt[data-val="${String(val)}"]`);
  await opt.click();
  await page.locator('.ak-morph-wrap').waitFor({ state: 'detached' });
  const got = await page.$eval(sel, el => el.value);
  if (String(got) !== String(val)) throw new Error(`${sel} seçimi ${val} olmadı (şu an ${got})`);
}

// Yerel select'in tetikleyicisi görünene kadar bekler (eski waitForSelector('#hedef') yerine).
export async function secimHazir(page, sel, opts) {
  await page.locator(`${sel} + .ak-select-trigger`).waitFor({ state: 'visible', ...opts });
}

// inp: yerel checkbox seçicisi (ör. '#snd'). on: istenen durum. Anahtara tıklayarak getirir.
export async function anahtar(page, inp, on) {
  const sw = page.locator(`${inp} + .ak-toggle`);
  await sw.waitFor({ state: 'visible' });
  if ((await page.$eval(inp, el => el.checked)) !== Boolean(on)) await sw.click();
  const got = await page.$eval(inp, el => el.checked);
  if (got !== Boolean(on)) throw new Error(`${inp} anahtarı ${on} olmadı`);
}

// UI Kit onay penceresi (AkUI.openSheet, eski confirm() yerine): açılmasını bekler, başlığını doğrular,
// onay düğmesine (#ak-sh-ok) basar ve pencerenin kapanmasını bekler.
export async function onayla(page, baslik) {
  const ok = page.locator('.ak-sheet-wrap.is-open #ak-sh-ok');
  await ok.waitFor({ state: 'visible' });
  const t = await page.textContent('.ak-sheet-wrap.is-open .ak-sheet-title');
  if (t !== baslik) throw new Error(`onay penceresi başlığı "${t}", beklenen "${baslik}"`);
  await ok.click();
  await page.locator('.ak-sheet-wrap').waitFor({ state: 'detached' });
}
