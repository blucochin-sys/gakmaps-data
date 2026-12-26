/* GakMaps canlı 3B sahne: gökyüzü (hacimli bulut, kara bulut duvarı, yıldız, ay), su, yağış, şimşek, hortum ve son işlem. */
import * as THREE from './s3-three.js';
import { U, WAV, noiseTex, noise3, rng, clamp, lerp } from './s3-mat.js';

export const SKY = `
uniform vec3 uSun,uTop,uHor,uGnd,uSunC,uCl,uCd,uMoon;uniform float uCov,uDen,uSunV,uBank,uDark,uStar,uTime,uSpd,uFl,uCir;uniform vec3 uFlD;uniform sampler2D uNz;uniform highp sampler3D uN3;
float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float dens(vec3 p,float h,bool hi){vec2 w=vec2(uTime*uSpd,uTime*uSpd*.35);float b=textureLod(uNz,(p.xz+w)*.00006,0.).a*.62+textureLod(uNz,(p.xz+w*1.2)*.000145+.37,0.).a*.38;b=(b-.5)*1.25+.5;float hm=h*1050.;vec3 q=vec3(p.x+w.x*1.2,hm,p.z+w.y*1.2);
 float sh=smoothstep(0.,.10,h)*smoothstep(1.,.8,h);float d=b-(1.-uCov);d-=h*h*mix(.30,.08,smoothstep(.6,1.,uCov));
 float g=textureLod(uN3,q*.00062,0.).r;d-=(1.-g)*.44*(1.-uCov*.30);if(hi){float f=textureLod(uN3,q*.0031,0.).g;d-=(1.-f)*.15;}
 return clamp((d+.13)*sh*uDen,0.,1.);}
vec3 base(vec3 d){float y=max(d.y,0.);float t=pow(y,.42);vec3 c=mix(uHor,uTop,clamp(t*1.25-.08,0.,1.));float m=max(dot(d,uSun),0.);c+=uSunC*(pow(m,6.)*.10+pow(m,60.)*.35+pow(m,700.)*1.6)*uSunV;c+=uSunC*uSunV*.18*pow(1.-y,7.)*pow(m*.5+.5,3.);return c;}
vec4 sky(vec3 d,int N,float dith){
 vec3 c=base(d);float op=smoothstep(.0,.09,d.y);
 if(uStar>.01&&d.y>0.){vec2 s=d.xz/(d.y+.35)*190.;vec2 id=floor(s);float k=hh(id);k*=0.;
  float mm=dot(d,uMoon);float a=acos(clamp(mm,-1.,1.));c+=vec3(.42,.5,.7)*uStar*(exp(-a*13.)*.20+exp(-a*46.)*.34);}
 if(uCir>0.&&d.y>.02){vec2 q=d.xz/(d.y+.12);float z=textureLod(uNz,q*vec2(.05,.13)+uTime*.0002,0.).a*textureLod(uNz,q*vec2(.21,.4),0.).r;float cf=smoothstep(.2,.62,z)*uCir*smoothstep(.02,.3,d.y);c=mix(c,uCl*1.05,cf);op*=1.-cf*.9;}
 if(d.y>.004&&uCov>.01){float R=52000.;float B=R*d.y;float t0=-B+sqrt(B*B+2.*R*1350.),t1=-B+sqrt(B*B+2.*R*2350.);float st=(t1-t0)/float(N);float tr=1.;vec3 L=vec3(0.);float t=t0+st*dith;float ms=max(dot(d,uSun),0.);
  for(int i=0;i<32;i++){if(i>=N||tr<.03)break;vec3 p=d*t;float h=(float(i)+dith)/float(N);float a=dens(p,h,i<N*2/3);if(a>.004){vec3 q=p+uSun*150.;float l=dens(q,clamp(h+.16,0.,1.),false)+.6*dens(p+uSun*420.,clamp(h+.34,0.,1.),false);float lit=exp(-l*3.1)*(1.-.45*exp(-a*7.));
    float k=clamp(lit*(.45+.75*h)+.12*h,0.,1.);k*=mix(1.,.55,uDark);vec3 cc=mix(uCd,uCl,k);float m2=textureLod(uNz,p.xz*.00021+vec2(uTime*uSpd*.00021,0.),0.).r*.6+textureLod(uN3,vec3(p.x,h*900.,p.z)*.0009,0.).r*.55;cc*=mix(1.,.38+1.12*smoothstep(.22,.92,m2),.35+.6*uDark);cc+=uSunC*uSunV*pow(ms,9.)*lit*.8;cc+=vec3(.75,.82,1.)*uFl*pow(max(dot(d,uFlD),0.),7.)*(1.3-h);
    float al=1.-exp(-a*st*.020);L+=tr*al*cc;tr*=1.-al;}t+=st;}
  float far=smoothstep(.0,.13,d.y);tr=mix(1.-(1.-tr)*.72,tr,far);L=mix(L*.72+0.*uHor,L,far);c=c*tr+L;op*=tr*tr;c=mix(mix(c,uHor,.75),c,smoothstep(-.01,.10,d.y));}
 if(uBank>.01){float az=atan(d.x,-d.z);vec2 q=vec2(az*.15915494,d.y*1.25);float kz=uTime*uSpd*.00001;/* tam tur sayıları: ufuk çevresinde dikiş kalmaz */float n=textureLod(uNz,vec2(q.x*3.+kz+uTime*.0009,q.y*.9),0.).r,g=textureLod(uNz,vec2(q.x*9.+kz*2.7+uTime*.0014,q.y*2.7+.3),0.).g,f=textureLod(uNz,vec2(q.x*28.+kz*8.3,q.y*8.3),0.).b;float H=(.10+.23*uBank)*(.7+.65*n);float e=d.y-H+(g-.5)*.10+(f-.5)*.022;float a=smoothstep(.05,-.035,e)*min(1.,uBank*1.35);
   float shade=clamp((g*.75+f*.35-.45)*1.5+smoothstep(-.09,.03,e)*.55,0.,1.);vec3 bc=mix(uCd*.10,uCd*.78,shade*shade);bc=mix(vec3(.0035,.0042,.006)*(1.+2.*(1.-uStar)),bc,smoothstep(.0,.17,d.y));bc+=vec3(.6,.7,1.)*uFl*pow(max(dot(d,uFlD),0.),16.)*(.35+g);c=mix(c,bc,a);op*=1.-a;}
 if(d.y<0.)c=mix(mix(uHor,c,.35)*(1.-uBank*.9),uGnd,smoothstep(0.,-.09,d.y));
 return vec4(c,op);}`;
export class Sky {
  constructor(low) {
    const v3 = (a = 0, b = 0, c = 0) => ({ value: new THREE.Vector3(a, b, c) }), n = x => ({ value: x });
    this.u = { uSun: v3(0, 1, 0), uTop: v3(), uHor: v3(), uGnd: v3(), uSunC: v3(1, 1, 1), uCl: v3(1, 1, 1), uCd: v3(.4, .4, .5), uMoon: v3(.3, .4, -.8), uCov: n(.4), uDen: n(3), uSunV: n(1), uBank: n(0), uDark: n(0), uStar: n(0), uTime: n(0), uSpd: n(10), uFl: n(0), uFlD: v3(0, 0, -1), uCir: n(0), uNz: { value: noiseTex() }, uN3: { value: noise3() }, uN: n(low ? 11 : 24), uInv: { value: new THREE.Matrix4() }, uEye: v3() };
    this.u.uMoon.value.set(.36, .36, -.86).normalize();
    const cm = { uniforms: this.u, depthWrite: false, depthTest: false, fog: false };
    this.full = new THREE.ShaderMaterial({ ...cm, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `varying vec2 q;uniform mat4 uInv;uniform vec3 uEye;uniform int uN;${SKY}void main(){vec4 p=uInv*vec4(q,1.,1.);vec3 d=normalize(p.xyz/p.w-uEye);float di=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));gl_FragColor=sky(d,uN,di);}` });
    this.domeM = new THREE.ShaderMaterial({ ...cm, side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;${SKY}void main(){gl_FragColor=sky(normalize(d),8,.5);}` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), this.domeM); this.dome.frustumCulled = false; this.dome.renderOrder = -100;
    this.envS = new THREE.Scene(); this.envS.add(this.dome);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = tri;
    this.q = new THREE.Mesh(tri, this.full); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.Camera();
    this.rt = null;
  }
  render(r, cam, w, h) {
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    /* yalnız yön gerekir: kamera konumu katılırsa başlangıçtan uzaklaştıkça sayı hassasiyeti düşer, gökyüzü titrer ve parçalanır */ this.u.uInv.value.copy(cam.matrixWorld).setPosition(0, 0, 0).multiply(cam.projectionMatrixInverse); this.u.uEye.value.set(0, 0, 0);
    r.setRenderTarget(this.rt); r.render(this.qs, this.qc); r.setRenderTarget(null);
  }
}

/* ---------------- son işlem: gökyüzü altı, parlama, renk ---------------- */
export class Post {
  constructor(tri) {
    const M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, fog: false, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + f });
    this.bg = M({ t: { value: null }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uStar: { value: 0 }, uTime: { value: 0 }, uPh: { value: 0 }, uNz: { value: noiseTex() } }, `uniform sampler2D t,uNz;uniform mat4 uInv;uniform vec3 uEye,uMoon;uniform float uStar,uTime,uPh;
      float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      void main(){vec2 e=.5/vec2(textureSize(t,0));vec4 c=texture2D(t,v)*.2+.2*(texture2D(t,v+e)+texture2D(t,v-e)+texture2D(t,v+vec2(e.x,-e.y))+texture2D(t,v+vec2(-e.x,e.y)));
      if(uStar>.01){vec4 q=uInv*vec4(v*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-uEye);float pa=max(length(dFdx(d)),length(dFdy(d)));
       if(d.y>.005&&c.a>.01){vec3 st=vec3(0.);for(int L=0;L<2;L++){float nb=L==0?130.:210.,v9=asin(clamp(d.y,0.,1.))*nb,iv=floor(v9),nu=max(6.,floor(6.28318*cos((iv+.5)/nb)*nb)),u9=(atan(d.z,d.x)/6.28318+.5)*nu;vec2 id=vec2(floor(u9),iv)+float(L)*31.7;float k=hh(id);if(k>(L==0?.974:.965)){float m=pow(hh(id+1.),L==0?5.:9.),r=max(pa*(.6+.34*m),.0004);vec2 o=(vec2(fract(u9),fract(v9))-.5-(vec2(hh(id+3.),hh(id+7.))-.5)*.5)/nb;float b=exp(-dot(o,o)/(r*r))*.85;st+=mix(vec3(.72,.83,1.),vec3(1.,.86,.68),hh(id+5.))*b*(.16+(L==0?3.2:1.6)*m)*(.86+.14*sin(uTime*2.6+k*900.));}}
        vec3 mw=normalize(vec3(.42,.25,.87));float g=exp(-pow(dot(d,mw)*4.2,2.));float n=texture2D(uNz,d.xz*1.3+d.y).a*texture2D(uNz,d.zx*3.1-d.y*2.).r;st+=vec3(.055,.065,.095)*g*n*1.4;
        c.rgb+=st*uStar*c.a*smoothstep(.0,.30,d.y);}
       float mm=dot(d,uMoon);if(mm>.999){vec3 X=normalize(cross(vec3(0.,1.,0.),uMoon)),Y=cross(uMoon,X);const float R=.0118;vec2 u=vec2(dot(d,X),dot(d,Y))/R;float l=length(u),aa=fwidth(l)*1.2,disc=1.-smoothstep(1.-aa,1.+aa,l);if(disc>0.){float z=sqrt(max(0.,1.-min(1.,l*l)));vec3 n=vec3(u,z);float il=smoothstep(-.06,.22,dot(n,vec3(sin(uPh),0.,cos(uPh))));float ma=texture2D(uNz,u*.16+.31).a*.6+texture2D(uNz,u*.41+.7).r*.4;float kr=texture2D(uNz,u*1.7).g;vec3 mc=vec3(1.62,1.56,1.42)*mix(.50,1.08,smoothstep(.34,.62,ma))*(.86+.28*kr)*(.72+.28*z);c.rgb=mix(c.rgb,mix(vec3(.012,.014,.02),mc,il)*uStar+c.rgb*.4*(1.-il),disc*c.a);}}
      }gl_FragColor=vec4(c.rgb,1.);}`);
    this.down = M({ t: { value: null }, p: { value: new THREE.Vector2() }, th: { value: 0 } }, 'uniform sampler2D t;uniform vec2 p;uniform float th;vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*p).rgb,vec3(18.));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.2,l);}return c;}void main(){vec3 c=s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(c,1.);}');
    this.up = M({ t: { value: null }, b: { value: null }, p: { value: new THREE.Vector2() } }, 'uniform sampler2D t,b;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)c+=texture2D(t,v+vec2(i,j)*p).rgb*(i==0?2.:1.)*(j==0?2.:1.);gl_FragColor=vec4(c/16.+texture2D(b,v).rgb,1.);}');
    this.fin = M({ t: { value: null }, b: { value: null }, ex: { value: 1 }, bl: { value: .1 }, tm: { value: 0 }, sat: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) }, fl: { value: 0 }, asp: { value: 1 } }, `uniform sampler2D t,b;uniform float ex,bl,tm,sat,fl,asp;uniform vec3 tint;
      void main(){vec3 c=texture2D(t,v).rgb+texture2D(b,v).rgb*bl;c*=ex*tint*(1.+fl*.25);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,sat),0.);vec2 q=(v-.5)*vec2(min(asp,1.6),1.);c*=1.-dot(q,q)*.34;c=toneMapping(c*1.05);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;gl_FragColor=vec4(c,1.);}`);
    /* ---- Ultra HDR: ortam kapanması, ışık hüzmeleri, yerel ton eşleme, keskinleştirme ---- */
    this.hdr = false; this.tier = 2; const V2 = () => ({ value: new THREE.Vector2() });
    this.aoM = M({ d: { value: null }, uPi: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, n: { value: 12 }, tm: { value: 0 } }, `uniform highp sampler2D d;uniform mat4 uPi,uP;uniform int n;uniform float tm;
      vec3 vp(vec2 u){vec4 q=uPi*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.);return q.xyz/q.w;}
      void main(){float z=texture2D(d,v).r;if(z>=.99999){gl_FragColor=vec4(1.);return;}vec3 p=vp(v);vec2 e=1./vec2(textureSize(d,0));vec3 a=vp(v+vec2(e.x,0.))-p,b=p-vp(v-vec2(e.x,0.)),c=vp(v+vec2(0.,e.y))-p,f=p-vp(v-vec2(0.,e.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(f.z)?c:f));float fd=smoothstep(150.,60.,-p.z);if(fd<=0.){gl_FragColor=vec4(1.);return;}
      float r0=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),o=0.;for(int i=0;i<16;i++){if(i>=n)break;float t=(float(i)+.5)/float(n),R=mix(.22,2.6,t*t),g=r0+float(i)*2.39996;vec2 s=v+vec2(cos(g),sin(g))*R*vec2(uP[0][0],uP[1][1])*.5/-p.z;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)continue;vec3 q=vp(s)-p;float l=length(q);o+=max(0.,dot(N,q)/max(l,.02)-.12)*smoothstep(R*2.2,R*.5,l);}
      gl_FragColor=vec4(mix(1.,clamp(1.-o*2.1/float(n),0.,1.),fd));}`);
    this.aoB = M({ t: { value: null }, d: { value: null }, p: V2() }, 'uniform sampler2D t;uniform highp sampler2D d;uniform vec2 p;void main(){float z=texture2D(d,v).r,s=0.,w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 q=v+(vec2(i,j)+.5)*p;float k=exp(-abs(texture2D(d,q).r-z)/max(1e-6,(1.-z)*.06));s+=texture2D(t,q).r*k;w+=k;}gl_FragColor=vec4(w>.01?s/w:texture2D(t,v).r);}');
    this.huz = M({ t: { value: null }, d: { value: null }, s: { value: new THREE.Vector3() }, asp: { value: 1 } }, 'uniform sampler2D t;uniform highp sampler2D d;uniform vec3 s;uniform float asp;void main(){vec2 q=v,dl=(s.xy-v)/28.*.92;q+=dl*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 o=vec3(0.);float k=1.;for(int i=0;i<28;i++){if(q.x>=0.&&q.y>=0.&&q.x<=1.&&q.y<=1.&&texture2D(d,q).r>.99999){vec3 c=min(texture2D(t,q).rgb,vec3(4.));float l=dot(c,vec3(.3,.5,.2)),r=length((q-s.xy)*vec2(asp,1.));o+=c*smoothstep(.55,1.8,l)*k*smoothstep(.55,.0,r);}k*=.965;q+=dl;}gl_FragColor=vec4(o/28.*s.z,1.);}');
    this.lgM = M({ t: { value: null }, p: V2(), ex: { value: 1 } }, 'uniform sampler2D t;uniform vec2 p;uniform float ex;void main(){float s=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++)s+=log2(max(.002,dot(min(texture2D(t,v+(vec2(i,j)+.5)*p*2.).rgb*ex,vec3(8.)),vec3(.2126,.7152,.0722))));gl_FragColor=vec4(s/16.,0.,0.,1.);}');
    this.bl9 = M({ t: { value: null }, p: V2() }, 'uniform sampler2D t;uniform vec2 p;void main(){float s=texture2D(t,v).r*.16;s+=(texture2D(t,v+p*1.4).r+texture2D(t,v-p*1.4).r)*.19;s+=(texture2D(t,v+p*3.3).r+texture2D(t,v-p*3.3).r)*.14;s+=(texture2D(t,v+p*5.2).r+texture2D(t,v-p*5.2).r)*.09;gl_FragColor=vec4(s,0.,0.,1.);}');
    this.finH = M({ ...this.fin.uniforms, ao: { value: null }, hz: { value: null }, lg: { value: null }, p: V2(), kA: { value: 1 }, kH: { value: 0 } }, `uniform sampler2D t,b,ao,hz,lg;uniform float ex,bl,tm,sat,fl,asp,kA,kH;uniform vec3 tint;uniform vec2 p;
      vec3 sq(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}
      void main(){vec3 c=texture2D(t,v).rgb;/* yumuşak keskinlik: sıkıştırılmış aralıkta, taşmadan */vec3 a=sq(texture2D(t,v+vec2(p.x,0.)).rgb),d=sq(texture2D(t,v-vec2(p.x,0.)).rgb),e=sq(texture2D(t,v+vec2(0.,p.y)).rgb),f=sq(texture2D(t,v-vec2(0.,p.y)).rgb),m=sq(c),mn=min(m,min(min(a,d),min(e,f))),mx=max(m,max(max(a,d),max(e,f)));m=clamp(m+(m*4.-a-d-e-f)*.27,mn,mx);c=m/max(1.-max(m.r,max(m.g,m.b)),.003);
      if(kA>.5){float o=texture2D(ao,v).r;c*=mix(vec3(1.),mix(vec3(o),vec3(1.),.10*(1.-o)),.92);}c+=texture2D(b,v).rgb*bl*1.8;if(kH>0.)c+=texture2D(hz,v).rgb*kH;c*=ex*tint*(1.+fl*.25);
      /* yerel ton: karanlık köşe açılır, parlak gökyüzü ayrıntısını korur */float L=max(dot(c,vec3(.2126,.7152,.0722)),1e-4),B=exp2(texture2D(lg,v).r);c*=clamp(pow(max(B,.012)/.40,-.22),.68,1.6)*clamp(pow(L/max(B,.004),.26),.62,1.55);
      L=dot(c,vec3(.2126,.7152,.0722));float cr=max(c.r,max(c.g,c.b)),cn=min(c.r,min(c.g,c.b)),vb=1.04+.46*(1.-(cr-cn)/max(cr,1e-4));c=max(mix(vec3(L),c,sat*vb),0.);c*=mix(vec3(.965,.99,1.05),vec3(1.03,1.005,.965),smoothstep(.02,.8,L));vec2 q=(v-.5)*vec2(min(asp,1.6),1.);c*=1.-dot(q,q)*.30;c=toneMapping(c*1.10);c=mix(c,c*c*(3.-2.*c),.22);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.9898,78.233)))*43758.5453)-.5)*.007;gl_FragColor=vec4(c,1.);}`);
    this.finH.uniforms.t = this.fin.uniforms.t;
    this.m = new THREE.Mesh(tri, this.bg); this.m.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.m); this.c = new THREE.Camera(); this.rt = null; this.ch = [];
  }
  size(w, h, samples) { this.dispose(); this.w = w; this.h = h; this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); if (this.hdr) { const T = (q, t = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(Math.max(2, w / q | 0), Math.max(2, h / q | 0), { type: t, depthBuffer: false }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); const B = THREE.UnsignedByteType; this.hT = [T(2, B), T(2, B), T(4), T(8), T(8)]; } let a = w, b = h; this.ch = []; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.ch.push([new THREE.WebGLRenderTarget(a, b, o), new THREE.WebGLRenderTarget(a, b, o)]); } }
  dispose() { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); for (const t of this.hT || []) t.dispose(); this.hT = null; for (const [a, b] of this.ch) { a.dispose(); b.dispose(); } this.ch = []; }
  /* Ultra HDR gölgelendiricileri açılmadan önce arka planda derlenir: düğmeye basınca görüntü donmaz */
  hazirla(r) {
    return this.hzr ??= (async () => { const t0 = r.getRenderTarget(), G = (...L) => { const s = new THREE.Scene(); for (const m of L) s.add(new THREE.Mesh(this.m.geometry, m)); return s; }, P = []; try { r.setRenderTarget(this.ch[0][0]); P.push(r.compileAsync(G(this.aoM, this.aoB, this.huz, this.lgM, this.bl9), this.c)); r.setRenderTarget(null); P.push(r.compileAsync(G(this.finH), this.c)); } finally { r.setRenderTarget(t0); } await Promise.race([Promise.all(P), new Promise(f => setTimeout(f, 12000))]); })().catch(e => console.warn('hdr derleme', e)).then(() => { this.hzT = 1; });
  }
  /* temel geçişler de ilk kareden önce derlenir */
  temel(r) { const t0 = r.getRenderTarget(), G = (...L) => { const s = new THREE.Scene(); for (const m of L) s.add(new THREE.Mesh(this.m.geometry, m)); return s; }, P = []; try { r.setRenderTarget(this.rt); P.push(r.compileAsync(G(this.bg, this.down, this.up), this.c)); r.setRenderTarget(null); P.push(r.compileAsync(G(this.fin), this.c)); } catch (e) { console.warn('geçiş derleme', e); } finally { r.setRenderTarget(t0); } return Promise.all(P).catch(() => {}); }
  pass(r, m, t) { this.m.material = m; r.setRenderTarget(t); r.render(this.s, this.c); }
  finish(r, cam, sun) {
    let src = this.rt.texture, w = this.w, h = this.h; const n = this.ch.length;
    for (let i = 0; i < n; i++) { const u = this.down.uniforms; u.t.value = src; u.p.value.set(1 / w, 1 / h); u.th.value = i ? 0 : 1.15; this.pass(r, this.down, this.ch[i][0]); src = this.ch[i][0].texture; w = this.ch[i][0].width; h = this.ch[i][0].height; }
    for (let i = n - 2; i >= 0; i--) { const u = this.up.uniforms; u.t.value = src; u.b.value = this.ch[i][0].texture; u.p.value.set(1 / this.ch[i + 1][0].width, 1 / this.ch[i + 1][0].height); this.pass(r, this.up, this.ch[i][1]); src = this.ch[i][1].texture; }
    const f = this.fin.uniforms; f.t.value = this.rt.texture; f.b.value = src; f.asp.value = this.w / this.h; if (this.hdr && this.hT && cam) return this.ultra(r, cam, sun); this.pass(r, this.fin, null);
  }
  ultra(r, cam, sun) {
    const [A, B, H, L, M] = this.hT, d = this.rt.depthTexture, F = this.finH.uniforms, w = this.w, h = this.h; F.p.value.set(1 / w, 1 / h); F.kA.value = this.tier > 0 ? 1 : 0; if (this.tier > 0) { const u = this.aoM.uniforms; u.d.value = d; u.uPi.value = cam.projectionMatrixInverse; u.uP.value = cam.projectionMatrix; u.n.value = this.tier > 1 ? 14 : 7; this.pass(r, this.aoM, A); const q = this.aoB.uniforms; q.t.value = A.texture; q.d.value = d; q.p.value.set(1 / A.width, 1 / A.height); this.pass(r, this.aoB, B); F.ao.value = B.texture; } F.kH.value = 0; if (sun && sun.z > .01 && this.tier > 1) { const u = this.huz.uniforms; u.t.value = this.rt.texture; u.d.value = d; u.s.value.copy(sun); u.asp.value = w / h; this.pass(r, this.huz, H); F.hz.value = H.texture; F.kH.value = 1; } { const u = this.lgM.uniforms; u.t.value = this.rt.texture; u.p.value.set(1 / w, 1 / h); u.ex.value = F.ex.value; this.pass(r, this.lgM, L); const q = this.bl9.uniforms; for (let i = 0; i < 2; i++) { q.t.value = L.texture; q.p.value.set(1 / L.width, 0); this.pass(r, this.bl9, M); q.t.value = M.texture; q.p.value.set(0, 1 / L.height); this.pass(r, this.bl9, L); } F.lg.value = L.texture; } this.pass(r, this.finH, null);
  }
}

/* ---------------- su ---------------- */
export class Water {
  constructor(low) {
    this.low = low; this.u = { uRf: { value: null }, uRM: { value: new THREE.Matrix4() }, uDeep: { value: new THREE.Vector3(.01, .05, .07) }, uShal: { value: new THREE.Vector3(.05, .2, .2) }, uAmp: { value: .3 }, uFoam: { value: 0 }, uSunD: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3() }, uHz: { value: new THREE.Vector3() }, uZen: { value: new THREE.Vector3() }, uMir: { value: low ? 0 : 1 }, uFogD: { value: .0004 }, uFogC: { value: new THREE.Vector3() }, uShore: { value: new THREE.Vector4(0, 0, 0, 0) }, uGeo: { value: 0 }, uWv: U.uWv, uWl: U.uWl, uDisp: { value: 0 }, uUs: { value: 0 }, tH: { value: null }, uHR: { value: new THREE.Vector3(0, 0, 1) }, tO: { value: null }, uOR: { value: new THREE.Vector3(0, 0, 1) }, uT: U.uT, uNoise: U.uNoise, uIce: { value: 0 }, uRip: U.uRip, uAmb: { value: 1 }, uPr: { value: new THREE.Vector4(0, 0, 0, 0) }, uAl: U.uAl };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, vertexShader: `varying vec3 w,gN;varying float gF,gD;uniform mat4 uRM;varying vec4 r;uniform float uGeo,uWv,uWl,uT,uDisp,uUs;uniform vec4 uShore;uniform sampler2D tH,uNoise;uniform vec3 uHR;
      ${WAV}
      void main(){w=(modelMatrix*vec4(position,1.)).xyz;r=uRM*vec4(w,1.);gN=vec3(0.,1.,0.);gF=0.;gD=9.;
      if(uGeo>.5||uDisp*uUs>.5){float d=length(w.xz-cameraPosition.xz);vec2 h=(w.xz-uHR.xy)/(2.*uHR.z)+.5;vec2 ed=min(h,1.-h);if(uGeo<.5){if(uShore.w>0.)gD=clamp((uShore.x-w.z*uShore.z)*.09,0.,9.);}else if(min(ed.x,ed.y)>0.)gD=mix(9.,-texture2D(tH,h).r,smoothstep(0.,.03,min(ed.x,ed.y)));float sh=smoothstep(.15,1.1+uWv*.15,gD);
       vec2 p0=w.xz;vec3 o=vec3(0.);vec2 g=vec2(0.);float ev=wEnv(p0),jc=0.;
       for(int i=0;i<8;i++){float L=uWl*WD[i].z;float k=6.2832/L;float a=uWv*.625*WA[i]*sh*smoothstep(.55,.16,d*.055/L)*(i<4?ev:1.);if(a<=0.)continue;float f=k*dot(WD[i].xy,p0)-sqrt(9.81*k)*uT+float(i)*2.1;float c=cos(f),s=sin(f);o.xz-=WD[i].xy*a*.95*s;o.y+=a*(c+.18*cos(2.*f));g+=WD[i].xy*k*a*s*(1.+.35*c);jc+=k*a*.95*c;}
       w+=o;gN=normalize(vec3(g.x,1.,g.y));gF=smoothstep(.15,.46,jc)*sh;}
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `varying vec3 w,gN;varying float gF,gD;varying vec4 r;uniform float uGeo,uWv,uWl,uT,uDisp,uUs;uniform sampler2D tO;uniform vec3 uOR;uniform sampler2D uRf,uNoise;uniform vec3 uDeep,uShal,uSunD,uSunCol,uHz,uZen,uFogC;uniform vec4 uShore;uniform float uAmp,uFoam,uMir,uFogD,uIce,uRip,uAmb;uniform vec4 uPr,uAl;
      float lace(vec2 p,float s){vec2 k=p+(texture2D(uNoise,p*.021*s+uT*.003).gb-.5)*5.;float a=1.-abs(texture2D(uNoise,k*.083*s+uT*.005).b*2.-1.),b=1.-abs(texture2D(uNoise,k.yx*.19*s-uT*.008).g*2.-1.),c=texture2D(uNoise,p*.61*s).a;return clamp(a*a*.52+b*b*.40+c*.22-.02,0.,1.);}
      ${WAV}
      vec2 n2(vec2 p){float e=.004;float a=texture2D(uNoise,p).a,b=texture2D(uNoise,p+vec2(e,0.)).a,c=texture2D(uNoise,p+vec2(0.,e)).a;return vec2(a-b,a-c)/e;}
      void main(){if(uAl.z!=0.){vec2 a=w.xz-uAl.xy;if(abs(a.x*uAl.z+a.y*uAl.w)<118.&&abs(a.y*uAl.z-a.x*uAl.w)<25.)discard;}if(uPr.z!=0.){vec2 a=w.xz-uPr.xy,q=vec2(a.x*uPr.z-a.y*uPr.w,a.x*uPr.w+a.y*uPr.z);if(q.x>-3.&&q.x<211.&&q.y<7.7&&q.y>(q.x<101.4?-101.4:-47.))discard;}vec3 V=cameraPosition-w;float D=length(V);V/=D;vec2 p=w.xz;float t=uT;
       vec2 g=n2(p*.0052+vec2(t*.0032,t*.0021))*.05+n2(p*.021+vec2(-t*.008,t*.006))*.045*smoothstep(900.,60.,D)+n2(p*.085+vec2(t*.021,-t*.016))*.028*smoothstep(220.,20.,D);g*=uAmp*(1.-uIce*.9);
       if(uRip>0.)g+=(vec2(texture2D(uNoise,p*1.3+t*.7).b,texture2D(uNoise,p.yx*1.3-t*.8).b)-.5)*.35*uRip*smoothstep(70.,5.,D);
       if(uGeo>.5){vec2 oq=(p-uOR.xy)/(2.*uOR.z)+.5;if(textureLod(tO,oq,2.5).a<.012)discard;g*=1.+min(uWv,6.)*.25;}float us=max(uGeo,uUs),sd=smoothstep(.15,1.1+uWv*.15,gD);vec3 wq=vec3(0.);if(us>.5){wq=wav5(p,length(p-cameraPosition.xz),abs(V.y),uGeo>.5||uDisp>.5?1.:0.)*vec3(sd,sd,1.);g+=wq.xy;}vec3 N=normalize(vec3(g.x,0.,g.y)+gN);float sg9=us>.5?clamp(uWv/uWl*3.2+uWv*.012+uAmp*.025,0.,.34)*smoothstep(.25,1.2,uWv):0.;/* arkasını dönen küçük yüzler görünmez: normal bakışa doğru çekilir, pürüzlü denizde ufka doğru yansıma azalır */{float q=dot(N,V),lo=.07+.25*sg9;if(q<lo)N=normalize(N+V*(lo-q)*1.05);}float nv=max(dot(N,V),0.);float F=.022+.978*pow(1.-nv,5.*exp(-2.69*sg9))/(1.+22.7*pow(sg9,1.5));F=mix(F,F*.75,uAmp*.3);if(uGeo>.5)F*=mix(1.,mix(.74,.92,smoothstep(0.,.2,sg9)),smoothstep(500.,7000.,D));vec3 R=reflect(-V,N);R.y=abs(R.y);
       vec3 sk=mix(uHz,uZen,pow(clamp(R.y,0.,1.),.5));sk*=.72+.56*texture2D(uNoise,R.xz/(R.y+.28)*.11+t*.0006).a;if(uMir>.5){vec2 q=r.xy/r.w+N.xz*vec2(.055,.10);sk=texture2D(uRf,clamp(q,.002,.998)).rgb;}
       float sh=uShore.w>0.?exp(-max(0.,uShore.x-p.y*uShore.z)*uShore.w):0.;vec3 body=mix(uDeep,uShal,clamp(sh+.10*texture2D(uNoise,p*.004).a,0.,1.));
       vec3 c=mix(body*uAmb,sk,F);vec3 hv=normalize(uSunD+V);c+=uSunCol*pow(max(dot(N,hv),0.),420.)*5.;
       float fo=0.;if(uFoam>0.){vec2 pr=vec2(p.x*.86+p.y*.5,-p.x*.5+p.y*.86)+n2(p*.004)*3.;float a=texture2D(uNoise,pr*vec2(.0071,.0163)+vec2(0.,t*.006)).g,b=texture2D(uNoise,pr*.053+t*.01).b;fo=smoothstep(.78-uFoam*.16,1.,a*.8+b*.32)*uFoam*.8;}
       if(uShore.w>0.){float k=uShore.x-p.y*uShore.z;for(int i=0;i<3;i++){float ph=fract(t*.075+float(i)/3.);float ed=mix(26.,-1.5,ph)+texture2D(uNoise,vec2(p.x*.006,float(i)*.3)).a*9.;float q=k-ed;fo+=smoothstep(3.4,.0,abs(q))*smoothstep(0.,.35,ph)*(.35+.9*texture2D(uNoise,p*.16).b);}}
       if(us>.5){vec2 q=vec2(dot(p,vec2(.864,.503)),dot(p,vec2(-.503,.864)));float st=smoothstep(.018,.07,uWv/uWl),ag=smoothstep(2.,8.,uWv),br=smoothstep(mix(.40,.55,ag),mix(1.0,1.35,ag),wq.z+.9*length(wq.xy))*st;br=max(br,gF)*sd;
        /* tepe arkasında ışığı geçiren ince su */ float ins=smoothstep(.15,1.1,wq.z+gF)*min(uWv*.35,1.)*sd;c=mix(c,vec3(.035,.30,.29)*uAmb*(1.1+.5*max(0.,dot(-V,uSunD))),ins*(1.-F)*.42);
        float fa=D<900.?lace(p,1.):.45,nr=smoothstep(.25,.8,texture2D(uNoise,p*.017+3.1).b*.6+texture2D(uNoise,p*.05).g*.5);br*=.35+.65*nr;float ls=smoothstep(1.-br*.78,1.3-br*.5,fa+.2*br);fo+=ls*(.30+.70*br)*(.30+.95*fa);
        /* rüzgâr yönünde uzayan ince köpük şeritleri */ float sr=texture2D(uNoise,q*vec2(.007,.026)+vec2(-t*.006,0.)).b*.55+texture2D(uNoise,q*vec2(.023,.061)+(g.yx)*.06).g*.45;fo+=smoothstep(1.6,8.,uWv)*smoothstep(.56,.78,sr)*fa*fa*sd*.40*(.3+.7*nr);c*=1.+(.28*wq.z+.9*dot(gN.xz,vec2(.6,.35))+.35*gF)*min(uWv*.5,1.)*sd;}
       if(uGeo>.5){float n3=texture2D(uNoise,p*.021-t*.004).g,en=.7+uWv*.38,sg=gD/en+t*.11+n3*1.6,bd=fract(sg),yk=smoothstep(en*1.5,.0,gD)*step(D,3000.),l2=lace(p*1.3,1.6);
        /* kıyıya yürüyen köpük hatları: önü keskin, arkası dantel gibi dağılır */ fo+=yk*(smoothstep(.0,.05,bd)*smoothstep(.62,.02,bd))*smoothstep(.62-.5*(1.-bd),.95-.35*(1.-bd),l2)*.85;fo+=smoothstep(.28,.02,gD)*(.35+.4*l2);c=mix(c,uShal*uAmb*1.35,smoothstep(3.5,.0,gD)*.45*(1.-F));}c=mix(c,vec3(.80,.85,.87)*max(uAmb,.03)*(.50+.5*clamp(N.y*.75+dot(N.xz,vec2(-.55,-.3))*1.2+.12,0.,1.)),clamp(fo,0.,.86));
       if(uIce>0.){float z=texture2D(uNoise,p*.012).r;c=mix(c,vec3(.72,.82,.9)*uAmb*(.8+.3*z),uIce*smoothstep(.32,.5,z));}
       float f=1.-exp(-D*D*uFogD*uFogD);vec3 fE=exp(-D*vec3(5.8,13.5,33.1)*1.7e-6)*(1.-f);c=c*fE+uFogC*(1.-fE);float al=uShore.w>0.?smoothstep(-1.2,3.,uShore.x-p.y*uShore.z):1.;if(uGeo>.5)al=smoothstep(-.15,.45,gD);gl_FragColor=vec4(c,max(al,fo));}` });
    this.cam = new THREE.PerspectiveCamera(); this.pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); this.rt = null; this.mesh = null;
  }
  /* gerçek deniz: kamerayı izleyen, dalgayla yükselip alçalan ağ */
  sea(y, mx = 110000) { const p = [0, 0, 0], ix = [], S = this.low ? 96 : 180, q = this.low ? 1.085 : 1.05; let r = 1.2, n = 0; while (r < mx) { for (let i = 0; i < S; i++) { const a = i / S * 6.2832; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); } r *= q; n++; } for (let i = 0; i < S; i++) ix.push(0, 1 + (i + 1) % S, 1 + i); for (let j = 0; j < n - 1; j++) for (let i = 0; i < S; i++) { const a = 1 + j * S + i, b = 1 + j * S + (i + 1) % S; ix.push(a, b, a + S, b, b + S, a + S); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return this.set(g, y); }
  set(geo, y) { if (this.mesh) { this.mesh.geometry.dispose(); } this.mesh = new THREE.Mesh(geo, this.m); this.mesh.position.y = y; this.y = y; this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.bq = []; this.gorN = 0; this.mesh.onBeforeRender = r => { if (this.qa || this.bq.length > 7) return; const g = r.getContext(); if (!g.createQuery) return; this.qa = g.createQuery(); g.beginQuery(g.ANY_SAMPLES_PASSED_CONSERVATIVE, this.qa); }; this.mesh.onAfterRender = r => { if (!this.qa) return; const g = r.getContext(); g.endQuery(g.ANY_SAMPLES_PASSED_CONSERVATIVE); this.bq.push(this.qa); this.qa = null; }; return this.mesh; }
  /* deniz son yarım saniyede ekranda göründü mü: görünmüyorsa yansıma için sahne ikinci kez çizilmez */
  gorunur(r) { const g = r.getContext(), t = performance.now(); if (!g.createQuery || !this.bq) return true; while (this.bq.length && g.getQueryParameter(this.bq[0], g.QUERY_RESULT_AVAILABLE)) { const q = this.bq.shift(); if (g.getQueryParameter(q, g.QUERY_RESULT)) this.gorN = t; g.deleteQuery(q); } this.gorN ||= t; return t - this.gorN < 500; }
  mirror(r, scene, cam, w, h, sky, hide) {
    if (!this.mesh || this.low) return; if (!this.rt) this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    const c = this.cam, p = cam.position; c.position.set(p.x, 2 * this.y - p.y, p.z); const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); c.up.set(0, 1, 0); c.lookAt(p.x + f.x, 2 * this.y - (p.y + f.y), p.z + f.z); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.u.uRM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const v = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); this.mesh.visible = false; const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.rt); r.clear(); const ac = r.autoClear; r.autoClear = false; sky.envS.add(sky.dome); r.render(sky.envS, c);
    /* su altını yakın düzlemi eğerek kes: kırpma düzlemi kullanmak bütün malzemeleri yeniden derletiyordu */
    { const q = this.pl.normal.set(0, 1, 0) && this.pl; q.constant = -this.y + .05; q.applyMatrix4(c.matrixWorldInverse); const e = c.projectionMatrix.elements, k = new THREE.Vector4(q.normal.x, q.normal.y, q.normal.z, q.constant), v = new THREE.Vector4((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(v)); e[2] = k.x; e[6] = k.y; e[10] = k.z + 1; e[14] = k.w; }
    r.render(scene, c); r.autoClear = ac;
    r.shadowMap.autoUpdate = sh; r.setRenderTarget(null); this.mesh.visible = true; hide.forEach((o, i) => { o.visible = v[i]; }); this.u.uRf.value = this.rt.texture;
  }
}

/* ---------------- yağış ---------------- */
export class Rain {
  constructor() {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const n = 26000, a = new Float32Array(n * 4), r = rng(4); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); this.max = n;
    this.u = { uT: U.uT, uV: { value: new THREE.Vector3(0, -10, 0) }, uBox: { value: new THREE.Vector3(50, 34, 50) }, uMode: { value: 0 }, uSz: { value: new THREE.Vector2(.012, .8) }, uC: { value: new THREE.Vector4(1, 1, 1, .4) }, uFwd: { value: new THREE.Vector3(0, 0, -1) }, uPh: { value: new THREE.Vector3() } };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 s;uniform vec3 uV,uBox,uFwd,uPh;uniform vec2 uSz;uniform float uT,uMode;varying vec2 v;varying float al;
      void main(){float sp=.75+.5*s.w;vec3 b=s.xyz*uBox+uPh*sp;if(uMode>.5&&uMode<1.5)b.xz+=vec2(sin(uT*(.7+s.w)+s.x*40.),cos(uT*(.6+s.w)+s.z*40.))*.7;vec3 o=cameraPosition+uFwd*uBox.x*.32-uBox*.5;vec3 p=mod(b-o,uBox)+o;vec3 to=cameraPosition-p;float d=length(to);vec3 dir,side;float L,W;v=position.xy+vec2(.5,0.);
      if(uMode<.5){dir=normalize(uV);side=normalize(cross(dir,to));L=uSz.y*(.6+.8*s.w);W=uSz.x*(1.+d*.055);}else{side=normalize(cross(vec3(0.,1.,0.),to));dir=normalize(cross(to,side));L=uSz.x*(.6+.8*s.w);W=L;}
      vec3 q=p+side*position.x*W+dir*(position.y-.5)*L;al=smoothstep(.35,2.,d)*smoothstep(uBox.x*.72,uBox.x*.3,d);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fragmentShader: `varying vec2 v;varying float al;uniform vec4 uC;uniform float uMode;void main(){float a;vec3 c=uC.rgb;if(uMode<.5)a=(1.-abs(v.x*2.-1.))*smoothstep(0.,.25,v.y)*smoothstep(1.,.7,v.y);else{vec2 q=v*2.-1.;float r=dot(q,q);if(uMode>1.5){a=smoothstep(1.,.75,r);c*=.72+.4*max(0.,dot(normalize(vec3(q,sqrt(max(0.,1.-r)))),normalize(vec3(-.4,-.7,.6))));}else a=smoothstep(1.,.15,r);}gl_FragColor=vec4(c,a*al*uC.a);}` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false; this.g = g;
  }
  /* mode: 0 damla, 1 kar, 2 dolu */
  set(mode, rate, wind, low, lum, night) {
    const u = this.u, v = u.uV.value; this.mesh.visible = rate > 0; this.g.instanceCount = Math.round(this.max * rate * (low ? .35 : 1)); u.uMode.value = mode;
    if (mode === 0) { v.set(wind * 9, -17, wind * 2.5); u.uSz.value.set(.0085, .95); u.uBox.value.set(46, 34, 46); u.uC.value.set(.62 * lum + .04, .68 * lum + .045, .76 * lum + .055, .34); }
    else if (mode === 1) { v.set(wind * 9, -1.5 - wind * 1.6, wind * 2); u.uSz.value.set(.05, .05); u.uBox.value.set(38, 24, 38); u.uC.value.set(.95 * lum + .05, .97 * lum + .05, lum + .06, .9); }
    else { v.set(wind * 6, -19, 1); u.uSz.value.set(.055, .05); u.uBox.value.set(36, 26, 36); u.uC.value.set(.95 * lum + .05, .98 * lum + .06, lum + .07, .95); }
    void night;
  }
  tick(dt, cam) { const p = this.u.uPh.value, v = this.u.uV.value, b = this.u.uBox.value; p.addScaledVector(v, dt); p.x %= b.x * 400; p.y %= b.y * 400; p.z %= b.z * 400; this.u.uFwd.value.set(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(); }
}

/* ---------------- aşırı rüzgârda savrulan levha, kalas, dal ve kiremit ---------------- */
export class Enkaz {
  constructor(low) { const n = this.n = low ? 50 : 190, r = rng(31), g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshStandardMaterial({ roughness: .8, metalness: .1 }), q = this.mesh = new THREE.InstancedMesh(g, m, n), c = new THREE.Color(), T = [[1.5, .9, .03, ['#8d969b', '#a8623f', '#5f7480']], [1.9, .13, .07, ['#7d5a38', '#96744c']], [.42, .06, .28, ['#a4482f', '#b65a3a']], [.9, .05, .05, ['#4d3b26', '#5c6b34']], [.34, .4, .34, ['#c9c2b2', '#2f6f9a', '#d8d5cc']]]; q.frustumCulled = false; q.visible = false; q.userData.keep = 1; this.L = Array.from({ length: n }, (_, i) => { const t = T[[0, 1, 2, 3, 2, 3, 4][i % 7]], s = .7 + r() * .9; q.setColorAt(i, c.set(t[3][r() * t[3].length | 0])); return { x: r(), y: r(), z: r(), v: .65 + r() * .6, w: [r() * 9 - 4.5, r() * 9 - 4.5, r() * 9 - 4.5], s: [t[0] * s, t[1] * s, t[2] * s], f: r() * 6 }; }); this.d = [0, 0]; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); }
  tick(dt, cam, kmh, y0, t) { const k = Math.min(1, Math.max(0, (kmh - 190) / 700)); this.mesh.visible = k > 0; if (!k) return; const n = this.mesh.count = Math.max(6, Math.round(this.n * k)), v = Math.min(150, kmh / 3.6 * .62), X = 92, Y = 19, p = cam.position, md = x => x - Math.floor(x); this.d[0] += v * dt; for (let i = 0; i < n; i++) { const q = this.L[i], x = md(q.x + (this.d[0] * q.v - p.x) / X) * X - X / 2, z = md(q.z + (this.d[0] * q.v * .25 - p.z) / X) * X - X / 2, h = .3 + Math.pow(q.y, 1.9) * Y + Math.abs(Math.sin(t * (1.3 + q.v * 2) + q.f)) * (1.5 + 3 * k); this.E.set(q.w[0] * t * 1.6 + q.f, q.w[1] * t * 1.6, q.w[2] * t * 1.6); this.M.compose(this.a.set(p.x + x, y0 + h, p.z + z), this.Q.setFromEuler(this.E), this.b.set(...q.s)); this.mesh.setMatrixAt(i, this.M); } this.mesh.instanceMatrix.needsUpdate = true; }
}

/* ---------------- şimşek ---------------- */
export class Bolt {
  constructor() { this.m = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 10, 14), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 4; this.t = 0; }
  fire(cam, focus, r = Math.random) {
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(), a = Math.atan2(f.x, -f.z) + (r() - .38) * .62, D = 900 + r() * 1500, x0 = cam.position.x + Math.sin(a) * D, z0 = cam.position.z - Math.cos(a) * D, sd = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), p = [], ix = [];
    const seg = (A, B, w) => { const i = p.length / 3, dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w; for (const [q, s] of [[A, 1], [A, -1], [B, 1], [B, -1]]) p.push(x0 + sd.x * (q[0] + nx * s), q[1] + ny * s, z0 + sd.z * (q[0] + nx * s)); ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); };
    const run = (x, y, w, dir, depth, yEnd) => { while (y > yEnd && w > .25) { const st = 14 + r() * 34, X = x + (r() - .5) * 46 + dir * st, Y = y - st; seg([x, y], [X, Y], w); if (depth < 3 && r() < .16) run(X, Y, w * .45, (r() - .5) * 2.4, depth + 1, Math.max(yEnd, Y - 90 - r() * 320)); x = X; y = Y; if (depth) w *= .94; } };
    run(0, 900 + D * .12, 2.1 + D / 1400, (r() - .5) * .6, 0, 0);
    this.mesh.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); this.mesh.geometry = g; this.t = .62; this.dir = new THREE.Vector3(Math.sin(a), .22, -Math.cos(a)).normalize(); this.dist = D; return this;
  }
  tick(dt) { if (this.t <= 0) { this.mesh.visible = false; return 0; } this.t -= dt; const q = .62 - this.t, k = q < .07 ? 1 : q < .13 ? .25 : q < .22 ? .95 : Math.max(0, 1 - (q - .22) / .4) * .7; this.mesh.visible = k > .12; this.m.opacity = k; return k; }
}

/* ---------------- hortum ---------------- */
export function tornado() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 64, 60, true), u = { uT: U.uT, uC: { value: new THREE.Vector3(.1, .1, .1) }, uD: { value: new THREE.Vector3(.03, .03, .03) }, uNz: U.uNoise, uFogC: { value: new THREE.Vector3() }, uFogD: { value: 0 }, uSh: { value: 0 } };
  const vs = 'uniform float uT,uSh;varying vec2 v;varying float d;varying vec3 nn;void main(){v=uv;float h=uv.y;float r=mix(16.,150.,pow(h,2.3))+uSh*18.*(1.-h);vec3 p=vec3(position.x*r,h*620.,position.z*r);p.x+=sin(h*3.2+uT*.35)*46.*(1.-h)+sin(h*8.+uT*.9)*9.;p.z+=cos(h*2.6+uT*.3)*30.*(1.-h);vec4 m=modelViewMatrix*vec4(p,1.);d=-m.z;nn=normalMatrix*normal;gl_Position=projectionMatrix*m;}';
  const fs = 'uniform float uT,uFogD,uSh;uniform vec3 uC,uD,uFogC;uniform sampler2D uNz;varying vec2 v;varying float d;varying vec3 nn;void main(){float n=texture2D(uNz,vec2(v.x*2.-uT*.32+v.y*.8,v.y*1.4-uT*.05)).r,f=texture2D(uNz,vec2(v.x*5.-uT*.55+v.y*2.,v.y*3.)).g;float e=abs(normalize(nn).z);float a=smoothstep(.0,.55,e)*smoothstep(.22,.55,n*.6+f*.5+.12);a=mix(a,1.,.35*smoothstep(.2,.7,e));a*=smoothstep(1.,.86,v.y);vec3 c=mix(uD,uC,clamp(n*.8+f*.4-.25+.4*nn.x,0.,1.));c=mix(c,uFogC,1.-exp(-d*d*uFogD*uFogD));gl_FragColor=vec4(c,a*(1.-uSh*.55));}';
  const G = new THREE.Group(); for (const sh of [0, 1]) { const m = new THREE.ShaderMaterial({ uniforms: { ...u, uSh: { value: sh } }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide }), q = new THREE.Mesh(g, m); q.frustumCulled = false; G.add(q); }
  /* dipteki toz ve savrulan parçalar */
  const n = 1400, a = new Float32Array(n * 4), r = rng(8); for (let i = 0; i < a.length; i++) a[i] = r(); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); pg.setAttribute('s', new THREE.BufferAttribute(a, 4));
  const pm = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 s;uniform float uT;varying float k;varying float d;void main(){k=s.w;float h=pow(s.y,2.6);float R=mix(28.,95.,s.x)*(1.+h);float a=s.z*6.283+uT*(2.6-1.6*s.x);vec3 p=vec3(cos(a)*R+46.*sin(uT*.35),h*170.+2.,sin(a)*R+30.);vec4 m=modelViewMatrix*vec4(p,1.);d=-m.z;gl_Position=projectionMatrix*m;gl_PointSize=(s.w>.9?2200.:26000.*(.4+s.x))/d*.55;}', fragmentShader: 'uniform vec3 uC,uD,uFogC;uniform float uFogD;varying float k,d;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);float a=k>.9?step(r,.7)*.9:exp(-r*3.2)*.055*step(r,1.);vec3 c=k>.9?uD*.4:mix(uD,uC,.5);c=mix(c,uFogC,1.-exp(-d*d*uFogD*uFogD));gl_FragColor=vec4(c,a);}' }), P = new THREE.Points(pg, pm); P.frustumCulled = false; G.add(P); G.userData.u = u; G.renderOrder = 6; G.children.forEach((c, i) => { c.renderOrder = 6 + i; }); return G;
}
void clamp; void lerp;
