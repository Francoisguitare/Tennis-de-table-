/* Moteur de rendu : décor à lumière pré-calculée, lampes des joueurs, reflets, brume, effets d'image. */
import * as THREE from 'three';
import { MATS, Builder } from './build.js';
import { buildLevel, LEVELS } from './levels.js';
import { artTexture, glowTexture, smokeTexture, cookieTexture } from './art.js';

export const isTouch = matchMedia('(pointer: coarse)').matches;
export const Q = { lvl: isTouch ? 1 : 2, scale: 1 }; // 0 économe, 1 moyen, 2 beau
const loader = new THREE.TextureLoader(), texC = new Map(), matC = new Map();
export const uni = { lmMap: { value: null }, lmK: { value: 1 }, flick: { value: 1 }, time: { value: 0 }, dawn: { value: 0 } };
export let renderer, scene, V = {};
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.25+vn(p*4.3+3.)*.125+vn(p*8.7)*.06;}`;

export function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false; renderer.info.autoReset = false;
  scene = new THREE.Scene(); initPost(); return scene;
}
function tex(name, srgb) { if (texC.has(name)) return texC.get(name); const t = loader.load(`tex/${name}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Q.lvl > 1 ? 8 : 2; if (srgb) t.colorSpace = THREE.SRGBColorSpace; texC.set(name, t); return t; }
export const texturesReady = names => Promise.all(names.filter(n => n !== 'uni').flatMap(n => [n, n + '_n']).map(n => { const t = tex(n, !n.endsWith('_n')); return t.image ? 0 : new Promise(r => { const k = setInterval(() => { if (t.image) { clearInterval(k); r(); } }, 30); setTimeout(() => { clearInterval(k); r(); }, 15000); }); }));

/* kind : 'L' lumière en texture, 'V' par sommet, 'D' objet mobile (uniforme amb) */
export function patch(m, kind, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { lmMap2: uni.lmMap, lmK: uni.lmK, flick: uni.flick, uT: uni.time, amb: m.userData.amb || (m.userData.amb = { value: new THREE.Color(.05, .05, .06) }) });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${kind === 'V' ? 'attribute vec3 aBk; varying vec3 vBk;' : ''}${kind === 'L' ? 'attribute vec2 aLm; varying vec2 vLm;' : ''}\nuniform float uT; varying vec3 vWp;\n${o.vh || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${kind === 'V' ? 'vBk=aBk;' : ''}${kind === 'L' ? 'vLm=aLm;' : ''}\n${o.vs || ''}`).replace('#include <fog_vertex>', `#include <fog_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${kind === 'V' ? 'varying vec3 vBk;' : ''}${kind === 'L' ? 'varying vec2 vLm; uniform sampler2D lmMap2;' : ''}\nuniform float lmK,flick,uT; uniform vec3 amb; varying vec3 vWp;\n${NOISE}\n${o.fh || ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${o.macro ? 'diffuseColor.rgb*=.62+.75*fb(vWp.xz*.23+vWp.y*.31);' : ''}\n${o.fs || ''}`)
      .replace('#include <normal_fragment_maps>', m.normalMap ? `vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; mapN.xy*=normalScale; mapN.z=sqrt(max(.04,1.-dot(mapN.xy,mapN.xy))); ${o.nfs || ''} normal=normalize(tbn*mapN);` : (o.nfs || ''))
      .replace('#include <roughnessmap_fragment>', m.normalMap ? `float roughnessFactor=clamp(roughness*texture2D(normalMap,vNormalMapUv).b*1.25,.04,1.);` : 'float roughnessFactor=roughness;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.es || ''}`)
      .replace('#include <lights_fragment_maps>', `
        vec3 lmE=${kind === 'V' ? 'vBk*vBk*lmK' : kind === 'L' ? 'texture2D(lmMap2,vLm).rgb' : 'amb'}; ${kind === 'L' ? 'lmE=lmE*lmE*lmK;' : ''} lmE*=flick;
        float rel=clamp(1.+1.5*dot(normal-nonPerturbedNormal,normalize((viewMatrix*vec4(.35,.8,.45,0.)).xyz)),.25,1.9); irradiance+=lmE*rel;
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*clamp(dot(lmE,vec3(.33))*${(o.env ?? 9).toFixed(1)},.0,1.)*1.1;
        #endif`);
    if (!o.hand) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse/=1.+${kind === 'D' ? '1.5' : '.5'}*max(reflectedLight.directDiffuse.r,max(reflectedLight.directDiffuse.g,reflectedLight.directDiffuse.b));`);
    if (o.hand) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=.045; reflectedLight.directDiffuse/=1.+1.6*reflectedLight.directDiffuse; reflectedLight.directSpecular*=.05; reflectedLight.directSpecular/=1.+4.*reflectedLight.directSpecular;');
  }; m.customProgramCacheKey = () => kind + (o.hand || '') + JSON.stringify([o.vs, o.fs, o.es, o.macro, o.nfs, o.env, o.fh]); return m;
}
const MACRO = new Set(['sol', 'pierre', 'dalles', 'roche', 'gravier', 'platre', 'enduit', 'planches']);
export function matOf(name, kind) {
  const k = name + kind; if (matC.has(k)) return matC.get(k); const d = MATS[name], u = name === 'uni';
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: u ? null : tex(name, true), normalMap: u ? null : tex(name + '_n'), roughness: u ? .55 : 1, metalness: d.m || 0 }); if (!u) m.normalScale.set(d.n || 1, d.n || 1);
  patch(m, kind, { macro: MACRO.has(name) }); matC.set(k, m); return m;
}
export function dynMats(amb, hand) { // jeu de matières pour un objet mobile
  const c = {}; return n => { if (c[n]) return c[n]; const m = matOf(n, 'D').clone(); m.userData = { amb }; patch(m, 'D', { macro: false, hand }); return c[n] = m; };
}
function geoOf(b, extra) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.tint, 3)); g.setIndex(b.idx); extra && extra(g, b.pos.length / 3); return g; }
/* maillage à partir du constructeur : fn(B) dessine l'objet ; mats(nom) donne la matière */
export function kit(fn, mats, ambSq) { const B = new Builder(3); fn(B); const G = new THREE.Group(); for (const b of B.buckets.values()) { const m = new THREE.Mesh(geoOf(b, (g, n) => { if (ambSq) { const a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = ambSq[i % 3]; g.setAttribute('aBk', new THREE.BufferAttribute(a, 3)); } }), mats(b.mat)); m.castShadow = m.receiveShadow = true; G.add(m); } for (const d of B.decals) G.add(decalMesh(d, ambSq ? null : mats)); G.userData.B = B; return G; }
function decalMesh(d) { const t = artTexture(d.img, d.w, d.h); const m = new THREE.MeshStandardMaterial({ map: t, transparent: !!d.alpha || d.img.startsWith('cadran'), roughness: d.img.startsWith('miroir') ? .08 : .75, metalness: d.img.startsWith('miroir') ? .9 : 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); if (d.glow) { m.emissive.set(0xffffff); m.emissiveMap = t; m.emissiveIntensity = d.glow; } m.userData.amb = { value: ambAt(d.p[0], d.p[2], new THREE.Color()) }; patch(m, 'D'); const q = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), m); q.position.set(...d.p); q.rotation.set(d.flat ? -Math.PI / 2 : 0, d.flat ? 0 : d.ry, d.flat ? d.ry : 0, 'YXZ'); if (d.flat) q.position.y += .03; q.receiveShadow = true; return q; }
let PG = null;
export function ambAt(x, z, out) { if (!PG) return out.setRGB(.05, .05, .06); const [x0, z0, st, w, h] = PG.g, D = PG.d, fx = Math.min(w - 1.001, Math.max(0, (x - x0) / st)), fz = Math.min(h - 1.001, Math.max(0, (z - z0) / st)), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j; const c = [0, 0, 0]; for (const [a, b, k] of [[i, j, (1 - u) * (1 - v)], [i + 1, j, u * (1 - v)], [i, j + 1, (1 - u) * v], [i + 1, j + 1, u * v]]) { const o = (b * w + a) * 3; for (let q = 0; q < 3; q++) { const s = D[o + q] / 255; c[q] += s * s * uni.lmK.value * k; } } return out.setRGB(c[0], c[1], c[2]); }

export async function loadLevel(id, onp) {
  unload(); const lv = LEVELS[id], B = buildLevel(id); const G = new THREE.Group(); V = { id, lv, B, root: G, flames: [], shafts: [], fogs: [], waters: [] };
  const used = [...new Set([...B.buckets.values()].map(b => b.mat))]; const [bin, lm] = await Promise.all([fetch(`lm/${id}.json`).then(r => r.ok ? r.json() : null).then(s => s && Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer).catch(() => null), loader.loadAsync(`lm/${id}.webp`).catch(() => null), texturesReady(used.concat('bois', 'fer', 'laiton', 'lin'))]); onp && onp(.7);
  let vb = null; PG = null;
  if (bin && lm) { const dv = new DataView(bin), nv = dv.getUint32(4, true); uni.lmK.value = dv.getFloat32(0, true); vb = new Uint8Array(bin, 32, nv * 3); PG = { g: [dv.getFloat32(8, true), dv.getFloat32(12, true), dv.getFloat32(16, true), dv.getUint32(20, true), dv.getUint32(24, true)], d: new Uint8Array(bin, 32 + nv * 3) }; lm.flipY = false; lm.generateMipmaps = false; lm.minFilter = lm.magFilter = THREE.LinearFilter; lm.colorSpace = THREE.NoColorSpace; uni.lmMap.value = lm; }
  else { console.warn('lumière absente', id); uni.lmK.value = .15; const t = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1); t.needsUpdate = true; uni.lmMap.value = t; }
  let off = 0; for (const b of B.buckets.values()) { const g = geoOf(b, (g, n) => { if (b.lm) g.setAttribute('aLm', new THREE.Float32BufferAttribute(b.uv1, 2)); else { const a = vb ? vb.slice(off * 3, (off + n) * 3) : new Uint8Array(n * 3).fill(190); g.setAttribute('aBk', new THREE.BufferAttribute(a, 3, true)); off += n; } }); const m = new THREE.Mesh(g, matOf(b.mat, b.lm ? 'L' : 'V')); m.castShadow = b.mat !== 'platre' || !b.lm; m.receiveShadow = true; m.matrixAutoUpdate = false; G.add(m); }
  for (const d of B.decals) G.add(decalMesh(d));
  // vitres
  for (const p of B.panes) { const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(...p.c).multiplyScalar(.16 + p.i * .55) }, n: { value: new THREE.Vector2(p.nx, p.ny) }, s: { value: p.p[0] * 3.1 + p.p[2] } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform vec3 c;uniform vec2 n;uniform float s;${NOISE}void main(){vec2 q=fract(u*n);vec2 id=floor(u*n);float e=min(min(q.x,1.-q.x),min(q.y,1.-q.y));float d=.45+.75*fb(u*n*1.7+s)+.35*h21(id+s);d*=.55+.45*smoothstep(.0,.16,e);d*=.75+.5*u.y;gl_FragColor=vec4(c*d,1.);}`, side: THREE.DoubleSide })); m.position.set(...p.p); m.rotation.y = p.ry; G.add(m); }
  // rais de lumière
  if (B.sun) for (const s of B.shafts) { const d = B.sun.d, n = 7, pos = [], uv = [], ix = []; for (let i = 0; i < n; i++) { const t = (i + .5) / n * 2 - 1, o = pos.length / 3; for (const [e, f] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(s.p[0] + s.U[0] * t + s.V[0] * e + d[0] * f * s.L, s.p[1] + s.U[1] * t + s.V[1] * e + d[1] * f * s.L, s.p[2] + s.U[2] * t + s.V[2] * e + d[2] * f * s.L); uv.push(f, e); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } for (let i = 0; i < 4; i++) { const t = (i + .5) / 4 * 2 - 1, o = pos.length / 3; for (const [e, f] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(s.p[0] + s.V[0] * t + s.U[0] * e + d[0] * f * s.L, s.p[1] + s.V[1] * t + s.U[1] * e + d[1] * f * s.L, s.p[2] + s.V[2] * t + s.U[2] * e + d[2] * f * s.L); uv.push(f, e); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const c = B.sun.c, mx = Math.max(...c); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(c[0] / mx, c[1] / mx, c[2] / mx).multiplyScalar(.010 + .010 * Math.min(2, mx)) }, uT: uni.time }, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;varying vec3 w;uniform vec3 c;uniform float uT;${NOISE}void main(){float a=pow(1.-u.x,1.4)*smoothstep(1.,.7,abs(u.y));a*=.6+.8*fb(w.xy*1.3+vec2(uT*.05,uT*.02)+w.z);gl_FragColor=vec4(c*a,1.);}` })); m.renderOrder = 6; G.add(m); }
  // flammes et halos
  const gt = glowTexture(); for (const f of B.flames) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: new THREE.Color(...f.c).multiplyScalar(f.k === 'b' ? 1.5 : 1.1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.position.set(...f.p); s.scale.setScalar(.42 * f.s); G.add(s); const core = new THREE.Mesh(new THREE.SphereGeometry(f.k === 'b' ? .035 : .011 * (f.s + .5), 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(...f.c).multiplyScalar(5), fog: false })); core.position.copy(s.position); core.scale.y = f.k === 'b' ? 1.2 : 2.3; G.add(core); V.flames.push({ s, core, b: .42 * f.s, h: Math.random() * 99, k: f.k, on: 1 }); }
  // eau
  for (const w of B.waters || []) { const nm = tex('roche_n'), m = new THREE.MeshStandardMaterial({ color: w.c || 0x0a1214, roughness: .06, metalness: .1, normalMap: nm, transparent: true, opacity: w.o || .86 }); m.normalScale.set(.35, .35); m.userData.amb = { value: ambAt((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2, new THREE.Color()) }; patch(m, 'D', { env: 30, nfs: 'vec3 n2=texture2D(normalMap,vWp.xz*.11+vec2(uT*.021,-uT*.013)).xyz*2.-1.; vec3 n3=texture2D(normalMap,vWp.zx*.17-vec2(uT*.017,uT*.019)).xyz*2.-1.; mapN=normalize(vec3((n2.xy+n3.xy)*.28,1.));' }); const g = new THREE.PlaneGeometry(w.x1 - w.x0, w.z1 - w.z0); g.rotateX(-Math.PI / 2); const q = new THREE.Mesh(g, m); q.position.set((w.x0 + w.x1) / 2, w.y, (w.z0 + w.z1) / 2); q.receiveShadow = true; G.add(q); }
  // nappes de brume
  const st = smokeTexture(), bd = B.bounds, nf = Q.lvl ? lv.mist ?? 14 : 6; for (let i = 0; i < nf; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, color: lv.fog[1], transparent: true, opacity: .16, depthWrite: false })); s.material.color.multiplyScalar(2.2); s.position.set(bd[0] + Math.random() * (bd[2] - bd[0]), .3 + Math.random() * .7, bd[1] + Math.random() * (bd[3] - bd[1])); s.scale.set(5 + Math.random() * 4, 2.4, 1); s.userData = { v: (Math.random() - .5) * .16, r: Math.random() * 6 }; s.material.rotation = s.userData.r; G.add(s); V.fogs.push(s); }
  // poussières
  { const n = Q.lvl ? 420 : 150, p = new Float32Array(n * 3), sd = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 12; p[i * 3 + 1] = Math.random() * 4; p[i * 3 + 2] = Math.random() * 12; sd[i] = Math.random(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('sd', new THREE.BufferAttribute(sd, 1)); const lc = lv.dust || [.55, .6, .7]; const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: uni.time, cam: { value: new THREE.Vector3() }, px: { value: 1 }, c: { value: new THREE.Color(...lc) }, fall: { value: lv.rain ? 7 : 0 } }, vertexShader: 'attribute float sd;uniform float uT,px,fall;uniform vec3 cam;varying float a;void main(){vec3 p=position+vec3(sin(uT*.13+sd*40.)*.6,-uT*(.03+.05*sd)-uT*fall*(.8+.4*sd),cos(uT*.11+sd*70.)*.6);vec3 s=vec3(12.,4.,12.);p=mod(p-cam+s*.5,s)-s*.5+cam;vec4 v=viewMatrix*vec4(p,1.);float d=-v.z;a=smoothstep(6.,1.5,d)*smoothstep(.3,.9,d)*(.25+.75*sd)*(.6+.4*sin(uT*.7+sd*90.));gl_PointSize=px*(1.1+1.6*sd)/max(.4,d)*(fall>0.?1.6:1.);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;uniform vec3 c;void main(){vec2 q=gl_PointCoord-.5;float d=smoothstep(.5,.0,length(q));gl_FragColor=vec4(c*a*d*.34,1.);}' })); m.frustumCulled = false; m.renderOrder = 7; G.add(m); V.dust = m; }
  scene.add(G); scene.background = new THREE.Color(lv.bg ?? 0x020304); scene.fog = new THREE.FogExp2(lv.fog[1], lv.fog[0]); uni.dawn.value = 0;
  // reflets : cliché de la pièce
  try { const c = lv.eye || lv.start[0], rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false }), cc = new THREE.CubeCamera(.1, 60, rt), pr = new THREE.PMREMGenerator(renderer); scene.environment = null; cc.position.set(c[0], 1.5, c[1] - (lv.eye ? 0 : 3)); cc.update(renderer, scene); V.env = pr.fromCubemap(rt.texture); scene.environment = V.env.texture; rt.dispose(); pr.dispose(); } catch (e) { console.warn(e); }
  onp && onp(1); return V;
}
export function unload() { if (!V.root) return; scene.remove(V.root); V.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); V.env && V.env.dispose(); if (uni.lmMap.value) uni.lmMap.value.dispose(); V = {}; }

/* ---- lampes des joueurs */
export function makeLamp(i) { // 0 : lanterne chaude et large ; 1 : torche froide et étroite
  const l = new THREE.SpotLight(i ? 0xdfe9ff : 0xffc68a, i ? 62 : 44, i ? 26 : 19, i ? .56 : .80, 1, 1.7); l.map = cookieTexture(i); l.castShadow = Q.lvl > 0; l.shadow.mapSize.set(Q.lvl > 1 ? 1024 : 512, Q.lvl > 1 ? 1024 : 512); l.shadow.bias = -.0006; l.shadow.normalBias = .025; l.shadow.camera.near = .25; l.shadow.radius = 3; scene.add(l, l.target); const p = new THREE.PointLight(i ? 0x8fd8ff : 0xffb45e, 0, 11, 1.6); scene.add(p); return { l, p, on: 1 };
}

/* ---- image finale */
let rtA, rtB = [], cam2, tri, mPre, mBlur, mOut, sz = [0, 0];
function initPost() {
  cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); tri = new THREE.Mesh(g); tri.frustumCulled = false;
  const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position,1.);}', M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false });
  mPre = M({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'varying vec2 u;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i%2==0?-1.:1.,i<2?-1.:1.);vec3 s=min(texture2D(t,u+o*px).rgb,vec3(12.));c+=s/(1.+max(s.r,max(s.g,s.b)));}c*=.25;c=c/(1.-min(.98,max(c.r,max(c.g,c.b))));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.35,1.6,l),1.);}');
  mBlur = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316;c+=(texture2D(t,u+d*3.23).rgb+texture2D(t,u-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
  mOut = M({ t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, uT: uni.time, exp: { value: 1 }, held: { value: 0 }, fear: { value: 0 }, fade: { value: 0 }, asp: { value: 1 }, warm: { value: 0 }, flash: { value: new THREE.Color(0, 0, 0) } }, `varying vec2 u;uniform sampler2D t,b0,b1,b2;uniform float uT,exp,held,fear,fade,asp,warm;uniform vec3 flash;${NOISE}
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec2 q=u-.5;float r2=dot(q*vec2(asp>1.?1.:asp,1.),q);vec2 ca=q*r2*(.006+.02*fear+.03*held);vec3 c=vec3(texture2D(t,u-ca).r,texture2D(t,u).g,texture2D(t,u+ca).b);c+=texture2D(b0,u).rgb*.35+texture2D(b1,u).rgb*.32+texture2D(b2,u).rgb*.30;c=c*exp+flash*(.35+.65*smoothstep(.6,.0,r2));
    float l=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(l),.10+.35*held);c=aces(c*1.15);c=pow(c,vec3(1./2.2));
    c=mix(c,c*vec3(.93,1.0,1.07)+vec3(.0,.004,.010),1.-warm);c=mix(c,c*vec3(1.06,1.,.9),warm);
    float v=smoothstep(1.05,.18,length(q*vec2(1.12,1.18))*(1.05+.12*fear*(1.+.3*sin(uT*5.))));c*=mix(.32,1.,v);
    if(held>.001){float a=atan(q.y,q.x);float n=fb(vec2(a*3.+sin(uT*.3),length(q)*3.-uT*.18));float e=length(q)*(1.25)+n*.55;c*=1.-held*smoothstep(.62,.98,e)*.97;}
    c+=(h21(u*vec2(971.,613.)+fract(uT)*17.)-.5)*(.022+.014*(1.-l));c*=1.-fade;gl_FragColor=vec4(c,1.);}`);
}
const pass = (m, rt) => { tri.material = m; renderer.setRenderTarget(rt); renderer.render(tri, cam2); };
export const post = () => mOut.uniforms;
export function drawView(cam, x, y, w, h, u) { // x,y,w,h en pixels CSS ; u : effets
  const pr = renderer.getPixelRatio(), W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
  if (!rtA || sz[0] !== W || sz[1] !== H) { [rtA, ...rtB].forEach(r => r && r.dispose()); sz = [W, H]; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; rtA = new THREE.WebGLRenderTarget(W, H, { ...o, samples: Q.lvl > 1 ? 4 : Q.lvl ? 2 : 0 }); rtB = [4, 4, 12, 12, 32, 32].map(d => new THREE.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), { ...o, depthBuffer: false })); }
  if (V.dust) { V.dust.material.uniforms.cam.value.copy(cam.position); V.dust.material.uniforms.px.value = H * .0042; }
  renderer.setRenderTarget(rtA); renderer.setClearColor(scene.background, 1); renderer.clear(); renderer.render(scene, cam); renderer.shadowMap.autoUpdate = false;
  mPre.uniforms.t.value = rtA.texture; mPre.uniforms.px.value.set(1 / W, 1 / H); pass(mPre, rtB[0]); let src = rtB[0];
  for (let k = 0; k < 3; k++) { const a = rtB[k * 2], b = rtB[k * 2 + 1]; mBlur.uniforms.t.value = src.texture; if (k) { mBlur.uniforms.d.value.set(1 / src.width, 0); pass(mBlur, a); mBlur.uniforms.t.value = a.texture; } mBlur.uniforms.d.value.set(1 / a.width, 0); pass(mBlur, b); mBlur.uniforms.t.value = b.texture; mBlur.uniforms.d.value.set(0, 1 / a.height); pass(mBlur, a); src = a; }
  const U = mOut.uniforms; U.t.value = rtA.texture; U.b0.value = rtB[0].texture; U.b1.value = rtB[2].texture; U.b2.value = rtB[4].texture; U.asp.value = W / H; Object.assign(U.exp, { value: u.exp ?? 1 }); U.held.value = u.held || 0; U.fear.value = u.fear || 0; U.fade.value = u.fade || 0; U.warm.value = u.warm || 0; U.flash.value.copy(u.flash || BLK);
  renderer.setRenderTarget(null); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true); tri.material = mOut; renderer.render(tri, cam2); renderer.setScissorTest(false);
}
const BLK = new THREE.Color(0, 0, 0);
export function tickLevel(t, dt) { uni.time.value = t; uni.flick.value = 1 + .05 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + .025 * Math.sin(t * 17); for (const f of V.flames || []) { const n = f.k === 'b' ? 1 + .05 * Math.sin(t * 31 + f.h) * Math.sin(t * 2.3 + f.h) : .88 + .16 * Math.sin(t * 9 + f.h) * Math.sin(t * 5.3 + f.h * 2) + .08 * Math.sin(t * 23 + f.h); f.s.scale.setScalar(f.b * n); f.core.scale.y = (f.k === 'b' ? 1.2 : 2.3) * n; } for (const s of V.fogs || []) { s.position.x += s.userData.v * dt; const b = V.B.bounds; if (s.position.x < b[0] || s.position.x > b[2]) s.userData.v *= -1; } renderer.shadowMap.autoUpdate = true; }
