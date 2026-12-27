/* GakMaps: Atatürk Maskı (Buca, Yeşildere sırtı). Yüz, kaya, yazı ve imza Blender'da bu harita için yeniden yontuldu; konum ve ölçü: 38°24′22″K 27°08′45″D, 42 m. */
import * as THREE from './s3-three.js';
import { patch, U } from './s3-mat.js';
import { glbYukle } from './s3-model.js';
const LON = 27.14583, LAT = 38.40611, KOT = 55.3, GERI = 5.2, YON = -Math.PI * .75, url = f => new URL(f, import.meta.url).href;
/* tabanın dış çizgisi, yerel metre: x bakana göre sağ, z yüzün baktığı yön (kuzeybatı) */
const HAL = [[-30.1,16.9],[23.1,16.7],[26.1,9.5],[24.8,3.6],[26.5,-1.4],[41.6,-6.2],[48.7,-11.3],[48.7,-14.1],[45.8,-16.3],[47.7,-22.5],[45.2,-31.6],[37.7,-38.9],[37.4,-46.0],[34.6,-52.1],[25.6,-54.8],[25.5,-62.1],[21.6,-63.8],[17.6,-69.7],[15.2,-68.1],[15.2,-60.4],[12.6,-65.7],[8.0,-66.6],[-10.5,-67.7],[-14.9,-63.9],[-18.4,-64.7],[-38.6,-47.1],[-38.4,-43.8],[-42.9,-38.6],[-42.2,-27.9],[-37.9,-20.0],[-39.7,-10.4],[-26.6,-1.5],[-29.5,6.9],[-33.6,10.6]];
const icinde = (x, z, r) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) on = !on; } return on; };
const doku = (f, srgb) => new Promise((ok, yok) => new THREE.TextureLoader().load(url(f), t => { t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, yok));
/* gece projektörü: aşağıdan ve önden, sıcak beyaz */
const PROJ = `{vec3 pw=vWP-uAn.xyz;float hy=clamp(pw.y/44.,0.,1.);vec3 n9=normalize((vec4(normal,0.)*viewMatrix).xyz);float a9=max(0.,dot(n9,vec3(-.23,-.50,-.83))),b9=max(0.,dot(n9,vec3(-.86,-.34,-.37)));totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.80,.55)*a9*1.05+vec3(1.,.90,.74)*b9*.34+.012)*uNight*uAn.w*mix(1.25,.55,hy)*smoothstep(46.,10.,abs(dot(pw.xz,vec2(-.7071,.7071))));}`;
export class Anit {
  constructor(w) { this.w = w; const p = w.xz(LON, LAT); /* tren hattına değmesin diye yamaçta birkaç metre geride */ this.x = p.x + GERI * .70711; this.z = p.z + GERI * .70711; this.uz = Math.hypot(p.x, p.z) > 60000; }
  yerel(x, z) { const a = x - this.x, b = z - this.z; return [(-a + b) * .70711, (-a - b) * .70711]; }
  /* anıtın oturduğu alan: karodaki yapı ve ağaç buraya konmaz */
  ic(x, z, p = 0) { if (this.uz || Math.abs(x - this.x) > 90 || Math.abs(z - this.z) > 90) return false; const [u, v] = this.yerel(x, z); return icinde(u, v, HAL) || Math.abs(u) < 34 + p && v > -30 - p && v < 34 + p || Math.hypot(u / (46 + p), (v + 26) / (42 + p)) < 1; }
  /* yazının önü açık kalır: ağaç kapatmaz */
  agacsiz(x, z) { if (this.uz || Math.abs(x - this.x) > 130 || Math.abs(z - this.z) > 130) return false; const [u, v] = this.yerel(x, z); return this.ic(x, z, 4) || Math.abs(u) < 40 && v > 0 && v < 78; }
  update(x, z) {
    if (this.uz) return; const d = Math.hypot(x - this.x, z - this.z), g = this.g;
    if (!g) { if (d < 7000 && !this.is && this.w.ready !== false) this.is = this.kur().catch(e => { console.warn('anıt', e); }); return; }
    g.visible = d < 9000; const y = d < (this.w.low ? 260 : 620); this.yk.visible = y; this.uk.visible = !y;
  }
  async kur() {
    const w = this.w, [gl, P, N] = await Promise.all([glbYukle('maske.glb'), doku('bl/maske-p.webp', true), doku('bl/maske-n.jpg')]); if (w.dead) return; const G = {}; gl.scene.updateWorldMatrix(true, true); gl.scene.traverse(q => { if (q.isMesh) G[(q.parent && q.parent !== gl.scene && q.parent.name || q.name).replace(/\W?\d+$/, '')] = q.geometry.clone().applyMatrix4(q.matrixWorld); });
    const S = THREE.MeshStandardMaterial, uAn = this.uAn = { value: new THREE.Vector4(this.x, KOT, this.z, .36) }, ek = (m, o, f) => { patch(m, o); const h = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { h(s, r); s.uniforms.uAn = uAn; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uAn;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + PROJ); f?.(s); }; m.customProgramCacheKey = () => 'anit' + JSON.stringify(Object.keys(o)) + (f ? f.ad : ''); return m; };
    /* beton yüz: pişmiş yüzey yönü ve gölge, yakında ince taneli doku */
    const tane = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float d=length(vWP-uCam),k=smoothstep(90.,6.,d);if(k>0.){vec2 q=mat2(.86,.51,-.51,.86)*vec2((vWP.x-vWP.z)*.7071,vWP.y);vec2 g=vec2(texture2D(uNoise,q*.31).b+texture2D(uNoise,q*1.3).a*.6,texture2D(uNoise,q.yx*.29).b+texture2D(uNoise,q.yx*1.1).a*.6)-.8;normal=normalize(normal+(viewMatrix*vec4(g.x*.7071,g.y,-g.x*.7071,0.)).xyz*.16*k);}}'); }; tane.ad = 't';
    const yuz = ek(new S({ map: P, normalMap: N, normalMapType: THREE.ObjectSpaceNormalMap, roughness: .86, envMapIntensity: .85 }), {}, tane);
    /* kaya: üç yönden izdüşen taş dokusu, köşe renginde ortam kapanması */
    const rk = w.mats.plain('rock'), kf = s => { s.uniforms.tKr = { value: rk.map }; s.uniforms.tKn = { value: rk.nrm || rk.normalMap }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tKr,tKn;const mat3 R9=mat3(.7986,.5463,-.2526,-.4698,.8194,.2862,.3633,-.1100,.9250)*mat3(.8660,0.,.5,0.,1.,0.,-.5,0.,.8660);vec3 uc9(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}')
      .replace('#include <color_fragment>', 'vec3 kp9=R9*vWP,kw9=pow(abs(normalize(R9*vWN)),vec3(4.));kw9/=kw9.x+kw9.y+kw9.z;{float ao9=vColor.r;vec3 a=uc9(tKr,kp9*.037,kw9),b=uc9(tKr,kp9.zxy*.123+.37,kw9.zxy);float iz9=texture2D(uNoise,vec2(dot(vWP,vec3(.61,.33,-.72)),dot(vWP,vec3(-.21,.42,.18)))*.013).a,ot=texture2D(uNoise,mat2(.8,.6,-.6,.8)*vWP.xz*.03).b;vec3 c=mix(vec3(.50,.44,.36),vec3(.62,.58,.51),iz9);c*=(.42+1.05*mix(a,b,.45))*(.88+.24*ot);c*=.86+.28*texture2D(uNoise,vec2(dot(kp9,vec3(.7,.2,.1)),dot(kp9,vec3(-.1,.6,.4)))*.09).b;c=mix(c,vec3(.27,.28,.16)*(.6+.8*b.g),smoothstep(.72,.95,normalize(vWN).y)*smoothstep(.42,.62,ot+iz9*.2)*.75);diffuseColor.rgb*=c*mix(.22,1.,ao9*ao9*.45+ao9*.55);}')
      .replace('#include <normal_fragment_maps>', '{float k=smoothstep(420.,15.,length(vWP-uCam));vec3 a=uc9(tKn,kp9*.037,kw9)*2.-1.,b=uc9(tKn,kp9.zxy*.123+.37,kw9.zxy)*2.-1.;vec2 g=a.xy*.9+b.xy*.7*k;vec3 t1=normalize(cross(normalize(vWN),vec3(.13,.97,.2))),t2=cross(normalize(vWN),t1);normal=normalize(normal+(viewMatrix*vec4((t1*g.x+t2*g.y)*.85,0.)).xyz);}'); }; kf.ad = 'k';
    const kaya = ek(new S({ vertexColors: true, roughness: .96, envMapIntensity: .7 }), { ao: 0 }, kf), pano = ek(new S({ vertexColors: true, roughness: .84, envMapIntensity: .8 }), {}, tane), yazi = ek(new S({ color: '#2f2a24', roughness: .42, metalness: .55 }), {});
    const g = new THREE.Group(), yk = this.yk = new THREE.Group(), uk = this.uk = new THREE.Group(), koy = (k, a, m, gl) => { const e = G[a]; if (!e) return; const q = new THREE.Mesh(e, m); q.castShadow = gl; q.receiveShadow = true; k.add(q); }; koy(yk, 'yuz', yuz, true); koy(yk, 'kaya', kaya, true); koy(yk, 'pano', pano, true); koy(yk, 'yazi', yazi, false); koy(uk, 'yuzu', yuz, true); koy(uk, 'kayau', kaya, true); koy(uk, 'pano', pano, false); koy(uk, 'yazi', yazi, false);
    g.add(yk, uk); g.position.set(this.x, KOT, this.z); g.rotation.y = YON; g.updateMatrixWorld(true); w.derle && await w.derle([yk, uk]); if (w.dead) return; w.group.add(g); this.g = g;
    const c = Math.cos(YON), s = Math.sin(YON), R = HAL.map(([u, v]) => [this.x + u * c + v * s, this.z - u * s + v * c]), X = R.map(a => a[0]), Z = R.map(a => a[1]); w.ekle({ ring: R, y0: KOT - 14, y1: KOT + 43, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) });
  }
}
void U;
