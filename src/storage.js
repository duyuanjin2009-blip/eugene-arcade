import {
  random,
  check,
  num,
  now,
  validSlug,
  cleanPath,
  gameQuery,
  shape,
  settings,
  seo,
  e,
  json,
  redirect,
  siteUrl,
  configQuery,
} from './core.js';
import { titles } from './data.js';
const prefix = (v) => 'games/' + v + '/';
const mime = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'application/javascript',
  mjs: 'application/javascript',
  cjs: 'application/javascript',
  json: 'application/json',
  map: 'application/json',
  wasm: 'application/wasm',
  txt: 'text/plain; charset=utf-8',
  xml: 'application/xml',
  webmanifest: 'application/manifest+json',
  svg: 'image/svg+xml',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  ico: 'image/x-icon',
  gif: 'image/gif',
  avif: 'image/avif',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  pdf: 'application/pdf',
  zip: 'application/zip',
};
function metadata(path) {
  const parts = path.toLowerCase().split('.'),
    enc = { gz: 'gzip', br: 'br' }[parts.at(-1)];
  if (enc) parts.pop();
  return {
    httpMetadata: {
      contentType: mime[parts.pop()] || 'application/octet-stream',
      ...(enc ? { contentEncoding: enc } : {}),
    },
  };
}
export async function upload(db, bucket, req, q, owner) {
  const { act, token, path, slug } = q;
  if (act === 'begin') {
    check(validSlug(slug), '目录名无效或已保留，请换一个英文目录名');
    const g = await db.one('SELECT id FROM games WHERE slug=?', slug);
    check(
      !g || g.id === num(q.id) || (!num(q.id) && q.overwrite === '1'),
      '该目录已存在，请使用编辑或勾选覆盖',
      409
    );
    const key = random();
    await db.run('INSERT INTO uploads(token,owner,created,slug) VALUES(?,?,?,?)', key, owner, now(), slug);
    return json({ ok: true, token: key });
  }
  check(
    cleanPath(path) &&
      (await db.one(
        'SELECT token FROM uploads WHERE token=? AND owner=? AND created>?',
        token || '',
        owner,
        now() - 86400
      )),
    '上传任务已失效或路径不允许',
    403
  );
  const key = prefix(token) + path;
  const size = +req.headers.get('content-length');
  check(size >= 0 && size <= 12 * 1048576, '请分片上传', 413);
  if (act === 'put') await bucket.put(key, req.body || new Uint8Array(), metadata(path));
  else if (act === 'start') {
    const part = await bucket.createMultipartUpload(key, metadata(path));
    return json({ ok: true, uploadId: part.uploadId });
  } else if (act === 'part' || act === 'finish') {
    const task = bucket.resumeMultipartUpload(key, q.uploadId);
    if (act === 'part') return json({ ok: true, part: await task.uploadPart(num(q.number), req.body) });
    await task.complete(await req.json());
  } else check(false, '请求无效');
  return json({ ok: true });
}
export async function cleanup(db, bucket) {
  const cutoff = now() - 86400;
  await db.batch([
    ['INSERT OR IGNORE INTO cleanup SELECT token,0 FROM uploads WHERE created<?', cutoff],
    ['DELETE FROM uploads WHERE created<?', cutoff],
  ]);
  const rows = await db.all('SELECT prefix FROM cleanup WHERE after<=? LIMIT 5', now());
  for (const row of rows) {
    const id = row.prefix;
    if (
      await db.one(
        'SELECT id FROM games WHERE release=? UNION ALL SELECT 1 FROM retained WHERE release=?',
        id,
        id
      )
    )
      continue;
    const resp = await bucket.list({ prefix: prefix(id), limit: 500 });
    if (resp.objects.length) await bucket.delete(resp.objects.map((x) => x.key));
    if (!resp.truncated) await db.run('DELETE FROM cleanup WHERE prefix=?', id);
  }
}
export const removal = (release) => [
  'INSERT OR IGNORE INTO cleanup(prefix,after) VALUES(?,?)',
  release,
  now() + 3600,
];
async function cover(bucket, data) {
  check(/^data:image\/jpeg;base64,/.test(data) && data.length < 4e6, '请上传有效的 JPEG 封面');
  const path = 'img/moyu/' + random() + '.jpg';
  const raw = Uint8Array.from(atob(data.split(',')[1]), (c) => c.charCodeAt(0));
  check(raw[0] === 255 && raw[1] === 216, '封面格式错误');
  await bucket.put(path, raw, metadata(path));
  return '/' + path;
}
async function discard(bucket, url) {
  if (/^\/img\/moyu\/[a-f0-9]{32}\.(jpg|mp4|webm)$/.test(url)) await bucket.delete(url.slice(1));
}
export async function translate(db, g) {
  if (!g || !g.auto_en || !/\p{Script=Han}/u.test(g.name)) return;
  await db.run('UPDATE games SET retry=? WHERE id=?', now() + 3600, g.id);
  try {
    const res = await fetch(
      'https://api.mymemory.translated.net/get?' + new URLSearchParams({ langpair: 'zh-CN|en', q: g.name }),
      { signal: AbortSignal.timeout(6500) }
    );
    if (!res.ok) return;
    const t = (await res.json()).responseData?.translatedText;
    if (t && t.length <= 240 && !/[<>\p{Script=Han}]/u.test(t))
      await db.run(
        'UPDATE games SET en_title=?,auto_en=0 WHERE id=? AND name=? AND auto_en=1',
        t,
        g.id,
        g.name
      );
  } catch {
    /* Retried by the next maintenance pass. */
  }
}
export async function edit(db, bucket, f, id, owner, ctx) {
  let g = id ? await db.one('SELECT * FROM games WHERE id=?', id) : null;
  check(!id || g, '游戏不存在', 404);
  const act = f.get('act');
  if (act === 'thumb' || act === 'video' || act === 'video_del') {
    check(g, '请先保存游戏');
    const img = act === 'thumb',
      field = img ? 'image_url' : 'video';
    let path = '';
    if (img) path = await cover(bucket, f.get('thumb_data'));
    if (act === 'video') {
      const v = f.get('video');
      check(
        v && v.size && v.size <= 25 * 1048576 && ['video/mp4', 'video/webm'].includes(v.type),
        '仅支持 25 MB 以内的 MP4 或 WebM 视频'
      );
      const head = new Uint8Array(await v.slice(0, 12).arrayBuffer());
      check(
        v.type === 'video/mp4'
          ? String.fromCharCode(...head.slice(4, 8)) === 'ftyp'
          : head[0] === 26 && head[1] === 69,
        '视频文件无效'
      );
      path = '/img/moyu/' + random() + '.' + v.type.split('/')[1];
      await bucket.put(path.slice(1), v.stream(), metadata(path));
    }
    await db.run('UPDATE games SET ' + field + '=? WHERE id=?', path, id);
    ctx.waitUntil(discard(bucket, g[field]));
    return json({ ok: true, url: path });
  }
  const str = (k) => String(f.get(k) || '').trim();
  const cats = [...new Set(f.getAll('cats[]').map((v) => num(v)))],
    name = str('title');
  check(name && name.length <= 255 && cats.length && cats.every(Boolean), '请填写名称并选择分类');
  check(f.has('mobile') || f.has('pc'), '至少选择一种设备');
  const token = str('token'),
    s = settings(await db.one(configQuery));
  let slug = g?.slug || null,
    release = g?.release || null,
    link = str('url'),
    retained;
  if (token) {
    const task = await db.one(
      'SELECT * FROM uploads WHERE token=? AND owner=? AND created>?',
      token,
      owner,
      now() - 86400
    );
    check(task && task.slug === str('slug') && (!slug || slug === task.slug), '请重新选择游戏上传');
    slug = task.slug;
    const old = await db.one('SELECT * FROM games WHERE slug=?', slug);
    if (old && old.id !== id) {
      check(!g && f.has('overwrite'), '目录已存在', 409);
      g = old;
      id = old.id;
    }
    retained = await db.one('SELECT * FROM retained WHERE slug=?', slug);
    check(!retained || f.has('overwrite'), '已保留同名文件，请勾选覆盖后再上传');
    const entry = await bucket.head(prefix(token) + 'index.html');
    check(entry?.size, '未找到有效入口，旧版本已保留');
    link = '/' + slug + '/';
    release = token;
  } else if (slug) link = g.game_url;
  else {
    link = siteUrl(link);
    check(link, '请填写游戏网址或上传文件');
  }
  let img = str('img') ? siteUrl(str('img'), true) : '';
  if (token && img === '/' + slug + '/cover.svg' && !(await bucket.head(prefix(token) + 'cover.svg')))
    img = '';
  if (str('thumb_data')) img = await cover(bucket, str('thumb_data'));
  const en = str('en_title') || (Object.hasOwn(titles, name) ? titles[name] : '');
  const data = {
    name,
    game_url: link,
    slug,
    release,
    image_url: img,
    description: str('desc').slice(0, 2000),
    controls: str('controls').slice(0, 800),
    en_title: en.slice(0, 255),
    auto_en: +(!en && /\p{Script=Han}/u.test(name)),
    mobile: +f.has('mobile'),
    pc: +f.has('pc'),
    quick: +f.has('quick'),
    language: str('language').slice(0, 20),
    published: token ? now() : g?.published || now(),
    has_home: token ? num(str('has_home')) : g?.has_home || 0,
    bytes: token ? num(str('bytes'), 0, 1073741824) : g?.bytes || 0,
    inject_id: token && s.auto_inject ? s.id : g?.inject_id || null,
    seo_id: s.seo_on ? s.id : g?.seo_id || null,
  };
  const keys = Object.keys(data),
    vals = Object.values(data);
  const queries = [
    id
      ? [`UPDATE games SET ${keys.map((k) => k + '=?').join(',')} WHERE id=? RETURNING id`, ...vals, id]
      : [
          `INSERT INTO games(${keys.join(',')}) VALUES(${keys.map(() => '?').join(',')}) RETURNING id`,
          ...vals,
        ],
  ];
  if (id) queries.push(['DELETE FROM game_category WHERE game_id=?', id]);
  queries.push([
    'INSERT INTO game_category SELECT (SELECT id FROM games WHERE game_url=?),value FROM json_each(?)',
    link,
    JSON.stringify(cats),
  ]);
  if (token) {
    queries.push(['DELETE FROM uploads WHERE token=?', token], ['DELETE FROM retained WHERE slug=?', slug]);
    for (const old of [g, retained]) if (old?.release) queries.push(removal(old.release));
  }
  const [[saved]] = await db.batch(queries);
  if (s.translate && data.auto_en) ctx.waitUntil(translate(db, { ...data, id: saved.id }));
  if (g?.image_url !== img) ctx.waitUntil(discard(bucket, g?.image_url));
  return json({ ok: true, id: saved.id, capture: !!token && !img });
}

function gameHTML(response, g, ad, opt, entry) {
  const home =
    entry && g.home && !g.has_home
      ? '<a href="/" target="_top" style="position:fixed;top:max(10px,env(safe-area-inset-top));left:10px;z-index:2147483640;border-radius:30px;padding:7px 12px;background:#12152bc9;color:white;text-decoration:none;font:13px system-ui">← 返回首页</a>'
      : '';
  const info = entry && opt ? seo(g, opt) : null;
  const apply = ad && (entry || ad.scope === 'all');
  const skip = apply
    ? ad.skip_if
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean)
    : [];
  function title(t) {
    let a = opt.seo_title === 'name' ? g.name : t.trim() || g.name;
    for (const end of [...opt.seo_strip.split(/\r?\n/), opt.seo_suffix].map((v) => v.trim()).filter(Boolean))
      if (a.endsWith(end)) a = a.slice(0, -end.length).trim();
    return a + opt.seo_suffix;
  }
  const head = info
    ? `<meta name="description" content="${e(info.desc)}"><meta name="keywords" content="${e(info.kw)}">`
    : '';
  if (!apply && !info && !home) return response;
  const rewrite = new HTMLRewriter();
  let fullTitle = '',
    seenTitle = false,
    skipAd = false,
    closedHead = false,
    closedBody = false;
  if (info) {
    rewrite.on('head title', {
      element(t) {
        seenTitle = true;
        t.remove();
      },
      text(t) {
        if (fullTitle.length < 512) fullTitle += t.text;
      },
    });
    for (const k of ['description', 'keywords'])
      rewrite.on('head meta[name="' + k + '"]', {
        element(el) {
          el.remove();
        },
      });
  }
  if (apply)
    rewrite.on('script', {
      element(el) {
        if (skip.some((k) => (el.getAttribute('src') || '').includes(k))) skipAd = true;
      },
      text(t) {
        if (skip.some((k) => t.text.includes(k))) skipAd = true;
      },
    });
  rewrite.on('head', {
    element(tag) {
      tag.onEndTag((end) => {
        closedHead = true;
        const name = info
          ? '<title>' + e(title(seenTitle ? fullTitle.replaceAll('&amp;', '&') : '')) + '</title>'
          : '';
        end.before(name + head + (apply && !skipAd ? ad.head_code : ''), { html: true });
      });
    },
  });
  rewrite.on('body', {
    element(tag) {
      tag.onEndTag((end) => {
        closedBody = true;
        end.before(home + (apply && !skipAd ? ad.body_code : ''), { html: true });
      });
    },
  });
  rewrite.onDocument({
    end(doc) {
      if (!closedHead)
        doc.append(
          (info ? '<title>' + e(title('')) + '</title>' : '') + head + (apply && !skipAd ? ad.head_code : ''),
          { html: true }
        );
      if (!closedBody) doc.append(home + (apply && !skipAd ? ad.body_code : ''), { html: true });
    },
  });
  return rewrite.transform(response);
}
export async function serve(db, bucket, req, u) {
  const media = u.pathname.startsWith('/img/moyu/');
  let [slug, ...rest] = decodeURIComponent(u.pathname.slice(1)).split('/');
  if (!media && !validSlug(slug)) return null;
  if (!media && !rest.length) {
    if (await db.one('SELECT id FROM games WHERE slug=?', slug)) return redirect('/' + slug + '/' + u.search);
    return null;
  }
  if (!rest.at(-1)) rest[rest.length - 1] = 'index.html';
  const path = rest.join('/');
  if (!cleanPath(path)) return null;
  const entry = path === 'index.html',
    isHTML = /\.html?$/i.test(path);
  let g, ad, opt, key;
  if (media) {
    if (!/^\/img\/moyu\/[a-f0-9]{32}\.(jpg|mp4|webm)$/.test(u.pathname)) return null;
    key = u.pathname.slice(1);
  } else {
    const row = await db.one((isHTML ? gameQuery : 'SELECT release FROM games g') + ' WHERE slug=?', slug);
    if (!row?.release) return null;
    key = prefix(row.release) + path;
    if (isHTML) {
      g = shape(row);
      if (g.inject_id || g.seo_id) {
        const configs = await db.all('SELECT * FROM config WHERE id IN (?,?)', g.inject_id, g.seo_id);
        ad = configs.find((c) => c.id === g.inject_id);
        opt = configs.find((c) => c.id === g.seo_id);
        if (ad) ad = settings(ad);
        if (opt) opt = settings(opt);
      }
    }
  }
  const range = !isHTML && req.headers.get('Range');
  const obj = await bucket.get(key, range ? { range: req.headers } : {});
  if (!obj) return null;
  const h = new Headers({
    'Content-Type': metadata(path).httpMetadata.contentType,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': media ? 'public,max-age=31536000,immutable' : 'no-cache',
  });
  obj.writeHttpMetadata(h);
  if (!isHTML) {
    h.set('Accept-Ranges', 'bytes');
    h.set('ETag', obj.httpEtag);
    if (req.headers.get('If-None-Match') === obj.httpEtag) {
      await obj.body.cancel();
      return new Response(null, { status: 304, headers: h });
    }
    if (range && obj.range) {
      const r = obj.range,
        start = r.offset ?? Math.max(0, obj.size - r.suffix),
        end = Math.min(obj.size, start + (r.length || obj.size)) - 1;
      h.set('Content-Range', `bytes ${start}-${end}/${obj.size}`);
      return new Response(obj.body, { status: 206, headers: h });
    }
  }
  const res = new Response(obj.body, { headers: h });
  return isHTML ? gameHTML(res, g, ad, opt, entry) : res;
}
