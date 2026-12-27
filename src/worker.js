import { db as connect, html, json, check, redirect, now, settings, configQuery, siteUrl } from './core.js';
import { catalogue, snapshotKey } from './catalog.js';
import { comments, clicks } from './community.js';
import { admin } from './admin.js';
import { serve, cleanup, translate } from './storage.js';

async function respond(request, env, ctx) {
  const u = new URL(request.url),
    path = u.pathname,
    db = connect(env);
  const get = ['GET', 'HEAD'].includes(request.method);
  check(get || request.method === 'POST', '请求方法不受支持', 405);
  if (path === '/admin' || path === '/en' || path === '/topics') return redirect(path + '/');
  if (path === '/tools/add-home-link.php') return redirect('/admin/settings.php');
  if (path.startsWith('/admin/')) {
    const result = await admin(db, env, request, u, ctx);
    if (
      !get &&
      result.status < 400 &&
      !['/admin/upload', '/admin/login.php', '/admin/logout.php'].includes(path) &&
      globalThis.caches?.default
    ) {
      await caches.default.delete(snapshotKey(u)).catch(() => {});
    }
    return result;
  }
  if (!get && request.headers.has('Origin'))
    check(request.headers.get('Origin') === u.origin, '来源无效', 403);
  if (path === '/update_clicks.php') return clicks(db, request, u);
  if (path === '/api/comments.php') return comments(db, request, u);
  if (path === '/en/metrics.php') return new Response(null, { status: get ? 405 : 204 });
  check(get, '请求方法不受支持', 405);
  if (path === '/random_game.php') {
    const game = await db.one('SELECT game_url FROM games ORDER BY random() LIMIT 1');
    return redirect(game?.game_url || '/');
  }
  if (path === '/favicon.png' || path === '/favicon.ico') return redirect('/icon.svg');
  if (path === '/t.php') {
    const image = u.searchParams.get('u') || '';
    return redirect(
      image && (await db.one('SELECT id FROM games WHERE image_url=? LIMIT 1', image))
        ? siteUrl(image, true)
        : '/icon.svg'
    );
  }
  if (/^\/en\/category\/[\w-]+$/.test(path)) return redirect(path + '/' + u.search);
  if (
    [
      '/',
      '/index.php',
      '/en/',
      '/en/index.php',
      '/en/play.php',
      '/sitemap.xml',
      '/sitemap.php',
      '/img/moyu/videos.json',
      '/data/game-descs.json',
      '/sponsor.html',
      '/topics/',
      '/topics/moyu.html',
      '/topics/hot-pc.html',
      '/topics/rank.html',
      '/topics/fc.html',
    ].includes(path) ||
    /^\/en\/category\/[\w-]+\/(index\.php)?$/.test(path)
  )
    return catalogue(db, u, ctx);
  if (request.headers.get('Service-Worker') === 'script') return new Response('Forbidden', { status: 403 });
  const game = await serve(db, env.GAMES, request, u);
  if (game) return game;
  const page = await env.ASSETS.fetch(new URL('/404.html', u));
  return new Response(page.body, {
    status: 404,
    headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
export default {
  async fetch(request, env, ctx) {
    try {
      const response = await respond(request, env, ctx);
      return request.method === 'HEAD' ? new Response(null, response) : response;
    } catch (err) {
      const status =
        err.status ||
        (err instanceof URIError || err instanceof SyntaxError
          ? 400
          : /UNIQUE constraint/i.test(err.message)
            ? 409
            : 500);
      if (status >= 500)
        console.error({ event: 'request_error', type: err.name, reason: String(err.message).slice(0, 130) });
      if (status >= 500 && request.method === 'GET' && request.headers.get('accept')?.includes('text/html')) {
        const page = await env.ASSETS.fetch(new URL('/503.html', request.url));
        return html(page.body, 503);
      }
      return json(
        {
          ok: false,
          msg: err.status
            ? err.message
            : status === 409
              ? '游戏地址或名称重复'
              : status === 400
                ? '请求格式错误'
                : '服务暂时不可用，请稍后重试',
        },
        status
      );
    }
  },
  async scheduled(event, env, ctx) {
    const db = connect(env);
    await cleanup(db, env.GAMES);
    await db.batch([
      ['DELETE FROM sessions WHERE expires<?', now()],
      ['DELETE FROM attempts WHERE expires<?', now()],
    ]);
    if (settings(await db.one(configQuery)).translate) {
      const jobs = await db.all(
        'SELECT id,name,auto_en FROM games WHERE auto_en=1 AND retry<=? LIMIT 8',
        now()
      );
      for (const job of jobs) await translate(db, job);
    }
  },
};
