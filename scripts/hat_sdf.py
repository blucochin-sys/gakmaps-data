"""Gerçek cephe hatları → işaretli uzaklık alanı (SDF) kareleri. Çıktı: gk-hat-<savaş>.bin (gzip): başlık + fark blokları"""
import json,gzip,struct,math,glob,os,sys
from datetime import datetime,timezone
import numpy as np, cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
CD='/tmp/tp/cd/'; OUT='/tmp/tp/c2/'; D0=datetime(2026,1,1,tzinfo=timezone.utc).timestamp()
gun=lambda z:(datetime.strptime(z,'%Y%m%dT%H%M').replace(tzinfo=timezone.utc).timestamp()-D0)/86400
my=lambda la:.5-math.log(math.tan(math.pi/4+math.radians(la)/2))/(2*math.pi); mx=lambda lo:(lo+180)/360
lat=lambda y:math.degrees(2*math.atan(math.exp((.5-y)*2*math.pi))-math.pi/2)
BR=8.; KL=88
def sdf(m):
    m=m.astype(np.uint8)
    if not m.any(): return np.full(m.shape,-999,np.float32)
    if m.all(): return np.full(m.shape,999,np.float32)
    return cv2.distanceTransform(m,cv2.DIST_L2,5)-cv2.distanceTransform(1-m,cv2.DIST_L2,5)
class Yaz:
    def __init__(s,k,box,W,sid):
        s.k=k; s.box=box; x0,x1,y0,y1=mx(box[0]),mx(box[1]),my(box[2]),my(box[3]); s.m=(x0,y0,x1,y1); s.W=W; s.H=round(W*(y1-y0)/(x1-x0)); s.sid=sid; s.C=len(sid); s.F=[]; s.B=bytearray(); s.son=None; s.f=None
        la=np.array([lat(y0+(y1-y0)*(j+.5)/s.H) for j in range(s.H)]); s.pk=(40075.017*(x1-x0)/W*np.cos(np.radians(la)))**2; s.mk=None; s.G=[0.]*s.C; s.K=[0.]*s.C
    def km(s,q):
        if s.mk is not None: q=np.where(s.mk,q,-9)
        return [float(((np.clip(q[c]+.5,0,1)).sum(1)*s.pk).sum()) for c in range(s.C)]
    def kare(s,t,q,bilgi=None):
        """q: [C,H,W] piksel cinsinden uzaklık"""
        n=np.clip(np.rint(q*BR),-KL,KL); n=np.where(np.abs(n)>28,np.rint(n/8)*8,n).astype(np.int8); bl=[]
        if s.son is not None:
            a0=np.clip(s.f+.5,0,1); a1=np.clip(q+.5,0,1); d=(a1-a0)*(1 if s.mk is None else s.mk)
            for c in range(s.C): r=d[c]; s.G[c]+=float((np.where(r>0,r,0).sum(1)*s.pk).sum()); s.K[c]+=float((np.where(r<0,-r,0).sum(1)*s.pk).sum())
        for c in range(s.C):
            p=n[c] if s.son is None else n[c]-s.son[c]; p=p.astype(np.int8); m=(p!=0).astype(np.uint8)
            if s.son is None: bl.append((c,0,0,s.W,s.H,p)); continue
            if not m.any(): continue
            k=cv2.dilate(m,np.ones((9,9),np.uint8)); _,lb,st,_=cv2.connectedComponentsWithStats(k)
            for ii,(x,y,w,h,_) in enumerate(st[1:],1):
                b=np.where(lb[y:y+h,x:x+w]==ii,p[y:y+h,x:x+w],0).astype(np.int8)
                if b.any(): bl.append((c,x,y,w,h,b))
        o=len(s.B)
        for c,x,y,w,h,b in bl:
            s.B+=struct.pack('<BHHHH',c,x,y,w,h); 
            e=b.copy(); 
            if s.son is None: e[:,1:]=b[:,1:]-b[:,:-1]                         # ilk karede yatay fark
            s.B+=e.tobytes()
        s.F.append([round(t,4),o,len(bl),[round(v,1) for v in s.km(q)],[round(v,1) for v in s.G],[round(v,1) for v in s.K]]+([bilgi] if bilgi else [])); s.son=n; s.f=q
    def gecis(s,t0,t1,q,bilgi=None,nmax=24):
        """önceki kareden q'ya; büyük ilerleme hattan içeri doğru yürüyen ara karelere bölünür"""
        a=np.clip(s.f,-400,400); b=np.clip(q,-400,400); ch=(a>0)!=(b>0); de=float(np.abs(a[ch]).max()) if ch.any() else 0; n=max(1,min(nmax,math.ceil(de/9))) if ch.sum()>40 else 1
        for i in range(1,n): s.kare(t0+(t1-t0)*i/n,a+(b-a)*(i/n))
        s.kare(t1,q,bilgi); return de,int(ch.sum())
    def bitir(s,ek):
        H=json.dumps({'k':s.k,'m':s.m,'w':s.W,'h':s.H,'s':s.sid,'f':s.F,**ek},separators=(',',':'),ensure_ascii=False).encode(); o=gzip.compress(struct.pack('<I',len(H))+H+bytes(s.B),9); open(OUT+f'gk-hat-{s.k}.bin','wb').write(o); print(s.k,s.W,s.H,'kare',len(s.F),'boy',len(o),'ham',len(s.B),'son',s.F[-1][:1]+s.F[-1][3:6],'ilk',s.F[0][3],flush=True)
def ukrayna(ad='ua',gen=1760,nm=6):
    B=(31.6,40.4,52.62,44.2); Y=Yaz(ad,B,gen,['r']); x0,y0,x1,y1=Y.m; S=3; W,H=Y.W*S,Y.H*S; SH=4; k=1<<SH
    def oku(f):
        j=json.load(open(f)); m=np.zeros((H,W),np.uint8)
        for ft in j['features']:
            g=ft['geometry']; P=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']] if g['type']=='Polygon' else []
            for p in P:
                R=[]
                for r in p: a=np.asarray(r,float)[:,:2]; X=((a[:,0]+180)/360-x0)/(x1-x0)*W; Q=(.5-np.log(np.tan(np.pi/4+np.radians(a[:,1])/2))/(2*np.pi)-y0)/(y1-y0)*H; R.append(np.rint(np.stack([X-.5,Q-.5],1)*k).astype(np.int32))
                cv2.fillPoly(m,R[:1],1,shift=SH); 
                if len(R)>1: cv2.fillPoly(m,R[1:],0,shift=SH)
        d=sdf(m); return cv2.resize(d,(Y.W,Y.H),interpolation=cv2.INTER_AREA)[None]/S
    L=sorted(glob.glob('/tmp/tp/ds/202*.json')); son=None
    for f in L:
        z=os.path.basename(f)[:8]; t=gun(z+'T2000')
        if t<-2: continue
        q=oku(f)
        if son is None: Y.kare(t,q); son=t; continue
        Y.gecis(max(son,t-2),t,q,nmax=nm); son=t
    Y.bitir({'ky':'DeepStateMap','ul':['UA']})
if __name__=='__main__' and 'ua' in sys.argv: ukrayna()
if __name__=='__main__' and 'ua0' in sys.argv: ukrayna('ua0',588,1)
