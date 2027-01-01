/* GakMaps: deniz. Dalga alanı her karede ekran kartında ters Fourier dönüşümüyle kurulur: JONSWAP rüzgâr dalgası dağılımı, Hasselmann yön yayılımı, Jacobian'dan doğan köpük.
   Yöntem ve serpinti görseli: GodotOceanWaves, © 2024 Ethan Truong, MIT lisansı. Uzunluklar baskın dalga boyuna, yükseklik belirgin dalga yüksekliğine göre birimsizdir. */
import * as THREE from './s3-three.js';
import { U, rng, clamp } from './s3-mat.js';
export const TD = [8.17, 2.31, .377], KES = [.34, .047];
/* yüzey örnekleyicisi: su ve serpinti aynı dalgayı okur */
export const DNZ = `uniform sampler2D tD0,tD1,tD2,tN0,tN1,tN2;uniform vec4 uDz;uniform sampler2D tH,tO;uniform vec3 uHR,uOR;uniform float uSy;
const mat2 DR=mat2(.864,.503,-.503,.864);
vec2 dq(vec2 p){return p*DR;}
/* p: durgun su üstündeki yer; ar: örnekler arası mesafe (m) */
vec3 dYer(vec2 p,float ar){vec2 q=dq(p);vec3 L=uDz.xyz;vec3 l=log2(max(vec3(ar)*L*float(textureSize(tD0,0).x),vec3(1.)));vec3 d=textureLod(tD0,q*L.x,l.x).xyz+textureLod(tD1,q*L.y,l.y).xyz+textureLod(tD2,q*L.z,l.z).xyz;d.xz=DR*d.xz;return d*uDz.w;}
vec4 kub(sampler2D t,vec2 u){vec2 s=vec2(textureSize(t,0));u=u*s-.5;vec2 f=fract(u),i=u-f;vec4 x=vec4(1.-f.x,f.x,0.,0.),y;vec2 f2=f*f,f3=f2*f;vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3;vec2 g0=w0+w1,g1=w2+w3,h0=(w1/g0-1.+i+.5)/s,h1=(w3/g1+1.+i+.5)/s;return g0.y*(g0.x*textureLod(t,h0,0.)+g1.x*textureLod(t,vec2(h1.x,h0.y),0.))+g1.y*(g0.x*textureLod(t,vec2(h0.x,h1.y),0.)+g1.x*textureLod(t,h1,0.));}
/* kıyıya yakınlık: 0 kara, 1 açık deniz; dalga sığlıkta ve karada bu oranla söner */
float derin(vec2 p){vec2 h=(p-uHR.xy)/(2.*uHR.z)+.5;vec2 e=min(h,1.-h);return min(e.x,e.y)>0.?-textureLod(tH,h,0.).r:30.;}
float acikl(vec2 p,float R){vec2 h=(p-uHR.xy)/(2.*uHR.z)+.5;vec2 e=min(h,1.-h);float k=smoothstep(0.,.04,min(e.x,e.y)),a=1.,b=textureLod(tO,(p-uOR.xy)/(2.*uOR.z)+.5,0.).r;b=smoothstep(.1,.9,b);if(k>0.){a=0.;for(int i=0;i<8;i++){float g=float(i)*.7854;vec2 o=vec2(cos(g),sin(g))*R*(i%2==0?1.:.5)/(2.*uHR.z);a+=smoothstep(-.6,5.,-textureLod(tH,h+o,0.).r);}a=a*.1+.2*smoothstep(-.6,5.,-textureLod(tH,h,0.).r);}return mix(b,a,k);}
float kiyR(){return clamp(10.+uDz.w*4.,12.,130.);}
float gen(float a){return smoothstep(.14,.92,a);}
/* büyük dalganın çukuru deniz dibine inmez, tepesi daha sivridir */
float bas(float y){return y>0.?y*(1.+.012*uDz.w):-10.5*tanh(-y/10.5);}
`;
const QV = `in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}`, H = `precision highp float;precision highp int;precision highp sampler2D;\n`;
export class Dalga {
  constructor(r, low) {
    const gl = r.getContext(), tam = !!gl.getExtension('EXT_color_buffer_float'); this.r = r; const N = this.N = low ? 128 : 256; this.low = low; this.t = 0; this.k = 0; this.son = -1; this.ok = tam || !!gl.getExtension('EXT_color_buffer_half_float');
    const T = low || !tam ? THREE.HalfFloatType : THREE.FloatType, o = { type: T, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, count: 2 };
    this.A = new THREE.WebGLRenderTarget(N * 3, N, o); this.B = new THREE.WebGLRenderTarget(N * 3, N, o);
    const c = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, depthBuffer: false, count: 2, anisotropy: low ? 2 : 8 };
    this.C = [0, 1].map(() => [0, 1, 2].map(() => new THREE.WebGLRenderTarget(N, N, c)));
    this.h0 = this.tayf(N); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const M = (u, f) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: H + QV, fragmentShader: H + f, depthTest: false, depthWrite: false });
    /* tayfın zamandaki hâli; sekiz gerçek alan dört karmaşık alana sığdırılır */
    this.mT = M({ h0: { value: this.h0 }, uN: { value: N }, t: { value: 0 }, uTd: { value: new THREE.Vector3(...TD) } }, `uniform sampler2D h0;uniform int uN;uniform float t;uniform vec3 uTd;layout(location=0)out vec4 a;layout(location=1)out vec4 b;vec2 I(vec2 z){return vec2(-z.y,z.x);}
      void main(){ivec2 c=ivec2(gl_FragCoord.xy);int s=c.x/uN;ivec2 m=ivec2(c.x-s*uN,c.y);float T=s==0?uTd.x:s==1?uTd.y:uTd.z;vec2 n=vec2(m);n-=step(float(uN)*.5,n)*float(uN);vec2 k=n*6.2831853/T;float l=max(length(k),1e-5);vec2 e=k/l;vec4 h=texelFetch(h0,c,0);float w=sqrt(l)*t;vec2 q=vec2(cos(w),-sin(w));vec2 z=vec2(h.x*q.x-h.y*q.y,h.x*q.y+h.y*q.x)+vec2(h.z*q.x+h.w*q.y,-h.z*q.y+h.w*q.x);if(m.x==uN/2||m.y==uN/2)z=vec2(0.);vec2 i=I(z);
      vec2 dx=i*e.x,dz=i*e.y,hx=i*k.x,hz=i*k.y,xx=-z*k.x*e.x,zz=-z*k.y*e.y,xz=-z*k.x*e.y;a=vec4(dx+I(z),dz+I(zz));b=vec4(hx+I(hz),xx+I(xz));}`);
    this.mF = M({ A: { value: null }, B: { value: null }, uN: { value: N }, s: { value: 2 }, y: { value: 0 } }, `uniform sampler2D A,B;uniform int uN,s,y;layout(location=0)out vec4 a;layout(location=1)out vec4 b;vec4 X(vec4 v,vec2 w){return vec4(v.x*w.x-v.y*w.y,v.x*w.y+v.y*w.x,v.z*w.x-v.w*w.y,v.z*w.y+v.w*w.x);}
      void main(){ivec2 c=ivec2(gl_FragCoord.xy);int o=(c.x/uN)*uN,i=y==1?c.y:c.x-o,h=s/2,e=(i/s)*h+i%h;ivec2 p=y==1?ivec2(c.x,e):ivec2(o+e,c.y),q=y==1?ivec2(c.x,e+uN/2):ivec2(o+e+uN/2,c.y);float g=6.2831853*float(i%s)/float(s);vec2 w=vec2(cos(g),sin(g));a=texelFetch(A,p,0)+X(texelFetch(A,q,0),w);b=texelFetch(B,p,0)+X(texelFetch(B,q,0),w);}`);
    /* yer değiştirme, eğim ve köpük; köpük kırılan tepede doğar, yavaş yavaş dağılır */
    this.mS = M({ A: { value: null }, B: { value: null }, E: { value: null }, uN: { value: N }, s: { value: 0 }, q: { value: .1 }, dt: { value: .016 }, kp: { value: 1 } }, `uniform sampler2D A,B,E;uniform int uN,s;uniform float q,dt,kp;layout(location=0)out vec4 a;layout(location=1)out vec4 b;
      void main(){ivec2 c=ivec2(gl_FragCoord.xy),m=c+ivec2(s*uN,0);vec4 u=texelFetch(A,m,0),v=texelFetch(B,m,0);a=vec4(u.x,u.y,u.z,u.w);float J=(1.+v.z*q)*(1.+u.w*q)-v.w*v.w*q*q;float e=texelFetch(E,c,0).a*exp(-dt*(s==0?.55:1.)) ;e+=max(0.,kp-J)*dt*(s==0?7.:5.);b=vec4(v.x,v.y,v.z,clamp(e,0.,1.));}`);
    this.m = new THREE.Mesh(g, this.mT); this.m.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.m); this.c = new THREE.Camera();
    this.u = { tD0: { value: null }, tD1: { value: null }, tD2: { value: null }, tN0: { value: null }, tN1: { value: null }, tN2: { value: null }, uDz: { value: new THREE.Vector4(1, 1, 1, 0) }, uDq: { value: .1 } }; this.bagla();
  }
  tayf(N) {
    const D = new Float32Array(N * N * 3 * 4), H0 = [], R = rng(20), g = 3.3, wp = Math.sqrt(2 * Math.PI), ga = () => { const r = Math.sqrt(-2 * Math.log(Math.max(1e-9, R()))), a = 6.283185 * R(); return [r * Math.cos(a), r * Math.sin(a)]; }; let top = 0;
    const nr = s => { const a = Math.sqrt(s); return s < .4 ? .5 / Math.PI + s * (.220636 + s * (-.109 + s * .09)) : (a * .5 + .0625 / a) / Math.sqrt(Math.PI); };
    for (let c = 0; c < 3; c++) { const T = TD[c], dk = 2 * Math.PI / T, lo = c ? 2 * Math.PI / KES[c - 1] : 2 * Math.PI / 2.6, hi = c < 2 ? 2 * Math.PI / KES[c] : 1e9, A = new Float32Array(N * N * 2); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const nx = x < N / 2 ? x : x - N, ny = y < N / 2 ? y : y - N, kx = nx * dk, ky = ny * dk, k = Math.hypot(kx, ky), z = ga(); if (k < lo || k >= hi || !k || nx === -N / 2 || ny === -N / 2) continue; const w = Math.sqrt(k), p = w / wp, sg = p <= 1 ? .07 : .09, S = Math.pow(w, -5) * Math.exp(-1.25 * Math.pow(p, -4)) * Math.pow(g, Math.exp(-((p - 1) ** 2) / (2 * sg * sg))), s = (p <= 1 ? 6.97 * Math.pow(p, 4.06) : 9.77 * Math.pow(p, -2.5)) + 16 * Math.tanh(1 / p) * .3, th = Math.atan2(ky, kx), d = nr(s) * Math.pow(Math.abs(Math.cos(th / 2)), 2 * s) * .88 + .12 / (2 * Math.PI), a = Math.sqrt(S * d * .5 / w / k) * dk * Math.exp(-((k * T / (N * 2.6)) ** 2)), i = (y * N + x) * 2; A[i] = z[0] * a; A[i + 1] = z[1] * a; top += 2 * (A[i] ** 2 + A[i + 1] ** 2); } H0.push(A); }
    const m = .25 / Math.sqrt(top); H0.forEach((A, c) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 2, j = (((N - y) % N) * N + (N - x) % N) * 2, o = (y * N * 3 + c * N + x) * 4; D[o] = A[i] * m; D[o + 1] = A[i + 1] * m; D[o + 2] = A[j] * m; D[o + 3] = -A[j + 1] * m; } });
    const t = new THREE.DataTexture(D, N * 3, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
  }
  bagla() { const C = this.C[this.k]; for (let i = 0; i < 3; i++) { this.u['tD' + i].value = C[i].textures[0]; this.u['tN' + i].value = C[i].textures[1]; } }
  pas(m, t) { this.m.material = m; this.r.setRenderTarget(t); this.r.render(this.s, this.c); }
  /* Hs: belirgin dalga yüksekliği (m), L: baskın dalga boyu (m), ruz: rüzgâr (km/s) */
  tick(dt, Hs, L, ruz) {
    const u = this.u; u.uDz.value.set(1 / (TD[0] * L), 1 / (TD[1] * L), 1 / (TD[2] * L), Hs); const q = u.uDq.value = Hs / L; if (!this.ok) return; this.t += dt * Math.sqrt(9.81 / L); const r = this.r, t0 = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false;
    if (this.t > 4000) this.t -= 4000; this.mT.uniforms.t.value = this.t + 50; let a = this.A, b = this.B; this.pas(this.mT, a); const f = this.mF.uniforms; for (let y = 0; y < 2; y++) for (let s = 2; s <= this.N; s *= 2) { f.A.value = a.textures[0]; f.B.value = a.textures[1]; f.s.value = s; f.y.value = y; this.pas(this.mF, b); [a, b] = [b, a]; }
    const E = this.C[this.k], Y = this.C[this.k ^= 1], w = this.mS.uniforms; w.A.value = a.textures[0]; w.B.value = a.textures[1]; w.q.value = q; w.dt.value = Math.min(.1, dt); const kp = .40 + .33 * Math.max(clamp((ruz - 25) / 90, 0, 1), clamp((Hs - 2) / 8, 0, 1)); for (let i = 0; i < 3; i++) { w.E.value = E[i].textures[1]; w.s.value = i; w.kp.value = i === 2 ? -9 : kp + (i ? .06 : 0); this.pas(this.mS, Y[i]); } this.bagla(); r.autoClear = ac; r.setRenderTarget(t0);
  }
  hazirla() { const r = this.r, t0 = r.getRenderTarget(), P = []; for (const m of [this.mT, this.mF, this.mS]) { const s = new THREE.Scene(); s.add(new THREE.Mesh(this.g, m)); r.setRenderTarget(this.A); P.push(r.compileAsync(s, this.c)); } r.setRenderTarget(t0); return Promise.all(P).catch(() => {}); }
  dispose() { for (const t of [this.A, this.B, ...this.C.flat()]) t.dispose(); this.h0.dispose(); }
}
/* kırılan tepelerden ve kıyıdan kopan su zerresi */
export class Serpinti {
  constructor(low, su) {
    const n = this.n = low ? 520 : 2600, g = new THREE.InstancedBufferGeometry(), r = rng(9), a = new Float32Array(n * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const tx = new THREE.TextureLoader().load('/assets/s3-serpinti.webp'); tx.colorSpace = THREE.SRGBColorSpace; this.u = { ...su, uT: U.uT, uCam: U.uCam, uNoise: U.uNoise, uR: { value: 200 }, uB: { value: 1 }, uRz: { value: new THREE.Vector3() }, uG: { value: 0 }, tx: { value: tx } };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 s;uniform float uT,uR,uB,uG;uniform vec3 uCam,uRz;varying vec2 v;varying float al,fd,tn;${DNZ}
      void main(){float om=1.1+1.7*s.w+.025*uDz.w,t=uT/om+s.z,c=floor(t),a=fract(t);tn=fract(s.x*13.7+c*.37);vec2 k=fract(s.xy+vec2(c*.6180,c*.3247));float R=uR*(s.z<.45?.3:1.);vec2 p=(floor((uCam.xz/(2.*R))-k+.5)+k)*2.*R;v=position.xy+.5;float d=length(p-uCam.xz);al=0.;gl_Position=vec4(2.,2.,2.,1.);if(d>R)return;
      float ac=uG>.5?acikl(p,kiyR()):1.,ge=gen(ac);if(ge<.02)return;vec3 o=dYer(p,2.)*ge;vec2 q=dq(p);float f=textureLod(tN0,q*uDz.x,1.).a*.75+textureLod(tN1,q*uDz.y,1.).a*.6;float tep=smoothstep(.10,.34,o.y/max(uDz.w,.01));float kir=smoothstep(.22,.70,f)*tep*smoothstep(.7,3.,uDz.w*ge);
      float ky=uG>.5?smoothstep(.72,.42,ac)*smoothstep(.02,.16,ac)*smoothstep(.10,.30,o.y/max(uDz.w,.01))*smoothstep(.5,2.5,uDz.w):0.;float g=max(kir,ky);if(g<.02)return;
      float S=uB*(.5+.9*s.w)*(.45+1.5*a)*(1.+ky*.9);vec3 w=vec3(p.x+o.x,uSy+bas(o.y)+S*.16,p.y+o.z)+uRz*om*a*(.35+.5*s.w);w.y+=(kir*.10+ky*.42*(.4+s.x))*uDz.w*ge*sin(3.1416*min(1.,a*1.15));
      vec4 m=viewMatrix*vec4(w,1.);float an=(tn-.5)*1.3,ca=cos(an),sa=sin(an);m.xy+=mat2(ca,-sa,sa,ca)*position.xy*S*vec2(1.35,1.);fd=-m.z;al=g*smoothstep(0.,.16,a)*pow(1.-a,1.15)*smoothstep(1.5,6.+S,fd)*smoothstep(R,R*.72,d);gl_Position=projectionMatrix*m;}`, fragmentShader: `varying vec2 v;varying float al,fd,tn;uniform sampler2D tx,uNoise;uniform vec3 uFogC;uniform float uFogD,uAmb,uT;void main(){vec4 c=texture2D(tx,tn>.5?vec2(1.-v.x,v.y):v);float n=texture2D(uNoise,v*.31+tn*3.+uT*.03).b;float a=c.a*al*smoothstep(.16,.62,n+al*.45)*.8;if(a<.006)discard;vec3 k=mix(vec3(.72,.79,.83),vec3(1.),c.r)*max(uAmb,.03)*.95;float f=1.-exp(-uFogD*uFogD*fd*fd);gl_FragColor=vec4(mix(k,uFogC,f),a);}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  tick(Hs, L, ruz, geo) { const u = this.u; this.mesh.visible = Hs > .9; u.uR.value = clamp(L * 1.5, 60, 620); u.uB.value = clamp(.9 + Hs * .26, 1, 9.5); const v = Math.min(46, ruz / 3.6 * .6); u.uRz.value.set(v * .864, 0, v * .503); u.uG.value = geo ? 1 : 0; }
}
/* GodotOceanWaves lisansı:
MIT License

Copyright (c) 2024 Ethan Truong

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
