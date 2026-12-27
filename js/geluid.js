// Alles wat klinkt: drums, synths, 8D-ruimte, afspelen en exporteren. Alleen de Web Audio API.
(function (root) {
  'use strict';
  const M = root.Muziek;
  const KAMER = 3; // straal van de kamer in "meter" voor de 3D-berekening
  const BEWEEG = 0.05; // om de 50 ms een nieuwe plaats
  const WOBBELS = [8, 4, 3, 2, 1]; // duur van één wobbel in stappen

  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const hoogstens = (f) => Math.min(18000, Math.max(20, f));

  function ruisBuffer(ctx) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function galmBuffer(ctx) {
    const n = Math.floor(ctx.sampleRate * 2.4);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    const wacht = Math.floor(ctx.sampleRate * 0.018);
    for (let k = 0; k < 2; k++) {
      const d = b.getChannelData(k);
      let vorig = 0;
      // Hoe later in de galm, hoe donkerder: zo klinkt een echte zaal, en niet als blik.
      for (let i = wacht; i < n; i++) {
        const deel = (i - wacht) / (n - wacht);
        vorig += (0.55 - 0.47 * deel ** 0.5) * (Math.random() * 2 - 1 - vorig);
        d[i] = vorig * (1 - deel) ** 3.2;
      }
    }
    return b;
  }

  // Een oude plaat: zachte ruis met af en toe een tik.
  function kraakBuffer(ctx) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = b.getChannelData(0);
    let tik = 0;
    for (let i = 0; i < d.length; i++) {
      if (Math.random() < 14 / ctx.sampleRate) tik = (Math.random() * 2 - 1) * (0.2 + Math.random() ** 4 * 0.8);
      d[i] = tik + (Math.random() * 2 - 1) * 0.012;
      tik *= 0.86;
    }
    return b;
  }

  const boog = (sterk, top) => Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * sterk) * top);

  class Speler {
    constructor(ctx, lied) {
      this.ctx = ctx;
      this.lied = lied;
      this.speelt = false;
      this.stap = 0;
      this.volgende = 0;
      this.bewogenTot = 0;
      this.kanalen = [];
      this.tikken = []; // geplande tikken voor het scherm: { spoor, tijd }
      this.stappen = []; // geplande stappen: { stap, tijd }
      this.overslaan = new Set();
      this.magSpelen = null; // (spoor) => bool, als iets anders dan de aan-knop beslist
      this.opStap = null; // (stap, tijd, stapDuur), geroepen bij elke geplande stap
      this.muis = null; // kanaal van het instrument dat je met de muis bespeelt
      this.muisPlek = { x: 0, y: 0, z: -0.5 };
      this.bouw();
      this.stelIn(true);
    }

    bouw() {
      const c = this.ctx;
      this.ruis = ruisBuffer(c);
      this.kraak = kraakBuffer(c);
      this.uit = c.createGain();
      this.uit.gain.value = 0.55;
      const rem = c.createDynamicsCompressor();
      rem.threshold.value = -10; rem.ratio.value = 8; rem.attack.value = 0.003; rem.release.value = 0.15;
      // Vangt de laatste pieken zacht op, zodat luide mixen niet kraken.
      const zacht = c.createWaveShaper();
      zacht.curve = boog(1.5, 0.95);
      // Wat lucht bovenin, en onhoorbaar gerommel onderaan weg.
      const lucht = c.createBiquadFilter();
      lucht.type = 'highshelf'; lucht.frequency.value = 4500; lucht.gain.value = 4;
      const onder = c.createBiquadFilter();
      onder.type = 'highpass'; onder.frequency.value = 28;
      this.uit.connect(onder).connect(lucht).connect(rem).connect(zacht).connect(c.destination);

      this.galm = c.createConvolver();
      this.galm.buffer = galmBuffer(c);
      this.galm.connect(this.uit);

      this.echo = c.createDelay(2);
      const terug = c.createGain();
      terug.gain.value = 0.42;
      const demp = c.createBiquadFilter();
      demp.type = 'lowpass'; demp.frequency.value = 3200;
      this.echo.connect(demp).connect(terug).connect(this.echo);
      demp.connect(this.uit);
      this.vervorming = boog(3, 1);
    }

    // De geluidsketen van één geluid:
    // in > vervorming > filters > pompen > volume > plaats in de ruimte, met zijpaden naar galm en echo.
    maakKanaal(spoor) {
      const c = this.ctx;
      const k = { start: c.currentTime, vast: false, laatste: null };
      for (const naam of ['in', 'puur', 'voor', 'vuil', 'pomp', 'volume', 'rond', 'recht', 'galm', 'echo']) k[naam] = c.createGain();
      k.vorm = c.createWaveShaper();
      k.vorm.curve = this.vervorming;
      k.filter = c.createBiquadFilter();
      k.filter.type = 'lowpass'; k.filter.Q.value = 0.3;
      k.laag = c.createBiquadFilter();
      k.laag.type = 'highpass'; k.laag.Q.value = 0.3;
      k.pan = c.createPanner();
      Object.assign(k.pan, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1, rolloffFactor: 0.5 });
      k.in.connect(k.puur).connect(k.laag);
      k.in.connect(k.voor).connect(k.vorm).connect(k.vuil).connect(k.laag);
      k.laag.connect(k.filter).connect(k.pomp).connect(k.volume);
      k.volume.connect(k.rond).connect(k.pan).connect(this.uit);
      k.volume.connect(k.recht).connect(this.uit);
      k.volume.connect(k.galm).connect(this.galm);
      k.volume.connect(k.echo).connect(this.echo);
      const p = M.plaats(spoor, 0);
      for (const as of ['x', 'y', 'z']) k.pan[`position${as.toUpperCase()}`].setValueAtTime(p[as] * KAMER, c.currentTime);
      return k;
    }

    sluitKanaal(k) {
      for (const naam of ['pan', 'recht', 'galm', 'echo']) k[naam].disconnect();
    }

    verwijder(i) {
      this.sluitKanaal(this.kanalen.splice(i, 1)[0]);
      this.tikken = [];
      this.overslaan.clear();
    }

    stelKanaal(k, s, meteen) {
      const t = this.ctx.currentTime;
      const zet = (param, v) => (meteen ? (param.value = v) : param.setTargetAtTime(v, t, 0.02));
      zet(k.puur.gain, 1 - s.vervorm);
      zet(k.voor.gain, 1 + s.vervorm * 12);
      zet(k.vuil.gain, s.vervorm * 0.45);
      zet(k.volume.gain, s.volume ** 1.5 * 1.4);
      zet(k.filter.frequency, Math.min(this.ctx.sampleRate / 2.1, 200 * 2 ** (s.helder * 6.6)));
      zet(k.laag.frequency, 10 * 2 ** (s.laagweg * 8));
      zet(k.galm.gain, s.galm * 0.5);
      zet(k.echo.gain, s.echo * 0.7);
      zet(k.rond.gain, this.lied.ruimte ? 1.5 : 0);
      zet(k.recht.gain, this.lied.ruimte ? 0 : 0.8);
    }

    // Zet alle knoppen van het lied over op de geluidsketen.
    stelIn(meteen) {
      this.stapDuur = 60 / this.lied.tempo / 4;
      this.echo.delayTime.setTargetAtTime(this.stapDuur * 3, this.ctx.currentTime, meteen ? 0.001 : 0.02);
      while (this.kanalen.length > this.lied.sporen.length) this.verwijder(this.kanalen.length - 1);
      this.lied.sporen.forEach((s, i) => {
        const nieuw = !this.kanalen[i];
        if (nieuw) this.kanalen[i] = this.maakKanaal(s);
        this.stelKanaal(this.kanalen[i], s, meteen || nieuw);
      });
      if (this.muis) this.stelKanaal(this.muis, this.muis.spoor);
    }

    herstart() {
      for (const k of this.kanalen) k.start = this.ctx.currentTime;
    }

    plaats(i, t) {
      const s = this.lied.sporen[i];
      const k = this.kanalen[i];
      if (!k) return M.plaats(s, 0);
      return M.plaats(k.vast ? { ...s, beweging: 'stil' } : s, Math.max(0, t - k.start));
    }

    // Plan de plaatsen van alle geluiden tot tijdstip `tot`.
    beweeg(tot) {
      if (this.bewogenTot < this.ctx.currentTime - BEWEEG) this.bewogenTot = this.ctx.currentTime;
      while (this.bewogenTot <= tot) {
        const t = (this.bewogenTot += BEWEEG);
        const zet = (k, p) => {
          k.pan.positionX.linearRampToValueAtTime(p.x * KAMER, t);
          k.pan.positionY.linearRampToValueAtTime(p.y * KAMER, t);
          k.pan.positionZ.linearRampToValueAtTime(p.z * KAMER, t);
        };
        this.kanalen.forEach((k, i) => zet(k, this.plaats(i, t)));
        if (this.muis) zet(this.muis, this.muisPlek);
      }
    }

    // ---- spelen met de muis ----

    pakMuis(spoor) {
      this.laatMuisLos();
      this.muis = this.maakKanaal(spoor);
      this.muis.spoor = spoor;
      this.stelKanaal(this.muis, spoor, true);
    }

    laatMuisLos() {
      const k = this.muis;
      this.muis = null;
      if (!k) return;
      // Even laten uitklinken in plaats van af te kappen.
      k.volume.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      setTimeout(() => this.sluitKanaal(k), 1000);
    }

    muisNoot(rij, t, sterkte, helder, duur) {
      const k = this.muis;
      if (!k) return;
      k.filter.frequency.setTargetAtTime(200 * 2 ** (helder * 6.6), t, 0.03);
      k.volume.gain.setTargetAtTime(k.spoor.volume ** 1.5 * 1.4 * sterkte, t, 0.02);
      this.klink(k, k.spoor, rij, t)(t + duur);
      this.tikken.push({ spoor: -1, tijd: t });
    }

    // ---- drums en effecten ----

    // Volumeverloop van een slag: eventueel aanzwellen, dan uitsterven.
    klop(t, top, duur, op, doel) {
      const g = this.ctx.createGain();
      if (op) {
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(top, t + op);
      } else g.gain.setValueAtTime(top, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(duur, op + 0.01));
      g.connect(doel);
      return g;
    }

    drum(slag, s, t, kracht, kanaal) {
      const c = this.ctx;
      const doel = c.createGain();
      doel.gain.value = kracht;
      doel.connect(kanaal);
      const hoog = 2 ** (s.toon / 12);
      const lang = s.lengte;
      for (const [golf, van, naar, glij, duur, top, wacht = 0, op = 0] of slag.toon || []) {
        const o = c.createOscillator();
        const b = t + wacht * lang;
        o.type = golf;
        o.frequency.setValueAtTime(hoogstens(van * hoog), b);
        // De tik van een drum blijft kort; lange effecten rekken helemaal mee.
        o.frequency.exponentialRampToValueAtTime(hoogstens(naar * hoog), b + glij * (glij > 0.15 ? lang : 1));
        o.connect(this.klop(b, top, duur * lang, op * lang, doel));
        o.start(b); o.stop(b + duur * lang + 0.05);
      }
      for (const [soort, van, naar, q, duur, top, wacht = 0, op = 0] of slag.ruis || []) {
        const b = c.createBufferSource();
        const f = c.createBiquadFilter();
        const n = t + wacht * lang;
        b.buffer = this.ruis; b.loop = true;
        f.type = soort; f.Q.value = q;
        f.frequency.setValueAtTime(hoogstens(van * hoog), n);
        if (naar !== van) f.frequency.exponentialRampToValueAtTime(hoogstens(naar * hoog), n + (op || duur) * lang);
        b.connect(f).connect(this.klop(n, top, duur * lang, op * lang, doel));
        b.start(n, Math.random()); b.stop(n + duur * lang + 0.05);
      }
      if (slag.kraak) {
        const b = c.createBufferSource();
        const [duur, top] = slag.kraak;
        b.buffer = this.kraak; b.loop = true;
        const g = c.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(top, t + 0.1);
        g.gain.setValueAtTime(top, t + duur * lang);
        g.gain.linearRampToValueAtTime(0, t + duur * lang + 0.6);
        b.connect(g).connect(doel);
        b.start(t, Math.random() * 2); b.stop(t + duur * lang + 0.7);
      }
      if (slag.metaal) {
        const [tonen, onder, duur, top] = slag.metaal;
        const f = c.createBiquadFilter();
        f.type = 'highpass'; f.frequency.value = hoogstens(onder * hoog);
        f.connect(this.klop(t, top, duur * lang, 0, doel));
        for (const freq of tonen) {
          const o = c.createOscillator();
          o.type = 'square'; o.frequency.value = hoogstens(freq * hoog);
          o.connect(f); o.start(t); o.stop(t + duur * lang + 0.05);
        }
      }
    }

    // ---- synth ----

    // Speelt één toon en geeft een functie terug die hem loslaat.
    toon(y, midi, vorige, t, sterkte, doel) {
      const c = this.ctx;
      const f = hz(midi);
      const bronnen = [];
      const stemmers = []; // alles wat vibrato krijgt
      const gain = (v, naar) => { const g = c.createGain(); g.gain.value = v; if (naar) g.connect(naar); return g; };

      const top = y.sterk * sterkte;
      const g = gain(0, doel);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(top, t + y.a);
      g.gain.setTargetAtTime(top * y.s, t + y.a, y.d / 2);

      const filter = c.createBiquadFilter();
      filter.type = 'lowpass'; filter.Q.value = y.reso;
      filter.frequency.setValueAtTime(hoogstens(f * 2 ** (y.open + y.veeg)), t);
      if (y.veeg) filter.frequency.setTargetAtTime(hoogstens(f * 2 ** y.open), t, y.veegduur);
      filter.connect(g);

      const osc = (golf, freq, detune, naar) => {
        const o = c.createOscillator();
        o.type = golf; o.detune.value = detune;
        if (y.glij > 0 && vorige && vorige !== midi) {
          o.frequency.setValueAtTime(hoogstens(freq * 2 ** ((vorige - midi) / 12)), t);
          o.frequency.exponentialRampToValueAtTime(hoogstens(freq), t + y.glij);
        } else o.frequency.setValueAtTime(hoogstens(freq), t);
        o.connect(naar); o.start(t);
        bronnen.push(o); stemmers.push(o);
        return o;
      };

      const dragers = [];
      if (y.meng < 1) {
        const deel = gain((1 - y.meng) / Math.sqrt(y.stemmen), filter);
        for (let n = 0; n < y.stemmen; n++) {
          const plek = y.stemmen === 1 ? (y.meng ? -1 : 0) : (n / (y.stemmen - 1)) * 2 - 1;
          dragers.push(osc(y.golf1, f, plek * y.ontstem, deel));
        }
      }
      if (y.meng > 0) dragers.push(osc(y.golf2, f * 2 ** (y.interval / 12), y.stemmen === 1 ? y.ontstem : 0, gain(y.meng, filter)));

      if (y.fm > 0) {
        const m = gain(0);
        m.gain.setValueAtTime(f * y.fm, t);
        m.gain.setTargetAtTime(0, t, y.fmduur / 3);
        for (const o of dragers) m.connect(o.frequency);
        osc('sine', f * y.fmtoon, 0, m);
      }
      if (y.ruis > 0) {
        const b = c.createBufferSource();
        b.buffer = this.ruis; b.loop = true;
        b.connect(gain(y.ruis * 0.5, filter)); b.start(t, Math.random());
        bronnen.push(b);
      }
      const golfje = (freq, diep, doelen) => {
        const o = c.createOscillator();
        o.frequency.value = freq;
        const v = gain(diep);
        o.connect(v); o.start(t);
        for (const d of doelen) v.connect(d);
        bronnen.push(o);
      };
      if (y.vibrato > 0) golfje(5.5, y.vibrato * 60, stemmers.map((o) => o.detune));
      if (y.wobbel > 0) golfje(1 / (WOBBELS[y.wobbelsnel] * this.stapDuur), y.wobbel * 2400, [filter.detune]);

      return (los) => {
        const eind = Math.max(los, t + y.a);
        g.gain.setTargetAtTime(0, eind, y.r / 4);
        for (const b of bronnen) b.stop(eind + y.r * 2);
      };
    }

    // Speelt één rij van een geluid op een kanaal.
    klink(k, s, rij, t, kracht = 1) {
      const { soort, slag } = M.GELUIDEN[s.geluid];
      if (slag) { this.drum(slag, s, t, kracht, k.in); return () => {}; }
      const lijst = M.tonen(this.lied, soort, rij, s.octaaf);
      const los = lijst.map((m, n) => this.toon(s.syn, m, k.laatste?.[n], t, kracht * (soort === 'akkoord' ? 1.05 / Math.sqrt(lijst.length) : 1), k.in));
      k.laatste = lijst;
      return (wanneer) => los.forEach((f) => f(wanneer));
    }

    noot(i, rij, t, kracht) { return this.klink(this.kanalen[i], this.lied.sporen[i], rij, t, kracht); }

    // Laat een geluid horen dat (nog) niet in het lied zit.
    proef(s, rij, duur) {
      if (this.proefKanaal) this.sluitKanaal(this.proefKanaal);
      const k = (this.proefKanaal = this.maakKanaal({ ...s, beweging: 'stil', hoek: 0 }));
      this.stelKanaal(k, s, true);
      const t = this.ctx.currentTime + 0.02;
      const drums = M.isDrum(s);
      (drums ? [rij] : M.GELUIDEN[s.geluid].soort === 'akkoord' ? [0] : [0, 2, 4]).forEach((r, n) => {
        this.klink(k, s, r, t + n * 0.16)(t + n * 0.16 + duur);
      });
    }

    // ---- afspelen ----

    speelStap(stap, basis) {
      const t = basis + (stap % 2 ? this.lied.swing * 0.34 * this.stapDuur : 0);
      let kick = false;
      this.lied.sporen.forEach((s, i) => {
        const bits = s.stappen[stap];
        if (!bits || !(this.magSpelen ? this.magSpelen(i) : s.aan)) return;
        const { soort, vorm, groep } = M.GELUIDEN[s.geluid];
        if (groep === 'drums' && vorm === 'rond') kick = true;
        // Geen twee slagen zijn even hard, net als bij een muzikant.
        const kracht = (s.zacht[stap] ? 0.42 : 1) * (0.93 + Math.random() * 0.1);
        for (let rij = 0; rij < M.RIJEN; rij++) {
          if (!(bits & (1 << rij)) || this.overslaan.delete(`${i}:${rij}:${stap}`)) continue;
          this.noot(i, rij, t, kracht)(t + M.lengte(s.stappen, stap, soort) * this.stapDuur * 0.92 * s.lengte);
        }
        this.tikken.push({ spoor: i, tijd: t });
      });
      // Pompen: het geluid duikt even weg bij elke kick.
      if (kick) this.lied.sporen.forEach((s, i) => {
        if (!s.pomp) return;
        const p = this.kanalen[i].pomp.gain;
        p.setTargetAtTime(1 - s.pomp * 0.95, t, 0.006);
        p.setTargetAtTime(1, t + 0.05, 0.09);
      });
      if (this.opStap) this.opStap(stap, t, this.stapDuur);
      return t;
    }

    begin() {
      this.speelt = true;
      this.stap = 0;
      this.volgende = this.ctx.currentTime + 0.06;
    }

    stop() {
      this.speelt = false;
      this.stappen = [];
      this.tikken = [];
      this.overslaan.clear();
    }

    // Wordt vaak geroepen; plant alles wat binnen `vooruit` seconden moet klinken.
    plan(vooruit) {
      const nu = this.ctx.currentTime;
      this.beweeg(nu + vooruit);
      if (!this.speelt) return;
      // Na een lange pauze (laptop dicht) niet alles tegelijk inhalen.
      if (this.volgende < nu - 0.2) this.volgende = nu + 0.05;
      while (this.volgende < nu + vooruit) {
        const tijd = this.speelStap(this.stap, this.volgende);
        this.stappen.push({ stap: this.stap, tijd });
        this.stap = (this.stap + 1) % M.STAPPEN;
        this.volgende += this.stapDuur;
      }
    }

    // Dichtstbijzijnde stap bij tijdstip t, voor opnemen.
    dichtsteStap(t) {
      const n = Math.round((t - this.volgende) / this.stapDuur);
      const stap = (((this.stap + n) % M.STAPPEN) + M.STAPPEN) % M.STAPPEN;
      return { stap, nogTeSpelen: n >= 0 };
    }
  }

  // Rekent het hele lied uit, sneller dan afspelen, en geeft een WAV terug.
  async function exporteer(lied, minimum = 30) {
    const ronde = (60 / lied.tempo / 4) * M.STAPPEN;
    const keer = Math.max(1, Math.ceil(minimum / ronde));
    const duur = ronde * keer + 2.5;
    const ctx = new OfflineAudioContext(2, Math.ceil(duur * 44100), 44100);
    const speler = new Speler(ctx, structuredClone(lied));
    speler.beweeg(duur);
    for (let i = 0; i < keer * M.STAPPEN; i++) speler.speelStap(i % M.STAPPEN, 0.05 + i * speler.stapDuur);
    const buffer = await ctx.startRendering();
    return { buffer, wav: M.wav([buffer.getChannelData(0), buffer.getChannelData(1)], 44100) };
  }

  root.Geluid = { Speler, exporteer };
})(globalThis);
