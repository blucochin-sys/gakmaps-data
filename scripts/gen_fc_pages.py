#!/usr/bin/env python3
"""GakMaps 15/30 günlük hava durumu, gelecek sene ortalamaları ve İklim Nedir? sayfaları üreticisi (v19).

Sayfalar: /15-gunluk-hava-durumu/, /30-gunluk-hava-durumu/, /gelecek-sene-ortalamalari/, /iklim-nedir/
Düz adla app/ içine yazılır; build_grib.nest_flat_app_files iç içe klasöre taşır. Statik metin arama motorları ve yapay zeka tarayıcıları içindir;
araç assets/fc.js ile çalışır.   Çalıştırma:  python scripts/gen_fc_pages.py
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gen_help_pages import APP, BASE, DATE, e, ld, update_sitemap  # noqa: E402

IMPORTMAP = '<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"}}</script>'
PAGES = [("15 Günlük", "15-gunluk-hava-durumu"), ("30 Günlük", "30-gunluk-hava-durumu"), ("Gelecek Sene", "gelecek-sene-ortalamalari"), ("İklim Nedir?", "iklim-nedir")]
ICON_NAMES = ["Güneşli", "Parçalı Bulutlu", "Çok Bulutlu", "Bulutlu", "Kara Bulutlu", "Yağmur", "Sağanak Yağmur", "Gök Gürültülü Fırtına", "Dolu", "Rüzgarlı",
              "Çok Rüzgarlı", "Hortum", "Kasırga", "Karla Karışık Yağmur", "Sulu Kar", "Kar", "Donan Yağmur", "Yağış ve Ayaz", "Buz Taneleri", "Dolu (iri)"]
ICON_RULE = {
    "Güneşli": "Bulut örtüsü yüzde 15'in altında, yağış yok.",
    "Parçalı Bulutlu": "Bulut örtüsü yüzde 15-40 arası.",
    "Çok Bulutlu": "Bulut örtüsü yüzde 40-65 arası.",
    "Bulutlu": "Bulut örtüsü yüzde 65-85 arası.",
    "Kara Bulutlu": "Bulut örtüsü yüzde 85'in üzerinde, gün boyu kapalı.",
    "Yağmur": "Günlük yağış 0,8 mm ve üzeri, kar payı düşük.",
    "Sağanak Yağmur": "Günlük yağış 15 mm ve üzeri.",
    "Gök Gürültülü Fırtına": "Sıcak gün (en az 16 derece), yağış 10 mm ve üzeri, hamle 55 km/sa ve üzeri. Model şimşek vermediği için bu bir kestirimdir, 'olası' diye okunmalıdır.",
    "Dolu": "Modelde dolu alanı olmadığı için bu simge otomatik atanmaz.",
    "Rüzgarlı": "Yağışsız günde hamle 60 km/sa ve üzeri.",
    "Çok Rüzgarlı": "Yağışsız günde hamle 90 km/sa ve üzeri.",
    "Hortum": "Model hortumu çözemediği için otomatik atanmaz.",
    "Kasırga": "Günlük tahminde otomatik atanmaz; gerçek tropikal kasırgalar için GakMaps'teki Kasırga Takipçisi'ne bak.",
    "Karla Karışık Yağmur": "Yağışın yüzde 15-50'si kar, gün sıcaklığı 1 dereceyi aşıyor.",
    "Sulu Kar": "Yağışın yüzde 50-85'i kar.",
    "Kar": "Yağışın yüzde 85'i ve fazlası kar.",
    "Donan Yağmur": "Gün boyu 0,5 derece ve altında, gece -6 dereceden sıcak, yağmur öngörülüyor. Yüzeyde buzlanma riski vardır.",
    "Yağış ve Ayaz": "Gündüz yağmur ve 2 derece üstü, gece -2 derece ve altı.",
    "Buz Taneleri": "Yağışın yüzde 15-50'si donmuş, gün sıcaklığı 1 derece ve altı.",
    "Dolu (iri)": "Modelde dolu alanı olmadığı için bu simge otomatik atanmaz.",
}

HEAD_ICO = lambda r: f"""<link rel="icon" href="{r}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="48x48" href="{r}favicon-48.png">
<link rel="icon" type="image/png" sizes="192x192" href="{r}favicon.png">
<link rel="apple-touch-icon" sizes="180x180" href="{r}apple-touch-icon.png">
<link rel="manifest" href="{r}site.webmanifest">"""


def head(title, desc, url, extra_ld="", scene=False):
    r = "../"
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
{HEAD_ICO(r)}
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
<link rel="stylesheet" href="{r}assets/fc.css">
{IMPORTMAP if scene else ''}
{extra_ld}
</head>
"""


def top(on):
    nav = "".join(f'<a href="../{s}/"{" class=\"on\" aria-current=\"page\"" if s == on else ""}>{e(n)}</a>' for n, s in PAGES)
    return f"""<header class="fc-top">
<a class="fc-back" href="../"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>GakMaps'e Dön</a>
<a class="fc-ttl" href="../15-gunluk-hava-durumu/">Hava Durumu</a>
<nav class="fc-nav" aria-label="Hava durumu sayfaları">{nav}</nav>
</header>
"""


def foot():
    links = "".join(f'<a href="../{s}/">{e(n)}</a>' for n, s in PAGES)
    return f"""<footer class="fc-foot">{links}<a href="../yardim/">Yardım</a><a href="../">GakMaps: Canlı Hava Haritası</a><span>Ownius - GakMaps © 2026</span></footer>
<div id="fcToast" class="fc-toast" role="status" aria-live="polite"></div>
"""


def crumbs(name, slug):
    return ld({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "GakMaps", "item": BASE + "/"},
        {"@type": "ListItem", "position": 2, "name": name, "item": f"{BASE}/{slug}/"}]})


def faq_ld(faq):
    return ld({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]})


def faq_html(faq):
    return "<section><h2>Sık sorulanlar</h2>" + "".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faq) + "</section>"


def tool(h1, lead, mode, placeholder="İlçe, şehir, köy ya da mahalle ara"):
    cities = [("İstanbul", 41.01, 28.98), ("Ankara", 39.93, 32.86), ("İzmir", 38.42, 27.14), ("Antalya", 36.90, 30.70), ("Bursa", 40.19, 29.06), ("Trabzon", 41.00, 39.72)]
    q = "".join(f'<button type="button" data-city="{n}|{la}|{lo}">{n}</button>' for n, la, lo in cities)
    return f"""<main class="fc-wrap">
<h1 class="fc-h1">{e(h1)}</h1>
<p class="fc-lead">{e(lead)}</p>
<div class="fc-search" role="search"><input id="fcQ" type="search" autocomplete="off" placeholder="{e(placeholder)}" aria-label="Konum ara" aria-controls="fcSug"><button type="button" id="fcLoc">Konumum</button><div class="fc-sug" id="fcSug" role="listbox" hidden></div></div>
<div class="fc-quick" aria-label="Hızlı seçim">{q}</div>
<div class="fc-empty" id="fcEmpty">Bir yer ara ya da yukarıdaki şehirlerden birini seç. Şehir, ilçe, köy ve mahalle olur; dünyanın her yeri aranabilir.</div>
<div id="fcRes" hidden></div>
</main>
"""


def icon_table():
    cells = ""
    for i, n in enumerate(ICON_NAMES):
        cells += (f'<tr><td><i class="wxi" role="img" aria-label="{e(n)}" style="--s:44px;--c:{i % 5};--r:{i // 5}"></i></td>'
                  f"<th scope=\"row\">{e(n)}</th><td>{e(ICON_RULE[n])}</td></tr>")
    return f'<table><thead><tr><th></th><th>Simge</th><th>Ne zaman gösterilir</th></tr></thead><tbody>{cells}</tbody></table>'


FAQ15 = [
    ("15 günlük hava tahmini ne kadar güvenilir?", "İlk 3-5 günde sıcaklık ve yağış büyük ölçüde güvenilirdir. 7. günden sonra güven hızla azalır; 10-15. günler eğilimi gösterir, belirli bir günün kesin havasını vermez. Sayfadaki yüzde göstergesi bu azalmayı yansıtır."),
    ("Yağış yüzdesi gerçek bir olasılık mı?", "Hayır. Bu yüzde, ECMWF, GFS ve DWD ICON modellerinin aynı gün için ne kadar yağış verdiğinin uyumunu ve vade uzadıkça azalan güveni birleştiren bir göstergedir. Yakın günlerde uç değerlere (düşük ya da yüksek), uzak günlerde iklim ortalamasına yaklaşır. Resmî yağış olasılığı değildir."),
    ("Köy ya da mahalle seçince tahmin farklı çıkar mı?", "Model ızgarası yaklaşık 2 derecelik düğümlerden enterpole edilir; bir ilçe ile komşu köyü arasında fark küçüktür. Dağ, vadi ve kıyı gibi yerel etkiler modelde tam çözülmez."),
    ("Neden Hortum, Kasırga ve iri Dolu simgeleri günlük tahminde çıkmıyor?", "Bu olaylar günlük model alanlarında doğrudan yoktur ve uydurma göstermemek için otomatik atanmaz. Gerçek tropikal kasırgalar GakMaps'teki Kasırga Takipçisi'nde görülür."),
    ("Arka plandaki görüntü video mu?", "Hayır. Seçtiğin bölgeye ve günün havasına göre tarayıcında canlı çizilen üç boyutlu bir sahnedir. Fotoğraf ya da gerçek çekim değildir; bölgenin arazisini ve bazı simge yapıları gerçekçi ama sadeleştirilmiş biçimde gösterir."),
    ("Konumum düğmesi neden izin istiyor?", "Tarayıcı konum iznini yalnızca bu düğmeye bastığında ister. Konum cihazından çıkmaz; sadece tahmini göstermek için kullanılır."),
]


def page_15():
    slug = "15-gunluk-hava-durumu"
    url = f"{BASE}/{slug}/"
    title = "15 Günlük Hava Durumu: Şehir, İlçe, Köy Seç, 15 Gün Önceden Gör | GakMaps"
    desc = "İstediğin şehir, ilçe ya da köyün 15 günlük hava durumu: günlük sıcaklık, yağış, rüzgâr, simgeler ve yağış ihtimali göstergesi. ECMWF, GFS ve ICON modelleriyle, gerçekçi 3D arka planla."
    ldj = crumbs("15 Günlük Hava Durumu", slug) + faq_ld(FAQ15) + ld({"@context": "https://schema.org", "@type": "WebApplication", "name": "GakMaps 15 Günlük Hava Durumu", "url": url, "applicationCategory": "WeatherApplication", "operatingSystem": "Any", "inLanguage": "tr", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "TRY"}})
    body = head(title, desc, url, ldj, True) + '<body class="fc" data-mode="15">\n<canvas id="fcCanvas" aria-hidden="true"></canvas><div class="fc-shade"></div>\n' + top(slug)
    body += tool("15 Günlük Hava Durumu", "Bir yer seç, önümüzdeki 15 günün hava durumunu dikey liste olarak gör. Bir güne dokununca arkadaki 3D sahne o günün havasına döner.", "15")
    body += f"""<div class="fc-info">
<section><h2>15 günlük hava durumu nasıl okunur?</h2>
<p>Her satır bir günü gösterir: günün adı, hava simgesi, kısa açıklama, en yüksek ve en düşük sıcaklık ve yağış ihtimali göstergesi. Bir güne dokunduğunda saatlik sıcaklık, yağış, rüzgâr ve hamle tablosu açılır. Veriler ECMWF, NOAA GFS ve DWD ICON modellerinin çıktılarından GakMaps'in kendi hattında derlenir; aynı gün birden fazla model varsa yağış göstergesi modellerin uyumuna göre hesaplanır.</p>
<p>İlk beş gün planlama için güvenilirdir. Sonraki günler bir eğilim verir: sıcak ya da soğuk bir dalga geliyor mu, yağışlı bir dönem mi yaklaşıyor. 10. günden sonrası için belirli bir saatte yağmur olup olmayacağını söylemek bilimsel olarak mümkün değildir; bu yüzden uzak günlerde yüzde iklim ortalamasına yaklaşır.</p></section>
<section><h2>Simgeler ve anlamları</h2><p>Simgeler yalnızca uzun vadeli tahminde gösterilir ve her gün için modelden gelen bulut, yağış, kar payı, sıcaklık ve rüzgâr değerlerinden seçilir.</p>{icon_table()}</section>
<section><h2>Yağış ihtimali yüzdesi nedir?</h2>
<p>Gösterge, modellerin o gün için verdiği yağış miktarının uyumuna ve vadeye dayanır. Yakın günlerde modeller aynı şeyi söylüyorsa yüzde yüksek ya da düşük uçlara gider. Uzak günlerde modeller ayrıştığı ve belirsizlik arttığı için yüzde iklim ortalamasına (yaklaşık yüzde 30) yaklaşır. Bu sayı resmî bir olasılık değildir; can ve mal güvenliği için ulusal meteoroloji servisinin uyarılarını izle.</p></section>
<section><h2>3D arka plan</h2><p>Arka plandaki sahne video değildir; seçtiğin yerin bölgesine (kıyı, dağ, ova, çöl, orman) ve seçili günün havasına göre tarayıcında canlı çizilir. İzmir, İstanbul ve Ankara için bölgenin tanınan yapıları sadeleştirilmiş biçimde yer alır. Gündüz ve gece görünümü arasında geçiş yapabilirsin.</p></section>
{faq_html(FAQ15)}
</div>
{foot()}
<script type="module" src="../assets/fc.js"></script>
</body>
</html>
"""
    return slug, body, url


FAQ30 = [
    ("30 günlük hava durumu neden Premium?", "30 günlük görünüm, ilk 15 günü modelden, 16-30. günleri ise son 10 yılın aynı tarih normallerinden birleştirir. Ek veri çekimi ve hesap gerektirdiği için Premium özelliğidir. Premium'u bu cihazda 7 gün ücretsiz deneyebilirsin."),
    ("16-30. günler gerçek tahmin mi?", "Hayır. Günlük hava durumunu 15 günün ötesinde bilimsel olarak öngörmek mümkün değildir. 16-30. günler, o tarih için son 10 yılın ortalama sıcaklığını ve yağışlı gün sıklığını gösterir. Gerçek hava bu değerlerden belirgin biçimde ayrışabilir."),
    ("Veriler nereden geliyor?", "İlk 15 gün ECMWF, GFS ve DWD ICON model serilerinden; iklim normalleri Open-Meteo üzerinden ERA5 yeniden analizinden gelir (CC BY 4.0)."),
]


def page_30():
    slug = "30-gunluk-hava-durumu"
    url = f"{BASE}/{slug}/"
    title = "30 Günlük Hava Durumu: 15 Gün Tahmin ve 15 Gün İklim Normali (Premium) | GakMaps"
    desc = "30 günlük hava görünümü: ilk 15 gün model tahmini, sonraki 15 gün son 10 yılın aynı tarih normalleri. Şehir, ilçe, köy seç. Premium; 7 gün ücretsiz denenebilir."
    ldj = crumbs("30 Günlük Hava Durumu", slug) + faq_ld(FAQ30)
    body = head(title, desc, url, ldj, True) + '<body class="fc" data-mode="30">\n<canvas id="fcCanvas" aria-hidden="true"></canvas><div class="fc-shade"></div>\n' + top(slug)
    body += tool("30 Günlük Hava Durumu", "İlk 15 gün model tahmini, 16-30. günler son 10 yılın aynı tarih normalleri. Premium özelliği; 15 günlük bölüm herkese açıktır.", "30")
    body += f"""<div class="fc-info">
<section><h2>30 günlük görünüm nasıl çalışır?</h2>
<p>İlk 15 gün, 15 günlük sayfadaki gibi ECMWF, GFS ve ICON model serilerinden gelir. 16. günden itibaren satırlar kesikli çerçeveyle gösterilir ve o takvim gününün son 10 yıldaki (artı eksi 3 gün) ortalama en yüksek ve en düşük sıcaklığını, yağış miktarını ve yağışlı gün sıklığını verir. Bu bir tahmin değil, bir normaldir; soğuk ya da sıcak bir dalga bu değerleri kolayca aşabilir.</p></section>
<section><h2>Simgeler</h2><p>Simgeler 15 günlük sayfayla aynıdır; iklim normali satırlarında ortalama sıcaklık ve yağışlı gün sıklığından seçilir.</p>{icon_table()}</section>
{faq_html(FAQ30)}
<section><h2>Kaynak</h2><p>İklim normali: Open-Meteo Historical Weather API (ERA5, Copernicus). Veri CC BY 4.0 lisanslıdır; Open-Meteo.com ve Copernicus kaynak olarak gösterilir.</p></section>
</div>
{foot()}
<script type="module" src="../assets/fc.js"></script>
</body>
</html>
"""
    return slug, body, url


FAQY = [
    ("Gelecek sene ortalamaları yıllık hava tahmini mi?", "Hayır. Bir iklim modelinin gelecek yıl için ürettiği aylık ortalama sıcaklık ve toplam yağıştır. Belirli bir günün ya da ayın gerçek havasını kestirmez."),
    ("Hangi model kullanılıyor?", "Open-Meteo iklim arayüzünden EC-Earth3P-HR (CMIP6 HighResMIP) modeli. Karşılaştırma için aynı konumun son 10 yıllık ERA5 ortalamaları kullanılır."),
    ("Neden son 10 yıla göre fark gösteriliyor?", "Aylık ortalama tek başına anlam taşımaz; aynı ayın yakın geçmişteki ortalamasından kaç derece sıcak ya da kaç mm yağışlı olduğunu görmek eğilimi gösterir."),
]


def page_year():
    slug = "gelecek-sene-ortalamalari"
    url = f"{BASE}/{slug}/"
    title = "Gelecek Sene Hava Ortalamaları: Aylık Sıcaklık ve Yağış Projeksiyonu | GakMaps"
    desc = "Seçtiğin şehir, ilçe ya da köy için gelecek yılın aylık ortalama sıcaklık ve yağış projeksiyonu; son 10 yılla karşılaştırma. İklim modeli çıktısıdır, hava tahmini değildir."
    ldj = crumbs("Gelecek Sene Ortalamaları", slug) + faq_ld(FAQY)
    body = head(title, desc, url, ldj, False) + '<body class="fc" data-mode="sene">\n' + top(slug)
    body += tool("Gelecek Sene Ortalamaları", "Seçtiğin yerin gelecek yılki aylık ortalama sıcaklık ve yağış projeksiyonu. Bu bir hava tahmini değil, iklim modeli ortalamasıdır.", "sene").replace('class="fc-wrap"', 'class="fc-wrap wide"')
    body += f"""<div class="fc-info">
<section><h2>Bu sayfa neyi gösterir?</h2>
<p>Her ay için ortalama sıcaklık, ortalama en yüksek ve en düşük sıcaklık ile toplam yağış gösterilir. Değerler bir iklim modelinin aylık ortalamalarıdır ve aynı konumun 2015-2024 ortalamasıyla karşılaştırılır. Tek bir günün havasını söylemez; sezonun genel eğilimini, örneğin gelecek yazın son yıllara göre daha sıcak ya da daha kurak geçip geçmeyeceğini görmek için kullanılır.</p></section>
<section><h2>Sınırlar</h2><ul><li>İklim modelleri günlük havayı değil, uzun dönem ortalamalarını çözer. Tek bir yıl için aylık değerler bile belirgin sapma gösterebilir.</li><li>Model çözünürlüğü kabadır; kıyı, vadi ve dağ gibi yerel etkiler tam yansımaz.</li><li>Yağış toplamları sıcaklığa göre daha belirsizdir.</li></ul></section>
{faq_html(FAQY)}
<section><h2>Kaynak</h2><p>Open-Meteo Climate API (CMIP6 HighResMIP, EC-Earth3P-HR) ve Historical Weather API (ERA5, Copernicus). CC BY 4.0; kaynak: Open-Meteo.com.</p></section>
</div>
{foot()}
<script type="module" src="../assets/fc.js"></script>
</body>
</html>
"""
    return slug, body, url


FAQC = [
    ("İklim ile hava durumu arasındaki fark nedir?", "Hava durumu bir yerin saatler ya da günler içindeki atmosfer durumudur. İklim, aynı yerin uzun yıllar (genelde en az 30 yıl) üzerinden ortalama hava davranışıdır."),
    ("İklim normali ne demek?", "Dünya Meteoroloji Örgütü, bir yerin ortalama sıcaklık ve yağışını 30 yıllık dönem üzerinden hesaplar ve buna iklim normali der. Bugünkü hava bu normalle karşılaştırılarak sıcak ya da soğuk denir."),
    ("Türkiye'de kaç iklim tipi var?", "Genel olarak Akdeniz, Karadeniz, karasal (İç Anadolu, Doğu Anadolu) ve geçiş iklimleri sayılır. Marmara ve Ege kıyılarında Akdeniz ile Karadeniz özellikleri iç içe geçer."),
]


def page_climate():
    slug = "iklim-nedir"
    url = f"{BASE}/{slug}/"
    title = "İklim Nedir? İklim ile Hava Durumu Farkı, İklim Tipleri, Türkiye İklimi | GakMaps"
    desc = "İklim nedir, hava durumundan farkı ne, iklim normali nasıl hesaplanır; Türkiye'nin iklim tipleri ve iklim değişikliği, anlaşılır ve kısa anlatım."
    ldj = crumbs("İklim Nedir?", slug) + faq_ld(FAQC)
    body = head(title, desc, url, ldj, False) + '<body class="fc plain" data-mode="iklim">\n' + top(slug)
    body += f"""<main class="fc-wrap wide">
<h1 class="fc-h1">İklim Nedir?</h1>
<p class="fc-lead">İklim, bir yerin uzun yıllar boyunca gösterdiği ortalama hava davranışıdır. Bugünkü yağmur ya da sıcaklık hava durumudur; iklim ise o yerin her yıl nasıl bir hava beklediğini anlatır.</p>
</main>
<div class="fc-info">
<section><h2>İklim ve hava durumu</h2>
<p>Hava durumu atmosferin şu anki ya da yakın saatlerdeki halidir: bugün yağmur var mı, yarın kaç derece olacak. İklim ise aynı yerin en az 30 yıllık kayıtlarının ortalamasıdır: İzmir'de yazlar sıcak ve kurak, kışlar ılık ve yağışlıdır. Biri günlük hava, öteki yerin karakteridir. Bir kış günü soğuk olması iklimin soğuk olduğunu göstermez; bir yer 30 yıl boyunca nasıl davrandıysa iklimi odur.</p></section>
<section><h2>İklimi belirleyen etkenler</h2>
<ul><li><b>Enlem:</b> Güneş ışınlarının geliş açısı ekvatordan kutuplara doğru azalır; bu yüzden sıcaklık düşer.</li><li><b>Yükselti:</b> Her 1000 metrede sıcaklık yaklaşık 6 derece azalır.</li><li><b>Denize uzaklık:</b> Deniz suyu geç ısınır, geç soğur; kıyılar ılıman, iç kesimler uçlarda olur.</li><li><b>Yer şekilleri ve nem:</b> Dağlar nemi tutar; rüzgâr altı yamaçlar kuru kalır.</li><li><b>Hava kütleleri ve okyanus akıntıları:</b> Soğuk ve sıcak hava kütleleri ile akıntılar ısı ve nemi taşır.</li></ul></section>
<section><h2>Başlıca iklim tipleri</h2>
<table><thead><tr><th>Tip</th><th>Özellik</th></tr></thead><tbody>
<tr><th scope="row">Tropikal</th><td>Yıl boyu sıcak, bol yağış ya da belirgin yağmur mevsimi.</td></tr>
<tr><th scope="row">Kurak ve çöl</th><td>Çok az yağış, gece ile gündüz arasında büyük sıcaklık farkı.</td></tr>
<tr><th scope="row">Akdeniz</th><td>Sıcak ve kurak yaz, ılık ve yağışlı kış.</td></tr>
<tr><th scope="row">Ilıman okyanusal</th><td>Her mevsim yağış, ılıman sıcaklık.</td></tr>
<tr><th scope="row">Karasal</th><td>Sıcak yaz, soğuk kış, yıllık sıcaklık farkı büyük.</td></tr>
<tr><th scope="row">Kutup ve yüksek dağ</th><td>Çoğu ay donlu, yaz kısa ve serin.</td></tr></tbody></table></section>
<section><h2>Türkiye'nin iklimi</h2>
<p>Türkiye üç denizle çevrili ve dağlarla bölünmüş olduğundan farklı iklimlere sahiptir. Akdeniz ve Ege kıyılarında yazlar sıcak ve kurak, kışlar ılıktır. Karadeniz kıyısı yıl boyu yağış alır ve yeşildir. İç Anadolu'da yazlar sıcak ve kuru, kışlar soğuktur. Doğu Anadolu'da kışlar uzun, sert ve karlıdır. Marmara'da Akdeniz ile Karadeniz özellikleri geçiş yapar.</p></section>
<section><h2>İklim değişikliği</h2>
<p>Sanayi öncesine göre küresel ortalama sıcaklık yaklaşık 1,2 derece artmıştır; bunun ana sebebi fosil yakıtların yaktığı karbon dioksit ve diğer sera gazlarıdır. Sonuçları arasında yaz sıcaklarının artması, aşırı yağışların şiddetlenmesi, kuraklık dönemlerinin uzaması ve deniz seviyesinin yükselmesi sayılır. GakMaps'teki 'Gelecek Sene Ortalamaları' sayfası, bir iklim modelinin seçtiğin yer için gelecek yıl ortalamalarını gösterir; bunlar günlük hava tahmini değildir.</p></section>
<section><h2>GakMaps'te ilgili sayfalar</h2><p><a href="../15-gunluk-hava-durumu/">15 günlük hava durumu</a>, <a href="../30-gunluk-hava-durumu/">30 günlük hava durumu</a> ve <a href="../gelecek-sene-ortalamalari/">gelecek sene ortalamaları</a> sayfalarından bir yerin yakın, orta ve uzun vadeli görünümüne bakabilirsin.</p></section>
{faq_html(FAQC)}
</div>
{foot()}
</body>
</html>
"""
    return slug, body, url


def main():
    urls = []
    for fn in (page_15, page_30, page_year, page_climate):
        slug, body, url = fn()
        (APP / f"{slug}__index.html").write_text(body, encoding="utf-8")
        urls.append((url, "0.8"))
    update_sitemap(urls)
    print(f"{len(urls)} sayfa yazıldı")


if __name__ == "__main__":
    main()
