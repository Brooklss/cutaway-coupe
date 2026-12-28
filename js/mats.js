// Materials: one physically based recipe per real material, plus the glowing "flow" and combustion shaders.
import * as THREE from 'three';
export const G = { time: { value: 0 }, giSpec: { value: 1 }, backdrop: { value: 0 } };

export function patchChunks() {
  const C = THREE.ShaderChunk;
  C.roughnessmap_fragment = C.roughnessmap_fragment + `
#ifdef ROUGH_IN_MAP
  roughnessFactor = clamp( roughness * sampledDiffuseColor.a, .03, 1. );
#endif
#ifdef BACK_PRIMER
  if ( ! gl_FrontFacing ) { diffuseColor.rgb = vec3( .035, .036, .038 ); roughnessFactor = .8; }
#endif`;
  C.lights_physical_fragment += `
#if defined( BACK_PRIMER ) && defined( USE_CLEARCOAT )
  if ( ! gl_FrontFacing ) material.clearcoat = 0.;
#endif`;
  // With the probe grid active it supplies all diffuse bounce light, and the reflection map is dimmed wherever the probes say little light arrives.
  C.lights_fragment_maps = C.lights_fragment_maps
    .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', `vec3 envIrr = getIBLIrradiance( geometryNormal );
      #ifndef USE_LIGHT_PROBES_GRID
        iblIrradiance += envIrr * .12;
      #endif`)
    .replace('radiance += iblRadiance;', `float giOcc = 1.;
      #ifdef USE_LIGHT_PROBES_GRID
        giOcc = clamp( .12 + 1.05 * dot( irradiance, vec3( .333 ) ) / max( dot( envIrr, vec3( .333 ) ), 1e-3 ), .12, 1.25 );
      #endif
      radiance += iblRadiance * giOcc;`)
    .replace('clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', 'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * mix( 1., giOcc, .6 );');
}

export function makeMats(T, low) {
  const M = {};
  const std = (k, t, tile, o = {}, ns = 1) => {
    const { back, ...r } = o, Cls = (r.clearcoat || r.sheen || r.anisotropy) ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const m = new Cls({ roughness: 1, metalness: 0, ...(t ? T[t] : {}), ...r }); if (t) { m.defines = { ...(m.defines || {}), ROUGH_IN_MAP: '' }; m.normalScale.setScalar(ns); }
    if (back) { m.side = THREE.DoubleSide; m.defines.BACK_PRIMER = ''; } m.userData.tile = tile; m.name = k; return M[k] = m;
  };
  std('iron', 'iron', .22, { metalness: .55, color: 0xb9bcc0 });
  std('alu', 'alu', .25, { metalness: .9 });
  std('steel', 'steel', .16, { metalness: 1 });
  std('crank', 'steel', .12, { metalness: 1, color: 0xd6d9e0 });
  std('honed', 'honed', .12, { metalness: 1, side: THREE.DoubleSide });
  std('dark', 'dark', .15, { metalness: .95 });
  std('brass', 'brass', .14, { metalness: 1 });
  std('copper', 'copper', .14, { metalness: 1, side: THREE.DoubleSide });
  std('rubber', 'rubber', .3);
  std('tread', 'tread', 1, {}, 1.2);
  std('white', 'enamel', .2, { color: 0xd8d2c2, roughness: 1.5 });
  std('leather', 'leather', .32, { sheen: .4, sheenRoughness: .5, sheenColor: new THREE.Color(.5, .25, .12) });
  std('walnut', 'walnut', .55, { clearcoat: 1, clearcoatRoughness: .08 });
  std('oak', 'oak', .4, { clearcoat: .5, clearcoatRoughness: .25 });
  std('cut', 'enamel', .14, { color: 0xc41c10, clearcoat: 1, clearcoatRoughness: .06, side: THREE.DoubleSide });
  std('green', 'enamel', .16, { color: 0x23443c, clearcoat: .8, clearcoatRoughness: .15 });
  std('ivory', 'enamel', .3, { color: 0xe6ddc6, clearcoat: 1, clearcoatRoughness: .08 });
  std('red', 'enamel', .3, { color: 0x8e1410, clearcoat: 1, clearcoatRoughness: .08 });
  std('chassis', 'chassis', .35, { metalness: .25, clearcoat: .6, clearcoatRoughness: .25 });
  std('paint', 'paint', .7, { color: 0xeadfc4, metalness: .12, clearcoat: 1, clearcoatRoughness: .025, back: true });
  std('bakelite', 'enamel', .1, { color: 0x3a1408, clearcoat: 1, clearcoatRoughness: .1 });
  std('tweed', 'tweed', .22, { sheen: .6, sheenRoughness: .7, sheenColor: new THREE.Color(.4, .3, .2) });
  std('heat', 'heat', .3, { metalness: .9, side: THREE.DoubleSide });
  std('concrete', 'concrete', 1.6);
  std('tile', 'tile', 1.1, { clearcoat: .6, clearcoatRoughness: .08 });
  std('bark', 'bark', .9);
  M.chrome = Object.assign(new THREE.MeshStandardMaterial({ color: 0xe8ecf0, metalness: 1, roughness: .07, name: 'chrome' }));
  M.gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: .22 });
  const glass = (k, c, o, order = 6) => { const m = new THREE.MeshStandardMaterial({ color: c, metalness: 0, roughness: .03, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false, name: k });
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fr = pow( 1. - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 4. ); diffuseColor.a = clamp( ${o.toFixed(2)} + fr * .6, 0., .95 ); outgoingLight = totalDiffuse * ${o > .2 ? '.7' : '.12'} + totalSpecular / max( diffuseColor.a, .1 ) * ${o > .2 ? '.8' : '.8'};\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'glass-' + k; m.userData.order = order; return M[k] = m; };
  glass('glass', 0x9fb8b4, .08); glass('amber', 0xff8a1e, .3); glass('lens', 0xffffff, .16); glass('oil', 0xa86a12, .72, 3);
  const glow = (k, c, i) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) }); m.name = k; return M[k] = m; };
  glow('neonRed', 0xff2a16, 7); glow('neonCyan', 0x18c8ff, 5); glow('neonWarm', 0xffa02a, 5); glow('bulb', 0xffe0b0, 7); glow('tail', 0xff1206, 3.2); glow('window', 0xffb46a, 1.5); glow('globe', 0xfff0d8, 3); glow('tip', 0xbfd8ff, 0);
  return M;
}

// moving fluid: bright slugs that travel along a tube
export function flow(color, { len = 1, freq = 14, base = .35, gain = 2.2, shape = .5 } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) }, o: { value: 0 }, k: { value: 1 }, n: { value: len * freq } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN,vP; void main(){ vUv=uv; vN=normalMatrix*normal; vec4 p=modelViewMatrix*vec4(position,1.); vP=-p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform vec3 c; uniform float o,k,n; varying vec2 vUv; varying vec3 vN,vP; void main(){ float x=fract(vUv.x*n-o); float s=smoothstep(0.,.25,x)*smoothstep(${(shape + .35).toFixed(2)},${shape.toFixed(2)},x); float f=abs(dot(normalize(vN),normalize(vP))); gl_FragColor=vec4(c*(${base.toFixed(2)}+${gain.toFixed(2)}*s*k)*(.35+.65*f),1.); }` });
}
// one cylinder's charge: blue mixture, violet when squeezed, flame front, grey burnt gas
export function gasMat() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: 0 }, h: { value: .1 }, load: { value: 1 }, time: G.time },
    vertexShader: 'varying vec3 vP,vN,vL; void main(){ vL=position; vN=normalMatrix*normal; vec4 p=modelViewMatrix*vec4(position,1.); vP=-p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform float c,h,load,time; varying vec3 vP,vN,vL;
    float H(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float N(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(H(i),H(i+vec3(1,0,0)),f.x),mix(H(i+vec3(0,1,0)),H(i+vec3(1,1,0)),f.x),f.y),mix(mix(H(i+vec3(0,0,1)),H(i+vec3(1,0,1)),f.x),mix(H(i+vec3(0,1,1)),H(i+vec3(1)),f.x),f.y),f.z); }
    void main(){ vec3 q=vec3(vL.x,vL.y*h,vL.z); float n=N(q*70.+vec3(0.,time*2.,0.))*.6+N(q*160.-time)*.4; float f=abs(dot(normalize(vN),normalize(vP)));
      vec3 col; float a;
      if(c<180.){ float t=c/180.; float front=length(vec3(q.x,q.y-h,q.z)); float r=.012+c*.0022; float in_=smoothstep(r,r*.65,front+n*.02); float hot=exp(-t*2.3); vec3 fire=mix(vec3(1.,.16,.02),vec3(1.,.72,.28),clamp(hot*1.3*n+.15,0.,1.)); col=mix(vec3(.3,.14,.6),fire*(.7+12.*hot*n*load),in_); a=mix(.5,.35+.6*hot,in_); }
      else if(c<360.){ float t=(c-180.)/180.; col=mix(vec3(.5,.2,.08),vec3(.17,.14,.13),smoothstep(0.,.4,t))*(.5+n); a=.55-.12*t; }
      else if(c<540.){ float t=(c-360.)/180.; float swirl=N(vec3(q.x*60.,q.y*40.-time*6.,q.z*60.)); col=vec3(.1,.42,1.)*(.35+1.1*swirl)+vec3(1.,.55,.12)*step(.86,H(floor(q*230.+vec3(0.,time*26.,0.))))*smoothstep(.42,.1,length(fract(q*230.+vec3(0.,time*26.,0.)).xy-.5))*2.6; a=.5*smoothstep(0.,.12,t); }
      else { float t=(c-540.)/180.; col=mix(vec3(.1,.4,1.),vec3(.62,.2,1.),t)*(.45+.6*n)*(1.+1.1*t*t); a=.45+.3*t; }
      gl_FragColor=vec4(col,a*(.55+.45*f)); }` });
  m.userData.order = 4; return m;
}
export const dissolve = (m) => { const k = m.clone(); k.defines = { ...m.defines }; k.userData.fade = { value: 0 }; k.onBeforeCompile = s => { s.uniforms.uFade = k.userData.fade; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uFade;\nvoid main() { if ( uFade > 0. && fract( 52.9829189 * fract( dot( floor(gl_FragCoord.xy), vec2( .06711056, .00583715 ) ) ) ) < uFade ) discard;'); }; k.customProgramCacheKey = () => 'fade'; return k; };
