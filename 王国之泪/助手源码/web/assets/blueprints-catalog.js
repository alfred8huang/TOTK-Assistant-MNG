/* 左纳乌构建中心 · 精选离线蓝图库与 .cai (CmbAct) 二进制编解码器 */
(function (global) {
  'use strict';

  var CAI_SIZE = 6688;
  var ACTOR_OFFSET = 12;
  var ACTOR_STRIDE = 280;
  var MAX_ACTORS = 22;

  var ZONAI_PARTS = {
    SpObj_ControlStick_A_01:        { zh: '操纵杆',   color: '#f0cf7a', shape: 'stick' },
    SpObj_WindGenerator_A_01:       { zh: '风扇机',   color: '#64f4d4', shape: 'fan' },
    SpObj_GlideBird_A_01:           { zh: '翼',       color: '#7dd3fc', shape: 'wing' },
    SpObj_Rocket_A_01:              { zh: '火箭',     color: '#fb923c', shape: 'rocket' },
    SpObj_BalloonEnvelope_A_01:     { zh: '热气球',   color: '#f472b6', shape: 'balloon' },
    SpObj_FastWheel_A_01:           { zh: '小轮胎',   color: '#a78bfa', shape: 'wheel_s' },
    SpObj_Tire_A_01:                { zh: '大轮胎',   color: '#818cf8', shape: 'wheel_l' },
    SpObj_Cart_A_01:                { zh: '台车',     color: '#94a3b8', shape: 'cart' },
    SpObj_SlipBoard_A_01:           { zh: '滑橇',     color: '#cbd5e1', shape: 'sled' },
    SpObj_Chaser_A_01:              { zh: '跟踪台车', color: '#34d399', shape: 'cart' },
    SpObj_TiltingDoll_A_01:         { zh: '不倒翁',   color: '#fbbf24', shape: 'doll' },
    SpObj_GolemHead_A_01:           { zh: '魔像头',   color: '#2dd4bf', shape: 'head' },
    SpObj_Beamos_A_01:              { zh: '光线头',   color: '#38bdf8', shape: 'beam' },
    SpObj_Cannon_A_01:              { zh: '大炮',     color: '#f87171', shape: 'cannon' },
    SpObj_FlameThrower_A_01:        { zh: '火龙头',   color: '#fb7185', shape: 'emitter' },
    SpObj_FrostThrower_A_01:        { zh: '冰龙头',   color: '#67e8f9', shape: 'emitter' },
    SpObj_ElectricBoxGenerator_A_01:{ zh: '雷龙头',   color: '#fde047', shape: 'emitter' },
    SpObj_FlashLight_A_01:          { zh: '探照灯',   color: '#fef08a', shape: 'light' },
    SpObj_Pile_A_01:                { zh: '桩',       color: '#d6d3d1', shape: 'stake' },
    SpObj_Spring_A_01:              { zh: '弹簧',     color: '#c084fc', shape: 'spring' },
    SpObj_EnergyBank_A_01:          { zh: '备用电池', color: '#4ade80', shape: 'box' },
    SpObj_EnergyBank_A_02:          { zh: '大容量电池', color: '#22c55e', shape: 'box' },
    SpObj_LiftGeneratorWing_A_01:   { zh: '浮游石',   color: '#5eead4', shape: 'slab' },
    SpObj_LightMirror_A_01:         { zh: '镜子',     color: '#e2e8f0', shape: 'slab' },
    SpObj_WaterPump_A_01:           { zh: '放水栓',   color: '#60a5fa', shape: 'emitter' },
    SpObj_CookSet_A_01:             { zh: '便携锅',   color: '#fdba74', shape: 'box' },
    SpObj_TimerBomb_A_01:           { zh: '定时炸弹', color: '#ef4444', shape: 'box' },
    SpObj_SwitchWheel_A_01:         { zh: '车轮',     color: '#a3a3a3', shape: 'wheel_s' },
    Obj_Board_Wood_A_01:            { zh: '木板',     color: '#b45309', shape: 'slab' },
    AsbObj_WoodRectangle_A_M_01:    { zh: '长方木板', color: '#b45309', shape: 'slab' },
    AsbObj_MetalRectangle_A_M_01:   { zh: '金属板',   color: '#64748b', shape: 'slab' }
  };

  function getPartInfo(name) {
    if (ZONAI_PARTS[name]) return ZONAI_PARTS[name];
    var clean = String(name || '未知部件').replace(/^SpObj_|^AsbObj_|^Obj_/, '').replace(/_A_\d+$/, '');
    return { zh: clean || '未知部件', color: '#94a3b8', shape: 'box' };
  }

  function eulerToMat3(rxDeg, ryDeg, rzDeg) {
    var d2r = Math.PI / 180;
    var rx = (rxDeg || 0) * d2r, ry = (ryDeg || 0) * d2r, rz = (rzDeg || 0) * d2r;
    var cx = Math.cos(rx), sx = Math.sin(rx);
    var cy = Math.cos(ry), sy = Math.sin(ry);
    var cz = Math.cos(rz), sz = Math.sin(rz);
    // R = Rz * Ry * Rx
    return [
      cy * cz, cz * sx * sy - cx * sz, cx * cz * sy + sx * sz,
      cy * sz, cx * cz + sx * sy * sz, cx * sy * sz - cz * sx,
      -sy,     cy * sx,                cx * cy
    ];
  }

  function writeAscii(view, offset, str, maxLen) {
    var s = String(str || '');
    for (var i = 0; i < maxLen; i++) {
      view.setUint8(offset + i, i < s.length ? (s.charCodeAt(i) & 0x7f) : 0);
    }
  }

  function readAscii(bytes, offset, maxLen) {
    var out = '';
    for (var i = 0; i < maxLen; i++) {
      var c = bytes[offset + i];
      if (!c) break;
      out += String.fromCharCode(c);
    }
    return out;
  }

  /**
   * 从部件列表构造标准 6688 字节 CmbAct (.cai) 二进制
   * actor: { n: string, p: [x,y,z], r?: [rx,ry,rz], f?: string }
   */
  function buildCaiBytes(actors) {
    var list = (actors || []).slice(0, MAX_ACTORS);
    var buf = new ArrayBuffer(CAI_SIZE);
    var bytes = new Uint8Array(buf);
    var view = new DataView(buf);

    // Header: "CmbAct\0\0" + version(1) + actorCount + 0 + 0
    var magic = 'CmbAct';
    for (var m = 0; m < 6; m++) bytes[m] = magic.charCodeAt(m);
    bytes[6] = 0;
    bytes[7] = 0;
    bytes[8] = 1;
    bytes[9] = list.length;
    bytes[10] = 0;
    bytes[11] = 0;

    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      var off = ACTOR_OFFSET + i * ACTOR_STRIDE;
      var pos = a.p || [0, 0, 0];
      var rot = a.r || [0, 0, 0];
      var R = eulerToMat3(rot[0], rot[1], rot[2]);

      // 3x4 row-major float32 transform matrix
      view.setFloat32(off + 0,  R[0], true);
      view.setFloat32(off + 4,  R[1], true);
      view.setFloat32(off + 8,  R[2], true);
      view.setFloat32(off + 12, pos[0] || 0, true);

      view.setFloat32(off + 16, R[3], true);
      view.setFloat32(off + 20, R[4], true);
      view.setFloat32(off + 24, R[5], true);
      view.setFloat32(off + 28, pos[1] || 0, true);

      view.setFloat32(off + 32, R[6], true);
      view.setFloat32(off + 36, R[7], true);
      view.setFloat32(off + 40, R[8], true);
      view.setFloat32(off + 44, pos[2] || 0, true);

      // Actor name at +0x98 (152), fused name at +0xD8 (216)
      writeAscii(view, off + 0x98, a.n || '', 64);
      if (a.f) writeAscii(view, off + 0xD8, a.f, 64);
    }

    return bytes;
  }

  /**
   * 解析 6688B / 6712B / 7840B 的 .cai 二进制文件
   */
  function parseCaiBytes(input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (bytes.length < 16) return { valid: false, error: '文件长度不足' };

    var magic = readAscii(bytes, 0, 8);
    if (magic !== 'CmbAct') {
      return { valid: false, error: '文件头不是 CmbAct（实际为 "' + magic + '"）' };
    }

    var raw6688 = new Uint8Array(CAI_SIZE);
    raw6688.set(bytes.subarray(0, Math.min(CAI_SIZE, bytes.length)));

    var view = new DataView(raw6688.buffer, raw6688.byteOffset, raw6688.byteLength);
    var version = raw6688[8];
    var count = Math.min(raw6688[9], MAX_ACTORS);
    var actors = [];
    var counts = {};

    for (var i = 0; i < count; i++) {
      var off = ACTOR_OFFSET + i * ACTOR_STRIDE;
      if (off + ACTOR_STRIDE > raw6688.length) break;
      var name = readAscii(raw6688, off + 0x98, 64);
      var fused = readAscii(raw6688, off + 0xD8, 64);
      var m = [];
      for (var k = 0; k < 12; k++) m.push(view.getFloat32(off + k * 4, true));
      var info = getPartInfo(name);
      actors.push({
        name: name,
        zh: info.zh,
        color: info.color,
        shape: info.shape,
        fused: fused,
        pos: [m[3], m[7], m[11]],
        mat: m
      });
      if (name) counts[info.zh] = (counts[info.zh] || 0) + 1;
    }

    // Optional camera data in 6712B editor exports
    var cameraPos = { x: 0, y: 17.79, z: 46.61 };
    var cameraAt = { x: 0, y: 15.55, z: 40.73 };
    if (bytes.length === CAI_SIZE + 24) {
      var v2 = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      cameraPos = {
        x: v2.getFloat32(CAI_SIZE, true),
        y: v2.getFloat32(CAI_SIZE + 4, true),
        z: v2.getFloat32(CAI_SIZE + 8, true)
      };
      cameraAt = {
        x: v2.getFloat32(CAI_SIZE + 12, true),
        y: v2.getFloat32(CAI_SIZE + 16, true),
        z: v2.getFloat32(CAI_SIZE + 20, true)
      };
    }

    var partSummary = Object.keys(counts).map(function (k) {
      return k + ' ×' + counts[k];
    });

    return {
      valid: true,
      version: version,
      count: actors.length,
      actors: actors,
      partSummary: partSummary,
      zonaiteCost: actors.length * 3,
      raw6688: raw6688,
      cameraPos: cameraPos,
      cameraAt: cameraAt
    };
  }

  // Base64 helpers (UTF-8 safe & binary safe)
  function bytesToBase64(bytes) {
    var bin = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function strToB64Url(str) {
    var utf8 = unescape(encodeURIComponent(str));
    return btoa(utf8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64UrlToStr(b64u) {
    var s = b64u.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return decodeURIComponent(escape(atob(s)));
  }

  function matToEulerDeg(m) {
    // m is 3x4 row-major: [r00,r01,r02,tx, r10,r11,r12,ty, r20,r21,r22,tz]
    var r20 = Math.max(-1, Math.min(1, m[8] || 0));
    var ry = Math.asin(-r20);
    var rx, rz;
    if (Math.abs(r20) < 0.9999) {
      rx = Math.atan2(m[9], m[10]);
      rz = Math.atan2(m[4], m[0]);
    } else {
      rx = Math.atan2(-m[6], m[5]);
      rz = 0;
    }
    var r2d = 180 / Math.PI;
    return [Math.round(rx * r2d), Math.round(ry * r2d), Math.round(rz * r2d)];
  }

  function round2(n) { return Math.round((n || 0) * 100) / 100; }

  /**
   * 导出紧凑社区分享码 TOTK-BP1:<base64url>
   */
  function encodeShareCode(caiBytes, meta) {
    var parsed = parseCaiBytes(caiBytes);
    if (!parsed.valid) throw new Error(parsed.error || '蓝图数据无效');
    var payload = {
      v: 1,
      t: (meta && meta.title) || '自定义左纳乌构建',
      c: (meta && meta.category) || '跑图代步',
      d: (meta && meta.tip) || '',
      a: parsed.actors.map(function (a) {
        var o = {
          n: a.name,
          p: [round2(a.pos[0]), round2(a.pos[1]), round2(a.pos[2])],
          r: matToEulerDeg(a.mat)
        };
        if (a.fused) o.f = a.fused;
        return o;
      })
    };
    return 'TOTK-BP1:' + strToB64Url(JSON.stringify(payload));
  }

  /**
   * 解析社区分享码 TOTK-BP1:...
   */
  function decodeShareCode(code) {
    var clean = String(code || '').trim();
    if (clean.indexOf('TOTK-BP1:') !== 0) {
      throw new Error('分享码须以 TOTK-BP1: 开头');
    }
    var json = JSON.parse(b64UrlToStr(clean.slice(9).trim()));
    if (!json || !Array.isArray(json.a) || !json.a.length) {
      throw new Error('分享码中不含有效部件');
    }
    var raw6688 = buildCaiBytes(json.a);
    return {
      title: String(json.t || '社区导入构建'),
      category: String(json.c || '跑图代步'),
      tip: String(json.d || '通过社区分享码导入'),
      raw6688: raw6688,
      parsed: parseCaiBytes(raw6688)
    };
  }

  // ==================== 精选离线构建库（14 款经典左纳乌蓝图） ====================
  var CATALOG = [
    {
      id: 'mk2-hoverbike',
      title: '马克 2 型空中摩托',
      subtitle: 'Hoverbike Mk.II · 全图性价比之王',
      category: '跑图代步',
      badge: '必装经典',
      tip: '双风扇 45° 后倾对称配平，仅需 9 个左纳尼乌姆即可召唤。轻拉摇杆爬升、轻推俯冲，地底开树根与空岛穿梭首选。',
      actors: [
        { n: 'SpObj_ControlStick_A_01',  p: [0, 0.25, 0],     r: [0, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [0, 0.0, 1.35],   r: [45, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [0, 0.0, -1.35],  r: [45, 0, 0] }
      ]
    },
    {
      id: 'tri-fan-hauler',
      title: '三风扇重载运输机',
      subtitle: '克洛格 / 绿水晶搬运专机',
      category: '跑图代步',
      badge: '稳载抗偏',
      tip: '前置单风扇+后置双翼风扇三角布局，推力充沛且极难侧翻。粘上背包克洛格或神庙绿水晶依然可平稳拉升。',
      actors: [
        { n: 'SpObj_ControlStick_A_01',  p: [0, 0.3, 0],       r: [0, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [0, 0.0, 1.45],    r: [45, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [-1.15, 0.0, -1.1], r: [45, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [1.15, 0.0, -1.1],  r: [45, 0, 0] }
      ]
    },
    {
      id: 'rocket-wing-glider',
      title: '火箭助推滑翔翼',
      subtitle: '空岛跨岛瞬间起飞组',
      category: '跑图代步',
      badge: '高速拉升',
      tip: '启动瞬间火箭将翼推上高空，燃尽后双尾风扇接力巡航。无需跑道即可从任意平地或空岛起飞。',
      actors: [
        { n: 'SpObj_GlideBird_A_01',     p: [0, 0.2, 0],       r: [0, 0, 0] },
        { n: 'SpObj_ControlStick_A_01',  p: [0, 0.55, 0.3],    r: [0, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [-0.95, 0.4, -1.5], r: [0, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [0.95, 0.4, -1.5],  r: [0, 0, 0] },
        { n: 'SpObj_Rocket_A_01',        p: [0, 0.55, -1.2],   r: [-35, 0, 0] }
      ]
    },
    {
      id: 'gyro-speed-bike',
      title: '陀螺稳态双轮摩托',
      subtitle: '平原高速巡航 · 永不翻车',
      category: '跑图代步',
      badge: '陆地极速',
      tip: '不倒翁锁定垂直姿态，双小轮胎提供低耗高速驱动，急转弯和冲坡都不会侧翻，适合海拉鲁平原跑驿站。',
      actors: [
        { n: 'SpObj_ControlStick_A_01',  p: [0, 0.65, 0],      r: [0, 0, 0] },
        { n: 'SpObj_TiltingDoll_A_01',   p: [0, 0.15, 0],      r: [0, 0, 0] },
        { n: 'SpObj_FastWheel_A_01',     p: [0, 0.0, 1.35],    r: [0, 0, 0] },
        { n: 'SpObj_FastWheel_A_01',     p: [0, 0.0, -1.35],   r: [0, 0, 0] }
      ]
    },
    {
      id: 'laser-gunship',
      title: '浮空自动激光炮艇',
      subtitle: '空中压制 · 自动索敌清场',
      category: '战斗火力',
      badge: '空中霸主',
      tip: '魔像头挂载 4 门光线头与 1 门大炮，盘旋在敌人头顶即可全自动锁定扫射，林克只需专注拉高躲避远程弓箭。',
      actors: [
        { n: 'SpObj_ControlStick_A_01',  p: [0, 0.4, 0],       r: [0, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [0, 0.0, 1.45],    r: [45, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [0, 0.0, -1.45],   r: [45, 0, 0] },
        { n: 'SpObj_GolemHead_A_01',     p: [0, 0.2, 2.2],     r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [-0.55, 0.3, 2.4], r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [0.55, 0.3, 2.4],  r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [-0.55, -0.2, 2.4],r: [0, 0, 0] },
        { n: 'SpObj_Cannon_A_01',        p: [0.55, -0.2, 2.4], r: [0, 0, 0] }
      ]
    },
    {
      id: 'homing-laser-drone',
      title: '四联装追踪激光车',
      subtitle: '无人自走炮台 · 解放双手',
      category: '战斗火力',
      badge: '懒人清怪',
      tip: '敲击启动后跟踪台车自动冲向最近敌人，魔像头带动四联装光线头持续聚焦灼烧，打魔物营地与地底据点极省心。',
      actors: [
        { n: 'SpObj_Chaser_A_01',        p: [0, 0.0, 0],       r: [0, 0, 0] },
        { n: 'SpObj_GolemHead_A_01',     p: [0, 0.65, 0],      r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [-0.45, 0.95, 0.35], r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [0.45, 0.95, 0.35],  r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [-0.45, 0.55, 0.35], r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [0.45, 0.55, 0.35],  r: [0, 0, 0] }
      ]
    },
    {
      id: 'frost-fire-turret',
      title: '冰冻破冰三倍伤自走车',
      subtitle: '冰龙头控场 + 大炮破冰爆发',
      category: '战斗火力',
      badge: '高额爆发',
      tip: '冰龙头瞬间冻结怪群，紧接着大炮与光线头触发 3 倍破冰伤害，适合清理白银波克布林与莫力布林集群。',
      actors: [
        { n: 'SpObj_Chaser_A_01',        p: [0, 0.0, 0],        r: [0, 0, 0] },
        { n: 'SpObj_GolemHead_A_01',     p: [0, 0.65, 0],       r: [0, 0, 0] },
        { n: 'SpObj_FrostThrower_A_01',  p: [-0.5, 0.85, 0.3],  r: [0, 0, 0] },
        { n: 'SpObj_FlameThrower_A_01',  p: [0.5, 0.85, 0.3],   r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [0, 1.15, 0.2],     r: [0, 0, 0] },
        { n: 'SpObj_Cannon_A_01',        p: [0, 0.5, 0.55],     r: [0, 0, 0] }
      ]
    },
    {
      id: 'heavy-cannon-tank',
      title: '双炮重装越野战车',
      subtitle: '四驱大轮胎 · 强越障火炮',
      category: '战斗火力',
      badge: '全地形坦克',
      tip: '四只大轮胎提供强劲爬坡力，前置魔像头配双大炮自动瞄准，正面碾压障碍与装甲怪。',
      actors: [
        { n: 'SpObj_Cart_A_01',          p: [0, 0.5, 0],        r: [0, 0, 0] },
        { n: 'SpObj_ControlStick_A_01',  p: [0, 0.9, -0.2],     r: [0, 0, 0] },
        { n: 'SpObj_Tire_A_01',          p: [-1.4, 0.3, 1.2],   r: [0, 0, 0] },
        { n: 'SpObj_Tire_A_01',          p: [1.4, 0.3, 1.2],    r: [0, 0, 0] },
        { n: 'SpObj_Tire_A_01',          p: [-1.4, 0.3, -1.2],  r: [0, 0, 0] },
        { n: 'SpObj_Tire_A_01',          p: [1.4, 0.3, -1.2],   r: [0, 0, 0] },
        { n: 'SpObj_GolemHead_A_01',     p: [0, 1.05, 1.25],    r: [0, 0, 0] },
        { n: 'SpObj_Cannon_A_01',        p: [-0.5, 1.15, 1.45], r: [0, 0, 0] },
        { n: 'SpObj_Cannon_A_01',        p: [0.5, 1.15, 1.45],  r: [0, 0, 0] }
      ]
    },
    {
      id: 'depths-searchlight-rover',
      title: '地底双灯探照越野车',
      subtitle: '瘴气免疫 + 超远距双光束',
      category: '地底探索',
      badge: '地底开荒',
      tip: '大轮胎底盘抬高车身完全隔绝地面瘴气，车头双探照灯照亮漆黑岩壁，省下大量光亮花种子。',
      actors: [
        { n: 'SpObj_Cart_A_01',          p: [0, 0.55, 0],       r: [0, 0, 0] },
        { n: 'SpObj_ControlStick_A_01',  p: [0, 0.95, -0.15],   r: [0, 0, 0] },
        { n: 'SpObj_Tire_A_01',          p: [-1.35, 0.35, 1.15],r: [0, 0, 0] },
        { n: 'SpObj_Tire_A_01',          p: [1.35, 0.35, 1.15], r: [0, 0, 0] },
        { n: 'SpObj_Tire_A_01',          p: [-1.35, 0.35, -1.15],r: [0, 0, 0] },
        { n: 'SpObj_Tire_A_01',          p: [1.35, 0.35, -1.15], r: [0, 0, 0] },
        { n: 'SpObj_FlashLight_A_01',    p: [-0.55, 0.9, 1.3],  r: [10, 0, 0] },
        { n: 'SpObj_FlashLight_A_01',    p: [0.55, 0.9, 1.3],   r: [10, 0, 0] }
      ]
    },
    {
      id: 'depths-airship',
      title: '地底高空开图飞艇',
      subtitle: '热气球垂直攀升 + 巡航探照',
      category: '地底探索',
      badge: '无视地形',
      tip: '遇上地底百米绝壁时一键召唤：火龙头加热气球垂直拔高，尾风扇水平推进，直奔远处发光的破魔之根。',
      actors: [
        { n: 'SpObj_Cart_A_01',            p: [0, 0.0, 0],       r: [0, 0, 0] },
        { n: 'SpObj_ControlStick_A_01',    p: [0, 0.4, 0.65],    r: [0, 0, 0] },
        { n: 'SpObj_FlameThrower_A_01',    p: [0, 0.45, -0.15],  r: [-90, 0, 0] },
        { n: 'SpObj_BalloonEnvelope_A_01', p: [0, 1.75, -0.15],  r: [0, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01',   p: [0, 0.45, -1.2],   r: [0, 0, 0] },
        { n: 'SpObj_FlashLight_A_01',      p: [0, 0.45, 1.35],   r: [20, 0, 0] }
      ]
    },
    {
      id: 'vertical-elevator',
      title: '快速垂直升空梯',
      subtitle: '低耗高空侦察气球',
      category: '地底探索',
      badge: '省电侦察',
      tip: '自带备用电池延长滞空时间，快速升至高空用望远镜标记破魔之根、神庙与废矿位置。',
      actors: [
        { n: 'SpObj_BalloonEnvelope_A_01', p: [0, 1.6, 0],       r: [0, 0, 0] },
        { n: 'SpObj_FlameThrower_A_01',    p: [0, 0.3, 0],       r: [-90, 0, 0] },
        { n: 'SpObj_ControlStick_A_01',    p: [0, 0.25, 0.85],   r: [0, 0, 0] },
        { n: 'SpObj_EnergyBank_A_01',      p: [0, 0.25, -0.85],  r: [0, 0, 0] }
      ]
    },
    {
      id: 'mining-cannon-buggy',
      title: '洞窟破岩采矿碎石车',
      subtitle: '省武器耐久 · 一炮清矿壁',
      category: '刷怪采矿实用',
      badge: '采矿神器',
      tip: '面对大面积碎石墙与地底左纳尼乌姆矿脉，启动炮台定向轰开，无需消耗阿沅冷却或大锤耐久。',
      actors: [
        { n: 'SpObj_Cart_A_01',          p: [0, 0.35, 0],       r: [0, 0, 0] },
        { n: 'SpObj_ControlStick_A_01',  p: [0, 0.75, -0.25],   r: [0, 0, 0] },
        { n: 'SpObj_FastWheel_A_01',     p: [-0.95, 0.1, 0.9],  r: [0, 0, 0] },
        { n: 'SpObj_FastWheel_A_01',     p: [0.95, 0.1, 0.9],   r: [0, 0, 0] },
        { n: 'SpObj_FastWheel_A_01',     p: [-0.95, 0.1, -0.9], r: [0, 0, 0] },
        { n: 'SpObj_FastWheel_A_01',     p: [0.95, 0.1, -0.9],  r: [0, 0, 0] },
        { n: 'SpObj_Cannon_A_01',        p: [0, 0.8, 1.15],     r: [0, 0, 0] }
      ]
    },
    {
      id: 'wall-stake-laser-array',
      title: '壁挂悬空激光阵',
      subtitle: '水上竞技场刷人马专武',
      category: '刷怪采矿实用',
      badge: '防吼碎',
      tip: '用左纳乌桩直接钉在竞技场高处墙面，远离人马咆哮破坏范围，4 门光线头 + 大炮持续倾泻火力。',
      actors: [
        { n: 'SpObj_Pile_A_01',          p: [0, 0, -0.8],       r: [90, 0, 0] },
        { n: 'SpObj_GolemHead_A_01',     p: [0, 0, 0.1],        r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [-0.45, 0.35, 0.45],r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [0.45, 0.35, 0.45], r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [-0.45, -0.35, 0.45],r: [0, 0, 0] },
        { n: 'SpObj_Beamos_A_01',        p: [0.45, -0.35, 0.45], r: [0, 0, 0] },
        { n: 'SpObj_Cannon_A_01',        p: [0, 0, 0.6],        r: [0, 0, 0] }
      ]
    },
    {
      id: 'amphibious-jet-boat',
      title: '水陆两栖喷气快艇',
      subtitle: '滑橇底盘 · 海面/沙地/沼泽通用',
      category: '刷怪采矿实用',
      badge: '两栖极速',
      tip: '滑橇在海面、沙漠与雪地阻力极低，双尾风扇提供强劲推力，适合探索海拉鲁南海诸岛与格鲁德沙漠。',
      actors: [
        { n: 'SpObj_SlipBoard_A_01',     p: [0, 0.0, 0],        r: [0, 0, 0] },
        { n: 'SpObj_ControlStick_A_01',  p: [0, 0.35, 0.25],    r: [0, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [-0.7, 0.35, -1.25],r: [0, 0, 0] },
        { n: 'SpObj_WindGenerator_A_01', p: [0.7, 0.35, -1.25], r: [0, 0, 0] },
        { n: 'SpObj_FlashLight_A_01',    p: [0, 0.35, 1.35],    r: [12, 0, 0] }
      ]
    }
  ];

  // Pre-compile .cai binary & parsed metadata for each catalog item
  CATALOG.forEach(function (item) {
    item.raw6688 = buildCaiBytes(item.actors);
    item.parsed = parseCaiBytes(item.raw6688);
    item.zonaiteCost = item.parsed.zonaiteCost;
    item.partSummary = item.parsed.partSummary;
  });

  global.TotkBlueprintsCatalog = {
    CAI_SIZE: CAI_SIZE,
    ZONAI_PARTS: ZONAI_PARTS,
    CATALOG: CATALOG,
    CATEGORIES: ['全部', '跑图代步', '战斗火力', '地底探索', '刷怪采矿实用'],
    getPartInfo: getPartInfo,
    buildCaiBytes: buildCaiBytes,
    parseCaiBytes: parseCaiBytes,
    bytesToBase64: bytesToBase64,
    base64ToBytes: base64ToBytes,
    encodeShareCode: encodeShareCode,
    decodeShareCode: decodeShareCode
  };
})(window);
