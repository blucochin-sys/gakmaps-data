/* GakMaps: WebGPU hesap gölgelendiricisi. 6 km'lik alanda güneş gölgesi ve gökyüzü açıklığı (köşe karartması) hesaplanır; sonuç çizim motoruna doku olarak verilir. WebGPU yoksa sessizce kapalı kalır. */
import * as THREE from './s3-three.js';
import { U } from './s3-mat.js';
const N = 1024, WG = `
struct Pr{n:u32,tn:u32,half:f32,tc:f32,sx:f32,sz:f32,te:f32,px:f32};
@group(0)@binding(0) var<uniform> P:Pr;@group(0)@binding(1) var<storage,read> T:array<f32>;@group(0)@binding(2) var<storage,read> B:array<u32>;@group(0)@binding(3) var<storage,read_write> O:array<vec2<u32>>;
fn th(p:vec2f)->f32{let u=clamp((p+P.half)/P.tc,vec2f(0.),vec2f(f32(P.tn)-1.001));let i=vec2u(u);let f=fract(u);let w=P.tn;let k=i.y*w+i.x;return mix(mix(T[k],T[k+1u],f.x),mix(T[k+w],T[k+w+1u],f.x),f.y);}
fn bh(p:vec2f)->f32{let u=(p+P.half)/P.px;if(u.x<0.||u.y<0.||u.x>=f32(P.n)||u.y>=f32(P.n)){return 0.;}return f32(B[u32(u.y)*P.n+u32(u.x)]&255u)*.8;}
fn H(p:vec2f)->f32{return th(p)+bh(p);}
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) id:vec3u){if(id.x>=P.n||id.y>=P.n){return;}let p=(vec2f(id.xy)+.5)*P.px-P.half;let g=th(p);let s=vec2f(P.sx,P.sz);
var sh=-500.;var t=P.px*1.4;for(var i=0;i<110;i++){let q=p+s*t;if(abs(q.x)>P.half||abs(q.y)>P.half){break;}sh=max(sh,H(q)-t*P.te);if(t*P.te>420.){break;}t+=max(P.px*.8,t*.03);}
var R6=array<f32,6>(9.,17.,30.,55.,95.,170.);var v=0.;for(var d=0;d<8;d++){let a=f32(d)*.7854+.39;let c=vec2f(cos(a),sin(a));var m=0.;for(var k=0;k<6;k++){let r=R6[k];m=max(m,(H(p+c*r)-g-2.)/r);}v+=1.-m/sqrt(1.+m*m);}
O[id.y*P.n+id.x]=vec2u(pack2x16float(vec2f(sh,v/8.)),pack2x16float(vec2f(g,1.)));}`;
let _dev = null;
const cihaz = () => _dev || (_dev = (async () => { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!a) return null; const d = await a.requestDevice(); const m = d.createShaderModule({ code: WG }), pl = await d.createComputePipelineAsync({ layout: 'auto', compute: { module: m, entryPoint: 'main' } }); d.lost.then(() => { _dev = Promise.resolve(null); }); return { d, pl }; })().catch(e => { console.warn('WebGPU', e); return null; }));
export class Golge {
  constructor(w) { this.w = w; this.t = 0; this.sd = [9, 9, 9]; this.n = -1; this.cx = 1e9; this.ms = 0; this.runs = 0; cihaz().then(g => { this.g = g; this.ok = !!g; }); }
  /* gerekiyorsa yeniden hesapla: güneş döndü, yeni bina geldi, zemin kaydı */
  tick(dt, sd, on) {
    U.uGl.value.w = this.tx && on ? 1 : 0; if (!this.g || this.busy || this.w.dead) return; this.t += dt; if (this.t < 1.2) return; const G = this.w.R[0]; if (!G.H) return; let n = 0; for (const q of this.w.b14.values()) if (q && !q.userData.wait) n++; for (const q of this.w.b13.values()) if (q) n += 100; const d = Math.hypot(sd.x - this.sd[0], sd.y - this.sd[1], sd.z - this.sd[2]); if (d < .02 && n === this.n && this.cx === G.cx && this.cz === G.cz) return; this.t = 0; this.n = n; this.sd = [sd.x, sd.y, sd.z]; this.cx = G.cx; this.cz = G.cz; this.busy = true; this.hesap(G, sd).catch(e => { console.warn('Uzak gölge', e); this.g = null; }).finally(() => { this.busy = false; });
  }
  ciz(G) { const c = this.cv || (this.cv = new OffscreenCanvas(N, N)), x = this.cx2 || (this.cx2 = c.getContext('2d', { willReadFrequently: true })); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.globalCompositeOperation = 'lighten'; const k = N / (G.half * 2), ox = G.half - G.cx, oz = G.half - G.cz, put = L => { if (!L) return; const { p, u, h } = L; for (let i = 0; i < h.length; i++) { let a = u[i]; const X = (p[a * 2] + ox) * k, Z = (p[a * 2 + 1] + oz) * k; if (X < -60 || Z < -60 || X > N + 60 || Z > N + 60) continue; x.fillStyle = `rgb(${h[i]},0,0)`; x.beginPath(); x.moveTo(X, Z); for (a++; a < u[i + 1]; a++) x.lineTo((p[a * 2] + ox) * k, (p[a * 2 + 1] + oz) * k); x.fill(); } }; const has = new Set(); for (const [q, g] of this.w.b14) if (g && !g.userData.wait) { has.add(q); put(g.userData.hl); } for (const S of this.w.b13.values()) if (S) for (const g of S) if (!has.has(g.userData.k)) put(g.userData.hl); return x.getImageData(0, 0, N, N).data; }
  async hesap(G, sd) {
    const { d, pl } = this.g, t0 = performance.now(), px = this.ciz(G), n1 = G.n + 1, mk = (sz, u) => d.createBuffer({ size: sz, usage: u }), S = GPUBufferUsage; if (!this.b) this.b = { u: mk(32, S.UNIFORM | S.COPY_DST), T: mk(n1 * n1 * 4, S.STORAGE | S.COPY_DST), B: mk(N * N * 4, S.STORAGE | S.COPY_DST), O: mk(N * N * 8, S.STORAGE | S.COPY_SRC), R: mk(N * N * 8, S.MAP_READ | S.COPY_DST) }; const b = this.b, l = Math.hypot(sd.x, sd.z) || 1e-4, u = new ArrayBuffer(32); new Uint32Array(u, 0, 2).set([N, n1]); new Float32Array(u, 8, 6).set([G.half, G.half * 2 / G.n, sd.x / l, sd.z / l, Math.max(.05, sd.y / l), G.half * 2 / N]); const cx = G.cx, cz = G.cz;
    d.queue.writeBuffer(b.u, 0, u); d.queue.writeBuffer(b.T, 0, G.H); d.queue.writeBuffer(b.B, 0, px.buffer); const e = d.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(pl); p.setBindGroup(0, d.createBindGroup({ layout: pl.getBindGroupLayout(0), entries: [b.u, b.T, b.B, b.O].map((buffer, i) => ({ binding: i, resource: { buffer } })) })); p.dispatchWorkgroups(N / 8, N / 8); p.end(); e.copyBufferToBuffer(b.O, 0, b.R, 0, N * N * 8); d.queue.submit([e.finish()]); await b.R.mapAsync(GPUMapMode.READ); const o = new Uint16Array(b.R.getMappedRange().slice(0)); b.R.unmap(); if (this.w.dead) return;
    if (!this.tx) { this.tx = new THREE.DataTexture(o, N, N, THREE.RGBAFormat, THREE.HalfFloatType); this.tx.magFilter = this.tx.minFilter = THREE.LinearFilter; } else this.tx.image.data = o; this.tx.needsUpdate = true; U.tGl.value = this.tx; U.uGl.value.set(cx, cz, G.half, 1); this.ms = Math.round(performance.now() - t0); this.runs++;
  }
  dispose() { U.uGl.value.w = 0; U.tGl.value = BOS; this.tx?.dispose(); if (this.b) for (const k in this.b) this.b[k].destroy(); this.b = null; this.g = null; }
}
const BOS = U.tGl.value;
