# GakMaps veri hattı (ücretsiz)

Üç ücretsiz küresel modelin açık verisini (GRIB2) her 3 saatte bir kontrol eder, yeni tahmin çıktıysa indirir,
GakMaps'in okuduğu JSON ızgaralarına çevirir ve `gakmap.online` üzerinde yayınlar. Hiçbir adımı para gerektirmez
(Open-Meteo gibi üçüncü taraf bir API'ye de bağımlı değil):

| Parça | Ne kullanıyor | Maliyet |
|---|---|---|
| Veri | ECMWF IFS open data (CC-BY-4.0), NOAA GFS 0.25° (kamu malı), DWD ICON global 13 km (CC-BY-4.0); anahtar/kayıt yok | 0 |
| İşleme | GitHub Actions, **herkese açık** depoda sınırsız | 0 |
| Yayın | GitHub Pages + özel alan adı | 0 |

Yalnızca alan adı ücreti (zaten aldın) var.

## Ne üretiyor

- 0–144 saat arası 3 saatlik, 150–360 saat (15 gün) arası 6 saatlik adımlar
- Alanlar: sıcaklık, rüzgâr (u/v), ani rüzgâr, yağış (mm/sa), kar (cm/sa), CAPE, dalga yüksekliği/periyodu/yönü
- Yakın adımlar 0,5°, uzak adımlar 1° ızgara. ECMWF ≈ 400 MB, GFS ≈ 190 MB, ICON ≈ 160 MB; toplam ≈ 750 MB (Pages sınırı 1 GB).
- **Üç model, üç klasör:** ECMWF sitenin köküne (`manifest.json`, `steps/…`), NOAA GFS `gfs/` altına, DWD ICON `icon/`
  altına yazılır; üçünün şeması aynıdır. GFS/ICON'da yakın adımlar (≤72 sa) 0,5°, sonrası 1°; GFS 15 gün, ICON 5–7,5 gün
  (06/18 UTC çalıştırmaları 120 sa, 00/12 UTC 180 sa). Dalga verisi yalnızca ECMWF'dedir.
- GFS/ICON isteğe bağlıdır: biri indirilemezse ECMWF yine yayınlanır, uygulama o modeli gizler; sonraki çalışmada yeniden denenir.
- **Nokta serileri (hava paneli grafiği):** `scripts/build_series.py` her model için 15 günlük serileri 2° düğümlere çıkarıp
  20°×20° döşemelere yazar (`series/<model>/index.json`, `series/<model>/<tx>_<ty>.bin`; alanlar t2m, u10, v10, gust, rain, snow).
  Uygulama yalnızca tıklanan konumun döşemesini (~100–200 kB) okur; 85 adım dosyasını (~400 MB) indirmek gerekmez.
  ECMWF ≈ 20 MB, GFS ≈ 20 MB, ICON ≈ 10 MB ek yer tutar. Seri üretimi başarısız olursa harita yine yayınlanır, panel yalnızca anlık değerleri gösterir.
- `world_grib_grid.json` her zaman "şu an"a en yakın adımdır (tek dosya yedeği).
- `manifest.json` çalıştırma (run) zamanını ve bütün adımların listesini verir (`steps/s000.json`, `s003.json` …).
- `app/index.html` (GakMaps uygulaması) her yayında sitenin köküne kopyalanır: uygulama ve veri **aynı adresten** sunulur
  (`https://<kullanıcı>.github.io/gakmaps-data/` ya da özel alan adı `gakmap.online`). CORS/kota sorunu yoktur.

## Kurulum (bir kez, ~15 dk)

1. GitHub'da **herkese açık (Public)** yeni bir depo aç (örn. `gakmaps`). Özel depoda ayda 2000 dakika sınırı var.
2. Bu klasörün içeriğini depoya yükle (`.github/workflows/update-data.yml` yolu aynen kalmalı).
3. GakMaps HTML dosyası `app/index.html` yolunda durur; değiştirip commit edersen otomatik yayınlanır.
   **Sayfaya asla API anahtarı gömme** — depo herkese açık. Yapay zekâ (Kitos) için anahtarı sunucuda tutan
   `supabase/functions/gak-ai/index.ts` uç noktasını kullan (aşağıda "Yapay zekâ vekili"); uygulamada
   `window.GAK_AI_URL` o adrese ayarlanır.
4. Depo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. Aynı sayfada **Custom domain** kutusuna `gakmap.online` yaz. Alan adı sağlayıcında DNS kayıtlarını ekle:
   - `gakmap.online` için 4 adet **A** kaydı: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `www` için **CNAME**: `<github-kullanıcı-adın>.github.io`
   - (GitHub belgesinden IP'leri bir kez doğrula.) DNS oturunca **Enforce HTTPS** kutusunu işaretle.
6. **Actions** sekmesi → "Veriyi güncelle ve yayınla" → **Run workflow**. İlk çalışma 10–20 dakika sürebilir.
   Bittiğinde `https://gakmap.online/manifest.json` açılıyorsa hat çalışıyordur.

Sonrası otomatik: her 3 saatte bir bakar, yeni ECMWF çalıştırması (00/12 UTC) yoksa hiçbir şey yayınlamaz.

## Depo yapısı

```
app/index.html                    GakMaps uygulaması (tek dosya, Leaflet)
scripts/build_grib.py             ECMWF GRIB2 → JSON ızgaralar + manifest + site
scripts/build_extra.py            NOAA GFS + DWD ICON → aynı şemada JSON ızgaralar (gfs/, icon/) ve --plan (yeni run var mı?)
scripts/build_series.py           adım dosyalarından nokta serileri (series/<model>/…): hava paneli grafiği için küçük döşemeler
tests/test_pipeline.py            sentetik veriyle ECMWF mantık testleri (gerçek eccodes gerekmez)
tests/test_extra.py               sahte sunucu + sahte eccodes ile GFS/ICON testleri
tests/test_series.py              sentetik adımlardan seri döşemelerini üretip değerleri doğrular
.github/workflows/update-data.yml her 3 saatte kontrol; app/ veya scripts/ değişince de çalışır
supabase/functions/gak-ai/        Kitos yapay zekâ vekili (Supabase Edge Function; anahtar sunucuda kalır)
```

## Yapay zekâ vekili (Supabase Edge Function `gak-ai`)

Kitos'un sohbeti OpenRouter'a gider. Anahtar herkese açık sayfada durmasın diye istek önce Supabase'deki `gak-ai`
fonksiyonuna uğrar. Fonksiyon yalnızca `gakmap.online` ve `blucochin-sys.github.io` sitelerinden gelen istekleri alır,
**yalnızca ücretsiz (`:free`) modelleri** çağırır (ücretli model istenirse ücretsize çevirir), web araması gibi araç
isteklerini siler, `max_tokens` değerini 1024 ile sınırlar ve IP başına 10 dakikada 24 isteğe izin verir.

1. Supabase → Edge Functions → **Deploy a new function** → *Via Editor* → ad `gak-ai` → `supabase/functions/gak-ai/index.ts`
   içeriğini yapıştır → yayınla. Fonksiyon ayarlarında **Verify JWT** kapalı olmalı (herkese açık uç nokta).
2. Supabase → Edge Functions → **Secrets** → `OPENROUTER_API_KEY` ekle. Öneri: yalnızca bu iş için ayrı bir OpenRouter
   anahtarı aç ve harcama sınırını 0 $ yap; böylece kötüye kullanım para yakmaz.
3. `app/index.html` içindeki `window.GAK_AI_URL` değerini `https://<proje-ref>.supabase.co/functions/v1/gak-ai` yap.
   Sağlık denemesi: bu adresi tarayıcıda aç → `{"ok":true,"service":"gak-ai","configured":true}` görmelisin.

## Kendi GRIB dosyanla yerelde deneme

```bash
pip install eccodes ecmwf-opendata numpy
python -m eccodes selfcheck
python scripts/build_grib.py --out site --local ./grib      # ./grib içindeki *.grib2 dosyalarını işler
python scripts/build_grib.py --out site --max-step 24       # indirip hızlı deneme
python tests/test_pipeline.py                               # sentetik veriyle mantık testi
python tests/test_extra.py                                  # GFS/ICON mantık testi
python tests/test_series.py                                 # seri döşemeleri testi
python scripts/build_extra.py --model gfs --out site/gfs --max-step 12    # GFS'i indirip hızlı deneme
python scripts/build_extra.py --model icon --out site/icon --max-step 12  # ICON'u indirip hızlı deneme
```

Hata alırsan çıktının sonundaki "Alanlar: {...}" satırı hangi alanların bulunduğunu gösterir.

## Bilmen gerekenler

- **60 gün kuralı:** Herkese açık depoda 60 gün hiçbir hareket olmazsa GitHub zamanlanmış işleri durdurabilir.
  Actions sekmesinden bir kez "Run workflow" demek veya küçük bir commit yeterli.
- **Bant genişliği:** Pages ayda ~100 GB "yumuşak" sınır koyar. Bir adım ≈ 1,5–2 MB indirilir, yani aylık birkaç bin
  yoğun kullanıcıya yeter. Büyürsen aynı `site/` çıktısını Cloudflare Pages'e yayınlayabilirsin
  (bant genişliği sınırsız, tek dosya ≤ 25 MB, ≤ 20.000 dosya; bizde en büyük dosya ~6 MB, toplam 87 dosya).
- **Ticari kullanım:** GitHub Pages ticari/e-ticaret siteleri için tasarlanmamıştır. Reklam/abonelik gelirine geçersen
  Cloudflare Pages'e taşı.
- **Atıf (zorunlu):** ECMWF ve DWD verisi CC-BY-4.0. Uygulamada görünür bir yere
  "Contains modified ECMWF open data (CC BY 4.0)" ve "Quelle: Deutscher Wetterdienst" yaz; NOAA GFS kamu malıdır (atıf nezaket).
  Metinler her JSON'da `attribution` alanında hazır.
- **Veri saklama:** ECMWF yalnızca son ~4 günü tutar; hat her zaman en son tam çalıştırmayı alır.
- **Boyut koruması:** ECMWF çıktısı 700 MB'ı, tüm site 850 MB'ı aşarsa betik ilgili modeli yayınlamaz (iş akışı 950 MB'da durur).
  `--grid 1.0`, `--near-until` veya `--max-step` ile küçültürsün.

## JSON şeması (kısaca)

```
rows, cols, minLat=-90, minLon=-180, latStep, lonStep   # güney→kuzey, batı→doğu; 180° sütunu dahil
encoding = "int16-le-base64";  scale = { alan: ölçek }  # değer = int16 / ölçek;  -32768 = veri yok
fields   = { t2m(°C) u10 v10 gust(m/s) rain(mm/sa) snow(cm/sa) cape(J/kg) swh(m) mwp(s) mwd(°) }
run, validTime, stepHours, layers, supports, units, attribution
```
