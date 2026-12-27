const test = require('node:test');
const assert = require('node:assert');
const M = require('../js/muziek.js');

test('een lied overleeft de link heen en terug', () => {
  const lied = M.verras();
  const terug = M.vanTekst(M.naarTekst(lied));
  assert.strictEqual(M.naarTekst(terug), M.naarTekst(lied));
  assert.deepStrictEqual(terug.sporen.map((s) => s.stappen), lied.sporen.map((s) => s.stappen));
});

test('kapotte of kwaadaardige links worden geweigerd of begrensd', () => {
  for (const t of ['', 'xx', btoa('[]'), btoa('null'), btoa('[1,100,"droevig",1,[1,2,3,4,5,6,7,8,9]]'), btoa(`[2,100,"blij",1,${JSON.stringify(Array(13).fill({ g: 'kick' }))}]`)]) assert.strictEqual(M.vanTekst(t), null);
  const spoor = { g: 'bas', c: 99, p: 99, k: 'constructor', beweging: '<img>', volume: 50, ronde: -4, hoek: null, y: { golf1: '<b>', stemmen: 1e9, a: 'x' }, n: 'zz' };
  const lied = M.vanTekst(btoa(JSON.stringify([2, 9999, '__proto__', 1, [spoor, { g: 'toString' }, null], 9, 99])));
  assert.deepStrictEqual([lied.tempo, lied.sfeer, lied.swing, lied.transp, lied.sporen.length], [180, 'droevig', 1, 6, 1]);
  const [s] = lied.sporen;
  assert.deepStrictEqual([s.kleur, s.klank, s.beweging, s.volume, s.ronde], [11, 'eigen', 'stil', 1, 1]);
  assert.deepStrictEqual([s.syn.golf1, s.syn.stemmen, s.syn.a], ['sine', 5, 0.005]);
  assert.strictEqual(s.stappen.length, M.STAPPEN);
});

test('links van de eerste versie blijven werken', () => {
  const v1 = Array.from({ length: 8 }, (_, i) => [i % 2, 'zaag', 'draait', 1, 0.5, 0.6, 0.1, 0.2, 9, 1, 0.8, '01'.repeat(32)]);
  const lied = M.vanTekst(btoa(JSON.stringify([1, 120, 'blij', 1, v1])));
  assert.deepStrictEqual(lied.sporen.map((s) => s.geluid), ['kick', 'snare', 'hihat', 'klap', 'bas', 'akkoord', 'melodie', 'bel']);
  assert.deepStrictEqual([lied.sporen[4].syn.golf1, lied.sporen[5].aan, lied.sporen[5].ronde], ['sawtooth', true, 9]);
});

test('een zelfgebouwde klank overleeft de link', () => {
  const lied = M.nieuwLied();
  Object.assign(lied.sporen[4].syn, { golf2: 'triangle', fm: 2.5 });
  lied.sporen[6].klank = 'eigen';
  lied.sporen[6].syn.r = 1.234;
  const terug = M.vanTekst(M.naarTekst(lied));
  assert.deepStrictEqual(terug.sporen.map((s) => s.syn), lied.sporen.map((s) => s.syn));
});

test('elk genre is een compleet nummer en overleeft de link', () => {
  for (const id of Object.keys(M.GENRES)) {
    const lied = M.genre(id);
    assert.ok(lied.sporen.length <= M.MEESTE && M.SFEREN[lied.sfeer].akkoorden.length === M.RIJEN, id);
    assert.ok(M.GELUIDEN[M.GENRES[id].hand].soort === 'melodie', id);
    for (const s of lied.sporen) assert.ok(s.stappen.length === 32 && s.stappen.some(Boolean), `${id} ${s.geluid}`);
    assert.deepStrictEqual(M.vanTekst(M.naarTekst(lied)), lied, id);
  }
});

test('elk geluid in de bibliotheek is compleet', () => {
  for (const [id, g] of Object.entries(M.GELUIDEN)) {
    assert.ok(g.soort === 'drum' ? g.slag : M.KLANKEN[g.klank], id);
    for (const p of g.patronen) assert.ok(p.length === M.STAPPEN && p.every((b) => b >= 0 && b < 256), id);
    for (const [k, v] of Object.entries(M.nieuwSpoor(id))) if (M.VELDEN[k]) assert.ok(v >= M.VELDEN[k][0] && v <= M.VELDEN[k][1], `${id} ${k}`);
  }
  for (const [id, k] of Object.entries(M.KLANKEN)) assert.deepStrictEqual(M.veiligeSyn(k.syn), k.syn, id);
});

test('draaien gaat via voor, rechts, achter en links', () => {
  const s = { beweging: 'draait', ronde: 8, hoek: 0, afstand: 1 };
  const op = (t) => { const p = M.plaats(s, t); return [Math.round(p.x), Math.round(p.z)].map((n) => n + 0); };
  assert.deepStrictEqual([0, 2, 4, 6].map(op), [[0, -1], [1, 0], [0, 1], [-1, 0]]);
});

test('elke beweging blijft binnen de kamer', () => {
  for (const beweging of Object.keys(M.BEWEGINGEN)) {
    for (let t = 0; t < 20; t += 0.1) {
      const p = M.plaats({ beweging, ronde: 5, hoek: 1, afstand: 1 }, t);
      assert.ok(Math.hypot(p.x, p.y, p.z) <= 1.2, beweging);
    }
  }
});

test('hogere rijen klinken hoger, in elke sfeer', () => {
  for (const sfeer of Object.keys(M.SFEREN)) {
    for (const soort of M.SFEREN[sfeer].namen ? ['bas', 'melodie', 'bel'] : ['bas', 'akkoord', 'melodie', 'bel']) {
      for (let r = 1; r < M.RIJEN; r++) assert.ok(M.tonen({ sfeer, transp: 0 }, soort, r)[0] > M.tonen({ sfeer, transp: 0 }, soort, r - 1)[0]);
    }
  }
});

test('akkoorden duren tot het volgende akkoord', () => {
  const s = Array(32).fill(0);
  s[0] = 1; s[5] = 1;
  assert.strictEqual(M.lengte(s, 0, 'akkoord'), 5);
  assert.strictEqual(M.lengte(s, 5, 'akkoord'), 8);
});

test('wav heeft een geldige kop en de juiste lengte', () => {
  const b = Buffer.from(M.wav([new Float32Array(10), new Float32Array(10).fill(1)], 44100));
  assert.strictEqual(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWAVE');
  assert.strictEqual(b.length, 84);
  assert.ok(b.readInt16LE(46) > 30000);
});
