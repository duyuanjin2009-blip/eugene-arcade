(() => {
  const p = document.createElement('aside');
  p.id = 'hy-rk-aside';
  p.className = 'collapsed';
  p.innerHTML =
    '<div class="rk-top"><b>🏆 游戏排行榜</b><button id="hy-as-refresh">刷新</button><button id="hy-as-hide" aria-label="关闭排行榜">×</button></div><div class="rk-tabs"></div><div class="as-list" id="hy-as-list" aria-live="polite"></div>';
  const slot = document.querySelector('#hy-mc-rank-slot');
  (slot || document.body).append(p);
  const buttons = p.querySelector('.rk-tabs'),
    list = p.querySelector('.as-list');
  let period = 7,
    seq = 0;
  for (const [key, label] of [
    [1, '今日'],
    [7, '近 7 天'],
    [30, '近 30 天'],
    [0, '总榜'],
  ]) {
    const el = document.createElement('button');
    el.textContent = label;
    el.dataset.days = key;
    el.onclick = () => {
      period = key;
      load();
    };
    buttons.append(el);
  }
  async function load() {
    const current = ++seq;
    for (const b of buttons.children) b.classList.toggle('on', Number(b.dataset.days) === period);
    list.textContent = '加载实时榜单中…';
    try {
      const d = await fetch('/update_clicks.php?hot=' + period).then((r) => r.json());
      if (current !== seq) return;
      if (!d.ok) throw Error();
      list.replaceChildren();
      if (!d.items.length) list.textContent = '这段时间还没有游玩记录，试试总榜吧。';
      d.items.forEach((g, i) => {
        const a = document.createElement('a');
        a.href = g.url;
        a.rel = 'noopener';
        a.target = '_blank';
        a.innerHTML = '<b></b><img loading="lazy" alt=""><span></span><small></small>';
        a.children[0].textContent = i + 1;
        a.children[1].src = g.img;
        a.children[2].textContent = g.name;
        a.children[3].textContent = '▶ ' + g.count.toLocaleString();
        a.onclick = () =>
          navigator.sendBeacon(
            '/update_clicks.php',
            new URLSearchParams({ game_id: g.id, game_name: g.name })
          );
        list.append(a);
      });
    } catch {
      if (current === seq) list.textContent = '暂时无法读取排行榜，请点击刷新。';
    }
  }
  window.loadRanks = load;
  p.querySelector('#hy-as-refresh').onclick = load;
  const close = () => p.classList.add('collapsed');
  p.querySelector('#hy-as-hide').onclick = close;
  document.querySelector('#hy-top-rank').onclick = () => {
    if (slot) {
      load();
      p.scrollIntoView();
      return;
    }
    p.classList.toggle('collapsed');
    if (!p.classList.contains('collapsed')) load();
  };
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') close();
  });
  if (slot) {
    p.classList.remove('collapsed');
    load();
  }
})();
