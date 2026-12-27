const test = require('node:test');
const assert = require('node:assert/strict');
const start = require('./dev.cjs');

test('D1, R2, static assets and HTMLRewriter in workerd', async (t) => {
  const server = await start();
  t.after(() => server.dispose());
  const base = (await server.ready).origin;
  const db = await server.getD1Database('DB');
  const bucket = await server.getR2Bucket('GAMES');
  const get = (path) => server.dispatchFetch(base + path);
  assert.equal((await get('/admin/upload.js')).status, 200);
  assert.equal((await get('/api/comments.php?action=list')).status, 200);
  const original = await (await get('/demo-clicker/')).text();
  await db
    .prepare('UPDATE config SET data=? WHERE id=1')
    .bind(
      JSON.stringify({
        head_code: '<meta name="test" content="ok">',
        seo_title: 'name',
        seo_suffix: ' — test',
      })
    )
    .run();
  await db.prepare('UPDATE games SET seo_id=1,inject_id=1 WHERE id=1').run();
  const modified = await (await get('/demo-clicker/')).text();
  assert.match(modified, / — test<\/title>/);
  assert.match(modified, /name="test" content="ok"/);
  assert.equal((modified.match(/<title>/g) || []).length, 1);
  assert.equal(await (await bucket.get('games/demo-v1/index.html')).text(), original);
  await db
    .prepare(
      "WITH RECURSIVE t(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM t WHERE i<1007) INSERT INTO games(name,game_url) SELECT 'Test '||i,'/g'||i||'/' FROM t"
    )
    .run();
  for (let i = 0; i < 2; i++) {
    const data = await (await get('/?ajax=mfeed&tab=mobile&offset=1000')).json();
    assert.equal(data.total, 1008);
    assert.equal(data.items.length, 7);
  }
});
