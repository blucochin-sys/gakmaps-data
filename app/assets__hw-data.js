/* GakMaps Donanım Gereksinimleri: parça veritabanı ve puanlama (v19)
   Değerler yaklaşıktır: ekran kartı performansı GTX 1650 = 100 alınarak, işlemci performansı Ryzen 5 5600 = 100 alınarak
   oyun ve genel yük karışımından göreli verilmiştir. Üreticilerin resmî ölçümü değildir. */
(function () {
  'use strict';
  const HW = {};

  /* ---------------- Ekran kartları: [marka, ad, performans, TDP W, çıkış yılı, VRAM GB] ---------------- */
  const G = (b, n, p, t, y, v) => ({ id: 'g' + (HW._gid = (HW._gid || 0) + 1), kind: 'gpu', brand: b, name: n, perf: p, tdp: t, year: y, vram: v, len: Math.round(Math.max(150, Math.min(345, 150 + t * 0.62))) });
  HW.gpus = [
    G('Entegre', 'İşlemci ekran birimi (ayrı kart yok)', 22, 0, 0, 0),
    G('Intel', 'UHD Graphics 630', 20, 0, 2017, 0), G('Intel', 'Iris Xe Graphics (96 EU)', 48, 0, 2020, 0),
    G('AMD', 'Radeon Vega 8 (entegre)', 38, 0, 2018, 0), G('AMD', 'Radeon Vega 11 (entegre)', 48, 0, 2018, 0),
    G('AMD', 'Radeon 680M (entegre)', 72, 0, 2022, 0), G('AMD', 'Radeon 780M (entegre)', 96, 0, 2023, 0),
    G('NVIDIA', 'GeForce GT 710', 8, 19, 2014, 2), G('NVIDIA', 'GeForce GT 730', 12, 38, 2014, 2), G('NVIDIA', 'GeForce GT 1030', 35, 30, 2017, 2),
    G('NVIDIA', 'GeForce GTX 750 Ti', 55, 60, 2014, 2), G('NVIDIA', 'GeForce GTX 950', 62, 90, 2015, 2), G('NVIDIA', 'GeForce GTX 960', 80, 120, 2015, 4),
    G('NVIDIA', 'GeForce GTX 970', 115, 145, 2014, 4), G('NVIDIA', 'GeForce GTX 980', 140, 165, 2014, 4), G('NVIDIA', 'GeForce GTX 980 Ti', 180, 250, 2015, 6),
    G('NVIDIA', 'GeForce GTX 1050', 65, 75, 2016, 2), G('NVIDIA', 'GeForce GTX 1050 Ti', 85, 75, 2016, 4),
    G('NVIDIA', 'GeForce GTX 1060 3 GB', 115, 120, 2016, 3), G('NVIDIA', 'GeForce GTX 1060 6 GB', 125, 120, 2016, 6),
    G('NVIDIA', 'GeForce GTX 1070', 170, 150, 2016, 8), G('NVIDIA', 'GeForce GTX 1070 Ti', 195, 180, 2017, 8),
    G('NVIDIA', 'GeForce GTX 1080', 220, 180, 2016, 8), G('NVIDIA', 'GeForce GTX 1080 Ti', 290, 250, 2017, 11),
    G('NVIDIA', 'GeForce GTX 1630', 75, 75, 2022, 4), G('NVIDIA', 'GeForce GTX 1650', 100, 75, 2019, 4), G('NVIDIA', 'GeForce GTX 1650 Super', 140, 100, 2019, 4),
    G('NVIDIA', 'GeForce GTX 1660', 150, 120, 2019, 6), G('NVIDIA', 'GeForce GTX 1660 Super', 165, 125, 2019, 6), G('NVIDIA', 'GeForce GTX 1660 Ti', 175, 120, 2019, 6),
    G('NVIDIA', 'GeForce RTX 2060', 200, 160, 2019, 6), G('NVIDIA', 'GeForce RTX 2060 Super', 230, 175, 2019, 8),
    G('NVIDIA', 'GeForce RTX 2070', 250, 175, 2018, 8), G('NVIDIA', 'GeForce RTX 2070 Super', 280, 215, 2019, 8),
    G('NVIDIA', 'GeForce RTX 2080', 310, 215, 2018, 8), G('NVIDIA', 'GeForce RTX 2080 Super', 330, 250, 2019, 8), G('NVIDIA', 'GeForce RTX 2080 Ti', 400, 250, 2018, 11),
    G('NVIDIA', 'GeForce RTX 3050', 160, 130, 2022, 8), G('NVIDIA', 'GeForce RTX 3060', 225, 170, 2021, 12), G('NVIDIA', 'GeForce RTX 3060 Ti', 300, 200, 2020, 8),
    G('NVIDIA', 'GeForce RTX 3070', 360, 220, 2020, 8), G('NVIDIA', 'GeForce RTX 3070 Ti', 390, 290, 2021, 8),
    G('NVIDIA', 'GeForce RTX 3080', 470, 320, 2020, 10), G('NVIDIA', 'GeForce RTX 3080 Ti', 530, 350, 2021, 12),
    G('NVIDIA', 'GeForce RTX 3090', 560, 350, 2020, 24), G('NVIDIA', 'GeForce RTX 3090 Ti', 600, 450, 2022, 24),
    G('NVIDIA', 'GeForce RTX 4060', 270, 115, 2023, 8), G('NVIDIA', 'GeForce RTX 4060 Ti', 330, 160, 2023, 8), G('NVIDIA', 'GeForce RTX 4070', 420, 200, 2023, 12),
    G('NVIDIA', 'GeForce RTX 4070 Super', 480, 220, 2024, 12), G('NVIDIA', 'GeForce RTX 4070 Ti', 520, 285, 2023, 12), G('NVIDIA', 'GeForce RTX 4070 Ti Super', 570, 285, 2024, 16),
    G('NVIDIA', 'GeForce RTX 4080', 680, 320, 2022, 16), G('NVIDIA', 'GeForce RTX 4080 Super', 700, 320, 2024, 16), G('NVIDIA', 'GeForce RTX 4090', 950, 450, 2022, 24),
    G('NVIDIA', 'GeForce RTX 5060', 330, 145, 2025, 8), G('NVIDIA', 'GeForce RTX 5060 Ti', 400, 180, 2025, 16), G('NVIDIA', 'GeForce RTX 5070', 500, 250, 2025, 12),
    G('NVIDIA', 'GeForce RTX 5070 Ti', 640, 300, 2025, 16), G('NVIDIA', 'GeForce RTX 5080', 780, 360, 2025, 16), G('NVIDIA', 'GeForce RTX 5090', 1150, 575, 2025, 32),
    G('AMD', 'Radeon RX 550', 45, 50, 2017, 2), G('AMD', 'Radeon RX 560', 65, 75, 2017, 4), G('AMD', 'Radeon RX 460', 60, 75, 2016, 4), G('AMD', 'Radeon RX 470', 85, 120, 2016, 4),
    G('AMD', 'Radeon RX 480', 110, 150, 2016, 8), G('AMD', 'Radeon RX 570', 105, 150, 2017, 8), G('AMD', 'Radeon RX 580', 120, 185, 2017, 8), G('AMD', 'Radeon RX 590', 135, 175, 2018, 8),
    G('AMD', 'Radeon RX Vega 56', 170, 210, 2017, 8), G('AMD', 'Radeon RX Vega 64', 195, 295, 2017, 8), G('AMD', 'Radeon VII', 230, 300, 2019, 16),
    G('AMD', 'Radeon RX 5500 XT', 110, 130, 2019, 8), G('AMD', 'Radeon RX 5600 XT', 170, 150, 2020, 6), G('AMD', 'Radeon RX 5700', 200, 180, 2019, 8), G('AMD', 'Radeon RX 5700 XT', 230, 225, 2019, 8),
    G('AMD', 'Radeon RX 6400', 95, 53, 2022, 4), G('AMD', 'Radeon RX 6500 XT', 105, 107, 2022, 4), G('AMD', 'Radeon RX 6600', 210, 132, 2021, 8), G('AMD', 'Radeon RX 6600 XT', 240, 160, 2021, 8),
    G('AMD', 'Radeon RX 6650 XT', 250, 180, 2022, 8), G('AMD', 'Radeon RX 6700 XT', 320, 230, 2021, 12), G('AMD', 'Radeon RX 6750 XT', 345, 250, 2022, 12),
    G('AMD', 'Radeon RX 6800', 410, 250, 2020, 16), G('AMD', 'Radeon RX 6800 XT', 470, 300, 2020, 16), G('AMD', 'Radeon RX 6900 XT', 510, 300, 2020, 16), G('AMD', 'Radeon RX 6950 XT', 540, 335, 2022, 16),
    G('AMD', 'Radeon RX 7600', 260, 165, 2023, 8), G('AMD', 'Radeon RX 7600 XT', 275, 190, 2024, 16), G('AMD', 'Radeon RX 7700 XT', 370, 245, 2023, 12), G('AMD', 'Radeon RX 7800 XT', 430, 263, 2023, 16),
    G('AMD', 'Radeon RX 7900 GRE', 480, 260, 2024, 16), G('AMD', 'Radeon RX 7900 XT', 560, 315, 2022, 20), G('AMD', 'Radeon RX 7900 XTX', 650, 355, 2022, 24),
    G('AMD', 'Radeon RX 9060 XT', 360, 160, 2025, 16), G('AMD', 'Radeon RX 9070', 560, 220, 2025, 16), G('AMD', 'Radeon RX 9070 XT', 640, 304, 2025, 16),
    G('Intel', 'Arc A380', 80, 75, 2022, 6), G('Intel', 'Arc A580', 170, 175, 2023, 8), G('Intel', 'Arc A750', 250, 225, 2022, 8), G('Intel', 'Arc A770', 280, 225, 2022, 16),
    G('Intel', 'Arc B570', 300, 150, 2025, 10), G('Intel', 'Arc B580', 340, 190, 2024, 12)
  ];

  /* ---------------- İşlemciler: [marka, ad, soket, çekirdek, performans (R5 5600 = 100), TDP, yıl, kutu içi soğutucu] ---------------- */
  const C = (b, n, s, c, p, t, y, st) => ({ id: 'c' + (HW._cid = (HW._cid || 0) + 1), kind: 'cpu', brand: b, name: n, socket: s, cores: c, perf: p, tdp: t, year: y, stock: !!st });
  HW.cpus = [
    C('Intel', 'Pentium G3258', 'LGA1150', 2, 28, 53, 2014, 1), C('Intel', 'Core i3-4130', 'LGA1150', 2, 30, 54, 2013, 1), C('Intel', 'Core i5-4460', 'LGA1150', 4, 40, 84, 2014, 1),
    C('Intel', 'Core i5-4690K', 'LGA1150', 4, 48, 88, 2014, 0), C('Intel', 'Core i7-4770', 'LGA1150', 4, 52, 84, 2013, 1), C('Intel', 'Core i7-4790K', 'LGA1150', 4, 58, 88, 2014, 0),
    C('Intel', 'Pentium G4400', 'LGA1151', 2, 30, 54, 2015, 1), C('Intel', 'Core i3-6100', 'LGA1151', 2, 38, 51, 2015, 1), C('Intel', 'Core i5-6500', 'LGA1151', 4, 45, 65, 2015, 1),
    C('Intel', 'Core i5-6600K', 'LGA1151', 4, 52, 91, 2015, 0), C('Intel', 'Core i7-6700K', 'LGA1151', 4, 66, 91, 2015, 0), C('Intel', 'Core i3-7100', 'LGA1151', 2, 42, 51, 2017, 1),
    C('Intel', 'Core i5-7500', 'LGA1151', 4, 52, 65, 2017, 1), C('Intel', 'Core i5-7600K', 'LGA1151', 4, 58, 91, 2017, 0), C('Intel', 'Core i7-7700K', 'LGA1151', 4, 72, 91, 2017, 0),
    C('Intel', 'Core i3-8100', 'LGA1151v2', 4, 58, 65, 2017, 1), C('Intel', 'Core i5-8400', 'LGA1151v2', 6, 72, 65, 2017, 1), C('Intel', 'Core i5-8600K', 'LGA1151v2', 6, 80, 95, 2017, 0),
    C('Intel', 'Core i7-8700K', 'LGA1151v2', 6, 95, 95, 2017, 0), C('Intel', 'Core i3-9100F', 'LGA1151v2', 4, 62, 65, 2019, 1), C('Intel', 'Core i5-9400F', 'LGA1151v2', 6, 75, 65, 2019, 1),
    C('Intel', 'Core i5-9600K', 'LGA1151v2', 6, 85, 95, 2018, 0), C('Intel', 'Core i7-9700K', 'LGA1151v2', 8, 100, 95, 2018, 0), C('Intel', 'Core i9-9900K', 'LGA1151v2', 8, 112, 95, 2018, 0),
    C('Intel', 'Core i3-10100F', 'LGA1200', 4, 65, 65, 2020, 1), C('Intel', 'Core i5-10400F', 'LGA1200', 6, 82, 65, 2020, 1), C('Intel', 'Core i5-10600K', 'LGA1200', 6, 98, 125, 2020, 0),
    C('Intel', 'Core i7-10700K', 'LGA1200', 8, 108, 125, 2020, 0), C('Intel', 'Core i9-10900K', 'LGA1200', 10, 125, 125, 2020, 0), C('Intel', 'Core i5-11400F', 'LGA1200', 6, 95, 65, 2021, 1),
    C('Intel', 'Core i5-11600K', 'LGA1200', 6, 108, 125, 2021, 0), C('Intel', 'Core i7-11700K', 'LGA1200', 8, 118, 125, 2021, 0), C('Intel', 'Core i9-11900K', 'LGA1200', 8, 125, 125, 2021, 0),
    C('Intel', 'Core i3-12100F', 'LGA1700', 4, 88, 58, 2022, 1), C('Intel', 'Core i5-12400F', 'LGA1700', 6, 105, 65, 2022, 1), C('Intel', 'Core i5-12600K', 'LGA1700', 10, 130, 125, 2021, 0),
    C('Intel', 'Core i7-12700K', 'LGA1700', 12, 150, 125, 2021, 0), C('Intel', 'Core i9-12900K', 'LGA1700', 16, 175, 125, 2021, 0), C('Intel', 'Core i5-13400F', 'LGA1700', 10, 120, 65, 2023, 1),
    C('Intel', 'Core i5-13600K', 'LGA1700', 14, 160, 125, 2022, 0), C('Intel', 'Core i7-13700K', 'LGA1700', 16, 190, 125, 2022, 0), C('Intel', 'Core i9-13900K', 'LGA1700', 24, 225, 125, 2022, 0),
    C('Intel', 'Core i3-14100F', 'LGA1700', 4, 92, 58, 2024, 1), C('Intel', 'Core i5-14400F', 'LGA1700', 10, 122, 65, 2024, 1), C('Intel', 'Core i5-14600K', 'LGA1700', 14, 165, 125, 2023, 0),
    C('Intel', 'Core i7-14700K', 'LGA1700', 20, 200, 125, 2023, 0), C('Intel', 'Core i9-14900K', 'LGA1700', 24, 235, 125, 2023, 0),
    C('Intel', 'Core Ultra 5 245K', 'LGA1851', 14, 175, 125, 2024, 0), C('Intel', 'Core Ultra 7 265K', 'LGA1851', 20, 205, 125, 2024, 0), C('Intel', 'Core Ultra 9 285K', 'LGA1851', 24, 235, 125, 2024, 0),
    C('AMD', 'FX-6300', 'AM3+', 6, 38, 95, 2012, 1), C('AMD', 'FX-8350', 'AM3+', 8, 50, 125, 2012, 1),
    C('AMD', 'Athlon 200GE', 'AM4', 2, 25, 35, 2018, 1), C('AMD', 'Ryzen 3 1300X', 'AM4', 4, 42, 65, 2017, 1), C('AMD', 'Ryzen 3 2200G', 'AM4', 4, 45, 65, 2018, 1),
    C('AMD', 'Ryzen 3 3200G', 'AM4', 4, 50, 65, 2019, 1), C('AMD', 'Ryzen 3 3100', 'AM4', 4, 60, 65, 2020, 1), C('AMD', 'Ryzen 3 3300X', 'AM4', 4, 70, 65, 2020, 1),
    C('AMD', 'Ryzen 3 4100', 'AM4', 4, 68, 65, 2022, 1), C('AMD', 'Ryzen 5 1600', 'AM4', 6, 55, 65, 2017, 1), C('AMD', 'Ryzen 5 2600', 'AM4', 6, 65, 65, 2018, 1),
    C('AMD', 'Ryzen 5 3600', 'AM4', 6, 80, 65, 2019, 1), C('AMD', 'Ryzen 5 4600G', 'AM4', 6, 88, 65, 2022, 1), C('AMD', 'Ryzen 5 5500', 'AM4', 6, 90, 65, 2022, 1),
    C('AMD', 'Ryzen 5 5600G', 'AM4', 6, 92, 65, 2021, 1), C('AMD', 'Ryzen 5 5600', 'AM4', 6, 100, 65, 2022, 1), C('AMD', 'Ryzen 5 5600X', 'AM4', 6, 105, 65, 2020, 1),
    C('AMD', 'Ryzen 7 1700', 'AM4', 8, 65, 65, 2017, 1), C('AMD', 'Ryzen 7 2700X', 'AM4', 8, 80, 105, 2018, 1), C('AMD', 'Ryzen 7 3700X', 'AM4', 8, 108, 65, 2019, 1),
    C('AMD', 'Ryzen 7 5700G', 'AM4', 8, 115, 65, 2021, 1), C('AMD', 'Ryzen 7 5700X', 'AM4', 8, 125, 65, 2022, 0), C('AMD', 'Ryzen 7 5800X', 'AM4', 8, 135, 105, 2020, 0),
    C('AMD', 'Ryzen 7 5800X3D', 'AM4', 8, 150, 105, 2022, 0), C('AMD', 'Ryzen 9 3900X', 'AM4', 12, 130, 105, 2019, 1), C('AMD', 'Ryzen 9 3950X', 'AM4', 16, 145, 105, 2019, 0),
    C('AMD', 'Ryzen 9 5900X', 'AM4', 12, 160, 105, 2020, 0), C('AMD', 'Ryzen 9 5950X', 'AM4', 16, 180, 105, 2020, 0),
    C('AMD', 'Ryzen 5 7500F', 'AM5', 6, 135, 65, 2023, 1), C('AMD', 'Ryzen 5 7600', 'AM5', 6, 140, 65, 2023, 1), C('AMD', 'Ryzen 5 7600X', 'AM5', 6, 148, 105, 2022, 0),
    C('AMD', 'Ryzen 7 7700', 'AM5', 8, 165, 65, 2023, 1), C('AMD', 'Ryzen 7 7700X', 'AM5', 8, 170, 105, 2022, 0), C('AMD', 'Ryzen 7 7800X3D', 'AM5', 8, 215, 120, 2023, 0),
    C('AMD', 'Ryzen 9 7900', 'AM5', 12, 190, 65, 2023, 1), C('AMD', 'Ryzen 9 7900X', 'AM5', 12, 205, 170, 2022, 0), C('AMD', 'Ryzen 9 7950X', 'AM5', 16, 240, 170, 2022, 0),
    C('AMD', 'Ryzen 9 7950X3D', 'AM5', 16, 245, 120, 2023, 0), C('AMD', 'Ryzen 5 9600X', 'AM5', 6, 155, 65, 2024, 0), C('AMD', 'Ryzen 7 9700X', 'AM5', 8, 175, 65, 2024, 0),
    C('AMD', 'Ryzen 7 9800X3D', 'AM5', 8, 250, 120, 2024, 0), C('AMD', 'Ryzen 9 9900X', 'AM5', 12, 210, 120, 2024, 0), C('AMD', 'Ryzen 9 9950X', 'AM5', 16, 255, 170, 2024, 0)
  ];

  /* ---------------- Anakartlar: marka x yonga seti x form faktörü (model adı değil, sınıf olarak) ---------------- */
  const CHIPSETS = [
    // [yonga seti, soket, bellek, form faktörleri, yıl, yuva sayısı (ATX)]
    ['H81', 'LGA1150', 'DDR3', ['mATX', 'ITX'], 2013], ['B85', 'LGA1150', 'DDR3', ['ATX', 'mATX'], 2013], ['Z97', 'LGA1150', 'DDR3', ['ATX', 'mATX'], 2014],
    ['H110', 'LGA1151', 'DDR4', ['mATX', 'ITX'], 2015], ['B150', 'LGA1151', 'DDR4', ['ATX', 'mATX'], 2015], ['Z170', 'LGA1151', 'DDR4', ['ATX', 'mATX'], 2015],
    ['B250', 'LGA1151', 'DDR4', ['ATX', 'mATX'], 2017], ['Z270', 'LGA1151', 'DDR4', ['ATX', 'mATX'], 2017],
    ['H310', 'LGA1151v2', 'DDR4', ['mATX', 'ITX'], 2018], ['B360', 'LGA1151v2', 'DDR4', ['ATX', 'mATX', 'ITX'], 2018], ['Z370', 'LGA1151v2', 'DDR4', ['ATX', 'mATX'], 2017],
    ['Z390', 'LGA1151v2', 'DDR4', ['ATX', 'mATX', 'ITX'], 2018],
    ['H410', 'LGA1200', 'DDR4', ['mATX', 'ITX'], 2020], ['B460', 'LGA1200', 'DDR4', ['ATX', 'mATX'], 2020], ['Z490', 'LGA1200', 'DDR4', ['ATX', 'mATX', 'ITX'], 2020],
    ['H510', 'LGA1200', 'DDR4', ['mATX', 'ITX'], 2021], ['B560', 'LGA1200', 'DDR4', ['ATX', 'mATX', 'ITX'], 2021], ['Z590', 'LGA1200', 'DDR4', ['ATX', 'mATX'], 2021],
    ['H610', 'LGA1700', 'DDR4', ['mATX', 'ITX'], 2022], ['B660 (DDR4)', 'LGA1700', 'DDR4', ['ATX', 'mATX'], 2022], ['B660 (DDR5)', 'LGA1700', 'DDR5', ['ATX', 'mATX'], 2022],
    ['Z690 (DDR4)', 'LGA1700', 'DDR4', ['ATX', 'mATX'], 2021], ['Z690 (DDR5)', 'LGA1700', 'DDR5', ['ATX', 'ITX'], 2021], ['B760 (DDR4)', 'LGA1700', 'DDR4', ['ATX', 'mATX'], 2023],
    ['B760 (DDR5)', 'LGA1700', 'DDR5', ['ATX', 'mATX', 'ITX'], 2023], ['Z790 (DDR5)', 'LGA1700', 'DDR5', ['ATX', 'mATX', 'ITX'], 2022],
    ['B860', 'LGA1851', 'DDR5', ['ATX', 'mATX'], 2025], ['Z890', 'LGA1851', 'DDR5', ['ATX', 'mATX', 'ITX'], 2024],
    ['970', 'AM3+', 'DDR3', ['ATX', 'mATX'], 2011], ['990FX', 'AM3+', 'DDR3', ['ATX'], 2011],
    ['A320', 'AM4', 'DDR4', ['mATX', 'ITX'], 2017], ['B350', 'AM4', 'DDR4', ['ATX', 'mATX', 'ITX'], 2017], ['X370', 'AM4', 'DDR4', ['ATX'], 2017],
    ['B450', 'AM4', 'DDR4', ['ATX', 'mATX', 'ITX'], 2018], ['X470', 'AM4', 'DDR4', ['ATX'], 2018], ['A520', 'AM4', 'DDR4', ['mATX', 'ITX'], 2020],
    ['B550', 'AM4', 'DDR4', ['ATX', 'mATX', 'ITX'], 2020], ['X570', 'AM4', 'DDR4', ['ATX', 'ITX'], 2019],
    ['A620', 'AM5', 'DDR5', ['mATX', 'ATX'], 2023], ['B650', 'AM5', 'DDR5', ['ATX', 'mATX', 'ITX'], 2022], ['B650E', 'AM5', 'DDR5', ['ATX', 'ITX'], 2022],
    ['X670E', 'AM5', 'DDR5', ['ATX'], 2022], ['B850', 'AM5', 'DDR5', ['ATX', 'mATX'], 2025], ['X870', 'AM5', 'DDR5', ['ATX', 'mATX'], 2024], ['X870E', 'AM5', 'DDR5', ['ATX'], 2024]
  ];
  const BOARD_BRANDS = ['ASUS', 'MSI', 'Gigabyte', 'ASRock', 'Biostar'];
  HW.boards = [];
  for (const [chip, sock, mem, ffs, yr] of CHIPSETS) {
    for (const br of BOARD_BRANDS) {
      if (br === 'Biostar' && !/^(H|B|A|970)/.test(chip)) continue;           // Biostar yalnızca giriş ve orta sınıf serilerde
      for (const ff of ffs) {
        HW.boards.push({ id: 'b' + HW.boards.length, kind: 'board', brand: br, name: chip + ' · ' + ff, chipset: chip, socket: sock, ram: mem, ff, year: yr,
          slots: ff === 'ITX' ? 2 : 4, m2: ff === 'ITX' ? 1 : (yr >= 2018 ? 2 : 1) });
      }
    }
  }

  /* ---------------- Bellek: tür x kapasite x hız; marka listesi ---------------- */
  const RAM_BRANDS = ['Corsair', 'Kingston', 'G.Skill', 'Crucial', 'Patriot', 'TeamGroup', 'ADATA', 'Samsung', 'Hynix', 'Kingmax'];
  const RAM_SPECS = {
    DDR3: { gbs: [4, 8, 16], mhz: [1333, 1600, 1866], mods: [[1, 2], [1, 2], [2]] },
    DDR4: { gbs: [4, 8, 16, 32, 64], mhz: [2400, 2666, 3200, 3600], mods: [[1], [1, 2], [1, 2], [2], [2, 4]] },
    DDR5: { gbs: [16, 32, 48, 64, 96, 128], mhz: [4800, 5600, 6000, 6400], mods: [[1, 2], [2], [2], [2, 4], [2, 4], [4]] }
  };
  HW.rams = [];
  for (const br of RAM_BRANDS) {
    for (const [type, sp] of Object.entries(RAM_SPECS)) {
      sp.gbs.forEach((gb, i) => {
        for (const mhz of sp.mhz) {
          if (type === 'DDR4' && gb <= 4 && mhz > 2666) continue;
          if (type === 'DDR5' && gb <= 16 && mhz > 6000) continue;
          for (const mods of sp.mods[i]) {
            if (gb / mods < 2) continue;
            HW.rams.push({ id: 'r' + HW.rams.length, kind: 'ram', brand: br, name: `${type} ${gb} GB (${mods}x${gb / mods} GB) ${mhz} MHz`, type, gb, mhz, mods, year: type === 'DDR3' ? 2013 : type === 'DDR4' ? 2016 : 2022 });
          }
        }
      });
    }
  }

  /* ---------------- Soğutucular ---------------- */
  const AIR_SOCK = ['LGA1150', 'LGA1151', 'LGA1151v2', 'LGA1200', 'LGA1700', 'LGA1851', 'AM3+', 'AM4', 'AM5'];
  const Cl = (b, n, type, h, rad, tdp, sock) => ({ id: 'k' + (HW._kid = (HW._kid || 0) + 1), kind: 'cooler', brand: b, name: n, type, height: h, rad, tdp, sockets: sock || AIR_SOCK });
  HW.coolers = [
    Cl('Kutu içi', 'İşlemcinin kutu içi soğutucusu', 'stock', 55, 0, 95, AIR_SOCK),
    Cl('Cooler Master', 'Hava soğutucu · tek kule 158 mm', 'air', 158, 0, 150), Cl('Cooler Master', 'Hava soğutucu · alçak profil 47 mm', 'air', 47, 0, 65), Cl('Cooler Master', 'Sıvı soğutma 240 mm', 'aio', 55, 240, 250),
    Cl('DeepCool', 'Hava soğutucu · tek kule 155 mm', 'air', 155, 0, 180), Cl('DeepCool', 'Hava soğutucu · çift kule 164 mm', 'air', 164, 0, 260), Cl('DeepCool', 'Sıvı soğutma 240 mm', 'aio', 55, 240, 260), Cl('DeepCool', 'Sıvı soğutma 360 mm', 'aio', 55, 360, 320),
    Cl('Noctua', 'Hava soğutucu · çift kule 165 mm', 'air', 165, 0, 250), Cl('Noctua', 'Hava soğutucu · alçak profil 37 mm', 'air', 37, 0, 65), Cl('Noctua', 'Hava soğutucu · tek kule 155 mm', 'air', 155, 0, 200),
    Cl('be quiet!', 'Hava soğutucu · çift kule 162 mm', 'air', 162, 0, 250), Cl('be quiet!', 'Sıvı soğutma 360 mm', 'aio', 55, 360, 330),
    Cl('Arctic', 'Hava soğutucu · tek kule 159 mm', 'air', 159, 0, 200), Cl('Arctic', 'Sıvı soğutma 280 mm', 'aio', 55, 280, 280), Cl('Arctic', 'Sıvı soğutma 360 mm', 'aio', 55, 360, 330),
    Cl('Corsair', 'Sıvı soğutma 240 mm', 'aio', 55, 240, 250), Cl('Corsair', 'Sıvı soğutma 280 mm', 'aio', 55, 280, 280), Cl('Corsair', 'Sıvı soğutma 360 mm', 'aio', 55, 360, 330),
    Cl('NZXT', 'Sıvı soğutma 240 mm', 'aio', 55, 240, 250), Cl('NZXT', 'Sıvı soğutma 280 mm', 'aio', 55, 280, 280), Cl('NZXT', 'Sıvı soğutma 360 mm', 'aio', 55, 360, 330),
    Cl('Thermalright', 'Hava soğutucu · çift kule 160 mm', 'air', 160, 0, 260), Cl('Thermalright', 'Hava soğutucu · tek kule 154 mm', 'air', 154, 0, 180),
    Cl('Scythe', 'Hava soğutucu · tek kule 154 mm', 'air', 154, 0, 200), Cl('ID-Cooling', 'Hava soğutucu · tek kule 145 mm', 'air', 145, 0, 150), Cl('ID-Cooling', 'Sıvı soğutma 240 mm', 'aio', 55, 240, 250),
    Cl('Lian Li', 'Sıvı soğutma 360 mm', 'aio', 55, 360, 330), Cl('MSI', 'Sıvı soğutma 240 mm', 'aio', 55, 240, 250), Cl('Gigabyte', 'Sıvı soğutma 360 mm', 'aio', 55, 360, 330),
    Cl('Thermaltake', 'Sıvı soğutma 360 mm', 'aio', 55, 360, 320), Cl('Zalman', 'Hava soğutucu · tek kule 150 mm', 'air', 150, 0, 150)
  ];

  /* ---------------- Kasalar ---------------- */
  const CASE_BRANDS = ['NZXT', 'Corsair', 'Lian Li', 'Fractal Design', 'Cooler Master', 'Phanteks', 'DeepCool', 'Thermaltake', 'Montech', 'Antec', 'MSI', 'be quiet!', 'Zalman', 'Aerocool', 'Gamdias'];
  const CASE_TYPES = [
    { n: 'Büyük kule (ATX)', ff: 'ATX', w: 235, h: 520, d: 500, cool: 185, gpu: 400, rad: [120, 140, 240, 280, 360, 420] },
    { n: 'Orta kule (ATX)', ff: 'ATX', w: 215, h: 470, d: 440, cool: 165, gpu: 340, rad: [120, 140, 240, 280, 360] },
    { n: 'Orta kule dar (ATX)', ff: 'ATX', w: 200, h: 440, d: 410, cool: 160, gpu: 320, rad: [120, 240, 280] },
    { n: 'Mikro ATX kule', ff: 'mATX', w: 205, h: 400, d: 395, cool: 160, gpu: 330, rad: [120, 240] },
    { n: 'Mini ITX küp', ff: 'ITX', w: 190, h: 300, d: 360, cool: 70, gpu: 310, rad: [120, 240] },
    { n: 'Mini ITX ince', ff: 'ITX', w: 150, h: 280, d: 340, cool: 47, gpu: 250, rad: [] }
  ];
  HW.cases = [];
  for (const br of CASE_BRANDS) CASE_TYPES.forEach((t, i) => {
    if (br === 'Gamdias' && i > 3) return;
    HW.cases.push({ id: 'z' + HW.cases.length, kind: 'case', brand: br, name: t.n, ff: t.ff, w: t.w, h: t.h, d: t.d, maxCooler: t.cool, maxGpu: t.gpu, rads: t.rad });
  });

  /* ---------------- Güç kaynakları ve depolama ---------------- */
  HW.psus = [];
  for (const br of ['Corsair', 'Seasonic', 'be quiet!', 'Cooler Master', 'MSI', 'Thermaltake', 'FSP', 'Antec', 'Gigabyte', 'Enermax', 'XPG', 'Deepcool'])
    for (const w of [300, 400, 450, 500, 550, 600, 650, 750, 850, 1000, 1200, 1600]) {
      if (br === 'Seasonic' && w < 450) continue;
      HW.psus.push({ id: 'p' + HW.psus.length, kind: 'psu', brand: br, name: w + ' W güç kaynağı', watt: w });
    }
  HW.storages = [];
  const ST = [['HDD', 500, 28], ['HDD', 1000, 30], ['HDD', 2000, 30], ['HDD', 4000, 30], ['SATA SSD', 120, 70], ['SATA SSD', 240, 72], ['SATA SSD', 480, 75], ['SATA SSD', 960, 75], ['SATA SSD', 2000, 75],
    ['NVMe SSD', 250, 92], ['NVMe SSD', 500, 96], ['NVMe SSD', 1000, 100], ['NVMe SSD', 2000, 100], ['NVMe SSD', 4000, 100]];
  for (const br of ['Samsung', 'Western Digital', 'Seagate', 'Kingston', 'Crucial', 'SanDisk', 'Toshiba', 'ADATA', 'Lexar', 'Sabrent', 'Corsair', 'TeamGroup'])
    for (const [t, gb, sc] of ST) {
      if (t === 'HDD' && !['Seagate', 'Western Digital', 'Toshiba'].includes(br)) continue;
      if (br === 'Seagate' && t !== 'HDD' && t !== 'NVMe SSD') continue;
      HW.storages.push({ id: 's' + HW.storages.length, kind: 'storage', brand: br, name: `${t} ${gb >= 1000 ? gb / 1000 + ' TB' : gb + ' GB'}`, type: t, gb, score: sc });
    }

  /* ---------------- Uyum denetimi ---------------- */
  const FF_RANK = { ITX: 0, mATX: 1, ATX: 2 };
  HW.check = function (sel) {
    const err = [], warn = [], ok = [];
    const { cpu, board, ram, gpu, cooler, cs, psu, storage } = sel;
    if (cpu && board) (cpu.socket === board.socket ? ok : err).push(cpu.socket === board.socket ? `İşlemci ve anakart soketi uyumlu (${cpu.socket}).` : `Soket uyumsuz: işlemci ${cpu.socket}, anakart ${board.socket}.`);
    if (ram && board) (ram.type === board.ram ? ok : err).push(ram.type === board.ram ? `Bellek türü uyumlu (${ram.type}).` : `Bellek türü uyumsuz: anakart ${board.ram}, seçilen bellek ${ram.type}.`);
    if (ram && board && ram.mods > board.slots) err.push(`Bellek modül sayısı fazla: kit ${ram.mods} modül, anakartta ${board.slots} yuva var.`);
    if (board && cs) {
      if (FF_RANK[board.ff] > FF_RANK[cs.ff]) err.push(`Anakart (${board.ff}) bu kasaya (${cs.ff}) sığmaz.`);
      else ok.push(`Anakart kasaya sığar (${board.ff} / ${cs.ff}).`);
    }
    if (cooler && cpu) {
      if (!cooler.sockets.includes(cpu.socket)) err.push(`Soğutucu ${cpu.socket} soketini desteklemiyor.`);
      else if (cooler.type === 'stock' && !cpu.stock) warn.push('Bu işlemcinin kutusunda soğutucu gelmez; ayrı soğutucu seçmen gerekir.');
      else if (cooler.type === 'stock' && cpu.tdp > 105) warn.push('Kutu içi soğutucu bu işlemci için yetersiz kalır.');
      else if (cooler.tdp < cpu.tdp) warn.push(`Soğutucu bu işlemciyi (${cpu.tdp} W) zor taşır.`);
    }
    if (cooler && cs) {
      if (cooler.type === 'air' || cooler.type === 'stock') { if (cooler.height > cs.maxCooler) err.push(`Soğutucu yüksekliği (${cooler.height} mm) kasanın sınırını (${cs.maxCooler} mm) aşıyor.`); }
      else if (cooler.type === 'aio' && !cs.rads.includes(cooler.rad)) err.push(`Kasa ${cooler.rad} mm radyatörü desteklemiyor.`);
    }
    if (gpu && cs && gpu.len > cs.maxGpu) err.push(`Ekran kartı uzunluğu (${gpu.len} mm) kasanın sınırını (${cs.maxGpu} mm) aşıyor.`);
    if (cpu && !cooler) warn.push('Soğutucu seçilmedi.');
    if (psu && (gpu || cpu)) {
      const need = Math.round(((gpu ? gpu.tdp : 0) + (cpu ? cpu.tdp : 0) + 120) * 1.15 / 50) * 50;
      if (psu.watt < need) err.push(`Güç kaynağı yetersiz: yaklaşık ${need} W gerekir, seçilen ${psu.watt} W.`);
      else ok.push(`Güç kaynağı yeterli (en az ~${need} W gerekir).`);
    }
    return { err, warn, ok };
  };

  /* ---------------- Puanlama ---------------- */
  const sat = (x, k) => Math.max(0, Math.min(100, 100 * (1 - Math.exp(-x / k))));
  HW.score = function (sel) {
    const { cpu, ram, gpu, storage } = sel;
    const gp = gpu ? sat(gpu.perf, 200) : null;
    const cp = cpu ? sat(cpu.perf, 90) : null;
    let rp = null;
    if (ram) {
      const base = ram.gb >= 32 ? 100 : ram.gb >= 16 ? 85 : ram.gb >= 8 ? 60 : 20;
      rp = Math.min(100, base * (ram.type === 'DDR3' ? 0.85 : ram.type === 'DDR5' ? 1.05 : 1) * (ram.mods === 1 ? 0.9 : 1));
    }
    const sp = storage ? storage.score : 30;
    if (gp == null || cp == null || rp == null) return null;
    let total = 0.55 * gp + 0.25 * cp + 0.15 * rp + 0.05 * sp;
    if (ram.gb < 4) total = Math.min(total, 24);
    return { total: Math.max(0, Math.min(100, total)), gp, cp, rp, sp };
  };
  HW.band = function (p) {
    if (p < 25) return { k: 'yetersiz', n: 'Yetersiz', c: '#f87171', t: 'Çalışırsın, ancak Akıcı Mod zorlanır. Bu donanımda Lite Mod iş görür; harita açılır ve temel katmanlar rahat izlenir.' };
    if (p < 50) return { k: 'normal', n: 'Normal', c: '#fbbf24', t: 'Akıcı Modda zaman zaman takılma yaşanabilir (özellikle yoğun katmanlarda ve uzaklaştırılmış haritada). Lite Mod rahat çalışır.' };
    if (p < 75) return { k: 'akici', n: 'Akıcı', c: '#34d399', t: 'Akıcı Mod rahat çalışır. Lite Mod hiç kasmaz; parçacık ve geçiş animasyonları sorunsuz oynar.' };
    return { k: 'full', n: 'Full', c: '#2dd4ff', t: 'Akıcı Mod da Lite Mod da sorunsuz açılır. Tüm katmanlar ve animasyonlar en yüksek kalitede çalışır.' };
  };

  /* ---------------- Telefonlar: [marka, model, RAM GB, işlemci çıkış yılı] ---------------- */
  const P = (b, m, r, y) => ({ brand: b, model: m, ram: r, year: y });
  HW.phones = [
    P('Apple', 'iPhone 8', 2, 2017), P('Apple', 'iPhone X', 3, 2017), P('Apple', 'iPhone XR', 3, 2018), P('Apple', 'iPhone XS', 4, 2018), P('Apple', 'iPhone 11', 4, 2019), P('Apple', 'iPhone 11 Pro', 4, 2019),
    P('Apple', 'iPhone SE (2. nesil)', 3, 2019), P('Apple', 'iPhone 12 mini', 4, 2020), P('Apple', 'iPhone 12', 4, 2020), P('Apple', 'iPhone 12 Pro', 6, 2020), P('Apple', 'iPhone 13', 4, 2021), P('Apple', 'iPhone 13 Pro', 6, 2021),
    P('Apple', 'iPhone SE (3. nesil)', 4, 2021), P('Apple', 'iPhone 14', 6, 2021), P('Apple', 'iPhone 14 Pro', 6, 2022), P('Apple', 'iPhone 15', 6, 2023), P('Apple', 'iPhone 15 Pro', 8, 2023),
    P('Apple', 'iPhone 16', 8, 2024), P('Apple', 'iPhone 16 Pro', 8, 2024), P('Apple', 'iPhone 17', 8, 2025),
    P('Samsung', 'Galaxy S8', 4, 2017), P('Samsung', 'Galaxy S9', 4, 2018), P('Samsung', 'Galaxy S10', 8, 2019), P('Samsung', 'Galaxy S20', 8, 2020), P('Samsung', 'Galaxy S21', 8, 2020), P('Samsung', 'Galaxy S22', 8, 2022),
    P('Samsung', 'Galaxy S23', 8, 2023), P('Samsung', 'Galaxy S24', 8, 2024), P('Samsung', 'Galaxy S25', 12, 2025), P('Samsung', 'Galaxy A10', 2, 2019), P('Samsung', 'Galaxy A12', 4, 2020), P('Samsung', 'Galaxy A13', 4, 2021),
    P('Samsung', 'Galaxy A32', 4, 2020), P('Samsung', 'Galaxy A52', 6, 2020), P('Samsung', 'Galaxy A54', 6, 2022), P('Samsung', 'Galaxy A15', 4, 2023), P('Samsung', 'Galaxy A35', 6, 2024), P('Samsung', 'Galaxy M31', 6, 2019),
    P('Xiaomi', 'Redmi 9A', 2, 2020), P('Xiaomi', 'Redmi 9', 4, 2020), P('Xiaomi', 'Redmi Note 8', 4, 2019), P('Xiaomi', 'Redmi Note 9', 4, 2020), P('Xiaomi', 'Redmi Note 10', 4, 2020), P('Xiaomi', 'Redmi Note 11', 4, 2021),
    P('Xiaomi', 'Redmi Note 12', 6, 2022), P('Xiaomi', 'Redmi Note 13', 6, 2023), P('Xiaomi', 'Redmi 12', 4, 2023), P('Xiaomi', 'POCO X3 Pro', 6, 2021), P('Xiaomi', 'POCO F5', 8, 2023), P('Xiaomi', 'Xiaomi 12', 8, 2021), P('Xiaomi', 'Xiaomi 13', 8, 2022), P('Xiaomi', 'Xiaomi 14', 12, 2023),
    P('Huawei', 'P20 Lite', 4, 2018), P('Huawei', 'P30', 6, 2019), P('Huawei', 'Mate 20', 6, 2018), P('Huawei', 'Y6 (2019)', 2, 2019), P('Huawei', 'Nova 9', 8, 2020),
    P('Oppo', 'A15', 3, 2019), P('Oppo', 'A54', 4, 2020), P('Oppo', 'Reno 5', 8, 2020), P('Oppo', 'Reno 8', 8, 2022), P('Oppo', 'A78', 8, 2022),
    P('Realme', 'C11', 2, 2020), P('Realme', 'C21', 3, 2019), P('Realme', '8', 6, 2020), P('Realme', 'GT Neo 3', 8, 2022), P('Realme', 'C55', 6, 2022),
    P('OnePlus', '6T', 6, 2018), P('OnePlus', '8', 8, 2020), P('OnePlus', '9', 8, 2020), P('OnePlus', '11', 8, 2022), P('OnePlus', 'Nord CE 3 Lite', 8, 2022),
    P('Google', 'Pixel 3', 4, 2018), P('Google', 'Pixel 4a', 6, 2019), P('Google', 'Pixel 6', 8, 2021), P('Google', 'Pixel 7', 8, 2022), P('Google', 'Pixel 8', 8, 2023), P('Google', 'Pixel 9', 12, 2024),
    P('Vivo', 'Y20', 3, 2019), P('Vivo', 'V21', 8, 2020), P('Vivo', 'Y36', 8, 2022), P('Honor', '8X', 4, 2018), P('Honor', 'X8', 6, 2021), P('Honor', 'Magic5 Lite', 6, 2022),
    P('Motorola', 'Moto G8', 4, 2019), P('Motorola', 'Moto G31', 4, 2020), P('Motorola', 'Moto G73', 8, 2022), P('Nokia', 'G20', 4, 2019), P('Nokia', '5.3', 4, 2019), P('Tecno', 'Spark 10', 8, 2021), P('Infinix', 'Hot 20', 4, 2021),
    P('General Mobile', 'GM 8', 4, 2018), P('Casper', 'Via M4', 4, 2019), P('Casper', 'Via X30', 8, 2022), P('Reeder', 'S19 Max Pro', 4, 2019), P('Reeder', 'P13 Blue Max', 4, 2019)
  ];
  HW.phoneVerdict = function (ram, year) {
    if (ram >= 4 && year >= 2020) return { ok: 1, mode: 'Akıcı', t: 'Akıcı Mod çalışır (en az 4 GB RAM ve 2020 ve sonrası çıkışlı işlemci koşulu karşılanıyor).' };
    const why = [];
    if (ram < 4) why.push(`RAM ${ram} GB (en az 4 GB gerekir)`);
    if (year < 2020) why.push(`işlemci ${year} çıkışlı (2020 ve sonrası gerekir)`);
    return { ok: 0, mode: 'Lite', t: 'Akıcı Mod için yetersiz: ' + why.join(', ') + '. Bu cihazda Lite Mod çalışır.' };
  };

  window.HW = HW;
})();
