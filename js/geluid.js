// Alles wat klinkt: drums, synths, 8D-ruimte, afspelen en exporteren. Alleen de Web Audio API.
(function (root) {
  'use strict';
  const M = root.Muziek;
  const KAMER = 3; // straal van de kamer in "meter" voor de 3D-berekening
  const BEWEEG = 0.05; // om de 50 ms een nieuwe plaats

  // Een synthklank is een lijstje oscillatoren met een omhullende (a, d, s, r) en soms een filter of FM.
  const SYNTHS = {
    zacht: { osc: [['sine', 1, 0, 0.7], ['triangle', 1, 4, 0.4]], a: 0.01, d: 0.3, s: 0.5, r: 0.25, sterk: 0.6 },
    zaag: { osc: [['sawtooth', 1, -8, 0.5], ['sawtooth', 1, 8, 0.5]], filter: [6, 2, 0.25, 2], a: 0.005, d: 0.3, s: 0.6, r: 0.15, sterk: 0.42 },
    blok: { osc: [['square', 1, 0, 1]], a: 0.002, d: 0.12, s: 0.45, r: 0.08, sterk: 0.26 },
    zuur: { osc: [['sawtooth', 1, 0, 0.8], ['square', 0.5, 0, 0.35]], filter: [14, 2.5, 0.12, 9], a: 0.003, d: 0.25, s: 0.7, r: 0.08, sterk: 0.42 },
    orgel: { osc: [['sine', 1, 0, 0.6], ['sine', 2, 0, 0.35], ['sine', 3, 0, 0.2], ['sine', 4, 0, 0.12]], a: 0.015, d: 0.1, s: 0.9, r: 0.12, sterk: 0.42 },
    bel: { osc: [['sine', 1, 0, 1]], fm: [3.5, 4, 0.5], a: 0.002, d: 0.5, s: 0.05, r: 0.9, sterk: 0.5 },
    ruimte: { osc: [['sawtooth', 1, -14, 0.35], ['sawtooth', 1, 13, 0.35], ['triangle', 0.5, 0, 0.4]], filter: [2, 5, 0.6, 1], a: 0.18, d: 0.5, s: 0.8, r: 0.9, sterk: 0.34 },
  };

  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  function ruis(ctx) {
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function galmBuffer(ctx) {
    const n = Math.floor(ctx.sampleRate * 2.4);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = b.getChannelData(k);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    }
    return b;
  }

  class Speler {
    constructor(ctx, lied) {
      this.ctx = ctx;
      this.lied = lied;
      this.speelt = false;
      this.stap = 0;
      this.volgende = 0;
      this.bewogenTot = 0;
      this.start = lied.sporen.map(() => 0); // tijdstip waarop de beweging van elk geluid begon
      this.vast = lied.sporen.map(() => false); // wordt net versleept
      this.tikken = []; // geplande tikken voor het scherm: { spoor, stap, tijd }
      this.stappen = []; // geplande stappen: { stap, tijd }
      this.overslaan = new Set();
      this.bouw();
    }

    bouw() {
      const c = this.ctx;
      this.ruis = ruis(c);
      this.uit = c.createGain();
      this.uit.gain.value = 0.55;
      const rem = c.createDynamicsCompressor();
      rem.threshold.value = -10; rem.ratio.value = 8; rem.attack.value = 0.003; rem.release.value = 0.15;
      // Vangt de laatste pieken zacht op, zodat luide mixen niet kraken.
      const zacht = c.createWaveShaper();
      zacht.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 1.5) * 0.95);
      this.uit.connect(rem).connect(zacht).connect(c.destination);

      const galm = c.createConvolver();
      galm.buffer = galmBuffer(c);
      galm.connect(this.uit);

      this.echo = c.createDelay(2);
      const terug = c.createGain();
      terug.gain.value = 0.42;
      const demp = c.createBiquadFilter();
      demp.type = 'lowpass'; demp.frequency.value = 3200;
      this.echo.connect(demp).connect(terug).connect(this.echo);
      demp.connect(this.uit);

      this.kanalen = this.lied.sporen.map(() => {
        const k = { in: c.createGain(), filter: c.createBiquadFilter(), volume: c.createGain(), rond: c.createGain(), recht: c.createGain(), galm: c.createGain(), echo: c.createGain(), pan: c.createPanner() };
        k.filter.type = 'lowpass'; k.filter.Q.value = 0.3;
        Object.assign(k.pan, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1, rolloffFactor: 0.5 });
        k.in.connect(k.filter).connect(k.volume);
        k.volume.connect(k.rond).connect(k.pan).connect(this.uit);
        k.volume.connect(k.recht).connect(this.uit);
        k.volume.connect(k.galm).connect(galm);
        k.volume.connect(k.echo).connect(this.echo);
        return k;
      });
      this.stelIn(true);
      this.beweeg(c.currentTime);
    }

    // Zet alle knoppen van het lied over op de geluidsketen.
    stelIn(meteen) {
      const t = this.ctx.currentTime;
      const zet = (param, v) => (meteen ? (param.value = v) : param.setTargetAtTime(v, t, 0.02));
      this.stapDuur = 60 / this.lied.tempo / 4;
      zet(this.echo.delayTime, this.stapDuur * 3);
      this.lied.sporen.forEach((s, i) => {
        const k = this.kanalen[i];
        zet(k.volume.gain, s.volume ** 1.5 * 1.4);
        zet(k.filter.frequency, Math.min(this.ctx.sampleRate / 2.1, 200 * 2 ** (s.helder * 6.6)));
        zet(k.galm.gain, s.galm * 0.5);
        zet(k.echo.gain, s.echo * 0.7);
        zet(k.rond.gain, this.lied.ruimte ? 1.5 : 0);
        zet(k.recht.gain, this.lied.ruimte ? 0 : 0.8);
      });
    }

    plaats(i, t) {
      const s = this.lied.sporen[i];
      return M.plaats(this.vast[i] ? { ...s, beweging: 'stil' } : s, Math.max(0, t - this.start[i]));
    }

    // Plan de plaatsen van alle geluiden tot tijdstip `tot`.
    beweeg(tot) {
      if (this.bewogenTot < this.ctx.currentTime - BEWEEG) this.bewogenTot = this.ctx.currentTime;
      while (this.bewogenTot <= tot) {
        const t = (this.bewogenTot += BEWEEG);
        this.kanalen.forEach((k, i) => {
          const p = this.plaats(i, t);
          k.pan.positionX.linearRampToValueAtTime(p.x * KAMER, t);
          k.pan.positionY.linearRampToValueAtTime(p.y * KAMER, t);
          k.pan.positionZ.linearRampToValueAtTime(p.z * KAMER, t);
        });
      }
    }

    // ---- stemmen ----

    osc(type, freq, t, eind, doel, detune = 0) {
      const o = this.ctx.createOscillator();
      o.type = type; o.frequency.value = freq; o.detune.value = detune;
      o.connect(doel); o.start(t);
      if (eind) o.stop(eind);
      return o;
    }

    klop(t, top, duur, doel) {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(top, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duur);
      g.connect(doel);
      return g;
    }

    ruisje(t, duur, type, freq, q, doel) {
      const b = this.ctx.createBufferSource();
      const f = this.ctx.createBiquadFilter();
      b.buffer = this.ruis; f.type = type; f.frequency.value = freq; f.Q.value = q;
      b.connect(f).connect(doel);
      b.start(t, Math.random() * 0.5, duur);
    }

    drum(id, t, doel) {
      if (id === 'kick') {
        const o = this.osc('sine', 150, t, t + 0.45, this.klop(t, 0.62, 0.42, doel));
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
        this.ruisje(t, 0.02, 'highpass', 2000, 0.5, this.klop(t, 0.25, 0.02, doel));
      } else if (id === 'snare') {
        this.osc('triangle', 190, t, t + 0.15, this.klop(t, 0.5, 0.13, doel));
        this.ruisje(t, 0.2, 'highpass', 1400, 0.6, this.klop(t, 0.6, 0.19, doel));
      } else if (id === 'hihat') {
        this.ruisje(t, 0.07, 'highpass', 7500, 0.8, this.klop(t, 1.3, 0.06, doel));
      } else {
        for (const [na, top, duur] of [[0, 1.6, 0.012], [0.012, 1.6, 0.012], [0.025, 2.2, 0.16]]) {
          this.ruisje(t + na, duur, 'bandpass', 1500, 1.1, this.klop(t + na, top, duur, doel));
        }
      }
    }

    // Speelt één toon en geeft een functie terug die hem loslaat.
    toon(klank, midi, t, sterkte, doel) {
      const s = SYNTHS[klank];
      const f = hz(midi);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(s.sterk * sterkte, t + s.a);
      g.gain.setTargetAtTime(s.sterk * sterkte * s.s, t + s.a, s.d / 2);
      let begin = g;
      if (s.filter) {
        const [van, naar, tijd, q] = s.filter;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.Q.value = q;
        lp.frequency.setValueAtTime(Math.min(16000, f * van), t);
        lp.frequency.setTargetAtTime(Math.min(16000, f * naar), t, tijd);
        lp.connect(g);
        begin = lp;
      }
      g.connect(doel);
      const bronnen = s.osc.map(([type, maal, detune, deel]) => {
        const deelGain = this.ctx.createGain();
        deelGain.gain.value = deel;
        deelGain.connect(begin);
        return this.osc(type, f * maal, t, 0, deelGain, detune);
      });
      if (s.fm) {
        const [maal, diep, uitsterf] = s.fm;
        const m = this.ctx.createGain();
        m.gain.setValueAtTime(f * diep, t);
        m.gain.setTargetAtTime(0, t, uitsterf / 3);
        for (const o of [...bronnen]) m.connect(o.frequency);
        bronnen.push(this.osc('sine', f * maal, t, 0, m));
      }
      return (los) => {
        const eind = Math.max(los, t + s.a);
        g.gain.setTargetAtTime(0, eind, s.r / 4);
        for (const o of bronnen) o.stop(eind + s.r * 2);
      };
    }

    noot(i, rij, t) {
      const { soort, id } = M.GELUIDEN[i];
      const doel = this.kanalen[i].in;
      if (soort === 'drum') { this.drum(id, t, doel); return () => {}; }
      const lijst = M.tonen(this.lied.sfeer, soort, rij);
      const los = lijst.map((m) => this.toon(this.lied.sporen[i].klank, m, t, soort === 'akkoord' ? 0.6 : 1, doel));
      return (wanneer) => los.forEach((f) => f(wanneer));
    }

    // ---- afspelen ----

    speelStap(stap, t) {
      this.lied.sporen.forEach((s, i) => {
        const bits = s.stappen[stap];
        if (!s.aan || !bits) return;
        const { soort } = M.GELUIDEN[i];
        for (let rij = 0; rij < M.RIJEN; rij++) {
          if (!(bits & (1 << rij)) || this.overslaan.delete(`${i}:${rij}:${stap}`)) continue;
          this.noot(i, rij, t)(t + M.lengte(s.stappen, stap, soort) * this.stapDuur * 0.92);
        }
        this.tikken.push({ spoor: i, tijd: t });
      });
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
        this.speelStap(this.stap, this.volgende);
        this.stappen.push({ stap: this.stap, tijd: this.volgende });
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
