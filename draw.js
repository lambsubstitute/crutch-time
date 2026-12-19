// Canvas art. Reads the simulation, never changes it.
import { worldPoint, GOAL, MAX_OUCH } from './sim.js';

const SKIN = '#f0bf9c', SKIN_FAR = '#d6a07e', INK = '#1c2b4a', RED = '#c8102e', WHITE = '#fff';
const COAT = '#1f8a83', COAT_FAR = '#166660', JEANS = '#3c5a94', JEANS_FAR = '#2b4272', BOOT = '#4a4f5c', METAL = '#b9c3cf';
const SIGNS = ['MIND THE KERB', 'BOOT STAYS UP', 'LOVELY CRUTCHES', 'KETTLE IS ON', 'HALFWAY, HOP ON', 'GRITTED (MOSTLY)', 'SMELL THE TOAST', 'NEARLY SOFA', 'CUSHIONS AHEAD'];
const HOUSES = ['#b5654f', '#d9c3a0', '#93a7b8', '#c98a6b', '#a8b59a', '#e3d6c6'];
const BULBS = ['#ffd23f', '#e8413b', '#49b675', '#4f9be8'];
let camX = null;
const hash = i => Math.abs(Math.imul(i, 2654435761) >> 8);

export function draw(g, s, v) {
  const groundY = Math.min(v.floor - 34, v.h * 0.8);
  const k = Math.min(v.w / 3.6, (groundY - 100) / 2.5, 260);   // pixels per metre
  const target = s.bodies.torso.x + Math.min(0.9, v.w / k * 0.12);
  if (camX === null || s.ticks < 2) camX = target;
  camX += (target - camX) * 0.18;
  const X = x => (x - camX) * k + v.w / 2, Y = y => groundY - y * k;
  g.setTransform(v.ratio, 0, 0, v.ratio, 0, 0);
  g.textAlign = 'center'; g.textBaseline = 'middle';

  const sky = g.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#8fb4d6'); sky.addColorStop(1, '#f6dccb');
  g.fillStyle = sky; g.fillRect(0, 0, v.w, v.h);
  houses(g, v, k, groundY);

  // garden wall, pavement, road
  g.fillStyle = '#8d5a4b'; g.fillRect(0, groundY - 0.5 * k, v.w, 0.5 * k);
  g.fillStyle = WHITE; g.fillRect(0, groundY - 0.56 * k, v.w, 0.09 * k);
  g.fillStyle = '#c9ced6'; g.fillRect(0, groundY, v.w, v.h - groundY);
  g.fillStyle = WHITE; g.fillRect(0, groundY, v.w, 3);
  const left = camX - v.w / 2 / k - 1, right = camX + v.w / 2 / k + 1;
  for (let m = Math.ceil(left); m <= right; m++) {
    g.fillStyle = 'rgba(28,43,74,.22)'; g.fillRect(X(m) - 1, groundY + 3, 2, 10);
    if (m < 0 || m > GOAL) continue;
    if (m % 5 === 0) { g.fillStyle = INK; g.font = '700 14px sans-serif'; g.fillText(`${m} m`, X(m), groundY + 22); }
    if (m % 5 === 3 && m < GOAL - 2) board(g, X(m), groundY, k, m === 3 && v.name ? `HOP ON, ${v.name.toUpperCase()}` : SIGNS[(m - 3) / 5 % SIGNS.length]);
  }
  if (v.best > 0.5 && v.best < GOAL) flag(g, X(v.best), groundY, k);
  post(g, X(-0.7), groundY, k, 'FRACTURE CLINIC'); post(g, X(GOAL), groundY, k, 'HOME');
  sofa(g, X(GOAL + 1.1), groundY, k);
  person(g, s, k, X, Y);

  // falling snow, in front of everything
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 60; i++) {
    const h = hash(i + 1), sp = 25 + h % 30, t = v.now / 1000;
    const x = ((h % 4999) / 4999 * v.w + Math.sin(t * 0.6 + i) * 18 - camX * k * 0.4) % v.w;
    circle(g, (x + v.w) % v.w, ((h % 977) / 977 * groundY + t * sp) % groundY, 1.4 + h % 3 * 0.7);
  }
}
function houses(g, v, k, groundY) {
  const scroll = camX * 0.5 * k, w = 1.7 * k, top = groundY - 2 * k;
  for (let i = Math.floor((scroll - w) / w); i * w - scroll < v.w + w; i++) {
    const h = hash(i * 13 + 5), x = i * w - scroll;
    g.fillStyle = HOUSES[h % HOUSES.length]; g.fillRect(x, top, w, 2 * k);
    g.fillStyle = '#5d6473'; g.beginPath(); g.moveTo(x - 0.05 * k, top); g.lineTo(x + w / 2, top - 0.6 * k); g.lineTo(x + w + 0.05 * k, top); g.fill();
    g.strokeStyle = WHITE; g.lineWidth = 0.09 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, top - 0.02 * k); g.lineTo(x + w / 2, top - 0.6 * k); g.lineTo(x + w, top - 0.02 * k); g.stroke();
    for (const wx of [0.25, 0.95]) {
      g.fillStyle = WHITE; g.fillRect(x + wx * k - 3, top + 0.3 * k - 3, 0.5 * k + 6, 0.55 * k + 6);
      g.fillStyle = (h >> (wx > 0.5 ? 3 : 4)) % 3 ? '#ffe3a0' : '#54657f'; g.fillRect(x + wx * k, top + 0.3 * k, 0.5 * k, 0.55 * k);
      g.fillStyle = WHITE; g.fillRect(x + (wx + 0.25) * k - 1.5, top + 0.3 * k, 3, 0.55 * k);
    }
    for (let b = 0; b < 9; b++) {       // a string of lights under the roof
      const u = (b + 0.5) / 9;
      g.fillStyle = BULBS[(b + Math.floor(v.now / 600)) % 4]; circle(g, x + u * w, top + (0.08 + 0.12 * Math.sin(u * Math.PI)) * k, 0.028 * k);
    }
  }
}
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function board(g, x, y, k, text) {
  g.font = `800 ${Math.round(0.14 * k)}px sans-serif`;
  const w = g.measureText(text).width + 0.2 * k;
  g.fillStyle = '#fffef8'; g.fillRect(x - w / 2, y - 0.41 * k, w, 0.27 * k);
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x - w / 2, y - 0.41 * k, w, 0.27 * k);
  g.fillStyle = INK; g.fillText(text, x, y - 0.27 * k);
}
function flag(g, x, y, k) {
  g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 0.5 * k); g.stroke();
  g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(x, y - 0.5 * k); g.lineTo(x + 0.25 * k, y - 0.41 * k); g.lineTo(x, y - 0.32 * k); g.fill();
}
function post(g, x, y, k, text) {
  g.font = `800 ${Math.round(0.14 * k)}px sans-serif`;
  const w = g.measureText(text).width + 0.2 * k;
  g.fillStyle = INK; g.fillRect(x - 3, y - 2.1 * k, 6, 2.1 * k);
  g.fillStyle = RED; g.fillRect(x - w / 2, y - 2.3 * k, w, 0.28 * k);
  g.fillStyle = WHITE; g.fillRect(x - w / 2, y - 2.34 * k, w, 0.05 * k); g.fillText(text, x, y - 2.15 * k);
}
function sofa(g, x, y, k) {
  const box = (a, b, w, h, c) => { g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.roundRect(x + a * k, y - (b + h) * k, w * k, h * k, 0.08 * k); g.fill(); g.stroke(); };
  box(0, 0.3, 1.5, 0.6, '#a03a52'); box(-0.1, 0.06, 0.25, 0.55, '#b9475f'); box(1.35, 0.06, 0.25, 0.55, '#b9475f'); box(0.12, 0.08, 1.26, 0.32, '#c9566f');
  box(0.2, 0.38, 0.32, 0.28, '#ffd23f'); box(0.95, 0.38, 0.32, 0.28, '#49b675');
  // the tree
  const tx = x + 2.1 * k;
  g.fillStyle = '#6b4530'; g.fillRect(tx - 0.06 * k, y - 0.25 * k, 0.12 * k, 0.25 * k);
  g.fillStyle = '#2d7a4b';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(tx - (0.5 - i * 0.12) * k, y - (0.2 + i * 0.4) * k); g.lineTo(tx + (0.5 - i * 0.12) * k, y - (0.2 + i * 0.4) * k); g.lineTo(tx, y - (0.85 + i * 0.4) * k); g.fill(); }
  [[-0.25, 0.3], [0.2, 0.35], [0, 0.6], [-0.15, 0.8], [0.15, 0.95], [0, 1.2]].forEach(([a, b], i) => { g.fillStyle = BULBS[i % 4]; circle(g, tx + a * k, y - b * k, 0.045 * k); });
  g.fillStyle = '#ffd23f'; circle(g, tx, y - 1.68 * k, 0.08 * k);
}

function person(g, s, k, X, Y) {
  const W = (n, x, y) => { const p = worldPoint(s, n, x, y); return [X(p[0]), Y(p[1])]; };
  const limb = (n, y0, y1, w, color) => {
    const a = W(n, 0, y0), b = W(n, 0, y1);
    g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b);
    g.strokeStyle = INK; g.lineWidth = w * k + 4; g.stroke(); g.strokeStyle = color; g.lineWidth = w * k; g.stroke();
  };
  const local = (n, fn) => {
    const b = s.bodies[n]; g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(-b.a); g.scale(k, -k); g.strokeStyle = INK; g.lineWidth = 0.014; fn(); g.restore();
  };
  const goodLeg = () => {
    limb('calfL', 0.2, -0.17, 0.12, JEANS_FAR);
    local('footL', () => {
      g.fillStyle = '#8c4a2f'; g.beginPath(); g.moveTo(-0.14, -0.03); g.lineTo(-0.14, 0.1); g.lineTo(0, 0.1); g.quadraticCurveTo(0.14, 0.04, 0.15, -0.03); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = WHITE; g.fillRect(-0.14, -0.045, 0.29, 0.025);
    });
    limb('thighL', 0.2, -0.2, 0.17, JEANS_FAR);
  };
  const badLeg = () => {
    limb('thighR', 0.2, -0.2, 0.17, JEANS);
    limb('calfR', 0.2, 0.06, 0.13, JEANS);
    limb('calfR', 0.03, -0.16, 0.18, BOOT);
    local('footR', () => {
      g.fillStyle = BOOT; g.beginPath(); g.roundRect(-0.15, -0.06, 0.32, 0.15, 0.05); g.fill(); g.stroke();
      g.fillStyle = '#2b2f39'; g.beginPath(); g.roundRect(-0.16, -0.065, 0.34, 0.05, 0.02); g.fill();
      g.fillStyle = METAL; g.fillRect(0.02, -0.01, 0.05, 0.1);
    });
    g.lineCap = 'butt'; g.strokeStyle = METAL; g.lineWidth = 0.035 * k;
    for (const y of [0, -0.09]) { g.beginPath(); g.moveTo(...W('calfR', -0.09, y)); g.lineTo(...W('calfR', 0.09, y)); g.stroke(); }
    if (s.ouch && s.t - s.ouchAt < 0.7 && s.ticks) {
      const p = W('footR', 0, 0); g.fillStyle = RED; g.font = `900 ${Math.round(0.28 * k)}px sans-serif`; g.strokeStyle = WHITE; g.lineWidth = 5;
      const y = p[1] - (0.3 + (s.t - s.ouchAt) * 0.4) * k; g.strokeText('OW!', p[0] - 0.35 * k, y); g.fillText('OW!', p[0] - 0.35 * k, y);
    }
  };
  // Elbow crutch: shaft, hand grip, and the cuff round the forearm.
  const crutch = (side, shade) => {
    const line = (pts, w, c) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
    const n = 'crutch' + side, shaft = [W(n, 0, 0.46), W(n, 0, -0.44)], cuff = [W(n, 0, 0.46), W('fore' + side, -0.05, 0.03)];
    line(cuff, 0.04 * k + 4, INK); line(shaft, 0.04 * k + 4, INK); line(cuff, 0.04 * k, shade); line(shaft, 0.04 * k, shade);
    line([W(n, 0, -0.44), W(n, 0, -0.48)], 0.065 * k + 2, '#2b2f39');
    line([W(n, -0.03, 0.46), W(n, 0.08, 0.46)], 0.05 * k, '#2b2f39');
    g.lineCap = 'butt'; g.strokeStyle = '#2b2f39'; g.lineWidth = 0.05 * k; g.beginPath(); g.moveTo(...W('fore' + side, -0.065, 0.03)); g.lineTo(...W('fore' + side, 0.065, 0.03)); g.stroke();
  };
  const arm = (side, coat, skin, shade) => {
    limb('arm' + side, 0.13, -0.13, 0.11, coat); limb('fore' + side, 0.12, -0.07, 0.095, coat);
    crutch(side, shade);
    g.fillStyle = INK; circle(g, ...W('fore' + side, 0, -0.14), 0.055 * k + 1.5);
    g.fillStyle = skin; circle(g, ...W('fore' + side, 0, -0.14), 0.055 * k);
  };
  arm('L', COAT_FAR, SKIN_FAR, '#8d97a5'); goodLeg(); badLeg();
  limb('head', -0.1, -0.2, 0.09, SKIN_FAR);
  local('torso', () => {
    g.fillStyle = COAT; g.beginPath(); g.moveTo(-0.1, 0.33); g.quadraticCurveTo(0, 0.36, 0.09, 0.33); g.quadraticCurveTo(0.18, 0.2, 0.14, 0);
    g.quadraticCurveTo(0.17, -0.2, 0.19, -0.36); g.lineTo(-0.19, -0.36); g.quadraticCurveTo(-0.13, -0.05, -0.15, 0.12); g.quadraticCurveTo(-0.16, 0.28, -0.1, 0.33); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = WHITE; g.fillRect(-0.19, -0.37, 0.38, 0.05);
    g.fillStyle = '#ffd23f'; for (const y of [0.18, 0.04, -0.1]) { g.beginPath(); g.arc(0.1, y, 0.016, 0, 7); g.fill(); }
    g.fillStyle = RED; g.beginPath(); g.roundRect(-0.12, 0.27, 0.23, 0.09, 0.04); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(-0.15, 0.06, 0.07, 0.24, 0.02); g.fill(); g.stroke();
  });
  local('head', () => {
    g.fillStyle = '#7a4a2e'; g.beginPath(); g.ellipse(-0.06, -0.05, 0.1, 0.16, 0.1, 0, 7); g.fill(); g.stroke();       // hair
    g.fillStyle = SKIN; g.beginPath(); g.ellipse(0.015, 0, 0.11, 0.14, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0.13, -0.015, 0.025, 0.02, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#7a4a2e'; g.beginPath(); g.ellipse(-0.07, -0.02, 0.045, 0.12, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(230,90,90,.4)'; g.beginPath(); g.arc(0.055, -0.045, 0.025, 0, 7); g.fill();
    g.fillStyle = RED; g.beginPath(); g.moveTo(-0.13, 0.06); g.quadraticCurveTo(-0.1, 0.21, 0.01, 0.2); g.quadraticCurveTo(0.12, 0.19, 0.13, 0.06); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = WHITE; g.beginPath(); g.roundRect(-0.145, 0.04, 0.29, 0.05, 0.02); g.fill(); g.stroke();
    g.beginPath(); g.arc(0, 0.225, 0.045, 0, 7); g.fill(); g.stroke();
    if (s.fallen) { g.beginPath(); g.moveTo(0.05, 0.03); g.lineTo(0.09, -0.01); g.moveTo(0.09, 0.03); g.lineTo(0.05, -0.01); g.stroke(); }
    else {
      g.fillStyle = WHITE; g.beginPath(); g.arc(0.07, 0.01, 0.026, 0, 7); g.fill(); g.lineWidth = 0.008; g.stroke();
      g.fillStyle = INK; g.beginPath(); g.arc(0.08, 0.01, 0.012, 0, 7); g.fill();
    }
    const worried = Math.abs(s.bodies.torso.a) > 0.4 || s.fallen || (s.ouch && s.t - s.ouchAt < 0.7);
    g.lineWidth = 0.014; g.beginPath();
    if (s.finished || !worried) g.arc(0.07, -0.055, 0.035, Math.PI * 1.1, Math.PI * 1.9); else g.ellipse(0.08, -0.08, 0.02, 0.025, 0, 0, 7);
    g.stroke();
  });
  arm('R', COAT, SKIN, METAL);
}
export const ouchText = s => '●'.repeat(s.ouch) + '○'.repeat(MAX_OUCH - s.ouch);
