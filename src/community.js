import { e, num, json, now, day, hash, same, check } from './core.js';

export async function clicks(db, req, u) {
  if (req.method === 'GET' && u.searchParams.has('hot')) {
    const days = [0, 1, 7, 30].includes(+u.searchParams.get('hot')) ? +u.searchParams.get('hot') : 30;
    const from = day(days - 1);
    const entries = days
      ? await db.all(
          `SELECT g.id,g.name,g.game_url url,g.image_url img,SUM(h.plays) count
    FROM hy_hot_daily h JOIN games g ON g.id=h.game_id WHERE h.play_day BETWEEN ? AND ?
    GROUP BY g.id ORDER BY count DESC,g.id DESC LIMIT 50`,
          from,
          day()
        )
      : await db.all(
          'SELECT id,name,game_url url,image_url img,clicks count FROM games ORDER BY clicks DESC,id DESC LIMIT 50'
        );
    const first = (await db.one('SELECT MIN(play_day) d FROM hy_hot_daily')).d;
    return json(
      {
        ok: true,
        days,
        from: days ? (first && first > from ? first : from) : null,
        partial: !!days && (!first || first > from),
        items: entries.map((g) => ({ ...g, img: g.img || '/icon.svg' })),
      },
      200,
      { 'Cache-Control': 'public,max-age=20' }
    );
  }
  check(req.method === 'POST', '请使用 POST', 405);
  const f = await req.formData(),
    id = num(f.get('game_id')),
    name = String(f.get('game_name') || '').slice(0, 255);
  const where = id ? 'id=?' : 'id=(SELECT id FROM games WHERE name=? ORDER BY id LIMIT 1)';
  await db.batch([
    [`UPDATE games SET clicks=clicks+1 WHERE ${where}`, id || name],
    [
      `INSERT INTO hy_hot_daily(play_day,game_id,plays) SELECT ?,id,1 FROM games WHERE ${where} ON CONFLICT(play_day,game_id) DO UPDATE SET plays=plays+1`,
      day(),
      id || name,
    ],
  ]);
  return json({ ok: true });
}
function format(r) {
  const content = e(r.content)
    .replace(
      /https?:\/\/[^\s<>"']+/g,
      (v) => `<a href="${v}" target="_blank" rel="noopener noreferrer nofollow">${v}</a>`
    )
    .replace(/\n/g, '<br>');
  return {
    id: r.id,
    parent_id: r.parent_id,
    nick: r.nick,
    title: r.title_badge,
    ruser: r.reply_to,
    tag: r.tag,
    text: r.content,
    html: '<p>' + content + '</p>',
    master: !!r.is_master,
    top: !!r.is_pinned,
    like: r.likes,
    liked: !!r.liked,
    created: r.created_at * 1000,
    replies: [],
  };
}
export async function comments(db, req, u) {
  const q = Object.fromEntries(u.searchParams),
    action = q.action || 'list';
  check(action === 'list' ? req.method === 'GET' : req.method === 'POST', '请求方法错误', 405);
  const b = req.method === 'POST' ? await req.json() : {};
  const key = req.headers.get('X-HY-Admin') || b.admin_key;
  const sec = await db.one('SELECT salt,comment_hash FROM credentials WHERE id=1');
  const master = !!(key && sec && same(await hash(String(key)), sec.comment_hash));
  const ip = await hash((sec?.salt || 'local') + (req.headers.get('CF-Connecting-IP') || '127.0.0.1'));
  const page = String(q.page || b.page || '/').slice(0, 64);
  const id = num(b.id),
    time = now();
  if (action === 'list') {
    const limit = num(q.limit, 15, 36) || 15,
      off = num(q.offset);
    const hasMaster =
      '(c.is_master=1 OR EXISTS(SELECT 1 FROM hy_comments a WHERE a.parent_id=c.id AND a.is_master=1 AND a.status=1))';
    const select =
      'SELECT c.*,EXISTS(SELECT 1 FROM hy_comment_likes l WHERE l.comment_id=c.id AND l.ip_hash=?) liked FROM hy_comments c WHERE c.page_key=? AND c.status=1';
    const where = 'c.page_key=? AND c.status=1 AND c.parent_id=0 AND c.is_pinned=0';
    const tag = ['wish', 'bug', 'praise'].includes(q.tag)
      ? ' AND c.tag=?'
      : q.tag === 'master'
        ? ' AND ' + hasMaster
        : '';
    const order =
      q.sort === 'hot'
        ? '(c.likes+2*(SELECT count(*) FROM hy_comments r WHERE r.parent_id=c.id AND r.status=1)) DESC,'
        : '';
    const [[counts], [total], pinned, list] = await db.batch([
      [
        `SELECT count(*) 'all',coalesce(sum(tag='wish'),0) wish,coalesce(sum(tag='bug'),0) bug,coalesce(sum(tag='praise'),0) praise,coalesce(sum(${hasMaster}),0) master FROM hy_comments c WHERE ${where}`,
        page,
      ],
      ['SELECT count(*) n FROM hy_comments WHERE page_key=? AND status=1', page],
      [select + ' AND c.is_pinned=1 LIMIT 1', ip, page],
      [
        select +
          ' AND c.parent_id=0 AND c.is_pinned=0' +
          tag +
          ' ORDER BY ' +
          order +
          ' c.id DESC LIMIT ? OFFSET ?',
        ip,
        page,
        ...(tag.endsWith('?') ? [q.tag] : []),
        limit + 1,
        off,
      ],
    ]);
    const items = list.slice(0, limit).map(format);
    if (items.length) {
      const map = new Map(items.map((r) => [r.id, r]));
      const replies = await db.all(
        select + ' AND c.parent_id IN (SELECT value FROM json_each(?)) ORDER BY c.id',
        ip,
        page,
        JSON.stringify([...map.keys()])
      );
      for (const r of replies) map.get(r.parent_id)?.replies.push(format(r));
    }
    return json({
      ok: true,
      counts,
      total_all: total.n,
      pinned: pinned.length ? format(pinned[0]) : null,
      items,
      done: list.length <= limit,
      is_admin: master,
    });
  }
  if (action === 'post') {
    const str = (k) =>
      String(b[k] || '')
        .trim()
        .slice(0, 24);
    const content = String(b.content || '').trim();
    check(content && [...content].length <= 800, '留言需要 1 至 800 字');
    let nick = master ? '站长' : str('nick') || '摸鱼玩家#' + ip.slice(0, 4).toUpperCase();
    if (!master && /^(站长|官方|admin)$/i.test(nick)) nick += '粉丝';
    let parent = num(b.parent_id);
    if (parent) {
      const row = await db.one(
        'SELECT parent_id FROM hy_comments WHERE id=? AND page_key=? AND status=1',
        parent,
        page
      );
      check(row, '原留言已删除');
      parent = row.parent_id || parent;
    }
    const tag = ['wish', 'bug', 'praise'].includes(b.tag) ? b.tag : 'chat';
    const r = await db.one(
      `INSERT INTO hy_comments(parent_id,page_key,nick,title_badge,reply_to,tag,content,is_master,ip_hash,created_at)
  SELECT ?,?,?,?,?,?,?,?,?,? WHERE ?=1 OR (NOT EXISTS(SELECT 1 FROM hy_comments WHERE ip_hash=? AND created_at>?) AND
  (SELECT count(*) FROM hy_comments WHERE ip_hash=? AND created_at>?)<25) RETURNING *`,
      parent,
      page,
      nick,
      master ? '站长' : '',
      str('reply_to'),
      tag,
      content,
      +master,
      ip,
      time,
      +master,
      ip,
      time - 10,
      ip,
      time - 3600
    );
    check(r, '留言过于频繁，请间隔 10 秒，每小时最多 25 条', 429);
    return json({ ok: true, item: format(r) });
  }
  if (action === 'like') {
    const [, , [row]] = await db.batch([
      ['DELETE FROM hy_comment_likes WHERE comment_id=? AND ip_hash=?', id, ip],
      [
        'INSERT OR IGNORE INTO hy_comment_likes SELECT id,? FROM hy_comments WHERE id=? AND status=1 AND changes()=0',
        ip,
        id,
      ],
      [
        'UPDATE hy_comments SET likes=(SELECT count(*) FROM hy_comment_likes WHERE comment_id=?) WHERE id=? AND status=1 RETURNING likes,EXISTS(SELECT 1 FROM hy_comment_likes WHERE comment_id=? AND ip_hash=?) liked',
        id,
        id,
        id,
        ip,
      ],
    ]);
    check(row, '留言不存在', 404);
    return json({ ok: true, like: row.likes, liked: !!row.liked });
  }
  if (action === 'admin') {
    check(master, '站长口令错误', 403);
    if (b.op === 'delete') await db.run('UPDATE hy_comments SET status=0 WHERE id=? OR parent_id=?', id, id);
    else if (b.op === 'pin') {
      const r = await db.one('SELECT page_key FROM hy_comments WHERE id=? AND status=1 AND parent_id=0', id);
      check(r, '留言不存在');
      await db.run(
        'UPDATE hy_comments SET is_pinned=CASE WHEN id=? THEN 1-is_pinned ELSE 0 END WHERE page_key=? AND (is_pinned=1 OR id=?)',
        id,
        r.page_key,
        id
      );
    } else check(b.op === 'verify', '操作无效');
    return json({ ok: true, is_admin: true });
  }
  check(false, '操作无效');
}
