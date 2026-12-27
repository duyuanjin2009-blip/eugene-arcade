/*!
 * 首页悬停播放游戏视频（由游戏后台生成，视频清单在 /img/moyu/videos.json）
 * 鼠标移到游戏卡片上才加载并播放视频，移开恢复静态封面；没有视频的游戏不受影响。
 */
(function () {
  if (!window.fetch || matchMedia('(hover: none)').matches) return;   // 手机等不能悬停的设备不加载
  var manifest = null, loading = null;
  function load() {
    if (!loading) loading = fetch('/img/moyu/videos.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (j) { manifest = j || {}; return manifest; });
    return loading;
  }
  function keyOf(img) {
    try {
      var u = new URL(img.getAttribute('data-cover') || img.currentSrc || img.src, location.href);
      return u.host === location.host ? u.pathname.replace(/^\//, '') : null;
    } catch (e) { return null; }
  }
  function attach(card) {
    var img = card.querySelector('img.game-img');
    if (!img || card._hv) return null;
    var src = manifest[keyOf(img)];
    card._hv = { none: !src };
    if (!src) return card._hv;
    var box = img.parentElement;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    if (getComputedStyle(box).display === 'inline') box.style.display = 'block';
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = src;
    v.setAttribute('aria-hidden', 'true');
    v.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:' + img.offsetHeight + 'px;object-fit:cover;' +
      'border-radius:' + getComputedStyle(img).borderRadius + ';opacity:0;transition:opacity .25s;pointer-events:none;';
    img.insertAdjacentElement('afterend', v);
    card._hv.video = v;
    return card._hv;
  }
  document.addEventListener('mouseover', function (e) {
    var card = e.target.closest && e.target.closest('.card, .gc');
    if (!card || !card.querySelector('img.game-img')) return;
    card._hover = true;
    load().then(function () {
      var hv = card._hv || attach(card);
      if (!hv || hv.none || !card._hover) return;
      var p = hv.video.play();
      if (p && p.catch) p.catch(function () {});
      hv.video.style.opacity = '1';
    });
  });
  document.addEventListener('mouseout', function (e) {
    var card = e.target.closest && e.target.closest('.card, .gc');
    if (!card || (e.relatedTarget && card.contains(e.relatedTarget))) return;
    card._hover = false;
    if (card._hv && card._hv.video) { card._hv.video.style.opacity = '0'; card._hv.video.pause(); }
  });
})();
