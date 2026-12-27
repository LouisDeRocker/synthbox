// Muzieklogica zonder geluid of scherm: noten, patronen, beweging, delen via link.
(function (root) {
  'use strict';

  const STAPPEN = 32;
  const RIJEN = 8;

  // Elke sfeer heeft een toonladder voor melodieën en acht akkoorden die altijd samen passen.
  const SFEREN = {
    droevig: {
      naam: 'Droevig', grond: 57, ladder: [0, 3, 5, 7, 10],
      akkoorden: [[0, 3, 7], [3, 7, 10], [5, 8, 12], [7, 10, 14], [8, 12, 15], [10, 14, 17], [12, 15, 19], [15, 19, 22]],
    },
    blij: {
      naam: 'Blij', grond: 60, ladder: [0, 2, 4, 7, 9],
      akkoorden: [[0, 4, 7], [2, 5, 9], [4, 7, 11], [5, 9, 12], [7, 11, 14], [9, 12, 16], [12, 16, 19], [14, 17, 21]],
    },
    geheim: {
      naam: 'Geheimzinnig', grond: 57, ladder: [0, 1, 5, 7, 8],
      akkoorden: [[0, 3, 7], [1, 5, 8], [5, 8, 12], [7, 11, 14], [8, 12, 15], [10, 13, 17], [12, 15, 19], [13, 17, 20]],
    },
  };

  const KLANKEN = {
    zacht: 'Zacht', zaag: 'Zaag', blok: 'Game', zuur: 'Acid', orgel: 'Orgel', bel: 'Bel', ruimte: 'Ruimte',
  };

  const BEWEGINGEN = { stil: 'Stil', draait: 'Draait', zweeft: 'Zweeft', springt: 'Springt' };

  const drum = (tekst) => Array.from({ length: STAPPEN }, (_, i) => (tekst[i % tekst.length] === 'x' ? 1 : 0));
  // "0:4 8:2" betekent: stap 0 speelt rij 4, stap 8 speelt rij 2.
  const noten = (tekst) => {
    const s = Array(STAPPEN).fill(0);
    for (const deel of tekst.split(' ')) {
      const [stap, rij] = deel.split(':').map(Number);
      s[stap] |= 1 << rij;
    }
    return s;
  };

  const GELUIDEN = [
    { id: 'kick', naam: 'Kick', soort: 'drum', begin: { beweging: 'stil', hoek: 0, afstand: 0.3, volume: 0.9 },
      patronen: ['x...x...x...x...', 'x.....x...x.....', 'x..x..x...x.x...'].map(drum) },
    { id: 'snare', naam: 'Snare', soort: 'drum', begin: { beweging: 'stil', hoek: 0.7, afstand: 0.45, volume: 0.7, galm: 0.2 },
      patronen: ['....x.......x...', '....x.......x..x', '....x..x.x..x...'].map(drum) },
    { id: 'hihat', naam: 'Hi-hat', soort: 'drum', begin: { beweging: 'draait', ronde: 5, hoek: 1.5, afstand: 0.75, volume: 0.5 },
      patronen: ['..x...x...x...x.', 'x.x.x.x.x.x.x.xx', 'xxx.xxx.xxx.xxxx'].map(drum) },
    { id: 'klap', naam: 'Klap', soort: 'drum', begin: { beweging: 'springt', ronde: 6, hoek: 5.2, afstand: 0.7, volume: 0.6, galm: 0.35 },
      patronen: ['....x.......x...', '..........x..x..', '...x......x.....'].map(drum) },
    { id: 'bas', naam: 'Bas', soort: 'bas', begin: { beweging: 'stil', hoek: 3.1, afstand: 0.45, volume: 0.65, klank: 'zuur', helder: 0.6 },
      patronen: [
        '0:0 3:0 6:0 8:4 11:4 14:4 16:1 19:1 22:1 24:5 27:5 30:5',
        '0:0 2:0 4:6 6:0 8:2 10:2 12:2 14:2 16:4 18:4 20:4 22:4 24:5 26:5 28:5 30:5',
        '0:0 6:0 10:6 12:0 16:4 22:4 24:3 28:3 30:3',
      ].map(noten) },
    { id: 'akkoord', naam: 'Akkoorden', soort: 'akkoord', begin: { beweging: 'draait', ronde: 12, hoek: 4.7, afstand: 0.8, volume: 0.6, klank: 'ruimte', galm: 0.5, helder: 0.65 },
      patronen: ['0:0 8:4 16:1 24:5', '0:0 8:2 16:4 24:5', '0:0 6:0 12:0 16:4 22:4 24:3 28:3'].map(noten) },
    { id: 'melodie', naam: 'Melodie', soort: 'melodie', begin: { beweging: 'zweeft', ronde: 8, hoek: 0.8, afstand: 0.8, volume: 0.5, klank: 'blok', galm: 0.25, echo: 0.35, helder: 0.7 },
      patronen: [
        '0:2 3:3 6:4 10:3 12:2 16:1 19:2 22:3 26:2 28:0',
        '0:5 2:4 4:3 8:4 11:3 14:2 16:3 18:2 20:1 24:2 27:1 30:0',
        '2:0 4:2 6:3 7:4 12:5 18:4 20:3 22:2 23:3 28:1',
      ].map(noten) },
    { id: 'bel', naam: 'Belletjes', soort: 'bel', begin: { beweging: 'springt', ronde: 8, hoek: 3.6, afstand: 0.9, volume: 0.45, klank: 'bel', galm: 0.5, echo: 0.4, helder: 0.9 },
      patronen: ['4:4 14:2 20:5 30:3', '0:0 2:2 4:3 6:5 16:1 18:2 20:4 22:6', '3:5 7:3 11:4 19:6 23:4 27:3'].map(noten) },
  ];

  function nieuwSpoor(i) {
    const g = GELUIDEN[i];
    return {
      aan: false, volume: 0.6, helder: 1, galm: 0.12, echo: 0, klank: 'zacht',
      beweging: 'stil', ronde: 8, hoek: 0, afstand: 0.6,
      ...g.begin, patroon: 0, stappen: g.patronen[0].slice(),
    };
  }

  const nieuwLied = () => ({ tempo: 100, sfeer: 'droevig', ruimte: true, sporen: GELUIDEN.map((_, i) => nieuwSpoor(i)) });

  // MIDI-noten voor één rij van een geluid.
  function tonen(sfeerId, soort, rij) {
    const s = SFEREN[sfeerId];
    if (soort === 'drum') return [];
    if (soort === 'akkoord') return s.akkoorden[rij].map((n) => s.grond + n);
    if (soort === 'bas') return [s.grond - 24 + s.akkoorden[rij][0]];
    const n = s.ladder.length;
    return [s.grond + (soort === 'bel' ? 24 : 12) + s.ladder[rij % n] + 12 * Math.floor(rij / n)];
  }

  const NAMEN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  function rijNaam(sfeerId, soort, rij) {
    if (soort === 'drum') return '';
    const t = tonen(sfeerId, soort, rij);
    const naam = NAMEN[t[0] % 12];
    return soort === 'akkoord' && t[1] - t[0] === 3 ? naam + 'm' : naam;
  }

  // Hoeveel stappen een noot duurt: tot de volgende noot, met een maximum per soort.
  const LANGSTE = { drum: 1, bas: 2, akkoord: 8, melodie: 2, bel: 4 };
  function lengte(stappen, stap, soort) {
    let n = 1;
    while (n < LANGSTE[soort] && !stappen[(stap + n) % STAPPEN]) n++;
    return n;
  }

  // Plaats van een geluid rond je hoofd. x: rechts, y: omhoog, z: achter je. Straal 1 is de rand van de kamer.
  function plaats(spoor, t) {
    const rondes = t / spoor.ronde;
    const d = spoor.afstand;
    let hoek = spoor.hoek;
    if (spoor.beweging === 'zweeft') {
      const p = hoek + rondes * 2 * Math.PI;
      const x = d * Math.sin(p);
      const z = -(d / 2) * Math.sin(2 * p);
      return { x, y: 0.5 * (d - Math.min(d, Math.hypot(x, z))), z };
    }
    if (spoor.beweging === 'draait') hoek += rondes * 2 * Math.PI;
    if (spoor.beweging === 'springt') hoek += Math.floor(rondes * 4 + 1e-9) * 0.75 * Math.PI;
    return { x: d * Math.sin(hoek), y: 0, z: -d * Math.cos(hoek) };
  }

  const kies = (lijst, r) => lijst[Math.floor(r() * lijst.length) % lijst.length];

  function verras(r = Math.random) {
    const lied = nieuwLied();
    lied.tempo = 80 + Math.floor(r() * 50);
    lied.sfeer = kies(Object.keys(SFEREN), r);
    const harmonie = Math.floor(r() * 3);
    lied.sporen.forEach((s, i) => {
      const g = GELUIDEN[i];
      s.patroon = g.soort === 'bas' || g.soort === 'akkoord' ? harmonie : Math.floor(r() * g.patronen.length);
      s.stappen = g.patronen[s.patroon].slice();
      // Kick, bas en akkoorden dragen het nummer; de rest komt er soms bij.
      s.aan = ['kick', 'bas', 'akkoord'].includes(g.id) || r() < 0.65;
      if (!['kick', 'bas'].includes(g.id)) {
        s.beweging = kies(['draait', 'zweeft', 'springt', 'draait'], r);
        s.ronde = 4 + Math.floor(r() * 9);
        s.hoek = r() * 2 * Math.PI;
      }
      if (g.soort === 'melodie') s.klank = kies(['zacht', 'zaag', 'blok', 'orgel', 'bel'], r);
      if (g.soort === 'akkoord') s.klank = kies(['ruimte', 'orgel', 'zacht'], r);
      if (g.soort === 'bas') s.klank = kies(['zuur', 'zaag', 'blok'], r);
    });
    return lied;
  }

  // Lied <-> korte tekst voor in een link. Alles van buiten wordt nagekeken en begrensd.
  const GETALLEN = [['volume', 0, 1], ['helder', 0, 1], ['galm', 0, 1], ['echo', 0, 1], ['ronde', 2, 16], ['hoek', 0, 2 * Math.PI], ['afstand', 0.25, 1]];
  const rond = (n) => Math.round(n * 1000) / 1000;
  const mod = (a, n) => ((a % n) + n) % n;

  function naarTekst(lied) {
    const data = [1, lied.tempo, lied.sfeer, lied.ruimte ? 1 : 0, lied.sporen.map((s) => [
      s.aan ? 1 : 0, s.klank, s.beweging, s.patroon,
      ...GETALLEN.map(([k]) => rond(k === 'hoek' ? mod(s.hoek, 2 * Math.PI) : s[k])),
      s.stappen.map((b) => b.toString(16).padStart(2, '0')).join(''),
    ])];
    return btoa(JSON.stringify(data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function vanTekst(tekst) {
    try {
      const [versie, tempo, sfeer, ruimte, sporen] = JSON.parse(atob(tekst.replace(/-/g, '+').replace(/_/g, '/')));
      if (versie !== 1 || !Array.isArray(sporen) || sporen.length !== GELUIDEN.length) return null;
      const getal = (v, min, max, anders) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : anders);
      const lied = nieuwLied();
      lied.tempo = Math.round(getal(tempo, 60, 160, 100));
      if (Object.hasOwn(SFEREN, sfeer)) lied.sfeer = sfeer;
      lied.ruimte = ruimte === 1;
      lied.sporen.forEach((s, i) => {
        const v = sporen[i];
        s.aan = v[0] === 1;
        if (Object.hasOwn(KLANKEN, v[1])) s.klank = v[1];
        if (Object.hasOwn(BEWEGINGEN, v[2])) s.beweging = v[2];
        s.patroon = Math.floor(getal(v[3], 0, GELUIDEN[i].patronen.length - 1, 0));
        GETALLEN.forEach(([k, min, max], j) => { s[k] = getal(v[4 + j], min, max, s[k]); });
        const hex = v[4 + GETALLEN.length];
        if (typeof hex === 'string' && /^[0-9a-f]{64}$/.test(hex)) {
          const masker = GELUIDEN[i].soort === 'drum' ? 1 : 255;
          s.stappen = s.stappen.map((_, n) => parseInt(hex.slice(n * 2, n * 2 + 2), 16) & masker);
        }
      });
      return lied;
    } catch {
      return null;
    }
  }

  function wav(kanalen, hz) {
    const n = kanalen[0].length;
    const k = kanalen.length;
    const uit = new DataView(new ArrayBuffer(44 + n * k * 2));
    const tekst = (plek, t) => [...t].forEach((c, i) => uit.setUint8(plek + i, c.charCodeAt(0)));
    tekst(0, 'RIFF'); uit.setUint32(4, 36 + n * k * 2, true); tekst(8, 'WAVEfmt ');
    uit.setUint32(16, 16, true); uit.setUint16(20, 1, true); uit.setUint16(22, k, true);
    uit.setUint32(24, hz, true); uit.setUint32(28, hz * k * 2, true);
    uit.setUint16(32, k * 2, true); uit.setUint16(34, 16, true);
    tekst(36, 'data'); uit.setUint32(40, n * k * 2, true);
    let top = 0.95;
    for (const kanaal of kanalen) for (const v of kanaal) top = Math.max(top, Math.abs(v));
    let plek = 44;
    for (let i = 0; i < n; i++) for (const kanaal of kanalen) { uit.setInt16(plek, (kanaal[i] / top) * 0.95 * 32767, true); plek += 2; }
    return uit.buffer;
  }

  const api = { STAPPEN, RIJEN, SFEREN, KLANKEN, BEWEGINGEN, GELUIDEN, nieuwLied, nieuwSpoor, tonen, rijNaam, lengte, plaats, verras, naarTekst, vanTekst, wav };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Muziek = api;
})(globalThis);
