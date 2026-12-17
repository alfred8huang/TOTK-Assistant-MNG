'use strict';
// 区域 1–16 专属机制矢量图 + 15 座鸟望台破局图解 + 12 处龙之泪指引
// 依赖 shrine-viz.js (window.TOTK_DIAGRAMS / window.openDiagramModal) 与 step-guide.js (window.StepGuide)
(function(){

const SVG_DEF = `<defs>
  <linearGradient id="rtBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0d1e28"/><stop offset="100%" stop-color="#071118"/></linearGradient>
  <linearGradient id="rtGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f8e3a3"/><stop offset="100%" stop-color="#d4a74b"/></linearGradient>
  <linearGradient id="rtMint" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7df5ce"/><stop offset="100%" stop-color="#2eb892"/></linearGradient>
  <marker id="rtArr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L7,4 L0,7 Z" fill="#f4d98c"/></marker>
  <marker id="rtArrM" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L7,4 L0,7 Z" fill="#5ef2c2"/></marker>
</defs>`;

function wrapSvg(body){
  return `<svg viewBox="0 0 360 175" xmlns="http://www.w3.org/2000/svg">${SVG_DEF}<rect width="360" height="175" rx="10" fill="url(#rtBg)"/><g stroke="rgba(126,232,255,.07)" stroke-width="1"><line x1="0" y1="44" x2="360" y2="44"/><line x1="0" y1="88" x2="360" y2="88"/><line x1="0" y1="132" x2="360" y2="132"/><line x1="90" y1="0" x2="90" y2="175"/><line x1="180" y1="0" x2="180" y2="175"/><line x1="270" y1="0" x2="270" y2="175"/></g>${body}</svg>`;
}

function flowNodes(items, footer){
  const n = items.length;
  const gap = 14, pad = 16;
  const w = Math.floor((360 - pad*2 - gap*(n-1)) / n);
  let out = '';
  items.forEach((it, i) => {
    const x = pad + i * (w + gap), y = 34, h = 88;
    const col = it.col || (i === n-1 ? '#f4d98c' : '#5ef2c2');
    out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="rgba(14,32,42,.92)" stroke="${col}" stroke-width="1.5"/>`;
    out += `<text x="${x+w/2}" y="${y+24}" text-anchor="middle" fill="${col}" font-size="11" font-weight="700">${it.step || ('STEP '+(i+1))}</text>`;
    out += `<text x="${x+w/2}" y="${y+47}" text-anchor="middle" fill="#eef9f5" font-size="12.5" font-weight="700">${it.t}</text>`;
    if(it.s) out += `<text x="${x+w/2}" y="${y+68}" text-anchor="middle" fill="#9bc2b8" font-size="10">${it.s}</text>`;
    if(i < n - 1){
      const x1 = x + w + 2, x2 = x + w + gap - 2;
      out += `<line x1="${x1}" y1="${y+44}" x2="${x2}" y2="${y+44}" stroke="#f4d98c" stroke-width="1.8" marker-end="url(#rtArr)"/>`;
    }
  });
  if(footer){
    out += `<rect x="16" y="136" width="328" height="26" rx="7" fill="rgba(94,242,194,.1)" stroke="rgba(94,242,194,.35)"/>`;
    out += `<text x="180" y="153" text-anchor="middle" fill="#cfece3" font-size="11">${footer}</text>`;
  }
  return wrapSvg(out);
}

// =========================================================================
// 1. 区域 1–16 专属机制矢量图（注册到 window.TOTK_DIAGRAMS）
// =========================================================================
const REGION_DIAGRAMS = {
  r1_watch: {
    title: '区域1 · 监视堡垒起步闭环',
    badge: '区域机制图',
    desc: '降落地表后先开神庙 1.10 作传送点，进堡垒见普尔亚 → 城堡正门见霍斯塔 → 返堡垒领滑翔帆，立刻下平原深穴解锁照相机。',
    svg: flowNodes([
      {step:'① 激活', t:'监视堡垒', s:'见普尔亚开主线'},
      {step:'② 汇报', t:'城堡正门', s:'三殿见霍斯塔'},
      {step:'③ 弹射', t:'领滑翔帆', s:'解锁空中探索'},
      {step:'④ 下地底', t:'照相机', s:'拍雕像开图鉴', col:'#f4d98c'}
    ], '避难壕西训练场可白嫖士兵/骑士/王族三剑（血月刷新）')
  },
  r2_labella: {
    title: '区域2 · 扩包 + 无限火箭盾路线',
    badge: '区域机制图',
    desc: '新玛丽塔驿站西北先找伯库林扩充武器袋，随后直奔神庙 2.8 欧罗姆瓦卡批量制作「火箭盾」，再进白诘报社解锁全地图大妖精前置。',
    svg: flowNodes([
      {step:'① 驿站', t:'伯库林', s:'砍树精扩武器袋'},
      {step:'② 鸟望台', t:'倒转登台', s:'弹射拿滑翔服'},
      {step:'③ 神器', t:'2.8 火箭盾', s:'场内无限刷火箭', col:'#f4d98c'},
      {step:'④ 前置', t:'白诘报社', s:'开大妖精支线'}
    ], '火箭盾 = 平地一键起飞，后续 80% 高台神庙与解谜直接逃课')
  },
  r3_wind: {
    title: '区域3 · 利特村与风之神殿攀升链',
    badge: '区域机制图',
    desc: '白诘报社断桥篝火投海拉鲁球果借旋风进利特村，买 1 件羽绒服防寒，会合丘栗后借弹簧帆船与驭风之力逐级攀升至风暴眼。',
    svg: flowNodes([
      {step:'① 进村', t:'球果起风', s:'买利特羽绒服'},
      {step:'② 会合', t:'找丘栗', s:'穿海布拉南岳洞'},
      {step:'③ 登天', t:'弹簧船链', s:'开 3.3 / 3.4 传送'},
      {step:'④ 盟约', t:'风之神殿', s:'解锁永久驭风', col:'#f4d98c'}
    ], '风之贤者丘栗建议最优先解锁，横跨空岛与滑翔续航提升巨大')
  },
  r4_snow: {
    title: '区域4 · 极寒雪原与北洛美迷宫',
    badge: '区域机制图',
    desc: '本区常驻耐寒 Lv2 需求（2 件羽绒服或 1 件 + 红宝石盾）。忘却神殿深处藏有全 12 处龙之泪位置总图；北洛美迷宫沿地面海拉鲁球果直走即可。',
    svg: flowNodes([
      {step:'① 防寒', t:'耐寒 Lv2', s:'羽绒服+红宝石盾'},
      {step:'② 驿站', t:'金色马', s:'避开北方三头龙'},
      {step:'③ 地标', t:'忘却神殿', s:'看龙之泪总图'},
      {step:'④ 迷宫', t:'北洛美', s:'沿球果直达深处', col:'#f4d98c'}
    ], '红宝石盾在背上即可常驻 +1 级耐寒，省料理格子')
  },
  r5_autobuild: {
    title: '区域5 · 蓝图解锁与洞窟通天术',
    badge: '区域机制图',
    desc: '打完任一神殿回监视堡垒找乔舒亚，跳入海拉鲁平原深穴顺人像南行至中央大废矿习得最强造物技能「蓝图」；撒哈斯拉鸟望台从下方洞窟通天术穿入。',
    svg: flowNodes([
      {step:'① 接任务', t:'乔舒亚', s:'监视堡垒北门'},
      {step:'② 地底', t:'中央大废矿', s:'击败可盖拿蓝图', col:'#f4d98c'},
      {step:'③ 进塔', t:'洞窟通天术', s:'拔木棍开鸟望台'},
      {step:'④ 买装', t:'卡卡利科', s:'降价买希卡潜行套'}
    ], '蓝图解锁后即可随时 9 矿复刻马克 2，海拉鲁探索正式起飞')
  },
  r6_hateno: {
    title: '区域6 · 哈特诺平板三项核心升级',
    badge: '区域机制图',
    desc: '完成蓝图任务并帮洛贝利修热气球后，抵达哈特诺古代研究所一次性解锁神庙感应器、足迹模式与图鉴感应器，顺路在塞尔达之家拿新英杰服线索。',
    svg: flowNodes([
      {step:'① 鸟望台', t:'拉聂尔山', s:'弹射拿滑翔面罩'},
      {step:'② 进村', t:'哈特诺村', s:'开神庙 6.5 传送'},
      {step:'③ 升级', t:'古代研究所', s:'感应器/足迹/图鉴', col:'#f4d98c'},
      {step:'④ 顺路', t:'塞尔达家', s:'接新英杰服任务'}
    ], '神庙感应器 + 传送标记器大幅降低全收集跑图耗时')
  },
  r7_fire: {
    title: '区域7 · 鼓隆城耐火与火之神殿',
    badge: '区域机制图',
    desc: '先在森林驿站唤醒第 1 座大妖精强化防具；奥尔汀鸟望台用倒转石块从屋顶空降；鼓隆城买耐火装、打醒阿沅后卸下木质武器再跃入火山口深穴。',
    svg: flowNodes([
      {step:'① 大妖精', t:'森林驿站', s:'解锁防具强化'},
      {step:'② 进塔', t:'倒转空降', s:'从塔顶缺口落入'},
      {step:'③ 鼓隆城', t:'阿沅驭火', s:'买耐火装破红岩'},
      {step:'④ 深穴', t:'火之神殿', s:'卸木装解 5 铜锣', col:'#f4d98c'}
    ], '阿沅驭火冲锋 = 免费炸弹，碎石挖矿零武器损耗')
  },
  r8_ulri: {
    title: '区域8 · 飞怪夺终端与火山章鱼修武器',
    badge: '区域机制图',
    desc: '乌尔利鸟望台先用蝙蝠眼珠箭射落叼走终端的飞怪；顺路在一始村解锁拆解服务与造房，死亡之山沿线火山章鱼每次血月可翻新武器并刷金色词条。',
    svg: flowNodes([
      {step:'① 鸟望台', t:'射落飞怪', s:'蝙蝠眼珠自动追'},
      {step:'② 实用', t:'一始村', s:'20卢比无损拆余料'},
      {step:'③ 翻新', t:'火山章鱼', s:'满耐久+刷金词条', col:'#f4d98c'},
      {step:'④ 迷宫', t:'东洛美', s:'三层联动拿幻影套'}
    ], '修武器前务必关闭阿沅等贤者分身，避免误杀火山章鱼')
  },
  r9_water: {
    title: '区域9 · 卓拉领地淤泥清洗与攀瀑',
    badge: '区域机制图',
    desc: '带足水之果或丘丘胶清洗雕像与淤泥；修好卓拉铠甲后可直接攀瀑登上水涌之岛，低重力空岛用跳跃触发空中林克时间轻松清怪。',
    svg: flowNodes([
      {step:'① 清淤', t:'水之果', s:'洗雕像+洗鸟望台'},
      {step:'② 防具', t:'卓拉铠甲', s:'解锁瀑布直攀'},
      {step:'③ 空岛', t:'低重力跃升', s:'水球解谜+林克时'},
      {step:'④ 盟约', t:'水之神殿', s:'解锁希多水盾', col:'#f4d98c'}
    ], '希多水盾可触发卓拉武器「沾湿攻击翻倍」特效')
  },
  r10_field: {
    title: '区域10 · 平原大妖精与格鲁德筹备',
    badge: '区域机制图',
    desc: '海拉鲁平原鸟望台可直接火箭盾或潜行绕过营地激活；顺路解锁平原外围大妖精并筹备耐热/耐寒双料理，为西南沙漠极端昼夜温差做准备。',
    svg: flowNodes([
      {step:'① 进塔', t:'绕营地', s:'潜行或火箭盾直入'},
      {step:'② 强化', t:'平原大妖精', s:'防具升 2–3 星'},
      {step:'③ 武器', t:'近卫/王族', s:'积累高面板基底'},
      {step:'④ 筹备', t:'防暑+防寒', s:'应对沙漠昼夜温差', col:'#f4d98c'}
    ], '蓝宝石盾=常驻耐热，红宝石盾=常驻耐寒，沙漠切换最省心')
  },
  r11_thunder: {
    title: '区域11 · 格鲁德沙漠沙尘暴与雷之神殿',
    badge: '区域机制图',
    desc: '白天耐热、夜晚耐寒；在沙尘暴中平板失效，登上高处寻找蓝色灯柱指引前往绿洲与小镇，与露珠联手用镜光与落雷攻克雷之神殿。',
    svg: flowNodes([
      {step:'① 鸟望台', t:'配重修梯', s:'粘石块救维修工'},
      {step:'② 穿越', t:'沙尘暴', s:'借热气流滑翔认路'},
      {step:'③ 会合', t:'露珠落雷', s:'守城战+三塔连光'},
      {step:'④ 盟约', t:'雷之神殿', s:'镜光折射破 4 蓄电', col:'#f4d98c'}
    ], '沙海象拉雪橇无视沙地减速，租借后跑沙漠最快')
  },
  r12_highland: {
    title: '区域12 · 格鲁德高地地下河与依盖基地',
    badge: '区域机制图',
    desc: '格鲁德高地鸟望台无法融雪，从北侧洞窟放木板顺地下河漂至木柱群正下方发动通天术穿入；凑齐依盖队三件套可伪装潜入总基地学土遁术。',
    svg: flowNodes([
      {step:'① 进塔', t:'地下河通天', s:'木板漂至柱群下'},
      {step:'② 伪装', t:'依盖三件套', s:'面罩/紧身服/裤'},
      {step:'③ 总基地', t:'土遁术+护雷', s:'高地大裂谷潜入', col:'#f4d98c'},
      {step:'④ 探索', t:'高地神庙', s:'耐寒 Lv2 全清'}
    ], '护雷头盔免疫一切雷击，雷雨天照常带金属武器作战')
  },
  r13_popla: {
    title: '区域13 · 泡泡拉解救维修工与雷鸣之岛',
    badge: '区域机制图',
    desc: '泡泡拉高地鸟望台先跳入南侧古井，绕至铁栅栏后踩机关救出维修工；主线推进至驱散雷鸣之岛浓雾后，高空落入龙头岛开启第五贤者线。',
    svg: flowNodes([
      {step:'① 进塔', t:'跳井救人', s:'山脚绕进洞踩开关'},
      {step:'② 环卡', t:'驱散雷云', s:'卡卡利科主线触发'},
      {step:'③ 空岛', t:'龙头岛', s:'10心推门取面具', col:'#f4d98c'},
      {step:'④ 地底', t:'魂之神殿', s:'组装魔像获第5贤者'}
    ], '打开龙头岛大门需要至少 10 颗心之容器')
  },
  r14_rabella: {
    title: '区域14 · 拉贝拉挡雨烧荆棘与沃托里重建',
    badge: '区域机制图',
    desc: '拉贝拉鸟望台常年暴雨，用旁边建材搭出斜屋顶遮住荆棘再点火烧穿；东南海岸清空海盗船后帮樱达重建沃托里村，解锁免费旅馆与宝箱店。',
    svg: flowNodes([
      {step:'① 搭棚', t:'木板遮雨', s:'盖住荆棘防浇灭'},
      {step:'② 进塔', t:'点火烧藤', s:'激活拉贝拉鸟望台'},
      {step:'③ 清剿', t:'海盗船', s:'用混乱花借刀杀人'},
      {step:'④ 重建', t:'沃托里村', s:'免费满血住宿+商店', col:'#f4d98c'}
    ], '带 15 根圆木 + 20 份海拉鲁米可一次搞定沃托里重建')
  },
  r15_thyphlo: {
    title: '区域15 · 德依布朗浮空阻挡与克洛格森林',
    badge: '区域机制图',
    desc: '德依布朗鸟望台用浮空石配火箭升空，移开封住塔顶的石板即可激活；进入克洛格森林需从地底德库树下方通天术穿入，清瘴后白龙会降低飞行高度。',
    svg: flowNodes([
      {step:'① 进塔', t:'移开顶板', s:'浮空石升空推石板'},
      {step:'② 进林', t:'地底通天术', s:'米洛茨高深穴穿入'},
      {step:'③ 驱瘴', t:'清德库树', s:'打瘴气手+幻影盖侬', col:'#f4d98c'},
      {step:'④ 追踪', t:'锁定白龙', s:'解锁大师之剑标记'}
    ], '净化德库树后白龙飞行高度骤降，任意鸟望台都能直接飞落龙背')
  },
  r16_finale: {
    title: '终章 · 大师之剑与海拉鲁城堡深穴决战',
    badge: '终章准备图',
    desc: '攒满 2 圈精力飞落白龙头顶拔出大师之剑；备足向阳草防瘴气料理、白银人马刃角高攻武器与多连弓，自城堡正下方深穴一路杀向封印之地。',
    svg: flowNodes([
      {step:'① 2圈精力', t:'拔大师之剑', s:'飞落白龙头顶', col:'#f4d98c'},
      {step:'② 备药', t:'向阳草料理', s:'5~8份满血解瘴'},
      {step:'③ 进发', t:'城堡深穴', s:'带便携传送标记器'},
      {step:'④ 决战', t:'魔王加侬', s:'林克时间+弹反决胜', col:'#ff8fa3'}
    ], '最终战前在深穴半路放传送标记器，随时可回地表补给')
  }
};

// =========================================================================
// 2. 15 座鸟望台破局矢量图解（window.TOWER_VIZ）
// =========================================================================
function towerSvg(badge, leftBox, midAction, rightRes, bottomHint){
  return wrapSvg(`
    <rect x="14" y="14" width="110" height="22" rx="11" fill="rgba(244,217,140,.15)" stroke="rgba(244,217,140,.5)"/>
    <text x="69" y="29" text-anchor="middle" fill="#f4d98c" font-size="10.5" font-weight="700">${badge}</text>
    <rect x="14" y="46" width="100" height="78" rx="9" fill="rgba(16,36,48,.92)" stroke="#7ee8ff" stroke-width="1.4"/>
    <text x="64" y="70" text-anchor="middle" fill="#7ee8ff" font-size="10" font-weight="700">阻碍 / 现状</text>
    <text x="64" y="92" text-anchor="middle" fill="#eef9f5" font-size="12" font-weight="700">${leftBox[0]}</text>
    <text x="64" y="110" text-anchor="middle" fill="#9bc2b8" font-size="10">${leftBox[1]||''}</text>
    <line x1="117" y1="85" x2="132" y2="85" stroke="#5ef2c2" stroke-width="1.8" marker-end="url(#rtArrM)"/>
    <rect x="135" y="46" width="102" height="78" rx="9" fill="rgba(18,46,44,.94)" stroke="#5ef2c2" stroke-width="1.6"/>
    <text x="186" y="70" text-anchor="middle" fill="#5ef2c2" font-size="10" font-weight="700">破局核心</text>
    <text x="186" y="92" text-anchor="middle" fill="#eef9f5" font-size="12" font-weight="700">${midAction[0]}</text>
    <text x="186" y="110" text-anchor="middle" fill="#b7e7d8" font-size="10">${midAction[1]||''}</text>
    <line x1="240" y1="85" x2="255" y2="85" stroke="#f4d98c" stroke-width="1.8" marker-end="url(#rtArr)"/>
    <rect x="258" y="46" width="88" height="78" rx="9" fill="rgba(42,36,20,.9)" stroke="#f4d98c" stroke-width="1.5"/>
    <text x="302" y="70" text-anchor="middle" fill="#f4d98c" font-size="10" font-weight="700">进塔激活</text>
    <text x="302" y="92" text-anchor="middle" fill="#fff7dc" font-size="12" font-weight="700">${rightRes[0]}</text>
    <text x="302" y="110" text-anchor="middle" fill="#dfd1a2" font-size="10">${rightRes[1]||''}</text>
    <rect x="14" y="136" width="332" height="26" rx="7" fill="rgba(94,242,194,.09)" stroke="rgba(94,242,194,.32)"/>
    <text x="180" y="153" text-anchor="middle" fill="#cfece3" font-size="10.8">${bottomHint}</text>
  `);
}

const TOWER_VIZ = {
  Tower01: {
    badge: '剧情直开', tools: ['主线对话', '滑翔帆'],
    method: '完成城堡正门搜查队长汇报后，回监视堡垒与普尔亚对话直接解锁。',
    svg: towerSvg('监视堡垒鸟望台', ['主线前置', '先见霍斯塔'], ['回堡垒复命', '领滑翔帆'], ['直接进塔', '首次弹射'], '无需任何解谜，解锁后即可开始全海拉鲁高空滑翔')
  },
  Tower02: {
    badge: '造桥 / 倒转空降', tools: ['究极手', '木材/倒转石块'],
    method: '湖心孤岛：岸边拼木板浮桥过水，或踩东/南侧掉落石块倒转升空滑翔登岛。',
    svg: towerSvg('拉布拉山鸟望台', ['湖心孤岛', '四周峭壁'], ['木板搭桥', '或倒转石块'], ['登岛开门', '直达终端'], '塔周水潭偏冷，建议从高坡滑翔或倒转石块直接落台')
  },
  Tower03: {
    badge: '耐寒攀登 / 滑翔', tools: ['耐寒 Lv2', '滑翔帆/火箭盾'],
    method: '雪山石柱顶：叠满耐寒 Lv2，从周边高崖滑翔或用火箭盾/热气球直登石柱顶。',
    svg: towerSvg('茨茨齐齐雪原', ['蘑菇状石柱', '极寒环境'], ['耐寒 Lv2', '高崖滑翔/火箭'], ['落柱顶进塔', '开雪原地图'], '装备羽绒服 + 背红宝石盾即可凑满耐寒 Lv2')
  },
  Tower04: {
    badge: '倒转石块空降', tools: ['倒转乾坤', '滑翔帆'],
    method: '大门被堵但屋顶敞开！踩附近落下的空岛石块发动倒转升空，从塔顶缺口落入。',
    svg: towerSvg('奥尔汀峡谷', ['正门锁死', '屋顶有大缺口'], ['踩遗迹石块', '倒转乾坤升空'], ['塔顶俯冲', '直落终端旁'], '塔南斜坡不时掉落空岛石块，也可以直接用火箭盾起飞')
  },
  Tower05: {
    badge: '射落空中飞怪', tools: ['弓箭', '蝙蝠眼珠'],
    method: '终端被上空盘旋的翼龙飞怪叼走！箭矢附魔蝙蝠眼珠自动追踪将其射落即可拿回。',
    svg: towerSvg('乌尔利山鸟望台', ['终端失窃', '飞怪盘旋空中'], ['箭+蝙蝠眼珠', '自动追踪射落'], ['究极手装回', '修复终端'], '终端掉地后直接用究极手放回塔门口凹槽即可激活')
  },
  Tower06: {
    badge: '洞窟通天术', tools: ['碎岩武器', '通天术'],
    method: '大门被两根长木棍从内部反锁：跳进山脚洞窟破岩至塔正下方，用通天术穿入拔棍。',
    svg: towerSvg('撒哈斯拉平原', ['大门内部反锁', '无法正面进'], ['进下方洞窟', '破岩至正下方'], ['发动通天术', '拔木棍开门'], '洞内贴右墙砸灰岩，坐标约 (1350, -1175) 处抬头即塔底')
  },
  Tower07: {
    badge: '水之果洗淤泥', tools: ['水之果 / 丘丘胶', '弓箭'],
    method: '塔门与维修工均被黑淤泥封住：投掷水之果、丘丘胶或用放水栓冲净淤泥即可。',
    svg: towerSvg('卓拉台地鸟望台', ['门与NPC被', '大量淤泥封住'], ['水之果/水栓', '清洗门口与人'], ['NPC修好门', '直接激活'], '塔周围长有水之果，也可把放水栓粘武器挥动大范围清洗')
  },
  Tower08: {
    badge: '潜行 / 火箭盾绕营', tools: ['火箭盾 / 炸弹花', '滑翔帆'],
    method: '波克布林木栅营地围塔：可清场硬闯，或直接火箭盾/从北崖滑翔跳过木墙落地进塔。',
    svg: towerSvg('海拉鲁平原', ['重兵木栅营', '滚石斜坡'], ['火箭盾起飞', '或北崖滑翔'], ['直落塔门口', '零战损激活'], '初期装备弱时完全不用打怪，摸到终端就会进入安全动画')
  },
  Tower09: {
    badge: '配重修升降梯', tools: ['究极手', '铁块/石块'],
    method: '维修工被困崖底升降梯：用究极手拆掉阻碍支架，在另一侧挂钩粘重物配重将其拉上。',
    svg: towerSvg('格鲁德峡谷', ['终端故障', '维修工困崖底'], ['对侧挂钩', '粘2~3块重铁'], ['配重拉升', '维修工修塔'], '旁边就有现成的金属方块与石板，粘在钢索对侧挂钩即可')
  },
  Tower10: {
    badge: '地下河通天术', tools: ['木板', '通天术'],
    method: '入口被积雪深埋无法融化：进北侧米德罗洞窟放木板漂流至 4 根木柱围框下用通天术穿入。',
    svg: towerSvg('格鲁德高地', ['积雪封门', '火焰无法融化'], ['进北侧洞窟', '木板顺河漂流'], ['木柱群正下', '通天术入塔'], '洞内水流湍急，站木板上接近木柱方框时立刻切通天术')
  },
  Tower11: {
    badge: '搭棚挡雨烧荆棘', tools: ['究极手', '木板 + 火焰果'],
    method: '常年暴雨浇灭火苗：用旁边建材架起一块遮雨棚盖在荆棘上方，再点火烧穿进塔。',
    svg: towerSvg('拉贝拉湿地带', ['荆棘封门', '暴雨浇灭火'], ['建材架木板', '搭斜棚挡雨'], ['棚下点火焰', '烧穿荆棘'], '塔旁现成建材区有长木板与支架，架高盖住门前荆棘即可')
  },
  Tower12: {
    badge: '浮空石推开顶板', tools: ['究极手', '火箭 / 浮空石'],
    method: '塔顶被大石板封堵无法弹射：踩周围带火箭的浮空石升空，用究极手将塔顶石板移开。',
    svg: towerSvg('德依布朗遗迹', ['塔顶被石板', '压死无法弹射'], ['浮空石+火箭', '攀升至塔顶'], ['究极手移板', '下塔激活'], '塔周自带 4 座带火箭的浮空平台，也可逐级通天术登顶')
  },
  Tower13: {
    badge: '跳井救维修工', tools: ['通天术', '踩压机关'],
    method: '先跳入塔旁古井听维修工呼救，再从山脚洞口绕到铁栅栏后方踩机关放人出来修塔。',
    svg: towerSvg('泡泡拉高地', ['终端损坏', '维修工困井底'], ['山脚进洞穴', '绕至栅栏后方'], ['踩踏板开门', '维修工修塔'], '洞口位于鸟望台南侧山脚，踩踏板后通天术直接回地面')
  },
  Tower14: {
    badge: '沿路直登（耐寒）', tools: ['耐寒 Lv2', '滑翔帆'],
    method: '拉聂尔山顶无机关阻挡，但全程极寒：穿好耐寒装沿东北盘山路或借空岛石块登顶直开。',
    svg: towerSvg('拉聂尔山鸟望台', ['高海拔雪山', '持续冻伤'], ['叠满耐寒Lv2', '盘山或飞升'], ['无机关阻挡', '直接激活'], '激活后弹射向东可一次串联拿滑翔面罩与两座空岛神庙')
  },
  Tower15: {
    badge: '点火烧荆棘', tools: ['火焰果 / 打火石', '耐寒 Lv1'],
    method: '入口被干燥荆棘封堵：直接投掷火焰果、火龙头或武器打火石烧掉荆棘即可进塔。',
    svg: towerSvg('卡尔加岭鸟望台', ['干燥荆棘', '封住塔门'], ['投掷火焰果', '或红宝石法杖'], ['烧穿入口', '激活鸟望台'], '利特村北上必经，雨停时点火即燃，雨天可搭木板遮挡')
  }
};

// 12 处龙之泪结构化顺序与落点提示
const TEAR_VIZ = {
  DragonTears01: { ord: 1, mem: '冒险记忆 #03 · 吾之所在', tower: '拉布拉山鸟望台', spot: '巨像左眼/额前实心泪滴', hint: '新玛丽塔驿站北侧平原，找地面唯一「实心填充」的小水洼。' },
  DragonTears02: { ord: 2, mem: '冒险记忆 #04 · 陌生的世界', tower: '卡尔加岭鸟望台', spot: '塔邦挞山丘龙纹头顶', hint: '白诘报社东北山坡，滑翔俯瞰一眼就能看到实心发光泪滴。' },
  DragonTears03: { ord: 3, mem: '冒险记忆 #05 · 米涅鲁的建言', tower: '奥尔汀峡谷鸟望台', spot: '古神庙纹样中央上方', hint: '奥尔汀峡谷南侧台地，从鸟望台向东南滑翔直达。' },
  DragonTears04: { ord: 4, mem: '冒险记忆 #06 · 格鲁德族的强袭', tower: '撒哈斯拉平原鸟望台', spot: '莫尔德拉吉克纹样头部', hint: '拉聂尔湿地西南草坡，鸟望台弹射向东南落点即见。' },
  DragonTears05: { ord: 5, mem: '冒险记忆 #07 · 虚伪的臣服', tower: '格鲁德高地鸟望台', spot: '魔王跪姿纹样胸口', hint: '格鲁德高地东北峭壁，注意穿耐寒装从高处滑翔。' },
  DragonTears06: { ord: 6, mem: '冒险记忆 #08 · 塞尔达与索尼娅', tower: '海拉鲁平原鸟望台', spot: '城堡纹样右侧高台', hint: '海拉鲁丘陵伊露美娜台地，实心泪滴位于建筑轮廓边缘。' },
  DragonTears07: { ord: 7, mem: '冒险记忆 #09 · 索尼娅的悲剧', tower: '泡泡拉高地鸟望台', spot: '双刀纹样右侧刀柄附近', hint: '格鲁德沙漠东缘红土台地，从泡泡拉鸟望台向西南远滑。' },
  DragonTears08: { ord: 8, mem: '冒险记忆 #10 · 魔王诞生', tower: '茨茨齐齐雪原鸟望台', spot: '魔王像胸前实心泪滴', hint: '塔邦挞雪原西侧谷地，备好耐寒 Lv2。' },
  DragonTears09: { ord: 9, mem: '冒险记忆 #12 · 贤者们的誓言', tower: '拉聂尔山鸟望台', spot: '秘石纹样左下角', hint: '拉聂尔半岛东端平地，从拉聂尔山鸟望台向东北长滑。' },
  DragonTears10: { ord: 10, mem: '冒险记忆 #13 · 君王的义务', tower: '泡泡拉高地鸟望台', spot: '墓碑纹样顶部', hint: '海利亚湖西岸山丘，从鸟望台向西俯冲即可看到实心点。' },
  DragonTears11: { ord: 11, mem: '冒险记忆 #15 · 穿越时空的剑', tower: '德依布朗遗迹鸟望台', spot: '大师之剑剑柄正中', hint: '奥尔汀山脉西麓，直接从德依布朗鸟望台向东南滑翔。' },
  DragonTears12: { ord: 12, mem: '冒险记忆 #17 · 龙之泪', tower: '乌尔利山鸟望台', spot: '需先集齐前 11 处触发', hint: '前 11 处集齐后自动触发剧情，落于阿卡莱螺旋半岛尖端。' }
};

// =========================================================================
// 3. 挂载到 TOTK_DIAGRAMS 与 StepGuide.regions[1..16]
// =========================================================================
if(window.TOTK_DIAGRAMS){
  Object.assign(window.TOTK_DIAGRAMS, REGION_DIAGRAMS);
  Object.keys(TOWER_VIZ).forEach(tid => {
    const tv = TOWER_VIZ[tid];
    window.TOTK_DIAGRAMS['tower_' + tid] = {
      title: '鸟望台破局图解 · ' + tv.badge,
      badge: tv.badge,
      desc: tv.method,
      svg: tv.svg
    };
  });
}

const REGION_MAP = {
  1: ['r1_watch', '堡垒起步闭环'],
  2: ['r2_labella', '火箭盾与扩包'],
  3: ['r3_wind', '风之神殿攀升'],
  4: ['r4_snow', '雪原防寒与迷宫'],
  5: ['r5_autobuild', '蓝图解锁闭环'],
  6: ['r6_hateno', '研究所平板升级'],
  7: ['r7_fire', '火山耐火与阿沅'],
  8: ['r8_ulri', '一始村与修武器'],
  9: ['r9_water', '卓拉清淤与攀瀑'],
  10: ['r10_field', '平原大妖精筹备'],
  11: ['r11_thunder', '沙漠温差与雷殿'],
  12: ['r12_highland', '地下河与依盖队'],
  13: ['r13_popla', '雷鸣岛与魂神殿'],
  14: ['r14_rabella', '挡雨烧荆棘重建'],
  15: ['r15_thyphlo', '德依布朗与驱瘴'],
  16: ['r16_finale', '大师之剑与终战']
};

function patchStepRegions(){
  if(!window.StepGuide || !window.StepGuide.regions) return;
  Object.keys(REGION_MAP).forEach(rid => {
    const reg = window.StepGuide.regions[+rid];
    if(!reg) return;
    const [dKey, dLabel] = REGION_MAP[rid];
    reg.diagramKey = dKey;
    reg.diagramLabel = dLabel;
    (reg.steps || []).forEach(st => {
      if(st.pointId && TOWER_VIZ[st.pointId]){
        st.svg = 'tower_' + st.pointId;
        st.diagram = 'tower_' + st.pointId;
      } else if(!st.shrineId && (st.type === '主线' || st.type === '终章' || st.type === '探索')){
        st.svg = dKey;
        st.diagram = dKey;
      }
    });
  });
}
patchStepRegions();

// =========================================================================
// 4. 鸟望台 & 龙之泪富交互卡片渲染器（供 map-guides.js 调用）
// =========================================================================
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

window.renderTowerViz = function(towerId, container, towerGuide){
  const tv = TOWER_VIZ[towerId];
  if(!tv || !container) return false;
  const steps = (towerGuide && towerGuide.steps) ? towerGuide.steps : [];
  const tip = (towerGuide && towerGuide.tips) ? towerGuide.tips : '';
  const el = document.createElement('div');
  el.className = 'sv-card';
  el.style.margin = '10px 0 12px';
  el.innerHTML = `
    <div class="sv-head">
      <div><span class="sv-badge">${esc(tv.badge)}</span><strong style="margin-left:6px">进塔破局图解</strong></div>
      <button class="sh-btn" type="button" data-tv-zoom="tower_${esc(towerId)}">放大矢量图 ↗</button>
    </div>
    <div class="sv-stage" style="cursor:pointer;margin:8px 0" data-tv-zoom="tower_${esc(towerId)}" title="点击放大查看">${tv.svg}</div>
    <p class="sg-text" style="margin:6px 0 8px"><b>破局核心：</b>${esc(tv.method)}</p>
    <div class="sh-chips" style="margin-bottom:8px">${tv.tools.map(t => `<span class="sv-chip mint">${esc(t)}</span>`).join('')}</div>
    ${steps.length ? `<ol class="guide-steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${tip ? `<p class="sg-text" style="margin-top:6px;color:#f4d98c"><b>提示：</b>${esc(tip)}</p>` : ''}
  `;
  el.querySelectorAll('[data-tv-zoom]').forEach(n => {
    n.onclick = () => window.openDiagramModal && window.openDiagramModal(n.dataset.tvZoom);
  });
  container.insertBefore(el, container.firstChild);
  return true;
};

let TEAR_GLYPHS = null;
function loadTearGlyphs(){
  return TEAR_GLYPHS ? Promise.resolve(TEAR_GLYPHS) : fetch('assets/tear-glyphs.json').then(r => r.json()).then(d => TEAR_GLYPHS = d).catch(() => TEAR_GLYPHS = {});
}

window.renderTearViz = function(tearId, container){
  const info = TEAR_VIZ[tearId];
  if(!info || !container) return false;
  const card = document.createElement('div');
  card.className = 'sv-card';
  card.style.margin = '10px 0 12px';
  card.innerHTML = `
    <div class="sv-head">
      <div><span class="sv-badge">龙之泪 #${info.ord} / 12</span><strong style="margin-left:6px">${esc(info.mem)}</strong></div>
    </div>
    <div style="display:flex;gap:12px;align-items:center;margin:8px 0">
      <div id="tear-glyph-img-${esc(tearId)}" style="width:76px;height:76px;border-radius:10px;background:rgba(10,22,30,.9);border:1px solid rgba(94,242,194,.3);display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden">
        <span style="font-size:26px;color:#5ef2c2">💧</span>
      </div>
      <div style="min-width:0;flex:1">
        <div class="sh-chips" style="margin-bottom:6px">
          <span class="sv-chip gold">🗼 推荐起飞：${esc(info.tower)}</span>
          <span class="sv-chip mint">🎯 ${esc(info.spot)}</span>
        </div>
        <p class="sg-text" style="margin:0">${esc(info.hint)}</p>
      </div>
    </div>
  `;
  container.insertBefore(card, container.firstChild);
  loadTearGlyphs().then(g => {
    const entry = g && g[tearId];
    const holder = document.getElementById('tear-glyph-img-' + tearId);
    if(entry && entry.img && holder){
      holder.innerHTML = `<img src="assets/glyphs/${esc(entry.img)}" alt="地上画" style="width:100%;height:100%;object-fit:contain;padding:4px">`;
    }
  });
  return true;
};

window.TOWER_VIZ = TOWER_VIZ;
window.TEAR_VIZ = TEAR_VIZ;
window.REGION_DIAGRAMS = REGION_DIAGRAMS;
})();
