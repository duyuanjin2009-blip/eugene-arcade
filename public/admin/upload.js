// ZIP32 directory reader for stored and deflated web games. Extract a single entry at a time.
const MB = 1048576;
const crcTable = Array.from({ length: 256 }, (_, i) => {
  for (let j = 0; j < 8; j++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
  return i >>> 0;
});
function verify(ok, message) {
  if (!ok) throw new Error(message);
}
async function gameFiles(file) {
  verify(file && file.size > 0 && file.size <= 200 * MB, '请选择 200 MB 以内的有效游戏文件');
  if (/\.html?$/i.test(file.name)) return [{ path: 'index.html', read: async () => file }];
  verify(/\.zip$/i.test(file.name), '仅支持 HTML 或 ZIP');
  const view = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer());
  const tail = await view(Math.max(0, file.size - 65557), file.size);
  let p = tail.byteLength - 22;
  while (p >= 0 && tail.getUint32(p, true) !== 0x06054b50) p--;
  verify(p >= 0, '没有找到 ZIP 目录，请检查压缩包');
  const count = tail.getUint16(p + 10, true),
    size = tail.getUint32(p + 12, true),
    start = tail.getUint32(p + 16, true);
  verify(count < 65535 && start + size <= file.size && size < 32 * MB, '不支持分卷或 ZIP64 压缩包');
  const v = await view(start, start + size),
    arr = [];
  let total = 0;
  for (let i = 0, o = 0; i < count; i++) {
    verify(v.getUint32(o, true) === 0x02014b50, '压缩包目录无效');
    const u16 = (k) => v.getUint16(o + k, true),
      u32 = (k) => v.getUint32(o + k, true);
    const len = u16(28),
      mode = u16(10),
      flag = u16(8),
      offset = u32(42),
      packed = u32(20),
      raw = u32(24),
      crc = u32(16);
    const bytes = new Uint8Array(v.buffer, o + 46, len);
    let name;
    try {
      name = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      name = new TextDecoder('gb18030').decode(bytes);
    }
    name = name.replaceAll('\\', '/').replace(/^(\.\/)+/, '');
    o += 46 + len + u16(30) + u16(32);
    if (
      !name ||
      name.endsWith('/') ||
      name.split('/').some((x) => x.startsWith('.') || x === '__MACOSX') ||
      /\.(php\d*|phtml|cgi|aspx?|jsp|py|sh|exe|pl)$/i.test(name)
    )
      continue;
    verify(
      !name.startsWith('/') &&
        !name.includes('//') &&
        !name.includes('\0') &&
        !(flag & 1) &&
        [0, 8].includes(mode),
      '文件路径、压缩方式或加密不受支持：' + name
    );
    total += raw;
    verify(raw <= 512 * MB && total <= 1024 * MB, '单文件解压后不能超过 512 MB，总计不能超过 1 GB');
    arr.push({
      path: name,
      async read() {
        const h = await view(offset, offset + 30),
          pos = offset + 30 + h.getUint16(26, true) + h.getUint16(28, true);
        verify(h.getUint32(0, true) === 0x04034b50 && pos + packed <= start, '文件头异常：' + name);
        let stream = file.slice(pos, pos + packed).stream();
        if (mode === 8) stream = stream.pipeThrough(new DecompressionStream('deflate-raw'));
        let checksum = -1,
          length = 0;
        const chunks = [],
          reader = stream.getReader();
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          length += value.length;
          verify(length <= raw, '解压大小异常');
          for (const b of value) checksum = crcTable[(checksum ^ b) & 255] ^ (checksum >>> 8);
          chunks.push(value);
        }
        verify(length === raw && (checksum ^ -1) >>> 0 === crc, '文件校验失败：' + name);
        return new Blob(chunks);
      },
    });
  }
  const entries = arr
    .filter((x) => /(^|\/)index\.html?$/i.test(x.path))
    .sort((a, b) => a.path.split('/').length - b.path.split('/').length || a.path.length - b.path.length);
  verify(entries.length, '压缩包缺少 index.html 或 index.htm');
  const root = entries[0].path.replace(/index\.html?$/i, '');
  verify(
    !entries.some(
      (x) => x.path.split('/').length === entries[0].path.split('/').length && !x.path.startsWith(root)
    ),
    '找到多个游戏目录，请一次上传一个游戏'
  );
  const selected = arr.filter((x) => x.path.startsWith(root)),
    seen = new Set();
  for (const item of selected) {
    item.path = item === entries[0] ? 'index.html' : item.path.slice(root.length);
    verify(!seen.has(item.path), '存在重复文件：' + item.path);
    seen.add(item.path);
  }
  return selected;
}

async function publish(form, cfg) {
  const submit = form.querySelector('#saveBtn'),
    hint = form.querySelector('#saveHint');
  if (submit.disabled) return;
  submit.disabled = true;
  const fd = new FormData(form),
    file = fd.get('gamefile');
  fd.delete('gamefile');
  const api = async (path, body) => {
    const res = await fetch(path, { method: 'POST', headers: { 'X-CSRF': cfg.csrf }, body });
    const d = await res.json().catch(() => ({ msg: '服务器返回 HTTP ' + res.status }));
    verify(d.ok, d.msg || '上传失败');
    return d;
  };
  try {
    verify(fd.getAll('cats[]').length, '请至少选择一个分类');
    if (fd.get('source') !== 'none') {
      hint.textContent = '检查游戏文件…';
      const items = await gameFiles(file);
      const base = '/admin/upload?';
      const { token } = await api(
        base +
          new URLSearchParams({
            act: 'begin',
            slug: fd.get('slug'),
            id: cfg.id,
            overwrite: fd.get('overwrite') || '',
          })
      );
      let bytes = 0,
        completed = 0;
      const queue = items.slice();
      async function push() {
        while (queue.length) {
          const item = queue.shift(),
            blob = await item.read();
          const call = (act, body, more = {}) =>
            api(base + new URLSearchParams({ act, token, path: item.path, ...more }), body);
          if (item.path === 'index.html') {
            const doc = await blob.slice(0, 2 * MB).text();
            fd.set('has_home', /<a\b[^>]*href=['"]\/(?:index\.php)?['"]/i.test(doc) ? '1' : '0');
          }
          if (blob.size <= 10 * MB) await call('put', blob);
          else {
            const { uploadId } = await call('start'),
              parts = [];
            for (let offset = 0; offset < blob.size; offset += 10 * MB) {
              const part = await call('part', blob.slice(offset, offset + 10 * MB), {
                uploadId,
                number: parts.length + 1,
              });
              parts.push(part.part);
              hint.textContent =
                '分片上传 ' +
                item.path +
                ' · ' +
                Math.min(100, Math.round(((offset + 10 * MB) / blob.size) * 100)) +
                '%';
            }
            await call('finish', JSON.stringify(parts), { uploadId });
          }
          bytes += blob.size;
          hint.textContent =
            '上传 ' + ++completed + ' / ' + items.length + ' · ' + (bytes / MB).toFixed(1) + ' MB';
        }
      }
      await Promise.all(Array.from({ length: Math.min(items.length, file.size > 32 * MB ? 1 : 3) }, push));
      fd.set('token', token);
      fd.set('bytes', String(bytes));
    }
    hint.textContent = '检查入口并保存…';
    const d = await api('/admin/edit.php' + (cfg.id ? '?id=' + cfg.id : ''), fd);
    location.href = 'edit.php?id=' + d.id + (d.capture ? '&new=1' : '') + '&saved=1';
  } catch (err) {
    hint.textContent = err.message;
    hint.style.color = 'var(--danger,#c23d36)';
    submit.disabled = false;
  }
}
