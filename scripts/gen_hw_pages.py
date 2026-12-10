#!/usr/bin/env python3
"""GakMaps Donanım Gereksinimleri sayfaları üreticisi (v19).

Sayfalar: /donanim/, /donanim/bilgisayar/, /donanim/telefon/, /donanim/tablet/, /donanim/diger/
Dosyalar app/ içine düz adla yazılır (donanim__bilgisayar__index.html ...); build_grib.nest_flat_app_files iç içe klasöre taşır.
Metinler statik HTML'dir (arama motorları ve yapay zeka tarayıcıları okuyabilsin); araçlar assets/hw-*.js ile çalışır.
Çalıştırma:  python scripts/gen_hw_pages.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gen_help_pages import APP, BASE, DATE, e, ld, update_sitemap  # noqa: E402

TABS = [("Bilgisayar", "bilgisayar"), ("Telefon", "telefon"), ("Tablet", "tablet"), ("Diğerleri", "diger")]
IMPORTMAP = '<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>'
PC_NOTE = "Normal Mod'da Akıcılık İçin GTX 1650/RX 580 Üstü Ekran Kartı Önerilir."
PHONE_NOTE = ("Akıcı Çalışması için Min. 4 GB Ram ve 2020 Çıkışlı İşlemci Gereklidir, Daha Aşağısı Lite Modda Çalışır.")
BANDS = [
    ("%0-25", "Yetersiz", "Çalışırsın, ancak Akıcı Mod zorlanır. Bu donanımda Lite Mod iş görür; harita açılır ve temel katmanlar rahat izlenir."),
    ("%25-50", "Normal", "Akıcı Modda zaman zaman takılma yaşanabilir (özellikle yoğun katmanlarda ve uzaklaştırılmış haritada). Lite Mod rahat çalışır."),
    ("%50-75", "Akıcı", "Akıcı Mod rahat çalışır. Lite Mod hiç kasmaz; parçacık ve geçiş animasyonları sorunsuz oynar."),
    ("%75-100", "Full", "Akıcı Mod da Lite Mod da sorunsuz açılır. Tüm katmanlar ve animasyonlar en yüksek kalitede çalışır."),
]
MODES = ("GakMaps üç görüntü düzeyiyle anlatılır. Normal Mod varsayılan görünümdür. Akıcı Mod akan rüzgâr parçacıkları, yumuşak zaman geçişleri ve yüksek çözünürlüklü renk yüzeyiyle en zengin görüntüyü verir; "
         "ekran kartı ve bellek ister. Lite Mod aynı verileri daha az efektle gösterir; zayıf bilgisayar, eski telefon ve düşük bellekli cihazlar için uygundur.")


def head(title, desc, url, depth, extra_ld=""):
    r = "../" * depth
    return f"""<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta name="theme-color" content="#050a14">
<link rel="icon" href="{r}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="48x48" href="{r}favicon-48.png">
<link rel="icon" type="image/png" sizes="192x192" href="{r}favicon.png">
<link rel="apple-touch-icon" sizes="180x180" href="{r}apple-touch-icon.png">
<link rel="manifest" href="{r}site.webmanifest">
<meta property="og:type" content="website">
<meta property="og:site_name" content="GakMaps">
<meta property="og:locale" content="tr_TR">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}/assets/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{BASE}/assets/og.jpg">
<link rel="stylesheet" href="{r}assets/hw.css">
{extra_ld}
</head>
"""


def top(depth, on):
    r = "../" * depth
    nav = "".join(f'<a href="{r}donanim/{s}/"{" class=\"on\" aria-current=\"page\"" if s == on else ""}>{e(n)}</a>' for n, s in TABS)
    return f"""<body class="hw">
<header class="hw-top">
<a class="hw-back" href="{r}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>GakMaps'e Dön</a>
<a class="hw-ttl" href="{r}donanim/" style="text-decoration:none">Donanım Gereksinimleri</a>
<nav class="hw-nav" aria-label="Cihaz türleri">{nav}</nav>
</header>
<main class="hw-wrap">
"""


def foot(depth):
    r = "../" * depth
    links = "".join(f'<a href="{r}donanim/{s}/">{e(n)}</a>' for n, s in TABS)
    return f"""</main>
<footer class="hw-wrap"><div class="hw-foot">{links}<a href="{r}yardim/">Yardım</a><a href="{r}">GakMaps: Canlı Hava Haritası</a><span>Ownius - GakMaps © 2026</span></div></footer>
"""


def crumbs(items):
    return ld({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(items)]})


def faq_ld(faq):
    return ld({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]})


def faq_html(faq):
    return "<h2>Sık sorulanlar</h2>" + "".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faq)


def bands_html():
    rows = "".join(f"<tr><th>{e(a)}</th><td><b>{e(b)}</b>: {e(c)}</td></tr>" for a, b, c in BANDS)
    return f'<table><caption class="sr" style="text-align:left;color:#8e9bb2;padding:6px 0">Yüzde aralıkları</caption><tbody>{rows}</tbody></table>'


def scale_html():
    return ('<div class="hw-scale" aria-hidden="true"><span class="seg s1"></span><span class="seg s2"></span><span class="seg s3"></span><span class="seg s4"></span>'
            '<span class="lb" style="left:0">%0-25 Yetersiz</span><span class="lb" style="left:25%">%25-50 Normal</span><span class="lb" style="left:50%">%50-75 Akıcı</span><span class="lb" style="left:75%">%75-100 Full</span>'
            '<span class="ptr" id="hwPtr" style="left:0%"></span></div>')


# --------------------------------------------------------------------------- bilgisayar
PC_FAQ = [
    ("GakMaps için hangi ekran kartı yeter?", "Normal Mod'da akıcılık için GTX 1650 ya da RX 580 ve üstü bir ekran kartı önerilir. Daha düşük kartlarda ve işlemci içindeki entegre grafiklerde harita Lite Mod ile rahat çalışır."),
    ("Entegre ekran kartı ile GakMaps çalışır mı?", "Çalışır. Yeni nesil entegre grafikler (Iris Xe, Radeon 680M ve üstü) Normal Mod'da kabul edilebilir bir akıcılık verir; eski entegre grafiklerde Lite Mod seçilmelidir."),
    ("Yüzde nasıl hesaplanıyor?", "Ekran kartı performansı en büyük ağırlığı alır, ardından işlemci, bellek ve depolama gelir. Değerler yaklaşıktır; üreticilerin resmî ölçümü değildir. Aynı yüzdede iki farklı bilgisayar gerçek hayatta küçük farklar gösterebilir."),
    ("Parça uyumu neye göre denetleniyor?", "İşlemci ve anakart soketi, bellek türü (DDR3, DDR4, DDR5) ve modül sayısı, anakartın kasaya sığması, soğutucunun yüksekliği ve radyatör desteği, ekran kartı uzunluğu ve güç kaynağı gücü denetlenir."),
    ("Seçtiğim parçalar gerçek bir bilgisayar kurmak için yeterli mi?", "Hayır. Burası GakMaps'in ne kadar akıcı çalışacağını tahmin eder ve parçaların birbirine uyup uymadığını gösterir. Gerçek alışveriş öncesinde üreticinin uyumluluk listesine bak."),
]


def page_pc():
    url = f"{BASE}/donanim/bilgisayar/"
    title = "Bilgisayar Donanım Gereksinimleri: GakMaps İçin Ekran Kartı, İşlemci, RAM Seçimi"
    desc = "Ekran kartı, işlemci, anakart, soğutucu, kasa, RAM ve güç kaynağını tek tek seç; 3D bilgisayarı kur, uyumu gör, GakMaps'in sistemde ne kadar akıcı çalışacağını yüzdeyle öğren."
    tool = f"""<h1 class="hw-h1">Bilgisayar</h1>
<p class="hw-lead">Parçaları tek tek seç, bilgisayarın üç boyutlu olarak kurulduğunu izle. Uyumsuz parçalar işaretlenir; yeterli parçayı seçince GakMaps'in bu sistemde ne kadar akıcı çalışacağı yüzdeyle görünür.</p>
<section class="hw-tool" aria-label="Bilgisayar kurucu">
<div class="hw-left">
<div class="hw-view" id="hwView"><canvas id="hwCanvas" aria-label="Üç boyutlu bilgisayar modeli"></canvas><span class="hw-ld">3D yükleniyor…</span>
<div class="hw-fail" id="hwFail" hidden><b>3D görünüm yüklenemedi</b><span>Bağlantını ya da tarayıcının WebGL desteğini kontrol et. Parça seçimi, uyum denetimi ve yüzde yine çalışır.</span></div>
<div class="hw-bar"><button type="button" id="hwSpin" aria-pressed="true">Dön</button><button type="button" id="hwReset">Görünümü sıfırla</button><button type="button" id="hwSound" aria-pressed="true">Ses: Açık</button></div></div>
<div class="hw-quick"><b>Hızlı kur:</b><button type="button" data-quick="0">Giriş</button><button type="button" data-quick="1">Orta</button><button type="button" data-quick="2">Güçlü</button><button type="button" class="gh" id="hwClear">Temizle</button></div>
<p class="hw-hint">Sürükleyerek döndür, tekerlekle yakınlaş. Marka işaretleri gerçek logo değildir; her marka özgün bir simgeyle ve adıyla çizilir.</p>
</div>
<div class="hw-right">
<div class="hw-tabs" id="hwTabs" role="tablist"></div>
<div class="hw-filter"><input id="hwQ" type="search" placeholder="Ara (ör. RTX 3060, Ryzen, DDR4)" aria-label="Ürün ara"><select id="hwBrand" aria-label="Marka"></select></div>
<div class="hw-count" id="hwCount"></div>
<div class="hw-list" id="hwList"></div>
<ul class="hw-sum" id="hwSum"></ul>
<ul class="hw-checks" id="hwChecks"></ul>
{scale_html()}
<div class="hw-score" id="hwScore"></div>
<p class="hw-note">{e(PC_NOTE)}</p>
</div>
</section>
"""
    text = f"""<article class="hw-text">
<h2>GakMaps bilgisayarında nasıl çalışır?</h2>
<p>{e(MODES)}</p>
<p>{e(PC_NOTE)} Bu öneri Normal Mod içindir. Daha düşük bir ekran kartıyla da haritayı açabilir, katmanları değiştirebilir ve tahmini okuyabilirsin; yalnızca akan parçacıklar ve geçişler daha az akıcı olur.</p>
<h2>Yüzde aralıkları ne anlama gelir?</h2>
{bands_html()}
<h2>Önerilen bilgisayar parçaları</h2>
<table><thead><tr><th>Parça</th><th>Lite Mod için en az</th><th>Normal Mod için önerilen</th></tr></thead><tbody>
<tr><th>Ekran kartı</th><td>Entegre grafik (Intel UHD 630, Vega 8)</td><td>GTX 1650 / RX 580 ve üstü</td></tr>
<tr><th>İşlemci</th><td>Çift çekirdek, 2015 sonrası</td><td>Dört çekirdek ve üstü; Ryzen 5 3600 ya da Core i5-9400 sınıfı</td></tr>
<tr><th>Bellek (RAM)</th><td>4 GB</td><td>8 GB ve üstü; 16 GB rahat</td></tr>
<tr><th>Depolama</th><td>Herhangi bir SSD ya da HDD</td><td>SSD (hızlı açılış)</td></tr>
<tr><th>Tarayıcı</th><td>WebGL 2 destekli güncel Chrome, Edge, Firefox ya da Safari</td><td>Donanım hızlandırması açık güncel Chrome ya da Edge</td></tr>
</tbody></table>
<p>Tablodaki değerler GakMaps'in kendi deneyimine dayanan yaklaşık önerilerdir; resmî bir ölçüm ya da garanti değildir.</p>
<h2>Parça seçerken uyum denetimi</h2>
<ul>
<li>İşlemci ve anakart aynı sokete sahip olmalıdır (örneğin AM5, AM4, LGA1700).</li>
<li>Bellek türü anakartla aynı olmalıdır: DDR3, DDR4 ya da DDR5. Modül sayısı anakartın yuva sayısını aşmamalıdır.</li>
<li>Anakartın boyutu (ITX, mATX, ATX) kasaya sığmalıdır.</li>
<li>Hava soğutucunun yüksekliği kasanın sınırını, sıvı soğutucunun radyatörü kasanın radyatör desteğini aşmamalıdır.</li>
<li>Ekran kartı uzunluğu kasanın sınırına sığmalıdır; güç kaynağı gücü işlemci ve ekran kartına yetmelidir.</li>
</ul>
<h2>Kapsanan markalar</h2>
<p>Ekran kartı: NVIDIA, AMD, Intel. İşlemci: Intel, AMD. Anakart: ASUS, MSI, Gigabyte, ASRock, Biostar. Bellek: Corsair, Kingston, G.Skill, Crucial, Patriot, TeamGroup, ADATA, Samsung, Hynix, Kingmax. Soğutucu: Cooler Master, DeepCool, Noctua, be quiet!, Arctic, Corsair, NZXT, Thermalright ve diğerleri. Kasa: NZXT, Corsair, Lian Li, Fractal Design, Cooler Master, Phanteks, DeepCool, Thermaltake ve diğerleri. Marka adları yalnızca ürünü tanımlamak içindir; GakMaps bu firmalarla bağlantılı değildir.</p>
{faq_html(PC_FAQ)}
<p><a href="../telefon/">Telefon</a> · <a href="../tablet/">Tablet</a> · <a href="../diger/">Diğer cihazlar</a> · <a href="../../yardim/">Yardım</a></p>
</article>
<script>window.HW_PAGE="pc"</script>
<script src="../../assets/hw-data.js"></script>
<script src="../../assets/hw-ui.js" defer></script>
</body>
</html>
"""
    ldx = crumbs([("GakMaps", BASE + "/"), ("Donanım Gereksinimleri", BASE + "/donanim/"), ("Bilgisayar", url)]) + faq_ld(PC_FAQ) + IMPORTMAP
    return head(title, desc, url, 2, ldx) + top(2, "bilgisayar") + tool + text, url, title, desc


# --------------------------------------------------------------------------- telefon
PHONE_TEXT = ("Akıcı Çalışması için Min. 4 GB RAM ve 2020 Çıkışlı İşlemci Gereklidir. Daha aşağısı Lite Modda Çalışır: harita açılır, katmanlar ve zaman çubuğu kullanılır, "
              "yalnızca akan parçacıklar ve yumuşak geçişler kısıtlanır. İşlemci yılı, telefonun satışa çıktığı yıl değil işlemcinin (yonga setinin) piyasaya çıktığı yıldır.")
PHONE_FAQ = [
    ("GakMaps telefonda çalışır mı?", "Evet. Telefon tarayıcısında açılır, uygulama kurmak gerekmez. Akıcı Mod için en az 4 GB RAM ve 2020 ve sonrası çıkışlı işlemci gerekir; daha eski telefonlar Lite Modda çalışır."),
    ("2 GB RAM'li telefonda açılır mı?", "Açılır, ancak Lite Mod gerekir. Arka planda çok uygulama açıksa tarayıcı sekmeyi yeniden yükleyebilir; sekmeleri kapatmak yardımcı olur."),
    ("İşlemcimin çıkış yılını nereden öğrenirim?", "Telefonun teknik özelliklerinde işlemci ya da yonga seti adı yazar (örneğin Snapdragon 665, Exynos 9611, Kirin 710). Bu adı aratınca çıkış yılı görünür. Listede modelin çoğu için yıl hazırdır."),
    ("Listede telefonum yoksa ne yapmalıyım?", "Aşağıdaki RAM ve işlemci yılı alanlarını elle doldur; aynı denetim yapılır."),
]


def page_phone():
    url = f"{BASE}/donanim/telefon/"
    title = "Telefon Donanım Gereksinimleri: GakMaps Hangi Telefonlarda Akıcı Çalışır?"
    desc = "Telefon modelini seç, GakMaps'in telefonunda Akıcı ya da Lite Modda çalışıp çalışmadığını öğren. Akıcı çalışma için en az 4 GB RAM ve 2020 çıkışlı işlemci gerekir."
    tool = f"""<h1 class="hw-h1">Telefon</h1>
<p class="hw-lead">Telefon modelini seç; üç boyutlu telefon ekrana gelsin ve GakMaps'in o cihazda hangi modda çalışacağını gör.</p>
<section class="hw-tool" aria-label="Telefon seçici">
<div class="hw-left">
<div class="hw-view" id="hwView"><canvas id="hwCanvas" aria-label="Üç boyutlu telefon modeli"></canvas><span class="hw-ld">3D yükleniyor…</span>
<div class="hw-fail" id="hwFail" hidden><b>3D görünüm yüklenemedi</b><span>Bağlantını ya da tarayıcının WebGL desteğini kontrol et. Model seçimi yine çalışır.</span></div>
<div class="hw-bar"><button type="button" id="hwSpin" aria-pressed="true">Dön</button><button type="button" id="hwFlip">Arka yüz</button></div></div>
<p class="hw-hint">Sürükleyerek döndür, tekerlekle yakınlaş. Çizim temsilidir; gerçek cihazın birebir kopyası değildir.</p>
</div>
<div class="hw-right">
<div class="hw-filter"><input id="hwQ" type="search" placeholder="Model ara (ör. Galaxy A54, Redmi)" aria-label="Model ara"><select id="hwBrand" aria-label="Marka"></select></div>
<div class="hw-count" id="hwCount"></div>
<div class="hw-list" id="hwList"></div>
<div class="hw-form"><label>RAM (GB)<input id="hwRam" type="number" min="1" max="24" step="1" placeholder="4"></label><label>İşlemci çıkış yılı<input id="hwYear" type="number" min="2010" max="2026" step="1" placeholder="2020"></label>
<div class="wide"><button type="button" class="hw-btn" id="hwManual">Elle denetle</button></div></div>
<div class="hw-verdict" id="hwVerdict"><h3>Model seç</h3><p>Listeden bir model seç ya da RAM ve işlemci yılını elle gir.</p></div>
<p class="hw-note">{e(PHONE_TEXT)}</p>
</div>
</section>
"""
    text = f"""<article class="hw-text">
<h2>GakMaps telefonda nasıl çalışır?</h2>
<p>{e(MODES)}</p>
<p>{e(PHONE_NOTE)}</p>
<h2>Telefon gereksinimleri</h2>
<table><thead><tr><th></th><th>Lite Mod</th><th>Akıcı Mod</th></tr></thead><tbody>
<tr><th>RAM</th><td>2 GB ve üstü</td><td>En az 4 GB</td></tr>
<tr><th>İşlemci</th><td>2017 ve sonrası çıkışlı</td><td>2020 ve sonrası çıkışlı</td></tr>
<tr><th>Tarayıcı</th><td>WebGL 2 destekli güncel Chrome, Samsung Internet ya da Safari</td><td>Donanım hızlandırması açık güncel Chrome ya da Safari</td></tr>
<tr><th>Sistem</th><td>Android 8 ve üstü, iOS 14 ve üstü</td><td>Android 10 ve üstü, iOS 15 ve üstü</td></tr>
</tbody></table>
<p>Değerler GakMaps'in yaklaşık önerileridir; üretici garantisi ya da ölçüm sonucu değildir.</p>
{faq_html(PHONE_FAQ)}
<p><a href="../bilgisayar/">Bilgisayar</a> · <a href="../tablet/">Tablet</a> · <a href="../diger/">Diğer cihazlar</a> · <a href="../../yardim/">Yardım</a></p>
</article>
<script>window.HW_PAGE="phone"</script>
<script src="../../assets/hw-data.js"></script>
<script src="../../assets/hw-phone.js" defer></script>
</body>
</html>
"""
    ldx = crumbs([("GakMaps", BASE + "/"), ("Donanım Gereksinimleri", BASE + "/donanim/"), ("Telefon", url)]) + faq_ld(PHONE_FAQ) + IMPORTMAP
    return head(title, desc, url, 2, ldx) + top(2, "telefon") + tool + text, url, title, desc


# --------------------------------------------------------------------------- tablet
TABLET_FAQ = [
    ("GakMaps tablette çalışır mı?", "Evet. Tablet tarayıcısında açılır. Akıcı Mod için 4 GB RAM ve 2020 ve sonrası çıkışlı işlemci önerilir; daha eski tabletlerde Lite Mod kullanılır."),
    ("iPad'de GakMaps çalışır mı?", "Çalışır. A12 Bionic (2018) ve sonrası yonga taşıyan iPad'ler Akıcı Modda rahattır; daha eski modeller Lite Mod ile açılır."),
    ("Kaç inç ekran gerekir?", "Zorunlu bir ekran boyutu yoktur. 8 inç ve üstü ekranlarda katman düğmeleri ve zaman çubuğu daha rahat kullanılır."),
    ("Tabletim eski, ne yapmalıyım?", "Tarayıcını güncelle, diğer sekmeleri kapat ve haritada Lite Mod'u seç. Hâlâ takılıyorsa rüzgâr animasyonunu Ayarlar bölümünden kapat."),
]


def page_tablet():
    url = f"{BASE}/donanim/tablet/"
    title = "Tablet Donanım Gereksinimleri: GakMaps İçin RAM, İşlemci ve Tarayıcı"
    desc = "GakMaps'in tablette Akıcı ve Lite Modda çalışması için gereken RAM, işlemci, tarayıcı ve sistem sürümü. Samsung Galaxy Tab, iPad, Lenovo, Xiaomi ve Huawei tablet örnekleri."
    body = f"""<h1 class="hw-h1">Tablet</h1>
<p class="hw-lead">GakMaps tablette tarayıcıdan açılır. Aşağıda tabletin Akıcı ya da Lite Modda çalışması için gereken donanım yazılıdır.</p>
<article class="hw-text" style="margin-top:8px">
<h2>Tablet için gerekli donanım</h2>
<table><thead><tr><th></th><th>Lite Mod</th><th>Akıcı Mod</th></tr></thead><tbody>
<tr><th>RAM</th><td>2 GB ve üstü</td><td>En az 4 GB (6 GB ve üstü rahat)</td></tr>
<tr><th>İşlemci</th><td>2017 ve sonrası çıkışlı</td><td>2020 ve sonrası çıkışlı; örnek: Snapdragon 662 ve üstü, Exynos 1280 ve üstü, MediaTek Helio G80 ve üstü, Apple A12 ve üstü</td></tr>
<tr><th>Ekran kartı (GPU)</th><td>WebGL 2 destekli herhangi bir mobil GPU</td><td>Adreno 610, Mali-G52 ya da Apple A12 GPU ve üstü</td></tr>
<tr><th>Sistem</th><td>Android 8, iPadOS 14</td><td>Android 10 ve üstü, iPadOS 15 ve üstü</td></tr>
<tr><th>Tarayıcı</th><td>Güncel Chrome, Samsung Internet ya da Safari</td><td>Donanım hızlandırması açık güncel Chrome ya da Safari</td></tr>
<tr><th>Ekran</th><td>Boyut sınırı yok</td><td>8 inç ve üstü önerilir</td></tr>
<tr><th>Boş depolama</th><td>500 MB</td><td>1 GB (önbellek için)</td></tr>
</tbody></table>
<p>{e(PHONE_NOTE)} Aynı koşul tabletler için de geçerlidir.</p>
<h2>Örnek tabletler</h2>
<h3>Akıcı Modda rahat çalışanlar (yaklaşık)</h3>
<ul>
<li>Samsung Galaxy Tab S6 Lite, Tab S7, Tab S8, Tab S9 ve Tab A8 ile sonrası.</li>
<li>Apple iPad (8. nesil ve sonrası), iPad Air 3 ve sonrası, iPad mini 5 ve sonrası, iPad Pro modelleri.</li>
<li>Lenovo Tab M10 (3. nesil) ve P11 serisi.</li>
<li>Xiaomi Pad 5 ve sonrası, Redmi Pad.</li>
<li>Huawei MatePad serisinin 2021 ve sonrası modelleri.</li>
</ul>
<h3>Lite Modda çalışanlar (yaklaşık)</h3>
<ul>
<li>Samsung Galaxy Tab A (2016 ve 2017), Tab A7 Lite.</li>
<li>Apple iPad (5. ve 6. nesil), iPad Air 2, iPad mini 4.</li>
<li>Lenovo Tab M7, Tab E8 ve benzeri 2 GB RAM'li giriş tabletleri.</li>
</ul>
<p>Listeler yaklaşık bilgidir; aynı model adıyla farklı RAM seçenekleri satılabilir. Kesin karar için tabletinin RAM'ini ve işlemci adını yukarıdaki tabloyla karşılaştır.</p>
<h2>Tablet performansını artırma</h2>
<ul>
<li>Tarayıcıyı güncel tut ve diğer sekmeleri kapat.</li>
<li>Ayarlar bölümünden rüzgâr animasyonunu ve dalga çizgilerini kapat.</li>
<li>Haritayı çok uzaklaştırmadan kullan; ülke ölçeğinde yakınlaşma hem daha net hem daha hafiftir.</li>
<li>Pil tasarruf modunu kapat; bazı tabletlerde bu mod grafik hızını düşürür.</li>
</ul>
{faq_html(TABLET_FAQ)}
<p><a href="../bilgisayar/">Bilgisayar</a> · <a href="../telefon/">Telefon</a> · <a href="../diger/">Diğer cihazlar</a> · <a href="../../yardim/">Yardım</a></p>
</article>
</body>
</html>
"""
    ldx = crumbs([("GakMaps", BASE + "/"), ("Donanım Gereksinimleri", BASE + "/donanim/"), ("Tablet", url)]) + faq_ld(TABLET_FAQ)
    return head(title, desc, url, 2, ldx) + top(2, "tablet") + body, url, title, desc


# --------------------------------------------------------------------------- diğerleri
OTHER_FAQ = [
    ("GakMaps akıllı televizyonda çalışır mı?", "Chromium tabanlı tarayıcısı olan televizyonlarda (Android TV, Google TV) Lite Mod ile açılır. LG webOS ve Samsung Tizen tarayıcıları sınırlıdır; bu durumda telefondan ekran yansıtma ya da Chromecast, Fire TV Stick, Apple TV gibi bir cihaz daha sağlıklıdır."),
    ("Akıllı saatte harita açılır mı?", "Saat tarayıcıları tam WebGL haritasını taşımaz. Saat için GakMaps önerilmez; haritayı telefonda aç, saatte yalnızca bildirimleri kullan."),
    ("Süper bilgisayarda GakMaps nasıl kullanılır?", "Harita tarayıcıda çalışır; süper bilgisayarın kendisinde değil, ona bağlandığın istemci bilgisayarda çalışır. Veri işleme hattını (GRIB dosyalarını işleyen betikler) küme üzerinde koşturmak istiyorsan çekirdek sayısı işi hızlandırır."),
    ("Cihazım listede yok, nasıl öğrenirim?", "Sayfadaki Diğerleri (Belirt) alanına cihaz adını, RAM'ini ve işlemci yılını gir; ya da Bu cihazı denetle düğmesiyle tarayıcıdan okunabilen bilgileri gör."),
    ('Akıcı Mod ile Lite Mod arasındaki fark nedir?', 'Akıcı Mod, tüm katmanları, parçacık animasyonlarını ve geçişleri tam kalitede çizer; bunun için WebGL 2 desteği ve yeterli ekran kartı gücü gerekir. Lite Mod ise aynı verileri daha hafif çizer: animasyonlar azalır, ağır katmanlar sadeleşir. Zayıf ya da eski cihazda Lite Mod haritayı akıcı tutar; veriler ve tahminler iki modda da aynıdır.'),
    ('Cihazımın WebGL 2 desteği olup olmadığını nasıl anlarım?', 'Bu sayfadaki Bu cihazı denetle düğmesi tarayıcının bildirdiği WebGL 2 durumunu, ekran kartı adını ve çekirdek sayısını gösterir. Tarayıcı bu bilgileri vermiyorsa ya da WebGL 2 yoksa harita Lite Mod ile açılır. Tarayıcını güncellemek ve donanım hızlandırmayı açmak çoğu zaman sorunu çözer.'),
    ('Yüzde nasıl hesaplanıyor?', "Ekran kartı gücü en büyük payı alır, ardından işlemci, bellek ve depolama gelir. Her parçanın değeri; yaklaşık, göreli bir performans puanından hesaplanır (ekran kartında GTX 1650, işlemcide Ryzen 5 5600 referans alınır). Sonuç üreticilerin resmî ölçümü değildir; GakMaps'in sistemde yaklaşık olarak ne kadar rahat çalışacağını gösteren bir tahmindir."),
    ('Hazır oyun bilgisayarım ya da oyun dizüstüm listede yoksa ne yapmalıyım?', 'Hazır Oyun Bilgisayarı ve Dizüstü bölümünde markanı seç, modeline en yakın yapılandırmayı bul. Yoksa Laptop seçicisinde işlemci, ekran kartı, RAM ve depolama sınıfını seçerek yüzdeyi görebilirsin. Masaüstü bilgisayarlarda Bilgisayar sayfasında parçalarını tek tek seçmek en doğru sonucu verir.'),
    ('Laptopum yalnızca entegre ekran kartı kullanıyorsa GakMaps çalışır mı?', 'Çalışır. Iris Xe, Radeon 680M ve 780M gibi yeni entegre grafikler Akıcı Mod için yeterlidir; çok eski entegre grafiklerde (UHD 620, HD 4000 gibi) Lite Mod daha rahat olur. Dizüstüde güç adaptörünün takılı olması ve yüksek performans planının seçili olması farkı belirgin biçimde artırır.'),
    ('GakMaps oyun konsolunda (PlayStation, Xbox, Steam Deck) çalışır mı?', "Steam Deck'te masaüstü modunda tarayıcıyla rahatça açılır. PlayStation ve Xbox'ta tarayıcılar sınırlıdır; haritayı telefondan ya da bilgisayardan açıp ekran yansıtmak daha sağlıklıdır. Hazır sistem listesinde konsolların yaklaşık değerleri de vardır."),
    ('Tablette ve e-kitap okuyucuda GakMaps nasıl çalışır?', "Güncel Android tabletler ve iPad'ler telefonla aynı ölçütü kullanır: en az 4 GB RAM ve 2020 sonrası çıkışlı işlemci Akıcı Mod için yeterlidir. E-kitap okuyucuların ekranı yavaş yenilendiği ve tarayıcıları kısıtlı olduğu için harita animasyonları için önerilmez; Tablet sayfasındaki listeye bak."),
    ("Araç ekranında ya da Android Auto'da GakMaps açılır mı?", 'Araç içi ekranların çoğunda tarayıcı bulunmaz ve güvenlik nedeniyle sürüş sırasında kısıtlanır. Android tabanlı bazı araç ekranlarında Chromium tarayıcı varsa Lite Mod açılabilir. Sürüş sırasında haritayı telefondan yolcuya baktırmak daha güvenlidir.'),
    ('Eski telefonumda harita kasıyorsa ne yapabilirim?', "Önce Lite Mod'u kullan, ardından arka planda açık uygulamaları kapat ve tarayıcıyı güncelle. Yoğun katmanları (rüzgâr parçacıkları, dalga) kapatmak ve haritayı daha az uzaklaştırmak yükü azaltır. Telefonun depolaması doluysa ve cihaz ısınıyorsa performans ayrıca düşer."),
    ('Hangi tarayıcıyı kullanmalıyım?', "Güncel Chrome, Edge, Safari ve Firefox sürümleri WebGL 2'yi destekler. Android'de Chrome, iPhone ve iPad'de Safari en tutarlı sonucu verir. Çok eski sürümlerde ve gömülü tarayıcılarda (bazı uygulamaların içindeki web görünümü) harita Lite Moda düşebilir."),
    ('Bu cihazı denetle düğmesi verilerimi bir yere gönderir mi?', "Hayır. Düğme yalnızca tarayıcının zaten bildirdiği WebGL ve çekirdek sayısı gibi bilgileri okuyup sonucu sayfada gösterir; bu bilgiler sunucuya gönderilmez. Tarayıcılar bellek miktarını en çok 8 GB olarak bildirir, bu yüzden daha fazla RAM'in varsa değeri elle yazabilirsin."),
    ('Listedeki değerler kesin mi, yanlış gördüğümü nasıl bildiririm?', 'Değerler yaklaşıktır: RAM ve işlemci yılı modelin taban sürümüne göre verilmiştir ve aynı model farklı yapılandırmalarla satılabilir. Bir değeri farklı biliyorsan Cihazım listede yok bölümündeki elle giriş alanıyla kendi değerlerini yazıp sonucu alabilirsin.'),
]


def page_other():
    url = f"{BASE}/donanim/diger/"
    title = "Diğer Cihazlar: Televizyon, Akıllı Saat, Laptop, Süper Bilgisayar ve Diğerleri | GakMaps Donanım"
    desc = "GakMaps'in televizyon, akıllı saat, süper bilgisayar, laptop ve diğer cihazlarda çalışma koşulları. Laptopunu seç, yüzdeyi gör; cihazını belirt ve denetle."
    body = f"""<h1 class="hw-h1">Diğerleri</h1>
<p class="hw-lead">Televizyon, akıllı saat, süper bilgisayar, laptop ve listede olmayan cihazlar için gereksinimler.</p>
<nav class="hw-nav" style="margin:0 0 6px" aria-label="Cihaz seç"><a href="#televizyon">Televizyon</a><a href="#akilli-saat">Akıllı Saat</a><a href="#super-bilgisayar">Süper Bilgisayar</a><a href="#laptop">Laptop</a><a href="#hazir-sistem">Hazır Oyun Bilgisayarı</a><a href="#belirt">Diğerleri (Belirt)</a></nav>
<article class="hw-text" style="margin-top:8px">
<h2 id="televizyon">Televizyon</h2>
<p>Akıllı televizyonlarda GakMaps tarayıcıdan açılır. Chromium tabanlı tarayıcısı olan Android TV ve Google TV cihazlarında en az 2 GB RAM ve WebGL 2 desteğiyle Lite Mod çalışır; 3 GB ve üstü RAM'li, 2020 sonrası modellerde Normal Mod açılabilir. Televizyonlar uzaktan kumanda ile gezinmeyi zorlaştırdığından haritayı kullanmak için fare ya da telefon yansıtma önerilir.</p>
<ul>
<li>Android TV / Google TV: Lite Mod, yeni modellerde Normal Mod.</li>
<li>LG webOS ve Samsung Tizen: tarayıcı sınırlı olabilir; ekran yansıtma ya da harici medya oynatıcı önerilir.</li>
<li>Chromecast with Google TV, Fire TV Stick 4K, Apple TV 4K: telefon ya da bilgisayar ekranını yansıtarak tam kalite izlenir.</li>
</ul>
<h2 id="akilli-saat">Akıllı Saat</h2>
<p>Akıllı saat tarayıcıları tam WebGL haritası için yeterli değildir ve ekran çok küçüktür. GakMaps akıllı saatte kullanılmak üzere tasarlanmamıştır. Haritayı telefonda aç; yağış yaklaşırken bildirim almak için telefondaki bildirimleri saatine yansıtabilirsin.</p>
<h2 id="super-bilgisayar">Süper Bilgisayar</h2>
<p>Harita tarayıcıda çalışır; bu yüzden gereksinim süper bilgisayarın değil, ona bağlandığın istemcinin donanımıdır (Bilgisayar sayfasına bak). Hava verisini kendin işlemek istersen (GRIB dosyalarından kendi katmanını üretmek gibi), işlem tek çekirdek yerine çok çekirdekte hızlanır; yüzlerce MB'lık model dosyaları için hızlı disk ve en az 16 GB bellek rahat bir başlangıçtır. Bu değer yaklaşık bir öneridir.</p>
<h2 id="laptop">Laptop</h2>
<p>Laptoplarda ekran kartı ve işlemci kartı çoğu zaman ayrı seçilemez; aşağıdan laptopundaki işlemciyi, ekran kartını ve belleği seç, yüzdeyi gör. Dizüstülerde güç adaptörü takılı ve yüksek performans planı seçili değilse performans düşer.</p>
<div class="hw-tool" style="grid-template-columns:1fr" aria-label="Laptop seçici"><div class="hw-right">
<div class="hw-form"><label>İşlemci<select id="lpCpu"></select></label><label>Ekran kartı<select id="lpGpu"></select></label><label>RAM<select id="lpRam"></select></label><label>Depolama<select id="lpSt"></select></label></div>
{scale_html()}
<div class="hw-score" id="lpScore"></div>
<p class="hw-note">{e(PC_NOTE)}</p></div></div>
<h2 id="hazir-sistem">Hazır Oyun Bilgisayarı ve Dizüstü</h2>
<p>Parça parça kurmadığın, hazır alınan oyun bilgisayarları, oyun dizüstüleri, mini bilgisayarlar, el konsolları ve konsollar için markayı ve modeli seç; GakMaps'in o cihazda ne kadar akıcı çalışacağını yüzdeyle gör. Değerler sınıf bazlı ve yaklaşıktır; aynı modelin farklı donanım sürümleri olabilir.</p>
<div class="hw-tool" style="grid-template-columns:1fr" aria-label="Hazır sistem seçici"><div class="hw-right">
<div class="hw-form"><label>Marka<select id="pbBrand"></select></label><label>Model<select id="pbModel"></select></label></div>
<div class="hw-scale" aria-hidden="true"><span class="seg s1"></span><span class="seg s2"></span><span class="seg s3"></span><span class="seg s4"></span><span class="lb" style="left:0">%0-25 Yetersiz</span><span class="lb" style="left:25%">%25-50 Normal</span><span class="lb" style="left:50%">%50-75 Akıcı</span><span class="lb" style="left:75%">%75-100 Full</span><span class="ptr" id="pbPtr" style="left:0%"></span></div>
<div class="hw-score" id="pbScore"></div>
<p class="hw-note" id="pbNote">Modelin farklı işlemci ve ekran kartı sürümleri varsa, parantez içindeki yapılandırmayı seç. Modelin listede yoksa yukarıdaki Laptop seçicisini ya da aşağıdaki Diğerleri (Belirt) bölümünü kullan.</p></div></div>
<h2 id="belirt">Diğerleri (Belirt)</h2>
<p>Listede olmayan bir cihazın adını, RAM'ini ve işlemci çıkış yılını yaz. Ya da bu cihazın tarayıcısından okunabilen bilgilere göre denetim yap.</p>
<div class="hw-tool" style="grid-template-columns:1fr" aria-label="Diğer cihaz"><div class="hw-right">
<div class="hw-form"><label class="wide">Cihaz adı<input id="otName" type="text" maxlength="60" placeholder="ör. Mini PC, e-kitap okuyucu, araç ekranı"></label>
<label>RAM (GB)<input id="otRam" type="number" min="0.5" max="256" step="0.5" placeholder="4"></label><label>İşlemci çıkış yılı<input id="otYear" type="number" min="2005" max="2026" step="1" placeholder="2020"></label>
<label class="wide"><span><input id="otGl" type="checkbox" checked> Tarayıcı WebGL 2 destekliyor</span></label>
<div class="wide" style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="hw-btn" id="otGo">Denetle</button><button type="button" class="hw-btn" id="otMe" style="background:#16233a">Bu cihazı denetle</button></div></div>
<div class="hw-verdict" id="otVerdict"><h3>Sonuç burada görünür</h3><p>Bilgileri gir ve Denetle'ye bas.</p></div></div></div>
{faq_html(OTHER_FAQ)}
<p><a href="../bilgisayar/">Bilgisayar</a> · <a href="../telefon/">Telefon</a> · <a href="../tablet/">Tablet</a> · <a href="../../yardim/">Yardım</a></p>
</article>
<script>window.HW_PAGE="other"</script>
<script src="../../assets/hw-data.js"></script>
<script src="../../assets/hw-other.js" defer></script>
</body>
</html>
"""
    ldx = crumbs([("GakMaps", BASE + "/"), ("Donanım Gereksinimleri", BASE + "/donanim/"), ("Diğerleri", url)]) + faq_ld(OTHER_FAQ)
    return head(title, desc, url, 2, ldx) + top(2, "diger") + body, url, title, desc


# --------------------------------------------------------------------------- dizin
def page_index():
    url = f"{BASE}/donanim/"
    title = "GakMaps Donanım Gereksinimleri: Bilgisayar, Telefon, Tablet ve Diğer Cihazlar"
    desc = "GakMaps hava haritasının bilgisayar, telefon, tablet, televizyon, laptop ve diğer cihazlarda ne kadar akıcı çalışacağını öğren. Parçaları seç, 3D bilgisayarı kur, yüzdeyi gör."
    cards = [("Bilgisayar", "bilgisayar", "Ekran kartı, işlemci, anakart, soğutucu, kasa ve RAM'i seç; 3D bilgisayarı kur, uyumu ve akıcılık yüzdesini gör."),
             ("Telefon", "telefon", "Modelini seç, üç boyutlu telefonu gör ve GakMaps'in Akıcı ya da Lite Modda çalışıp çalışmayacağını öğren."),
             ("Tablet", "tablet", "Tablet için gerekli RAM, işlemci, sistem ve tarayıcı koşulları ve örnek modeller."),
             ("Diğerleri", "diger", "Televizyon, akıllı saat, süper bilgisayar, laptop ve cihazını kendin belirt.")]
    cs = "".join(f'<a class="hw-card" href="{s}/"><h3>{e(n)}</h3><p>{e(d)}</p></a>' for n, s, d in cards)
    body = f"""<h1 class="hw-h1">Donanım Gereksinimleri</h1>
<p class="hw-lead">GakMaps'in cihazında ne kadar akıcı çalışacağını öğren.</p>
<div class="hw-cards">{cs}</div>
<article class="hw-text">
<h2>Akıcı, Normal ve Lite Mod</h2>
<p>{e(MODES)}</p>
<h2>Yüzde aralıkları</h2>
{bands_html()}
<p>{e(PC_NOTE)}</p>
<p>{e(PHONE_NOTE)}</p>
<p>Bütün değerler yaklaşık önerilerdir; üretici garantisi ya da resmî ölçüm değildir.</p>
</article>
</body>
</html>
"""
    return head(title, desc, url, 1, crumbs([("GakMaps", BASE + "/"), ("Donanım Gereksinimleri", url)])) + top(1, "") + body, url, title, desc


def main():
    pages = {"donanim__index.html": page_index, "donanim__bilgisayar__index.html": page_pc, "donanim__telefon__index.html": page_phone,
             "donanim__tablet__index.html": page_tablet, "donanim__diger__index.html": page_other}
    urls = []
    for fn, f in pages.items():
        html_, url, *_ = f()
        html_ = html_.replace("</body>", foot(1 if fn == "donanim__index.html" else 2) + "</body>")
        (APP / fn).write_text(html_, encoding="utf-8")
        urls.append((url, "0.7" if fn != "donanim__index.html" else "0.8"))
    update_sitemap(urls)
    print(len(pages), "donanım sayfası yazıldı")


if __name__ == "__main__":
    main()
