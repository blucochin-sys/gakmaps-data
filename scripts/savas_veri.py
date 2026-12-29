"""2026 çatışma olayları: UCDP Candidate Events (Uppsala Üniversitesi, CC BY 4.0), son aylık sürümden sonrası için GDELT 1.0 günlük olay dosyaları.
Çıktı: savas-data dalı, ucdp.csv.gz ve gdelt.csv.gz"""
import csv, gzip, io, re, sys, urllib.request, zipfile
from collections import Counter, defaultdict
from datetime import date, timedelta
csv.field_size_limit(1 << 30)
def al(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'gakmaps-data/1.0 (+https://gakmap.online)'}), timeout=240) as r: return r.read()
    except Exception as e: print('yok', u, e); return None
out = sys.argv[1]; son = date(2026, 1, 1); R = {}; GUN = Counter(); SUT = ['id', 'type_of_violence', 'conflict_name', 'dyad_name', 'side_a', 'side_b', 'where_prec', 'where_coordinates', 'latitude', 'longitude', 'country', 'date_prec', 'date_start', 'date_end', 'best']
for y in ['26_01_26_03', '26_01_26_06', '26_01_26_09', '26_01_26_12'] + [f'26_0_{m}' for m in range(1, 13)]:
    b = al(f'https://ucdp.uu.se/downloads/candidateged/GEDEvent_v{y}.csv')
    if not b or b[:1] == b'<': continue
    n = 0
    for r in csv.DictReader(io.StringIO(b.decode('utf-8', 'replace'))):
        r = {k.strip().strip('"').lstrip('\ufeff'): v for k, v in r.items() if k}
        if not r.get('date_start', '').startswith('2026'): continue
        R[r['id']] = [r.get(k, '') for k in SUT]; n += 1; GUN[r['date_start'][:10]] += 1
    print(y, n)
with gzip.open(out + '/ucdp.csv.gz', 'wt', newline='') as f: w = csv.writer(f); w.writerow(SUT); w.writerows(R.values())
son = max(date.fromisoformat(g) for g, n in GUN.items() if n >= 15)          # son sürümün gerçekten kapsadığı gün
print('ucdp', len(R), son)
VUR = re.compile(r'\b(air-?strikes?|strikes?|struck|attack(s|ed)?|bomb(s|ed|ing|ings)?|missiles?|rockets?|drones?|shell(ing|ed)|killed|kill|clash(es)?|fighting|explosions?|blasts?|raids?|artillery|offensive)\b')
G = defaultdict(set); d = son + timedelta(1)
while d < date.today():
    b = al(f'http://data.gdeltproject.org/events/{d:%Y%m%d}.export.CSV.zip'); n = 0
    if b:
        z = zipfile.ZipFile(io.BytesIO(b))
        for ln in io.TextIOWrapper(z.open(z.namelist()[0]), 'utf-8', 'replace'):
            p = ln.rstrip('\n').split('\t')
            if len(p) < 58 or p[28] not in ('19', '20') or p[49] not in ('3', '4') or not p[53] or p[1] != f'{d:%Y%m%d}': continue
            m = re.match(r'https?://(?:www\.)?([^/]+)(/.*)', p[57]); yol = m and re.sub(r'[^a-z]+', ' ', m.group(2).lower())
            yer = p[50].split(',')[0].strip()
            if not m or not VUR.search(yol) or yer.lower().split(' ')[0] not in yol: continue
            G[(f'{d}', yer, p[51], round(float(p[53]), 2), round(float(p[54]), 2), p[7], p[17])].add(m.group(1)); n += 1
    print(d, n); d += timedelta(1)
with gzip.open(out + '/gdelt.csv.gz', 'wt', newline='') as f:
    w = csv.writer(f); w.writerow(['gun', 'yer', 'ulke', 'la', 'lo', 'a1', 'a2', 'n']); w.writerows([*k, len(v)] for k, v in G.items())
print('gdelt', len(G))
