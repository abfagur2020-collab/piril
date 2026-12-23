/* Arıza masasının İngilizce metinleri. Devreler ve hesap js/ariza.js'tedir; yeni arıza ekleyince buraya da ekle (tests/ariza-en.mjs denetler). */
(function (root) {
  'use strict';
  var EN = {
    ondalik: '.', kayit: 'piril-ariza-en',
    ui: {
      geri: 'Back', ust: 'Free · no sign-up', ad: 'Fault Bench', giris: 'The circuit doesn’t work. Probe the test points and find the bad part. Every visit hides a different fault.', bulunan: 'Faults found',
      sema: 'Circuit schematic', basla: 'Black probe is on ground. Tap a test point to measure.', noktalar: 'Test points', olc: 'Measure point {0}: {1}', saglam: 'What should a healthy circuit read?', soru: 'Which part is faulty?',
      tNokta: 'Point', tSaglam: 'Healthy', tOlculen: 'Measured', dogru: 'Correct.', cevap: 'Answer: {0}.', olcmeden: 'But you never measured. On a real board, measure first, then pull parts.',
      kanitsiz: 'But your measurements don’t prove it. This fault would give the same readings: {0}.', olcumle: 'Measurements used: {0}.', olcumleCok: 'Measurements used: {0}. You never need more than {1} here.', baska: 'Try another fault', konu: 'Review the topic: {0}',
      degilOkudun: 'Not this one. With that fault, you would read {1} at point {0}. You measured {2}.', degilOlc: 'Not this one. Measure point {0}: with that fault, you would read {1}.', hak: 'One try left.'
    },
    etiket: { 'Lamba': 'Lamp', 'Röle': 'Relay', 'bara': 'busbar', 'Yük': 'Load', 'H1': 'Cell 1', 'H2': 'Cell 2', 'H3': 'Cell 3' },
    alta: ['H2', 'H3'],
    vaka: {
      led: { ad: 'LED won’t light', s: 'The switch is closed, but the LED stays dark.', p: { A: 'switch output', B: 'LED anode', C: 'LED cathode' }, a: {
        s: { ad: 'Switch contact is open', n: 'There is 9 V before the switch and 0 V after it. The voltage stops at the break.' },
        r: { ad: 'R1 is open', n: 'The resistor has 9 V on one side and 0 V on the other. A healthy resistor drops no voltage when no current flows, so the full 9 V sits across the break.' },
        l: { ad: 'LED is open', n: 'The anode rose to 9 V and the cathode is at 0 V. A conducting LED would show about 2 V across it.' },
        k: { ad: 'Broken wire from cathode to ground', n: 'The cathode should be at 0 V, but you read 7 V. The tiny current through your meter also flows through the LED, which drops 2 V.' } } },
      bolucu: { ad: 'Voltage divider is off', s: 'The load should get 4 V, but it doesn’t.', p: { A: 'fuse output', B: 'divider output' }, a: {
        f: { ad: 'Blown fuse', n: 'There is 0 V after the fuse. Find out why it blew before you fit a new one.' },
        r1: { ad: 'R1 is open', n: 'Point A is at 12 V and point B is at 0 V. R2 and the load pull the output down to ground.' },
        r1k: { ad: 'R1 is shorted', n: 'Both ends of R1 are at 12 V. If current flows and no voltage drops, the resistance is zero.' },
        r2: { ad: 'R2 is open', n: 'Only the load is left in the lower leg. 10 kΩ and 10 kΩ split the supply evenly: 6 V.' } } },
      zener: { ad: 'Zener regulator is off', s: 'The output should be 5.1 V, but it isn’t.', p: { A: 'fuse output', B: 'Zener cathode' }, a: {
        f: { ad: 'Blown fuse', n: 'There is no voltage after the fuse, so no current reaches the Zener.' },
        rs: { ad: 'R_S is open', n: 'The resistor has 12 V on its input and 0 V on its output. The load pulls the output to ground.' },
        z: { ad: 'Zener is open', n: 'Nothing clamps the output. R_S and the load divide 12 V, so the output climbs to 9 V. That can damage the load.' },
        t: { ad: 'Zener is in backwards', n: 'The Zener conducts like an ordinary diode: 0.7 V. The banded end (cathode) must face the positive side.' } } },
      anahtar: { ad: 'Transistor won’t drive the lamp', s: 'The microcontroller pin is at 5 V, but the lamp is off.', p: { B: 'base', C: 'collector', E: 'emitter' }, a: {
        rb: { ad: 'R_B is open', n: 'The base is at 0 V, so the transistor gets no base current. In cutoff, the collector sits at 12 V.' },
        be: { ad: 'Base-emitter junction is open', n: 'The base rose to 5 V. A healthy junction would hold it at 0.7 V.' },
        l: { ad: 'Lamp is open', n: 'The base is at 0.7 V and the collector is near 0 V, so the transistor is on. If there is still no light, no current can get through the lamp.' },
        e: { ad: 'Broken wire from emitter to ground', n: 'The emitter should be at 0 V, but you read 4.3 V. The base is at 5 V and the 0.7 V junction is healthy.' } } },
      yukseltec: { ad: 'Silent amplifier', s: 'This single-transistor amplifier no longer amplifies.', p: { B: 'base', C: 'collector', E: 'emitter' }, a: {
        r1: { ad: 'R1 is open', n: 'The base gets no bias, so base and emitter are at 0 V. The transistor is in cutoff and the collector sits at 12 V.' },
        r2: { ad: 'R2 is open', n: 'The base is pulled up and the transistor saturates. Collector and emitter are at almost the same voltage.' },
        re: { ad: 'R_E is open', n: 'Base and emitter look normal, but the collector is at 12 V: no current flows through R_C. The emitter current has no path to ground.' },
        rc: { ad: 'R_C is open', n: 'The collector gets no current. Only the small base current feeds R_E, so every voltage falls below 1 V.' } } },
      opamp: { ad: 'Sensor board reads wrong', s: 'The sensor gives 1 V. The output should be 5 V, but it isn’t.', p: { P: '+ input', N: '− input', O: 'output' }, a: {
        rf: { ad: 'R_F is open', n: 'The feedback path is broken. The − input stays at 0 V and the op-amp output hits its supply limit.' },
        r1: { ad: 'R1 is open', n: 'Without R1 the gain becomes 1: the output simply follows the + input.' },
        r3: { ad: 'R3 is open', n: 'The 1 V from the sensor never reaches the + input. R4 pulls it to 0 V, so the output is 0 V too.' },
        u: { ad: 'Op-amp is dead', n: 'The + input is at 1 V and the − input is at 0 V, so a healthy op-amp would drive its output up. If the output stays at 0 V, check the supply pins first, then the chip.' } } },
      motor: { ad: 'Motor won’t start', s: 'The relay clicks, but the motor doesn’t turn.', p: { A: 'fuse output', B: 'motor + terminal', C: 'motor − terminal' }, a: {
        f: { ad: 'Blown fuse', n: 'There is 0 V after the fuse. A jammed motor draws high current, so check that the shaft turns freely.' },
        k: { ad: 'Oxidized relay contact', n: 'The contact has 12 V on one side and about 1 V on the other. Most of the voltage drops across the contact. It will heat up, so replace the relay.' },
        m: { ad: 'Motor winding is open', n: 'The full 12 V is across the motor, but no current flows. Check the brushes and the winding.' },
        g: { ad: 'Broken motor ground wire', n: 'The motor’s − terminal should be at 0 V, but you read 12 V. The return path is broken.' } } },
      paket: { ad: 'Weak battery pack', s: 'Each of the three cells should be 3.7 V. Under load, the pack should give 11 V but stays below 10 V.', p: { A: 'cell 1 +', B: 'cell 2 +', C: 'cell 3 −', D: 'pack +' }, a: {
        h1: { ad: 'Cell 1 is dead', n: 'The first cell is at 2.2 V and the others are at 3.7 V. Don’t recharge a cell that has dropped this low. Replace it.' },
        h2: { ad: 'Cell 2 is dead', n: 'A cell’s voltage is the difference between two points. From A to B there is 2.2 V instead of 3.7 V.' },
        h3: { ad: 'Cell 3 is dead', n: 'From C to D there is 2.2 V instead of 3.7 V. The weakest cell limits the pack.' },
        br: { ad: 'Loose busbar between cells 2 and 3', n: 'From B to C there should be 0 V, but about 1.8 V is lost. The cells are fine. A loose busbar heats up and can start a fire.' } } }
    }
  };
  root.PirilArizaEn = EN;
  if (typeof module !== 'undefined' && module.exports) module.exports = EN;
}(typeof globalThis !== 'undefined' ? globalThis : this));
