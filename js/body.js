// Coachwork: a lofted 1950s-style coupe shell, cut along exact curves for windows, doors, arches and the display cutaway.
import * as THREE from 'three';
import { V, grid, orient, clip, triGeo, trim, lip, lathe, box, at, tube, rod, bolt, face, rect, cutLathe, plate, poly, flat } from './kit.js';

const tab = (P) => (x) => { if (x <= P[0][0]) return P[0][1]; const n = P.length; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++;
  const m = (k) => (k <= 0 || k >= n - 1 ? 0 : (P[k + 1][1] - P[k - 1][1]) / (P[k + 1][0] - P[k - 1][0])); const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * P[i + 1][1] + (t3 - t2) * h * m(i + 1); };
const X0 = .02, LH = 2.24;
const S = tab([[-2.2, .72], [-1.55, .78], [-.6, .80], [.4, .80], [1.35, .81], [2.2, .70]]);
const C = tab([[-2.2, .72], [-1.7, .885], [-.95, 1.022], [-.35, 1.012], [.5, .97], [1.3, .94], [1.85, .86], [2.2, .72]]);
const W0 = tab([[-2.2, .74], [-1.5, .81], [-.4, .81], [.4, .82], [1.35, .84], [2.2, .74]]);
const F = tab([[-2.2, 0], [-1.95, .055], [-1.5, .10], [-.95, .075], [-.3, .02], [.45, .0], [.95, .03], [1.4, .085], [1.85, .06], [2.2, 0]]);
const H = tab([[-.5, .8], [-.36, .93], [-.12, 1.12], [.14, 1.295], [.45, 1.385], [.78, 1.37], [1.12, 1.25], [1.45, 1.06], [1.8, .8]]);
const Gw = tab([[-.5, .655], [.4, .67], [1.0, .63], [1.45, .53], [1.8, .4]]);
const ends = (x) => { const s = Math.min(1, Math.abs((x - X0) / LH)); return [Math.pow(1 - Math.pow(s, 4), 1 / 3.4), Math.pow(1 - Math.pow(s, 6), 1 / 2.4)]; };
function sect(x) { const [e, q] = ends(x), m = .55; return { W: Math.max(1e-4, W0(x) * e), yb: m - (m - .27) * q, ys: m + (S(x) - m) * q, yc: m + (C(x) - m) * q, f: F(x) * q }; }
const E = .77;
function upper(s, a) { const c = Math.pow(Math.max(0, Math.cos(a)), E), z = s.W * .965 * c; const y = s.ys + (s.yc - s.ys) * Math.pow(Math.max(0, Math.sin(a)), E) + s.f * Math.exp(-(((c * .965 - .76) / .19) ** 2)) * THREE.MathUtils.smoothstep(a, 0, .5); return [y, z]; }
export function hull(u, v) { const x = X0 - LH * Math.cos(Math.PI * u), s = sect(x); if (v < .5) { const t = v * 2; return V(x, s.yb + (s.ys - s.yb) * t, s.W * (1 - .15 * Math.pow(1 - t, 2.6) - .035 * t * t * t)); } const [y, z] = upper(s, (v - .5) * Math.PI); return V(x, y, z); }
const solve = (g, z) => { let a = 0, b = Math.PI / 2; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; g(m)[1] > z ? a = m : b = m; } return g((a + b) / 2)[0]; };
const hullY = (x, z) => { const s = sect(x); z = Math.abs(z); return z > s.W * .965 ? -1 : solve(a => upper(s, a), z); };
const ghS = (x, a) => { const h = H(x), y = .8 + (h - .8) * Math.pow(Math.max(0, Math.sin(a)), .74), z = Gw(x) * Math.pow(Math.max(0, Math.cos(a)), .66) * (1 - .24 * (y - .8) / .58); return [y, z]; };
const cabin = (u, v) => { const x = -.5 + 2.3 * u, [y, z] = ghS(x, v * Math.PI / 2); return V(x, y, z); };
const ghY = (x, z) => (x < -.5 || x > 1.8 || Math.abs(z) > Gw(x) ? -1 : solve(a => ghS(x, a), Math.abs(z)));

export function sdPoly(P, r) { // rounded polygon distance, negative inside
  return (x, y) => { let d = 1e9, s = 1; const n = P.length; for (let i = 0, j = n - 1; i < n; j = i, i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey))), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by); const c1 = y >= P[i][1], c2 = y < P[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * Math.sqrt(d) - r; };
}
const cutY = tab([[-2.05, -.4], [-1.98, .1], [-1.9, .62], [-1.8, 1.3], [-.5, 1.3], [-.36, .96], [-.22, .74], [.0, .655], [.3, .625], [.62, .65], [.86, .745], [1.02, .85], [1.2, .9], [1.7, .9], [1.88, .84], [1.98, .6], [2.05, .1], [2.12, -.4]]);

export function buildBody(B, G2) {
  const out = p => V(0, p.y - .62, p.z), mir = T => T.map(t => t.map(v => ({ p: V(v.p.x, v.p.y, -v.p.z), n: V(v.n.x, v.n.y, -v.n.z), o: 1 })));
  let half = orient(grid(hull, 170, 64), p => V((p.x - X0) * .05, p.y - .6, p.z * .8 + .01));
  const cutEdges = [], arch = [], seam = [], front = [];
  const wheel = p => Math.min(Math.hypot(p.x + 1.55, p.y - .34), Math.hypot(p.x - 1.35, p.y - .34)) - (.395);
  half = clip(half, wheel, arch);
  half = clip(half, p => (p.y > .7 ? p.y - ghY(p.x, p.z) : 1), seam);
  half = clip(half, p => (p.x < -1.9 ? sdPoly([[-.3, .44], [.3, .44], [.36, .52], [.3, .62], [-.3, .62], [-.36, .52]], .04)(p.z, p.y) : 1), front);
  const door = sdPoly([[-.04, .34], [.8, .34], [.88, .5], [.88, 1.2], [-.1, 1.2], [-.1, .45]], .05), hood = sdPoly([[-1.84, -.6], [-.55, -.6], [-.47, .0], [-.55, .6], [-1.84, .6]], .0);
  const lid = (p) => Math.max(sdPoly([[1.55, -.5], [2.06, -.44], [2.06, .44], [1.55, .5]], .03)(p.x, p.z), .60 - p.y);
  const bonnet = (p) => Math.max(sdPoly([[-1.88, -.34], [-.50, -.47], [-.50, .47], [-1.88, .34]], .03)(p.x, p.z), .8 - p.y);
  const lines = [[p => Math.max(door(p.x, p.y), .3 - Math.abs(p.z))], [lid], [bonnet]].map(a => a[0]);
  const g = .0035, panels = (T) => { let rest = T; const R = []; for (const l of lines) { R.push(clip(rest, p => -l(p) - g)); rest = clip(rest, p => l(p) - g); } R.push(rest); return R; };
  // far side stays whole; near side gets the display cut
  const near = clip(half, p => Math.max(p.y - cutY(p.x), -.02 - p.z), cutEdges);
  for (const T of [...panels(near), ...panels(mir(half))]) if (T.length) B.add('paint', triGeo(T));
  B.add('paint', trim(arch.filter(e => e[0].p.y < cutY(e[0].p.x) === false), .011, { step: .03 }));
  const mE = L => mir(L); B.add('paint', trim(mE(arch), .011, { step: .03 }));
  // hood was cut on the centre line, so close its red edge there too
  const farEdge = []; clip(mir(half), p => -p.z - .0005, farEdge);
  const hoodEdge = farEdge.filter(e => e[0].p.y > .7 && e[0].p.x > -1.84 && e[0].p.x < -.4);
  B.add('cut', trim(cutEdges, .0085, { step: .028, rad: 8 })); B.add('cut', lip(cutEdges, .028));
  B.add('cut', trim(hoodEdge, .0085, { step: .03, rad: 8 })); B.add('cut', lip(hoodEdge, .028));
  // greenhouse
  let cab = orient(grid(cabin, 110, 44), p => V((p.x - .6) * .3, p.y - .75, p.z));
  cab = clip(cab, p => p.y - hullY(p.x, p.z) + .002);
  const w1 = sdPoly([[.03, .945], [.31, 1.235], [.55, 1.245], [.55, .945]], .025), w2 = sdPoly([[.65, .945], [.65, 1.24], [.86, 1.205], [1.12, 1.03], [1.15, .955]], .025), ws = sdPoly([[-.47, 1.045], [.47, 1.045], [.37, 1.25], [-.37, 1.25]], .045), bl = sdPoly([[-.33, 1.04], [.33, 1.04], [.29, 1.22], [-.29, 1.22]], .045);
  const crown = (p, w, k) => p.y - k * (1 - Math.min(1, (p.z / w) ** 2)) * THREE.MathUtils.smoothstep(p.y, 1.05, 1.27); // header rises towards the middle of the glass
  const wins = [p => (Math.abs(p.z) > .3 ? w1(p.x, p.y) : 1), p => (Math.abs(p.z) > .3 ? w2(p.x, p.y) : 1), p => (p.x < .36 ? ws(p.z, crown(p, .42, .075)) : 1), p => (p.x > .9 ? bl(p.z, crown(p, .34, .05)) : 1)];
  let shell = cab; const wedge = wins.map(() => []);
  wins.forEach((w, i) => { const pane = clip(cab, p => -w(p)); shell = clip(shell, p => w(p), wedge[i]); const inset = pane.map(t => t.map(v => ({ ...v, p: v.p.clone().addScaledVector(v.n, -.006) }))); B.add('glass', [triGeo(inset), triGeo(mir(inset))]); });
  B.add('paint', [triGeo(shell), triGeo(mir(shell))]);
  for (const w of wedge.slice(0, 2)) B.add('chrome', [...trim(w, .0065, { step: .02 }), ...trim(mir(w), .0065, { step: .02 })]);
  for (const w of wedge.slice(2)) { const full = [...w, ...mir(w)]; B.add('rubber', trim(full, .009, { step: .025 })); B.add('chrome', trim(full, .0045, { step: .025, lift: .008 })); }
  B.add('paint', [...trim(seam.filter(e => e[0].p.y > cutY(e[0].p.x) || e[0].p.z < 0), .006, { step: .03 }), ...trim(mir(seam), .006, { step: .03 })]);

  // brightwork ----------------------------------------------------------------
  const surf = (x, y, z) => { // outward point on the hull side at height y
    let a = 0, b = .5; const s = Math.sign(z) || 1, u = Math.acos(Math.max(-1, Math.min(1, (X0 - x) / LH))) / Math.PI; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; hull(u, m).y < y ? a = m : b = m; } const p = hull(u, (a + b) / 2); p.z *= s; return p; };
  for (const s of [1, -1]) { const L = []; for (let i = 0; i <= 40; i++) { const x = -2.02 + 4.04 * i / 40, y = .735 - .018 * Math.sin(i / 40 * Math.PI) + .0 * x; if (s > 0 && y < cutY(x) + .012) { if (L.length > 3) B.add('chrome', tube(L.splice(0).map(p => p.toArray()), .0055, { rad: 8 })); L.length = 0; continue; } const p = surf(x, y, s); p.z += s * .008; L.push(p); } if (L.length > 3) B.add('chrome', tube(L.map(p => p.toArray()), .0055, { rad: 8 })); }
  // handles, lamps, bumpers, grille
  for (const s of [1, -1]) { const h = surf(.74, .775, s); B.add('chrome', [rod(V(.66, .775, h.z + s * .02), V(.81, .775, h.z + s * .02), .008), rod(V(.79, .775, h.z - s * .02), V(.79, .775, h.z + s * .02), .007), at(lathe([[0, 0], [0, .016], [s * .008, .014], [s * .01, 0]], { axis: 'z', seg: 20, bevel: .001 }), .79, .775, h.z)]);
    const q = V(-2.02, .69, s * .545);
    B.add('chrome', at(lathe([[-.05, .098], [.0, .102], [.03, .098], [.035, .086], [.02, .084], [-.05, .084]], { axis: 'x', seg: 48, bevel: .003, closed: true }), 0, 0, 0, 0, Math.PI, 0).translate(q.x, q.y, q.z));
    B.add('paint', at(lathe([[-.16, .05], [-.05, .098], [.0, .1]], { axis: 'x', seg: 40 }), 0, 0, 0, 0, Math.PI, 0).translate(q.x, q.y, q.z));
    B.add('chrome', at(lathe([[.02, .083], [-.03, .06], [-.05, .02], [-.05, 0]].reverse(), { axis: 'x', seg: 36 }), 0, 0, 0, 0, Math.PI, 0).translate(q.x, q.y, q.z));
    B.add('bulb', at(new THREE.SphereGeometry(.024, 18, 12), q.x - .005, q.y, q.z)); B.add('lens', at(lathe([[.022, .085], [.04, .07], [.052, .035], [.056, 0]], { axis: 'x', seg: 36 }), 0, 0, 0, 0, Math.PI, 0).translate(q.x, q.y, q.z));
    B.add('chrome', at(lathe([[0, .036], [.012, .04], [.02, .034], [.02, 0]], { axis: 'x', seg: 28, bevel: .002 }), 2.14, .64, s * .55)); B.add('tail', at(lathe([[.015, .03], [.034, .024], [.042, 0]], { axis: 'x', seg: 28 }), 2.14, .64, s * .55));
    B.add('chrome', at(lathe([[0, .024], [.01, .027], [.016, .022], [.016, 0]], { axis: 'x', seg: 28, bevel: .002 }), 2.155, .56, s * .54)); B.add('neonWarm', at(lathe([[.012, .019], [.026, .014], [.03, 0]], { axis: 'x', seg: 24 }), 2.155, .56, s * .54));
    B.add('chrome', [rod(V(-.08, .95, s * .69), V(-.12, 1.03, s * .745), .006), at(lathe([[-.03, 0], [-.026, .02], [-.005, .042], [.004, .044], [.004, 0]], { axis: 'x', seg: 28, bevel: .001 }), -.12, 1.05, s * .75)]); }
  const bump = (sx, x, y) => { const L = []; for (let i = 0; i <= 24; i++) { const t = (i / 24 - .5) * 2; L.push([x + sx * (-.0 - .30 * Math.pow(Math.abs(t), 3.2)), y, t * .76]); } return [tube(L, .036, { rad: 14, seg: 70 }), tube(L.map(p => [p[0] + sx * .012, p[1] - .055, p[2]]), .013, { rad: 10, seg: 70 }), ...[-.36, .36].map(z => at(lathe([[-.07, 0], [-.06, .022], [.0, .03], [.05, .022], [.075, 0]], { axis: 'y', seg: 20 }), x + sx * .028, y + .02, z))]; };
  B.add('chrome', bump(-1, -2.285, .41)); B.add('chrome', bump(1, 2.31, .42));
  B.add('chassis', [rod(V(-2.24, .41, -.3), V(-1.9, .36, -.3), .018), rod(V(-2.24, .41, .3), V(-1.9, .36, .3), .018), rod(V(2.28, .42, -.3), V(1.9, .36, -.3), .018)]);
  for (let i = 0; i < 9; i++) { const y = .435 + i * .024; const w = .36 - Math.abs(i - 4) * .012; B.add('chrome', tube([[-2.055, y, -w], [-2.125, y, -w * .55], [-2.14, y, 0], [-2.125, y, w * .55], [-2.055, y, w]], .0065, { rad: 8 })); }
  B.add('chrome', [...trim([...front, ...mir(front)], .012, { step: .03, rad: 10 })]);
  B.add('chassis', at(box(.02, .24, .8), -1.98, .53, 0));
  B.add('chrome', [tube([[-.2, .965, -.1], [-.12, 1.03, -.26], [-.02, 1.13, -.38]], .004), tube([[-.2, .965, .1], [-.12, 1.03, -.06], [-.02, 1.13, -.16]].map(p => p), .004)]);
}
