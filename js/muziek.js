// Muzieklogica zonder geluid of scherm: noten, patronen, beweging, delen via link.
(function (root) {
  'use strict';

  const B = typeof module !== 'undefined' ? require('./geluiden.js') : root.Bibliotheek;
  const { GELUIDEN, KLANKEN, BASIS } = B;

  const STAPPEN = 32;
  const RIJEN = 8;
  const MEESTE = 12; // zoveel geluiden kunnen er tegelijk in een lied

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
    dromerig: {
      naam: 'Dromerig', grond: 60, ladder: [0, 2, 4, 7, 11],
      akkoorden: [[0, 4, 11], [2, 6, 9], [4, 7, 11], [7, 11, 14], [9, 12, 16], [11, 14, 18], [12, 16, 23], [14, 18, 21]],
    },
    funky: {
      naam: 'Funky', grond: 57, ladder: [0, 2, 3, 7, 9],
      akkoorden: [[0, 3, 10], [3, 7, 14], [5, 9, 15], [7, 10, 17], [10, 14, 17], [12, 15, 19], [15, 19, 22], [17, 21, 24]],
    },
    geheim: {
      naam: 'Geheimzinnig', grond: 57, ladder: [0, 1, 5, 7, 8],
      akkoorden: [[0, 3, 7], [1, 5, 8], [5, 8, 12], [7, 11, 14], [8, 12, 15], [10, 13, 17], [12, 15, 19], [13, 17, 20]],
    },
    oosters: {
      naam: 'Oosters', grond: 57, ladder: [0, 1, 4, 5, 7],
      akkoorden: [[0, 4, 7], [1, 5, 8], [5, 8, 12], [8, 12, 17], [10, 13, 17], [12, 16, 19], [13, 17, 20], [17, 20, 24]],
    },
    // De volgende zijn gemaakt voor de genres: rijkere akkoorden, dicht bij elkaar gelegd, en een eigen baslijst.
    jazzy: {
      naam: 'Jazzy mineur', grond: 57, ladder: [0, 3, 5, 7, 10], bas: [-5, -2, 0, 3, 5, 7, 8, 10],
      akkoorden: [[-2, 2, 3, 7], [2, 5, 7, 10], [-4, 0, 3, 7], [-5, -2, 2, 5], [-5, -2, 0, 3], [-4, 0, 2, 7], [-1, 2, 5, 8], [5, 10, 15, 19]],
      namen: [[0, 'm9'], [3, 'maj9'], [5, 'm9'], [7, 'm7'], [8, 'maj9'], [10, '13'], [7, '7♭9'], [0, 'm11']],
    },
    donker: {
      naam: 'Donker', grond: 57, ladder: [0, 1, 3, 7, 10], bas: [-5, -2, 0, 1, 3, 5, 7, 10],
      akkoorden: [[0, 3, 7, 10], [1, 4, 8, 11], [3, 6, 10, 13], [5, 8, 12, 15], [-2, 1, 5, 8], [-4, -1, 3, 6], [-5, -2, 2, 5], [12, 15, 19, 22]],
      namen: [[0, 'm7'], [1, 'm7'], [3, 'm7'], [5, 'm7'], [10, 'm7'], [8, 'm7'], [7, 'm7'], [0, 'm7']],
    },
    roots: {
      naam: 'Roots', grond: 57, ladder: [0, 3, 5, 7, 10], bas: [-5, -2, 0, 3, 5, 7, 8, 10],
      akkoorden: [[0, 3, 7], [-2, 3, 7], [0, 5, 8], [-2, 2, 7], [0, 3, 8], [-2, 2, 5], [-1, 2, 7], [3, 7, 12]],
      namen: [[0, 'm'], [3, ''], [5, 'm'], [7, 'm'], [8, ''], [10, ''], [7, ''], [0, 'm']],
    },
    duister: {
      naam: 'Duister', grond: 57, ladder: [0, 2, 3, 7, 8], bas: [-4, -1, 0, 2, 3, 5, 7, 8],
      akkoorden: [[0, 3, 7], [0, 3, 8], [0, 5, 8], [-1, 2, 7], [-2, 3, 7], [2, 5, 8], [-1, 5, 8], [3, 7, 12]],
      namen: [[0, 'm'], [8, ''], [5, 'm'], [7, ''], [3, ''], [2, 'dim'], [11, 'dim'], [0, 'm']],
    },
  };

  const BEWEGINGEN = { stil: 'Stil', draait: 'Draait', zweeft: 'Zweeft', springt: 'Springt', slingert: 'Slingert', spiraal: 'Spiraal', dwaalt: 'Dwaalt' };
  const GOLVEN = { sine: 'Rond', triangle: 'Driehoek', sawtooth: 'Zaag', square: 'Blok' };

  // Grenzen van elke instelling. Wat van buiten komt, wordt hiermee nagekeken.
  const VELDEN = {
    volume: [0, 1], helder: [0, 1], laagweg: [0, 1], vervorm: [0, 1], galm: [0, 1], echo: [0, 1], pomp: [0, 1],
    ronde: [1, 20], hoek: [0, 2 * Math.PI], afstand: [0.25, 1], hoogte: [-1, 1], andersom: [0, 1],
    toon: [-12, 12], lengte: [0.25, 4], octaaf: [-2, 2], muis: [0, 1],
  };
  const SYNVELDEN = {
    meng: [0, 1], interval: [-24, 24], stemmen: [1, 5], ontstem: [0, 50], ruis: [0, 1],
    fm: [0, 8], fmtoon: [0.5, 8], fmduur: [0.02, 2],
    open: [0, 7], veeg: [-3, 5], veegduur: [0.02, 1.5], reso: [0, 20], wobbel: [0, 1], wobbelsnel: [0, 4],
    a: [0.001, 1.5], d: [0.02, 2], s: [0, 1], r: [0.02, 3], vibrato: [0, 1], glij: [0, 0.5], sterk: [0.1, 1],
  };
  const HEEL = ['andersom', 'muis', 'octaaf', 'stemmen', 'wobbelsnel', 'interval', 'toon'];

  const STANDAARD = {
    volume: 0.6, helder: 1, laagweg: 0, vervorm: 0, galm: 0.12, echo: 0, pomp: 0,
    ronde: 8, hoek: 0, afstand: 0.6, hoogte: 0, andersom: 0, toon: 0, lengte: 1, octaaf: 0, muis: 0, beweging: 'stil',
  };

  const isDrum = (spoor) => GELUIDEN[spoor.geluid].soort === 'drum';

  function nieuwSpoor(geluid, kleur = 0) {
    const g = GELUIDEN[geluid];
    const spoor = { geluid, kleur, aan: false, ...STANDAARD, ...g.begin, patroon: 0, stappen: g.patronen[0].slice(), zacht: Array(STAPPEN).fill(0) };
    if (g.klank) { spoor.klank = g.klank; spoor.syn = { ...KLANKEN[g.klank].syn }; }
    return spoor;
  }

  const nieuwLied = () => ({
    genre: '', tempo: 100, swing: 0, sfeer: 'droevig', transp: 0, ruimte: true,
    sporen: ['kick', 'snare', 'hihat', 'klap', 'bas', 'akkoord', 'melodie', 'bel'].map(nieuwSpoor),
  });

  // Een kant-en-klaar nummer in een genre, met alles aan.
  function genre(id) {
    const g = B.GENRES[id];
    return {
      genre: id, tempo: g.tempo, swing: g.swing, sfeer: g.sfeer, transp: 0, ruimte: true,
      sporen: g.sporen.map(({ geluid, stappen, zacht, instellingen }, i) => ({
        ...nieuwSpoor(geluid, i),
        // Wat geen vaste plek heeft, spreiden we rond het hoofd.
        ...('hoek' in GELUIDEN[geluid].begin ? {} : { hoek: rond((i * 2.4) % (2 * Math.PI)) }),
        ...instellingen, aan: true, stappen: stappen.slice(), zacht: zacht.slice(),
      })),
    };
  }

  // Eerste kleur die nog niet gebruikt wordt.
  function vrijeKleur(lied) {
    for (let k = 0; k < MEESTE; k++) if (!lied.sporen.some((s) => s.kleur === k)) return k;
    return 0;
  }

  // MIDI-noten voor één rij van een geluid.
  function tonen(lied, soort, rij, octaaf = 0) {
    if (soort === 'drum') return [];
    const s = SFEREN[lied.sfeer];
    const grond = s.grond + lied.transp + 12 * octaaf;
    if (soort === 'akkoord') return s.akkoorden[rij].map((n) => grond + n);
    if (soort === 'bas') return [grond - 24 + (s.bas ? s.bas[rij] : s.akkoorden[rij][0])];
    const n = s.ladder.length;
    return [grond + (soort === 'bel' ? 24 : 12) + s.ladder[rij % n] + 12 * Math.floor(rij / n)];
  }

  const NAMEN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const nootNaam = (midi) => NAMEN[((midi % 12) + 12) % 12];
  function rijNaam(lied, soort, rij) {
    if (soort === 'drum') return '';
    const eigen = soort === 'akkoord' && SFEREN[lied.sfeer].namen?.[rij];
    if (eigen) return nootNaam(SFEREN[lied.sfeer].grond + lied.transp + eigen[0]) + eigen[1];
    const t = tonen(lied, soort, rij);
    return nootNaam(t[0]) + (soort === 'akkoord' && t[1] - t[0] === 3 ? 'm' : '');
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
    const rondes = (t / spoor.ronde) * (spoor.andersom ? -1 : 1);
    const p = rondes * 2 * Math.PI;
    let d = spoor.afstand;
    let hoek = spoor.hoek;
    const y = spoor.hoogte || 0;
    switch (spoor.beweging) {
      case 'zweeft': {
        const x = d * Math.sin(hoek + p);
        const z = -(d / 2) * Math.sin(2 * (hoek + p));
        return { x, y: y + 0.5 * (d - Math.min(d, Math.hypot(x, z))), z };
      }
      case 'dwaalt': {
        const q = p + hoek;
        return { x: d * (0.6 * Math.sin(q) + 0.4 * Math.sin(q * 1.618 + 1)), y, z: -d * 0.75 * (0.6 * Math.cos(q * 0.73) + 0.4 * Math.sin(q * 1.27 + 2)) };
      }
      case 'draait': hoek += p; break;
      case 'springt': hoek += Math.floor(rondes * 4 + 1e-9) * 0.75 * Math.PI; break;
      case 'slingert': hoek += Math.sin(p) * 0.5 * Math.PI; break;
      case 'spiraal':
        hoek += p;
        d = 0.25 + (d - 0.25) * (0.5 + 0.5 * Math.cos(p / 4));
        break;
      default:
    }
    return { x: d * Math.sin(hoek), y, z: -d * Math.cos(hoek) };
  }

  const kies = (lijst, r) => lijst[Math.floor(r() * lijst.length) % lijst.length];

  // Klanken die elkaar binnen een genre kunnen vervangen zonder dat het karakter verloren gaat.
  const WISSEL = [
    ['rhodes', 'epiano', 'piano'], ['housestab', 'dubstab'], ['warmepad', 'strijkers'],
    ['orgelbas', 'dubbas', 'diepebas'], ['reese', 'wobbelbas'], ['conga', 'bongo', 'houtblok'],
    ['shaker', 'tamboerijn'], ['klap', 'vetsnare'], ['rand', 'knip'],
  ];

  // Een variatie: een genre, met een andere toonsoort, andere klanken en hier en daar een nieuw ritme.
  function verras(r = Math.random) {
    const lied = genre(kies(Object.keys(B.GENRES), r));
    lied.tempo += Math.floor(r() * 7) - 3;
    lied.transp = Math.floor(r() * 9) - 4;
    lied.sporen = lied.sporen.map((s) => {
      const groep = WISSEL.find((w) => w.includes(s.geluid));
      const id = groep && r() < 0.6 ? kies(groep, r) : s.geluid;
      const nieuw = id === s.geluid ? s : { ...s, geluid: id, klank: GELUIDEN[id].klank, ...(s.syn && { syn: { ...KLANKEN[GELUIDEN[id].klank].syn } }) };
      const { groep: soort } = GELUIDEN[id];
      if (soort === 'percussie' && r() < 0.6) {
        nieuw.stappen = dobbel(nieuw, r);
        nieuw.zacht = nieuw.zacht.map((_, i) => (i % 4 && r() < 0.5 ? 1 : 0));
      }
      if (soort === 'percussie' || soort === 'akkoord') {
        nieuw.beweging = kies(['draait', 'slingert', 'zweeft', 'dwaalt'], r);
        nieuw.ronde = 7 + Math.floor(r() * 9);
        nieuw.andersom = r() < 0.5 ? 1 : 0;
      }
      return nieuw;
    });
    return lied;
  }

  // Een nieuw willekeurig patroon voor één geluid.
  function dobbel(spoor, r = Math.random) {
    const { soort } = GELUIDEN[spoor.geluid];
    if (soort === 'akkoord' || soort === 'bas') {
      const slagen = Array(STAPPEN).fill(0);
      for (let blok = 0; blok < 4; blok++) {
        const rij = blok ? kies([0, 1, 2, 3, 4, 5], r) : 0;
        const plekken = soort === 'bas' ? kies([[0, 3, 6], [0, 2, 4, 6], [0, 6], [2, 6]], r) : kies([[0], [0, 6], [2, 6]], r);
        for (const p of plekken) slagen[blok * 8 + p] = 1 << rij;
      }
      return slagen;
    }
    const kans = soort === 'drum' ? [0.55, 0.12, 0.3, 0.15] : [0.5, 0.12, 0.4, 0.12];
    let rij = 2 + Math.floor(r() * 3);
    const half = Array.from({ length: 16 }, (_, i) => {
      if (r() >= kans[i % 4]) return 0;
      rij = Math.max(0, Math.min(RIJEN - 1, rij + Math.floor(r() * 5) - 2));
      return soort === 'drum' ? 1 : 1 << rij;
    });
    // De tweede helft herhaalt de eerste, met een ander einde.
    const slot = half.map((b, i) => (i < 12 ? b : r() < kans[i % 4] ? (soort === 'drum' ? 1 : 1 << Math.floor(r() * 5)) : 0));
    return [...half, ...slot];
  }

  // ---- lied <-> korte tekst voor in een link ----

  const rond = (n) => Math.round(n * 1000) / 1000;
  const mod = (a, n) => ((a % n) + n) % n;
  const hex = (stappen) => stappen.map((b) => b.toString(16).padStart(2, '0')).join('');
  const begrens = (v, [min, max], k, anders) => {
    if (!Number.isFinite(v)) return anders;
    const n = Math.min(max, Math.max(min, v));
    return HEEL.includes(k) ? Math.round(n) : n;
  };

  // Bewaar per geluid enkel wat anders is dan het begin, zo blijft de link kort.
  function naarTekst(lied) {
    const sporen = lied.sporen.map((s) => {
      const basis = nieuwSpoor(s.geluid);
      const uit = { g: s.geluid, c: s.kleur, p: s.patroon, n: hex(s.stappen) };
      if (s.aan) uit.aan = 1;
      if (s.zacht.some(Boolean)) uit.z = s.zacht.join('');
      if (s.beweging !== basis.beweging) uit.beweging = s.beweging;
      for (const k in VELDEN) {
        const v = rond(k === 'hoek' ? mod(s.hoek, 2 * Math.PI) : s[k]);
        if (v !== rond(basis[k])) uit[k] = v;
      }
      if (s.syn) {
        uit.k = s.klank;
        const syn = verschil(s.syn, KLANKEN[s.klank]?.syn || BASIS);
        if (Object.keys(syn).length) uit.y = syn;
      }
      return uit;
    });
    const data = [2, lied.tempo, lied.sfeer, lied.ruimte ? 1 : 0, sporen, rond(lied.swing), lied.transp, lied.genre];
    return btoa(JSON.stringify(data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function verschil(syn, basis) {
    const uit = {};
    for (const k of ['golf1', 'golf2']) if (syn[k] !== basis[k]) uit[k] = syn[k];
    for (const k in SYNVELDEN) if (rond(syn[k]) !== rond(basis[k])) uit[k] = rond(syn[k]);
    return uit;
  }

  // Maakt van willekeurige invoer altijd een geldige synthklank.
  function veiligeSyn(in_, basis = BASIS) {
    const syn = { ...basis };
    if (!in_ || typeof in_ !== 'object') return syn;
    for (const k of ['golf1', 'golf2']) if (Object.hasOwn(GOLVEN, in_[k])) syn[k] = in_[k];
    for (const k in SYNVELDEN) syn[k] = begrens(in_[k], SYNVELDEN[k], k, syn[k]);
    return syn;
  }

  const leesStappen = (tekst, drum, anders) => (typeof tekst === 'string' && /^[0-9a-f]{64}$/.test(tekst)
    ? anders.map((_, n) => parseInt(tekst.slice(n * 2, n * 2 + 2), 16) & (drum ? 1 : 255)) : anders);

  // Links en opgeslagen liedjes van de eerste versie: acht vaste geluiden, instellingen op volgorde.
  function vanVersie1(sporen) {
    const vast = ['kick', 'snare', 'hihat', 'klap', 'bas', 'akkoord', 'melodie', 'bel'];
    if (sporen.length !== vast.length) return null;
    return sporen.map((v, i) => ({
      g: vast[i], c: i, aan: v[0], k: v[1], beweging: v[2], p: v[3],
      volume: v[4], helder: v[5], galm: v[6], echo: v[7], ronde: v[8], hoek: v[9], afstand: v[10], n: v[11],
    }));
  }

  function vanTekst(tekst) {
    try {
      const [versie, tempo, sfeer, ruimte, ruw, swing, transp, stijl] = JSON.parse(atob(tekst.replace(/-/g, '+').replace(/_/g, '/')));
      if (!Array.isArray(ruw)) return null;
      const sporen = versie === 1 ? vanVersie1(ruw) : versie === 2 ? ruw : null;
      if (!sporen || sporen.length > MEESTE) return null;
      const lied = nieuwLied();
      lied.tempo = Math.round(begrens(tempo, [60, 180], '', 100));
      if (Object.hasOwn(SFEREN, sfeer)) lied.sfeer = sfeer;
      lied.ruimte = ruimte === 1;
      if (Object.hasOwn(B.GENRES, stijl)) lied.genre = stijl;
      lied.swing = begrens(swing, [0, 1], '', 0);
      lied.transp = Math.round(begrens(transp, [-5, 6], '', 0));
      lied.sporen = sporen.filter((v) => v && Object.hasOwn(GELUIDEN, v.g)).map((v) => {
        const g = GELUIDEN[v.g];
        const s = nieuwSpoor(v.g, Math.floor(begrens(v.c, [0, MEESTE - 1], '', 0)));
        s.aan = v.aan === 1;
        s.patroon = Math.floor(begrens(v.p, [0, g.patronen.length - 1], '', 0));
        if (Object.hasOwn(BEWEGINGEN, v.beweging)) s.beweging = v.beweging;
        for (const k in VELDEN) s[k] = begrens(v[k], VELDEN[k], k, s[k]);
        if (s.syn) {
          const bekend = Object.hasOwn(KLANKEN, v.k);
          s.klank = bekend ? v.k : 'eigen';
          s.syn = veiligeSyn(v.y, bekend ? KLANKEN[v.k].syn : BASIS);
        }
        s.stappen = leesStappen(v.n, g.soort === 'drum', s.stappen);
        if (typeof v.z === 'string' && /^[01]{32}$/.test(v.z)) s.zacht = [...v.z].map(Number);
        return s;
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

  const api = { STAPPEN, RIJEN, MEESTE, SFEREN, KLANKEN, BEWEGINGEN, GOLVEN, GELUIDEN, VELDEN, SYNVELDEN, isDrum, GENRES: B.GENRES, nieuwLied, nieuwSpoor, genre, vrijeKleur, tonen, nootNaam, rijNaam, lengte, plaats, verras, dobbel, veiligeSyn, naarTekst, vanTekst, wav };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Muziek = api;
})(globalThis);
