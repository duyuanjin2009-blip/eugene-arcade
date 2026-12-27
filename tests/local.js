import { DatabaseSync } from 'node:sqlite';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../src/worker.js';
import { hash, random } from '../src/core.js';
const root = fileURLToPath(new URL('../', import.meta.url));
const bytes = (path) => readFileSync(join(root, path));
const file = (path) => bytes(path).toString();
class DB {
  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.db.exec('PRAGMA foreign_keys=on;' + file('schema.sql') + file('seed.sql'));
  }
  prepare(sql) {
    const db = this.db;
    function execute(...params) {
      const s = db.prepare(sql);
      const results = s.columns().length ? s.all(...params) : [];
      if (!s.columns().length) s.run(...params);
      return { results, meta: db.prepare('select changes() changes').get() };
    }
    function stmt(...args) {
      return {
        bind: stmt,
        first: () => execute(...args).results[0] ?? null,
        all: () => execute(...args),
        run: () => execute(...args),
      };
    }
    return stmt();
  }
  batch(list) {
    this.db.exec('BEGIN');
    try {
      const out = list.map((s) => s.all());
      this.db.exec('COMMIT');
      return out;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
}
class Bucket {
  objects = new Map();
  parts = new Map();
  async put(k, v, meta) {
    this.objects.set(k, { data: Buffer.from(await new Response(v).arrayBuffer()), meta });
  }
  head(k) {
    const r = this.objects.get(k);
    return r ? { size: r.data.length } : null;
  }
  get(k, opts) {
    const r = this.objects.get(k);
    if (!r) return null;
    const m = opts?.range?.get('Range')?.match(/bytes=(\d+)-(\d*)/);
    const range = m ? { offset: +m[1], length: (m[2] ? +m[2] + 1 : r.data.length) - m[1] } : null;
    const data = range ? r.data.subarray(range.offset, range.offset + range.length) : r.data;
    return {
      body: new Response(data).body,
      range,
      size: r.data.length,
      writeHttpMetadata() {},
      httpEtag: '"test"',
    };
  }
  delete(keys) {
    for (const k of [keys].flat()) this.objects.delete(k);
  }
  list({ prefix }) {
    return { objects: [...this.objects.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) };
  }
  createMultipartUpload(key, meta) {
    const uploadId = random();
    this.parts.set(uploadId, { meta, chunks: [] });
    return { uploadId };
  }
  resumeMultipartUpload(key, id) {
    const { chunks, meta } = this.parts.get(id);
    return {
      uploadPart: async (partNumber, v) => {
        chunks[partNumber - 1] = Buffer.from(await new Response(v).arrayBuffer());
        return { partNumber, etag: random() };
      },
      complete: async () => {
        await this.put(key, Buffer.concat(chunks), meta);
        this.parts.delete(id);
      },
    };
  }
}
export async function createLocal(password = random(), secret = random()) {
  const env = {
    DB: new DB(),
    GAMES: new Bucket(),
    ASSETS: { fetch: async (u) => new Response(bytes('public' + u.pathname)) },
  };
  env.DB.prepare('INSERT INTO credentials VALUES (1,?,?,?)')
    .bind(await hash(password), await hash(secret), random())
    .run();
  for (const name of ['cover.svg', 'index.html'])
    await env.GAMES.put('games/demo-v1/' + name, bytes('seed/demo-clicker/' + name));
  const fetch = async (req) => {
    const path = new URL(req.url).pathname,
      f = resolve(root + 'public/', '.' + path);
    if (f.startsWith(root + 'public/') && existsSync(f) && !path.endsWith('/') && /\.\w+$/.test(path)) {
      const type =
        { js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', html: 'text/html' }[
          path.split('.').at(-1)
        ] || 'text/plain';
      return new Response(bytes('public' + path), { headers: { 'Content-Type': type + '; charset=utf-8' } });
    }
    return worker.fetch(req, env, { waitUntil: (p) => p.catch(console.error) });
  };
  return { env, fetch, password, secret };
}
