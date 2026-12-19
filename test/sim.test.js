import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, step, cloneSim, jointError, isFinite, patternKeys } from '../sim.js';
import { run, randomPattern, rng } from './search.js';

// Q+P then W+O, swapping every 0.42 s.
const GOOD = { T: 0.84, keys: { q: [0, 0.5], p: [0, 0.5], w: [0.5, 0.5], o: [0.5, 0.5] } };

// 60 s of physics, checking health on every tick. Falling does not end it: the
// heap on the floor must behave too. `limp: false` also clears the fall so the
// motors keep fighting the ground, which is the harshest case.
function soak(keysAt, limp = true) {
  const s = createSim(); let joint = 0, speed = 0, low = 0;
  while (s.ticks < 3600) {
    step(s, keysAt(s.ticks));
    if (!limp) { s.fallen = null; s.ouch = 0; }
    assert.ok(isFinite(s), `NaN at tick ${s.ticks}`);
    joint = Math.max(joint, jointError(s));
    for (const b of Object.values(s.bodies)) {
      speed = Math.max(speed, Math.hypot(b.vx, b.vy)); low = Math.min(low, b.y);
    }
  }
  assert.ok(joint < 0.05, `joint gap ${joint}`);
  assert.ok(speed < 25, `speed ${speed}`);
  assert.ok(low > -0.1, `sank to ${low}`);
  return { s, joint, speed };
}
const show = (t, r) => t.diagnostic(`${r.s.distance.toFixed(2)} m, worst joint gap ${(r.joint * 1000).toFixed(1)} mm, top speed ${r.speed.toFixed(1)} m/s`);

test('no input: stable and goes nowhere', t => {
  const r = soak(() => ({})); show(t, r);
  assert.ok(Math.abs(r.s.distance) < 2);
});

test('random input stays stable for 60 s (8 seeds, with and without going limp)', t => {
  let worst = { joint: 0, speed: 0 };
  for (let seed = 1; seed <= 8; seed++) for (const limp of [true, false]) {
    const r = rng(seed); let k = {};
    const out = soak(i => { if (i % 6 === 0) k = { q: r() < .5, w: r() < .5, o: r() < .5, p: r() < .5 }; return k; }, limp);
    worst = { joint: Math.max(worst.joint, out.joint), speed: Math.max(worst.speed, out.speed) };
  }
  t.diagnostic(`worst joint gap ${(worst.joint * 1000).toFixed(1)} mm, top speed ${worst.speed.toFixed(1)} m/s`);
});

test('every combination of held keys stays stable for 60 s', t => {
  let far = 0;
  for (let m = 1; m < 16; m++) for (const limp of [true, false]) {
    const r = soak(() => ({ q: m & 1, w: m & 2, o: m & 4, p: m & 8 }), limp);
    if (limp) far = Math.max(far, r.s.distance);
  }
  t.diagnostic(`furthest by just holding keys: ${far.toFixed(2)} m`);
  assert.ok(far < 5);
});

test('deterministic: same input, same result; snapshots continue identically', () => {
  const a = createSim(), b = createSim();
  for (let i = 0; i < 300; i++) { step(a, patternKeys(GOOD, a.t)); step(b, patternKeys(GOOD, b.t)); }
  assert.deepEqual(a, b);
  const c = cloneSim(a);
  for (let i = 0; i < 300; i++) { step(a, patternKeys(GOOD, a.t)); step(c, patternKeys(GOOD, c.t)); }
  assert.deepEqual(a, c);
});

// A person swapping hands, with timing that wanders.
function human(beat, noise, seed, secs = 120) {
  const r = rng(seed), s = createSim(); let side = 0, left = beat, lean = 0;
  while (s.t < secs && !s.fallen && !s.finished) {
    step(s, side ? { w: 1, o: 1 } : { q: 1, p: 1 });
    const on = n => s.contacts.some(k => k.active && k.body.startsWith(n));
    if (on('crutch') && !on('footL')) lean++;
    if ((left -= 1 / 60) <= 0) { side ^= 1; left = beat * (1 - noise + 2 * noise * r()); }
  }
  return { s, d: s.distance, lean: lean / s.ticks };
}
const runs = (beat, noise) => Array.from({ length: 12 }, (_, i) => human(beat, noise, i + 1)).sort((a, b) => a.d - b.d);

test('standing still is safe: no fall, no boot bumps', () => {
  const s = createSim();
  for (let i = 0; i < 1800; i++) step(s, {});
  assert.equal(s.fallen, null); assert.equal(s.ouch, 0); assert.ok(Math.abs(s.distance) < 0.3);
});
test('three boot bumps end the trip and the distance freezes', () => {
  const s = createSim({ bootHip: 0.1, bootKnee: -0.05 });   // a leg that dangles
  while (!s.fallen && s.t < 20) step(s, {});
  assert.equal(s.ouch, 3); assert.equal(s.fallen, 'boot');
  const d = s.distance; for (let i = 0; i < 120; i++) step(s, { w: true });
  assert.equal(s.distance, d);
});
test('a steady beat can get home, and really leans on the crutches', t => {
  const r = runs(0.44, 0.12), lean = r.reduce((n, x) => n + x.lean, 0) / r.length;
  t.diagnostic(`median ${r[6].d.toFixed(1)} m, home ${r.filter(x => x.s.finished).length}/12, on crutches alone ${(lean * 100).toFixed(0)}%`);
  assert.ok(r.some(x => x.s.finished)); assert.ok(r[6].d > 15); assert.ok(lean > 0.2);
});
test('a wobbly beat still gets somewhere', t => {
  const r = runs(0.46, 0.25); t.diagnostic(`median ${r[6].d.toFixed(1)} m`);
  assert.ok(r[6].d > 5);
});
