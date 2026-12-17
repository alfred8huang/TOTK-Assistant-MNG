'use strict';
// 第一批神庙 2.5D/3D 图解扩展模块（58 座：剩余 5 座 D 类 + 区域 1 剩余 4 座 A 类 + 剩余 49 座 B 类）
// 依赖 shrine-viz.js 导出的 window.ShrineVizLib
(function(){
const L = window.ShrineVizLib;
if(!L) return;
const {
  COMMON_DEFS, DEFS_3D, isoSlab, tagPill, altarGlyph, startGlyph, chestGlyph, stepBadge,
  shrineHall3D, construct3D, link3D, controllerHUD, logicChain3, register
} = L;

// ===== 辅助：D 类 2×2 实机越肩分镜卡片生成器 =====
function combatCard(id, n, x, y, title, keys, cue, stickLabel, drawScene){
  return `<g class="sv-node" data-sv-step="${n}" transform="translate(${x},${y})">
    <rect width="298" height="162" rx="14" fill="#091a28" stroke="rgba(244,217,140,.42)" stroke-width="1.4"/>
    <clipPath id="svC_${id}_${n}"><rect x="1" y="1" width="296" height="160" rx="13"/></clipPath>
    <g clip-path="url(#svC_${id}_${n})">
      ${shrineHall3D(298, 162, 74)}
      ${drawScene}
      <rect x="0" y="0" width="298" height="26" fill="rgba(5,14,24,.86)"/>
      <text x="12" y="17" fill="#fff6d4" font-size="11" font-weight="700">${title}</text>
      <text x="286" y="17" text-anchor="end" fill="#6ee7b7" font-size="10" font-weight="700">${keys}</text>
      <g transform="translate(8,108)">
        <rect width="84" height="22" rx="11" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.55)"/>
        <text x="42" y="14.5" text-anchor="middle" fill="#6ee7b7" font-size="9.2" font-weight="700">${stickLabel}</text>
      </g>
      <rect x="0" y="137" width="298" height="25" fill="rgba(5,14,24,.9)"/>
      <text x="149" y="153" text-anchor="middle" fill="#f4d98c" font-size="10" font-weight="600">${cue}</text>
    </g>
  </g>`;
}

// =========================================================================
// 一、剩余 5 座 D 类神庙（战斗的教导 · 全集 6/6 = 100%）
// =========================================================================

// 1. Dungeon123 — 1.3 欧亚米欧 · 战斗的教导 投掷的精髓
register('Dungeon123', {
  archetype: 'combat',
  stageLabel: '实机越肩分镜 · 素材投掷抛物线 & 按键 HUD',
  code: '1.3',
  title: '欧亚米欧神庙 · 战斗的教导 投掷的精髓',
  sub: '按住 R + 十字键 ▲ 选素材投掷 · 宝箱：炸弹花 ×3',
  badges: [['D 类 · 战斗教导','cyan'],['投掷抛物线 + 手柄 HUD','gold'],['🎁 炸弹花 ×3','mint']],
  combos: [
    {n:1, name:'拾取火焰果并进入投掷架势', keys:['A 拾取','按住 R'], when:'站在地面安全区对准高台'},
    {n:2, name:'切换为素材投掷（不扔武器）', keys:['按住 R','十字键 ▲','选火焰果'], when:'松开十字键后手中变为火焰果'},
    {n:3, name:'静止命中 + 移动停顿预判', keys:['右摇杆瞄准','松开 R'], when:'第二阶段等魔像左右停顿瞬间出手'}
  ],
  steps: [
    {n:1, title:'先采大厅火焰果，按住 R 进入投掷架势', desc:'在大厅地面采摘火焰果后面对高台上的兵队魔像，按住 R 键举起右手进入投掷准备状态（此时别急着松手，否则会把武器扔出去）。'},
    {n:2, title:'按住 R 不放 + 按十字键 ▲ 选中火焰果', desc:'保持按住 R，轻按十字键「▲」呼出素材快捷栏，用右摇杆选定「火焰果」，松开十字键后林克手中就会换成火焰果，屏幕上出现白色抛物线。'},
    {n:3, title:'第一发直击静止目标，第二发等横移停顿再松 R', desc:'第一阶段直接把抛物线落点压在魔像身上松开 R 命中；第二阶段魔像会在高台左右走动，等它走到端点停顿的一瞬间松开 R 即可过关，终点宝箱含「炸弹花 ×3」。'}
  ],
  tip: '<b>实战口诀：</b>只要养成「先按住 R → 再按 ▲ 选素材」的肌肉记忆，以后在野外扔光亮花种子、混乱花、烟雾蘑菇都不用消耗弓箭！',
  iso: (hi) => {
    const plat = `<polygon points="364,196 588,196 566,226 386,226" fill="#21465e" stroke="#6ee7b7" stroke-width="1.5"/>`;
    if(hi === 1){
      return `<svg viewBox="0 0 640 370" aria-label="步骤1 按住R进入投掷架势">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,148)}${plat}
        ${link3D(210,248,1.06)}${construct3D(476,144,0.92,true)}
        <circle cx="152" cy="274" r="9" fill="#ff6b5e" stroke="#f4d98c" stroke-width="2"/>
        <circle cx="174" cy="284" r="8" fill="#ff6b5e" stroke="#f4d98c" stroke-width="1.8"/>
        ${tagPill(162,250,'🔥 先摘地面火焰果','#ffd2aa','rgba(255,171,102,.85)')}
        ${tagPill(476,72,'高台兵队魔像（近战打不到）','#cceeff','rgba(143,216,255,.75)')}
        ${controllerHUD(16,264,{shoulder:'按住 R',stick:'center',btn:'A',note:'摘果后按住 R 不放'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">① 采火焰果 → 按住 R 进入投掷架势（别直接松开，先换素材）</text>
      </svg>`;
    }
    if(hi === 2){
      return `<svg viewBox="0 0 640 370" aria-label="步骤2 按住R加十字键上选火焰果">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,148)}${plat}
        ${link3D(210,248,1.06)}${construct3D(476,144,0.92,true)}
        <g transform="translate(262,158)">
          <rect x="-70" y="-26" width="140" height="52" rx="12" fill="rgba(5,14,24,.92)" stroke="#6ee7b7" stroke-width="1.8"/>
          <circle cx="-36" cy="0" r="14" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.2)"/>
          <circle cx="0" cy="0" r="16" fill="rgba(255,107,94,.28)" stroke="#f4d98c" stroke-width="2"/>
          <circle cx="0" cy="0" r="7" fill="#ff6b5e"/>
          <circle cx="36" cy="0" r="14" fill="rgba(255,255,255,.08)" stroke="rgba(255,255,255,.2)"/>
          <text y="-32" text-anchor="middle" fill="#b7f7db" font-size="10.5" font-weight="700">十字键 ▲ 选中火焰果</text>
        </g>
        <path d="M238,220 Q350,76 472,138" fill="none" stroke="#f4d98c" stroke-width="2.6" stroke-dasharray="6 4" marker-end="url(#svArrGold)"/>
        ${controllerHUD(16,264,{shoulder:'按住 R',stick:'center',dpad:'▲',btn:'',note:'按住 R + 十字键 ▲'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(110,231,183,.6)"/>
        <text x="320" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">② 保持按住 R + 按十字键 ▲ 选「火焰果」→ 出现抛物线</text>
      </svg>`;
    }
    if(hi === 3){
      return `<svg viewBox="0 0 640 370" aria-label="步骤3 瞄准抛物线并预判移动停顿投掷">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,148)}${plat}
        ${link3D(210,248,1.06)}
        <g opacity=".35">${construct3D(416,144,0.88,false)}</g>
        ${construct3D(520,144,0.92,true)}
        <path d="M428,176 L508,176" stroke="#8fd8ff" stroke-width="2.4" stroke-dasharray="4 3" marker-end="url(#svArrSky)"/>
        <path d="M238,220 Q374,64 516,138" fill="none" stroke="#ffab66" stroke-width="3.4" stroke-dasharray="7 4" marker-end="url(#svArrGold)"/>
        <circle cx="518" cy="140" r="26" fill="url(#svSparkHalo)"/>
        ${tagPill(506,82,'⚡ 等走到端点停顿一瞬松开 R！','#fff6d4','rgba(244,217,140,.95)')}
        ${controllerHUD(16,264,{shoulder:'松开 R',stick:'right',btn:'',note:'落点压身 → 松开 R'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">③ 静止直击 + 横移停顿补投 → 拿炸弹花 ×3 通关</text>
      </svg>`;
    }
    return `<svg viewBox="0 0 640 375" aria-label="欧亚米欧神庙 投掷教学实机分镜总览">
      ${COMMON_DEFS}${DEFS_3D}
      <rect width="640" height="375" fill="#06121d"/>
      <text x="320" y="23" text-anchor="middle" fill="#f7e8b8" font-size="12.5" font-weight="700">🎮 投掷的精髓 · 实机越肩分镜（点任意格切大图 + 手柄 HUD）</text>
      ${combatCard('123',1,16,36,'① 摘火焰果 + 按住 R','按住 R','👁️ 先采火焰果，按住 R 进入投掷姿态','按住 R 不放',`
        ${link3D(98,116,0.54)}${construct3D(224,78,0.48,true)}
        <circle cx="64" cy="126" r="5" fill="#ff6b5e" stroke="#f4d98c"/>
      `)}
      ${combatCard('123',2,326,36,'② 切换素材投掷','R + 十字键 ▲','👁️ 保持 R 不放，按 ▲ 选中火焰果','R + ▲ 选果',`
        ${link3D(98,116,0.54)}${construct3D(224,78,0.48,true)}
        <path d="M114,104 Q168,36 220,76" fill="none" stroke="#f4d98c" stroke-width="2" stroke-dasharray="4 3"/>
      `)}
      ${combatCard('123',3,16,206,'③ 预判停顿松开 R','松开 R 投掷','👁️ 二阶段等魔像左右停顿瞬间出手','瞄准松 R',`
        ${link3D(98,116,0.54)}${construct3D(228,78,0.48,true)}
        <path d="M114,104 Q170,32 224,76" fill="none" stroke="#ffab66" stroke-width="2.6" marker-end="url(#svArrGold)"/>
        <circle cx="224" cy="76" r="14" fill="url(#svSparkHalo)"/>
      `)}
      <g transform="translate(326,206)">
        <rect width="298" height="162" rx="14" fill="rgba(110,231,183,.07)" stroke="rgba(110,231,183,.45)" stroke-width="1.4"/>
        <text x="149" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">🎯 实战进阶提示</text>
        <text x="20" y="64" fill="#eef5f7" font-size="10.5">• 按住 R 后再按 ▲ 不会误扔手里的武器</text>
        <text x="20" y="88" fill="#eef5f7" font-size="10.5">• 二阶段魔像只走固定左右两步，等停顿必中</text>
        <text x="20" y="112" fill="#f4d98c" font-size="10.5">• 终点宝箱奖励：💣 炸弹花 ×3</text>
        <text x="20" y="138" fill="#8fd8ff" font-size="10">点击任意分镜卡可放大看手柄按键细节</text>
      </g>
    </svg>`;
  },
  diagram: null
});

// 2. Dungeon121 — 2.2 塔乌恩喜悠 · 战斗的教导 弓箭的精髓（空中子弹时间）
register('Dungeon121', {
  archetype: 'combat',
  stageLabel: '实机越肩分镜 · 空中林克时间连射 HUD',
  code: '2.2',
  title: '塔乌恩喜悠神庙 · 战斗的教导 弓箭的精髓',
  sub: '上升气流开伞 + 空中按住 ZR 子弹时间 · 宝箱：魔像之刚弓',
  badges: [['D 类 · 战斗教导','cyan'],['空中林克时间 HUD','gold'],['🎁 魔像之刚弓','mint']],
  combos: [
    {n:1, name:'跳进上升气流展开滑翔伞', keys:['X 跳起','空中再按 X'], when:'站进中央青色风柱升到高空'},
    {n:2, name:'空中拉弓触发林克时间', keys:['空中按住 ZR'], when:'时间大幅变慢 · 盯绿色精力条'},
    {n:3, name:'慢动作点射 3 只魔像', keys:['右摇杆微调','松开 ZR'], when:'精力快见底先落地回满再起飞'}
  ],
  steps: [
    {n:1, title:'外部勇气试炼入场 + 跳入中央上升气流', desc:'在空岛触碰纹章跳下穿过所有绿圈解锁神庙。进神庙后直接走入大厅中央的强上升气流，按 X 起跳再按 X 展开滑翔伞升至高空。'},
    {n:2, title:'在高空按住 ZR 拉弓 → 触发空中子弹时间', desc:'浮空期间直接按住 ZR 拉弓，世界瞬间进入慢动作（空中林克时间），此时瞄准会极其轻松，但会持续消耗绿色精力条。'},
    {n:3, title:'连续射倒 3 只兵队魔像 → 领魔像之刚弓', desc:'在慢动作下逐个瞄准 3 只魔像松开 ZR 射击；若精力快耗尽，松开 ZR 落地秒回精力再进气流起飞补射，全灭后拿「魔像之刚弓」。'}
  ],
  tip: '<b>实战口诀：</b>空中林克时间是《王国之泪》最强输出手段！只要有高度差（跳台、火箭盾、上升气流），空中按住 ZR 就能把任何移动目标变成慢动作靶子。',
  iso: (hi) => {
    const wind = `<g stroke="rgba(110,231,183,.5)" stroke-width="2" fill="none" stroke-dasharray="8 6">
      <path d="M168,350 Q154,250 176,120"/><path d="M210,350 Q224,250 202,110"/><path d="M248,350 Q236,260 254,130"/>
    </g>`;
    if(hi === 1){
      return `<svg viewBox="0 0 640 370" aria-label="步骤1 上升气流开滑翔伞升空">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,170)}${wind}
        ${link3D(208,166,0.98,{glider:true})}
        <path d="M208,292 L208,224" stroke="#6ee7b7" stroke-width="3.6" stroke-dasharray="6 3" marker-end="url(#svArrMint)"/>
        ${tagPill(208,82,'🌬️ 进风柱按 X → 再按 X 开滑翔伞升空','#b7f7db','rgba(110,231,183,.9)')}
        ${construct3D(458,236,0.78,false)}${construct3D(540,214,0.72,false)}
        ${controllerHUD(16,264,{shoulder:'滑翔中',stick:'up',btn:'X',note:'连按两次 X 开伞升空'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">① 走入中央上升气流 → 跳起按 X 展开滑翔伞升至制高点</text>
      </svg>`;
    }
    if(hi === 2){
      return `<svg viewBox="0 0 640 370" aria-label="步骤2 空中按住ZR触发子弹时间">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,170)}
        <rect width="640" height="370" fill="rgba(143,216,255,.08)"/>
        ${link3D(214,158,1.02,{bow:true})}
        <g transform="translate(132,146)">
          <circle r="20" fill="rgba(5,14,24,.9)" stroke="rgba(255,255,255,.2)" stroke-width="4"/>
          <path d="M0,-20 A20,20 0 1,1 -16,12" fill="none" stroke="#6ee7b7" stroke-width="4.5" stroke-linecap="round"/>
          <text y="4" text-anchor="middle" fill="#b7f7db" font-size="9" font-weight="700">精力</text>
        </g>
        <line x1="258" y1="156" x2="454" y2="210" stroke="#f4d98c" stroke-width="2.4" stroke-dasharray="6 4" marker-end="url(#svArrGold)"/>
        ${construct3D(468,236,0.88,true)}
        <circle cx="468" cy="212" r="20" fill="none" stroke="#f4d98c" stroke-width="2"/>
        ${tagPill(358,114,'⏱️ 空中按住 ZR = 全场慢动作林克时间！','#fff6d4','rgba(244,217,140,.95)')}
        ${controllerHUD(16,264,{shoulder:'按住 ZR',stick:'center',btn:'',note:'空中拉弓触发子弹时间'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(110,231,183,.6)"/>
        <text x="320" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">② 浮空期间直接按住 ZR 拉弓 → 慢动作精确锁定目标</text>
      </svg>`;
    }
    if(hi === 3){
      return `<svg viewBox="0 0 640 370" aria-label="步骤3 空中连射3只魔像">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,170)}
        ${link3D(196,156,0.98,{bow:true})}
        ${construct3D(390,232,0.78,true)}${construct3D(478,214,0.74,true)}${construct3D(556,242,0.8,true)}
        <line x1="242" y1="156" x2="386" y2="206" stroke="#6ee7b7" stroke-width="2.4" marker-end="url(#svArrMint)"/>
        <line x1="242" y1="156" x2="474" y2="192" stroke="#f4d98c" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#svArrGold)"/>
        <line x1="242" y1="156" x2="550" y2="216" stroke="#8fd8ff" stroke-width="1.8" stroke-dasharray="5 3" marker-end="url(#svArrSky)"/>
        ${tagPill(472,118,'🏹 慢动作逐个点杀 3 只（没精力就落地回满再飞）','#b7f7db','rgba(110,231,183,.9)')}
        ${controllerHUD(16,264,{shoulder:'松开 ZR',stick:'center',btn:'',note:'瞄准青眼 → 松开 ZR'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">③ 空中连射清除 3 只兵队魔像 → 终点领魔像之刚弓</text>
      </svg>`;
    }
    return `<svg viewBox="0 0 640 375" aria-label="塔乌恩喜悠神庙 空中弓箭林克时间总览">
      ${COMMON_DEFS}${DEFS_3D}
      <rect width="640" height="375" fill="#06121d"/>
      <text x="320" y="23" text-anchor="middle" fill="#f7e8b8" font-size="12.5" font-weight="700">🎮 空中弓箭林克时间 · 实机越肩分镜（点任意格切大图 + 手柄 HUD）</text>
      ${combatCard('121',1,16,36,'① 上升气流开伞','X → X','👁️ 进青色风柱连按 X 升至高空','连按 X 开伞',`
        ${link3D(102,82,0.5,{glider:true})}${construct3D(224,108,0.44,false)}
        <path d="M102,134 L102,106" stroke="#6ee7b7" stroke-width="2.4" marker-end="url(#svArrMint)"/>
      `)}
      ${combatCard('121',2,326,36,'② 空中按住 ZR 慢动作','空中按住 ZR','👁️ 浮空直接拉弓 → 触发子弹时间','空中按住 ZR',`
        ${link3D(102,78,0.5,{bow:true})}${construct3D(224,104,0.46,true)}
        <line x1="126" y1="78" x2="218" y2="92" stroke="#f4d98c" stroke-width="2" stroke-dasharray="4 3"/>
      `)}
      ${combatCard('121',3,16,206,'③ 点射清除 3 只魔像','瞄准松开 ZR','👁️ 精力见底先落地回满再起飞补射','连射 3 目标',`
        ${link3D(90,78,0.48,{bow:true})}
        ${construct3D(186,104,0.4,true)}${construct3D(232,96,0.38,true)}${construct3D(268,110,0.4,true)}
        <line x1="112" y1="78" x2="226" y2="86" stroke="#6ee7b7" stroke-width="2" marker-end="url(#svArrMint)"/>
      `)}
      <g transform="translate(326,206)">
        <rect width="298" height="162" rx="14" fill="rgba(110,231,183,.07)" stroke="rgba(110,231,183,.45)" stroke-width="1.4"/>
        <text x="149" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">🎯 进庙前 & 实战要点</text>
        <text x="20" y="64" fill="#eef5f7" font-size="10.5">• 外部：空岛摸纹章跳下穿完所有绿圈解锁神庙</text>
        <text x="20" y="88" fill="#eef5f7" font-size="10.5">• 瞄准青眼爆头伤害翻倍，一箭即可打出大硬直</text>
        <text x="20" y="112" fill="#f4d98c" font-size="10.5">• 终点宝箱奖励：🏹 魔像之刚弓</text>
        <text x="20" y="138" fill="#8fd8ff" font-size="10">点击任意分镜卡可切全屏细看手柄操作</text>
      </g>
    </svg>`;
  },
  diagram: null
});

// 3. Dungeon126 — 2.5 马克鲁奇萨 · 战斗的教导 弓箭的精髓（爆头弱点）
register('Dungeon126', {
  archetype: 'combat',
  stageLabel: '实机越肩分镜 · 青眼爆头弱点 & 陀螺仪微调 HUD',
  code: '2.5',
  title: '马克鲁奇萨神庙 · 战斗的教导 弓箭的精髓',
  sub: '按住 ZR 瞄准青眼爆头 · 宝箱：魔像之强弓',
  badges: [['D 类 · 战斗教导','cyan'],['爆头弱点 + 预判 HUD','gold'],['🎁 魔像之强弓','mint']],
  combos: [
    {n:1, name:'按住 ZR 举弓进入瞄准视角', keys:['按住 ZR'], when:'保持中距离，可开启体感微调'},
    {n:2, name:'准星套准发光青眼（暴击弱点）', keys:['右摇杆 / 体感','松开 ZR'], when:'命中头部会触发清脆「叮」暴击音效'},
    {n:3, name:'二阶段横移目标预判爆头', keys:['预瞄停顿点','松开 ZR'], when:'等魔像走步停顿一瞬松弦必中'}
  ],
  steps: [
    {n:1, title:'按住 ZR 拉弓瞄准兵队魔像的发光青眼', desc:'站在场地中段按住 ZR 拉满弓弦，用右摇杆（或 Switch 陀螺仪体感微调）将白色准星精准套在兵队魔像头部的发光青眼上。'},
    {n:2, title:'松开 ZR 命中头部触发双倍暴击与硬直', desc:'松开 ZR 放箭，命中头部弱点会响起清脆的「叮」暴击声并瞬间打跪魔像（射中身体不算通过教学）。'},
    {n:3, title:'二阶段预瞄停顿点再补一次爆头通关', desc:'第二阶段魔像会左右横移，不用追着准星猛甩——把准星提前架在它横移路径的停顿点上，等它走进准星停下瞬间松开 ZR 即可通关，拿「魔像之强弓」。'}
  ],
  tip: '<b>实战口诀：</b>爆头（Headshot）不仅伤害翻倍，还能强制打断人马、猪猪、魔像的蓄力攻击；移动目标用「等它走进准星」比「追着它甩准星」稳得多。',
  iso: (hi) => {
    const reticle = (x, y) => `<g transform="translate(${x},${y})">
      <circle r="18" fill="none" stroke="#f4d98c" stroke-width="2" stroke-dasharray="6 4"/>
      <line x1="-24" y1="0" x2="-10" y2="0" stroke="#f4d98c" stroke-width="1.6"/>
      <line x1="10" y1="0" x2="24" y2="0" stroke="#f4d98c" stroke-width="1.6"/>
      <line x1="0" y1="-24" x2="0" y2="-10" stroke="#f4d98c" stroke-width="1.6"/>
      <line x1="0" y1="10" x2="0" y2="24" stroke="#f4d98c" stroke-width="1.6"/>
      <circle r="3" fill="#6ee7b7"/>
    </g>`;
    if(hi === 1){
      return `<svg viewBox="0 0 640 370" aria-label="步骤1 拉弓瞄准青眼弱点">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,152)}
        ${link3D(216,244,1.06,{bow:true})}${construct3D(456,184,1.06,true)}
        <line x1="264" y1="240" x2="444" y2="156" stroke="#f4d98c" stroke-width="2.2" stroke-dasharray="6 4" marker-end="url(#svArrGold)"/>
        ${reticle(456,154)}
        ${tagPill(456,94,'🎯 准星套准头部发光青眼（射身体不算）','#fff6d4','rgba(244,217,140,.95)')}
        ${controllerHUD(16,264,{shoulder:'按住 ZR',stick:'center',btn:'',note:'拉满弓弦瞄准头部'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">① 按住 ZR 拉弓 → 用右摇杆 / 体感将准星稳稳套住青眼</text>
      </svg>`;
    }
    if(hi === 2){
      return `<svg viewBox="0 0 640 370" aria-label="步骤2 爆头暴击与硬直">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,152)}
        ${link3D(216,244,1.06,{bow:true})}${construct3D(456,184,1.06,true,true)}
        <line x1="264" y1="240" x2="446" y2="156" stroke="#6ee7b7" stroke-width="3.2" marker-end="url(#svArrMint)"/>
        <circle cx="456" cy="154" r="30" fill="url(#svSparkHalo)"/>
        ${tagPill(456,96,'⚡「叮！」爆头双倍暴击 + 强制打跪！','#b7f7db','rgba(110,231,183,.95)')}
        ${controllerHUD(16,264,{shoulder:'松开 ZR',stick:'center',btn:'',note:'放箭爆头触发硬直'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(110,231,183,.6)"/>
        <text x="320" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">② 松开 ZR 放箭 → 命中发光青眼瞬间暴击破防</text>
      </svg>`;
    }
    if(hi === 3){
      return `<svg viewBox="0 0 640 370" aria-label="步骤3 横移魔像预瞄爆头">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,152)}
        ${link3D(216,244,1.06,{bow:true})}
        <g opacity=".35">${construct3D(390,184,0.98,false)}</g>
        ${construct3D(504,184,1.04,true)}
        <path d="M402,226 L490,226" stroke="#8fd8ff" stroke-width="2.4" stroke-dasharray="4 3" marker-end="url(#svArrSky)"/>
        ${reticle(504,154)}
        <line x1="264" y1="240" x2="494" y2="156" stroke="#f4d98c" stroke-width="2.6" stroke-dasharray="6 3" marker-end="url(#svArrGold)"/>
        ${tagPill(474,94,'👁️ 准星提前架在停顿点，等它走过来再松 ZR','#fff6d4','rgba(244,217,140,.95)')}
        ${controllerHUD(16,264,{shoulder:'松开 ZR',stick:'right',btn:'',note:'预瞄停顿点松弦'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">③ 二阶段移动靶：守株待兔预瞄停顿点 → 终点领魔像之强弓</text>
      </svg>`;
    }
    return `<svg viewBox="0 0 640 375" aria-label="马克鲁奇萨神庙 弓箭爆头分镜总览">
      ${COMMON_DEFS}${DEFS_3D}
      <rect width="640" height="375" fill="#06121d"/>
      <text x="320" y="23" text-anchor="middle" fill="#f7e8b8" font-size="12.5" font-weight="700">🎮 弓箭爆头的精髓 · 实机越肩分镜（点任意格切大图 + 手柄 HUD）</text>
      ${combatCard('126',1,16,36,'① 按住 ZR 瞄准青眼','按住 ZR','👁️ 准星套准头部发光青眼','按住 ZR 瞄准',`
        ${link3D(94,114,0.54,{bow:true})}${construct3D(222,88,0.54,true)}
        <circle cx="222" cy="72" r="10" fill="none" stroke="#f4d98c" stroke-width="1.5"/>
      `)}
      ${combatCard('126',2,326,36,'② 放箭暴击打跪','松开 ZR','👁️ 听清脆「叮」声即爆头成功','松开 ZR 暴击',`
        ${link3D(94,114,0.54,{bow:true})}${construct3D(222,88,0.54,true,true)}
        <circle cx="222" cy="72" r="14" fill="url(#svSparkHalo)"/>
      `)}
      ${combatCard('126',3,16,206,'③ 预瞄横移停顿点','守点松 ZR','👁️ 不必猛追目标，架点等它停下','预瞄松 ZR',`
        ${link3D(94,114,0.54,{bow:true})}${construct3D(232,88,0.54,true)}
        <line x1="120" y1="112" x2="226" y2="74" stroke="#f4d98c" stroke-width="2" stroke-dasharray="4 3"/>
      `)}
      <g transform="translate(326,206)">
        <rect width="298" height="162" rx="14" fill="rgba(110,231,183,.07)" stroke="rgba(110,231,183,.45)" stroke-width="1.4"/>
        <text x="149" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">🎯 爆头小技巧</text>
        <text x="20" y="64" fill="#eef5f7" font-size="10.5">• 建议在设置里开启「陀螺仪瞄准」，微调极准</text>
        <text x="20" y="88" fill="#eef5f7" font-size="10.5">• 附着「蝙蝠眼珠」可自动追踪爆头（野外逃课）</text>
        <text x="20" y="112" fill="#f4d98c" font-size="10.5">• 终点宝箱奖励：🏹 魔像之强弓</text>
        <text x="20" y="138" fill="#8fd8ff" font-size="10">点击任意分镜卡放大查看准星落点</text>
      </g>
    </svg>`;
  },
  diagram: null
});

// 4. Dungeon122 — 5.7 艾修世 · 战斗的指导 盾的精髓（远程弹反）
register('Dungeon122', {
  archetype: 'combat',
  stageLabel: '实机越肩分镜 · 远程光弹盾反关键帧 HUD',
  code: '5.7',
  title: '艾修世神庙 · 战斗的指导 盾的精髓',
  sub: '按住 ZL 举盾 + 光弹快触盾瞬间按 A 反弹 · 宝箱：左纳尼乌姆之坚盾',
  badges: [['D 类 · 战斗教导','cyan'],['远程盾反关键帧 HUD','gold'],['🎁 左纳尼乌姆之坚盾','mint']],
  combos: [
    {n:1, name:'按住 ZL 举盾正对魔像', keys:['按住 ZL'], when:'原地站稳，不要左右晃动'},
    {n:2, name:'盯住飞来的火球 / 光弹', keys:['按住 ZL','等待逼近'], when:'光弹在半空飞行时别急着按 A'},
    {n:3, name:'贴盾前一瞬按 A 弹回', keys:['按住 ZL','按 A 推盾'], when:'光弹距盾面约 1~2 步时按 A 原路弹回'}
  ],
  steps: [
    {n:1, title:'按住 ZL 锁定并举盾，正对远处魔像站稳', desc:'进大厅按住 ZL 举盾锁定对面高台/中场的兵队魔像。保持身体正面朝向来弹方向，左摇杆回中不动。'},
    {n:2, title:'看清魔像发射的远程火球/火焰弹飞行轨迹', desc:'魔像会朝你发射远程火焰弹。飞行前段千万别急着按 A（太早推盾会挥空挨打），盯住光弹逼近盾面的距离。'},
    {n:3, title:'光弹快碰到盾面的瞬间按 A → 原路反弹击杀', desc:'当远程攻击飞到距离盾牌约 1~2 步、即将触盾的一刹那按下 A 键推盾，即可完美弹回命中魔像，连续反弹两次通关，终点宝箱含「左纳尼乌姆之坚盾」。'}
  ],
  tip: '<b>盾反手感口诀：</b>盾牌反弹远程攻击不消耗盾牌耐久！距离越远越容易看清飞行节奏，宁可多等半拍盯紧贴盾瞬间，也不要一见起手就按 A。',
  iso: (hi) => {
    if(hi === 1){
      return `<svg viewBox="0 0 640 370" aria-label="步骤1 按住ZL举盾锁定">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,152)}
        ${link3D(226,244,1.1,{parry:true})}${construct3D(472,184,1.02,true)}
        <circle cx="430" cy="186" r="14" fill="rgba(255,107,94,.45)" stroke="#ffab66" stroke-width="2"/>
        ${tagPill(446,112,'1. 敌方开始蓄力准备发射远程弹','#cceeff','rgba(143,216,255,.8)')}
        ${tagPill(226,158,'按住 ZL 举盾站稳（左摇杆不动）','#f7e8b8','rgba(244,217,140,.8)')}
        ${controllerHUD(16,264,{shoulder:'按住 ZL',stick:'center',btn:'',note:'举盾锁定 · 稳住别动'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">① 按住 ZL 锁定举盾，正对魔像等待远程光弹飞来</text>
      </svg>`;
    }
    if(hi === 2){
      return `<svg viewBox="0 0 640 370" aria-label="步骤2 等待光弹飞近盾面">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,152)}
        ${link3D(226,244,1.1,{parry:true})}${construct3D(472,184,1.02,true)}
        <line x1="436" y1="190" x2="352" y2="212" stroke="#ff6b5e" stroke-width="4" stroke-dasharray="6 4"/>
        <circle cx="348" cy="214" r="14" fill="#ff6b5e" stroke="#f4d98c" stroke-width="2"/>
        ${tagPill(356,162,'⏳ 半空飞行中：太早按 A 会空推✕','#ffd2aa','rgba(255,171,102,.85)')}
        ${controllerHUD(16,264,{shoulder:'按住 ZL',stick:'center',btn:'',note:'盯紧飞弹逼近盾面'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">② 盯住远程攻击飞行轨迹：半空忍住别按，等它贴近盾牌</text>
      </svg>`;
    }
    if(hi === 3){
      return `<svg viewBox="0 0 640 370" aria-label="步骤3 贴盾瞬间按A反弹">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,152)}
        ${link3D(226,244,1.1,{parry:true})}${construct3D(472,184,1.02,true,true)}
        <circle cx="274" cy="232" r="34" fill="url(#svSparkHalo)"/>
        <circle cx="274" cy="232" r="18" fill="none" stroke="#6ee7b7" stroke-width="2.8"/>
        <line x1="288" y1="226" x2="452" y2="184" stroke="#6ee7b7" stroke-width="4.2" marker-end="url(#svArrMint)"/>
        ${tagPill(286,166,'⚡ 就在贴盾前一瞬按 A 原路弹回！','#b7f7db','rgba(110,231,183,.95)')}
        ${controllerHUD(16,264,{shoulder:'按住 ZL',stick:'center',btn:'A',note:'触盾一瞬按 A 弹反'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(110,231,183,.6)"/>
        <text x="320" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">③ 触盾前一瞬按 A 完美反弹 → 终点领左纳尼乌姆之坚盾</text>
      </svg>`;
    }
    return `<svg viewBox="0 0 640 375" aria-label="艾修世神庙 盾反远程攻击分镜总览">
      ${COMMON_DEFS}${DEFS_3D}
      <rect width="640" height="375" fill="#06121d"/>
      <text x="320" y="23" text-anchor="middle" fill="#f7e8b8" font-size="12.5" font-weight="700">🎮 盾的精髓（远程弹反）· 实机越肩分镜（点任意格切大图 + 手柄 HUD）</text>
      ${combatCard('122',1,16,36,'① 按住 ZL 举盾站稳','按住 ZL','👁️ 正对敌人站稳，左摇杆不动','按住 ZL',`
        ${link3D(104,112,0.56,{parry:true})}${construct3D(226,86,0.54,true)}
      `)}
      ${combatCard('122',2,326,36,'② 忍住别太早按 A','观察飞弹','👁️ 飞弹在半空先别推盾，等贴近','等飞弹贴近',`
        ${link3D(104,112,0.56,{parry:true})}${construct3D(226,86,0.54,true)}
        <circle cx="168" cy="100" r="8" fill="#ff6b5e" stroke="#f4d98c"/>
      `)}
      ${combatCard('122',3,16,206,'③ 触盾一瞬按 A 反弹','ZL + A','⚡ 距盾 1 步瞬间按 A 原路弹回','触盾按 A',`
        ${link3D(104,112,0.56,{parry:true})}${construct3D(226,86,0.54,true,true)}
        <circle cx="132" cy="108" r="16" fill="url(#svSparkHalo)"/>
        <line x1="140" y1="106" x2="216" y2="86" stroke="#6ee7b7" stroke-width="2.6" marker-end="url(#svArrMint)"/>
      `)}
      <g transform="translate(326,206)">
        <rect width="298" height="162" rx="14" fill="rgba(110,231,183,.07)" stroke="rgba(110,231,183,.45)" stroke-width="1.4"/>
        <text x="149" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">🛡️ 盾反省心提示</text>
        <text x="20" y="64" fill="#eef5f7" font-size="10.5">• 完美盾反不掉盾牌耐久，用破木盾也能弹</text>
        <text x="20" y="88" fill="#eef5f7" font-size="10.5">• 稍微站远两步能给自己更充裕的反应时间</text>
        <text x="20" y="112" fill="#f4d98c" font-size="10.5">• 终点宝箱奖励：🛡️ 左纳尼乌姆之坚盾</text>
        <text x="20" y="138" fill="#8fd8ff" font-size="10">点击任意分镜卡放大查看触盾判定距离</text>
      </g>
    </svg>`;
  },
  diagram: null
});

// 5. Dungeon129 — 8.4 希纳塔尼卡卡 · 战斗的教导 偷袭的精髓（潜行背刺）
register('Dungeon129', {
  archetype: 'combat',
  stageLabel: '实机越肩分镜 · L3 蹲行绕背 & Y 偷袭 HUD',
  code: '8.4',
  title: '希纳塔尼卡卡神庙 · 战斗的教导 偷袭的精髓',
  sub: '按下左摇杆 L3 蹲下消音 → 绕背按 Y 偷袭 · 宝箱：潜行药',
  badges: [['D 类 · 战斗教导','cyan'],['潜行绕背 + 手柄 HUD','gold'],['🎁 潜行药','mint']],
  combos: [
    {n:1, name:'按下左摇杆进入蹲下潜行', keys:['按下左摇杆 (L3)'], when:'右下角噪音波形缩成平直线'},
    {n:2, name:'贴石柱掩体悄悄绕到背后', keys:['轻推左摇杆'], when:'避开魔像正前方视野，勿按 B 疾跑'},
    {n:3, name:'贴近背后触发「偷袭」一击必杀', keys:['按 Y 偷袭'], when:'屏幕下方弹出「Y 偷袭」提示瞬间按下'}
  ],
  steps: [
    {n:1, title:'按下左摇杆（L3）蹲下消音', desc:'垂直按下左摇杆（L3）让林克蹲下移动，此时脚步噪音降到最低，注意全程不要按 B 加速跑或跳跃，否则会惊动魔像。'},
    {n:2, title:'借石柱与挡板绕开视线，摸到魔像正后方', desc:'第一阶段魔像背对静止，直接蹲行贴近；第二阶段魔像会沿石柱来回巡逻，贴着掩体等它转身背对你时再轻推摇杆尾随上前。'},
    {n:3, title:'看到「Y 偷袭」提示立刻按 Y 完成背刺', desc:'贴近魔像背后约半步距离，画面弹出「Y 偷袭」按键提示时立刻按 Y 打出 8 倍超高伤害一击秒杀，通过两轮后拿宝箱「潜行药」。'}
  ],
  tip: '<b>实战口诀：</b>偷袭（背刺）拥有全游戏最高的 <b>8 倍伤害倍率</b>！野外配合「烟雾蘑菇」在怪物脚下制造烟雾，不用绕背也能直接正面连续按 Y 偷袭清营地。',
  iso: (hi) => {
    if(hi === 1){
      return `<svg viewBox="0 0 640 370" aria-label="步骤1 按下L3蹲下消音">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,152)}
        ${link3D(214,256,1.06,{crouch:true})}${construct3D(466,184,0.96,false,false,true)}
        <g transform="translate(544,296)">
          <rect x="-66" y="-26" width="132" height="46" rx="12" fill="rgba(5,14,24,.9)" stroke="#6ee7b7"/>
          <path d="M-46,0 L-16,0 Q0,-4 16,0 L46,0" fill="none" stroke="#6ee7b7" stroke-width="2.2"/>
          <text y="-10" text-anchor="middle" fill="#b7f7db" font-size="9.5" font-weight="700">🔇 噪音波形极低</text>
        </g>
        ${tagPill(214,174,'按下左摇杆 L3 蹲下（切勿按 B 跑）','#b7f7db','rgba(110,231,183,.9)')}
        ${controllerHUD(16,264,{shoulder:'静音潜行',stick:'center',pressL3:true,btn:'',note:'垂直按下 L3 蹲下'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">① 垂直按下左摇杆 L3 蹲下消音 → 保持静步接近</text>
      </svg>`;
    }
    if(hi === 2){
      return `<svg viewBox="0 0 640 370" aria-label="步骤2 贴掩体绕开视野摸背">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,152)}
        <!-- 掩体石柱 -->
        <rect x="292" y="132" width="54" height="148" rx="6" fill="#213c50" stroke="#8fd8ff" stroke-width="1.6"/>
        <text x="319" y="210" text-anchor="middle" fill="#cceeff" font-size="10" font-weight="700">掩体</text>
        <!-- 魔像前方红色视野扇区（背对玩家） -->
        <path d="M476,168 L596,134 L596,214 Z" fill="rgba(255,107,94,.22)" stroke="rgba(255,107,94,.55)" stroke-dasharray="4 3"/>
        <text x="556" y="178" fill="#ffb8b0" font-size="9.5" text-anchor="middle">敌方视野</text>
        ${link3D(216,256,1.02,{crouch:true})}${construct3D(468,184,0.98,false,false,true)}
        <path d="M248,256 Q348,286 426,212" fill="none" stroke="#6ee7b7" stroke-width="3.2" stroke-dasharray="6 4" marker-end="url(#svArrMint)"/>
        ${tagPill(368,288,'贴掩体绕到魔像背身盲区','#b7f7db','rgba(110,231,183,.9)')}
        ${controllerHUD(16,264,{shoulder:'保持蹲下',stick:'right',btn:'',note:'轻推左摇杆悄悄绕背'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
        <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">② 借石柱卡视野，等二阶段魔像转身背对你时轻推摇杆尾随</text>
      </svg>`;
    }
    if(hi === 3){
      return `<svg viewBox="0 0 640 370" aria-label="步骤3 贴近背后按Y偷袭">
        ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640,370,152)}
        ${link3D(376,226,1.04,{crouch:true})}${construct3D(454,192,1.04,false,true,true)}
        <circle cx="430" cy="196" r="28" fill="url(#svSparkHalo)"/>
        <g transform="translate(414,118)">
          <rect x="-56" y="-18" width="112" height="36" rx="18" fill="rgba(5,14,24,.94)" stroke="#6ee7b7" stroke-width="2"/>
          <circle cx="-26" cy="0" r="11" fill="#6ee7b7"/><text x="-26" y="4" text-anchor="middle" fill="#072219" font-size="11" font-weight="700">Y</text>
          <text x="16" y="4" text-anchor="middle" fill="#fff6d4" font-size="12" font-weight="700">偷袭 8×</text>
        </g>
        ${controllerHUD(16,264,{shoulder:'贴近背后',stick:'center',btn:'Y',note:'弹出提示立刻按 Y'})}
        <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(110,231,183,.6)"/>
        <text x="320" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">③ 贴近背后弹出「Y 偷袭」瞬间按下 → 8 倍暴击通关拿潜行药</text>
      </svg>`;
    }
    return `<svg viewBox="0 0 640 375" aria-label="希纳塔尼卡卡神庙 偷袭分镜总览">
      ${COMMON_DEFS}${DEFS_3D}
      <rect width="640" height="375" fill="#06121d"/>
      <text x="320" y="23" text-anchor="middle" fill="#f7e8b8" font-size="12.5" font-weight="700">🎮 偷袭的精髓（潜行背刺）· 实机越肩分镜（点任意格切大图 + 手柄 HUD）</text>
      ${combatCard('129',1,16,36,'① 按下 L3 蹲下消音','按下 L3','👁️ 蹲下移动消音，切勿按 B 疾跑','按下 L3 蹲下',`
        ${link3D(98,118,0.52,{crouch:true})}${construct3D(224,86,0.5,false,false,true)}
      `)}
      ${combatCard('129',2,326,36,'② 借石柱掩体绕背','轻推左摇杆','👁️ 避开前方红区，等转身再尾随','贴掩体绕背',`
        <rect x="136" y="64" width="24" height="70" rx="4" fill="#213c50" stroke="#8fd8ff"/>
        ${link3D(92,118,0.5,{crouch:true})}${construct3D(222,86,0.5,false,false,true)}
        <path d="M112,120 Q164,132 198,98" fill="none" stroke="#6ee7b7" stroke-width="2" stroke-dasharray="4 3"/>
      `)}
      ${combatCard('129',3,16,206,'③ 贴背按 Y 一击秒杀','按 Y 偷袭','⚡ 弹出「Y 偷袭」瞬间按 Y（8倍伤）','贴背按 Y',`
        ${link3D(172,106,0.52,{crouch:true})}${construct3D(214,90,0.52,false,true,true)}
        <circle cx="200" cy="92" r="14" fill="url(#svSparkHalo)"/>
      `)}
      <g transform="translate(326,206)">
        <rect width="298" height="162" rx="14" fill="rgba(110,231,183,.07)" stroke="rgba(110,231,183,.45)" stroke-width="1.4"/>
        <text x="149" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">🥷 偷袭实战进阶</text>
        <text x="20" y="64" fill="#eef5f7" font-size="10.5">• 潜行偷袭享有全游戏最高的 8 倍伤害加成</text>
        <text x="20" y="88" fill="#eef5f7" font-size="10.5">• 野外扔烟雾蘑菇可直接正面无限偷袭清怪</text>
        <text x="20" y="112" fill="#f4d98c" font-size="10.5">• 终点宝箱奖励：🧪 潜行药</text>
        <text x="20" y="138" fill="#8fd8ff" font-size="10">点击任意分镜卡放大看掩体绕背路线</text>
      </g>
    </svg>`;
  },
  diagram: null
});

// =========================================================================
// 二、区域 1 监视堡垒 剩余 4 座 A 类神庙（→ R1 7/7 = 100%）
// =========================================================================

// 1. Dungeon010 — 1.4 世鲁塔波马奇 · 支撑之形
register('Dungeon010', {
  archetype: 'puzzle',
  stageLabel: '2.5D 立体结构图 · 支点搭桥 & 倒转拿宝箱',
  code: '1.4',
  title: '世鲁塔波马奇神庙 · 支撑之形',
  sub: '石板支点 / 倒U形跨刺 + 倒转升空 · 宝箱：魔法杖',
  badges: [['A 类 · 机关解谜','mint'],['究极手 + 倒转乾坤','gold'],['🎁 魔法杖','cyan']],
  steps: [
    {n:1, title:'第一关：将方形石板架在双柱之间平铺过沟', desc:'用究极手抓起石板，利用前方中央突起支点或双柱架稳做成简易桥面直接走过第一处断崖。'},
    {n:2, title:'第二关：粘成「门字形 / 倒 U 型」跨过尖刺 + 倒转拿宝箱', desc:'把两块石板与方柱粘成稳固桥架跨过中间窄柱/尖刺区；拿上层平台宝箱（魔法杖）时，在尖刺旁用究极手把石板尽量举高停留 2 秒再放下，站上石板发动「倒转乾坤」直接升上二层！'},
    {n:3, title:'终局高台：双板粘成「L / 倒 U」勾住高台边缘攀登', desc:'将石板拼成带折角的结构，像梯子或挂钩一样稳稳架在终点高台边缘，顺着斜面走上去抵达祭坛。'}
  ],
  tip: '<b>万能逃课技巧：</b>「究极手举高 3 秒放下 → 站上去倒转乾坤」被称为王泪电梯术，本作几乎所有高台宝箱都能靠这一招轻松拿走！',
  iso: (hi) => `<svg viewBox="0 0 640 370" aria-label="世鲁塔波马奇神庙 2.5D 立体结构图">
    ${COMMON_DEFS}<rect width="640" height="370" fill="url(#svAbyssGrid)"/>
    ${isoSlab([[114,234],[182,266],[114,298],[46,266]], 24, '#1c3b52', '#112636', '#0b1a26', '#4a7694')}
    ${startGlyph(94, 266)}
    ${isoSlab([[296,154],[388,198],[300,242],[208,198]], 28, '#20425c', '#132a3d', '#0d1d2b', '#5283a6')}
    <!-- 尖刺区 + 上层宝箱高台 -->
    <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
      ${isoSlab([[378,76],[442,106],[386,134],[322,104]], 52, '#284f68', '#173245', '#0e202e', '#f4d98c')}
      ${chestGlyph(382, 98, '魔法杖（倒转升空）')}
      <path d="M352,184 L352,126" stroke="#f4d98c" stroke-width="2.8" stroke-dasharray="5 3" marker-end="url(#svArrGold)"/>
      ${tagPill(352, 162, '⏪ 举板放下再倒转', '#fff6d4', 'rgba(244,217,140,.8)')}
    </g>
    ${isoSlab([[514,76],[598,116],[526,152],[442,112]], 36, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
    ${altarGlyph(532, 108)}
    <!-- 步骤1单板桥 -->
    <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
      <polygon points="152,238 224,202 242,212 170,248" fill="#a87c4f" stroke="#f4d98c" stroke-width="1.6"/>
    </g>
    <!-- 步骤3 倒U/折角架桥 -->
    <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
      <polygon points="362,172 444,132 462,140 380,180" fill="#a87c4f" stroke="#6ee7b7" stroke-width="1.6"/>
      <polygon points="444,132 454,137 454,158 444,153" fill="#7d5935" stroke="#6ee7b7" stroke-width="1.2"/>
      ${tagPill(438, 186, '粘成折角勾住高台边', '#b7f7db', 'rgba(110,231,183,.75)')}
    </g>
    ${stepBadge(1, 194, 232, '① 支点平铺过沟', hi)}
    ${stepBadge(2, 294, 206, '② 跨刺+倒转宝箱', hi)}
    ${stepBadge(3, 418, 148, '③ 折角勾台登顶', hi)}
  </svg>`,
  diagram: (hi) => logicChain3(hi, [
    [1, '① 支点搭桥', '石板借支点架平过第一沟'],
    [2, '② 跨刺 + 倒转宝箱', '举板放下再倒转拿魔法杖'],
    [3, '③ 折角勾台登顶', '双板粘折角扣稳祭坛高台']
  ], '世鲁塔波马奇神庙解谜逻辑链')
});

// 2. Dungeon029 — 1.5 伊修达古恩 · 吹风之物
register('Dungeon029', {
  archetype: 'puzzle',
  stageLabel: '2.5D 立体结构图 · 风扇三连机制（升空/快艇/抬板）',
  code: '1.5',
  title: '伊修达古恩神庙 · 吹风之物',
  sub: '风扇上升气流 + 风扇木筏 + 双风扇抬板 · 宝箱：蛋白石',
  badges: [['A 类 · 机关解谜','mint'],['左纳乌风扇教学','gold'],['🎁 蛋白石','cyan']],
  steps: [
    {n:1, title:'第一关：风扇面朝上吹风 → 滑翔伞飞跃高墙', desc:'把入口的风扇调整为出风口垂直朝上，轻敲启动产生上升气流，跳起按 X 展开滑翔伞飞上高台。'},
    {n:2, title:'第二关：船尾粘风扇渡河 + 上层平台拿蛋白石', desc:'将风扇粘在木板尾部（橙色 LOGO 朝后）放进水池，站上木筏敲击风扇渡河；河对岸上方平台藏有宝箱「蛋白石」，直接在正下方用「通天术」或垫风扇起飞即可拿到。'},
    {n:3, title:'终局吊板：底部装双风扇向上吹，把吊板吹平登顶', desc:'终点前有一块垂直悬挂的铁板。把两台风扇粘在铁板底侧并让风口朝下（向上推举），敲击启动后铁板会被风力吹起成斜坡，顺着跑上去即可抵达祭坛。'}
  ],
  tip: '<b>风扇方向口诀：</b>记住「绿色涡轮面朝哪边，风就往哪边吹；推力方向正好相反」。最后一步也可以把两台风扇摆在铁板下方斜着吹。',
  iso: (hi) => `<svg viewBox="0 0 640 370" aria-label="伊修达古恩神庙 2.5D 立体结构图">
    ${COMMON_DEFS}<rect width="640" height="370" fill="url(#svAbyssGrid)"/>
    ${isoSlab([[106,246],[174,278],[106,310],[38,278]], 22, '#1c3b52', '#112636', '#0b1a26', '#4a7694')}
    ${startGlyph(86, 276)}
    <!-- 河道水池 -->
    ${isoSlab([[298,176],[408,228],[298,280],[188,228]], 18, '#0f3c59', '#092438', '#061926', '#4ba0d4')}
    <!-- 上层宝箱台 -->
    <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
      ${isoSlab([[322,74],[382,102],[334,126],[274,98]], 46, '#284f68', '#173245', '#0e202e', '#f4d98c')}
      ${chestGlyph(328, 96, '蛋白石（通天术）')}
    </g>
    <!-- 终点高台 -->
    ${isoSlab([[512,68],[596,108],[524,144],[440,104]], 38, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
    ${altarGlyph(532, 102)}
    <!-- 步骤1 垂直风扇升空 -->
    <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
      <circle cx="152" cy="252" r="12" fill="#1e3c38" stroke="#6ee7b7" stroke-width="2"/>
      <path d="M152,240 L152,188" stroke="#8fd8ff" stroke-width="2.6" stroke-dasharray="5 3" marker-end="url(#svArrSky)"/>
      ${tagPill(148, 174, '🌬️ 风扇朝上滑翔', '#cceeff', 'rgba(143,216,255,.75)')}
    </g>
    <!-- 步骤2 风扇木筏 -->
    <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
      <polygon points="246,232 292,210 314,220 268,242" fill="#a87c4f" stroke="#f4d98c" stroke-width="1.5"/>
      <circle cx="256" cy="232" r="7" fill="#1e3c38" stroke="#6ee7b7" stroke-width="1.8"/>
      <path d="M294,216 L354,186" stroke="#6ee7b7" stroke-width="2.6" stroke-dasharray="5 3" marker-end="url(#svArrMint)"/>
    </g>
    <!-- 步骤3 双风扇吹起吊板 -->
    <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
      <polygon points="396,164 468,128 486,136 414,172" fill="#4f6d82" stroke="#f4d98c" stroke-width="1.6"/>
      <circle cx="428" cy="170" r="8" fill="#1e3c38" stroke="#6ee7b7" stroke-width="1.8"/>
      <circle cx="456" cy="156" r="8" fill="#1e3c38" stroke="#6ee7b7" stroke-width="1.8"/>
      <path d="M432,184 L432,202 M460,170 L460,188" stroke="#8fd8ff" stroke-width="2" stroke-dasharray="3 2"/>
      ${tagPill(452, 214, '双风扇向下吹 → 抬起吊板', '#fff6d4', 'rgba(244,217,140,.8)')}
    </g>
    ${stepBadge(1, 154, 272, '① 气流飞高墙', hi)}
    ${stepBadge(2, 298, 246, '② 渡河+宝箱', hi)}
    ${stepBadge(3, 444, 138, '③ 双风扇抬板', hi)}
  </svg>`,
  diagram: (hi) => logicChain3(hi, [
    [1, '① 风扇上升气流', '风口朝上 → 开滑翔伞飞高台'],
    [2, '② 风扇快艇 + 宝箱', '渡河 + 正下方通天术拿蛋白石'],
    [3, '③ 双风扇吹起吊板', '底侧粘两台风扇推起斜坡登顶']
  ], '伊修达古恩神庙解谜逻辑链')
});

// 3. Dungeon046 — 1.6 世帕帕 · 归路
register('Dungeon046', {
  archetype: 'puzzle',
  stageLabel: '2.5D 立体结构图 · 燃叶宝箱 + 双坑倒转开双门',
  code: '1.6',
  title: '世帕帕神庙 · 归路',
  sub: '火把点灯 + 倒转木筏 + 双坑石球倒转 · 宝箱：魔像之刚弓',
  badges: [['A 类 · 机关解谜','mint'],['倒转乾坤进阶','gold'],['🎁 魔像之刚弓','cyan']],
  steps: [
    {n:1, title:'入口右侧烧落叶拿宝箱 + 倒转木筏过河点火炬', desc:'先用火把点燃入口右侧高台下的枯树叶，让宝箱掉落拿「魔像之刚弓」。走到河边等木筏漂来，站上去发动「倒转乾坤」逆流回到对岸，用火把点燃两盏火炬开门（或射火箭）。'},
    {n:2, title:'石球放入远坑 → 立刻拿回近坑', desc:'进后厅看到两道联动铁门和两个石球凹槽。先把石球放进「靠内侧的第 1 个凹槽」停留 2 秒让内门开启，再马上抓起石球放进「靠外侧的第 2 个凹槽」打开外门。'},
    {n:3, title:'站到两门之间对石球发动倒转乾坤 → 双门全过', desc:'穿过打开的外门站到两道门中间的过渡区，回头对石球发动「倒转乾坤」，石球会自动飞回内侧第 1 个凹槽把内门重新打开，直接走进祭坛！'}
  ],
  tip: '<b>双坑倒转核心逻辑：</b>只要记住「先内后外 → 走过外门 → 倒转回内」，以后遇到所有双开关联动门都可以用同一套「时间差」思路秒解！',
  iso: (hi) => `<svg viewBox="0 0 640 370" aria-label="世帕帕神庙 2.5D 立体结构图">
    ${COMMON_DEFS}<rect width="640" height="370" fill="url(#svAbyssGrid)"/>
    ${isoSlab([[118,236],[194,272],[118,308],[42,272]], 22, '#1c3b52', '#112636', '#0b1a26', '#4a7694')}
    ${startGlyph(92, 276)}
    <!-- 入口右侧枯叶宝箱 -->
    <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
      ${chestGlyph(168, 250, '🔥烧叶掉刚弓')}
    </g>
    <!-- 河道 -->
    ${isoSlab([[268,186],[336,218],[254,258],[186,226]], 18, '#0f3c59', '#092438', '#061926', '#4ba0d4')}
    <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
      <path d="M226,232 L286,202" stroke="#f4d98c" stroke-width="2.6" stroke-dasharray="5 3" marker-end="url(#svArrGold)"/>
    </g>
    <!-- 双门双坑大厅 -->
    ${isoSlab([[412,110],[510,156],[408,206],[310,160]], 26, '#20425c', '#132a3d', '#0d1d2b', '#5283a6')}
    <!-- 终点祭坛 -->
    ${isoSlab([[526,56],[600,92],[536,124],[462,88]], 32, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
    ${altarGlyph(542, 86)}
    <!-- 双坑与石球倒转示意 -->
    <g class="sv-node ${hi&&hi!==2&&hi!==3?'dim':''}" data-sv-step="2">
      <circle cx="368" cy="166" r="10" fill="#091a28" stroke="#8fd8ff" stroke-width="1.8"/>
      <text x="368" y="188" text-anchor="middle" fill="#cceeff" font-size="9.5">外坑(后放)</text>
      <circle cx="434" cy="136" r="10" fill="#091a28" stroke="#6ee7b7" stroke-width="1.8"/>
      <text x="434" y="158" text-anchor="middle" fill="#b7f7db" font-size="9.5">内坑(先放)</text>
      <circle cx="368" cy="164" r="6.5" fill="#d4b46a" stroke="#fff" stroke-width="1.2"/>
      <path d="M376,158 Q398,128 426,134" fill="none" stroke="#f4d98c" stroke-width="2.6" stroke-dasharray="5 3" marker-end="url(#svArrGold)"/>
      ${tagPill(394, 114, '⏪ 站门间倒转回内坑', '#fff6d4', 'rgba(244,217,140,.85)')}
    </g>
    ${stepBadge(1, 224, 248, '① 烧叶+倒转渡河', hi)}
    ${stepBadge(2, 368, 206, '② 先内坑后外坑', hi)}
    ${stepBadge(3, 466, 124, '③ 站门间倒转开门', hi)}
  </svg>`,
  diagram: (hi) => logicChain3(hi, [
    [1, '① 烧叶宝箱 + 渡河', '火把拿刚弓 → 倒转木筏过河'],
    [2, '② 石球先内后外', '先放内坑 2 秒 → 再移入外坑'],
    [3, '③ 门间倒转进祭坛', '穿外门回头倒转石球开内门']
  ], '世帕帕神庙解谜逻辑链')
});

// 4. Dungeon048 — 1.7 斯斯亚伊 · 飞驰之物
register('Dungeon048', {
  archetype: 'puzzle',
  stageLabel: '2.5D 立体结构图 · 动力车截宝箱 + 挂轨滑车 + 轮轴开门',
  code: '1.7',
  title: '斯斯亚伊神庙 · 飞驰之物',
  sub: '大轮胎载具 + 单轮挂轨 + 轮轴摇门 · 宝箱：木箭 ×5',
  badges: [['A 类 · 机关解谜','mint'],['左纳乌轮胎教学','gold'],['🎁 木箭 ×5','cyan']],
  steps: [
    {n:1, title:'第一车道：究极手拦车拿宝箱（木箭 ×5）再过马路', desc:'入口横向车道有多辆自动行驶的大轮胎板车，其中一辆车顶载着宝箱。直接用「究极手」隔空把宝箱从车上抓下来即可轻松拿到「木箭 ×5」（也可先敲停板车再拿）。'},
    {n:2, title:'第二道坡：反装车轮防滑或拼单轮挂轨滑车', desc:'在斜坡处用究极手拆下现成板车的大轮胎，或者把钩子与单只轮胎粘在木板上挂上头顶架空铁轨，敲击轮胎驱动即可顺轨道直接冲到对面平台。'},
    {n:3, title:'终点铁门：给滑轮装大轮胎驱动卷帘门', desc:'最后大厅右侧有联动铁门的滑轮轴。把场地里的大轮胎粘到右侧门轴上，轻敲启动旋转即可自动把沉重的铁门拉起来，顺势跑进祭坛。'}
  ],
  tip: '<b>省事小技巧：</b>第一关不用跟着车跑——站在路边开启究极手，等载宝箱的车开到面前直接一把抓下来就能开；第三关轮胎只要粘在门轴侧面敲一下就会持续卷起铁门。',
  iso: (hi) => `<svg viewBox="0 0 640 370" aria-label="斯斯亚伊神庙 2.5D 立体结构图">
    ${COMMON_DEFS}<rect width="640" height="370" fill="url(#svAbyssGrid)"/>
    <!-- 第一车道 -->
    ${isoSlab([[164,212],[252,254],[144,308],[56,266]], 22, '#1c3b52', '#112636', '#0b1a26', '#4a7694')}
    ${startGlyph(102, 276)}
    <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
      <rect x="148" y="236" width="44" height="16" rx="4" fill="#a87c4f" stroke="#f4d98c" transform="rotate(-24 170 244)"/>
      ${chestGlyph(172, 226, '隔空抓宝箱')}
    </g>
    <!-- 中段平台 + 架空轨 -->
    ${isoSlab([[322,146],[414,190],[320,236],[228,192]], 26, '#20425c', '#132a3d', '#0d1d2b', '#5283a6')}
    <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
      <line x1="294" y1="146" x2="438" y2="86" stroke="#8fd8ff" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="366" cy="116" r="11" fill="#2b4542" stroke="#6ee7b7" stroke-width="2.2"/>
      <rect x="344" y="128" width="44" height="10" rx="3" fill="#a87c4f" stroke="#f4d98c"/>
      <path d="M318,154 L424,110" stroke="#6ee7b7" stroke-width="2.4" stroke-dasharray="5 3" marker-end="url(#svArrMint)"/>
      ${tagPill(358, 86, '🛞 单轮+挂钩沿铁轨推进', '#cceeff', 'rgba(143,216,255,.75)')}
    </g>
    <!-- 终点门与祭坛 -->
    ${isoSlab([[514,68],[598,108],[526,144],[442,104]], 34, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
    ${altarGlyph(542, 100)}
    <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
      <circle cx="468" cy="128" r="13" fill="#2b4542" stroke="#f4d98c" stroke-width="2"/>
      <path d="M468,110 A18,18 0 0,1 486,128" fill="none" stroke="#6ee7b7" stroke-width="2.2" marker-end="url(#svArrMint)"/>
      ${tagPill(476, 166, '粘轮胎驱动滑轮开门', '#fff6d4', 'rgba(244,217,140,.8)')}
    </g>
    ${stepBadge(1, 178, 266, '① 拦车拿木箭', hi)}
    ${stepBadge(2, 344, 178, '② 单轮挂轨滑车', hi)}
    ${stepBadge(3, 468, 128, '', hi)}
  </svg>`,
  diagram: (hi) => logicChain3(hi, [
    [1, '① 车道隔空取宝箱', '究极手直接抓下木箭 ×5'],
    [2, '② 单轮挂轨推进', '木板+挂钩+大轮胎冲过铁轨'],
    [3, '③ 轮轴开门进祭坛', '大轮胎粘门轴敲击卷起铁门']
  ], '斯斯亚伊神庙解谜逻辑链')
});

// =========================================================================
// 三、剩余 49 座 B 类神庙（劳鲁的祝福 · 全集 50/50 = 100%）
// 5 套外部解锁 2.5D 流程 Diagram 渲染器：
//   crystal_sky   — 空岛弹射 / 旋转浮岛 / 击破方块魔像运水晶
//   crystal_ground— 地面载具 / 矿车 / 讨伐 Boss / 购买运水晶
//   cave_explore  — 洞窟 / 古井 / 密道深入直达神庙
//   maze_lomei    — 洛美迷宫沿橡子 / 球果路线深入
//   trial_trigger — 外部谜题（阴影/镜子/投枪/冰板/滑翔穿环/试炼）现形
// =========================================================================

function buildBlessingSVG(variant, hi, cfg){
  const { s1, s2, s3, rewardShort } = cfg;
  if(variant === 'crystal_sky'){
    return `<svg viewBox="0 0 640 300" aria-label="空岛运水晶外部解锁流程 Diagram">
      ${COMMON_DEFS}<rect width="640" height="300" fill="url(#svAbyssGrid)"/>
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        ${isoSlab([[118,124],[198,162],[122,200],[42,162]], 22, '#1c3b52', '#112636', '#0b1a26', '#f4d98c')}
        <circle cx="120" cy="158" r="15" fill="rgba(110,231,183,.18)" stroke="#6ee7b7" stroke-width="2"/>
        ${tagPill(120, 114, s1, '#f7e8b8', 'rgba(244,217,140,.75)')}
      </g>
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        <circle cx="320" cy="154" r="50" fill="rgba(143,216,255,.08)" stroke="rgba(143,216,255,.45)" stroke-width="1.8" stroke-dasharray="6 4"/>
        <path d="M196,154 Q318,74 442,150" fill="none" stroke="#8fd8ff" stroke-width="2.6" stroke-dasharray="6 4" marker-end="url(#svArrSky)"/>
        ${tagPill(320, 88, s2, '#cceeff', 'rgba(143,216,255,.75)')}
      </g>
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        ${isoSlab([[524,124],[600,160],[524,196],[448,160]], 22, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
        <polygon points="524,132 540,154 524,174 508,154" fill="#6ee7b7" stroke="#fff" stroke-width="1.6"/>
        ${tagPill(524, 112, s3, '#b7f7db', 'rgba(110,231,183,.85)')}
        <path d="M498,176 Q320,242 146,178" fill="none" stroke="#6ee7b7" stroke-width="2.8" stroke-dasharray="6 4" marker-end="url(#svArrMint)"/>
        ${tagPill(320, 226, `运回水晶解锁 → 进门直领 🎁 ${rewardShort}`, '#b7f7db', 'rgba(110,231,183,.8)')}
      </g>
      ${stepBadge(1, 120, 198, '', hi)}${stepBadge(2, 320, 154, '', hi)}${stepBadge(3, 524, 196, '', hi)}
    </svg>`;
  }
  if(variant === 'crystal_ground'){
    return `<svg viewBox="0 0 640 300" aria-label="地面运水晶外部解锁流程 Diagram">
      ${COMMON_DEFS}<rect width="640" height="300" fill="url(#svAbyssGrid)"/>
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        ${isoSlab([[122,140],[200,176],[122,212],[44,176]], 18, '#1c3b52', '#112636', '#0b1a26', '#f4d98c')}
        <circle cx="122" cy="172" r="14" fill="rgba(110,231,183,.2)" stroke="#6ee7b7" stroke-width="2"/>
        ${tagPill(122, 126, s1, '#f7e8b8', 'rgba(244,217,140,.75)')}
      </g>
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        ${isoSlab([[322,126],[404,164],[322,202],[240,164]], 20, '#274459', '#162b3b', '#0d1c29', '#ffab66')}
        <path d="M188,166 L254,160" stroke="#8fd8ff" stroke-width="2.4" stroke-dasharray="5 3" marker-end="url(#svArrSky)"/>
        ${tagPill(322, 108, s2, '#ffd2aa', 'rgba(255,171,102,.8)')}
      </g>
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        ${isoSlab([[524,132],[600,168],[524,204],[448,168]], 20, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
        <polygon points="524,140 538,162 524,182 510,162" fill="#6ee7b7" stroke="#fff" stroke-width="1.5"/>
        <path d="M392,162 L460,164" stroke="#f4d98c" stroke-width="2.4" stroke-dasharray="5 3" marker-end="url(#svArrGold)"/>
        ${tagPill(524, 116, s3, '#b7f7db', 'rgba(110,231,183,.85)')}
        <path d="M496,192 Q322,256 146,196" fill="none" stroke="#6ee7b7" stroke-width="2.8" stroke-dasharray="6 4" marker-end="url(#svArrMint)"/>
        ${tagPill(322, 240, `带回水晶解锁 → 进门直领 🎁 ${rewardShort}`, '#b7f7db', 'rgba(110,231,183,.8)')}
      </g>
      ${stepBadge(1, 122, 212, '', hi)}${stepBadge(2, 322, 166, '', hi)}${stepBadge(3, 524, 204, '', hi)}
    </svg>`;
  }
  if(variant === 'cave_explore'){
    return `<svg viewBox="0 0 640 300" aria-label="洞窟密道探索外部解锁流程 Diagram">
      ${COMMON_DEFS}<rect width="640" height="300" fill="url(#svAbyssGrid)"/>
      <!-- 洞窟纵深剖面 -->
      <path d="M48,170 Q160,82 320,104 Q480,126 592,82 L592,248 L48,248 Z" fill="rgba(16,40,58,.62)" stroke="rgba(143,216,255,.32)" stroke-width="1.6"/>
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        <path d="M84,218 L84,158 A36,36 0 0,1 156,158 L156,218 Z" fill="#07131f" stroke="#f4d98c" stroke-width="2"/>
        ${tagPill(120, 114, s1, '#f7e8b8', 'rgba(244,217,140,.8)')}
      </g>
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        <path d="M164,194 Q248,144 316,184 Q384,214 452,164" fill="none" stroke="#8fd8ff" stroke-width="3" stroke-dasharray="6 4" marker-end="url(#svArrSky)"/>
        ${tagPill(318, 134, s2, '#cceeff', 'rgba(143,216,255,.8)')}
      </g>
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        ${altarGlyph(522, 174)}
        ${tagPill(522, 224, `直领 🎁 ${rewardShort}`, '#b7f7db', 'rgba(110,231,183,.85)')}
      </g>
      ${stepBadge(1, 120, 224, '', hi)}${stepBadge(2, 318, 184, '', hi)}${stepBadge(3, 522, 198, '', hi)}
    </svg>`;
  }
  if(variant === 'maze_lomei'){
    return `<svg viewBox="0 0 640 300" aria-label="洛美迷宫追踪路线 Diagram">
      ${COMMON_DEFS}<rect width="640" height="300" fill="url(#svAbyssGrid)"/>
      <!-- 迷宫方阵俯视 2.5D -->
      <g stroke="#4c7a99" stroke-width="4" fill="none" opacity=".65">
        <rect x="64" y="64" width="512" height="176" rx="10"/>
        <path d="M160,64 V184 M256,116 V240 M352,64 V184 M448,116 V240 M160,124 H256 M352,184 H448"/>
      </g>
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        ${startGlyph(112, 168)}
        ${tagPill(112, 92, s1, '#f7e8b8', 'rgba(244,217,140,.8)')}
      </g>
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        <path d="M126,168 L208,168 L208,96 L304,96 L304,208 L400,208 L400,136 L494,136" fill="none" stroke="#f4d98c" stroke-width="3.2" stroke-dasharray="6 4" marker-end="url(#svArrGold)"/>
        ${tagPill(318, 86, s2, '#ffe9a8', 'rgba(244,217,140,.85)')}
      </g>
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        ${altarGlyph(526, 152)}
        ${tagPill(526, 212, `直领 🎁 ${rewardShort}`, '#b7f7db', 'rgba(110,231,183,.85)')}
      </g>
      ${stepBadge(1, 112, 218, '', hi)}${stepBadge(2, 304, 152, '', hi)}${stepBadge(3, 526, 184, '', hi)}
    </svg>`;
  }
  // trial_trigger
  return `<svg viewBox="0 0 640 300" aria-label="外部试炼现形流程 Diagram">
    ${COMMON_DEFS}<rect width="640" height="300" fill="url(#svAbyssGrid)"/>
    <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
      ${isoSlab([[122,134],[200,170],[122,206],[44,170]], 20, '#1c3b52', '#112636', '#0b1a26', '#f4d98c')}
      ${tagPill(122, 114, s1, '#f7e8b8', 'rgba(244,217,140,.8)')}
    </g>
    <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
      <circle cx="322" cy="160" r="50" fill="rgba(244,217,140,.1)" stroke="#f4d98c" stroke-width="2" stroke-dasharray="6 4"/>
      <path d="M192,164 L264,160" stroke="#8fd8ff" stroke-width="2.6" marker-end="url(#svArrSky)"/>
      <path d="M376,160 L446,160" stroke="#6ee7b7" stroke-width="2.6" marker-end="url(#svArrMint)"/>
      ${tagPill(322, 92, s2, '#fff6d4', 'rgba(244,217,140,.9)')}
    </g>
    <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
      ${altarGlyph(522, 168)}
      ${tagPill(522, 224, `现形直领 🎁 ${rewardShort}`, '#b7f7db', 'rgba(110,231,183,.85)')}
    </g>
    ${stepBadge(1, 122, 206, '', hi)}${stepBadge(2, 322, 160, '', hi)}${stepBadge(3, 522, 198, '', hi)}
  </svg>`;
}

const VARIANT_TAG = {
  crystal_sky: '空岛水晶搬运',
  crystal_ground: '地面水晶搬运',
  cave_explore: '洞窟密道直达',
  maze_lomei: '洛美迷宫探索',
  trial_trigger: '外部试炼现形'
};

// 49 座 B 类神庙精校数据（已全部清除书本/截图元引用与错别字）
const BLESSING_LIST = [
  ['Dungeon091','2.3','塔奇伊哈巴诺神庙','大的左纳乌能源','cave_explore','洞窟入口','沿洞窟深入','神庙现身',
   '进入拉布拉山东南侧的「拉布拉山的洞窟」。',
   '顺着洞窟内部通道一路深入，清理沿途零星障碍即可看到神庙光门。',
   '室内无解谜，直接开启宝箱领取「大的左纳乌能源」与祝福之光。'],
  ['Dungeon103','2.7','伊卡塔克神庙','大容量电池','crystal_ground','山脊底座','洞内击破冰雪莱克','火箭盾带水晶升出',
   '前往吉萨的环形山山脊调查神庙底座，绿光指向正前方雪坑洞穴。',
   '建议提前准备一面空白盾牌。跳入洞穴击败冰雪莱克拿水晶，用洞内火箭余料建造到盾牌上冲出洞口（或用究极手搭平台配合通天术）。',
   '把水晶放回底座解锁神庙，进门直领「大容量电池」。'],
  ['Dungeon117','2.10','嘎诺萨神庙','钻石','crystal_sky','海拉鲁丘陵空岛','下方空岛击破方块魔像','运回绿水晶',
   '抵达海拉鲁丘陵上空的塔邦挞天空诸岛，调查神庙底座触发绿光指引。',
   '滑翔到下方空岛击败上等方块魔像（用究极手拽出核心方块强制散架），取下绿水晶。',
   '利用空岛载具或风扇翼将绿水晶运回神庙底座，进门直领「钻石」。'],
  ['Dungeon128','2.11','嘎阿喜萨萨神庙','星星碎片','trial_trigger','空岛排池水','洞内镜子串联折射','底层现身',
   '登上空岛先触碰池边纹章排走积水，破开被光束照射的岩石进入洞穴。',
   '在洞窟内用究极手调整并串联多面镜子，将上方阳光逐级折射到最下层受光机关。',
   '进入最下层大厅解锁神庙，室内无解谜，直接拿「星星碎片」。'],
  ['Dungeon105','3.4','卡哈塔纳乌每神庙','大的左纳乌能源','cave_explore','利特村主线途经','直接抵达神庙','直领宝箱',
   '位于前往利特村与风之神殿的必经空岛节点上，路线视野非常开阔。',
   '无需任何外部解谜或搬运水晶，直接靠近神庙门即可开启。',
   '室内无解谜，开宝箱拿「大的左纳乌能源」并顺手解锁传送点。'],
  ['Dungeon111','3.10','鲁塔富乌每神庙','黄玉','crystal_ground','海布拉西北洞窟','融冰取翼胶囊','翼+水晶拉出冰水',
   '进入海布拉山西北的洞窟，向左前方坡道深入找到神庙并互动触发指引。',
   '水晶沉在洞内冰水下方。用火融化湖边冰块开宝箱拿到左纳乌「翼」胶囊，召唤出翼与水下水晶粘合借浮力/究极手取出。',
   '将水晶搬回底座解锁神庙，室内直领「黄玉」。'],
  ['Dungeon132','3.11','希斯拉纳神庙','蓝宝石','crystal_ground','海布拉山东岳北','融冰讨伐冰岩巨人','带回背上水晶',
   '前往海布拉山东岳北侧找到神庙底座，绿光指向附近徘徊的冰岩巨人。',
   '先用火焰果或炸弹花融化冰岩巨人表面的寒冰（避免冻伤），爬上背脊击碎矿床击败它拿到水晶。',
   '把水晶搬回底座解锁神庙，进门直领「蓝宝石」。'],
  ['Dungeon125','4.5','马亚欧塔奇神庙','钻石','maze_lomei','北洛美城堡入口','沿地面海拉鲁球果','迷宫最深处',
   '抵达海布拉极寒区北侧的「北洛美城堡遗迹」，准备好耐寒 Lv2 装备。',
   '无需盲目绕路，直接沿着地面上研究员撒下的「海拉鲁球果」一路深入迷宫。',
   '顺着球果抵达迷宫最深处即可发现神庙，进门直领「钻石」。'],
  ['Dungeon151','4.6','塔尼诺乌达神庙','黄玉','crystal_sky','东海布拉空岛','转动十字杆弹射','烧双藤蔓拿水晶',
   '登上东海布拉天空诸岛，调查神庙底座后转动旁边的十字转盘，将弹射器对准对面空岛右前方。',
   '乘弹射器飞至对面空岛下层，用火焰果或火把烧掉入口与山洞内的两层易燃藤蔓拿到水晶。',
   '用弹射或载具把水晶送回神庙底座，进门直领「黄玉」。'],
  ['Dungeon127','5.3','乔希乌神庙','大的左纳乌能源','crystal_sky','北哈特尔空岛','旋转弧形桥对接','二次旋转运回',
   '前往北哈特尔天空诸岛，先到空岛另一侧操作旋转机关，让弧形浮桥连接前方与左侧空岛。',
   '走过浮桥去前方空岛拿水晶，把水晶放到弧形桥面上，再返回机关处将弧形桥转回神庙平台。',
   '取下水晶放回底座即可开启神庙，进门直领「大的左纳乌能源」。'],
  ['Dungeon119','5.5','克拉卡塔神庙','魔法大杖','trial_trigger','与管家魔像对话','搭T字木板投阴影','白砖全暗现形',
   '抵达标点处与管家魔像交谈触发「染作漆黑」神庙挑战。',
   '转动十字机关使上下石板朝左，用两块木板粘成「T」字结构插在石块右侧上层，挡住光源让墙上所有白色砖块都被阴影笼罩。',
   '神庙立刻现形，室内无解谜，直接领取「魔法大杖」。'],
  ['Dungeon112','5.6','欧欧基恩神庙','大容量电池','crystal_ground','河三岔口遗迹','破岩取滑翔翼','拼飞机运水晶',
   '在拉聂尔参道河三岔口旁的遗迹找到神庙，互动后按绿光找到附近的水晶。',
   '砸开旁边岩石可拿到滑翔翼，搭配山洞内的风扇与操纵杆拼成简易飞机，把水晶粘在机身一起运回。',
   '将水晶放回底座解锁神庙，进门直领「大容量电池」。'],
  ['Dungeon150','5.11','乌可欧吉希神庙','左纳尼乌姆之坚盾','crystal_sky','西哈特尔空岛','转动弹射器飞对面','下层洞内取水晶',
   '抵达西哈特尔天空诸岛，调查底座并转动空岛上的方向机关对准远处目标空岛。',
   '借弹射器飞向对面空岛，钻进空岛下层的山洞拿到绿色水晶。',
   '利用空岛滑翔翼或风扇机把水晶带回底座解锁，室内直领「左纳尼乌姆之坚盾」。'],
  ['Dungeon113','6.1','乔高乌神庙','生命药','cave_explore','拉聂尔参道东洞窟','深入洞底水中孤岛','直入神庙',
   '从拉聂尔参道东边山脚下的大山洞入口进入洞窟。',
   '一路向洞窟最深处推进，找到被水域环绕的洞底小岛即可看到神庙。',
   '室内无解谜，开宝箱拿「生命药」与祝福之光。'],
  ['Dungeon146','6.3','希哈乔高乌神庙','钻石','trial_trigger','空岛触摸纹章','俯冲穿过全部绿圈','下层空岛现形',
   '登上拉聂尔山上空的勇气试炼空岛，触摸纹章开启高空跳水挑战。',
   '从跳台纵身跃下，按 R 俯冲加速、松开调整方向，依次穿过空中所有绿色圆环落入下层水池。',
   '穿环成功神庙立即现形（也是拿滑翔套装的必经之地），室内直领「钻石」。'],
  ['Dungeon095','6.6','马亚喜希卡神庙','魔法大杖','cave_explore','研究所旁山坳','炸岩进森林洞窟','洞内直达',
   '前往哈特诺古代研究所附近的艾奇斯帕森林山坳处。',
   '用炸弹花或石锤破坏封住洞口的岩石，进入「艾奇斯帕森林的洞窟」内部即可找到神庙。',
   '室内无解谜，进门直领「魔法大杖」。'],
  ['Dungeon094','6.7','悠米诸奇神庙','钻石','cave_explore','塔姆海角最南废墟','进洞穿越水潭','洞窟最深处',
   '来到塔姆海角半岛最南端的遗迹废墟，从废墟入口进入洞窟。',
   '顺着洞穴穿过内部池塘，一路走到洞窟最深处即可发现神庙。',
   '室内无解谜，直接开宝箱领取「钻石」。'],
  ['Dungeon102','7.6','吉欧塔奇欧神庙','魔法长杖','cave_explore','鼓隆城北矿车站','乘矿车进蟹蟹岛坑道','坑道深处现身',
   '穿好耐火装备前往鼓隆城北侧矿车站台，将矿车放上右侧轨道乘车进入前方山洞。',
   '进入「蟹蟹岛坑道」后继续搭乘矿车沿主轨深入，遇到岔路优先走通往深处岩浆洞厅的主线轨道。',
   '抵达坑道最深处即可找到神庙，室内无解谜，直领「魔法长杖」。'],
  ['Dungeon089','7.9','摩摩希卡神庙','大容量电池','crystal_ground','死亡破火山口','乘矿车讨伐熔岩巨人','矿车运出水晶',
   '在奥尔汀半山腰平台找到神庙底座后，破坏山下封路岩石进入矿洞。',
   '乘矿车深入洞内，用水/冰或炸弹冷却并击败熔岩巨人拿到神庙水晶。',
   '把水晶粘在矿车上原路运出山洞放回底座，进门直领「大容量电池」。'],
  ['Dungeon098','7.10','摩夏皮恩神庙','左纳尼乌姆之坚盾','crystal_ground','幽芬湖旁洞窟','穿耐火装破岩左转','高台取回水晶',
   '先在鼓隆城配齐两件耐火防具，在标点处激活神庙后进入盖洛湖旁洞窟。',
   '清掉洞内敌人并用炸弹花/石锤破岩前行，在岔路口向左走，在左侧洞穴高台上取下神庙水晶。',
   '将水晶搬出洞窟放回神庙底座，进门直领「左纳尼乌姆之坚盾」。'],
  ['Dungeon134','8.1','乔奇伊喜嘎神庙','钻石','crystal_ground','瀑布下底座','渡湖前往一始村','花 50 卢比买水晶',
   '前往一始村东南湖中小岛的瀑布下方，调查神庙底座确认水晶在一始村方向。',
   '搭一艘简易风扇船或飞艇渡湖前往一始村，与持有绿水晶的村民交谈花费 50 卢比买下水晶。',
   '将买到的水晶装上载具运回瀑布下的神庙底座，进门直领「钻石」。'],
  ['Dungeon110','8.2','希纳塔尼卡卡(空岛)神庙','能量药','crystal_sky','南阿卡莱空岛','弹入空心石球','转洞口+弹簧弹回',
   '抵达南阿卡莱天空诸岛，利用空岛弹射机关将自己发射进对面的巨大空心圆球内部。',
   '转动圆球内的机关让开口正对弹簧与神庙方向，把水晶与林克一起放到弹簧上弹回神庙空岛。',
   '将水晶放回底座开启神庙，室内无解谜，直领「能量药」。'],
  ['Dungeon099','8.3','基卡克恩神庙','红宝石','crystal_sky','采石之岛空岛','摸纹章连跳弹射','高空扔下水晶',
   '登上阿卡莱地区的采石之岛空岛，先到空岛另一侧触摸纹章启动连续弹射机关。',
   '借弹射装置逐层跃升到最高处的浮岛拿到绿水晶，直接把水晶从高空边缘朝神庙方向扔下。',
   '林克随后俯冲滑翔落地捡起水晶放回底座，进门直领「红宝石」。'],
  ['Dungeon090','8.5','伊嘎秀克神庙','大的左纳乌能源','maze_lomei','洛美岛遗迹入口','沿地面橡子追踪','遗迹最深处',
   '飞往大地图东北角的海上「洛美岛」遗迹迷宫。',
   '无需乱闯，沿着地面上研究员留下的「橡子」轨迹一路追踪深入迷宫内部。',
   '走到路线尽头即可找到神庙，室内无解谜，直领「大的左纳乌能源」。'],
  ['Dungeon097','9.1','马欧伊凯斯卡神庙','钻石','cave_explore','山顶骷髅眼洞','从骷髅口进入洞窟','洞内直达神庙',
   '爬到卓拉台地标点处带有骷髅岩饰的山顶，从骷髅开口跳入内部洞窟。',
   '顺着洞穴通道向下探索即可在洞内发现神庙，全程无复杂机关。',
   '室内无解谜，进门直领「钻石」与祝福之光。'],
  ['Dungeon101','9.3','乔尼乌神庙','大的左纳乌能源','crystal_ground','山脚洞窟内','木板+风扇+操纵杆','驾船运水晶过池塘',
   '进入卓拉台地山脚下的洞窟，在内部找到神庙底座与绿色水晶。',
   '用洞内的木板、风扇和操纵杆拼出一艘简易小船，把绿水晶粘在船头驾船稳稳穿过池塘。',
   '靠岸后把水晶搬回底座解锁神庙，进门直领「大的左纳乌能源」。'],
  ['Dungeon100','10.10','乌萨诸马神庙','左纳尼乌姆之强枪','crystal_ground','海拉鲁平原底座','进旁边洞口','击破西诺克斯夺水晶',
   '在标点处激活神庙，顺着绿色光线走进神庙正旁边的洞穴入口。',
   '击败洞穴内沉睡的西诺克斯（弓箭射独眼打出硬直再双手剑转圈爆发），取下它身上的绿水晶。',
   '将水晶搬回洞外底座解锁神庙，进门直领「左纳尼乌姆之强枪」。'],
  ['Dungeon079','11.1','拉卡克达吉托神庙','左纳尼乌姆之刚大剑','crystal_ground','格鲁德峡谷底座','篝火旁取水晶','拼六轮车运回',
   '在格鲁德峡谷找到神庙并激活，顺绿光前往远处篝火营地拿到神庙水晶。',
   '营地旁备有全套左纳乌轮胎与木板，直接组装一辆六轮动力车，把水晶粘在车斗上沿峡谷大路开回。',
   '将水晶放回底座开启神庙，进门直领「左纳尼乌姆之刚大剑」。'],
  ['Dungeon104','11.9','奇奇马乌神庙','左纳尼乌姆之刚枪','cave_explore','流沙坑入口','穿越古老牢狱遗迹','深处解锁神庙',
   '跳入格鲁德沙漠标点处的流沙漩涡，落入地下的「古老牢狱遗迹」。',
   '牢狱内有多道铁栅与拉杆，优先寻找可扳动的机关或用通天术绕过封闭格栅，一路向遗迹最深处推进。',
   '到达最深处即可发现神庙，室内无解谜，直领「左纳尼乌姆之刚枪」。'],
  ['Dungeon096','11.11','摩兹希希神庙','大的左纳乌能源','maze_lomei','南洛美城墙西中段','找营地台阶橡子','向左深入迷宫',
   '抵达格鲁德南侧的「南洛美城堡遗迹」，从西侧城墙中段下方走廊进入。',
   '找到研究员营地后，顺着台阶旁留下的「橡子」标记向左一路深入迷宫内部。',
   '抵达尽头即可找到神庙，室内无解谜，直领「大的左纳乌能源」。'],
  ['Dungeon075','12.3','欧兹兹马神庙','黄玉','cave_explore','格鲁德高地沙地','直接抵达标点','进门直领宝箱',
   '位于格鲁德峡谷与高地交界的沙地处，准备好耐热/耐寒切换装。',
   '神庙主体直接暴露在标点附近，无需外部搬运水晶或前置解谜。',
   '室内无解谜，直接开宝箱拿「黄玉」与祝福之光。'],
  ['Dungeon078','12.6','斯阿里瓦卡神庙','大容量电池','trial_trigger','穿齐伊盖队套装','完成干部试炼','穿过后厅现身',
   '先集齐伊盖队 3 件套伪装身份，前往格鲁德高地伊盖队分部/干部处接取试炼任务。',
   '按任务要求前往各地青蛙石像前供奉「大剑香蕉」并通过干部考核。',
   '考核通过后直接穿过伊盖队干部身后的房间即可发现神庙，进门直领「大容量电池」。'],
  ['Dungeon148','12.7','马亚希阿拉神庙','星星碎片长杖','trial_trigger','进入星见之岛内部','转中央台折射镜光','激光照射现形',
   '飞入格鲁德上空的「星见之岛」内部密室。',
   '旋转中央平台让镜子对准左上方机关，同时把折射光线引向右前方镜子，最终将光束精准打到受光机关上。',
   '神庙随之现形，室内无解谜，直接开宝箱拿「星星碎片长杖」。'],
  ['Dungeon109','13.2','乔克乌神庙','钻石','cave_explore','孤岛遗迹入口','沿遗迹深入最深处','直领钻石宝箱',
   '抵达泡泡拉高地外海/雷鸣之岛标点处的遗迹建筑。',
   '顺着遗迹主通道清理零星敌人，一路推进至建筑最深处即可发现神庙。',
   '室内无解谜，直接开宝箱拿「钻石」与祝福之光。'],
  ['Dungeon130','13.3','乔奇希乌神庙','大容量电池','trial_trigger','与管家魔像对话','河边造 3 块冰板','火烤缩小配 3 槽',
   '与管家魔像交谈得知需要「3 把由水而生的钥匙」，前往旁边河边用冷气果/冰龙头制造 3 块大冰板搬回。',
   '第一块直接放入大凹槽；点燃旁边篝火，将另外两块冰板放在火边烤至合适尺寸，依次嵌入中、小两个凹槽。',
   '三槽齐亮神庙立即现形，进门直领「大容量电池」。'],
  ['Dungeon076','13.5','乌托吉希神庙','大的左纳乌能源','trial_trigger','双夜光石矿洞','左纳乌枪粘火箭','站底座投枪穿环',
   '在山北侧找到门口有两处夜光石矿的洞窟，深入阅读石碑得知「投枪穿环」传说。',
   '用余料建造把旁边的「左纳乌之枪」和「火箭」组合，站上仪式底座按 R 朝远方圆环投出火箭枪。',
   '长枪笔直穿过圆环后神庙现形，室内无解谜，直领「大的左纳乌能源」。'],
  ['Dungeon120','13.6','斯斯毕艾神庙','魔法长杖','cave_explore','湖边废墟古井','跳入古井下洞窟','井底直达神庙',
   '在湖畔废弃村落遗址中找到一口隐蔽的古井。',
   '直接跳入古井并沿井底地下洞窟前进即可看到神庙光门。',
   '室内无解谜，进门直领「魔法长杖」。'],
  ['Dungeon131','13.9','伊修奇恩神庙','黄玉','crystal_ground','与巴特克交谈','高原驯服巨白马','交差换取水晶',
   '在神庙附近与 NPC 巴特克交谈，得知帮他找到传说中的巨马即可获得水晶。',
   '前往附近高原（原马神湖方向）找到体型巨大的白马，备好精力料理从背后潜行上马驯服并骑回给巴特克看。',
   '拿到绿水晶后放回神庙底座解锁，室内直领「黄玉」。'],
  ['Dungeon092','13.10','艾恩欧马神庙','左纳尼乌姆之刚剑','crystal_sky','泡泡拉高地鸟望台','飞漩涡上空岛取水晶','扔进海利亚湖漩涡',
   '海利亚湖大漩涡底部的洞窟里藏着神庙底座，而水晶在漩涡正上方的空岛上。',
   '从泡泡拉高地鸟望台弹射飞到正上方空岛拿到绿水晶，直接把它朝下方湖面大漩涡扔下去（水晶会随水流被吸进洞内）。',
   '林克紧跟着跳入大漩涡进入洞窟，捡起水晶放回底座即可直领「左纳尼乌姆之刚剑」。'],
  ['Dungeon107','14.1','拖奇悠乌神庙','大的左纳乌能源','crystal_ground','拉纳湖东侧洞窟','洞内抱水晶避落石','贴墙躲巨球运回',
   '进入拉纳湖东侧洞窟先拿到神庙水晶，触发通道大门打开。',
   '抱着水晶穿过机关通道，注意躲避左右落石；遇到迎面滚来的巨大石球时，立刻靠到坑道最边缘凹陷处避让（或直接对巨球用倒转乾坤）。',
   '平安将水晶运至洞内底座解锁神庙，直领「大的左纳乌能源」。'],
  ['Dungeon116','14.3','巴米托卡神庙','大容量电池','cave_explore','湖边山下洞窟','过电莱克+木板通天','清岩莱克进深处',
   '进入湖边山脚洞窟，劈碎藤蔓并绕过/击败两只电击莱克。',
   '将一块木板放到钟乳石正下方，站上木板发动「通天术」穿顶进入上层通道，再穿过两只岩石莱克。',
   '走到洞窟最深处即可发现神庙，室内直领「大容量电池」。'],
  ['Dungeon114','14.4','马亚里伊纳神庙','红宝石','trial_trigger','海滩找格玛纳接任务','清岛上 3 处怪物据点','山顶滑翔进背面巨洞',
   '在塞哈特诺岛海滩与格玛纳对话接取讨伐任务（不接任务洞门不会开）。',
   '按指引清空岛上 3 处怪物据点并回报格玛纳，随后爬到岛屿最高处向背面海域滑翔。',
   '顺势飞入岛屿背面开启的巨大海蚀洞即可发现神庙，进门直领「红宝石」。'],
  ['Dungeon093','14.5','克马马伊诺神庙','左纳尼乌姆之弓','crystal_sky','南东空岛底座','飞对面讨伐方块魔像','运回绿水晶',
   '登上拉贝拉湿地带上空的空岛激活神庙底座，确认绿光指向对面空岛。',
   '飞往对面空岛击败上等方块魔像（用究极手拽核心散架输出），取下绿水晶。',
   '用滑翔翼或风扇载具把水晶带回底座解锁神庙，进门直领「左纳尼乌姆之弓」。'],
  ['Dungeon149','15.2','马亚米伊神庙','魔法杖','crystal_sky','德依布朗上空岛','飞对面击破方块魔像','运回水晶解锁',
   '抵达德依布朗遗迹上空的神庙空岛，调查底座追踪绿光飞向对面空岛。',
   '击败对面空岛上的方块魔像取得神庙水晶。',
   '利用空岛现成装置将水晶运回底座解锁神庙，室内直领「魔法杖」。'],
  ['Dungeon108','15.4','世克恩波马拉神庙','钻石','crystal_ground','森林西北找阿兹基','沿潜行草清怪前行','击破岩石巨人取水晶',
   '在克洛格森林中央广场西北角与阿兹基对话，沿着路边发光的「潜行草」小路前进。',
   '清理沿途敌人抵达神庙底座，再顺绿光击败附近的岩石巨人夺取神庙水晶。',
   '将水晶搬回底座解锁神庙，室内直领「钻石」。'],
  ['Dungeon115','15.5','普普恩凯神庙','左纳尼乌姆之刚剑','crystal_ground','森林东侧双豌豆荚','找达秘达米换水晶','准备 5 个金苹果',
   '从克洛格森林中央广场东侧两株豌豆荚之间的小路向前，找到看守水晶的达秘达米。',
   '交给他 5 个「金苹果」即可换走水晶（若身上不够，继续深入前方沼泽即可找到两棵金苹果树现场采摘）。',
   '抱走绿水晶放回神庙底座解锁，室内直领「左纳尼乌姆之刚剑」。'],
  ['Dungeon106','15.6','尼恩吉希神庙','魔像之刚弓','trial_trigger','森林西南找玛卡玛喀','登上方空岛','高空俯冲落进神庙',
   '在克洛格森林中央广场西南角与玛卡玛喀对话，解锁「玛卡玛喀的珍藏地点」。',
   '从高处或鸟望台飞到克洛格森林正上方的空岛，从边缘锁定下方神庙位置垂直俯冲滑翔。',
   '精准降落在神庙门口即可直接开启进入，室内直领「魔像之刚弓」。'],
  ['Dungeon133','15.7','帖恩马帖恩神庙','大的左纳乌能源','cave_explore','废弃村落古井','扔光亮花照明','穿过地下小湖',
   '找到德依布朗周边山脚废弃村落中的古井并跳入地下洞窟。',
   '洞内较暗，沿途投掷光亮花种子照明，穿过地下小湖即可看到神庙光门。',
   '室内无解谜，进门直领「大的左纳乌能源」。'],
  ['Dungeon147','15.11','米聂塔卡卡神庙','大容量电池','cave_explore','山脚骷髅装饰洞窟','清敌一路深入洞底','直入神庙领奖',
   '在标点山脚找到入口带有骷髅装饰的洞窟并进入。',
   '清理沿途巡逻敌人并不断向洞窟最深处推进，即可在尽头发现神庙。',
   '室内无解谜，直接开宝箱领取「大容量电池」。']
];

BLESSING_LIST.forEach(([id, code, name, reward, variant, s1, s2, s3, d1, d2, d3]) => {
  register(id, {
    archetype: 'blessing',
    stageLabel: `外部解锁流程 Diagram（${VARIANT_TAG[variant]} · 室内无谜题）`,
    reward: `🎁 ${reward}（进门直拿宝箱 + 祝福之光）`,
    code,
    title: `${name} · 劳鲁的祝福`,
    sub: `${VARIANT_TAG[variant]} · 室内无解谜`,
    badges: [['B 类 · 劳鲁的祝福','gold'],[VARIANT_TAG[variant],'cyan'],[`🎁 ${reward}`,'mint']],
    steps: [
      {n:1, title:`① ${s1}`, desc:d1},
      {n:2, title:`② ${s2}`, desc:d2},
      {n:3, title:`③ ${s3} → 直领${reward}`, desc:d3}
    ],
    tip: `<b>劳鲁的祝福省时提示：</b>本神庙挑战全部集中在外部抵达或解锁流程；进入神庙内部后没有任何隐藏机关，直接直线走到底开宝箱领「${reward}」即可。`,
    iso: (hi) => buildBlessingSVG(variant, hi, {s1, s2, s3, rewardShort: reward}),
    diagram: (hi) => logicChain3(hi, [
      [1, `① ${s1}`, '定位入口或调查底座'],
      [2, `② ${s2}`, '完成外部搬运/探索/试炼'],
      [3, `③ 进门直领奖励`, `室内无谜题 · 拿${reward}`]
    ], `${name}外部解锁逻辑链`)
  });
});

})();
