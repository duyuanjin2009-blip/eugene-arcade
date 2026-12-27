/*!
 * 我的游戏大全 · 自建玩家留言墙（样式 B · 从左到右再从上到下瀑布流 + 左右双置顶公告/赞助卡）
 * - 零首屏开销：滚到讨论区附近才懒加载 /api/comments.php
 * - 访客免登录发言，站长口令独立验证
 */
(function () {
  'use strict';
  var ROOT_ID = 'hy-comments';
  var root = document.getElementById(ROOT_ID);
  if (!root || window.__HY_COMMENTS_INIT__) return;
  window.__HY_COMMENTS_INIT__ = true;

  var API_URL = '/api/comments.php';
  var AUTH_URL = '';
  var SPONSOR_URL = '/sponsor.html';
  var ADMIN_KEY_STORAGE = 'hy-cm-admin-key';
  var NICK_STORAGE = 'hy-cm-guest-nick';

  var TAG_LABEL = {
    chat:   ['💬 闲聊', 'chat'],
    wish:   ['🎮 求游戏', 'wish'],
    bug:    ['🐛 反馈Bug', 'bug'],
    praise: ['🔥 安利夸夸', 'praise'],
    notice: ['📌 置顶公告', 'notice']
  };
  var EMOJIS = ['ヾ(≧∇≦*)ゝ', '∠( ᐛ 」∠)＿', '|´・ω・)ノ', '(っ´ω`c)', '(｡･ω･｡)ﾉ♡' , '╮(╯▽╰)╭' ,'🔥', '👍', '😂', '🎮', '🎉'];
  var AV_COLORS = ['#7c5cff', '#2563eb', '#0891b2', '#059669', '#d97706', '#db2777', '#e11d48', '#4f46e5'];

  var state = {
    loaded: false,
    loading: false,
    tag: 'all',
    sort: 'new',
    offset: 0,
    done: false,
    totalAll: 0,
    counts: { all: 0, wish: 0, bug: 0, praise: 0, master: 0 },
    pinned: null,
    items: [],
    postTag: 'chat',
    replyToId: null,
    replyToNick: '',
    user: null,
    isAdmin: false,
    adminKey: ''
  };

  try { state.adminKey = sessionStorage.getItem(ADMIN_KEY_STORAGE) || ''; } catch (_) {}

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function hashColor(name) {
    var h = 0, s = String(name || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return AV_COLORS[h % AV_COLORS.length];
  }

  function fmtTime(ms) {
    if (!ms) return '';
    var d = new Date(ms);
    var diff = (Date.now() - ms) / 1000;
    if (diff >= 0 && diff < 60) return '刚刚';
    if (diff >= 0 && diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
    if (diff >= 0 && diff < 86400) return Math.floor(diff / 3600) + ' 小时前';
    var y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function avatarHtml(nick, master, sm) {
    var ch = master ? '🐬' : (String(nick || '?').trim().slice(0, 1).toUpperCase() || '?');
    return '<span class="hyc-av' + (sm ? ' sm' : '') + (master ? ' master' : '') + '" style="background:' + hashColor(nick) + '">' + esc(ch) + '</span>';
  }

  function tagBadge(tag) {
    var info = TAG_LABEL[tag] || TAG_LABEL.chat;
    return '<span class="hyc-tag ' + info[1] + '">' + info[0] + '</span>';
  }

  function injectStyle() {
    if (document.getElementById('hy-comments-css')) return;
    var st = document.createElement('style');
    st.id = 'hy-comments-css';
    st.textContent =
      '#hy-comments{margin:16px 0 28px;color:var(--text)}' +
      '#hy-comments *{box-sizing:border-box}' +
      '#hy-comments a{color:var(--pri-2);text-decoration:none}' +
      '#hy-comments a:hover{text-decoration:underline}' +
      '.hyc-hd{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px}' +
      '.hyc-hd-l{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.hyc-hd h2{margin:0;font-size:20px;display:flex;align-items:center;gap:7px}' +
      '.hyc-cnt{font-size:12px;font-weight:700;padding:2px 9px;border-radius:999px;background:var(--pri-soft);color:var(--pri-2)}' +
      '.hyc-hd-r{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--muted)}' +
      '.hyc-adm-btn{border:0;background:transparent;color:var(--muted);font-size:12px;cursor:pointer;padding:2px 6px;border-radius:6px}' +
      '.hyc-adm-btn:hover,.hyc-adm-btn.on{color:var(--gold);background:rgba(255,181,71,.12)}' +
      /* 左右双置顶卡片（更新日志 + 赞助名单） */
      '.hyc-pins{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}' +
      '@media(max-width:767.98px){.hyc-pins{grid-template-columns:1fr}}' +
      '.hyc-pin{display:flex;align-items:center;gap:11px;padding:12px 14px;border-radius:14px;border:1px solid color-mix(in srgb,var(--pri) 34%,var(--line));background:linear-gradient(135deg,color-mix(in srgb,var(--pri) 12%,var(--panel)),color-mix(in srgb,var(--gold) 8%,var(--panel)))}' +
      '.hyc-pin.sponsor{border-color:color-mix(in srgb,#f59e0b 40%,var(--line));background:linear-gradient(135deg,color-mix(in srgb,#f59e0b 13%,var(--panel)),color-mix(in srgb,#ec4899 9%,var(--panel)))}' +
      '.hyc-pin-body{flex:1;min-width:0}' +
      '.hyc-pin-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;font-size:13px}' +
      '.hyc-pin-txt{font-size:13px;line-height:1.5;word-break:break-all}' +
      '.hyc-pin-txt p{margin:0}' +
      '.hyc-sp-cta{display:inline-flex;align-items:center;gap:4px;margin-top:4px;padding:3px 10px;border-radius:999px;background:linear-gradient(135deg,#f59e0b,#ec4899);color:#fff!important;font-size:12px;font-weight:700;text-decoration:none!important;box-shadow:0 4px 12px rgba(236,72,153,.26)}' +
      '.hyc-sp-cta:hover{opacity:.92}' +
      /* 头像与徽章 */
      '.hyc-av{width:34px;height:34px;border-radius:50%;flex:none;display:grid;place-items:center;font-weight:800;font-size:13px;color:#fff;user-select:none}' +
      '.hyc-av.sm{width:28px;height:28px;font-size:11.5px}' +
      '.hyc-av.master{background:linear-gradient(135deg,#f59e0b,#ec4899)!important;box-shadow:0 0 0 2px rgba(255,181,71,.22)}' +
      '.hyc-bm{font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;background:linear-gradient(135deg,#f59e0b,#ec4899);color:#fff;white-space:nowrap}' +
      '.hyc-bt{font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:var(--pri-soft);color:var(--pri-2);white-space:nowrap}' +
      '.hyc-tag{font-size:10.5px;font-weight:700;padding:1px 7px;border-radius:999px;white-space:nowrap;flex:none}' +
      '.hyc-tag.wish{background:var(--pri-soft);color:var(--pri-2)}' +
      '.hyc-tag.bug{background:rgba(251,146,60,.16);color:#fb923c}' +
      '.hyc-tag.praise{background:rgba(16,185,129,.15);color:#10b981}' +
      '.hyc-tag.chat{background:var(--panel-2);color:var(--muted)}' +
      '.hyc-tag.notice{background:rgba(255,181,71,.16);color:var(--gold)}' +
      /* 发评表单 */
      '.hyc-comp{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:13px;margin-bottom:14px;transition:border-color .16s}' +
      '.hyc-comp:focus-within{border-color:var(--pri)}' +
      '.hyc-ctop{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:9px}' +
      '.hyc-cuser{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:700}' +
      '.hyc-nick-inp{height:30px;padding:0 11px;border-radius:999px;border:1px solid var(--line);background:var(--panel-2);color:var(--text);font-size:12.5px;width:154px;outline:none}' +
      '.hyc-nick-inp:focus{border-color:var(--pri)}' +
      '.hyc-tpick{display:flex;gap:5px;flex-wrap:wrap;margin-left:auto}' +
      '.hyc-tpick button{height:26px;padding:0 9px;border-radius:999px;border:1px solid var(--line);background:var(--panel-2);color:var(--muted);font-size:11.5px;font-weight:700;cursor:pointer}' +
      '.hyc-tpick button.on{background:var(--pri);border-color:var(--pri);color:#fff}' +
      '.hyc-ta{width:100%;min-height:70px;resize:vertical;border:1px solid var(--line);border-radius:11px;background:var(--panel-2);color:var(--text);padding:9px 11px;outline:none;line-height:1.55;font-size:14px;font-family:inherit}' +
      '.hyc-ta:focus{border-color:var(--pri);background:var(--bg)}' +
      '.hyc-cft{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:8px}' +
      '.hyc-emos{display:flex;gap:4px;flex-wrap:wrap}' +
      '.hyc-emos button{height:27px;padding:0 7px;border-radius:8px;border:1px solid var(--line);background:var(--panel-2);color:var(--text);font-size:12px;cursor:pointer}' +
      '.hyc-emos button:hover{border-color:var(--pri)}' +
      '.hyc-send{height:35px;padding:0 18px;border-radius:999px;border:0;background:linear-gradient(135deg,var(--pri),#b85cff);color:#fff;font-weight:800;font-size:13px;cursor:pointer;box-shadow:0 5px 15px rgba(124,92,255,.32)}' +
      '.hyc-send:disabled{opacity:.6;cursor:wait}' +
      /* 筛选与排序 */
      '.hyc-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:13px}' +
      '.hyc-ftabs{display:flex;gap:6px;flex-wrap:wrap}' +
      '.hyc-ftabs button{height:29px;padding:0 11px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--muted);font-size:12px;font-weight:700;cursor:pointer}' +
      '.hyc-ftabs button.on{background:var(--pri-soft);border-color:var(--pri);color:var(--pri-2)}' +
      '.hyc-sort{display:inline-flex;background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:2px}' +
      '.hyc-sort button{border:0;background:transparent;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:700;color:var(--muted);cursor:pointer}' +
      '.hyc-sort button.on{background:var(--pri);color:#fff}' +
      /* 样式 B：严格从左到右、再从上到下的分列瀑布流墙 */
      '.hyc-wall{display:flex;gap:12px;align-items:flex-start}' +
      '.hyc-col{flex:1;min-width:0;display:flex;flex-direction:column;gap:12px}' +
      '.hyc-card{background:var(--panel);border:1px solid var(--line);border-radius:15px;padding:12px 13px;position:relative;overflow:hidden;transition:transform .16s,border-color .16s}' +
      '.hyc-card:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--pri) 55%,var(--line))}' +
      '.hyc-card::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:var(--pri)}' +
      '.hyc-card.t-praise::before{background:#10b981}' +
      '.hyc-card.t-bug::before{background:#fb923c}' +
      '.hyc-card.t-chat::before{background:color-mix(in srgb,var(--muted) 42%,transparent)}' +
      '.hyc-ch{display:flex;align-items:center;gap:8px;margin-bottom:8px}' +
      '.hyc-cu{flex:1;min-width:0}' +
      '.hyc-cnm{font-weight:800;font-size:13.5px;display:flex;align-items:center;gap:5px;flex-wrap:wrap;line-height:1.3}' +
      '.hyc-ctm{font-size:11px;color:var(--muted)}' +
      '.hyc-ctxt{font-size:13.5px;line-height:1.58;word-break:break-word;margin-bottom:8px}' +
      '.hyc-ctxt p{margin:0}' +
      '.hyc-reps{background:var(--panel-2);border-radius:10px;padding:7px 9px;font-size:12px;display:flex;flex-direction:column;gap:5px;margin-bottom:7px;line-height:1.5}' +
      '.hyc-rep b{color:var(--pri-2)}' +
      '.hyc-rep.is-m b{color:var(--gold)}' +
      '.hyc-rep p{display:inline;margin:0}' +
      '.hyc-acts{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--muted)}' +
      '.hyc-act{border:0;background:transparent;padding:3px 7px;border-radius:8px;color:var(--muted);display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;cursor:pointer}' +
      '.hyc-act:hover{background:var(--panel-2);color:var(--text)}' +
      '.hyc-act.liked{color:#f472b6;background:rgba(244,114,182,.14)}' +
      '.hyc-act.del{margin-left:auto;color:#f87171}' +
      '.hyc-rbox{margin-top:8px;display:flex;gap:6px;align-items:center;background:var(--panel-2);border:1px solid var(--pri);border-radius:10px;padding:5px 7px}' +
      '.hyc-rbox input{flex:1;min-width:0;border:0;background:transparent;color:var(--text);outline:none;font-size:12.5px}' +
      '.hyc-rbox button{height:27px;padding:0 11px;border-radius:999px;border:0;background:var(--pri);color:#fff;font-size:12px;font-weight:700;cursor:pointer}' +
      '.hyc-more{width:100%;height:42px;margin-top:14px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--text);font-weight:700;font-size:13.5px;cursor:pointer}' +
      '.hyc-more:hover{border-color:var(--pri);color:var(--pri-2)}' +
      '.hyc-more:disabled{opacity:.6}' +
      '.hyc-empty{text-align:center;padding:32px 12px;color:var(--muted);font-size:13.5px}' +
      '#hyc-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:300;background:rgba(15,18,28,.95);color:#fff;padding:8px 16px;border-radius:999px;font-size:13px;font-weight:600;opacity:0;pointer-events:none;transition:opacity .2s;white-space:nowrap}' +
      '#hyc-toast.show{opacity:1}';
    document.head.appendChild(st);
  }

  var toastEl = null, toastTimer = 0;
  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'hyc-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function apiReq(action, body) {
    var headers = {};
    if (state.adminKey) headers['X-HY-Admin'] = state.adminKey;
    var opt = { cache: 'no-store', headers: headers };
    if (body) {
      opt.method = 'POST';
      headers['Content-Type'] = 'application/json';
      opt.body = JSON.stringify(body);
    }
    return fetch(API_URL + '?action=' + action, opt).then(function (r) { return r.json(); });
  }

  function syncUser() {
    AUTH_URL && fetch(AUTH_URL, { credentials: 'include', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok && d.logged_in && d.user) {
          state.user = d.user;
          if (state.loaded) renderComposerUser();
        } else {
          state.user = null;
          if (state.loaded) renderComposerUser();
        }
      })
      .catch(function () {});
  }

  function colCount() {
    var w = root.clientWidth || window.innerWidth;
    if (w >= 920) return 3;
    if (w >= 580) return 2;
    return 1;
  }

  function fetchList(append) {
    if (state.loading) return;
    state.loading = true;
    var q = 'list&tag=' + encodeURIComponent(state.tag) +
      '&sort=' + encodeURIComponent(state.sort) +
      '&offset=' + state.offset + '&limit=15';
    apiReq(q).then(function (d) {
      state.loading = false;
      state.loaded = true;
      if (!d || !d.ok) {
        if (!append) root.innerHTML = '<div class="hyc-empty">评论加载失败，请刷新重试</div>';
        return;
      }
      state.totalAll = d.total_all || 0;
      state.counts = d.counts || state.counts;
      state.isAdmin = !!d.is_admin;
      if (!append) {
        state.pinned = d.pinned || null;
        state.items = d.items || [];
      } else {
        state.items = state.items.concat(d.items || []);
      }
      state.offset = state.items.length;
      state.done = !!d.done;
      renderAll();
    }).catch(function () {
      state.loading = false;
      if (!append) root.innerHTML = '<div class="hyc-empty">评论区加载异常，请稍后再试</div>';
    });
  }

  function renderComposerUser() {
    var box = root.querySelector('#hyc-cuser-slot');
    if (!box) return;
    if (state.isAdmin) {
      box.innerHTML = avatarHtml('站长', true, true) + '<span>站长</span><span class="hyc-bm">👑 站长模式</span>';
    } else if (state.user) {
      var t = state.user.active_title || {};
      var tStr = t.name ? ((t.badge || '🐟') + ' ' + t.name) : '';
      box.innerHTML = avatarHtml(state.user.nickname, false, true) +
        '<span>' + esc(state.user.nickname) + '</span>' +
        (tStr ? '<span class="hyc-bt">' + esc(tStr) + '</span>' : '');
    } else {
      var savedNick = '';
      try { savedNick = localStorage.getItem(NICK_STORAGE) || ''; } catch (_) {}
      box.innerHTML = avatarHtml(savedNick || '游', false, true) +
        '<input class="hyc-nick-inp" id="hyc-guest-nick" placeholder="免登录昵称（选填）" maxlength="24" value="' + esc(savedNick) + '">';
    }
  }

  function buildCardHtml(c) {
    var reps = c.replies || [];
    var repHtml = '';
    if (reps.length) {
      repHtml = '<div class="hyc-reps">' + reps.map(function (r) {
        var who = (r.master ? '👑 ' : '') + esc(r.nick);
        var to = r.ruser ? ' <span style="opacity:.65">回复 @' + esc(r.ruser) + '</span>' : '';
        return '<div class="hyc-rep' + (r.master ? ' is-m' : '') + '"><b>' + who + '</b>' + to + '：' + r.html + (state.isAdmin ? '<button class="hyc-act del" data-del="'+r.id+'">删除</button>':'') + '</div>';
      }).join('') + '</div>';
    }

    var rboxHtml = '';
    if (state.replyToId === c.id) {
      rboxHtml =
        '<div class="hyc-rbox">' +
          '<input id="hyc-r-inp" placeholder="回复 @' + esc(c.nick) + '…" maxlength="500">' +
          '<button type="button" data-rsend="' + c.id + '">发送</button>' +
        '</div>';
    }

    return (
      '<article class="hyc-card t-' + esc(c.tag) + '" data-cid="' + c.id + '">' +
        '<div class="hyc-ch">' +
          avatarHtml(c.nick, c.master, true) +
          '<div class="hyc-cu">' +
            '<div class="hyc-cnm">' + esc(c.nick) +
              (c.master ? '<span class="hyc-bm">👑 站长</span>' : '') +
              (c.title ? '<span class="hyc-bt">' + esc(c.title) + '</span>' : '') +
            '</div>' +
            '<div class="hyc-ctm">' + fmtTime(c.created) + '</div>' +
          '</div>' +
          tagBadge(c.tag) +
        '</div>' +
        '<div class="hyc-ctxt">' + c.html + '</div>' +
        repHtml +
        '<div class="hyc-acts">' +
          '<button type="button" class="hyc-act' + (c.liked ? ' liked' : '') + '" data-like="' + c.id + '">❤️ ' + (c.like || '赞') + '</button>' +
          '<button type="button" class="hyc-act" data-reply="' + c.id + '" data-rnick="' + esc(c.nick) + '">💬 回复' + (reps.length ? ' ' + reps.length : '') + '</button>' +
          (state.isAdmin ? '<button class="hyc-act" data-pin="' + c.id + '">置顶</button>' : '') +
          (state.isAdmin ? '<button type="button" class="hyc-act del" data-del="' + c.id + '">删除</button>' : '') +
        '</div>' +
        rboxHtml +
      '</article>'
    );
  }

  // 严格从左到右，再从上到下分列排布（Round-Robin 瀑布流）
  function renderWallHtml() {
    if (!state.items.length) {
      return '<div class="hyc-empty">该话题下暂无玩家留言，快来抢沙发吧～</div>';
    }
    var nCols = colCount();
    var cols = [];
    for (var i = 0; i < nCols; i++) cols.push([]);
    for (var j = 0; j < state.items.length; j++) {
      cols[j % nCols].push(buildCardHtml(state.items[j]));
    }
    return '<div class="hyc-wall">' + cols.map(function (arr) {
      return '<div class="hyc-col">' + arr.join('') + '</div>';
    }).join('') + '</div>';
  }

  function renderAll() {
    var draftVal = '';
    var oldTa = root.querySelector('#hyc-post-ta');
    if (oldTa) draftVal = oldTa.value;

    var pin = state.pinned;
    var leftPinHtml = pin
      ? '<div class="hyc-pin">' +
          avatarHtml(pin.nick, pin.master, false) +
          '<div class="hyc-pin-body">' +
            '<div class="hyc-pin-top"><b>' + esc(pin.nick) + '</b><span class="hyc-tag notice">📌 置顶留言</span></div>' +
            '<div class="hyc-pin-txt">' + pin.html + '</div>' +
            (state.isAdmin ? '<button class="hyc-act" data-pin="' + pin.id + '">取消置顶</button><button class="hyc-act" data-del="'+pin.id+'">删除</button>' : '') +
          '</div>' +
          '<button type="button" class="hyc-act' + (pin.liked ? ' liked' : '') + '" data-like="' + pin.id + '">👍 ' + pin.like + '</button>' +
        '</div>'
      : '';

    var rightPinHtml =
      '<div class="hyc-pin sponsor">' +
        avatarHtml('站长', true, false) +
        '<div class="hyc-pin-body">' +
          '<div class="hyc-pin-top"><b>欢迎留言推荐游戏</b><span class="hyc-tag notice">☕ 赞助名单公示</span></div>' +
          '<div class="hyc-pin-txt">欢迎分享喜欢的游戏，也可以给站长留言。</div>' +
          '<a class="hyc-sp-cta" href="' + SPONSOR_URL + '" target="_blank" rel="noopener">💖 赞助支持 &amp; 名单公示 ↗</a>' +
        '</div>' +
      '</div>';

    var c = state.counts;
    root.innerHTML =
      '<div class="hyc-hd">' +
        '<div class="hyc-hd-l"><h2>💬 玩家留言墙</h2><span class="hyc-cnt">' + state.totalAll + ' 条互动</span></div>' +
        '<div class="hyc-hd-r">' +
          '<span>与摸鱼主页账号互通 · 游客免登录直发</span>' +
          '<button type="button" class="hyc-adm-btn' + (state.isAdmin ? ' on' : '') + '" id="hyc-adm-btn">' + (state.isAdmin ? '👑 站长已验证' : '🔑 站长入口') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="hyc-pins">' + leftPinHtml + rightPinHtml + '</div>' +
      '<div class="hyc-comp">' +
        '<div class="hyc-ctop">' +
          '<div class="hyc-cuser" id="hyc-cuser-slot"></div>' +
          '<div class="hyc-tpick">' +
            ['chat', 'wish', 'bug', 'praise'].map(function (t) {
              return '<button type="button" class="' + (state.postTag === t ? 'on' : '') + '" data-ptag="' + t + '">' + TAG_LABEL[t][0] + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<textarea class="hyc-ta" id="hyc-post-ta" placeholder="想求什么新游戏、发现哪个游戏有 Bug，或者随便聊聊摸鱼心得…（无需填邮箱网址）" maxlength="800">' + esc(draftVal) + '</textarea>' +
        '<div class="hyc-cft">' +
          '<div class="hyc-emos">' + EMOJIS.map(function (em) {
            return '<button type="button" data-emo="' + esc(em) + '">' + esc(em) + '</button>';
          }).join('') + '</div>' +
          '<button type="button" class="hyc-send" id="hyc-send-btn">发送留言</button>' +
        '</div>' +
      '</div>' +
      '<div class="hyc-bar">' +
        '<div class="hyc-ftabs">' +
          [
            ['all', '全部 ' + c.all],
            ['wish', '🎮 求游戏 ' + c.wish],
            ['bug', '🐛 反馈 ' + c.bug],
            ['praise', '🔥 安利 ' + c.praise],
            ['master', '👑 站长回复 ' + c.master]
          ].map(function (x) {
            return '<button type="button" class="' + (state.tag === x[0] ? 'on' : '') + '" data-ftag="' + x[0] + '">' + x[1] + '</button>';
          }).join('') +
        '</div>' +
        '<div class="hyc-sort">' +
          '<button type="button" class="' + (state.sort === 'new' ? 'on' : '') + '" data-sort="new">最新</button>' +
          '<button type="button" class="' + (state.sort === 'hot' ? 'on' : '') + '" data-sort="hot">最热</button>' +
        '</div>' +
      '</div>' +
      '<div id="hyc-wall-wrap">' + renderWallHtml() + '</div>' +
      (!state.done ? '<button type="button" class="hyc-more" id="hyc-more-btn">加载更多玩家留言</button>' : '');

    renderComposerUser();
    var rInp = root.querySelector('#hyc-r-inp');
    if (rInp) rInp.focus();
  }

  function submitPost(parentId, replyToNick, text, btnEl) {
    text = (text || '').trim();
    if (!text) { showToast('先写点内容再发送吧～'); return; }
    if (btnEl) btnEl.disabled = true;

    var nick = '', title = '';
    if (state.isAdmin) {
      nick = '站长';
    } else if (state.user) {
      nick = state.user.nickname || '';
      var t = state.user.active_title || {};
      if (t.name) title = (t.badge || '🐟') + ' ' + t.name;
    } else {
      var ni = root.querySelector('#hyc-guest-nick');
      nick = ni ? ni.value.trim() : '';
      try { if (nick) localStorage.setItem(NICK_STORAGE, nick); } catch (_) {}
    }

    apiReq('post', {
      page: '/',
      parent_id: parentId || 0,
      reply_to: replyToNick || '',
      nick: nick,
      title: title,
      tag: state.postTag,
      content: text
    }).then(function (d) {
      if (btnEl) btnEl.disabled = false;
      if (!d || !d.ok) {
        showToast((d && d.msg) || '发送失败，请稍后重试');
        return;
      }
      if (!parentId) {
        var ta = root.querySelector('#hyc-post-ta');
        if (ta) ta.value = '';
        state.tag = 'all';
        state.sort = 'new';
        state.offset = 0;
        fetchList(false);
        showToast('✅ 留言已发布！');
      } else {
        var target = state.items.find(function (x) { return x.id === parentId; });
        if (target) target.replies.push(d.item);
        state.totalAll += 1;
        state.replyToId = null;
        renderAll();
        showToast('✅ 回复成功！');
      }
    }).catch(function () {
      if (btnEl) btnEl.disabled = false;
      showToast('网络开小差了，请稍后重试');
    });
  }

  // 事件委托
  root.addEventListener('click', function (e) {
    var t = e.target;
    var ptag = t.closest && t.closest('[data-ptag]');
    if (ptag) {
      state.postTag = ptag.getAttribute('data-ptag');
      root.querySelectorAll('[data-ptag]').forEach(function (b) { b.classList.toggle('on', b === ptag); });
      return;
    }
    var emo = t.closest && t.closest('[data-emo]');
    if (emo) {
      var ta = root.querySelector('#hyc-post-ta');
      if (ta) { ta.value += emo.getAttribute('data-emo'); ta.focus(); }
      return;
    }
    if (t.id === 'hyc-send-btn') {
      var ta2 = root.querySelector('#hyc-post-ta');
      submitPost(0, '', ta2 ? ta2.value : '', t);
      return;
    }
    var ftag = t.closest && t.closest('[data-ftag]');
    if (ftag) {
      state.tag = ftag.getAttribute('data-ftag');
      state.offset = 0;
      fetchList(false);
      return;
    }
    var sbtn = t.closest && t.closest('[data-sort]');
    if (sbtn) {
      state.sort = sbtn.getAttribute('data-sort');
      state.offset = 0;
      fetchList(false);
      return;
    }
    if (t.id === 'hyc-more-btn') {
      t.disabled = true;
      t.textContent = '加载中…';
      fetchList(true);
      return;
    }
    var lbtn = t.closest && t.closest('[data-like]');
    if (lbtn) {
      var cid = parseInt(lbtn.getAttribute('data-like'), 10);
      apiReq('like', { id: cid }).then(function (d) {
        if (!d || !d.ok) return;
        if (state.pinned && state.pinned.id === cid) {
          state.pinned.like = d.like;
          state.pinned.liked = d.liked;
        }
        var it = state.items.find(function (x) { return x.id === cid; });
        if (it) { it.like = d.like; it.liked = d.liked; }
        renderAll();
      });
      return;
    }
    var rbtn = t.closest && t.closest('[data-reply]');
    if (rbtn) {
      var rid = parseInt(rbtn.getAttribute('data-reply'), 10);
      state.replyToId = state.replyToId === rid ? null : rid;
      state.replyToNick = rbtn.getAttribute('data-rnick') || '';
      renderAll();
      return;
    }
    var rs = t.closest && t.closest('[data-rsend]');
    if (rs) {
      var pid = parseInt(rs.getAttribute('data-rsend'), 10);
      var ri = root.querySelector('#hyc-r-inp');
      submitPost(pid, state.replyToNick, ri ? ri.value : '', rs);
      return;
    }
    var pinBtn = t.closest('[data-pin]');
    if(pinBtn && state.isAdmin){
      apiReq('admin',{op:'pin',id:+pinBtn.dataset.pin}).then(d=>{if(d.ok){state.offset=0; fetchList(false)}else showToast(d.msg)});
      return;
    }
    var dbtn = t.closest && t.closest('[data-del]');
    if (dbtn && state.isAdmin) {
      var did = parseInt(dbtn.getAttribute('data-del'), 10);
      if (!confirm('确定删除这条留言及其回复吗？')) return;
      apiReq('admin', { op: 'delete', id: did }).then(function (d) {
        if (d && d.ok) {
          state.offset=0; fetchList(false);
          showToast('已删除留言');
        }
      });
      return;
    }
    if (t.id === 'hyc-adm-btn') {
      if (state.isAdmin) {
        if (confirm('要退出站长管理模式吗？')) {
          state.adminKey = '';
          state.isAdmin = false;
          try { sessionStorage.removeItem(ADMIN_KEY_STORAGE); } catch (_) {}
          renderAll();
        }
      } else {
        var key = prompt('请输入站长管理口令：');
        if (!key) return;
        state.adminKey = key.trim();
        apiReq('admin', { op: 'verify', admin_key: state.adminKey }).then(function (d) {
          if (d && d.ok) {
            state.isAdmin = true;
            try { sessionStorage.setItem(ADMIN_KEY_STORAGE, state.adminKey); } catch (_) {}
            renderAll();
            showToast('👑 已进入站长模式');
          } else {
            state.adminKey = '';
            showToast((d && d.msg) || '口令不正确');
          }
        });
      }
    }
  });

  root.addEventListener('keydown', function (e) {
    if (e.target && e.target.id === 'hyc-r-inp' && e.key === 'Enter') {
      var btn = root.querySelector('[data-rsend]');
      if (btn) btn.click();
    }
  });

  // 响应式切列（保持严格从左到右）
  var lastCols = colCount();
  window.addEventListener('resize', function () {
    var c = colCount();
    if (c !== lastCols && state.loaded) {
      lastCols = c;
      var ww = root.querySelector('#hyc-wall-wrap');
      if (ww) ww.innerHTML = renderWallHtml();
    }
  });

  window.addEventListener('hy:account', syncUser);
  window.addEventListener('hy:session', syncUser);

  function boot() {
    if (state.loaded || state.loading) return;
    injectStyle();
    root.innerHTML = '<div class="hyc-empty">正在加载玩家留言墙…</div>';
    syncUser();
    fetchList(false);
  }

  // 滚到讨论区附近才懒加载，0 首屏阻塞
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (en) { return en.isIntersecting; })) {
        io.disconnect();
        boot();
      }
    }, { rootMargin: '450px 0px' });
    io.observe(root);
  } else {
    window.addEventListener('load', boot);
  }
})();
