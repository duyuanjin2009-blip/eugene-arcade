import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocal } from './local.js';
import { categories } from '../src/data.js';

const origin = 'http://127.0.0.1:8899';
async function session() {
  const site = await createLocal();
  let cookie = '',
    csrf = '';
  async function call(path, body, h = {}) {
    const headers = new Headers({ Origin: origin, ...h });
    if (cookie) headers.set('Cookie', cookie);
    if (body && typeof body === 'object' && !(body instanceof URLSearchParams))
      body = new URLSearchParams(body);
    const r = await site.fetch(new Request(origin + path, { headers, method: body ? 'POST' : 'GET', body }));
    if (r.headers.has('Set-Cookie')) cookie = r.headers.get('Set-Cookie').split(';')[0];
    return r;
  }
  async function login() {
    const res = await call('/admin/login.php', { user: 'admin', pass: site.password });
    assert.equal(res.status, 303);
    csrf = (await (await call('/admin/')).text()).match(/name="csrf" value="(\w+)"/)[1];
    return csrf;
  }
  return { site, call, login };
}

test('catalogue, 38 English categories and all admin views', async () => {
  const { call, login } = await session();
  for (const path of [
    '/',
    '/en/',
    '/en/play.php?id=1',
    '/?search=演示',
    '/sitemap.xml',
    '/topics/',
    '/sponsor.html',
    '/demo-clicker/',
    '/demo-clicker/cover.svg',
    ...Object.keys(categories).map((k) => '/en/category/' + k + '/'),
  ]) {
    assert.equal((await call(path)).status, 200, path);
  }
  assert.equal((await call('/unknown-route')).status, 404);
  assert.equal((await call('/admin/')).status, 303);
  assert.equal((await call('/admin/settings.php', { act: 'batch' })).status, 401);
  await login();
  for (const page of ['index', 'edit', 'edit.php?id=1', 'settings', 'sort', 'genre', 'schema']) {
    const r = await call('/admin/' + (page.includes('?') ? page : page + '.php'));
    assert.equal(r.status, 200, page);
    assert.doesNotMatch(await r.text(), /<\?php/);
  }
  assert.equal((await call('/admin/index.php', { act: 'delete', id: 1 })).status, 403);
});
test('comments, rate limit, replies, toggling likes, pin and delete', async () => {
  const { call, site } = await session();
  const api = async (action, data, key = '') =>
    (
      await call('/api/comments.php?action=' + action, data ? JSON.stringify(data) : undefined, {
        'X-HY-Admin': key,
        'Content-Type': 'application/json',
      })
    ).json();
  const { item } = await api('post', { nick: 'test', content: '<script>test</script>' });
  assert.doesNotMatch(item.html, /<script>/);
  assert.equal((await api('post', { content: 'too fast' })).ok, false);
  assert.equal((await api('post', { content: 'reply', parent_id: item.id }, site.secret)).item.master, true);
  assert.equal((await api('list&tag=master')).items[0].replies.length, 1);
  for (const goal of [1, 0, 1]) assert.equal((await api('like', { id: item.id })).like, goal);
  assert.equal((await api('admin', { op: 'delete', id: item.id })).ok, false);
  assert.ok((await api('admin', { op: 'pin', id: item.id }, site.secret)).ok);
  assert.equal((await api('list')).pinned.id, item.id);
  await api('admin', { op: 'delete', id: item.id }, site.secret);
  assert.equal((await api('list')).total_all, 0);
});
test('upload, ranking, failed replacement, retain, restore, delete', async () => {
  const { site, call, login } = await session(),
    csrf = await login(),
    h = { 'X-CSRF': csrf };
  // Test byte-for-byte publication with both optional transformations off.
  // The separate workerd suite verifies both HTMLRewriter transformations.
  site.env.DB.db
    .prepare('UPDATE config SET data=?')
    .run(JSON.stringify({ auto_inject: false, seo_on: false }));
  async function begin(id = 0) {
    const r = await call('/admin/upload?act=begin&slug=qa-test&id=' + id, new URLSearchParams(), h);
    return (await r.json()).token;
  }
  const token = await begin();
  assert.equal(
    (await call('/admin/upload?act=put&token=' + token + '&path=../bad.php', 'bad', h)).status,
    403
  );
  const put = await call(
    '/admin/upload?act=put&token=' + token + '&path=index.html',
    '<title>game</title>',
    h
  );
  assert.equal(put.status, 200);
  const fields = { title: 'Test', csrf, token, slug: 'qa-test', mobile: 'on', 'cats[]': '4' };
  const saved = await (await call('/admin/edit.php', fields)).json();
  assert.equal(saved.id, 2);
  assert.equal((await call('/admin/edit.php?id=2', { ...fields, token: await begin(2) })).status, 400);
  assert.equal(await (await call('/qa-test/')).text(), '<title>game</title>');
  await call('/update_clicks.php', { game_id: 2 });
  for (const days of [1, 7, 30]) {
    const hot = await (await call('/update_clicks.php?hot=' + days)).json();
    assert.equal(hot.items[0].count, 1);
  }
  await call('/admin/sort.php', { csrf, scope: '0', 'ids[]': '2' });
  assert.match((await (await call('/?ajax=row&cat=all&limit=1')).json()).html, /qa-test/);
  await call('/admin/genre.php', { csrf, act: 'save', map: '{"2":"射击"}' });
  assert.match(await (await call('/?category=射击')).text(), /qa-test/);
  await call('/admin/index.php', { csrf, act: 'delete', id: 2 });
  assert.equal((await call('/qa-test/')).status, 404);
  await call('/admin/schema.php', { csrf, act: 'restore', slug: 'qa-test' });
  assert.equal((await call('/qa-test/')).status, 200);
  await call('/admin/index.php', { csrf, act: 'delete', id: 3, rmfiles: 1 });
  assert.equal((await call('/qa-test/')).status, 404);
  await call('/admin/logout.php', { csrf });
  assert.equal((await call('/admin/')).status, 303);
});
test('mobile list includes entries beyond 1000', async () => {
  const { site, call } = await session();
  site.env.DB.db.exec(
    "WITH RECURSIVE t(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM t WHERE i<1007) INSERT INTO games(name,game_url) SELECT 'Test '||i,'/g'||i||'/' FROM t"
  );
  const feed = await (await call('/?ajax=mfeed&tab=mobile&offset=1000')).json();
  assert.equal(feed.total, 1008);
  assert.equal(feed.items.length, 7);
});
