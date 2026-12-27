import { e, n, js, url } from './core.js';
const svg = {
  list: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  sort: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  code: '<path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14"/>',
  db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  auto: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  up: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
  reload: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
};
export function icon(k) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    (svg[k] || '') +
    '</svg>'
  );
}

export function editor({ csrf, g, id, cats, host, justAdded }) {
  const csrfField = '<input type="hidden" name="csrf" value="' + csrf + '">';
  const isNew = !id,
    W = 600,
    H = 400,
    PW = 1200,
    PH = 800,
    curVideo = g.video,
    curSlug = g.slug || '';
  let out = `<div class="page-head">
  <div>
    <h1>${isNew ? '新增游戏' : e(g['title'])}</h1>
    <div class="sub">${isNew ? '上传游戏 → 保存 → 自动截图生成封面' : 'ID ' + id + ' · <a href="' + e(g.url) + '" target="_blank" rel="noopener">' + e(g.url) + '</a>'}</div>
  </div>
  <a class="btn" href="index.php">← 返回列表</a>
</div>

<div class="edit-grid">
<form method="post" enctype="multipart/form-data" id="gameForm">
  ${csrfField}
  <input type="hidden" name="thumb_data" id="thumbData">

  <div class="card">
    <div class="card-title"><span class="num">1</span>游戏文件</div>
    `;
  if (isNew) {
    out += `
    <div class="seg" style="margin-bottom:12px">
      <label><input type="radio" name="source" value="zip" checked><span>ZIP 压缩包</span></label>
      <label><input type="radio" name="source" value="html"><span>单个 HTML</span></label>
      <label><input type="radio" name="source" value="none"><span>外部链接</span></label>
    </div>
    `;
  } else {
    out += `
      <input type="hidden" name="source" value="none" id="srcHidden">
    `;
  }
  out += `

    <div id="uploadBox">
      <label class="drop" id="gameDrop">
        ${icon('up')}
        <div class="big">${isNew ? '点击或拖入游戏 ZIP / HTML' : '替换游戏文件（可选）'}</div>
        <div class="muted">仅上传自己信任的游戏，ZIP 或 HTML 最大 200 MB。浏览器本地解压后分批发布。</div>
        <div class="file" id="gameFileName"></div>
        <input type="file" name="gamefile" id="gamefile" accept=".zip,.html,.htm" hidden>
      </label>
      <div class="field" style="margin:14px 0 0">
        <label>目录名</label>
        <div class="input-group">
          <span class="prefix">${e(host)}/</span>
          <input class="input" name="slug" id="slug" value="${e(curSlug)}" placeholder="例如 parking-fury-3" ${curSlug ? 'readonly' : ''} pattern="[A-Za-z0-9][A-Za-z0-9_\\-]*">
        </div>
        <small>${curSlug ? '已有游戏的目录名不能修改；上传新文件会替换这个目录里的内容' : '选择文件后自动填写，只能用英文、数字、- 和 _'}</small>
      </div>
      `;
  if (isNew) {
    out += `
      <label class="check" style="margin-top:8px"><input type="checkbox" name="overwrite" value="1"> 目录已存在时覆盖</label>
      `;
  }
  out += `
    </div>

    <div class="field" id="urlBox" style="margin:14px 0 0" ${isNew ? 'hidden' : ''}>
      <label>游戏地址</label>
      <input class="input" name="url" value="${e(g['url'])}" placeholder="https://gba.example.com/games/xxx/">
      <small>上传文件时会自动生成；外部游戏（GBA / FC 子站等）在这里填地址</small>
    </div>
  </div>

  <div class="card">
    <div class="card-title"><span class="num">2</span>基本信息</div>
    <div class="field"><label>游戏名称</label><input class="input" name="title" value="${e(g['title'])}" required placeholder="例如：疯狂特技赛车2"></div>
    <div class="field" style="margin-bottom:0">
      <label>分类 <span class="muted" style="font-weight:400">（可多选）</span></label>
      <div class="chips">
        ${cats.map((c) => '<label class="chip"><input type="checkbox" name="cats[]" value="' + c.id + '" ' + (g.cats.includes(c.name) ? 'checked' : '') + '><span>' + e(c.name) + '</span></label>').join('')}
      </div>
    </div>
    <div class="field"><label>英文标题</label><input class="input" name="en_title" value="${e(g.en_title)}" placeholder="留空时匹配内置词库"></div>
    <div class="field"><label>适用设备</label><label class="check"><input type="checkbox" name="mobile" ${g.mobile ? 'checked' : ''}> 手机触屏</label> <label class="check"><input type="checkbox" name="pc" ${g.pc ? 'checked' : ''}> 电脑</label> <label class="check"><input type="checkbox" name="quick" ${g.quick ? 'checked' : ''}> 即开即玩</label></div>
    <div class="field"><label>游戏语言</label><select class="input" name="language">${['', 'English', 'Chinese', 'Japanese', 'Visual'].map((v, i) => '<option value="' + v + '" ' + (g.language === v ? 'selected' : '') + '>' + ['未标注', '英文', '中文', '日文', '无需阅读'][i] + '</option>').join('')}</select></div>
    <div class="field"><label>操作方式</label><input class="input" name="controls" value="${e(g.controls)}"></div>
    `;
  if (true) {
    out += `<div class="field" style="margin-top:16px"><label>简介</label><textarea class="input" name="desc" rows="3">${e(g['desc'])}</textarea></div>`;
  }
  out += `
  </div>

  <div class="card">
    <div class="card-title"><span class="num">3</span>封面地址 <span class="right muted" style="font-size:12px">一般不用填，右侧截图会自动生成</span></div>
    <input class="input" name="img" id="imgUrl" value="${e(g['img'])}" placeholder="留空 = 使用右侧截图">
  </div>

  <div class="savebar">
    <button class="btn pri lg" id="saveBtn">${isNew ? '保存并自动截图' : '保存全部修改'}</button>
    <span class="muted" id="saveHint"></span>
  </div>
</form>

<div class="side">
  <div class="card">
    <div class="card-title">${icon('screen')}游戏预览 <span class="muted" style="font-weight:400;font-size:12px">按 ${PW}×${PH} 桌面窗口加载，看到什么就截到什么</span>
      `;
  if (g['url']) {
    out += `
      <span class="right seg" style="font-size:12px">
        <label title="可以直接从游戏画布截图"><input type="radio" name="pvmode" value="cap" checked><span>截图模式</span></label>
        <label title="原样加载网址，个别游戏在截图模式下打不开时用"><input type="radio" name="pvmode" value="raw"><span>原始页面</span></label>
      </span>
      `;
  }
  out += `
    </div>
    <div class="preview-frame" id="pvFrame" style="aspect-ratio:${W}/${H}">
      `;
  if (g['url']) {
    out += `
        <iframe id="gameFrame" style="width:${PW}px;height:${PH}px;right:auto;bottom:auto;transform-origin:0 0" allow="autoplay; fullscreen; gamepad" sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-forms"></iframe>
      `;
  } else {
    out += `
        <div class="ph">保存游戏后，这里会加载游戏并自动截取封面</div>
      `;
  }
  out += `
    </div>
    `;
  if (g['url']) {
    out += `
    <div class="pv-tools">
      <button type="button" class="btn soft" id="autoBtn">${icon('auto')}自动截图</button>
      <button type="button" class="btn" id="snapBtn" title="玩到想要的画面后点这里">${icon('cam')}截取当前画面</button>
      <button type="button" class="btn" id="screenBtn" title="适用于所有游戏（包括外部链接），浏览器会询问一次共享权限">${icon('img')}屏幕截图</button>
      <span class="sp"></span>
      <button type="button" class="btn sm" id="reloadBtn" title="重新加载">${icon('reload')}</button>
      <a class="btn sm" href="${e(g['url'])}" target="_blank" rel="noopener" title="新窗口打开">${icon('ext')}</a>
    </div>
    <div class="status" id="pvStatus"></div>
    `;
  }
  out += `
  </div>

  <div class="card">
    <div class="card-title">${icon('img')}封面 <span class="muted" style="font-weight:400;font-size:12px">${W}×${H}</span>
      <span class="right" id="coverBadge"></span>
    </div>
    <div class="cover-box" id="coverBox" tabindex="0">
      <canvas id="coverCanvas" width="${W}" height="${H}"></canvas>
      <div class="ph" id="coverPh"><div><b>还没有封面</b><br>点上方「自动截图」，或 Ctrl+V 粘贴截图 / 拖入图片 / <a href="#" id="pickImg">选择文件</a></div></div>
    </div>
    <input type="file" id="imgFile" accept="image/*" hidden>
    <div class="cover-tools" id="coverTools" hidden>
      <span class="muted">缩放</span>
      <input type="range" id="zoom" min="0" max="1000" value="0">
      <button type="button" class="btn sm" id="fillBtn">填满</button>
      <button type="button" class="btn sm" id="fitBtn">完整显示</button>
      <button type="button" class="btn sm" id="pickImg2">换图</button>
    </div>
    <div class="hint" id="coverHint" hidden>拖动画面调整位置，滚轮或滑块缩放。</div>
    `;
  if (!isNew) {
    out += `
    <div style="margin-top:12px;display:flex;gap:10px;align-items:center">
      <button type="button" class="btn pri" id="saveCoverBtn" disabled>立即保存封面</button>
      <span class="status" id="coverStatus" style="margin:0"></span>
    </div>
    `;
  }
  out += `
  </div>

  `;
  if (!isNew) {
    out += `
  <div class="card">
    <div class="card-title">${icon('cam')}悬停视频 <span class="muted" style="font-weight:400;font-size:12px">首页鼠标移到卡片上时播放</span>
      <span class="right" id="videoBadge">${curVideo ? '<span class="badge ok">已有视频</span>' : ''}</span>
    </div>
    <div class="video-box">
      <video id="videoPreview" muted loop playsinline autoplay ${curVideo ? 'src="' + e(curVideo) + '"' : 'hidden'}></video>
      <div class="ph" id="videoPh" ${curVideo ? 'hidden' : ''}>还没有视频。在上面的预览里玩起来，然后点「录制」</div>
      <div class="rec-badge" id="recBadge" hidden>● 录制中</div>
    </div>
    <div class="cover-tools">
      <span class="muted">时长</span>
      <span class="seg">
        <label><input type="radio" name="recSec" value="3" checked><span>3 秒</span></label>
        <label><input type="radio" name="recSec" value="5"><span>5 秒</span></label>
        <label><input type="radio" name="recSec" value="8"><span>8 秒</span></label>
      </span>
      <button type="button" class="btn soft" id="recBtn">${icon('cam')}录制</button>
      <button type="button" class="btn" id="recScreenBtn" title="外部游戏或录到黑屏时用，浏览器会询问一次共享权限">${icon('screen')}屏幕录制</button>
      <button type="button" class="btn danger" id="videoDelBtn" ${curVideo ? '' : 'hidden'}>删除视频</button>
    </div>
    <div class="status" id="videoStatus"></div>
  </div>
  `;
  }
  out += `
</div>
</div>

<script>const CFG=${js({ W, H, PW, PH, fmt: 'image/jpeg', url: g.url, img: g.img, csrf, isNew, justAdded, id })};</script><script src="/admin/upload.js"></script><script src="/admin/editor.js"></script>`;
  return out;
}

export function settingsPage({ csrf, s }) {
  const csrfField = '<input type="hidden" name="csrf" value="' + csrf + '">';

  let out = `<div class="page-head"><div><h1>统计 / 广告 / TKD</h1><div class="sub">在这里维护一份，上传游戏时自动插入统计广告代码、改好标题描述关键词，不用再手动改每个游戏</div></div></div>
<form method="post" class="card">
  ${csrfField}
  <div class="card-title">站点信息</div>
  ${[
    ['name', '网站名称'],
    ['short', '导航简称'],
    ['english', '英文站名'],
    ['main', '返回主站网址（可选）'],
    ['hero', '手机主打游戏目录名（留空自动选择）'],
    ['sponsor', '赞赏链接（可选）'],
    ['thanks', '赞赏说明 / 名单'],
  ]
    .map(
      ([k, v]) =>
        '<div class="field"><label>' +
        v +
        '</label><input class="input" name="' +
        k +
        '" value="' +
        e(s[k]) +
        '"></div>'
    )
    .join('')}
  <div class="field"><label>首页附加代码</label><textarea class="input code" name="head_extra_html">${e(s.head_extra_html)}</textarea></div>
  <label class="check"><input type="checkbox" name="translate" ${s.translate ? 'checked' : ''}> 将词库中缺失的中文游戏名提交给 MyMemory 自动翻译，仅发送标题</label>
  <div class="card-title" style="margin-top:24px">统计与广告</div>
  <div class="field"><label>插入到 &lt;/head&gt; 前（51.la 统计、AdSense 脚本）</label>
    <textarea class="input code" name="head_code" rows="7">${e(s['head_code'])}</textarea></div>
  <div class="field"><label>插入到 &lt;/body&gt; 前（可选：广告位、悬浮按钮等）</label>
    <textarea class="input code" name="body_code" rows="4">${e(s['body_code'])}</textarea></div>
  <div class="field" style="display:flex;gap:24px;flex-wrap:wrap;align-items:center">
    <label class="check" style="margin:0"><input type="checkbox" name="auto_inject" value="1" ${s['auto_inject'] ? 'checked' : ''}> 上传游戏时自动插入</label>
    <span class="seg">
      <label><input type="radio" name="scope" value="entry" ${s['scope'] !== 'all' ? 'checked' : ''}><span>只改入口 index.html（推荐）</span></label>
      <label><input type="radio" name="scope" value="all" ${s['scope'] === 'all' ? 'checked' : ''}><span>所有 .html</span></label>
    </span>
  </div>
  <div class="field"><label>防重复：文件里已含有以下内容时跳过（一行一个）</label>
    <textarea class="input code" name="skip_if" rows="3">${e(s['skip_if'])}</textarea>
    <small>老游戏里你手动加过的代码会被识别出来，不会重复统计</small></div>
  <div class="card-title" style="margin-top:22px">游戏页标题 / 描述 / 关键词（TKD）</div>
  <div class="field" style="display:flex;gap:24px;flex-wrap:wrap;align-items:center">
    <label class="check" style="margin:0"><input type="checkbox" name="seo_on" value="1" ${s['seo_on'] ? 'checked' : ''}> 上传 / 保存游戏时自动更新</label>
    <span class="seg">
      <label><input type="radio" name="seo_title" value="orig" ${s['seo_title'] !== 'name' ? 'checked' : ''}><span>标题 = 游戏原标题 + 后缀</span></label>
      <label><input type="radio" name="seo_title" value="name" ${s['seo_title'] === 'name' ? 'checked' : ''}><span>标题 = 后台游戏名 + 后缀</span></label>
    </span>
  </div>
  <div class="field"><label>标题后缀</label><input class="input" name="seo_suffix" value="${e(s['seo_suffix'])}"></div>
  <div class="field"><label>旧后缀（原标题以这些结尾时先去掉，避免重复；一行一个）</label>
    <textarea class="input code" name="seo_strip" rows="3">${e(s['seo_strip'])}</textarea></div>
  <div class="field"><label>描述 description（可用 {name} 游戏名、{genre} 玩法、{platform} 平台）</label>
    <textarea class="input" name="seo_desc" rows="3">${e(s['seo_desc'])}</textarea></div>
  <div class="field"><label>关键词 keywords（同上，可用 {name} {genre} {platform}）</label>
    <textarea class="input" name="seo_kw" rows="2">${e(s['seo_kw'])}</textarea></div>
  <div class="field" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
    <input class="input" id="pvId" placeholder="输入游戏 ID 预览效果" style="max-width:200px"><button type="button" class="btn sm" id="pvBtn">预览</button>
    <small>预览用的是已保存的设置</small>
  </div>
  <pre id="pvOut" class="status" style="white-space:pre-wrap"></pre>
  <button class="btn pri">保存设置</button>
</form>

<div class="card">
  <div class="card-title">批量更新所有游戏的标题 / 描述 / 关键词</div>
  <p class="muted" style="margin-top:0">按上面保存的规则，改写本站目录里每个游戏入口页（index.html）的 &lt;title&gt;、description、keywords。玩法取自「玩法归类」。可以反复运行，不会重复加后缀。FC / GBA 等不在本站目录的游戏会自动跳过。<br><b>原文件保留在 R2。</b></p>
  <button class="btn" id="seoBtn">开始批量更新 TKD</button>
  <div class="status" id="seoLog"></div>
</div>

<div class="card">
  <div class="card-title">批量应用到已有游戏</div>
  <p class="muted" style="margin-top:0">遍历所有放在本站目录的游戏，按上面的设置插入/更新代码。后台插入的代码带有标记，改了代码后重新运行即可全站更新；清空代码再运行 = 全站移除。外部链接的游戏会自动跳过。<br><b>变更只会应用于已发布版本，原文件保留。</b></p>
  <button class="btn" id="batchBtn">开始批量应用</button>
  <div class="status" id="batchLog"></div>
</div>
<script>
document.getElementById('batchBtn').onclick = async function () {
  if (!confirm('确定把当前保存的代码应用到所有本站游戏？（请先保存设置）')) return;
  this.disabled = true;
  const log = document.getElementById('batchLog');
  let offset = 0, local = 0, changed = 0, total = 0;
  try {
    while (true) {
      const fd = new FormData();
      fd.append('act', 'batch'); fd.append('offset', offset); fd.append('csrf', ${js(csrf)});
      const r = await (await fetch('settings.php', {method: 'POST', body: fd})).json();
      if (!r.ok) throw Error(r.msg); const prev = offset;
      total = r.total; offset = r.next; local += r.local; changed += r.changed;
      log.textContent = \`进度 \${Math.min(offset, total)}/\${total}，本站游戏 \${local} 个，已更新游戏 \${changed} 个\`;
      if (offset >= total || offset === prev) break;
    }
    log.textContent += ' —— 完成 ✓'; log.className = 'status ok';
  } catch (e) { log.textContent += ' —— 出错：' + e; log.className = 'status err'; }
  this.disabled = false;
};
</script>
<script>
document.getElementById('pvBtn').onclick = async function () {
  const id = document.getElementById('pvId').value.trim(); if (!id) return;
  const r = await (await fetch('settings.php?act=seo_preview&id=' + encodeURIComponent(id))).json();
  document.getElementById('pvOut').textContent = r.err ? r.err :
    \`游戏：\${r.name}（\${r.platform} · \${r.genre}）\${r.local ? '' : '\\n⚠ 这个游戏不在本站目录，不会被修改'}\\n\\ndescription：\${r.desc}\\n\\nkeywords：\${r.kw}\`;
};
document.getElementById('seoBtn').onclick = async function () {
  if (!confirm('确定按已保存的规则，批量更新所有本站游戏的标题 / 描述 / 关键词？')) return;
  this.disabled = true;
  const log = document.getElementById('seoLog');
  let offset = 0, changed = 0, total = 0;
  try {
    while (true) {
      const fd = new FormData();
      fd.append('act', 'seo_batch'); fd.append('offset', offset); fd.append('csrf', ${js(csrf)});
      const r = await (await fetch('settings.php', {method: 'POST', body: fd})).json();
      if (!r.ok) throw Error(r.msg); const prev = offset;
      total = r.total; offset = r.next; changed += r.changed;
      log.textContent = \`进度 \${Math.min(offset, total)}/\${total}，已更新 \${changed} 个页面\`;
      if (offset >= total || offset === prev) break;
    }
    log.textContent += ' —— 完成 ✓'; log.className = 'status ok';
  } catch (e) { log.textContent += ' —— 出错：' + e; log.className = 'status err'; }
  this.disabled = false;
};
</script>
`;
  return out;
}

export function sorting({ csrf, scope, cats, scopeName, preview, games, pinnedN }) {
  const csrfField = '<input type="hidden" name="csrf" value="' + csrf + '">';
  const divider = '<div class="divider" id="divider">↑ 以上按你的顺序 · 以下按点击数自动排列 ↓</div>';
  let out = `<style>
.cat-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}
.cat-tabs a{padding:7px 14px;border-radius:999px;background:#fff;border:1px solid var(--line);color:var(--text);text-decoration:none;font-size:14px}
.cat-tabs a small{color:var(--muted);margin-left:4px}
.cat-tabs a.on{background:var(--pri);border-color:var(--pri);color:#fff}
.cat-tabs a.on small{color:rgba(255,255,255,.8)}
.sort-tools{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px}
.sort-tools .input{max-width:280px}
.sgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px;padding-bottom:60px}
.scard{position:relative;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden;cursor:grab;user-select:none;transition:box-shadow .15s,transform .15s}
.scard:hover{box-shadow:0 6px 18px rgba(15,23,42,.10)}
.scard img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;background:#f2f3f5;pointer-events:none}
.scard .nm{padding:7px 9px 2px;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.scard .ck{padding:0 9px 8px;font-size:12px;color:var(--muted)}
.scard .no{position:absolute;left:6px;top:6px;min-width:24px;height:22px;padding:0 6px;border-radius:999px;background:rgba(17,24,39,.75);color:#fff;font-size:12px;display:grid;place-items:center}
.scard.pinned{border-color:#a5b4fc;box-shadow:0 0 0 2px rgba(99,102,241,.18)}
.scard.pinned .no{background:var(--pri)}
.scard .acts{position:absolute;right:6px;top:6px;display:none;gap:4px}
.scard:hover .acts{display:flex}
.scard .acts button{border:0;border-radius:6px;background:rgba(255,255,255,.95);box-shadow:0 1px 4px rgba(0,0,0,.2);font-size:12px;padding:3px 6px;cursor:pointer}
.scard.dragging{opacity:.35}
.scard.hide{display:none}
.divider{grid-column:1/-1;display:flex;align-items:center;gap:12px;color:#4338ca;font-size:13px;padding:6px 0;cursor:default}
.divider:before,.divider:after{content:"";flex:1;border-top:2px dashed #a5b4fc}
.ph{border:2px dashed var(--pri);border-radius:12px;background:var(--pri-soft)}
.save-msg{position:fixed;right:24px;bottom:24px;z-index:99;padding:10px 16px;border-radius:10px;background:#111827;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.2);font-size:14px}
.save-msg.err{background:#b91c1c}
</style>

<div class="page-head">
  <div><h1>分类排序</h1><div class="sub">像网站首页一样拖动卡片，每个分类单独排序</div></div>
  `;
  if (true) {
    out += `<a class="btn" href="${e(preview)}" target="_blank">${icon('ext')}在网站上查看</a>`;
  }
  out += `
</div>

  <nav class="cat-tabs">
    <a href="sort.php" class="${scope ? '' : 'on'}">全部游戏<small>本站热门 / 所有游戏</small></a>
${cats
  .filter((c) => c.n)
  .map(
    (c) =>
      '<a href="sort.php?c=' +
      c.id +
      '" class="' +
      (scope === c.id ? 'on' : '') +
      '">' +
      e(c.name) +
      '<small>' +
      c.n +
      '</small></a>'
  )
  .join('')}
  </nav>

  <div class="toast tip">
    <span>正在排序 <b>「${e(scopeName)}」</b>（${games.length} 个）。<b>拖动卡片</b>调整位置，松手自动保存。
    拖到哪里就排在哪里，<b>分隔线上面</b>的游戏都按你排好的顺序固定显示；<b>分隔线下面</b>的按点击数自动排列。想让某个游戏回到自动排序，点卡片上的「↓ 自动」或把它拖到分隔线的下半边。
    ${scope ? '' : '（「全部游戏」影响首页「本站热门」一行和「所有游戏」页）'}</span>
  </div>

  <div class="sort-tools">
    <input class="input" id="flt" placeholder="🔍 在本分类里找游戏（只是筛选显示）">
    <span class="muted" id="pinInfo"></span>
    `;
  if (pinnedN) {
    out += `<button class="btn sm" id="resetBtn" type="button" style="margin-left:auto">全部恢复按点击数</button>`;
  }
  out += `
  </div>

  <div class="sgrid" id="grid">
${!pinnedN ? divider : ''}`;
  for (const [index, g] of games.entries()) {
    out += `      <div class="scard${g['pin'] > 0 ? ' pinned' : ''}" draggable="true" data-id="${e(g['id'])}" data-clicks="${g['clicks']}" data-name="${e(g.name.toLowerCase())}">
        <span class="no"></span>
        <div class="acts"><button type="button" data-top title="移到最前面">⤒ 最前</button><button type="button" data-auto title="回到按点击数排序">↓ 自动</button></div>
        <img src="${e(g.img)}" loading="lazy" alt="">
        <div class="nm" title="${e(g['name'])}">${e(g['name'])}</div>
        <div class="ck">▶ ${n(g['clicks'])}</div>
      </div>
${index + 1 === pinnedN ? divider : ''}`;
  }
  out += `  </div>
  <div id="saveMsg" class="save-msg" hidden></div>

<script>
(function () {
  var grid = document.getElementById('grid'), divider = document.getElementById('divider');
  var CSRF = ${js(csrf)}, SCOPE = ${scope}, msg = document.getElementById('saveMsg'), timer;
  function say(t, err) { msg.textContent = t; msg.className = 'save-msg' + (err ? ' err' : ''); msg.hidden = false; clearTimeout(timer); timer = setTimeout(function () { msg.hidden = true; }, 2500); }
  function cards() { return [].slice.call(grid.querySelectorAll('.scard')); }
  // 分隔线以下按点击数重新排列，并更新序号/样式
  function refresh() {
    var below = [], n = divider.nextElementSibling;
    while (n) { if (n.classList.contains('scard')) below.push(n); n = n.nextElementSibling; }
    below.sort(function (a, b) { return (+b.dataset.clicks - +a.dataset.clicks) || (+b.dataset.id - +a.dataset.id); });
    below.forEach(function (c) { grid.appendChild(c); });
    var pinned = true, i = 0, pn = 0;
    [].forEach.call(grid.children, function (el) {
      if (el === divider) { pinned = false; return; }
      i++; el.querySelector('.no').textContent = i; el.classList.toggle('pinned', pinned); if (pinned) pn++;
    });
    document.getElementById('pinInfo').textContent = pn ? '已固定 ' + pn + ' 个' : '目前全部按点击数排列';
    return pn;
  }
  function save() {
    var ids = [], n = grid.firstElementChild;
    while (n && n !== divider) { if (n.dataset.id) ids.push(n.dataset.id); n = n.nextElementSibling; }
    var fd = new FormData(); fd.append('csrf', CSRF); fd.append('ajax', '1'); fd.append('scope', SCOPE);
    ids.forEach(function (id) { fd.append('ids[]', id); });
    say('保存中…');
    fetch('sort.php', { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (d) { say(d.msg, !d.ok); }).catch(function () { say('保存失败，请检查网络', true); });
  }
  refresh();

  // 拖动
  var drag = null, toAuto = false, origPrev = null;
  grid.addEventListener('dragstart', function (e) {
    var c = e.target.closest && e.target.closest('.scard'); if (!c) return;
    drag = c; toAuto = false; origPrev = c.previousElementSibling; e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', c.dataset.id); } catch (_) {}
    setTimeout(function () { c.classList.add('dragging'); }, 0);
  });
  grid.addEventListener('dragover', function (e) {
    if (!drag) return; e.preventDefault();
    var el = e.target.closest('.scard, .divider'); if (!el || el === drag) return;
    if (el === divider) {   // 拖到分隔线上：上半部分 = 放到固定区末尾，下半部分 = 放回自动区
      var r0 = divider.getBoundingClientRect();
      toAuto = e.clientY >= r0.top + r0.height / 2;
      if (!toAuto) grid.insertBefore(drag, divider); else grid.insertBefore(drag, divider.nextSibling);
      return;
    }
    toAuto = false;
    var r = el.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2;
    grid.insertBefore(drag, after ? el.nextSibling : el);
    if (e.clientY < 70) scrollBy(0, -16); else if (e.clientY > innerHeight - 70) scrollBy(0, 16);
  });
  grid.addEventListener('drop', function (e) { if (drag) e.preventDefault(); });
  grid.addEventListener('dragend', function () {
    if (!drag) return; drag.classList.remove('dragging');
    if (drag.previousElementSibling === origPrev) { drag = null; return; }   // 没有移动
    // 拖到哪就排在哪：放在分隔线下面时，把分隔线挪到这张卡后面（它和前面的游戏都按当前顺序固定）
    if (!toAuto) { var n = divider.nextElementSibling, below = false; while (n) { if (n === drag) { below = true; break; } n = n.nextElementSibling; } if (below) grid.insertBefore(divider, drag.nextSibling); }
    drag = null; refresh(); save();
  });
  // 卡片上的快捷按钮
  grid.addEventListener('click', function (e) {
    var c = e.target.closest('.scard'); if (!c) return;
    if (e.target.closest('[data-top]')) { grid.insertBefore(c, grid.firstElementChild); refresh(); save(); c.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    if (e.target.closest('[data-auto]')) { grid.insertBefore(c, divider.nextSibling); refresh(); save(); }
  });
  var rb = document.getElementById('resetBtn');
  if (rb) rb.onclick = function () {
    if (!confirm('把「${e(scopeName)}」全部恢复为按点击数排序？')) return;
    cards().forEach(function (c) { grid.appendChild(c); }); grid.insertBefore(divider, grid.firstElementChild); refresh(); save();
  };
  // 筛选
  document.getElementById('flt').addEventListener('input', function () {
    var q = this.value.trim().toLowerCase();
    cards().forEach(function (c) { c.classList.toggle('hide', !!q && c.dataset.name.indexOf(q) < 0); });
  });
})();
</script>
`;
  return out;
}

export function genrePage({ csrf, genres, icons, items, pending }) {
  const csrfField = '<input type="hidden" name="csrf" value="' + csrf + '">';

  let out = `<style>
.gtools{position:sticky;top:0;z-index:20;background:var(--bg,#f5f6fa);padding:10px 0 12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.gtools .input{max-width:240px}
.chipset{display:flex;gap:6px;flex-wrap:wrap}
.chipset button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 12px;font-size:13px;cursor:pointer}
.chipset button.on{background:var(--pri);border-color:var(--pri);color:#fff}
.gsec{margin:18px 0 6px}
.gsec h3{display:flex;align-items:center;gap:8px;font-size:16px;margin:0 0 10px}
.gsec h3 small{color:var(--muted);font-weight:400;font-size:13px}
.gsec.warn h3{color:#b45309}
.ggrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px;min-height:40px}
.gcard{position:relative;background:#fff;border:2px solid transparent;border-radius:10px;overflow:hidden;cursor:pointer;user-select:none;box-shadow:0 1px 3px rgba(15,23,42,.08)}
.gcard img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;background:#f2f3f5;pointer-events:none}
.gcard .nm{padding:5px 7px 1px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gcard .mt{padding:0 7px 6px;font-size:11px;color:var(--muted);display:flex;gap:4px;justify-content:space-between}
.gcard .pf{position:absolute;left:5px;top:5px;font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(17,24,39,.72);color:#fff}
.gcard .sg{position:absolute;right:5px;top:5px;font-size:10px;padding:1px 6px;border-radius:999px;background:#fef3c7;color:#92400e}
.gcard.sel{border-color:var(--pri);box-shadow:0 0 0 3px rgba(99,102,241,.25)}
.gcard.sel:after{content:"✓";position:absolute;right:6px;bottom:30px;width:22px;height:22px;border-radius:50%;background:var(--pri);color:#fff;display:grid;place-items:center;font-size:13px}
.gcard.chg{outline:2px dashed #f59e0b;outline-offset:-2px}
.gcard.hide{display:none}
.movebar{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:50;background:#111827;color:#fff;border-radius:14px;padding:10px 14px;display:none;gap:8px;align-items:center;flex-wrap:wrap;max-width:min(980px,94vw);box-shadow:0 10px 30px rgba(0,0,0,.3)}
.movebar.show{display:flex}
.movebar button{border:0;border-radius:8px;padding:6px 10px;font-size:13px;cursor:pointer;background:#374151;color:#fff}
.movebar button:hover{background:var(--pri)}
.movebar .x{background:transparent;color:#9ca3af}
.save-msg{position:fixed;right:24px;bottom:24px;z-index:99;padding:10px 16px;border-radius:10px;background:#111827;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.2);font-size:14px}
.save-msg.err{background:#b91c1c}
</style>

<div class="page-head">
  <div><h1>玩法归类</h1><div class="sub">给每个游戏选一个玩法，网站侧边栏和首页会按「平台 + 玩法」显示</div></div>
  `;
  if (true) {
    out += `<button class="btn pri lg" id="saveBtn" type="button">保存</button>`;
  }
  out += `
</div>

  <div class="toast tip">
    <span>下面是每个游戏的玩法（${pending ? '含 ' + pending + ' 个自动建议' : '全部已保存'}）。
    <b>点卡片</b>选中（按住 Shift 可连选），再在底部选「移到哪个玩法」。
    改完点右上角「保存」。</span>
  </div>

  <div class="gtools">
    <input class="input" id="flt" placeholder="🔍 搜游戏名">
    <div class="chipset" id="platF"><button class="on" data-p="">全部平台</button><button data-p="网页">网页</button><button data-p="FC">FC</button><button data-p="GBA">GBA</button></div>
    <span class="muted" id="stat"></span>
  </div>

  <div id="secs"></div>
  <div class="movebar" id="moveBar"><span id="selN"></span>
${genres.map((g) => '<button type="button" data-to="' + e(g) + '">' + (icons[g] || '🎲') + ' ' + e(g) + '</button>').join('')}
    <button type="button" class="x" id="clearSel">取消选择</button>
  </div>
  <div id="saveMsg" class="save-msg" hidden></div>

<script>
(function () {
var GENRES=${js(genres)},ICON=${js(icons)},DATA=${js(items)};
  var CSRF = ${js(csrf)};
  var secs = document.getElementById('secs'), byId = {}, grids = {}, sel = new Set(), lastClicked = null, changed = new Set();
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function section(key, title, warn) {
    var s = document.createElement('section'); s.className = 'gsec' + (warn ? ' warn' : '');
    s.innerHTML = '<h3>' + title + ' <small></small></h3><div class="ggrid"></div>';
    secs.appendChild(s); grids[key] = s.querySelector('.ggrid'); grids[key]._h = s.querySelector('small'); return s;
  }
  section('__unsure', '⚠ 待确认（系统拿不准，暂时按建议放在后面写的玩法里）', true);
  GENRES.forEach(function (g) { section(g, (ICON[g]||"🎲") + " " + esc(g)); });
  DATA.forEach(function (d) {
    var el = document.createElement('div'); el.className = 'gcard'; el.dataset.id = d.id;
    el.innerHTML = '<span class="pf">' + d.p + '</span>' + (d.u ? '<span class="sg"></span>' : '') +
      '<img loading="lazy" src="' + esc(d.img) + '" alt=""><div class="nm" title="' + esc(d.n) + '">' + esc(d.n) + '</div><div class="mt"><span>▶ ' + d.c.toLocaleString() + '</span><span>' + esc(d.w) + '</span></div>';
    d.el = el; byId[d.id] = d; place(d);
  });
  function place(d) {
    var key = d.u ? '__unsure' : d.g; grids[key].appendChild(d.el);
    var sg = d.el.querySelector('.sg'); if (sg) sg.textContent = d.g;
  }
  function counts() {
    Object.keys(grids).forEach(function (k) { var n = grids[k].querySelectorAll('.gcard:not(.hide)').length; grids[k]._h.textContent = n + ' 个'; grids[k].parentNode.style.display = (k === '__unsure' && !grids[k].children.length) ? 'none' : ''; });
    document.getElementById('stat').textContent = changed.size ? '有 ' + changed.size + ' 个改动未保存' : '';
  }
  counts();
  // 选择
  secs.addEventListener('click', function (e) {
    var c = e.target.closest('.gcard'); if (!c) return;
    var all = [].slice.call(secs.querySelectorAll('.gcard:not(.hide)'));
    if (e.shiftKey && lastClicked) {
      var a = all.indexOf(lastClicked), b = all.indexOf(c);
      if (a > -1 && b > -1) all.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(function (x) { x.classList.add('sel'); sel.add(+x.dataset.id); });
    } else { c.classList.toggle('sel'); if (c.classList.contains('sel')) sel.add(+c.dataset.id); else sel.delete(+c.dataset.id); }
    lastClicked = c; bar();
  });
  function bar() { var b = document.getElementById('moveBar'); b.classList.toggle('show', sel.size > 0); document.getElementById('selN').textContent = '已选 ' + sel.size + ' 个，移到：'; }
  document.getElementById('clearSel').onclick = function () { sel.forEach(function (id) { byId[id].el.classList.remove('sel'); }); sel.clear(); bar(); };
  document.getElementById('moveBar').addEventListener('click', function (e) {
    var b = e.target.closest('[data-to]'); if (!b) return;
    sel.forEach(function (id) { var d = byId[id]; d.g = b.dataset.to; d.u = 0; d.el.classList.remove('sel'); d.el.classList.add('chg'); var sg = d.el.querySelector('.sg'); if (sg) sg.remove(); place(d); changed.add(id); });
    sel.clear(); bar(); counts();
  });
  // 筛选
  var platNow = '';
  function filt() {
    var q = document.getElementById('flt').value.trim().toLowerCase();
    DATA.forEach(function (d) { d.el.classList.toggle('hide', (platNow && d.p !== platNow) || (q && d.n.toLowerCase().indexOf(q) < 0)); });
    counts();
  }
  document.getElementById('flt').addEventListener('input', filt);
  document.getElementById('platF').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); platNow = b.dataset.p; filt();
  });
  // 保存：所有游戏的当前玩法（包括还没确认的建议）
  var msg = document.getElementById('saveMsg'), timer;
  function say(t, err) { msg.textContent = t; msg.className = 'save-msg' + (err ? ' err' : ''); msg.hidden = false; clearTimeout(timer); timer = setTimeout(function () { msg.hidden = true; }, 3000); }
  document.getElementById('saveBtn').onclick = function () {
    var unsure = DATA.filter(function (d) { return d.u; }).length;
    if (unsure && !confirm('还有 ' + unsure + ' 个「待确认」的游戏，会按卡片上标的建议玩法保存。确定保存全部吗？')) return;
    var map = {}; DATA.forEach(function(d){ if(changed.has(d.id)||d.u) map[d.id]=d.g; });
    var fd = new FormData(); fd.append('csrf', CSRF); fd.append('act', 'save'); fd.append('map', JSON.stringify(map));
    say('保存中…');
    fetch('genre.php', { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (d) { say(d.msg, !d.ok); if (d.ok) { changed.clear(); setTimeout(function () { location.reload(); }, 900); } })
      .catch(function () { say('保存失败，请检查网络', true); });
  };
  addEventListener('beforeunload', function (e) { if (changed.size) { e.preventDefault(); e.returnValue = ''; } });
})();
</script>
`;
  return out;
}

export function listPage({
  csrf,
  all,
  clicks,
  cats,
  nocover,
  neg,
  s,
  c,
  o,
  total,
  scope,
  scopeName,
  canDrag,
  rows,
  pages,
  page,
  pager,
}) {
  const csrfField = '<input type="hidden" name="csrf" value="' + csrf + '">';

  let out = `<div class="page-head">
  <div><h1>游戏列表</h1><div class="sub">管理全站游戏，点击编辑可替换文件、修改封面</div></div>
  <a class="btn pri lg" href="edit.php">${icon('plus')}新增游戏</a>
</div>

<div class="stats">
  <div class="stat"><b>${n(all)}</b><span>游戏总数</span></div>
  `;
  if (true) {
    out += `<div class="stat"><b>${n(clicks)}</b><span>累计点击</span></div>`;
  }
  out += `
  <div class="stat"><b>${cats.length}</b><span>分类</span></div>
  `;
  if (true) {
    out += `<a class="stat" href="?c=__nocover" style="text-decoration:none;color:inherit"><b style="color:${nocover ? 'var(--warn)' : 'inherit'}">${nocover}</b><span>缺少封面 →</span></a>`;
  }
  out += `
</div>

`;
  if (neg) {
    out += `
<form method="post" class="toast err" style="align-items:center">${csrfField}<input type="hidden" name="act" value="fix_neg">
  <span>有 ${neg} 个游戏的点击数是负数（数据异常），累计点击因此显示不正确。</span>
  <button class="btn sm danger" style="margin-left:auto">改为 0</button></form>
`;
  }
  out += `

<form class="card toolbar" method="get" style="padding:14px">
  <input class="input grow" name="s" value="${e(s)}" placeholder="🔍 搜索游戏名称或地址">
  <select class="input" name="c" onchange="this.form.submit()">
    <option value="">全部分类</option>
${cats.map((x) => '<option value="' + x.id + '" ' + (+c === x.id ? 'selected' : '') + '>' + e(x.name) + '</option>').join('')}
    <option value="__nocover" ${c === '__nocover' ? 'selected' : ''}>⚠ 缺少封面</option>
  </select>
  `;
  if (true) {
    out += `
  <select class="input" name="o" onchange="this.form.submit()">
    <option value="manual">网站顺序（置顶 + 点击数）</option><option value="new" ${o === 'new' ? 'selected' : ''}>最新添加</option><option value="hot" ${o === 'hot' ? 'selected' : ''}>点击最多</option>
  </select>
  `;
  }
  out += `
  <button class="btn">搜索</button>
  `;
  if (s !== '' || c !== '') {
    out += `<a class="btn" href="index.php">清除</a>`;
  }
  out += `
  <span class="muted">共 ${n(total)} 个</span>
</form>

`;
  if (o === 'manual' && c !== '__nocover') {
    out += `
<div class="toast tip sortbar"><span>当前列表就是网站上${scope ? '「' + e(scopeName) + '」' : ''}的显示顺序。要调整顺序，请到 <a href="sort.php${scope ? '?c=' + scope : ''}"><b>分类排序</b></a> 页面拖动卡片。</span></div>
`;
  }
  out += `
<div id="sortMsg" class="sort-msg" hidden></div>
<div class="table-wrap">
`;
  if (!rows.length) {
    out += `
  <div class="empty-state">没有找到游戏</div>
`;
  } else {
    out += `
<table class="list">
  <tr>`;
    if (canDrag) {
      out += `<th style="width:34px"></th>`;
    }
    out += `<th style="width:70px">ID</th><th style="width:150px">封面</th><th>游戏</th><th>分类</th>`;
    if (true) {
      out += `<th style="width:100px">点击</th>`;
    }
    out += `<th style="width:150px"></th></tr>
  <tbody id="sortBody">
`;
    for (const g of rows) {
      const isPin = canDrag && g.pin > 0,
        hasDir = !!g.slug;
      out += `  <tr data-id="${e(g['id'])}"${isPin ? ' data-pinned="1"' : ''}>
    `;
      if (canDrag) {
        out += `<td class="drag" title="拖动排序" draggable="true">⠿</td>`;
      }
      out += `
    <td class="muted">${e(g['id'])}${isPin ? '<div class="pin" title="已置顶">📌</div>' : ''}</td>
    <td><a href="edit.php?id=${g.id}">
      `;
      if (g['img']) {
        out += `<img src="${e(g['img'])}" loading="lazy" class="thumb" alt="">`;
      } else {
        out += `<div class="thumb empty">无封面</div>`;
      }
      out += `
    </a></td>
    <td>
      <div class="gname">${e(g['title'])}</div>
      <a class="gurl" href="${e(g['url'])}" target="_blank" rel="noopener">${e(g.url.replace(/^https?:[/][/]/, ''))}</a>
    </td>
    <td>${g.cats.map((cn) => '<span class="tag">' + e(cn) + '</span>').join('')}</td>
    `;
      if (true) {
        out += `<td>${n(g['views'])}</td>`;
      }
      out += `
    <td class="ops">
      `;
      if (canDrag) {
        out += ``;
        if (isPin) {
          out += `<button type="button" class="btn sm" data-unpin="${e(g['id'])}">取消置顶</button>`;
        } else {
          out += `<button type="button" class="btn sm" data-pin="${e(g['id'])}" title="放到最前面">置顶</button>`;
        }
        out += ``;
      }
      out += `
      <a class="btn sm soft" href="edit.php?id=${g.id}">编辑</a>
      <form method="post" onsubmit="return confirmDel(this, ${e(js(g.title))}, ${hasDir ? 'true' : 'false'})">
        ${csrfField}<input type="hidden" name="act" value="delete"><input type="hidden" name="id" value="${e(g['id'])}"><input type="hidden" name="rmfiles" value="">
        <button class="btn sm danger">删除</button>
      </form>
    </td>
  </tr>
`;
    }
    out += `  </tbody>
</table>
`;
  }
  out += `
</div>

`;
  if (pages > 1) {
    out += `
<div class="pager">
${pager}  <span class="muted" style="box-shadow:none;background:none">/ ${pages} 页</span>
</div>
`;
  }
  out += `
<style>
.sortbar{align-items:center}
td.drag{cursor:grab;color:var(--muted);font-size:18px;text-align:center;user-select:none;padding-left:10px!important;padding-right:0!important}
td.drag:hover{color:var(--pri)}
tr.dragging td{opacity:.45;background:var(--pri-soft)!important}
tr.drop-before td{box-shadow:inset 0 3px 0 var(--pri)}
tr.drop-after td{box-shadow:inset 0 -3px 0 var(--pri)}
.pin{font-size:12px;line-height:1;margin-top:4px}
.sort-msg{position:fixed;right:24px;bottom:24px;z-index:99;padding:10px 16px;border-radius:10px;background:#111827;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.2);font-size:14px}
.sort-msg.err{background:#b91c1c}
</style>
<script>
(function () {
  var body = document.getElementById('sortBody'); if (!body || !body.querySelector('td.drag')) return;
  var CSRF = ${js(csrf)}, SCOPE = ${scope}, msgEl = document.getElementById('sortMsg'), timer;
  function say(t, err) { msgEl.textContent = t; msgEl.className = 'sort-msg' + (err ? ' err' : ''); msgEl.hidden = false; clearTimeout(timer); timer = setTimeout(function () { msgEl.hidden = true; }, 2500); }
  function send(data) {
    var fd = new FormData(); fd.append('csrf', CSRF); fd.append('ajax', '1'); fd.append('scope', SCOPE);
    Object.keys(data).forEach(function (k) { fd.append(k, data[k]); });
    say('保存中…');
    return fetch(location.href, { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (d) { say(d.msg, !d.ok); if (d.ok) setTimeout(function () { location.reload(); }, 600); })
      .catch(function () { say('保存失败，请检查网络', true); });
  }
  var dragRow = null;
  body.addEventListener('dragstart', function (e) {
    var td = e.target.closest && e.target.closest('td.drag'); if (!td) { e.preventDefault(); return; }
    dragRow = td.parentNode; dragRow.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', dragRow.dataset.id); e.dataTransfer.setDragImage(dragRow, 20, 20); } catch (_) {}
  });
  function clearMarks() { body.querySelectorAll('.drop-before,.drop-after').forEach(function (r) { r.classList.remove('drop-before', 'drop-after'); }); }
  body.addEventListener('dragover', function (e) {
    if (!dragRow) return; var tr = e.target.closest('tr'); if (!tr || tr === dragRow) return;
    e.preventDefault(); clearMarks();
    var r = tr.getBoundingClientRect(); tr.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
    if (e.clientY < 80) scrollBy(0, -12); else if (e.clientY > innerHeight - 80) scrollBy(0, 12);
  });
  body.addEventListener('drop', function (e) {
    if (!dragRow) return; e.preventDefault();
    var tr = e.target.closest('tr'); if (!tr || tr === dragRow) return;
    if (tr.classList.contains('drop-before')) body.insertBefore(dragRow, tr); else body.insertBefore(dragRow, tr.nextSibling);
    var prev = dragRow.previousElementSibling, first = !prev && ${page === 1 ? 'true' : 'false'};
    if (first) return send({ act: 'pin_move', id: dragRow.dataset.id, after: '' });
    if (prev && prev.dataset.pinned) return send({ act: 'pin_move', id: dragRow.dataset.id, after: prev.dataset.id });
    if (dragRow.dataset.pinned) return send({ act: 'pin_move', id: dragRow.dataset.id, unpin: '1' });
    say('没置顶的游戏按点击数排序。把它拖到置顶区（📌）里，或点「置顶」', true);
    setTimeout(function () { location.reload(); }, 1600);
  });
  body.addEventListener('dragend', function () { if (dragRow) dragRow.classList.remove('dragging'); clearMarks(); dragRow = null; });
  body.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pin]'), u = e.target.closest('[data-unpin]');
    if (b) send({ act: 'pin_add', id: b.dataset.pin });
    if (u) send({ act: 'pin_remove', id: u.dataset.unpin });
  });
})();
function confirmDel(f, title, hasDir) {
  if (!confirm('确定删除「' + title + '」？')) return false;
  if (hasDir && confirm('是否同时删除服务器上的游戏文件夹？（不可恢复）\\n点「取消」= 只删数据库记录，保留文件')) f.rmfiles.value = '1';
  return true;
}
</script>
`;
  return out;
}
