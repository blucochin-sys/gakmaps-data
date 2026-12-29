import csv,gzip,struct,math,json,random
from datetime import date
from collections import defaultdict,Counter
import geonamescache
random.seed(7); D0=date(2026,1,1); gn=lambda s:(date.fromisoformat(s[:10])-D0).days
R=list(csv.DictReader(gzip.open('/tmp/tp/ucdp.csv.gz','rt'))); NG=363
ISO={'Yemen (North Yemen)':'YE','DR Congo (Zaire)':'CD','Myanmar (Burma)':'MM','Russia (Soviet Union)':'RU','Israel':'IL','Iran':'IR','United States of America':'US','Bosnia-Herzegovina':'BA','Ivory Coast':'CI','Cambodia (Kampuchea)':'KH','Kingdom of eSwatini (Swaziland)':'SZ','Turkey':'TR'}
C={c['name']:i for i,c in geonamescache.GeonamesCache().get_countries().items()}; iso=lambda n:ISO.get(n) or C.get(n) or '??'
FIP={'UP':'UA','RS':'RU','IS':'PS','LE':'LB','SY':'SY','YM':'YE','SA':'SA','IZ':'IQ','IR':'IR','SU':'SD','OD':'SS','ET':'ET','CG':'CD','ML':'ML','UV':'BF','NG':'NE','NI':'NG','SO':'SO','MZ':'MZ','PK':'PK','AF':'AF','BM':'MM','CU':'CU','VE':'VE','HA':'HT','MX':'MX','CO':'CO','EC':'EC','CM':'CM','CD':'TD','CT':'CF'}
KAL=[(51.6,35.9),(53.2,34.3),(48.95,40.3),(46.05,38.2),(45.3,34.0)]  # RU
UK=[(50.9,34.8),(49.9,36.3),(46.5,30.7),(48.45,35.0)]
CK=[]; ck=lambda p: CK.index(p) if p in CK else (CK.append(p),len(CK)-1)[1]
km=lambda a,b,c,d: 111.2*math.hypot(a-c,(b-d)*math.cos(math.radians((a+c)/2)))
P0=json.load(open('/tmp/tp/ds/20260101.json')); from shapely.geometry import shape,Point; from shapely.ops import unary_union; OC=unary_union([shape(f['geometry']).buffer(0) for f in P0['features']])
GULF=('IQ','KW','AE','SA','QA','BH','JO','OM')
def vek(c,dy,la,lo):
    """saldırının geldiği taraf: 1 savaş uçağı, 2 füze, 3 İHA; yol temsilîdir"""
    if dy.startswith('Government of Russia') or c in('UA','RU') and dy=='gd':
        d=OC.distance(Point(lo,la))*80
        if c=='UA' and d>45: p=sorted(KAL,key=lambda k:km(la,lo,*k)); return (3 if random.random()<.5 else 2),ck(p[random.randint(0,1)])
        if (c=='RU' and km(la,lo,*min(UK,key=lambda k:km(la,lo,*k)))>110) or 44<la<46 and 32.5<lo<36.6: return 3,ck(min(UK,key=lambda k:km(la,lo,*k)))
        return 0,0
    ir='Government of Iran - Government of Israel' in dy
    if c=='IR' and (ir or dy=='gd'): return 1,ck((31.4,35.4) if lo<52 or random.random()<.5 else (19.6,60.6))
    if c=='IL' and ir: return 2,ck((34.3,47.1))
    if c in GULF and ir: return 2,ck((29.2,52.6) if lo<54 else (27.2,56.4))
    if c in GULF and 'United States' in dy: return 1,ck((29.3,47.9))
    if c=='LB' and ('Israel' in dy or dy=='gd'): return 1,ck((32.68,35.05))
    if c=='IL' and 'Hezbollah' in dy: return 2,ck((33.5,35.5))
    if c in('IL','PS') and 31.2<la<31.62 and 34.2<lo<34.6: return (1,ck((31.3,35.0))) if random.random()<.4 else (0,0)
    if c=='SY' and 'Israel' in dy: return 1,ck((32.68,35.05))
    if c=='AF' and 'Pakistan' in dy: return 1,ck((33.9,72.6) if la>33 else (30.2,67))
    if c=='SA' and ('Yemen' in dy or dy=='gd'): return 2,ck((16.94,43.76))
    if c in('VE','CU') and 'United States' in dy: return 1,ck((14.6,-66.2))
    if c=='MM' and 'Government of Myanmar' in dy and random.random()<.25: return 1,ck((19.62,96.2))
    return 0,0

SV=['ua','ir','lb','gz','sd','ye','sy','mm','cd','ml','so','ss','et','ng','pk','ht','co','mx','ve','ot']
def savas(c,dy,cf,la,lo):
    if cf=='Russia - Ukraine' or c=='UA' or (c=='RU' and dy in('gd',)): return 'ua'
    if 'Iran - Israel' in cf or 'Hezbollah' in dy and c=='IL': return 'lb' if 'Hezbollah' in dy else 'ir'
    if c=='IR': return 'ir'
    if c in GULF and ('Iran' in dy or 'United States' in dy): return 'ir'
    if c=='LB' or 'Hezbollah' in dy: return 'lb'
    if c in('PS','IL'): return 'gz'
    if c=='SD' or (c in('TD',) and 'SFA' in dy): return 'sd'
    if c=='YE' or (c=='SA' and ('Yemen' in dy or 'Presidential' in dy or dy=='gd')): return 'ye'
    if c=='SY': return 'sy'
    if c=='MM': return 'mm'
    if c in('CD','RW','UG','BI'): return 'cd'
    if c in('ML','BF','NE','BJ','TG'): return 'ng' if 'JAS' in dy else 'ml'
    if c=='SO' or 'Shabaab' in dy: return 'so'
    if c=='SS': return 'ss'
    if c in('ET','ER'): return 'et'
    if c in('NG','CM','TD'): return 'ng'
    if c in('PK','AF'): return 'pk'
    if c=='HT': return 'ht'
    if c in('CO','EC','PE') : return 'co'
    if c=='MX': return 'mx'
    if c in('VE','CU','TT'): return 've'
    return 'ot'
TR={'Civilians':'Siviller','JNIM':'JNIM','IS':'IŞİD','Hamas':'Hamas','Hezbollah':'Hizbullah','TTP':'Pakistan Talibanı','BRAS':'Beluç silahlı gruplar','SFA':'Hızlı Destek Kuvvetleri ve müttefikleri','Forces of the Presidential Leadership Council':'Başkanlık Konseyi güçleri','Al-Shabaab':'eş-Şebab','JAS':'Boko Haram','VDP':'Vazalendo milisleri','AFC':'M23 ve AFC','Fano':'Fano','EPFAS':'Mısır, Pakistan ve Sudan cephesi','ULA':'Arakan Ordusu','Fulani':'Fulani silahlıları','Ambazonia insurgents':'Ambazonya isyancıları','FLA':'Azavad Kurtuluş Cephesi','FRN':'FRN','EGC':'Gaitanistalar (EGC)','OLA':'Oromo Kurtuluş Ordusu','Viv Ansanm':'Viv Ansanm','ELN':'ELN','Dozos (Mali)':'Dozo avcıları','NUG':'Ulusal Birlik Hükûmeti','FARC-EMC':'FARC-EMC','TPLF':'TPLF','Jaish al-Adl':'Ceyş el-Adl','PIJ':'İslami Cihad','KNU':'Karen Ulusal Birliği','STC':'Güney Geçiş Konseyi','SDF':'SDG','PJAK':'PJAK','AQAP':'El Kaide (AQAP)','KIO':'Kaçin Bağımsızlık Örgütü','SPLM/A - IO':'SPLM-IO','NRF':'Ulusal Direniş Cephesi','AFF':'Afganistan Özgürlük Cephesi','Palestinian insurgents':'Filistinli silahlılar','URDPC':'CODECO','CRP':'CRP','Tren de Aragua':'Tren de Aragua','Puntland State of Somalia':'Puntland','Patani insurgents':'Patani isyancıları','Kashmir insurgents':'Keşmir isyancıları','Herders (Nigeria)':'Çobanlar','Farmers (Nigeria)':'Çiftçiler','Farmers (Sudan)':'Çiftçiler','Forces of Bello Turji':'Bello Turji çetesi','Government of Israel, Government of United States of America':'İsrail ve ABD','Government of Mali, Government of Russia (Soviet Union)':'Mali ve Rusya','SVC':'SVC','SCEF':'SCEF','GDE, PCC':'PCC','IMP':'IMP','Sinaloa Cartel - Los Mayos':'Sinaloa Karteli (Mayos)','Jalisco Cartel New Generation, Sinaloa Cartel - Los Chapitos':'CJNG ve Chapitos','Jalisco Cartel New Generation':'Jalisco Karteli (CJNG)','Sinaloa Cartel':'Sinaloa Karteli','Santa Rosa de Lima Cartel':'Santa Rosa de Lima Karteli','Juarez Cartel':'Juárez Karteli','Supporters of BNP':'BNP yandaşları','Supporters of Awami League':'Avami Birliği yandaşları'}
UL2={'Russia (Soviet Union)':'Rusya','Ukraine':'Ukrayna','Israel':'İsrail','Pakistan':'Pakistan','Ethiopia':'Etiyopya','Yemen (North Yemen)':'Husi yönetimi','Mali':'Mali','Iran':'İran','Burkina Faso':'Burkina Faso','Myanmar (Burma)':'Myanmar','Sudan':'Sudan','Nigeria':'Nijerya','Somalia':'Somali','DR Congo (Zaire)':'Kongo DC','Afghanistan':'Afganistan','Cameroon':'Kamerun','Colombia':'Kolombiya','India':'Hindistan','Syria':'Suriye','Niger':'Nijer','Haiti':'Haiti','Indonesia':'Endonezya','Iraq':'Irak','Mozambique':'Mozambik','Philippines':'Filipinler','Eritrea':'Eritre','Thailand':'Tayland','Kenya':'Kenya','Burundi':'Burundi','Central African Republic':'Orta Afrika','South Sudan':'Güney Sudan','Benin':'Benin','United States of America':'ABD','Venezuela':'Venezuela','Cuba':'Küba','Cambodia (Kampuchea)':'Kamboçya','Chad':'Çad','Rwanda':'Ruanda','Uganda':'Uganda','Egypt':'Mısır','Saudi Arabia':'Suudi Arabistan','Jordan':'Ürdün','Lebanon':'Lübnan','Turkey':'Türkiye','Bangladesh':'Bangladeş'}
def taraf(s):
    if s in TR: return TR[s]
    if s.startswith('XXX'): return 'Kimliği belirsiz silahlılar'
    if s.startswith('Government of ') and ',' not in s: u=UL2.get(s[14:],s[14:]); return u if u=='Husi yönetimi' else u+' güçleri'
    return s.replace('Government of ','').replace('Supporters of ','')
YT=[' town',' city',' village',' area',' district',' oblast',' province',' state',' raion',' department',' governorate',' municipality',' region',' county',' locality',' commune',' refugee camp']; import re
YK={' oblast':' bölgesi',' province':' ili',' state':' eyaleti',' raion':' ilçesi',' district':' ilçesi',' area':' çevresi',' direction':' yönü',' refugee camp':' mülteci kampı',' governorate':' ili',' region':' bölgesi',' county':' ilçesi',' department':' ili'}
def yerad(s):
    s=re.sub(r'\s*\(.*?\)','',s.split(',')[0]).strip()
    for a,b in YK.items():
        if s.endswith(a): return s[:-len(a)]+b
    return re.sub(r' (town|city|village|municipality|locality|commune|hromada|settlement)$','',s)
E=[]; T={k:[0.0]*(NG+1) for k in SV}; atla=0; say=defaultdict(int)
for r in R:
    a,b=gn(r['date_start']),min(NG-1,gn(r['date_end'])); n=int(r['best'] or 0); c=iso(r['country']); la,lo=float(r['latitude']),float(r['longitude'])
    if c=='IL' and (31.2<la<31.62 and 34.2<lo<34.6 or 31.3<la<32.6 and 34.95<lo<35.6): c='PS'
    sv=savas(c,r['dyad_name'],r['conflict_name'],la,lo)
    for k in range(a,b+1): T[sv][k]+=n/(b-a+1)
    if int(r['where_prec'])>=6 or int(r['date_prec'])>=5: atla+=1; continue
    v,f=vek(c,r['dyad_name'],la,lo); E.append([(a+b)//2 if b-a>9 else b,la,lo,n,c,sv,v,f,yerad(r['where_coordinates']),taraf(r['side_a']),taraf(r['side_b'])])
G=defaultdict(int)
for g in csv.DictReader(gzip.open('/tmp/tp/gdelt.csv.gz','rt')):
    if g['ulke'] in FIP: G[(gn(g['gun']),g['yer'],g['ulke'],float(g['la']),float(g['lo']))]+=int(g['n'])
BAS={'Moscow','Kyiv','Riyadh','Tehran','Sanaa','Beirut','Gaza','Damascus','Baghdad','Khartoum','Juba','Islamabad','Kabul','Jeddah'}
for (d,y,u,la,lo),n in G.items():
    if n<(4 if y in BAS else 1) or y in('Crimea','Oreshnik','La Espriella') or lo<30 and u=='RS': continue
    c=FIP[u]; v,f=vek(c,'gd',la,lo); E.append([d,la,lo,0,c,savas(c,'gd','',la,lo),v,f,y,'','']) 
E.sort(key=lambda e:(e[0],-e[3])); gun=Counter(); LIM={'UA':5,'RU':3,'IR':3,'LB':3,'PS':1}
YL=sorted({e[8] for e in E}); YI={y:i for i,y in enumerate(YL)}; TL=['']+[t for t,_ in Counter(x for e in E for x in e[9:11] if x).most_common(254)]; TI={t:i for i,t in enumerate(TL)}; UL=sorted({e[4] for e in E}); b=bytearray()
for e in E:
    w=0
    if e[6]: gun[(e[0],e[4])]+=1; w=128 if gun[(e[0],e[4])]<=LIM.get(e[4],2) else 0
    b+=struct.pack('<HHHHBBBBBBB',e[0]*180+random.randint(0,170),round((e[1]+90)/180*65535),round((e[2]+180)/360*65535),YI[e[8]],min(255,round(math.sqrt(e[3])*8)),UL.index(e[4]),SV.index(e[5]),e[6]|w,e[7],TI.get(e[9],0),TI.get(e[10],0))
K={}
for k in SV:
    t=0; K[k]=[]
    for x in T[k]: t+=x; K[k].append(round(t))
H=json.dumps({'n':len(E),'b':15,'ul':UL,'sv':SV,'ck':CK,'k':K,'g':NG,'yer':YL,'tr':TL},separators=(',',':'),ensure_ascii=False).encode(); o=gzip.compress(struct.pack('<I',len(H))+H+bytes(b),9); open('/tmp/tp/c2/gk-olay27.bin','wb').write(o)
print('olay',len(E),'atlanan',atla,'boy',len(o),'yer',len(YL)); C1=Counter(e[5] for e in E)
for k in SV: print(k,C1[k],K[k][-1],K[k][333])
print(Counter((e[5],e[6]) for e in E if e[6])); print(CK)
