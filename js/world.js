// The set: a rain-wet garage forecourt at dusk, with a moving-belt road under the car.
import * as THREE from 'three';
import * as K from './kit.js';
import { G, flow } from './mats.js';
const { V, lathe, box, at, rod, tube, bolt, plate, rect, poly, withHoles } = K, PI = Math.PI;
export const SUN = V(-.62, .40, -.68).normalize();
export const BELT = { x: 3.0, z: 1.22 };

export function skyMesh() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN }, night: { value: 0 }, time: G.time },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float night,time; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);} float fb(vec2 p){ float a=.5,r=0.; for(int i=0;i<5;i++){ r+=a*n(p); p=p*2.03+7.; a*=.5; } return r; }
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,sun),0.), hz=exp(-y*5.5);
      vec3 zen=vec3(.022,.05,.13), mid=vec3(.09,.17,.34), warm=vec3(1.45,.52,.17);
      vec3 c=mix(zen,mid,exp(-y*2.6)); float az=pow(max(dot(normalize(vec3(v.x,0.,v.z)+1e-5),normalize(vec3(sun.x,0.,sun.z))),0.),1.6); c+=warm*hz*(.18+.95*az); c+=vec3(1.5,.62,.24)*pow(s,7.)*.55+vec3(4.5,2.3,1.)*pow(s,90.);
      vec2 q=v.xz/(y+.13); float cl=smoothstep(.46,.8,fb(q*vec2(.8,2.1)+vec2(time*.004,3.)))*smoothstep(.02,.2,y); c=mix(c,mix(vec3(.10,.10,.17),vec3(1.6,.62,.32),clamp(az*exp(-y*2.2)*1.2,0.,1.)),cl*.72);
      vec3 ni=mix(vec3(.004,.007,.02),vec3(.022,.036,.075),hz)+vec3(.35,.45,.7)*pow(s,300.)*3.+vec3(.03,.045,.08)*pow(s,8.)+vec3(.018,.02,.03)*cl; c=mix(c,ni,night);
      vec2 g=v.xz/(1.+v.y)*190.; float st=step(.9965,h(floor(g)))*smoothstep(.5,.1,length(fract(g)-.5))*smoothstep(.1,.5,y); c+=st*(.25+1.*night)*(1.-cl);
      if(v.y<0.) c=mix(c,vec3(.03,.035,.04),smoothstep(0.,-.12,v.y)); gl_FragColor=vec4(c,1.); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

export function ground(tex) {
  const U = { ref: { value: null }, rm: { value: new THREE.Matrix4() }, on: { value: 0 }, belt: { value: 0 }, wet: { value: 1 }, gmap: { value: tex.grass.map } };
  const m = new THREE.MeshStandardMaterial({ map: tex.asphalt.map, normalMap: tex.asphalt.normalMap, roughness: 1, metalness: 0, envMapIntensity: .0 }); m.normalScale.setScalar(1);
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vW; uniform sampler2D ref,gmap; uniform mat4 rm; uniform float on,belt,wet; float pud,inB;
      float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);} \nvoid main() {`)
      .replace('#include <map_fragment>', `vec2 w=vW.xz; inB=step(abs(w.x),${BELT.x.toFixed(2)})*step(abs(w.y),${BELT.z.toFixed(2)}); vec2 q=vec2(w.x-belt*inB,w.y); vec2 gx=dFdx(w)/1.3, gy=dFdy(w)/1.3;
        vec4 sampledDiffuseColor=textureGrad(map,q/1.3,gx,gy); float big=nn(q*.7)*.55+nn(q*1.9+4.)*.3+nn(q*5.1)*.15;
        pud=smoothstep(.50,.64,big)*wet; pud=mix(pud,smoothstep(.56,.72,big)*.8*wet,inB); float seam=1.-inB*(1.-smoothstep(0.,.03,min(${BELT.z.toFixed(2)}-abs(w.y),1.)));
        vec3 g=textureGrad(gmap,w/1.7,gx,gy).rgb; float isG=smoothstep(-9.7,-10.3,w.y+.35*nn(w*1.3)); isG=max(isG,smoothstep(10.,10.6,length(vec2(max(abs(w.x)-2.,0.)*.72,max(w.y,0.)*1.05))+.4*nn(w*1.1)));
        float wear=smoothstep(.2,.55,sampledDiffuseColor.a*1.1-.35+.25*nn(q*9.)); 
        float dash=inB*smoothstep(.052,.046,abs(w.y-.98))*smoothstep(.0,.012,.30-abs(mod(q.x,1.05)-.5)); float wl=inB*smoothstep(.042,.037,abs(w.y+1.0));
        sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,vec3(1.1,.62,.03),dash*(1.-.8*wear*.7)); sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,vec3(.85,.84,.78),wl*(1.-.8*wear*.7));
        float bay=(1.-inB)*smoothstep(.05,.044,abs(abs(w.x-.7)-1.75))*step(-5.1,w.y)*step(w.y,-2.4); sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,vec3(.85,.84,.78),bay*(1.-.8*wear*.7));
        sampledDiffuseColor.rgb*=mix(.62,.34,pud)*seam; sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,g,isG); pud*=1.-isG; diffuseColor.rgb*=sampledDiffuseColor.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.95,clamp(sampledDiffuseColor.a*.62,.2,1.),wet*(1.-isG)),.045,pud);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN=textureGrad(normalMap,q/1.3,gx,gy).xyz*2.-1.; mapN.xy*=(1.-pud*.97)*.55; vec3 wN=normalize(vec3(mapN.x,1.4,-mapN.y)); normal=normalize((viewMatrix*vec4(wN,0.)).xyz);')
      .replace('#include <opaque_fragment>', `if(on>0.){ vec4 rc=rm*vec4(vW,1.); vec2 ru=rc.xy/rc.w+wN.xz*vec2(.055,.10)*(1.-.75*pud); float nv=clamp(dot(normalize(vViewPosition),(viewMatrix*vec4(0.,1.,0.,0.)).xyz),0.,1.); float F=.02+.98*pow(1.-nv,5.); float gl=mix(.42,1.,pud)*(1.-isG)*wet; float lod=mix(3.6,.0,pud); vec3 rf=textureLod(ref,ru,lod).rgb; if(pud<.99){ rf=mix((textureLod(ref,ru+vec2(0.,.012),lod).rgb+textureLod(ref,ru-vec2(0.,.012),lod).rgb+rf)/3.,rf,pud);} outgoingLight+=min(rf,vec3(14.))*min(F*1.25,1.)*gl*on; }\n#include <opaque_fragment>`); };
  const g = new THREE.PlaneGeometry(120, 120); g.rotateX(-PI / 2); const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.name = 'ground'; return { mesh: me, U };
}

function needleTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'); let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const twig = (x0, y0, a, L, w) => { const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L; x.strokeStyle = '#3a2a1c'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    for (let i = 0; i < L / 1.5; i++) { const t = i / (L / 1.5), px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t, nl = (11 + R() * 9) * (1 - t * .45), s = i % 2 ? 1 : -1, na = a + s * (.75 + R() * .4); const g = 60 + R() * 70; x.strokeStyle = `rgb(${g * .42 | 0},${g | 0},${g * .5 | 0})`; x.lineWidth = 1.7; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); x.stroke(); } };
  twig(128, 508, -PI / 2, 490, 5); for (let i = 0; i < 15; i++) { const y = 480 - i * 30, L = 118 * Math.sin(PI * (.16 + .8 * (1 - i / 15))) * (.85 + .3 * R()); for (const s of [-1, 1]) twig(128, y, -PI / 2 + s * (.95 + R() * .2), L, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function pineGeo(seed) {
  let sd = seed; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, P = [], N = [], U = [], H = 9;
  for (let y = 1.3; y < H - .1;) { const k = (y - 1.3) / (H - 1.3), L = (2.15 * Math.pow(1 - k, .82) + .14), n = k > .8 ? 5 : 7, a0 = R() * 6; for (let i = 0; i < n; i++) { const a = a0 + i / n * 2 * PI + R() * .4, l = L * (.72 + .45 * R()), w = l * .27, dr = -.16 - .32 * (1 - k) + R() * .12, d = [Math.cos(a), Math.sin(a)], s = [-d[1], d[0]]; const pt = (t, q) => [d[0] * l * t + s[0] * w * q, y + l * (dr * t + .22 * t * t) - Math.abs(q) * w * .35, d[1] * l * t + s[1] * w * q];
    for (let j = 0; j < 2; j++) for (const q of [0, 1]) { const t0 = j / 2, t1 = (j + 1) / 2, q0 = q - 1, q1 = q; const v = [[t0, q0], [t0, q1], [t1, q1], [t0, q0], [t1, q1], [t1, q0]]; for (const [t, qq] of v) { P.push(...pt(t, qq)); N.push(d[0] * .65 + s[0] * qq * .3, .75, d[1] * .65 + s[1] * qq * .3); U.push(.5 + qq * .5, t); } } } y += .24 + .2 * (1 - k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}

export function buildWorld(MT, scene, low) {
  const st = new K.Batch(MT), root = new THREE.Group(); scene.add(root);
  // trees -------------------------------------------------------------------------------------------
  let sd = 11; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, spots = [];
  const put = (x, z, s) => spots.push([x, z, s, R() * 6.28]);
  for (let i = 0; i < (low ? 46 : 74); i++) { const x = -24 + 48 * ((i * .618) % 1), z = -11.5 - 15 * R(); if (Math.abs(x + z * .15 + 6.4) < .0) continue; put(x, z, .75 + .65 * R()); }
  for (const [x, z, s] of [[-7.4, -5.6, .72], [-9.6, -7.6, 1], [-6.3, -8.9, .86], [-8.7, -2.6, .62], [-3.4, -10.4, .95], [-1.2, -10.9, .8], [-11.5, -4, 1.05], [11.6, -5.4, .85], [12.8, -2.2, 1], [-13, 1, 1], [14, 2.6, .9]]) put(x, z, s);
  for (let i = 0; i < 22; i++) { const a = .25 + 2.65 * i / 21; put(17 * Math.cos(a) * (1 + .3 * R()), 13 * Math.sin(a) * (1 + .3 * R()), .8 + .5 * R()); }
  const nt = needleTexture(), lm = new THREE.MeshStandardMaterial({ map: nt, alphaTest: .38, side: THREE.DoubleSide, roughness: .82, name: 'needles' }), q = new THREE.Object3D(), trunk = lathe([[0, .17], [.5, .13], [4, .085], [9, .01]], { axis: 'y', seg: 9 }); { const u = trunk.attributes.uv.array; for (let i = 0; i < u.length; i++) u[i] *= .5; }
  [17, 91].forEach((sdd, k) => { const L = spots.filter((_, i) => i % 2 === k), a = new THREE.InstancedMesh(pineGeo(sdd), lm, L.length), b = new THREE.InstancedMesh(trunk, MT.bark, L.length); L.forEach(([x, z, s, r], i) => { q.position.set(x, -.05, z); q.rotation.y = r; q.scale.setScalar(s); q.updateMatrix(); a.setMatrixAt(i, q.matrix); b.setMatrixAt(i, q.matrix); a.setColorAt(i, new THREE.Color().setHSL(.33 + .05 * R(), .12, .72 + .25 * R())); }); a.castShadow = b.castShadow = true; a.receiveShadow = true; a.frustumCulled = b.frustumCulled = false; a.name = b.name = 'pines'; root.add(a, b); });

  // belt road machine --------------------------------------------------------------------------------
  const bx = BELT.x, bz = BELT.z; st.add('steel', [-1, 1].flatMap(s => [at(box(2 * bx + .7, .03, .09, .006), 0, .006, s * (bz + .05)), at(box(.07, .03, 2 * bz + .2, .006), s * (bx + .33), .006, 0)])); for (let i = 0; i < 17; i++) for (const s of [-1, 1]) st.add('dark', at(bolt(.011, .009, 'y'), -3.2 + i * .4, .021, s * (bz + .05)));
  st.add('red', [-1, 1].map(s => at(box(2 * bx + .5, .012, .012, .003), 0, .022, s * (bz + .1)))); st.add('chassis', [-1, 1].map(s => at(box(.30, .01, 2 * bz, .002), s * (bx + .15), -.001, 0)));
  const drums = [-1, 1].map(s => { const g = new THREE.Group(), b = new K.Batch(MT); b.add('dark', lathe([[-bz + .02, 0], [-bz + .02, .15], [-bz + .04, .16], [bz - .04, .16], [bz - .02, .15], [bz - .02, 0]], { axis: 'z', seg: 48 })); for (let i = 0; i < 8; i++) b.add('ivory', at(box(.012, .004, 2 * bz - .12, .001), 0, .16, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(i * PI / 4))); b.build(g); g.position.set(s * (bx + .15), -.105, 0); root.add(g); return g; });

  const arc = (cx, cy, rx, ry, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
  const zf = -5.6;
  // garage: its own group, set back behind the car ------------------------------------------------------
  const garage = new THREE.Group(); garage.position.x = -1.9; root.add(garage); { const st = new K.Batch(MT);
  const gx0 = .3, gx1 = 9.3, hh = 3.35;
  const wallS = withHoles(poly([[gx0, 0], [1.0, 0], [1.0, 2.55], [4.2, 2.55], [4.2, 0], [gx1, 0], [gx1, hh], [gx0, hh]], 0), rect(5.0, .75, 8.7, 2.45, .05, true));
  for (const [m, d] of [['neonCyan', .0], ['neonRed', .11]]) { const o = d, y = 2.72 + o; st.add(m, [rod(V(.90 - o, .0, zf + .05), V(.90 - o, 2.60, zf + .05), .014, 8), rod(V(4.30 + o, .0, zf + .05), V(4.30 + o, 2.60, zf + .05), .014, 8)]); }
  st.add('tile', at(plate(wallS, .22, .004), 0, 0, zf)); st.add('ivory', [at(box(gx1 - gx0 + .5, .16, .9, .06), (gx0 + gx1) / 2, 2.78, zf + .28), at(box(gx1 - gx0 + .24, .5, .3, .05), (gx0 + gx1) / 2, 3.45, zf - .02)]); st.add('red', [at(box(gx1 - gx0 + .52, .035, .92, .012), (gx0 + gx1) / 2, 2.775, zf + .285), at(box(gx1 - gx0 + .27, .05, .33, .012), (gx0 + gx1) / 2, 3.24, zf - .02), at(box(.72, .32, .02, .005), .64, .16, zf + .012), at(box(5.1, .32, .02, .005), 6.76, .16, zf + .012)]);
  st.add('neonCyan', rod(V(gx0 - .1, 3.63, zf + .17), V(gx1 + .1, 3.63, zf + .17), .016, 8)); st.add('neonRed', rod(V(gx0 - .2, 2.665, zf + .72), V(gx1 + .2, 2.665, zf + .72), .017, 8));
  st.add('chassis', [at(box(3.3, .09, .12, .01), 2.6, 2.58, zf + .02), at(box(.09, 2.6, .12, .01), .97, 1.3, zf + .02), at(box(.09, 2.6, .12, .01), 4.23, 1.3, zf + .02), ...[5.0, 6.23, 7.47, 8.7].map(x => at(box(.06, 1.72, .09, .01), x, 1.6, zf)), ...[.75, 2.45, 2.0].map(y => at(box(3.72, .055, .09, .01), 6.85, y, zf))]);
  // inside the bay: lit back wall, bench, tool board, lamp, oil drums, tyres
  st.add('concrete', [at(box(3.7, 2.8, .1, .01), 2.6, 1.4, zf - 3.6), at(box(.1, 2.8, 3.6, .01), .8, 1.4, zf - 1.9), at(box(.1, 2.8, 3.6, .01), 4.4, 1.4, zf - 1.9), at(box(3.7, .08, 3.6, .01), 2.6, 2.75, zf - 1.9), at(box(9.0, .1, 4.2, .01), 4.8, 3.2, zf - 2.2)]);
  st.add('walnut', [at(box(2.4, .07, .6, .01), 2.8, .92, zf - 3.2), at(box(2.4, .9, .03, .004), 2.8, 1.65, zf - 3.53)]); st.add('green', [at(box(.5, .85, .5, .02), 1.9, .45, zf - 3.2), at(box(.5, .85, .5, .02), 3.7, .45, zf - 3.2), at(box(.62, 1.05, .45, .03), 3.95, .55, zf - .75), ...[0, 1, 2, 3].map(i => at(box(.56, .008, .02, .002), 3.95, .28 + i * .22, zf - .52))]);
  for (let i = 0; i < 13; i++) { const x = 1.75 + i * .17, l = .16 + .1 * ((i * 7) % 5) / 4; st.add('chrome', [rod(V(x, 1.92, zf - 3.49), V(x, 1.92 - l * 1.6, zf - 3.49), .011, 8), at(lathe([[-.008, .008], [-.008, .026], [.008, .026], [.008, .008]], { axis: 'z', seg: 12, closed: true }), x, 1.93, zf - 3.49), at(lathe([[-.008, .01], [-.008, .03], [.008, .03], [.008, .01]], { axis: 'z', seg: 12, closed: true }), x, 1.92 - l * 1.7, zf - 3.49)]); }
  const ty = lathe([[-.09, .2], [-.095, .29], [-.07, .33], [.07, .33], [.095, .29], [.09, .2]], { axis: 'y', seg: 40, closed: true, bevel: .015 }); for (let i = 0; i < 4; i++) st.add('rubber', at(ty, 1.32, .1 + i * .19, zf - .6)); for (let i = 0; i < 3; i++) st.add('rubber', at(ty, 4.62, .1 + i * .19, zf + .42));
  const drumG = lathe([[0, 0], [0, .27], [.02, .285], [.3, .28], [.32, .29], [.34, .28], [.56, .28], [.58, .29], [.6, .28], [.86, .285], [.88, .27], [.87, 0]], { axis: 'y', seg: 40 }); st.add('red', at(drumG, 8.95, 0, zf + .55)); st.add('green', at(drumG, 9.2, 0, zf + 1.18));
  st.add('bulb', [at(box(1.7, .03, .12, .01), 2.6, 2.62, zf - 1.7), at(box(1.7, .03, .12, .01), 2.6, 2.62, zf - 2.9)]); st.add('window', at(new THREE.PlaneGeometry(3.7, 1.72), 6.85, 1.6, zf - .6)); st.add('dark', [...[0, 1, 2, 3, 4, 5, 6].map(i => at(box(.16 + .1 * (i % 3), .2 + .14 * ((i * 5) % 4), .1, .01), 5.35 + i * .5, 1.0, zf - .5)), at(box(3.6, .05, .16, .006), 6.85, .87, zf - .5), at(box(3.6, .035, .14, .006), 6.85, 1.62, zf - .5), ...[0, 1, 2, 3, 4].map(i => at(box(.13, .16 + .05 * (i % 2), .09, .02), 5.5 + i * .62, 1.73, zf - .5))]); st.add('glass', at(new THREE.PlaneGeometry(3.7, 1.7), 6.85, 1.6, zf - .02));
  for (const x of [.65, 4.6, 8.95]) { st.add('dark', [tube([[x, 2.35, zf + .02], [x, 2.55, zf + .2], [x, 2.5, zf + .42], [x, 2.36, zf + .44]], .011), at(lathe([[0, .02], [0, .03], [-.05, .05], [-.09, .15], [-.10, .15], [-.055, .04]].reverse(), { axis: 'y', seg: 30, closed: true }), x, 2.38, zf + .44)]); st.add('bulb', at(new THREE.SphereGeometry(.035, 16, 10), x, 2.3, zf + .44)); }
  // lettering in bent glass tube
  const L = { G: [[...arc(.5, .5, .38, .5, .9, 2 * PI - .35), [.9, .46], [.56, .46]]], A: [[[.06, 0], [.5, 1], [.94, 0]], [[.24, .36], [.76, .36]]], R: [[[.14, 0], [.14, 1], [.5, 1], ...arc(.52, .75, .32, .25, PI / 2, -PI / 2, 10), [.14, .5]], [[.48, .5], [.88, 0]]], E: [[[.84, 1], [.14, 1], [.14, 0], [.84, 0]], [[.14, .52], [.68, .52]]] };
  [...'GARAGE'].forEach((c, i) => L[c].forEach(s => { for (const [r, m, dz] of [[.019, 'neonRed', 0]]) { const P = s.map(([a, b]) => V(5.0 + i * .62 + a * .5, 3.80 + b * .62, zf + .2)), cv = new THREE.CurvePath(); for (let k = 0; k < P.length - 1; k++) cv.add(new THREE.LineCurve3(P[k], P[k + 1])); st.add(m, new THREE.TubeGeometry(cv, P.length * 5, r, 8)); st.add(m, P.map(p => new THREE.SphereGeometry(r, 8, 6).translate(p.x, p.y, p.z))); } }));
  st.add('chassis', [at(box(3.9, .03, .03, .004), 6.85, 3.86, zf + .14), at(box(3.9, .03, .03, .004), 6.85, 4.34, zf + .14), ...[0, 1, 2, 3, 4].map(i => at(box(.03, .85, .03, .004), 5.05 + i * .9, 4.05, zf + .12))]);
  st.build(garage); }

  // pylon sign: a neon piston that keeps time with the real one -------------------------------------
  const px = -3.3, pz = -4.4, DY = 1.15; st.add('steel', [rod(V(px - .32, 0, pz), V(px - .32, 1.4, pz), .035, 16), rod(V(px + .32, 0, pz), V(px + .32, 1.4, pz), .035, 16)]); st.add('concrete', at(box(1.1, .16, .5, .02), px, .06, pz)); st.add('green', at(plate(poly([[-.62, 2.05], [.62, 2.05], [.62, 4.35], [-.62, 4.35]], .3), .16, .02), px, -DY, pz + .08)); st.add('ivory', at(plate(withHoles(poly([[-.66, 2.01], [.66, 2.01], [.66, 4.39], [-.66, 4.39]], .33), poly([[-.60, 2.07], [.60, 2.07], [.60, 4.33], [-.60, 4.33]], .28, true)), .2, .012), px, -DY, pz + .1));
  const nz = pz + .13, ln = (m, P, r = .016) => { const c = new THREE.CurvePath(), v = P.map(([x, y]) => V(px + x, y - DY, nz)); for (let k = 0; k < v.length - 1; k++) c.add(new THREE.LineCurve3(v[k], v[k + 1])); st.add(m, new THREE.TubeGeometry(c, v.length * 5, r, 8)); st.add(m, v.map(p => new THREE.SphereGeometry(r, 8, 6).translate(p.x, p.y, p.z))); };
  ln('neonCyan', [[-.32, 3.1], [-.32, 4.0], ...arc(0, 4.0, .32, .1, PI, 0, 8), [.32, 4.0], [.32, 3.1]]); ln('neonCyan', arc(0, 2.52, .27, .27, 0, 2 * PI, 28));
  const nP = new THREE.Group(); { const b = new K.Batch(MT), t = (P) => { const v = P.map(([x, y]) => V(x, y, 0)), c = new THREE.CurvePath(); for (let k = 0; k < v.length - 1; k++) c.add(new THREE.LineCurve3(v[k], v[k + 1])); b.add('neonRed', new THREE.TubeGeometry(c, v.length * 5, .017, 8)); b.add('neonRed', v.map(p => new THREE.SphereGeometry(.017, 8, 6).translate(p.x, p.y, p.z))); }; t([[-.26, 0], [-.26, .3], [.26, .3], [.26, 0], [-.26, 0]]); t([[-.26, .21], [.26, .21]]); b.build(nP); } nP.position.set(px, 3.2 - DY, nz); root.add(nP);
  const nR = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, 1, 8), MT.neonWarm); nR.position.z = nz; root.add(nR);

  // tall-glass petrol pump ---------------------------------------------------------------------------
  { const x = 4.35, z = -2.75; st.add('concrete', at(box(1.5, .14, .8, .03), x, .06, z)); st.add('red', at(lathe([[.13, 0], [.13, .25], [.2, .25], [.24, .2], [.3, .165], [1.12, .15], [1.18, .2], [1.24, .215], [1.24, 0]], { axis: 'y', seg: 48, bevel: .008 }), x, 0, z)); st.add('brass', [at(lathe([[1.24, .2], [1.24, .225], [1.29, .225], [1.29, .19]], { axis: 'y', seg: 48, closed: true }), x, 0, z), at(lathe([[2.0, .19], [2.0, .225], [2.05, .225], [2.09, .18], [2.17, .1], [2.2, .1], [2.2, 0]], { axis: 'y', seg: 48 }), x, 0, z), ...[0, 1, 2, 3].map(i => rod(V(x + .2 * Math.cos(i * PI / 2 + .5), 1.28, z + .2 * Math.sin(i * PI / 2 + .5)), V(x + .2 * Math.cos(i * PI / 2 + .5), 2.02, z + .2 * Math.sin(i * PI / 2 + .5)), .009, 10))]);
    st.add('glass', at(lathe([[1.28, .182], [2.02, .182]], { axis: 'y', seg: 40 }), x, 0, z)); st.add('amber', at(lathe([[1.29, 0], [1.29, .168], [1.82, .168], [1.82, 0]], { axis: 'y', seg: 40 }), x, 0, z)); st.add('globe', at(new THREE.SphereGeometry(.17, 30, 22), x, 2.36, z)); st.add('rubber', tube([[x + .14, 1.1, z + .06], [x + .34, 1.0, z + .12], [x + .38, .55, z + .16], [x + .25, .36, z + .2], [x + .2, .62, z + .2], [x + .17, .84, z + .12]], .019)); st.add('brass', rod(V(x + .17, .84, z + .12), V(x + .15, 1.02, z + .13), .017)); for (let i = 0; i < 5; i++) st.add('ivory', at(box(.02, .008, .05, .002), x + .19, 1.35 + i * .13, z)); }
  // kerb, posts
  st.add('concrete', at(box(26, .14, .22, .02), 0, .04, -9.85)); for (let i = 0; i < 6; i++) { const x = -11.5 + i * 1.9; if (x > -1.5) continue; st.add('ivory', at(lathe([[0, 0], [0, .06], [.75, .055], [.8, .03], [.8, 0]], { axis: 'y', seg: 18 }), x, 0, -9.3)); st.add('neonWarm', at(lathe([[-.004, 0], [-.004, .028], [.01, .024], [.012, 0]], { axis: 'z', seg: 16 }), x, .62, -9.24)); }
  st.build(root); root.traverse(o => { if (o.isMesh && ['bulb', 'window', 'globe', 'neonRed', 'neonCyan', 'neonWarm', 'glass', 'amber'].includes(o.name)) o.castShadow = false; });

  // lights -------------------------------------------------------------------------------------------
  const sun = new THREE.DirectionalLight(0xffa766, 2.9); sun.position.copy(SUN).multiplyScalar(26); sun.castShadow = true; const c = sun.shadow.camera; c.left = -9; c.right = 9; c.top = 8.5; c.bottom = -5.5; c.near = 2; c.far = 48; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .018; scene.add(sun, sun.target);
  const key = new THREE.SpotLight(0xffeeda, 150, 16, .50, .55, 2); key.position.set(-1.9, 4.7, 5.4); key.target.position.set(-.05, .45, 0); key.castShadow = true; key.shadow.mapSize.setScalar(low ? 1024 : 2048); key.shadow.camera.near = 3; key.shadow.camera.far = 11; key.shadow.bias = -.0004; key.shadow.normalBias = .008; key.shadow.radius = 2.2; scene.add(key, key.target);
  const pt = (c, i, d, x, y, z) => { const l = new THREE.PointLight(c, i, d, 2); l.position.set(x, y, z); scene.add(l); return l; };
  const neon = [pt(0xff3a22, 15, 11, 4.3, 3.2, zf + 1.5), pt(0x2fc4ff, 14, 9, px, 2.1, pz + .8), pt(0xffc080, 26, 10, .7, 2.1, zf - .6), pt(0xffe2b8, 5, 5, 4.35, 2.4, -2.5)];
  return { root, drums, sun, key, neon, sign(y, th) { nP.position.y = 3.08 - DY + y * 5.2; const a = [px + .2 * Math.sin(th), 2.52 - DY + .2 * Math.cos(th)], b = [px, nP.position.y + .02], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); nR.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, nz); nR.scale.y = l; nR.rotation.z = -Math.atan2(dx, dy); } };
}

// Planar reflection: the scene drawn again from below the wet surface, with mips for rough patches
export class Mirror {
  constructor(U, low) { this.U = U; this.cam = new THREE.PerspectiveCamera(); this.rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: low ? 0 : 2 }); U.ref.value = this.rt.texture; }
  size(w, h) { this.rt.setSize(w, h); }
  render(renderer, scene, cam, hide) {
    const c = this.cam, n = V(0, 1, 0), wp = cam.getWorldPosition(V()), d = cam.getWorldDirection(V()), up = V(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
    c.position.set(wp.x, -wp.y, wp.z); d.y *= -1; c.up.set(up.x, -up.y, up.z); c.lookAt(c.position.clone().add(d)); c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    this.U.rm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, V(0, .001, 0)).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const v = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); hide.forEach((o, i) => { o.visible = v[i]; });
  }
}
