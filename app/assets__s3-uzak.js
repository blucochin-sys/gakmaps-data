/* GakMaps: uzaktaki evler. z14 karosundaki bütün binalar arka planda okunur; küçükler tek çizimlik kutu örneği, büyükler gerçek planıyla çizilir. */
import * as THREE from './s3-three.js';
import { K, FAC, rng, clamp } from './s3-mat.js';
import { mvtG, obb, vecUrl } from './s3-geo.js';
import { karoAl, sbOmt, gecik } from './s3-karo.js';

function isle(ab, o, vt) {
  const g = mvtG(ab, vt ? 'buildings' : 'building'); let r; while (!(r = g.next()).done); if (vt) r.value.building = (r.value.buildings || []).map(f => ({ t: f.t, g: f.g, p: { render_height: f.p.height || 0, render_min_height: f.p.min_height || 0 } })); const kc = [], bk = [], al = q => { let a = 0; for (let i = 0; i < q.length; i++) { const p = q[i], s = q[(i + 1) % q.length]; a += p[0] * s[1] - s[0] * p[1]; } return a / 2; };
  for (const f of r.value.building || []) { if (f.t !== 3 || f.p.hide_3d) continue; const P = []; let u = null; for (const q of f.g) { if (q.length < 4) continue; if (al(q) > 0 || !u) P.push(u = [q]); else u.push(q); }
    for (const p of P) { const q = p[0]; let mx = 0, mz = 0; for (const v of q) { mx += v[0]; mz += v[1]; } mx /= q.length; mz /= q.length; if (mx < 0 || mz < 0 || mx >= 1 || mz >= 1) continue; const R = q.map(v => [o.x + v[0] * o.s, o.z + v[1] * o.s]), A = Math.abs(al(R)); if (A < 9) continue; const B = obb(R); if (!B) continue; const h = +f.p.render_height || 0; if (A > 1500 || h > 40 || A > 420 && A / B.A < .7) bk.push({ t: 3, p: { render_height: f.p.render_height, render_min_height: f.p.render_min_height, colour: f.p.colour }, g: p }); else { const k = Math.sqrt(clamp9(A / B.A)); kc.push(o.x + mx * o.s, o.z + mz * o.s, B.x, B.z, B.ry, B.w * k, B.d * k, A, h, +f.p.render_min_height || 0); } } }
  return { kc: new Float32Array(kc), bk };
}
const clamp9 = x => x < .5 ? .5 : x > 1 ? 1 : x;
const KNR = (() => { const p = [], n = [], u = [], i = []; for (const [ax, az, bx, bz, nx, nz] of [[-.5, .5, .5, .5, 0, 1], [.5, .5, .5, -.5, 1, 0], [.5, -.5, -.5, -.5, 0, -1], [-.5, -.5, -.5, .5, -1, 0]]) { const k = p.length / 3; p.push(ax, 0, az, bx, 0, bz, bx, 1, bz, ax, 1, az); for (let q = 0; q < 4; q++) n.push(nx, 0, nz); u.push(0, 0, 1, 0, 1, 1, 0, 1); i.push(k, k + 1, k + 2, k, k + 2, k + 3); } const F = (a, s) => new THREE.Float32BufferAttribute(a, s); return { d: { p: F(p, 3), n: F(n, 3), u: F(u, 2), i }, c: { p: F([-.5, 1, .5, .5, 1, .5, .5, 1, -.5, -.5, 1, -.5], 3), n: F([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3), u: F([0, 0, 1, 0, 1, 1, 0, 1], 2), i: [0, 1, 2, 0, 2, 3] } }; })();

export class Uzak {
  constructor(w, UZ) {
    this.w = w; this.UZ = UZ; this.g = new THREE.Group(); w.group.add(this.g); this.K = new Map(); this.giz = { value: new Int32Array(8) }; this.bek = new Map(); this.no = 0; this.kd = 0; this.st = w.iz ? ['iz1', 'iz2'] : [...new Set(w.stiller())].slice(0, 2);
    try { const u = URL.createObjectURL(new Blob([karoAl.toString() + ';' + sbOmt.toString() + ';const obb=' + obb.toString() + ';const mvtG=' + mvtG.toString() + ';const clamp9=' + clamp9.toString() + ';const isle=' + isle.toString() + ';onmessage=async e=>{const m=e.data;try{let q=null,vt=0;for(let i=0;i<3;i++){try{const r=await karoAl(m.u,m.ge);q=r.b||new ArrayBuffer(0);vt=r.vt;break}catch(x){await new Promise(f=>setTimeout(f,500*2**i))}}if(!q)throw new Error("karo");const o=q.byteLength?isle(q,m.o,vt):{kc:new Float32Array(0),bk:[]};o.no=m.no;postMessage(o,[o.kc.buffer])}catch(x){postMessage({no:m.no,hata:String(x)})}}'], { type: 'text/javascript' })); this.isc = new Worker(u); URL.revokeObjectURL(u); this.isc.onmessage = e => { const f = this.bek.get(e.data.no); this.bek.delete(e.data.no); f?.(e.data); }; this.isc.onerror = () => { this.isc = null; for (const f of this.bek.values()) f({ hata: 1 }); this.bek.clear(); }; } catch (_) { this.isc = null; }
  }
  async oku(x, y) { if (!this.isc) return null; const u = (await vecUrl()).replace('{z}', 14).replace('{x}', x).replace('{y}', y), no = ++this.no, o = this.w.org(14, x, y); const r = await new Promise(f => { this.bek.set(no, f); this.isc.postMessage({ no, u, o, ge: gecik() }); }); return r.hata ? null : r; }
  mat(k) {
    const M = this.w.mats, key = k + '@k'; if (M.m[key]) return M.m[key]; const b = M.get(k), m = b.clone(), ob = b.onBeforeCompile, ck = b.customProgramCacheKey.bind(b), F = FAC[k.slice(2)] || { bay: 3.3, fl: 3 };
    m.onBeforeCompile = (s, r) => {
      ob(s, r); Object.assign(s.uniforms, this.UZ, { uGz: this.giz }); const uv = ['MAP', 'NORMALMAP', 'ROUGHNESSMAP', 'METALNESSMAP', 'EMISSIVEMAP'].map((d, i) => `\n#ifdef USE_${d}\n${['vMapUv', 'vNormalMapUv', 'vRoughnessMapUv', 'vMetalnessMapUv', 'vEmissiveMapUv'][i]}=uv9;\n#endif`).join('');
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA,iB;uniform int uGz[8];uniform sampler2D tZ0,tZ1;uniform vec4 uZ0,uZ1;float zmn(vec2 p){vec2 q=p-uZ0.xy;if(max(abs(q.x),abs(q.y))<uZ0.z-30.)return texture2D(tZ0,(q/(2.*uZ0.z)+.5)*(uZ0.w-1.)/uZ0.w+.5/uZ0.w).r;q=p-uZ1.xy;return texture2D(tZ1,(q/(2.*uZ1.z)+.5)*(uZ1.w-1.)/uZ1.w+.5/uZ1.w).r;}')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nfloat c9=cos(iA.z),s9=sin(iA.z);vec3 p9=vec3(position.x*iB.x,position.y>.5?iA.w:-7.,position.z*iB.y);float L9=abs(normal.z)>.5?iB.x:iB.y;vec2 uv9=abs(normal.y)>.5?p9.xz*.2:vec2((uv.x*max(1.,floor(L9/${F.bay.toFixed(2)}+.5))+floor(iB.w*40.))*.25,floor(iB.w*331.)*.25+p9.y/${(4 * F.fl).toFixed(2)});${uv}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(normal.x*c9+normal.z*s9,normal.y,-normal.x*s9+normal.z*c9);')
        .replace('#include <begin_vertex>', 'vec3 transformed=vec3(iA.x+p9.x*c9+p9.z*s9,p9.y+zmn(iA.xy),iA.y-p9.x*s9+p9.z*c9);{int q=int(iB.z+.5);if(((uGz[q>>5]>>(q&31))&1)==1||max(abs(iA.x-uZ1.x),abs(iA.y-uZ1.y))>uZ1.z)transformed=vec3(iA.x,-900.,iA.y);}');
    }; m.customProgramCacheKey = () => ck() + '@k' + k; return (M.m[key] = m);
  }
  /* L: [x, z, dönüş, yükseklik, en, boy, karo, tohum, duvar rengi, çatı rengi] */
  ekle(k, L) {
    const G = new THREE.Group(), O = this.w.org(13, ...k.split('/').map(Number)); let y0 = 1e9, y1 = -1e9; for (let i = 0; i < L.length; i += 37) { const h = this.w.fix(L[i][0], L[i][1], 0); y0 = Math.min(y0, h); y1 = Math.max(y1, h); }
    const sf = new THREE.Sphere(new THREE.Vector3(O.x + O.s / 2, (y0 + y1) / 2, O.z + O.s / 2), O.s * .72 + (y1 - y0) / 2 + 60);
    for (let s = 0; s < 2; s++) { const S = L.filter(a => a[8] === s); if (!S.length) continue; const n = S.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), D = new Float32Array(n * 3), T = new Float32Array(n * 3); S.sort((a, b) => a[7] - b[7]); S.forEach((a, i) => { A.set([a[0], a[1], a[2], a[3]], i * 4); B.set([a[4], a[5], a[6], a[7]], i * 4); D.set(a[9], i * 3); T.set(a[10], i * 3); }); const iA = new THREE.InstancedBufferAttribute(A, 4), iB = new THREE.InstancedBufferAttribute(B, 4);
      for (const [q, c, mk] of [[KNR.d, D, 'f_' + this.st[s % this.st.length]], [KNR.c, T, 'plaster']]) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', q.p); g.setAttribute('normal', q.n); g.setAttribute('uv', q.u); g.setAttribute('color', new THREE.InstancedBufferAttribute(c, 3)); g.setAttribute('iA', iA); g.setAttribute('iB', iB); g.setIndex(q.i); g.boundingSphere = sf; g.userData.n = n; const m = new THREE.Mesh(g, this.mat(mk)); m.userData.keep = 1; G.add(m); } }
    G.updateMatrixWorld(true); G.updateMatrixWorld = () => {}; this.sil(k); this.K.set(k, G); if (this.w.derle && !this.hzr) { G.visible = false; this.w.derle([G], 6000).then(() => { G.visible = true; this.hzr = 1; }); } this.g.add(G); this.sey(this.kd);
  }
  sey(kd) { this.kd = kd; const f = [1, .85, .6, .4][kd] || 1; for (const G of this.K.values()) for (const m of G.children) m.geometry.instanceCount = Math.ceil(m.geometry.userData.n * f); }
  sil(k) { const G = this.K.get(k); if (!G) return; this.K.delete(k); this.g.remove(G); for (const m of G.children) m.geometry.dispose(); }
  gizle(b14) { const v = this.giz.value; v.fill(0); for (const [k, G] of b14) if (G && !G.userData.wait) { const [a, b] = k.split('/'), q = (a & 15) + (b & 15) * 16; v[q >> 5] |= 1 << (q & 31); } }
  static no(x, y) { return (x & 15) + (y & 15) * 16; }
  dispose() { this.isc?.terminate(); for (const k of [...this.K.keys()]) this.sil(k); }
}
void K; void rng; void clamp;
