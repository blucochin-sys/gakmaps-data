/* GakMaps 3B: doku üretim işçisi */
import { dokuHam } from './s3-mat.js';
let sira = Promise.resolve();
onmessage = e => { const m = e.data; sira = sira.then(async () => { try { const [r, b] = await dokuHam(m.tur, m.ad, m.low); postMessage({ no: m.no, r }, b); } catch (x) { console.warn('doku işçisi', x); postMessage({ no: m.no }); } }); };
