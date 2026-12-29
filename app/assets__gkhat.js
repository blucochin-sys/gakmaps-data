/* GakMaps · cephe hatları: her savaşın hattı, kaynağının her sürümünden okunan işaretli uzaklık alanıdır (gk-hat-*.bin).
   İki kayıt arasındaki ilerleme hattan dışa doğru yürütülür; ülke alanı haritanın kendi sınırından üçgenlenir, renk sınırdan taşmaz. Üçgenleme: earcut (ISC). */
import earcut from '/assets/gk-earcut.js';
const mx = lo => (lo + 180) / 360, my = la => { const s = Math.sin(la * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
const VS = `#version 300 es
in vec2 p;uniform mat4 m;out vec2 q;void main(){q=p;gl_Position=m*vec4(p,0.,1.);}`;
/* a: şimdiki kayıt, b: sonraki, l: gecikmeli, z: yıl başı */
const FS = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 q;out vec4 o;
uniform sampler2D a,b,l,z;uniform float f,ol,op,ts,yb,tr;uniform vec4 kt;uniform vec3 rk[4];uniform vec3 hk;uniform int nc;
vec4 al(vec4 v){return nc==1?vec4(v.r,-1.,-1.,-1.):nc==2?vec4(v.rg,-1.,-1.):nc==3?vec4(v.rgb,-1.):v;}
void tar(vec4 d,out int i,out float m){i=0;m=d.x;if(d.y>m){m=d.y;i=1;}if(d.z>m){m=d.z;i=2;}if(d.w>m){m=d.w;i=3;}}
/* alan 11 dokudan uzağı doymuş verir: uzak görünümde bile hat sanılmaz */
float uz(float v,float s){return v*s+sign(v)*smoothstep(.45,.69,abs(v))*14.;}
void main(){vec2 u=q*kt.zw+kt.xy;vec4 A,B,L,Z;bool ic=u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.;
if(ic){A=al(texture(a,u));B=al(texture(b,u));L=al(texture(l,u));Z=al(texture(z,u));}else{A=B=L=Z=vec4(-1.);}
float s=15.875*ol;vec4 D=mix(A,B,f);int i,j,k;float d,e,g;tar(D,i,d);tar(L,j,e);tar(Z,k,g);d=uz(d,s);e=uz(e,s);g=uz(g,s);
float c=clamp(d+.5,0.,1.),lc=clamp(e+.5,0.,1.),zc=clamp(g+.5,0.,1.);if(d<=-.5)i=e>0.?j:i;
vec3 R=rk[i];float ic2=.5+.5*exp(-max(d,0.)/9.);float al1=mix(.34,.78,ic2);
float ya=(i==j)?lc:0.,yz=(i==k)?zc:0.;
/* yılbaşından beri alınan: ince çizgili, son günlerde alınan: parlak */
float ta=smoothstep(.32,.5,abs(fract((gl_FragCoord.x+gl_FragCoord.y)/(8.*tr))-.5)*2.);
vec3 c1=mix(R,R*1.18+.1,yb*(1.-yz)*ta);float a1=mix(al1,min(1.,al1+.2),yb*(1.-yz));
float yn=(1.-ya);c1=mix(c1,mix(R,vec3(1.),.34+.1*sin(ts*3.2)),yn*.85);a1=mix(a1,.96,yn);
/* taraf dışı: hükûmet; kaybedilen yer kısa süre açık renkte kalır */
float kay=lc*(1.-c);vec3 c0=mix(hk,mix(hk,vec3(1.),.52),kay);float a0=mix(.30,.9,kay);
float kzy=yb*zc*(1.-c)*(1.-kay);c0=mix(c0,hk*1.25+.08,kzy*ta);a0=mix(a0,.46,kzy);
a0=mix(a0,a0+.16,exp(-max(-d,0.)/8.)*(1.-c)*step(-900.,d));
vec4 r=vec4(c1*a1,a1)*c+vec4(c0*a0,a0)*(1.-c);
float ln=1.-smoothstep(.55*tr,1.35*tr,abs(d)),gl=1.-smoothstep(1.3*tr,3.2*tr,abs(d));if(!ic)ln=gl=0.;
r=mix(r,vec4(vec3(.03,.02,.04)*.7,.7),gl*.6);r=mix(r,vec4(mix(R,vec3(1.),.72),1.),ln);
o=r*op;}`;
/* olaylar: patlama anında parlar, sonra yanık izi olarak kalır */
const PV = `#version 300 es
in vec2 p;in vec3 b;uniform mat4 m;uniform float T,hz,tr,olc,kal;uniform vec2 of;uniform int sv;out float y,s;
void main(){float ya=(T-b.x)/hz;int w=int(b.z+.5);if(ya<0.||(sv>=0&&w!=sv)){gl_Position=vec4(9.);gl_PointSize=0.;return;}
gl_Position=m*vec4(p,0.,1.);y=ya;s=b.y;float bu=(3.1+min(9.,b.y*.055))*olc;float fl=exp(-ya*3.2)*(10.+min(34.,b.y*.22))*olc;gl_PointSize=(bu+fl)*tr;}`;
const PF = `#version 300 es
precision highp float;in float y,s;uniform float kal,hz;out vec4 o;void main(){vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);if(d>1.)discard;
float fl=exp(-y*3.2);float sn=kal>0.?mix(.42,.8,exp(-y*hz/kal)):.8*exp(-y*hz/26.);float ke=1.-smoothstep(.45,1.,d);
vec3 sg=mix(vec3(.16,.05,.03),vec3(1.,.36,.08),exp(-y*.55));vec3 r=mix(sg,vec3(1.,.93,.74),fl);float a=max(sn*ke,fl*pow(1.-d,1.6));if(a<.01)discard;o=vec4(r*a,a);}`;
export function hatKur({ gb, ac, sinir }) {
  const S = {}, ME = {}; let gl = null, P = null, PP = null, E = null, son = null, prT = -1; const st = { gn: 0, sv: '', liste: [], lag: 10, op: 1, goster: 0, hz: 1.5, kal: 0, no: -1, nokta: 1 };
  const prog = (v, f) => { const sh = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); return h; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i).name; U[u.replace('[0]', '')] = gl.getUniformLocation(p, u); } return { p, U }; };
  /* ---------- kayıt dosyası ---------- */
  const v0 = [0, 0, 0, 0];
  function coz(h, u) {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength), W = h.w, H = h.h, C = h.s.length, K = C === 3 ? 4 : C, d = { h, W, H, C, K, A: [], ix: [0, 0, 0], kr: [], tx: null }, bas = new Int8Array(W * H * K).fill(-88);
    const blok = (i, f) => { let o = h.f[i][1]; for (let n = h.f[i][2]; n > 0; n--) { const c = v.getUint8(o), x = v.getUint16(o + 1, true), y = v.getUint16(o + 3, true), w = v.getUint16(o + 5, true), hh = v.getUint16(o + 7, true); f(c, x, y, w, hh, o + 9); o += 9 + w * hh; } };
    blok(0, (c, x, y, w, hh, o) => { for (let j = 0; j < hh; j++) { let s = 0, q = (j * W) * K + c; for (let i = 0; i < w; i++, q += K) { s = (s + v.getInt8(o + j * w + i)) << 24 >> 24; bas[q] = s; } } });
    d.A = [bas.slice(), bas.slice(), bas.slice(), bas]; d.kr = [1, 1, 1, 1].map(() => [0, 0, W, H]);
    const adim = (a, i, y1) => { const A = d.A[a], R = d.kr[a]; blok(i, (c, x, y, w, hh, o) => { for (let j = 0; j < hh; j++) { let q = ((y + j) * W + x) * K + c, p = o + j * w; if (y1 > 0) for (let k = 0; k < w; k++, q += K) A[q] += v.getInt8(p++); else for (let k = 0; k < w; k++, q += K) A[q] -= v.getInt8(p++); } if (R[2] <= R[0]) { R[0] = x; R[1] = y; R[2] = x + w; R[3] = y + hh; } else { R[0] = Math.min(R[0], x); R[1] = Math.min(R[1], y); R[2] = Math.max(R[2], x + w); R[3] = Math.max(R[3], y + hh); } }); };
    d.git = (a, i) => { while (d.ix[a] < i) adim(a, ++d.ix[a], 1); while (d.ix[a] > i) adim(a, d.ix[a]--, -1); };
    d.kac = g => { const F = h.f; let a = 0, b = F.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (F[m][0] <= g) a = m; else b = m - 1; } return a; }; return d;
  }
  const yuk = {};
  function yukle(k, lod) { const n = k + (lod ? '' : '0'); return yuk[n] || (yuk[n] = ac('/assets/gk-hat-' + n + '.bin').then(([h, u]) => { (S[k] || (S[k] = {}))[lod ? 'b' : 'k'] = coz(h, u); gb.triggerRepaint(); return ag(k, h.ul); }).catch(e => { delete yuk[n]; throw e; })); }
  function ag(k, ul) { return ME[k] || (ME[k] = Promise.all(ul.map(sinir)).then(G => { const V = [], I = []; let o = null; for (const g of G) for (const p of g) { const v = [], hl = []; p.forEach((r, i) => { if (i) hl.push(v.length / 2); for (let q = 0; q < r.length - 1; q++) { if (!o) o = [mx(r[q][0]), my(r[q][1])]; v.push(mx(r[q][0]) - o[0], my(r[q][1]) - o[1]); } }); const b = V.length / 2; for (const t of earcut(v, hl)) I.push(b + t); for (const q of v) V.push(q); } S[k].me = { o, v: new Float32Array(V), i: new Uint32Array(I) }; gb.triggerRepaint(); }).catch(e => { delete ME[k]; throw e; })); }
  /* ---------- çizim ---------- */
  const F3 = { 1: ['R8_SNORM', 'RED'], 2: ['RG8_SNORM', 'RG'], 4: ['RGBA8_SNORM', 'RGBA'] };
  function doku(d) {
    const [fi, fo] = F3[d.K]; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.activeTexture(gl.TEXTURE0);
    if (!d.tx) d.tx = d.A.map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + a], gl[b]); gl.texStorage2D(gl.TEXTURE_2D, 1, gl[fi], d.W, d.H); return t; });
    for (let a = 0; a < 4; a++) { const R = d.kr[a]; if (R[2] <= R[0]) continue; if (d.K < 4) { R[0] &= ~3; R[2] = Math.min(d.W, (R[2] + 3) & ~3); } gl.bindTexture(gl.TEXTURE_2D, d.tx[a]); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, d.W); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, R[0]); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, R[1]); gl.texSubImage2D(gl.TEXTURE_2D, 0, R[0], R[1], R[2] - R[0], R[3] - R[1], gl[fo], gl.BYTE, d.A[a]); d.kr[a] = [0, 0, 0, 0]; if (a === 3) d.A[3] = null, d.kr[3] = [0, 0, 0, 0]; }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  }
  const kay = (m, x, y) => { const r = new Float32Array(16); for (let i = 0; i < 16; i++) r[i] = m[i]; for (let i = 0; i < 4; i++) r[12 + i] = m[i] * x + m[4 + i] * y + m[12 + i]; return r; };
  const dun = m => { const c = gb.getCenter().lng, k = Math.floor((c + 180) / 360), R = [k]; const w = 360 / Math.pow(2, gb.getZoom()) * gb.getContainer().clientWidth / 512; if (c - w / 2 < k * 360 - 180) R.push(k - 1); if (c + w / 2 > k * 360 + 180) R.push(k + 1); return R; };
  const TB = {
    id: 'gkcp-f', type: 'custom', renderingMode: '2d', onAdd(m, g) { gl = g; P = prog(VS, FS); },
    render(g, mat) {
      if (!st.goster || !P) return; const ek = gb.getZoom(), tr = Math.min(2, devicePixelRatio || 1), wx = 512 * Math.pow(2, ek) * tr; let hz = 0;
      for (const w of st.liste) {
        const s = S[w.k]; if (!s || !s.me) continue; const d = (st.sv === w.k && s.b) || s.k || s.b; if (!d) continue; const F = d.h.f, gn = st.gn, i = d.kac(gn), j = Math.min(F.length - 1, i + 1), f = j > i ? Math.max(0, Math.min(1, (gn - F[i][0]) / (F[j][0] - F[i][0]))) : 0;
        d.git(0, i); d.git(1, j); d.git(2, d.kac(gn - st.lag)); doku(d); if (!hz) { hz = 1; g.useProgram(P.p); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.disable(g.DEPTH_TEST); g.disable(g.STENCIL_TEST); g.disable(g.CULL_FACE); ['a', 'b', 'l', 'z'].forEach((n, q) => g.uniform1i(P.U[n], q)); }
        const M1 = s.me; if (!M1.va) { M1.va = g.createVertexArray(); g.bindVertexArray(M1.va); const b = g.createBuffer(), e = g.createBuffer(), l = g.getAttribLocation(P.p, 'p'); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, M1.v, g.STATIC_DRAW); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, M1.i, g.STATIC_DRAW); M1.n = M1.i.length; M1.v = M1.i = null; } else g.bindVertexArray(M1.va);
        for (let q = 0; q < 4; q++) { g.activeTexture(g.TEXTURE0 + q); g.bindTexture(g.TEXTURE_2D, d.tx[q]); }
        const [x0, y0, x1, y1] = d.h.m, ew = x1 - x0, eh = y1 - y0; g.uniform4f(P.U.kt, (M1.o[0] - x0) / ew, (M1.o[1] - y0) / eh, 1 / ew, 1 / eh); g.uniform1f(P.U.f, f); g.uniform1f(P.U.ol, wx * ew / d.W / 15.875 * 127 / 8); g.uniform1f(P.U.op, st.op * (st.sv && st.sv !== w.k ? .5 : 1)); g.uniform1f(P.U.ts, performance.now() / 1000 % 1000); g.uniform1f(P.U.yb, st.sv === w.k ? 1 : .35); g.uniform1f(P.U.tr, tr); g.uniform1i(P.U.nc, d.C); g.uniform3fv(P.U.rk, w.rk); g.uniform3fv(P.U.hk, w.hk);
        for (const k of dun()) { g.uniformMatrix4fv(P.U.m, false, kay(mat, M1.o[0] + k, M1.o[1])); g.drawElements(g.TRIANGLES, M1.n, g.UNSIGNED_INT, 0); }
      }
      if (hz) { g.bindVertexArray(null); g.activeTexture(g.TEXTURE0); }
    }
  };
  const NK = {
    id: 'gkolay', type: 'custom', renderingMode: '2d', onAdd(m, g) { gl = g; PP = prog(PV, PF); },
    render(g, mat) {
      if (!st.goster || !st.nokta || !E || !PP) return; const tr = Math.min(2, devicePixelRatio || 1), z = gb.getZoom() + 1; if (!E.va) { E.va = g.createVertexArray(); g.bindVertexArray(E.va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, E.v, g.STATIC_DRAW); const a = g.getAttribLocation(PP.p, 'p'), b = g.getAttribLocation(PP.p, 'b'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 20, 0); g.enableVertexAttribArray(b); g.vertexAttribPointer(b, 3, g.FLOAT, false, 20, 8); E.v = null; } else g.bindVertexArray(E.va);
      g.useProgram(PP.p); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.disable(g.DEPTH_TEST); g.disable(g.STENCIL_TEST); g.uniform1f(PP.U.T, st.gn); g.uniform1f(PP.U.hz, st.hz); g.uniform1f(PP.U.tr, tr); g.uniform1f(PP.U.olc, Math.max(.72, Math.min(1.5, .72 + (z - 3) * .13))); g.uniform1f(PP.U.kal, st.kal); g.uniform1i(PP.U.sv, st.no);
      for (const k of dun()) { g.uniformMatrix4fv(PP.U.m, false, kay(mat, k, 0)); g.drawArrays(g.POINTS, 0, E.n); } g.bindVertexArray(null);
    }
  };
  function ekle() { if (gb.getLayer('gkcp-f')) return; gb.addLayer(TB, gb.getLayer('water') ? 'water' : undefined); gb.addLayer(NK); }
  return {
    st, S, yukle, ekle, olaylar(v, n) { E = { v, n }; }, ciz() { if (st.goster) gb.triggerRepaint(); },
    /* anlık sayılar: [şimdi km²[], kazanılan[], kaybedilen[]] */
    sayi(k, gn) { const s = S[k], d = s && (s.b || s.k); if (!d) return null; const F = d.h.f, i = d.kac(gn), j = Math.min(F.length - 1, i + 1), f = j > i ? Math.max(0, Math.min(1, (gn - F[i][0]) / (F[j][0] - F[i][0]))) : 0, ar = q => F[i][q].map((v, c) => v + (F[j][q][c] - v) * f); return [ar(3), ar(4), ar(5)]; }
  };
}
