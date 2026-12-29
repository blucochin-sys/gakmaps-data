"""Cephe hattı üretimi: ülke sınırı okuma"""
import json,gzip,struct,math
from datetime import date
from shapely.geometry import shape,Polygon,MultiPolygon,mapping,Point,LineString
from shapely.ops import unary_union
from shapely import make_valid,set_precision
from shapely.strtree import STRtree
A='/home/claude/gk19/repo/app/'; IX=json.load(open(A+'assets__gk-ulke1.json')); UB=open(A+'assets__gk-ulke1.bin','rb').read()
def dec(u,k):
    i=0
    def v():
        nonlocal i
        r=0;m=1
        while 1:
            b=u[i]; i+=1; r+=(b&127)*m; m*=128
            if b<128: break
        return -(r+1)//2 if r%2 else r//2
    P=[]
    for _ in range(v()):
        R=[]
        for _ in range(v()):
            L=[];x=y=0
            for _ in range(v()): x+=v(); y+=v(); L.append((x/k,y/k))
            if len(L)>3: R.append(L)
        if R: P.append(Polygon(R[0],R[1:]))
    return make_valid(MultiPolygon([p.buffer(0) if not p.is_valid else p for p in P if p.area>0 and p.geom_type=='Polygon']).buffer(0))
def ulke(c): o,l=IX[c]; return dec(gzip.decompress(UB[o:o+l]),10000)
def pol(g):
    if g.is_empty: return []
    if g.geom_type=='Polygon': return [g]
    return [p for q in getattr(g,'geoms',[]) for p in pol(q)]
def enc(g,k,mn=0):
    b=bytearray()
    def w(n):
        n=-n*2-1 if n<0 else n*2
        while n>127: b.append(n&127|128); n>>=7
        b.append(n)
    PP=[p for p in pol(g) if p.area>mn]; w(len(PP)); np=0
    for p in PP:
        R=[p.exterior]+[r for r in p.interiors if abs(Polygon(r).area)>mn]; w(len(R))
        for r in R:
            q=[(round(x*k),round(y*k)) for x,y in r.coords]; o=[q[0]]
            for a in q[1:]:
                if a!=o[-1]: o.append(a)
            w(len(o)); x=y=0; np+=len(o)
            for a in o: w(a[0]-x); w(a[1]-y); x,y=a
    return bytes(b),np
