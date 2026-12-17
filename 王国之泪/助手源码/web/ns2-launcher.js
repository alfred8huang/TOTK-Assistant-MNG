'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const fmt = n => Number(n || 0).toLocaleString('zh-CN');
  const PAGES = ['settings', 'cheats', 'devices', 'resources', 'save', 'capabilities'];

  const FPS_LABELS = {
    auto: '自动',
    '0': '不限',
    '30': '30 FPS',
    '40': '40 FPS',
    '60': '60 FPS'
  };

  const GRAPHICS_META = {
    native: {
      title: '原生画质',
      desc: '关闭超分，按上方渲染分辨率输出'
    },
    metalfx: {
      title: 'MetalFX 超分',
      desc: '开启超分，按上方渲染分辨率放大'
    },
    native4k: {
      title: '原生 4K',
      desc: '3840×2160 扩容输出（覆盖渲染分辨率）'
    },
    mfx5k: {
      title: 'MetalFX 5K',
      desc: '4K 渲染放大至 5K（覆盖渲染分辨率）'
    },
    native5k: {
      title: '原生 5K',
      desc: '5120×2880 扩容输出（覆盖渲染分辨率）'
    }
  };

  const OVERRIDE_MODES = new Set(['native4k', 'mfx5k', 'native5k']);
  const HIGH_RES_PRIORITY = ['native5k', 'mfx5k', 'native4k'];
  const RES_PIXELS = {
    '1280x720': { w: 1280, h: 720, label: '1280×720' },
    '2048x1152': { w: 2048, h: 1152, label: '2048×1152' },
    '2560x1440': { w: 2560, h: 1440, label: '2560×1440' }
  };

  const LAYER_LABELS = {
    surface: '地表',
    sky: '天空',
    depths: '地底'
  };

  const CONSOLE_CAPS = [
    ['scalars', '标量'],
    ['stat', '状态'],
    ['locks', '锁定'],
    ['lock', '数值锁'],
    ['weather', '天气'],
    ['repair', '修复'],
    ['durability', '耐久'],
    ['stocks', '库存'],
    ['arrows', '箭矢']
  ];

  const store = {
    page: 'settings',
    state: null,
    settings: null,
    graphics: null,
    share: null,
    offline: null,
    saveInfo: null,
    cheats: [],
    cheatAck: '',
    cheatOffline: true,
    cheatFilter: '',
    cheatPending: null, // { id, token, desired, startedAt }
    cheatBatchBusy: false,
    presetBusy: false,
    selectedQrUrl: '',
    selectedTsUrl: '',
    lastUrlsKey: '',
    lastTsKey: '',
    settingsBusy: false,
    graphicsBusy: false,
    fpsBusy: false,
    lanBusy: false,
    rotateBusy: false,
    dlBusy: false,
    cancelBusy: false,
    modeBusy: false,
    pollInFlight: false,
    offlineInFlight: false,
    cheatPollTimer: null,
    pollTimer: null,
    offlineTimer: null,
    toastTimer: null,
    launchTimer: null
  };

  function makeSignal(ms) {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      return AbortSignal.timeout(ms);
    }
    return undefined;
  }

  async function api(path, body) {
    const opts = { cache: 'no-store', signal: makeSignal(5000) };
    if (body !== undefined) {
      opts.method = 'POST';
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(body);
    }
    const r = await fetch('/api/' + path, opts);
    let data = {};
    try {
      data = await r.json();
    } catch {
      data = {};
    }
    if (!r.ok) {
      const err = new Error(data.error || `请求失败（HTTP ${r.status}）`);
      err.status = r.status;
      err.code = data.error || '';
      throw err;
    }
    return data;
  }

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(store.toastTimer);
    store.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3200);
  }

  function showError(msg) {
    const bar = $('error-banner');
    const txt = $('error');
    if (!bar || !txt) return;
    if (!msg) {
      txt.textContent = '';
      bar.hidden = true;
      return;
    }
    txt.textContent = msg;
    bar.hidden = false;
  }

  function formatApiError(err, ctx) {
    if (!err) return '操作未完成，请稍后重试。';
    if (err.code === 'TOTK_MFX' || (ctx === 'fps' && err.status === 409)) {
      return '当前由 MetalFX 补帧接管帧率，手动锁帧已暂停（HTTP 409）。';
    }
    if (ctx === 'cheat' && err.status === 409) {
      return '上一条金手指指令仍在处理中，请稍候片刻再试。';
    }
    if (err.status === 403) {
      return '仅允许在王国之泪 NS2 本机启动器内执行此操作（HTTP 403）。';
    }
    if (err.name === 'TimeoutError') {
      return '请求本机服务超时，请确认助手服务仍在运行。';
    }
    return err.message || '操作未完成。';
  }

  function formatCodeDisplay(code) {
    const raw = String(code || '').replace(/\s+/g, '');
    if (raw.length === 8) return raw.slice(0, 4) + ' ' + raw.slice(4);
    return raw || '—— ——';
  }

  function formatTimestamp(sec) {
    const n = Number(sec || 0);
    if (!Number.isFinite(n) || n <= 0) return '';
    try {
      return new Date(n * 1000).toLocaleString('zh-CN', { hour12: false });
    } catch {
      return '';
    }
  }

  async function copyText(text, btn, label) {
    if (!text) return;
    let ok = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      document.body.removeChild(ta);
    }
    if (ok) {
      showToast(label || '已复制到剪贴板');
      if (btn) {
        const orig = btn.dataset.origLabel || btn.textContent;
        btn.dataset.origLabel = orig;
        btn.classList.add('copied');
        btn.textContent = '已复制';
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.textContent = orig;
        }, 1600);
      }
    } else {
      showToast('自动复制失败，请手动选中复制');
    }
  }

  // ---- 页面切换与原生首页返回 ----
  function openPage(name) {
    const next = PAGES.includes(name) ? name : 'settings';
    store.page = next;
    for (const p of PAGES) {
      const sec = $('page-' + p);
      if (sec) sec.hidden = p !== next;
    }
    const shell = $('overlay-shell');
    if (shell) shell.classList.toggle('is-save-mode', next === 'save');

    for (const btn of document.querySelectorAll('.subnav-pill[data-page]')) {
      btn.classList.toggle('active', btn.dataset.page === next);
    }
    if (location.hash !== '#' + next) {
      history.replaceState(null, '', '#' + next);
    }
    window.scrollTo(0, 0);

    if (next === 'settings') {
      loadPreferences();
      pollCore();
    } else if (next === 'cheats') {
      pollCheats();
      pollCore();
    } else if (next === 'devices' || next === 'capabilities') {
      pollCore();
    } else if (next === 'resources') {
      pollOffline();
    } else if (next === 'save') {
      loadSaveInfo();
      ensureSaveEditorLoaded();
    }
  }

  window.ns2OpenPage = openPage;

  function goNativeHome() {
    const companion = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.companion;
    if (companion) {
      companion.postMessage({ action: 'home' });
      return;
    }
    location.href = '/';
  }

  // ---- 启动设置与画质模式 ----
  function renderSettings(settings) {
    if (!settings) return;
    store.settings = settings;

    for (const btn of document.querySelectorAll('#render-preset-group .preset-card')) {
      btn.onclick = () => {
        if (!btn.disabled && btn.dataset.preset) {
          applyRenderPreset(btn.dataset.preset);
        }
      };
    }

    const langSelect = $('setting-language');
    if (langSelect && settings.language) {
      langSelect.value = settings.language;
      langSelect.disabled = store.settingsBusy;
    }

    const res = String(settings.resolution || '2048x1152');
    for (const btn of document.querySelectorAll('#res-group .seg-opt')) {
      const active = btn.dataset.res === res;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.disabled = store.settingsBusy;
    }

    const targetFps = String(settings.fps || '60');
    for (const btn of document.querySelectorAll('#target-fps-group .seg-opt')) {
      const active = btn.dataset.targetFps === targetFps;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.disabled = store.settingsBusy;
    }

    renderLoadAnalysis();
  }

  function renderGraphics(data) {
    if (!data) return;
    store.graphics = data;
    const currentMode = String(data.mode || 'native');
    const modes = Array.isArray(data.modes) && data.modes.length > 0 ? data.modes : ['native', 'metalfx'];

    const badge = $('graphics-badge');
    if (badge) {
      const meta = GRAPHICS_META[currentMode];
      badge.textContent = meta ? `当前 · ${meta.title}` : `当前 · ${currentMode}`;
      badge.classList.toggle('is-ok', currentMode !== 'native');
    }

    const resMeta = $('res-meta');
    if (resMeta) {
      resMeta.textContent = OVERRIDE_MODES.has(currentMode)
        ? `将被画质模式（${currentMode}）覆盖`
        : '下次启动生效';
    }

    const container = $('graphics-group');
    if (!container) return;
    const key = modes.join('|');
    if (container.dataset.modesKey !== key) {
      container.dataset.modesKey = key;
      container.replaceChildren();
      for (const mode of modes) {
        const meta = GRAPHICS_META[mode] || { title: mode, desc: '下次启动生效' };
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gfx-card';
        btn.setAttribute('role', 'radio');
        btn.dataset.mode = mode;

        const top = document.createElement('div');
        top.className = 'gfx-card-top';
        const strong = document.createElement('strong');
        strong.textContent = meta.title;
        const code = document.createElement('code');
        code.textContent = mode;
        top.append(strong, code);

        const small = document.createElement('small');
        small.textContent = meta.desc;

        btn.append(top, small);
        btn.onclick = () => {
          if (!btn.disabled && mode !== (store.graphics && store.graphics.mode)) {
            updateGraphicsMode(mode);
          }
        };
        container.appendChild(btn);
      }
    }

    for (const btn of container.querySelectorAll('.gfx-card')) {
      const active = btn.dataset.mode === currentMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.disabled = store.graphicsBusy;
    }

    renderLoadAnalysis();
  }

  function getBestHighResMode() {
    const modes = store.graphics && Array.isArray(store.graphics.modes) ? store.graphics.modes : [];
    for (const m of HIGH_RES_PRIORITY) {
      if (modes.includes(m)) return m;
    }
    return null;
  }

  function renderLoadAnalysis() {
    const settings = store.settings || { resolution: '2048x1152', fps: '60', fpslock: 'auto' };
    const graphics = store.graphics || { mode: 'native', modes: ['native', 'metalfx'] };
    const fpsState = (store.state && store.state.fps_lock) || { configured: settings.fpslock || 'auto', mfx: false };

    const mode = String(graphics.mode || 'native');
    const baseResKey = String(settings.resolution || '2048x1152');
    const baseRes = RES_PIXELS[baseResKey] || RES_PIXELS['2048x1152'];
    const targetFps = Number(settings.fps || 60) || 60;
    const lockCfg = String(fpsState.configured ?? settings.fpslock ?? 'auto');
    const mfxLock = Boolean(fpsState.mfx);

    const bestHigh = getBestHighResMode();
    const maxBtn = $('preset-max');
    const maxDesc = $('preset-max-desc');
    if (maxBtn) {
      maxBtn.hidden = !bestHigh;
      if (bestHigh && maxDesc) {
        const meta = GRAPHICS_META[bestHigh];
        maxDesc.textContent = `${meta ? meta.title : bestHigh}（${bestHigh}）· 60 Hz`;
      }
    }

    const modes = Array.isArray(graphics.modes) ? graphics.modes : ['native', 'metalfx'];
    const preferredMfx = modes.includes('metalfx') ? 'metalfx' : 'native';
    const busy = store.settingsBusy || store.graphicsBusy || store.presetBusy;

    for (const btn of document.querySelectorAll('#render-preset-group .preset-card')) {
      const p = btn.dataset.preset;
      let isActive = false;
      if (p === 'eco') {
        isActive = baseResKey === '1280x720' && mode === preferredMfx && targetFps === 60 && (lockCfg === '60' || mfxLock);
      } else if (p === 'balanced') {
        isActive = baseResKey === '2048x1152' && mode === preferredMfx && targetFps === 60 && (lockCfg === 'auto' || mfxLock);
      } else if (p === 'max' && bestHigh) {
        isActive = mode === bestHigh && targetFps === 60;
      }
      btn.classList.toggle('active', isActive);
      btn.disabled = busy;
    }

    let effW = baseRes.w;
    let effH = baseRes.h;
    let resText = baseRes.label;
    let resNote = mode === 'metalfx' ? 'MetalFX 超分输出' : '按基础分辨率原生输出';

    if (mode === 'native5k') {
      effW = 5120;
      effH = 2880;
      resText = '5120×2880';
      resNote = '已由 native5k 覆盖基础分辨率';
    } else if (mode === 'mfx5k') {
      effW = 3840;
      effH = 2160;
      resText = '3840×2160 → 5K';
      resNote = '已由 mfx5k 覆盖基础分辨率';
    } else if (mode === 'native4k') {
      effW = 3840;
      effH = 2160;
      resText = '3840×2160';
      resNote = '已由 native4k 覆盖基础分辨率';
    }

    const base720 = 1280 * 720;
    const pixels = effW * effH;
    const scale720 = pixels / base720;
    const mp = (pixels / 1_000_000).toFixed(2);

    const lockNum = Number(lockCfg);
    const effFps = (lockCfg !== 'auto' && lockCfg !== '0' && Number.isFinite(lockNum) && lockNum > 0)
      ? Math.min(targetFps, lockNum)
      : targetFps;

    const loadScore = scale720 * (effFps / 60);
    let level = '均衡';
    let levelClass = 'is-balanced';
    let badgeClass = '';
    let loadNote = '画质与温控兼顾（推荐日常）';
    if (loadScore <= 2.2) {
      level = '轻量';
      levelClass = 'is-light';
      badgeClass = 'is-ok';
      loadNote = '低温省电 · 适合便携 / iPad 串流';
    } else if (loadScore > 4.5 || OVERRIDE_MODES.has(mode)) {
      level = '高负载';
      levelClass = 'is-heavy';
      badgeClass = 'is-warn';
      loadNote = '高像素/高帧率 · 建议接电与良好散热';
    }

    const resEl = $('analysis-res');
    const resNoteEl = $('analysis-res-note');
    const scaleEl = $('analysis-scale');
    const scaleNoteEl = $('analysis-scale-note');
    const fpsEl = $('analysis-fps');
    const fpsNoteEl = $('analysis-fps-note');
    const loadEl = $('analysis-load');
    const loadNoteEl = $('analysis-load-note');
    const loadBadge = $('render-load-badge');

    if (resEl) resEl.textContent = resText;
    if (resNoteEl) resNoteEl.textContent = resNote;
    if (scaleEl) scaleEl.textContent = `${scale720.toFixed(2)}×`;
    if (scaleNoteEl) scaleNoteEl.textContent = `${mp} MP / 帧（相对 720p）`;
    if (fpsEl) {
      fpsEl.textContent = mfxLock
        ? `${targetFps} Hz · MFX`
        : `${targetFps} Hz · ${FPS_LABELS[lockCfg] || lockCfg}`;
    }
    if (fpsNoteEl) {
      fpsNoteEl.textContent = mfxLock
        ? 'MetalFX 补帧接管实时锁帧'
        : `预估输出上限 ${effFps} FPS`;
    }
    if (loadEl) {
      loadEl.textContent = level;
      loadEl.classList.remove('is-light', 'is-balanced', 'is-heavy');
      loadEl.classList.add(levelClass);
    }
    if (loadNoteEl) loadNoteEl.textContent = loadNote;
    if (loadBadge) {
      loadBadge.classList.remove('is-ok', 'is-warn');
      if (badgeClass) loadBadge.classList.add(badgeClass);
      loadBadge.textContent = `${level} · ${scale720.toFixed(2)}× 像素`;
    }
  }

  async function applyRenderPreset(preset) {
    if (store.presetBusy || store.settingsBusy || store.graphicsBusy) return;
    const modes = store.graphics && Array.isArray(store.graphics.modes) ? store.graphics.modes : ['native', 'metalfx'];
    const preferredMfx = modes.includes('metalfx') ? 'metalfx' : 'native';
    const mfxLock = Boolean(store.state && store.state.fps_lock && store.state.fps_lock.mfx);

    let settingsPatch = null;
    let modeTarget = null;
    let label = '';

    if (preset === 'eco') {
      settingsPatch = { resolution: '1280x720', fps: '60' };
      if (!mfxLock) settingsPatch.fpslock = '60';
      modeTarget = preferredMfx;
      label = '低温省电 / iPad 甜点';
    } else if (preset === 'balanced') {
      settingsPatch = { resolution: '2048x1152', fps: '60' };
      if (!mfxLock) settingsPatch.fpslock = 'auto';
      modeTarget = preferredMfx;
      label = 'NS2 原生均衡';
    } else if (preset === 'max') {
      const bestHigh = getBestHighResMode();
      if (!bestHigh) return;
      settingsPatch = { fps: '60' };
      modeTarget = bestHigh;
      label = `桌面满血（${bestHigh}）`;
    } else {
      return;
    }

    store.presetBusy = true;
    showError('');
    renderLoadAnalysis();
    try {
      const [nextSettings, nextGraphics] = await Promise.all([
        api('settings', settingsPatch),
        api('graphics', { mode: modeTarget })
      ]);
      renderSettings(nextSettings);
      renderGraphics(nextGraphics);
      await pollCore();
      showToast(mfxLock && settingsPatch.fpslock === undefined
        ? `已应用「${label}」（MetalFX 补帧接管中，锁帧保持不变）`
        : `已应用「${label}」（画质与分辨率下次启动生效）`);
    } catch (err) {
      showError(formatApiError(err, 'settings'));
    } finally {
      store.presetBusy = false;
      renderLoadAnalysis();
    }
  }

  async function loadPreferences() {
    try {
      const [settings, graphics] = await Promise.all([api('settings'), api('graphics')]);
      renderSettings(settings);
      renderGraphics(graphics);
    } catch {
      // keep existing UI state
    }
  }

  async function updateSettings(patch, toastLabel) {
    if (store.settingsBusy) return;
    store.settingsBusy = true;
    showError('');
    if (store.settings) renderSettings(store.settings);
    try {
      const next = await api('settings', patch);
      renderSettings(next);
      showToast(toastLabel || '启动设置已保存（下次启动生效）');
    } catch (err) {
      showError(formatApiError(err, 'settings'));
      if (store.settings) renderSettings(store.settings);
    } finally {
      store.settingsBusy = false;
      if (store.settings) renderSettings(store.settings);
    }
  }

  async function updateGraphicsMode(mode) {
    if (store.graphicsBusy) return;
    store.graphicsBusy = true;
    showError('');
    if (store.graphics) renderGraphics(store.graphics);
    try {
      const next = await api('graphics', { mode });
      renderGraphics(next);
      const meta = GRAPHICS_META[next.mode];
      showToast(`画质模式已设为「${meta ? meta.title : next.mode}」（下次启动生效）`);
    } catch (err) {
      showError(formatApiError(err, 'graphics'));
    } finally {
      store.graphicsBusy = false;
      if (store.graphics) renderGraphics(store.graphics);
    }
  }

  // ---- 实时锁帧渲染 ----
  function renderFps(f) {
    const fps = f || { configured: 'auto', current: null, mfx: false };
    const configured = String(fps.configured ?? 'auto');
    const mfx = Boolean(fps.mfx);
    const current = fps.current;

    for (const btn of document.querySelectorAll('#fps-group .fps-opt')) {
      const active = btn.dataset.fps === configured;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.disabled = mfx || store.fpsBusy;
    }

    const badge = $('current');
    if (badge) {
      badge.classList.remove('is-ok', 'is-warn');
      if (mfx) {
        badge.textContent = 'MetalFX 控制中';
        badge.classList.add('is-warn');
      } else if (current === null || current === undefined) {
        badge.textContent = '等待游戏连接';
      } else if (Number(current) === 0) {
        badge.textContent = '当前生效 · 不限';
        badge.classList.add('is-ok');
      } else {
        const syncing = configured !== 'auto' && String(current) !== configured;
        badge.textContent = syncing ? `当前 ${current} FPS · 同步中` : `当前生效 · ${current} FPS`;
        badge.classList.add('is-ok');
      }
    }

    const mfxBox = $('mfx-notice');
    if (mfxBox) mfxBox.hidden = !mfx;

    const foot = $('fps-foot');
    if (foot) {
      const cfgLabel = FPS_LABELS[configured] || configured;
      if (mfx) {
        foot.textContent = `已保存目标：${cfgLabel}；退出 MetalFX 补帧后可重新切换锁帧。`;
      } else if (current === null || current === undefined) {
        foot.textContent = configured === 'auto'
          ? '选择「自动」将恢复游戏启动时的原生帧率设置。'
          : `已保存目标：${cfgLabel}，启动游戏或连接后自动生效。`;
      } else {
        foot.textContent = `已保存目标：${cfgLabel}；切换后游戏将在约 0.5 秒内实时同步。`;
      }
    }

    const launchNote = $('launch-note');
    if (launchNote && !store.launchTimer) {
      const cfgLabel = FPS_LABELS[configured] || configured;
      const modeName = store.graphics && GRAPHICS_META[store.graphics.mode]
        ? GRAPHICS_META[store.graphics.mode].title
        : '原生画质';
      launchNote.textContent = `当前画质「${modeName}」、实时锁帧「${cfgLabel}」。进入游戏后可在菜单中启用 Switch 2 蓝牙手柄。`;
    }

    renderLoadAnalysis();
  }

  async function setFpsLock(value) {
    if (store.fpsBusy) return;
    store.fpsBusy = true;
    showError('');
    renderFps(store.state && store.state.fps_lock);
    try {
      await api('settings', { fpslock: String(value) });
      if (store.state && store.state.fps_lock) {
        store.state.fps_lock.configured = String(value);
      }
      showToast(`实时锁帧已设为「${FPS_LABELS[String(value)] || value}」`);
    } catch (err) {
      showError(formatApiError(err, 'fps'));
    } finally {
      store.fpsBusy = false;
      await pollCore();
    }
  }

  // ---- NS2 金手指 ----
  function renderCheats() {
    const list = $('cheat-list');
    const empty = $('cheat-empty');
    const badge = $('cheat-status-badge');
    const countBadge = $('cheat-count-badge');
    const clearBtn = $('cheat-clear-all');
    if (!list || !empty) return;

    const rows = Array.isArray(store.cheats) ? store.cheats : [];
    const pending = store.cheatPending;
    const isOffline = Boolean(store.cheatOffline);
    const enabledCount = rows.filter(r => Boolean(r.enabled)).length;

    if (countBadge) {
      countBadge.textContent = `已开启 ${enabledCount} / ${rows.length || 27}`;
      countBadge.classList.toggle('is-ok', enabledCount > 0);
    }

    if (clearBtn) {
      clearBtn.disabled = enabledCount === 0 || Boolean(pending) || store.cheatBatchBusy;
      clearBtn.textContent = store.cheatBatchBusy ? '正在关闭…' : '一键全关';
    }

    if (rows.length === 0) {
      list.hidden = true;
      empty.hidden = false;
      if (badge) {
        badge.classList.remove('is-ok', 'is-warn');
        badge.textContent = '读取预设中…';
      }
      return;
    }

    empty.hidden = true;
    list.hidden = false;

    if (badge) {
      badge.classList.remove('is-ok', 'is-warn');
      if (pending) {
        badge.textContent = `待回执 · #${pending.id}`;
        badge.classList.add('is-warn');
      } else if (isOffline) {
        badge.textContent = '启动前预设 · 进游戏自动生效';
        if (enabledCount > 0) badge.classList.add('is-ok');
      } else {
        badge.textContent = '游戏实时同步';
        badge.classList.add('is-ok');
      }
    }

    const q = store.cheatFilter.trim().toLowerCase();
    const filtered = q
      ? rows.filter(r => {
          const name = String(r.name || '').toLowerCase();
          const idStr = String(r.id);
          return name.includes(q) || idStr === q || ('#' + idStr).includes(q);
        })
      : rows;

    list.replaceChildren();
    if (filtered.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty-state';
      const p = document.createElement('p');
      p.textContent = `未找到匹配「${store.cheatFilter.trim()}」的金手指条目。`;
      li.appendChild(p);
      list.appendChild(li);
      return;
    }

    for (const row of filtered) {
      const id = Number(row.id);
      const available = Boolean(row.available);
      const isThisPending = Boolean(pending && pending.id === id);
      const checked = isThisPending ? Boolean(pending.desired) : Boolean(row.enabled);
      const errText = typeof row.error === 'string' ? row.error.trim() : '';

      const li = document.createElement('li');
      li.className = 'cheat-row'
        + (checked && !isThisPending ? ' is-enabled' : '')
        + (isThisPending ? ' is-pending' : '')
        + (!available ? ' is-unavailable' : '');

      const idSpan = document.createElement('span');
      idSpan.className = 'cheat-id';
      idSpan.textContent = '#' + String(id).padStart(2, '0');

      const body = document.createElement('div');
      body.className = 'cheat-body';
      const nameEl = document.createElement('span');
      nameEl.className = 'cheat-name';
      nameEl.textContent = row.name ? String(row.name) : `NS2 金手指 #${id}`;
      body.appendChild(nameEl);

      if (errText) {
        const errEl = document.createElement('span');
        errEl.className = 'cheat-error';
        errEl.textContent = errText;
        body.appendChild(errEl);
      }

      li.append(idSpan, body);

      if (isThisPending) {
        const tag = document.createElement('span');
        tag.className = 'cheat-meta-tag pending';
        tag.textContent = '待回执';
        li.appendChild(tag);
      } else if (!available) {
        const tag = document.createElement('span');
        tag.className = 'cheat-meta-tag unavailable';
        tag.textContent = '暂不可用';
        li.appendChild(tag);
      }

      const label = document.createElement('label');
      label.className = 'switch';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = checked;
      input.disabled = !available || Boolean(pending) || store.cheatBatchBusy;
      input.setAttribute('aria-label', nameEl.textContent);
      input.onchange = () => toggleCheat(id, input.checked);

      const track = document.createElement('span');
      track.className = 'switch-track';
      label.append(input, track);
      li.appendChild(label);

      list.appendChild(li);
    }
  }

  function applyCheatPayload(data) {
    if (!data) return;
    const rows = Array.isArray(data.cheats) ? data.cheats : [];
    const ack = typeof data.ack === 'string' ? data.ack : '';
    if (typeof data.offline === 'boolean') {
      store.cheatOffline = data.offline;
    } else if (ack === 'offline') {
      store.cheatOffline = true;
    }
    store.cheats = rows;
    store.cheatAck = ack;

    if (store.cheatPending) {
      const p = store.cheatPending;
      if (rows.length === 0) {
        store.cheatPending = null;
        clearTimeout(store.cheatPollTimer);
        showToast('游戏已断开，金手指状态已重置');
      } else if (ack && ack === p.token) {
        store.cheatPending = null;
        clearTimeout(store.cheatPollTimer);
        const row = rows.find(r => Number(r.id) === p.id);
        if (row && row.error) {
          showToast(`#${p.id} 回执异常：${row.error}`);
        } else if (row) {
          showToast(`${row.name || '#' + p.id} 已${row.enabled ? '开启' : '关闭'}`);
        }
      } else if (Date.now() - p.startedAt > 10000) {
        store.cheatPending = null;
        clearTimeout(store.cheatPollTimer);
        showToast('等待金手指回执超时，已刷新当前状态');
      }
    }

    renderCheats();
  }

  async function pollCheats() {
    clearTimeout(store.cheatPollTimer);
    try {
      const data = await api('cheat');
      applyCheatPayload(data);
    } catch {
      // ignore transient errors
    }
    if (store.cheatPending && !document.hidden) {
      store.cheatPollTimer = setTimeout(pollCheats, 350);
    }
  }

  async function toggleCheat(id, enabled) {
    if (store.cheatPending || store.cheatBatchBusy) {
      showToast('上一条金手指指令仍在处理中，请稍候');
      renderCheats();
      return;
    }
    showError('');
    try {
      const res = await api('cheat', { id: Number(id), enabled: Boolean(enabled) });
      if (res && res.offline === true && Array.isArray(res.cheats)) {
        applyCheatPayload(res);
        const row = res.cheats.find(r => Number(r.id) === Number(id));
        if (row) {
          showToast(`${row.name || '#' + id} 已${row.enabled ? '预开' : '关闭'}`);
        }
        return;
      }
      const token = res && res.pending ? String(res.pending) : '';
      if (token) {
        store.cheatPending = {
          id: Number(id),
          token,
          desired: Boolean(enabled),
          startedAt: Date.now()
        };
        renderCheats();
        pollCheats();
      } else {
        await pollCheats();
      }
    } catch (err) {
      if (err.status === 409) {
        showToast('上一条金手指指令仍在处理中，请稍候片刻再试');
      } else {
        showError(formatApiError(err, 'cheat'));
      }
      renderCheats();
      pollCheats();
    }
  }

  async function waitCheatAck() {
    while (store.cheatPending) {
      await new Promise(resolve => setTimeout(resolve, 250));
      if (!store.cheatPending) break;
      try {
        const data = await api('cheat');
        applyCheatPayload(data);
      } catch {
        // ignore transient errors
      }
    }
  }

  async function clearAllCheats() {
    if (store.cheatPending || store.cheatBatchBusy) return;
    const enabledRows = (Array.isArray(store.cheats) ? store.cheats : []).filter(r => Boolean(r.enabled));
    if (enabledRows.length === 0) return;

    store.cheatBatchBusy = true;
    showError('');
    renderCheats();
    try {
      let lastRes = null;
      for (const row of enabledRows) {
        const res = await api('cheat', { id: Number(row.id), enabled: false });
        if (res && res.offline === true && Array.isArray(res.cheats)) {
          lastRes = res;
        } else if (res && res.pending) {
          store.cheatPending = {
            id: Number(row.id),
            token: String(res.pending),
            desired: false,
            startedAt: Date.now()
          };
          renderCheats();
          await waitCheatAck();
        }
      }
      if (lastRes) {
        applyCheatPayload(lastRes);
      } else {
        await pollCheats();
      }
      showToast('已关闭全部金手指');
    } catch (err) {
      showError(formatApiError(err, 'cheat'));
      await pollCheats();
    } finally {
      store.cheatBatchBusy = false;
      renderCheats();
    }
  }

  // ---- 伴侣能力动态渲染 ----
  function renderCapabilities(state) {
    const caps = (state && state.capabilities) || {};
    const hasPos = Boolean(caps.position);
    const activeConsole = CONSOLE_CAPS.filter(([k]) => Boolean(caps[k]));
    const hasConsole = activeConsole.length > 0;
    const hasWish = Boolean(caps.wish);
    const hasCheats = Boolean(caps.cheats || caps.cheat);
    const isLive = state && state.status === 'live';

    const states = {
      position: {
        on: hasPos,
        tag: hasPos ? (isLive ? '实时追踪中' : '已就绪 · 待进图') : '未启用'
      },
      fpslock: {
        on: Boolean(caps.fpslock),
        tag: caps.fpslock ? '已就绪' : '未启用'
      },
      cheats: {
        on: hasCheats,
        tag: hasCheats ? '已就绪（27 组）' : '进入游戏后就绪'
      },
      console: {
        on: hasConsole,
        tag: hasConsole ? `已就绪 (${activeConsole.length})` : '暂未开放'
      },
      wish: {
        on: hasWish,
        tag: hasWish ? '已就绪' : '暂未开放'
      }
    };

    let readyCount = 0;
    for (const [key, info] of Object.entries(states)) {
      if (info.on) readyCount += 1;
      const item = document.querySelector(`#cap-list .cap-item[data-cap="${key}"]`);
      if (!item) continue;
      item.classList.toggle('enabled', info.on);
      const tag = item.querySelector('.cap-tag');
      if (tag) tag.textContent = info.tag;
      if (key === 'console') {
        const sub = item.querySelector('small');
        if (sub) {
          sub.textContent = info.on
            ? '已启用：' + activeConsole.map(([, label]) => label).join(' · ')
            : '等待游戏主线程实机验证（暂未开放）';
        }
      }
      if (key === 'wish') {
        const sub = item.querySelector('small');
        if (sub) {
          sub.textContent = info.on ? '物品与装备快速召唤' : '等待游戏主线程实机验证（暂未开放）';
        }
      }
    }

    const summary = $('cap-summary');
    if (summary) {
      summary.textContent = `${readyCount} / 5 项就绪`;
      summary.classList.toggle('is-ok', readyCount >= 2);
    }

    const mapBadge = $('map-mode-badge');
    const entryMapTitle = $('entry-map-title');
    const entryMapSub = $('entry-map-sub');
    if (hasPos) {
      if (mapBadge) {
        mapBadge.textContent = isLive ? '实时追踪中' : '实时定位已就绪';
        mapBadge.classList.add('is-ok');
      }
      if (entryMapTitle) entryMapTitle.textContent = '实时地图与神殿图';
      if (entryMapSub) entryMapSub.textContent = '三层底图自动跟随林克坐标、地标筛选与神殿结构';
    } else {
      if (mapBadge) {
        mapBadge.textContent = '离线模式';
        mapBadge.classList.remove('is-ok');
      }
      if (entryMapTitle) entryMapTitle.textContent = '离线地图与神殿图';
      if (entryMapSub) entryMapSub.textContent = '三层底图浏览、地标筛选与神殿结构';
    }

    // 仅在 status === 'live' 时展示坐标，非 live 严禁显示 0 · 0 · 0
    const coordsEl = $('live-coords');
    const posDesc = $('cap-position-desc');
    if (coordsEl) {
      const coords = [state.x, state.z, state.y];
      if (hasPos && isLive && coords.every(Number.isFinite)) {
        const layerLabel = LAYER_LABELS[state.layer] || '海拉鲁';
        const text = `林克坐标 ${Math.round(state.x)} · ${Math.round(-state.z)} · ${Math.round(state.y)}（${layerLabel}）`;
        coordsEl.textContent = text;
        coordsEl.hidden = false;
        if (posDesc) posDesc.textContent = `当前实时追踪中：${text}`;
      } else {
        coordsEl.textContent = '';
        coordsEl.hidden = true;
        if (posDesc) {
          posDesc.textContent = state && state.game_running
            ? '游戏运行中，读取存档进入大地图后自动显示坐标与朝向'
            : '三层地图自动跟随林克坐标、朝向与图层（进入游戏大地图后实时显示）';
        }
      }
    }

    const actionsBox = $('cap-actions');
    if (actionsBox) {
      const shortcuts = [];
      if (hasPos) shortcuts.push({ href: '/', label: '打开实时地图 ↗', page: null });
      if (hasCheats) shortcuts.push({ href: '#cheats', label: '管理 NS2 金手指', page: 'cheats' });
      if (hasConsole) shortcuts.push({ href: '/?panel=console', label: '打开实时控制台 ↗', page: null });
      if (hasWish) shortcuts.push({ href: '/', label: '地图内打开许愿 ↗', page: null });

      actionsBox.hidden = shortcuts.length === 0;
      const key = shortcuts.map(s => s.href + '|' + s.label).join(';');
      if (actionsBox.dataset.key !== key) {
        actionsBox.dataset.key = key;
        actionsBox.replaceChildren();
        for (const s of shortcuts) {
          if (s.page) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cap-action-link';
            btn.textContent = s.label;
            btn.onclick = () => openPage(s.page);
            actionsBox.appendChild(btn);
          } else {
            const a = document.createElement('a');
            a.className = 'cap-action-link';
            a.href = s.href;
            a.textContent = s.label;
            actionsBox.appendChild(a);
          }
        }
      }
    }
  }

  function renderState(state) {
    store.state = state;
    renderFps(state.fps_lock || {});
    renderCapabilities(state);

    if (Array.isArray(state.cheats) && !store.cheatPending) {
      store.cheats = state.cheats;
      if (typeof state.cheats_offline === 'boolean') {
        store.cheatOffline = state.cheats_offline;
      }
      if (store.page === 'cheats') renderCheats();
    }

    const svc = $('service-badge');
    if (svc) {
      svc.classList.remove('is-ok', 'is-warn');
      if (state.status === 'live') {
        svc.textContent = '游戏已连接 · 实时同步';
        svc.classList.add('is-ok');
      } else if (state.fps_lock && state.fps_lock.mfx) {
        svc.textContent = '游戏运行中 · MetalFX 控制中';
        svc.classList.add('is-warn');
      } else if (state.game_running) {
        svc.textContent = '游戏运行中 · 等待进图';
        svc.classList.add('is-ok');
      } else {
        svc.textContent = '本机服务已就绪';
        svc.classList.add('is-ok');
      }
    }

    const footerMsg = $('footer-msg');
    if (footerMsg) {
      footerMsg.textContent = state.message || 'NS2 实时定位、锁帧与离线地图已就绪';
    }
  }

  // ---- 局域网共享、访问密码、Tailscale 与二维码 ----
  function updateQrBox(imgId, offId, capId, url, enabled, emptyMsg, activeCap) {
    const img = $(imgId);
    const off = $(offId);
    const cap = $(capId);
    if (!img || !off) return;

    if (!enabled || !url) {
      img.hidden = true;
      img.removeAttribute('src');
      img.dataset.url = '';
      off.hidden = false;
      off.textContent = emptyMsg;
      if (cap) cap.textContent = enabled ? '连接网络后自动生成二维码' : '开启后用手机相机扫码';
      return;
    }

    off.hidden = true;
    img.hidden = false;
    if (img.dataset.url !== url) {
      img.dataset.url = url;
      img.src = '/api/qr?text=' + encodeURIComponent(url);
    }
    if (cap) cap.textContent = activeCap;
  }

  function renderUrlList(listEl, urls, selectedUrl, onSelect, copyLabel) {
    if (!listEl) return;
    listEl.replaceChildren();
    for (const u of urls) {
      const li = document.createElement('li');
      li.className = 'url-row' + (u === selectedUrl ? ' selected' : '');

      const code = document.createElement('code');
      code.textContent = u;
      code.title = '点击切换此地址的二维码';
      code.onclick = () => onSelect(u);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-copy';
      btn.textContent = '复制';
      btn.onclick = () => copyText(u, btn, copyLabel);

      li.append(code, btn);
      listEl.appendChild(li);
    }
  }

  function renderShare(share) {
    store.share = share;
    const on = Boolean(share && share.enabled);
    const allUrls = Array.isArray(share && share.urls) ? share.urls : [];
    const tsUrls = Array.isArray(share && share.tailscale) ? share.tailscale : [];
    const tsSet = new Set(tsUrls);
    const lanUrls = allUrls.filter(u => !tsSet.has(u));
    const code = share && share.code ? String(share.code) : '';

    const codeEl = $('access-code');
    if (codeEl) codeEl.textContent = formatCodeDisplay(code);

    const copyCodeBtn = $('copy-code');
    if (copyCodeBtn) copyCodeBtn.disabled = !code;

    const rotateBtn = $('rotate-code');
    if (rotateBtn) rotateBtn.disabled = store.rotateBusy;

    const toggle = $('lan');
    if (toggle) {
      toggle.checked = on;
      toggle.disabled = store.lanBusy;
    }

    const badge = $('lan-state-badge');
    if (badge) {
      badge.classList.remove('is-ok', 'is-warn');
      if (!on) {
        badge.textContent = '已关闭';
      } else if (allUrls.length > 0) {
        badge.textContent = `已开启 · ${allUrls.length} 个地址`;
        badge.classList.add('is-ok');
      } else {
        badge.textContent = '已开启 · 无可用地址';
        badge.classList.add('is-warn');
      }
    }

    const emptyBox = $('lan-empty');
    const emptyText = $('lan-empty-text');
    const list = $('urls');

    if (!on || lanUrls.length === 0) {
      if (list) list.hidden = true;
      if (emptyBox) {
        emptyBox.hidden = false;
        emptyBox.classList.toggle('is-warn', on && allUrls.length === 0);
      }
      if (emptyText) {
        if (!on) {
          emptyText.textContent = '共享已关闭。开启后将自动列出当前 Mac 的可用局域网地址。';
        } else if (tsUrls.length > 0) {
          emptyText.textContent = '当前未检测到普通局域网地址，请使用下方 Tailscale 远程访问地址。';
        } else {
          emptyText.textContent = '共享已开启，但暂未检测到可用的局域网地址（已自动过滤 169.254.*）。请检查 Mac Wi-Fi 或有线网络。';
        }
      }
      store.selectedQrUrl = '';
      store.lastUrlsKey = '';
      updateQrBox('qr', 'qr-off', 'qr-caption', '', on, on ? '等待可用局域网地址' : '共享已关闭', '用手机相机扫码打开地图');
    } else {
      if (!lanUrls.includes(store.selectedQrUrl)) {
        store.selectedQrUrl = lanUrls[0];
      }
      updateQrBox('qr', 'qr-off', 'qr-caption', store.selectedQrUrl, true, '共享已关闭', '用手机相机扫码并输入 8 位密码');
      if (emptyBox) emptyBox.hidden = true;
      if (list) {
        list.hidden = false;
        const key = lanUrls.join('|') + '::' + store.selectedQrUrl;
        if (store.lastUrlsKey !== key) {
          store.lastUrlsKey = key;
          renderUrlList(
            list,
            lanUrls,
            store.selectedQrUrl,
            u => {
              store.selectedQrUrl = u;
              renderShare(store.share);
            },
            '已复制局域网访问地址'
          );
        }
      }
    }

    // Tailscale 远程访问分区
    const tsPanel = $('tailscale-panel');
    const tsList = $('tailscale-urls');
    if (tsPanel && tsList) {
      if (on && tsUrls.length > 0) {
        tsPanel.hidden = false;
        if (!tsUrls.includes(store.selectedTsUrl)) {
          store.selectedTsUrl = tsUrls[0];
        }
        updateQrBox('tailscale-qr', 'tailscale-qr-off', 'tailscale-qr-caption', store.selectedTsUrl, true, '无隧道地址', 'Tailscale 连通后扫码并输入 8 位密码');
        const tsKey = tsUrls.join('|') + '::' + store.selectedTsUrl;
        if (store.lastTsKey !== tsKey) {
          store.lastTsKey = tsKey;
          renderUrlList(
            tsList,
            tsUrls,
            store.selectedTsUrl,
            u => {
              store.selectedTsUrl = u;
              renderShare(store.share);
            },
            '已复制 Tailscale 访问地址'
          );
        }
      } else {
        tsPanel.hidden = true;
        store.selectedTsUrl = '';
        store.lastTsKey = '';
        updateQrBox('tailscale-qr', 'tailscale-qr-off', 'tailscale-qr-caption', '', false, '无隧道地址', 'Tailscale 连通后扫码');
      }
    }
  }

  async function rotateAccessCode() {
    if (store.rotateBusy) return;
    store.rotateBusy = true;
    showError('');
    if (store.share) renderShare(store.share);
    try {
      const next = await api('access/rotate', {});
      renderShare(next);
      showToast('已更换 8 位访问密码，旧设备已全部断开');
    } catch (err) {
      showError(formatApiError(err, 'share'));
    } finally {
      store.rotateBusy = false;
      if (store.share) renderShare(store.share);
    }
  }

  // ---- 离线资源渲染与控制 ----
  function renderOffline(data) {
    store.offline = data;
    if (!data || !data.tiles) return;

    const mode = data.mode === 'full' ? 'full' : 'lite';
    const t = data.tiles;
    const g = data.guides || {};
    const j = data.job || {};
    const have = Number(t.have || 0);
    const total = Number(t.total || 0);
    const pct = total > 0 ? Math.min(100, (have / total) * 100) : 0;
    const running = Boolean(j.running);

    const modeBadge = $('offline-mode-badge');
    if (modeBadge) {
      modeBadge.textContent = mode === 'full' ? '当前 · 完整模式（0–6 级）' : '当前 · 精简模式（0–5 级）';
      modeBadge.classList.toggle('is-ok', mode === 'full');
    }

    for (const btn of document.querySelectorAll('#offline-mode-group .seg-opt')) {
      const active = btn.dataset.offlineMode === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.disabled = store.modeBusy;
    }

    const pathNote = $('offline-path-note');
    if (pathNote) {
      pathNote.textContent = data.path ? `缓存目录：${data.path}` : '缓存目录已就绪';
    }

    const sizeEl = $('offline-size');
    if (sizeEl) {
      const mb = Number(data.size_mb || 0);
      sizeEl.textContent = mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb} MB`;
    }

    const guidesBadge = $('guides-badge');
    if (guidesBadge) {
      const gTotal = Number(g.total || 0);
      if (gTotal > 0) {
        guidesBadge.textContent = `攻略 ${fmt(g.have)} / ${fmt(gTotal)}`;
        guidesBadge.hidden = false;
      } else {
        guidesBadge.hidden = true;
      }
    }

    const countEl = $('tiles-badge');
    if (countEl) {
      countEl.textContent = `${fmt(have)} / ${fmt(total)} (${pct.toFixed(1)}%)`;
    }

    const meter = $('tiles-meter');
    if (meter) meter.style.width = `${pct.toFixed(2)}%`;

    const progress = $('tiles-progress');
    if (progress) progress.setAttribute('aria-valuenow', String(Math.round(pct)));

    const layers = t.layers || {};
    const setLayer = (id, key) => {
      const el = $(id);
      if (!el) return;
      const info = layers[key] || {};
      const lh = Number(info.have || 0);
      const lt = Number(info.total || 0);
      const lp = lt > 0 ? Math.round((lh / lt) * 100) : 0;
      el.textContent = `${fmt(lh)} / ${fmt(lt)} (${lp}%)`;
    };
    setLayer('layer-surface', 'surface');
    setLayer('layer-sky', 'sky');
    setLayer('layer-depths', 'depths');

    const note = $('tiles-note');
    if (note) {
      if (running) {
        note.textContent = store.cancelBusy
          ? '正在停止派发并等待当前请求收尾…'
          : (j.message || '正在下载离线瓦片…');
      } else if (j.message) {
        note.textContent = j.message;
      } else if (pct >= 99.9 && total > 0) {
        note.textContent = '离线底图已完整缓存，断网或局域网共享均可流畅浏览。';
      } else {
        note.textContent = `已缓存 ${pct.toFixed(1)}%（${mode === 'full' ? '完整 0–6 级' : '精简 0–5 级'}）；浏览时也会自动缓存。`;
      }
    }

    const dlBtn = $('download-tiles');
    if (dlBtn) {
      dlBtn.disabled = running || store.dlBusy || store.modeBusy;
      dlBtn.textContent = running
        ? '下载中…'
        : pct >= 99.9 && total > 0
          ? '检查并补齐'
          : have > 0
            ? '继续下载离线地图'
            : '下载离线地图';
    }

    const cancelBtn = $('cancel-tiles');
    if (cancelBtn) {
      cancelBtn.hidden = !running;
      cancelBtn.disabled = store.cancelBusy;
      cancelBtn.textContent = store.cancelBusy ? '正在暂停…' : '暂停下载';
    }

    if (!running) {
      store.cancelBusy = false;
    }
  }

  async function setOfflineMode(mode) {
    if (store.modeBusy || (store.offline && store.offline.mode === mode)) return;
    store.modeBusy = true;
    showError('');
    if (store.offline) renderOffline(store.offline);
    try {
      const data = await api('offline/mode', { mode });
      renderOffline(data);
      showToast(mode === 'full' ? '已切换为完整模式（0–6 级）' : '已切换为精简模式（0–5 级）');
      pollOffline();
    } catch (err) {
      showError(formatApiError(err, 'offline'));
    } finally {
      store.modeBusy = false;
      if (store.offline) renderOffline(store.offline);
    }
  }

  async function startOfflineDownload() {
    if (store.dlBusy) return;
    store.dlBusy = true;
    showError('');
    const btn = $('download-tiles');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '正在启动下载…';
    }
    try {
      const data = await api('offline/download', {});
      renderOffline(data);
      showToast('已开始后台下载离线地图瓦片');
      pollOffline();
    } catch (err) {
      showError(formatApiError(err, 'offline'));
    } finally {
      store.dlBusy = false;
      if (store.offline) renderOffline(store.offline);
    }
  }

  async function cancelOfflineDownload() {
    if (store.cancelBusy) return;
    store.cancelBusy = true;
    showError('');
    if (store.offline) renderOffline(store.offline);
    try {
      const data = await api('offline/cancel', {});
      renderOffline(data);
      showToast('已请求暂停，待已发请求收尾后可续下补缺');
      pollOffline();
    } catch (err) {
      store.cancelBusy = false;
      showError(formatApiError(err, 'offline'));
      if (store.offline) renderOffline(store.offline);
    }
  }

  // ---- 存档编辑器 ----
  function renderSaveInfo(info) {
    store.saveInfo = info;
    const badge = $('save-found-badge');
    const nameEl = $('save-slot-name');
    const mtimeEl = $('save-mtime');
    const pathEl = $('save-slot-path');

    if (!info || !info.found) {
      if (badge) {
        badge.classList.remove('is-ok');
        badge.classList.add('is-warn');
        badge.textContent = '未检测到存档';
      }
      if (nameEl) nameEl.textContent = 'TOTK2 存档槽位';
      if (mtimeEl) mtimeEl.textContent = '';
      if (pathEl) pathEl.textContent = '暂未在 TOTK2/profile/save 下找到已验证格式的 progress.sav。请先进入游戏创建存档。';
      return;
    }

    if (badge) {
      badge.classList.remove('is-warn');
      badge.classList.add('is-ok');
      badge.textContent = '已验证 TOTK2 存档';
    }
    if (nameEl) nameEl.textContent = info.name || 'progress.sav';
    if (mtimeEl) {
      const t = formatTimestamp(info.modified);
      mtimeEl.textContent = t ? `最近修改：${t}` : '';
    }
    if (pathEl) pathEl.textContent = info.path || '';
  }

  async function loadSaveInfo() {
    try {
      const info = await api('save/info');
      renderSaveInfo(info);
    } catch (err) {
      renderSaveInfo({ found: false });
      const pathEl = $('save-slot-path');
      if (pathEl) pathEl.textContent = formatApiError(err, 'save');
    }
  }

  function ensureSaveEditorLoaded() {
    const frame = $('save-editor-frame');
    if (!frame || frame.getAttribute('src')) return;
    frame.setAttribute('src', '/editor/zelda-totk/');
  }

  // ---- 轮询 ----
  async function pollCore() {
    clearTimeout(store.pollTimer);
    if (document.hidden || store.pollInFlight) return;
    store.pollInFlight = true;
    try {
      const [state, share] = await Promise.all([api('state'), api('lan-share')]);
      renderState(state);
      renderShare(share);
    } catch {
      const svc = $('service-badge');
      if (svc) {
        svc.classList.remove('is-ok');
        svc.classList.add('is-warn');
        svc.textContent = '本机服务未连接';
      }
      const toggle = $('lan');
      if (toggle) toggle.disabled = true;
    } finally {
      store.pollInFlight = false;
      if (!document.hidden) {
        store.pollTimer = setTimeout(pollCore, 2000);
      }
    }
  }

  async function pollOffline() {
    clearTimeout(store.offlineTimer);
    if (document.hidden || store.offlineInFlight) return;
    store.offlineInFlight = true;
    try {
      const data = await api('offline');
      renderOffline(data);
    } catch {
      // Keep last known offline coverage
    } finally {
      store.offlineInFlight = false;
      if (!document.hidden) {
        const running = Boolean(store.offline && store.offline.job && store.offline.job.running);
        store.offlineTimer = setTimeout(pollOffline, running ? 1200 : 8000);
      }
    }
  }

  // ---- 交互动作 ----
  function launchGame() {
    const handler = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.startNS2;
    const validOrigin = location.origin === 'http://127.0.0.1:8773' && location.pathname === '/launcher';
    if (!handler || !validOrigin) {
      showError('请在「王国之泪 NS2」桌面助手窗口内点击启动游戏（需要本机 WebKit 桥接）。');
      return;
    }
    showError('');
    try {
      handler.postMessage('launch');
      const btn = $('start-game');
      const label = $('start-label');
      if (btn) btn.disabled = true;
      if (label) label.textContent = '正在启动…';
      showToast('正在启动王国之泪 NS2');
      clearTimeout(store.launchTimer);
      store.launchTimer = setTimeout(() => {
        store.launchTimer = null;
        if (btn) btn.disabled = false;
        if (label) label.textContent = '启动游戏';
        if (store.state) renderFps(store.state.fps_lock);
      }, 2600);
    } catch (err) {
      showError(formatApiError(err));
    }
  }

  async function setLanShare(enabled) {
    if (store.lanBusy) return;
    store.lanBusy = true;
    showError('');
    const toggle = $('lan');
    if (toggle) toggle.disabled = true;
    try {
      const nextShare = await api('lan-share', { enabled: Boolean(enabled) });
      renderShare(nextShare);
      showToast(nextShare.enabled ? '局域网只读共享已开启' : '局域网只读共享已关闭并断开远端');
    } catch (err) {
      showError(formatApiError(err, 'share'));
      if (store.share) renderShare(store.share);
    } finally {
      store.lanBusy = false;
      await pollCore();
    }
  }

  function bindEvents() {
    const backBtn = $('back');
    if (backBtn) backBtn.onclick = goNativeHome;

    for (const btn of document.querySelectorAll('.subnav-pill[data-page]')) {
      btn.onclick = () => openPage(btn.dataset.page);
    }

    for (const btn of document.querySelectorAll('#render-preset-group .preset-card')) {
      btn.onclick = () => {
        if (!btn.disabled && btn.dataset.preset) {
          applyRenderPreset(btn.dataset.preset);
        }
      };
    }

    const langSelect = $('setting-language');
    if (langSelect) {
      langSelect.onchange = e => {
        updateSettings({ language: e.target.value }, '游戏语言已保存（下次启动生效）');
      };
    }

    for (const btn of document.querySelectorAll('#res-group .seg-opt')) {
      btn.onclick = () => {
        if (!btn.disabled && btn.dataset.res) {
          updateSettings({ resolution: btn.dataset.res }, `渲染分辨率已设为 ${btn.dataset.res}（下次启动生效）`);
        }
      };
    }

    for (const btn of document.querySelectorAll('#target-fps-group .seg-opt')) {
      btn.onclick = () => {
        if (!btn.disabled && btn.dataset.targetFps) {
          updateSettings({ fps: btn.dataset.targetFps }, `目标帧率上限已设为 ${btn.dataset.targetFps} Hz（下次启动生效）`);
        }
      };
    }

    const startBtn = $('start-game');
    if (startBtn) startBtn.onclick = launchGame;

    for (const btn of document.querySelectorAll('#fps-group .fps-opt')) {
      btn.onclick = () => {
        if (!btn.disabled) setFpsLock(btn.dataset.fps);
      };
    }

    const cheatSearch = $('cheat-search');
    if (cheatSearch) {
      cheatSearch.oninput = e => {
        store.cheatFilter = e.target.value || '';
        renderCheats();
      };
    }

    const cheatClearAll = $('cheat-clear-all');
    if (cheatClearAll) {
      cheatClearAll.onclick = clearAllCheats;
    }

    const cheatRefresh = $('cheat-refresh');
    if (cheatRefresh) {
      cheatRefresh.onclick = () => {
        pollCheats();
        showToast('已刷新金手指状态');
      };
    }

    const lanToggle = $('lan');
    if (lanToggle) lanToggle.onchange = e => setLanShare(e.target.checked);

    const copyCodeBtn = $('copy-code');
    if (copyCodeBtn) {
      copyCodeBtn.onclick = () => {
        const code = store.share && store.share.code ? String(store.share.code) : '';
        copyText(code, copyCodeBtn, '已复制 8 位访问密码');
      };
    }

    const rotateCodeBtn = $('rotate-code');
    if (rotateCodeBtn) rotateCodeBtn.onclick = rotateAccessCode;

    for (const btn of document.querySelectorAll('#offline-mode-group .seg-opt')) {
      btn.onclick = () => {
        if (!btn.disabled && btn.dataset.offlineMode) {
          setOfflineMode(btn.dataset.offlineMode);
        }
      };
    }

    const dlBtn = $('download-tiles');
    if (dlBtn) dlBtn.onclick = startOfflineDownload;

    const cancelBtn = $('cancel-tiles');
    if (cancelBtn) cancelBtn.onclick = cancelOfflineDownload;

    const saveRefresh = $('save-refresh');
    if (saveRefresh) {
      saveRefresh.onclick = () => {
        loadSaveInfo();
        showToast('已刷新存档槽位状态');
      };
    }

    const dismissBtn = $('error-dismiss');
    if (dismissBtn) dismissBtn.onclick = () => showError('');

    window.addEventListener('hashchange', () => {
      const h = location.hash.slice(1);
      if (PAGES.includes(h)) openPage(h);
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') goNativeHome();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearTimeout(store.pollTimer);
        clearTimeout(store.offlineTimer);
        clearTimeout(store.cheatPollTimer);
      } else {
        pollCore();
        pollOffline();
        if (store.page === 'cheats' || store.cheatPending) pollCheats();
      }
    });
  }

  bindEvents();
  loadPreferences();
  openPage(location.hash.slice(1) || 'settings');
  pollCore();
  pollOffline();
})();
