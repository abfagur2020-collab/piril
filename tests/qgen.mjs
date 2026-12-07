// Dinamik soru üretimi ve tekrarsız şık/soru sırası karıştırma testleri.
// Çalıştır: node tests/qgen.mjs
import './_profil.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = pathToFileURL(fileURLToPath(new URL('../index.html', import.meta.url))).href;

const browser = await chromium.launch();
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => localStorage.setItem('piril-hos', '1'));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(url);
  await page.waitForFunction(() => typeof PirilQGen === 'object' && typeof QUESTIONS === 'object');

  // 1. Birim: mc tekrarsız & dengeli şık konumu + sira kimlik/tekrar engeli + ders sırası karıştırma
  const unitRes = await page.evaluate(() => {
    PirilQGen.resetMix();
    const mcQ = { t: 'mc', o: ['A', 'B', 'C', 'D'], a: 0 };
    const positions = [];
    for (let i = 0; i < 40; i++) {
      const p = PirilQGen.pickPerm('test-mc', mcQ);
      if (p.length === 4 && p.every((v, idx) => v === idx)) return { err: 'identity mc perm' };
      const pos = p.indexOf(0);
      if (i > 0 && pos === positions[i - 1]) return { err: 'consecutive mc slot repeat at ' + i + ': ' + pos };
      positions.push(pos);
    }
    const counts = [0, 0, 0, 0];
    positions.forEach(p => counts[p]++);

    const siraQ = { t: 'sira', o: ['1', '2', '3', '4'] };
    let prevSira = '';
    for (let i = 0; i < 25; i++) {
      const sp = PirilQGen.pickPerm('test-sira', siraQ);
      if (sp.every((v, idx) => v === idx)) return { err: 'identity sira perm' };
      const key = sp.join(',');
      if (i > 0 && key === prevSira) return { err: 'consecutive sira repeat: ' + key };
      prevSira = key;
    }

    const baseIds = ['1-1-1', '1-1-2', '1-1-3', '1-1-4', '1-1-5', '1-1-6'];
    const firsts = [];
    for (let i = 0; i < 20; i++) {
      const sh = PirilQGen.shuffleLesson(baseIds, '1-1');
      if (sh.length !== baseIds.length || baseIds.some(id => !sh.includes(id))) return { err: 'lesson shuffle lost ids' };
      if (i > 0 && sh[0] === firsts[i - 1]) return { err: 'lesson opened with same id twice: ' + sh[0] };
      firsts.push(sh[0]);
    }

    // Sayısal soru varyantları ardışık tekrar etmez
    const vars = [];
    for (let i = 0; i < 15; i++) {
      const built = PirilQGen.buildQuestion('1-1-2', QUESTIONS['1-1-2'], QHELPERS);
      if (i > 0 && built.a === vars[i - 1]) return { err: 'consecutive parametric repeat on 1-1-2: ' + built.a };
      vars.push(built.a);
    }
    return { counts, distinctVars: new Set(vars).size, distinctFirsts: new Set(firsts).size };
  });

  assert.equal(unitRes.err, undefined, unitRes.err || 'ok');
  assert.deepEqual(unitRes.counts, [10, 10, 10, 10], '4 şık arasında %25/%25/%25/%25 dengeli dağılım');
  assert.ok(unitRes.distinctVars >= 3, '1-1-2 dinamik değer üretimi');
  assert.ok(unitRes.distinctFirsts >= 3, 'ders başlangıç sorusu çeşitliliği');

  // 2. Tüm parametrik şablonların tüm varyantları: grade + leaks + circuit SVG + distinct distractors
  const allCheck = await page.evaluate(() => {
    const ids = PirilQGen.templateIds();
    const bad = [];
    const low = s => s.toLocaleLowerCase('tr');
    const numForms = a => [fmt(a), String(a).replace('.', ','), ...[2, 3].map(p => Number(a.toPrecision(p)).toLocaleString('tr-TR', { useGrouping: false }))];
    let totalVariants = 0;

    for (const id of ids) {
      const base = QUESTIONS[id];
      if (!base) { bad.push([id, 'missing base question']); continue; }
      const n = PirilQGen.variantCount(id);
      const ansSet = new Set();
      for (let v = 0; v < n; v++) {
        totalVariants++;
        const q = PirilQGen.buildVariantAt(id, base, v, QHELPERS);
        if (!q.q || typeof q.q !== 'string') bad.push([id, v, 'bad q']);
        if (!q.e || !q.f) bad.push([id, v, 'missing e/f']);
        let skipHint = false;
        if (q.t === 'mc') {
          if (!Array.isArray(q.o) || q.o.length < 4 || new Set(q.o).size !== q.o.length) { bad.push([id, v, 'duplicate/missing opts', q.o]); skipHint = true; }
          if (typeof q.a !== 'number' || q.a < 0 || q.a >= (q.o?.length || 0) || q.o?.[q.a] === undefined) { bad.push([id, v, 'a out of bounds', q.a, base.t, base.q.slice(0, 40)]); skipHint = true; }
          if (!skipHint) ansSet.add(q.o[q.a] + '|' + q.q);
        } else if (q.t === 'num' || q.t === 'oku') {
          if (typeof q.a !== 'number' || !Number.isFinite(q.a)) { bad.push([id, v, 'bad numeric a', q.a, base.t]); skipHint = true; }
          else {
            const ansStr = String(q.a).replace('.', ',');
            if (grade(q, ansStr, SIMS) !== true) bad.push([id, v, 'grade failed for ' + ansStr]);
            ansSet.add(String(q.a));
          }
        } else if (q.t === 'kur') {
          if (!Array.isArray(q.a) || q.a.length !== 3 || !grade(q, q.a, SIMS)) { bad.push([id, v, 'kur grade failed']); skipHint = true; }
          else ansSet.add(q.a.join('-'));
        }
        if (q.t === 'oku') {
          const svg = resistor(q.b);
          if (!svg || !svg.includes('<svg')) bad.push([id, v, 'bad resistor svg']);
        }
        if (q.c) {
          const svg = circuit(q.c);
          if (!svg || !svg.includes('<svg')) bad.push([id, v, 'bad circuit svg']);
          if (!('fl' in q)) {
            const fl = flowOf(q.c);
            if (fl && fl.some(s => s.i <= 0 || !Number.isFinite(s.i))) bad.push([id, v, 'bad flowOf', fl]);
          } else if (Array.isArray(q.fl) && q.fl.some(s => s.i <= 0 || !Number.isFinite(s.i))) {
            bad.push([id, v, 'bad explicit fl']);
          }
        }
        if (base.u && q.u !== base.u) bad.push([id, v, 'unit mismatch', base.u, q.u]);
        if (q.s && (!Array.isArray(q.s) || q.s.length < 4)) bad.push([id, v, 'sol steps < 4']);

        // İpucu cevabı ele vermemeli (ipucu.mjs kurallarıyla aynı)
        if (!skipHint) {
          const h = hints(q);
          if (!Array.isArray(h) || h.length < 1 || h.some(x => !x)) bad.push([id, v, 'empty hint']);
          for (const x of h) {
            const l = low(x), tail = x.split('=').pop();
            if ((q.t === 'num' || q.t === 'oku') && (numForms(q.a).some(f => new RegExp(`(^|[^\\d,.\\p{L}_])${f.replace(/[.]/g, '\\.')}(?![\\d,])`, 'u').test(tail)) || (!nums(q.q).includes(q.a) && nums(x).some(nv => within(nv, q.a))))) {
              bad.push([id, v, 'hint leaks num', x]);
            }
            if (q.t === 'mc' && l.includes(low(q.o[q.a]))) bad.push([id, v, 'hint leaks mc opt', x]);
            if (q.t === 'kur' && q.a.some(c => l.includes(c))) bad.push([id, v, 'hint leaks kur band', x]);
          }
        }
      }
      if (ansSet.size < n) bad.push([id, 'variants did not produce distinct answers', ansSet.size, n]);
    }
    return { templates: ids.length, totalVariants, bad };
  });

  console.log(`qgen şablonları: ${allCheck.templates} soru, ${allCheck.totalVariants} dinamik varyant doğrulandı.`);
  assert.deepEqual(allCheck.bad, [], 'tüm varyantlar tutarlı ve ipucu sızdırmaz');
  assert.ok(allCheck.templates >= 45 && allCheck.totalVariants >= 200, 'geniş parametrik soru kapsamı');

  // 3. E2E Arayüz: ardışık soru açılışında dinamik soru/şık konumu ve yanlışta güncel formül/çözüm
  await page.evaluate(() => PirilQGen.resetMix());
  const snapshots = [];
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => start(['3-1-2'], null, true));
    await page.waitForSelector('#n');
    await page.fill('#n', '9999');
    await page.click('#ok');
    snapshots.push(await page.evaluate(() => ({
      a: C.q.a,
      qSvg: document.querySelector('.fig svg')?.textContent || '',
      foot: document.querySelector('.foot')?.textContent || ''
    })));
  }
  assert.notEqual(snapshots[0].a, snapshots[1].a, 'ardışık girişte farklı değer');
  assert.notEqual(snapshots[1].a, snapshots[2].a, 'üçüncü girişte de tekrar etmez');
  assert.notEqual(snapshots[0].qSvg, snapshots[1].qSvg, 'devre şeması etiketleri güncellenir');
  for (const s of snapshots) {
    assert.ok(s.foot.includes(String(s.a)), `yanlış sonrası çözüm güncel cevabı (${s.a}) gösterir`);
  }

  // Çoktan seçmeli E2E: şık görsel sırası her açılışta değişir ve seçilen şık doğru değerlendirilir
  const mcVis = [];
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => start(['1-2-4'], null, true));
    await page.waitForSelector('.opt');
    const info = await page.evaluate(() => {
      const opts = [...document.querySelectorAll('.opt')];
      return {
        aText: C.q.o[C.q.a],
        qText: document.querySelector('h1.q').textContent,
        pos: opts.findIndex(b => +b.dataset.i === C.q.a)
      };
    });
    mcVis.push(info);
    await page.click(`.opt[data-i="${await page.evaluate(() => C.q.a)}"]`);
    await page.click('#ok');
    assert.match(await page.textContent('.fb h2'), /Doğru/);
  }
  assert.notEqual(mcVis[0].pos, mcVis[1].pos, 'ardışık mc girişte doğru şıkkın konumu değişir');
  assert.notEqual(mcVis[1].pos, mcVis[2].pos, '3. girişte de aynı konuma düşmez');
  assert.notEqual(mcVis[0].aText, mcVis[1].aText, 'mc sayısal cevabı da güncellenir');

  // Ünite 1–11 adım adım çözümler (.sol ol li) dinamik değerlerle uyumlu render edilir
  for (const sid of ['3-3-5', '4-4-2', '5-4-3', '6-3-1', '9-3-1']) {
    await page.evaluate(id => start([id], null, true), sid);
    await page.waitForSelector('#n');
    await page.fill('#n', '9999');
    await page.click('#ok');
    const sol = await page.evaluate(() => ({
      steps: [...document.querySelectorAll('.sol ol li')].map(li => li.textContent.trim()),
      over: document.documentElement.scrollWidth - innerWidth
    }));
    assert.ok(sol.steps.length >= 4, `${sid}: en az 4 adımlı çözüm kartı görünür`);
    assert.ok(sol.over <= 0, `${sid}: çözüm kartında yatay taşma yok`);
  }

  assert.deepEqual(errors, [], 'konsol ve sayfa hatası yok');
  console.log('qgen: hepsi geçti');
} finally {
  await browser.close();
}
