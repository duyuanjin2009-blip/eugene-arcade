import {
  e,
  n,
  num,
  url,
  html,
  json,
  redirect,
  now,
  hash,
  same,
  random,
  check,
  siteUrl,
  configQuery,
  settings,
  defaultSettings,
  gameQuery,
  catQuery,
  shape,
  seo,
} from './core.js';
import { icon, listPage, editor, settingsPage, sorting, genrePage } from './templates.js';
import { icons } from './data.js';
import { edit, upload, removal } from './storage.js';
const nav = {
  index: ['游戏列表', 'list'],
  edit: ['新增游戏', 'plus'],
  settings: ['统计/广告代码', 'code'],
  genre: ['玩法归类', 'tag'],
  sort: ['分类排序', 'sort'],
  schema: ['数据检查', 'db'],
};
const genres = [
  '冒险闯关',
  '动作',
  '格斗',
  '射击',
  '角色扮演',
  '宠物养成',
  '武侠三国',
  '策略战棋',
  '体育竞速',
  '益智解谜',
  '棋牌桌游',
  '休闲',
  '其他',
];
const cookie = (t, ttl = 43200) =>
  '__Host-arcade=' + t + '; HttpOnly; Secure; Path=/; SameSite=Strict; Max-Age=' + ttl;
const guard = (csrf) => `<input type="hidden" name="csrf" value="${csrf}">`;
function layout(page, content, csrf = '', msg = '', status = 200) {
  const login = page === 'login';
  return html(
    `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><base href="/admin/"><title>${login ? '登录' : page === 'edit' && content.includes('保存全部修改') ? '编辑游戏' : nav[page][0]} · 游戏后台</title><link rel="icon" href="/icon.svg"><link rel="stylesheet" href="style.css"></head><body>
 ${
   login
     ? '<div class="login-wrap">'
     : `<div class="layout"><aside class="sidebar"><div class="brand"><i>🎮</i>我的游戏站后台</div><nav>
 ${Object.entries(nav)
   .map(([k, [label, ic]]) => `<a href="${k}.php" class="${page === k ? 'on' : ''}">${icon(ic)}${label}</a>`)
   .join(
     ''
   )}</nav><div class="foot"><a href="/" target="_blank" rel="noopener">打开网站 ↗</a> · <form method="post" action="logout.php" style="display:inline">${guard(csrf)}<button style="font:inherit;background:none;border:0;color:inherit;cursor:pointer">退出</button></form></div></aside><main class="content">`
 }
 ${msg ? `<div class="toast ok">${e(msg)}</div>` : ''}${content}${login ? '' : '</main>'}</div></body></html>`,
    status,
    {
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    }
  );
}
function login(error = '', status = 200) {
  return layout(
    'login',
    `<form method="post" class="card login"><h1>🎮 我的游戏站后台</h1><p class="muted" style="margin:0 0 20px">请登录后管理游戏</p>
 ${error ? `<div class="toast err">${e(error)}</div>` : ''}
 <div class="field"><label>用户名</label><input class="input" name="user" autocomplete="username" required autofocus></div>
 <div class="field"><label>密码</label><input class="input" name="pass" type="password" autocomplete="current-password" required></div>
 <button class="btn pri lg" style="width:100%">登录</button></form>`,
    '',
    '',
    status
  );
}
async function signIn(db, req) {
  const f = await req.formData(),
    ip = await hash(req.headers.get('CF-Connecting-IP') || 'local');
  const [[attempt], [secret]] = await db.batch([
    ['SELECT * FROM attempts WHERE ip=?', ip],
    ['SELECT admin_hash FROM credentials WHERE id=1'],
  ]);
  if (attempt?.n >= 5 && attempt.expires > now()) return login('失败次数过多，请 5 分钟后再试', 429);
  if (f.get('user') !== 'admin' || !same(await hash(String(f.get('pass'))), secret?.admin_hash)) {
    await db.run(
      'INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET n=CASE WHEN expires>? THEN n+1 ELSE 1 END,expires=excluded.expires',
      ip,
      now() + 300,
      now()
    );
    return login('用户名或密码错误', 403);
  }
  const token = random() + random();
  await db.batch([
    ['DELETE FROM attempts WHERE ip=? OR expires<=?', ip, now()],
    ['DELETE FROM sessions WHERE expires<=?', now()],
    ['INSERT INTO sessions VALUES(?,?)', await hash(token), now() + 43200],
  ]);
  return redirect('/admin/', { 'Set-Cookie': cookie(token) });
}
async function savePins(db, f, act) {
  const scope = num(f.get('scope')),
    id = num(f.get('id')),
    after = num(f.get('after'));
  let ids = f.getAll('ids[]').map((v) => num(v));
  if (act) {
    ids = (
      await db.all(
        'SELECT game_id FROM game_pins WHERE scope_id=? AND game_id<>? ORDER BY weight DESC',
        scope,
        id
      )
    ).map((r) => r.game_id);
    if (act !== 'pin_remove' && !f.has('unpin')) ids.splice(after ? ids.indexOf(after) + 1 : 0, 0, id);
  }
  const order = JSON.stringify([...new Set(ids)]);
  await db.batch([
    ['DELETE FROM game_pins WHERE scope_id=?', scope],
    [
      'INSERT INTO game_pins(scope_id,game_id,weight) SELECT ?,g.id,1000000-j.key FROM json_each(?) j JOIN games g ON g.id=j.value WHERE ?=0 OR EXISTS(SELECT 1 FROM game_category WHERE game_id=g.id AND category_id=?)',
      scope,
      order,
      scope,
      scope,
    ],
  ]);
  return json({ ok: true, msg: ids.length ? '排序已保存' : '已恢复按点击数排序' });
}
async function saveSettings(db, f, s) {
  const act = f.get('act');
  if (act === 'batch' || act === 'seo_batch') {
    check(s.id, '请先保存设置');
    const field = act === 'batch' ? 'inject_id' : 'seo_id';
    const r = await db.run('UPDATE games SET ' + field + '=? WHERE release IS NOT NULL', s.id);
    const total = r.meta.changes;
    return json({ ok: true, total, local: total, next: total, changed: total });
  }
  if (['apply', 'rollback'].includes(act)) {
    if (act === 'apply') {
      const run = Date.now();
      await db.batch([
        [
          'INSERT INTO home_history SELECT ?,id,home FROM games WHERE release IS NOT NULL AND has_home=0 AND home=0',
          run,
        ],
        ['UPDATE games SET home=1 WHERE id IN (SELECT game_id FROM home_history WHERE run=?)', run],
      ]);
    } else {
      const last = await db.one('SELECT MAX(run) id FROM home_history');
      if (last?.id)
        await db.batch([
          ['UPDATE games SET home=0 WHERE id IN (SELECT game_id FROM home_history WHERE run=?)', last.id],
          ['DELETE FROM home_history WHERE run=?', last.id],
        ]);
    }
  } else {
    const val = {};
    for (const [k, def] of Object.entries(defaultSettings)) {
      const raw = String(f.get(k) || '');
      val[k] = typeof def === 'boolean' ? f.has(k) : k === 'seo_suffix' ? raw : raw.trim();
    }
    for (const k of ['name', 'short', 'english'])
      check(val[k] && val[k].length <= 80, '请填写站点名称和简称');
    val.main = siteUrl(val.main);
    val.sponsor = siteUrl(val.sponsor);
    check(JSON.stringify(val).length < 90000, '设置内容太长');
    await db.run('INSERT INTO config(data) VALUES(?)', JSON.stringify(val));
  }
  return redirect('/admin/settings.php?saved=1');
}
function homeTool(csrf, games) {
  const missing = games.filter((g) => g.release && !g.home && !g.has_home);
  return `<form method="post" action="settings.php" class="card">${guard(csrf)}<div class="card-title">返回首页按钮</div><p>检查到 ${missing.length} 款本地游戏缺少返回链接。批量添加不会改动 R2 原始文件。</p>
 <details><summary>查看检查结果</summary>${missing.map((g) => '<p>' + e(g.name) + '</p>').join('')}</details><br><button class="btn pri" name="act" value="apply">批量添加</button> <button class="btn" name="act" value="rollback">撤销上次添加</button></form>`;
}
async function diagnostics(db, csrf, cats) {
  const [tables, errors, files] = await db.batch([
    [
      "SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'",
    ],
    ['PRAGMA foreign_key_check'],
    ['SELECT slug,bytes FROM retained'],
  ]);
  return `<div class="page-head"><h1>数据检查</h1></div>
 <form class="card" method="post">${guard(csrf)}<div class="card-title">游戏分类 · ${cats.length}</div>
 <div class="chips">${cats.map((c) => `<span class="tag">${e(c.name)} · ${c.n}</span>`).join('')}</div>
 <div class="field"><input class="input" name="category" maxlength="48" placeholder="新分类名称" required></div><button class="btn pri" name="act" value="category">新增分类</button></form>
 <div class="card"><div class="card-title">数据库结构 · ${tables.length} 张表</div><p>关联检查 · ${errors.length ? '发现 ' + errors.length + ' 个异常' : '正常'}</p>
 ${tables.map((t) => `<details><summary>${e(t.name)}</summary><pre style="white-space:pre-wrap">${e(t.sql)}</pre></details>`).join('')}</div>
 <div class="card"><div class="card-title">已保留的游戏文件 · ${files.length}</div>
 ${files.map((r) => `<form method="post">${guard(csrf)}<input type="hidden" name="slug" value="${e(r.slug)}">${e(r.slug)} <button class="btn sm" name="act" value="restore">恢复到游戏列表</button></form>`).join('')}</div>
 <form class="card" method="post" onsubmit="return confirm('确认更新？旧密码和口令将立即失效。')">${guard(csrf)}<div class="card-title">后台与留言管理凭据</div><p>重新生成两项随机凭据，下载后请妥善保管。旧会话会一起注销。</p><div class="field"><input class="input" type="password" name="current" placeholder="当前后台密码" required></div><button class="btn" name="act" value="rotate">生成并下载新凭据</button></form>`;
}
async function manage(db, f, act) {
  if (act === 'rotate') {
    const row = await db.one('SELECT admin_hash FROM credentials WHERE id=1');
    check(same(await hash(String(f.get('current'))), row.admin_hash), '密码不正确', 403);
    const pass = random(),
      key = random();
    await db.batch([
      ['UPDATE credentials SET admin_hash=?,comment_hash=? WHERE id=1', await hash(pass), await hash(key)],
      ['DELETE FROM sessions'],
    ]);
    return new Response(`后台用户名 admin\n后台密码 ${pass}\n评论站长口令 ${key}\n`, {
      headers: {
        'Content-Disposition': 'attachment; filename="arcade-credentials.txt"',
        'Content-Type': 'text/plain;charset=utf-8',
        'Cache-Control': 'no-store',
        'Set-Cookie': cookie('', 0),
      },
    });
  }
  if (act === 'restore') {
    await db.batch([
      [
        "INSERT INTO games(slug,release,bytes,name,game_url,published) SELECT slug,release,bytes,slug,'/'||slug||'/',? FROM retained WHERE slug=?",
        now(),
        f.get('slug'),
      ],
      ['DELETE FROM retained WHERE slug=?', f.get('slug')],
    ]);
    return redirect('/admin/');
  }
  const cat = String(f.get('category') || '').trim();
  check(
    cat &&
      cat.length <= 48 &&
      !['all', 'hot', '__unsure', '__proto__', 'constructor', '网页游戏'].includes(cat),
    '请换一个分类名'
  );
  await db.run('INSERT OR IGNORE INTO categories(category_name) VALUES(?)', cat);
  return redirect('/admin/schema.php?saved=1');
}

export async function admin(db, env, req, u, ctx) {
  const q = Object.fromEntries(u.searchParams),
    post = req.method === 'POST';
  const page =
    u.pathname
      .split('/')
      .pop()
      .replace(/\.php$/, '') || 'index';
  if (post) check(req.headers.get('Origin') === u.origin, '请求来源无效', 403);
  if (page === 'login') return post ? signIn(db, req) : login();
  const token = req.headers.get('cookie')?.match(/(?:^|; *)__Host-arcade=([a-f0-9]{64})(?:;|$)/)?.[1];
  const owner = token ? await hash(token) : '';
  if (!owner || !(await db.one('SELECT token FROM sessions WHERE token=? AND expires>?', owner, now()))) {
    if (post) return json({ ok: false, msg: '请重新登录' }, 401);
    return redirect('/admin/login.php');
  }
  const csrf = await hash('csrf:' + token),
    id = num(q.id),
    bucket = env.GAMES;
  if (page === 'upload') {
    check(post && same(req.headers.get('X-CSRF'), csrf), '上传验证失败', 403);
    return upload(db, bucket, req, q, owner);
  }
  if (page === 'logout' && !post) return redirect('/admin/');
  const f = post ? await req.formData() : null,
    act = f?.get('act');
  if (post) {
    check(same(f.get('csrf'), csrf), '请刷新页面再试', 403);
    if (page === 'logout') {
      await db.run('DELETE FROM sessions WHERE token=?', owner);
      return redirect('/admin/login.php', { 'Set-Cookie': cookie('', 0) });
    }
    if (page === 'edit') return edit(db, bucket, f, id, owner, ctx);
    if (page === 'settings') return saveSettings(db, f, settings(await db.one(configQuery)));
    if (page === 'sort' || (page === 'index' && act?.startsWith('pin_'))) return savePins(db, f, act);
    if (page === 'schema') return manage(db, f, act);
    if (page === 'genre') {
      if (act === 'create') {
        await db.run(
          'INSERT OR IGNORE INTO categories(category_name) SELECT value FROM json_each(?)',
          JSON.stringify(genres)
        );
        return redirect('/admin/genre.php?saved=1');
      }
      const map = JSON.parse(f.get('map') || '{}');
      check(
        Object.values(map).every((k) => genres.includes(k)),
        '未知玩法'
      );
      const input = JSON.stringify(map);
      await db.batch([
        [
          'INSERT OR IGNORE INTO categories(category_name) SELECT value FROM json_each(?)',
          JSON.stringify(genres),
        ],
        [
          'DELETE FROM game_category WHERE game_id IN (SELECT CAST(key AS INTEGER) FROM json_each(?)) AND category_id IN (SELECT id FROM categories WHERE category_name NOT IN (?,?,?))',
          input,
          'GBA',
          'fc红白机',
          '网页游戏',
        ],
        [
          'INSERT OR IGNORE INTO game_category SELECT CAST(j.key AS INTEGER),c.id FROM json_each(?) j JOIN categories c ON c.category_name=j.value',
          input,
        ],
      ]);
      return json({ ok: true, msg: '已保存 ' + Object.keys(map).length + ' 个游戏的玩法' });
    }
    if (page === 'index' && act === 'delete') {
      const row = await db.one('SELECT * FROM games WHERE id=?', num(f.get('id')));
      check(row, '游戏不存在');
      const changes = [['DELETE FROM games WHERE id=?', row.id]];
      if (row.release)
        changes.push(
          f.get('rmfiles') === '1'
            ? removal(row.release)
            : ['INSERT INTO retained VALUES(?,?,?)', row.slug, row.release, row.bytes]
        );
      await db.batch(changes);
      if (f.get('rmfiles') === '1')
        ctx.waitUntil(
          Promise.all(
            [row.image_url, row.video]
              .filter((p) => /^\/img\/moyu\/[a-f0-9]{32}\./.test(p))
              .map((p) => bucket.delete(p.slice(1)))
          )
        );
      return redirect('/admin/?saved=1');
    }
    if (page === 'index' && act === 'fix_neg') {
      await db.run('UPDATE games SET clicks=0 WHERE clicks<0');
      return redirect('/admin/');
    }
    check(false, '操作无效');
  }
  check(Object.hasOwn(nav, page), '页面不存在', 404);
  const render = (content) => layout(page, content, csrf, q.saved ? '保存成功' : '');
  const cats = await db.all(catQuery);
  if (page === 'schema') return render(await diagnostics(db, csrf, cats));
  if (page === 'edit') {
    const row = id ? await db.one(gameQuery + ' WHERE g.id=?', id) : null;
    check(!id || row, '游戏不存在', 404);
    const g = row
      ? { ...shape(row), url: row.game_url, title: row.name, desc: row.description, img: row.image_url }
      : { url: '', slug: '', img: '', title: '', cats: [], mobile: 1, pc: 1 };
    return render(editor({ csrf, g, id, host: u.host, cats, justAdded: q.new === '1' }));
  }
  const games = (await db.all(gameQuery + ' ORDER BY g.clicks DESC,g.id DESC')).map(shape);
  if (page === 'settings') {
    const s = settings(await db.one(configQuery));
    if (q.act === 'seo_preview') {
      const g = games.find((g) => g.id === id);
      return json(g ? seo(g, s) : { err: '没有找到这个游戏' });
    }
    return render(settingsPage({ csrf, s }) + homeTool(csrf, games));
  }
  if (page === 'genre') {
    const guesses = [
      [/跑|冒险|跳/, '冒险闯关'],
      [/射|枪|STG/, '射击'],
      [/球|车|RAC/, '体育竞速'],
      [/拼|谜|PUZ/, '益智解谜'],
      [/格斗|FTG/, '格斗'],
      [/宠物|精灵/, '宠物养成'],
      [/RPG/, '角色扮演'],
    ];
    const items = games.map((g) => {
      const saved = g.cats.find((c) => genres.includes(c));
      return {
        id: g.id,
        n: g.name,
        g: saved || guesses.find(([re]) => re.test(g.name))?.[1] || '其他',
        u: !saved,
        c: g.clicks,
        p: { web: '网页', gba: 'GBA', fc: 'FC' }[g.platform],
        img: g.img,
        w: g.cats.join(' · '),
      };
    });
    return render(
      genrePage({ csrf, icons, genres, items, pending: items.filter((g) => g.u).length }) +
        `<form class="card" method="post" action="genre.php">${guard(csrf)}<button class="btn" name="act" value="create">补齐全部玩法分类</button></form>`
    );
  }
  const scope = num(q.c),
    scopeName = cats.find((c) => c.id === scope)?.name || '全部游戏';
  const pins = new Map(
    (await db.all('SELECT game_id,weight FROM game_pins WHERE scope_id=?', scope)).map((p) => [
      p.game_id,
      p.weight,
    ])
  );
  const c = q.c || '',
    s = q.s || '',
    o = q.o || 'manual';
  const rows = games
    .filter(
      (g) =>
        (!scope || g.cats.includes(scopeName)) &&
        (c !== '__nocover' || !g.image_url) &&
        (!s || (g.name + ' ' + g.game_url).toLowerCase().includes(s.toLowerCase()))
    )
    .map((g) => ({
      ...g,
      title: g.name,
      url: g.game_url,
      img: g.image_url,
      views: g.clicks,
      pin: pins.get(g.id) || 0,
    }))
    .sort((a, b) =>
      o === 'new' ? b.id - a.id : (o === 'hot' ? 0 : b.pin - a.pin) || b.clicks - a.clicks || b.id - a.id
    );
  if (page === 'sort')
    return render(
      sorting({
        csrf,
        cats,
        scope,
        scopeName,
        preview: url('/', { category: scope ? scopeName : 'all' }),
        games: rows.map((g) => ({ ...g, img: g.img || '/icon.svg' })),
        pinnedN: rows.filter((g) => g.pin).length,
      })
    );
  const pages = Math.ceil(rows.length / 50),
    current = Math.max(1, Math.min(pages, num(q.p, 1)));
  let pager = '';
  for (let i = 1; i <= pages; i++)
    if (i === 1 || i === pages || Math.abs(i - current) <= 4)
      pager += `<a class="${current === i ? 'cur' : ''}" href="${e(url('/admin/', { s, c, o, p: i }))}">${i}</a>`;
  return render(
    listPage({
      csrf,
      cats,
      scope,
      scopeName,
      c,
      s,
      o,
      canDrag: o === 'manual' && c !== '__nocover',
      all: games.length,
      clicks: games.reduce((x, g) => x + g.clicks, 0),
      neg: games.filter((g) => g.clicks < 0).length,
      nocover: games.filter((g) => !g.image_url).length,
      total: rows.length,
      rows: rows.slice((current - 1) * 50, current * 50),
      pages,
      page: current,
      pager,
    })
  );
}
