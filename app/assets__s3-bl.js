/* GakMaps: Blender'da modellenmiş nesne takımı. Modeller assets/model/sokak.glb, yapi.glb ve palm.glb içinde adlarıyla durur; köşe renginde ortam kapanması pişmiştir. */
import * as THREE from './s3-three.js';
import { patch, U, K, rng, clamp } from './s3-mat.js';
import { mlz } from './s3-ulasim.js';
import { glbYukle } from './s3-model.js';
let _k = null; export const L = {};
/* ad → { malzeme yuvası: { p, n, c, i } } */
export const kitap = () => _k ||= Promise.all(['sokak.glb', 'yapi.glb', 'palm.glb', 'kopru.glb'].map(f => glbYukle(f).then(g => { g.scene.updateWorldMatrix(true, true); g.scene.traverse(q => { if (!q.isMesh) return; const ad = q.parent && q.parent !== g.scene && q.parent.name ? q.parent.name : q.name, yv = (q.material.name || 'ana').split('.')[0], e = q.geometry.clone().applyMatrix4(q.matrixWorld), n = e.attributes.position.count, al = (a, k) => { const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a ? a.getComponent(i, j) : k; return o; }; const I = e.index ? Array.from(e.index.array) : Array.from({ length: n }, (_, i) => i); (L[ad] ||= {})[yv] = { p: al(e.attributes.position, 0), n: al(e.attributes.normal, 0), c: al(e.attributes.color, 1), i: I }; }); }).catch(e => console.warn('model takımı', f, e)))).then(() => L);
const YV = { ana: 'ana', boya: 'ana', cam2: 'ana', mat: 'mat', boya2: 'mat', krom: 'krom', demir: 'krom', cam: 'cam', cam3: 'cam', isik: 'isik', siva: 'mat' };
/* modeli ortak kaplara ekler: tek çizimde yüzlerce nesne. sx < 0 aynalar */
export function koy(B, ad, x, y, z, ry = 0, o = {}) {
  const Q = L[ad]; if (!Q) return false; const c = Math.cos(ry), s = Math.sin(ry), sx = o.sx ?? 1, sy = o.sy ?? 1, sz = o.sz ?? 1, ay = sx * sz < 0;
  for (const k in Q) { const b = B[YV[k] || 'ana'], q = Q[k], r = k === 'boya' ? o.renk : k === 'boya2' ? o.renk2 || o.renk : null, r0 = r ? r[0] : 1, r1 = r ? r[1] : 1, r2 = r ? r[2] : 1, st = b.p.length / 3, m = q.p.length; for (let i = 0; i < m; i += 3) { const X = q.p[i] * sx, Z = q.p[i + 2] * sz; let a = q.n[i] / sx, h = q.n[i + 1] / sy, e = q.n[i + 2] / sz; const l = Math.hypot(a, h, e) || 1; a /= l; h /= l; e /= l; b.p.push(x + X * c + Z * s, y + q.p[i + 1] * sy, z - X * s + Z * c); b.n.push(a * c + e * s, h, -a * s + e * c); b.u.push(X * .25, q.p[i + 1] * .25); b.c.push(q.c[i] * r0, q.c[i + 1] * r1, q.c[i + 2] * r2); } if (ay) for (let i = 0; i < q.i.length; i += 3) b.i.push(st + q.i[i], st + q.i[i + 2], st + q.i[i + 1]); else for (let i = 0; i < q.i.length; i++) b.i.push(st + q.i[i]); }
  return true;
}
/* örnekli çizim için tek yuvanın geometrisi; uv kutu izdüşümü */
export function geo(ad, yuva, o = {}) {
  const q = L[ad]?.[yuva]; if (!q) return null; const g = new THREE.BufferGeometry(), n = q.p.length / 3, p = q.p.slice(), N = q.n.slice(), u = new Float32Array(n * 2), c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0);
  for (let i = 0; i < n; i++) { const X = p[i * 3], Z = p[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 2]; p[i * 3] = X * c + Z * s; p[i * 3 + 2] = -X * s + Z * c; N[i * 3] = a * c + b * s; N[i * 3 + 2] = -a * s + b * c; const ax = Math.abs(a), ay = Math.abs(N[i * 3 + 1]), az = Math.abs(b), k = o.su || .25; if (ay > ax && ay > az) { u[i * 2] = X * k; u[i * 2 + 1] = Z * k; } else { u[i * 2] = (ax > az ? Z : X) * k; u[i * 2 + 1] = p[i * 3 + 1] * k; } }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('color', new THREE.BufferAttribute(q.c.slice(), 3)); if (o.ao) g.setAttribute('aAO', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(q.i) : new Uint16Array(q.i), 1)); return g;
}
const mz = k => mlz()[YV[k] || 'ana'];
export function ornek(ust, ad, n, o = {}) { const S = []; for (const k in L[ad] || {}) { const m = new THREE.InstancedMesh(geo(ad, k, o), o.mat?.[k] || mz(k), n); m.count = 0; m.frustumCulled = false; m.userData.keep = 1; m.castShadow = o.golge !== 0 && k !== 'cam' && k !== 'isik'; m.receiveShadow = true; m.layers.set(3); if (n > 300 || o.gyok) m.userData.gyok = 1; ust.add(m); S.push(m); } return S; }
/* palmiye malzemeleri */
export function palmMat(M) { if (!M.m['palm-yaprak']) { const S = THREE.MeshStandardMaterial; const y = M.m['palm-yaprak'] = patch(new S({ vertexColors: true, side: THREE.DoubleSide, roughness: .5, envMapIntensity: .7 }), { leaf: 1 }); y.shadowSide = THREE.DoubleSide; M.m['palm-govde'] = patch(new S({ vertexColors: true, roughness: .95, bumpMap: M.puruz(), bumpScale: 1.2 }), { sway: 1 }); } return [M.m['palm-yaprak'], M.m['palm-govde']]; }
export function palmiye(T) { for (const i of [0, 1]) { const a = 'palm' + i; if (!L[a]) return false; T[a] = { l: geo(a, 'yaprak', { ao: 1 }), b: geo(a, 'govde', { ao: 1, su: 6 }), bl: 1 }; } return true; }
/* çatı üstü: güneş enerjili su ısıtıcı, çanak anten, su deposu, baca */
export class Cati {
  constructor(w) { this.w = w; this.x = 1e9; this.z = 0; const n = w.low ? [60, 50, 30, 40] : [240, 220, 110, 150]; this.n = n; this.R = w.low ? 90 : 190; this.q = ['gunes', 'canak', 'depo', 'baca'].map((k, i) => ornek(w.group, k, n[i])); this.r = [K('#2f6fa8'), K('#d9d6cc'), K('#8f969a')]; for (const m of this.q[2]) m.setColorAt(0, new THREE.Color(1, 1, 1)); }
  update(x, z) {
    let kt = 0; for (const G of this.w.b14.values()) if (G) kt++; if (Math.hypot(x - this.x, z - this.z) < 26 && kt === this.kt) return; this.kt = kt; this.x = x; this.z = z; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), n = [0, 0, 0, 0], R = this.R, c = new THREE.Color();
    for (const G of this.w.b14.values()) if (G?.userData.cati) for (const a of G.userData.cati) { const k = a[0]; if (n[k] >= this.n[k] || Math.abs(a[1] - x) > R || Math.abs(a[3] - z) > R) continue; e.set(0, a[4], 0); q.setFromEuler(e); M.compose(p.set(a[1], a[2], a[3]), q, s); for (const m of this.q[k]) m.setMatrixAt(n[k], M); if (k === 2) for (const m of this.q[2]) m.setColorAt(n[k], c.setRGB(...this.r[Math.abs(a[1] * 7 | 0) % 3])); n[k]++; }
    this.q.forEach((S, k) => S.forEach(m => { m.count = n[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }));
  }
}
void U; void rng; void clamp;
