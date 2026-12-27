const { Miniflare } = require('miniflare');
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const root = path.resolve(__dirname, '..');
const file = (k) => fs.readFileSync(path.join(root, k), 'utf8');
const digest = (s) => crypto.createHash('sha256').update(s).digest('hex');
async function create() {
  const password = crypto.randomBytes(21).toString('base64url'),
    moderator = crypto.randomBytes(21).toString('base64url');
  const mf = new Miniflare({
    port: +process.env.PORT || 8911,
    host: '127.0.0.1',
    modules: true,
    modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
    modulesRoot: root,
    scriptPath: root + '/src/worker.js',
    compatibilityDate: '2026-07-01',
    assets: {
      directory: root + '/public',
      binding: 'ASSETS',
      assetConfig: { html_handling: 'none', not_found_handling: 'none' },
      routerConfig: { has_user_worker: true },
    },
    d1Databases: ['DB'],
    r2Buckets: ['GAMES'],
  });
  const db = await mf.getD1Database('DB'),
    bucket = await mf.getR2Bucket('GAMES');
  for (const sql of (file('schema.sql') + file('seed.sql')).split(';').filter((s) => s.trim()))
    await db.prepare(sql.trim()).run();
  await db
    .prepare('INSERT INTO credentials VALUES(1,?,?,?)')
    .bind(digest(password), digest(moderator), crypto.randomUUID())
    .run();
  for (const f of ['index.html', 'cover.svg'])
    await bucket.put('games/demo-v1/' + f, file('seed/demo-clicker/' + f));
  if (require.main === module)
    console.log('Local only, temporary credentials:', { user: 'admin', password, moderator });
  console.log('READY', (await mf.ready).toString());
  return mf;
}
if (require.main === module)
  create().catch((e) => {
    console.error(e);
    process.exit(1);
  });
module.exports = create;
