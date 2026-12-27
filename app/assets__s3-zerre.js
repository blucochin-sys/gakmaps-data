/* GakMaps: parçacık sistemi. Bütün hareket ekran kartında hesaplanır; işlemci yalnız doğan parçacığın yerini, hızını ve türünü yazar. Tek çizim çağrısı. */
import * as THREE from './s3-three.js';
import { U, rng, clamp } from './s3-mat.js';
/* tür: 0 duman/egzoz, 1 toz, 2 yaprak, 3 su zerresi, 4 baca dumanı */
export class Zerre {
  constructor(low) {
    this.n = low ? 260 : 1600; this.i = 0; this.r = rng(77); const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4).fill(k === 0 ? -99 : 0), 4); a.setUsage(THREE.DynamicDrawUsage); return a; }; this.a = [A(0), A(1), A(2)]; ['aP', 'aV', 'aK'].forEach((k, j) => g.setAttribute(k, this.a[j])); g.instanceCount = this.n; this.b0 = 0; this.kirli = 0;
    this.u = { uT: U.uT, uCam: U.uCam, uNoise: U.uNoise, uWind: U.uWind, uL: { value: new THREE.Vector3(1, 1, 1) }, uG: { value: new THREE.Vector3() }, uSd: U.uSd, uYar: { value: 0 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, vertexShader: `attribute vec4 aP,aV,aK;uniform float uT,uWind;uniform sampler2D uNoise;varying vec2 q;varying vec4 k;varying float a,fd,tn;varying vec3 vN;
      void main(){float t=uT-aP.w,L=aV.w,u=t/L;k=aK;q=position.xy;a=0.;vN=vec3(0.,1.,0.);if(u<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
      float tur=floor(aK.x);tn=fract(aP.w*7.31+aP.x);vec3 rz=vec3(.97,0.,.24)*min(uWind,2.5)*(tur==2.?3.4:tur==3.?1.2:2.2);float su=tur==2.?.9:tur==3.?.25:1.6;vec3 p=aP.xyz+aV.xyz*(1.-exp(-t*su))/su+rz*(t-(1.-exp(-t*su))/su);
      if(tur==3.)p.y+=-4.9*t*t;else if(tur==2.){p.y+=-.55*t*(1.-.35*min(uWind,2.));p+=vec3(sin(t*2.1+tn*40.),.35*sin(t*3.3+tn*20.),cos(t*1.7+tn*60.))*.45*min(1.,t);}else p.y+=(tur==4.?.55:.20)*t;
      float sc=aK.y*(tur==2.?1.:tur==3.?1.:mix(1.,aK.z,sqrt(u)));vec4 mv=viewMatrix*vec4(p,1.);
      if(tur==2.){float r1=t*(2.+tn*4.)+tn*30.,r2=t*(1.4+tn*3.);vec3 X=vec3(cos(r1),sin(r2)*.6,sin(r1)),Y=normalize(cross(X,vec3(sin(r2),cos(r1),.4)));vec3 w=p+(X*position.x+Y*position.y*1.5)*sc;vN=normalize(cross(X,Y));mv=viewMatrix*vec4(w,1.);}
      else{float an=tn*6.28+t*(tn-.5)*.7;mat2 R=mat2(cos(an),-sin(an),sin(an),cos(an));mv.xy+=R*position.xy*sc*(tur==3.?vec2(.6,1.5):vec2(1.));}
      a=aK.w*(tur==2.?smoothstep(1.,.9,u)*smoothstep(0.,.05,u):smoothstep(0.,.12,u)*pow(1.-u,1.3));fd=-mv.z;a*=smoothstep(.25,1.1,fd);gl_Position=projectionMatrix*mv;}`, fragmentShader: `varying vec2 q;varying vec4 k;varying float a,fd,tn;varying vec3 vN;uniform sampler2D uNoise;uniform vec3 uL,uG,uSd,fogColor;uniform float fogDensity,uT;
      void main(){if(a<=.002)discard;float tur=floor(k.x),r=length(q)*2.;vec3 c;float al=a;
      if(tur==2.){vec2 p=q*2.;float s=1.-abs(p.y);float w=.62*sqrt(max(0.,s))*(1.-.35*p.y);if(abs(p.x)>w)discard;float dm=smoothstep(.0,.07,abs(p.x));c=mix(vec3(.32,.17,.045),mix(vec3(.17,.20,.045),vec3(.42,.21,.05),tn),.35+.65*dm);c*=uL*(.35+.65*abs(dot(vN,uSd)))+uG;}
      else if(tur==3.){al*=smoothstep(1.,.2,r);c=uL*.62+uG*1.2;}
      else{float n=texture2D(uNoise,q*.23+tn).a*.65+texture2D(uNoise,q*.61+tn*3.).b*.35;al*=smoothstep(1.,.12,r+(.5-n)*.95)*(.45+.9*n);c=(tur==1.?vec3(.52,.44,.34):tur==4.?vec3(.62,.63,.65):vec3(.50,.51,.53))*(uL*(.60+.45*(q.y+.5))+uG);}
      float f=1.-exp(-fogDensity*fogDensity*fd*fd);gl_FragColor=vec4(mix(c,fogColor,f),al);if(gl_FragColor.a<.004)discard;}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.layers.set(3); this.bi = 0;
  }
  /* x, y, z: yer; v: hız; s: boy; b: büyüme; o: saydamlık; d: ömür */
  at(tur, x, y, z, vx, vy, vz, s, b, o, d) { const i = this.i, [P, V, Q] = this.a, k = i * 4; P.array[k] = x; P.array[k + 1] = y; P.array[k + 2] = z; P.array[k + 3] = U.uT.value; V.array[k] = vx; V.array[k + 1] = vy; V.array[k + 2] = vz; V.array[k + 3] = d; Q.array[k] = tur + .1; Q.array[k + 1] = s; Q.array[k + 2] = b; Q.array[k + 3] = o; this.i = (i + 1) % this.n; this.kirli = Math.min(this.n, this.kirli + 1); }
  gonder() { if (!this.kirli) return; const e = this.i, n = this.kirli, b = (e - n + this.n) % this.n; for (const a of this.a) { a.clearUpdateRanges(); if (b + n <= this.n) a.addUpdateRange(b * 4, n * 4); else { a.addUpdateRange(b * 4, (this.n - b) * 4); a.addUpdateRange(0, (b + n - this.n) * 4); } a.needsUpdate = true; } this.kirli = 0; }
  /* çevreye göre doğur */
  tick(dt, S) {
    const w = S.world, G = w?.geo, c = S.cam.position, r = this.r, cur = S.cur, k = this.kis ?? 1; this.mesh.visible = !!S.walk && !U.uIc.value.x; if (!this.mesh.visible || !G || dt <= 0) return; const sun = Math.min(1.6, cur.sun * .16), L = cur.sunc || [1, 1, 1]; this.u.uL.value.set(L[0] * sun, L[1] * sun, L[2] * sun); { const a = cur.amb * .42; this.u.uG.value.set((cur.hor[0] + cur.top[0]) * a + .006, (cur.hor[1] + cur.top[1]) * a + .006, (cur.hor[2] + cur.top[2]) * a + .008); } this.u.fogColor.value.copy(S.scene.fog.color); this.u.fogDensity.value = S.scene.fog.density;
    const olas = h => r() < h * dt * k, wn = Math.min(cur.wind, 2.6);
    /* yaprak: rüzgâr arttıkça çoğalır; yalnız ağaçlık ya da bahçeli yerde */
    if (cur.kmh < 420 && olas(2.2 + wn * 16)) { const a = r() * 6.28, R = 4 + r() * 24, x = c.x + Math.cos(a) * R - wn * 3, z = c.z + Math.sin(a) * R, h = G.h(x, z); if (c.y - h < 40) this.at(2, x, h + 2.5 + r() * 5.5, z, (r() - .5) * .8, -.1, (r() - .5) * .8, .07 + r() * .06, 1, 1, 4 + r() * 4); }
    /* yerden kalkan toz */
    if (wn > .5 && cur.wet < .3 && olas((wn - .5) * 13)) { const a = r() * 6.28, R = 5 + r() * 26, x = c.x + Math.cos(a) * R - wn * 4, z = c.z + Math.sin(a) * R; if (G.ocean(x, z) < .1) this.at(1, x, G.h(x, z) + .15, z, 0, .25 + r() * .3, 0, .5 + r() * .6, 4.5, .07 + .05 * wn, 1.6 + r() * 1.6); }
    /* trafik egzozu */
    const T = G.traffic?.c; if (T && olas(16)) { const a = T[r() * T.length | 0]; if (a?.x != null && Math.hypot(a.x - c.x, a.z - c.z) < 42) { const q = Math.cos(a.ry), s = -Math.sin(a.ry); this.at(0, a.x - q * 2.2 + s * .5, (a.yy ?? G.h(a.x, a.z)) + .28, a.z - s * 2.2 - q * .5, -q * .6, .12, -s * .6, .16, 5.5, .13, 1.5); } }
    /* oyuncunun arabası: egzoz, patinaj dumanı, toprak tozu */
    const C = S.car; if (C) { const q = Math.cos(C.yaw), s = -Math.sin(C.yaw), v = Math.abs(C.v); if (olas(v < 1 ? 7 : 16)) this.at(0, C.x - q * 2.2 + s * .45, C.y + .27, C.z - s * 2.2 - q * .45, -q * .8, .15, -s * .8, .15, 6, v < 1 ? .16 : .10, 1.3); const ky = Math.abs(C.sl || 0) > .9 || C.fren && v > 7, tp = v > 6 && G.zemTur?.(C.x, C.z) === 3; if ((ky || tp) && olas(tp ? 34 : 60)) for (const e of [-.7, .7]) this.at(tp ? 1 : 0, C.x - q * 1.4 + s * e, C.y + .1, C.z - s * 1.4 - q * e, -q * v * .1 + (r() - .5), .5 + r() * .5, -s * v * .1 + (r() - .5), .42, tp ? 6 : 5, tp ? .26 : .22, 1.1 + r() * .8); }
    /* kıyıda kırılan dalganın serpintisi */
    if (cur.wv > .7 && G.hasSea && olas(clamp(cur.wv * 26, 0, 120))) { const a = r() * 6.28, R = 6 + r() * 46, x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R; if (G.ocean(x, z) > .5 && (G.ocean(x + 3.5, z) < .5 || G.ocean(x - 3.5, z) < .5 || G.ocean(x, z + 3.5) < .5 || G.ocean(x, z - 3.5) < .5)) { const n = 5 + (r() * 6 | 0), u = Math.min(9, 2.4 + cur.wv * 1.5); for (let i = 0; i < n; i++) this.at(3, x + (r() - .5) * 2, G.sea + .3, z + (r() - .5) * 2, (r() - .5) * 2.4, u * (.5 + r() * .6), (r() - .5) * 2.4, .06 + r() * .08, 1, .75, 1.1 + r() * .7); this.at(1, x, G.sea + .8, z, 0, u * .35, 0, 1.4, 3, .10, 1.4); } }
    /* soğuk havada baca */
    if (cur.snow > .1 || (S.o?.tempC ?? 12) < 9) { if (olas(9)) { const Q = G.catiM?.q?.[3]?.[0], n = Q?.count || 0; if (n) { const i = (r() * n | 0) * 16, m = Q.instanceMatrix.array; if (Math.hypot(m[i + 12] - c.x, m[i + 14] - c.z) < 130) this.at(4, m[i + 12], m[i + 13] + 1.6, m[i + 14], 0, .7, 0, .5, 5, .20, 4.5); } } }
    this.gonder();
  }
}
