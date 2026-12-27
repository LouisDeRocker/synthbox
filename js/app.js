// Scherm en bediening.
(function () {
  'use strict';
  const M = window.Muziek;
  const $ = (id) => document.getElementById(id);
  const BEWAARD = 'synthbox-lied';
  const TOETSEN = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];
  const DRUMS = M.GELUIDEN.map((g, i) => (g.soort === 'drum' ? i : -1)).filter((i) => i >= 0);
  const rustig = matchMedia('(prefers-reduced-motion: reduce)');

  // Elk geluid heeft een eigen vorm en kleur, overal op de pagina dezelfde.
  const UITERLIJK = [
    ['#ffd23f', 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22z'],
    ['#ff9a52', 'M2 2h20v20H2z'],
    ['#ffffff', 'M12 1 23 22H1z'],
    ['#ff9cc7', 'M8 1h8v7h7v8h-7v7H8v-7H1V8h7z'],
    ['#7de8c0', 'M1 18a11 11 0 0 1 22 0z'],
    ['#d5c2ff', 'M1 4h22v4H1zm0 6h22v4H1zm0 6h22v4H1z'],
    ['#ff8a80', 'M12 0 24 12 12 24 0 12z'],
    ['#8fdcff', 'm12 0 3 8.5 9 .3-7.1 5.5 2.5 8.7-7.4-5.1L4.6 23l2.5-8.7L0 8.8l9-.3z'],
  ];
  const vorm = (i) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${UITERLIJK[i][1]}"/></svg>`;

  // ---- toestand ----

  let lied = beginLied();
  let gekozen = 0;
  let speler = null;
  let opnemen = false;
  const verleden = [];

  function beginLied() {
    const uitLink = location.hash.startsWith('#lied=') && M.vanTekst(location.hash.slice(6));
    if (uitLink) return uitLink;
    try {
      const oud = localStorage.getItem(BEWAARD);
      if (oud) return M.vanTekst(oud) || M.nieuwLied();
    } catch { /* geen opslag: gewoon leeg beginnen */ }
    return M.nieuwLied();
  }

  let wacht;
  function onthoud() {
    clearTimeout(wacht);
    wacht = setTimeout(() => { try { localStorage.setItem(BEWAARD, M.naarTekst(lied)); } catch { /* mag mislukken */ } }, 300);
  }

  // Vóór elke verandering oproepen, zodat ze ongedaan gemaakt kan worden.
  function stand() {
    const nu = M.naarTekst(lied);
    if (verleden.at(-1) !== nu) verleden.push(nu);
    if (verleden.length > 60) verleden.shift();
    $('terug').disabled = false;
  }

  function laad(nieuw) {
    Object.assign(lied, nieuw);
    if (speler) speler.start.fill(speler.ctx.currentTime);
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
      setInterval(plan, 25);
      document.addEventListener('visibilitychange', plan);
    }
    if (speler.ctx.state !== 'running') speler.ctx.resume();
    return speler;
  }

  // In een verborgen tabblad lopen timers traag; plan dan verder vooruit.
  const plan = () => speler.plan(document.hidden ? 1.6 : 0.1);

  function speel(aan) {
    const s = zorgVoorGeluid();
    if (aan === s.speelt) return;
    if (aan) { s.begin(); plan(); } else s.stop();
    toonSpeel();
  }

  // ---- opbouw van de pagina ----

  $('geluiden').innerHTML = M.GELUIDEN.map((g, i) => `<div class="geluid" style="--kleur:${UITERLIJK[i][0]}">
    <button type="button" class="kies" data-i="${i}">${vorm(i)}<span>${g.naam}</span></button>
    <button type="button" class="uit" data-i="${i}" aria-label="${g.naam} uitzetten">Uit</button></div>`).join('');

  const keuzes = (id, lijst) => {
    $(id).innerHTML = Object.entries(lijst).map(([k, v]) => `<button type="button" data-k="${k}">${v.naam || v}</button>`).join('');
  };
  keuzes('sfeer', M.SFEREN);
  keuzes('klank', M.KLANKEN);
  keuzes('beweging', M.BEWEGINGEN);

  const procent = (v) => `${Math.round(v * 100)}%`;
  const SCHUIVEN = [
    ['ronde', 'Duur van een rondje', 2, 16, 0.5, (v) => `${String(v).replace('.', ',')} s`],
    ['volume', 'Volume', 0, 1, 0.01, procent],
    ['helder', 'Helderheid', 0, 1, 0.01, procent],
    ['galm', 'Galm', 0, 1, 0.01, procent],
    ['echo', 'Echo', 0, 1, 0.01, procent],
  ];
  $('schuiven').innerHTML = SCHUIVEN.map(([k, naam, min, max, stap]) => `<label class="schuif" for="s-${k}"><span>${naam}</span><output id="u-${k}"></output>
    <input id="s-${k}" type="range" min="${min}" max="${max}" step="${stap}"></label>`).join('');

  const bollen = M.GELUIDEN.map((g, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bol';
    b.style.setProperty('--kleur', UITERLIJK[i][0]);
    b.setAttribute('aria-label', `${g.naam} verplaatsen, gebruik de pijltjestoetsen`);
    b.innerHTML = vorm(i);
    $('kamer').append(b);
    return b;
  });

  // ---- tonen ----

  const druk = (id, sleutel) => {
    for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.k === sleutel);
  };

  function toonSpeel() {
    const aan = Boolean(speler && speler.speelt);
    $('speel').querySelector('span').textContent = aan ? 'Stop' : 'Speel';
    $('speel').querySelector('path').setAttribute('d', aan ? 'M5 5h14v14H5z' : 'M6 3v18l15-9z');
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

  function toonPaneel() {
    const s = lied.sporen[gekozen];
    const g = M.GELUIDEN[gekozen];
    $('paneel').style.setProperty('--kleur', UITERLIJK[gekozen][0]);
    $('gekozen').textContent = g.naam;
    $('klank-vak').hidden = g.soort === 'drum';
    druk('klank', s.klank);
    druk('beweging', s.beweging);
    for (const [k, , , , , tekst] of SCHUIVEN) {
      $(`s-${k}`).value = s[k];
      $(`u-${k}`).textContent = tekst(s[k]);
    }
    $('s-ronde').disabled = s.beweging === 'stil';
  }

  let cellen = [];
  function toonRaster() {
    const g = M.GELUIDEN[gekozen];
    const s = lied.sporen[gekozen];
    const rijen = g.soort === 'drum' ? 1 : M.RIJEN;
    const raster = $('raster');
    raster.style.setProperty('--kleur', UITERLIJK[gekozen][0]);
    raster.innerHTML = Array.from({ length: rijen }, (_, n) => {
      const rij = rijen - 1 - n; // hoge noten bovenaan
      const naam = M.rijNaam(lied.sfeer, g.soort, rij);
      return `<div class="rij${rijen === 1 ? ' enkel' : ''}"><span>${naam || 'Tik'}</span>${s.stappen.map((bits, stap) => `<button type="button" tabindex="-1" class="cel ${stap < 16 ? 'een' : 'twee'}${stap % 4 ? '' : ' tel'}" data-rij="${rij}" data-stap="${stap}" aria-pressed="${Boolean(bits & (1 << rij))}" aria-label="${naam || g.naam}, stap ${stap + 1}"></button>`).join('')}</div>`;
    }).join('');
    cellen = Array.from({ length: M.STAPPEN }, (_, stap) => [...raster.querySelectorAll(`[data-stap="${stap}"]`)]);
    raster.querySelector(`.cel[data-stap="${16 * raster.dataset.deel}"]`).tabIndex = 0;
    getoondeStap = -1;
  }

  function toonToetsen() {
    const drums = M.GELUIDEN[gekozen].soort === 'drum';
    $('toetsen').innerHTML = (drums ? DRUMS : TOETSEN).map((_, n) => {
      const i = drums ? DRUMS[n] : gekozen;
      const naam = drums ? M.GELUIDEN[i].naam : M.rijNaam(lied.sfeer, M.GELUIDEN[i].soort, n);
      return `<button type="button" class="toets" data-n="${n}" style="--kleur:${i === 2 ? '#ffd23f' : UITERLIJK[i][0]}">${naam}<small>${TOETSEN[n].toUpperCase()}</small></button>`;
    }).join('');
    $('zelf-uitleg').textContent = drums ? 'Klik op de vlakken of gebruik A tot F.' : 'Klik op de toetsen of gebruik A tot K.';
  }

  function toonAlles() {
    $('tempo').value = lied.tempo;
    $('tempo-uit').textContent = lied.tempo;
    druk('sfeer', lied.sfeer);
    $('ruimte').setAttribute('aria-pressed', lied.ruimte);
    $('terug').disabled = !verleden.length;
    toonSpeel(); toonGeluiden(); toonPaneel(); toonRaster(); toonToetsen();
    klaar();
  }

  // Na elke verandering: hoorbaar maken en onthouden.
  function klaar() {
    if (speler) speler.stelIn();
    onthoud();
  }

  function kies(i) {
    if (gekozen === i) return;
    laatLos();
    gekozen = i;
    toonGeluiden(); toonPaneel(); toonRaster(); toonToetsen();
  }

  function zetAan(i, aan) {
    stand();
    lied.sporen[i].aan = aan;
    toonGeluiden();
    klaar();
    if (aan) speel(true);
  }

  // ---- bediening ----

  $('speel').addEventListener('click', () => speel(!(speler && speler.speelt)));
  $('geluiden').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const i = Number(b.dataset.i);
    if (b.className === 'uit') { zetAan(i, false); b.previousElementSibling.focus({ focusVisible: false }); return; }
    kies(i);
    if (!lied.sporen[i].aan) zetAan(i, true);
  });

  $('tempo').addEventListener('pointerdown', stand);
  $('tempo').addEventListener('input', (e) => {
    lied.tempo = Number(e.target.value);
    $('tempo-uit').textContent = lied.tempo;
    klaar();
  });
  $('sfeer').addEventListener('click', (e) => {
    if (!e.target.dataset.k) return;
    stand();
    lied.sfeer = e.target.dataset.k;
    druk('sfeer', lied.sfeer);
    toonRaster(); toonToetsen(); klaar();
  });
  $('verras').addEventListener('click', () => { stand(); laad(M.verras()); speel(true); });
  $('opnieuw').addEventListener('click', () => { stand(); if (speler) speel(false); laad(M.nieuwLied()); });
  const maakOngedaan = () => { const vorig = verleden.pop(); if (vorig) laad(M.vanTekst(vorig)); };
  $('terug').addEventListener('click', maakOngedaan);

  $('klank').addEventListener('click', (e) => {
    if (!e.target.dataset.k) return;
    stand();
    lied.sporen[gekozen].klank = e.target.dataset.k;
    toonPaneel(); klaar();
    if (!(speler && speler.speelt && lied.sporen[gekozen].aan)) proef(2);
  });
  $('beweging').addEventListener('click', (e) => {
    if (!e.target.dataset.k) return;
    stand();
    zetVast(gekozen);
    lied.sporen[gekozen].beweging = e.target.dataset.k;
    toonPaneel(); klaar();
  });
  $('schuiven').addEventListener('pointerdown', stand);
  $('schuiven').addEventListener('input', (e) => {
    const k = e.target.id.slice(2);
    if (k === 'ronde') zetVast(gekozen);
    lied.sporen[gekozen][k] = Number(e.target.value);
    $(`u-${k}`).textContent = SCHUIVEN.find((r) => r[0] === k)[5](lied.sporen[gekozen][k]);
    klaar();
  });

  $('ruimte').addEventListener('click', () => {
    stand();
    lied.ruimte = !lied.ruimte;
    $('ruimte').setAttribute('aria-pressed', lied.ruimte);
    klaar();
  });

  $('patroon').addEventListener('click', () => {
    stand();
    const s = lied.sporen[gekozen];
    const { patronen } = M.GELUIDEN[gekozen];
    s.patroon = (s.patroon + 1) % patronen.length;
    s.stappen = patronen[s.patroon].slice();
    toonRaster(); klaar();
  });
  $('wis').addEventListener('click', () => { stand(); lied.sporen[gekozen].stappen.fill(0); toonRaster(); klaar(); });
  $('raster').dataset.deel = 0;
  $('deel').addEventListener('click', (e) => {
    const n = [...$('deel').children].indexOf(e.target);
    if (n < 0) return;
    $('raster').dataset.deel = n;
    [...$('deel').children].forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    toonRaster();
  });

  // ---- raster: klikken, slepen en pijltjes ----

  let verf = null; // tijdens slepen: aan of uit zetten
  function zetCel(cel, aan) {
    const rij = Number(cel.dataset.rij);
    const stap = Number(cel.dataset.stap);
    const { stappen } = lied.sporen[gekozen];
    if (Boolean(stappen[stap] & (1 << rij)) === aan) return;
    stappen[stap] ^= 1 << rij;
    cel.setAttribute('aria-pressed', aan);
    if (aan && !(speler && speler.speelt)) proef(rij);
    klaar();
  }
  const isAan = (cel) => cel.getAttribute('aria-pressed') === 'true';
  $('raster').addEventListener('pointerdown', (e) => {
    if (!e.target.classList.contains('cel') || e.button) return;
    e.target.releasePointerCapture?.(e.pointerId);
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
    s.noot(gekozen, rij, s.ctx.currentTime + 0.01)(s.ctx.currentTime + 0.3);
    golf(gekozen);
  }
  function drukToets(n, bron) {
    if (ingedrukt.has(bron)) return;
    const s = zorgVoorGeluid();
    const drums = M.GELUIDEN[gekozen].soort === 'drum';
    const i = drums ? DRUMS[n] : gekozen;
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
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); maakOngedaan(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === ' ') {
      // Wie met Tab navigeert, gebruikt spatie om knoppen in te drukken.
      if (e.target.matches('button:focus-visible')) return;
      e.preventDefault();
      speel(!(speler && speler.speelt));
      return;
    }
    const n = TOETSEN.indexOf(e.key.toLowerCase());
    if (n >= 0) { drukToets(n, `t${n}`); return; }
    const i = Number(e.key) - 1;
    if (M.GELUIDEN[i]) { kies(i); zetAan(i, !lied.sporen[i].aan); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ' && !e.target.matches('button:focus-visible')) e.preventDefault();
    const n = TOETSEN.indexOf(e.key.toLowerCase());
    if (n >= 0) laatLos(`t${n}`);
  });
  window.addEventListener('blur', () => laatLos());

  // ---- kamer ----

  const STRAAL = 0.82; // hoe ver de vormen van het midden kunnen, zodat ze in de cirkel blijven
  const nuTijd = () => (speler ? speler.ctx.currentTime : 0);
  const waar = (i) => (speler ? speler.plaats(i, nuTijd()) : M.plaats(lied.sporen[i], 0));

  // Laat een beweging vertrekken van waar het geluid nu is.
  function zetVast(i) {
    const s = lied.sporen[i];
    if (s.beweging !== 'zweeft') {
      const p = waar(i);
      s.hoek = Math.atan2(p.x, -p.z);
    }
    if (speler) speler.start[i] = nuTijd();
  }
  function verplaats(i, x, z) {
    const s = lied.sporen[i];
    s.hoek = Math.atan2(x, -z);
    s.afstand = Math.min(1, Math.max(0.25, Math.hypot(x, z)));
    if (speler) speler.start[i] = nuTijd();
    klaar();
  }

  bollen.forEach((b, i) => {
    const sleep = (e) => {
      const vak = $('kamer').getBoundingClientRect();
      const r = (vak.width / 2) * STRAAL;
      verplaats(i, (e.clientX - vak.left - vak.width / 2) / r, (e.clientY - vak.top - vak.height / 2) / r);
    };
    let bezig = false;
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      stand(); kies(i); zorgVoorGeluid();
      bezig = false;
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (!b.hasPointerCapture(e.pointerId)) return;
      bezig = true;
      speler.vast[i] = true;
      sleep(e);
    });
    b.addEventListener('lostpointercapture', () => {
      if (bezig) speler.start[i] = nuTijd();
      speler.vast[i] = false;
    });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) kies(i); });
    b.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (!d) return;
      e.preventDefault();
      if (!e.repeat) stand();
      const p = waar(i);
      verplaats(i, p.x + d[0], p.z + d[1]);
    });
  });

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
  const stoot = M.GELUIDEN.map(() => 0);
  const sporen = M.GELUIDEN.map(() => []);
  function golf(i) {
    stoot[i] = 1;
    if (!rustig.matches) golven.push({ i, p: waar(i), leeftijd: 0 });
  }

  let getoondeStap = -1;
  let vorige = 0;
  function teken(ms) {
    requestAnimationFrame(teken);
    const dt = Math.min(0.1, (ms - vorige) / 1000);
    vorige = ms;
    const t = nuTijd() - (speler ? speler.ctx.outputLatency || 0 : 0);
    let stap = -1;
    if (speler) {
      while (speler.tikken.length && speler.tikken[0].tijd <= t) golf(speler.tikken.shift().spoor);
      while (speler.stappen.length > 1 && speler.stappen[1].tijd <= t) speler.stappen.shift();
      if (speler.speelt && speler.stappen.length && speler.stappen[0].tijd <= t) stap = speler.stappen[0].stap;
    }
    if (stap !== getoondeStap) {
      cellen[getoondeStap]?.forEach((c) => c.classList.remove('nu'));
      cellen[stap]?.forEach((c) => c.classList.add('nu'));
      getoondeStap = stap;
    }

    const r = (maat / 2) * STRAAL;
    const px = (p) => [maat / 2 + p.x * r, maat / 2 + p.z * r];
    pen.clearRect(0, 0, maat, maat);
    lied.sporen.forEach((s, i) => {
      stoot[i] *= Math.exp(-dt * 9);
      if (!s.aan) { sporen[i].length = 0; return; }
      const p = waar(i);
      const [x, y] = px(p);
      bollen[i].style.transform = `translate(${x}px, ${y}px) scale(${(1 + p.y * 0.6 + (rustig.matches ? 0 : stoot[i] * 0.35)).toFixed(3)})`;
      if (rustig.matches) return;
      const spoor = sporen[i];
      spoor.push([x, y]);
      if (spoor.length > 40) spoor.shift();
      pen.strokeStyle = UITERLIJK[i][0];
      pen.lineCap = 'round';
      for (let n = 1; n < spoor.length; n++) {
        if (Math.hypot(spoor[n][0] - spoor[n - 1][0], spoor[n][1] - spoor[n - 1][1]) > 40) continue;
        pen.globalAlpha = (n / spoor.length) * 0.5;
        pen.lineWidth = (n / spoor.length) * 9;
        pen.beginPath(); pen.moveTo(...spoor[n - 1]); pen.lineTo(...spoor[n]); pen.stroke();
      }
    });
    pen.lineWidth = 3;
    for (let n = golven.length - 1; n >= 0; n--) {
      const g = golven[n];
      g.leeftijd += dt * 1.6;
      if (g.leeftijd >= 1) { golven.splice(n, 1); continue; }
      pen.globalAlpha = (1 - g.leeftijd) * 0.8;
      pen.strokeStyle = UITERLIJK[g.i][0];
      pen.beginPath(); pen.arc(...px(g.p), 18 + g.leeftijd * 46, 0, 7); pen.stroke();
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

  toonAlles();
  requestAnimationFrame(teken);
})();
