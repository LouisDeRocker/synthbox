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
  for (const t of ['', 'xx', btoa('[]'), btoa('null'), btoa('[1,100,"droevig",1,[1,2,3,4,5,6,7,8,9]]')]) assert.strictEqual(M.vanTekst(t), null);
  const spoor = [1, '<img>', 'constructor', 99, 50, -4, null, 'x', 0, 9, 0, 'zz'];
  const lied = M.vanTekst(btoa(JSON.stringify([1, 9999, '__proto__', 1, Array(8).fill(spoor)])));
  assert.strictEqual(lied.tempo, 160);
  assert.strictEqual(lied.sfeer, 'droevig');
  for (const s of lied.sporen) {
    assert.ok(Object.hasOwn(M.KLANKEN, s.klank) && Object.hasOwn(M.BEWEGINGEN, s.beweging));
    assert.strictEqual(s.volume, 1);
    assert.strictEqual(s.ronde, 2);
    assert.strictEqual(s.stappen.length, M.STAPPEN);
  }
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
      assert.ok(Math.hypot(p.x, p.y, p.z) <= 1.13, beweging);
    }
  }
});

test('hogere rijen klinken hoger, in elke sfeer', () => {
  for (const sfeer of Object.keys(M.SFEREN)) {
    for (const soort of ['bas', 'akkoord', 'melodie', 'bel']) {
      for (let r = 1; r < M.RIJEN; r++) assert.ok(M.tonen(sfeer, soort, r)[0] > M.tonen(sfeer, soort, r - 1)[0]);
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
