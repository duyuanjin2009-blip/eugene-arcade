
// 保持 HTML 链接稳定，仅在用户激活随机按钮时更换 seed。
document.querySelectorAll('[data-random-sort]').forEach(function (a) {
  function refreshSeed() {
    var u = new URL(a.href, location.href);
    u.searchParams.set('seed', Math.floor(Math.random() * 999999) + 1);
    a.href = u.href;
  }
  a.addEventListener('click', refreshSeed);
  a.addEventListener('auxclick', function (event) {
    if (event.button === 1) refreshSeed();
  });
});
// 点击计数（沿用原接口）
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a.gc'); if (!a) return;
  try { var b = new URLSearchParams(); b.set('game_name', a.dataset.name); if(a.dataset.id)b.set('game_id',a.dataset.id);
    if (navigator.sendBeacon) navigator.sendBeacon('/update_clicks.php', b);
    else fetch('/update_clicks.php', { method: 'POST', body: b, keepalive: true });
  } catch (_) {}
});
// 横滑行：左右按钮 + 滑到末尾自动加载该分类后续游戏，直到全部加载完
var BASE = '/';
document.querySelectorAll('.row').forEach(function (row) {
  var t = row.querySelector('.track'), moreCard = t.querySelector('.more-card');
  var prev = row.querySelector('[data-dir="-1"]'), next = row.querySelector('[data-dir="1"]');
  var busy = false, done = false;
  function nearEnd() { return t.scrollLeft + t.clientWidth >= t.scrollWidth - t.clientWidth * 0.6; }
  function upd() { if (prev) prev.disabled = t.scrollLeft <= 2; if (next) next.disabled = done && t.scrollLeft + t.clientWidth >= t.scrollWidth - 2; }
  function load() {
    if (busy || done) return Promise.resolve();
    busy = true;
    var ph = document.createElement('div'); ph.className = 'loading-card'; ph.textContent = '加载中…'; t.insertBefore(ph, moreCard);
    var q = new URLSearchParams({ ajax: 'row', cat: row.dataset.cat, sort: row.dataset.sort, offset: row.dataset.offset, limit: 12 });
    return fetch(BASE + '?' + q).then(function (r) { return r.json(); }).then(function (d) {
      ph.remove();
      if (d.html) moreCard.insertAdjacentHTML('beforebegin', d.html);
      row.dataset.offset = +row.dataset.offset + (d.n || 0);
      done = !!d.done;
    }).catch(function () { ph.remove(); }).finally(function () { busy = false; upd(); });
  }
  if (next) next.onclick = function () {
    var go = function () { t.scrollBy({ left: t.clientWidth * 0.9, behavior: 'smooth' }); };
    if (!done && nearEnd()) load().then(go); else go();
  };
  if (prev) prev.onclick = function () { t.scrollBy({ left: -t.clientWidth * 0.9, behavior: 'smooth' }); };
  t.addEventListener('scroll', function () { if (nearEnd()) load(); upd(); }, { passive: true });
  upd();
});
// 鼠标拖动横向滚动（系列标签、游戏行）；拖动后不触发点击
function dragScroll(el) {
  var down = false, moved = false, sx = 0, sl = 0;
  el.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    down = true; moved = false; sx = e.clientX; sl = el.scrollLeft;
  });
  addEventListener('pointermove', function (e) {
    if (!down) return;
    var dx = e.clientX - sx;
    if (!moved && Math.abs(dx) > 5) { moved = true; el.classList.add('dragging'); }
    if (moved) { el.scrollLeft = sl - dx; e.preventDefault(); }
  });
  addEventListener('pointerup', function () {
    if (!down) return; down = false;
    if (moved) { el.classList.remove('dragging'); setTimeout(function () { moved = false; }, 0); }
  });
  el.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  el.addEventListener('dragstart', function (e) { e.preventDefault(); });
}
document.querySelectorAll('.chips,.track').forEach(dragScroll);
// 系列标签：鼠标滚轮也能横向滚动
document.querySelectorAll('.chips').forEach(function (el) {
  el.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    var max = el.scrollWidth - el.clientWidth; if (max <= 0) return;
    if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max)) return;
    el.scrollLeft += e.deltaY; e.preventDefault();
  }, { passive: false });
});
// 主题
var topMsgBtn = document.getElementById('hy-top-msg');
if (topMsgBtn && topMsgBtn.getAttribute('href') === '#hy-comments') {
  topMsgBtn.addEventListener('click', function (e) {
    var target = document.getElementById('hy-comments');
    if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
}
document.getElementById('themeBtn').onclick = function () {
  var h = document.documentElement, t = h.dataset.theme === 'dark' ? 'light' : 'dark';
  h.dataset.theme = t; try { localStorage.setItem('hy-theme', t); } catch (_) {}
};
// 顶栏阴影
var top_ = document.getElementById('top');
addEventListener('scroll', function () { top_.classList.toggle('scrolled', scrollY > 4); }, { passive: true });
// 手机提示条（可关闭，关闭后不再显示）
var tip = document.getElementById('mTip');
if (tip) { try { if (!localStorage.getItem('hy-tip-closed')) tip.hidden = false; } catch (_) { tip.hidden = false; }
  document.getElementById('mTipClose').onclick = function () { tip.remove(); try { localStorage.setItem('hy-tip-closed', '1'); } catch (_) {} }; }
// 当前分类标签滚到可见位置
var on = document.querySelector('.catbar a.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
