import sys; sys.argv=[sys.argv[0]]+sys.argv[1:]; sys.path.insert(0,'/tmp/tp')
from hat_sdf import *
from scipy import ndimage as nd
_a=sys.argv; exec(open('/tmp/tp/hat_ulke.py').read()); ULKE=ulke
def ciz_ulke(Y,cc,S,al=None):
    al=al or ULKE
    W,H=Y.W*S,Y.H*S; m=np.zeros((H,W),np.uint8); x0,y0,x1,y1=Y.m
    for c in cc:
        g=al(c)
        for p in pol(g):
            for i,r in enumerate([p.exterior]+list(p.interiors)): a=np.asarray(r.coords)[:,:2]; X=((a[:,0]+180)/360-x0)/(x1-x0)*W; Q=(.5-np.log(np.tan(np.pi/4+np.radians(a[:,1])/2))/(2*np.pi)-y0)/(y1-y0)*H; cv2.fillPoly(m,[np.rint(np.stack([X-.5,Q-.5],1)*16).astype(np.int32)],0 if i else 1,shift=4)
    return m
_NE=None
def kara(c):
    global _NE
    if c=='PS': return unary_union([make_valid(shape(f['geometry'])).buffer(0) for f in json.load(open('/tmp/tp/gb/PSE1.json'))['features'] if f['properties']['shapeName']=='Gaza'])
    if _NE is None: _NE=json.load(open('/tmp/tp/ne10.json'))
    AD={'SY':['Syria'],'YE':['Yemen'],'SD':['Sudan'],'SS':['S. Sudan'],'MM':['Myanmar'],'LB':['Lebanon'],'SO':['Somalia','Somaliland'],'ML':['Mali'],'BF':['Burkina Faso'],'CD':['Dem. Rep. Congo'],'HT':['Haiti'],'UA':['Ukraine'],'IL':['Israel']}[c]; kx,ky=_NE['transform']['scale']; tx,ty=_NE['transform']['translate']; o=[]
    def arc(n):
        x=y=0; l=[]
        for a,b in _NE['arcs'][~n if n<0 else n]: x+=a; y+=b; l.append((x*kx+tx,y*ky+ty))
        return l[::-1] if n<0 else l
    for g in _NE['objects']['countries']['geometries']:
        if g['properties']['name'] in AD:
            for p in ([g['arcs']] if g['type']=='Polygon' else g['arcs']): R=[[q for i,n in enumerate(r) for q in arc(n)[1 if i else 0:]] for r in p]; o.append(Polygon(R[0],R[1:]).buffer(0))
    return unary_union(o)
def sinifla(f,R,tol=9):
    im=Image.open(f)
    if im.mode=='P':
        p=np.array(im.getpalette()).reshape(-1,3).astype(int); lut=np.full(256,255,np.uint8)
        for i,c in enumerate(p):
            for s,r,g,b in R:
                if abs(c[0]-r)<=tol and abs(c[1]-g)<=tol and abs(c[2]-b)<=tol: lut[i]=s; break
        return lut[np.asarray(im)]
    return np.asarray(im)
def wiki(k,ad,gor,kutu,W,ul,sid,R=None,kes=None,S=2,atla=(),bas=None,merk=False,esle=None,temiz=9,tek=None,arti=None,ky=None,bas_t=None,bas0=None,yay=8,blur=5,geri=None,bolge=None,ufak=None,dis1=False,rim=4):
    """kes: [z_ilk, z_son); gor: resmin köşeleri; merk: resim Mercator'da mı (Wikipedia konum haritaları eşdikdörtgen)"""
    Y=Yaz(k,kutu,W,sid); D=json.load(open(CD+ad+'/liste.json')); V=sorted(z for z in D['v'] if z not in atla and (not kes or kes[0]<=z<kes[1])); M=ciz_ulke(Y,ul,S)>0; KA=(ciz_ulke(Y,ul,S,kara)>0)&M; h,w=M.shape; x0,y0,x1,y1=Y.m; onc=None; dk=[]; Y.mk=cv2.resize(KA.astype(np.float32),(Y.W,Y.H),interpolation=cv2.INTER_AREA)>.5; dsM,ixM=nd.distance_transform_edt(~M,return_indices=True); uzak=dsM>14; kenar=M&(nd.distance_transform_edt(M)<rim)
    e30=[z for z in V if z<'2026']; V=e30[-1:]+[z for z in V if z>='2026']
    xs=x0+(x1-x0)*(np.arange(w)+.5)/w; lo=xs*360-180; ys=y0+(y1-y0)*(np.arange(h)+.5)/h; la=np.degrees(2*np.arctan(np.exp((.5-ys)*2*np.pi))-np.pi/2); lt=None; oz=None
    K1=[]
    for z in V:
        a=sinifla(CD+f'{ad}/{z}.png',R); ih,iw=a.shape; g=gor
        fx=(lo-g[0])/(g[1]-g[0]); fy=((my(g[2])-ys)/(my(g[2])-my(g[3]))) if merk else (g[2]-la)/(g[2]-g[3])
        X=np.round(fx*iw-.5).astype(int); Q=np.round(fy*ih-.5).astype(int); okx=(X>=0)&(X<iw); oky=(Q>=0)&(Q<ih); b=np.full((h,w),255,np.uint8); b[np.ix_(oky,okx)]=a[np.ix_(Q[oky],X[okx])]
        if dis1: b[~np.outer(oky,okx)]=1
        if esle: 
            for u,v in esle.items(): b[b==u]=v
        if tek:
            u=cv2.morphologyEx((b==tek).astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))); u=cv2.morphologyEx(u,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5))); b=np.where(u>0,2,1).astype(np.uint8)
        for u,mn in (ufak or {}).items():                    # yerleşim noktası gibi küçük lekeler taraf rengi sayılmaz
            n,lb,st,_=cv2.connectedComponentsWithStats((b==u).astype(np.uint8),connectivity=4); at=st[:,4]<mn; at[0]=False; b[at[lb]]=255
        for u,(lo0,lo1,la0,la1) in (bolge or {}).items(): yk=~np.outer((la>=la0)&(la<=la1),(lo>=lo0)&(lo<=lo1)); b[(b==u)&yk]=255
        b[(b==0)]=255; b[~M]=255; b[kenar]=255; bil=b!=255
        if bil.sum()<.3*M.sum(): print('  az renk',z,round(bil.sum()/M.sum(),3)); 
        ix=nd.distance_transform_edt(~bil,return_distances=False,return_indices=True); c=b[ix[0],ix[1]]
        c=cv2.medianBlur(c,blur)[ixM[0],ixM[1]]; c[uzak]=1
        if onc is not None:                                    # yazı, nokta ve yol kaymasından doğan sahte değişimler ayıklanır
            ch=(c!=onc)&M; n,lb,st,_=cv2.connectedComponentsWithStats(ch.astype(np.uint8),connectivity=4); ikisi=bil&oncb&(b!=oncbb); sy=np.bincount(lb.ravel(),weights=ikisi.ravel(),minlength=n); al=np.bincount(lb.ravel(),weights=KA.ravel(),minlength=n); tut=(sy>=temiz)&(sy>=.25*al); tut[0]=False
            yb=np.bincount(lb.ravel(),weights=(bil&~oncb).ravel(),minlength=n); do=(~tut)&(al>1500)&(yb>=.45*al); do[0]=False
            if do.any():                                       # önceki haritalarda rengi okunamayan büyük alan: ilk okunan taraf geriye doğru yazılır
                u=do[lb]
                for q in K1: v=u&~q[3]; q[2][v]=c[v]
                onc=K1[-1][2]
            m=tut[lb]; c=np.where(m,c,onc)
            if not m.any(): continue
            c=c[ixM[0],ixM[1]]; c[uzak]=1
        K1.append((gun(z),z,c.copy(),bil)); onc,oncb,oncbb=c,bil,b
    if geri:                                                 # ilk haritada boyanmamış ama yıl başından beri tutulan yerler: sonraki sürümden alınır
        zz,kl=geri; c1=next(c for t,z,c,_ in K1 if z==zz); u=np.isin(c1,kl)
        for i,(t,z,c,q) in enumerate(K1):
            if z<zz: c=c.copy(); c[u]=c1[u]; K1[i]=(t,z,c,q)
    if bas0 is not None: K1.insert(0,(bas0,'20260101T0000',np.ones_like(K1[0][2]),K1[0][3]))
    i=0
    while i<len(K1):                                            # geri alınan düzenlemeler: iki gün içinde aynı hâle dönmüşse aradakiler atılır
        for j in range(len(K1)-1,i,-1):
            if K1[j][0]-K1[i][0]<3.2 and (K1[j][2]!=K1[i][2])[M].sum()<40: del K1[i+1:j+1]; break
        i+=1
    for son_ek,Wk,nm in (('',W,20),('0',-(-max(240,W//3)//4)*4,8)):
        Y=Yaz(k+son_ek,kutu,Wk,sid); Y.mk=cv2.resize(KA.astype(np.float32),(Y.W,Y.H),interpolation=cv2.INTER_AREA)>.5; o=w/Y.W; onc=None
        for t,z,c,_ in K1:
            if onc is None: t=max(t,0)
            q=np.stack([cv2.resize(sdf(c==i+2),(Y.W,Y.H),interpolation=cv2.INTER_AREA)/o for i in range(len(sid))])
            if onc is None: Y.kare(0 if bas_t is None else bas_t,q); r=(0,0)
            else: ar=t-son; sp=min(ar,3 if ar<20 else yay); r=Y.gecis(t-sp,t,q,nmax=nm)
            onc=c; son=t
            if not son_ek: print('  ',z,round(t,2),'değişen',r[1],'derin',round(r[0],1),[round(v) for v in Y.F[-1][3]],flush=True)
        Y.bitir({'ky':ky or D['dosya'],'ul':ul,'kr':[[round(max(t,0),3),z] for t,z,_,_ in K1]})
    return K1
