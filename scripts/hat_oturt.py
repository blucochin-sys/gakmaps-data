from hat_harita import *
from scipy.optimize import minimize
def fit(ad,z,cc,gor,R,dis,merk):
    """resimdeki ülke dışı renkleri gerçek ülke sınırıyla çakıştırır"""
    a=sinifla(CD+f'{ad}/{z}.png',R); ih,iw=a.shape; G=[p for c in cc for p in pol(ULKE(c)) if p.area>.002]
    ic=(a!=0)&(a!=255); dsz=(a==0)
    k=max(1,iw//1400); ic=ic[::k,::k].astype(float); dsz=dsz[::k,::k].astype(float); hh,ww=ic.shape
    def skor(g):
        m=np.zeros((hh,ww),np.uint8)
        for p in G:
            for i,r in enumerate([p.exterior]+list(p.interiors)):
                c=np.asarray(r.coords)[:,:2]; X=(c[:,0]-g[0])/(g[1]-g[0])*ww; 
                Q=(np.array([my(v) for v in c[:,1]])-my(g[2]))/(my(g[3])-my(g[2]))*hh if merk else (g[2]-c[:,1])/(g[2]-g[3])*hh
                cv2.fillPoly(m,[np.rint(np.stack([X-.5,Q-.5],1)*16).astype(np.int32)],0 if i else 1,shift=4)
        return ((ic*(1-m)).sum()+(dsz*m).sum()*1.0)/(ic.sum()+1)
    s0=skor(gor); b=np.array(gor,float); st=np.array([.06]*4)*(gor[1]-gor[0])/8; best=s0
    for _ in range(7):
        for I in ([0,1],[2,3],[0],[1],[2],[3]):
            for sg in (1,-1):
                while 1:
                    t=b.copy(); t[I]+=sg*st[0]; q=skor(t)
                    if q<best-1e-5: best,b=q,t
                    else: break
        st/=1.8
    return round(s0,4),round(best,4),[round(float(v),4) for v in b]
