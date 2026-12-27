// Scherm en bediening.
(function () {
  'use strict';
  const M = window.Muziek;
  const B = window.Bibliotheek;
  const $ = (id) => document.getElementById(id);
  const BEWAARD = 'synthbox-lied';
  const EIGEN = 'synthbox-klanken';
  const MODUS = 'synthbox-modus';
  const TOETSEN = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];
  const KLEUREN = ['#e0b050', '#d98850', '#c9ced6', '#d07a92', '#62b596', '#9d92d6', '#d86f64', '#6aa6d6', '#a3b85c', '#c49a78', '#4fb0b4', '#b77fc9'];
  const rustig = matchMedia('(prefers-reduced-motion: reduce)');

  const geluidVan = (s) => M.GELUIDEN[s.geluid];
  const kleurVan = (s) => KLEUREN[s.kleur];

  // ---- toestand ----

  let gekozen = 0;
  let speler = null;
  let opnemen = false;
  let tab = 'klank';
  let modus = 'bewegen';
  const verleden = [];
  const lied = beginLied();
  const eigenKlanken = leesEigen();
  const nu = () => lied.sporen[gekozen];

  function beginLied() {
    const uitLink = location.hash.startsWith('#lied=') && M.vanTekst(location.hash.slice(6));
    if (uitLink) return uitLink;
    try {
      const oud = localStorage.getItem(BEWAARD);
      const vorig = oud && M.vanTekst(oud);
      if (vorig && vorig.genre) return vorig;
      // Een nummer van vóór de genres: begin met house, en bewaar het oude onder Ongedaan.
      if (vorig) verleden.push(oud);
    } catch { /* geen opslag: gewoon leeg beginnen */ }
    return M.genre('house');
  }

  function leesEigen() {
    try {
      const lijst = JSON.parse(localStorage.getItem(EIGEN));
      return lijst.filter((k) => typeof k.naam === 'string').map((k) => ({ naam: k.naam.slice(0, 24), syn: M.veiligeSyn(k.syn) }));
    } catch { return []; }
  }

  let wacht;
  function onthoud() {
    clearTimeout(wacht);
    wacht = setTimeout(() => { try { localStorage.setItem(BEWAARD, M.naarTekst(lied)); } catch { /* mag mislukken */ } }, 300);
  }

  // Vóór elke verandering oproepen, zodat ze ongedaan gemaakt kan worden.
  function stand() {
    const tekst = M.naarTekst(lied);
    if (verleden.at(-1) !== tekst) verleden.push(tekst);
    if (verleden.length > 60) verleden.shift();
    $('terug').disabled = false;
  }

  function laad(nieuw) {
    laatLos();
    Object.assign(lied, nieuw);
    gekozen = Math.max(0, Math.min(gekozen, lied.sporen.length - 1));
    if (speler) { speler.stelIn(); speler.herstart(); }
    toonAlles();
  }

  let meldTijd;
  function meld(tekst, ms = 3500) {
    $('melding').textContent = tekst;
    clearTimeout(meldTijd);
    if (ms) meldTijd = setTimeout(() => { $('melding').textContent = ''; }, ms);
  }

  // ---- geluid starten ----

  // Browsers laten geluid pas toe na een klik, dus de speler ontstaat bij de eerste.
  function zorgVoorGeluid() {
    if (!speler) {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      speler = new Geluid.Speler(ctx, lied);
      bewegen.koppel();
      setInterval(plan, 25);
      document.addEventListener('visibilitychange', plan);
    }
    if (speler.ctx.state !== 'running') speler.ctx.resume();
    return speler;
  }

  // In een verborgen tabblad lopen timers traag; plan dan verder vooruit.
  const plan = () => speler.plan(document.hidden ? 1.6 : 0.1);
  const loopt = () => Boolean(speler && speler.speelt);

  function speel(aan) {
    const s = zorgVoorGeluid();
    if (aan === s.speelt) return;
    if (aan) { s.begin(); plan(); } else s.stop();
    toonSpeel();
  }

  const bewegen = window.Bewegen.maak({
    lied, speel, loopt, meld, stand, kleurVan, rustig,
    speler: () => speler,
    klaar: () => klaar(),
    ververs: () => { gekozen = Math.min(gekozen, lied.sporen.length - 1); toonAlles(); },
  });

  // ---- schuiven ----

  const procent = (v) => `${Math.round(v * 100)}%`;
  const komma = (v, n = 1) => String(Number(v.toFixed(n))).replace('.', ',');
  const tijd = (v) => (v < 1 ? `${Math.round(v * 1000)} ms` : `${komma(v, 2)} s`);
  const plusmin = (v) => (v > 0 ? `+${v}` : String(v).replace('-', '−'));
  const keer = (v) => `${komma(v, 2)}×`;
  // Tijden en FM lopen niet gelijkmatig op: kleine waarden krijgen meer plaats op de schuif.
  const KROM = { naar: (v, [min, max]) => Math.cbrt((v - min) / (max - min)), van: (x, [min, max]) => min + (max - min) * x ** 3 };
  const DUBBEL = { naar: Math.log2, van: (x) => 2 ** x };

  const schuif = (k, naam, stap, tekst, meer = {}) => ({ k, naam, stap, tekst, ...meer });
  const SCHUIVEN = {
    volume: [schuif('volume', 'Volume', 0.01, procent)],
    klank: [
      schuif('octaaf', 'Octaaf', 1, plusmin, { enkel: 'synth' }),
      schuif('toon', 'Toonhoogte', 1, plusmin, { enkel: 'drum' }),
      schuif('lengte', 'Lengte', 0.05, keer, { schaal: DUBBEL, min: -2, max: 2 }),
    ],
    ruimte: [
      schuif('ronde', 'Duur van een rondje', 0.5, (v) => `${komma(v)} s`),
      schuif('afstand', 'Afstand', 0.01, procent),
      schuif('hoogte', 'Hoogte', 0.05, (v) => (Math.abs(v) < 0.03 ? 'oorhoogte' : `${procent(Math.abs(v))} ${v > 0 ? 'boven' : 'onder'}`)),
    ],
    effect: [
      schuif('helder', 'Helderheid', 0.01, procent),
      schuif('laagweg', 'Lage tonen weg', 0.01, procent),
      schuif('galm', 'Galm', 0.01, procent),
      schuif('echo', 'Echo', 0.01, procent),
      schuif('vervorm', 'Vervorming', 0.01, procent),
      schuif('pomp', 'Pompen op de kick', 0.01, procent),
    ],
  };
  const SYNTH = [
    ['Golven', [
      { k: 'golf1', naam: 'Eerste golf', golf: true },
      { k: 'golf2', naam: 'Tweede golf', golf: true },
      schuif('meng', 'Mengen met tweede golf', 0.01, procent),
      schuif('interval', 'Tweede golf hoger of lager', 1, plusmin),
      schuif('stemmen', 'Stemmen', 1, String),
      schuif('ontstem', 'Ontstemmen', 1, (v) => String(Math.round(v))),
      schuif('ruis', 'Ruis', 0.01, procent),
    ]],
    ['Verloop', [
      schuif('a', 'Opkomen', 0.01, tijd, { schaal: KROM }),
      schuif('d', 'Zakken', 0.01, tijd, { schaal: KROM }),
      schuif('s', 'Aanhouden', 0.01, procent),
      schuif('r', 'Uitklinken', 0.01, tijd, { schaal: KROM }),
    ]],
    ['Filter', [
      schuif('open', 'Filter open', 0.05, (v) => procent(v / 7)),
      schuif('reso', 'Scherpte', 0.1, (v) => procent(v / 20)),
      schuif('veeg', 'Filterveeg', 0.1, (v) => plusmin(Number(v.toFixed(1))).replace('.', ',')),
      schuif('veegduur', 'Duur van de veeg', 0.01, tijd, { schaal: KROM }),
      schuif('wobbel', 'Wobbel', 0.01, procent),
      schuif('wobbelsnel', 'Snelheid van de wobbel', 1, (v) => ['1 per 2 tellen', '1 per tel', '1,3 per tel', '2 per tel', '4 per tel'][v]),
    ]],
    ['Metaal en trilling', [
      schuif('fm', 'Metaalklank', 0.01, (v) => procent(v / 8), { schaal: KROM }),
      schuif('fmtoon', 'Kleur van het metaal', 0.1, komma),
      schuif('fmduur', 'Duur van het metaal', 0.01, tijd, { schaal: KROM }),
      schuif('vibrato', 'Vibrato', 0.01, procent),
      schuif('glij', 'Glijden tussen noten', 0.01, tijd),
    ]],
  ];
  const ALLE = new Map();

  function maakVelden(lijst, groep) {
    return lijst.map((v) => {
      const id = `${groep}-${v.k}`;
      const grens = (groep === 'syn' ? M.SYNVELDEN : M.VELDEN)[v.k];
      ALLE.set(id, { ...v, groep, grens });
      if (v.golf) {
        return `<label class="kiezer" for="${id}"><span>${v.naam}</span><select id="${id}">${Object.entries(M.GOLVEN).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>`;
      }
      const [min, max] = v.schaal === KROM ? [0, 1] : v.schaal ? [v.min, v.max] : grens;
      return `<label class="schuif" for="${id}"><span>${v.naam}</span><output id="${id}-uit"></output><input id="${id}" type="range" min="${min}" max="${max}" step="${v.stap}"></label>`;
    }).join('');
  }

  for (const [vak, lijst] of Object.entries(SCHUIVEN)) $(`schuif-${vak}`).innerHTML = maakVelden(lijst, 'spoor');
  $('bouwer').innerHTML = SYNTH.map(([naam, lijst]) => `<details name="bouwer"><summary>${naam}</summary>${maakVelden(lijst, 'syn')}</details>`).join('');

  function toonVelden() {
    const s = nu();
    for (const [id, v] of ALLE) {
      const bron = v.groep === 'syn' ? s.syn : s;
      if (!bron) continue;
      const el = $(id);
      if (v.golf) { el.value = bron[v.k]; continue; }
      const waarde = bron[v.k];
      el.value = v.schaal ? v.schaal.naar(waarde, v.grens) : waarde;
      $(`${id}-uit`).textContent = v.tekst(waarde);
      if (v.enkel) el.parentElement.hidden = (v.enkel === 'drum') !== M.isDrum(s);
    }
    $('spoor-ronde').disabled = s.beweging === 'stil';
  }

  $('paneel').addEventListener('pointerdown', (e) => { if (e.target.type === 'range') stand(); });
  $('paneel').addEventListener('keydown', (e) => { if (e.target.type === 'range' && !e.repeat && /^(Arrow|Page|Home|End)/.test(e.key)) stand(); });
  $('paneel').addEventListener('input', (e) => {
    const v = ALLE.get(e.target.id);
    if (!v) return;
    const s = nu();
    const bron = v.groep === 'syn' ? s.syn : s;
    if (v.golf) { stand(); bron[v.k] = e.target.value; } else {
      const x = Number(e.target.value);
      if (v.k === 'ronde') vertrekVanHier(gekozen);
      bron[v.k] = v.schaal ? v.schaal.van(x, v.grens) : x;
      $(`${e.target.id}-uit`).textContent = v.tekst(bron[v.k]);
    }
    if (v.groep === 'syn') toonKlankKeuze();
    klaar();
  });
  // Laat de aangepaste klank horen zodra je loslaat, als hij niet al meespeelt.
  $('paneel').addEventListener('change', (e) => {
    const v = ALLE.get(e.target.id);
    if (v && (v.groep === 'syn' || SCHUIVEN.klank.some((x) => x.k === v.k)) && !(loopt() && nu().aan)) proef(2);
  });

  // ---- tonen ----

  const druk = (id, sleutel, soort = 'aria-pressed') => {
    for (const b of $(id).children) b.setAttribute(soort, b.dataset.k === sleutel);
  };
  const knoppen = (lijst) => Object.entries(lijst).map(([k, naam]) => `<button type="button" data-k="${k}">${naam}</button>`).join('');
  $('beweging').innerHTML = knoppen(M.BEWEGINGEN);
  $('sfeer').innerHTML = Object.entries(M.SFEREN).map(([k, v]) => `<option value="${k}">${v.naam}</option>`).join('');

  function toonSpeel() {
    const aan = loopt();
    $('speel').querySelector('span').textContent = aan ? 'Stop' : 'Speel';
    $('speel').querySelector('path').setAttribute('d', aan ? 'M5 5h14v14H5z' : 'M6 3v18l15-9z');
  }

  function toonLied() {
    $('tempo').value = lied.tempo;
    $('tempo-uit').textContent = lied.tempo;
    $('swing').value = lied.swing;
    $('swing-uit').textContent = procent(lied.swing);
    $('sfeer').value = lied.sfeer;
    const { grond } = M.SFEREN[lied.sfeer];
    $('toonsoort').innerHTML = Array.from({ length: 12 }, (_, n) => n - 5).map((n) => `<option value="${n}">${M.nootNaam(grond + n)}</option>`).join('');
    $('toonsoort').value = lied.transp;
    $('ruimte').setAttribute('aria-pressed', lied.ruimte);
    druk('genre', lied.genre);
    $('terug').disabled = !verleden.length;
  }

  let bollen = [];
  // Bouwt de lijst en de vormen in de kamer opnieuw op, na toevoegen, vervangen of verwijderen.
  function bouwGeluiden() {
    const namen = lied.sporen.map((s) => geluidVan(s).naam);
    $('geluiden').innerHTML = lied.sporen.map((s, i) => `<div class="geluid" style="--kleur:${kleurVan(s)}">
      <button type="button" class="kies" data-i="${i}">${namen[i]}</button>
      <button type="button" class="uit" data-i="${i}" aria-label="${namen[i]} uitzetten">Uit</button></div>`).join('');
    for (const b of bollen) b.remove();
    bollen = lied.sporen.map((s, i) => maakBol(s, namen[i]));
    stoot.length = 0; staarten.length = 0; golven.length = 0;
    $('voegtoe').disabled = lied.sporen.length >= M.MEESTE;
    $('voegtoe').textContent = lied.sporen.length >= M.MEESTE ? `Vol: ${M.MEESTE} geluiden` : 'Geluid toevoegen';
    $('kopie').disabled = lied.sporen.length >= M.MEESTE;
    $('verwijder').disabled = lied.sporen.length === 1;
  }

  function toonGeluiden() {
    [...$('geluiden').children].forEach((el, i) => {
      const { aan } = lied.sporen[i];
      el.classList.toggle('aan', aan);
      el.classList.toggle('gekozen', i === gekozen);
      el.firstElementChild.setAttribute('aria-pressed', aan);
      bollen[i].hidden = !aan;
      bollen[i].classList.toggle('gekozen', i === gekozen);
    });
    $('uitleg').hidden = lied.sporen.some((s) => s.aan);
  }

  const zelfde = (a, b) => Object.keys(a).every((k) => (typeof a[k] === 'number' ? Math.abs(a[k] - b[k]) < 0.002 : a[k] === b[k]));
  const eigenPlek = (s) => eigenKlanken.findIndex((k) => zelfde(k.syn, s.syn));

  function toonKlankKeuze() {
    const s = nu();
    if (!s.syn) return;
    const plek = eigenPlek(s);
    const basis = M.KLANKEN[s.klank];
    const aangepast = basis && !zelfde(basis.syn, s.syn);
    const lijst = $('klank');
    lijst.replaceChildren();
    const optie = (vak, waarde, tekst) => vak.append(new Option(tekst, waarde));
    if (plek < 0 && (aangepast || !basis)) optie(lijst, 'nu', basis ? `${basis.naam} (aangepast)` : 'Eigen klank');
    const groep = (naam) => { const g = document.createElement('optgroup'); g.label = naam; lijst.append(g); return g; };
    if (eigenKlanken.length) { const g = groep('Mijn klanken'); eigenKlanken.forEach((k, i) => optie(g, `mijn:${i}`, k.naam)); }
    const g = groep('Klanken');
    for (const [k, v] of Object.entries(M.KLANKEN)) optie(g, k, v.naam);
    lijst.value = plek >= 0 ? `mijn:${plek}` : aangepast || !basis ? 'nu' : s.klank;
    $('herstel').disabled = !aangepast;
    $('wis-eigen').hidden = plek < 0;
  }

  function toonPaneel() {
    const s = nu();
    $('paneel').style.setProperty('--kleur', kleurVan(s));
    $('gekozen').textContent = geluidVan(s).naam;
    druk('tabs', tab, 'aria-selected');
    for (const k of ['klank', 'ruimte', 'effect']) $(`vak-${k}`).hidden = k !== tab;
    $('synth').hidden = !s.syn;
    druk('beweging', s.beweging);
    $('andersom').setAttribute('aria-pressed', Boolean(s.andersom));
    toonVelden();
    toonKlankKeuze();
  }

  let cellen = [];
  let getoondeStap = -1;
  function toonRaster() {
    const s = nu();
    const g = geluidVan(s);
    const rijen = g.soort === 'drum' ? 1 : M.RIJEN;
    const raster = $('raster');
    raster.style.setProperty('--kleur', kleurVan(s));
    raster.innerHTML = Array.from({ length: rijen }, (_, n) => {
      const rij = rijen - 1 - n; // hoge noten bovenaan
      const naam = M.rijNaam(lied, g.soort, rij);
      return `<div class="rij${rijen === 1 ? ' enkel' : ''}"><span>${naam || 'Tik'}</span>${s.stappen.map((bits, stap) => `<button type="button" tabindex="-1" class="cel ${stap < 16 ? 'een' : 'twee'}${stap % 4 ? '' : ' tel'}${s.zacht[stap] ? ' zacht' : ''}" data-rij="${rij}" data-stap="${stap}" aria-pressed="${Boolean(bits & (1 << rij))}" aria-label="${naam || g.naam}, stap ${stap + 1}"></button>`).join('')}</div>`;
    }).join('');
    cellen = Array.from({ length: M.STAPPEN }, (_, stap) => [...raster.querySelectorAll(`[data-stap="${stap}"]`)]);
    raster.querySelector(`.cel[data-stap="${16 * raster.dataset.deel}"]`).tabIndex = 0;
    getoondeStap = -1;
  }

  // Bij een drum tonen de toetsen alle drums van het lied, bij een synth de noten.
  const drumSporen = () => lied.sporen.map((s, i) => (M.isDrum(s) ? i : -1)).filter((i) => i >= 0).slice(0, TOETSEN.length);
  function toonToetsen() {
    const drums = M.isDrum(nu()) ? drumSporen() : null;
    $('toetsen').innerHTML = (drums || TOETSEN).map((_, n) => {
      const s = drums ? lied.sporen[drums[n]] : nu();
      const naam = drums ? geluidVan(s).naam : M.rijNaam(lied, geluidVan(s).soort, n);
      const kleur = s.kleur === 2 ? KLEUREN[0] : kleurVan(s); // lichtgrijs valt niet op op een lichte toets
      return `<button type="button" class="toets${drums ? ' drum' : ''}" data-n="${n}" style="--kleur:${kleur}">${naam}<small>${TOETSEN[n].toUpperCase()}</small></button>`;
    }).join('');
    const laatste = TOETSEN[(drums || TOETSEN).length - 1].toUpperCase();
    $('zelf-uitleg').textContent = `Klik op de toetsen of gebruik A tot ${laatste}.`;
  }

  function toonKeuze() { toonGeluiden(); toonPaneel(); toonRaster(); toonToetsen(); }
  function toonAlles() { toonSpeel(); toonLied(); bouwGeluiden(); toonKeuze(); klaar(); }

  // Na elke verandering: hoorbaar maken en onthouden.
  function klaar() {
    if (speler) speler.stelIn();
    onthoud();
  }

  function kies(i) {
    if (gekozen === i) return;
    laatLos();
    gekozen = i;
    toonKeuze();
  }

  function zetAan(i, aan) {
    stand();
    lied.sporen[i].aan = aan;
    toonGeluiden();
    klaar();
    if (aan) speel(true);
  }

  // ---- bediening bovenaan ----

  $('speel').addEventListener('click', () => speel(!loopt()));
  $('geluiden').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const i = Number(b.dataset.i);
    if (b.className === 'uit') { zetAan(i, false); b.previousElementSibling.focus({ focusVisible: false }); return; }
    kies(i);
    if (!lied.sporen[i].aan) zetAan(i, true);
  });
  for (const k of ['tempo', 'swing']) {
    $(k).addEventListener('pointerdown', stand);
    $(k).addEventListener('input', (e) => { lied[k] = Number(e.target.value); toonLied(); klaar(); });
  }
  $('sfeer').addEventListener('change', (e) => { stand(); lied.sfeer = e.target.value; toonLied(); toonRaster(); toonToetsen(); klaar(); });
  $('toonsoort').addEventListener('change', (e) => { stand(); lied.transp = Number(e.target.value); toonRaster(); toonToetsen(); klaar(); });
  $('genre').innerHTML = knoppen(Object.fromEntries(Object.entries(M.GENRES).map(([k, g]) => [k, g.naam])));
  $('genre').addEventListener('click', (e) => { if (e.target.dataset.k) speelLied(M.genre(e.target.dataset.k)); });
  $('verras').addEventListener('click', () => speelLied(M.verras()));
  // Wisselt van nummer; wat je met de muis opnam, gaat mee.
  function speelLied(nieuw) {
    stand();
    if (modus === 'bewegen') nieuw.sporen.push(...lied.sporen.filter((s) => s.muis).slice(0, M.MEESTE - nieuw.sporen.length));
    gekozen = 0;
    laad(nieuw);
    bewegen.kiesHand();
    speel(true);
  }
  $('opnieuw').addEventListener('click', () => { stand(); if (speler) speel(false); gekozen = 0; laad(M.genre(lied.genre || 'house')); });
  const maakOngedaan = () => { const vorig = verleden.pop(); if (vorig) laad(M.vanTekst(vorig)); };
  $('terug').addEventListener('click', maakOngedaan);

  // ---- geluiden toevoegen, vervangen, kopiëren, verwijderen ----

  let biebDoel = 'toevoegen';
  let biebKeuze = null;
  $('bieb-lijst').innerHTML = Object.entries(B.GROEPEN).map(([groep, naam]) => `<h3>${naam}</h3><div>${Object.entries(M.GELUIDEN).filter(([, g]) => g.groep === groep)
    .map(([id, g]) => `<button type="button" data-id="${id}" aria-pressed="false">${g.naam}</button>`).join('')}</div>`).join('');

  function openBieb(doel) {
    biebDoel = doel;
    kiesUitBieb(null);
    $('bieb-kop').textContent = doel === 'toevoegen' ? 'Geluid toevoegen' : `${geluidVan(nu()).naam} vervangen`;
    $('bieb-ok').textContent = doel === 'toevoegen' ? 'Voeg toe' : 'Vervang';
    $('bibliotheek').showModal();
  }
  function kiesUitBieb(id) {
    biebKeuze = id;
    for (const b of $('bieb-lijst').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === id);
    $('bieb-ok').disabled = !id;
  }
  function gebruikKeuze() {
    if (!biebKeuze) return;
    stand();
    if (biebDoel === 'toevoegen') {
      if (lied.sporen.length >= M.MEESTE) return;
      const s = M.nieuwSpoor(biebKeuze, M.vrijeKleur(lied));
      // Zet nieuwe geluiden niet boven op elkaar.
      s.hoek = (s.hoek + lied.sporen.length * 2.4) % (2 * Math.PI);
      // Speelt dezelfde soort al mee, begin dan met een ander patroon.
      const { soort, groep, patronen } = geluidVan(s);
      s.patroon = lied.sporen.filter((x) => geluidVan(x).groep === groep && geluidVan(x).patronen === patronen).length % patronen.length;
      if (soort === 'bas' || soort === 'akkoord') s.patroon = 0;
      s.stappen = patronen[s.patroon].slice();
      s.aan = true;
      lied.sporen.push(s);
      gekozen = lied.sporen.length - 1;
    } else {
      const oud = nu();
      const s = M.nieuwSpoor(biebKeuze, oud.kleur);
      for (const k of ['aan', 'beweging', 'ronde', 'hoek', 'afstand', 'hoogte', 'andersom']) s[k] = oud[k];
      if (geluidVan(oud).soort === geluidVan(s).soort) { s.stappen = oud.stappen; s.zacht = oud.zacht; }
      lied.sporen[gekozen] = s;
    }
    $('bibliotheek').close();
    toonAlles();
    if (biebDoel === 'toevoegen') speel(true);
  }
  $('voegtoe').addEventListener('click', () => openBieb('toevoegen'));
  $('vervang').addEventListener('click', () => openBieb('vervangen'));
  $('bieb-lijst').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    kiesUitBieb(b.dataset.id);
    zorgVoorGeluid().proef(M.nieuwSpoor(b.dataset.id), 0, 0.4);
  });
  $('bieb-lijst').addEventListener('dblclick', (e) => { if (e.target.closest('button')) gebruikKeuze(); });
  $('bieb-ok').addEventListener('click', gebruikKeuze);
  $('bieb-sluit').addEventListener('click', () => $('bibliotheek').close());
  $('bibliotheek').addEventListener('click', (e) => { if (e.target === $('bibliotheek')) $('bibliotheek').close(); });

  $('kopie').addEventListener('click', () => {
    stand();
    const s = structuredClone(nu());
    s.kleur = M.vrijeKleur(lied);
    s.hoek = (s.hoek + 1) % (2 * Math.PI);
    lied.sporen.push(s);
    gekozen = lied.sporen.length - 1;
    toonAlles();
  });
  $('verwijder').addEventListener('click', () => {
    stand();
    laatLos();
    const { naam } = geluidVan(nu());
    lied.sporen.splice(gekozen, 1);
    if (speler) speler.verwijder(gekozen);
    gekozen = Math.min(gekozen, lied.sporen.length - 1);
    toonAlles();
    meld(`${naam} verwijderd. Met Ongedaan maken krijg je het terug.`);
  });

  // ---- paneel ----

  const tabKnoppen = [...$('tabs').children];
  $('tabs').addEventListener('click', (e) => { if (e.target.dataset.k) { tab = e.target.dataset.k; toonPaneel(); } });
  $('tabs').addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    const b = tabKnoppen.at((tabKnoppen.indexOf(e.target) + d) % tabKnoppen.length);
    b.click(); b.focus();
  });

  function zetKlank(klank, syn) {
    stand();
    nu().klank = klank;
    nu().syn = { ...syn };
    toonPaneel(); klaar();
    if (!(loopt() && nu().aan)) proef(2);
  }
  $('klank').addEventListener('change', (e) => {
    const v = e.target.value;
    if (v.startsWith('mijn:')) zetKlank('eigen', eigenKlanken[Number(v.slice(5))].syn);
    else if (M.KLANKEN[v]) zetKlank(v, M.KLANKEN[v].syn);
  });
  $('herstel').addEventListener('click', () => zetKlank(nu().klank, M.KLANKEN[nu().klank].syn));

  const bewaarEigen = () => { try { localStorage.setItem(EIGEN, JSON.stringify(eigenKlanken)); return true; } catch { return false; } };
  $('eigen').addEventListener('submit', (e) => {
    e.preventDefault();
    const naam = $('eigen-naam').value.trim();
    if (!naam) { $('eigen-naam').focus(); meld('Geef je klank eerst een naam.'); return; }
    const plek = eigenKlanken.findIndex((k) => k.naam === naam);
    const nieuw = { naam, syn: { ...nu().syn } };
    if (plek >= 0) eigenKlanken[plek] = nieuw; else eigenKlanken.push(nieuw);
    const gelukt = bewaarEigen();
    $('eigen-naam').value = '';
    toonKlankKeuze();
    meld(gelukt ? `${naam} staat nu bij Mijn klanken.` : 'Deze browser bewaart niets. Je klank verdwijnt als je de pagina sluit.');
  });
  $('wis-eigen').addEventListener('click', () => {
    const plek = eigenPlek(nu());
    if (plek < 0) return;
    const [weg] = eigenKlanken.splice(plek, 1);
    bewaarEigen();
    toonKlankKeuze();
    meld(`${weg.naam} is gewist uit Mijn klanken.`);
  });

  $('beweging').addEventListener('click', (e) => {
    if (!e.target.dataset.k) return;
    stand();
    const p = waar(gekozen);
    nu().hoek = Math.atan2(p.x, -p.z);
    if (speler) speler.kanalen[gekozen].start = nuTijd();
    nu().beweging = e.target.dataset.k;
    toonPaneel(); klaar();
  });
  $('andersom').addEventListener('click', () => { stand(); vertrekVanHier(gekozen); nu().andersom = nu().andersom ? 0 : 1; toonPaneel(); klaar(); });
  $('ruimte').addEventListener('click', () => { stand(); lied.ruimte = !lied.ruimte; toonLied(); klaar(); });

  // ---- patroon ----

  const verschuif = {
    'naar-links': (l) => [...l.slice(1), l[0]],
    'naar-rechts': (l) => [l.at(-1), ...l.slice(0, -1)],
    herhaal: (l) => [...l.slice(0, 16), ...l.slice(0, 16)],
  };
  const patroonKnop = (id, maak) => $(id).addEventListener('click', () => {
    stand();
    const s = nu();
    // Het patroon en zijn zachte slagen horen samen; een nieuw patroon begint zonder.
    const deel = verschuif[id];
    s.stappen = maak(s);
    s.zacht = deel ? deel(s.zacht) : s.zacht.map(() => 0);
    toonRaster(); klaar();
  });
  patroonKnop('patroon', (s) => {
    const { patronen } = geluidVan(s);
    s.patroon = (s.patroon + 1) % patronen.length;
    return patronen[s.patroon].slice();
  });
  patroonKnop('dobbel', (s) => M.dobbel(s));
  patroonKnop('naar-links', (s) => verschuif['naar-links'](s.stappen));
  patroonKnop('naar-rechts', (s) => verschuif['naar-rechts'](s.stappen));
  patroonKnop('herhaal', (s) => verschuif.herhaal(s.stappen));
  patroonKnop('wis', (s) => s.stappen.map(() => 0));
  $('raster').dataset.deel = 0;
  $('deel').addEventListener('click', (e) => {
    const n = [...$('deel').children].indexOf(e.target);
    if (n < 0) return;
    $('raster').dataset.deel = n;
    [...$('deel').children].forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    toonRaster();
  });

  let verf = null; // tijdens slepen: aan of uit zetten
  function zetCel(cel, aan) {
    const rij = Number(cel.dataset.rij);
    const stap = Number(cel.dataset.stap);
    const { stappen } = nu();
    if (Boolean(stappen[stap] & (1 << rij)) === aan) return;
    stappen[stap] ^= 1 << rij;
    if (!stappen[stap]) maakZacht(stap, false);
    cel.setAttribute('aria-pressed', aan);
    if (aan && !loopt()) proef(rij);
    klaar();
  }
  // Een zachte slag brengt leven in een ritme. Geldt voor alle noten op die stap.
  function maakZacht(stap, zacht) {
    nu().zacht[stap] = zacht ? 1 : 0;
    for (const c of cellen[stap]) c.classList.toggle('zacht', zacht);
  }
  $('raster').addEventListener('contextmenu', (e) => {
    if (!e.target.classList.contains('cel')) return;
    e.preventDefault();
    if (!isAan(e.target)) return;
    stand();
    const stap = Number(e.target.dataset.stap);
    maakZacht(stap, !nu().zacht[stap]);
    klaar();
  });
  const isAan = (cel) => cel.getAttribute('aria-pressed') === 'true';
  $('raster').addEventListener('pointerdown', (e) => {
    if (!e.target.classList.contains('cel') || e.button) return;
    if (e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    stand();
    verf = !isAan(e.target);
    zetCel(e.target, verf);
  });
  $('raster').addEventListener('pointermove', (e) => {
    if (verf === null) return;
    const cel = document.elementFromPoint(e.clientX, e.clientY);
    if (cel && cel.classList.contains('cel')) zetCel(cel, verf);
  });
  for (const soort of ['pointerup', 'pointercancel']) window.addEventListener(soort, () => { verf = null; });
  $('raster').addEventListener('click', (e) => {
    // Alleen toetsenbord en schermlezers: de muis is al afgehandeld.
    if (e.detail === 0 && e.target.classList.contains('cel')) { stand(); zetCel(e.target, !isAan(e.target)); }
  });
  $('raster').addEventListener('keydown', (e) => {
    const stap = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key];
    if (!stap || !e.target.classList.contains('cel')) return;
    e.preventDefault();
    const doel = $('raster').querySelector(`[data-rij="${Number(e.target.dataset.rij) + stap[0]}"][data-stap="${Number(e.target.dataset.stap) + stap[1]}"]`);
    if (!doel || !doel.offsetParent) return;
    e.target.tabIndex = -1;
    doel.tabIndex = 0;
    doel.focus();
  });

  // ---- zelf spelen ----

  const ingedrukt = new Map();
  function proef(rij) {
    const s = zorgVoorGeluid();
    s.noot(gekozen, M.isDrum(nu()) ? 0 : rij, s.ctx.currentTime + 0.01)(s.ctx.currentTime + 0.4);
    golf(gekozen);
  }
  function drukToets(n, bron) {
    if (ingedrukt.has(bron)) return;
    const s = zorgVoorGeluid();
    const drums = M.isDrum(nu());
    const i = drums ? drumSporen()[n] : gekozen;
    const rij = drums ? 0 : n;
    if (i === undefined) return;
    const t = s.ctx.currentTime;
    const el = $('toetsen').children[n];
    el.classList.add('in');
    ingedrukt.set(bron, { los: s.noot(i, rij, t + 0.005), el });
    golf(i);
    if (!opnemen || !s.speelt) return;
    const { stap, nogTeSpelen } = s.dichtsteStap(t);
    const spoor = lied.sporen[i];
    if (!(spoor.stappen[stap] & (1 << rij))) {
      spoor.stappen[stap] |= 1 << rij;
      spoor.zacht[stap] = 0;
      if (nogTeSpelen) s.overslaan.add(`${i}:${rij}:${stap}`); // je hoorde hem al
    }
    spoor.aan = true;
    toonGeluiden(); toonRaster(); klaar();
  }
  function laatLos(bron) {
    for (const [k, v] of ingedrukt) {
      if (bron !== undefined && k !== bron) continue;
      v.los(speler.ctx.currentTime);
      v.el.classList.remove('in');
      ingedrukt.delete(k);
    }
  }
  $('toetsen').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.toets');
    if (b && !e.button) drukToets(Number(b.dataset.n), e.pointerId);
  });
  for (const soort of ['pointerup', 'pointercancel']) window.addEventListener(soort, (e) => laatLos(e.pointerId));
  $('toetsen').addEventListener('click', (e) => {
    const b = e.target.closest('.toets');
    if (b && e.detail === 0) { drukToets(Number(b.dataset.n), 'klik'); setTimeout(() => laatLos('klik'), 300); }
  });
  $('opnemen').addEventListener('click', () => {
    opnemen = !opnemen;
    if (opnemen) stand();
    $('opnemen').setAttribute('aria-pressed', opnemen);
    if (opnemen) { speel(true); meld('Speel op de toetsen. Je noten komen vanzelf in het patroon.'); }
  });

  window.addEventListener('keydown', (e) => {
    // In een tekstveld, keuzelijst of het venster met geluiden doen de sneltoetsen niets.
    if (e.target.matches('input[type=text], select') || $('bibliotheek').open) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); maakOngedaan(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const nummer = Number(e.key) - 1;
    if (modus === 'bewegen' && e.key !== ' ') { bewegen.pakInstrument(nummer); return; }
    if (e.key === ' ') {
      // Wie met Tab navigeert, gebruikt spatie om knoppen in te drukken.
      if (e.target.matches('button:focus-visible, summary:focus-visible')) return;
      e.preventDefault();
      speel(!loopt());
      return;
    }
    const n = TOETSEN.indexOf(e.key.toLowerCase());
    if (n >= 0) { drukToets(n, `t${n}`); return; }
    if (lied.sporen[nummer]) { kies(nummer); zetAan(nummer, !lied.sporen[nummer].aan); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ' && e.target.matches('button, summary') && !e.target.matches(':focus-visible')) e.preventDefault();
    const n = TOETSEN.indexOf(e.key.toLowerCase());
    if (n >= 0) laatLos(`t${n}`);
  });
  window.addEventListener('blur', () => laatLos());

  // ---- kamer ----

  const STRAAL = 0.82; // hoe ver de vormen van het midden kunnen, zodat ze in de cirkel blijven
  const nuTijd = () => (speler ? speler.ctx.currentTime : 0);
  const waar = (i) => (speler ? speler.plaats(i, nuTijd()) : M.plaats(lied.sporen[i], 0));

  // Laat een ronddraaiend geluid vertrekken van waar het nu is, zodat het niet verspringt.
  function vertrekVanHier(i) {
    const s = lied.sporen[i];
    if (['stil', 'draait', 'springt'].includes(s.beweging)) {
      const p = waar(i);
      s.hoek = Math.atan2(p.x, -p.z);
    }
    if (speler) speler.kanalen[i].start = nuTijd();
  }
  function verplaats(i, x, z) {
    const s = lied.sporen[i];
    s.hoek = Math.atan2(x, -z);
    s.afstand = Math.min(1, Math.max(0.25, Math.hypot(x, z)));
    if (speler) speler.kanalen[i].start = nuTijd();
    if (i === gekozen) toonVelden();
    klaar();
  }

  function maakBol(s, naam) {
    const b = document.createElement('button');
    const plek = () => bollen.indexOf(b);
    b.type = 'button';
    b.className = 'bol';
    b.style.setProperty('--kleur', kleurVan(s));
    b.setAttribute('aria-label', `${naam} verplaatsen, gebruik de pijltjestoetsen`);
    b.append(Object.assign(document.createElement('span'), { textContent: naam }));
    $('kamer').append(b);

    let bezig = false;
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      stand(); kies(plek()); zorgVoorGeluid();
      bezig = false;
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (!b.hasPointerCapture(e.pointerId)) return;
      bezig = true;
      speler.kanalen[plek()].vast = true;
      const vak = $('kamer').getBoundingClientRect();
      const r = (vak.width / 2) * STRAAL;
      verplaats(plek(), (e.clientX - vak.left - vak.width / 2) / r, (e.clientY - vak.top - vak.height / 2) / r);
    });
    b.addEventListener('lostpointercapture', () => {
      const k = speler.kanalen[plek()];
      if (!k) return;
      if (bezig) k.start = nuTijd();
      k.vast = false;
    });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) kies(plek()); });
    b.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (!d) return;
      e.preventDefault();
      if (!e.repeat) stand();
      const p = waar(plek());
      verplaats(plek(), p.x + d[0], p.z + d[1]);
    });
    return b;
  }

  const doek = $('golven');
  const pen = doek.getContext('2d');
  let maat = 0;
  new ResizeObserver(() => {
    maat = $('kamer').clientWidth;
    const dpr = Math.min(2, devicePixelRatio);
    doek.width = doek.height = maat * dpr;
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  }).observe($('kamer'));

  const golven = [];
  const stoot = [];
  const staarten = [];
  function golf(i) {
    if (!lied.sporen[i]) return;
    stoot[i] = 1;
    if (!rustig.matches) golven.push({ kleur: kleurVan(lied.sporen[i]), p: waar(i), leeftijd: 0 });
  }

  function tik(i) {
    if (modus === 'bouwen') golf(i);
    else if (i < 0) bewegen.noot();
    else bewegen.tik(i);
  }

  let vorige = 0;
  function teken(ms) {
    requestAnimationFrame(teken);
    const dt = Math.min(0.1, (ms - vorige) / 1000);
    vorige = ms;
    const t = nuTijd() - (speler ? speler.ctx.outputLatency || 0 : 0);
    let stap = -1;
    if (speler) {
      while (speler.tikken.length && speler.tikken[0].tijd <= t) tik(speler.tikken.shift().spoor);
      while (speler.stappen.length > 1 && speler.stappen[1].tijd <= t) speler.stappen.shift();
      if (speler.speelt && speler.stappen.length && speler.stappen[0].tijd <= t) stap = speler.stappen[0].stap;
    }
    if (modus === 'bewegen') { bewegen.teken(dt); return; }
    if (stap !== getoondeStap) {
      cellen[getoondeStap]?.forEach((c) => c.classList.remove('nu'));
      cellen[stap]?.forEach((c) => c.classList.add('nu'));
      getoondeStap = stap;
    }

    const r = (maat / 2) * STRAAL;
    const px = (p) => [maat / 2 + p.x * r, maat / 2 + p.z * r];
    pen.clearRect(0, 0, maat, maat);
    lied.sporen.forEach((s, i) => {
      stoot[i] = (stoot[i] || 0) * Math.exp(-dt * 9);
      const staart = (staarten[i] ||= []);
      if (!s.aan) { staart.length = 0; return; }
      const p = waar(i);
      const [x, y] = px(p);
      bollen[i].style.transform = `translate(${x}px, ${y}px) scale(${(1 + p.y * 0.3 + (rustig.matches ? 0 : stoot[i] * 0.2)).toFixed(3)})`;
      if (rustig.matches) return;
      staart.push([x, y]);
      if (staart.length > 40) staart.shift();
      pen.strokeStyle = kleurVan(s);
      pen.lineCap = 'round';
      for (let n = 1; n < staart.length; n++) {
        if (Math.hypot(staart[n][0] - staart[n - 1][0], staart[n][1] - staart[n - 1][1]) > 40) continue;
        pen.globalAlpha = (n / staart.length) * 0.6;
        pen.lineWidth = 2;
        pen.beginPath(); pen.moveTo(...staart[n - 1]); pen.lineTo(...staart[n]); pen.stroke();
      }
    });
    pen.lineWidth = 1.5;
    for (let n = golven.length - 1; n >= 0; n--) {
      const g = golven[n];
      g.leeftijd += dt * 1.6;
      if (g.leeftijd >= 1) { golven.splice(n, 1); continue; }
      pen.globalAlpha = (1 - g.leeftijd) * 0.8;
      pen.strokeStyle = g.kleur;
      pen.beginPath(); pen.arc(...px(g.p), 10 + g.leeftijd * 34, 0, 7); pen.stroke();
    }
    pen.globalAlpha = 1;
  }

  // ---- delen en bewaren ----

  const kopieer = async (tekst) => {
    try { await navigator.clipboard.writeText(tekst); return true; } catch { return false; }
  };
  $('link').addEventListener('click', async () => {
    const url = `${location.href.split('#')[0]}#lied=${M.naarTekst(lied)}`;
    if (await kopieer(url)) meld('Link gekopieerd. Wie hem opent, hoort jouw nummer.');
    else { location.hash = `lied=${M.naarTekst(lied)}`; meld('Kopieer de link uit de adresbalk.', 6000); }
  });

  let bewaarBestand = (naam, data) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }));
    a.download = naam;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  // Als artifact in Claude mag de pagina niet zelf downloaden; daar loopt het via Claude.
  if (window.claude?.use) {
    window.claude.use('downloads').then((d) => {
      if (!d) return;
      bewaarBestand = (naam, data) => d.save({ filename: naam, data: new Blob([data], { type: 'audio/wav' }) });
      $('bewaar').hidden = false;
    });
  } else {
    $('bewaar').hidden = false;
    $('link').hidden = false;
  }

  $('bewaar').addEventListener('click', async () => {
    if (modus === 'bewegen') { bewegen.zetLagenVast(); toonGeluiden(); onthoud(); }
    if (!lied.sporen.some((s) => s.aan)) { meld('Zet eerst een geluid aan.'); return; }
    $('bewaar').disabled = true;
    meld('Je nummer wordt gemaakt…', 0);
    try {
      const { wav } = await Geluid.exporteer(lied);
      await bewaarBestand('synthbox.wav', wav);
      meld('Je nummer is klaar: synthbox.wav');
    } catch {
      meld('Het bestand is niet bewaard. Probeer het opnieuw.');
    }
    $('bewaar').disabled = false;
  });

  window.addEventListener('hashchange', () => {
    const nieuw = location.hash.startsWith('#lied=') && M.vanTekst(location.hash.slice(6));
    if (nieuw) { stand(); laad(nieuw); }
  });

  // ---- bewegen of bouwen ----

  function zetModus(nieuw) {
    if (nieuw === 'bouwen' && modus === 'bewegen' && loopt()) { bewegen.zetLagenVast(); klaar(); }
    laatLos();
    modus = nieuw;
    document.body.dataset.modus = modus;
    druk('modus', modus);
    bewegen.zet(modus === 'bewegen');
    if (modus === 'bouwen') toonKeuze();
    try { localStorage.setItem(MODUS, modus); } catch { /* mag mislukken */ }
  }
  $('modus').addEventListener('click', (e) => { if (e.target.dataset.k) zetModus(e.target.dataset.k); });

  toonAlles();
  let begin = 'bewegen';
  try { if (localStorage.getItem(MODUS) === 'bouwen') begin = 'bouwen'; } catch { /* dan gewoon bewegen */ }
  zetModus(location.hash.startsWith('#lied=') ? 'bouwen' : begin); // een gedeeld nummer wil je horen zoals het is
  if (matchMedia('(pointer: coarse)').matches) $('veld-kop').textContent = 'Tik één keer en veeg dan met je vinger';
  if (verleden.length) meld('Je vorige nummer vind je terug met Ongedaan.', 6000);
  requestAnimationFrame(teken);
})();
