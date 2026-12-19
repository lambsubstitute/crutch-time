// Crutch Time: physics. Pure, deterministic, no DOM. Units: metres, kg, seconds.
// Grown from Legs Akimbo. x is forward, y is up, the ground is y = 0, positive
// angles are anticlockwise (so a limb with a positive angle points forward).
// L is the far side and the good leg. R is the near side and the broken foot, in a boot.
// Rigid bodies + sequential impulses, warm started, at 480 Hz.

export const TICK = 1 / 60;
export const SUBSTEPS = 8;
export const GOAL = 50;
export const MAX_OUCH = 3;
const DT = TICK / SUBSTEPS;
const ITERATIONS = 10;

export const TUNE = {
  gravity: 9.8,
  friction: 1.02,
  // Crutches. Q lifts them (bent elbows) and swings them forward, W pushes them back.
  armForward: 0.52, armBack: -0.2, armSpeed: 7, armTorque: 212,
  elbowLift: 0.61, elbowStraight: 0.365, elbowIdle: 0.4, elbowTorque: 184,
  wristLift: -0.56, wrist: -0.12, wristTorque: 150,
  // Good leg. O bends the knee and swings it through, P straightens it and pushes back.
  hipForward: 0.695, hipBack: -0.24, hipSpeed: 4.16, hipTorque: 268,
  kneeLift: -1.15, kneeStraight: -0.08, kneeTorque: 220,
  idleTorque: 0.6,   // share of the torque used to hold a joint when no key is down
  ankleSpring: 14, ankleTorque: 75,
  // The broken foot is held up out of the way, all by itself.
  bootHip: 0.35, bootKnee: -1.58, bootTorque: 120,
  // A helping hand: an outside torque that nudges the torso upright.
  // Turn balanceMax down for a meaner game.
  balance: 370, balanceDamp: 19, balanceMax: 220, lean: -0.266,
};

// points: [x, y, radius] ground contact points in body space
const BODIES = {
  torso: { m: 34, w: 0.28, h: 0.62, points: [[0, 0.22, 0.13], [0, -0.22, 0.12]] },
  head: { m: 5, w: 0.22, h: 0.26, points: [[0, 0.02, 0.13]] },
  thighL: { m: 8, w: 0.15, h: 0.44, points: [[0, -0.2, 0.07]] },
  thighR: { m: 8, w: 0.15, h: 0.44, points: [[0, -0.2, 0.07]] },
  calfL: { m: 4, w: 0.11, h: 0.42, points: [[0, 0.16, 0.06]] },
  calfR: { m: 4, w: 0.11, h: 0.42, points: [[0, 0.16, 0.06]] },
  footL: { m: 1.5, w: 0.27, h: 0.08, points: [[-0.12, -0.02, 0.025], [0.12, -0.02, 0.025]] },
  footR: { m: 2, w: 0.3, h: 0.1, points: [[-0.13, -0.03, 0.03], [0.13, -0.03, 0.03]] },
  armL: { m: 2.5, w: 0.09, h: 0.3, points: [] },
  armR: { m: 2.5, w: 0.09, h: 0.3, points: [] },
  foreL: { m: 2, w: 0.08, h: 0.28, points: [[0, -0.14, 0.05]] },
  foreR: { m: 2, w: 0.08, h: 0.28, points: [[0, -0.14, 0.05]] },
  crutchL: { m: 1.2, w: 0.04, h: 1.0, points: [[0, -0.48, 0.025]] },
  crutchR: { m: 1.2, w: 0.04, h: 1.0, points: [[0, -0.48, 0.025]] },
};
const FATAL = { head: 'head', torso: 'torso', foreL: 'hands', foreR: 'hands' };

// [name, parent, child, parent anchor, child anchor, lower limit, upper limit]
const JOINTS = [
  ['neck', 'torso', 'head', [0, 0.32], [0, -0.15], -0.35, 0.35],
  ['hipL', 'torso', 'thighL', [0, -0.29], [0, 0.22], -0.8, 1.2],
  ['hipR', 'torso', 'thighR', [0, -0.29], [0, 0.22], -0.8, 1.2],
  ['kneeL', 'thighL', 'calfL', [0, -0.22], [0, 0.21], -1.8, -0.02],
  ['kneeR', 'thighR', 'calfR', [0, -0.22], [0, 0.21], -1.8, -0.02],
  ['ankleL', 'calfL', 'footL', [0, -0.21], [-0.06, 0.04], -0.5, 0.45],
  ['ankleR', 'calfR', 'footR', [0, -0.21], [-0.06, 0.05], -0.05, 0.05],
  ['shoulderL', 'torso', 'armL', [0, 0.25], [0, 0.14], -1.2, 1.5],
  ['shoulderR', 'torso', 'armR', [0, 0.25], [0, 0.14], -1.2, 1.5],
  ['elbowL', 'armL', 'foreL', [0, -0.14], [0, 0.13], 0.1, 2.0],
  ['elbowR', 'armR', 'foreR', [0, -0.14], [0, 0.13], 0.1, 2.0],
  ['wristL', 'foreL', 'crutchL', [0, -0.14], [0, 0.46], -0.7, 0.3],
  ['wristR', 'foreR', 'crutchR', [0, -0.14], [0, 0.46], -0.7, 0.3],
];
// Starting angles. Standing on the good leg with both crutches a little ahead.
const POSE = {
  torso: -0.08, head: 0, thighL: 0.02, calfL: -0.08, footL: 0, thighR: 0.3, calfR: -0.9, footR: -0.9,
  armL: 0.1, foreL: 0.32, crutchL: 0.2, armR: 0.16, foreR: 0.38, crutchR: 0.26,
};

export function createSim(tune = {}) {
  const s = { t: 0, ticks: 0, tune: { ...TUNE, ...tune }, bodies: {}, joints: {}, contacts: [],
    fallen: null, finished: false, ouch: 0, ouchAt: -9, distance: 0, startX: 0 };
  for (const [n, d] of Object.entries(BODIES)) {
    const I = d.m * (d.w * d.w + d.h * d.h) / 12;
    s.bodies[n] = { x: 0, y: 0, a: POSE[n], vx: 0, vy: 0, va: 0, im: 1 / d.m, ii: 1 / I, m: d.m, I, w: d.w, h: d.h };
    for (const p of d.points) s.contacts.push({ body: n, x: p[0], y: p[1], r: p[2], n: 0, t: 0, active: false });
  }
  s.bodies.torso.y = 2;
  for (const [n, pn, cn, pa, ca, lo, hi] of JOINTS) {
    const p = s.bodies[pn], c = s.bodies[cn];
    const [px, py] = rot(p.a, pa[0], pa[1]), [cx, cy] = rot(c.a, ca[0], ca[1]);
    c.x = p.x + px - cx; c.y = p.y + py - cy;
    s.joints[n] = { p: pn, c: cn, pa, ca, lo, hi, jx: 0, jy: 0, jm: 0, jl: 0, jh: 0, speed: 0, torque: 0 };
  }
  // Put the lowest point on the ground.
  let low = Infinity;
  for (const k of s.contacts) low = Math.min(low, pointY(s, k));
  for (const b of Object.values(s.bodies)) b.y -= low;
  s.startX = s.bodies.torso.x;
  return s;
}

function rot(a, x, y) { const c = Math.cos(a), n = Math.sin(a); return [c * x - n * y, n * x + c * y]; }
function pointY(s, k) { const b = s.bodies[k.body]; return b.y + rot(b.a, k.x, k.y)[1] - k.r; }

// The state is plain data, so a snapshot is a plain deep copy.
export function cloneSim(s) { return structuredClone(s); }

/** World position of a point in body space. */
export function worldPoint(s, name, x, y) {
  const b = s.bodies[name], [rx, ry] = rot(b.a, x, y); return [b.x + rx, b.y + ry];
}

/** Largest gap between the two halves of any joint. */
export function jointError(s) {
  let worst = 0;
  for (const j of Object.values(s.joints)) {
    const a = worldPoint(s, j.p, ...j.pa), b = worldPoint(s, j.c, ...j.ca);
    worst = Math.max(worst, Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  return worst;
}
export function isFinite(s) {
  return Object.values(s.bodies).every(b => [b.x, b.y, b.a, b.vx, b.vy, b.va].every(Number.isFinite));
}

function setMotors(s, keys) {
  const T = s.tune, J = s.joints, B = s.bodies;
  const arms = (keys.q ? 1 : 0) - (keys.w ? 1 : 0);
  const leg = (keys.o ? 1 : 0) - (keys.p ? 1 : 0);
  const servo = (n, target, k, torque, damp) => {
    const j = J[n], err = target - (B[j.c].a - B[j.p].a);
    j.speed = Math.max(-damp, Math.min(damp, k * err)); j.torque = torque;
  };
  const hold = (n, torque) => { J[n].speed = 0; J[n].torque = torque * T.idleTorque; };
  for (const side of 'LR') {
    const off = side === 'R' ? 0.05 : 0;   // one crutch lands slightly ahead of the other
    if (arms) servo('shoulder' + side, (arms > 0 ? T.armForward : T.armBack) + off, 12, T.armTorque, T.armSpeed);
    else hold('shoulder' + side, T.armTorque);
    servo('elbow' + side, arms > 0 ? T.elbowLift : arms < 0 ? T.elbowStraight : T.elbowIdle, 12, T.elbowTorque, 7);
    servo('wrist' + side, arms > 0 ? T.wristLift : T.wrist, 14, T.wristTorque, 8);
  }
  if (leg) servo('hipL', leg > 0 ? T.hipForward : T.hipBack, 12, T.hipTorque, T.hipSpeed);
  else hold('hipL', T.hipTorque);
  servo('kneeL', leg > 0 ? T.kneeLift : T.kneeStraight, 12, T.kneeTorque, 7);
  servo('ankleL', 0, T.ankleSpring, T.ankleTorque, 12);
  servo('hipR', T.bootHip, 8, T.bootTorque, 6);
  servo('kneeR', T.bootKnee, 8, T.bootTorque, 6);
  servo('ankleR', 0, 10, 60, 8);
  servo('neck', 0, 10, 25, 12);
}

/** Advance one 1/60 s tick. keys: {q,w,o,p} booleans. */
export function step(s, keys) {
  if (!s.finished) for (let i = 0; i < SUBSTEPS; i++) substep(s, s.fallen ? {} : keys);
  if (s.finished) return s;
  s.ticks++; s.t = s.ticks * TICK;
  if (!s.fallen && !s.finished) {
    s.distance = s.bodies.torso.x - s.startX;
    // The broken foot must stay off the floor. Three bumps and the physio steps in.
    if (s.contacts.some(k => k.body === 'footR' && k.n > 0) && s.t - s.ouchAt > 0.8) {
      s.ouchAt = s.t;
      if (++s.ouch >= MAX_OUCH) s.fallen = 'boot';
    }
    if (!s.fallen && s.distance >= GOAL) { s.distance = GOAL; s.finished = true; }
  }
  return s;
}

function substep(s, keys) {
  const T = s.tune, B = s.bodies;
  setMotors(s, keys);
  const limp = !!s.fallen;
  for (const b of Object.values(B)) { b.vy -= T.gravity * DT; b.va *= 0.9995; }
  if (!limp) {
    const t = B.torso;
    let q = T.balance * (T.lean - t.a) - T.balanceDamp * t.va;
    q = Math.max(-T.balanceMax, Math.min(T.balanceMax, q));
    t.va += q * t.ii * DT;
  }

  const js = Object.values(s.joints);
  for (const j of js) {
    const p = B[j.p], c = B[j.c];
    [j.rpx, j.rpy] = rot(p.a, j.pa[0], j.pa[1]);
    [j.rcx, j.rcy] = rot(c.a, j.ca[0], j.ca[1]);
    j.bx = 0.2 / DT * (c.x + j.rcx - p.x - j.rpx);
    j.by = 0.2 / DT * (c.y + j.rcy - p.y - j.rpy);
    const k11 = p.im + c.im + p.ii * j.rpy * j.rpy + c.ii * j.rcy * j.rcy;
    const k12 = -p.ii * j.rpx * j.rpy - c.ii * j.rcx * j.rcy;
    const k22 = p.im + c.im + p.ii * j.rpx * j.rpx + c.ii * j.rcx * j.rcx;
    const det = 1 / (k11 * k22 - k12 * k12);
    j.i11 = k22 * det; j.i12 = -k12 * det; j.i22 = k11 * det;
    j.im = 1 / (p.ii + c.ii);
    const ang = c.a - p.a;
    j.cl = ang - j.lo; j.ch = j.hi - ang;
    if (j.cl > 0.1) j.jl = 0;
    if (j.ch > 0.1) j.jh = 0;
    j.max = j.torque * (limp ? 0.12 : 1) * DT;
    j.jm = Math.max(-j.max, Math.min(j.max, j.jm));
    push(p, c, j, j.jx, j.jy, j.jm + j.jl - j.jh);
  }
  for (const k of s.contacts) {
    const b = B[k.body];
    [k.rx, k.ry] = rot(b.a, k.x, k.y); k.ry -= k.r;
    const sep = b.y + k.ry;
    k.active = sep < 0.01;
    if (!k.active) { k.n = k.t = 0; continue; }
    if (!s.fallen && sep < 0.002 && FATAL[k.body]) s.fallen = FATAL[k.body];
    k.bias = sep > 0 ? sep / DT : Math.max(-1.5, 0.15 / DT * Math.min(0, sep + 0.002));
    k.mn = 1 / (b.im + b.ii * k.rx * k.rx);
    k.mt = 1 / (b.im + b.ii * k.ry * k.ry);
    hit(b, k, k.t, k.n);
  }

  for (let it = 0; it < ITERATIONS; it++) {
    for (const j of js) {
      const p = B[j.p], c = B[j.c];
      // motor
      let old = j.jm;
      j.jm = Math.max(-j.max, Math.min(j.max, old + j.im * (j.speed - (c.va - p.va))));
      let d = j.jm - old; p.va -= p.ii * d; c.va += c.ii * d;
      // limits (soft push back when already past them)
      old = j.jl;
      j.jl = Math.max(0, old - j.im * (c.va - p.va + limitBias(j.cl)));
      d = j.jl - old; p.va -= p.ii * d; c.va += c.ii * d;
      old = j.jh;
      j.jh = Math.max(0, old - j.im * (p.va - c.va + limitBias(j.ch)));
      d = j.jh - old; p.va += p.ii * d; c.va -= c.ii * d;
      // pin
      const ex = -(c.vx - c.va * j.rcy - p.vx + p.va * j.rpy + j.bx);
      const ey = -(c.vy + c.va * j.rcx - p.vy - p.va * j.rpx + j.by);
      const ix = j.i11 * ex + j.i12 * ey, iy = j.i12 * ex + j.i22 * ey;
      j.jx += ix; j.jy += iy;
      push(p, c, j, ix, iy, 0);
    }
    for (const k of s.contacts) {
      if (!k.active) continue;
      const b = B[k.body];
      let old = k.t;
      const lim = T.friction * k.n;
      k.t = Math.max(-lim, Math.min(lim, old - k.mt * (b.vx - b.va * k.ry)));
      hit(b, k, k.t - old, 0);
      old = k.n;
      k.n = Math.max(0, old - k.mn * (b.vy + b.va * k.rx + k.bias));
      hit(b, k, 0, k.n - old);
    }
  }
  for (const b of Object.values(B)) { b.x += b.vx * DT; b.y += b.vy * DT; b.a += b.va * DT; }
}
function limitBias(gap) { return gap > 0 ? gap / DT : Math.max(-4, 0.2 / DT * gap); }
function push(p, c, j, ix, iy, w) {
  p.vx -= p.im * ix; p.vy -= p.im * iy; p.va -= p.ii * (j.rpx * iy - j.rpy * ix + w);
  c.vx += c.im * ix; c.vy += c.im * iy; c.va += c.ii * (j.rcx * iy - j.rcy * ix + w);
}
function hit(b, k, ix, iy) {
  b.vx += b.im * ix; b.vy += b.im * iy; b.va += b.ii * (k.rx * iy - k.ry * ix);
}

/** Repeating key pattern: {T, keys:{q:[start,len],...}} with start and len as fractions of T. */
export function patternKeys(pat, t) {
  const out = {};
  const ph = ((t / pat.T) % 1 + 1) % 1;
  for (const k of 'qwop') { const [a, l] = pat.keys[k]; out[k] = ((ph - a + 1) % 1) < l; }
  return out;
}
