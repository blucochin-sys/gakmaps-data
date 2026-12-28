/* GakMaps · haritada yüzen 3D donanma. Modeller hazır alınmıştır (CC BY 4.0, Sketchfab):
   USS Enterprise CVN-65 ve hangar düzeni: Muhamad Mirza Arrafi · Liaoning: huangzf · Arleigh Burke DDG-51: Yi Tsung Lee (WTigerTw) · tanker: KoreanNavy.
   Üçgen ve doku sayısı glTF-Transform ile azaltıldı. Su dokusu: three.js waternormals (MIT). */
import * as T from '/assets/s3-three.js';
import { GLTFLoader } from '/assets/gk-gltf.js';
import { MeshoptDecoder } from '/assets/gk-meshopt.js';
/* boy: gerçek boy (m), yon: burnu +X'e çeviren dönüş, su: su çizgisi (model birimi), k: model birimi → metre */
const TIP = {
  ug: { u: 'gk-gemi-ug.glb', boy: 342, en: 78, yon: 0, su: 21 }, ug2: { u: 'gk-gemi-ug2.glb', boy: 305, en: 72, yon: -Math.PI / 2, su: 9.5 },
  mu: { u: 'gk-gemi-muhrip.glb', boy: 154, en: 20, yon: 0, su: 0, birim: 1 }, ta: { u: 'gk-gemi-tanker.glb', boy: 183, en: 30, yon: 0, su: 0, birim: 1 }
};
const DUZEN = { ug: [[.98, .62], [.72, -.78], [-.72, .8], [-.98, -.5], [.05, 1.12], [1.5, 0]], ug2: [[.98, .62], [.72, -.78], [-.72, .8]], mu: [[-.75, .95], [-.95, -.85], [.9, -1.1], [.95, 1.05]], ta: [[-.4, 1.0]] };
const EGIM = .7, SE = Math.sin(EGIM);
export function kur(kap) {
  const r = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }), c = r.domElement; c.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:640'; c.className = 'gk3g'; kap.appendChild(c); r.setClearColor(0, 0); r.autoClear = false;
  const S = new T.Scene(), cam = new T.OrthographicCamera(0, 1, 0, -1, -6000, 6000), L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  S.add(new T.HemisphereLight(0xeaf4ff, 0x4a6a84, 2.6)); const gn = new T.DirectionalLight(0xfff2dc, 3); gn.position.set(-.55, .8, .75); S.add(gn);
  const nrm = new T.TextureLoader().load('/assets/gk-su-n.webp'); nrm.wrapS = nrm.wrapT = T.RepeatWrapping; const zmn = { value: 0 };
  /* köpük: baş dalgası, borda boyunca kırılma ve pervane izi */
  const iz = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: zmn, n: { value: nrm }, hy: { value: .1 } }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float t,hy;uniform sampler2D n;
float g(vec2 q){return texture2D(n,q).r*.5+texture2D(n,q*1.9+.37).g*.5;}
void main(){vec2 q=p;float ak=t*.35;float s=g(vec2(q.x*.9+ak*.5,q.y*2.6))*.6+g(vec2(q.x*2.7+ak,q.y*6.))*.4;float y=abs(q.y),x=q.x;
float gv=hy*(1.-pow(clamp((x-.12)/.4,0.,1.),2.2));float ic=smoothstep(-.5,-.36,x)*smoothstep(.53,.47,x);
float bd=ic*smoothstep(gv+.055,gv+.004,y)*(.25+.75*smoothstep(-.3,.45,x));
float vk=.5-x;float vy=hy*.45+vk*.27;float bas=smoothstep(.03+vk*.03,0.,abs(y-vy))*smoothstep(.0,.06,vk)*exp(-vk*2.3);
float ar=-.46-x;float gen=hy*.8+ar*.075;float son=smoothstep(0.,.07,ar)*smoothstep(gen,gen*.2,y)*exp(-ar*1.5);
float a=clamp(bd+bas*.75+son*.8,0.,1.);a*=smoothstep(.36,.68,s+a*.22);a*=smoothstep(-2.35,-1.7,x);gl_FragColor=vec4(mix(vec3(.72,.87,.94),vec3(1.),a),a*.85);}` });
  /* deniz: haritanın suyuna karışan dalgalı yüzey */
  const su = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: zmn, n: { value: nrm } }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float t;uniform sampler2D n;
void main(){float d=length(p);vec3 a=texture2D(n,p*1.1+vec2(t*.016,t*.011)).xyz+texture2D(n,p*2.3-vec2(t*.013,-t*.019)).xyz-1.;vec3 m=normalize(vec3(a.x*.9,1.9,a.y*.9));vec3 i=normalize(vec3(-.55,.8,.75));vec3 g=normalize(vec3(0.,.78,.62));
float df=clamp(dot(m,i),0.,1.);float sp=pow(clamp(dot(m,normalize(i+g)),0.,1.),70.);vec3 r=mix(vec3(.03,.16,.29),vec3(.10,.37,.53),df*df)+vec3(.9,.97,1.)*sp*.55;float al=smoothstep(1.,.28,d);gl_FragColor=vec4(r,al*.8);}` });
  const duzU = (x0, x1, y0, y1) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([x0, 0, y0, x1, 0, y0, x1, 0, y1, x0, 0, y1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); return g; };
  const izG = duzU(-2.4, .72, -.95, .95), suG = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), gizli = new T.MeshBasicMaterial({ colorWrite: false });
  const M = {}, P = {}; let hazirCb = null;
  function yukle(k) { if (P[k]) return P[k]; const q = TIP[k]; return P[k] = L.loadAsync('/assets/' + q.u).then(g => { const o = g.scene, b = new T.Box3().setFromObject(o), z = b.getSize(new T.Vector3()), m = b.getCenter(new T.Vector3()), bz = Math.max(z.x, z.z); o.position.set(-m.x, -(q.birim ? .013 : b.min.y + (k === 'ug' ? 15 : 10)), -m.z); const d = new T.Group(); d.add(o); d.rotation.y = q.yon; const s = new T.Group(); s.add(d); if (q.birim) d.scale.set(1, 1, q.en / q.boy); else d.scale.setScalar(1 / bz);
      o.traverse(e => { if (e.isMesh) { e.material.side = T.DoubleSide; e.material.metalness = .05; if (k !== 'ta') e.material.color.multiplyScalar(k === 'mu' ? 2.1 : 1.35); e.frustumCulled = false; } }); M[k] = s; hazirCb && hazirCb(k); return s; }).catch(e => { console.warn('gemi modeli', k, e && e.message || e); }); }
  function gemi(k) { const h = new T.Group(), g = M[k].clone(true); h.add(g); const w = new T.Mesh(izG, iz.clone()); w.material.uniforms.t = zmn; w.material.uniforms.n = iz.uniforms.n; w.material.uniforms.hy.value = TIP[k].en / TIP[k].boy / 2 * (k === 'ug' || k === 'ug2' ? .62 : 1); w.position.y = .002; w.renderOrder = 2; w.frustumCulled = false; h.add(w); h.g = g; return h; }
  const F = new Map(); let W = 0, H = 0, son = 0;
  function filo(q) {
    let f = F.get(q.key); if (f && f.im === q.tip + q.esk) return f; if (f) S.remove(f.k); if (!M[q.tip] || (q.esk && !M.mu)) return null;
    const k = new T.Group(), y = new T.Group(); k.rotation.x = EGIM; k.add(y); const R = q.esk ? 1.75 : 1.05, ds = new T.Mesh(suG, gizli); ds.scale.setScalar(R * 1.7); ds.renderOrder = -2; const sz = new T.Mesh(suG, su); sz.scale.setScalar(R * 1.18); sz.position.y = .0005; sz.layers.set(1); k.add(ds, sz); const G = [];
    const a = gemi(q.tip); y.add(a); G.push([a, 0]); const D = DUZEN[q.tip]; for (let i = 0; i < Math.min(q.esk, D.length); i++) { const e = gemi('mu'), o = q.tip === 'mu' ? 1 : TIP.mu.boy / TIP[q.tip].boy * 1.12; e.scale.setScalar(o); e.position.set(D[i][0] * (q.tip === 'mu' ? 1.05 : 1), 0, D[i][1] * (q.tip === 'mu' ? .8 : .72)); y.add(e); G.push([e, i + 1]); }
    f = { k, y, G, im: q.tip + q.esk }; S.add(k); F.set(q.key, f); return f;
  }
  return {
    c, hazir: k => !!M[k] && !!M.mu, yukle, oldu: f => { hazirCb = f; }, SE,
    /* Q: [{ key, tip, esk, x, y (piksel), boy (piksel), yon (ekran açısı) }] */
    ciz(Q, w, h, dpr, ts) {
      if (w !== W || h !== H || r.getPixelRatio() !== dpr) { W = w; H = h; r.setPixelRatio(dpr); r.setSize(w, h); cam.right = w; cam.bottom = -h; cam.updateProjectionMatrix(); } zmn.value = ts / 1000; const v = new Set();
      for (const q of Q) { const f = filo(q); if (!f) continue; v.add(q.key); f.k.visible = true; f.k.position.set(q.x, -q.y, 0); f.k.scale.setScalar(q.boy); f.y.rotation.y = Math.atan2(-Math.sin(q.yon) / SE, Math.cos(q.yon)); for (const [g, i] of f.G) { const t = ts / 1000 + i * 1.9; g.g.rotation.set(Math.sin(t * .62) * .022, 0, Math.sin(t * .8 + 1) * .012); g.g.position.y = Math.sin(t * .72) * .0035; } }
      r.clear(); for (const [k, f] of F) f.k.visible = v.has(k); cam.layers.set(1); r.render(S, cam); cam.layers.set(0); for (const f of F.values()) f.k.visible = false; for (const k of v) { const f = F.get(k); f.k.visible = true; r.clearDepth(); r.render(S, cam); f.k.visible = false; } son = v.size; return son;
    },
    temiz() { for (const f of F.values()) S.remove(f.k); F.clear(); r.clear(); }
  };
}
