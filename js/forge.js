// Texture forge: every material's colour, roughness and normal map is drawn on the GPU at load.
// Colour lives in rgb, roughness in alpha; a second texture holds the normal.
import * as THREE from 'three';

const NOISE = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float px;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n=h21(p); return vec2(n,h21(p+n+3.7)); }
// all noises repeat every "per" cells so the tiles have no seams
float vn(vec2 p, vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  #define H(o) h21(mod(i+o,per)+per*.013)
  return mix(mix(H(vec2(0,0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1,1)),f.x),f.y); }
float fbm(vec2 u, float s, int o){ float a=.5,r=0.,n=0.; for(int i=0;i<8;i++){ if(i>=o)break; r+=a*vn(u*s,vec2(s)); n+=a; a*=.52; s*=2.; } return r/n; }
vec3 voro(vec2 u, float s){ vec2 p=u*s,i=floor(p),f=fract(p); float d1=9.,d2=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,vec2(s)); vec2 o=h22(c+.17); vec2 r=g+o-f; float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;id=h21(c+7.7);} else if(d<d2)d2=d; } return vec3(sqrt(d1),sqrt(d2),id); }
float scratches(vec2 u,float n){ float r=0.; for(int i=0;i<3;i++){ float fi=float(i); r=max(r,smoothstep(.93,1.,vn(u*vec2(n*(.5+fi),6.+fi*4.)+fi*9.,vec2(n*(.5+fi),6.+fi*4.)))); } return r; }
`;
// each entry: body of  void surf(vec2 u, out float h, out vec3 c, out float r)   strength = normal scale
const RECIPES = {
  iron: { s: 1.5, hd: 1, g: `float g=fbm(u,48.,5), b=fbm(u,6.,4), p=voro(u,70.).x; h=g*.55+b*.25+smoothstep(.1,.5,p)*.28;
     c=mix(vec3(.17,.175,.18),vec3(.29,.285,.275),g); c=mix(c,vec3(.23,.15,.1),smoothstep(.62,.8,b)*.45); r=.62+.25*g;` },
  alu: { s: 1.1, hd: 1, g: `float g=fbm(u,90.,4), b=fbm(u,5.,5); h=g*.6+b*.35; c=mix(vec3(.62,.63,.64),vec3(.8,.8,.79),g*.6+b*.3); c*=1.-.25*smoothstep(.55,.85,b); r=.36+.24*g+.12*b;` },
  steel: { s: .55, hd: 1, g: `float l=vn(u*vec2(6.,420.),vec2(6.,420.))*.6+vn(u*vec2(12.,180.),vec2(12.,180.))*.4; float b=fbm(u,4.,4), s=scratches(u.yx,60.); h=l*.5-s*.3;
     c=mix(vec3(.6,.61,.63),vec3(.82,.82,.82),l)*(.9+.15*b); c=mix(c,vec3(.55,.47,.38),smoothstep(.64,.85,b)*.35); r=.2+.16*l+.12*b+.12*s;` },
  honed: { s: .8, hd: 0, g: `vec2 a=vec2(u.x+u.y,u.x-u.y); float l=max(vn(a*vec2(150.,4.),vec2(150.,4.)),vn(a.yx*vec2(150.,4.),vec2(150.,4.))); h=l*.5; c=mix(vec3(.5,.51,.53),vec3(.76,.77,.78),l); r=.26+.18*l;` },
  dark: { s: .8, hd: 0, g: `float l=vn(u*vec2(160.,8.),vec2(160.,8.)), b=fbm(u,8.,5); h=b*.6+l*.2; c=mix(vec3(.2,.2,.21),vec3(.36,.35,.35),b*.7+l*.3); c=mix(c,vec3(.28,.2,.3),smoothstep(.55,.8,b)*.3); r=.32+.22*b;` },
  brass: { s: .6, hd: 0, g: `float l=vn(u*vec2(8.,260.),vec2(8.,260.)), b=fbm(u,5.,5); h=l*.35+b*.2; c=mix(vec3(.78,.52,.2),vec3(.95,.72,.36),l*.5+b*.5); c=mix(c,vec3(.42,.25,.12),smoothstep(.55,.85,b)*.5); r=.2+.12*l+.25*smoothstep(.5,.8,b);` },
  copper: { s: .6, hd: 0, g: `float l=vn(u*vec2(8.,200.),vec2(8.,200.)), b=fbm(u,6.,5); h=l*.3+b*.25; c=mix(vec3(.82,.4,.24),vec3(.96,.58,.4),l*.5+b*.4); c=mix(c,vec3(.36,.16,.1),smoothstep(.55,.8,b)*.55); r=.24+.2*b;` },
  rubber: { s: 1.2, hd: 0, g: `float g=fbm(u,60.,4), b=fbm(u,7.,4); h=g*.5+b*.2; c=vec3(.028,.028,.03)+.022*g; c+=.025*smoothstep(.55,.8,b); r=.72+.2*g;` },
  tread: { s: 5., hd: 0, g: `float z=fract(u.y*7.+.22*abs(fract(u.x*4.)*2.-1.)); float rib=smoothstep(.0,.07,z)*smoothstep(.74,.67,z); float sipe=smoothstep(.44,.46,abs(fract(u.x*24.+floor(u.y*7.)*.5)-.5)); float g=fbm(u,80.,3);
     h=rib*(1.-sipe*.6)+g*.03; c=mix(vec3(.012),vec3(.045,.045,.047),rib)+.012*g; r=.8+.12*g;` },
  leather: { s: 2.4, hd: 1, g: `vec3 v=voro(u,58.), w=voro(u+.013*fbm(u,9.,3),23.); float cr=smoothstep(.0,.22,v.y-v.x), k=smoothstep(.0,.12,w.y-w.x), b=fbm(u,6.,4); h=cr*.6+k*.3+b*.2;
     c=mix(vec3(.24,.08,.035),vec3(.5,.2,.085),cr*.6+b*.4); c*=.8+.25*k; r=.5-.14*cr+.18*b;` },
  walnut: { s: .7, hd: 1, g: `float w=fbm(u,3.,4); float g=vn(vec2(u.x*3.,(u.y+.06*w)*46.),vec2(3.,46.)), f=vn(vec2(u.x*14.,u.y*340.),vec2(14.,340.)); float ring=.5+.5*sin((u.y*9.+w*2.4)*6.2831); h=f*.4+g*.2;
     c=mix(vec3(.16,.065,.028),vec3(.44,.21,.095),ring*.55+g*.35+f*.15); r=.4+.2*f;` },
  oak: { s: .9, hd: 0, g: `float w=fbm(u,4.,4); float f=vn(vec2(u.x*12.,u.y*260.),vec2(12.,260.)), g=vn(vec2(u.x*3.,(u.y+.05*w)*30.),vec2(3.,30.)); h=f*.5; c=mix(vec3(.5,.3,.15),vec3(.78,.55,.32),g*.6+f*.4); r=.45+.2*f;` },
  enamel: { s: .8, hd: 0, g: `float o=voro(u,34.).x, b=fbm(u,5.,4), g=fbm(u,60.,3); h=.45+o*.22+g*.05; c=vec3(1.)*(.93+.08*b); r=.3+.14*b+.06*g;` },
  chassis: { s: .7, hd: 0, g: `float o=voro(u,40.).x,b=fbm(u,9.,6),s=scratches(u,40.); h=o*.4+b*.3-s*.4; c=mix(vec3(.035,.037,.04),vec3(.07,.07,.072),b); float w=smoothstep(.68,.8,b)+s*.6; c=mix(c,vec3(.27,.17,.11),clamp(w,0.,1.)*.6); r=.38+.3*b;` },
  paint: { s: .5, hd: 1, g: `vec3 f=voro(u,150.); float b=fbm(u,4.,3), o=fbm(u,26.,2); h=.7+o*.04; c=vec3(1.)*(.975+.02*b); c*=.985+.05*step(.86,f.z)*smoothstep(.5,.2,f.x); r=.44+.08*f.z;` },
  asphalt: { s: 2.6, hd: 1, g: `vec3 a=voro(u,64.), d=voro(u+.31,140.); float b=fbm(u,5.,5), g=fbm(u,120.,3); float st=smoothstep(.55,.12,a.x); h=st*.55+smoothstep(.5,.1,d.x)*.25+b*.25;
     c=mix(vec3(.045,.047,.052),mix(vec3(.10,.10,.105),vec3(.2,.19,.18),a.z),st*.7); c*=.75+.5*b; c+=.02*g; r=.62+.25*b-.1*st;` },
  tile: { s: 2., hd: 0, g: `vec2 g=u*vec2(4.,8.); g.x+=.5*mod(floor(g.y),2.); vec2 f=abs(fract(g)-.5); float e=smoothstep(.485,.455,f.x)*smoothstep(.48,.42,f.y); float n=h21(mod(floor(g),vec2(4.,8.))), b=fbm(u,20.,4); h=e*.8+.02*b;
     c=mix(vec3(.2,.19,.18),vec3(.78,.8,.76)*(.86+.18*n),e); c*=.9+.14*b; r=mix(.85,.14+.08*n,e);` },
  concrete: { s: 1.3, hd: 0, g: `float b=fbm(u,5.,6), g=fbm(u,70.,4), p=smoothstep(.16,.05,voro(u,26.).x)*step(.55,b); h=g*.4+b*.4-p*.5; c=mix(vec3(.3,.3,.29),vec3(.52,.51,.48),b*.7+g*.3)*(1.-.4*p); r=.8+.15*g;` },
  bark: { s: 5., hd: 0, g: `float w=fbm(u,5.,4); float f=vn(vec2((u.x+.05*w)*26.,u.y*5.),vec2(26.,5.)), g=fbm(u,40.,4); h=f*.8+g*.3; c=mix(vec3(.05,.03,.022),vec3(.24,.16,.11),f*.7+g*.3); r=.9;` },
  tweed: { s: 1.8, hd: 0, g: `vec2 p=u*vec2(64.); float z=abs(fract((p.x+abs(fract(p.y/8.)*8.-4.))/4.)-.5)*2.; float t=.5+.5*sin(p.x*6.2831)*sin(p.y*6.2831), n=fbm(u,60.,3); h=t*.5+z*.3; c=mix(vec3(.2,.1,.05),vec3(.42,.27,.13),z*.6+n*.4); r=.92;` },
  heat: { s: .8, hd: 0, g: `float b=fbm(u,5.,5), l=vn(u*vec2(4.,90.),vec2(4.,90.)); h=b*.5+l*.2; c=mix(vec3(.42,.3,.22),vec3(.34,.36,.48),smoothstep(.35,.6,b)); c=mix(c,vec3(.55,.42,.22),smoothstep(.6,.8,b)); c*=.8+.3*l; r=.36+.25*b;` },
  grass: { s: 3., hd: 0, g: `float b=fbm(u,6.,5), f=vn(u*vec2(170.,60.),vec2(170.,60.)), g=vn(u.yx*vec2(150.,70.)+3.,vec2(150.,70.)); h=max(f,g); c=mix(vec3(.03,.045,.02),vec3(.11,.13,.05),h*.7+b*.3); c=mix(c,vec3(.12,.08,.045),smoothstep(.55,.75,b)*.7); r=.95;` },
};

export function forge(renderer, hdSize, loSize, aniso) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const out = {}, old = renderer.getRenderTarget();
  for (const [name, R] of Object.entries(RECIPES)) {
    const size = R.hd ? hdSize : loSize;
    const mk = (main) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { px: { value: 1 / size } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: NOISE + `void surf(vec2 u,out float h,out vec3 c,out float r){ u=fract(u); ${R.g} }\n` + main });
    const rt = (srgb) => { const t = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso }); return t; };
    const a = rt(true), n = rt(false);
    const mc = mk('void main(){ float h,r; vec3 c; surf(vUv,h,c,r); float cav=clamp(.72+h*.4,0.,1.); gl_FragColor=vec4(c*cav,clamp(r,.04,1.)); }');
    const mn = mk(`void main(){ float h,x,y,r; vec3 c; surf(vUv,h,c,r); surf(vUv+vec2(px,0.),x,c,r); surf(vUv+vec2(0.,px),y,c,r); float k=${(R.s * size / 512 * 1.6).toFixed(3)}; vec3 n=normalize(vec3((h-x)*k,(h-y)*k,1.)); gl_FragColor=vec4(n*.5+.5,1.); }`);
    quad.material = mc; renderer.setRenderTarget(a); renderer.render(scene, cam);
    quad.material = mn; renderer.setRenderTarget(n); renderer.render(scene, cam);
    mc.dispose(); mn.dispose();
    out[name] = { map: a.texture, normalMap: n.texture };
  }
  renderer.setRenderTarget(old); quad.geometry.dispose();
  return out;
}
