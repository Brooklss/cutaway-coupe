import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LightProbeGridWebGL } from './probes.js';
import { forge } from './forge.js';
import { Batch, Q } from './kit.js';
import { G, patchChunks, makeMats } from './mats.js';
import { buildBody } from './body.js';
import { buildDrive, buildCabin, RATIO, FD, RW, OFF } from './drive.js';
import { skyMesh, ground, buildWorld, Mirror } from './world.js';
import { Post } from './post.js';
import { STAGES } from './stages.js';

const $ = i => document.getElementById(i), cfg = window.__cfg || {}, PI = Math.PI, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const coarse = matchMedia('(pointer:coarse)').matches, low = cfg.low ?? (coarse || (navigator.hardwareConcurrency || 8) < 5);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (t, p) => { $('loadText').textContent = t; $('loadBar').style.width = p + '%'; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };
const fail = m => { $('load').classList.add('bad'); $('loadText').textContent = m; };

async function boot() {
  const canvas = $('c'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); } catch { return fail('This browser can’t start 3D graphics (WebGL 2). Try a current version of Chrome, Safari or Firefox.'); }
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); $('load').hidden = false; fail('The graphics memory was reclaimed by the device. Reload the page to start again.'); });
  await step('Forging the metals, leather and asphalt', 8); patchChunks(); if (low) { Q.s = .66; Q.b = 1; }
  const tex = forge(renderer, low ? 512 : 1024, low ? 256 : 512, Math.min(8, renderer.capabilities.getMaxAnisotropy())), MT = makeMats(tex, low);
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x232c3c, .019); const cam = new THREE.PerspectiveCamera(24, 1, .08, 200); scene.add(cam);
  await step('Raising the garage and the pines', 22); const sky = skyMesh(); scene.add(sky); const gr = ground(tex); scene.add(gr.mesh); const world = buildWorld(MT, scene, low);
  await step('Machining the engine and driveline', 42); const car = new THREE.Group(); scene.add(car); const moving = new THREE.Group(); car.add(moving); const drive = buildDrive(MT, moving);
  await step('Pressing the bodywork and cutting it open', 62); { const b = new Batch(MT), g = new THREE.Group(); buildBody(b); buildCabin(b); b.build(g); car.add(g); g.traverse(o => { if (['glass', 'lens', 'bulb', 'tail', 'neonWarm', 'window'].includes(o.name)) o.castShadow = false; }); }

  const lamp = new THREE.PointLight(0xfff2e2, 0, 0, 2); scene.add(lamp); // hand lamp that follows the close-ups
  // ---- lighting: baked probe volume (two bounces), reflection probe, planar mirror ----
  const opt = { gi: true, mirror: true, rays: true, bloom: true, ao: true, exposure: 1.05, sunC: new THREE.Color(1, .53, .25) };
  const grid = new LightProbeGridWebGL(9, 2.8, 8.2, low ? 8 : 11, low ? 3 : 4, low ? 6 : 8); grid.position.set(.3, 1.42, -1.6); scene.add(grid);
  const none = new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1); none.type = THREE.HalfFloatType; none.format = THREE.RGBAFormat; none.needsUpdate = true;
  const total = grid.resolution.x * grid.resolution.y * grid.resolution.z; let bake = { pass: 0, i: 0, on: true }, giTex = null; const bakeOpts = { cubemapSize: 16, near: .05, far: 70 };
  const quiet = f => { const h = moving.children.filter(o => o.isGroup || o.isPoints || o.isInstancedMesh || o.material?.isShaderMaterial || o.material?.transparent), v = h.map(o => o.visible), on = gr.U.on.value, t = grid.texture; lamp.intensity = 0; h.forEach(o => { o.visible = false; }); gr.U.on.value = 0; if (giTex) grid.texture = giTex; f(); giTex = grid.texture; h.forEach((o, i) => { o.visible = v[i]; }); gr.U.on.value = on; };
  const bakeSome = n => { if (!bake.on) return; const c = Math.min(n, total - bake.i); quiet(() => grid.bake(renderer, scene, { ...bakeOpts, start: bake.i, count: c, pass: bake.pass })); bake.i += c; if (bake.i >= total) { bake.i = 0; bake.pass++; capture(); if (bake.pass > 2) bake.on = false; } };
  const pm = new THREE.PMREMGenerator(renderer); let env = null;
  function capture() { quiet(() => { car.visible = false; const bg = scene.environment; const e = pm.fromScene(scene, 0, .1, 120, { size: 256, position: new THREE.Vector3(-.1, 1.0, 1.5) }); scene.environment = e.texture; env?.dispose(); env = e; car.visible = true; }); }
  const relight = () => { bake = { pass: 0, i: 0, on: true }; };
  const night = on => { const S = sky.material.uniforms.night; S.value = on ? 1 : 0; world.sun.color.set(on ? 0x8fb4ff : 0xffa766); world.sun.intensity = on ? .9 : 2.9; world.key.intensity = on ? 95 : 150; world.neon.forEach((l, i) => { l.intensity = [16, 12, 26, 5][i] * (on ? 1.5 : 1); }); opt.sunC.set(...(on ? [.12, .2, .42] : [1, .53, .25])); scene.fog.color.set(on ? 0x0b1220 : 0x232c3c); opt.exposure = on ? 1.15 : 1.05; relight(); };
  scene.environment = null; await step('Bouncing the light', 78);
  quiet(() => grid.bake(renderer, scene, { ...bakeOpts, start: 0, count: 1, pass: 0 })); capture();

  world.sun.shadow.autoUpdate = false; world.sun.shadow.needsUpdate = true;
  const lite = low ? moving.children.filter(o => o.isGroup && !drive.wheels.includes(o)) : [];
  let tick = 0;
  const mirror = new Mirror(gr.U, low), post = new Post(renderer, low);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.minDistance = .5; ctl.maxDistance = 17; ctl.maxPolarAngle = PI / 2 - .012; ctl.enablePan = true; ctl.zoomSpeed = .8;

  // ---- simulation: one engine speed, everything else follows through real tooth counts ----
  const S = { th: .6, inA: 0, mA: 0, we: 0, clutch: 0, sel12: 0, sel34: -0, lev: 0, throttle: .32, t: 0, dt: 0, acc: 0 }, sim = { rpm: 2000, main: 0, gear: 3, next: 3, ph: 1, slow: 1 / 30, run: true, hold: false, belt: 0 };
  const SEL = g => [g === 1 ? 1 : g === 2 ? -1 : 0, g === 3 ? 1 : g === 4 ? -1 : 0], smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b); sim.main = sim.rpm / RATIO[3]; [S.sel12, S.sel34] = SEL(3);
  let from = SEL(3);
  const shift = g => { if (g === sim.next) return; from = [S.sel12, S.sel34]; sim.next = g; sim.ph = 0; ui(); };
  function advance(dt) {
    S.t += dt; G.time.value = S.t; if (sim.ph < 1) { sim.ph = Math.min(1, sim.ph + dt / 1.5); const p = sim.ph, to = SEL(sim.next), o = 1 - smooth(.25, .46, p), n = smooth(.5, .72, p); S.sel12 = from[0] * o + to[0] * n; S.sel34 = from[1] * o + to[1] * n; S.lev = lerp(from[1] ? 1 : from[0] ? -1 : 0, to[1] ? 1 : to[0] ? -1 : 0, smooth(.42, .55, p)); if (p > .5) sim.gear = sim.next; }
    const want = Math.max(sim.hold ? 1 : 0, sim.ph < 1 ? smooth(0, .2, sim.ph) * (1 - smooth(.74, .96, sim.ph)) : 0); S.clutch += (want - S.clutch) * Math.min(1, dt * 12);
    const rt = 800 + S.throttle * 4400; sim.rpm += (rt - sim.rpm) * Math.min(1, dt * 1.8); const r = RATIO[sim.gear], bite = 1 - smooth(.15, .75, S.clutch), before = sim.main;
    if (r) sim.main += (sim.rpm / r - sim.main) * Math.min(1, dt * 7 * bite); else sim.main *= Math.exp(-dt * .35);
    if (sim.hold && r) sim.main *= Math.exp(-dt * .12); S.acc = clamp((sim.main - before) / Math.max(dt, .001) * .00012, -.15, .15);
    const inp = r && sim.ph !== .5 ? sim.main * r : lerp(sim.rpm, sim.main, 0) * bite + (1 - bite) * sim.rpm * .4, k = sim.slow * 2 * PI / 60 * dt; S.we = sim.rpm * sim.slow * 2 * PI / 60; S.dt = dt; S.th += sim.rpm * k; S.inA += inp * k; S.mA += sim.main * k;
    const wa = S.mA / FD; sim.belt = wa * RW; gr.U.belt.value = sim.belt % (1.3 * 1.05 * 100); world.drums.forEach(d => { d.rotation.z = -sim.belt / .16; }); drive.update(S);
    world.sign(.05 * Math.cos(S.th) + Math.sqrt(.17 * .17 - (.05 * Math.sin(S.th)) ** 2) - .12, S.th);
  }

  // ---- camera ----
  let W = 1, H = 1, stage = 0, tw = null, fadeNow = 0, fadeTo = 0; const view = { top: 0, bot: 0 };
  function place(s) { const [x, y, z, w, h, az, el] = s.view, fw = W, fh = Math.max(120, H - view.top - view.bot), t = Math.tan(cam.fov * PI / 360), tall = fw / fh < 1.1; let ww = w, a = az, e = el, tx = x, ty = y;
    if (tall && s.id === 'car') { a = -34; e = 8; ww = 4.25; tx = -.02; ty = .74; }
    const d = Math.max(ww / 2 / (t * W / H), h * 1.15 / 2 / (t * fh / H)) + (tall && s.id === 'car' ? 0 : .1); const A = a * PI / 180, E = e * PI / 180; return { t: new THREE.Vector3(tx, ty, z), p: new THREE.Vector3(tx + d * Math.sin(A) * Math.cos(E), Math.max(.07, ty + d * Math.sin(E)), z + d * Math.cos(A) * Math.cos(E)) }; }
  const go = (i, now, side) => { stage = i; const s = STAGES[i], q = place(side ? { ...s, id: 'side' } : s); fadeTo = s.fade ? 1 : 0; if (now) { cam.position.copy(q.p); ctl.target.copy(q.t); ctl.update(); tw = null; fadeNow = fadeTo; } else tw = { k: 0, p0: cam.position.clone(), t0: ctl.target.clone(), ...q, d: calm ? .01 : 1.5 }; ui(); };
  ctl.addEventListener('start', () => { tw = null; tour = 0; ui(); });

  // ---- size and quality ----
  let scale = 1, cap = Math.min(devicePixelRatio || 1, low ? 1.6 : 2); const measure = () => { view.top = $('top').offsetHeight; view.bot = $('panel').offsetHeight; };
  function resize() { W = innerWidth; H = innerHeight; const pr = cap * scale, w = Math.max(2, Math.round(W * pr)), h = Math.max(2, Math.round(H * pr)); renderer.setPixelRatio(1); renderer.setSize(w, h, false); measure(); cam.aspect = W / H; cam.fov = W / H < 1 ? 32 : 24; cam.setViewOffset(W, H, 0, (view.bot - view.top) / 2, W, H); post.size(w, h); mirror.size(Math.max(2, Math.round(w * (low ? .5 : .6))), Math.max(2, Math.round(h * (low ? .5 : .6)))); drive.smoke.uniforms.px.value = h / Math.tan(cam.fov * PI / 360) / 2; }
  let rz; const onSize = () => { clearTimeout(rz); rz = setTimeout(() => { resize(); if (!moved) go(stage, true); }, 120); }; let moved = false; ctl.addEventListener('start', () => { moved = true; }); addEventListener('resize', onSize);

  // ---- labels ----
  const lab = $('labels'), svg = $('lines'); let showL = true, els = []; const pv = new THREE.Vector3();
  const mkLabels = () => { lab.replaceChildren(); svg.replaceChildren(); els = STAGES[stage].labels.map(l => { const d = document.createElement('span'); d.textContent = l[0]; lab.append(d); const n = document.createElementNS('http://www.w3.org/2000/svg', 'path'), c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 3); svg.append(n, c); return { d, n, c, l, w: 0 }; }); els.forEach(e => { e.w = e.d.offsetWidth; }); };
  const drawLabels = () => { const vis = showL && !(tw && tw.k < .82); lab.style.opacity = svg.style.opacity = vis ? 1 : 0; if (!vis) return; const used = []; for (const e of els) { pv.set(e.l[1], e.l[2], e.l[3]).project(cam); const x = (pv.x * .5 + .5) * W, y = (-pv.y * .5 + .5) * H, on = pv.z < 1 && x > -30 && x < W + 30 && y > view.top - 20 && y < H - view.bot + 20; e.d.style.visibility = on ? 'visible' : 'hidden'; e.n.style.display = e.c.style.display = on ? '' : 'none'; if (!on) continue;
    const m = W < 600 ? .8 : 1.1; let lx = clamp(x + e.l[4] * m, e.w / 2 + 8, W - e.w / 2 - 8), ly = clamp(y + e.l[5] * m, view.top + 16, H - view.bot - 18); for (let g = 0; g < 6; g++) { const hit = used.find(u => Math.abs(u.x - lx) < (u.w + e.w) / 2 + 6 && Math.abs(u.y - ly) < 27); if (!hit) break; ly = clamp(hit.y + (e.l[5] < 0 ? -28 : 28), view.top + 16, H - view.bot - 18); if (ly === hit.y) break; } used.push({ x: lx, y: ly, w: e.w });
    e.d.style.transform = `translate(${lx - e.w / 2}px,${ly - 13}px)`; e.n.setAttribute('d', `M${x} ${y}L${lx} ${ly + (ly < y ? 13 : -13)}`); e.c.setAttribute('cx', x); e.c.setAttribute('cy', y); } };

  // ---- interface ----
  const strip = $('strip'), stBtns = STAGES.map((s, i) => { const b = document.createElement('button'); b.textContent = s.name; b.id = 'st-' + s.id; b.onclick = () => { tour = 0; moved = false; go(i); }; strip.append(b); return b; });
  const gears = $('gears'); ['N', '1', '2', '3', '4'].forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-label', i ? 'Gear ' + n : 'Neutral'); b.onclick = () => shift(i); gears.append(b); });
  const cells = [1, 2, 3, 4].map(i => { const d = document.createElement('div'); d.innerHTML = `<b>${i}</b><span></span><i></i>`; $('strokes').append(d); return { d, s: d.children[1], f: d.children[2], k: -1 }; }), NAMES = ['Burn', 'Exhaust', 'Intake', 'Squeeze'];
  let tour = 0, last = -1;
  function ui() { const s = STAGES[stage]; $('name').textContent = s.name; $('text').textContent = s.text; stBtns.forEach((b, i) => { const on = i === stage; b.setAttribute('aria-pressed', on); }); if (last !== stage) { const b = stBtns[stage]; strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 + b.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' }); last = stage; mkLabels(); } [...gears.children].forEach((b, i) => b.setAttribute('aria-pressed', i === sim.next)); $('strokes').hidden = !s.strokes; $('tour').setAttribute('aria-pressed', !!tour); $('run').setAttribute('aria-pressed', !sim.run); $('run').setAttribute('aria-label', sim.run ? 'Pause' : 'Run'); $('run').classList.toggle('off', !sim.run); measure(); }
  $('thr').oninput = e => { S.throttle = e.target.value / 100; }; $('slow').oninput = e => { const n = Math.round(200 * Math.pow(.04, e.target.value / 100)); sim.slow = 1 / n; $('slowV').textContent = `1/${n} speed`; };
  const cl = $('clutch'), hold = v => { sim.hold = v; cl.setAttribute('aria-pressed', v); }; cl.onpointerdown = e => { cl.setPointerCapture?.(e.pointerId); hold(true); }; cl.onpointerup = cl.onpointercancel = () => hold(false); cl.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } }; cl.onkeyup = () => hold(false); cl.onblur = () => hold(false); cl.oncontextmenu = e => e.preventDefault();
  $('run').onclick = () => { sim.run = !sim.run; ui(); }; $('side').onclick = () => { moved = false; tour = 0; go(stage, false, true); const s = STAGES[stage].view, q = place({ id: 'side', view: [s[0], s[1], s[2], s[3], s[4], 0, 3] }); tw.p = q.p; tw.t = q.t; };
  $('tour').onclick = () => { tour = tour ? 0 : 7; if (tour) go((stage + 1) % STAGES.length); ui(); }; $('lab').onclick = e => { showL = !showL; e.currentTarget.setAttribute('aria-pressed', showL); }; $('set').onclick = () => { const o = $('sheet').hidden; $('sheet').hidden = !o; $('set').setAttribute('aria-expanded', o); }; $('close').onclick = () => { $('sheet').hidden = true; $('set').setAttribute('aria-expanded', false); $('set').focus(); };
  for (const k of ['gi', 'mirror', 'rays', 'bloom', 'ao']) $('o-' + k).onchange = e => { opt[k] = e.target.checked; }; $('o-coat').onchange = e => { const on = e.target.checked; for (const m of Object.values(MT)) if (m.clearcoat !== undefined && m.isMeshPhysicalMaterial && (m.userData.cc ??= m.clearcoat)) m.clearcoat = on ? m.userData.cc : .0001; };
  document.querySelectorAll('input[name=sky]').forEach(r => { r.onchange = () => night(r.value === 'night'); });
  const PAINT = [['Ivory', '#eadfc4'], ['Bottle green', '#0f3a2c'], ['Oxblood', '#6b0f12'], ['Petrol blue', '#0d3c55'], ['Butter', '#e0b23c']]; PAINT.forEach(([n, c], i) => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="paint" id="p${i}" ${i ? '' : 'checked'}><i style="background:${c}"></i>${n}`; l.firstChild.onchange = () => { MT.paint.color.set(c); MT.paint.metalness = i ? .35 : .12; relight(); }; $('paints').append(l); });
  addEventListener('keydown', e => { if (e.target.matches('input') || e.metaKey || e.ctrlKey) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { tour = 0; go((stage + (e.key === 'ArrowRight' ? 1 : STAGES.length - 1)) % STAGES.length); } else if (/^[0-4]$/.test(e.key)) shift(+e.key); else if (e.key === 'Escape') $('sheet').hidden = true; });

  // ---- frame ----
  let hud = 0; function frame(dt) {
    renderer.info.reset(); if (sim.run) advance(dt); if (tw) { tw.k = Math.min(1, tw.k + dt / tw.d); const e = tw.k < .5 ? 4 * tw.k ** 3 : 1 - (-2 * tw.k + 2) ** 3 / 2; cam.position.lerpVectors(tw.p0, tw.p, e); ctl.target.lerpVectors(tw.t0, tw.t, e); if (tw.k >= 1) tw = null; } ctl.update(); if (cam.position.y < .05) cam.position.y = .05;
    if (tour && !tw && (tour -= dt) <= 0) { tour = 7; go((stage + 1) % STAGES.length); }
    fadeNow += (fadeTo - fadeNow) * Math.min(1, dt * 3); drive.fade(fadeNow > .985 ? 1.1 : fadeNow < .01 ? 0 : fadeNow); drive.nearRear.traverse(o => { if (o.isMesh) o.castShadow = fadeNow < .5; });
    bakeSome(cfg.bake ?? (low ? 2 : 4)); if (giTex) grid.texture = opt.gi ? giTex : none;
    { const d = cam.position.distanceTo(ctl.target) * .55; lamp.position.lerpVectors(ctl.target, cam.position, .55); lamp.position.y += d * .45; lamp.position.x -= d * .3; lamp.intensity = 1.8 * d * d * clamp(1.5 - d / 2.4, .0, 1); }
    cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const au = renderer.shadowMap; gr.U.on.value = 0; if (low) { world.key.shadow.autoUpdate = tick++ % 2 === 0; }
    if (opt.mirror) { mirror.render(renderer, scene, cam, [gr.mesh, ...lite]); gr.U.on.value = 1; au.autoUpdate = false; }
    renderer.setRenderTarget(post.main); renderer.clear(); renderer.render(scene, cam); au.autoUpdate = true; post.run(cam, world.sun, opt, S.t);
    if (els.length !== STAGES[stage].labels.length) mkLabels(); drawLabels();
    if ((hud += dt) > .1) { hud = 0; $('rpm').textContent = (Math.round(sim.rpm / 10) * 10).toLocaleString('en'); $('kmh').textContent = Math.round(sim.main / FD * 2 * PI * RW * 60 / 1000); }
    if (STAGES[stage].strokes) cells.forEach((c, i) => { const v = drive.info.stroke[i], k = Math.min(3, Math.floor(v / 180)); if (k !== c.k) { c.k = k; c.d.dataset.k = k; c.s.textContent = NAMES[k]; } c.f.style.transform = `scaleX(${(v % 180) / 180})`; });
  }
  resize(); go(0, true); advance(.016); await step('Warming up', 92); frame(.016);
  let t0 = performance.now(), acc = 0, n = 0, good = 0; const loop = t => { if (!cfg.still) requestAnimationFrame(loop); if (document.hidden) { t0 = t; return; } const raw = t - t0; t0 = t; frame(Math.min(.05, Math.max(0, raw / 1000)));
    if (!bake.on && raw < 400) { acc += raw; if (++n === 40) { const a = acc / n; acc = n = 0; if (a > 27 && scale > .5) { scale = Math.max(.5, scale * (a > 45 ? .72 : .86)); good = 0; resize(); } else if (a < 14 && scale < 1 && ++good > 5) { scale = Math.min(1, scale * 1.12); good = 0; resize(); } } } };
  $('load').hidden = true; document.body.classList.add('ready'); if (!cfg.still) requestAnimationFrame(loop);
  window.__app = { frame, go, S, sim, opt, cam, ctl, renderer, bakeAll() { let g = 0; while (bake.on && g++ < 5000) bakeSome(16); }, shift, night, scene, MT, advance, resize, hide: () => { tw = null; } };
}
boot().catch(e => { console.error(e); fail('Something went wrong while building the scene. Reload the page to try again.'); });
