'use strict';
// 大地图「风格 B」底部图文步骤路书浮卡（多区域扩展架构：当前已内置 区域 0 初始空岛 + 区域 1 监视堡垒）
(function(){

const STORAGE_DONE = 'totk-step-guide-done-v1';
const STORAGE_PREF = 'totk-step-guide-pref-v1';
const _sgParams = new URLSearchParams(location.search);
const IS_STANDALONE_ROUTE = _sgParams.get('standalone') === 'route';
const IS_EMBED_MAP = _sgParams.get('embed') === '1' && !IS_STANDALONE_ROUTE;

const REGION0_STEPS = [
  {id:'r0-1', key:true, layer:'sky', lat:-1632, lng:361, type:'主线', tools:['基础操作','残旧的鞋子'],
   title:'苏醒之室出发 → 收集初始装备',
   desc:'从苏醒之室跳下水潭后，留意最后一个高台下方的宝箱拿到「残旧的鞋子」。沿路拾取树枝、木棒与苹果，向北前往时之神殿。',
   svg:'temple', diagram:'gsi_loop'},
  {id:'r0-2', key:true, layer:'sky', lat:-849, lng:449, type:'主线', tools:['烤食物','紧闭之门'],
   title:'抵达时之神殿 → 触发「紧闭之门」',
   desc:'在神殿阶梯前调查篝火了解烤制食物（回血比生吃多 50%）。直接调查大门触发剧情，劳鲁会指引你先攻克岛上的神庙。',
   svg:'temple', diagram:'gsi_loop'},
  {id:'r0-3', key:true, layer:'sky', lat:-912.71, lng:274.91, type:'神庙', shrineId:'Dungeon060', shrineShort:'0.1 乌可乌侯', tools:['究极手'],
   title:'神庙 0.1 · 乌可乌侯（创造之力）',
   desc:'习得「究极手」。用石板搭桥、双板拼接顺手拿琥珀宝箱，最后木板粘双挂钩滑过铁轨抵达祭坛。出门可用望远镜标记其余神庙。',
   svg:'bridge', diagram:'bridge'},
  {id:'r0-4', key:false, layer:'sky', lat:-1082, lng:113, type:'探索', tools:['究极手','伐木','精力材料'],
   title:'离开神庙 0.1 → 组装木桥与收集精力材料',
   desc:'向西南下山砍树取圆木，首尾粘合搭桥渡过断崖。附近小岛有精力草与精力蘑菇，湖心小礁石下搬开石头可拿第 1 颗克洛格种子。',
   svg:'bridge', diagram:'bridge'},
  {id:'r0-5', key:true, layer:'sky', lat:-1300, lng:70, type:'载具', tools:['究极手','风帆'],
   title:'湖岸拼帆船 → 顺风渡河前往神庙 0.2',
   desc:'在湖岸北侧找到风帆，将 3 根圆木并排粘成木筏并把风帆居中垂直粘上，顺风渡河直达西南岸的神庙 0.2。',
   svg:'sail', diagram:'sail'},
  {id:'r0-6', key:true, layer:'sky', lat:-1503.6, lng:26.07, type:'神庙', shrineId:'Dungeon062', shrineShort:'0.2 伊恩伊萨', tools:['余料建造','左纳乌电池'],
   title:'神庙 0.2 · 伊恩伊萨（组合之力）',
   desc:'习得「余料建造」。石头粘剑破墙、敲柱拿宝箱、火焰果附箭烧藤蔓取小钥匙。出神庙后找旁边管家魔像拿到「左纳乌电池」。',
   svg:'fuse', diagram:'fuse'},
  {id:'r0-7', key:false, layer:'sky', lat:-1633.77, lng:170.52, type:'洞窟', tools:['光亮花','残旧的外衣'],
   title:'穿越池边的洞窟 → 拿光亮花与残旧的外衣',
   desc:'沿路采集光亮花种子、蝙蝠眼珠与打火石；砸开碎石堆可拿红宝石与「残旧的外衣」，出洞即可来到河岸。',
   svg:'fan', diagram:'fan'},
  {id:'r0-8', key:false, layer:'sky', lat:-1631.65, lng:380.06, type:'载具', tools:['风扇机','矿车','扭蛋机'],
   title:'风扇机快艇过河 → 采矿洞窟与扭蛋机',
   desc:'风扇机橙色 LOGO 面朝后粘在木筏上过河。穿过采矿洞窟采左纳尼乌姆，用出口的风扇矿车沿轨上升，顺路体验左纳乌扭蛋机。',
   svg:'fan', diagram:'fan'},
  {id:'r0-9', key:false, layer:'sky', lat:-1449.1, lng:711.58, type:'防寒', tools:['暖暖草果','耐寒 Lv1','方块魔像'],
   title:'煮防寒料理 → 穿无尽洞窟进入雪原',
   desc:'用暖暖草果煮耐寒 Lv1 料理进雪原；前方方块魔像前期可绕开（点击右图可看无伤打法循环）。穿过无尽洞窟后沿树根爬上高台。',
   svg:'cold_stack', diagram:'cold_stack', altDiagram:'flux_construct'},
  {id:'r0-10', key:true, layer:'sky', lat:-1382.69, lng:709.13, type:'神庙', shrineId:'Dungeon061', shrineShort:'0.3 古塔恩巴奇', tools:['通天术','残旧防寒服'],
   title:'神庙 0.3 · 古塔恩巴奇（上升之力）+ 防寒服',
   desc:'习得「通天术」。出门右转钻进大树根内部用通天术上去开宝箱拿「残旧的防寒服」，再乘斜坡轨道上的滑翔翼居中站立直飞回时之神殿。',
   svg:'wing', diagram:'wing'},
  {id:'r0-11', key:true, layer:'sky', lat:-1661.45, lng:389.63, type:'神庙', shrineId:'Dungeon063', shrineShort:'0.4 纳裘亚哈', tools:['倒转乾坤','传送'],
   title:'回神殿获倒转乾坤 → 传送打通神庙 0.4 纳裘亚哈',
   desc:'在时之神殿触发剧情获得「倒转乾坤」与地图传送，直接传回苏醒之室附近洞窟通关第 4 座神庙，集齐 4 个祝福之光。',
   svg:'gsi_loop', diagram:'gsi_loop'},
  {id:'r0-12', key:true, layer:'sky', lat:-800.35, lng:453.46, type:'主线', tools:['4 光换心','离开空岛'],
   title:'回时之神殿换心开门 → 跃入海拉鲁大地',
   desc:'向女神像献上 4 个祝福之光换取心之容器，推开神殿深处大门，用通天术登顶调查祭坛，结束初始空岛序章。',
   svg:'gsi_loop', diagram:'gsi_loop'}
];

const REGION1_STEPS = [
  {id:'r1-1', key:true, layer:'surface', lat:-371.03, lng:-240.74, type:'神庙', shrineId:'Dungeon142', shrineShort:'1.10 吉欧希尼欧', tools:['究极手','旋转穿墙'],
   title:'降落海拉鲁大地 → 神庙 1.10 吉欧希尼欧',
   desc:'跃入海拉鲁平原水潭后，先顺手打通落点旁的吉欧希尼欧神庙（X 型 / M 型石块 3D 旋转穿墙），激活地表第一个传送点。',
   svg:'bridge', diagram:'bridge'},
  {id:'r1-2', key:true, layer:'surface', lat:101.6, lng:-254.12, type:'主线', tools:['监视堡垒','普尔亚'],
   title:'北上抵达监视堡垒 → 与普尔亚对话',
   desc:'沿主路北行进入监视堡垒，登楼与普尔亚对话开启「海拉鲁城堡的异变」主线，随后按指引向城堡正门进发。',
   svg:'temple', diagram:'temple'},
  {id:'r1-3', key:true, layer:'surface', lat:451.47, lng:-205.15, type:'神庙', shrineId:'Dungeon136', shrineShort:'1.2 巧诺尼希乌', tools:['完美闪避','盾反'],
   title:'神庙 1.2 · 巧诺尼希乌（战斗的教导）',
   desc:'监视堡垒北门外必经的战斗基础神庙：练习竖劈横跳、横扫后空翻、完美盾反与蓄力斩，顺手拿宝箱左纳尼乌姆之剑。',
   svg:'fuse', diagram:'fuse'},
  {id:'r1-4', key:true, layer:'surface', lat:860, lng:-390, type:'主线', tools:['究极手开门','通天术'],
   title:'海拉鲁城堡正门 → 找搜查队长霍斯塔',
   desc:'用究极手推开城堡正门，沿蜿蜒石阶上到三殿门口（约 -390, 860）与霍斯塔对话触发剧情，之后回监视堡垒向普尔亚汇报。',
   svg:'temple', diagram:'temple'},
  {id:'r1-5', key:false, layer:'surface', lat:101.6, lng:-254.12, type:'探索', tools:['避难壕','三把好剑','支线'],
   title:'回监视堡垒逛避难壕与训练场',
   desc:'北门结识洛贝利与乔舒亚；西门训练场可白嫖士兵之剑、骑士之剑、王族之剑（血月刷新）；避难壕给波依特 1 个苹果完成支线「今天的菜单」。',
   svg:'fuse', diagram:'fuse'},
  {id:'r1-6', key:true, layer:'surface', lat:142.85, lng:-298.85, type:'鸟望台', pointId:'Tower01', tools:['滑翔帆','区域1地图'],
   title:'激活监视堡垒鸟望台 → 获得滑翔帆',
   desc:'向普尔亚复命后前往鸟望台领到「滑翔帆」，首次弹射升空绘制海拉鲁平原真实地图，正式解锁高空滑翔探索。',
   svg:'wing', diagram:'wing'},
  {id:'r1-7', key:true, layer:'surface', lat:-299.58, lng:-255.03, type:'主线', tools:['照相机','图鉴','地底初探'],
   title:'主线「给地底人拍照！」→ 跳平原深穴解锁照相机',
   desc:'在监视堡垒北门接取任务，传回神庙 1.10 向北跳入海拉鲁平原深穴，点亮破魔之根并跟随洛贝利拍摄雕像，解锁「照相机」与海拉鲁图鉴。',
   svg:'temple', diagram:'temple'},
  {id:'r1-8', key:false, layer:'surface', lat:470.01, lng:333.15, type:'神庙', shrineId:'Dungeon123', shrineShort:'1.3 欧亚米欧', tools:['R键投掷','火焰果'],
   title:'神庙 1.3 · 欧亚米欧（战斗的教导 · 投掷）',
   desc:'监视堡垒东北方向，练习按住 R 举起武器 + 十字键上选火焰果的精准投掷，点着两轮目标即可通关。',
   svg:'fuse', diagram:'fuse'},
  {id:'r1-9', key:false, layer:'surface', lat:1170.12, lng:-178.78, type:'神庙', shrineId:'Dungeon010', shrineShort:'1.4 世鲁塔波马奇', tools:['究极手','倒L搭桥'],
   title:'神庙 1.4 · 世鲁塔波马奇（支撑之形）',
   desc:'位于海拉鲁城堡东侧高台：石板单点平衡、L 形挂钩卡高台、门框双臂吊桥，顺路拿魔像之强弓宝箱。',
   svg:'bridge', diagram:'bridge'},
  {id:'r1-10', key:false, layer:'surface', lat:422.54, lng:-879.39, type:'神庙', shrineId:'Dungeon029', shrineShort:'1.5 伊修达古恩', tools:['风扇机','风力推进'],
   title:'神庙 1.5 · 伊修达古恩（吹风之物）',
   desc:'从监视堡垒鸟望台弹射向西北滑翔直达：用风扇吹起滑翔帆、装在木筏渡河、装在旋转升降台登顶。',
   svg:'fan', diagram:'fan'},
  {id:'r1-11', key:false, layer:'surface', lat:1085.05, lng:221.75, type:'神庙', shrineId:'Dungeon046', shrineShort:'1.6 世帕帕', tools:['倒转乾坤','火炬传火'],
   title:'神庙 1.6 · 世帕帕（归路）',
   desc:'城堡东北河畔：用倒转乾坤逆转漂浮木筏、把燃着的火把倒转点燃高处枯叶拿宝箱、利用双向传球开铁门。',
   svg:'sail', diagram:'sail'},
  {id:'r1-12', key:true, layer:'surface', lat:-434.05, lng:-785.41, type:'神庙', shrineId:'Dungeon048', shrineShort:'1.7 斯斯亚伊', tools:['大轮胎','驱动车'],
   title:'神庙 1.7 · 斯斯亚伊（飞驰之物）→ 标出区域2鸟望台',
   desc:'平原西南侧：用大轮胎驱车穿过流沙并搭升降滑轨，随后可在监视堡垒鸟望台用望远镜标出西北方的区域 2 鸟望台，准备进发拉不拉山。',
   svg:'fan', diagram:'fan'}
];

const STEP_REGIONS = {
  0: { id: 0, name: '区域0 · 初始空岛', shortName: '区域0 空岛', layer: 'sky', steps: REGION0_STEPS, diagramKey: 'gsi_loop', diagramLabel: '能力闭环图' },
  1: { id: 1, name: '区域1 · 监视堡垒', shortName: '区域1 平原', layer: 'surface', steps: REGION1_STEPS, diagramKey: null, diagramLabel: '' }
};

let manualDone = new Set();
let pref = { open: false, collapsed: false, density: 'all', regionId: 0, activeId: null, activeByRegion: {}, dismissed: false };
try { manualDone = new Set(JSON.parse(localStorage.getItem(STORAGE_DONE) || '[]')); } catch {}
try { Object.assign(pref, JSON.parse(localStorage.getItem(STORAGE_PREF) || '{}')); } catch {}
if(!pref.activeByRegion) pref.activeByRegion = {};
if(!STEP_REGIONS[pref.regionId]) pref.regionId = 0;

function saveState(){
  try { localStorage.setItem(STORAGE_DONE, JSON.stringify([...manualDone])); } catch {}
  try { localStorage.setItem(STORAGE_PREF, JSON.stringify(pref)); } catch {}
}

function postRouteSync(reg, cur){
  if(!IS_STANDALONE_ROUTE || !cur) return;
  try {
    window.webkit?.messageHandlers?.ns2Overlay?.postMessage({
      type: 'routeStepChanged',
      regionId: reg.id,
      stepId: cur.id,
      layer: cur.layer,
      lat: cur.lat,
      lng: cur.lng,
      title: cur.title || '',
      shrineId: cur.shrineId || '',
      pointId: cur.pointId || ''
    });
  } catch {}
}

let routeOverlay = null;
let hudEl = null;

function currentRegion(){
  return STEP_REGIONS[pref.regionId] || STEP_REGIONS[0];
}

function isStepDone(step){
  if(manualDone.has(step.id)) return true;
  if(step.shrineId && typeof state !== 'undefined' && typeof isDone === 'function'){
    const pt = state.points.find(p => p.id === step.shrineId);
    if(pt && isDone(pt)) return true;
  }
  if(step.pointId && typeof state !== 'undefined' && typeof isDone === 'function'){
    const pt = state.points.find(p => p.id === step.pointId);
    if(pt && isDone(pt)) return true;
  }
  return false;
}

function syncAutoPredecessors(steps){
  let lastDoneShrineIdx = -1;
  steps.forEach((s, i) => { if((s.shrineId || s.pointId) && isStepDone(s)) lastDoneShrineIdx = i; });
  if(lastDoneShrineIdx >= 0){
    for(let i = 0; i < lastDoneShrineIdx; i++){
      if(steps[i].key && !steps[i].shrineId && !steps[i].pointId) manualDone.add(steps[i].id);
    }
  }
}

function visibleSteps(reg){
  return pref.density === 'key' ? reg.steps.filter(s => s.key) : reg.steps;
}

function firstUndone(list){
  return list.find(s => !isStepDone(s)) || list[list.length - 1];
}

function bearingFromRef(step, reg){
  let ref = null;
  if(typeof state !== 'undefined'){
    if(state.position && state.position.x != null && layerOfY(state.position.y) === step.layer){
      ref = { lat: -state.position.z, lng: state.position.x };
    } else if(state.progress?.player?.layer === step.layer){
      ref = { lat: state.progress.player.lat, lng: state.progress.player.lng };
    }
  }
  if(!ref){
    const prev = [...reg.steps].reverse().find(s => isStepDone(s) && s.layer === step.layer);
    if(prev) ref = { lat: prev.lat, lng: prev.lng };
  }
  const layerLabel = step.layer === 'sky' ? '天空' : step.layer === 'depths' ? '地底' : '地表';
  if(!ref) return `${layerLabel} · ${Math.round(step.lng)}, ${Math.round(step.lat)}`;
  const dx = step.lng - ref.lng, dy = step.lat - ref.lat;
  const dist = Math.round(Math.hypot(dx, dy));
  if(dist < 15) return '就在附近（< 15 米）';
  const ang = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
  const dirs = ['正东','东北','正北','西北','正西','西南','正南','东南'];
  return `${dirs[Math.round(ang / 45) % 8]}方 · 约 ${dist} 米`;
}

function focusStepOnMap(step){
  if(typeof map === 'undefined' || !step) return;
  if(typeof setLayer === 'function' && state.layer !== step.layer) setLayer(step.layer);
  if(typeof state !== 'undefined'){
    state.follow = false;
    const f = document.getElementById('follow');
    if(f) f.classList.remove('selected');
  }
  map.setView([step.lat, step.lng], Math.max(4, map.getZoom()), { animate: false });
  if(hudEl && !hudEl.hidden && !pref.collapsed){
    const h = hudEl.offsetHeight || 156;
    map.panBy([0, Math.round(h * 0.48)], { animate: true });
  }
}

function drawOverlay(reg, list, cur){
  if(typeof map === 'undefined' || typeof L === 'undefined') return;
  if(!routeOverlay) routeOverlay = L.layerGroup().addTo(map);
  routeOverlay.clearLayers();
  if(!pref.open || state.layer !== reg.layer) return;

  for(let i = 1; i < list.length; i++){
    const a = list[i - 1], b = list[i];
    if(a.layer !== reg.layer || b.layer !== reg.layer) continue;
    const bothDone = isStepDone(a) && isStepDone(b);
    const isCurSeg = b.id === cur.id;
    L.polyline([[a.lat, a.lng], [b.lat, b.lng]], {
      color: bothDone ? '#6ee7b7' : isCurSeg ? '#f4d98c' : 'rgba(255,255,255,.58)',
      weight: isCurSeg ? 5 : 3,
      opacity: bothDone ? 0.45 : isCurSeg ? 0.95 : 0.6,
      dashArray: bothDone || isCurSeg ? null : '7 6',
      interactive: false
    }).addTo(routeOverlay);
  }

  list.forEach((s, i) => {
    if(s.layer !== reg.layer) return;
    const done = isStepDone(s), isCur = s.id === cur.id;
    const cls = isCur ? 'cur' : done ? 'done' : '';
    if(s.shrineId){
      const m = L.marker([s.lat, s.lng], {
        icon: L.divIcon({
          className: 'sg-shrine-pin',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: `<div class="sg-shrine-node"><div class="sg-shrine-ico ${cls}"><img src="/assets/icons/shrine.png" alt="" draggable="false"><span class="sg-shrine-num">${done ? '✓' : (i + 1)}</span></div><span class="sg-shrine-lab">${escape(s.shrineShort || s.title)}</span></div>`
        }),
        zIndexOffset: isCur ? 2600 : 2100
      }).addTo(routeOverlay);
      m.on('click', ev => {
        L.DomEvent.stopPropagation(ev);
        pref.activeId = s.id;
        pref.activeByRegion[reg.id] = s.id;
        saveState();
        render(true);
        openPointById(s.shrineId);
      });
      return;
    }
    const m = L.marker([s.lat, s.lng], {
      icon: L.divIcon({
        className: 'sg-route-pin',
        iconSize: isCur ? [30, 30] : [26, 26],
        iconAnchor: isCur ? [15, 15] : [13, 13],
        html: `<div class="sg-route-dot ${cls}">${done ? '✓' : (i + 1)}</div>`
      }),
      zIndexOffset: isCur ? 2400 : 1800
    }).addTo(routeOverlay);
    m.bindTooltip(`${i + 1}. ${s.title}`, { direction: 'top', className: 'poi-name' });
    m.on('click', ev => {
      L.DomEvent.stopPropagation(ev);
      pref.activeId = s.id;
      pref.activeByRegion[reg.id] = s.id;
      saveState();
      render(true);
    });
  });
}

function ensureHud(){
  if(hudEl) return hudEl;
  hudEl = document.createElement('section');
  hudEl.id = 'step-hud';
  hudEl.setAttribute('aria-label', '步骤路书导航卡');
  hudEl.hidden = true;
  document.body.appendChild(hudEl);
  return hudEl;
}

function openPointById(id){
  if(typeof state === 'undefined' || typeof openPoint !== 'function') return;
  const pt = state.points.find(p => p.id === id);
  if(pt) openPoint(pt);
}

function render(shouldFocus = false){
  const reg = currentRegion();
  syncAutoPredecessors(reg.steps);
  const list = visibleSteps(reg);
  const savedForReg = pref.activeByRegion[reg.id] || pref.activeId;
  if(!savedForReg || !list.some(s => s.id === savedForReg)){
    pref.activeId = firstUndone(list).id;
  } else {
    pref.activeId = savedForReg;
  }
  pref.activeByRegion[reg.id] = pref.activeId;

  const idx = list.findIndex(s => s.id === pref.activeId);
  const cur = list[idx];
  const done = isStepDone(cur);
  const hud = ensureHud();

  hud.hidden = IS_EMBED_MAP ? true : (IS_STANDALONE_ROUTE ? false : !pref.open);
  hud.classList.toggle('collapsed', IS_STANDALONE_ROUTE ? false : !!pref.collapsed);
  if(!IS_STANDALONE_ROUTE) drawOverlay(reg, list, cur);
  if(!pref.open && !IS_STANDALONE_ROUTE) return;
  if(IS_EMBED_MAP){
    if(shouldFocus) focusStepOnMap(cur);
    return;
  }

  const miniDiag = window.TOTK_DIAGRAMS && window.TOTK_DIAGRAMS[cur.svg];
  const distText = bearingFromRef(cur, reg);
  const shrineSteps = reg.steps.filter(s => s.shrineId);
  const keyCount = reg.steps.filter(s => s.key).length;
  const regionList = Object.values(STEP_REGIONS).sort((a, b) => a.id - b.id);

  hud.innerHTML = `
    <div class="sh-head">
      <div class="sh-title-row">
        ${regionList.length > 1 ? `<select id="sh-region-sel" class="sh-btn" aria-label="切换区域路书" style="padding:3px 8px;font-size:11.5px;max-width:150px;background:rgba(12,26,34,.92);color:#eef9f5;border:1px solid rgba(94,242,194,.4)">${regionList.map(r => `<option value="${r.id}"${r.id === reg.id ? ' selected' : ''}>${escape(r.shortName)}</option>`).join('')}</select>` : ''}
        <span class="sh-badge">步骤 ${idx + 1} / ${list.length}</span>
        <span class="sh-title">${escape(cur.title)}</span>
      </div>
      <div class="sh-btns">
        ${reg.diagramKey ? `<button class="sh-btn" id="sh-reg-diag" title="查看本区核心机制图">${escape(reg.diagramLabel || '机制图')}</button>` : ''}
        <button class="sh-btn" id="sh-density" title="切换完整步骤或仅关键节点">${pref.density === 'all' ? `完整 ${reg.steps.length} 步` : `关键 ${keyCount} 步`}</button>
        <button class="sh-btn" id="sh-prev" ${idx === 0 ? 'disabled style="opacity:.4"' : ''}>‹ 上一步</button>
        <button class="sh-btn ${done ? 'is-done' : 'is-primary'}" id="sh-done">${done ? '已完成 ✓' : '✓ 完成并下一步'}</button>
        <button class="sh-btn icon" id="sh-fold" title="${pref.collapsed ? '展开卡片' : '收起成极简条'}">${pref.collapsed ? '▴' : '▾'}</button>
        <button class="sh-btn icon" id="sh-close" title="关闭地图路书">×</button>
      </div>
    </div>
    <div class="sh-body">
      <div>
        <p class="sh-desc">${escape(cur.desc)}</p>
        <div class="sh-chips">
          <span class="sv-chip gold">📍 ${escape(distText)}</span>
          ${cur.tools.map(t => `<span class="sv-chip mint">${escape(t)}</span>`).join('')}
          ${cur.shrineId ? `<button class="sh-btn gold" id="sh-open-shrine">查看 2.5D/3D 解谜图 ↗</button>` : ''}
          ${cur.pointId ? `<button class="sh-btn gold" id="sh-open-point">查看鸟望台破局图 ↗</button>` : ''}
          ${cur.altDiagram ? `<button class="sh-btn" id="sh-alt-diag">方块魔像打法图 ↗</button>` : ''}
        </div>
        ${shrineSteps.length ? `<div class="sh-shrines-bar">
          <small>本区神庙</small>
          ${shrineSteps.map(st => {
            const sd = isStepDone(st);
            const act = cur.id === st.id;
            return `<button class="sh-shrine-pill${sd ? ' done' : ''}${act ? ' active' : ''}" data-shrine-step="${st.id}" data-shrine-id="${st.shrineId}"><img src="/assets/icons/shrine.png" alt="">${escape(st.shrineShort)}${sd ? ' ✓' : ''}</button>`;
          }).join('')}
        </div>` : ''}
      </div>
      ${miniDiag ? `<div class="sh-mini" id="sh-mini-svg" title="${cur.shrineId ? '点击打开神庙 2.5D/3D 图解' : '点击放大查看矢量图解'}">${miniDiag.svg}<span class="sh-mini-cap">${cur.shrineId ? '打开神庙图解' : '点击放大'}</span></div>` : ''}
    </div>`;

  const regSel = document.getElementById('sh-region-sel');
  if(regSel){
    regSel.onchange = () => {
      const rid = +regSel.value;
      if(!STEP_REGIONS[rid] || rid === pref.regionId) return;
      pref.regionId = rid;
      pref.activeId = pref.activeByRegion[rid] || null;
      saveState();
      render(true);
    };
  }
  const regDiagBtn = document.getElementById('sh-reg-diag');
  if(regDiagBtn && reg.diagramKey){
    regDiagBtn.onclick = () => window.openDiagramModal && window.openDiagramModal(reg.diagramKey);
  }
  document.getElementById('sh-density').onclick = () => {
    pref.density = pref.density === 'all' ? 'key' : 'all';
    pref.activeId = firstUndone(visibleSteps(reg)).id;
    pref.activeByRegion[reg.id] = pref.activeId;
    saveState();
    render(true);
  };
  document.getElementById('sh-prev').onclick = () => {
    if(idx > 0){
      pref.activeId = list[idx - 1].id;
      pref.activeByRegion[reg.id] = pref.activeId;
      saveState();
      render(true);
    }
  };
  document.getElementById('sh-done').onclick = () => {
    if(done) manualDone.delete(cur.id);
    else {
      manualDone.add(cur.id);
      const next = list.slice(idx + 1).find(s => !isStepDone(s)) || firstUndone(list);
      pref.activeId = next.id;
      pref.activeByRegion[reg.id] = pref.activeId;
    }
    saveState();
    render(true);
  };
  document.getElementById('sh-fold').onclick = () => {
    pref.collapsed = !pref.collapsed;
    saveState();
    render(false);
  };
  document.getElementById('sh-close').onclick = () => {
    pref.open = false;
    pref.dismissed = true;
    saveState();
    render(false);
  };
  const openShrineBtn = document.getElementById('sh-open-shrine');
  if(openShrineBtn) openShrineBtn.onclick = () => openPointById(cur.shrineId);
  const openPointBtn = document.getElementById('sh-open-point');
  if(openPointBtn) openPointBtn.onclick = () => openPointById(cur.pointId);

  hud.querySelectorAll('[data-shrine-step]').forEach(b => {
    b.onclick = () => {
      pref.activeId = b.dataset.shrineStep;
      pref.activeByRegion[reg.id] = pref.activeId;
      saveState();
      render(true);
      openPointById(b.dataset.shrineId);
    };
  });
  const altBtn = document.getElementById('sh-alt-diag');
  if(altBtn) altBtn.onclick = () => window.openDiagramModal && window.openDiagramModal(cur.altDiagram);

  const miniBox = document.getElementById('sh-mini-svg');
  if(miniBox){
    miniBox.onclick = () => {
      if(cur.shrineId && window.hasShrineViz && window.hasShrineViz(cur.shrineId)){
        openPointById(cur.shrineId);
      } else if(window.openDiagramModal){
        window.openDiagramModal(cur.diagram || cur.svg);
      }
    };
  }

  if(shouldFocus){
    if(IS_STANDALONE_ROUTE) postRouteSync(reg, cur);
    else focusStepOnMap(cur);
  }
}

function ensureShrinesVisible(){
  if(typeof state !== 'undefined'){
    state.filters.add('shrine');
    if(state.doneFilter === 'done'){
      state.doneFilter = 'all';
      try { localStorage.setItem('totk-done-filter', 'all'); } catch {}
    }
    if(typeof drawPoints === 'function') drawPoints(true);
  }
}

window.StepGuide = {
  open(stepId){
    pref.open = true;
    pref.collapsed = false;
    pref.dismissed = false;
    if(stepId){
      for(const r of Object.values(STEP_REGIONS)){
        if(r.steps.some(s => s.id === stepId)){ pref.regionId = r.id; break; }
      }
      pref.activeId = stepId;
      pref.activeByRegion[pref.regionId] = stepId;
    }
    ensureShrinesVisible();
    saveState();
    render(true);
  },
  openRegion(regionId, stepId){
    if(!STEP_REGIONS[regionId]) return;
    pref.regionId = regionId;
    pref.open = true;
    pref.collapsed = false;
    pref.dismissed = false;
    if(stepId){
      pref.activeId = stepId;
      pref.activeByRegion[regionId] = stepId;
    } else {
      pref.activeId = pref.activeByRegion[regionId] || null;
    }
    ensureShrinesVisible();
    saveState();
    render(true);
  },
  registerRegion(regionObj){
    if(regionObj && regionObj.id != null && Array.isArray(regionObj.steps)){
      STEP_REGIONS[regionObj.id] = regionObj;
    }
  },
  hasRegion(regionId){ return !!STEP_REGIONS[regionId]; },
  listRegions(){ return Object.values(STEP_REGIONS).sort((a, b) => a.id - b.id); },
  close(){
    pref.open = false;
    saveState();
    render(false);
  },
  isOpen(){ return !!pref.open; },
  refresh(){ render(false); },
  syncFromExternal(payload){
    try { manualDone = new Set(JSON.parse(localStorage.getItem(STORAGE_DONE) || '[]')); } catch {}
    try { Object.assign(pref, JSON.parse(localStorage.getItem(STORAGE_PREF) || '{}')); } catch {}
    if(!pref.activeByRegion) pref.activeByRegion = {};
    pref.open = true;
    pref.dismissed = false;
    if(payload && payload.regionId != null && STEP_REGIONS[+payload.regionId]){
      pref.regionId = +payload.regionId;
    }
    if(payload && payload.stepId){
      pref.activeId = payload.stepId;
      pref.activeByRegion[pref.regionId] = payload.stepId;
    }
    ensureShrinesVisible();
    render(true);
  },
  steps: REGION0_STEPS,
  regions: STEP_REGIONS
};

if(typeof setLayer === 'function'){
  const origSetLayer = setLayer;
  window.setLayer = function(layer){
    origSetLayer(layer);
    if(pref.open) render(false);
  };
}
if(typeof loadProgress === 'function'){
  const origLoadProgress = loadProgress;
  window.loadProgress = async function(){
    await origLoadProgress();
    if(!pref.dismissed && !pref.open && typeof state !== 'undefined' && state.points.length){
      const done4 = ['Dungeon060','Dungeon061','Dungeon062','Dungeon063'].filter(id => {
        const pt = state.points.find(p => p.id === id);
        return pt && isDone(pt);
      }).length;
      if(done4 < 4 && state.layer === 'sky'){
        pref.regionId = 0;
        pref.open = true;
      }
    }
    if(pref.open) render(false);
  };
}

(function watchPanel(){
  const pn = document.getElementById('panel');
  if(!pn) return;
  const sync = () => document.body.classList.toggle('panel-open', !pn.hidden);
  sync();
  new MutationObserver(sync).observe(pn, { attributes: true, attributeFilter: ['hidden'] });
})();

const urlParams = new URLSearchParams(location.search);
const wantStepGuide = urlParams.get('stepguide');
const wantShrine = urlParams.get('shrine');

setTimeout(() => {
  if(IS_STANDALONE_ROUTE){
    pref.open = true;
    pref.collapsed = false;
    pref.dismissed = false;
    if(wantStepGuide && STEP_REGIONS[+wantStepGuide]){
      pref.regionId = +wantStepGuide;
      pref.activeId = pref.activeByRegion[pref.regionId] || null;
    }
    render(true);
    return;
  }
  if(wantStepGuide === '1'){
    window.StepGuide.open();
  } else if(wantStepGuide && STEP_REGIONS[+wantStepGuide]){
    window.StepGuide.openRegion(+wantStepGuide);
  } else if(pref.open){
    render(false);
  }
  if(wantShrine) openPointById(wantShrine);
}, IS_STANDALONE_ROUTE ? 320 : 900);
})();
