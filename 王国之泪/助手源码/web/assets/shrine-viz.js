'use strict';
// 纯代码矢量神庙 2.5D 立体建筑图（带厚度/高度差/动作箭头/入口祭坛锚点）+ 全屏缩放拖拽查看器 + 解谜逻辑链 Diagram + 玩法 Diagram 库
(function(){

// ===== 等轴测 2.5D 立体方块辅助函数（顶面 + 左侧面 + 右侧暗面，一眼看出高低落差） =====
// 以菱形中心底面/顶面坐标绘制带厚度的 2.5D 石台
function isoSlab(pts, depth, topFill, leftFill, rightFill, stroke){
  // pts: [[x0,y0](上), [x1,y1](右), [x2,y2](下), [x3,y3](左)]
  const [p0, p1, p2, p3] = pts;
  const top = `${p0[0]},${p0[1]} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${p3[0]},${p3[1]}`;
  const left = `${p3[0]},${p3[1]} ${p2[0]},${p2[1]} ${p2[0]},${p2[1]+depth} ${p3[0]},${p3[1]+depth}`;
  const right = `${p2[0]},${p2[1]} ${p1[0]},${p1[1]} ${p1[0]},${p1[1]+depth} ${p2[0]},${p2[1]+depth}`;
  return `<g>
    <polygon points="${left}" fill="${leftFill}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
    <polygon points="${right}" fill="${rightFill}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
    <polygon points="${top}" fill="${topFill}" stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round"/>
  </g>`;
}

// 带暗底胶囊的清晰标注，避免文字和线条重叠看不清
function tagPill(x, y, text, color = '#fff', border = 'rgba(255,255,255,.35)', bg = 'rgba(6,16,26,.88)'){
  const w = Math.max(46, text.length * 10.5 + 16);
  return `<g transform="translate(${x},${y})">
    <rect x="${-w/2}" y="-11" width="${w}" height="20" rx="10" fill="${bg}" stroke="${border}" stroke-width="1"/>
    <text y="3" text-anchor="middle" fill="${color}" font-size="10.5" font-weight="600">${text}</text>
  </g>`;
}

// 发光祭坛终点标识
function altarGlyph(x, y){
  return `<g transform="translate(${x},${y})">
    <ellipse cx="0" cy="6" rx="22" ry="10" fill="rgba(110,231,183,.22)" stroke="#6ee7b7" stroke-width="1.3"/>
    <polygon points="-10,4 10,4 5,-28 -5,-28" fill="url(#svAltarBeam)" opacity=".85"/>
    <circle cx="0" cy="-14" r="6" fill="#6ee7b7" stroke="#fff" stroke-width="1.2"/>
    ${tagPill(0, -34, '🏁 终点祭坛', '#b7f7db', 'rgba(110,231,183,.7)')}
  </g>`;
}

// 入口起点标识
function startGlyph(x, y){
  return `<g transform="translate(${x},${y})">
    <circle cx="0" cy="0" r="7" fill="#f4d98c" stroke="#3a2a08" stroke-width="2"/>
    <circle cx="0" cy="0" r="12" fill="none" stroke="rgba(244,217,140,.5)" stroke-width="1.5" stroke-dasharray="3 2"/>
    ${tagPill(0, 22, '▶ 入口', '#f7e8b8', 'rgba(244,217,140,.65)')}
  </g>`;
}

// 立体宝箱图标
function chestGlyph(x, y, label){
  return `<g transform="translate(${x},${y})">
    <polygon points="-11,-4 0,-9 11,-4 0,1" fill="#f4d98c" stroke="#3a2a08" stroke-width="1"/>
    <polygon points="-11,-4 0,1 0,10 -11,5" fill="#c7953b" stroke="#3a2a08" stroke-width="1"/>
    <polygon points="0,1 11,-4 11,5 0,10" fill="#9c7023" stroke="#3a2a08" stroke-width="1"/>
    ${label ? tagPill(0, -18, '🎁 ' + label, '#ffe9a8', 'rgba(244,217,140,.7)') : ''}
  </g>`;
}

// 步骤编号圆点（支持高亮脉冲与点击联动）
function stepBadge(n, x, y, label, hi){
  const on = hi === n;
  const dim = hi && !on;
  return `<g class="sv-node ${dim ? 'dim' : ''}" data-sv-step="${n}" transform="translate(${x},${y})">
    ${on ? `<circle class="sv-pulse" r="14" fill="none" stroke="#f4d98c" stroke-width="2.5"/>` : ''}
    <circle r="${on ? 14 : 12}" fill="${on ? '#f4d98c' : '#1b384f'}" stroke="${on ? '#fff' : '#f4d98c'}" stroke-width="2"/>
    <text y="4.5" text-anchor="middle" fill="${on ? '#3a2a08' : '#f7e8b8'}" font-size="12" font-weight="700">${n}</text>
    ${label ? tagPill(0, 24, label, on ? '#fff6d4' : '#e6f1f7', on ? 'rgba(244,217,140,.85)' : 'rgba(255,255,255,.28)') : ''}
  </g>`;
}

const COMMON_DEFS = `
  <defs>
    <linearGradient id="svAltarBeam" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="#6ee7b7" stop-opacity=".85"/>
      <stop offset="100%" stop-color="#6ee7b7" stop-opacity="0"/>
    </linearGradient>
    <marker id="svArrGold" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,1 L9,5 L0,9 Z" fill="#f4d98c"/>
    </marker>
    <marker id="svArrMint" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,1 L9,5 L0,9 Z" fill="#6ee7b7"/>
    </marker>
    <marker id="svArrSky" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0,1 L9,5 L0,9 Z" fill="#8fd8ff"/>
    </marker>
    <pattern id="svAbyssGrid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M24 0 L0 0 0 24" fill="none" stroke="rgba(143,216,255,.06)" stroke-width="1"/>
    </pattern>
  </defs>`;

const SHRINE_VIZ = {
  Dungeon060: {
    code: '0.1',
    title: '乌可乌侯神庙 · 创造之力',
    sub: '究极手教学 · 宝箱：琥珀',
    badges: [['究极手','mint'],['搭桥 + 滑索','gold'],['1 个宝箱','cyan']],
    steps: [
      {n:1, title:'第一断崖：抓取单块石板平铺搭桥', desc:'用「究极手」抓起入口左侧石板，水平架在断崖两侧之间，直接走过第一处深渊。'},
      {n:2, title:'第二宽沟：双板首尾粘合过沟 + 斜靠拿琥珀', desc:'把两块石板首尾对齐粘成加长桥跨过宽沟；想拿右侧高台宝箱（琥珀），可先将长石板斜靠在右墙当坡道走上去。'},
      {n:3, title:'铁轨滑索：木板粘双挂钩扣轨滑行', desc:'把两个铁钩并排粘在木板正上方中央，用究极手将双钩挂上头顶斜向下铁轨，立刻站上木板顺势滑向终点祭坛。'}
    ],
    tip: '<b>操作窍门：</b>按住 R 旋转石板前，先让林克正对石板边缘最不容易转歪；最后铁轨段只要两个挂钩都扣进铁轨，站上木板就会自动滑到底。',
    iso: (hi) => `<svg viewBox="0 0 640 370" aria-label="乌可乌侯神庙 2.5D 立体结构图">
      ${COMMON_DEFS}
      <rect width="640" height="370" fill="url(#svAbyssGrid)"/>
      <!-- 底部深渊标注 -->
      <text x="195" y="340" fill="rgba(143,216,255,.35)" font-size="11" text-anchor="middle">▼ 下方为深渊（需搭桥跨越）</text>

      <!-- 平台 1：入口区 -->
      ${isoSlab([[118,224],[182,254],[116,288],[52,258]], 26, '#1c3b52', '#112636', '#0b1a26', '#4a7694')}
      ${startGlyph(96, 256)}

      <!-- 平台 2：中段大厅 -->
      ${isoSlab([[282,148],[378,192],[298,232],[202,188]], 30, '#20425c', '#132a3d', '#0d1d2b', '#5283a6')}

      <!-- 右侧高台（宝箱：琥珀，明显抬高 42px） -->
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        ${isoSlab([[398,176],[458,204],[410,228],[350,200]], 48, '#284f68', '#173245', '#0e202e', '#f4d98c')}
        ${chestGlyph(404, 198, '琥珀宝箱')}
        <!-- 斜靠石板坡道示意 -->
        <polygon points="348,218 378,200 390,206 360,224" fill="#a87c4f" stroke="#f4d98c" stroke-width="1.3" stroke-dasharray="3 2"/>
        <text x="366" y="242" fill="#f4d98c" font-size="9.5" text-anchor="middle">斜靠石板当坡道</text>
      </g>

      <!-- 平台 3：终点祭坛高台 -->
      ${isoSlab([[512,68],[596,108],[532,140],[448,100]], 34, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
      ${altarGlyph(538, 102)}

      <!-- 步骤 1：单板搭桥 + 绿色抓取箭头 -->
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        <!-- 地面待抓取石板虚影 -->
        <polygon points="108,232 132,222 146,229 122,239" fill="none" stroke="#6ee7b7" stroke-width="1.3" stroke-dasharray="3 2"/>
        <path d="M128,224 Q146,204 176,208" fill="none" stroke="#6ee7b7" stroke-width="1.8" stroke-dasharray="4 2" marker-end="url(#svArrMint)"/>
        <!-- 已铺好的单块石板 -->
        <polygon points="154,230 220,198 240,208 174,240" fill="#a87c4f" stroke="#f4d98c" stroke-width="1.6"/>
        <polygon points="174,240 240,208 240,214 174,246" fill="#785633"/>
      </g>

      <!-- 步骤 2：双板首尾拼接（绿色粘合胶点） -->
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        <polygon points="246,174 300,148 318,156 264,182" fill="#a87c4f" stroke="#f4d98c" stroke-width="1.5"/>
        <polygon points="302,147 356,121 374,129 320,155" fill="#a87c4f" stroke="#f4d98c" stroke-width="1.5"/>
        <!-- 绿色究极手粘合胶球 -->
        <circle cx="309" cy="151" r="6" fill="#6ee7b7" stroke="#0b241c" stroke-width="1.5"/>
        <text x="278" y="136" fill="#6ee7b7" font-size="10" text-anchor="middle" font-weight="600">🟢 首尾粘合</text>
      </g>

      <!-- 步骤 3：架空铁轨 + 木板双挂钩滑索 -->
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        <!-- 铁轨左右立柱 -->
        <line x1="344" y1="168" x2="344" y2="112" stroke="#8fd8ff" stroke-width="3"/>
        <line x1="474" y1="108" x2="474" y2="62" stroke="#8fd8ff" stroke-width="3"/>
        <!-- 架空铁轨主杆 -->
        <line x1="342" y1="114" x2="476" y2="64" stroke="#8fd8ff" stroke-width="4.5" stroke-linecap="round"/>
        <!-- 滑索载具：双挂钩 + 木板 -->
        <g transform="translate(408,90) rotate(-20)">
          <path d="M-12,-4 C-12,-14 -4,-14 -4,-4 M4,-4 C4,-14 12,-14 12,-4" fill="none" stroke="#f4d98c" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="-8" cy="2" r="3" fill="#6ee7b7"/>
          <circle cx="8" cy="2" r="3" fill="#6ee7b7"/>
          <rect x="-24" y="2" width="48" height="10" rx="2.5" fill="#b38252" stroke="#f4d98c" stroke-width="1.4"/>
        </g>
        <!-- 滑行方向箭头 -->
        <path d="M372,118 L452,88" fill="none" stroke="#6ee7b7" stroke-width="2.2" stroke-dasharray="5 3" marker-end="url(#svArrMint)"/>
        ${tagPill(395, 52, '木板顶粘双钩挂上铁轨', '#cceeff', 'rgba(143,216,255,.65)')}
      </g>

      <!-- 路线指引虚线 -->
      <path d="M126,248 L194,216 L260,188" fill="none" stroke="rgba(244,217,140,.65)" stroke-width="2" stroke-dasharray="4 4" marker-end="url(#svArrGold)"/>

      <!-- 3 个可点击步骤节点 -->
      ${stepBadge(1, 196, 224, '① 单板搭桥', hi)}
      ${stepBadge(2, 310, 182, '② 双板+宝箱', hi)}
      ${stepBadge(3, 418, 122, '③ 双钩滑索', hi)}
    </svg>`,
    diagram: (hi) => `<svg viewBox="0 0 540 94" aria-label="乌可乌侯神庙解谜逻辑链">
      ${COMMON_DEFS}
      ${[
        [1, 8,   14, 156, 64, '① 单板搭桥', '抓取石板 → 跨第一断崖'],
        [2, 192, 14, 156, 64, '② 双板粘合 + 宝箱', '首尾拼接 → 斜搭拿琥珀'],
        [3, 376, 14, 156, 64, '③ 双挂钩滑索', '木板+双钩挂轨 → 进祭坛']
      ].map(([n,x,y,w,h,t,b])=>{
        const on=hi===n, dim=hi&&!on;
        return `<g class="sv-node ${dim?'dim':''}" data-sv-step="${n}">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${on?'rgba(244,217,140,.18)':'rgba(255,255,255,.06)'}" stroke="${on?'#f4d98c':'rgba(255,255,255,.2)'}" stroke-width="${on?2:1.2}"/>
          <text x="${x+12}" y="${y+25}" fill="${on?'#fff6d4':'#f4d98c'}" font-size="11.5" font-weight="700">${t}</text>
          <text x="${x+12}" y="${y+46}" fill="rgba(255,255,255,.82)" font-size="10.5">${b}</text>
        </g>`;
      }).join('')}
      <line x1="164" y1="46" x2="188" y2="46" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
      <line x1="348" y1="46" x2="372" y2="46" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
    </svg>`
  },

  Dungeon062: {
    code: '0.2',
    title: '伊恩伊萨神庙 · 组合之力',
    sub: '余料建造教学 · 宝箱：木箭 ×10',
    badges: [['余料建造','mint'],['解谜 + 实战','gold'],['1 个宝箱','cyan']],
    steps: [
      {n:1, title:'入口合成石锤：生锈双手剑 + 大石块破墙', desc:'拾取入口双手剑，用「余料建造」粘合旁边大岩石做成石锤，直接砸碎前方裂纹石墙进入大厅。'},
      {n:2, title:'敲断左侧脆石柱 → 拿高台宝箱（木箭 ×10）', desc:'进大厅后看左侧高石柱顶部的宝箱，用石锤敲碎下方脆弱的石柱，宝箱会直接掉到地上。'},
      {n:3, title:'右侧侧室：火焰果附箭烧藤蔓 → 取小钥匙', desc:'进右侧侧室摘火焰果，拉弓按十字键上附着火焰果，射向高台垂落的易燃藤蔓，烧断后宝箱掉落拿「小钥匙」。'},
      {n:4, title:'开门击败兵队魔像 → 砸开终点裂纹墙', desc:'用小钥匙开中央锁门，用火焰果点燃枯草或石锤击败魔像，再砸碎最后一道裂纹石墙抵达祭坛。'}
    ],
    tip: '<b>操作窍门：</b>石锤打碎也不用慌，大厅两侧都有备用大石块可随时重新组合；拉弓时按十字键「上」即可快速给箭附着火焰果。',
    iso: (hi) => `<svg viewBox="0 0 640 370" aria-label="伊恩伊萨神庙 2.5D 立体结构图">
      ${COMMON_DEFS}
      <rect width="640" height="370" fill="url(#svAbyssGrid)"/>

      <!-- 入口房间 -->
      ${isoSlab([[120,236],[204,274],[136,308],[52,270]], 24, '#1c3b52', '#112636', '#0b1a26', '#4a7694')}
      ${startGlyph(100, 272)}

      <!-- 中央大厅 -->
      ${isoSlab([[306,144],[432,202],[318,258],[192,200]], 26, '#20425c', '#132a3d', '#0d1d2b', '#5283a6')}

      <!-- 右侧火焰果侧室 -->
      ${isoSlab([[454,114],[566,166],[494,202],[382,150]], 26, '#244760', '#162f42', '#0f2130', '#5a8eb3')}

      <!-- 终点祭坛室 -->
      ${isoSlab([[284,56],[372,96],[304,130],[216,90]], 30, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
      ${altarGlyph(294, 88)}

      <!-- 步骤 1：裂纹石墙 -->
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        <polygon points="154,244 214,214 214,186 154,216" fill="#6b5c4d" stroke="#f4d98c" stroke-width="1.6"/>
        <path d="M174,212 L184,224 L178,232 M194,202 L202,216" stroke="#f4d98c" stroke-width="1.8" fill="none"/>
        ${tagPill(172, 178, '🔨 石锤砸碎裂纹墙', '#ffe9a8', 'rgba(244,217,140,.7)')}
      </g>

      <!-- 步骤 2：高石柱 + 宝箱 -->
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        <polygon points="242,190 256,183 270,190 256,197" fill="#70899c"/>
        <rect x="244" y="142" width="24" height="50" fill="#4f687a" stroke="#9ec0d6" stroke-width="1.3"/>
        <path d="M248,166 L264,174 M262,162 L248,176" stroke="#ffab66" stroke-width="1.6"/>
        ${chestGlyph(256, 134, '敲柱掉宝箱')}
      </g>

      <!-- 步骤 3：右侧高台 + 易燃藤蔓 + 钥匙宝箱 -->
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        ${isoSlab([[486,96],[534,118],[496,136],[448,114]], 36, '#2a5169', '#193547', '#102330', '#ffab66')}
        <path d="M466,126 L456,162 M482,130 L480,166 M498,132 L506,164" stroke="#ffab66" stroke-width="2.6" stroke-dasharray="5 3"/>
        ${chestGlyph(492, 108, '🔥 烧藤拿小钥匙')}
      </g>

      <!-- 路线指引 -->
      <path d="M132,262 L212,226 L312,196 L432,162" fill="none" stroke="rgba(244,217,140,.7)" stroke-width="2" stroke-dasharray="4 4" marker-end="url(#svArrGold)"/>
      <path d="M356,156 L316,124" fill="none" stroke="#6ee7b7" stroke-width="2.4" marker-end="url(#svArrMint)"/>

      ${stepBadge(1, 184, 242, '① 合成石锤破墙', hi)}
      ${stepBadge(2, 256, 204, '② 敲柱拿木箭', hi)}
      ${stepBadge(3, 468, 178, '③ 火焰果烧藤', hi)}
      ${stepBadge(4, 342, 128, '④ 开锁门→祭坛', hi)}
    </svg>`,
    diagram: (hi) => `<svg viewBox="0 0 540 120" aria-label="伊恩伊萨神庙解谜逻辑链">
      ${COMMON_DEFS}
      ${[
        [1, 8,   34, 120, 54, '① 合成石锤', '剑+石块 → 破石墙'],
        [2, 160, 6,  146, 46, '② 支线宝箱(可选)', '敲碎石柱 → 木箭×10'],
        [3, 160, 66, 146, 48, '③ 火焰果附箭', '烧断藤蔓 → 拿小钥匙'],
        [4, 342, 34, 190, 54, '④ 开锁门 → 终局', '击败魔像 → 破墙进祭坛']
      ].map(([n,x,y,w,h,t,b])=>{
        const on=hi===n, dim=hi&&!on;
        return `<g class="sv-node ${dim?'dim':''}" data-sv-step="${n}">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${on?'rgba(244,217,140,.18)':'rgba(255,255,255,.06)'}" stroke="${on?'#f4d98c':n===2?'rgba(143,216,255,.45)':'rgba(255,255,255,.2)'}" stroke-width="${on?2:1.2}" ${n===2&&!on?'stroke-dasharray="4 3"':''}/>
          <text x="${x+12}" y="${y+21}" fill="${on?'#fff6d4':n===2?'#8fd8ff':'#f4d98c'}" font-size="11.5" font-weight="700">${t}</text>
          <text x="${x+12}" y="${y+39}" fill="rgba(255,255,255,.82)" font-size="10.5">${b}</text>
        </g>`;
      }).join('')}
      <path d="M128,54 L156,30" stroke="#8fd8ff" stroke-width="1.5" stroke-dasharray="3 2" fill="none" marker-end="url(#svArrSky)"/>
      <path d="M128,68 L156,88" stroke="#f4d98c" stroke-width="1.8" fill="none" marker-end="url(#svArrGold)"/>
      <path d="M306,88 L338,66" stroke="#6ee7b7" stroke-width="2" fill="none" marker-end="url(#svArrMint)"/>
    </svg>`
  },

  Dungeon061: {
    code: '0.3',
    title: '古塔恩巴奇神庙 · 上升之力',
    sub: '通天术教学 · 宝箱：石斧 + 魔像之弓',
    badges: [['通天术','mint'],['三层垂直剖面','gold'],['2 个宝箱','cyan']],
    steps: [
      {n:1, title:'1F 矮石台：正下方发动通天术穿顶上 2F', desc:'走到右侧突出的低矮石台正下方，开启「通天术」等瞄准圈变绿后直接穿透顶棚上到二层。'},
      {n:2, title:'2F 清魔像 + 两个宝箱（石斧 / 魔像之弓）', desc:'击败兵队魔像。左侧小石柱下方用通天术上去拿「石斧」；右侧劈碎木箱露出低矮顶棚，钻进去再用通天术上高台拿「魔像之弓」。'},
      {n:3, title:'移动石板：砍绳放桥 → 等绿圈连续通天术登顶', desc:'砍断吊桥两侧绳索放倒石板并走上去，等头顶移动平台滑到正上方出现绿圈时发动通天术，登顶抵达祭坛。'}
    ],
    tip: '<b>操作窍门：</b>钻出地面前可以暂停观察四周环境，确认安全再按 A 钻出；移动平台不用急着追，站稳等它滑到正上方变绿即可。',
    iso: (hi) => `<svg viewBox="0 0 640 370" aria-label="古塔恩巴奇神庙 2.5D 三层垂直结构图">
      ${COMMON_DEFS}
      <rect width="640" height="370" fill="url(#svAbyssGrid)"/>
      <!-- 楼层标尺 -->
      <text x="38" y="294" fill="rgba(255,255,255,.55)" font-size="12" font-weight="700">1F</text>
      <text x="38" y="196" fill="rgba(255,255,255,.55)" font-size="12" font-weight="700">2F</text>
      <text x="38" y="96" fill="#6ee7b7" font-size="12" font-weight="700">3F</text>

      <!-- 1F 底层地面（立体剖面） -->
      <rect x="74" y="280" width="490" height="24" rx="5" fill="#1c3b52" stroke="#4a7694" stroke-width="1.5"/>
      <rect x="74" y="304" width="490" height="12" rx="3" fill="#0d1f2e"/>
      ${startGlyph(112, 278)}

      <!-- 2F 中层楼板 -->
      <rect x="148" y="182" width="380" height="22" rx="5" fill="#224763" stroke="#5e93b8" stroke-width="1.5"/>
      <rect x="148" y="204" width="380" height="10" rx="3" fill="#102536"/>

      <!-- 2F 两个宝箱支线标注 -->
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        ${chestGlyph(192, 168, '石斧')}
        ${chestGlyph(308, 168, '劈箱穿顶→弓')}
      </g>

      <!-- 3F 顶层祭坛 -->
      <rect x="348" y="82" width="210" height="22" rx="5" fill="#1b474d" stroke="#6ee7b7" stroke-width="1.8"/>
      <rect x="348" y="104" width="210" height="10" rx="3" fill="#0d262b"/>
      ${altarGlyph(502, 78)}

      <!-- 移动平台 -->
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        <line x1="366" y1="142" x2="486" y2="142" stroke="rgba(143,216,255,.4)" stroke-width="2" stroke-dasharray="4 3"/>
        <rect x="386" y="132" width="76" height="16" rx="4" fill="#2f5e73" stroke="#f4d98c" stroke-width="1.6"/>
        <text x="424" y="144" fill="#fff6d4" font-size="9.5" text-anchor="middle" font-weight="600">⇄ 移动平台</text>
      </g>

      <!-- 通天术穿透绿光柱 1 & 2 -->
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        <path d="M214,278 L214,208" stroke="#6ee7b7" stroke-width="3.2" stroke-dasharray="5 3" marker-end="url(#svArrMint)"/>
        ${tagPill(264, 246, '↑ 绿圈穿顶', '#b7f7db', 'rgba(110,231,183,.65)')}
      </g>
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        <path d="M424,180 L424,152" stroke="#6ee7b7" stroke-width="3" stroke-dasharray="4 2" marker-end="url(#svArrMint)"/>
        <path d="M424,130 L424,108" stroke="#6ee7b7" stroke-width="3" stroke-dasharray="4 2" marker-end="url(#svArrMint)"/>
      </g>

      ${stepBadge(1, 214, 292, '① 底层通天术', hi)}
      ${stepBadge(2, 252, 193, '② 二层清怪+双宝箱', hi)}
      ${stepBadge(3, 424, 93, '③ 移动台登顶', hi)}
    </svg>`,
    diagram: (hi) => `<svg viewBox="0 0 540 94" aria-label="古塔恩巴奇神庙解谜逻辑链">
      ${COMMON_DEFS}
      ${[
        [1, 8,   14, 156, 64, '① 底层矮台', '正下方通天术 → 穿顶上二层'],
        [2, 192, 14, 156, 64, '② 二层双宝箱', '清魔像 + 劈箱子 → 两次穿顶'],
        [3, 376, 14, 156, 64, '③ 移动平台登顶', '砍绳落板 → 等绿圈穿顶过关']
      ].map(([n,x,y,w,h,t,b])=>{
        const on=hi===n, dim=hi&&!on;
        return `<g class="sv-node ${dim?'dim':''}" data-sv-step="${n}">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${on?'rgba(244,217,140,.18)':'rgba(255,255,255,.06)'}" stroke="${on?'#f4d98c':'rgba(255,255,255,.2)'}" stroke-width="${on?2:1.2}"/>
          <text x="${x+12}" y="${y+25}" fill="${on?'#fff6d4':'#f4d98c'}" font-size="11.5" font-weight="700">${t}</text>
          <text x="${x+12}" y="${y+46}" fill="rgba(255,255,255,.82)" font-size="10.5">${b}</text>
        </g>`;
      }).join('')}
      <line x1="164" y1="46" x2="188" y2="46" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
      <line x1="348" y1="46" x2="372" y2="46" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
    </svg>`
  },

  Dungeon063: {
    code: '0.4',
    title: '纳裘亚哈神庙 · 倒流之力',
    sub: '倒转乾坤教学 · 宝箱：木箭 ×10',
    badges: [['倒转乾坤','mint'],['水道 + 时钟门','gold'],['1 个宝箱','cyan']],
    steps: [
      {n:1, title:'第一水道：站木筏发动倒转乾坤逆流回上游', desc:'跳上顺水漂来的木筏，对脚下木筏发动「倒转乾坤」，木筏会沿原路逆流带你回到上游平台。'},
      {n:2, title:'第二瀑布：等木筏落下后倒流飞上高台', desc:'走到瀑布底端，等上游木筏冲落水面，跳上去立刻发动倒转乾坤，顺着落水轨迹直接升上瀑布顶端。'},
      {n:3, title:'顺路反转水车 → 拿左侧高台宝箱（木箭 ×10）', desc:'高台左侧有旋转水车，对水车发动倒转乾坤让它反向转，踩着叶片跳上高台拿宝箱。'},
      {n:4, title:'双指针时钟门：重合亮绿瞬间倒转开铁门', desc:'终点前有一大一小反向旋转的指针。等两根指针重叠成一条直线（门亮绿）的瞬间对其中一根发动倒转乾坤，铁门持续打开。'}
    ],
    tip: '<b>操作窍门：</b>倒转乾坤瞄准期间时间完全静止，完全不用抢手速——看到两根指针重合的瞬间按能力键慢慢选中即可。',
    iso: (hi) => `<svg viewBox="0 0 640 370" aria-label="纳裘亚哈神庙 2.5D 立体结构图">
      ${COMMON_DEFS}
      <rect width="640" height="370" fill="url(#svAbyssGrid)"/>

      <!-- 下游水道 -->
      ${isoSlab([[154,232],[232,268],[132,316],[54,280]], 20, '#103c59', '#0a2538', '#071a29', '#4998c9')}
      ${startGlyph(96, 286)}

      <!-- 中段平台 -->
      ${isoSlab([[268,180],[346,216],[252,260],[174,224]], 26, '#1f425c', '#132a3d', '#0c1c29', '#5283a6')}

      <!-- 瀑布立面 -->
      <polygon points="268,180 346,216 346,136 268,100" fill="#154d70" stroke="#7fd6ff" stroke-width="1.6"/>
      <path d="M286,114 L286,184 M306,124 L306,194 M326,134 L326,204" stroke="#8fd8ff" stroke-width="2.4" stroke-dasharray="6 4" opacity=".85"/>

      <!-- 顶层祭坛高台 -->
      ${isoSlab([[432,48],[576,114],[444,176],[300,110]], 30, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
      ${altarGlyph(512, 108)}

      <!-- 步骤 1：木筏逆流 -->
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        <rect x="118" y="264" width="38" height="16" rx="4" fill="#a87c4f" stroke="#f4d98c" stroke-width="1.5" transform="rotate(-24 137 272)"/>
        <path d="M148,262 L212,232" stroke="#f4d98c" stroke-width="2.6" stroke-dasharray="5 3" marker-end="url(#svArrGold)"/>
      </g>

      <!-- 步骤 2：瀑布倒流升空 -->
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        <path d="M280,204 Q264,148 312,116" fill="none" stroke="#f4d98c" stroke-width="2.8" stroke-dasharray="5 3" marker-end="url(#svArrGold)"/>
      </g>

      <!-- 步骤 3：水车宝箱 -->
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        <circle cx="352" cy="84" r="20" fill="rgba(143,216,255,.12)" stroke="#8fd8ff" stroke-width="2.4" stroke-dasharray="6 4"/>
        ${chestGlyph(352, 62, '反转水车拿宝箱')}
      </g>

      <!-- 步骤 4：双指针时钟门 -->
      <g class="sv-node ${hi&&hi!==4?'dim':''}" data-sv-step="4" transform="translate(446,116)">
        <circle r="24" fill="rgba(8,20,32,.85)" stroke="#f4d98c" stroke-width="2"/>
        <line x1="0" y1="0" x2="0" y2="-18" stroke="#6ee7b7" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="0" y1="0" x2="0" y2="-12" stroke="#f4d98c" stroke-width="2" stroke-linecap="round"/>
        ${tagPill(0, 36, '两针重合瞬间倒转', '#b7f7db', 'rgba(110,231,183,.7)')}
      </g>

      ${stepBadge(1, 168, 256, '① 水道逆流', hi)}
      ${stepBadge(2, 272, 166, '② 瀑布升空', hi)}
      ${stepBadge(3, 352, 108, '③ 水车宝箱', hi)}
      ${stepBadge(4, 446, 116, '', hi)}
    </svg>`,
    diagram: (hi) => `<svg viewBox="0 0 540 120" aria-label="纳裘亚哈神庙解谜逻辑链">
      ${COMMON_DEFS}
      ${[
        [1, 8,   34, 112, 54, '① 水道逆流', '站木筏 → 倒转回上游'],
        [2, 146, 34, 116, 54, '② 瀑布升空', '等落筏 → 倒转飞高台'],
        [3, 286, 6,  118, 46, '③ 支线宝箱', '反转水车 → 木箭×10'],
        [4, 286, 66, 246, 48, '④ 双指针时钟门 → 祭坛', '两针重合亮绿瞬间倒转 → 门持续敞开']
      ].map(([n,x,y,w,h,t,b])=>{
        const on=hi===n, dim=hi&&!on;
        return `<g class="sv-node ${dim?'dim':''}" data-sv-step="${n}">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${on?'rgba(244,217,140,.18)':'rgba(255,255,255,.06)'}" stroke="${on?'#f4d98c':n===3?'rgba(143,216,255,.45)':'rgba(255,255,255,.2)'}" stroke-width="${on?2:1.2}" ${n===3&&!on?'stroke-dasharray="4 3"':''}/>
          <text x="${x+12}" y="${y+21}" fill="${on?'#fff6d4':n===3?'#8fd8ff':'#f4d98c'}" font-size="11.5" font-weight="700">${t}</text>
          <text x="${x+12}" y="${y+39}" fill="rgba(255,255,255,.82)" font-size="10.5">${b}</text>
        </g>`;
      }).join('')}
      <line x1="120" y1="61" x2="142" y2="61" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
      <path d="M262,52 L282,30" stroke="#8fd8ff" stroke-width="1.5" stroke-dasharray="3 2" fill="none" marker-end="url(#svArrSky)"/>
      <path d="M262,70 L282,88" stroke="#6ee7b7" stroke-width="2" fill="none" marker-end="url(#svArrMint)"/>
    </svg>`
  },

  // ===== 样板 A（3D 旋转/视角投影加强版）：吉欧希尼欧神庙 · 巧穿迷墙 =====
  Dungeon142: {
    archetype: 'puzzle',
    stageLabel: '2.5D 立体空间 + 穿墙投影示意',
    code: '1.10',
    title: '吉欧希尼欧神庙 · 巧穿迷墙',
    sub: '究极手 3D 旋转穿洞 · 宝箱：速速药',
    badges: [['A 类 · 旋转解谜','mint'],['究极手 3D 旋转','gold'],['1 个宝箱','cyan']],
    steps: [
      {n:1, title:'第一道墙：把「X 型石块」竖立旋转穿过十字墙洞', desc:'用究极手抓起中央的 X 型石块，按住 R 将它垂直立起并旋转 45° 对准墙上的斜十字/菱形缺口，直接平推穿到对侧。'},
      {n:2, title:'第二道墙：把「双 L 型立体块」先平放穿过再拿左侧宝箱', desc:'抓起后厅的双 L 型立体石块，先放倒对准墙洞轮廓穿过；穿过去后先把石块竖起来靠在左侧高台边当梯子，爬上去开宝箱拿「速速药」。'},
      {n:3, title:'终局登台：把双 L 型石块竖立靠向终点高台登顶', desc:'拿完宝箱后将双 L 型石块旋转竖起，像阶梯一样靠在正前方终点高台下，沿凸起台阶爬上祭坛通关。'}
    ],
    tip: '<b>3D 旋转窍门：</b>穿墙洞不用靠感觉瞎转——按住 R 后用「十字键左右/上下」每次正好转 45°，只需先看墙洞的轮廓，再把石块的<b>正面投影</b>转成和洞口一致即可一推即过。',
    iso: (hi) => `<svg viewBox="0 0 640 370" aria-label="吉欧希尼欧神庙 2.5D 立体空间与旋转投影图">
      ${COMMON_DEFS}
      <rect width="640" height="370" fill="url(#svAbyssGrid)"/>
      <!-- 入口前厅 -->
      ${isoSlab([[126,232],[214,274],[140,310],[52,268]], 24, '#1c3b52', '#112636', '#0b1a26', '#4a7694')}
      ${startGlyph(96, 270)}
      <!-- 中央迷墙厅 -->
      ${isoSlab([[300,152],[408,204],[312,252],[204,200]], 26, '#20425c', '#132a3d', '#0d1d2b', '#5283a6')}
      <!-- 终点高台（明显抬高） -->
      ${isoSlab([[486,62],[590,112],[512,150],[408,100]], 42, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
      ${altarGlyph(514, 98)}
      <!-- 左侧宝箱高台 -->
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        ${isoSlab([[244,82],[306,112],[264,132],[202,102]], 44, '#284f68', '#173245', '#0e202e', '#f4d98c')}
        ${chestGlyph(254, 102, '速速药宝箱')}
      </g>
      <!-- 迷墙 1（带十字形孔洞） -->
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        <polygon points="168,248 238,214 238,154 168,188" fill="#264459" stroke="#8fd8ff" stroke-width="1.6" opacity=".92"/>
        <!-- 墙上十字洞口 -->
        <path d="M197,196 L209,190 L209,202 L221,196 L221,206 L209,212 L209,224 L197,230 L197,218 L185,224 L185,214 L197,208 Z" fill="#06121e" stroke="#f4d98c" stroke-width="1.5"/>
        <!-- X 型石块穿过箭头 -->
        <path d="M144,242 L228,200" stroke="#6ee7b7" stroke-width="2.6" stroke-dasharray="5 3" marker-end="url(#svArrMint)"/>
      </g>
      <!-- 迷墙 2 + 双 L 立体块登台 -->
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        <polygon points="382,162 430,138 430,108 408,119 408,136 382,149" fill="#a87c4f" stroke="#f4d98c" stroke-width="1.6"/>
        <path d="M368,176 L432,126" stroke="#f4d98c" stroke-width="2.4" stroke-dasharray="4 3" marker-end="url(#svArrGold)"/>
        ${tagPill(446, 174, '竖立当阶梯爬上高台', '#fff6d4', 'rgba(244,217,140,.75)')}
      </g>
      <!-- 右下角：穿墙投影小框（专为旋转解谜设计的子视图） -->
      <g transform="translate(442,226)">
        <rect x="0" y="0" width="184" height="130" rx="14" fill="rgba(6,16,26,.92)" stroke="rgba(244,217,140,.65)" stroke-width="1.4"/>
        <text x="92" y="20" text-anchor="middle" fill="#f7e8b8" font-size="11" font-weight="700">📐 正视穿墙投影小图</text>
        <!-- 左：旋转前 -->
        <g transform="translate(46,72)">
          <rect x="-24" y="-24" width="48" height="48" rx="6" fill="rgba(255,255,255,.05)" stroke="rgba(255,255,255,.2)"/>
          <path d="M-14,-4 H14 V4 H-14 Z M-4,-14 V14 H4 V-14 Z" fill="#a87c4f" stroke="#f4d98c" transform="rotate(45)"/>
          <text y="38" text-anchor="middle" fill="#ffab66" font-size="9.5">平放卡住 ✕</text>
        </g>
        <path d="M76,72 L104,72" stroke="#6ee7b7" stroke-width="2" marker-end="url(#svArrMint)"/>
        <text x="90" y="63" text-anchor="middle" fill="#6ee7b7" font-size="9" font-weight="700">R+45°</text>
        <!-- 右：对准洞口 -->
        <g transform="translate(136,72)">
          <rect x="-24" y="-24" width="48" height="48" rx="6" fill="#122b3d" stroke="#6ee7b7"/>
          <path d="M-15,-5 H15 V5 H-15 Z M-5,-15 V15 H5 V-15 Z" fill="#06121e" stroke="#6ee7b7" stroke-dasharray="2 2"/>
          <path d="M-13,-3.5 H13 V3.5 H-13 Z M-3.5,-13 V13 H3.5 V-13 Z" fill="rgba(110,231,183,.45)" stroke="#6ee7b7"/>
          <text y="38" text-anchor="middle" fill="#b7f7db" font-size="9.5" font-weight="700">对齐穿洞 ✓</text>
        </g>
      </g>
      ${stepBadge(1, 198, 246, '① 旋转穿第一墙', hi)}
      ${stepBadge(2, 294, 184, '② 穿洞+左侧宝箱', hi)}
      ${stepBadge(3, 398, 128, '③ 竖立登顶祭坛', hi)}
    </svg>`,
    diagram: (hi) => `<svg viewBox="0 0 540 94" aria-label="吉欧希尼欧神庙解谜逻辑链">
      ${COMMON_DEFS}
      ${[
        [1, 8,   14, 156, 64, '① 观察墙洞轮廓', '按住 R 转 45° 对齐穿洞'],
        [2, 192, 14, 156, 64, '② 双 L 块穿墙+宝箱', '先穿洞 → 竖靠左台拿速速药'],
        [3, 376, 14, 156, 64, '③ 变身立体阶梯', '竖靠终点高台 → 攀爬进祭坛']
      ].map(([n,x,y,w,h,t,b])=>{
        const on=hi===n, dim=hi&&!on;
        return `<g class="sv-node ${dim?'dim':''}" data-sv-step="${n}">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${on?'rgba(244,217,140,.18)':'rgba(255,255,255,.06)'}" stroke="${on?'#f4d98c':'rgba(255,255,255,.2)'}" stroke-width="${on?2:1.2}"/>
          <text x="${x+12}" y="${y+25}" fill="${on?'#fff6d4':'#f4d98c'}" font-size="11.5" font-weight="700">${t}</text>
          <text x="${x+12}" y="${y+46}" fill="rgba(255,255,255,.82)" font-size="10.5">${b}</text>
        </g>`;
      }).join('')}
      <line x1="164" y1="46" x2="188" y2="46" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
      <line x1="348" y1="46" x2="372" y2="46" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
    </svg>`
  },

  // ===== 样板 B（劳鲁的祝福 · 外部解锁/水晶搬运型）：吉诺多卡奥神庙 =====
  Dungeon145: {
    archetype: 'blessing',
    stageLabel: '外部解锁流程 Diagram（室内无谜题）',
    reward: '💎 钻石 ×1（进门直拿宝箱 + 祝福之光）',
    code: '空岛',
    title: '吉诺多卡奥神庙 · 劳鲁的祝福',
    sub: '外部旋转浮岛运水晶 · 室内无解谜',
    badges: [['B 类 · 劳鲁的祝福','gold'],['外部水晶搬运','cyan'],['💎 钻石宝箱','mint']],
    steps: [
      {n:1, title:'调查底座触发绿光指引', desc:'抵达初始空岛西侧的「海拉鲁平原南空岛」，调查神庙底座，绿色光线会直指对面浮岛上的神庙水晶。'},
      {n:2, title:'敲击旋转机关接通空中浮桥', desc:'用武器轻敲神庙旁的转盘机关，把中间带延伸桥面的悬浮岛转到正对水晶岛的方向，铺出通道。'},
      {n:3, title:'搬运绿水晶回底座 → 进门直领钻石', desc:'用究极手把绿色水晶沿浮桥搬回底座即可解锁神庙；神庙内部没有任何谜题，直接开宝箱拿「钻石」和祝福之光。'}
    ],
    tip: '<b>劳鲁的祝福省时提示：</b>这类神庙难度 100% 在外面解锁——把绿色水晶放回底座触发动画后，进门直线走到底开宝箱即可，不用四处找隐藏机关。',
    iso: (hi) => `<svg viewBox="0 0 640 300" aria-label="吉诺多卡奥神庙外部解锁流程 Diagram">
      ${COMMON_DEFS}
      <rect width="640" height="300" fill="url(#svAbyssGrid)"/>
      <!-- 左侧：神庙主空岛 -->
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        ${isoSlab([[118,124],[198,162],[122,200],[42,162]], 22, '#1c3b52', '#112636', '#0b1a26', '#f4d98c')}
        <circle cx="120" cy="158" r="16" fill="rgba(110,231,183,.18)" stroke="#6ee7b7" stroke-width="2"/>
        ${tagPill(120, 118, '🏛️ 神庙底座', '#f7e8b8', 'rgba(244,217,140,.7)')}
      </g>
      <!-- 中间：可旋转浮岛 -->
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        <circle cx="318" cy="160" r="56" fill="rgba(143,216,255,.08)" stroke="rgba(143,216,255,.45)" stroke-width="1.8" stroke-dasharray="6 4"/>
        <rect x="246" y="146" width="144" height="28" rx="8" fill="#244963" stroke="#8fd8ff" stroke-width="1.8"/>
        <path d="M286,102 A64,64 0 0,1 356,106" fill="none" stroke="#f4d98c" stroke-width="2.4" marker-end="url(#svArrGold)"/>
        ${tagPill(318, 86, '🔄 敲机关旋转对接浮桥', '#cceeff', 'rgba(143,216,255,.7)')}
      </g>
      <!-- 右侧：绿水晶浮岛 -->
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        ${isoSlab([[524,124],[600,160],[524,196],[448,160]], 22, '#1b474d', '#112e34', '#0b1f24', '#6ee7b7')}
        <polygon points="524,132 540,154 524,174 508,154" fill="#6ee7b7" stroke="#fff" stroke-width="1.6"/>
        ${tagPill(524, 112, '💚 神庙水晶', '#b7f7db', 'rgba(110,231,183,.8)')}
        <!-- 搬运回程箭头 -->
        <path d="M500,174 Q320,236 144,176" fill="none" stroke="#6ee7b7" stroke-width="2.8" stroke-dasharray="6 4" marker-end="url(#svArrMint)"/>
        ${tagPill(318, 224, '究极手搬运水晶回底座 → 进门直领 💎 钻石', '#b7f7db', 'rgba(110,231,183,.75)')}
      </g>
      ${stepBadge(1, 120, 198, '① 调查底座', hi)}
      ${stepBadge(2, 318, 160, '', hi)}
      ${stepBadge(3, 524, 196, '③ 搬回解锁', hi)}
    </svg>`,
    diagram: (hi) => `<svg viewBox="0 0 540 94" aria-label="吉诺多卡奥神庙外部解锁逻辑链">
      ${COMMON_DEFS}
      ${[
        [1, 8,   14, 156, 64, '① 追踪绿光', '调查底座锁定水晶方向'],
        [2, 192, 14, 156, 64, '② 旋转空岛浮桥', '敲机关让延伸桥对齐水晶岛'],
        [3, 376, 14, 156, 64, '③ 搬回即通关', '室内无谜题 · 直领钻石宝箱']
      ].map(([n,x,y,w,h,t,b])=>{
        const on=hi===n, dim=hi&&!on;
        return `<g class="sv-node ${dim?'dim':''}" data-sv-step="${n}">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${on?'rgba(244,217,140,.18)':'rgba(255,255,255,.06)'}" stroke="${on?'#f4d98c':'rgba(255,255,255,.2)'}" stroke-width="${on?2:1.2}"/>
          <text x="${x+12}" y="${y+25}" fill="${on?'#fff6d4':'#f4d98c'}" font-size="11.5" font-weight="700">${t}</text>
          <text x="${x+12}" y="${y+46}" fill="rgba(255,255,255,.82)" font-size="10.5">${b}</text>
        </g>`;
      }).join('')}
      <line x1="164" y1="46" x2="188" y2="46" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
      <line x1="348" y1="46" x2="372" y2="46" stroke="#6ee7b7" stroke-width="1.8" marker-end="url(#svArrMint)"/>
    </svg>`
  },

  // ===== 样板 C（孑然一身之战 · 裸装战术竞技场 + 开局核心配装小图）：卡米兹纳神庙 =====
  Dungeon077: {
    archetype: 'proving',
    stageLabel: '2.5D 战术实景 + 开局配装小图',
    code: '初等',
    title: '卡米兹纳神庙 · 孑然一身之战 初等',
    sub: '裸装清场 · 宝箱：弹簧盾',
    badges: [['C 类 · 孑然一身之战','orange'],['战术实景 + 配装小图','gold'],['🎁 弹簧盾','cyan']],
    steps: [
      {n:1, title:'开局右转抢装备：木棒 + 盾 + 弓箭 + 粘尖刺球', desc:'进场没收全部自带装备，立刻向入口右侧武器架冲刺，拿齐木棒、木盾、弓与木箭，第一时间用「余料建造」把地上尖刺铁球粘到木棒上做成高伤击飞锤。'},
      {n:2, title:'贴左路掩体绕开红区 → 优先点杀高台弓箭手', desc:'避开左侧弓箭手的红色警戒视野扇区，贴着木箱与石柱绕到高台下方，直接弓箭爆头或爬台敲落弓箭手，消除远程骚扰。'},
      {n:3, title:'借中央石柱拉单挑清场 → 拿弹簧盾通关', desc:'利用中场两根立体石柱卡视野，逐个引出近战兵队魔像单挑（尖刺重锤蓄力可直接击飞倒地），全灭后大门打开，开宝箱拿「弹簧盾」。'}
    ],
    tip: '<b>裸装逃课技巧：</b>进神庙前先吃一份<b>攻击力提升 Lv3 或防御力提升料理</b>，增益效果会带进神庙！武器坏了立刻把魔像掉落的「兵队魔像的角」粘到新木棒上。',
    iso: (hi) => `<svg viewBox="0 0 640 390" aria-label="卡米兹纳神庙 2.5D 竞技场战术实景与开局配装图">
      ${COMMON_DEFS}
      <rect width="640" height="390" fill="url(#svAbyssGrid)"/>
      <!-- 主竞技场地面 -->
      ${isoSlab([[312,68],[564,186],[312,306],[60,186]], 24, '#183448', '#0f2230', '#091621', '#4d7c9c')}
      ${startGlyph(132, 224)}
      <!-- 终点门（清怪解锁） -->
      <g transform="translate(486,142)">
        ${altarGlyph(0, 0)}
        ${chestGlyph(-52, 20, '弹簧盾')}
      </g>
      <!-- 弓箭手红色警戒视野扇区（避开区） -->
      <g class="sv-node ${hi&&hi!==2?'dim':''}" data-sv-step="2">
        <path d="M242,146 L356,174 A118,62 0 0,1 286,232 Z" fill="rgba(255,107,94,.18)" stroke="rgba(255,107,94,.5)" stroke-width="1.2" stroke-dasharray="4 3"/>
        <text x="306" y="196" fill="rgba(255,176,168,.85)" font-size="9.5" text-anchor="middle" font-weight="600">⚠ 箭雨警戒区</text>
        <!-- 左侧高台（明显抬高） -->
        ${isoSlab([[236,112],[292,138],[248,160],[192,134]], 40, '#3a2626', '#261818', '#170e0e', '#ffab66')}
        <!-- 弓箭手魔像造型 -->
        <circle cx="242" cy="130" r="9" fill="#ff6b5e" stroke="#fff" stroke-width="1.5"/>
        <path d="M249,122 Q258,130 249,138" fill="none" stroke="#f4d98c" stroke-width="2"/>
        ${tagPill(242, 96, '🏹 高台弓箭手(绕后先清)', '#ffd2aa', 'rgba(255,171,102,.85)')}
        <!-- 安全贴边绕后虚线 -->
        <path d="M144,210 Q148,158 198,144" fill="none" stroke="#6ee7b7" stroke-width="2.4" stroke-dasharray="5 3" marker-end="url(#svArrMint)"/>
        <text x="134" y="166" fill="#b7f7db" font-size="9.5" text-anchor="middle" font-weight="600">安全绕后</text>
      </g>
      <!-- 立体掩体石柱 ×2（中场卡视野） -->
      <g class="sv-node ${hi&&hi!==3?'dim':''}" data-sv-step="3">
        ${isoSlab([[310,144],[332,154],[310,164],[288,154]], 44, '#355c78', '#213c50', '#142736', '#8fd8ff')}
        ${isoSlab([[354,196],[376,206],[354,216],[332,206]], 44, '#355c78', '#213c50', '#142736', '#8fd8ff')}
        <!-- 中央巡逻兵队魔像 ×2 -->
        <g transform="translate(342,172)">
          <polygon points="0,-10 9,4 -9,4" fill="#ff6b5e" stroke="#fff" stroke-width="1.4"/>
          <circle cy="-12" r="4" fill="#ffd2aa"/>
        </g>
        <g transform="translate(402,202)">
          <polygon points="0,-10 9,4 -9,4" fill="#ff6b5e" stroke="#fff" stroke-width="1.4"/>
          <circle cy="-12" r="4" fill="#ffd2aa"/>
        </g>
        ${tagPill(382, 148, '🏛️ 绕石柱拉单挑清魔像', '#ffb8b0', 'rgba(255,107,94,.75)')}
      </g>
      <!-- 步骤 1：入口右侧武器架 + 尖刺铁球实体造型 -->
      <g class="sv-node ${hi&&hi!==1?'dim':''}" data-sv-step="1">
        ${isoSlab([[232,240],[286,264],[244,286],[190,262]], 14, '#294c63', '#183040', '#10212e', '#6ee7b7')}
        <!-- 武器架木棒 + 尖刺铁球 -->
        <line x1="214" y1="256" x2="236" y2="244" stroke="#c89566" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="252" cy="258" r="7" fill="#4b6170" stroke="#f4d98c" stroke-width="1.4"/>
        <path d="M252,248 V268 M242,258 H262" stroke="#f4d98c" stroke-width="1.4"/>
        ${tagPill(238, 224, '⚔️ 武器架 + 尖刺铁球', '#b7f7db', 'rgba(110,231,183,.8)')}
      </g>
      <!-- 右下角：开局核心配装小图（与 A 类同款视觉语言） -->
      <g transform="translate(414,248)">
        <rect x="0" y="0" width="212" height="128" rx="14" fill="rgba(6,16,26,.92)" stroke="rgba(244,217,140,.65)" stroke-width="1.4"/>
        <text x="106" y="20" text-anchor="middle" fill="#f7e8b8" font-size="11" font-weight="700">🛠️ 开局必粘 · 余料配装</text>
        <!-- 木棒 -->
        <g transform="translate(34,62)">
          <rect x="-18" y="-18" width="36" height="36" rx="8" fill="rgba(255,255,255,.05)" stroke="rgba(255,255,255,.18)"/>
          <line x1="-10" y1="10" x2="10" y2="-10" stroke="#c89566" stroke-width="4" stroke-linecap="round"/>
          <text y="31" text-anchor="middle" fill="#d6e4ec" font-size="9.5">木棒</text>
        </g>
        <text x="64" y="66" text-anchor="middle" fill="#6ee7b7" font-size="14" font-weight="700">+</text>
        <!-- 尖刺铁球 -->
        <g transform="translate(94,62)">
          <rect x="-18" y="-18" width="36" height="36" rx="8" fill="rgba(255,255,255,.05)" stroke="rgba(255,255,255,.18)"/>
          <circle r="8" fill="#516878" stroke="#f4d98c" stroke-width="1.4"/>
          <path d="M0,-12 V12 M-12,0 H12 M-8,-8 L8,8 M8,-8 L-8,8" stroke="#f4d98c" stroke-width="1.3"/>
          <text y="31" text-anchor="middle" fill="#ffd2aa" font-size="9.5">尖刺球</text>
        </g>
        <path d="M118,62 L138,62" stroke="#6ee7b7" stroke-width="2" marker-end="url(#svArrMint)"/>
        <!-- 合成结果：尖刺重锤 -->
        <g transform="translate(168,62)">
          <rect x="-22" y="-22" width="44" height="44" rx="10" fill="rgba(110,231,183,.14)" stroke="#6ee7b7" stroke-width="1.5"/>
          <line x1="-12" y1="12" x2="4" y2="-4" stroke="#c89566" stroke-width="4" stroke-linecap="round"/>
          <circle cx="6" cy="-6" r="7" fill="#6ee7b7" opacity=".35"/>
          <circle cx="7" cy="-7" r="6.5" fill="#516878" stroke="#f4d98c" stroke-width="1.4"/>
          <text y="33" text-anchor="middle" fill="#b7f7db" font-size="9.5" font-weight="700">击飞重锤</text>
        </g>
        <text x="106" y="114" text-anchor="middle" fill="rgba(255,255,255,.72)" font-size="9">提示：进门前吃攻/防料理效果可带入</text>
      </g>
      ${stepBadge(1, 238, 272, '① 抢武器粘铁球', hi)}
      ${stepBadge(2, 242, 156, '② 绕后清弓手', hi)}
      ${stepBadge(3, 344, 224, '③ 借柱拉单挑', hi)}
    </svg>`,
    diagram: (hi) => `<svg viewBox="0 0 540 94" aria-label="卡米兹纳神庙战术循环">
      ${COMMON_DEFS}
      ${[
        [1, 8,   14, 156, 64, '① 抢武器 + 余料建造', '木棒粘尖刺铁球/魔像角'],
        [2, 192, 14, 156, 64, '② 断远程消除威胁', '绕掩体避红区先清弓箭手'],
        [3, 376, 14, 156, 64, '③ 拉单挑全灭开门', '利用石柱逐个击破 → 拿弹簧盾']
      ].map(([n,x,y,w,h,t,b])=>{
        const on=hi===n, dim=hi&&!on;
        return `<g class="sv-node ${dim?'dim':''}" data-sv-step="${n}">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${on?'rgba(255,171,102,.2)':'rgba(255,255,255,.06)'}" stroke="${on?'#ffab66':'rgba(255,255,255,.2)'}" stroke-width="${on?2:1.2}"/>
          <text x="${x+12}" y="${y+25}" fill="${on?'#ffd2aa':'#f4d98c'}" font-size="11.5" font-weight="700">${t}</text>
          <text x="${x+12}" y="${y+46}" fill="rgba(255,255,255,.82)" font-size="10.5">${b}</text>
        </g>`;
      }).join('')}
      <line x1="164" y1="46" x2="188" y2="46" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
      <line x1="348" y1="46" x2="372" y2="46" stroke="#6ee7b7" stroke-width="1.8" marker-end="url(#svArrMint)"/>
    </svg>`
  },

  // ===== 样板 D（战斗的教导 · 高精度实机越肩分镜 + 手柄摇杆手推 HUD + 挥刀光弧关键帧）：巧诺尼希乌神庙 =====
  Dungeon136: {
    archetype: 'combat',
    stageLabel: '实机越肩分镜 · 手推摇杆 & 关键帧判定',
    code: '1.2',
    title: '巧诺尼希乌神庙 · 战斗的指导',
    sub: '林克时间 + 盾反 + 蓄力 · 宝箱：左纳尼乌姆之剑',
    badges: [['D 类 · 战斗教导','cyan'],['越肩实景 + 手推摇杆 HUD','gold'],['🎁 左纳尼乌姆之剑','mint']],
    combos: [
      {n:1, name:'横跳闪避（破竖劈）', keys:['按住 ZL','左摇杆 ◀/▶','X'], when:'高举过头 → 开始下砸瞬间'},
      {n:2, name:'后空翻（破横扫）', keys:['按住 ZL','左摇杆 ▼','X'], when:'武器侧拉 → 转腰挥出瞬间'},
      {n:3, name:'完美盾反（弹刀）', keys:['按住 ZL','A'], when:'刀锋快碰到盾面一瞬'},
      {n:4, name:'蓄力旋转斩', keys:['长按 Y','松开 Y'], when:'敌方硬直或倒地时'}
    ],
    steps: [
      {n:1, title:'竖劈 → 横跳（触发林克时间）', desc:'按住 ZL 锁定兵队魔像（头顶出现黄色▼）。看到它把左纳乌剑高举过头顶时，左手提前把左摇杆推向 ◀ 或 ▶，等剑刃开始往下砸的那一帧立刻按 X 横跳，触发子弹时间连按 Y 突击。'},
      {n:2, title:'横扫 → 后空翻（触发林克时间）', desc:'保持 ZL 锁定。看到魔像侧身把剑拉到右后方蓄力时，左手提前把左摇杆向 ▼ 拉住，等它转腰横向挥出的一瞬间按 X 后空翻触发突击。'},
      {n:3, title:'刀尖触盾前一瞬 → 按 A 完美盾反', desc:'保持 ZL 举盾面对魔像（此时不需要推摇杆）。盾反比闪避晚半拍：盯住挥来的剑刃，在刀锋快碰到盾面的一瞬间按 A 推盾，弹开武器打出大硬直。'},
      {n:4, title:'硬直收尾 → 长按 Y 蓄力旋转斩', desc:'趁魔像硬直或倒地，长按 Y 等绿色精力圈亮起蓄力光环后松开，释放 360° 旋转斩命中即通过全部教学，终点宝箱含「左纳尼乌姆之剑」。'}
    ],
    tip: '<b>实战口诀：</b>点击任意分镜可切进<b>大图越肩视角 + 左下角手柄手推 HUD</b>。记住「高举推 ◀/▶、侧拉推 ▼」，起手蓄力用来提前推好左摇杆，武器挥出那一帧再按 X；盾反再晚半拍，盯刀尖快贴盾面按 A。',
    iso: (hi) => {
      const DEFS_3D = `<defs>
        <linearGradient id="svHallSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#040d16"/>
          <stop offset="60%" stop-color="#0a2030"/>
          <stop offset="100%" stop-color="#113146"/>
        </linearGradient>
        <linearGradient id="svHallFloor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0d2536"/>
          <stop offset="50%" stop-color="#14354a"/>
          <stop offset="100%" stop-color="#1b435c"/>
        </linearGradient>
        <linearGradient id="svVolLight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6ee7b7" stop-opacity=".22"/>
          <stop offset="100%" stop-color="#6ee7b7" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="svSlashGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ff6b5e" stop-opacity=".1"/>
          <stop offset="55%" stop-color="#ffab66" stop-opacity=".75"/>
          <stop offset="85%" stop-color="#f4d98c" stop-opacity=".95"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="1"/>
        </linearGradient>
        <linearGradient id="svZonaiBlade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#3c5e58"/>
          <stop offset="70%" stop-color="#6ee7b7"/>
          <stop offset="100%" stop-color="#eafff5"/>
        </linearGradient>
        <radialGradient id="svEyeHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#a8ffdf" stop-opacity="1"/>
          <stop offset="45%" stop-color="#6ee7b7" stop-opacity=".65"/>
          <stop offset="100%" stop-color="#6ee7b7" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="svSparkHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
          <stop offset="35%" stop-color="#f4d98c" stop-opacity=".85"/>
          <stop offset="70%" stop-color="#6ee7b7" stop-opacity=".35"/>
          <stop offset="100%" stop-color="#6ee7b7" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="svLinkTunic" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#2a7299"/>
          <stop offset="100%" stop-color="#163e57"/>
        </linearGradient>
        <linearGradient id="svConstructStone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#587d76"/>
          <stop offset="55%" stop-color="#3a5752"/>
          <stop offset="100%" stop-color="#223633"/>
        </linearGradient>
      </defs>`;

      // 高精度 3D 透视左纳乌神庙大厅（石壁、青光能量槽、体光柱、透视地砖）
      const shrineHall3D = (w, h, hy) => `
        <rect width="${w}" height="${hy}" fill="url(#svHallSky)"/>
        <polygon points="${w*0.26},0 ${w*0.42},0 ${w*0.52},${hy} ${w*0.18},${hy}" fill="url(#svVolLight)"/>
        <polygon points="${w*0.62},0 ${w*0.76},0 ${w*0.84},${hy} ${w*0.54},${hy}" fill="url(#svVolLight)" opacity=".7"/>
        <polygon points="0,0 ${w*0.11},0 ${w*0.15},${hy} 0,${hy}" fill="#0c1f2e" stroke="rgba(143,216,255,.16)"/>
        <line x1="${w*0.07}" y1="0" x2="${w*0.10}" y2="${hy}" stroke="rgba(110,231,183,.35)" stroke-width="2.2"/>
        <polygon points="${w},0 ${w*0.89},0 ${w*0.85},${hy} ${w},${hy}" fill="#0c1f2e" stroke="rgba(143,216,255,.16)"/>
        <line x1="${w*0.93}" y1="0" x2="${w*0.90}" y2="${hy}" stroke="rgba(110,231,183,.35)" stroke-width="2.2"/>
        <circle cx="${w*0.5}" cy="${hy*0.52}" r="${hy*0.36}" fill="none" stroke="rgba(110,231,183,.12)" stroke-width="2" stroke-dasharray="10 6"/>
        <circle cx="${w*0.5}" cy="${hy*0.52}" r="${hy*0.22}" fill="none" stroke="rgba(244,217,140,.12)" stroke-width="1.2"/>
        <polygon points="0,${hy} ${w},${hy} ${w},${h} 0,${h}" fill="url(#svHallFloor)"/>
        <line x1="0" y1="${hy}" x2="${w}" y2="${hy}" stroke="rgba(110,231,183,.45)" stroke-width="1.4"/>
        <g stroke="rgba(143,216,255,.16)" stroke-width="1">
          <line x1="${w*0.5}" y1="${hy}" x2="${w*0.5}" y2="${h}"/>
          <line x1="${w*0.4}" y1="${hy}" x2="${w*0.22}" y2="${h}"/>
          <line x1="${w*0.6}" y1="${hy}" x2="${w*0.78}" y2="${h}"/>
          <line x1="${w*0.3}" y1="${hy}" x2="${-w*0.04}" y2="${h}"/>
          <line x1="${w*0.7}" y1="${hy}" x2="${w*1.04}" y2="${h}"/>
          <line x1="0" y1="${hy+(h-hy)*0.22}" x2="${w}" y2="${hy+(h-hy)*0.22}"/>
          <line x1="0" y1="${hy+(h-hy)*0.48}" x2="${w}" y2="${hy+(h-hy)*0.48}"/>
          <line x1="0" y1="${hy+(h-hy)*0.78}" x2="${w}" y2="${hy+(h-hy)*0.78}"/>
        </g>`;

      // 精细 3D 风格兵队魔像（左纳乌角冠、青眼泛光、浮空能量肩甲、左纳乌核心、ZL 锁定标）
      const construct3D = (x, y, s = 1, locked = true, staggered = false) => `<g transform="translate(${x},${y}) scale(${s}) ${staggered ? 'rotate(9)' : ''}">
        <ellipse cx="0" cy="54" rx="38" ry="11" fill="rgba(0,0,0,.52)"/>
        ${locked ? `<g transform="translate(0,-78)">
          <polygon points="-10,-12 10,-12 0,3" fill="#f4d98c" stroke="#3a2a08" stroke-width="1.5"/>
          <polygon points="-14,-16 14,-16 0,8" fill="none" stroke="rgba(244,217,140,.45)" stroke-width="1.2"/>
        </g>` : ''}
        <path d="M-13,22 L-18,48 M13,22 L18,48" stroke="#476963" stroke-width="7.5" stroke-linecap="round"/>
        <circle cx="-15" cy="34" r="3.5" fill="#6ee7b7"/>
        <circle cx="15" cy="34" r="3.5" fill="#6ee7b7"/>
        <ellipse cx="-18" cy="50" rx="8" ry="3.5" fill="#2c4440" stroke="#7da89e"/>
        <ellipse cx="18" cy="50" rx="8" ry="3.5" fill="#2c4440" stroke="#7da89e"/>
        <polygon points="-22,-18 22,-18 16,24 -16,24" fill="url(#svConstructStone)" stroke="#8cb8ae" stroke-width="1.4"/>
        <polygon points="-14,-12 14,-12 9,16 -9,16" fill="rgba(6,18,24,.45)" stroke="rgba(110,231,183,.35)" stroke-width="1"/>
        <circle cx="0" cy="1" r="6" fill="rgba(110,231,183,.25)" stroke="#6ee7b7" stroke-width="1.5"/>
        <circle cx="0" cy="1" r="2.4" fill="#d4ffef"/>
        <circle cx="-25" cy="-12" r="4" fill="#6ee7b7" opacity=".8"/>
        <polygon points="-38,-22 -24,-26 -22,-4 -35,2" fill="url(#svConstructStone)" stroke="#9ec7be" stroke-width="1.3"/>
        <circle cx="25" cy="-12" r="4" fill="#6ee7b7" opacity=".8"/>
        <polygon points="38,-22 24,-26 22,-4 35,2" fill="url(#svConstructStone)" stroke="#9ec7be" stroke-width="1.3"/>
        <path d="M0,-62 L13,-36 L0,-41 L-13,-36 Z" fill="#dfc272" stroke="#fff4cc" stroke-width="1.2"/>
        <polygon points="-16,-38 16,-38 12,-20 -12,-20" fill="url(#svConstructStone)" stroke="#a8d4ca" stroke-width="1.4"/>
        <circle cx="0" cy="-29" r="14" fill="url(#svEyeHalo)"/>
        <circle cx="0" cy="-29" r="4.8" fill="#d8fff0" stroke="#6ee7b7" stroke-width="1.4"/>
        <circle cx="0" cy="-29" r="2" fill="#fff"/>
      </g>`;

      // 精细 3D 越肩林克（金发马尾、英杰服、背带、精雕海利亚盾）
      const link3D = (x, y, s = 1, ghost = false, parry = false) => `<g transform="translate(${x},${y}) scale(${s})" opacity="${ghost ? 0.42 : 1}">
        ${!ghost ? `<ellipse cx="0" cy="58" rx="34" ry="10" fill="rgba(0,0,0,.52)"/>` : ''}
        <path d="M-10,36 L-13,55 M10,36 L13,55" stroke="${ghost ? '#6ee7b7' : '#3a4c59'}" stroke-width="7" stroke-linecap="round"/>
        <path d="M-21,-14 Q0,-23 21,-14 L25,38 Q0,44 -25,38 Z" fill="${ghost ? '#6ee7b7' : 'url(#svLinkTunic)'}" stroke="${ghost ? '#d4ffef' : '#7bc4e6'}" stroke-width="1.5"/>
        ${!ghost ? `<path d="M-16,-14 L18,32" stroke="#7d5634" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M-21,24 Q0,29 21,24" fill="none" stroke="#8a623c" stroke-width="4"/>
        <rect x="-4" y="22" width="8" height="7" rx="1.5" fill="#f4d98c"/>` : ''}
        <path d="M-14,-28 L-19,-26 L-14,-22 M14,-28 L19,-26 L14,-22" fill="${ghost ? '#b7f7db' : '#e6b88a'}"/>
        <circle cx="0" cy="-30" r="14" fill="${ghost ? '#b7f7db' : '#e8c474'}" stroke="${ghost ? '#fff' : '#8f6b24'}" stroke-width="1.3"/>
        <path d="M-13,-24 Q-16,-38 0,-43 Q16,-38 13,-24 Q0,-30 -13,-24 Z" fill="${ghost ? '#d4ffef' : '#f5d98e'}"/>
        <path d="M-3,-19 L-6,-6 L4,-10 Z" fill="${ghost ? '#b7f7db' : '#d4aa52'}"/>
        <g transform="${parry ? 'translate(34,-8) scale(1.22)' : 'translate(-22,2)'}">
          <path d="M-14,-18 L0,-22 L14,-18 L13,8 Q0,22 0,24 Q0,22 -13,8 Z" fill="${ghost ? 'rgba(110,231,183,.35)' : '#1a4270'}" stroke="${parry ? '#6ee7b7' : (ghost ? '#b7f7db' : '#c9d8e6')}" stroke-width="${parry ? 2.6 : 2}"/>
          ${!ghost ? `<polygon points="0,-12 7,-2 -7,-2" fill="#f4d98c" opacity=".9"/>
          <path d="M-8,4 Q0,13 8,4" fill="none" stroke="#ff6b5e" stroke-width="2.2" stroke-linecap="round"/>` : ''}
        </g>
      </g>`;

      // 实机手柄手推 HUD（显示 ZL 持续按住 + 左摇杆物理偏移方向 + 右侧 ABXY 按键点亮）
      const controllerHUD = (x, y, {stick = 'center', btn = 'X', holdY = false, note = ''}) => {
        const dx = stick === 'left' ? -10 : stick === 'right' ? 10 : 0;
        const dy = stick === 'down' ? 10 : 0;
        const bCol = k => btn === k ? '#6ee7b7' : 'rgba(255,255,255,.16)';
        const bTxt = k => btn === k ? '#072219' : 'rgba(255,255,255,.65)';
        return `<g transform="translate(${x},${y})">
          <rect width="194" height="92" rx="14" fill="rgba(5,14,24,.9)" stroke="rgba(244,217,140,.58)" stroke-width="1.3"/>
          <rect x="12" y="9" width="52" height="17" rx="8" fill="rgba(244,217,140,.24)" stroke="#f4d98c" stroke-width="1.4"/>
          <text x="38" y="21" text-anchor="middle" fill="#fff6d4" font-size="9.5" font-weight="700">按住 ZL</text>
          <text x="182" y="21" text-anchor="end" fill="#8fd8ff" font-size="9.5" font-weight="600">${note}</text>
          <g transform="translate(48,58)">
            <circle r="21" fill="rgba(255,255,255,.05)" stroke="rgba(143,216,255,.38)" stroke-width="1.4"/>
            ${stick === 'left' ? `<path d="M-24,0 L-33,0" stroke="#6ee7b7" stroke-width="2.6" marker-end="url(#svArrMint)"/>
              <path d="M24,0 L31,0" stroke="rgba(110,231,183,.5)" stroke-width="2" stroke-dasharray="2 2"/>` : ''}
            ${stick === 'down' ? `<path d="M0,23 L0,31" stroke="#6ee7b7" stroke-width="2.6" marker-end="url(#svArrMint)"/>` : ''}
            <circle cx="${dx}" cy="${dy}" r="11" fill="${stick==='center'?'#28465c':'#f4d98c'}" stroke="#fff" stroke-width="1.5"/>
            <text x="${dx}" y="${dy+3.5}" text-anchor="middle" fill="${stick==='center'?'#cfe3ee':'#3a2a08'}" font-size="9" font-weight="700">L</text>
          </g>
          <g transform="translate(142,57)">
            <circle cx="0" cy="-16" r="10.5" fill="${bCol('X')}" stroke="${btn==='X'?'#fff':'rgba(255,255,255,.28)'}" stroke-width="${btn==='X'?2:1}"/>
            <text x="0" y="-12.5" text-anchor="middle" fill="${bTxt('X')}" font-size="10" font-weight="700">X</text>
            ${holdY ? `<circle cx="-17" cy="0" r="14.5" fill="none" stroke="#f4d98c" stroke-width="2" stroke-dasharray="5 3"/>` : ''}
            <circle cx="-17" cy="0" r="10.5" fill="${bCol('Y')}" stroke="${btn==='Y'?'#fff':'rgba(255,255,255,.28)'}" stroke-width="${btn==='Y'?2:1}"/>
            <text x="-17" y="3.5" text-anchor="middle" fill="${bTxt('Y')}" font-size="10" font-weight="700">Y</text>
            <circle cx="17" cy="0" r="10.5" fill="${bCol('A')}" stroke="${btn==='A'?'#fff':'rgba(255,255,255,.28)'}" stroke-width="${btn==='A'?2:1}"/>
            <text x="17" y="3.5" text-anchor="middle" fill="${bTxt('A')}" font-size="10" font-weight="700">A</text>
            <circle cx="0" cy="16" r="10" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.2)"/>
            <text x="0" y="19.5" text-anchor="middle" fill="rgba(255,255,255,.5)" font-size="9.5">B</text>
          </g>
        </g>`;
      };

      // ===== 单步大图模式（点击 1/2/3/4 呈现 16:9 实机越肩场景 + 手推摇杆 HUD） =====
      if(hi === 1){
        return `<svg viewBox="0 0 640 370" aria-label="步骤1 竖劈横跳 实机越肩分镜">
          ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640, 370, 148)}
          <polygon points="366,196 426,196 346,350 232,350" fill="rgba(255,107,94,.2)" stroke="rgba(255,107,94,.6)" stroke-width="1.5" stroke-dasharray="6 4"/>
          <text x="326" y="336" fill="#ffb8b0" font-size="10.5" text-anchor="middle" font-weight="700">⚠ 竖劈危险落点</text>
          ${link3D(142, 234, 0.92, true)}
          ${link3D(252, 244, 1.04, false)}
          <path d="M222,238 Q186,214 164,234" fill="none" stroke="#6ee7b7" stroke-width="3.8" stroke-dasharray="6 3" marker-end="url(#svArrMint)"/>
          ${tagPill(148, 178, '◀ 横跳出红区触发林克时间', '#b7f7db', 'rgba(110,231,183,.9)')}
          ${construct3D(438, 176, 1.06, true)}
          <path d="M454,158 L442,68 L452,66 L462,156 Z" fill="rgba(143,216,255,.32)" stroke="rgba(255,255,255,.55)" stroke-dasharray="3 2"/>
          ${tagPill(516, 70, '1. 高举过头(别按 · 先推◀/▶)', '#cceeff', 'rgba(143,216,255,.75)')}
          <path d="M446,68 Q340,86 286,216 Q326,120 436,92 Z" fill="url(#svSlashGrad)" opacity=".88"/>
          <path d="M438,162 L352,110 L360,101 L446,154 Z" fill="url(#svZonaiBlade)" stroke="#fff" stroke-width="1.2"/>
          <circle cx="354" cy="108" r="24" fill="url(#svSparkHalo)"/>
          <circle cx="354" cy="108" r="5" fill="#fff"/>
          ${tagPill(264, 102, '⚡ 2. 剑刚下砸这一帧按 X！', '#fff6d4', 'rgba(244,217,140,.95)')}
          ${controllerHUD(16, 264, {stick:'left', btn:'X', note:'左手推◀/▶ + 按 X'})}
          <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
          <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">① 竖劈 → 横跳林克时间 ｜ 看到高举先推左摇杆 ◀/▶，下砸瞬间按 X</text>
        </svg>`;
      }
      if(hi === 2){
        return `<svg viewBox="0 0 640 370" aria-label="步骤2 横扫后空翻 实机越肩分镜">
          ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640, 370, 148)}
          <path d="M424,198 L254,248 A176,74 0 0,0 502,268 Z" fill="rgba(255,107,94,.2)" stroke="rgba(255,107,94,.6)" stroke-width="1.5" stroke-dasharray="6 4"/>
          <text x="378" y="266" fill="#ffb8b0" font-size="10.5" text-anchor="middle" font-weight="700">⚠ 腰部横扫危险扇区</text>
          ${link3D(214, 294, 1.06, true)}
          ${link3D(288, 224, 0.96, false)}
          <path d="M276,204 Q236,166 218,242" fill="none" stroke="#6ee7b7" stroke-width="3.8" stroke-dasharray="6 3" marker-end="url(#svArrMint)"/>
          ${tagPill(178, 194, '▼ 后空翻跳出横扫扇区', '#b7f7db', 'rgba(110,231,183,.9)')}
          ${construct3D(438, 176, 1.06, true)}
          <path d="M454,168 L548,148 L550,158 L456,178 Z" fill="rgba(143,216,255,.32)" stroke="rgba(255,255,255,.55)" stroke-dasharray="3 2"/>
          ${tagPill(536, 128, '1. 剑拉向身侧(先推 ▼)', '#cceeff', 'rgba(143,216,255,.75)')}
          <path d="M546,154 Q444,248 286,202 Q420,218 532,148 Z" fill="url(#svSlashGrad)" opacity=".9"/>
          <path d="M434,180 L368,214 L362,205 L428,172 Z" fill="url(#svZonaiBlade)" stroke="#fff" stroke-width="1.2"/>
          <circle cx="366" cy="210" r="24" fill="url(#svSparkHalo)"/>
          <circle cx="366" cy="210" r="5" fill="#fff"/>
          ${tagPill(344, 146, '⚡ 2. 转腰挥出这一帧按 X！', '#fff6d4', 'rgba(244,217,140,.95)')}
          ${controllerHUD(16, 264, {stick:'down', btn:'X', note:'左手下拉 ▼ + 按 X'})}
          <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
          <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">② 横扫 → 后空翻林克时间 ｜ 看到侧拉先下拉左摇杆 ▼，挥出瞬间按 X</text>
        </svg>`;
      }
      if(hi === 3){
        return `<svg viewBox="0 0 640 370" aria-label="步骤3 完美盾反 实机越肩分镜">
          ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640, 370, 148)}
          ${link3D(244, 240, 1.12, false, true)}
          ${construct3D(454, 184, 1.08, true)}
          <path d="M432,174 L366,142 L372,134 L438,166 Z" fill="rgba(143,216,255,.28)" stroke="rgba(255,255,255,.5)" stroke-dasharray="3 2"/>
          ${tagPill(394, 120, '1. 剑在半空(太早按A会空推✕)', '#cceeff', 'rgba(143,216,255,.75)')}
          <path d="M428,186 L296,232 L292,222 L424,176 Z" fill="url(#svZonaiBlade)" stroke="#fff" stroke-width="1.2"/>
          <circle cx="290" cy="228" r="34" fill="url(#svSparkHalo)"/>
          <circle cx="290" cy="228" r="18" fill="none" stroke="#6ee7b7" stroke-width="2.5"/>
          <path d="M312,208 L348,188 M316,238 L354,248" stroke="#6ee7b7" stroke-width="3" marker-end="url(#svArrMint)"/>
          ${tagPill(264, 170, '⚡ 2. 刀尖快贴盾面按 A 弹刀！', '#b7f7db', 'rgba(110,231,183,.95)')}
          ${tagPill(492, 256, '弹开后敌人大硬直 → 反击', '#ffe9a8', 'rgba(244,217,140,.8)')}
          ${controllerHUD(16, 264, {stick:'center', btn:'A', note:'不推摇杆 · 触盾按 A'})}
          <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(110,231,183,.6)"/>
          <text x="320" y="34" text-anchor="middle" fill="#b7f7db" font-size="12" font-weight="700">③ 完美盾反（弹刀）｜ 按住 ZL 举盾不动，盯住刀尖快贴盾面那一瞬按 A</text>
        </svg>`;
      }
      if(hi === 4){
        return `<svg viewBox="0 0 640 370" aria-label="步骤4 蓄力旋转斩 实机越肩分镜">
          ${COMMON_DEFS}${DEFS_3D}${shrineHall3D(640, 370, 148)}
          <ellipse cx="326" cy="246" rx="154" ry="48" fill="rgba(110,231,183,.14)" stroke="#6ee7b7" stroke-width="3.5" stroke-dasharray="16 6"/>
          <path d="M188,236 A146,44 0 0,1 464,240" fill="none" stroke="#f4d98c" stroke-width="5" marker-end="url(#svArrGold)"/>
          ${link3D(326, 224, 1.08, false)}
          ${construct3D(462, 192, 1.0, true, true)}
          <g transform="translate(248,164)">
            <circle r="21" fill="rgba(5,14,24,.9)" stroke="rgba(255,255,255,.2)" stroke-width="4.5"/>
            <path d="M0,-21 A21,21 0 1,1 -15,15" fill="none" stroke="#6ee7b7" stroke-width="4.8" stroke-linecap="round"/>
            <text y="4" text-anchor="middle" fill="#b7f7db" font-size="9.5" font-weight="700">精力</text>
          </g>
          ${tagPill(326, 122, '⚡ 长按 Y 蓄力亮光 → 松开 360° 旋风斩', '#fff6d4', 'rgba(244,217,140,.95)')}
          ${tagPill(500, 128, '敌方硬直直接收尾', '#b7f7db', 'rgba(110,231,183,.85)')}
          ${controllerHUD(16, 264, {stick:'center', btn:'Y', holdY:true, note:'长按 Y 蓄满再松开'})}
          <rect x="20" y="14" width="600" height="32" rx="16" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.5)"/>
          <text x="320" y="34" text-anchor="middle" fill="#f7e8b8" font-size="12" font-weight="700">④ 蓄力旋转斩收尾 ｜ 趁魔像硬直长按 Y 蓄力松开（终点拿左纳尼乌姆之剑）</text>
        </svg>`;
      }

      // ===== 默认全图概览（2×2 高精度实机越肩分镜墙 + 迷你左摇杆手推提示） =====
      const miniStick = (x, y, dir, btn) => {
        const dx = dir === 'left' ? -4.5 : 0, dy = dir === 'down' ? 4.5 : 0;
        return `<g transform="translate(${x},${y})">
          <rect width="74" height="24" rx="12" fill="rgba(5,14,24,.88)" stroke="rgba(244,217,140,.55)"/>
          <circle cx="15" cy="12" r="8" fill="rgba(255,255,255,.08)" stroke="rgba(143,216,255,.5)"/>
          <circle cx="${15+dx}" cy="${12+dy}" r="4.2" fill="${dir==='center'?'#8fd8ff':'#f4d98c'}"/>
          <text x="48" y="15.5" text-anchor="middle" fill="#6ee7b7" font-size="9.5" font-weight="700">${btn}</text>
        </g>`;
      };
      const card = (n, x, y, title, keys, cue, stickDir, stickBtn, drawScene) => `<g class="sv-node" data-sv-step="${n}" transform="translate(${x},${y})">
        <rect width="298" height="162" rx="14" fill="#091a28" stroke="rgba(244,217,140,.42)" stroke-width="1.4"/>
        <clipPath id="svClip${n}"><rect x="1" y="1" width="296" height="160" rx="13"/></clipPath>
        <g clip-path="url(#svClip${n})">
          ${shrineHall3D(298, 162, 74)}
          ${drawScene}
          <rect x="0" y="0" width="298" height="26" fill="rgba(5,14,24,.86)"/>
          <text x="12" y="17" fill="#fff6d4" font-size="11" font-weight="700">${title}</text>
          <text x="286" y="17" text-anchor="end" fill="#6ee7b7" font-size="10" font-weight="700">${keys}</text>
          ${miniStick(8, 108, stickDir, stickBtn)}
          <rect x="0" y="137" width="298" height="25" fill="rgba(5,14,24,.9)"/>
          <text x="149" y="153" text-anchor="middle" fill="#f4d98c" font-size="10" font-weight="600">${cue}</text>
        </g>
      </g>`;

      return `<svg viewBox="0 0 640 375" aria-label="巧诺尼希乌神庙 2x2 高精度实机越肩分镜总览">
        ${COMMON_DEFS}${DEFS_3D}
        <rect width="640" height="375" fill="#06121d"/>
        <text x="320" y="23" text-anchor="middle" fill="#f7e8b8" font-size="12.5" font-weight="700">🎮 实机越肩分镜（点任意一格切全屏大图 + 左下角手柄手推 HUD）</text>
        ${card(1, 16, 36, '① 竖劈 → 横跳', 'ZL + ◀/▶ + X', '👁️ 高举过头先推 ◀/▶ → 下砸帧按 X', 'left', '推◀ + X', `
          <polygon points="172,96 208,96 156,136 106,136" fill="rgba(255,107,94,.24)"/>
          ${link3D(64, 110, 0.48, true)}${link3D(112, 114, 0.54, false)}
          <path d="M98,110 L78,110" stroke="#6ee7b7" stroke-width="2.4" marker-end="url(#svArrMint)"/>
          ${construct3D(220, 84, 0.56, true)}
          <path d="M222,36 Q168,46 144,104 Q166,64 218,48 Z" fill="url(#svSlashGrad)" opacity=".9"/>
          <circle cx="176" cy="56" r="11" fill="url(#svSparkHalo)"/>
        `)}
        ${card(2, 326, 36, '② 横扫 → 后空翻', 'ZL + ▼ + X', '👁️ 侧拉蓄力先推 ▼ → 挥出帧按 X', 'down', '推▼ + X', `
          <path d="M208,98 L118,120 A90,36 0 0,0 242,128 Z" fill="rgba(255,107,94,.24)"/>
          ${link3D(94, 124, 0.52, true)}${link3D(130, 102, 0.52, false)}
          <path d="M124,92 Q104,78 96,108" fill="none" stroke="#6ee7b7" stroke-width="2.4" marker-end="url(#svArrMint)"/>
          ${construct3D(220, 84, 0.56, true)}
          <path d="M276,74 Q220,122 146,102 Q212,108 268,70 Z" fill="url(#svSlashGrad)" opacity=".9"/>
          <circle cx="186" cy="102" r="11" fill="url(#svSparkHalo)"/>
        `)}
        ${card(3, 16, 206, '③ 完美盾反（弹刀）', 'ZL + A', '👁️ 不推摇杆 · 刀尖快贴盾面按 A', 'center', '触盾按 A', `
          ${link3D(112, 108, 0.58, false, true)}${construct3D(226, 86, 0.58, true)}
          <path d="M214,88 L142,108 L140,102 L212,82 Z" fill="url(#svZonaiBlade)" stroke="#fff" stroke-width=".8"/>
          <circle cx="138" cy="106" r="16" fill="url(#svSparkHalo)"/>
          <circle cx="138" cy="106" r="9" fill="none" stroke="#6ee7b7" stroke-width="1.8"/>
        `)}
        ${card(4, 326, 206, '④ 蓄力旋转斩收尾', '长按 Y 松开', '👁️ 趁敌硬直长按 Y 蓄满 → 360° 旋风斩', 'center', '长按 Y', `
          <ellipse cx="160" cy="114" rx="78" ry="22" fill="rgba(110,231,183,.16)" stroke="#6ee7b7" stroke-width="2.2" stroke-dasharray="8 4"/>
          ${link3D(160, 100, 0.56, false)}${construct3D(232, 88, 0.54, true, true)}
          <path d="M92,106 A74,20 0 0,1 226,110" fill="none" stroke="#f4d98c" stroke-width="2.8" marker-end="url(#svArrGold)"/>
        `)}
      </svg>`;
    },
    diagram: null
  }
};

// ===== 通用玩法 Diagram 与拼装简图库 =====
const TOTK_DIAGRAMS = {
  gsi_loop: {
    title: '初始空岛能力解锁闭环',
    badge: '流程 Diagram',
    desc: '顺时针先打通前 3 座神庙，用滑翔翼飞回时之神殿拿到「倒转乾坤」与传送能力，再一键传回苏醒之室附近通关第 4 座神庙，最后回神殿换心开门即可跃入海拉鲁。',
    svg: `<svg viewBox="0 0 388 182">
      <defs>
        <marker id="dmA" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,1 L9,5 L0,9 Z" fill="#8fd8ff"/></marker>
        <marker id="dmG" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,1 L9,5 L0,9 Z" fill="#6ee7b7"/></marker>
      </defs>
      <rect x="10" y="20" width="84" height="46" rx="8" fill="#172c3d" stroke="#f4d98c" stroke-width="1.5"/>
      <text x="52" y="39" fill="#f4d98c" font-size="10.5" text-anchor="middle" font-weight="700">时之神殿</text>
      <text x="52" y="54" fill="#cfe3ee" font-size="9.5" text-anchor="middle">大门受阻</text>
      <rect x="128" y="8" width="122" height="24" rx="6" fill="#0f2938" stroke="#6ee7b7"/>
      <text x="189" y="24" fill="#b7f7db" font-size="10" text-anchor="middle">0.1 乌可乌侯 → 究极手</text>
      <rect x="128" y="38" width="122" height="24" rx="6" fill="#0f2938" stroke="#6ee7b7"/>
      <text x="189" y="54" fill="#b7f7db" font-size="10" text-anchor="middle">0.2 伊恩伊萨 → 余料建造</text>
      <rect x="128" y="68" width="122" height="24" rx="6" fill="#0f2938" stroke="#6ee7b7"/>
      <text x="189" y="84" fill="#b7f7db" font-size="10" text-anchor="middle">0.3 古塔恩巴奇 → 通天术</text>
      <rect x="282" y="24" width="96" height="50" rx="8" fill="#1a3447" stroke="#8fd8ff" stroke-width="1.5"/>
      <text x="330" y="44" fill="#cceeff" font-size="10.5" text-anchor="middle" font-weight="700">滑翔翼返程</text>
      <text x="330" y="59" fill="#eef5f7" font-size="9.5" text-anchor="middle">获倒转乾坤+传送</text>
      <rect x="196" y="118" width="136" height="46" rx="8" fill="#133340" stroke="#6ee7b7" stroke-width="1.5"/>
      <text x="264" y="137" fill="#b7f7db" font-size="10.5" text-anchor="middle" font-weight="700">传送 → 0.4 纳裘亚哈</text>
      <text x="264" y="153" fill="#cfe3ee" font-size="9.5" text-anchor="middle">集齐第 4 个祝福之光</text>
      <rect x="16" y="118" width="144" height="46" rx="8" fill="rgba(244,217,140,.14)" stroke="#f4d98c" stroke-width="1.8"/>
      <text x="88" y="137" fill="#f7e8b8" font-size="10.5" text-anchor="middle" font-weight="700">神殿换心（4光→+1心）</text>
      <text x="88" y="153" fill="#eef5f7" font-size="9.5" text-anchor="middle">推开大门 → 跃入海拉鲁</text>
      <path d="M94,43 L124,20 M94,43 L124,50 M94,43 L124,80" stroke="#8fd8ff" stroke-width="1.5" fill="none" marker-end="url(#dmA)"/>
      <path d="M250,20 L278,42 M250,50 L278,49 M250,80 L278,56" stroke="#8fd8ff" stroke-width="1.5" fill="none" marker-end="url(#dmA)"/>
      <path d="M330,74 L330,100 L264,100 L264,114" stroke="#6ee7b7" stroke-width="1.8" fill="none" marker-end="url(#dmG)"/>
      <path d="M196,141 L164,141" stroke="#6ee7b7" stroke-width="2" fill="none" marker-end="url(#dmG)"/>
    </svg>`
  },
  cold_stack: {
    title: '雪原防寒 Lv1 → Lv2 叠层条件',
    badge: '条件 Diagram',
    desc: '初始空岛雪原只需耐寒 Lv1（暖暖草果料理或残旧防寒服任选其一）；之后前往海布拉极寒山顶则需「衣服 + 料理/火属性装备」叠满 Lv2。注意同种料理只刷新时长，不叠加等级。',
    svg: `<svg viewBox="0 0 388 182">
      <defs><marker id="dmG2" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,1 L9,5 L0,9 Z" fill="#6ee7b7"/></marker></defs>
      <rect x="10" y="16" width="132" height="42" rx="8" fill="#231f16" stroke="#ffab66" stroke-width="1.5"/>
      <text x="76" y="34" fill="#ffd2aa" font-size="10.5" text-anchor="middle" font-weight="700">🌶️ 暖暖草果料理</text>
      <text x="76" y="49" fill="#d6e4ec" font-size="9.5" text-anchor="middle">耐寒 Lv1（约 2~12 分）</text>
      <rect x="10" y="70" width="132" height="42" rx="8" fill="#13293b" stroke="#8fd8ff" stroke-width="1.5"/>
      <text x="76" y="88" fill="#cceeff" font-size="10.5" text-anchor="middle" font-weight="700">👖 残旧的防寒服</text>
      <text x="76" y="103" fill="#d6e4ec" font-size="9.5" text-anchor="middle">耐寒 Lv1（神庙0.3树根）</text>
      <rect x="10" y="124" width="132" height="38" rx="8" fill="#192533" stroke="#53728a" stroke-dasharray="3 2"/>
      <text x="76" y="141" fill="#a9c2d1" font-size="10" text-anchor="middle">🔥 替代：红宝石盾 / 火把</text>
      <text x="76" y="154" fill="#8fa6b5" font-size="9" text-anchor="middle">随身保暖 Lv1（不占料理）</text>
      <circle cx="182" cy="65" r="15" fill="#163242" stroke="#f4d98c" stroke-width="1.6"/>
      <text x="182" y="70" fill="#f4d98c" font-size="16" text-anchor="middle" font-weight="700">+</text>
      <path d="M142,37 L166,57 M142,91 L166,73" stroke="#f4d98c" stroke-width="1.6" fill="none"/>
      <rect x="218" y="18" width="158" height="44" rx="8" fill="rgba(143,216,255,.12)" stroke="#8fd8ff"/>
      <text x="297" y="36" fill="#cceeff" font-size="10.5" text-anchor="middle" font-weight="700">任选 1 项 = 耐寒 Lv1</text>
      <text x="297" y="52" fill="#d6e4ec" font-size="9.5" text-anchor="middle">可安全逛初始空岛雪原</text>
      <rect x="218" y="80" width="158" height="48" rx="8" fill="rgba(110,231,183,.14)" stroke="#6ee7b7" stroke-width="1.8"/>
      <text x="297" y="99" fill="#b7f7db" font-size="10.5" text-anchor="middle" font-weight="700">两项叠加 = 耐寒 Lv2</text>
      <text x="297" y="115" fill="#eef5f7" font-size="9.5" text-anchor="middle">海布拉极寒区免冻伤</text>
      <path d="M197,65 L214,98" stroke="#6ee7b7" stroke-width="2" fill="none" marker-end="url(#dmG2)"/>
      <text x="297" y="154" fill="#9fb6c4" font-size="9.5" text-anchor="middle">提示：同种料理只刷新时长，不叠加等级</text>
    </svg>`
  },
  flux_construct: {
    title: '方块魔像打法循环',
    badge: '战斗 Diagram',
    desc: '前期可绕开；若想正面击破，直接用「究极手」拽出它的发光核心方块并左右猛摇就能强制散架，等它飞到高空扔方块时踩上去用「倒转乾坤」升空反打。',
    svg: `<svg viewBox="0 0 388 182">
      <defs>
        <marker id="dmF1" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,1 L9,5 L0,9 Z" fill="#8fd8ff"/></marker>
        <marker id="dmF2" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,1 L9,5 L0,9 Z" fill="#6ee7b7"/></marker>
      </defs>
      <rect x="16" y="16" width="156" height="48" rx="9" fill="#132c3d" stroke="#8fd8ff" stroke-width="1.5"/>
      <text x="94" y="35" fill="#cceeff" font-size="10.5" text-anchor="middle" font-weight="700">① 究极手抓「发光核心」</text>
      <text x="94" y="51" fill="#cfe3ee" font-size="9.5" text-anchor="middle">拉出并左右猛摇 → 强制散架</text>
      <rect x="216" y="16" width="156" height="48" rx="9" fill="rgba(110,231,183,.14)" stroke="#6ee7b7" stroke-width="1.6"/>
      <text x="294" y="35" fill="#b7f7db" font-size="10.5" text-anchor="middle" font-weight="700">② 集火输出弱点方块</text>
      <text x="294" y="51" fill="#eef5f7" font-size="9.5" text-anchor="middle">双手锤蓄力转圈爆发最高</text>
      <rect x="216" y="114" width="156" height="48" rx="9" fill="#291f17" stroke="#ffab66" stroke-width="1.5"/>
      <text x="294" y="133" fill="#ffd2aa" font-size="10.5" text-anchor="middle" font-weight="700">③ 变身浮空平台 / 丢方块</text>
      <text x="294" y="149" fill="#e6d2bf" font-size="9.5" text-anchor="middle">近战打不到，准备倒转反制</text>
      <rect x="16" y="114" width="156" height="48" rx="9" fill="rgba(244,217,140,.14)" stroke="#f4d98c" stroke-width="1.6"/>
      <text x="94" y="133" fill="#f7e8b8" font-size="10.5" text-anchor="middle" font-weight="700">④ 踩方块「倒转乾坤」</text>
      <text x="94" y="149" fill="#eef5f7" font-size="9.5" text-anchor="middle">乘落石升空 → 跳背脊直打核心</text>
      <path d="M172,40 L212,40" stroke="#6ee7b7" stroke-width="2" fill="none" marker-end="url(#dmF2)"/>
      <path d="M294,64 L294,110" stroke="#8fd8ff" stroke-width="2" fill="none" marker-end="url(#dmF1)"/>
      <path d="M216,138 L176,138" stroke="#8fd8ff" stroke-width="2" fill="none" marker-end="url(#dmF1)"/>
      <path d="M94,114 L94,68" stroke="#6ee7b7" stroke-width="2" fill="none" marker-end="url(#dmF2)"/>
      <text x="194" y="94" fill="#8fa6b5" font-size="10" text-anchor="middle">循环至击破</text>
    </svg>`
  },
  bridge: {
    title: '圆木拼桥（究极手）',
    badge: '拼装简图',
    desc: '砍倒树干得到 3 根圆木，用究极手首尾对齐粘成加长木桥，稳稳架过断崖即可抵达对岸。',
    svg: `<svg viewBox="0 0 220 100"><rect x="10" y="60" width="52" height="30" rx="4" fill="#183244"/><rect x="158" y="60" width="52" height="30" rx="4" fill="#183244"/><rect x="52" y="54" width="116" height="12" rx="4" fill="#9a6b42" stroke="#6ee7b7" stroke-width="1.5"/><circle cx="92" cy="60" r="4" fill="#6ee7b7"/><circle cx="128" cy="60" r="4" fill="#6ee7b7"/><text x="110" y="32" fill="#f7e8b8" font-size="11.5" text-anchor="middle" font-weight="600">3 根圆木首尾粘合搭桥</text></svg>`
  },
  sail: {
    title: '风帆渡河（前往神庙 0.2）',
    badge: '拼装简图',
    desc: '将 3 根圆木并排粘成木筏，把岸边风帆垂直粘在正中央。风帆受风面朝向来风即可自动驶向西南岸的神庙 0.2。',
    svg: `<svg viewBox="0 0 320 146"><rect x="0" y="94" width="320" height="52" fill="#0a2b42"/><path d="M0,102 Q40,96 80,102 T160,102 T240,102 T320,102" fill="none" stroke="#3c8bb8" stroke-width="1.5" opacity=".7"/><g stroke="#8fd8ff" stroke-width="2" fill="none"><path d="M24,36 L86,36 M78,30 L86,36 L78,42"/><path d="M24,58 L72,58 M64,52 L72,58 L64,64" opacity=".7"/></g><text x="24" y="24" fill="#cceeff" font-size="11">顺风方向（向南）</text><g transform="translate(115,80)"><rect x="0" y="10" width="96" height="14" rx="5" fill="#8b5e3c" stroke="#c89566" stroke-width="1.5"/><line x1="0" y1="17" x2="96" y2="17" stroke="#5c3a21" stroke-width="1.5"/><circle cx="48" cy="10" r="5" fill="#6ee7b7"/><rect x="46" y="-54" width="5" height="64" fill="#a8794f"/><path d="M51,-50 Q84,-26 51,-2 Z" fill="rgba(244,217,140,.28)" stroke="#f4d98c" stroke-width="2"/><text x="64" y="-22" fill="#f7e8b8" font-size="10.5" font-weight="600">风帆</text></g><text x="160" y="130" fill="#b7f7db" font-size="11" text-anchor="middle">3 根圆木并排 + 居中粘风帆</text></svg>`
  },
  fan: {
    title: '风扇机出风口判别（快艇 / 矿车）',
    badge: '拼装简图',
    desc: '粘在船尾或矿车尾部时，让带橙黄色 LOGO 的一面朝向自己（朝后）。用任意武器轻敲一下即可启动/关闭。',
    svg: `<svg viewBox="0 0 320 146"><rect x="86" y="88" width="144" height="18" rx="6" fill="#7d5638" stroke="#ba8a60" stroke-width="1.5"/><g transform="translate(80,54)"><rect x="0" y="0" width="32" height="32" rx="6" fill="#1e3c38" stroke="#6ee7b7" stroke-width="2"/><circle cx="4" cy="16" r="6" fill="#ffab66"/><text x="-22" y="-10" fill="#ffd2aa" font-size="10.5" font-weight="600">橙色 LOGO 面 = 出风口</text></g><g stroke="#8fd8ff" stroke-width="2" fill="none" stroke-dasharray="4 3"><path d="M74,64 L26,64"/><path d="M74,74 L34,74"/></g><text x="20" y="96" fill="#cceeff" font-size="10.5">向后吹风</text><path d="M132,68 L256,68 M246,61 L256,68 L246,75" stroke="#6ee7b7" stroke-width="2.5" fill="none"/><text x="196" y="56" fill="#b7f7db" font-size="11.5" text-anchor="middle" font-weight="600">推进方向 →</text><text x="160" y="130" fill="#9fb6c4" font-size="10.5" text-anchor="middle">口诀：画面里能看到橙色 LOGO 时，它会推着载体往前走</text></svg>`
  },
  wing: {
    title: '滑翔翼直飞时之神殿（站位控制）',
    badge: '站位简图',
    desc: '将滑翔翼放到斜坡轨道上并站到正中线。身体重心偏哪边翼就往哪边拐，全程保持居中即可直线直飞时之神殿。',
    svg: `<svg viewBox="0 0 320 146"><g transform="translate(160,74)"><polygon points="0,-52 94,16 66,34 0,12 -66,34 -94,16" fill="#183244" stroke="#6ee7b7" stroke-width="2"/><line x1="0" y1="-48" x2="0" y2="24" stroke="#f4d98c" stroke-width="1.5" stroke-dasharray="4 3"/><circle cx="0" cy="-6" r="9" fill="rgba(110,231,183,.28)" stroke="#6ee7b7" stroke-width="2"/><text x="0" y="-2" fill="#fff" font-size="10" text-anchor="middle" font-weight="700">站</text><text x="-56" y="10" fill="#cceeff" font-size="10.5" text-anchor="middle">← 偏左转</text><text x="56" y="10" fill="#cceeff" font-size="10.5" text-anchor="middle">偏右转 →</text><text x="0" y="54" fill="#f7e8b8" font-size="10.5" text-anchor="middle">站在正中央保持不动 = 直线直达时之神殿</text></g></svg>`
  },
  fuse: {
    title: '余料建造 · 石锤破墙',
    badge: '机制简图',
    desc: '将生锈双手剑或木棒与大岩石余料建造组合，即可制成破墙石锤，用来敲碎裂纹石墙、矿床与脆弱石柱。',
    svg: `<svg viewBox="0 0 220 100"><rect x="34" y="38" width="54" height="12" rx="4" fill="#9a6b42" stroke="#c89566"/><text x="106" y="49" fill="#6ee7b7" font-size="16" font-weight="700">+</text><polygon points="138,28 164,34 158,58 132,52" fill="#6f8494" stroke="#cfe3ee" stroke-width="1.5"/><text x="110" y="82" fill="#f7e8b8" font-size="11" text-anchor="middle" font-weight="600">剑 / 木棒 + 岩石 = 破墙石锤</text></svg>`
  },
  temple: {
    title: '时之神殿 · 初始空岛主线枢纽',
    badge: '主线枢纽',
    desc: '先在神殿大门触发「紧闭之门」，通完前 3 座神庙后回殿获取「倒转乾坤」与传送，集齐 4 个祝福之光换心开门离开初始空岛。',
    svg: `<svg viewBox="0 0 220 100"><polygon points="110,14 166,44 54,44" fill="#1b3545" stroke="#f4d98c" stroke-width="1.6"/><rect x="66" y="44" width="88" height="32" fill="#122838" stroke="#b9a165"/><rect x="98" y="54" width="24" height="22" fill="#06121e" stroke="#6ee7b7" stroke-width="1.5"/><text x="110" y="91" fill="#cfe3ee" font-size="10.5" text-anchor="middle">时之神殿 · 4 光换心开门</text></svg>`
  }
};

window.TOTK_DIAGRAMS = TOTK_DIAGRAMS;
window.hasShrineViz = id => !!SHRINE_VIZ[id];

// ===== 全屏 2.5D 交互查看器（支持滚轮/按钮缩放 + 鼠标拖拽平移 + 步进联动高亮） =====
window.openShrineViewer = function(id, initialStep = 0){
  const s = SHRINE_VIZ[id];
  if(!s) return;
  const old = document.getElementById('sv-viewer');
  if(old) old.remove();

  let hi = initialStep; // 0 = 全图概览, 1..N = 单步聚焦
  let scale = 1.15, tx = 0, ty = 0;
  let dragging = false, sx = 0, sy = 0;

  const overlay = document.createElement('div');
  overlay.id = 'sv-viewer';
  overlay.className = 'sv-viewer';
  document.body.appendChild(overlay);

  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  };
  const onKey = e => { if(e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);

  const applyTransform = () => {
    const inner = overlay.querySelector('.sv-canvas-inner');
    const lbl = overlay.querySelector('#sv-zoom-pct');
    if(inner) inner.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    if(lbl) lbl.textContent = Math.round(scale * 100) + '%';
  };

  const render = () => {
    const curStep = hi ? s.steps.find(x => x.n === hi) : null;
    overlay.innerHTML = `<div class="sv-viewer-card">
      <div class="sv-viewer-head">
        <div class="sv-viewer-title">
          <h3>${s.code} ${s.title}</h3>
          <span class="sv-chip gold">${s.stageLabel || '2.5D 立体结构图'}</span>
          <span class="sv-viewer-hint">滚轮缩放 · 拖拽平移 · 点击步骤聚焦</span>
        </div>
        <div class="sv-viewer-tools">
          <button class="sh-btn icon" id="sv-z-out" title="缩小">−</button>
          <span class="sv-zoom-pct" id="sv-zoom-pct">${Math.round(scale * 100)}%</span>
          <button class="sh-btn icon" id="sv-z-in" title="放大">+</button>
          <button class="sh-btn" id="sv-z-reset">重置视角</button>
          <button class="sh-btn icon" id="sv-v-close" aria-label="关闭">×</button>
        </div>
      </div>
      <div class="sv-canvas-wrap" id="sv-canvas-wrap">
        <div class="sv-canvas-inner">${s.iso(hi)}</div>
      </div>
      <div class="sv-viewer-foot">
        <div class="sv-viewer-tabs">
          <button class="sh-btn ${hi===0?'is-primary':''}" data-v-step="0">全图概览</button>
          ${s.steps.map(st => `<button class="sh-btn ${hi===st.n?'is-primary':''}" data-v-step="${st.n}">步骤 ${st.n} · ${st.title.split('：')[0]}</button>`).join('')}
        </div>
        <p class="sv-viewer-desc">${curStep ? `<b>步骤 ${curStep.n} · ${curStep.title}：</b>${curStep.desc}` : s.tip}</p>
      </div>
    </div>`;

    applyTransform();

    overlay.querySelector('#sv-v-close').onclick = close;
    overlay.onclick = e => { if(e.target === overlay) close(); };
    overlay.querySelector('#sv-z-in').onclick = () => { scale = Math.min(3.2, +(scale + 0.25).toFixed(2)); applyTransform(); };
    overlay.querySelector('#sv-z-out').onclick = () => { scale = Math.max(0.7, +(scale - 0.25).toFixed(2)); applyTransform(); };
    overlay.querySelector('#sv-z-reset').onclick = () => { scale = 1.15; tx = 0; ty = 0; applyTransform(); };

    overlay.querySelectorAll('[data-v-step], [data-sv-step]').forEach(el => {
      el.onclick = ev => {
        ev.stopPropagation();
        hi = +(el.dataset.vStep ?? el.dataset.svStep);
        render();
      };
    });

    const wrap = overlay.querySelector('#sv-canvas-wrap');
    wrap.onwheel = e => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.18 : -0.18;
      scale = Math.max(0.7, Math.min(3.2, +(scale + delta).toFixed(2)));
      applyTransform();
    };
    wrap.onmousedown = e => {
      if(e.target.closest('[data-sv-step]')) return;
      dragging = true; sx = e.clientX - tx; sy = e.clientY - ty;
      wrap.classList.add('grabbing');
    };
    window.addEventListener('mousemove', e => {
      if(!dragging) return;
      tx = e.clientX - sx; ty = e.clientY - sy;
      applyTransform();
    });
    window.addEventListener('mouseup', () => {
      if(!dragging) return;
      dragging = false;
      const w = document.getElementById('sv-canvas-wrap');
      if(w) w.classList.remove('grabbing');
    });
  };

  render();
};

window.openDiagramModal = function(key){
  const d = TOTK_DIAGRAMS[key];
  if(!d) return;
  const old = document.getElementById('sv-modal');
  if(old) old.remove();
  const m = document.createElement('div');
  m.id = 'sv-modal';
  m.className = 'sv-modal';
  m.innerHTML = `<div class="sv-modal-card">
    <div class="sv-modal-head">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <h3>${d.title}</h3>
        <span class="sv-chip cyan">${d.badge}</span>
      </div>
      <button class="sh-btn icon" id="sv-modal-close" aria-label="关闭">×</button>
    </div>
    <div class="sv-modal-svg">${d.svg}</div>
    <p>${d.desc}</p>
  </div>`;
  m.onclick = e => { if(e.target === m) m.remove(); };
  document.body.appendChild(m);
  document.getElementById('sv-modal-close').onclick = () => m.remove();
};

window.renderShrineViz = function(id, box){
  const s = SHRINE_VIZ[id];
  if(!s || !box) return false;
  let hi = 0; // 默认先展示全图概览，点任意步骤聚焦
  const stageTitle = s.stageLabel || '2.5D 全图概览';
  const paint = () => {
    const rewardHtml = s.reward ? `<div class="sv-reward-card"><span>🎁 室内奖励</span><strong>${s.reward}</strong></div>` : '';
    const combosHtml = s.combos ? `<div class="sv-combos">${s.combos.map(c => `<div class="sv-combo-row ${hi===c.n?'on':''}" data-sv-step="${c.n}"><div class="sv-combo-name"><b>${c.n}. ${c.name}</b><small>${c.when}</small></div><div class="sv-keys">${c.keys.map(k => `<kbd class="sv-kbd">${k}</kbd>`).join('<span class="sv-plus">+</span>')}</div></div>`).join('')}</div>` : '';
    const logicHtml = s.diagram ? `<div class="sv-logic">
        <div class="sv-logic-head">
          <strong>⚡ ${s.archetype==='blessing'?'外部解锁逻辑链':s.archetype==='proving'?'战术清怪循环':'解谜逻辑链'} Diagram</strong>
          <span>${hi ? '<a href="#" id="sv-show-all" style="color:#f4d98c;text-decoration:none">恢复全图</a>' : '点任意步骤聚焦高亮'}</span>
        </div>
        ${s.diagram(hi)}
      </div>` : '';
    box.innerHTML = `<div class="sv-wrap">
      <div class="sv-head">
        <div class="sv-badges">${s.badges.map(([t,c])=>`<span class="sv-chip ${c}">${t}</span>`).join('')}</div>
        <button class="sh-btn gold" id="sv-open-full">⤢ 全屏放大细看</button>
      </div>
      ${rewardHtml}
      <div class="sv-stage" id="sv-stage-click" title="点击全屏放大并支持滚轮缩放与拖拽">
        <span class="sv-tag">${hi ? `聚焦步骤 ${hi}` : stageTitle}</span>
        <span class="sv-zoom-hint">点击放大 ⤢</span>
        ${s.iso(hi)}
      </div>
      ${combosHtml}
      ${logicHtml}
      <ol class="sv-steps">
        ${s.steps.map(st => `<li class="${hi===st.n?'on':''}" data-sv-step="${st.n}">
          <div class="sv-step-h"><span class="sv-idx">${st.n}</span><strong>${st.title}</strong></div>
          <p>${st.desc}</p>
        </li>`).join('')}
      </ol>
      <div class="sv-tip">${s.tip}</div>
    </div>`;
    box.querySelectorAll('[data-sv-step]').forEach(el => {
      el.onclick = ev => {
        ev.stopPropagation();
        const next = +el.dataset.svStep;
        hi = hi === next ? 0 : next;
        paint();
      };
    });
    const showAll = box.querySelector('#sv-show-all');
    if(showAll) showAll.onclick = e => { e.preventDefault(); hi = 0; paint(); };
    const fullBtn = box.querySelector('#sv-open-full');
    if(fullBtn) fullBtn.onclick = () => window.openShrineViewer(id, hi);
    const stage = box.querySelector('#sv-stage-click');
    if(stage) stage.onclick = () => window.openShrineViewer(id, hi);
  };
  paint();
  return true;
};

// ===== 共享 3D 越肩大厅 / 角色 / Switch 手柄 HUD / 逻辑链辅助库（供 Batch 1/2/3 分批模块复用） =====
const DEFS_3D = `<defs>
  <linearGradient id="svHallSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#040d16"/><stop offset="60%" stop-color="#0a2030"/><stop offset="100%" stop-color="#113146"/></linearGradient>
  <linearGradient id="svHallFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0d2536"/><stop offset="50%" stop-color="#14354a"/><stop offset="100%" stop-color="#1b435c"/></linearGradient>
  <linearGradient id="svVolLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6ee7b7" stop-opacity=".22"/><stop offset="100%" stop-color="#6ee7b7" stop-opacity="0"/></linearGradient>
  <linearGradient id="svSlashGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff6b5e" stop-opacity=".1"/><stop offset="55%" stop-color="#ffab66" stop-opacity=".75"/><stop offset="85%" stop-color="#f4d98c" stop-opacity=".95"/><stop offset="100%" stop-color="#ffffff" stop-opacity="1"/></linearGradient>
  <linearGradient id="svZonaiBlade" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#3c5e58"/><stop offset="70%" stop-color="#6ee7b7"/><stop offset="100%" stop-color="#eafff5"/></linearGradient>
  <radialGradient id="svEyeHalo" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#a8ffdf" stop-opacity="1"/><stop offset="45%" stop-color="#6ee7b7" stop-opacity=".65"/><stop offset="100%" stop-color="#6ee7b7" stop-opacity="0"/></radialGradient>
  <radialGradient id="svSparkHalo" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff" stop-opacity="1"/><stop offset="35%" stop-color="#f4d98c" stop-opacity=".85"/><stop offset="70%" stop-color="#6ee7b7" stop-opacity=".35"/><stop offset="100%" stop-color="#6ee7b7" stop-opacity="0"/></radialGradient>
  <linearGradient id="svLinkTunic" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2a7299"/><stop offset="100%" stop-color="#163e57"/></linearGradient>
  <linearGradient id="svConstructStone" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#587d76"/><stop offset="55%" stop-color="#3a5752"/><stop offset="100%" stop-color="#223633"/></linearGradient>
</defs>`;

function shrineHall3D(w, h, hy){
  return `<rect width="${w}" height="${hy}" fill="url(#svHallSky)"/>
  <polygon points="${w*0.26},0 ${w*0.42},0 ${w*0.52},${hy} ${w*0.18},${hy}" fill="url(#svVolLight)"/>
  <polygon points="${w*0.62},0 ${w*0.76},0 ${w*0.84},${hy} ${w*0.54},${hy}" fill="url(#svVolLight)" opacity=".7"/>
  <polygon points="0,0 ${w*0.11},0 ${w*0.15},${hy} 0,${hy}" fill="#0c1f2e" stroke="rgba(143,216,255,.16)"/>
  <line x1="${w*0.07}" y1="0" x2="${w*0.10}" y2="${hy}" stroke="rgba(110,231,183,.35)" stroke-width="2.2"/>
  <polygon points="${w},0 ${w*0.89},0 ${w*0.85},${hy} ${w},${hy}" fill="#0c1f2e" stroke="rgba(143,216,255,.16)"/>
  <line x1="${w*0.93}" y1="0" x2="${w*0.90}" y2="${hy}" stroke="rgba(110,231,183,.35)" stroke-width="2.2"/>
  <circle cx="${w*0.5}" cy="${hy*0.52}" r="${hy*0.36}" fill="none" stroke="rgba(110,231,183,.12)" stroke-width="2" stroke-dasharray="10 6"/>
  <polygon points="0,${hy} ${w},${hy} ${w},${h} 0,${h}" fill="url(#svHallFloor)"/>
  <line x1="0" y1="${hy}" x2="${w}" y2="${hy}" stroke="rgba(110,231,183,.45)" stroke-width="1.4"/>
  <g stroke="rgba(143,216,255,.16)" stroke-width="1">
    <line x1="${w*0.5}" y1="${hy}" x2="${w*0.5}" y2="${h}"/>
    <line x1="${w*0.4}" y1="${hy}" x2="${w*0.22}" y2="${h}"/>
    <line x1="${w*0.6}" y1="${hy}" x2="${w*0.78}" y2="${h}"/>
    <line x1="${w*0.3}" y1="${hy}" x2="${-w*0.04}" y2="${h}"/>
    <line x1="${w*0.7}" y1="${hy}" x2="${w*1.04}" y2="${h}"/>
    <line x1="0" y1="${hy+(h-hy)*0.22}" x2="${w}" y2="${hy+(h-hy)*0.22}"/>
    <line x1="0" y1="${hy+(h-hy)*0.48}" x2="${w}" y2="${hy+(h-hy)*0.48}"/>
    <line x1="0" y1="${hy+(h-hy)*0.78}" x2="${w}" y2="${hy+(h-hy)*0.78}"/>
  </g>`;
}

function construct3D(x, y, s = 1, locked = true, staggered = false, backFacing = false){
  return `<g transform="translate(${x},${y}) scale(${s}) ${staggered ? 'rotate(9)' : ''}">
    <ellipse cx="0" cy="54" rx="38" ry="11" fill="rgba(0,0,0,.52)"/>
    ${locked ? `<g transform="translate(0,-78)"><polygon points="-10,-12 10,-12 0,3" fill="#f4d98c" stroke="#3a2a08" stroke-width="1.5"/></g>` : ''}
    <path d="M-13,22 L-18,48 M13,22 L18,48" stroke="#476963" stroke-width="7.5" stroke-linecap="round"/>
    <circle cx="-15" cy="34" r="3.5" fill="#6ee7b7"/><circle cx="15" cy="34" r="3.5" fill="#6ee7b7"/>
    <polygon points="-22,-18 22,-18 16,24 -16,24" fill="url(#svConstructStone)" stroke="#8cb8ae" stroke-width="1.4"/>
    <circle cx="0" cy="1" r="6" fill="rgba(110,231,183,.25)" stroke="#6ee7b7" stroke-width="1.5"/>
    <polygon points="-38,-22 -24,-26 -22,-4 -35,2" fill="url(#svConstructStone)" stroke="#9ec7be" stroke-width="1.3"/>
    <polygon points="38,-22 24,-26 22,-4 35,2" fill="url(#svConstructStone)" stroke="#9ec7be" stroke-width="1.3"/>
    <path d="M0,-62 L13,-36 L0,-41 L-13,-36 Z" fill="#dfc272" stroke="#fff4cc" stroke-width="1.2"/>
    <polygon points="-16,-38 16,-38 12,-20 -12,-20" fill="url(#svConstructStone)" stroke="#a8d4ca" stroke-width="1.4"/>
    ${backFacing ? `<rect x="-8" y="-32" width="16" height="5" rx="2" fill="rgba(110,231,183,.35)"/>` : `<circle cx="0" cy="-29" r="14" fill="url(#svEyeHalo)"/><circle cx="0" cy="-29" r="4.8" fill="#d8fff0" stroke="#6ee7b7" stroke-width="1.4"/><circle cx="0" cy="-29" r="2" fill="#fff"/>`}
  </g>`;
}

function link3D(x, y, s = 1, {ghost = false, parry = false, crouch = false, glider = false, bow = false} = {}){
  const sy = crouch ? s * 0.78 : s;
  return `<g transform="translate(${x},${y}) scale(${s},${sy})" opacity="${ghost ? 0.42 : 1}">
    ${!ghost && !glider ? `<ellipse cx="0" cy="58" rx="34" ry="10" fill="rgba(0,0,0,.52)"/>` : ''}
    ${glider ? `<path d="M-54,-52 Q0,-76 54,-52 L38,-36 Q0,-48 -38,-36 Z" fill="rgba(244,217,140,.26)" stroke="#f4d98c" stroke-width="2"/><line x1="-18" y1="-44" x2="-12" y2="-14" stroke="#d4aa52" stroke-width="2"/><line x1="18" y1="-44" x2="12" y2="-14" stroke="#d4aa52" stroke-width="2"/>` : ''}
    <path d="M-10,36 L-13,55 M10,36 L13,55" stroke="${ghost ? '#6ee7b7' : '#3a4c59'}" stroke-width="7" stroke-linecap="round"/>
    <path d="M-21,-14 Q0,-23 21,-14 L25,38 Q0,44 -25,38 Z" fill="${ghost ? '#6ee7b7' : 'url(#svLinkTunic)'}" stroke="${ghost ? '#d4ffef' : '#7bc4e6'}" stroke-width="1.5"/>
    ${!ghost ? `<path d="M-16,-14 L18,32" stroke="#7d5634" stroke-width="4.5" stroke-linecap="round"/><rect x="-4" y="22" width="8" height="7" rx="1.5" fill="#f4d98c"/>` : ''}
    <circle cx="0" cy="-30" r="14" fill="${ghost ? '#b7f7db' : '#e8c474'}" stroke="${ghost ? '#fff' : '#8f6b24'}" stroke-width="1.3"/>
    <path d="M-13,-24 Q-16,-38 0,-43 Q16,-38 13,-24 Q0,-30 -13,-24 Z" fill="${ghost ? '#d4ffef' : '#f5d98e'}"/>
    ${bow ? `<path d="M24,-22 Q40,-4 24,18" fill="none" stroke="#f4d98c" stroke-width="3" stroke-linecap="round"/><line x1="24" y1="-22" x2="24" y2="18" stroke="#cfe3ee" stroke-width="1.2"/><line x1="14" y1="-2" x2="46" y2="-2" stroke="#6ee7b7" stroke-width="2.2"/>` : `<g transform="${parry ? 'translate(34,-8) scale(1.22)' : 'translate(-22,2)'}">
      <path d="M-14,-18 L0,-22 L14,-18 L13,8 Q0,22 0,24 Q0,22 -13,8 Z" fill="${ghost ? 'rgba(110,231,183,.35)' : '#1a4270'}" stroke="${parry ? '#6ee7b7' : (ghost ? '#b7f7db' : '#c9d8e6')}" stroke-width="${parry ? 2.6 : 2}"/>
      ${!ghost ? `<polygon points="0,-12 7,-2 -7,-2" fill="#f4d98c" opacity=".9"/>` : ''}
    </g>`}
  </g>`;
}

function controllerHUD(x, y, {shoulder = '按住 ZL', stick = 'center', pressL3 = false, dpad = '', btn = 'X', holdBtn = false, note = ''} = {}){
  const dx = stick === 'left' ? -10 : stick === 'right' ? 10 : 0;
  const dy = stick === 'down' ? 10 : stick === 'up' ? -10 : 0;
  const bCol = k => btn === k ? '#6ee7b7' : 'rgba(255,255,255,.16)';
  const bTxt = k => btn === k ? '#072219' : 'rgba(255,255,255,.65)';
  const shW = Math.max(54, shoulder.length * 9 + 14);
  return `<g transform="translate(${x},${y})">
    <rect width="208" height="92" rx="14" fill="rgba(5,14,24,.9)" stroke="rgba(244,217,140,.58)" stroke-width="1.3"/>
    <rect x="10" y="9" width="${shW}" height="17" rx="8" fill="rgba(244,217,140,.24)" stroke="#f4d98c" stroke-width="1.4"/>
    <text x="${10 + shW/2}" y="21" text-anchor="middle" fill="#fff6d4" font-size="9.5" font-weight="700">${shoulder}</text>
    <text x="196" y="21" text-anchor="end" fill="#8fd8ff" font-size="9.5" font-weight="600">${note}</text>
    <g transform="translate(46,58)">
      <circle r="21" fill="rgba(255,255,255,.05)" stroke="rgba(143,216,255,.38)" stroke-width="1.4"/>
      ${pressL3 ? `<circle r="16" fill="none" stroke="#6ee7b7" stroke-width="2" stroke-dasharray="4 3"/>` : ''}
      ${stick === 'left' ? `<path d="M-24,0 L-33,0" stroke="#6ee7b7" stroke-width="2.6" marker-end="url(#svArrMint)"/>` : ''}
      ${stick === 'right' ? `<path d="M24,0 L33,0" stroke="#6ee7b7" stroke-width="2.6" marker-end="url(#svArrMint)"/>` : ''}
      ${stick === 'up' ? `<path d="M0,-23 L0,-31" stroke="#6ee7b7" stroke-width="2.6" marker-end="url(#svArrMint)"/>` : ''}
      ${stick === 'down' ? `<path d="M0,23 L0,31" stroke="#6ee7b7" stroke-width="2.6" marker-end="url(#svArrMint)"/>` : ''}
      <circle cx="${dx}" cy="${dy}" r="11" fill="${(stick==='center'&&!pressL3)?'#28465c':'#f4d98c'}" stroke="#fff" stroke-width="1.5"/>
      <text x="${dx}" y="${dy+3.5}" text-anchor="middle" fill="${(stick==='center'&&!pressL3)?'#cfe3ee':'#3a2a08'}" font-size="8.5" font-weight="700">${pressL3?'L3':'L'}</text>
    </g>
    ${dpad ? `<g transform="translate(96,58)">
      <rect x="-15" y="-12" width="30" height="24" rx="6" fill="rgba(110,231,183,.18)" stroke="#6ee7b7" stroke-width="1.4"/>
      <text y="4" text-anchor="middle" fill="#b7f7db" font-size="10" font-weight="700">${dpad}</text>
    </g>` : ''}
    <g transform="translate(154,57)">
      ${holdBtn && btn==='X' ? `<circle cx="0" cy="-16" r="14.5" fill="none" stroke="#f4d98c" stroke-width="2" stroke-dasharray="5 3"/>` : ''}
      <circle cx="0" cy="-16" r="10.5" fill="${bCol('X')}" stroke="${btn==='X'?'#fff':'rgba(255,255,255,.28)'}" stroke-width="${btn==='X'?2:1}"/>
      <text x="0" y="-12.5" text-anchor="middle" fill="${bTxt('X')}" font-size="10" font-weight="700">X</text>
      ${holdBtn && btn==='Y' ? `<circle cx="-17" cy="0" r="14.5" fill="none" stroke="#f4d98c" stroke-width="2" stroke-dasharray="5 3"/>` : ''}
      <circle cx="-17" cy="0" r="10.5" fill="${bCol('Y')}" stroke="${btn==='Y'?'#fff':'rgba(255,255,255,.28)'}" stroke-width="${btn==='Y'?2:1}"/>
      <text x="-17" y="3.5" text-anchor="middle" fill="${bTxt('Y')}" font-size="10" font-weight="700">Y</text>
      <circle cx="17" cy="0" r="10.5" fill="${bCol('A')}" stroke="${btn==='A'?'#fff':'rgba(255,255,255,.28)'}" stroke-width="${btn==='A'?2:1}"/>
      <text x="17" y="3.5" text-anchor="middle" fill="${bTxt('A')}" font-size="10" font-weight="700">A</text>
      <circle cx="0" cy="16" r="10" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.2)"/>
      <text x="0" y="19.5" text-anchor="middle" fill="rgba(255,255,255,.5)" font-size="9.5">B</text>
    </g>
  </g>`;
}

function logicChain3(hi, items, label){
  return `<svg viewBox="0 0 540 94" aria-label="${label || '解谜逻辑链'}">
    ${COMMON_DEFS}
    ${items.map(([n, t, b], idx) => {
      const x = 8 + idx * 184, on = hi === n, dim = hi && !on;
      return `<g class="sv-node ${dim?'dim':''}" data-sv-step="${n}">
        <rect x="${x}" y="14" width="156" height="64" rx="12" fill="${on?'rgba(244,217,140,.18)':'rgba(255,255,255,.06)'}" stroke="${on?'#f4d98c':'rgba(255,255,255,.2)'}" stroke-width="${on?2:1.2}"/>
        <text x="${x+12}" y="39" fill="${on?'#fff6d4':'#f4d98c'}" font-size="11.5" font-weight="700">${t}</text>
        <text x="${x+12}" y="60" fill="rgba(255,255,255,.82)" font-size="10.2">${b}</text>
      </g>`;
    }).join('')}
    <line x1="164" y1="46" x2="188" y2="46" stroke="#8fd8ff" stroke-width="1.8" marker-end="url(#svArrSky)"/>
    <line x1="348" y1="46" x2="372" y2="46" stroke="#6ee7b7" stroke-width="1.8" marker-end="url(#svArrMint)"/>
  </svg>`;
}

window.ShrineVizLib = {
  SHRINE_VIZ,
  COMMON_DEFS,
  DEFS_3D,
  isoSlab,
  tagPill,
  altarGlyph,
  startGlyph,
  chestGlyph,
  stepBadge,
  shrineHall3D,
  construct3D,
  link3D,
  controllerHUD,
  logicChain3,
  register(id, spec){ SHRINE_VIZ[id] = spec; },
  count(){ return Object.keys(SHRINE_VIZ).length; }
};

})();
