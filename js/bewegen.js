// Spelen door te bewegen. De plaats van de muis bepaalt de noot en de plek rond je hoofd,
// de snelheid bepaalt hoe druk en luid het wordt, en hoeveel van de band meespeelt.
(function (root) {
  'use strict';
  const M = root.Muziek;
  const B = root.Bibliotheek;

  const INSTRUMENTEN = ['toetsen', 'vibrafoon', 'lead', 'acid', 'trompet', 'fluit', 'harp', 'theremin'];

  // Vanaf hoeveel energie een geluid meespeelt: eerst akkoorden en bas, dan de drums, dan de versiering.
  function drempel(s) {
    if (s.muis) return -1; // wat je zelf opnam, blijft altijd spelen
    const g = M.GELUIDEN[s.geluid];
    if (g.soort === 'melodie') return Infinity; // de melodie ben jij
    if (g.soort === 'akkoord') return 0.04;
    if (g.soort === 'bas') return 0.14;
    if (g.patronen === B.PATRONEN.kick) return 0.26;
    if (g.patronen === B.PATRONEN.hat) return 0.38;
    if (g.patronen === B.PATRONEN.tegen) return 0.5;
    if (s.geluid === 'vinyl') return 0.02;
    if (g.groep === 'percussie') return 0.6;
    return g.soort === 'bel' ? 0.7 : 0.8;
  }

  function maak({ lied, speler, speel, loopt, meld, stand, klaar, ververs, kleurVan, rustig }) {
    const $ = (id) => document.getElementById(id);
    const doek = $('veld-doek');
    const pen = doek.getContext('2d');

    let actief = false;
    let instrument = 0;
    let onthoud = false;
    let breed = 1;
    let hoog = 1;
    let muis = null; // laatste plek in het veld, in pixels
    let afgelegd = 0; // sinds het vorige beeld, in veldbreedtes
    let snelheid = 0; // veldbreedtes per seconde
    let energie = 0;
    let laatsteRij = -1;
    let geluid = null; // het instrument in je hand
    const staart = [];
    const vonken = [];
    const stoot = [];

    // ---- geluid ----

    function pakInstrument(n) {
      instrument = n;
      geluid = { ...M.nieuwSpoor(INSTRUMENTEN[n], (n + 4) % 12), volume: 0.62, galm: 0.35, echo: 0.3 };
      if (speler()) speler().pakMuis(geluid);
      [...$('instrumenten').children].forEach((b, i) => b.setAttribute('aria-pressed', i === n));
      $('veld').style.setProperty('--kleur', kleurVan(geluid));
    }

    const rijBij = (y) => Math.max(0, Math.min(M.RIJEN - 1, Math.floor((1 - y / hoog) * M.RIJEN)));

    // Plaats van de muis rond je hoofd, nooit helemaal in het midden.
    function plek() {
      const x = (muis.x / breed) * 2 - 1;
      const z = (muis.y / hoog) * 2 - 1;
      const d = Math.hypot(x, z);
      const f = d < 0.25 ? 0.25 / Math.max(d, 0.001) : 1;
      return { x: x * f, y: 0, z: z * f };
    }

    // Wordt voor elke stap geroepen: bewegen geeft noten, altijd op de maat en in de toonsoort.
    function opStap(stap, t, duur) {
      if (!muis || snelheid < 0.04) { laatsteRij = -1; return; }
      const rij = rijBij(muis.y);
      const om = snelheid > 0.9 ? 1 : snelheid > 0.3 ? 2 : 4;
      if (rij === laatsteRij && stap % om) return;
      laatsteRij = rij;
      const kracht = Math.min(1, snelheid / 1.4);
      speler().muisNoot(rij, t, 0.55 + kracht * 0.6, 0.45 + kracht * 0.5, duur * Math.max(2, om));
      if (onthoud) schrijf(stap, rij);
    }

    function schrijf(stap, rij) {
      const id = INSTRUMENTEN[instrument];
      let s = lied.sporen.find((x) => x.muis && x.geluid === id);
      if (!s) {
        if (lied.sporen.length >= M.MEESTE) {
          zetOnthoud(false);
          meld(`Er is geen plaats meer: een nummer heeft hoogstens ${M.MEESTE} geluiden.`);
          return;
        }
        s = { ...geluid, kleur: M.vrijeKleur(lied), muis: 1, aan: true, beweging: 'dwaalt', stappen: Array(M.STAPPEN).fill(0), zacht: Array(M.STAPPEN).fill(0) };
        s.syn = { ...geluid.syn };
        lied.sporen.push(s);
        ververs();
      }
      s.zacht[stap] = 0;
      s.stappen[stap] = 1 << rij; // opnieuw spelen vervangt wat er stond
      klaar();
    }

    const magSpelen = (i) => energie > drempel(lied.sporen[i]);

    // Wat je nu hoort (of alles, als er niets speelt) aanzetten, om er in Bouwen mee verder te gaan.
    function zetLagenVast() {
      if (lied.sporen.some((s) => s.aan && !s.muis)) return;
      const band = lied.sporen.filter((s) => drempel(s) < Infinity);
      const hoorbaar = band.filter((s) => !s.muis && energie > drempel(s));
      for (const s of hoorbaar.length ? hoorbaar : band) s.aan = true;
    }

    // ---- bediening ----

    function zetOnthoud(aan) {
      onthoud = aan;
      $('onthoud').setAttribute('aria-pressed', aan);
    }

    $('instrumenten').innerHTML = INSTRUMENTEN.map((id, i) => `<button type="button" data-n="${i}">${M.GELUIDEN[id].naam}</button>`).join('');
    $('instrumenten').addEventListener('click', (e) => { if (e.target.dataset.n) pakInstrument(Number(e.target.dataset.n)); });
    $('onthoud').addEventListener('click', () => {
      if (!onthoud) stand();
      zetOnthoud(!onthoud);
      if (onthoud) { start(); meld('Beweeg maar: wat je speelt, blijft herhalen.'); }
    });
    $('wis-opname').addEventListener('click', () => {
      if (!lied.sporen.some((s) => s.muis)) { meld('Je hebt nog niets opgenomen.'); return; }
      stand();
      for (let i = lied.sporen.length - 1; i >= 0; i--) {
        if (!lied.sporen[i].muis || lied.sporen.length === 1) continue;
        lied.sporen.splice(i, 1);
        if (speler()) speler().verwijder(i);
      }
      ververs();
    });

    function start() {
      if (loopt()) return;
      energie = 0.2; // meteen akkoorden en bas, zodat je niet in stilte begint
      speel(true);
    }

    function volg(e) {
      const vak = doek.getBoundingClientRect();
      const nieuw = { x: Math.max(0, Math.min(breed, e.clientX - vak.left)), y: Math.max(0, Math.min(hoog, e.clientY - vak.top)) };
      if (muis) afgelegd += Math.hypot(nieuw.x - muis.x, nieuw.y - muis.y) / Math.max(breed, 500);
      muis = nieuw;
      if (speler()) speler().muisPlek = plek();
    }
    doek.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      if (e.pointerType !== 'mouse') { muis = null; doek.setPointerCapture(e.pointerId); }
      volg(e);
      if (!loopt()) { start(); return; }
      if (e.pointerType === 'mouse') {
        pakInstrument((instrument + 1) % INSTRUMENTEN.length);
        meld(M.GELUIDEN[INSTRUMENTEN[instrument]].naam, 1200);
      }
    });
    doek.addEventListener('pointermove', volg);
    doek.addEventListener('pointerleave', () => { muis = null; });

    new ResizeObserver(() => {
      breed = doek.clientWidth || 1;
      hoog = doek.clientHeight || 1;
      const dpr = Math.min(2, devicePixelRatio);
      doek.width = breed * dpr;
      doek.height = hoog * dpr;
      pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    }).observe(doek);

    // ---- tekenen ----

    const cirkel = (x, y, r) => { pen.beginPath(); pen.arc(x, y, r, 0, 7); };

    function hoofd(x, y, r) {
      pen.strokeStyle = '#abb2bb';
      pen.fillStyle = '#2d3136';
      pen.lineWidth = 1.5;
      pen.beginPath(); pen.moveTo(x - r * 0.3, y - r * 0.9); pen.lineTo(x, y - r * 1.35); pen.lineTo(x + r * 0.3, y - r * 0.9); pen.stroke();
      for (const kant of [-1, 1]) { pen.beginPath(); pen.ellipse(x + kant * r * 0.86, y, r * 0.18, r * 0.32, 0, 0, 7); pen.stroke(); }
      pen.beginPath(); pen.ellipse(x, y, r * 0.82, r, 0, 0, 7); pen.fill(); pen.stroke();
    }

    function teken(dt) {
      const nieuw = afgelegd / Math.max(dt, 0.001);
      afgelegd = 0;
      snelheid += (nieuw - snelheid) * (1 - Math.exp(-dt * 7));
      const speelt = loopt();
      const doel = speelt ? Math.min(1, snelheid / 0.8) : 0;
      energie += (doel - energie) * (1 - Math.exp(-dt / (doel > energie ? 3 : 4)));

      const kleur = kleurVan(geluid);
      const actieveRij = muis && speelt ? rijBij(muis.y) : -1;
      const band = hoog / M.RIJEN;
      pen.globalAlpha = 1;
      for (let n = 0; n < M.RIJEN; n++) {
        const y = (M.RIJEN - 1 - n) * band;
        pen.fillStyle = n % 2 ? '#202327' : '#1c1e22';
        pen.fillRect(0, y, breed, band + 1);
        if (n === actieveRij) { pen.globalAlpha = 0.08 + Math.min(0.12, snelheid * 0.1); pen.fillStyle = kleur; pen.fillRect(0, y, breed, band + 1); pen.globalAlpha = 1; }
        pen.fillStyle = n === actieveRij ? '#eceef0' : '#8f97a1';
        pen.font = '500 14px Archivo, sans-serif';
        pen.textAlign = 'left';
        pen.textBaseline = 'middle';
        pen.fillText(M.rijNaam(lied, 'melodie', n), 16, y + band / 2);
      }

      const cx = breed / 2;
      const cy = hoog / 2;
      const straal = Math.min(breed, hoog) * 0.4;
      pen.strokeStyle = '#34383f';
      pen.lineWidth = 1;
      for (const deel of [0.33, 0.66, 1]) { cirkel(cx, cy, straal * deel); pen.stroke(); }
      // De band rond je hoofd: bleek zolang ze wachten, vol zodra ze meespelen.
      lied.sporen.forEach((s, i) => {
        stoot[i] = (stoot[i] || 0) * Math.exp(-dt * 9);
        if (drempel(s) === Infinity) return;
        const p = speler() ? speler().plaats(i, speler().ctx.currentTime) : M.plaats(s, 0);
        const mee = speelt && magSpelen(i);
const x = cx + p.x * straal;
        const y = cy + p.z * straal;
        pen.globalAlpha = mee ? 1 : 0.35;
        pen.fillStyle = pen.strokeStyle = kleurVan(s);
        cirkel(x, y, 7 + (rustig.matches ? 0 : stoot[i] * 5));
        if (mee) pen.fill(); else pen.stroke();
        pen.fillStyle = '#eceef0';
        pen.font = '500 13px Archivo, sans-serif';
        pen.textAlign = 'center';
        pen.fillText(M.GELUIDEN[s.geluid].naam, x, y + 22);
        pen.globalAlpha = 1;
      });
      hoofd(cx, cy, Math.min(breed, hoog) * 0.05);

      for (let n = vonken.length - 1; n >= 0; n--) {
        const v = vonken[n];
        v.leeftijd += dt * 1.3;
        if (v.leeftijd >= 1) { vonken.splice(n, 1); continue; }
        pen.globalAlpha = 1 - v.leeftijd;
        pen.strokeStyle = v.kleur;
        pen.lineWidth = 1.5;
        pen.beginPath(); pen.arc(v.x, v.y, 12 + v.leeftijd * 60 * v.kracht, 0, 7); pen.stroke();
      }

      if (muis) {
        staart.push([muis.x, muis.y]);
        if (staart.length > (rustig.matches ? 1 : 36)) staart.shift();
      } else staart.shift();
      pen.strokeStyle = kleur;
      pen.lineCap = 'round';
      for (let n = 1; n < staart.length; n++) {
        const deel = n / staart.length;
        pen.globalAlpha = deel * 0.8;
        pen.lineWidth = 1.5 + deel * Math.min(1.5, snelheid) * 5;
        pen.beginPath(); pen.moveTo(...staart[n - 1]); pen.lineTo(...staart[n]); pen.stroke();
      }
      pen.globalAlpha = 1;
      if (muis) {
        pen.fillStyle = kleur;
        cirkel(muis.x, muis.y, 6); pen.fill();
        pen.lineWidth = 1.5;
        cirkel(muis.x, muis.y, 14 + Math.min(1.5, snelheid) * 8); pen.stroke();
      }

      $('veld-uitleg').hidden = speelt;
    }

    pakInstrument(Math.max(0, INSTRUMENTEN.indexOf(M.GENRES[lied.genre]?.hand)));

    return {
      teken,
      // Het instrument dat bij het genre past.
      kiesHand() { pakInstrument(Math.max(0, INSTRUMENTEN.indexOf(M.GENRES[lied.genre]?.hand))); },
      pakInstrument: (n) => { if (INSTRUMENTEN[n]) pakInstrument(n); },
      zetLagenVast,
      tik(i) { stoot[i] = 1; },
      noot() {
        if (muis && !rustig.matches) vonken.push({ x: muis.x, y: muis.y, kleur: kleurVan(geluid), kracht: 0.6 + Math.min(1, snelheid), leeftijd: 0 });
      },
      // Koppelt het veld aan de speler, of maakt het weer los.
      zet(aan) {
        actief = aan;
        if (!aan) zetOnthoud(false);
        this.koppel();
      },
      koppel() {
        const s = speler();
        if (!s) return;
        s.magSpelen = actief ? magSpelen : null;
        s.opStap = actief ? opStap : null;
        if (actief) s.pakMuis(geluid); else s.laatMuisLos();
      },
    };
  }

  root.Bewegen = { maak, drempel };
})(globalThis);
