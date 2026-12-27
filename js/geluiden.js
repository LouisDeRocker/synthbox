// De bibliotheek: alle geluiden, synthklanken en patronen. Hier voeg je zelf nieuwe toe.
(function (root) {
  'use strict';

  // ---- patronen (32 stappen) ----

  const drum = (tekst) => Array.from({ length: 32 }, (_, i) => (tekst[i % tekst.length] === 'x' ? 1 : 0));
  // "0:4 8:2" betekent: stap 0 speelt rij 4, stap 8 speelt rij 2.
  const noten = (tekst) => {
    const s = Array(32).fill(0);
    for (const deel of tekst.split(' ')) {
      const [stap, rij] = deel.split(':').map(Number);
      s[stap] |= 1 << rij;
    }
    return s;
  };
  // Een reeks rijen, één noot om de `om` stappen.
  const reeks = (om, rijen) => noten(rijen.map((r, i) => `${i * om}:${r}`).join(' '));

  const PATRONEN = {
    kick: ['x...x...x...x...', 'x.....x...x.....', 'x..x..x...x.x...', 'x.....x.x...x..x', 'x.........x..x..', 'x...x...x...x.x.'].map(drum),
    tegen: ['....x.......x...', '....x.......x..x', '....x..x.x..x...', '........x.......', '....x.......x.xx'].map(drum),
    hat: ['..x...x...x...x.', 'x.x.x.x.x.x.x.xx', 'xxx.xxx.xxx.xxxx', 'x.xxx.xxx.xxx.xx', '..x...x...x..xx.'].map(drum),
    los: ['...x......x.....', '..x..x....x..x..', '..........x..x..', 'x..x..x..x..x...', '......x.......xx'].map(drum),
    zelden: ['x...............................', '........................x.......', '............x...............x...', '................x...............'].map(drum),
    bas: [
      noten('0:0 3:0 6:0 8:4 11:4 14:4 16:1 19:1 22:1 24:5 27:5 30:5'),
      noten('0:0 2:0 4:6 6:0 8:2 10:2 12:2 14:2 16:4 18:4 20:4 22:4 24:5 26:5 28:5 30:5'),
      noten('0:0 6:0 10:6 12:0 16:4 22:4 24:3 28:3 30:3'),
      noten('2:0 6:0 10:4 14:4 18:1 22:1 26:5 30:5'),
      noten('0:0 8:4 16:1 24:5'),
    ],
    akkoord: [
      noten('0:0 8:4 16:1 24:5'),
      noten('0:0 8:2 16:4 24:5'),
      noten('0:0 6:0 12:0 16:4 22:4 24:3 28:3'),
      noten('2:0 6:0 10:4 14:4 18:1 22:1 26:5 30:5'),
      noten('0:0 16:4'),
    ],
    melodie: [
      noten('0:2 3:3 6:4 10:3 12:2 16:1 19:2 22:3 26:2 28:0'),
      noten('0:5 2:4 4:3 8:4 11:3 14:2 16:3 18:2 20:1 24:2 27:1 30:0'),
      noten('2:0 4:2 6:3 7:4 12:5 18:4 20:3 22:2 23:3 28:1'),
      reeks(2, [0, 2, 4, 5, 4, 2, 0, 2, 1, 3, 5, 6, 5, 3, 1, 3]),
      reeks(1, [0, 2, 4, 7, 4, 2, 0, 2, 0, 2, 4, 7, 4, 2, 0, 2, 1, 3, 5, 7, 5, 3, 1, 3, 1, 3, 5, 7, 5, 3, 1, 3]),
      noten('0:4 12:3 16:2 28:3'),
    ],
    bel: [
      noten('4:4 14:2 20:5 30:3'),
      noten('0:0 2:2 4:3 6:5 16:1 18:2 20:4 22:6'),
      noten('3:5 7:3 11:4 19:6 23:4 27:3'),
      noten('0:7 8:5 16:6 24:4'),
    ],
  };

  // ---- synthklanken ----

  // Alles waaruit een synthklank bestaat. Een klank hieronder noemt enkel wat afwijkt.
  const BASIS = {
    golf1: 'sine', golf2: 'sine', meng: 0, interval: 0, stemmen: 1, ontstem: 0, ruis: 0,
    fm: 0, fmtoon: 2, fmduur: 0.4,
    open: 7, veeg: 0, veegduur: 0.2, reso: 1, wobbel: 0, wobbelsnel: 1,
    a: 0.005, d: 0.3, s: 0.6, r: 0.2, vibrato: 0, glij: 0, sterk: 0.5,
  };
  const klank = (naam, anders) => ({ naam, syn: { ...BASIS, ...anders } });

  const KLANKEN = {
    zacht: klank('Zacht', { golf2: 'triangle', meng: 0.35, ontstem: 4, a: 0.01, s: 0.5, r: 0.25, sterk: 0.4 }),
    zaag: klank('Zaag', { golf1: 'sawtooth', stemmen: 2, ontstem: 8, open: 1, veeg: 1.6, veegduur: 0.25, reso: 2, r: 0.15, sterk: 0.45 }),
    blok: klank('Game', { golf1: 'square', a: 0.002, d: 0.12, s: 0.45, r: 0.08, sterk: 0.3 }),
    zuur: klank('Acid', { golf1: 'sawtooth', golf2: 'square', meng: 0.3, interval: -12, open: 1.3, veeg: 2.5, veegduur: 0.12, reso: 9, a: 0.003, d: 0.25, s: 0.7, r: 0.08, glij: 0.04, sterk: 0.42 }),
    diep: klank('Diep', { golf2: 'triangle', meng: 0.2, a: 0.008, s: 0.9, r: 0.12, sterk: 0.6 }),
    wobbel: klank('Wobbel', { golf1: 'sawtooth', golf2: 'square', meng: 0.4, interval: -12, open: 2.2, reso: 7, wobbel: 0.6, wobbelsnel: 3, s: 0.9, r: 0.1, sterk: 0.42 }),
    metaalbas: klank('Metaalbas', { fm: 3, fmtoon: 1, fmduur: 0.25, s: 0.5, r: 0.1, sterk: 0.5 }),
    slap: klank('Slapbas', { golf1: 'triangle', golf2: 'sawtooth', meng: 0.35, open: 1, veeg: 4, veegduur: 0.05, reso: 5, a: 0.002, d: 0.25, s: 0.25, r: 0.08, sterk: 0.6 }),
    orgel: klank('Orgel', { golf2: 'sine', meng: 0.35, interval: 12, fm: 0.25, fmtoon: 3, fmduur: 2, a: 0.015, d: 0.1, s: 0.9, r: 0.12, sterk: 0.4 }),
    ruimte: klank('Ruimte', { golf1: 'sawtooth', golf2: 'triangle', meng: 0.35, interval: -12, stemmen: 2, ontstem: 14, open: 2.3, veeg: -1.3, veegduur: 0.6, a: 0.18, d: 0.5, s: 0.8, r: 0.9, sterk: 0.4 }),
    epiano: klank('E-piano', { golf2: 'triangle', meng: 0.2, fm: 1.1, fmtoon: 1, fmduur: 0.5, a: 0.003, d: 0.7, s: 0.25, r: 0.35, sterk: 0.5 }),
    piano: klank('Piano', { golf1: 'triangle', golf2: 'sawtooth', meng: 0.25, ontstem: 3, stemmen: 2, open: 1.5, veeg: 2.5, veegduur: 0.12, a: 0.002, d: 0.6, s: 0.15, r: 0.3, sterk: 0.42 }),
    strijkers: klank('Strijkers', { golf1: 'sawtooth', stemmen: 3, ontstem: 12, open: 2.6, a: 0.25, d: 0.4, s: 0.85, r: 0.5, vibrato: 0.12, sterk: 0.35 }),
    superzaag: klank('Superzaag', { golf1: 'sawtooth', stemmen: 5, ontstem: 24, open: 4, reso: 0.7, a: 0.008, s: 0.8, r: 0.2, sterk: 0.32 }),
    stoot: klank('House', { golf1: 'sawtooth', golf2: 'square', meng: 0.4, interval: 7, open: 1, veeg: 3, veegduur: 0.09, reso: 3, a: 0.002, d: 0.16, s: 0.05, r: 0.1, sterk: 0.7 }),
    engel: klank('Engelen', { golf1: 'triangle', golf2: 'sine', meng: 0.4, interval: 12, stemmen: 3, ontstem: 10, ruis: 0.06, open: 2.5, a: 0.35, s: 0.9, r: 1.1, vibrato: 0.2, sterk: 0.42 }),
    fluit: klank('Fluit', { golf2: 'triangle', meng: 0.3, ruis: 0.12, open: 2.2, a: 0.05, s: 0.85, r: 0.12, vibrato: 0.22, sterk: 0.45 }),
    trompet: klank('Trompet', { golf1: 'sawtooth', open: 1.4, veeg: 1.6, veegduur: 0.35, reso: 1.5, a: 0.035, s: 0.8, r: 0.1, vibrato: 0.1, sterk: 0.45 }),
    theremin: klank('Theremin', { a: 0.06, s: 1, r: 0.25, vibrato: 0.5, glij: 0.16, sterk: 0.42 }),
    pluk: klank('Harp', { golf1: 'triangle', golf2: 'sawtooth', meng: 0.2, open: 1, veeg: 3, veegduur: 0.07, a: 0.002, d: 0.35, s: 0.03, r: 0.4, sterk: 0.75 }),
    marimba: klank('Marimba', { golf2: 'sine', meng: 0.2, interval: 24, a: 0.002, d: 0.18, s: 0, r: 0.15, sterk: 0.75 }),
    kalimba: klank('Kalimba', { fm: 1.4, fmtoon: 5.4, fmduur: 0.06, a: 0.002, d: 0.35, s: 0.02, r: 0.4, sterk: 0.65 }),
    robot: klank('Robot', { golf1: 'square', fm: 2.5, fmtoon: 0.5, fmduur: 1.5, open: 3, wobbel: 0.35, wobbelsnel: 3, s: 0.8, r: 0.08, sterk: 0.28 }),
    bel: klank('Bel', { fm: 4, fmtoon: 3.5, fmduur: 0.5, a: 0.002, d: 0.5, s: 0.05, r: 0.9, sterk: 0.5 }),
    glas: klank('Glas', { golf2: 'sine', meng: 0.4, interval: 19, fm: 0.6, fmtoon: 7, fmduur: 0.3, a: 0.004, d: 0.6, s: 0.1, r: 1, sterk: 0.5 }),
    speeldoos: klank('Speeldoos', { golf1: 'triangle', golf2: 'sine', meng: 0.3, interval: 24, a: 0.001, d: 0.25, s: 0.02, r: 0.6, sterk: 0.65 }),
    klok: klank('Kerkklok', { golf2: 'sine', meng: 0.3, interval: -12, fm: 3, fmtoon: 1.4, fmduur: 1.6, a: 0.002, d: 1.2, s: 0.1, r: 1.6, sterk: 0.5 }),
  };

  // ---- drums en effecten ----

  // toon:  [golf, van Hz, naar Hz, glijtijd, duur, sterkte, wacht, aanzwellen]
  // ruis:  [filter, van Hz, naar Hz, scherpte, duur, sterkte, wacht, aanzwellen]
  // metaal: [frequenties, onder deze Hz weg, duur, sterkte]
  const HOED = [2050, 3040, 3690, 5210, 5400, 8000];
  const SLAGEN = {
    kick: { toon: [['sine', 150, 46, 0.11, 0.42, 0.62]], ruis: [['highpass', 2000, 2000, 0.5, 0.02, 0.25]] },
    diepekick: { toon: [['sine', 120, 41, 0.09, 1.1, 0.62]] },
    hardekick: { toon: [['triangle', 260, 48, 0.07, 0.34, 0.75], ['square', 120, 40, 0.05, 0.12, 0.12]], ruis: [['highpass', 1500, 1500, 0.5, 0.03, 0.45]] },
    hartslag: { toon: [['sine', 75, 44, 0.08, 0.2, 0.7], ['sine', 65, 40, 0.08, 0.24, 0.5, 0.2]] },
    snare: { toon: [['triangle', 190, 180, 0.1, 0.13, 0.5]], ruis: [['highpass', 1400, 1400, 0.6, 0.19, 0.6]] },
    strak: { toon: [['triangle', 280, 220, 0.05, 0.07, 0.5]], ruis: [['bandpass', 3200, 3200, 0.7, 0.09, 1.3]] },
    borstel: { ruis: [['bandpass', 3800, 2600, 0.6, 0.28, 0.9, 0, 0.05]] },
    klap: { ruis: [['bandpass', 1500, 1500, 1.1, 0.012, 1.6], ['bandpass', 1500, 1500, 1.1, 0.012, 1.6, 0.012], ['bandpass', 1500, 1500, 1.1, 0.16, 2.2, 0.025]] },
    knip: { toon: [['sine', 1700, 1500, 0.03, 0.03, 0.3]], ruis: [['bandpass', 2300, 2300, 4, 0.07, 4]] },
    rand: { toon: [['triangle', 1750, 1650, 0.02, 0.035, 0.6], ['sine', 480, 460, 0.02, 0.04, 0.5]] },
    hihat: { ruis: [['highpass', 7500, 7500, 0.8, 0.06, 1.3]] },
    openhat: { ruis: [['highpass', 7000, 7000, 0.8, 0.36, 0.9]], metaal: [HOED, 7000, 0.3, 0.12] },
    ride: { metaal: [HOED, 5000, 0.8, 0.2], toon: [['sine', 5200, 5200, 0.1, 0.1, 0.08]] },
    crash: { ruis: [['highpass', 4200, 6000, 0.5, 1.5, 0.8]], metaal: [HOED, 4000, 1.2, 0.16] },
    shaker: { ruis: [['bandpass', 6200, 6200, 1.2, 0.1, 1.5, 0, 0.035]] },
    tamboerijn: { ruis: [['highpass', 8500, 8500, 1, 0.13, 0.8]], metaal: [[6100, 7350, 8900, 9700], 6000, 0.2, 0.2] },
    tomlaag: { toon: [['sine', 150, 82, 0.15, 0.4, 0.7]] },
    tomhoog: { toon: [['sine', 260, 165, 0.12, 0.3, 0.6]] },
    conga: { toon: [['sine', 360, 300, 0.04, 0.2, 0.6]], ruis: [['bandpass', 900, 900, 1, 0.02, 0.6]] },
    bongo: { toon: [['sine', 560, 470, 0.03, 0.12, 0.55]], ruis: [['bandpass', 1600, 1600, 1, 0.012, 0.6]] },
    koebel: { toon: [['square', 562, 562, 0.1, 0.24, 0.26], ['square', 845, 845, 0.1, 0.24, 0.26]] },
    houtblok: { toon: [['sine', 1150, 1080, 0.02, 0.07, 0.6]] },
    triangel: { toon: [['sine', 4100, 4100, 0.1, 1.1, 0.14], ['sine', 6350, 6350, 0.1, 0.8, 0.1], ['sine', 9200, 9200, 0.1, 0.4, 0.06]] },
    laser: { toon: [['sawtooth', 2600, 110, 0.22, 0.26, 0.65]] },
    druppel: { toon: [['sine', 420, 1500, 0.08, 0.12, 0.5]] },
    piep: { toon: [['square', 990, 990, 0.1, 0.09, 0.42], ['square', 1480, 1480, 0.1, 0.09, 0.42, 0.1]] },
    vogel: { toon: [['sine', 2700, 4300, 0.06, 0.09, 0.4], ['sine', 3100, 4600, 0.05, 0.08, 0.4, 0.11], ['sine', 4200, 2600, 0.1, 0.14, 0.4, 0.22]] },
    zweep: { ruis: [['bandpass', 700, 6500, 2, 0.16, 2.4, 0, 0.09]] },
    stijger: { ruis: [['bandpass', 300, 8000, 1.5, 2.2, 1.6, 0, 2.1]], toon: [['sawtooth', 110, 880, 2.1, 2.2, 0.08, 0, 2.1]] },
    val: { toon: [['sine', 1400, 55, 1.1, 1.3, 0.35], ['triangle', 1410, 50, 1.2, 1.3, 0.2]] },
    wind: { ruis: [['bandpass', 350, 1100, 3, 2.4, 2, 0, 1.1]] },
    golven: { ruis: [['lowpass', 500, 2600, 0.5, 2.4, 0.7, 0, 1.3]] },
    knal: { toon: [['sine', 95, 26, 0.7, 1.6, 0.7]], ruis: [['lowpass', 1800, 120, 0.5, 1.2, 0.8]] },
    sirene: { toon: [['triangle', 500, 1100, 0.4, 0.5, 0.45], ['triangle', 1100, 500, 0.4, 0.5, 0.45, 0.45]] },
    ufo: { toon: [['sine', 300, 1700, 0.15, 0.2, 0.3], ['sine', 1700, 300, 0.15, 0.2, 0.3, 0.16], ['sine', 300, 1700, 0.15, 0.2, 0.3, 0.32], ['sine', 1700, 300, 0.15, 0.25, 0.3, 0.48]] },
  };

  // ---- de lijst ----

  const VORMEN = {
    rond: 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22z',
    vierkant: 'M2 2h20v20H2z',
    driehoek: 'M12 1 23 22H1z',
    kruis: 'M8 1h8v7h7v8h-7v7H8v-7H1V8h7z',
    halfrond: 'M1 18a11 11 0 0 1 22 0z',
    lagen: 'M1 4h22v4H1zm0 6h22v4H1zm0 6h22v4H1z',
    ruit: 'M12 0 24 12 12 24 0 12z',
    ster: 'm12 0 3 8.5 9 .3-7.1 5.5 2.5 8.7-7.4-5.1L4.6 23l2.5-8.7L0 8.8l9-.3z',
    ring: 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 6a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
    bliksem: 'M15 0 3 14h7l-3 10L21 9h-8z',
    golf: 'M0 12C4 0 8 0 12 9s8 9 12-3v9c-4 12-8 12-12 3S4 9 0 21z',
    zuilen: 'M2 10h5v13H2zM9.5 1h5v22h-5zM17 6h5v17h-5z',
    druppel: 'M12 0c5 7 8 10.5 8 15a8 8 0 0 1-16 0c0-4.5 3-8 8-15z',
    zeshoek: 'M6.5 2h11L23 12l-5.5 10h-11L1 12z',
  };

  const GROEPEN = { drums: 'Drums', percussie: 'Percussie', effect: 'Effecten', bas: 'Bas', akkoord: 'Akkoorden', melodie: 'Melodie', bel: 'Bellen' };

  // Hoe een geluid begint als je het toevoegt, per soort.
  const BEGIN = {
    drums: { beweging: 'stil', afstand: 0.45, volume: 0.65 },
    percussie: { beweging: 'springt', ronde: 7, afstand: 0.7, volume: 0.55, galm: 0.2 },
    effect: { beweging: 'zweeft', ronde: 6, afstand: 0.9, volume: 0.45, galm: 0.4, echo: 0.2 },
    bas: { beweging: 'stil', hoek: 3.1, afstand: 0.45, volume: 0.65, helder: 0.6 },
    akkoord: { beweging: 'draait', ronde: 12, afstand: 0.8, volume: 0.55, galm: 0.5, helder: 0.65 },
    melodie: { beweging: 'zweeft', ronde: 8, afstand: 0.8, volume: 0.5, galm: 0.25, echo: 0.35, helder: 0.75 },
    bel: { beweging: 'springt', ronde: 8, afstand: 0.9, volume: 0.45, galm: 0.5, echo: 0.4, helder: 0.9 },
  };

  const GELUIDEN = {};
  const slag = (groep, vorm, patronen, lijst) => {
    for (const [id, naam, begin] of lijst) GELUIDEN[id] = { naam, groep, soort: 'drum', vorm, patronen: PATRONEN[patronen], slag: SLAGEN[id], begin: { ...BEGIN[groep], ...begin } };
  };
  const synth = (soort, vorm, lijst) => {
    for (const [id, naam, k, begin] of lijst) GELUIDEN[id] = { naam, groep: soort, soort, vorm, patronen: PATRONEN[soort], klank: k, begin: { ...BEGIN[soort], ...begin } };
  };

  const KICK = { hoek: 0, afstand: 0.3, volume: 0.9 };
  slag('drums', 'rond', 'kick', [['kick', 'Kick', KICK], ['diepekick', 'Diepe kick', KICK], ['hardekick', 'Harde kick', { ...KICK, volume: 0.8, vervorm: 0.25 }], ['hartslag', 'Hartslag', KICK]]);
  slag('drums', 'vierkant', 'tegen', [['snare', 'Snare', { hoek: 0.7, volume: 0.7, galm: 0.2 }], ['strak', 'Strakke snare', { hoek: 0.7, volume: 0.7 }], ['borstel', 'Borstel', { hoek: 5.6, volume: 0.7 }]]);
  slag('drums', 'kruis', 'tegen', [['klap', 'Klap', { beweging: 'springt', ronde: 6, hoek: 5.2, afstand: 0.7, volume: 0.6, galm: 0.35 }], ['knip', 'Vingerknip', { hoek: 5.2, volume: 0.6, galm: 0.3 }], ['rand', 'Rimshot', { hoek: 1.2, volume: 0.6 }]]);
  slag('drums', 'driehoek', 'hat', [['hihat', 'Hi-hat', { beweging: 'draait', ronde: 5, hoek: 1.5, afstand: 0.75, volume: 0.5 }], ['openhat', 'Open hi-hat', { beweging: 'draait', ronde: 6, hoek: 4.5, afstand: 0.75, volume: 0.45 }], ['ride', 'Ride', { hoek: 1, afstand: 0.7, volume: 0.5 }]]);
  slag('drums', 'driehoek', 'zelden', [['crash', 'Crash', { hoek: 5.5, afstand: 0.8, volume: 0.5, galm: 0.3 }]]);
  slag('percussie', 'zeshoek', 'hat', [['shaker', 'Shaker'], ['tamboerijn', 'Tamboerijn']]);
  slag('percussie', 'zuilen', 'los', [['tomlaag', 'Lage tom', { volume: 0.7 }], ['tomhoog', 'Hoge tom', { volume: 0.65 }], ['conga', 'Conga'], ['bongo', 'Bongo'], ['koebel', 'Koebel'], ['houtblok', 'Houtblok'], ['triangel', 'Triangel']]);
  slag('effect', 'bliksem', 'zelden', [['laser', 'Laser'], ['stijger', 'Stijger'], ['val', 'Val'], ['knal', 'Knal', { volume: 0.7 }], ['sirene', 'Sirene'], ['ufo', 'Ufo']]);
  slag('effect', 'druppel', 'los', [['druppel', 'Druppel'], ['piep', 'Piepjes'], ['vogel', 'Vogel'], ['zweep', 'Zwiep']]);
  slag('effect', 'golf', 'zelden', [['wind', 'Wind'], ['golven', 'Zee']]);
  synth('bas', 'halfrond', [['bas', 'Acid bas', 'zuur'], ['diepebas', 'Diepe bas', 'diep', { volume: 0.8 }], ['zaagbas', 'Zaagbas', 'zaag'], ['wobbelbas', 'Wobbelbas', 'wobbel'], ['metaalbas', 'Metaalbas', 'metaalbas'], ['slapbas', 'Slapbas', 'slap'], ['gamebas', 'Gamebas', 'blok']]);
  synth('akkoord', 'lagen', [['akkoord', 'Ruimte', 'ruimte', { hoek: 4.7 }], ['orgel', 'Orgel', 'orgel'], ['epiano', 'E-piano', 'epiano'], ['piano', 'Piano', 'piano'], ['strijkers', 'Strijkers', 'strijkers'], ['superzaag', 'Superzaag', 'superzaag'], ['house', 'House', 'stoot'], ['engelen', 'Engelen', 'engel']]);
  synth('melodie', 'ruit', [['melodie', 'Game', 'blok', { hoek: 0.8 }], ['zacht', 'Zacht', 'zacht'], ['zaag', 'Zaag', 'zaag'], ['fluit', 'Fluit', 'fluit'], ['trompet', 'Trompet', 'trompet'], ['theremin', 'Theremin', 'theremin'], ['harp', 'Harp', 'pluk'], ['marimba', 'Marimba', 'marimba'], ['robot', 'Robot', 'robot']]);
  synth('bel', 'ster', [['bel', 'Belletjes', 'bel', { hoek: 3.6 }], ['kalimba', 'Kalimba', 'kalimba'], ['glas', 'Glas', 'glas'], ['speeldoos', 'Speeldoos', 'speeldoos'], ['klok', 'Kerkklok', 'klok', { octaaf: -1 }]]);

  const api = { PATRONEN, BASIS, KLANKEN, SLAGEN, VORMEN, GROEPEN, GELUIDEN };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Bibliotheek = api;
})(globalThis);
