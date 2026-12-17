/* 左纳乌构建中心 · 存档直连读写 / 3D 线框渲染 / 无限本地仓库 / .cai 与分享码互通 */
(function (global) {
  'use strict';

  var Cat = global.TotkBlueprintsCatalog;
  var VAULT_KEY = 'totk-bp-vault-v1';

  // ==================== 1. progress.sav AutoBuilder 二进制读写引擎 ====================
  var HASH_INDEX = 0xd27f8651;      // AutoBuilder.Draft.Content.Index (IntArray, 30)
  var HASH_CAI   = 0xa56722b6;      // AutoBuilder.Draft.Content.CombinedActorInfo (BinaryArray, 30 * (4+6688))
  var HASH_CPOS  = 0xc5bf2815;      // AutoBuilder.Draft.Content.CameraPos (Vector3FArray, 30 * 12)
  var HASH_CAT   = 0xef74dca7;      // AutoBuilder.Draft.Content.CameraAt (Vector3FArray, 30 * 12)
  var HASH_FAV   = 0x67f4b46b;      // AutoBuilder.Draft.Content.IsFavorite (BoolArray, bit-packed)
  var HASH_END   = 0xa3db7114;      // guidsArray (hash table sentinel)
  var EMPTY_IDX  = 999;
  var SLOT_COUNT = 30;

  function locateAutoBuilderOffsets(buf) {
    var view = new DataView(buf);
    if (buf.byteLength < 0x100000) throw new Error('文件体积过小，不是有效的王国之泪存档');
    if (view.getUint32(0, true) !== 0x01020304) {
      throw new Error('存档头校验失败（非 progress.sav 格式）');
    }

    var found = {};
    var limit = Math.min(buf.byteLength - 8, 0x200000);
    for (var off = 0x28; off < limit; off += 8) {
      var h = view.getUint32(off, true);
      if (h === HASH_INDEX) found.index = view.getUint32(off + 4, true);
      else if (h === HASH_CAI) found.cai = view.getUint32(off + 4, true);
      else if (h === HASH_CPOS) found.cpos = view.getUint32(off + 4, true);
      else if (h === HASH_CAT) found.cat = view.getUint32(off + 4, true);
      else if (h === HASH_FAV) found.fav = view.getUint32(off + 4, true);
      else if (h === HASH_END) break;
    }

    if (!found.index || !found.cai || !found.cpos || !found.cat || !found.fav) {
      throw new Error('未在存档中定位到完整的蓝图重现字段');
    }
    return found;
  }

  function parseSaveAutoBuilder(buf) {
    var offsets = locateAutoBuilderOffsets(buf);
    var view = new DataView(buf);
    var bytes = new Uint8Array(buf);
    var count = Math.min(SLOT_COUNT, view.getUint32(offsets.index, true));
    var favBytesStart = offsets.fav + 4;
    var slots = [];

    for (var i = 0; i < count; i++) {
      var logicalIdx = view.getInt32(offsets.index + 4 + i * 4, true);
      var favByte = bytes[favBytesStart + Math.floor(i / 8)];
      var isFav = !!((favByte >> (i % 8)) & 1);

      var caiEntryOff = offsets.cai + 4 + i * (4 + Cat.CAI_SIZE);
      var caiLen = view.getUint32(caiEntryOff, true);
      var raw6688 = bytes.slice(caiEntryOff + 4, caiEntryOff + 4 + Cat.CAI_SIZE);

      var cposOff = offsets.cpos + 4 + i * 12;
      var catOff = offsets.cat + 4 + i * 12;
      var cameraPos = {
        x: view.getFloat32(cposOff, true),
        y: view.getFloat32(cposOff + 4, true),
        z: view.getFloat32(cposOff + 8, true)
      };
      var cameraAt = {
        x: view.getFloat32(catOff, true),
        y: view.getFloat32(catOff + 4, true),
        z: view.getFloat32(catOff + 8, true)
      };

      var active = logicalIdx >= 0 && logicalIdx < SLOT_COUNT;
      var parsed = active ? Cat.parseCaiBytes(raw6688) : null;
      if (parsed && !parsed.valid) active = false;

      slots.push({
        physical: i,
        logical: logicalIdx,
        active: active,
        isFavorite: active && isFav,
        caiLen: caiLen,
        raw6688: raw6688,
        parsed: parsed,
        cameraPos: cameraPos,
        cameraAt: cameraAt
      });
    }

    return { offsets: offsets, slots: slots };
  }

  function setFavBit(bytes, favOffset, physicalSlot, isFav) {
    var bytePos = favOffset + 4 + Math.floor(physicalSlot / 8);
    var mask = 1 << (physicalSlot % 8);
    if (isFav) bytes[bytePos] |= mask;
    else bytes[bytePos] &= (~mask & 0xff);
  }

  function writeSlotToSave(buf, parsedSave, physicalSlot, raw6688, opts) {
    if (physicalSlot < 0 || physicalSlot >= SLOT_COUNT) throw new Error('无效的物理槽位');
    var offsets = parsedSave.offsets;
    var view = new DataView(buf);
    var bytes = new Uint8Array(buf);

    // Ensure logical index is valid 0..29 and unique
    var curLogical = view.getInt32(offsets.index + 4 + physicalSlot * 4, true);
    if (curLogical < 0 || curLogical >= SLOT_COUNT) {
      var used = {};
      for (var i = 0; i < SLOT_COUNT; i++) {
        var v = view.getInt32(offsets.index + 4 + i * 4, true);
        if (v >= 0 && v < SLOT_COUNT) used[v] = true;
      }
      var nextIdx = 0;
      while (used[nextIdx] && nextIdx < SLOT_COUNT) nextIdx++;
      view.setInt32(offsets.index + 4 + physicalSlot * 4, nextIdx, true);
    }

    // Write 6688B CombinedActorInfo
    var caiEntryOff = offsets.cai + 4 + physicalSlot * (4 + Cat.CAI_SIZE);
    view.setUint32(caiEntryOff, Cat.CAI_SIZE, true);
    bytes.set(raw6688.subarray(0, Cat.CAI_SIZE), caiEntryOff + 4);

    // CameraPos & CameraAt
    var cpos = (opts && opts.cameraPos) || { x: 0, y: 17.79, z: 46.61 };
    var cat = (opts && opts.cameraAt) || { x: 0, y: 15.55, z: 40.73 };
    var cposOff = offsets.cpos + 4 + physicalSlot * 12;
    view.setFloat32(cposOff, cpos.x, true);
    view.setFloat32(cposOff + 4, cpos.y, true);
    view.setFloat32(cposOff + 8, cpos.z, true);
    var catOff = offsets.cat + 4 + physicalSlot * 12;
    view.setFloat32(catOff, cat.x, true);
    view.setFloat32(catOff + 4, cat.y, true);
    view.setFloat32(catOff + 8, cat.z, true);

    // Favorite bit
    if (opts && typeof opts.isFavorite === 'boolean') {
      setFavBit(bytes, offsets.fav, physicalSlot, opts.isFavorite);
    }
  }

  function clearSlotInSave(buf, parsedSave, physicalSlot) {
    var offsets = parsedSave.offsets;
    var view = new DataView(buf);
    var bytes = new Uint8Array(buf);
    view.setInt32(offsets.index + 4 + physicalSlot * 4, EMPTY_IDX, true);
    setFavBit(bytes, offsets.fav, physicalSlot, false);
  }

  function toggleFavInSave(buf, parsedSave, physicalSlot, isFav) {
    var bytes = new Uint8Array(buf);
    setFavBit(bytes, parsedSave.offsets.fav, physicalSlot, !!isFav);
  }

  // ==================== 2. 交互式 3D 左纳乌线框预览渲染器 ====================
  function drawBlueprint3D(canvas, actors, yaw, pitch) {
    if (!canvas) return;
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    var w = canvas.clientWidth || 300;
    var h = canvas.clientHeight || 164;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    if (!actors || !actors.length) {
      ctx.fillStyle = 'rgba(247,232,184,0.45)';
      ctx.font = '12px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('空蓝图槽位', w / 2, h / 2);
      ctx.restore();
      return;
    }

    // Compute centroid & bounding radius
    var cx = 0, cy = 0, cz = 0;
    for (var i = 0; i < actors.length; i++) {
      cx += actors[i].pos[0];
      cy += actors[i].pos[1];
      cz += actors[i].pos[2];
    }
    cx /= actors.length; cy /= actors.length; cz /= actors.length;

    var maxR = 1.2;
    for (var j = 0; j < actors.length; j++) {
      var dx = actors[j].pos[0] - cx;
      var dy = actors[j].pos[1] - cy;
      var dz = actors[j].pos[2] - cz;
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.7;
      if (d > maxR) maxR = d;
    }

    var cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    var cpitch = Math.cos(pitch), spitch = Math.sin(pitch);
    var scale = Math.min(w, h) * 0.36 / maxR;

    function project(x, y, z) {
      var px = x - cx, py = y - cy, pz = z - cz;
      // Rotate Y (yaw) then X (pitch)
      var rx = px * cyaw - pz * syaw;
      var rz = px * syaw + pz * cyaw;
      var ry = py * cpitch - rz * spitch;
      var rz2 = py * spitch + rz * cpitch;
      var persp = 1 / (1 + rz2 / (maxR * 4.5));
      return {
        x: w * 0.5 + rx * scale * persp,
        y: h * 0.52 - ry * scale * persp,
        z: rz2,
        s: scale * persp
      };
    }

    // Subtle Zonai floor grid
    ctx.strokeStyle = 'rgba(100, 244, 212, 0.10)';
    ctx.lineWidth = 1;
    var gSpan = Math.ceil(maxR);
    var gY = cy - maxR * 0.32;
    for (var g = -2; g <= 2; g++) {
      var step = g * (gSpan * 0.45);
      var a1 = project(cx - gSpan, gY, cz + step);
      var a2 = project(cx + gSpan, gY, cz + step);
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();
      var b1 = project(cx + step, gY, cz - gSpan);
      var b2 = project(cx + step, gY, cz + gSpan);
      ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
    }

    // Project actors and sort back-to-front
    var items = actors.map(function (a, idx) {
      var p = project(a.pos[0], a.pos[1], a.pos[2]);
      return { a: a, p: p, idx: idx };
    });

    // Draw structural glue links (nearest neighbor spine)
    ctx.strokeStyle = 'rgba(100, 244, 212, 0.28)';
    ctx.lineWidth = 1.4;
    for (var u = 1; u < items.length; u++) {
      var best = 0, bestD = 1e9;
      for (var v = 0; v < u; v++) {
        var ddx = items[u].a.pos[0] - items[v].a.pos[0];
        var ddy = items[u].a.pos[1] - items[v].a.pos[1];
        var ddz = items[u].a.pos[2] - items[v].a.pos[2];
        var dd = ddx * ddx + ddy * ddy + ddz * ddz;
        if (dd < bestD) { bestD = dd; best = v; }
      }
      ctx.beginPath();
      ctx.moveTo(items[u].p.x, items[u].p.y);
      ctx.lineTo(items[best].p.x, items[best].p.y);
      ctx.stroke();
    }

    items.sort(function (a, b) { return b.p.z - a.p.z; });

    items.forEach(function (it) {
      var p = it.p;
      var col = it.a.color || '#64f4d4';
      var r = Math.max(7, Math.min(22, p.s * 0.42));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = col;
      ctx.fillStyle = col + '33';
      ctx.lineWidth = 1.6;

      var sh = it.a.shape;
      if (sh === 'fan') {
        ctx.beginPath(); ctx.arc(0, 0, r * 1.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.stroke();
        for (var b = 0; b < 4; b++) {
          var ang = b * Math.PI * 0.5 + yaw;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r * 0.42, Math.sin(ang) * r * 0.42);
          ctx.lineTo(Math.cos(ang) * r * 1.05, Math.sin(ang) * r * 1.05);
          ctx.stroke();
        }
      } else if (sh === 'stick') {
        ctx.beginPath();
        ctx.rect(-r * 0.65, -r * 0.35, r * 1.3, r * 0.7);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.35); ctx.lineTo(0, -r * 1.25);
        ctx.moveTo(-r * 0.5, -r * 1.25); ctx.lineTo(r * 0.5, -r * 1.25);
        ctx.stroke();
      } else if (sh === 'wheel_l' || sh === 'wheel_s') {
        var wr = sh === 'wheel_l' ? r * 1.25 : r * 0.85;
        ctx.beginPath(); ctx.arc(0, 0, wr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, wr * 0.45, 0, Math.PI * 2); ctx.stroke();
      } else if (sh === 'wing') {
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.3);
        ctx.lineTo(r * 1.8, r * 0.7);
        ctx.lineTo(0, r * 0.25);
        ctx.lineTo(-r * 1.8, r * 0.7);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (sh === 'balloon') {
        ctx.beginPath(); ctx.arc(0, -r * 0.45, r * 1.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.75); ctx.lineTo(r * 0.5, r * 0.75); ctx.stroke();
      } else if (sh === 'cannon' || sh === 'beam' || sh === 'rocket' || sh === 'emitter') {
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-r * 0.55, -r * 0.9, r * 1.1, r * 1.8, 4) : ctx.rect(-r * 0.55, -r * 0.9, r * 1.1, r * 1.8);
        ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -r * 0.55, r * 0.28, 0, Math.PI * 2); ctx.stroke();
      } else if (sh === 'head') {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.95);
        ctx.lineTo(r * 0.85, 0);
        ctx.lineTo(0, r * 0.95);
        ctx.lineTo(-r * 0.85, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.rect(-r * 0.8, -r * 0.55, r * 1.6, r * 1.1);
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    });

    ctx.restore();
  }

  function mountInteractiveCanvas(canvas, actors) {
    var yaw = 0.65, pitch = 0.42;
    drawBlueprint3D(canvas, actors, yaw, pitch);
    var dragging = false, lx = 0, ly = 0;

    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; lx = e.clientX; ly = e.clientY;
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      yaw += (e.clientX - lx) * 0.014;
      pitch = Math.max(-1.1, Math.min(1.2, pitch + (e.clientY - ly) * 0.012));
      lx = e.clientX; ly = e.clientY;
      drawBlueprint3D(canvas, actors, yaw, pitch);
    });
    var stop = function () { dragging = false; };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
  }

  // ==================== 3. 应用状态与本地无限仓库 ====================
  var state = {
    tab: 'catalog',
    category: '全部',
    search: '',
    saveMode: 'none',       // 'server' | 'manual' | 'none'
    saveInfo: null,
    saveBuf: null,
    parsedSave: null,
    vault: loadVault(),
    ioPreview: null
  };

  function loadVault() {
    try {
      var raw = localStorage.getItem(VAULT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function persistVault() {
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(state.vault));
    } catch (e) {
      showToast('本地仓库存储失败：可能已超出浏览器空间');
    }
    updateCounts();
  }

  function addToVault(entry) {
    var item = {
      id: 'v_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: entry.title || '自定义左纳乌构建',
      category: entry.category || '跑图代步',
      tip: entry.tip || '',
      rawB64: Cat.bytesToBase64(entry.raw6688),
      cameraPos: entry.cameraPos || { x: 0, y: 17.79, z: 46.61 },
      cameraAt: entry.cameraAt || { x: 0, y: 15.55, z: 40.73 },
      createdAt: new Date().toISOString()
    };
    state.vault.unshift(item);
    persistVault();
    renderVault();
    return item;
  }

  // ==================== 4. 存档连接与写回 ====================
  async function loadServerSave() {
    var badge = byId('bp-save-badge');
    var sum = byId('bp-save-summary');
    var pathEl = byId('bp-save-path');
    var mtimeEl = byId('bp-save-mtime');
    badge.className = 'badge';
    badge.textContent = '读取存档中…';

    try {
      var infoRes = await fetch('/api/save/info', { cache: 'no-store' });
      if (!infoRes.ok) throw new Error('HTTP ' + infoRes.status);
      var info = await infoRes.json();
      state.saveInfo = info;

      if (!info.found) {
        state.saveMode = 'none';
        state.saveBuf = null;
        state.parsedSave = null;
        badge.className = 'badge is-warn';
        badge.textContent = '未检测到存档';
        sum.textContent = '请先在启动器设置存档目录，或点击右侧「手动载入 .sav」';
        pathEl.textContent = info.directory ? ('当前目录：' + info.directory) : '支持 NS1 / NS2 通用 progress.sav';
        mtimeEl.textContent = '';
        updateCounts();
        renderSlots();
        return;
      }

      var fileRes = await fetch('/api/save/file', { cache: 'no-store' });
      if (!fileRes.ok) throw new Error('读取 progress.sav 失败 (HTTP ' + fileRes.status + ')');
      var buf = await fileRes.arrayBuffer();
      state.parsedSave = parseSaveAutoBuilder(buf);
      state.saveBuf = buf;
      state.saveMode = 'server';

      var activeCount = state.parsedSave.slots.filter(function (s) { return s.active; }).length;
      var favCount = state.parsedSave.slots.filter(function (s) { return s.isFavorite; }).length;
      badge.className = 'badge is-ok';
      badge.textContent = '已直连存档';
      sum.textContent = '收藏 ' + favCount + '/8 · 历史共 ' + activeCount + '/30 条蓝图';
      pathEl.textContent = info.path || 'progress.sav';
      mtimeEl.textContent = info.mtime ? ('更新于 ' + info.mtime) : '';
      byId('bp-download-sav').hidden = true;
      updateCounts();
      renderSlots();
    } catch (err) {
      state.saveMode = 'none';
      badge.className = 'badge is-warn';
      badge.textContent = '离线模式';
      sum.textContent = '未直连本地存档服务（仍可浏览构建库与手动载入 .sav）';
      pathEl.textContent = String(err && err.message || err);
      updateCounts();
      renderSlots();
    }
  }

  async function commitSaveToTarget(actionLabel) {
    if (!state.saveBuf) throw new Error('当前未加载存档');
    if (state.saveMode === 'server') {
      var b64 = Cat.bytesToBase64(new Uint8Array(state.saveBuf));
      var res = await fetch('/api/save/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: b64 })
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || data.error) {
        throw new Error(data.error || ('写入失败 HTTP ' + res.status));
      }
      state.parsedSave = parseSaveAutoBuilder(state.saveBuf);
      updateCounts();
      renderSlots();
      var bk = data.backup ? ('（已自动备份 ' + data.backup + '）') : '（已自动备份）';
      showToast(actionLabel + '成功 ' + bk);
    } else if (state.saveMode === 'manual') {
      state.parsedSave = parseSaveAutoBuilder(state.saveBuf);
      updateCounts();
      renderSlots();
      byId('bp-download-sav').hidden = false;
      showToast(actionLabel + '已写入内存，请点击上方「导出修改后 .sav」保存文件');
    }
  }

  // ==================== 5. 渲染各视图 ====================
  function byId(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    var t = byId('bp-toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(showToast._tm);
    showToast._tm = setTimeout(function () { t.hidden = true; }, 3400);
  }

  function updateCounts() {
    byId('count-catalog').textContent = String(Cat.CATALOG.length);
    byId('count-vault').textContent = String(state.vault.length);
    var activeSlots = state.parsedSave
      ? state.parsedSave.slots.filter(function (s) { return s.active; }).length
      : 0;
    byId('count-slots').textContent = String(activeSlots);
  }

  function createCardElement(cfg) {
    var card = document.createElement('article');
    card.className = 'bp-card' + (cfg.isFav ? ' is-fav' : '');

    var parsed = cfg.parsed || Cat.parseCaiBytes(cfg.raw6688);
    var partsHtml = (parsed.partSummary || []).map(function (p) {
      return '<span class="bp-part-chip">' + esc(p) + '</span>';
    }).join('');

    card.innerHTML =
      '<div class="bp-stage">' +
        '<canvas></canvas>' +
        '<div class="bp-stage-tags">' +
          '<span class="bp-tag-cat">' + esc(cfg.category || '左纳乌构建') + '</span>' +
          '<span class="bp-tag-cost">' + (parsed.zonaiteCost || 0) + ' 左纳尼乌姆 · ' + parsed.count + ' 件</span>' +
        '</div>' +
        '<span class="bp-stage-hint">拖拽旋转 3D 预览</span>' +
      '</div>' +
      '<div class="bp-card-body">' +
        '<div class="bp-card-head">' +
          '<h3>' + esc(cfg.title) + (cfg.badge ? '<span class="bp-badge-mini">' + esc(cfg.badge) + '</span>' : '') + '</h3>' +
          (cfg.subtitle ? '<p class="bp-card-sub">' + esc(cfg.subtitle) + '</p>' : '') +
        '</div>' +
        '<div class="bp-parts">' + partsHtml + '</div>' +
        (cfg.tip ? '<p class="bp-tip">' + esc(cfg.tip) + '</p>' : '') +
        '<div class="bp-card-actions"></div>' +
      '</div>';

    var canvas = card.querySelector('canvas');
    requestAnimationFrame(function () {
      mountInteractiveCanvas(canvas, parsed.actors);
    });

    var actionsEl = card.querySelector('.bp-card-actions');
    (cfg.actions || []).forEach(function (act) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bp-btn' + (act.primary ? ' bp-btn-primary' : '') + (act.danger ? ' bp-btn-danger' : '');
      btn.textContent = act.label;
      if (act.disabled) btn.disabled = true;
      btn.addEventListener('click', act.onClick);
      actionsEl.appendChild(btn);
    });

    return card;
  }

  function renderCategoryPills() {
    var box = byId('bp-cat-pills');
    box.innerHTML = '';
    Cat.CATEGORIES.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bp-pill' + (state.category === c ? ' active' : '');
      b.textContent = c;
      b.addEventListener('click', function () {
        state.category = c;
        renderCategoryPills();
        renderCatalog();
      });
      box.appendChild(b);
    });
  }

  function renderCatalog() {
    var grid = byId('bp-catalog-grid');
    grid.innerHTML = '';
    var q = state.search.trim().toLowerCase();
    var list = Cat.CATALOG.filter(function (item) {
      if (state.category !== '全部' && item.category !== state.category) return false;
      if (!q) return true;
      var hay = (item.title + ' ' + item.subtitle + ' ' + item.tip + ' ' + item.partSummary.join(' ')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (!list.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><strong>未找到匹配的精选蓝图</strong><p>试试清空关键词或切换分类。</p></div>';
      return;
    }

    list.forEach(function (item) {
      var card = createCardElement({
        title: item.title,
        subtitle: item.subtitle,
        category: item.category,
        badge: item.badge,
        tip: item.tip,
        raw6688: item.raw6688,
        parsed: item.parsed,
        actions: [
          state.live && state.live.liveReady
            ? {
                label: '立即导入游戏历史槽位',
                primary: true,
                onClick: function () { openLiveImportModal({ title: item.title, raw6688: item.raw6688, parsed: item.parsed }); }
              }
            : {
                label: '写入存档',
                primary: true,
                onClick: function () { openInjectModal(item); }
              },
          state.live && state.live.liveReady
            ? {
                label: '离线写存档',
                onClick: function () { openInjectModal(item); }
              }
            : null,
          {
            label: '存入无限仓库',
            onClick: function () {
              addToVault(item);
              showToast('已将「' + item.title + '」加入我的无限仓库');
            }
          },
          {
            label: '分享码',
            onClick: function () { openShareModal(item); }
          },
          {
            label: '下载 .cai',
            onClick: function () { downloadCaiFile(item.raw6688, item.id + '.cai'); }
          }
        ].filter(Boolean)
      });
      grid.appendChild(card);
    });
  }

  function renderVault() {
    var grid = byId('bp-vault-grid');
    var empty = byId('bp-vault-empty');
    grid.innerHTML = '';
    empty.hidden = state.vault.length > 0;

    state.vault.forEach(function (item) {
      var raw6688 = Cat.base64ToBytes(item.rawB64);
      var parsed = Cat.parseCaiBytes(raw6688);
      var payload = {
        title: item.title,
        category: item.category,
        tip: item.tip,
        raw6688: raw6688,
        parsed: parsed,
        cameraPos: item.cameraPos,
        cameraAt: item.cameraAt
      };
      var card = createCardElement({
        title: item.title,
        subtitle: '入库于 ' + String(item.createdAt || '').slice(0, 10),
        category: item.category,
        tip: item.tip,
        raw6688: raw6688,
        parsed: parsed,
        actions: [
          state.live && state.live.liveReady
            ? {
                label: '立即导入游戏历史槽位',
                primary: true,
                onClick: function () { openLiveImportModal({ title: payload.title, raw6688: payload.raw6688, parsed: payload.parsed }); }
              }
            : {
                label: '一键写入存档',
                primary: true,
                onClick: function () { openInjectModal(payload); }
              },
          state.live && state.live.liveReady
            ? {
                label: '离线写存档',
                onClick: function () { openInjectModal(payload); }
              }
            : null,
          {
            label: '分享码',
            onClick: function () { openShareModal(payload); }
          },
          {
            label: '下载 .cai',
            onClick: function () { downloadCaiFile(raw6688, sanitizeName(item.title) + '.cai'); }
          },
          {
            label: '删除',
            danger: true,
            onClick: function () {
              state.vault = state.vault.filter(function (v) { return v.id !== item.id; });
              persistVault();
              renderVault();
              showToast('已从无限仓库移除「' + item.title + '」');
            }
          }
        ].filter(Boolean)
      });
      grid.appendChild(card);
    });
  }

  function renderSlots() {
    var grid = byId('bp-slots-grid');
    var empty = byId('bp-slots-empty');
    grid.innerHTML = '';

    if (!state.parsedSave) {
      empty.hidden = false;
      byId('bp-fav-count').textContent = '收藏 0 / 8';
      byId('bp-hist-count').textContent = '总记录 0 / 30';
      return;
    }

    var active = state.parsedSave.slots.filter(function (s) { return s.active; });
    active.sort(function (a, b) {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return a.logical - b.logical;
    });

    var favCount = active.filter(function (s) { return s.isFavorite; }).length;
    byId('bp-fav-count').textContent = '收藏 ' + favCount + ' / 8';
    byId('bp-hist-count').textContent = '总记录 ' + active.length + ' / 30';

    if (!active.length) {
      empty.hidden = false;
      empty.querySelector('strong').textContent = '当前存档还没有蓝图重现记录';
      empty.querySelector('p').textContent = '你可以直接去「精选构建库」把马克 2 型空中摩托等经典蓝图一键写入存档。';
      return;
    }

    empty.hidden = true;
    active.forEach(function (slot) {
      var title = (slot.isFavorite ? '★ 收藏槽' : '历史记录') + ' #' + (slot.physical + 1);
      var card = createCardElement({
        title: title,
        subtitle: '逻辑顺序 #' + (slot.logical + 1) + ' · 物理槽位 ' + (slot.physical + 1),
        category: slot.isFavorite ? '游戏收藏' : '历史蓝图',
        badge: slot.isFavorite ? '已收藏' : '',
        isFav: slot.isFavorite,
        raw6688: slot.raw6688,
        parsed: slot.parsed,
        actions: [
          {
            label: '导出入库',
            primary: true,
            onClick: function () { openSaveToVaultModal(slot); }
          },
          {
            label: slot.isFavorite ? '取消收藏' : '设为收藏',
            onClick: async function () {
              if (!slot.isFavorite && favCount >= 8) {
                showToast('游戏内最多仅支持 8 个收藏蓝图，请先取消一个或导出入库');
                return;
              }
              try {
                toggleFavInSave(state.saveBuf, state.parsedSave, slot.physical, !slot.isFavorite);
                await commitSaveToTarget(slot.isFavorite ? '取消收藏' : '设为收藏');
              } catch (e) { showToast(e.message || String(e)); }
            }
          },
          {
            label: '分享码',
            onClick: function () {
              openShareModal({ title: title, category: '存档导出', tip: '', raw6688: slot.raw6688 });
            }
          },
          {
            label: '下载 .cai',
            onClick: function () { downloadCaiFile(slot.raw6688, 'slot_' + (slot.physical + 1) + '.cai'); }
          },
          {
            label: '清空槽位',
            danger: true,
            onClick: async function () {
              try {
                clearSlotInSave(state.saveBuf, state.parsedSave, slot.physical);
                await commitSaveToTarget('清空槽位 #' + (slot.physical + 1));
              } catch (e) { showToast(e.message || String(e)); }
            }
          }
        ]
      });
      grid.appendChild(card);
    });
  }

  // ==================== 6. 弹窗：写入存档槽位 / 导出入库 / 分享码 ====================
  function openModal(title, bodyHtml, buttons) {
    byId('bp-modal-title').textContent = title;
    var body = byId('bp-modal-body');
    body.innerHTML = bodyHtml;
    var foot = byId('bp-modal-foot');
    foot.innerHTML = '';
    (buttons || []).forEach(function (b) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = b.primary ? 'primary btn-compact' : 'secondary btn-compact';
      btn.textContent = b.label;
      btn.addEventListener('click', b.onClick);
      foot.appendChild(btn);
    });
    byId('bp-modal-mask').hidden = false;
  }

  function closeModal() {
    byId('bp-modal-mask').hidden = true;
  }

  function openInjectModal(item) {
    if (!state.parsedSave || !state.saveBuf) {
      showToast('尚未加载存档：请先确认启动器已定位 progress.sav，或手动载入 .sav');
      return;
    }

    var slots = state.parsedSave.slots;
    // Recommend first free slot, or last non-fav slot, or slot 0
    var chosen = slots.findIndex(function (s) { return !s.active; });
    if (chosen === -1) chosen = slots.findIndex(function (s) { return !s.isFavorite; });
    if (chosen === -1) chosen = 0;

    var favCount = slots.filter(function (s) { return s.isFavorite; }).length;
    var wantFav = favCount < 8;

    var gridHtml = '<div class="bp-slot-grid" id="bp-slot-picker">' +
      slots.map(function (s) {
        var tag = !s.active ? '空槽位（推荐）' : (s.isFavorite ? '★ 已收藏 · ' + s.parsed.count + ' 件' : '历史记录 · ' + s.parsed.count + ' 件');
        var sub = s.active ? s.parsed.partSummary.slice(0, 3).join(' / ') : '可直接写入，无覆盖风险';
        return '<button type="button" class="bp-slot-pick' + (s.physical === chosen ? ' selected' : '') + '" data-slot="' + s.physical + '">' +
          '<strong>槽位 #' + (s.physical + 1) + ' · ' + esc(tag) + '</strong>' +
          '<small>' + esc(sub) + '</small>' +
        '</button>';
      }).join('') +
    '</div>' +
    '<label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#fff6db;cursor:pointer;">' +
      '<input type="checkbox" id="bp-inject-fav"' + (wantFav ? ' checked' : '') + '>' +
      '写入后直接标记为游戏内「收藏蓝图」（当前已收藏 ' + favCount + '/8）' +
    '</label>' +
    '<p class="inline-note">写入前请确认游戏已退出；写入本机存档时服务端会自动创建时间戳备份。</p>';

    openModal('写入「' + item.title + '」到存档', gridHtml, [
      { label: '取消', onClick: closeModal },
      {
        label: '确认写入存档',
        primary: true,
        onClick: async function () {
          var markFav = !!byId('bp-inject-fav').checked;
          var targetWasFav = slots[chosen].isFavorite;
          if (markFav && !targetWasFav && favCount >= 8) {
            showToast('收藏槽已满 8/8：请取消勾选「设为收藏」，或选择替换已有收藏槽');
            return;
          }
          try {
            writeSlotToSave(state.saveBuf, state.parsedSave, chosen, item.raw6688, {
              isFavorite: markFav,
              cameraPos: item.cameraPos,
              cameraAt: item.cameraAt
            });
            closeModal();
            await commitSaveToTarget('写入槽位 #' + (chosen + 1));
          } catch (e) {
            showToast(e.message || String(e));
          }
        }
      }
    ]);

    var picker = byId('bp-slot-picker');
    picker.addEventListener('click', function (e) {
      var btn = e.target.closest('.bp-slot-pick');
      if (!btn) return;
      chosen = parseInt(btn.getAttribute('data-slot'), 10);
      picker.querySelectorAll('.bp-slot-pick').forEach(function (el) {
        el.classList.toggle('selected', el === btn);
      });
    });
  }

  function openSaveToVaultModal(slot) {
    var defaultName = (slot.parsed.partSummary[0] || '左纳乌造物') + '构建';
    var catOpts = Cat.CATEGORIES.filter(function (c) { return c !== '全部'; })
      .map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');

    var html =
      '<div class="bp-field"><label>蓝图名称</label><input class="bp-input" id="v-name" value="' + esc(defaultName) + '"></div>' +
      '<div class="bp-field"><label>分类</label><select class="select-input" id="v-cat">' + catOpts + '</select></div>' +
      '<div class="bp-field"><label>操控要点 / 备注</label><textarea class="bp-textarea" id="v-tip" style="min-height:74px;" placeholder="记录组装技巧、耗电或适用场景…"></textarea></div>';

    openModal('导出存档槽位 #' + (slot.physical + 1) + ' 到无限仓库', html, [
      { label: '取消', onClick: closeModal },
      {
        label: '保存到无限仓库',
        primary: true,
        onClick: function () {
          var title = byId('v-name').value.trim() || defaultName;
          var category = byId('v-cat').value;
          var tip = byId('v-tip').value.trim();
          addToVault({
            title: title,
            category: category,
            tip: tip,
            raw6688: slot.raw6688,
            cameraPos: slot.cameraPos,
            cameraAt: slot.cameraAt
          });
          closeModal();
          showToast('已导出「' + title + '」到我的无限仓库');
        }
      }
    ]);
  }

  function openShareModal(item) {
    var code = '';
    try {
      code = Cat.encodeShareCode(item.raw6688, item);
    } catch (e) {
      showToast('生成分享码失败：' + (e.message || e));
      return;
    }

    var html =
      '<p class="description" style="margin-bottom:10px;">复制下方紧凑分享码发给好友，对方在「导入与分享」粘贴即可 1:1 还原 3D 预览与 .cai 蓝图并写入存档。</p>' +
      '<textarea class="bp-textarea" id="bp-share-out" readonly>' + esc(code) + '</textarea>' +
      '<p class="inline-note">分享码长度：' + code.length + ' 字符 · 兼容 NS1 / NS2 双端存档</p>';

    openModal('分享蓝图 · ' + item.title, html, [
      {
        label: '下载 .cai 文件',
        onClick: function () { downloadCaiFile(item.raw6688, sanitizeName(item.title) + '.cai'); }
      },
      {
        label: '复制分享码',
        primary: true,
        onClick: function () {
          var ta = byId('bp-share-out');
          ta.select();
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(function () { showToast('已复制 TOTK-BP1 分享码'); });
          } else {
            document.execCommand('copy');
            showToast('已复制 TOTK-BP1 分享码');
          }
        }
      }
    ]);
  }

  // ==================== 7. 文件下载与拖拽导入 ====================
  function sanitizeName(name) {
    return String(name || 'blueprint').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) || 'blueprint';
  }

  function downloadBlob(bytes, filename, mime) {
    var blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function downloadCaiFile(raw6688, filename) {
    downloadBlob(raw6688, filename, 'application/octet-stream');
    showToast('已导出 ' + filename);
  }

  function showIoPreview(item) {
    state.ioPreview = item;
    var wrap = byId('bp-io-preview');
    var grid = byId('bp-io-preview-grid');
    wrap.hidden = false;
    grid.innerHTML = '';
    grid.appendChild(createCardElement({
      title: item.title,
      subtitle: '已通过 CmbAct 校验 · 6688B 标准蓝图',
      category: item.category || '社区导入',
      tip: item.tip || '',
      raw6688: item.raw6688,
      parsed: item.parsed,
      actions: [
        {
          label: '写入存档',
          primary: true,
          onClick: function () { openInjectModal(item); }
        },
        {
          label: '存入无限仓库',
          onClick: function () {
            addToVault(item);
            showToast('已存入无限仓库');
          }
        },
        {
          label: '下载 .cai',
          onClick: function () { downloadCaiFile(item.raw6688, sanitizeName(item.title) + '.cai'); }
        }
      ]
    }));
  }

  function handleCaiFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var bytes = new Uint8Array(reader.result);
      var parsed = Cat.parseCaiBytes(bytes);
      if (!parsed.valid) {
        showToast('蓝图解析失败：' + parsed.error);
        return;
      }
      var title = file.name.replace(/\.(cai|bin)$/i, '') || '导入蓝图';
      showIoPreview({
        title: title,
        category: '社区导入',
        tip: '从本地文件 ' + file.name + ' 导入（原始大小 ' + bytes.length + ' 字节）',
        raw6688: parsed.raw6688,
        parsed: parsed,
        cameraPos: parsed.cameraPos,
        cameraAt: parsed.cameraAt
      });
      showToast('已解析 .cai 蓝图：共 ' + parsed.count + ' 个部件');
    };
    reader.readAsArrayBuffer(file);
  }

  // ==================== 7.5 实时蓝图分享（在线热导入 + 离线回退） ====================
  function ensureLiveState() {
    if (!state.live) {
      state.live = {
        loaded: false,
        gameRunning: false,
        bridgeOnline: false,
        liveReady: false,
        importing: false,
        said: '',
        history: [],
        free: 0,
        folder: '',
        community: [],
        communityNext: null,
        communityLoaded: false,
        communityError: '',
        localFiles: [],
        subtab: 'community'
      };
    }
    return state.live;
  }

  function bytesToBase64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return global.btoa(bin);
  }

  function loadLiveStatus(forceRefresh) {
    var lv = ensureLiveState();
    var url = '/api/blueprints/live/status' + (forceRefresh ? '?refresh=1' : '');
    return fetch(url)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var prevReady = lv.liveReady;
        lv.loaded = true;
        lv.gameRunning = !!d.game_running;
        lv.bridgeOnline = !!d.bridge_online;
        lv.liveReady = !!d.live_ready;
        lv.importing = !!d.importing;
        lv.said = d.said || '';
        lv.history = Array.isArray(d.history) ? d.history : [];
        lv.free = typeof d.free === 'number' ? d.free : 0;
        lv.folder = d.folder || '';
        renderLiveStrip();
        if (prevReady !== lv.liveReady) {
          renderCatalog();
          renderVault();
          renderLiveCommunity();
          renderLiveLocal();
        }
      })
      .catch(function () {
        lv.loaded = true;
        lv.liveReady = false;
        renderLiveStrip();
      });
  }

  function loadCommunityBlueprints(append) {
    var lv = ensureLiveState();
    var url = '/api/blueprints/live/community';
    if (append && lv.communityNext) url += '?before=' + encodeURIComponent(lv.communityNext);
    return fetch(url)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        lv.communityLoaded = true;
        if (d && d.ok && Array.isArray(d.blueprints)) {
          lv.community = append ? lv.community.concat(d.blueprints) : d.blueprints;
          lv.communityNext = d.next || null;
          lv.communityError = '';
        } else {
          lv.communityError = (d && d.error) || '社区蓝图列表读取失败';
        }
        renderLiveCommunity();
      })
      .catch(function (err) {
        lv.communityLoaded = true;
        lv.communityError = (err && err.message) || '网络连接失败';
        renderLiveCommunity();
      });
  }

  function loadLocalBlueprints() {
    var lv = ensureLiveState();
    return fetch('/api/blueprints/live/local')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        lv.folder = (d && d.folder) || lv.folder;
        lv.localFiles = (d && Array.isArray(d.files)) ? d.files : [];
        var cEl = byId('count-local-cai');
        if (cEl) cEl.textContent = String(lv.localFiles.length);
        renderLiveLocal();
      })
      .catch(function () {
        lv.localFiles = [];
        renderLiveLocal();
      });
  }

  function renderLiveStrip() {
    var lv = ensureLiveState();
    var strip = byId('bp-live-strip');
    var badge = byId('bp-live-badge');
    var summary = byId('bp-live-summary');
    var note = byId('bp-live-note');
    var countEl = byId('count-live');
    if (!strip || !badge) return;

    if (lv.liveReady) {
      strip.classList.remove('is-offline');
      badge.className = 'badge is-ok';
      badge.textContent = '在线热导入就绪';
      summary.textContent = '游戏已读档 · 历史 ' + lv.history.length + ' 条 · 空位 ' + lv.free + ' 个';
      note.textContent = lv.said ? ('最近状态：' + lv.said) : '点击任意蓝图即可选择究极建造历史槽位，一键热导入游戏内存，无需重启。';
      if (countEl) countEl.textContent = '热导入';
    } else if (lv.gameRunning) {
      strip.classList.add('is-offline');
      badge.className = 'badge';
      badge.textContent = '等待读档';
      summary.textContent = '游戏运行中，请先进入海拉鲁世界读档';
      note.textContent = '读档后点击「刷新状态」即可启用实时热导入；社区蓝图可先浏览。';
      if (countEl) countEl.textContent = '待读档';
    } else {
      strip.classList.add('is-offline');
      badge.className = 'badge';
      badge.textContent = '离线模式';
      summary.textContent = '游戏未运行 · 可浏览社区分享或离线写入 progress.sav';
      note.textContent = '启动游戏并读档后自动解锁一键热导入；离线时点击导入将自动回退到存档写入。';
      if (countEl) countEl.textContent = '离线';
    }
  }

  function renderLiveCommunity() {
    var lv = ensureLiveState();
    var grid = byId('bp-live-community-grid');
    var empty = byId('bp-live-community-empty');
    var errEl = byId('bp-live-community-err');
    var moreBtn = byId('bp-live-more');
    if (!grid) return;

    grid.innerHTML = '';
    if (!lv.communityLoaded) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><strong>正在拉取社区分享蓝图…</strong><p>与游戏内「网站分享」同步列表与预览图。</p></div>';
      if (empty) empty.hidden = true;
      if (moreBtn) moreBtn.hidden = true;
      return;
    }

    if (!lv.community.length) {
      if (empty) empty.hidden = false;
      if (errEl) errEl.textContent = lv.communityError || '当前社区暂无分享蓝图。';
      if (moreBtn) moreBtn.hidden = true;
      return;
    }

    if (empty) empty.hidden = true;
    if (moreBtn) moreBtn.hidden = !lv.communityNext;

    lv.community.forEach(function (item) {
      var card = document.createElement('article');
      card.className = 'bp-card';

      var stage = document.createElement('div');
      stage.className = 'bp-stage';
      if (item.picture !== false && item.thumb_url) {
        var img = document.createElement('img');
        img.className = 'bp-thumb-img';
        img.loading = 'lazy';
        img.alt = item.name || ('蓝图 #' + item.id);
        img.src = item.thumb_url;
        stage.appendChild(img);
      } else {
        stage.innerHTML = '<div style="display:grid;place-items:center;height:100%;color:rgba(247,232,184,0.55);font-size:12.5px;">社区蓝图（无预览图）</div>';
      }

      var tags = document.createElement('div');
      tags.className = 'bp-stage-tags';
      var partsText = (typeof item.parts === 'number') ? (item.parts + ' 个零件') : '社区分享';
      var sizeText = (typeof item.size_m === 'number') ? (item.size_m.toFixed(1) + ' m') : '';
      tags.innerHTML = '<span class="bp-tag-cat">' + escapeHtml(partsText) + '</span>' +
        (sizeText ? '<span class="bp-tag-cost">' + escapeHtml(sizeText) + '</span>' : '');
      stage.appendChild(tags);
      card.appendChild(stage);

      var body = document.createElement('div');
      body.className = 'bp-card-body';
      var title = item.name || ('社区蓝图 #' + item.id);
      body.innerHTML =
        '<div class="bp-card-head"><h3>' + escapeHtml(title) +
        (item.me ? ' <span class="bp-badge-mini">我分享的</span>' : '') +
        '</h3><p class="bp-card-sub">分享编号 #' + escapeHtml(String(item.id)) +
        (sizeText ? (' · 尺寸 ' + escapeHtml(sizeText)) : '') + '</p></div>';

      var actions = document.createElement('div');
      actions.className = 'bp-card-actions';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bp-btn bp-btn-primary';
      btn.textContent = lv.liveReady ? '立即导入游戏历史槽位' : '下载并写入离线存档';
      btn.addEventListener('click', function () {
        openLiveImportModal({ shareId: String(item.id), title: title });
      });
      actions.appendChild(btn);
      body.appendChild(actions);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  function renderLiveLocal() {
    var lv = ensureLiveState();
    var grid = byId('bp-live-local-grid');
    var empty = byId('bp-live-local-empty');
    var folderEl = byId('bp-live-local-folder');
    if (!grid) return;

    grid.innerHTML = '';
    if (folderEl && lv.folder) {
      folderEl.textContent = '目录：' + lv.folder + '（放入 .cai 文件后点击刷新状态）';
    }
    if (!lv.localFiles.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    lv.localFiles.forEach(function (f) {
      var card = document.createElement('article');
      card.className = 'bp-card';
      var body = document.createElement('div');
      body.className = 'bp-card-body';
      var dateStr = f.modified ? new Date(f.modified * 1000).toLocaleString() : '';
      body.innerHTML =
        '<div class="bp-card-head"><h3>' + escapeHtml(f.name) +
        (f.valid ? ' <span class="bp-badge-mini">6688B</span>' : ' <span class="bp-badge-mini">尺寸异常</span>') +
        '</h3><p class="bp-card-sub">' + escapeHtml(dateStr) + '</p></div>';

      var actions = document.createElement('div');
      actions.className = 'bp-card-actions';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bp-btn bp-btn-primary';
      btn.disabled = !f.valid;
      btn.textContent = lv.liveReady ? '立即导入游戏历史槽位' : '仅游戏运行时可热导入';
      btn.addEventListener('click', function () {
        openLiveImportModal({ filePath: f.path, title: f.name });
      });
      actions.appendChild(btn);
      body.appendChild(actions);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  function openLiveImportModal(opts) {
    var lv = ensureLiveState();
    if (!lv.liveReady) {
      if (opts.raw6688) {
        openInjectModal({ title: opts.title || '蓝图', raw6688: opts.raw6688, parsed: opts.parsed });
        return;
      }
      if (opts.shareId) {
        showToast('游戏未运行，正在下载社区蓝图以写入离线存档…');
        fetch('/api/blueprints/live/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ share_id: opts.shareId, replace: -1 })
        })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.cai_base64) {
              var raw = Cat.base64ToBytes(d.cai_base64);
              var parsed = Cat.parseCaiBytes(raw);
              openInjectModal({ title: opts.title || ('社区蓝图 #' + opts.shareId), raw6688: raw, parsed: parsed });
            } else {
              showToast((d && (d.error || d.message)) || '无法下载该社区蓝图');
            }
          })
          .catch(function (err) { showToast('下载失败：' + (err.message || err)); });
        return;
      }
      showToast('游戏尚未读档，请先进入海拉鲁世界后再热导入');
      return;
    }

    var selectedReplace = -1;
    var body = document.createElement('div');
    body.innerHTML =
      '<p style="margin:0 0 10px;font-size:13px;color:var(--text-soft);">选择将「<strong style="color:#fff6db;">' +
      escapeHtml(opts.title || '蓝图') + '</strong>」实时热导入到游戏内究极建造历史的哪个位置（立即生效，无需重启）：</p>';

    var grid = document.createElement('div');
    grid.className = 'bp-slot-grid';

    function makeSlotBtn(replaceIdx, title, sub) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'bp-slot-pick' + (selectedReplace === replaceIdx ? ' selected' : '');
      b.innerHTML = '<strong>' + escapeHtml(title) + '</strong><small>' + escapeHtml(sub) + '</small>';
      b.addEventListener('click', function () {
        selectedReplace = replaceIdx;
        grid.querySelectorAll('.bp-slot-pick').forEach(function (el) { el.classList.remove('selected'); });
        b.classList.add('selected');
      });
      return b;
    }

    grid.appendChild(makeSlotBtn(-1, '排第一（推荐）', lv.free > 0 ? ('使用空位 · 剩余 ' + lv.free + ' 格') : '替换最旧的非收藏记录'));
    (lv.history || []).forEach(function (h, i) {
      var idx = typeof h.index === 'number' ? h.index : i;
      var parts = typeof h.parts === 'number' ? (h.parts + ' 个零件') : '已占用';
      var favTag = h.favorite ? ' · 已收藏' : '';
      grid.appendChild(makeSlotBtn(idx, '历史第 ' + (i + 1) + ' 条（槽 #' + idx + '）', parts + favTag));
    });
    body.appendChild(grid);

    var confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'bp-btn bp-btn-primary';
    confirmBtn.textContent = '立即导入游戏';
    confirmBtn.addEventListener('click', function () {
      confirmBtn.disabled = true;
      confirmBtn.textContent = '正在热导入…';
      var payload = { replace: selectedReplace };
      if (opts.shareId) payload.share_id = opts.shareId;
      else if (opts.filePath) payload.file = opts.filePath;
      else if (opts.raw6688) {
        payload.cai_base64 = bytesToBase64(opts.raw6688);
        payload.name = opts.title || 'blueprint';
      }
      fetch('/api/blueprints/live/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          closeModal();
          if (d && d.ok) {
            showToast(d.message || '导入成功，请在游戏内究极建造历史查看！');
            loadLiveStatus(true);
            loadLocalBlueprints();
          } else if (d && d.offline && d.cai_base64) {
            var raw = Cat.base64ToBytes(d.cai_base64);
            openInjectModal({ title: opts.title || '蓝图', raw6688: raw, parsed: Cat.parseCaiBytes(raw) });
          } else {
            showToast((d && (d.message || d.error)) || '热导入失败');
          }
        })
        .catch(function (err) {
          confirmBtn.disabled = false;
          confirmBtn.textContent = '立即导入游戏';
          showToast('热导入请求失败：' + (err.message || err));
        });
    });

    var cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'bp-btn';
    cancelBtn.textContent = '取消';
    cancelBtn.addEventListener('click', closeModal);

    openModal('实时热导入到游戏', body, [cancelBtn, confirmBtn]);
  }

  // ==================== 8. 初始化事件绑定 ====================
  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.bp-tab').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    ['live', 'catalog', 'vault', 'slots', 'io'].forEach(function (id) {
      var el = byId('tab-' + id);
      if (el) el.hidden = id !== tab;
    });
    if (tab === 'live') {
      loadLiveStatus(false);
      if (!ensureLiveState().communityLoaded) loadCommunityBlueprints(false);
      loadLocalBlueprints();
    }
    if (tab === 'vault') renderVault();
    if (tab === 'slots') renderSlots();
  }

  function init() {
    if (!global.document || !byId('bp-catalog-grid')) return;

    document.querySelectorAll('.bp-tab').forEach(function (btn) {
      btn.addEventListener('click', function () { switchTab(btn.getAttribute('data-tab')); });
    });

    byId('bp-cat-search').addEventListener('input', function (e) {
      state.search = e.target.value || '';
      renderCatalog();
    });

    byId('bp-refresh-save').addEventListener('click', loadServerSave);

    byId('bp-manual-sav').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var buf = reader.result;
          state.parsedSave = parseSaveAutoBuilder(buf);
          state.saveBuf = buf;
          state.saveMode = 'manual';
          var activeCount = state.parsedSave.slots.filter(function (s) { return s.active; }).length;
          var favCount = state.parsedSave.slots.filter(function (s) { return s.isFavorite; }).length;
          byId('bp-save-badge').className = 'badge is-ok';
          byId('bp-save-badge').textContent = '手动载入 .sav';
          byId('bp-save-summary').textContent = '收藏 ' + favCount + '/8 · 历史共 ' + activeCount + '/30 条蓝图';
          byId('bp-save-path').textContent = '本地文件：' + f.name + '（修改后点击右侧「导出修改后 .sav」）';
          byId('bp-download-sav').hidden = false;
          updateCounts();
          renderSlots();
          showToast('已载入 ' + f.name);
        } catch (err) {
          showToast('载入存档失败：' + (err.message || err));
        }
      };
      reader.readAsArrayBuffer(f);
      e.target.value = '';
    });

    byId('bp-download-sav').addEventListener('click', function () {
      if (!state.saveBuf) return;
      downloadBlob(new Uint8Array(state.saveBuf), 'progress.sav', 'application/octet-stream');
      showToast('已导出修改后的 progress.sav');
    });

    // Vault backup / restore
    byId('bp-vault-export').addEventListener('click', function () {
      var json = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), items: state.vault }, null, 2);
      downloadBlob(new TextEncoder().encode(json), 'totk-blueprint-vault.json', 'application/json');
      showToast('已导出本地仓库备份');
    });

    byId('bp-vault-import').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(reader.result);
          var items = Array.isArray(data) ? data : (data && data.items);
          if (!Array.isArray(items)) throw new Error('无效的仓库备份格式');
          var added = 0;
          items.forEach(function (it) {
            if (it && it.rawB64) {
              state.vault.push(it);
              added++;
            }
          });
          persistVault();
          renderVault();
          showToast('已导入 ' + added + ' 条仓库蓝图');
        } catch (err) {
          showToast('恢复仓库失败：' + (err.message || err));
        }
      };
      reader.readAsText(f);
      e.target.value = '';
    });

    // Dropzone & .cai file input
    var dz = byId('bp-dropzone');
    ['dragenter', 'dragover'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('is-dragover'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('is-dragover'); });
    });
    dz.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleCaiFile(f);
    });
    byId('bp-cai-file').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) handleCaiFile(f);
      e.target.value = '';
    });

    // Share code parse
    byId('bp-code-parse').addEventListener('click', function () {
      try {
        var res = Cat.decodeShareCode(byId('bp-code-input').value);
        showIoPreview(res);
        showToast('已解析分享码：' + res.title);
      } catch (err) {
        showToast('解析失败：' + (err.message || err));
      }
    });
    byId('bp-code-clear').addEventListener('click', function () {
      byId('bp-code-input').value = '';
    });

    // Modal close
    byId('bp-modal-close').addEventListener('click', closeModal);
    byId('bp-modal-mask').addEventListener('click', function (e) {
      if (e.target === byId('bp-modal-mask')) closeModal();
    });

    // Live blueprint sharing controls
    if (byId('bp-live-refresh')) {
      byId('bp-live-refresh').addEventListener('click', function () {
        loadLiveStatus(true);
        loadCommunityBlueprints(false);
        loadLocalBlueprints();
        showToast('正在刷新游戏实时状态与社区蓝图…');
      });
    }
    if (byId('bp-live-sub-community')) {
      byId('bp-live-sub-community').addEventListener('click', function () {
        ensureLiveState().subtab = 'community';
        byId('bp-live-sub-community').classList.add('active');
        byId('bp-live-sub-local').classList.remove('active');
        byId('bp-live-community-pane').hidden = false;
        byId('bp-live-local-pane').hidden = true;
      });
    }
    if (byId('bp-live-sub-local')) {
      byId('bp-live-sub-local').addEventListener('click', function () {
        ensureLiveState().subtab = 'local';
        byId('bp-live-sub-local').classList.add('active');
        byId('bp-live-sub-community').classList.remove('active');
        byId('bp-live-local-pane').hidden = false;
        byId('bp-live-community-pane').hidden = true;
        loadLocalBlueprints();
      });
    }
    if (byId('bp-live-more')) {
      byId('bp-live-more').addEventListener('click', function () {
        loadCommunityBlueprints(true);
      });
    }
    if (byId('bp-live-pick-cai')) {
      byId('bp-live-pick-cai').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          var bytes = new Uint8Array(reader.result);
          var parsed = Cat.parseCaiBytes(bytes);
          if (!parsed.valid) {
            showToast('蓝图解析失败：' + parsed.error);
            return;
          }
          var title = f.name.replace(/\.(cai|bin)$/i, '') || '本地蓝图';
          openLiveImportModal({ title: title, raw6688: parsed.raw6688, parsed: parsed });
        };
        reader.readAsArrayBuffer(f);
        e.target.value = '';
      });
    }

    renderCategoryPills();
    renderCatalog();
    renderVault();
    updateCounts();
    loadServerSave();
    loadLiveStatus(false);
    loadCommunityBlueprints(false);
    loadLocalBlueprints();
  }

  // Export engine for automated jsc verification
  global.TotkBlueprintsEngine = {
    locateAutoBuilderOffsets: locateAutoBuilderOffsets,
    parseSaveAutoBuilder: parseSaveAutoBuilder,
    writeSlotToSave: writeSlotToSave,
    clearSlotInSave: clearSlotInSave,
    toggleFavInSave: toggleFavInSave
  };

  if (global.document) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(window);
