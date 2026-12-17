'use strict';
(()=>{
 const node=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let current={},busy=false,timer,sequence=0;const opened=new Set();
 const GROUPS=[['生命与体力',['无限生命','无限精力','无限体力','马匹无限冲刺精力','马匹无限冲刺']],['环境与状态',['潜行模式','耐高温与耐寒','耐高温','耐寒','免疫瘴气','伙伴技能无冷却']],['战斗',['武器快速蓄力','弓快速蓄力','快速射箭','伤害 2 倍','伤害2倍','伤害 4 倍','伤害4倍','无限箭矢']],['装备与物品',['装备无限耐久','物品数量 999','物品数量999','免费购物']],['左纳乌',['无限电池','无限左纳乌装置','左纳乌装置无限持续','佐纳乌装置无限持续']],['料理',['无限料理','料理效果无限时间']],['移动',['月球跳','提高跳跃高度','俯冲加速']]];
 const groupOf=name=>{const n=String(name||'').replace(/^\d+[a-z]?[\s.、:：-]*/i,'').trim();if(isMult(n))return '战斗';for(const [g,l] of GROUPS)if(l.some(k=>n===k||n.startsWith(k)))return g;return '其他'};
 const isMult=n=>/^(\d+[a-z]?[\s.、:：-]*)?伤害\s*(?:倍率\s*)?[24]\s*倍/.test(String(n||''));
 const available=()=>current.status==='live';
 const fixCheat=c=>{const n=String(c.name||'').replace(/^\d+[a-z]?[\s.、:：-]*/i,'').trim();const o={...c};if(o.note)o.note=String(o.note).replace(/[，,、；;]?\s*效果待验证/g,'').replace(/（模拟）/g,'').trim();if(n.startsWith('武器快速蓄力'))o.problem=o.problem||'暂不可用';if(n.startsWith('物品数量'))o.note='部分可用，其他物品暂不可用';return o};
 const multBlock=c=>{if(c.on||!isMult(c.name))return '';const o=(current.cheats||[]).find(x=>x.on&&x.index!==c.index&&isMult(x.name)&&x.mode!=='startup');return o?'请先关闭「'+o.name+'」':''};
 function card(c){const blk=multBlock(c),sub=c.problem||blk||c.note||'';if(c.mode==='startup')return `<div class="cheat-card startup"><b>${esc(c.name)}</b><small>已启用 · 启动游戏时生效</small></div>`;const off=busy||!available()||!!c.problem||!!blk;return `<button class="cheat-card${c.on?' on':''}${c.problem||blk?' blocked':''}" data-cheat-action="${c.index}" role="switch" aria-checked="${!!c.on}" ${off?'disabled':''}><i class="cheat-dot"></i><b>${esc(c.name)}</b>${sub?`<small>${esc(sub)}</small>`:''}</button>`}
 function render(){if(!node('cheat-actions'))return;const list=current.cheats||[];node('cheat-count-current').textContent=String(list.filter(c=>!c.problem).length);node('cheat-count-enabled').textContent=String(list.filter(c=>c.on).length);node('cheat-connection').textContent=available()?'游戏已连接':current.status==='no_player'?'等待读取存档':'等待游戏连接';node('cheat-status').textContent=busy?'正在等待游戏确认…':available()?'开关与游戏同步。你开启过的会被记住，下次读档后自动恢复。':'从助手启动游戏并读取存档后，可以操作当前已支持的功能。';
  const q=node('cheat-search').value.trim().toLowerCase(),shown=list.filter(c=>!q||String(c.name||'').toLowerCase().includes(q));
  if(!shown.length){node('cheat-actions').innerHTML='<p class="cheat-empty">'+(q?'没有匹配的功能。':'连接游戏后，这里会显示真实可用的开关。')+'</p>';return}
  const by=new Map([...GROUPS.map(g=>[g[0],[]]),['其他',[]]]);for(const c of shown)by.get(groupOf(c.name)).push(c);
  node('cheat-actions').innerHTML=[...by].filter(([,l])=>l.length).map(([g,l])=>`<details class="cheat-section" data-group="${esc(g)}" ${q||opened.has(g)||l.some(c=>c.on)?'open':''}><summary><span>${esc(g)}</span><small>${l.filter(c=>c.on).length}/${l.length}</small></summary><div class="cheat-grid">${l.map(card).join('')}</div></details>`).join('');
  for(const d of node('cheat-actions').querySelectorAll('details'))d.ontoggle=()=>{d.open?opened.add(d.dataset.group):opened.delete(d.dataset.group)};
  for(const b of node('cheat-actions').querySelectorAll('[data-cheat-action]'))b.onclick=()=>apply(Number(b.dataset.cheatAction));
 }
 async function loadState(){const r=await fetch('/api/state?view=console',{cache:'no-store',signal:AbortSignal.timeout(3500)});if(!r.ok)throw Error('暂时无法读取游戏状态');current=await r.json();current.cheats=(current.cheats||[]).map(fixCheat);render()}
 async function refresh(){clearTimeout(timer);if(activePage!=='cheats'||document.hidden||window.companionSuspended)return;try{await loadState()}catch(error){node('cheat-status').textContent=error.message}finally{if(activePage==='cheats'&&!document.hidden&&!window.companionSuspended)timer=setTimeout(refresh,2000)}}
 async function apply(index){if(busy)return;busy=true;clearTimeout(timer);render();try{
   await loadState();if(!available())throw Error('游戏尚未连接或未读取存档');
   const item=current.cheats?.find(c=>c.index===index);if(!item||item.problem||item.mode==='startup')throw Error(item?.problem||'这个功能当前不可用');
   const token=++sequence;await post('/api/cheat',{index:item.index,on:!item.on});if(token!==sequence)return;
   await loadState();const now=Boolean(current.cheats?.find(c=>c.index===item.index)?.on);
   toast(now===!item.on?'游戏已确认并读回最新状态。':'游戏已确认请求；状态尚未读回，请看实际游戏状态。');
  }catch(error){toast(error.name==='TimeoutError'?'请求超时，尚未确认；请查看游戏状态后再操作。':error.message)}finally{busy=false;render();refresh()}}
 node('cheat-search').addEventListener('input',render);
 window.addEventListener('companion-page',refresh);document.addEventListener('visibilitychange',refresh);render();refresh();
})();
