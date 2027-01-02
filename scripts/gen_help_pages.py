#!/usr/bin/env python3
"""GakMaps Yardım sayfaları üreticisi (v19).

Her yardım konusu kendi adresiyle (https://gakmap.online/yardim/<konu>/) ayrı bir statik HTML sayfasıdır.
Dosyalar app/ içine düz adla yazılır (yardim__<konu>__index.html); build_grib.nest_flat_app_files bunları iç içe klasörlere taşır.
Sitemap'e eklenir (yinelenenler atlanır). Çalıştırma:  python scripts/gen_help_pages.py
Tasarım ve betikler (ev-page.css / ev-scenes.js / ev-page.js) mevcut bilgi sayfalarıyla ortaktır."""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

APP = Path(__file__).resolve().parent.parent / "app"
BASE = "https://gakmap.online"
DATE = "2026-12-10"
SCENES = "hurricane,rain,thunder,rainbow,fog,snow,blizzard,sleet,slush,freezing,hail,heat,dust,tornado"
NAV = [("Hava Olayları", "hava-olaylari"), ("Resmi Kurumlar", "resmi-kurumlar"), ("Nadir Hava Olayları", "nadir-hava-olaylari"),
       ("Bilmen Gerekenler", "bilmen-gerekenler"), ("Diğer", "diger"), ("Yardım", "yardim")]

# (slug, kısa ad, sayfa başlığı, açıklama, [bölümler], [(soru, cevap)])
# bölüm: (başlık, [paragraf | ("ul", [madde, ...])])
TOPICS = [
    ("haritayi-kullanma", "Haritayı kullanma", "GakMaps Nasıl Kullanılır? Haritada Değer Okuma, Yakınlaştırma",
     "Haritaya dokunarak ya da tıklayarak o noktanın değerini oku, yakınlaş, katman ve zaman seç. GakMaps temel kullanım rehberi.",
     [("Bir noktanın değerini okumak", [
         "Haritada herhangi bir yere tıkla (telefonda dokun). Seçili katmanın o noktadaki değeri, birimiyle birlikte bir kutuda görünür. Rüzgâr katmanında hız, sıcaklık katmanında derece, yağmur katmanında saatlik yağış şiddeti gösterilir.",
         "Fareyle haritanın üzerinde gezinirken (bilgisayarda) imleç değeri de izlenebilir. Değerler modelin ızgarasından hesaplanır; bu yüzden bir ilin tek bir mahallesine değil, o bölgenin ortalama durumuna karşılık gelir."]),
      ("Yakınlaşma ve kaydırma", [
         "Fare tekerleği, çift tıklama ya da iki parmakla büyüt/küçült. Büyüttükçe kıyı ve sınır çizgileri ayrıntılanır; hava verisinin kendi çözünürlüğü ise modele bağlıdır (yakın günlerde daha ince, uzak günlerde modelin kendi kaba ızgarası).",
         "Harita dünyayı yatayda tekrar eder; Pasifik'i geçerek kaydırmaya devam edebilirsin."]),
      ("Katman ve zaman", [
         "Sağdaki düğmelerden ya da menüdeki Hava Katmanları bölümünden katmanı değiştir. Alttaki zaman çubuğu gün ve saati seçer.",
         ("ul", ["Katman seçimi: rüzgâr, ani rüzgâr, yağmur, yeni kar, sıcaklık ve diğerleri (ayrıntı için Hava Katmanları sayfası).",
                 "Zaman seçimi: gün düğmeleri ve saat kaydırıcısı (ayrıntı için Zaman Çubuğu sayfası).",
                 "Seçtiğin görünüm adres çubuğuna da yazılır; adresi kopyalayıp paylaşabilirsin (Adres ve Paylaşım sayfası)."])])],
     [("Haritadaki renkler ne anlama geliyor?", "Her katmanın kendi renk ölçeği vardır; ölçek haritanın üzerinde gösterilir ve Ayarlar bölümünden değiştirilebilir. Sıcak renkler genelde yüksek değeri, soğuk renkler düşük değeri anlatır."),
      ("Neden iki yakın noktanın değeri aynı çıkıyor?", "Veri bir ızgara üzerinde hesaplanır. Aynı ızgara hücresine düşen noktalar benzer değerler alır.")]),

    ("zaman-cubugu", "Zaman çubuğu", "Zaman Çubuğu: Gün ve Saat Seçme, Oynatma | GakMaps Yardım",
     "GakMaps zaman çubuğuyla gün ve saati seç, tahmini oynat, boşluk tuşuyla durdur. 15 güne kadar saatlik ilerleme.",
     [("Gün ve saat seçimi", [
         "Alttaki çubukta bugünden başlayarak ileriye doğru günler sıralanır. Bir güne dokununca harita o günün tahminini gösterir. Saat kaydırıcısı seçili gün içinde saati belirler.",
         "Saatler İstanbul saatiyle (TSİ) gösterilir. Model verisi UTC ile yayımlanır; uygulama bunu otomatik çevirir."]),
      ("Oynatma", [
         "Oynat düğmesi saatleri sırayla ilerletir; haritadaki rüzgâr, yağış ya da sıcaklık değişimini film gibi izlersin. Bilgisayarda boşluk tuşu oynatmayı başlatır ve durdurur.",
         "Veri adımı henüz yüklenmediyse oynatma bir sonraki adımı beklemek için kısa süre durabilir."]),
      ("Uzak günler", [
         "Modeller kısa vadede 3 saatlik, uzak vadede 6 saatlik adımlarla yayımlanır. Aradaki saatler iki komşu adımın zaman içinde karıştırılmasıyla gösterilir.",
         "Tahmin güvenilirliği günler ilerledikçe azalır. Bu yüzden uzak günlerde ayrıntıdan çok genel eğilime bak."])],
     [("Zaman çubuğu radar katmanında neden farklı?", "Radar katmanı geçmişteki gerçek gözlemleri ve çok kısa vadeli ileri tahmini gösterir; saatler bu yüzden dakikalık adımlardır."),
      ("Tahmin kaç gün ileri gidiyor?", "ECMWF modeli 15 güne kadar tahmin verir. Diğer modellerin kapsamı kendi yayın sürelerine bağlıdır.")]),

    ("hava-katmanlari", "Hava katmanları", "Hava Katmanları: Rüzgâr, Yağmur, Sıcaklık, Dalga, Basınç Ne Gösterir? | GakMaps Yardım",
     "GakMaps hava katmanlarının tam listesi: rüzgâr, ani rüzgâr, yağmur, yeni kar, sıcaklık, hissedilen sıcaklık, basınç, 850 hPa, yağış türü, sis, dalga ve daha fazlası.",
     [("Temel katmanlar", [
         ("ul", ["Rüzgâr: 10 m yükseklikte ortalama rüzgâr hızı ve yönü. Hareketli çizgiler yönü gösterir.",
                 "Ani Rüzgâr: kısa süreli şiddetli esintiler (hamle). Fırtına ve tehlike değerlendirmesinde ortalama rüzgârdan daha önemlidir.",
                 "Yağmur: saatlik yağış şiddeti (mm/sa).",
                 "Yeni Kar: seçilen zamana kadar biriken taze kar miktarı (cm).",
                 "Sıcaklık: 2 m yükseklikte hava sıcaklığı.",
                 "Dalga: deniz üzerinde anlamlı dalga yüksekliği (m). Yalnızca ECMWF modelinde vardır."])]),
      ("Fırtına katmanları", [
         ("ul", ["Gök Gürültülü Fırtına: atmosferin kararsızlığından (CAPE) ve yağıştan türetilen oraj olasılığı.",
                 "Şimşek: yıldırım riskinin göstergesi."])]),
      ("Gelişmiş katmanlar", [
         ("ul", ["Hissedilen Sıcaklık: rüzgâr ve nemin etkisiyle vücudun algıladığı sıcaklık.",
                 "Basınç: deniz seviyesine indirgenmiş basınç ve izobar çizgileri; yüksek ve alçak basınç merkezlerini gösterir.",
                 "850 hPa: yaklaşık 1500 m yükseklikteki sıcaklık ve yükseklik çizgileri. Cephe ve hava kütlesi analizinde kullanılır.",
                 "Yağış Türü: yağmur, karla karışık yağmur, sulu kar, kar, dolu ve donan yağmur ayrımı.",
                 "Sis, Partikül (PM2.5 ve PM10), Hava Kalitesi, Ozon, Deniz Sıcaklığı, Ölü Dalga ve Rüzgâr Makası.",
                 "Radar: canlı yağış ölçümü (EUMETSAT H SAF uydu, ABD'de NOAA radarı)."])])],
     [("Yağmur ve radar arasındaki fark nedir?", "Yağmur katmanı model tahminidir ve ileri günleri kapsar. Radar ise şu an ve yakın geçmişteki gerçek gözlemi gösterir."),
      ("Yağış türü ile yağmur katmanı birlikte nasıl okunur?", "Yağmur katmanı ne kadar yağacağını, yağış türü katmanı ise yağışın hangi biçimde (yağmur, kar, dolu) düşeceğini söyler. Sıcaklık 6,5 °C'nin üstündeyse yağışın kar ya da sulu kar olarak gösterilmesi beklenmez.")]),

    ("model-secimi", "Model seçimi", "ECMWF, GFS ve ICON Farkı: Hangi Hava Modelini Seçmeli? | GakMaps Yardım",
     "GakMaps'te ECMWF IFS, NOAA GFS ve DWD ICON modelleri arasında geçiş yap. Modellerin farkı ve hangisinin ne zaman daha iyi olduğu.",
     [("Üç model", [
         ("ul", ["ECMWF IFS: Avrupa Orta Vadeli Hava Tahminleri Merkezi'nin küresel modeli. 15 güne kadar tahmin verir; dalga katmanı yalnızca bunda vardır.",
                 "GFS: ABD Ulusal Okyanus ve Atmosfer İdaresi'nin (NOAA) küresel modeli. Kamu malı veridir.",
                 "ICON: Alman Hava Servisi'nin (DWD) küresel modeli."])]),
      ("Hangisini seçmeli?", [
         "Bir olay için üç modelin birbirine yakın sonuç vermesi tahmine güveni artırır. Modeller ayrışıyorsa belirsizlik yüksektir; ilerleyen günlerde ayrışma doğaldır.",
         "Menüdeki model düğmeleri ile modeller arasında geçiş yaparsın; seçim zaman çubuğunu ve haritayı yeniler. Bir model o an yayında değilse düğmesi soluk görünür."]),
      ("Veri güncellemesi", [
         "Modeller günde birkaç kez yeni çalıştırma yayımlar. GakMaps bu çalıştırmaları kendi sunucusunda işler ve yeni veri hazır olunca haritayı otomatik yeniler."])],
     [("Neden iki model aynı gün için farklı sonuç veriyor?", "Her model başlangıç gözlemlerini ve fizik hesaplarını farklı biçimde ele alır. Farklılık, tahminin belirsizlik payını gösterir."),
      ("Resmî uyarı yerine kullanılabilir mi?", "Hayır. GakMaps model tahmini sunar. Can ve mal güvenliği için ulusal meteoroloji servislerinin uyarılarını izle.")]),

    ("yerlerim-ve-bildirim", "Yerlerim ve bildirim", "Yerlerim ve Hava Bildirimi: Ev, Tarla, İş İçin Yağış Uyarısı | GakMaps Yardım",
     "GakMaps'te Yerlerim listesine ev, tarla, okul ve işini ekle; yağış yaklaşınca bildirim al. Favoriler ve bildirim ayarları.",
     [("Yerlerim", [
         "Menüden Yerlerim bölümünü aç. Bulunduğun noktayı ya da haritada seçtiğin yeri bir adla kaydedersin (ev, tarla, okul, iş gibi). Kayıtlı yerler tarayıcında saklanır; başka cihaza otomatik taşınmaz.",
         "Listeden bir yere dokununca harita o noktaya gider ve oradaki tahmin gösterilir."]),
      ("Bildirim Al", [
         "Bildirim bölümünde kayıtlı yerin için yağış yaklaşırsa haber almayı seçersin. Bildirim kararı, o yerin model tahminindeki saatlik yağış değerlerine bakılarak verilir.",
         "Tarayıcının bildirim iznini vermen gerekir. İzin vermezsen uygulama bildirim gösteremez."]),
      ("Sınırlar", [
         "Bildirimler tahmine dayanır; tahmin yanılabilir. Önemli bir iş için resmî uyarıları da izle."])],
     [("Yerlerim başka cihazda neden görünmüyor?", "Kayıtlar giriş yapmadan tarayıcında saklanır. Başka cihaz ya da tarayıcıda aynı yerleri yeniden eklemen gerekir."),
      ("Bildirim gelmiyorsa ne yapmalıyım?", "Tarayıcı bildirim iznini ve cihazın sessiz modunu kontrol et; sonra yerin tahminini haritada aç ve yağışın gerçekten beklenip beklenmediğine bak.")]),

    ("renk-paleti", "Renk paleti", "Renk Paleti Ayarları: Katman Renklerini Düzenleme | GakMaps Yardım",
     "GakMaps'te her hava katmanının renk ölçeğini düzenle, varsayılana dön ya da hazır paleti seç. Renk ayarları nasıl çalışır.",
     [("Paleti değiştirmek", [
         "Menü > Ayarlar > Renk Palet Ayarları bölümünde bir katman seç. Renk durakları listelenir; her durağın değerini ve rengini düzenleyebilirsin.",
         "Varsayılan düğmesi katmanın özgün paletini geri getirir. Hazır paletler (örneğin sıcaklık için çok renkli ölçek) tek dokunuşla uygulanır."]),
      ("Ölçeği okumak", [
         "Haritanın üzerindeki renk çubuğu, renklerin hangi değere karşılık geldiğini gösterir. Çubuğun üstündeki değerler seçili birime göre dönüşür (örneğin °C yerine °F)."]),
      ("850 hPa paleti", [
         "850 hPa sıcaklık katmanı, donma altı sıcaklıkları pembe ve mor tonlarla, sıfır civarını açık mavi ve camgöbeğiyle, ılık değerleri yeşil, sarı ve turuncuyla, sıcak değerleri kırmızı ve bordoyla gösteren çok renkli bir ölçek kullanır."])],
     [("Değiştirdiğim renkler kaydediliyor mu?", "Evet, tarayıcında saklanır. Tarayıcı verisini silersen varsayılana döner.")]),

    ("birimler-ve-dil", "Birimler ve dil", "Birimleri ve Dili Değiştirme: km/sa, m/s, °F, inç | GakMaps Yardım",
     "GakMaps'te rüzgâr, sıcaklık, yağış, dalga, kar ve basınç birimlerini değiştir; arayüz dilini seç.",
     [("Birimler", [
         ("ul", ["Rüzgâr: km/sa, m/s, knot, mph ve Beaufort.",
                 "Sıcaklık: °C ve °F.",
                 "Yağış: mm ve inç. Kar: cm ve inç. Dalga: m ve ft.",
                 "Basınç: hPa, inHg ve mmHg. Görüş: km ve mil."]),
         "Birim değişince haritadaki ölçek ve tıklama değeri anında yeni birime çevrilir."]),
      ("Dil", [
         "Menü > Ayarlar > Dil bölümünden arayüz dilini seçersin. Henüz hazır olmayan diller soluk görünür."]),
      ("Beaufort ölçeği", [
         "Rüzgârı Beaufort basamağı olarak görmek istersen Bft birimini seç. Basamakların anlamı için Beaufort Ölçeği sayfasına bak."])],
     [("Ölçek yazıları neden değişmedi?", "Sayfayı yenilemen gerekebilir; birim değişimi çoğu zaman anında yansır ama önbellekteki ölçek bir kez yenilenince güncellenir.")]),

    ("adres-ve-paylasim", "Adres ve paylaşım", "Harita Adresini Paylaşma: Koordinat, Katman ve Zaman Linki | GakMaps Yardım",
     "GakMaps adres çubuğu bulunduğun görünümü yazar: katman, tarih-saat, enlem, boylam ve yakınlaştırma. Linki kopyala, aynı görünümü paylaş.",
     [("Adres biçimi", [
         "Haritayı kaydırdığında, yakınlaştırdığında, katman ya da saat değiştirdiğinde adres çubuğu kendiliğinden güncellenir. Biçim şöyledir:",
         "https://gakmap.online/?rain,2026-12-11-04,39.920,32.850,6",
         ("ul", ["rain: seçili katman (wind, gust, rain, snow, temp, wave ve diğerleri).",
                 "2026-12-11-04: yıl-ay-gün-saat (İstanbul saati).",
                 "39.920,32.850: haritanın merkezi (enlem, boylam).",
                 "6: yakınlaştırma düzeyi."])]),
      ("Tıklanan nokta", [
         "Haritaya tıkladığında seçilen nokta adresin sonuna nokta=enlem,boylam olarak eklenir. Bu linki açan kişi aynı noktayı işaretli görür."]),
      ("Linki paylaşmak", [
         "Adres çubuğundaki linki kopyalayıp mesajla ya da e-postayla gönderebilirsin. Link açıldığında aynı katman, zaman ve konum kurulur. Tahmin verisi güncellendikçe aynı link yeni veriyi gösterir."])],
     [("Geçmiş bir tarihi link olarak paylaşabilir miyim?", "Bugünden önceki tarihler desteklenmez; link bugünden başlayan tahmin penceresi içinde çalışır.")]),

    ("veri-kaynaklari", "Veri kaynakları", "GakMaps Verisi Nereden Geliyor? ECMWF, NOAA GFS, DWD ICON, EUMETSAT | GakMaps Yardım",
     "GakMaps'in kullandığı hava verisi kaynakları, güncelleme düzeni ve lisans bilgisi.",
     [("Kaynaklar", [
         ("ul", ["ECMWF IFS 0,25 derece açık veri (CC BY 4.0).",
                 "NOAA/NCEP GFS ve GFS-Wave, GEFS-Aerosols (kamu malı).",
                 "DWD ICON küresel model verisi.",
                 "EUMETSAT H SAF ve NOAA: canlı yağış ölçümü."]),
         "GakMaps ham model dosyalarını (GRIB2) kendi sunucusunda işleyip haritaya uygun hafif dosyalara çevirir."]),
      ("Güncelleme", [
         "Yeni model çalıştırması yayımlandığında veri otomatik yenilenir. Haritanın altındaki veri satırında modelin çalıştırma zamanı yazar."]),
      ("Güvenilirlik", [
         "Yakın günlerin tahmini uzak günlere göre çok daha güvenilirdir. Resmî uyarı niteliği taşımaz."])],
     [("Veriyi indirebilir miyim?", "Model dosyaları kaynak kuruluşların kendi sitelerinden indirilebilir. Ayrıntı için Diğer bölümündeki ECMWF veri dosyaları ve GRIB2 sayfalarına bak.")]),

    ("sik-sorulan-sorular", "Sık sorulan sorular", "GakMaps Sık Sorulan Sorular | Yardım",
     "GakMaps hakkında en çok sorulan sorular: ücretsiz mi, hangi veriyi kullanıyor, tahmin ne kadar doğru, bildirimler nasıl çalışır.",
     [("Genel", ["Aşağıdaki sorular GakMaps'in nasıl çalıştığını kısaca yanıtlar. Ayrıntı için ilgili yardım sayfalarına bak."])],
     [("GakMaps ücretsiz mi?", "Haritanın temel özellikleri ücretsizdir. Premium olarak işaretlenen özellikler ayrıca belirtilir."),
      ("Tahminler ne kadar doğru?", "Yakın günlerde model tahminleri genelde iyidir; ileri günlerde belirsizlik artar. Bu yüzden uzak günlerde yağış ve rüzgârın tam saatinden çok genel eğilime bakmak gerekir."),
      ("Hangi modelleri kullanıyor?", "ECMWF IFS, NOAA GFS ve DWD ICON. Canlı yağış için EUMETSAT H SAF ve NOAA."),
      ("Telefonda çalışır mı?", "Evet. Harita tarayıcıda çalışır; telefonda dokunarak ve iki parmakla yakınlaşarak kullanılır."),
      ("Resmî uyarı mıdır?", "Hayır. Can ve mal güvenliği için ulusal meteoroloji servislerinin uyarılarını izle."),
      ("Bir noktanın değerini nasıl görürüm?", "Haritaya tıkla ya da dokun; seçili katmanın o noktadaki değeri görünür.")]),
]


def e(s):
    return html.escape(str(s), quote=True)


def para(p):
    if isinstance(p, tuple) and p[0] == "ul":
        return '<ul class="ev-list">' + "".join(f"<li>{e(x)}</li>" for x in p[1]) + "</ul>"
    if p.startswith("https://"):
        return f'<p class="ev-note"><code>{e(p)}</code></p>'
    return f'<p class="ev-p">{e(p)}</p>'


def head(title, desc, url, depth, extra_ld):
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
<meta property="og:type" content="article">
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
<link rel="stylesheet" href="{r}assets/ev-page.css">
{extra_ld}
</head>
"""


def ld(o):
    return '<script type="application/ld+json">' + json.dumps(o, ensure_ascii=False).replace("<", "\\u003c") + "</script>"


def shell(depth, h1, lead, crumbs, body, nav_on="yardim"):
    r = "../" * depth
    nav = "".join(f'<a href="{r}{s}/"{" class=\"on\" aria-current=\"page\"" if s == nav_on else ""}><i></i>{e(n)}</a>' for n, s in NAV)
    tabs = "".join(f'<a href="{r}{s}/"{" class=\"on\" aria-current=\"page\"" if s == nav_on else ""}>{e(n)}</a>' for n, s in NAV)
    foot = "".join(f'<a href="{r}{s}/">{e(n)}</a>' for n, s in NAV)
    cr = "".join(f'<a href="{href}">{e(n)}</a><span>›</span>' for n, href in crumbs[:-1]) + f"<b>{e(crumbs[-1][0])}</b>"
    return f"""<body>
<div id="evPage" class="on evs">
<aside class="ev-side">
<a class="ev-back" href="{r}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>GakMaps'e Dön</a>
<div class="ev-brand">GakMaps<small>Yardım</small></div>
<nav class="ev-nav" aria-label="Bölümler">{nav}</nav>
<div class="ev-sp"></div><div class="ev-foot">Ownius - GakMaps © 2026</div>
</aside>
<main class="ev-main" id="evMain">
<header class="ev-hero sm"><canvas id="evHero" data-scenes="{SCENES}" aria-hidden="true"></canvas><div class="shade"></div>
<div class="txt"><h1>{e(h1)}</h1><p>{e(lead)}</p><div class="now"><span class="ev-chip" id="evChip"><b>1 / 14</b> Kasırga</span><div class="ev-dots" id="evDots"></div></div></div></header>
<nav class="ev-tabs" id="evTabs" aria-label="Bölümler"><span class="q">Ne Öğreniyoruz?</span>{tabs}</nav>
<div class="ev-body" id="evBody">
<nav class="ev-crumb" aria-label="Sayfa yolu">{cr}</nav>
{body}
<footer class="ev-foot2"><div>{foot}</div><div><a href="{r}">GakMaps: Canlı Hava Haritası</a><a href="{r}sitemap.xml">Site Haritası</a></div><span class="sp">Ownius - GakMaps © 2026. Hava verisi ECMWF, GFS ve DWD ICON modellerinden derlenir.</span></footer>
</div>
</main>
</div>
<div id="evToast" role="status" aria-live="polite"></div>
<script src="{r}assets/ev-scenes.js" defer></script>
<script src="{r}assets/ev-page.js" defer></script>
</body>
</html>
"""


def topic_page(t, all_topics):
    slug, name, title, desc, secs, faq = t
    url = f"{BASE}/yardim/{slug}/"
    body = '<article class="ev-detail">'
    body += f'<p class="ev-lead">{e(desc)}</p>'
    for h, ps in secs:
        body += f'<h2 class="ev-h2">{e(h)}</h2>' + "".join(para(p) for p in ps)
    if faq:
        body += '<h2 class="ev-h2">Sık sorulanlar</h2>'
        for q, a in faq:
            body += f'<h3 class="ev-h3">{e(q)}</h3><p class="ev-p">{e(a)}</p>'
    body += '<h2 class="ev-h2">Diğer yardım konuları</h2><div class="ev-chips">'
    body += "".join(f'<a href="../{s}/">{e(n)}</a>' for s, n, *_ in all_topics if s != slug)
    body += '</div><p class="ev-note"><a href="../">Tüm yardım konuları</a> · <a href="../../">Haritayı aç</a></p></article>'
    ld_list = [
        {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "GakMaps", "item": BASE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Yardım", "item": BASE + "/yardim/"},
            {"@type": "ListItem", "position": 3, "name": name, "item": url}]},
        {"@context": "https://schema.org", "@type": "Article", "@id": url + "#page", "url": url, "name": title, "headline": name,
         "description": desc, "inLanguage": "tr", "isPartOf": {"@type": "WebSite", "name": "GakMaps", "url": BASE + "/"},
         "publisher": {"@type": "Organization", "name": "GakMaps", "url": BASE + "/", "logo": {"@type": "ImageObject", "url": BASE + "/favicon.png"}},
         "datePublished": DATE, "dateModified": DATE, "image": BASE + "/assets/og.jpg", "author": {"@type": "Organization", "name": "GakMaps"},
         "mainEntityOfPage": url}]
    if faq:
        ld_list.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]})
    return head(title, desc, url, 2, "\n".join(ld(x) for x in ld_list)) + shell(
        2, name, desc, [("GakMaps", "../../"), ("Yardım", "../"), (name, "")], body)


def index_page(all_topics):
    url = f"{BASE}/yardim/"
    title = "GakMaps Yardım: Nasıl Kullanılır, Katmanlar, Modeller, Bildirimler"
    desc = "GakMaps kullanım rehberi: haritayı kullanma, zaman çubuğu, hava katmanları, model seçimi, Yerlerim ve bildirim, renk paleti, birimler, adres paylaşımı ve sık sorulan sorular."
    body = '<article class="ev-detail"><p class="ev-lead">' + e(desc) + "</p>"
    body += '<h2 class="ev-h2">Yardım konuları</h2><div class="ev-chips">'
    body += "".join(f'<a href="{s}/">{e(n)}</a>' for s, n, *_ in all_topics) + "</div>"
    body += '<div class="ev-grid">'
    for s, n, t_, d, *_ in all_topics:
        body += f'<a class="evc" href="{s}/"><div class="evc-b"><h3>{e(n)}</h3><p>{e(d)}</p></div></a>'
    body += '</div><p class="ev-note"><a href="../">Haritayı aç</a></p></article>'
    ld_list = [{"@context": "https://schema.org", "@type": "CollectionPage", "url": url, "name": title, "description": desc, "inLanguage": "tr",
                "isPartOf": {"@type": "WebSite", "name": "GakMaps", "url": BASE + "/"},
                "hasPart": [{"@type": "WebPage", "name": n, "url": f"{BASE}/yardim/{s}/"} for s, n, *_ in all_topics]}]
    return head(title, desc, url, 1, "\n".join(ld(x) for x in ld_list)) + shell(
        1, "Yardım", "GakMaps nasıl kullanılır? Konuya göre rehberler.", [("GakMaps", "../"), ("Yardım", "")], body)


def update_sitemap(urls):
    p = APP / "sitemap.xml"
    s = p.read_text(encoding="utf-8")
    add = ""
    for u, pr in urls:
        if f"<loc>{u}</loc>" in s:
            s = re.sub(r"<url><loc>" + re.escape(u) + r"</loc>.*?</url>\s*", "", s)
        add += f"  <url><loc>{u}</loc><lastmod>{DATE}</lastmod><changefreq>weekly</changefreq><priority>{pr}</priority></url>\n"
    s = s.replace("</urlset>", add + "</urlset>")
    p.write_text(s, encoding="utf-8")


def main():
    topics = list(TOPICS)
    try:
        extra = json.loads((Path(__file__).with_name("help_topics_extra.json")).read_text(encoding="utf-8"))
        for t in extra:
            topics.append((t["slug"], t["name"], t["title"], t["desc"], [(h, [tuple(p) if isinstance(p, list) else p for p in ps]) for h, ps in t["secs"]], [tuple(x) for x in t.get("faq", [])]))
    except FileNotFoundError:
        pass
    (APP / "yardim__index.html").write_text(index_page(topics), encoding="utf-8")
    urls = [(f"{BASE}/yardim/", "0.8")]
    for t in topics:
        (APP / f"yardim__{t[0]}__index.html").write_text(topic_page(t, topics), encoding="utf-8")
        urls.append((f"{BASE}/yardim/{t[0]}/", "0.6"))
    update_sitemap(urls)
    print(f"{len(topics)} konu + dizin sayfası yazıldı")


if __name__ == "__main__":
    main()
