/*!
 * 我的游戏大全 · 样式 B 卡片内悬浮玩法简介（零首屏性能损耗）
 * - 手机/触屏设备直接跳过，0 网络请求、0 DOM 开销
 * - 桌面端等首屏加载完成空闲后（或首次悬停卡片时）才懒加载 /data/game-descs.json
 * - 仅在悬停某张卡片时按需注入 .gc-ov 节点，兼容横滑行 AJAX 加载与 hover-video.js
 */
(function () {
  if (!window.fetch || (window.matchMedia && matchMedia('(hover: none), (pointer: coarse)').matches)) return;

  var DATA_URL = '/data/game-descs.json';
  var db = null;
  var loading = null;
  var styleInjected = false;
  var hoverTimer = 0;
  var activeCard = null;

  var ROM_GENRE = {
    RPG: '经典日式RPG',
    ARPG: '动作角色扮演',
    SRPG: '策略战棋',
    ACT: '动作冒险',
    SLG: '策略战棋',
    STG: '枪战射击',
    RAC: '赛车驾驶',
    FTG: '对战格斗',
    AVG: '剧情冒险',
    PUZ: '益智解谜',
    SPG: '体育竞速',
    TAB: '棋牌桌游',
    SIM: '模拟养成',
    ETC: '街机挑战'
  };

  function injectStyle() {
    if (styleInjected) return;
    styleInjected = true;
    var s = document.createElement('style');
    s.id = 'hy-hover-desc-css';
    s.textContent =
      '.gc-img .gc-ov{' +
        'position:absolute;inset:0;z-index:3;' +
        'display:flex;flex-direction:column;justify-content:flex-end;gap:3px;' +
        'padding:6px 8px 6px;' +
        'background:linear-gradient(180deg,rgba(12,15,24,.16) 0%,rgba(12,15,24,.82) 26%,rgba(10,12,20,.96) 100%);' +
        'color:#f3f5fa;opacity:0;transform:translateY(8px);pointer-events:none;overflow:hidden;' +
        'transition:opacity .18s ease,transform .2s ease;will-change:opacity,transform;' +
      '}' +
      '.gc.hy-ov-on .gc-img .gc-ov{opacity:1;transform:translateY(0);}' +
      '.dragging .gc-img .gc-ov{opacity:0!important;transition:none!important;}' +
      '.gc-ov-tags{display:flex;gap:3px;flex-wrap:nowrap;overflow:hidden;flex:none;}' +
      '.gc-ov-tags span{' +
        'padding:1px 5px;border-radius:999px;font-size:9.5px;line-height:1.3;font-weight:700;' +
        'background:rgba(124,92,255,.38);border:1px solid rgba(165,142,255,.5);color:#eee9ff;white-space:nowrap;flex:none;' +
      '}' +
      '.gc-ov-tags span.zh{' +
        'background:rgba(16,185,129,.30);border-color:rgba(52,211,153,.55);color:#d1fae5;' +
      '}' +
      '.gc-ov-tags span.dev{' +
        'background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.24);color:#dbe3f4;font-weight:600;' +
      '}' +
      '.gc-ov-desc{' +
        'font-size:11px;line-height:1.38;color:#f1f4fc;flex:0 1 auto;min-height:0;' +
        'display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;' +
        'text-shadow:0 1px 2px rgba(0,0,0,.45);' +
      '}' +
      '.gc-ov-ctl{' +
        'font-size:10px;line-height:1.28;color:#b7c3dd;flex:none;' +
        'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
        'padding-top:2px;border-top:1px dashed rgba(255,255,255,.18);' +
      '}' +
      '.gc-ov.gc-ov-sm .gc-ov-ctl{display:none;}' +
      '.gc-ov.gc-ov-sm .gc-ov-desc{font-size:10.5px;line-height:1.36;-webkit-line-clamp:4;}';
    document.head.appendChild(s);
  }

  function load() {
    if (db) return Promise.resolve(db);
    if (!loading) {
      loading = fetch(DATA_URL, { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; })
        .then(function (j) {
          if (j && j.m) {
            db = j;
            if (j.g) {
              var gm = {};
              for (var i = 0; i < j.g.length; i++) gm[j.g[i][0]] = j.g[i][1];
              db._gm = gm;
            }
          }
          return db;
        });
    }
    return loading;
  }

  function parseCardUrl(href) {
    try {
      var u = new URL(href, location.href);
      var host = u.hostname.toLowerCase();
      var path = u.pathname;
      try { path = decodeURIComponent(path); } catch (_) {}
      path = path.replace(/^\/+|\/+$/g, '').toLowerCase();
      var key = (host === location.hostname.toLowerCase())
        ? path
        : (host + '/' + path);
      return { host: host, path: path, key: key };
    } catch (_) {
      return { host: '', path: '', key: '' };
    }
  }

  function resolveEntry(card) {
    if (!db) return null;
    var href = card.getAttribute('href') || '';
    var info = parseCardUrl(href);

    if (info.key && db.m[info.key]) return db.m[info.key];

    // 兼容 FC / GBA 怀旧游戏智能匹配
    var isGba = info.path.indexOf('gba/') === 0;
    var isFc = info.path.indexOf('fc/') === 0;
    if (!isGba && !isFc) return null;

    var name = (card.getAttribute('data-name') || '').trim();
    var plat = isGba ? 'GBA掌机' : 'FC红白机';
    var isZh = /[\(\[]\s*(?:简|繁|汉化|中文)\s*[\)\]]/.test(name);
    var ctl = isGba
      ? '方向键移动 · Z/X 确认取消 · 回车开始'
      : '方向键移动 · 攻击/跳跃 · 回车开始';

    // 1. 优先匹配知名系列词典
    if (db.f) {
      for (var i = 0; i < db.f.length; i++) {
        var row = db.f[i];
        if (name.indexOf(row[0]) !== -1) {
          var tags = [plat];
          if (isZh) tags.push('中文汉化');
          tags.push(row[1]);
          return { t: tags, d: row[2], c: ctl };
        }
      }
    }

    // 2. 匹配 ROM 标题类型标记如 [RPG]/[ACT]/[SLG]
    var genreName = '';
    var rm = name.match(/\[(ARPG|SRPG|RPG|ACT|SLG|STG|RAC|FTG|AVG|PUZ|SPG|TAB|SIM|ETC)\]/i);
    if (rm) {
      genreName = ROM_GENRE[rm[1].toUpperCase()] || '';
    }
    // 3. 回退到数据库精准分类索引
    if (!genreName && db.r && db.g && Object.prototype.hasOwnProperty.call(db.r, name)) {
      var gi = db.r[name];
      if (db.g[gi]) genreName = db.g[gi][0];
    }
    if (!genreName) genreName = '动作冒险';

    var gDesc = (db._gm && db._gm[genreName]) || '经典怀旧游戏，无需下载打开即玩。';
    var rTags = [plat];
    if (isZh) rTags.push('中文汉化');
    rTags.push(genreName);
    return { t: rTags, d: gDesc, c: ctl };
  }

  function buildOverlay(entry) {
    var ov = document.createElement('span');
    ov.className = 'gc-ov';
    ov.setAttribute('aria-hidden', 'true');

    if (entry.t && entry.t.length) {
      var tagsEl = document.createElement('span');
      tagsEl.className = 'gc-ov-tags';
      for (var i = 0; i < Math.min(2, entry.t.length); i++) {
        var txt = String(entry.t[i] || '').trim();
        if (!txt) continue;
        var sp = document.createElement('span');
        if (/中文|汉化/.test(txt)) sp.className = 'zh';
        else if (/电脑|手机|FC|GBA/.test(txt)) sp.className = 'dev';
        sp.textContent = txt;
        tagsEl.appendChild(sp);
      }
      if (tagsEl.childNodes.length) ov.appendChild(tagsEl);
    }

    var descEl = document.createElement('span');
    descEl.className = 'gc-ov-desc';
    descEl.textContent = entry.d || '';
    ov.appendChild(descEl);

    if (entry.c) {
      var ctlEl = document.createElement('span');
      ctlEl.className = 'gc-ov-ctl';
      ctlEl.textContent = '操作：' + entry.c;
      ov.appendChild(ctlEl);
    }
    return ov;
  }

  function attachAndShow(card) {
    if (!card || card !== activeCard) return;
    var box = card.querySelector('.gc-img');
    if (!box) return;
    if (!card._hdState) {
      var entry = resolveEntry(card);
      if (!entry || !entry.d) {
        card._hdState = 'none';
        return;
      }
      injectStyle();
      var ov = buildOverlay(entry);
      box.appendChild(ov);
      card._hdOv = ov;
      void ov.offsetWidth;
      card._hdState = 'ready';
    }
    if (card._hdState === 'ready' && activeCard === card) {
      if (card._hdOv) {
        card._hdOv.classList.toggle('gc-ov-sm', box.clientHeight < 126);
      }
      card.classList.add('hy-ov-on');
    }
  }

  document.addEventListener('mouseover', function (e) {
    var card = e.target && e.target.closest ? e.target.closest('a.gc') : null;
    if (!card || card === activeCard) return;
    if (card.closest && card.closest('.dragging')) return;

    if (activeCard && activeCard !== card) {
      activeCard.classList.remove('hy-ov-on');
    }
    activeCard = card;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(function () {
      if (activeCard !== card) return;
      if (db) {
        attachAndShow(card);
      } else {
        load().then(function () {
          if (activeCard === card) attachAndShow(card);
        });
      }
    }, 70);
  });

  document.addEventListener('mouseout', function (e) {
    var card = e.target && e.target.closest ? e.target.closest('a.gc') : null;
    if (!card || (e.relatedTarget && card.contains(e.relatedTarget))) return;
    clearTimeout(hoverTimer);
    card.classList.remove('hy-ov-on');
    if (activeCard === card) activeCard = null;
  });

  // 首屏完全加载且浏览器空闲后静默预热 JSON（0 首屏阻塞）
  function schedulePrefetch() {
    if (loading || db) return;
    if (window.requestIdleCallback) {
      window.requestIdleCallback(function () { load(); }, { timeout: 2500 });
    } else {
      setTimeout(load, 800);
    }
  }
  if (document.readyState === 'complete') schedulePrefetch();
  else window.addEventListener('load', schedulePrefetch, { once: true });
})();
