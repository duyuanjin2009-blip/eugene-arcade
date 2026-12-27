'use strict';
(() => {
  function event(type, query = '') {
    const params = new URLSearchParams({type});
    if (query) params.set('q', query.slice(0, 90));
    const endpoint = '/en/metrics.php?' + params;
    if (navigator.sendBeacon) navigator.sendBeacon(endpoint);
    else fetch(endpoint, {method: 'POST', keepalive: true}).catch(() => {});
  }
  function once(type) {
    try {
      const key = 'hai-en-' + type;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
      event(type);
    } catch (_) { /* Storage is optional. */ }
  }
  once('visit');
  if (document.body.dataset.zero === '1') event('miss', new URLSearchParams(location.search).get('search') || '');
  function trackClick(e) {
    if (e.type === 'auxclick' && e.button !== 1) return;
    const link = e.target.closest('a[data-play],a[data-random]');
    if (!link) return;
    once('started');
    if (!link.dataset.play) return;
    const form = new URLSearchParams({game_name: link.dataset.play,game_id:link.dataset.id});
    if (navigator.sendBeacon) navigator.sendBeacon('/update_clicks.php', form);
    else fetch('/update_clicks.php', {method: 'POST', body: form, keepalive: true}).catch(() => {});
  }
  document.addEventListener('click', trackClick);
  document.addEventListener('auxclick', trackClick);
})();


const root=document.documentElement;
try {root.dataset.theme=localStorage.getItem('hai-en-theme') || (matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');}catch(e){}
document.getElementById('theme').onclick=()=>{root.dataset.theme=root.dataset.theme==='light'?'dark':'light';try{localStorage.setItem('hai-en-theme',root.dataset.theme)}catch(e){}};
document.addEventListener('click',e=>{const btn=e.target.closest('[data-step]');if(btn){const row=btn.closest('.row').querySelector('.track');row.scrollBy({left:Number(btn.dataset.step)*row.clientWidth,behavior:'smooth'});}});
