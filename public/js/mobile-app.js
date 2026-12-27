/*!
 * 我的游戏大全 · 手机端方案 C（类 TapTap 左图右文发现流 + 3 Tab）
 * - 桌面端 (>=768px) 直接跳过，0 网络请求、0 DOM 改动
 * - 手机端：1 行极简顶栏 + 3 大 Tab（手机必玩 / 全部上新 / 排行榜）
 * - 复用站内 device-manual.php 双端标记 + game-descs.json 玩法简介 + hy-rank.js 实时排行榜
 * - 纯电脑游戏自动标注「需键鼠 / 仅PC」，点击弹出防踩坑底部抽屉（支持一键复制链接）
 */
(function () {
  'use strict';
  if (!window.matchMedia || !matchMedia('(max-width: 767.98px)').matches) return;
  if (window.__HY_MOBILE_C__) return;
  window.__HY_MOBILE_C__ = true;

  var BASE = window.BASE || '/';
  var IS_HOME = ['/', '/index.php'].includes(location.pathname) && !new URLSearchParams(location.search).get('category') && !new URLSearchParams(location.search).get('search');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function trackClick(name,id) {
    if (!name) return;
    try {
      var b = new URLSearchParams();
      b.set('game_name', name); if(id)b.set('game_id',id);
      if (navigator.sendBeacon) navigator.sendBeacon('/update_clicks.php', b);
      else fetch('/update_clicks.php', { method: 'POST', body: b, keepalive: true });
    } catch (_) {}
  }

  // ===== 1. 注入手机端方案 C 专属样式（仅 <=767.98px） =====
  function injectStyles() {
    if (document.getElementById('hy-mobile-c-css')) return;
    var st = document.createElement('style');
    st.id = 'hy-mobile-c-css';
    st.textContent =
      '@media(max-width:767.98px){' +
        /* 彻底隐藏挡住分类条的粉色悬浮排行榜按钮 */
        '#hy-rk-reopen{display:none!important}' +
        /* 顶栏 1 行极简重排 */
        '.top{background:var(--panel);border-bottom:1px solid var(--line)}' +
        '.top-in{height:50px!important;padding:0 12px!important;flex-wrap:nowrap!important;gap:8px!important}' +
        '.top-in .brand{display:flex!important;align-items:center;gap:3px;font-size:15.5px!important;font-weight:800;white-space:nowrap;flex:none}' +
        '.top-in .brand small{display:none!important}' +
        '.top-in .search{flex:1!important;order:0!important;max-width:none!important}' +
        '.top-in .search input{height:34px!important;font-size:13px!important;padding:0 36px 0 12px!important;background:var(--panel-2)!important}' +
        '.top-in .search button{width:28px!important;height:28px!important;top:3px!important;right:3px!important;font-size:12px!important}' +
        '.top-actions{display:none!important}' +
        '#hy-m-menu-btn{width:34px;height:34px;border-radius:50%;border:1px solid var(--line);background:var(--panel-2);color:var(--text);display:grid;place-items:center;font-size:16px;flex:none;padding:0;cursor:pointer}' +
        /* 首页隐藏旧的拥挤区块（保留 inline .ad 位于发现流下方，避免 AdSense availableWidth=0 报错且保住移动端广告收益） */
        'body.hy-mc-home .catbar,body.hy-mc-home .hero,body.hy-mc-home .tip,body.hy-mc-home .chips,' +
        'body.hy-mc-home main.wrap > section.row{display:none!important}' +
        /* 非首页隐藏旧 chips，保留精简 catbar */
        'body:not(.hy-mc-home) .chips{display:none!important}' +
        'body:not(.hy-mc-home) .catbar{padding:4px 12px 8px!important}' +
        /* 3 大原生 App Tab */
        '.mc-tabs{display:grid;grid-template-columns:repeat(3,1fr);background:var(--panel);border-top:1px solid color-mix(in srgb,var(--line) 60%,transparent)}' +
        '.mc-tabs button{border:0;background:transparent;padding:10px 4px;font-size:13.5px;font-weight:700;color:var(--muted);position:relative;cursor:pointer}' +
        '.mc-tabs button.on{color:var(--pri-2)}' +
        '.mc-tabs button.on::after{content:"";position:absolute;left:22%;right:22%;bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--pri)}' +
        '.mc-tab-n{font-style:normal;font-size:10.5px;font-weight:800;padding:1px 5px;border-radius:999px;background:var(--panel-2);color:var(--muted);margin-left:3px;vertical-align:1px}' +
        '.mc-tabs button.on .mc-tab-n{background:var(--pri-soft);color:var(--pri-2)}' +
        '.mc-stat{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 11px;margin:0 0 9px;border-radius:11px;background:var(--panel);border:1px solid var(--line);font-size:11.5px;color:var(--muted);line-height:1.4}' +
        '.mc-stat b{color:var(--text);font-weight:800}' +
        '.mc-stat .ok{color:#10b981;font-weight:800}' +
        '.mc-stat .tag{flex:none;font-size:10.5px;padding:1px 7px;border-radius:999px;background:rgba(16,185,129,.12);color:#10b981;font-weight:700}' +
        /* 手机端发现流容器 */
        '#hy-mc-root{padding:10px 0 12px}' +
        /* 子分类胶囊横滑条 */
        '.mc-subbar{display:flex;gap:7px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}' +
        '.mc-subbar::-webkit-scrollbar{display:none}' +
        '.mc-sub{flex:none;height:30px;padding:0 11px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--muted);font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;cursor:pointer}' +
        '.mc-sub.on{background:var(--pri);border-color:var(--pri);color:#fff}' +
        /* 今日主打大图卡 */
        '.mc-hero{border-radius:15px;overflow:hidden;border:1px solid var(--line);background:var(--panel);margin-bottom:10px;position:relative}' +
        '.mc-hero-img{position:relative;aspect-ratio:16/9;overflow:hidden;background:var(--panel-2)}' +
        '.mc-hero-img img{width:100%;height:100%;object-fit:cover;display:block}' +
        '.mc-hero-ov{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,12,20,.02) 25%,rgba(10,12,20,.72) 64%,rgba(10,12,20,.97) 78%);display:flex;flex-direction:column;justify-content:flex-end;padding:12px;color:#fff}' +
        '.mc-hero-top{display:flex;align-items:flex-end;justify-content:space-between;gap:10px}' +
        '.mc-hero-badge{display:inline-block;font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;background:rgba(16,185,129,.92);color:#fff;margin-bottom:4px}' +
        '.mc-hero-title{font-size:16.5px;font-weight:800;line-height:1.25}' +
        '.mc-hero-desc{font-size:11.5px;color:#dce4f7;margin-top:4px;line-height:1.42;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
        '.mc-play-lg{flex:none;height:32px;padding:0 14px;border-radius:999px;border:0;background:linear-gradient(135deg,#7c5cff,#b45cff);color:#fff;font-size:12.5px;font-weight:800;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}' +
        /* 左图右文发现流列表卡 */
        '.mc-feed{display:flex;flex-direction:column;gap:9px}' +
        '.mc-item{display:flex;gap:10px;align-items:center;padding:8px;border-radius:14px;background:var(--panel);border:1px solid var(--line);position:relative}' +
        '.mc-item.is-pc .mc-thumb img{filter:saturate(.68) brightness(.9)}' +
        '.mc-thumb{width:102px;aspect-ratio:3/2;border-radius:10px;overflow:hidden;flex:none;position:relative;background:var(--panel-2)}' +
        '.mc-thumb img{width:100%;height:100%;object-fit:cover;display:block}' +
        '.mc-pc-corner{position:absolute;top:4px;left:4px;padding:1px 5px;border-radius:999px;font-size:9px;font-weight:800;background:rgba(15,18,28,.82);color:#fbbf24;border:1px solid rgba(251,191,36,.35)}' +
        '.mc-mid{flex:1;min-width:0}' +
        '.mc-name{font-size:13.5px;font-weight:800;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '.mc-tags{display:flex;gap:4px;flex-wrap:nowrap;overflow:hidden;margin:3px 0}' +
        '.mc-tags span{font-size:9.5px;font-weight:700;padding:1px 6px;border-radius:999px;background:var(--pri-soft);color:var(--pri-2);white-space:nowrap;flex:none}' +
        '.mc-tags span.ok{background:rgba(16,185,129,.14);color:#10b981}' +
        '.mc-tags span.pc{background:rgba(245,158,11,.15);color:#f59e0b}' +
        '.mc-desc{font-size:11.5px;color:var(--muted);line-height:1.38;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
        '.mc-go{flex:none;height:30px;padding:0 12px;border-radius:999px;border:0;background:var(--pri-soft);color:var(--pri-2);font-size:12px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap}' +
        '.mc-go.pc{background:var(--panel-2);color:var(--muted);border:1px solid var(--line)}' +
        '.mc-more-btn{width:100%;height:42px;margin-top:12px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--text);font-size:13.5px;font-weight:700;cursor:pointer}' +
        '.mc-more-btn:disabled{opacity:.6}' +
        '.mc-empty{padding:36px 12px;text-align:center;color:var(--muted);font-size:13px}' +
        /* 排行榜 Tab 内嵌样式 */
        '.mc-rk-games{display:flex;gap:9px;overflow-x:auto;padding:2px 0 12px;scrollbar-width:none}' +
        '.mc-rk-games::-webkit-scrollbar{display:none}' +
        '.mc-rk-g{flex:0 0 128px;border-radius:12px;overflow:hidden;background:var(--panel);border:1px solid var(--line);display:block}' +
        '.mc-rk-g img{width:100%;aspect-ratio:3/2;object-fit:cover;display:block}' +
        '.mc-rk-g b{display:block;padding:6px 8px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '#hy-mc-rank-slot #hy-rk-aside{position:static!important;width:100%!important;top:auto!important;right:auto!important;bottom:auto!important;transform:none!important;opacity:1!important;pointer-events:auto!important;box-shadow:none!important;max-height:none!important}' +
        '#hy-mc-rank-slot #hy-as-hide{display:none!important}' +
        '#hy-mc-rank-slot #hy-rk-aside .as-list{max-height:none!important;overflow:visible!important}' +
        /* 分类/搜索页也升级为左图右文 */
        'body:not(.hy-mc-home) .grid.mc-upgraded{display:flex!important;flex-direction:column!important;gap:9px!important}' +
        /* 底部抽屉（简介 / 防踩坑 / 菜单） */
        '#hy-mc-mask{position:fixed;inset:0;z-index:200;background:rgba(8,10,18,.56);display:none;align-items:flex-end;backdrop-filter:blur(2px)}' +
        '#hy-mc-mask.open{display:flex}' +
        '#hy-mc-sheet{width:100%;max-height:82dvh;overflow-y:auto;background:var(--panel);color:var(--text);border-radius:22px 22px 0 0;padding:10px 16px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -12px 36px rgba(0,0,0,.35);animation:hyMcUp .2s ease}' +
        '@keyframes hyMcUp{from{transform:translateY(24px);opacity:.4}to{transform:translateY(0);opacity:1}}' +
        '.ms-bar{width:38px;height:4px;border-radius:99px;background:var(--line);margin:0 auto 12px}' +
        '.ms-head{display:flex;gap:12px;align-items:center;margin-bottom:12px}' +
        '.ms-head img{width:88px;aspect-ratio:3/2;border-radius:10px;object-fit:cover;flex:none;background:var(--panel-2)}' +
        '.ms-title{font-size:16px;font-weight:800;line-height:1.3}' +
        '.ms-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:5px}' +
        '.ms-tags span{font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--pri-soft);color:var(--pri-2)}' +
        '.ms-tags span.ok{background:rgba(16,185,129,.15);color:#10b981}' +
        '.ms-tags span.pc{background:rgba(245,158,11,.16);color:#f59e0b}' +
        '.ms-warn{background:rgba(245,158,11,.14);color:#f59e0b;border:1px solid rgba(245,158,11,.3);border-radius:12px;padding:9px 11px;font-size:12px;font-weight:700;margin-bottom:11px;line-height:1.48}' +
        '.ms-desc{font-size:13.5px;line-height:1.62;margin:0 0 10px}' +
        '.ms-ctl{font-size:12px;color:var(--muted);background:var(--panel-2);padding:8px 10px;border-radius:10px;margin-bottom:14px;line-height:1.5}' +
        '.ms-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
        '.ms-btns.one{grid-template-columns:1fr}' +
        '.ms-btns button,.ms-btns a{height:42px;border-radius:12px;border:1px solid var(--line);background:var(--panel-2);color:var(--text);font-weight:700;font-size:13.5px;display:inline-flex;align-items:center;justify-content:center;gap:5px;text-decoration:none;cursor:pointer}' +
        '.ms-btns .pri{background:linear-gradient(135deg,#7c5cff,#b45cff);border:0;color:#fff}' +
        '.ms-mgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:14px}' +
        '.ms-mtile{padding:11px 12px;border-radius:12px;background:var(--panel-2);border:1px solid var(--line);display:flex;align-items:center;gap:8px;font-weight:700;font-size:13px;cursor:pointer;text-decoration:none;color:var(--text)}' +
        '.ms-sec-t{font-size:12px;font-weight:700;color:var(--muted);margin:10px 0 8px}' +
        '.ms-chips{display:flex;gap:7px;flex-wrap:wrap}' +
        '.ms-chips a{padding:5px 11px;border-radius:999px;background:var(--panel-2);border:1px solid var(--line);font-size:12px;color:var(--text)}' +
        '#hy-mc-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:260;background:rgba(15,18,28,.94);color:#fff;padding:8px 15px;border-radius:999px;font-size:12.5px;font-weight:600;opacity:0;pointer-events:none;transition:opacity .2s;white-space:nowrap}' +
        '#hy-mc-toast.show{opacity:1}' +
      '}';
    document.head.appendChild(st);
  }

  // ===== 2. 底部抽屉与 Toast =====
  var maskEl, sheetEl, toastEl, toastTimer = 0;
  function ensureOverlays() {
    if (maskEl) return;
    maskEl = document.createElement('div');
    maskEl.id = 'hy-mc-mask';
    sheetEl = document.createElement('div');
    sheetEl.id = 'hy-mc-sheet';
    maskEl.appendChild(sheetEl);
    maskEl.addEventListener('click', function (e) {
      if (e.target === maskEl) closeSheet();
    });
    document.body.appendChild(maskEl);

    toastEl = document.createElement('div');
    toastEl.id = 'hy-mc-toast';
    document.body.appendChild(toastEl);
  }
  function closeSheet() {
    if (maskEl) maskEl.classList.remove('open');
  }
  function showToast(msg) {
    ensureOverlays();
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2000);
  }

  function copyGameUrl(url, name) {
    url=new URL(url,location.href).href;
    var done = function () {
      closeSheet();
      showToast('✅ 已复制《' + name + '》链接，发到电脑浏览器即可畅玩');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(function () {
        fallbackCopy(url); done();
      });
    } else {
      fallbackCopy(url); done();
    }
  }
  function fallbackCopy(txt) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.cssText = 'position:fixed;opacity:0;left:-999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    ta.remove();
  }

  function openGameSheet(g) {
    ensureOverlays();
    var isPc = !g.mobile;
    var tagsHtml = '';
    if (g.cat) tagsHtml += '<span>' + esc(g.cat) + '</span>';
    if (g.zh) tagsHtml += '<span class="ok">中文/已汉化</span>';
    tagsHtml += isPc ? '<span class="pc">💻 需电脑键鼠</span>' : '<span class="ok">📱 手机触屏可玩</span>';

    sheetEl.innerHTML =
      '<div class="ms-bar"></div>' +
      '<div class="ms-head">' +
        '<img src="' + esc(g.thumb) + '" alt="' + esc(g.name) + '">' +
        '<div><div class="ms-title">' + esc(g.name) + '</div><div class="ms-tags">' + tagsHtml + '</div></div>' +
      '</div>' +
      (isPc ? '<div class="ms-warn">⚠️ 该游戏依赖键盘/鼠标操作，手机端直接打开可能无法移动或按键不全，建议复制链接到电脑浏览器畅玩。</div>' : '') +
      '<p class="ms-desc">' + esc(g.desc || '无需下载，打开网页即可畅玩。') + '</p>' +
      (g.ctl ? '<div class="ms-ctl"><b>操作方式：</b>' + esc(g.ctl) + '</div>' : '') +
      '<div class="ms-btns ' + (isPc ? '' : 'one') + '">' +
        (isPc
          ? '<button type="button" class="pri" id="hy-ms-copy">📋 复制链接去电脑玩</button>' +
            '<a id="hy-ms-go" href="' + esc(g.url) + '" target="_blank" rel="noopener">仍然打开试试</a>'
          : '<a class="pri" id="hy-ms-go" href="' + esc(g.url) + '" target="_blank" rel="noopener">▶ 立即在手机上开玩</a>') +
      '</div>';

    var cpBtn = sheetEl.querySelector('#hy-ms-copy');
    if (cpBtn) cpBtn.onclick = function () { copyGameUrl(g.url, g.name); };
    var goBtn = sheetEl.querySelector('#hy-ms-go');
    if (goBtn) goBtn.onclick = function () { trackClick(g.name,g.id); closeSheet(); };
    maskEl.classList.add('open');
  }

  function openMenuSheet() {
    ensureOverlays();
    var enA = document.querySelector('.top-actions a[lang="en"]');
    var enHref = enA ? enA.getAttribute('href') : '/en/';
    var memberBtn = document.getElementById('hy-member');
    var memberLabel = '玩家留言';

    var cats = [
      ['所有游戏', 'all'], ['网页游戏', '网页游戏'], ['FC红白机', 'fc红白机'], ['GBA掌机', 'GBA'],
      ['益智解谜', '益智解谜'], ['休闲', '休闲'], ['街机挑战', '街机挑战'], ['模拟养成', '模拟养成'],
      ['动作冒险', '动作冒险'], ['策略战棋', '策略战棋'], ['赛车驾驶', '赛车驾驶'], ['棋牌桌游', '棋牌桌游']
    ];
    const available = [...document.querySelectorAll('.rail nav a[title]')].map(a=>a.title);
    if(available.length) cats=[['所有游戏','all'],...available.map(title=>[title,title])];
    var hots = ['马里奥', '口袋妖怪', '魂斗罗', '火影忍者', '龙珠', '三国', '植物大战僵尸', '2048'];

    sheetEl.innerHTML =
      '<div class="ms-bar"></div>' +
      '<div style="font-size:15px;font-weight:800;margin-bottom:10px">🐬 ' + esc(document.querySelector('.rail-logo span').textContent) + '</div>' +
      '<div class="ms-mgrid">' +
        '<button type="button" class="ms-mtile" id="hy-mm-login">💬 ' + esc(memberLabel) + '</button>' +
        '<a class="ms-mtile" href="/random_game.php" target="_blank" rel="noopener">🎲 随机来一款</a>' +
        '<button type="button" class="ms-mtile" id="hy-mm-theme">🌓 切换深/浅色</button>' +
        '<a class="ms-mtile" href="' + esc(enHref) + '">🌐 English</a>' +
        '</div>' +
      '<div class="ms-sec-t">按分类浏览</div>' +
      '<div class="ms-chips">' +
        cats.map(function (c) {
          return '<a href="' + esc(BASE + '?category=' + encodeURIComponent(c[1])) + '">' + esc(c[0]) + '</a>';
        }).join('') +
      '</div>' +
      '<div class="ms-sec-t">热门系列搜索</div>' +
      '<div class="ms-chips">' +
        hots.map(function (k) {
          return '<a href="' + esc(BASE + '?search=' + encodeURIComponent(k)) + '"># ' + esc(k) + '</a>';
        }).join('') +
      '</div>';

    sheetEl.querySelector('#hy-mm-login').onclick = function () {
      closeSheet();
      var b = document.getElementById('hy-member');
      if (b) b.click();
      else location.href = '/#hy-comments';
    };
    sheetEl.querySelector('#hy-mm-theme').onclick = function () {
      var tb = document.getElementById('themeBtn');
      if (tb) tb.click();
      closeSheet();
    };
    maskEl.classList.add('open');
  }

  // ===== 3. 极简顶栏（加入 ☰ 菜单按钮） =====
  function setupMobileHeader() {
    var topIn = document.querySelector('.top-in');
    if (!topIn) return;
    var brand = topIn.querySelector('.brand');
    if (brand && brand.textContent.trim()==='🎮 游戏大全') brand.textContent='🎮 游戏站';
    var inp = topIn.querySelector('.search input');
    if (inp) inp.placeholder = '搜游戏 / 玩法…';

    if (!document.getElementById('hy-m-menu-btn')) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'hy-m-menu-btn';
      btn.setAttribute('aria-label', '打开菜单');
      btn.textContent = '☰';
      btn.onclick = openMenuSheet;
      topIn.appendChild(btn);
    }
  }

  // ===== 4. 渲染左图右文发现流项 =====
  function createFeedItem(g) {
    var div = document.createElement('div');
    div.className = 'mc-item' + (g.mobile ? '' : ' is-pc');

    var tags = '';
    if (g.cat) tags += '<span>' + esc(g.cat) + '</span>';
    tags += g.mobile ? '<span class="ok">📱 触屏可玩</span>' : '<span class="pc">💻 需键鼠</span>';
    if (g.zh) tags += '<span class="ok">中文</span>';

    div.innerHTML =
      '<div class="mc-thumb">' +
        '<img src="' + esc(g.thumb) + '" alt="' + esc(g.name) + '" loading="lazy" decoding="async">' +
        (g.mobile ? '' : '<span class="mc-pc-corner">仅PC</span>') +
      '</div>' +
      '<div class="mc-mid">' +
        '<div class="mc-name">' + esc(g.name) + '</div>' +
        '<div class="mc-tags">' + tags + '</div>' +
        '<div class="mc-desc">' + esc(g.desc || '点击查看游戏简介与玩法说明') + '</div>' +
      '</div>' +
      (g.mobile
        ? '<a class="mc-go" href="' + esc(g.url) + '" target="_blank" rel="noopener">玩</a>'
        : '<button type="button" class="mc-go pc">仅PC</button>');

    div.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a.mc-go')) {
        trackClick(g.name,g.id);
        return;
      }
      e.preventDefault();
      openGameSheet(g);
    });
    return div;
  }

  // ===== 5. 首页 3 Tab 发现流 =====
  function initHomeMobileC() {
    document.body.classList.add('hy-mc-home');
    var header = document.getElementById('top');
    var main = document.querySelector('main.wrap');
    if (!header || !main) return;

    // 插入顶部 3 大 Tab
    var tabBar = document.createElement('nav');
    tabBar.className = 'mc-tabs';
    tabBar.setAttribute('aria-label', '手机发现流切换');
    tabBar.innerHTML =
      '<button type="button" class="on" data-tab="mobile">📱 手机必玩<em class="mc-tab-n" id="hy-mc-n-mob" style="display:none"></em></button>' +
      '<button type="button" data-tab="all">🆕 全部<em class="mc-tab-n" id="hy-mc-n-all" style="display:none"></em></button>' +
      '<button type="button" data-tab="rank">🏆 排行榜</button>';
    header.appendChild(tabBar);

    var root = document.createElement('div');
    root.id = 'hy-mc-root';
    main.insertBefore(root, main.firstChild);

    var state = {
      tab: 'mobile',
      cat: '',
      offset: 0,
      done: false,
      loading: false,
      total: 0,
      counts: null,
      items: []
    };

    var SUBCATS = {
      mobile: [
        ['', '🆕 最新触屏'], ['hot', '🔥 热门必玩'], ['益智解谜', '🧩 益智'],
        ['休闲', '☕ 休闲'], ['街机挑战', '🕹️ 街机'], ['模拟养成', '🌱 养成'],
        ['赛车驾驶', '🏎️ 竞速'], ['策略战棋', '🏰 策略'], ['棋牌桌游', '🀄 棋牌'],
        ['fc红白机', '🕹️ FC'], ['GBA', '👾 GBA']
      ],
      all: [
        ['', '🆕 全部最新'], ['hot', '🔥 全站最热'], ['网页游戏', '🌐 网页游戏'],
        ['fc红白机', '🕹️ FC红白机'], ['GBA', '👾 GBA'], ['益智解谜', '🧩 益智'],
        ['动作冒险', '⚡ 动作'], ['赛车驾驶', '🏎️ 赛车'], ['枪战射击', '🎯 射击']
      ]
    };

    function fetchFeed(append) {
      if (append && state.loading) return;
      var seq = state.seq = (state.seq || 0) + 1;
      state.loading = true;
      var moreBtn = root.querySelector('.mc-more-btn');
      if (moreBtn) { moreBtn.disabled = true; moreBtn.textContent = '加载中…'; }

      var q = new URLSearchParams({
        ajax: 'mfeed',
        tab: state.tab,
        cat: state.cat,
        offset: String(state.offset),
        limit: '16'
      });
      fetch(BASE + '?' + q.toString())
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if(seq!==state.seq) return;
          state.loading = false;
          if (!d || !Array.isArray(d.items)) throw new Error('feed');
          if (d.counts) {
            state.counts = d.counts;
            var nm = document.getElementById('hy-mc-n-mob');
            var na = document.getElementById('hy-mc-n-all');
            if (nm && d.counts.mobile_total) { nm.textContent = d.counts.mobile_total; nm.style.display = 'inline'; }
            if (na && d.counts.all_total) { na.textContent = d.counts.all_total; na.style.display = 'inline'; }
          }
          if (typeof d.total === 'number') state.total = d.total;
          if (!append) renderFeedShell(d.hero || null);
          var feedEl = root.querySelector('.mc-feed');
          if (!feedEl) return;
          if (!append && !d.items.length && !d.hero) {
            feedEl.innerHTML = '<div class="mc-empty">该分类下暂时没有更多游戏，试试切换其他分类～</div>';
          } else {
            var frag = document.createDocumentFragment();
            for (var i = 0; i < d.items.length; i++) {
              frag.appendChild(createFeedItem(d.items[i]));
            }
            feedEl.appendChild(frag);
          }
          state.offset += d.items.length;
          state.done = !!d.done;
          var mb = root.querySelector('.mc-more-btn');
          if (mb) {
            if (state.done) mb.style.display = 'none';
            else { mb.style.display = 'block'; mb.disabled = false; mb.textContent = '加载更多游戏'; }
          }
        })
        .catch(function () {
          if(seq!==state.seq) return;
          state.loading = false;
          var mb = root.querySelector('.mc-more-btn');
          if (mb) { mb.disabled = false; mb.textContent = '加载失败，点此重试'; }
          else {root.innerHTML='<button type="button" class="mc-more-btn">加载失败，点此重试</button>';root.firstChild.onclick=function(){fetchFeed(false)};}
        });
    }

    function renderFeedShell(hero) {
      var cats = SUBCATS[state.tab] || SUBCATS.mobile;
      var subHtml = '<div class="mc-subbar">' + cats.map(function (c) {
        return '<button type="button" class="mc-sub' + (state.cat === c[0] ? ' on' : '') + '" data-cat="' + esc(c[0]) + '">' + esc(c[1]) + '</button>';
      }).join('') + '</div>';

      var heroHtml = '';
      if (hero && state.tab === 'mobile' && state.cat === '') {
        heroHtml =
          '<div class="mc-hero" id="hy-mc-hero">' +
            '<div class="mc-hero-img">' +
              '<img src="' + esc(hero.thumb) + '" alt="' + esc(hero.name) + '" loading="eager">' +
              '<div class="mc-hero-ov">' +
                '<div class="mc-hero-top">' +
                  '<div style="min-width:0"><span class="mc-hero-badge">✨ 最近上新· 触屏即玩</span><div class="mc-hero-title">' + esc(hero.name) + '</div></div>' +
                  '<a class="mc-play-lg" href="' + esc(hero.url) + '" target="_blank" rel="noopener">▶ 开玩</a>' +
                '</div>' +
                '<div class="mc-hero-desc">' + esc(hero.desc || '') + '</div>' +
              '</div>' +
            '</div>' +
          '</div>';
      }

      var statHtml = '';
      if (state.counts) {
        var cm = state.counts;
        if (state.tab === 'mobile') {
          if (state.cat === '' || state.cat === 'hot') {
            statHtml = '<div class="mc-stat"><span>手机共 <span class="ok">' + cm.mobile_total + '</span> 款可玩（触屏网页 <b>' + cm.mobile_web + '</b> · FC/GBA <b>' + cm.retro + '</b>）</span><span class="tag">已滤 ' + cm.pc_only + ' 款仅PC</span></div>';
          } else {
            var curLabel = (cats.find(function (x) { return x[0] === state.cat; }) || ['', state.cat])[1];
            statHtml = '<div class="mc-stat"><span>' + esc(curLabel) + ' · 手机可玩 <span class="ok">' + state.total + '</span> 款</span><span class="tag">点开即玩</span></div>';
          }
        } else {
          var allLabel = state.cat ? ((cats.find(function (x) { return x[0] === state.cat; }) || ['', state.cat])[1]) : '全站游戏';
          statHtml = '<div class="mc-stat"><span>' + esc(allLabel) + ' 共 <b>' + state.total + '</b> 款（手机可玩 <span class="ok">' + cm.mobile_total + '</span> · 仅PC ' + cm.pc_only + '）</span></div>';
        }
      }
      root.innerHTML = subHtml + statHtml + heroHtml + '<div class="mc-feed"></div><button type="button" class="mc-more-btn" style="display:none">加载更多游戏</button>';

      root.querySelectorAll('.mc-sub').forEach(function (b) {
        b.onclick = function () {
          state.cat = this.getAttribute('data-cat') || '';
          state.offset = 0;
          state.done = false;
          fetchFeed(false);
        };
      });
      var heroEl = root.querySelector('#hy-mc-hero');
      if (heroEl && hero) {
        heroEl.addEventListener('click', function (e) {
          if (e.target.closest && e.target.closest('a.mc-play-lg')) {
            trackClick(hero.name,hero.id);
            return;
          }
          e.preventDefault();
          openGameSheet(hero);
        });
      }
      var mb = root.querySelector('.mc-more-btn');
      if (mb) mb.onclick = function () { fetchFeed(true); };
    }

    function renderRankTab() {
      var rkCards = [];
      document.querySelectorAll('.hy-rank-row a.gc').forEach(function (a) {
        var img = a.querySelector('img');
        rkCards.push({
          name: a.getAttribute('data-name') || '',
          href: a.getAttribute('href') || '#',
          img: img ? img.getAttribute('src') : ''
        });
      });
      root.innerHTML =
        (rkCards.length
          ? '<div style="font-size:14px;font-weight:800;margin:4px 0 8px">🎮 8 款排行榜挑战（均支持手机）</div>' +
            '<div class="mc-rk-games">' + rkCards.map(function (g) {
              return '<a class="mc-rk-g" href="' + esc(g.href) + '" target="_blank" rel="noopener"><img src="' + esc(g.img) + '" alt="' + esc(g.name) + '"><b>' + esc(g.name) + '</b></a>';
            }).join('') + '</div>'
          : '') +
        '<div id="hy-mc-rank-slot"><div class="mc-empty">正在加载全站实时排行榜…</div></div>';

      function mountAside() {
        var aside = document.getElementById('hy-rk-aside');
        var slot = document.getElementById('hy-mc-rank-slot');
        if (!slot) return;
        if (!aside) { setTimeout(mountAside, 200); return; }
        slot.innerHTML = '';
        aside.classList.remove('collapsed');
        slot.appendChild(aside);
        window.loadRanks();
        var list = document.getElementById('hy-as-list');
        if (list && list.textContent.indexOf('加载实时榜单中') !== -1) {
          var ref = document.getElementById('hy-as-refresh');
          if (ref) ref.click();
        }
      }
      mountAside();
    }

    function restoreAsideIfNeeded() {
      var aside = document.getElementById('hy-rk-aside');
      if (aside && aside.parentNode && aside.parentNode.id === 'hy-mc-rank-slot') {
        aside.classList.add('collapsed');
        document.body.appendChild(aside);
      }
    }

    tabBar.querySelectorAll('button').forEach(function (btn) {
      btn.onclick = function () {
        var t = this.getAttribute('data-tab');
        if (t === state.tab) return;
        tabBar.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === btn); });
        restoreAsideIfNeeded();
        state.tab = t;
        state.cat = '';
        state.offset = 0;
        state.done = false;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (t === 'rank') {
          state.seq++; state.loading = false;
          renderRankTab();
        } else {
          root.innerHTML = '<div class="mc-empty">加载中…</div>';
          fetchFeed(false);
        }
      };
    });

    // 默认立刻加载「📱 手机必玩」发现流
    root.innerHTML = '<div class="mc-empty">加载手机精选游戏中…</div>';
    fetchFeed(false);
  }

  // ===== 6. 分类页 & 搜索页：同样升级为左图右文卡片 + 防踩坑抽屉 =====
  function initListMobileC() {
    var grid = document.querySelector('main.wrap .grid');
    if (!grid) return;
    fetch('/data/game-descs.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (db) {
        if (!db || !db.m) return;
        var gm = {};
        if (db.g) for (var i = 0; i < db.g.length; i++) gm[db.g[i][0]] = db.g[i][1];
        var cards = Array.prototype.slice.call(grid.querySelectorAll('a.gc'));
        if (!cards.length) return;
        var frag = document.createDocumentFragment();
        cards.forEach(function (a) {
          var href = a.getAttribute('href') || '';
          var name = (a.getAttribute('data-name') || '').trim();
          var img = a.querySelector('img');
          var thumb = img ? (img.getAttribute('src') || '') : '';
          var entry = null, isPc = false, cat = '', zh = false;
          try {
            var u = new URL(href, location.href);
            var host = u.hostname.toLowerCase();
            var path = decodeURIComponent(u.pathname).replace(/^\/+|\/+$/g, '').toLowerCase();
            var key = host === location.hostname.toLowerCase() ? path : (host + '/' + path);
            entry = db.m[key] || null;
            if (!entry && (host === 'gba.example.com' || host === 'fc.example.com' || path.indexOf('fc/') === 0)) {
              var plat = host === 'gba.example.com' ? 'GBA掌机' : 'FC红白机';
              cat = plat;
              zh = /[\(\[]\s*(?:简|繁|汉化|中文)\s*[\)\]]/.test(name);
              if (db.f) {
                for (var fi = 0; fi < db.f.length; fi++) {
                  if (name.indexOf(db.f[fi][0]) !== -1) { entry = { t: [plat, db.f[fi][1]], d: db.f[fi][2] }; break; }
                }
              }
              if (!entry) entry = { t: [plat], d: '经典怀旧游戏，手机端配有虚拟方向键与操作按键。' };
            }
          } catch (_) {}
          if (entry && entry.t) {
            cat = entry.t[0] || cat;
            for (var ti = 0; ti < entry.t.length; ti++) {
              if (/仅电脑/.test(entry.t[ti])) isPc = true;
              if (/中文|汉化/.test(entry.t[ti])) zh = true;
            }
          }
          frag.appendChild(createFeedItem({
            id:a.dataset.id, name: name, url: href, thumb: thumb, mobile: isPc ? 0 : 1,
            cat: cat, zh: zh, desc: (entry && entry.d) || '点击查看游戏简介与玩法说明',
            ctl: (entry && entry.c) || ''
          }));
        });
        grid.innerHTML = '';
        grid.classList.add('mc-upgraded');
        grid.appendChild(frag);
      });
  }

  injectStyles();
  setupMobileHeader();
  if (IS_HOME) initHomeMobileC();
  else initListMobileC();
})();
