'use strict';
// 11 篇图鉴专题 + 47 篇主线/专题攻略交互卡片重构（彻底移除旧扫描页，支持筛选、勾选与地图一键打点）
(function(){

const SVG_DEF = `<defs>
  <linearGradient id="atBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0d1e28"/><stop offset="100%" stop-color="#071118"/></linearGradient>
  <marker id="atArr" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L7,4 L0,7 Z" fill="#f4d98c"/></marker>
</defs>`;

function atSvg(title, badge, cols, note){
  const n = cols.length, pad = 14, gap = 10;
  const w = Math.floor((360 - pad*2 - gap*(n-1)) / n);
  let body = `<rect x="14" y="10" width="128" height="20" rx="10" fill="rgba(244,217,140,.14)" stroke="rgba(244,217,140,.45)"/>` +
    `<text x="78" y="24" text-anchor="middle" fill="#f4d98c" font-size="10" font-weight="700">${badge}</text>` +
    `<text x="346" y="24" text-anchor="end" fill="#9bc2b8" font-size="10">${title}</text>`;
  cols.forEach((c, i) => {
    const x = pad + i * (w + gap), y = 38, h = 76;
    const stroke = c.col || (i === n-1 ? '#f4d98c' : '#5ef2c2');
    body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="rgba(14,32,42,.92)" stroke="${stroke}" stroke-width="1.4"/>` +
      `<text x="${x+w/2}" y="${y+24}" text-anchor="middle" fill="${stroke}" font-size="11" font-weight="700">${c.k}</text>` +
      `<text x="${x+w/2}" y="${y+46}" text-anchor="middle" fill="#eef9f5" font-size="12" font-weight="700">${c.v}</text>` +
      `<text x="${x+w/2}" y="${y+64}" text-anchor="middle" fill="#9bc2b8" font-size="9.5">${c.s||''}</text>`;
    if(i < n-1 && c.arrow){
      body += `<line x1="${x+w+1}" y1="${y+38}" x2="${x+w+gap-1}" y2="${y+38}" stroke="#f4d98c" stroke-width="1.6" marker-end="url(#atArr)"/>`;
    }
  });
  body += `<rect x="14" y="124" width="332" height="24" rx="6" fill="rgba(94,242,194,.09)" stroke="rgba(94,242,194,.3)"/>` +
    `<text x="180" y="140" text-anchor="middle" fill="#cfece3" font-size="10.5">${note}</text>`;
  return `<svg viewBox="0 0 360 158" xmlns="http://www.w3.org/2000/svg">${SVG_DEF}<rect width="360" height="158" rx="10" fill="url(#atBg)"/>${body}</svg>`;
}

const ATLAS_META = {
  'guide-atlas-octorok': {
    badge: '火山章鱼翻新机制', title: '满耐久 + 金词条',
    tip: '每只章鱼每次血月仅修 1 次，修完立刻击杀方便血月刷新；务必提前关闭贤者分身！',
    svg: atSvg('武器/弓/盾翻新流程', '火山章鱼修武器', [
      {k:'① 关分身', v:'丢弃武器', s:'放在章鱼面前', arrow:true},
      {k:'② 吸入', v:'吐出翻新', s:'耐久全满+金词条', arrow:true},
      {k:'③ 重置', v:'顺手击杀', s:'等血月再刷新', col:'#f4d98c'}
    ], '英杰武器与独特武器需先余料附着在普通武器上才能修复，再回一始村拆解')
  },
  'guide-atlas-lynel': {
    badge: '白银莱尼尔讨伐', title: '+55 刃角 / +51 碎角',
    tip: '骑背输出完全不消耗武器耐久！搭配「最后 1 点耐久近卫双手剑」可一轮秒杀。',
    svg: atSvg('最高面板融合素材', '白银人马循环', [
      {k:'① 破防', v:'箭射下巴', s:'烟雾菇/闪避林克时', arrow:true},
      {k:'② 上背', v:'骑背连斩', s:'零耐久消耗输出', arrow:true},
      {k:'③ 收益', v:'+55 刃角', s:'5连兽神弓+碎角', col:'#f4d98c'}
    ], '下蹲或空中林克时间精准爆头最稳，水上竞技场一次可刷 5 只')
  },
  'guide-atlas-dragons': {
    badge: '四龙巡航与素材', title: '每 10 分钟采 1 次',
    tip: '站龙背可安全挂机，每现实时间 10 分钟龙角重新发光即可采集角/鳞/牙/爪，顺手拾龙岩石。',
    svg: atSvg('火 / 冰 / 雷 / 白龙', '四龙采集机制', [
      {k:'白龙', v:'命中回血', s:'全图高空不进地底', col:'#7ee8ff'},
      {k:'火 / 冰', v:'元素附魔', s:'融冰点火 / 3倍冻伤', col:'#5ef2c2'},
      {k:'雷龙', v:'范围麻痹', s:'缴械神效+采矿', col:'#f4d98c'}
    ], '净化克洛格森林德库树后，白龙巡航高度大幅下降，任意鸟望台均可飞落')
  },
  'guide-atlas-weapons': {
    badge: '地底洁净武器库', title: '无腐蚀高攻基底',
    tip: '核心机制：必须先在地表把对应的「腐锈武器」彻底打碎一次，地底黑影士兵才会刷新洁净版。',
    svg: atSvg('地底黑影士兵刷新', '洁净神兵指南', [
      {k:'① 解锁', v:'打碎腐锈', s:'地表先用坏一次', arrow:true},
      {k:'② 刷新', v:'地底石冢', s:'对应区域黑影士兵', arrow:true},
      {k:'③ 神器', v:'近卫/格鲁德', s:'骑背翻倍 / 余料×2', col:'#f4d98c'}
    ], '接近黑影士兵前先存档，可 SL 刷出目标洁净武器；拿走旧武器才会血月刷新')
  },
  'guide-atlas-sets': {
    badge: '经典强力套装', title: '鬼神 / 蛮族 / 潜行 / 滑翔',
    tip: '前期最实用三套：滑翔套（2星摔落免疫）、鬼神/蛮族套（3级增攻）、希卡潜行套（夜间加速+捉虫）。',
    svg: atSvg('套装定位速览', '核心防具图鉴', [
      {k:'增攻', v:'鬼神 / 蛮族', s:'最高 +50% 伤害', col:'#ff8fa3'},
      {k:'跑图', v:'滑翔 / 潜行', s:'免摔落 / 夜行加速', col:'#5ef2c2'},
      {k:'功能', v:'蛙套 / 护雷', s:'防雨滑 / 免疫雷击', col:'#f4d98c'}
    ], '点击下方任意装备坐标可直接跳到地图对应洞窟/遗迹位置并勾选记录')
  },
  'guide-atlas-relics': {
    badge: '海拉鲁城堡三神器', title: '开局零战损白嫖',
    tip: '海利亚之盾（防 90 / 耐久 800）、新式英杰服与黄昏之弓均可在开局获得滑翔帆后直接飞去白嫖。',
    svg: atSvg('开局最强三件套', '城堡神器速取', [
      {k:'船坞', v:'海利亚之盾', s:'防90 · 耐久800', col:'#7ee8ff'},
      {k:'王座前', v:'新式英杰服', s:'满级防32 · 剑气', col:'#5ef2c2'},
      {k:'主塔尖', v:'黄昏之弓', s:'攻30 · 超远直射', col:'#f4d98c'}
    ], '海利亚之盾需在船坞点燃大火盆出现宝箱；新英杰服需点燃王座前两座火盆')
  },
  'guide-atlas-coliseums': {
    badge: '地底竞技场连战', title: '怀旧面罩与魔吉拉',
    tip: '地底竞技场每场需连打多波怪物，水上竞技场 5 连人马通关可拿最强探索面具「魔吉拉的面具」。',
    svg: atSvg('地底高难试炼', '竞技场图鉴', [
      {k:'水上', v:'5连人马', s:'魔吉拉的面具', col:'#ff8fa3'},
      {k:'密林/沙漠', v:'波克/莫力', s:'克洛格/希克面罩', col:'#5ef2c2'},
      {k:'灼热/孤岛', v:'蜥蜴/霍拉', s:'米多娜/赞特头盔', col:'#f4d98c'}
    ], '开打前可在场地外围放传送标记器，搭配混乱花或自动炮塔大幅降低难度')
  },
  'guide-atlas-plants': {
    badge: '高价值料理素材', title: '解瘴 / 黄心 / 3级攻',
    tip: '日常必备三宝：向阳草（恢复瘴气上限）、大生命萝卜/松露（1个即满血+黄心）、大剑香蕉（4根出3级攻）。',
    svg: atSvg('高频实用采集点', '实用植物图鉴', [
      {k:'解瘴', v:'向阳草', s:'空岛群高频刷新', col:'#f4d98c'},
      {k:'满血', v:'生命萝卜', s:'哈特诺菜园稳产', col:'#ff8fa3'},
      {k:'增攻', v:'大剑香蕉', s:'费罗尼雨林成片', col:'#5ef2c2'}
    ], '血月或离线一段时间后植物刷新；用图鉴感应器锁定后采集效率翻倍')
  },
  'guide-atlas-camps': {
    badge: '怪物军团讨伐队', title: '6 大前线攻坚战',
    tip: '与各地海拉鲁讨伐队队长对话共同推进怪物要塞，获胜后可领卢比奖励并解锁「带和平去海拉鲁」成就。',
    svg: atSvg('调查团联合出击', '怪物据点讨伐', [
      {k:'① 集结', v:'找队长对话', s:'触发协同冲锋', arrow:true},
      {k:'② 控场', v:'混乱花/烟雾', s:'瓦解头目阵型', arrow:true},
      {k:'③ 捷报', v:'清空据点', s:'领卢比+推进任务', col:'#f4d98c'}
    ], '先点杀高台弓箭手再丢混乱花让银色头目内讧，NPC 队友更不易倒地')
  },
  'guide-atlas-taluses': {
    badge: '步哨岩石巨人', title: '通天术一键登顶',
    tip: '对付移动堡垒型步哨巨人最稳打法：冲到它脚下直接发动「通天术」穿到头顶木台，立刻清弓手敲矿石！',
    svg: atSvg('移动堡垒破防', '步哨巨人图鉴', [
      {k:'① 切入', v:'钻到脚下', s:'避开正面石拳', arrow:true},
      {k:'② 登顶', v:'通天术穿顶', s:'直达背上木台', arrow:true},
      {k:'③ 输出', v:'钝器敲矿', s:'掉钻石+高攻碎石', col:'#f4d98c'}
    ], '敲落的高阶岩石巨人之心可直接余料建造在双手剑上当采矿神器')
  },
  'guide-atlas-yiga': {
    badge: '依盖队支部与基地', title: '三件套 + 土遁术',
    tip: '集齐面罩、紧身服、紧身裤三件套即可伪装进入格鲁德高地依盖队总基地，通过试炼拿土遁术与护雷头盔。',
    svg: atSvg('潜入总基地路线', '依盖队据点图鉴', [
      {k:'① 凑齐', v:'三处支部', s:'面罩/紧身服/裤', arrow:true},
      {k:'② 伪装', v:'进总基地', s:'高地大裂谷大门', arrow:true},
      {k:'③ 试炼', v:'土遁+护雷', s:'顺买大剑香蕉', col:'#f4d98c'}
    ], '基地内还能以低价批量购买大剑香蕉，顺手把地底依盖设计图据点一并清空')
  }
};

const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COORD_RE = /(-?\d{3,4})、(-?\d{1,4})(?:、(-?\d{1,4}))?/g;

function extractCoords(text){
  const out = [];
  let m;
  const re = new RegExp(COORD_RE.source, 'g');
  while((m = re.exec(text))) out.push({ x: +m[1], y: +m[2], z: m[3] != null ? +m[3] : null });
  return out;
}

function parseEntry(step, idx){
  const t = String(step.t || '').trim();
  const coords = extractCoords(t);
  let title = step.h || '';
  let body = t;
  if(!title){
    const m = t.match(/^([^。：:（(]{2,22})[。：:]/);
    if(m){
      title = m[1].trim();
      body = t.slice(m[0].length).trim() || t;
    } else {
      title = '要点 ' + (idx + 1);
    }
  }
  return { idx, title, body, raw: t, coords, group: step.h || '' };
}

window.hasAtlasViz = function(id){
  return !!ATLAS_META[id];
};

window.renderAtlasViz = function(id, box, entryData){
  const meta = ATLAS_META[id];
  if(!meta || !box || !entryData) return false;

  const rawSteps = entryData.steps || [];
  let intro = '';
  const items = [];
  rawSteps.forEach((s, i) => {
    const c = extractCoords(s.t || '');
    if(i === 0 && !c.length && !s.h){
      intro = s.t;
    } else {
      items.push(parseEntry(s, items.length));
    }
  });

  const storeKey = 'totk-sg-done';
  let allDone = {};
  try { allDone = JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch {}
  const doneSet = new Set(allDone[id] || []);
  const saveDone = () => {
    allDone[id] = [...doneSet];
    try { localStorage.setItem(storeKey, JSON.stringify(allDone)); } catch {}
  };

  const coordItems = items.filter(it => it.coords.length > 0);

  box.innerHTML = `
    <div class="sv-card" style="margin:10px 0 12px">
      <div class="sv-head">
        <div><span class="sv-badge">${esc(meta.badge)}</span><strong style="margin-left:6px">${esc(meta.title)}</strong></div>
        <span style="font-size:12px;color:#9bc2b8" id="at-progress-${esc(id)}">${doneSet.size} / ${items.length}</span>
      </div>
      <div class="sv-stage" style="margin:8px 0">${meta.svg}</div>
      ${intro ? `<p class="sg-text" style="margin:6px 0">${esc(intro)}</p>` : ''}
      <p class="sg-text" style="margin:4px 0 8px;color:#f4d98c"><b>核心要领：</b>${esc(meta.tip)}</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px">
        <input type="search" id="at-filter-${esc(id)}" placeholder="按名称/地区/掉落筛选…" style="flex:1;min-width:140px;padding:6px 10px;border-radius:8px;border:1px solid rgba(126,232,255,.22);background:rgba(7,16,22,.85);color:#eef9f5;font-size:12.5px">
        <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#b8d7ce;cursor:pointer"><input type="checkbox" id="at-open-${esc(id)}"> 只看未完成</label>
        ${coordItems.length ? `<button class="sh-btn is-primary" type="button" id="at-pin-all-${esc(id)}">📍 标出全部 (${coordItems.length})</button><button class="sh-btn" type="button" id="at-pin-clr-${esc(id)}">清除标记</button>` : ''}
      </div>
    </div>
    <div id="at-cards-${esc(id)}" style="display:flex;flex-direction:column;gap:8px"></div>
  `;

  const filterInput = document.getElementById('at-filter-' + id);
  const openOnly = document.getElementById('at-open-' + id);
  const cardsEl = document.getElementById('at-cards-' + id);
  const progEl = document.getElementById('at-progress-' + id);

  function renderCards(){
    const q = (filterInput.value || '').trim().toLowerCase();
    const onlyOpen = openOnly.checked;
    const filtered = items.filter(it => {
      if(onlyOpen && doneSet.has(it.idx)) return false;
      if(q && !(it.title + ' ' + it.raw).toLowerCase().includes(q)) return false;
      return true;
    });
    if(progEl) progEl.textContent = `${doneSet.size} / ${items.length}`;
    if(!filtered.length){
      cardsEl.innerHTML = `<p class="empty" style="text-align:center;padding:12px 0">没有匹配的条目。</p>`;
      return;
    }
    cardsEl.innerHTML = filtered.map(it => {
      const checked = doneSet.has(it.idx);
      const bodyHtml = esc(it.body).replace(COORD_RE, (s, x, y, z) =>
        `<a href="#" class="sg-loc" data-x="${x}" data-y="${y}" data-z="${z==null?'':z}">📍${s}</a>`
      );
      const firstC = it.coords[0];
      return `<div class="sv-card" style="padding:10px 12px;opacity:${checked ? '.62' : '1'};border-color:${checked ? 'rgba(94,242,194,.45)' : 'rgba(126,232,255,.16)'}">
        <div style="display:flex;align-items:flex-start;gap:8px">
          <input type="checkbox" data-at-chk="${it.idx}" ${checked ? 'checked' : ''} style="margin-top:3px;accent-color:#5ef2c2;cursor:pointer" aria-label="标记已完成">
          <div style="flex:1;min-width:0">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <strong style="font-size:13.5px;color:${checked ? '#6ee7b7' : '#eef9f5'};${checked ? 'text-decoration:line-through' : ''}">${esc(it.title)}</strong>
              ${firstC ? `<button class="sh-btn gold" type="button" data-at-go="${it.idx}" style="padding:2px 8px;font-size:11.5px">📍 地图定位</button>` : ''}
            </div>
            <p class="sg-text" style="margin:5px 0 0;font-size:12.5px;line-height:1.55">${bodyHtml}</p>
          </div>
        </div>
      </div>`;
    }).join('');

    cardsEl.querySelectorAll('[data-at-chk]').forEach(cb => {
      cb.onchange = () => {
        const idx = +cb.dataset.atChk;
        if(cb.checked) doneSet.add(idx); else doneSet.delete(idx);
        saveDone();
        renderCards();
      };
    });
    cardsEl.querySelectorAll('[data-at-go]').forEach(btn => {
      btn.onclick = () => {
        const it = items[+btn.dataset.atGo];
        if(it && it.coords.length && typeof sgLocate === 'function'){
          sgLocate(it.coords.slice(0, 1));
        }
      };
    });
    cardsEl.querySelectorAll('.sg-loc').forEach(a => {
      a.onclick = ev => {
        ev.preventDefault();
        if(typeof sgLocate === 'function'){
          sgLocate([{ x: +a.dataset.x, y: +a.dataset.y, z: a.dataset.z === '' ? null : +a.dataset.z }]);
        }
      };
    });
  }

  filterInput.oninput = renderCards;
  openOnly.onchange = renderCards;

  const pinAllBtn = document.getElementById('at-pin-all-' + id);
  if(pinAllBtn){
    pinAllBtn.onclick = () => {
      if(typeof sgLocate === 'function') sgLocate(coordItems.map(it => it.coords[0]), true);
    };
  }
  const pinClrBtn = document.getElementById('at-pin-clr-' + id);
  if(pinClrBtn){
    pinClrBtn.onclick = () => {
      if(typeof sgPinLayer === 'function') sgPinLayer().clearLayers();
      if(typeof toast === 'function') toast('已清除地图上的标记');
    };
  }

  renderCards();
  return true;
};

// 增强 guides.json（47 篇主线/支线/专题攻略）的交互勾选与坐标定位
window.enhanceGuideBlock = function(p, container){
  if(!p || !container) return;
  const gb = container.querySelector('.guide-block');
  if(!gb) return;
  const key = 'totk-guide-chk-' + p.id;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch {}
  const items = gb.querySelectorAll('.guide-steps li');
  if(!items.length) return;
  items.forEach((li, i) => {
    const raw = li.textContent || '';
    const html = esc(raw).replace(COORD_RE, (s, x, y, z) =>
      `<a href="#" class="sg-loc" data-x="${x}" data-y="${y}" data-z="${z==null?'':z}">📍${s}</a>`
    );
    const done = !!saved[i];
    li.style.listStyle = 'none';
    li.style.marginLeft = '-16px';
    li.style.padding = '5px 8px';
    li.style.borderRadius = '8px';
    li.style.background = done ? 'rgba(94,242,194,.08)' : 'rgba(255,255,255,.03)';
    li.style.marginBottom = '5px';
    li.innerHTML = `<label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer"><input type="checkbox" data-gb-i="${i}" ${done ? 'checked' : ''} style="margin-top:3px;accent-color:#5ef2c2"><span style="flex:1;${done ? 'opacity:.65;text-decoration:line-through' : ''}">${html}</span></label>`;
  });
  gb.querySelectorAll('[data-gb-i]').forEach(cb => {
    cb.onchange = () => {
      const idx = cb.dataset.gbI;
      if(cb.checked) saved[idx] = 1; else delete saved[idx];
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch {}
      const sp = cb.nextElementSibling;
      const li = cb.closest('li');
      if(sp){ sp.style.opacity = cb.checked ? '.65' : '1'; sp.style.textDecoration = cb.checked ? 'line-through' : 'none'; }
      if(li){ li.style.background = cb.checked ? 'rgba(94,242,194,.08)' : 'rgba(255,255,255,.03)'; }
    };
  });
  gb.querySelectorAll('.sg-loc').forEach(a => {
    a.onclick = ev => {
      ev.preventDefault();
      if(typeof sgLocate === 'function'){
        sgLocate([{ x: +a.dataset.x, y: +a.dataset.y, z: a.dataset.z === '' ? null : +a.dataset.z }]);
      }
    };
  });
};

window.ATLAS_META = ATLAS_META;
})();
