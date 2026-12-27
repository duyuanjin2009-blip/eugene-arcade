import {
  e,
  n,
  url,
  js,
  num,
  html,
  json,
  redirect,
  day,
  now,
  settings,
  catQuery,
  gameQuery,
  shape,
  configQuery,
  check,
} from './core.js';
import { icons, series, seriesEN, categories, aliases } from './data.js';

const byChinese = Object.fromEntries(
  Object.entries(categories)
    .filter(([, v]) => v[0])
    .map(([k, v]) => [v[0], k])
);
const platformCode = { 网页游戏: 'web', fc红白机: 'fc', GBA: 'gba' };
const enPath = (k) => '/en/category/' + k + '/';
const enPlat = { web: 'browser', fc: 'nes', gba: 'gba' };
const fmt = (g) => ({
  id: g.id,
  name: g.name,
  url: g.game_url,
  thumb: g.img,
  clicks: g.clicks,
  mobile: g.mobile,
  zh: +(g.language === 'Chinese'),
  cat: g.genre,
  desc: g.description || '无需下载，打开网页即可畅玩。',
  ctl: g.controls,
});
function decodeSafe(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
const title = (g) => g.en_title || g.name;
const fold = (t) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .replaceAll('’', "'");
const inCat = (g, c) =>
  !c ||
  c === 'all' ||
  c === 'hot' ||
  (Object.hasOwn(platformCode, c) ? g.platform === platformCode[c] : g.cats.includes(c));
function shuffleScore(seed, id) {
  let h = 2166136261;
  for (const c of seed + ':' + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}
function sorted(data, sort, category, seed) {
  const { games, cats, pins } = data,
    scope = cats.find((c) => c.name === category)?.id || 0;
  const weight = (g) => pins.get(scope + ':' + g.id) || 0;
  return games.slice().sort((a, b) => {
    if (sort === 'new') return b.id - a.id;
    if (sort === 'az') return title(a).localeCompare(title(b), 'en', { numeric: true });
    if (sort === 'rand') return shuffleScore(seed, a.id) - shuffleScore(seed, b.id);
    return (sort === 'hot' ? 0 : weight(b) - weight(a)) || b.clicks - a.clicks || b.id - a.id;
  });
}
function card(g, first = false) {
  return `<a class="gc" href="${e(g.game_url)}" target="_blank" rel="noopener" data-name="${e(g.name)}" data-id="${g.id}">
 <span class="gc-img"><img class="game-img" src="${e(g.img)}" data-cover="${e(g.img)}" alt="${e(g.name)}" loading="${first ? 'eager' : 'lazy'}" decoding="async"></span>
 <span class="gc-body"><span class="gc-name">${e(g.name)}</span><span class="gc-clicks">▶ ${n(g.clicks)}</span></span></a>`;
}
function row(name, icon, cat, sort, items, total, limit = 6) {
  const link = url('/', { category: cat, sort: sort === 'new' ? sort : '' }),
    list = items.slice(0, limit);
  return `<section class="row" data-cat="${e(cat)}" data-sort="${sort}" data-offset="${list.length}">
 <div class="row-h"><h2><span>${icon}</span>${e(name)}${total ? '<span class="n"> ' + n(total) + ' 款</span>' : ''}</h2>
 <a class="more" href="${e(link)}">查看全部 ›</a><div class="nav"><button type="button" data-dir="-1" aria-label="向左">‹</button><button type="button" data-dir="1" aria-label="向右">›</button></div></div>
 <div class="track">${list.map((g) => card(g, sort === 'new')).join('')}<a class="more-card" href="${e(link)}"><b>›</b>查看全部</a></div></section>`;
}
function feed(data, q) {
  const { games, s } = data,
    mob = q.tab !== 'all',
    cat = q.cat || '',
    off = num(q.offset),
    lim = num(q.limit, 16, 30) || 16;
  const web = games.filter((g) => g.platform === 'web'),
    mt = web.filter((g) => g.mobile).length,
    retro = games.length - web.length;
  let list = sorted(data, cat === 'hot' ? 'rec' : 'new', 'all').filter(
    (g) =>
      inCat(g, cat) &&
      (!mob ||
        (g.mobile && g.platform === 'web') ||
        (['fc红白机', 'GBA'].includes(cat) && g.platform !== 'web'))
  );
  const total = list.length;
  let hero = null;
  if (mob && !cat && total) {
    const pool = [
      ...new Set([
        ...list.slice(0, 10),
        ...list
          .filter((g) => g.clicks >= 150)
          .sort((a, b) => b.clicks - a.clicks)
          .slice(0, 6),
      ]),
    ];
    hero =
      list.find((g) => s.hero && g.slug === s.hero) ||
      (now() - list[0].published <= 172800 ? list[0] : pool[shuffleScore(day(), 1) % pool.length]);
    list = list.filter((g) => g !== hero);
  }
  return json({
    items: list.slice(off, off + lim).map(fmt),
    total,
    done: off + lim >= list.length,
    hero: !off && hero ? fmt(hero) : null,
    counts: {
      mobile_web: mt,
      retro,
      mobile_total: mt + retro,
      pc_only: web.length - mt,
      all_total: games.length,
    },
  });
}
// Share catalogue reads between the desktop view, mobile feed and English list.
// Cache only public game fields. User sessions and moderation state never enter the snapshot.
export const snapshotKey = (u) => new URL('/.catalogue-cache/v1', u).href;
async function publicData(db, u, ctx) {
  const cache = globalThis.caches?.default;
  const key = snapshotKey(u);
  const hit = cache && (await cache.match(key));
  if (hit) return hit.json();
  const query = gameQuery.replace(
    'g.*',
    'g.id,g.name,g.game_url,g.image_url,g.clicks,g.slug,g.en_title,g.description,g.language,g.quick,g.pc,g.mobile,g.controls,g.published,g.video'
  );
  const data = await db.batch([[query], [catQuery], ['SELECT * FROM game_pins']]);
  if (cache && data[0].length > 24)
    ctx.waitUntil(
      cache
        .put(key, Response.json(data, { headers: { 'Cache-Control': 'public,max-age=30' } }))
        .catch(() => {})
    );
  return data;
}
export async function catalogue(db, u, ctx) {
  const path = u.pathname,
    q = Object.fromEntries(u.searchParams);
  const isHome = (path === '/' || path === '/index.php') && !q.ajax && !q.category && !q.search;
  const [[rows, cats, pins], [conf, stats]] = await Promise.all([
    publicData(db, u, ctx),
    db.batch([[configQuery], [isHome ? 'SELECT count(*) n FROM hy_comments WHERE status=1' : 'SELECT 0 n']]),
  ]);
  const games = rows.map(shape),
    s = settings(conf[0]),
    data = { games, cats, pins: new Map(pins.map((p) => [p.scope_id + ':' + p.game_id, p.weight])), s };
  if (path === '/data/game-descs.json') {
    const m = Object.create(null);
    for (const g of games) {
      const a = new URL(g.game_url, u),
        k = (a.host === u.host ? '' : a.host + '/') + decodeSafe(a.pathname).replace(/^\/|\/$/g, '');
      m[k.toLowerCase()] = {
        d: fmt(g).desc,
        c: g.controls,
        t: [g.genre, ...(!g.mobile ? ['仅电脑'] : []), ...(g.language === 'Chinese' ? ['中文'] : [])],
      };
    }
    return json({ m, f: [], g: [], r: {} });
  }
  if (path === '/img/moyu/videos.json')
    return json(
      Object.fromEntries(
        games
          .filter((g) => g.video && g.image_url)
          .map((g) => [new URL(g.image_url, u).pathname.slice(1), g.video])
      )
    );
  if (path.startsWith('/en/')) return english(data, u, q);
  if (q.ajax === 'mfeed') return feed(data, q);
  if (q.ajax === 'row') {
    const off = num(q.offset),
      lim = num(q.limit, 12, 30) || 12;
    const list = sorted(data, q.sort, q.cat, '1')
      .filter((g) => inCat(g, q.cat))
      .slice(off, off + lim + 1);
    return json({
      html: list
        .slice(0, lim)
        .map((g) => card(g))
        .join(''),
      n: Math.min(lim, list.length),
      done: list.length <= lim,
    });
  }
  if (path === '/sitemap.php' || path === '/sitemap.xml') {
    const links = [
      '/',
      '/en/',
      '/topics/',
      '/topics/moyu.html',
      '/topics/hot-pc.html',
      '/topics/fc.html',
      '/topics/rank.html',
      ...cats.filter((c) => c.n).map((c) => url('/', { category: c.name })),
      ...Object.keys(categories).map(enPath),
      ...games.filter((g) => g.slug).map((g) => g.game_url),
    ];
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?><?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        links.map((l) => '<url><loc>' + e(u.origin + l) + '</loc></url>').join('') +
        '</urlset>',
      { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
    );
  }
  if (q.category === '最近上新+本站热门') {
    q.category = 'all';
    q.sort = 'new';
  }
  const special = path !== '/' && path !== '/index.php',
    cat = q.category || '',
    search = q.search?.trim() || '',
    home = !special && !cat && !search;
  const topics = {
    '/topics/': '全部专题',
    '/topics/moyu.html': '上班摸鱼合集',
    '/topics/hot-pc.html': '网页版大作',
    '/topics/fc.html': 'FC / GBA 怀旧',
    '/topics/rank.html': '全站排行榜专题',
    '/sponsor.html': '赞赏与支持',
  };
  const label = topics[path] || (search ? '搜索「' + search + '」' : cat === 'all' ? '所有游戏' : cat);
  const heading = home ? s.name + ' - 免费热门网页小游戏在线畅玩' : label + ' - ' + s.name;
  const desc = s.name + '收录 ' + n(games.length) + ' 款免费网页小游戏，支持手机和电脑，打开即玩。';
  const items = cats.filter((c) => c.n && c.name !== '推荐'),
    groups = items.some((c) => c.name === '动作冒险' || c.name === '动作格斗')
      ? [
          [
            { name: '网页游戏', n: games.filter((g) => g.platform === 'web').length },
            ...items.filter((c) => c.name === 'GBA' || c.name === 'fc红白机'),
          ],
          items.filter((c) => !platformCode[c.name]),
        ]
      : [items];
  const link = (c) => e(url('/', { category: c.name })),
    on = (k) => (k ? 'on' : '');
  const alt = url(byChinese[cat] ? enPath(byChinese[cat]) : '/en/', {
    search,
    plat: enPlat[q.plat],
    page: q.page,
  });
  const canonical =
    u.origin +
    url(path === '/' || path === '/index.php' ? '/' : path, {
      category: cat,
      search,
      plat: q.plat,
      page: q.page,
    });
  let content = `<div class="chips" aria-label="热门系列">${Object.entries(series)
    .map(
      ([label, kw]) =>
        `<a class="chip ${on(search === kw)}" href="/?search=${encodeURIComponent(kw)}">${label}</a>`
    )
    .join('')}</div>`;
  if (home) {
    content =
      `<section class="hero"><h1><b>🎮 ${e(s.name)}</b></h1><span class="sub">让烦恼在【这场冒险】中永远 Game Over！</span>
  <div class="stats"><span class="pill">共 <b>${n(games.length)}</b> 款</span>${s.main ? `<a class="pill home-pill" href="${e(s.main)}" target="_blank" rel="noopener">🏠 返回主站 ↗</a>` : ''}</div></section>
  <div class="tip" id="mTip" hidden>💻 建议电脑端玩；手机请关闭竖屏锁定，横屏体验更好<button id="mTipClose">×</button></div>` +
      content;
    content +=
      row('最近上新', '🆕', 'all', 'new', sorted(data, 'new'), 0, 10) +
      row('本站热门', '🔥', 'all', 'rec', sorted(data, 'rec'), 0, 10);
    for (const c of groups.at(-1))
      if (c.name !== '热门')
        content += row(
          c.name,
          icons[c.name] || '🎲',
          c.name,
          'rec',
          sorted({ ...data, games: games.filter((g) => inCat(g, c.name)) }, 'rec', c.name),
          c.n
        );
    content += '<section id="hy-comments" aria-label="玩家留言墙"></section>';
  } else {
    const sort = q.sort || 'rec',
      seed = q.seed || day();
    let list = sorted(data, sort, cat, seed).filter(
      (g) =>
        (search
          ? fold(g.name + ' ' + g.en_title + ' ' + g.cats.join(' ')).includes(fold(search))
          : inCat(g, cat)) &&
        (!enPlat[q.plat] || q.plat === g.platform)
    );
    if (path === '/topics/moyu.html') list = list.filter((g) => g.quick || g.cats.includes('休闲'));
    if (path === '/topics/hot-pc.html') list = list.filter((g) => g.pc && g.platform === 'web');
    if (path === '/topics/fc.html') list = list.filter((g) => g.platform !== 'web');
    const pages = Math.ceil(list.length / 30),
      page = Math.max(1, Math.min(pages, num(q.page, 1)));
    const href = (o) =>
      e(url(path, { category: cat, search, plat: q.plat, sort: q.sort, seed: q.seed, ...o }));
    content = special ? '' : content;
    content += `<div class="list-h"><h2>${e(label)}</h2>${!special ? `<span class="n">${n(list.length)} 款</span>` : ''}`;
    for (const [key, values] of [
      ['plat', { '': '全部平台', web: '网页', fc: 'FC', gba: 'GBA' }],
      ['sort', { rec: '推荐', hot: '最热', new: '最新', rand: '随机' }],
    ]) {
      if (!cat || (key === 'plat' && platformCode[cat])) continue;
      content += `<nav class="seg ${key}">${Object.entries(values)
        .map(
          ([k, v]) =>
            `<a class="${on((key === 'sort' ? sort : q.plat || '') === k)}" href="${href({ [key]: k, page: '', seed: key === 'sort' ? '' : q.seed })}" ${k === 'rand' ? 'data-random-sort rel="nofollow"' : ''}>${v}</a>`
        )
        .join('')}</nav>`;
    }
    content += '</div>';
    if (path === '/sponsor.html')
      content += `<section class="hero"><h1>☕ 感谢支持</h1><p style="white-space:pre-wrap">${e(s.thanks || '欢迎在首页留言，推荐你喜欢的游戏。')}</p>${s.sponsor ? `<a class="btn pri" target="_blank" rel="noopener" href="${e(s.sponsor)}">支持本站 ↗</a>` : '<a class="btn pri" href="/#hy-comments">去留言</a>'}</section>`;
    else if (path === '/topics/')
      content +=
        '<div class="chips">' +
        Object.entries(topics)
          .slice(1, 5)
          .map(([k, t]) => `<a class="chip" href="${k}">${t} ›</a>`)
          .join('') +
        '</div>';
    else if (path === '/topics/rank.html') content += '<div id="hy-mc-rank-slot"></div>';
    else {
      content += list.length
        ? `<div class="grid">${list
            .slice((page - 1) * 30, page * 30)
            .map((g, i) => card(g, i < 6))
            .join('')}</div>`
        : '<div class="empty">没有找到相关游戏，换个关键词试试～</div>';
      if (pages > 1) {
        content += '<nav class="pager">';
        let last = 0;
        for (let i = 1; i <= pages; i++)
          if (i === 1 || i === pages || Math.abs(i - page) <= 2) {
            if (i > last + 1) content += '<span>…</span>';
            content += `<a class="${on(i === page)}" href="${href({ page: i })}">${i}</a>`;
            last = i;
          }
        content += '</nav>';
      }
    }
  }
  return html(`<!doctype html><html lang="zh-CN" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
 <title>${e(heading)}</title><meta name="description" content="${e(desc)}"><meta name="keywords" content="小游戏,网页游戏,手机游戏,${e(label)}"><meta name="theme-color" content="#0e1016">
 <link rel="canonical" href="${e(canonical)}"><link rel="alternate" hreflang="en" href="${e(u.origin + alt)}"><link rel="icon" href="/icon.svg">
 <script>try{var t=localStorage.getItem('hy-theme');if(t)document.documentElement.dataset.theme=t}catch{}</script>
 <link rel="stylesheet" href="/site.css">${s.head_extra_html}
 <script type="application/ld+json">${js({ '@context': 'https://schema.org', '@type': 'WebSite', name: s.name, url: u.origin + '/', potentialAction: { '@type': 'SearchAction', target: u.origin + '/?search={search_term_string}', 'query-input': 'required name=search_term_string' } })}</script></head><body>
 <aside class="rail" aria-label="游戏分类"><a class="rail-logo" href="/"><i>🐬</i><span>${e(s.name)}</span></a><nav>
 <a href="/" class="${on(home)}"><span class="ic">🏠</span><span class="lb">首页</span></a>
 ${groups.map((group, j) => '<div class="sep"></div>' + (groups.length > 1 ? `<div class="grp">${j ? '玩法' : '平台'}</div>` : '') + group.map((c) => `<a href="${link(c)}" class="${on(cat === c.name)}" title="${e(c.name)}"><span class="ic">${icons[c.name] || '🎲'}</span><span class="lb">${e(c.name)}</span><span class="ct">${c.n}</span></a>`).join('')).join('')}
 <div class="sep"></div><a href="/random_game.php" target="_blank"><span class="ic">🎲</span><span class="lb">随机来一个</span></a></nav></aside>
 <div class="main"><header class="top" id="top"><div class="wrap top-in">
 <a class="brand" href="/">🎮 ${e(s.short)}</a><form class="search" action="/" role="search"><input name="search" value="${e(search)}" placeholder="搜索 ${n(games.length)} 款游戏…" aria-label="搜索游戏" enterkeyhint="search"><button aria-label="搜索">🔍</button></form>
 <div class="top-actions"><div class="tool-grp"><button type="button" class="t-rank" id="hy-top-rank">🏆 排行榜</button>
 <a class="t-msg" id="hy-top-msg" href="${home ? '' : '/'}#hy-comments">💬 留言${stats[0].n ? `<span class="mini-cnt" id="hy-msg-cnt">${stats[0].n}</span>` : ''}</a>
 <a class="t-sp" href="/sponsor.html" target="_blank" rel="noopener">☕ 赞赏</a></div><span class="vsep"></span>
 <a class="btn pri" href="/random_game.php" target="_blank">🎮 随机玩</a>
 <a class="btn icon-btn en-btn" lang="en" hreflang="en" href="${e(alt)}">EN</a><button class="btn icon-btn" id="themeBtn" aria-label="切换深色/浅色">🌓</button></div></div>
 <nav class="catbar"><a href="/" class="${on(home)}">🏠 首页</a>${groups
   .flat()
   .map((c) => `<a href="${link(c)}" class="${on(cat === c.name)}">${icons[c.name] || '🎲'} ${e(c.name)}</a>`)
   .join('')}<a href="/random_game.php" target="_blank">🎲 随机</a></nav></header>
 <main class="wrap">${content}</main>
 <footer class="footer wrap">© ${e(s.name)} · 共 ${n(games.length)} 款免费网页小游戏<div style="margin-top:10px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap"><span>精选专题：</span>${Object.entries(
   topics
 )
   .slice(0, 5)
   .reverse()
   .map(([k, v]) => `<a href="${k}">${v}</a>`)
   .join('')}</div></footer></div>
 <script src="/js/catalog.js"></script><script src="/js/hy-rank.js" defer></script>
 ${home ? '<script src="/js/hy-comments.js" defer></script>' : ''}
 <script src="/js/hover-video.js" defer></script><script src="/js/hover-desc.js" defer></script><script src="/js/mobile-app.js" defer></script></body></html>`);
}

function english(data, u, q) {
  const { games, s } = data,
    match = u.pathname.match(/^\/en\/category\/([\w-]+)\/(?:index.php)?$/);
  if (q.random === '1' && games.length)
    return redirect('/en/play.php?id=' + games[Math.floor(Math.random() * games.length)].id);
  if (u.pathname === '/en/play.php') {
    const g = games.find((g) => g.id === num(q.id));
    check(g, 'Game not found', 404);
    return html(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title(g))} · ${e(s.english)}</title><style>body{margin:0;background:#10121a;color:white;height:100dvh;display:flex;flex-direction:column;font:15px system-ui}header{display:flex;align-items:center;gap:14px;padding:8px 14px}h1{font-size:16px;flex:1}a{color:#bdaeff}iframe{border:none;flex:1}main{margin:auto}</style></head><body><header><a href="/en/">🎮 Home</a><h1>${e(title(g))}</h1><a href="${e(g.game_url)}" target="_blank" rel="noopener">Open game ↗</a></header>${g.slug ? `<iframe src="${e(g.game_url)}" allow="autoplay; fullscreen; gamepad; pointer-lock" allowfullscreen></iframe>` : `<main><a href="${e(g.game_url)}">Play game ↗</a></main>`}</body></html>`
    );
  }
  const key = match?.[1] || 'all',
    query = q.search?.trim() || '',
    home = !match && !query;
  check(Object.hasOwn(categories, key), 'Category not found', 404);
  const language = (g) =>
    g.language ||
    (/英文|\(英\)/.test(g.name)
      ? 'English'
      : /汉化|中文/.test(g.name)
        ? 'Chinese'
        : /日文/.test(g.name)
          ? 'Japanese'
          : 'Language unverified');
  function group(k, g) {
    if (k === 'quick') return g.quick && g.platform === 'web';
    if (k === 'english') return language(g) === 'English';
    if (k === 'visual') return language(g) === 'Visual';
    return inCat(g, categories[k][0]);
  }
  const search = (g) =>
    !query ||
    fold(
      g.name +
        ' ' +
        title(g) +
        ' ' +
        Object.entries(aliases)
          .filter(([k]) => title(g).includes(k))
          .map(([, v]) => v)
          .join(' ')
    ).includes(fold(query));
  const seed = q.seed || day(),
    list = sorted(data, q.sort || 'hot', 'all', seed).filter(
      (g) => group(key, g) && (!q.plat || q.plat === enPlat[g.platform]) && search(g)
    );
  const pages = Math.ceil(list.length / 30),
    page = Math.max(1, Math.min(pages, num(q.page, 1))),
    heading = home ? 'Free online games' : query ? 'Search results for “' + query + '”' : categories[key][1];
  const zh = url('/', {
    category: key === 'all' ? '' : categories[key][0],
    search: query,
    plat: { browser: 'web', nes: 'fc', gba: 'gba' }[q.plat],
    page: q.page,
  });
  const counts = {},
    groups = {};
  for (const [k, [cn]] of Object.entries(categories))
    if (cn) {
      groups[k] = list.filter((g) => group(k, g));
      counts[k] = home ? groups[k].length : games.filter((g) => group(k, g)).length;
    }
  const nav = (mobile) =>
    Object.keys(counts)
      .map(
        (k) =>
          (!mobile && ['all', 'action-adventure'].includes(k)
            ? `<div class="sep"></div><div class="grp">${k === 'all' ? 'Platforms' : 'Genres'}</div>`
            : '') +
          `<a href="${enPath(k)}" class="${match && k === key ? 'on' : ''}"><span class="ic">${icons[categories[k][0]] || '🎮'}</span> <span class="lb">${e(categories[k][1])}</span>${mobile ? '' : `<span class="ct">${counts[k]}</span>`}</a>`
      )
      .join('');
  const tile = (g, details = false) =>
    `<div class="gc"><a href="/en/play.php?id=${g.id}" target="_blank" rel="noopener" data-play="${e(g.name)}" data-id="${g.id}"><span class="gc-img"><img class="game-img" loading="lazy" decoding="async" src="${e(g.img)}" alt=""></span><span class="gc-body"><span class="gc-name">${e(title(g))}</span><span class="gc-clicks">▶ ${n(g.clicks)}</span></span></a>${details ? `<div class="card-notes">${e(language(g))}${g.platform === 'web' ? '' : `<details><summary>Version details</summary>${e(g.name)}</details>`}</div>` : ''}</div>`;
  const section = (label, rows, link) =>
    rows.length
      ? `<section class="row"><div class="row-h"><h2>${e(label)}</h2><a class="more" href="${link}">View all ›</a><div class="nav"><button data-step="-1">‹</button><button data-step="1">›</button></div></div><div class="track">${rows
          .slice(0, 10)
          .map((g) => tile(g))
          .join('')}</div></section>`
      : '';
  const options = (o, val) =>
    Object.entries(o)
      .map(([k, v]) => `<option value="${k}" ${val === k ? 'selected' : ''}>${v}</option>`)
      .join('');
  const next = (i) =>
    e(
      url(u.pathname, {
        search: query,
        plat: q.plat,
        sort: q.sort,
        seed: q.sort === 'rand' ? seed : '',
        page: i,
      })
    );
  const body = home
    ? `<section class="hero"><h1><b>${e(s.english)}</b></h1><div class="stats"><span class="pill"><b>${n(games.length)}</b> games</span></div></section>
 <div class="chips">${seriesEN.map((name) => `<a class="chip" href="/en/?search=${encodeURIComponent(name)}">${e(name)}</a>`).join('')}</div>
 ${section('🆕 Recently added', sorted(data, 'new'), enPath('all') + '?sort=new')}${section('🔥 Most played', list, enPath('all'))}
 ${Object.keys(groups)
   .slice(4)
   .map((k) => section((icons[categories[k][0]] || '🎮') + ' ' + categories[k][1], groups[k], enPath(k)))
   .join('')}`
    : `<div class="list-h"><h1>${e(heading)}</h1><span>${n(list.length)} games</span></div>
 <form class="filters">${query ? `<input type="hidden" name="search" value="${e(query)}">` : ''}<label>Platform <select name="plat">${options({ '': 'All platforms', browser: 'Browser', nes: 'NES / Famicom', gba: 'Game Boy Advance' }, q.plat)}</select></label>
 <label>Sort <select name="sort">${options({ '': 'Most played', new: 'Recently added', az: 'Title A–Z', rand: 'Shuffle' }, q.sort)}</select></label><button>Apply</button></form>
 <div class="grid">${list
   .slice((page - 1) * 30, page * 30)
   .map((g) => tile(g, true))
   .join('')}</div>${list.length ? '' : '<p>No games found. Try a shorter English or Chinese title.</p>'}
 ${pages > 1 ? `<nav class="pager">${page > 1 ? `<a href="${next(page - 1)}">← Previous</a>` : ''} Page ${page} of ${pages} ${page < pages ? `<a href="${next(page + 1)}">Next →</a>` : ''}</nav>` : ''}`;
  return html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(heading)} | ${e(s.english)}</title><meta name="description" content="Browse free online games for mobile and desktop."><link rel="canonical" href="${e(u.origin + u.pathname)}"><link rel="alternate" hreflang="zh-CN" href="${e(u.origin + zh)}">${query || q.sort || q.plat ? '<meta name="robots" content="noindex,follow">' : ''}
 <link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/en/catalog.css"><script defer src="/en/site.js"></script></head>
 <body data-zero="${query && !list.length ? 1 : 0}"><aside class="rail"><a class="rail-logo" href="/en/"><i>🐬</i><span>${e(s.english)}</span></a><nav><a href="/en/" class="${home ? 'on' : ''}"><span class="ic">🏠</span><span class="lb">Home</span></a>${nav(false)}<a href="/en/?random=1" data-random target="_blank" rel="noopener"><span class="ic">🎲</span><span class="lb">Random game</span></a></nav></aside>
 <div class="main"><header class="top"><div class="wrap top-in"><a class="brand" href="/en/">🐬 Arcade</a><form class="search" action="/en/"><input name="search" value="${e(query)}" placeholder="Search ${games.length} games…"><button>🔍</button></form><div class="top-actions"><a class="btn" href="${e(zh)}">中文</a><a class="btn pri" href="/en/?random=1" data-random target="_blank" rel="noopener">🎲 Random</a><button class="btn icon-btn" id="theme">🌓</button></div></div><nav class="catbar"><a href="/en/">🏠 Home</a>${nav(true)}</nav></header>
 <main class="wrap">${body}<footer class="footer"><nav class="collections">${['english', 'visual', 'quick'].map((k) => `<a href="${enPath(k)}">${categories[k][1]}</a>`).join('')}</nav>${e(s.english)} · <a href="${e(zh)}">中文</a></footer></main></div></body></html>`);
}
