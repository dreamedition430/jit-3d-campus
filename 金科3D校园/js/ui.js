/* 界面交互：导览列表、信息卡、时间、模式切换、开场与帮助 */
(function (J) {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const CAT_GRAD = {
    landmark: ['#e05a47', '#f08b4b'], teach: ['#b5763d', '#d9a15b'], dorm: ['#e8823c', '#f6b15c'],
    life: ['#d49a22', '#f0c14e'], sport: ['#2f8f62', '#63bf85'], tech: ['#3574b8', '#62a5e0'], other: ['#6c7a90', '#98a6bb']
  };
  const CAT_ORDER = ['landmark', 'sport', 'tech', 'teach', 'life', 'dorm', 'other'];
  const SPORT_STATS = {
    10: ['400m 标准', '跑道 + 足球场'], 51: ['400m 标准', '跑道 + 足球场'],
    11: ['15 片全场', '赤红 · 墨绿场地'], 50: ['10 片全场', '珊瑚红 · 浅蓝场地'],
    13: ['4 片场地', '硬地 · 带围网'], 67: ['6 片球场 + 广场', '赤红 · 墨绿场地']
  };
  let POIS = [], curCat = 'all', kw = '', activeId = null;

  function toast(msg) {
    const el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 1900);
  }
  J.toast = toast;

  function buildPOIs() {
    const list = [];
    for (const b of window.CAMPUS_DATA.buildings) {
      const m = window.CAMPUS_META.B[b.id]; if (!m) continue;
      if (m.style === 'kiosk') continue; // 景观亭不列入导览
      if (window.CAMPUS_META.SPORTS[b.id]) continue; // 运动场地在下方单独加入
      const poi = J.getPOI(b.id);
      poi.listName = (m.style.indexOf('dorm') === 0) ? m.short : b.name;
      poi.cat = m.cat;
      list.push(poi);
    }
    for (const k in window.CAMPUS_META.SPORTS) {
      const sp = window.CAMPUS_META.SPORTS[k];
      const poi = J.getPOI(+k);
      poi.listName = sp.short; poi.sportType = sp.type;
      list.push(poi);
    }
    list.sort((a, b) => {
      const ca = CAT_ORDER.indexOf(a.cat), cb = CAT_ORDER.indexOf(b.cat);
      if (ca !== cb) return ca - cb;
      return (b.h || 0) - (a.h || 0) || a.id - b.id;
    });
    POIS = list;
    J.poiList = list;
  }

  function buildChips() {
    const wrap = $('#catChips');
    const cats = [{ key: 'all', name: '全部', color: '#13233c' }];
    for (const c of CAT_ORDER) {
      const n = POIS.filter(p => p.cat === c).length;
      if (n) cats.push({ key: c, name: window.CAMPUS_META.CATS[c].name, color: window.CAMPUS_META.CATS[c].color, n });
    }
    cats[0].n = POIS.length;
    wrap.innerHTML = '';
    for (const c of cats) {
      const btn = document.createElement('button');
      btn.className = 'chip' + (c.key === 'all' ? ' active' : '');
      btn.dataset.cat = c.key;
      btn.innerHTML = (c.key === 'all' ? '' : '<i style="background:' + c.color + '"></i>') + c.name + ' ' + c.n;
      btn.addEventListener('click', () => { curCat = c.key; $$('#catChips .chip').forEach(x => x.classList.toggle('active', x === btn)); renderList(); });
      wrap.appendChild(btn);
    }
  }

  function renderList() {
    const wrap = $('#poiList'); wrap.innerHTML = '';
    const k = kw.trim().toLowerCase();
    const items = POIS.filter(p => {
      if (curCat !== 'all' && p.cat !== curCat) return false;
      if (k && !(p.name + p.listName + p.catName + p.blurb).toLowerCase().includes(k)) return false;
      return true;
    });
    if (!items.length) {
      wrap.innerHTML = '<div class="empty-tip">没有找到相关地点<br>换个关键词试试吧～</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    for (const p of items) {
      const btn = document.createElement('button');
      btn.className = 'poi-item' + (p.id === activeId ? ' active' : '');
      btn.dataset.id = p.id;
      const color = (window.CAMPUS_META.CATS[p.cat] || {}).color || '#999';
      let sub = p.catName;
      if (p.isSport) { const st = SPORT_STATS[p.id] || ['运动场地']; sub += ' · ' + st[0]; }
      else if (p.floors && p.floors !== '—') sub += ' · ' + p.floors + '层 · ' + Math.round(p.height) + 'm';
      if (!p.isSport && p.listName !== p.name) sub = p.name + ' · ' + sub;
      btn.innerHTML = '<span class="poi-dot" style="background:' + color + '"></span><span class="poi-main"><span class="poi-name">' + p.listName + '</span><span class="poi-sub">' + sub + '</span></span><span class="poi-go">前往 →</span>';
      btn.addEventListener('click', () => {
        if (J.state.mode === 'walk') { J.exitWalk(); }
        if (J.state.mode === 'tour') J.stopTour();
        J.selectPOI(p.id, { fly: true });
      });
      frag.appendChild(btn);
    }
    wrap.appendChild(frag);
  }

  function markActive(id) {
    activeId = id;
    $$('#poiList .poi-item').forEach(el => {
      const on = +el.dataset.id === id;
      el.classList.toggle('active', on);
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
  }

  // ============ 信息卡 ============
  function renderInfo(poi) {
    const card = $('#infoCard');
    if (!poi) { card.classList.remove('open'); markActive(null); return; }
    const grad = CAT_GRAD[poi.cat] || CAT_GRAD.other;
    $('#infoHead').style.background = 'linear-gradient(135deg,' + grad[0] + ',' + grad[1] + ')';
    $('#infoCat').textContent = poi.isSport ? '运动场地' : poi.catName;
    $('#infoName').textContent = poi.name;
    const extra = poi.listName && poi.listName !== poi.name ? ' · ' + poi.listName : '';
    $('#infoSub').textContent = (poi.isSport ? '室外运动场地' : (poi.floors ? poi.floors + ' 层建筑' : '校园建筑')) + extra;
    // 统计
    let stats;
    if (poi.isSport) {
      const sp = window.CAMPUS_META.SPORTS[poi.id];
      const st = SPORT_STATS[poi.id] || ['运动场地', '室外'];
      stats = [['位置', sp.region || '校园内'], ['规模', st[0]], ['特点', st[1]]];
    } else {
      const area = Math.round(poi.area || 0);
      stats = [['楼层', poi.floors ? poi.floors + ' 层' : '—'], ['高度', poi.height ? (poi.height >= 50 ? Math.round(poi.height) + ' m' : '约 ' + Math.round(poi.height) + ' m') : '—'], ['占地', area ? area.toLocaleString() + ' ㎡' : '—']];
    }
    $('#infoStats').innerHTML = stats.map(s => '<div class="stat"><b>' + s[1] + '</b><span>' + s[0] + '</span></div>').join('');
    $('#infoBlurb').textContent = poi.blurb || '';
    const dw = $('#infoDescWrap');
    if (poi.desc && poi.desc.trim()) { dw.classList.remove('hidden'); $('#infoDesc').textContent = poi.desc.trim(); } else dw.classList.add('hidden');
    $('#infoGo').textContent = J.state.mode === 'walk' ? '🚀 传送到附近' : '📍 飞往此处';
    card.classList.add('open');
    markActive(poi.id);
  }

  // ============ 模式切换回调 ============
  function onModeChange(mode) {
    document.body.classList.remove('mode-orbit', 'mode-walk', 'mode-tour');
    document.body.classList.add('mode-' + mode);
    $$('#modeDock button').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    const go = $('#infoGo'); if (go) go.textContent = mode === 'walk' ? '🚀 传送到附近' : '📍 飞往此处';
    if (mode === 'orbit') { $('#lockTip').classList.add('hidden'); updateRotateBtn(); }
    if (mode === 'walk') {
      $('#lockTip').classList.toggle('hidden', J.state.pointerLocked);
      setTimeout(() => { if (J.state.mode === 'walk' && !J.state.pointerLocked) $('#lockTip').classList.remove('hidden'); }, 350);
    }
    if (mode === 'tour') { $('#tourPause').textContent = '⏸ 暂停'; }
  }

  // ============ 时间 ============
  let autoTime = false, lastApplied = 10.5;
  J.timeAuto = { get on() { return autoTime; }, set on(v) { autoTime = v; } };
  J.applyAutoClock = function (hours) {
    if (Math.abs(hours - lastApplied) < 0.12) return;
    lastApplied = hours; J.setTime(hours);
  };
  J.setAutoClockApplied = h => { lastApplied = h; };
  function fmtClock(h) { h = ((h % 24) + 24) % 24; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm; }
  J.updateClockText = function (h) { const c = $('#clock'); if (c) { const t = fmtClock(h); if (c.textContent !== t) c.textContent = t; } };
  function setTimePreset(key) {
    $$('#timeSeg button').forEach(b => b.classList.toggle('active', b.dataset.time === key));
    const presets = { day: 10.5, gold: 17.45, night: 21.0 };
    if (key === 'auto') {
      autoTime = true; lastApplied = J.timeState.hours;
      toast('已开启自动昼夜循环 ⏩');
    } else {
      autoTime = false; J.setTime(presets[key]); lastApplied = presets[key]; J.updateClockText(presets[key]);
      toast(key === 'day' ? '☀️ 白天 · 10:30' : key === 'gold' ? '🌇 黄昏 · 17:27' : '🌙 夜晚 · 21:00');
    }
  }

  function updateRotateBtn() {
    const b = $('#btnRotate'); if (!b) return;
    b.classList.toggle('active', !!J.state.autoRotate);
  }
  function updateLabelsBtn() {
    const b = $('#btnLabels'); if (!b) return;
    b.classList.toggle('active', !!J.state.labels);
  }

  J.toggleAutoRotate = function () {
    J.state.autoRotate = !J.state.autoRotate;
    if (J.state.mode === 'orbit') { J.controls.autoRotate = J.state.autoRotate; J.controls.autoRotateSpeed = 0.28; J._idle = 0; }
    updateRotateBtn(); toast(J.state.autoRotate ? '🔄 自动环绕已开启' : '🔄 自动环绕已关闭');
  };
  J.toggleLabels = function () {
    J.state.labels = !J.state.labels;
    J.setLabelsVisible(J.state.labels);
    updateLabelsBtn();
    toast(J.state.labels ? '🏷️ 已显示主要建筑名称' : '🏷️ 已隐藏建筑名称');
  };
  J.toggleUI = function () {
    document.body.classList.toggle('ui-hidden');
    if (document.exitPointerLock && J.state.mode === 'walk' && document.pointerLockElement) { /* 漫游时不清除指针锁定 */ }
  };
  J.hideIntro = function () {
    const el = $('#intro'); if (!el || el.classList.contains('done')) return;
    el.classList.add('done'); J._introVisible = false;
  };

  // ============ 初始化界面 ============
  J.initUI = function () {
    buildPOIs();
    J.poiCount = POIS.length;
    const cnt = $('#poiCount'); if (cnt) cnt.textContent = '共 ' + POIS.length + ' 个导览地点 · 点击飞往';
    buildChips();
    renderList();
    J.updateClockText(J.timeState.hours);

    // 搜索
    $('#search').addEventListener('input', e => { kw = e.target.value; $('#searchClear').classList.toggle('hidden', !kw); renderList(); });
    $('#searchClear').addEventListener('click', () => { kw = ''; $('#search').value = ''; $('#searchClear').classList.add('hidden'); renderList(); });

    // 信息卡
    $('#infoClose').addEventListener('click', () => J.clearSelection());
    $('#infoGo').addEventListener('click', () => {
      if (J.state.selectedId == null) return;
      if (J.state.mode === 'walk') J.selectPOI(J.state.selectedId, { teleport: true });
      else J.selectPOI(J.state.selectedId, { fly: true });
    });
    $('#infoPanorama').addEventListener('click', () => { J.flyHome(); });

    // 顶部时间
    $$('#timeSeg button').forEach(b => b.addEventListener('click', () => setTimePreset(b.dataset.time)));
    $('#btnLabels').addEventListener('click', () => J.toggleLabels());
    $('#btnRotate').addEventListener('click', () => J.toggleAutoRotate());
    $('#btnHelp').addEventListener('click', () => $('#helpModal').classList.remove('hidden'));
    $('#helpClose').addEventListener('click', () => $('#helpModal').classList.add('hidden'));
    $('#helpModal').addEventListener('click', e => { if (e.target.id === 'helpModal') $('#helpModal').classList.add('hidden'); });
    $('#btnHideUI').addEventListener('click', () => J.toggleUI());
    $('#showUiBtn').addEventListener('click', () => J.toggleUI());

    // 模式栏
    $$('#modeDock button').forEach(b => b.addEventListener('click', () => {
      const m = b.dataset.mode;
      if (m === 'orbit') { if (J.state.mode === 'walk') J.exitWalk(); else if (J.state.mode === 'tour') J.stopTour(); else J.flyHome(); }
      else if (m === 'walk') J.enterWalk();
      else if (m === 'tour') J.startTour(0);
    }));

    // 开场
    $('#introOrbit').addEventListener('click', () => { J.hideIntro(); toast('🛰️ 拖动旋转 · 滚轮缩放 · 点击建筑探索'); });
    $('#introWalk').addEventListener('click', () => { J.hideIntro(); J.enterWalk(); });
    $('#introTour').addEventListener('click', () => { J.hideIntro(); J.startTour(0); });
    $('#introClose').addEventListener('click', () => J.hideIntro());
    $('#intro').addEventListener('click', e => { if (e.target.id === 'intro') J.hideIntro(); });

    // 导览
    $('#tourPrev').addEventListener('click', () => { if (J._tour) { J.tourGo(J._tour.index - 1); } });
    $('#tourNext').addEventListener('click', () => { if (J._tour) { J.tourGo(J._tour.index + 1); } });
    $('#tourExit').addEventListener('click', () => J.stopTour());
    $('#tourPause').addEventListener('click', () => {
      if (!J._tour) return;
      J._tour.paused = !J._tour.paused;
      $('#tourPause').textContent = J._tour.paused ? '▶ 继续' : '⏸ 暂停';
    });

    // 回调
    J.onSelect = poi => renderInfo(poi);
    J.onModeChange = onModeChange;
    J.onTour = (i, stop) => {
      const n = window.CAMPUS_META.TOUR.length;
      $('#tourCount').textContent = ('0' + (i + 1)).slice(-2) + ' / ' + ('0' + n).slice(-2);
      $('#tourTitle').textContent = stop.name;
      $('#tourText').textContent = stop.text;
      $('#tourBar').style.width = '0%';
      if (J._tour) J._tour.paused = false;
      $('#tourPause').textContent = '⏸ 暂停';
    };
    J.onHover = (id, x, y) => {
      const tt = $('#tooltip');
      if (id == null) { tt.classList.remove('show'); return; }
      const poi = J.getPOI(id); if (!poi) { tt.classList.remove('show'); return; }
      $('#ttName').textContent = poi.name; $('#ttCat').textContent = poi.catName;
      tt.classList.add('show'); tt.style.transform = 'translate(' + (x + 16) + 'px,' + (y + 16) + 'px)';
    };
    J.onHoverMove = (x, y) => { $('#tooltip').style.transform = 'translate(' + (x + 16) + 'px,' + (y + 16) + 'px)'; };
    J.onLockChange = (locked) => {
      if (J.state.mode !== 'walk') return;
      $('#lockTip').classList.toggle('hidden', locked);
    };

    // 全局 ESC（关闭帮助/开场）
    window.addEventListener('keydown', e => {
      if (e.code === 'Escape') {
        const hm = $('#helpModal'); if (hm && !hm.classList.contains('hidden')) hm.classList.add('hidden');
      }
    });

    updateRotateBtn(); updateLabelsBtn();
    J._introVisible = true;
  };

  // 导览进度条
  J.updateTourBar = function () {
    if (J.state.mode !== 'tour' || !J._tour) return;
    const t = J._tour, stop = window.CAMPUS_META.TOUR[t.index];
    const dur = (stop && stop.dur) || 11;
    const pct = t.paused ? t.timer / dur : Math.min(1, t.timer / dur);
    $('#tourBar').style.width = (pct * 100).toFixed(1) + '%';
  };

})(window.JIT);
