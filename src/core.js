export const e = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]
  );
export const js = (s) => JSON.stringify(s).replaceAll('<', '\\u003c');
export const n = (s) => Number(s || 0).toLocaleString('en-US');
export const num = (s, d = 0, max = 1e8) => (/^\d+$/.test(s) ? Math.min(max, Number(s)) : d);
export const url = (path, parameters = {}) => {
  const q = new URLSearchParams(
    Object.entries(parameters).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  return path + (q.size ? '?' + q : '');
};
export const now = () => Math.floor(Date.now() / 1000);
export const day = (offset = 0) =>
  new Date(Date.now() + 28800000 - offset * 86400000).toISOString().slice(0, 10);
export const random = () => crypto.randomUUID().replaceAll('-', '');
export async function hash(s) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
export function same(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  const encoder = new TextEncoder();
  if (crypto.subtle.timingSafeEqual)
    return crypto.subtle.timingSafeEqual(encoder.encode(a), encoder.encode(b));
  return a === b;
}
export const headers = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cache-Control': 'no-store',
};
export const html = (s, status = 200, h = {}) =>
  new Response(s, { status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', ...h } });
export const json = (body, status = 200, h = {}) =>
  Response.json(body, { status, headers: { ...headers, ...h } });
export const redirect = (location, h = {}) =>
  new Response(null, { status: 303, headers: { ...headers, location, ...h } });
export function check(test, msg, status = 400) {
  if (!test) throw Object.assign(new Error(msg), { status });
}
export function db(env) {
  const stmt = (sql, ...values) =>
    values.length ? env.DB.prepare(sql).bind(...values) : env.DB.prepare(sql);
  return {
    stmt,
    all: async (...args) => (await stmt(...args).all()).results,
    one: (...args) => stmt(...args).first(),
    run: (...args) => stmt(...args).run(),
    batch: async (list) => (await env.DB.batch(list.map((args) => stmt(...args)))).map((row) => row.results),
  };
}
export const defaultSettings = {
  name: '我的游戏大全',
  short: '游戏大全',
  english: 'Web Games',
  main: '',
  hero: '',
  sponsor: '',
  thanks: '',
  head_extra_html: '',
  head_code: '',
  body_code: '',
  skip_if: '51.la\npagead2.googlesyndication.com',
  auto_inject: true,
  scope: 'entry',
  seo_on: true,
  seo_title: 'orig',
  seo_suffix: ' | 我的游戏大全',
  seo_strip: '| 我的游戏大全\n- 我的游戏大全',
  seo_desc: '《{name}》是一款免费在线{genre}小游戏，无需下载，打开网页即可畅玩。',
  seo_kw: '{name}, {name}在线玩, {genre}游戏, 在线{genre}游戏, {platform}, 网页小游戏, 免费小游戏',
  translate: false,
};
export function settings(row) {
  return { ...defaultSettings, ...JSON.parse(row?.data || '{}'), id: row?.id || null };
}
export const configQuery = 'SELECT * FROM config ORDER BY id DESC LIMIT 1';
export const catQuery =
  'SELECT c.id,c.category_name name,count(gc.game_id) n FROM categories c LEFT JOIN game_category gc ON c.id=gc.category_id GROUP BY c.id ORDER BY c.id';
export const gameQuery = `SELECT g.*,COALESCE((SELECT json_group_array(c.category_name) FROM game_category gc JOIN categories c ON c.id=gc.category_id WHERE gc.game_id=g.id),'[]') cats FROM games g`;
export function shape(g) {
  g.cats = JSON.parse(g.cats);
  g.platform = g.cats.includes('GBA') ? 'gba' : g.cats.includes('fc红白机') ? 'fc' : 'web';
  g.genre = g.cats.find((c) => !['GBA', 'fc红白机', '网页游戏'].includes(c)) || '其他';
  g.img = g.image_url || '/icon.svg';
  return g;
}
export const siteUrl = (v, local = false) => {
  if (!v) return '';
  if (local && /^\/(?!\/)/.test(v) && !/[\\\r\n]/.test(v)) return v;
  let u;
  try {
    u = new URL(v);
  } catch {}
  check(
    u && ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password,
    '请填写完整的 http 或 https 地址'
  );
  return u.href;
};
export function seo(g, s) {
  const platform = { fc: 'FC红白机', gba: 'GBA掌机', web: '网页' }[g.platform];
  const fill = (t) =>
    t.replace(/\{(name|genre|platform)\}/g, (_, k) => ({ name: g.name, genre: g.genre, platform })[k]);
  return {
    name: g.name,
    genre: g.genre,
    platform,
    desc: fill(s.seo_desc),
    kw: fill(s.seo_kw),
    local: !!g.release,
  };
}
export const cleanPath = (p) =>
  p &&
  p.length < 850 &&
  !p.split('/').some((v) => !v || v === '.' || v.startsWith('.') || /[\\\0-\x1f]/.test(v)) &&
  !/\.(php\d*|phtml|cgi|aspx?|jsp|py|sh|exe|pl)$/i.test(p);
export const validSlug = (s) =>
  /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(s) &&
  !['js', 'admin', 'assets', 'data', 'en', 'api', 'img', 'topics', 'tools', 'cdn-cgi'].includes(
    s.toLowerCase()
  );
