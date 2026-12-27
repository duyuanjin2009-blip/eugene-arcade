const $ = s => document.querySelector(s);

/* ================= 表单：上传区 ================= */
const slug = $('#slug'), gf = $('#gamefile'), drop = $('#gameDrop');
function onGameFile(f) {
  if (!f) return;
  $('#gameFileName').textContent = '📦 ' + f.name + '（' + (f.size / 1048576).toFixed(1) + ' MB）';
  const src = /\.zip$/i.test(f.name) ? 'zip' : 'html';
  const r = document.querySelector('input[name=source][value=' + src + ']');
  if (r) { r.checked = true; syncSource(); }
  const h = $('#srcHidden'); if (h) h.value = src;
  if (!slug.value && !slug.readOnly) slug.value = f.name.replace(/\.(zip|html?)$/i, '').replace(/_[A-Za-z0-9]{5}$/, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
}
gf.addEventListener('change', () => onGameFile(gf.files[0]));
['dragover', 'dragenter'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(e => drop.addEventListener(e, () => drop.classList.remove('over')));
drop.addEventListener('drop', ev => { ev.preventDefault(); ev.stopPropagation(); if (ev.dataTransfer.files[0]) { gf.files = ev.dataTransfer.files; onGameFile(gf.files[0]); } });
function syncSource() {
  const v = (document.querySelector('input[name=source]:checked') || {}).value;
  if (!v) return;
  $('#uploadBox').hidden = v === 'none';
  $('#urlBox').hidden = v !== 'none';
}
document.querySelectorAll('input[name=source]').forEach(r => r.addEventListener('change', syncSource));
$('#gameForm').addEventListener('submit', event => {
  event.preventDefault();
  if (Cover.dirty) $('#thumbData').value = Cover.export();
  publish(event.target, CFG);
});
/* ================= 封面编辑器 ================= */
const Cover = (() => {
  const cv = $('#coverCanvas'), ctx = cv.getContext('2d'), box = $('#coverBox'), zoom = $('#zoom');
  let src = null, s = 1, x = 0, y = 0, minS = 1, maxS = 4, coverS = 1;
  const api = { dirty: false };
  function sw() { return src.naturalWidth || src.videoWidth || src.width; }
  function sh() { return src.naturalHeight || src.videoHeight || src.height; }
  function clamp() {
    const w = sw() * s, h = sh() * s;
    // 图比画布大时不允许露边；小时居中可移动
    const mx = Math.abs(w - CFG.W) / 2, my = Math.abs(h - CFG.H) / 2;
    x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
  }
  function draw() {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, CFG.W, CFG.H);
    if (!src) return;
    clamp();
    const w = sw() * s, h = sh() * s;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, (CFG.W - w) / 2 + x, (CFG.H - h) / 2 + y, w, h);
    zoom.value = Math.round((s - minS) / (maxS - minS) * 1000);
  }
  function touched() {
    api.dirty = true;
    const b = $('#saveCoverBtn'); if (b) b.disabled = false;
    $('#coverBadge').innerHTML = '<span class="badge">未保存</span>';
    scheduleSave();
  }
  api.set = (source, { fromExisting = false, fit = 'cover' } = {}) => {
    src = source;
    coverS = Math.max(CFG.W / sw(), CFG.H / sh());
    minS = Math.min(CFG.W / sw(), CFG.H / sh());
    maxS = coverS * 4;
    s = fit === 'contain' ? minS : coverS; x = y = 0;
    $('#coverPh').hidden = true; $('#coverTools').hidden = false; $('#coverHint').hidden = false;
    draw();
    if (!fromExisting) touched();
  };
  api.has = () => !!src;
  api.export = () => cv.toDataURL(CFG.fmt, 0.9);
  api.saved = () => { api.dirty = false; $('#coverBadge').innerHTML = '<span class="badge ok">已保存</span>'; const b = $('#saveCoverBtn'); if (b) b.disabled = true; };
  // 拖动
  let drag = null;
  box.addEventListener('pointerdown', e => { if (!src || e.target.closest('a')) return; drag = { px: e.clientX, py: e.clientY, x, y }; box.setPointerCapture(e.pointerId); box.classList.add('drag'); });
  box.addEventListener('pointermove', e => {
    if (!drag) return;
    const k = CFG.W / box.clientWidth;
    x = drag.x + (e.clientX - drag.px) * k; y = drag.y + (e.clientY - drag.py) * k; draw();
  });
  box.addEventListener('pointerup', () => { if (drag && (drag.x !== x || drag.y !== y)) touched(); drag = null; box.classList.remove('drag'); });
  // 缩放（以鼠标位置为中心）
  function zoomTo(ns, cx = CFG.W / 2, cy = CFG.H / 2) {
    ns = Math.max(minS, Math.min(maxS, ns));
    const r = ns / s;
    x = (x - (cx - CFG.W / 2)) * r + (cx - CFG.W / 2);
    y = (y - (cy - CFG.H / 2)) * r + (cy - CFG.H / 2);
    s = ns; draw(); touched();
  }
  box.addEventListener('wheel', e => {
    if (!src) return; e.preventDefault();
    const rc = box.getBoundingClientRect(), k = CFG.W / rc.width;
    zoomTo(s * (e.deltaY < 0 ? 1.08 : 1 / 1.08), (e.clientX - rc.left) * k, (e.clientY - rc.top) * k);
  }, { passive: false });
  zoom.addEventListener('input', () => zoomTo(minS + (maxS - minS) * zoom.value / 1000));
  $('#fillBtn').onclick = () => { s = coverS; x = y = 0; draw(); touched(); };
  $('#fitBtn').onclick = () => { s = minS; x = y = 0; draw(); touched(); };
  box.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (d && src) { e.preventDefault(); x += d[0]; y += d[1]; draw(); touched(); }
  });
  draw();
  return api;
})();

// 图片来源：粘贴 / 拖入 / 选择文件
function loadImageFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const img = new Image();
  img.onload = () => { Cover.set(img); status('已载入图片，可拖动调整', 'ok'); };
  img.src = URL.createObjectURL(file);
}
document.addEventListener('paste', e => {
  for (const it of e.clipboardData.items) if (it.type.startsWith('image/')) { e.preventDefault(); loadImageFile(it.getAsFile()); return; }
});
const cbox = $('#coverBox');
cbox.addEventListener('dragover', e => { e.preventDefault(); cbox.classList.add('over'); });
cbox.addEventListener('dragleave', () => cbox.classList.remove('over'));
cbox.addEventListener('drop', e => { e.preventDefault(); cbox.classList.remove('over'); loadImageFile(e.dataTransfer.files[0]); });
[$('#pickImg'), $('#pickImg2')].forEach(b => b && (b.onclick = e => { e.preventDefault(); $('#imgFile').click(); }));
$('#imgFile').onchange = e => loadImageFile(e.target.files[0]);

// 载入现有封面（同域图片才能再编辑）
if (CFG.img) {
  const im = new Image(); im.crossOrigin = 'anonymous';
  im.onload = () => {
    try { const t = document.createElement('canvas'); t.width = t.height = 1; t.getContext('2d').drawImage(im, 0, 0); t.toDataURL(); Cover.set(im, { fromExisting: true, fit: 'contain' }); $('#coverBadge').innerHTML = '<span class="badge ok">当前封面</span>'; }
    catch (_) { showExistingOnly(); }
  };
  im.onerror = showExistingOnly;
  im.src = CFG.img;
}
function showExistingOnly() {
  $('#coverPh').innerHTML = '<div><img src="' + CFG.img.replace(/"/g, '&quot;') + '" style="max-width:100%;max-height:160px;border-radius:6px"><br><span class="muted">当前封面（外站图片，重新截图后可编辑）</span></div>';
}

// 保存封面：已有游戏在截图/调整后自动保存（停手 1 秒后）
let saveTimer = null, saving = false;
function scheduleSave() {
  if (CFG.isNew) return;   // 新游戏随表单一起保存
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveCover(true), 1000);
}
async function saveCover(auto) {
  if (saving) { scheduleSave(); return; }
  saving = true; clearTimeout(saveTimer);
  const st = $('#coverStatus');
  if (st) { st.className = 'status'; st.textContent = '正在保存封面…'; }
  try {
    const fd = new FormData();
    fd.append('act', 'thumb'); fd.append('csrf', CFG.csrf); fd.append('thumb_data', Cover.export());
    const res = await fetch(location.pathname + '?id=' + encodeURIComponent(CFG.id), { method: 'POST', body: fd });
    const text = await res.text();
    let r; try { r = JSON.parse(text); } catch (_) { throw new Error('服务器返回异常（HTTP ' + res.status + '）：' + text.replace(/<[^>]+>/g, '').trim().slice(0, 120)); }
    if (!r.ok) throw new Error(r.msg);
    Cover.saved(); $('#imgUrl').value = r.url;
    if (st) { st.className = 'status ok'; st.textContent = '✓ 封面已保存到服务器，首页刷新即可看到'; }
  } catch (e) {
    if (st) { st.className = 'status err'; st.textContent = '保存失败：' + e.message; }
    alert('封面保存失败：' + e.message);
  } finally { saving = false; }
}
const scb = $('#saveCoverBtn'); if (scb) scb.onclick = () => saveCover(false);

/* ================= 预览 & 截图 ================= */
const frame = $('#gameFrame');
function status(t, cls = '') { const s = $('#pvStatus'); if (s) { s.className = 'status ' + cls; s.textContent = t; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PATCH = '<script>(function(){try{var g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){if(/webgl/i.test(String(t))){o=Object.assign({},o||{},{preserveDrawingBuffer:true});}return g.call(this,t,o);};window.alert=function(){};window.confirm=function(){return true};window.prompt=function(){return null};}catch(e){}})();<\/script>';
let pvMode = 'cap', loaded = null;

async function loadPreview(mode) {
  if (!frame) return;
  pvMode = mode; frame.removeAttribute('srcdoc'); frame.removeAttribute('src');
  loaded = new Promise(res => frame.onload = res);
  if (mode === 'raw') { frame.src = CFG.url; status('原始页面模式：只能用「屏幕截图」'); return loaded; }
  try {
    if(new URL(CFG.url,location.href).origin !== location.origin)throw new Error('external');
    const r = await fetch(CFG.url, { credentials: 'same-origin', redirect:'error' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    let html = await r.text();
    const base = r.url.endsWith('/') ? r.url : r.url.replace(/[^/]*$/, '');
    const inject = '<base href="' + base + '">' + PATCH;
    html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + inject) : inject + html;
    frame.srcdoc = html;
    status('');
  } catch (e) {
    // 外部域名（gba./fc. 子站）无法读取，退回原始页面
    document.querySelector('input[name=pvmode][value=raw]').checked = true;
    frame.src = CFG.url; pvMode = 'raw';
    status('这个游戏不在本站目录，只能用「屏幕截图」');
  }
  return loaded;
}

function allCanvases(doc) {
  let list = [...doc.querySelectorAll('canvas')];
  doc.querySelectorAll('iframe').forEach(f => { try { list = list.concat(allCanvases(f.contentDocument)); } catch (_) {} });
  return list;
}
function isBlank(c) {
  try {
    const t = document.createElement('canvas'); t.width = 24; t.height = 24;
    const x = t.getContext('2d'); x.drawImage(c, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data;
    let min = 765, max = 0, alpha = 0;
    for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; min = Math.min(min, v); max = Math.max(max, v); alpha += d[i + 3]; }
    return alpha === 0 || max - min < 24;
  } catch (_) { return true; }
}
function grabCanvas() {
  let doc; try { doc = frame.contentDocument; } catch (_) { return { err: 'cross' }; }
  if (!doc) return { err: 'cross' };
  const list = allCanvases(doc).filter(c => c.width > 50 && c.height > 50)
    .sort((a, b) => b.width * b.height - a.width * a.height);
  if (!list.length) return { err: 'nocanvas' };
  for (const c of list) if (!isBlank(c)) {
    const t = document.createElement('canvas'); t.width = c.width; t.height = c.height;
    t.getContext('2d').drawImage(c, 0, 0); return { canvas: t };
  }
  return { err: 'blank' };
}

// 整个画面（画布 + 上面叠加的文字、按钮等网页元素），和预览里看到的一致
const H2C = new URL('vendor/html2canvas.min.js', location.href).href;
async function ensureH2C(win) {
  if (win.html2canvas) return win.html2canvas;
  await new Promise((res, rej) => {
    const sc = win.document.createElement('script');
    sc.src = H2C; sc.onload = res; sc.onerror = () => rej(new Error('截图组件加载失败'));
    (win.document.head || win.document.documentElement).appendChild(sc);
  });
  return win.html2canvas;
}
async function grabComposite() {
  let win, doc;
  try { win = frame.contentWindow; doc = frame.contentDocument; } catch (_) { return { err: 'cross' }; }
  if (!doc || !doc.body) return { err: 'cross' };
  try {
    const h2c = await ensureH2C(win);
    const w = CFG.PW, h = CFG.PH;
    const c = await h2c(doc.documentElement, {
      backgroundColor: '#000', useCORS: true, logging: false, scale: 1,
      width: w, height: h, windowWidth: w, windowHeight: h, x: win.scrollX, y: win.scrollY,
    });
    return isBlank(c) ? { err: 'blank' } : { canvas: c };
  } catch (e) { return { err: 'h2c', msg: e.message }; }
}
// 先截整个画面，失败再退回只截画布
async function grab() {
  const r = await grabComposite();
  if (r.canvas) return r;
  const r2 = grabCanvas();
  return r2.canvas ? r2 : (r.err === 'cross' ? r : r2);
}

async function autoCapture(autoSave) {
  if (pvMode !== 'cap') { await loadPreview('cap'); document.querySelector('input[name=pvmode][value=cap]').checked = true; }
  if (pvMode !== 'cap') return false;
  const btn = $('#autoBtn'); btn.disabled = true;
  try {
    status('正在加载游戏…'); await loaded;
    const waits = [2500, 2000, 3000, 4000, 5000];
    let last = '';
    for (let i = 0; i < waits.length; i++) {
      status('等待游戏画面…（第 ' + (i + 1) + '/' + waits.length + ' 次尝试）');
      await sleep(waits[i]);
      const r = await grab();
      if (r.canvas) {
        Cover.set(r.canvas);
        status('✓ 自动截图完成，可以在下方拖动/缩放调整', 'ok');
        if (autoSave && !CFG.isNew) await saveCover(true);   // touched() 也会触发，这里立即保存
        return true;
      }
      last = r.err;
      if (r.err === 'cross') break;
      if (i === 1) clickCenter();   // 有的游戏要点一下才开始渲染
    }
    status(last === 'nocanvas' ? '这个游戏不是 canvas 游戏，请玩到合适画面后用「屏幕截图」' :
           last === 'cross' ? '无法读取画面，请用「屏幕截图」' :
           '没抓到有效画面（可能需要先点开始），可以先在预览里玩一下再点「截取当前画面」，或用「屏幕截图」', 'err');
    return false;
  } finally { btn.disabled = false; }
}
function clickCenter() {
  try {
    const doc = frame.contentDocument, w = frame.clientWidth, h = frame.clientHeight;
    const el = doc.elementFromPoint(w / 2, h / 2) || doc.body;
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'])
      el.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { bubbles: true, clientX: w / 2, clientY: h / 2 }));
  } catch (_) {}
}

async function snapNow() {
  status('正在截取…');
  const r = await grab();
  if (r.canvas) { Cover.set(r.canvas); status('✓ 已截取当前画面', 'ok'); return; }
  status(r.err === 'blank' ? '画面是空白的：切换到「截图模式」后重新加载再试，或用「屏幕截图」' : '这个游戏无法直接截取，请用「屏幕截图」', 'err');
}

async function screenCapture() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { status('浏览器不支持屏幕截图，请用系统截图后 Ctrl+V 粘贴', 'err'); return; }
  let stream;
  try {
    status('请在浏览器弹窗里选择「此标签页」并点共享…');
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' });
    const v = document.createElement('video'); v.srcObject = stream; v.muted = true; await v.play();
    await sleep(350);
    const rc = frame.getBoundingClientRect();
    const k = v.videoWidth / window.innerWidth;
    const c = document.createElement('canvas');
    c.width = Math.round(rc.width * k); c.height = Math.round(rc.height * k);
    c.getContext('2d').drawImage(v, rc.left * k, rc.top * k, rc.width * k, rc.height * k, 0, 0, c.width, c.height);
    Cover.set(c); status('✓ 屏幕截图完成，可在下方调整', 'ok');
  } catch (e) {
    status(e.name === 'NotAllowedError' ? '已取消屏幕共享' : '屏幕截图失败：' + e.message, 'err');
  } finally { stream && stream.getTracks().forEach(t => t.stop()); }
}

function fitFrame() {
  if (!frame) return;
  frame.style.transform = 'scale(' + (frame.parentElement.clientWidth / CFG.PW) + ')';
}
window.addEventListener('resize', fitFrame);
if (frame) {
  fitFrame();
  document.querySelectorAll('input[name=pvmode]').forEach(r => r.addEventListener('change', () => loadPreview(r.value)));
  $('#autoBtn').onclick = () => autoCapture(false);
  $('#snapBtn').onclick = snapNow;
  $('#screenBtn').onclick = screenCapture;
  $('#reloadBtn').onclick = () => loadPreview(pvMode);
  loadPreview('cap').then(() => {
    // 刚添加的游戏、或者还没有封面：自动截图并保存
    if (CFG.justAdded || !CFG.img) autoCapture(true);
  });
}
/* ================= 悬停视频录制 ================= */
const recBtn = $('#recBtn');
function vStatus(t, cls = '') { const s = $('#videoStatus'); if (s) { s.className = 'status ' + cls; s.textContent = t; } }
function pickMime() {
  for (const m of ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'])
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
// 把任意来源（游戏画布 / 屏幕视频）按封面比例裁剪后逐帧画到录制画布上
function cropDraw(ctx, src, sx, sy, sw, sh) {
  const W = ctx.canvas.width, H = ctx.canvas.height, s = Math.max(W / sw, H / sh);
  const cw = W / s, ch = H / s;
  ctx.drawImage(src, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, 0, 0, W, H);
}
async function record(mode) {
  const mime = pickMime();
  if (!mime) { vStatus('这个浏览器不支持录制视频，请用最新版 Chrome / Edge', 'err'); return; }
  const sec = +document.querySelector('input[name=recSec]:checked').value;
  const rc = document.createElement('canvas'); rc.width = CFG.W; rc.height = CFG.H;
  const ctx = rc.getContext('2d');
  let drawFrame, cleanup = () => {};
  if (mode === 'canvas') {
    // 画布每帧实时画；叠在上面的文字、按钮（网页元素）单独截一层，录制中每秒刷新，合成后和预览看到的一致
    let doc, win; try { doc = frame.contentDocument; win = frame.contentWindow; } catch (_) {}
    const cvs = doc ? allCanvases(doc).filter(c => c.width > 50 && c.height > 50) : [];
    if (!cvs.length) vStatus('使用页面截图录制，动态游戏建议使用屏幕录制');
    const comp = document.createElement('canvas'); comp.width = CFG.PW; comp.height = CFG.PH;
    const cctx = comp.getContext('2d');
    let overlay = null, overlayBusy = false;
    const grabOverlay = async () => {
      if (overlayBusy) return; overlayBusy = true;
      try {
        const h2c = await ensureH2C(win);
        overlay = await h2c(doc.documentElement, {
          backgroundColor: null, useCORS: true, logging: false, scale: 1,
          width: CFG.PW, height: CFG.PH, windowWidth: CFG.PW, windowHeight: CFG.PH,
          ignoreElements: el => el.tagName === 'CANVAS',
          onclone: d => { d.documentElement.style.background = 'transparent'; if (d.body) d.body.style.background = 'transparent'; },
        });
      } catch (_) {} finally { overlayBusy = false; }
    };
    vStatus('准备录制…');
    await grabOverlay();
    const timer = setInterval(grabOverlay, 1000);
    drawFrame = () => {
      cctx.fillStyle = '#000'; cctx.fillRect(0, 0, CFG.PW, CFG.PH);
      for (const c of cvs) {
        const r = c.getBoundingClientRect();
        if (r.width && r.height) cctx.drawImage(c, r.left, r.top, r.width, r.height);
      }
      if (overlay) cctx.drawImage(overlay, 0, 0, CFG.PW, CFG.PH);
      cropDraw(ctx, comp, 0, 0, CFG.PW, CFG.PH);
    };
    cleanup = () => clearInterval(timer);
  } else {
    let stream;
    try {
      vStatus('请在弹窗里选择「此标签页」并点共享…');
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser', frameRate: 30 }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' });
    } catch (e) { vStatus('已取消屏幕共享', 'err'); return; }
    const v = document.createElement('video'); v.srcObject = stream; v.muted = true; await v.play();
    drawFrame = () => {
      const rc2 = frame.getBoundingClientRect(), k = v.videoWidth / window.innerWidth;
      cropDraw(ctx, v, rc2.left * k, rc2.top * k, rc2.width * k, rc2.height * k);
    };
    cleanup = () => stream.getTracks().forEach(t => t.stop());
  }
  [recBtn, $('#recScreenBtn')].forEach(b => b.disabled = true);
  drawFrame();
  const out = rc.captureStream(30);
  const mr = new MediaRecorder(out, { mimeType: mime, videoBitsPerSecond: 900000 });
  const chunks = []; mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  let running = true;
  (function loop() { if (!running) return; try { drawFrame(); } catch (_) {} requestAnimationFrame(loop); })();
  $('#recBadge').hidden = false;
  mr.start(200);
  for (let i = sec; i > 0; i--) { vStatus('录制中… 还剩 ' + i + ' 秒（可以继续操作游戏）'); await sleep(1000); }
  await new Promise(r => { mr.onstop = r; mr.stop(); });
  running = false; out.getTracks().forEach(track=>track.stop()); cleanup(); $('#recBadge').hidden = true;
  [recBtn, $('#recScreenBtn')].forEach(b => b.disabled = false);
  const blob = new Blob(chunks, { type: mime.split(';')[0] });
  const pv = $('#videoPreview'); pv.src = URL.createObjectURL(blob); pv.hidden = false; $('#videoPh').hidden = true; pv.play().catch(() => {});
  await uploadVideo(blob);
}
async function uploadVideo(blob) {
  vStatus('正在上传视频（' + (blob.size / 1024).toFixed(0) + ' KB）…');
  try {
    const fd = new FormData();
    fd.append('act', 'video'); fd.append('csrf', CFG.csrf);
    fd.append('video', blob, 'cover.' + (blob.type.includes('mp4') ? 'mp4' : 'webm'));
    const res = await fetch(location.pathname + '?id=' + encodeURIComponent(CFG.id), { method: 'POST', body: fd });
    const text = await res.text(); let r;
    try { r = JSON.parse(text); } catch (_) { throw new Error('服务器返回异常（HTTP ' + res.status + '）'); }
    if (!r.ok) throw new Error(r.msg);
    vStatus('✓ 视频已保存，首页鼠标移到这个游戏上就会播放', 'ok');
    $('#videoBadge').innerHTML = '<span class="badge ok">已有视频</span>'; $('#videoDelBtn').hidden = false;
  } catch (e) { vStatus('视频保存失败：' + e.message, 'err'); alert('视频保存失败：' + e.message); }
}
if (recBtn) {
  recBtn.onclick = () => (frame && pvMode === 'cap') ? record('canvas') : record('screen');
  $('#recScreenBtn').onclick = () => record('screen');
  $('#videoDelBtn').onclick = async () => {
    if (!confirm('删除这个游戏的悬停视频？')) return;
    const fd = new FormData(); fd.append('act', 'video_del'); fd.append('csrf', CFG.csrf);
    const r = await (await fetch(location.pathname + '?id=' + encodeURIComponent(CFG.id), { method: 'POST', body: fd })).json();
    if (r.ok) { const pv = $('#videoPreview'); pv.removeAttribute('src'); pv.hidden = true; $('#videoPh').hidden = false; $('#videoDelBtn').hidden = true; $('#videoBadge').innerHTML = ''; vStatus('已删除', 'ok'); }
    else vStatus('删除失败：' + r.msg, 'err');
  };
}
window.addEventListener('beforeunload', e => { if (Cover.dirty && !$('#saveBtn').disabled) { e.preventDefault(); e.returnValue = ''; } });
