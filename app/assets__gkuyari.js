/* GakMaps · çatışma uyarısı: siren, ekran uyarısı ve tarayıcı bildirimi (sayfa kapalıyken de çalışır).
   Siren: gerçek sivil savunma sireni kaydı, guitarguy1985 (CC0, freesound.org/people/guitarguy1985/sounds/54084). */
(function () {
  'use strict';
  const U = 'https://fooomakmkcyunxhhrdus.supabase.co', K = 'sb_publishable_NEdom2JneMddDeDJcerOpA_GQUeGkwd', esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const oku = (k, v) => { try { const x = localStorage.getItem(k); return x == null ? v : x; } catch (_) { return v; } }, yaz = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  let ses = null, siren = oku('gk_siren', '1') === '1', abo = null, bek = 0, bant = null, gor = new Set(oku('gk_uyari', '').split(',').filter(Boolean)); const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), tek = matchMedia('(display-mode: standalone)').matches || navigator.standalone, var_ = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const kayit = () => navigator.serviceWorker.getRegistration().then(r => r || navigator.serviceWorker.register('/sw.js')).then(() => navigator.serviceWorker.ready), taze = () => { try { window.GKOPS && GKOPS._.DN && GKOPS._.DN.mod === 'aktif' && !GKOPS._.DN.sel && GKOPS._.DN.liste(); } catch (_) {} };
  if (var_) navigator.serviceWorker.getRegistration().then(r => r && r.pushManager.getSubscription()).then(s => { abo = s || null; taze(); }).catch(() => {});
  const rpc = (s, c) => { const j = s.toJSON(); return fetch(U + '/rest/v1/rpc/gk_abone', { method: 'POST', headers: { apikey: K, 'content-type': 'application/json' }, body: JSON.stringify({ e: s.endpoint, p: j.keys.p256dh, a: j.keys.auth, cikar: !!c }) }).then(r => r.json()).then(v => v === true); };
  const G = window.GKUYARI = {
    get siren() { return siren; }, set siren(v) { siren = !!v; yaz('gk_siren', siren ? '1' : '0'); if (!siren) G.dur(); }, get calan() { return !!(ses && !ses.paused); }, get abo() { return abo; },
    durum() { if (bek) return 'bekle'; if (!var_) return ios && !tek ? 'ios' : 'yok'; if (Notification.permission === 'denied') return 'engel'; return abo && Notification.permission === 'granted' ? 'acik' : 'kapali'; },
    async ac(vk) {
      if (G.durum() === 'ios') return 'iPhone ve iPad’de önce Paylaş menüsünden “Ana Ekrana Ekle”yi seç, sonra GakMaps’i oradan açıp bu düğmeye bas.'; if (G.durum() === 'engel') return 'Bu site için bildirimler engellenmiş. Adres çubuğundaki site ayarlarından izin ver.';
      bek = 1; try { const i = await Notification.requestPermission(); if (i !== 'granted') return 'Bildirim izni verilmedi.'; const r = await kayit(); if (!vk) vk = (await fetch(U + '/storage/v1/object/public/canli/aktif.json').then(x => x.json())).vk; const b = Uint8Array.from(atob(vk.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); const s = await r.pushManager.getSubscription() || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b }); if (!await rpc(s)) { await s.unsubscribe(); return 'Bildirim kaydı alınamadı, yeniden dene.'; } abo = s; return 'Bir dakika içinde deneme bildirimi gelecek.'; } catch (e) { console.warn('bildirim', e && e.message || e); return 'Bildirimler açılamadı, yeniden dene.'; } finally { bek = 0; }
    },
    async birak() { if (!abo) return; const s = abo; abo = null; try { await rpc(s, 1); await s.unsubscribe(); } catch (_) {} },
    cal() { if (!ses) { ses = new Audio('/assets/gk-ses-siren.m4a'); ses.volume = .85; ses.addEventListener('ended', taze); ses.addEventListener('pause', taze); } ses.currentTime = 0; return ses.play().then(() => 1, () => 0); },
    dur() { if (ses) { ses.pause(); ses.currentTime = 0; } },
    uyar(a) { if (gor.has(a.id)) return; gor.add(a.id); yaz('gk_uyari', [...gor].slice(-40).join(',')); if (siren) G.cal(); ekran(a); }, _: { bak }
  };
  function ekran(a) {
    if (!bant) { const st = document.createElement('style'); st.textContent = '#gkUy{position:fixed;left:50%;top:calc(var(--topbar-h,60px) + 10px);transform:translateX(-50%);z-index:5200;width:min(520px,calc(100vw - 20px));background:#7d0f1c;color:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 12px 40px rgba(0,0,0,.55);font:14px/1.45 system-ui,sans-serif;display:none}#gkUy.on{display:block}#gkUy b{display:block;font-size:17px;line-height:1.25}#gkUy p{margin:4px 0 12px;color:#ffe1e4}#gkUy div{display:flex;gap:8px;flex-wrap:wrap}#gkUy button{font:inherit;font-weight:700;border:0;border-radius:9px;padding:10px 14px;min-height:44px;cursor:pointer;background:#fff;color:#5d0812}#gkUy button+button{background:#9c2432;color:#fff}'; document.head.appendChild(st); bant = document.createElement('div'); bant.id = 'gkUy'; bant.setAttribute('role', 'alert'); document.body.appendChild(bant); bant.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.g) goster(); G.dur(); bant.classList.remove('on'); }); }
    bant.innerHTML = `<b>${esc(a.ad)}: çatışma uyarısı</b><p>Son bir saatte ${+a.n} haber sitesi saldırı ya da çatışma haberi geçti.${a.h && a.h[0] ? ' “' + esc(a.h[0][0]) + '”' : ''}</p><div><button type="button" data-g="1">Haritada göster</button><button type="button">Kapat</button></div>`; bant.classList.add('on');
  }
  function goster() { if (!window.GKOPS) return; if (!GKOPS.on) GKOPS.toggle(); GKOPS._.ac('aktif'); }
  /* sayfa açıkken dakikada bir küçük uyarı dosyasına bakılır */
  async function bak() { if (document.hidden) return; try { const j = await fetch(U + '/storage/v1/object/public/canli/uyari.json?m=' + Math.floor(Date.now() / 60000)).then(r => r.ok ? r.json() : null); if (j) for (const a of j.a) if (!a.g && Date.now() / 1000 - a.t < 2700) G.uyar(a); } catch (_) {} }
  setInterval(bak, 60000); setTimeout(bak, 6000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { const d = e.data || {}; if (d.gk === 'uyari') bak(); else if (d.gk === 'git') goster(); });
  if (location.hash === '#aktif') { const t0 = Date.now(), t = setInterval(() => { if (window.GKOPS && typeof map !== 'undefined' && map && typeof GLB !== 'undefined' && GLB.on) { clearInterval(t); history.replaceState(history.state, '', location.pathname + location.search); goster(); } else if (Date.now() - t0 > 30000) clearInterval(t); }, 300); }
})();
