// Hard-surface modelling kit: bevelled lathes, cutaway lathes, gears, clipped panels, batching.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
export const Q = { s: 1, b: 2 }; // detail level: curve segments and bevel steps

function geo(pos, nor, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv || new Float32Array(pos.length / 3 * 2), 2));
  return g;
}
const AX = { x: (a, r, f) => [a, r * Math.cos(f), r * Math.sin(f)], y: (a, r, f) => [r * Math.cos(f), a, r * Math.sin(f)], z: (a, r, f) => [r * Math.cos(f), r * Math.sin(f), a] };

// Chamfer every hard corner of a profile, then hand the chamfer its neighbours' normals so it catches light like a real machined edge.
function bevelProfile(p, b, closed) {
  const n = p.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], c = p[i], d = p[(i + 1) % n];
    if ((!closed && (i === 0 || i === n - 1)) || c[1] < 1e-6 || !b) { out.push([c[0], c[1], 0]); continue; }
    const u = [c[0] - a[0], c[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    const cos = (u[0] * v[0] + u[1] * v[1]) / (lu * lv || 1);
    if (cos > .84) { out.push([c[0], c[1], 0]); continue; }
    const k = Math.min(b, lu * .42, lv * .42);
    out.push([c[0] - u[0] / lu * k, c[1] - u[1] / lu * k, 1], [c[0] + v[0] / lv * k, c[1] + v[1] / lv * k, 0]);
  }
  return out;
}
export function lathe(profile, { axis = 'x', seg = 32, bevel = .0025, from = 0, arc = 2 * PI, closed = false } = {}) {
  if (seg > 8) seg = Math.max(8, Math.round(seg * Q.s));
  const p = bevelProfile(profile, bevel, closed), n = p.length, m = closed ? n : n - 1, S = [];
  for (let i = 0; i < m; i++) { const a = p[i], b = p[(i + 1) % n], da = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(da, dr) || 1; S.push({ a, b, n: [-dr / l, da / l], ch: a[2], l }); }
  const pick = (i) => (closed ? S[(i + m) % m] : S[i]);
  for (let i = 0; i < m; i++) {
    const s = S[i], q = pick(i - 1), t = pick(i + 1);
    const join = (x, y) => (!y ? x.n : (x.n[0] * y.n[0] + x.n[1] * y.n[1] > .84 && !y.ch ? [(x.n[0] + y.n[0]) / 2, (x.n[1] + y.n[1]) / 2] : x.n));
    s.na = s.ch ? (q ? q.n : s.n) : join(s, q); s.nb = s.ch ? (t ? t.n : s.n) : join(s, t);
  }
  const P = [], N = [], U = [], f = AX[axis], flip = axis === 'y' ? 1 : -1; let w = 0;
  for (const s of S) {
    if (s.l < 1e-7) continue;
    for (let j = 0; j < seg; j++) {
      const f0 = from + arc * j / seg, f1 = from + arc * (j + 1) / seg;
      const c = [[s.a, s.na, f0, w], [s.b, s.nb, f0, w + s.l], [s.b, s.nb, f1, w + s.l], [s.a, s.na, f1, w]];
      for (const k of (flip < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3])) {
        const [pt, nn, ff, ww] = c[k]; P.push(...f(pt[0], pt[1], ff)); const l = Math.hypot(...nn) || 1; N.push(...f(nn[0] / l, nn[1] / l, ff)); U.push((ff / (2 * PI)) * 4, ww * 4);
      }
    }
    w += s.l;
  }
  return fixWinding(geo(P, N, U));
}
// make triangle winding agree with the stored normals
export function fixWinding(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array;
  const sw = (a, s, i, j) => { for (let k = 0; k < s; k++) { const t = a[i * s + k]; a[i * s + k] = a[j * s + k]; a[j * s + k] = t; } };
  for (let i = 0; i < p.length / 3; i += 3) {
    const o = i * 3, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    const d = (ay * bz - az * by) * (n[o] + n[o + 3] + n[o + 6]) + (az * bx - ax * bz) * (n[o + 1] + n[o + 4] + n[o + 7]) + (ax * by - ay * bx) * (n[o + 2] + n[o + 5] + n[o + 8]);
    if (d < 0) { sw(p, 3, i + 1, i + 2); sw(n, 3, i + 1, i + 2); sw(u, 2, i + 1, i + 2); }
  }
  return g;
}
// Half a turned part, opened towards the viewer (+z), plus its painted section faces.
export function cutLathe(profile, o = {}) {
  const axis = o.axis || 'x', shell = lathe(profile, { ...o, closed: true, from: PI, arc: PI, seg: o.seg || 20 });
  const pts = profile.map(([a, r]) => (axis === 'x' ? new THREE.Vector2(a, r) : new THREE.Vector2(r, a)));
  const s1 = new THREE.ShapeGeometry(new THREE.Shape(pts)), s2 = new THREE.ShapeGeometry(new THREE.Shape(pts.map(v => (axis === 'x' ? new THREE.Vector2(v.x, -v.y) : new THREE.Vector2(-v.x, v.y)))));
  return { shell, cut: [s1, s2].map(g => faceZ(g)) };
}
function faceZ(g) { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.normal.array; for (let i = 0; i < n.length; i += 3) { n[i] = n[i + 1] = 0; n[i + 2] = 1; } g.translate(0, 0, .0006); return fixWinding(g); }

export const box = (w, h, d, r = .004) => new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) < .013 ? 1 : Q.b, Math.min(r, w * .49, h * .49, d * .49));
export function poly(pts, r = 0, hole = false) {
  const s = hole ? new THREE.Path() : new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], c = pts[i], d = pts[(i + 1) % n], la = Math.hypot(a[0] - c[0], a[1] - c[1]), ld = Math.hypot(d[0] - c[0], d[1] - c[1]), rr = c[2] ?? r;
    const k = Math.min(rr, la * .48, ld * .48), p = [c[0] + (a[0] - c[0]) / la * k, c[1] + (a[1] - c[1]) / la * k], q = [c[0] + (d[0] - c[0]) / ld * k, c[1] + (d[1] - c[1]) / ld * k];
    i ? s.lineTo(...p) : s.moveTo(...p); if (k > 1e-6) s.quadraticCurveTo(c[0], c[1], ...q);
  }
  s.closePath(); return s;
}
export const rect = (x0, y0, x1, y1, r, hole) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], r, hole);
export const withHoles = (s, ...h) => { s.holes.push(...h); return s; };
// a plate whose front face sits at z=0 and which goes back by depth
export function plate(shape, depth, bevel = .002, curve = 10) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: curve });
  g.translate(0, 0, -depth + bevel); return g;
}
export const face = (shape, curve = 12) => faceZ(new THREE.ShapeGeometry(shape, curve));
export function rod(a, b, r, seg = 12, r2 = r) {
  const d = b.clone().sub(a), l = d.length(), g = lathe([[0, 0], [0, r], [l, r2], [l, 0]], { axis: 'y', seg, bevel: Math.min(.002, r * .3) });
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g;
}
export function tube(pts, r, { seg, rad = 10, closed = false, tension = .5 } = {}) {
  const c = pts instanceof THREE.Curve ? pts : new THREE.CatmullRomCurve3(pts.map(p => (p.isVector3 ? p : V(...p))), closed, 'catmullrom', tension);
  return new THREE.TubeGeometry(c, seg || Math.max(8, Math.round(c.getLength() / Math.max(.012, r) * Q.s)), r, Math.max(6, Math.round(rad * Q.s)), closed);
}
export const curve = (pts, t = .5) => new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', t);
export function bolt(r = .008, h = .007, axis = 'z') {
  const a = lathe([[0, 0], [0, r * 1.5], [.002, r * 1.5], [.002, 0]], { axis, seg: 14, bevel: .0006 }), b = lathe([[.002, 0], [.002, r * 1.12], [h, r * 1.12], [h, 0]], { axis, seg: 6, bevel: .001 });
  const n = flat(b); return join([a, n]);
}
export function flat(g) { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; }
export function join(list) {
  const P = [], N = [], U = [];
  for (let g of list) { if (g.index) g = g.toNonIndexed(); for (const v of g.attributes.position.array) P.push(v); for (const v of g.attributes.normal.array) N.push(v); for (const v of g.attributes.uv.array) U.push(v); }
  return geo(P, N, U);
}
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g = g.clone(); if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); return g; };

// Spur / helical gear about the x axis; tooth 0 is centred on +y (phi = 0) at x = 0
export function gear(N, m, w, { bore = .01, helix = 0, web = .45, layers = 5 } = {}) {
  const rp = N * m / 2, ra = rp + m * .95, rf = rp - m * 1.2, P = [], prof = [];
  for (let i = 0; i < N; i++) for (const [t, r] of [[-.5, rf], [-.33, rf], [-.265, rp - m * .35], [-.2, rp + m * .25], [-.11, ra], [.11, ra], [.2, rp + m * .25], [.265, rp - m * .35], [.33, rf]]) prof.push([(i + t) / N * 2 * PI, r]);
  const n = prof.length, tw = helix * w / rp, c = m * .3;
  const L = [[-w / 2, -c]]; for (let k = 0; k <= layers; k++) L.push([(-w / 2 + c) + (w - 2 * c) * k / layers, 0]); L.push([w / 2, -c]);
  const pt = (i, l) => { const [f, r] = prof[i % n], a = f + tw * (l[0] / w); return [l[0], (r + l[1]) * Math.cos(a), (r + l[1]) * Math.sin(a)]; };
  const q = (a, b, c2, d) => P.push(...a, ...b, ...c2, ...a, ...c2, ...d);
  for (let k = 0; k < L.length - 1; k++) for (let i = 0; i < n; i++) q(pt(i, L[k]), pt(i + 1, L[k]), pt(i + 1, L[k + 1]), pt(i, L[k + 1]));
  const rr = rf - m * 1.1, inner = (i, s) => { const f = prof[i % n][0] + tw * s * .5; return [s * w / 2, rr * Math.cos(f), rr * Math.sin(f)]; };
  for (let i = 0; i < n; i++) { q(pt(i, L[0]), inner(i, -1), inner(i + 1, -1), pt(i + 1, L[0])); q(pt(i, L.at(-1)), pt(i + 1, L.at(-1)), inner(i + 1, 1), inner(i, 1)); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals();
  const h = w / 2, e = w * web * .5, hub = Math.min(rr * .72, bore + .009);
  const body = lathe([[-h, bore], [-h, hub], [-e, hub + .002], [-e, rr - .002], [-h, rr], [h, rr], [e, rr - .002], [e, hub + .002], [h, hub], [h, bore]].filter((_, i) => i !== -1), { seg: 40, bevel: .0008 });
  return join([g, body]);
}
// Straight bevel ring / pinion teeth about an axis: teeth run between (a0,r0) and (a1,r1)
export function bevelTeeth(N, inner, outer, h, axis = 'x', back) {
  const P = [], f = AX[axis], d = [outer[0] - inner[0], outer[1] - inner[1]], l = Math.hypot(...d), nn = [-d[1] / l, d[0] / l], sg = back || 1;
  const q = (a, b, c, e) => P.push(...a, ...b, ...c, ...a, ...c, ...e);
  for (let i = 0; i < N; i++) {
    const A = (t, p, up, s) => f(p[0] + nn[0] * up * s * sg, p[1] + nn[1] * up * s * sg, (i + t) / N * 2 * PI), si = inner[1] / outer[1];
    const sec = (p, s) => [A(-.5, p, 0, s), A(-.3, p, 0, s), A(-.13, p, h, s), A(.13, p, h, s), A(.3, p, 0, s), A(.5, p, 0, s)];
    const a = sec(inner, si), b = sec(outer, 1); for (let k = 0; k < 5; k++) q(a[k], b[k], b[k + 1], a[k + 1]);
    q(a[1], a[2], a[3], a[4]); q(b[1], b[4], b[3], b[2]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}

// ---- panels: a surface grid cut exactly along an implicit line, returning the cut edges for trims ----
export function grid(fn, nu, nv) {
  const e = 1e-3, T = [], V0 = [];
  for (let i = 0; i <= nu; i++) { V0.push([]); for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, p = fn(u, v), du = fn(Math.min(1, u + e), v).sub(fn(Math.max(0, u - e), v)), dv = fn(u, Math.min(1, v + e)).sub(fn(u, Math.max(0, v - e))); let n = du.cross(dv); n = n.lengthSq() > 1e-16 ? n.normalize() : V(0, 1, 0); V0[i].push({ p, n }); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = V0[i][j], b = V0[i + 1][j], c = V0[i + 1][j + 1], d = V0[i][j + 1]; T.push([a, b, c], [a, c, d]); }
  return T;
}
export function orient(T, out) { for (const t of T) for (const v of t) if (!v.o) { v.o = 1; if (v.n.dot(out(v.p)) < 0) v.n.negate(); } return T; }
export function clip(T, f, edges) {
  const R = [], mix = (a, b, k) => ({ o: 1, p: a.p.clone().lerp(b.p, k), n: a.n.clone().lerp(b.n, k).normalize() });
  for (const t of T) {
    const d = t.map(v => f(v.p)), k = d.filter(x => x > 0).length;
    if (k === 3) { R.push(t); continue; } if (!k) continue;
    const o = [], cut = [];
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] > 0) o.push(t[i]); if ((d[i] > 0) !== (d[j] > 0)) { let a = t[i], b = t[j], da = d[i], db = d[j]; let s = da / (da - db); for (let q = 0; q < 2; q++) { const mm = mix(a, b, s), dm = f(mm.p); if (Math.abs(dm) < 1e-5) break; if ((dm > 0) === (da > 0)) { s = s + (1 - s) * dm / (dm - db); } else s = s * da / (da - dm); } const m = mix(a, b, s); o.push(m); cut.push(m); } }
    R.push([o[0], o[1], o[2]]); if (o.length === 4) R.push([o[0], o[2], o[3]]);
    if (edges && cut.length === 2) edges.push(cut);
  }
  return R;
}
export function triGeo(T) {
  const P = [], N = []; for (const t of T) for (const v of t) { P.push(v.p.x, v.p.y, v.p.z); N.push(v.n.x, v.n.y, v.n.z); }
  return fixWinding(geo(P, N));
}
export function chain(edges) {
  const key = v => `${Math.round(v.p.x * 2e4)},${Math.round(v.p.y * 2e4)},${Math.round(v.p.z * 2e4)}`, M = new Map(), used = new Set(), out = [];
  edges = edges.filter(e => key(e[0]) !== key(e[1]));
  edges.forEach((e, i) => e.forEach(v => { const k = key(v); M.has(k) ? M.get(k).push(i) : M.set(k, [i]); }));
  const walk = (i, v) => { const L = []; for (;;) { L.push(v); const n = (M.get(key(v)) || []).find(j => !used.has(j)); if (n === undefined) return L; used.add(n); v = key(edges[n][0]) === key(v) ? edges[n][1] : edges[n][0]; } };
  edges.forEach((e, i) => { if (used.has(i)) return; used.add(i); const a = walk(i, e[1]), b = walk(i, e[0]); const L = [...b.reverse(), ...a]; const closed = L.length > 4 && L[0].p.distanceTo(L.at(-1).p) < .012; out.push({ pts: L, closed }); });
  return out.filter(c => c.pts.length > 3);
}
function resample(c, step) { const o = [c.pts[0]]; for (const v of c.pts) if (v.p.distanceTo(o.at(-1).p) >= step) o.push(v); if (c.closed && o.length > 3 && o[0].p.distanceTo(o.at(-1).p) < step * .6) o.pop(); return o; }
// round trim along the cut edges
export function trim(edges, r, { step = .03, rad = 6, lift = 0, minLen = .1 } = {}) {
  const G = [];
  for (const c of chain(edges)) { const o = resample(c, step); if (o.length < 3 || o.length * step < minLen) continue; const cv = new THREE.CatmullRomCurve3(o.map(v => v.p.clone().addScaledVector(v.n, lift)), c.closed, 'centripetal'); G.push(new THREE.TubeGeometry(cv, Math.round(o.length * 1.6), r, rad, c.closed)); }
  return G;
}
// the visible thickness of a cut panel: a strip running inwards from the edge
export function lip(edges, depth, w = .006) {
  const P = [], N = [];
  for (const c of chain(edges)) { const o = resample(c, .02), n = o.length; for (let i = 0; i < (c.closed ? n : n - 1); i++) { const a = o[i], b = o[(i + 1) % n], a2 = a.p.clone().addScaledVector(a.n, -depth), b2 = b.p.clone().addScaledVector(b.n, -depth); const nn = b.p.clone().sub(a.p).cross(a.n).normalize(); for (const p of [a.p, b.p, b2, a.p, b2, a2]) { P.push(p.x, p.y, p.z); N.push(nn.x, nn.y, nn.z); } } }
  return P.length ? geo(P, N) : null;
}

// ---- batching: everything sharing a material in one rigid group becomes one draw call ----
export class Batch {
  constructor(mats) { this.m = mats; this.b = {}; }
  add(mat, g, keep = false) {
    for (let q of Array.isArray(g) ? g : [g]) {
      if (!q) continue; if (q.index) q = q.toNonIndexed();
      const M = this.m[mat]; if (!M) throw new Error('no material ' + mat);
      const b = this.b[mat] ||= { P: [], N: [], U: [] }, p = q.attributes.position.array, n = q.attributes.normal.array, u = q.attributes.uv?.array, s = 1 / (M.userData.tile || .5);
      for (let i = 0; i < p.length; i += 9) {
        const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
        const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx);
        for (let k = 0; k < 3; k++) {
          const o = i + k * 3, x = p[o], y = p[o + 1], z = p[o + 2]; b.P.push(x, y, z); b.N.push(n[o], n[o + 1], n[o + 2]);
          if (keep && u) b.U.push(u[o / 3 * 2], u[o / 3 * 2 + 1]); else if (nx >= ny && nx >= nz) b.U.push(z * s, y * s); else if (ny >= nz) b.U.push(x * s, z * s); else b.U.push(x * s, y * s);
        }
      }
    }
    return this;
  }
  cut(mat, c, x = 0, y = 0, z = 0, red = 'cut', sy = 1) { const f = g => { g = g.clone(); if (sy !== 1) g.scale(1, sy, 1); return g.translate(x, y, z); }; this.add(mat, f(c.shell)); this.add(red, c.cut.map(f)); return this; }
  build(group = new THREE.Group(), o = {}) {
    for (const [k, b] of Object.entries(this.b)) { const M = this.m[k], me = new THREE.Mesh(geo(b.P, b.N, b.U), M); me.name = k; me.castShadow = !M.transparent && o.cast !== false; me.receiveShadow = true; if (M.transparent) me.renderOrder = M.userData.order || 2; group.add(me); }
    this.b = {}; return group;
  }
}
