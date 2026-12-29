"""Cephe hatları: Wikimedia Commons'taki gönüllü haritacıların savaş haritaları (CC BY-SA). Her sürüm yükleme saatiyle okunur, renkler taraflara ayrılır.
Harita köşeleri ve renk anahtarları: github.com/Stinkychz/military-tracker (MIT). Çıktı: cephe-data dalı, <savaş>/<zaman>.png sınıf görüntüleri ve liste.json"""
import io, json, os, re, subprocess, sys, tempfile, time, urllib.parse, urllib.request
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
UA = {'User-Agent': 'gakmaps-data/1.0 (https://gakmap.online; iletisim@gakweather.online) python-urllib'}
API = 'https://commons.wikimedia.org/w/api.php?'
DIS = [(0, 224, 224, 224), (0, 198, 236, 255)]
M = {   # dosya, [batı, doğu, kuzey, güney], en, renkler: 1.. taraf, 0 dışarısı
 'sudan': ('War in Sudan (2023).svg', (21.453, 38.977, 23.292, 8.422), 4200, None),
 'yemen': ('Yemeni Civil War.svg', (41.805, 54.688, 19.5, 11.383), 4200, None),
 'yemen2': ('2026 Yemen Offensives.svg', None, 4200, None),
 'haiti': ('Battle of Port-au-Prince.svg', None, 3200, None),
 'myanmar': ('Myanmar civil war simplified.svg', (92.172, 101.18, 28.539, 9.664), 2400, [(1, 255, 170, 170), (2, 202, 231, 196), (3, 255, 238, 170), (4, 255, 255, 255), (0, 224, 224, 224), (0, 175, 198, 233)]),
 'gsudan': ('Southern Sudan Civil War.svg', (23.188, 36.328, 12.714, 3.172), 3400, [(1, 255, 204, 204), (2, 204, 255, 204), (0, 240, 223, 153), (0, 179, 215, 223)] + DIS),
 'somali': ('Map of the Somali Civil War.svg', (40.453, 51.906, 12.422, -2.086), 3000, [(1, 253, 202, 202), (2, 178, 177, 172), (3, 238, 185, 238), (4, 224, 215, 116), (5, 121, 212, 123), (0, 224, 224, 224), (0, 200, 235, 255)]),
 'suriye': ('Syrian Civil War map.svg', (34.883, 42.711, 37.594, 32), 4200, None),
 'lubnan': ('2026 Lebanon War Map.svg', (34.911, 36.055, 33.614, 32.645), 3000, [(1, 'h', 340, 40, .3, 1), (2, 'h', 262, 320, .25, 1), (0, 'h', 60, 262, .1, 1)]),
 'kongo': ('Zone-de-controle-M23.svg', (26.473, 30.09, .744, -3.951), 2600, None),
 'sahel': ('MaliWar.svg', (-12.585, 4.773, 25.477, 9.683), 4200, [(1, 255, 170, 170), (2, 255, 255, 246), (3, 170, 255, 170), (4, 180, 178, 174), (5, 255, 238, 170), (0, 225, 225, 225)]),
 'gazze': ('October 2023 Gaza\u2212Israel conflict.svg', (34.1771, 34.8163, 31.6656, 31.1877), 2600, [(1, 'h', 350, 15, .15, .45), (2, 'h', 215, 245, .12, .45), (0, 'h', 40, 205, .1, 1)]),
}
def al(u, n=4):
    for i in range(n):
        try:
            time.sleep(.6)
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120) as r: return r.read()
        except Exception as e: err = e; time.sleep(4 * (i + 1))
    print('yok', u[:140], err); return None
def api(**k): b = al(API + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'formatversion': 2, **k})); return json.loads(b) if b else {}
def surum(f):
    o = []; m = {}
    for _ in range(12):
        j = api(titles='File:' + f, prop='imageinfo', iiprop='timestamp|url|size|comment|user', iiurlwidth=3840, iilimit=50, **m); q = j.get('query', {}).get('pages', [{}])[0].get('imageinfo', []); o += q
        c = j.get('continue')
        if not c or (q and q[-1]['timestamp'] < '2025-11'): break
        m = {'iistart': c['iistart']} if 'iistart' in c else c
    return [v for v in o if 'url' in v]
def ciz(b, en, svg=True):
    if not svg: im = Image.open(io.BytesIO(b)).convert('RGB'); return im.resize((en, round(im.height * en / im.width)))
    with tempfile.TemporaryDirectory() as d:
        def yap(veri, ek):
            open(d + '/a.svg', 'wb').write(veri)
            if os.path.exists(d + '/a.png'): os.remove(d + '/a.png')
            r = subprocess.run(['rsvg-convert', '-u', *ek, '-b', 'white', '-o', d + '/a.png', d + '/a.svg'], timeout=300, capture_output=True, text=True); return '' if r.returncode == 0 and os.path.exists(d + '/a.png') else r.stderr.strip()[-200:] or 'boş'
        h = yap(b, ['-w', str(en), '--keep-aspect-ratio'])
        if h:                                                   # ölçüsü bozuk SVG: kök etiketin boyutu yeniden yazılır
            t = b.decode('utf8', 'replace'); m = re.search(r'<svg\b[^>]*>', t, re.S); k = m.group(0); al1 = lambda n: re.search(r'\s' + n + r'\s*=\s*["\']([^"\']+)', k); vb = al1('viewBox'); sayi = lambda q: float(re.match(r'[\d.]+', q.group(1)).group(0)) if q else 0
            if vb: x, y, w, hh = [float(q) for q in re.split(r'[\s,]+', vb.group(1).strip())]
            else: x, y, w, hh = 0, 0, sayi(al1('width')), sayi(al1('height'))
            k2 = re.sub(r'\s(width|height|viewBox)\s*=\s*("[^"]*"|\'[^\']*\')', '', k); k2 = k2[:4] + f' viewBox="{x} {y} {w} {hh}" width="{en}" height="{round(en * hh / w)}"' + k2[4:]; h2 = yap((t[:m.start()] + k2 + t[m.end():]).encode(), [])
            if h2:
                H = round(en * hh / w); subprocess.run(['google-chrome', '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', f'--window-size={en},{H}', '--default-background-color=FFFFFFFF', f'--screenshot={d}/a.png', f'file://{d}/a.svg'], timeout=300, capture_output=True)
                if not os.path.exists(d + '/a.png'): raise ValueError(f'svg {h} | {h2}')
                im = Image.open(d + '/a.png').convert('RGB'); im.load(); return im.crop((0, 0, en, min(H, im.height)))
        return Image.open(d + '/a.png').convert('RGB')
def sinif(im, R):
    a = np.asarray(im).astype(np.int16); r, g, b = a[..., 0], a[..., 1], a[..., 2]; o = np.full(r.shape, 255, np.uint8)
    if any(c[1] == 'h' for c in R):
        mx, mn = a.max(2), a.min(2); s = mx - mn; f = np.where(s == 0, 1, s).astype(np.float32); h = np.where(mx == r, (g - b) / f, np.where(mx == g, 2 + (b - r) / f, 4 + (r - g) / f)) * 60 % 360; q = s / np.maximum(mx, 1)
        for c in R: k = (h >= c[2]) & (h < c[3]) if c[2] <= c[3] else (h >= c[2]) | (h < c[3]); o[k & (mx >= 60) & (q >= c[4]) & (q <= c[5]) & (o == 255)] = c[0]
    else:
        for c in R: o[(abs(r - c[1]) <= 7) & (abs(g - c[2]) <= 7) & (abs(b - c[3]) <= 7)] = c[0]
    return Image.fromarray(o)
out = sys.argv[1]
def savas(k):
    f, gor, en, R = M[k]; yol = f'{out}/{k}'; os.makedirs(yol, exist_ok=True); D = json.load(open(yol + '/liste.json')) if os.path.exists(yol + '/liste.json') else {'dosya': f, 'gor': gor, 'v': {}}
    if D.get('ham', 0) != (R is None): D = {'dosya': f, 'gor': gor, 'v': {}, 'ham': R is None}
    V = surum(f); V.sort(key=lambda v: v['timestamp']); eski = [v for v in V if v['timestamp'] < '2026-01-01'][-2:]; V = eski + [v for v in V if v['timestamp'] >= '2026-01-01']; print(k, 'sürüm', len(V), V[0]['timestamp'] if V else '', V[-1]['timestamp'] if V else '', flush=True); t0 = time.time(); hv = 0
    for i, v in enumerate(V):
        z = v['timestamp'].replace('-', '').replace(':', '')[:13]
        if z in D['v'] and os.path.exists(f'{yol}/{z}.png'): continue
        if time.time() - t0 > 1500: print('süre doldu', k, i, flush=True); break
        b = al(v['url'])
        if not b: continue
        try:
            try: im = ciz(b, en, v['url'].lower().split('?')[0].endswith('.svg'))
            except Exception as e:
                if not hv: hv = 1; print(k, 'küçük resme geçildi:', e, flush=True); open(yol + '/ham.svg', 'wb').write(b[:3000000])
                b = al(v['thumburl'], 2); im = Image.open(io.BytesIO(b)).convert('RGB') if b else None
                if im is None: continue
            if R: sinif(im, R).save(f'{yol}/{z}.png', optimize=True)
            else: im.quantize(48, dither=0).save(f'{yol}/{z}.png', optimize=True)
            if i in (0, len(V) - 1): im.resize((1400, round(im.height * 1400 / im.width))).save(f'{yol}/ornek{0 if i == 0 else 1}.jpg', quality=82)
            D['v'][z] = {'c': v.get('comment', '')[:240], 'u': v.get('user', ''), 'b': [im.width, im.height]}
        except Exception as e: print('okunamadı', k, z, repr(e)[:160], flush=True)
    json.dump(D, open(yol + '/liste.json', 'w'), ensure_ascii=False); print(k, 'bitti', len(D['v']), int(time.time() - t0), 's', flush=True)
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(5) as P: list(P.map(lambda k: savas(k), M))
A = {}
for lang, p in [('en', x) for x in ['M23 campaign (2022–present)', 'Kivu conflict', 'M23 offensive (2025)', 'Sudanese civil war (2023–present)', 'Fano insurgency', 'War in Amhara', 'Insurgency in Khyber Pakhtunkhwa', 'Insurgency in Balochistan', '2026 Afghanistan–Pakistan war', '2026 Iran war', '2026 Lebanon war', 'Gaza war', 'Israeli occupation of Southern Lebanon (2026)', 'Boko Haram insurgency', 'Jihadist insurgency in Burkina Faso', 'Jihadist insurgency in Niger', 'Colombian conflict', 'Insurgency in Cabo Delgado', 'Anglophone Crisis', 'Gang war in Haiti', 'Mexican drug war', 'Somali Civil War (2009–present)', 'South Sudanese Civil War', '2026 Yemen offensives', '2026 northeastern Syria offensive', 'Yellow Line (Gaza)', 'Myanmar civil war (2021–present)', 'Oromo conflict', 'Allied Democratic Forces insurgency', '2026 in the Sudanese civil war']] + [('fr', 'Guerre du Kivu'), ('fr', 'Offensive du M23 (2022-présent)'), ('fr', 'Rébellion du M23')]:
    b = al(f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'formatversion': 2, 'redirects': 1, 'generator': 'images', 'titles': p, 'gimlimit': 100, 'prop': 'imageinfo', 'iiprop': 'timestamp|size'}), 2); j = json.loads(b) if b else {}
    A[p] = sorted([[q['title'], q['imageinfo'][0]['timestamp'], q['imageinfo'][0]['width'], q['imageinfo'][0].get('height')] for q in j.get('query', {}).get('pages', []) if q.get('imageinfo') and q['title'].lower().rsplit('.', 1)[-1] in ('svg', 'png') and not q['title'].lower().split(':')[1].startswith(('flag', 'emblem', 'seal', 'coat', 'logo', 'symbol'))], key=lambda x: x[1], reverse=True)[:14]
for q in ['M23 map', 'Kivu map', 'North Kivu control', 'Fano map', 'Afghanistan Pakistan border clashes map', 'Boko Haram map', 'Iran strikes 2026 map']:
    j = api(generator='search', gsrsearch=q, gsrnamespace=6, gsrlimit=30, prop='imageinfo', iiprop='timestamp|size'); A['ara ' + q] = sorted([[p['title'], p['imageinfo'][0]['timestamp'], p['imageinfo'][0]['width'], 0] for p in j.get('query', {}).get('pages', []) if p.get('imageinfo')], key=lambda x: x[1], reverse=True)[:12]
json.dump(A, open(out + '/arama.json', 'w'), ensure_ascii=False, indent=0)
