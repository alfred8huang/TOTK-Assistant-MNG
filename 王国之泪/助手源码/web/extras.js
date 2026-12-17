/* 附加功能：龙的轨迹、导航引导线+足迹、收集模式、材料刷点。依赖 app.js 的全局：map state L types name isDone setLayer openPoint journalSave toast drawPoints */
(function(){
'use strict';
const css=`#x-tools{position:absolute;left:13px;top:84px;z-index:550;display:flex;flex-direction:column;gap:8px}
#x-tools button{background:#071521e6;border:1px solid #243641;border-radius:10px;padding:8px 11px;font-size:12px;font-weight:600;text-align:left;color:#eff5f6}
#x-tools button.on{background:#12382c;border-color:#98ffc3;color:#98ffc3}
#x-panel{position:absolute;left:13px;top:420px;z-index:560;width:300px;max-height:calc(100% - 500px);overflow:auto;background:#08151ff5;border:1px solid #243641;border-radius:12px;padding:12px;font-size:12px}
#x-panel h3{margin:0 0 8px;font-size:13px}#x-panel .row{display:flex;align-items:center;gap:8px;padding:5px 4px;border-radius:7px;cursor:pointer}
#x-panel .row:hover{background:#16303d}#x-panel .row.on{background:#12382c}#x-panel .row img{width:24px;height:24px}
#x-panel .chip{display:inline-block;width:12px;height:12px;border-radius:50%}
#x-panel input{width:100%;background:#30465e;border:0;border-radius:8px;padding:7px 9px;color:#fff;margin-bottom:8px}
#x-panel .tabs{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px}#x-panel .tabs button{background:#16303d;border-radius:8px;padding:4px 8px;font-size:11px}
#x-panel .tabs button.on{background:#12382c;color:#98ffc3}#x-panel small{color:#9eacb9}
#x-nav{position:absolute;left:50%;top:62px;transform:translateX(-50%);z-index:560;background:#07131df2;border:1px solid #f2cf5b;border-radius:14px;padding:8px 12px;display:flex;gap:10px;align-items:center;font-size:12px;max-width:92vw;flex-wrap:wrap}
#x-nav b{color:#f2cf5b}#x-nav button{background:#16303d;border-radius:8px;padding:5px 9px;font-size:12px}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const mapEl=document.getElementById('map').parentElement;
const tools=document.createElement('div');tools.id='x-tools';
tools.innerHTML='<button data-x="dragon">龙的轨迹</button><button data-x="mat">材料刷点</button><button data-x="collect">收集模式</button><button data-x="trail" class="on">足迹</button><button data-x="multi">多层同显</button><button data-x="explore">探索度</button><button data-x="settings">显示设置</button>';
mapEl.appendChild(tools);
const panel=document.createElement('div');panel.id='x-panel';panel.hidden=true;mapEl.appendChild(panel);
const navbar=document.createElement('div');navbar.id='x-nav';navbar.hidden=true;mapEl.appendChild(navbar);
const btn=k=>tools.querySelector(`[data-x="${k}"]`);
let panelKind=null;
function showPanel(kind,render){if(panelKind===kind){panel.hidden=true;panelKind=null;return false}panelKind=kind;panel.hidden=false;render();return true}
const LN=layerOfY;
const fmt=m=>m>=1000?(m/1000).toFixed(1)+' 公里':Math.round(m)+' 米';
const DIRS=['东','东北','北','西北','西','西南','南','东南'];
const dirOf=(dlat,dlng)=>DIRS[Math.round(((Math.atan2(dlat,dlng)*180/Math.PI)+360)%360/45)%8];
const live=()=>state.status==='live'&&state.position&&state.position.x!=null;
const pl=()=>{const s=state.position;return{lat:-s.z,lng:s.x,y:s.y,layer:LN(s.y)}};

/* ---------- 龙的轨迹 ---------- */
let DR=null,dragonOn=false;const dragLayer=L.layerGroup().addTo(map);
function drawDragons(){dragLayer.clearLayers();if(!dragonOn||!DR)return;
 for(const d of DR)for(const p of d.parts){if(p.layer!==state.layer)continue;
  const l=L.polyline(p.pts,{color:'#05100f',weight:6,opacity:.6,interactive:false}).addTo(dragLayer);
  L.polyline(p.pts,{color:d.color,weight:3.5,opacity:.95,dashArray:p.layer==='depths'?'8 6':null}).bindTooltip(`${d.zh}（${d.en}）· 全长约 ${d.lenKm} 公里`,{sticky:true}).addTo(dragLayer)}}
btn('dragon').onclick=async()=>{dragonOn=!dragonOn;btn('dragon').classList.toggle('on',dragonOn);
 if(dragonOn&&!DR){try{DR=await fetch('assets/dragons.json').then(r=>r.json())}catch(e){toast('龙轨迹数据加载失败');dragonOn=false;btn('dragon').classList.remove('on');return}}
 drawDragons();
 if(dragonOn)toast('龙的轨迹：白龙在天空层；奥尔/聂尔/费罗在地表层（虚线为地底段，切到地底层查看）')};

/* ---------- 足迹 ---------- */
const trail={surface:[],depths:[],sky:[]};let trailOn=true,trailLine=null,trailKey='';
const trailLayer=L.layerGroup().addTo(map);
function drawTrail(){const t=trail[state.layer];const key=state.layer+t.length+trailOn;if(key===trailKey)return;trailKey=key;trailLayer.clearLayers();if(!trailOn||t.length<2)return;L.polyline(t,{color:'#6fe3ff',weight:3,opacity:.7,interactive:false}).addTo(trailLayer)}
btn('trail').onclick=()=>{trailOn=!trailOn;btn('trail').classList.toggle('on',trailOn);trailKey='';drawTrail()};
function recordTrail(){if(!live())return;const p=pl(),t=trail[p.layer],l=t[t.length-1];if(!l||Math.hypot(l[0]-p.lat,l[1]-p.lng)>6){t.push([p.lat,p.lng]);if(t.length>4000)t.shift()}}

/* ---------- 导航 ---------- */
let nav=null,navLine=null;const navLayer=L.layerGroup().addTo(map);
function setNav(p,fromCollect){nav={p,id:p.id,name:name(p),lat:p.lat,lng:p.lng,layer:p.layer,elv:p.elv,collect:!!fromCollect};if(!fromCollect&&collect.on)stopCollect(true);if(p.layer!==state.layer)setLayer(p.layer);updateNav()}
function clearNav(){nav=null;navLayer.clearLayers();navLine=null;updateNav()}
function updateNav(){
 if(!nav&&!collect.on){navbar.hidden=true;navLayer.clearLayers();return}
 navbar.hidden=false;let h='';
 if(collect.on)h+=`<span>收集：<b>${types[collect.type]?.[0]||collect.type}</b> ${collect.done}/${collect.total}</span>`;
 if(nav){let info='';if(live()){const p=pl();if(p.layer===nav.layer){const dl=nav.lat-p.lat,dg=nav.lng-p.lng,d2=Math.hypot(dl,dg),dy=nav.elv!=null?nav.elv-p.y:null,d3=dy!=null?Math.hypot(d2,dy):d2;
   info=` · ${fmt(d3)}（水平 ${fmt(d2)}${dy!=null?`，高差 ${dy>=0?'+':''}${Math.round(dy)} 米`:''}）· 朝${dirOf(dl,dg)}`;
   navLayer.clearLayers();if(nav.layer===state.layer){L.polyline([[p.lat,p.lng],[nav.lat,nav.lng]],{color:'#05100f',weight:6,opacity:.6,interactive:false}).addTo(navLayer);L.polyline([[p.lat,p.lng],[nav.lat,nav.lng]],{color:'#f2cf5b',weight:3,dashArray:'10 8',interactive:false}).addTo(navLayer)}
   if(d2<18&&!nav.arrived){nav.arrived=true;toast('已到达：'+nav.name+(collect.on?'，完成后点「完成并下一个」':''))}}
  else info=` · 目标在${{surface:'地表',depths:'地底',sky:'天空'}[nav.layer]}层，你在${{surface:'地表',depths:'地底',sky:'天空'}[p.layer]}层`}
  else info=' · 等待游戏位置';
  h+=`<span>🧭 <b>${escape(nav.name)}</b>${info}</span>`;
  h+='<button id="xn-center">定位目标</button>';if(collect.on)h+='<button id="xn-done">完成并下一个</button><button id="xn-skip">跳过</button>';
  h+='<button id="xn-end">结束导航</button>'}
 if(collect.on)h+='<button id="xn-stop">退出收集</button>';
 h+='<button id="xn-trail">清除足迹</button>';
 navbar.innerHTML=h;
 const g=id=>navbar.querySelector('#'+id);
 if(g('xn-center'))g('xn-center').onclick=()=>{if(nav.layer!==state.layer)setLayer(nav.layer);map.setView([nav.lat,nav.lng],Math.max(4,map.getZoom()))};
 if(g('xn-end'))g('xn-end').onclick=()=>{if(collect.on)stopCollect();else clearNav()};
 if(g('xn-stop'))g('xn-stop').onclick=()=>stopCollect();
 if(g('xn-done'))g('xn-done').onclick=async()=>{try{await journalSave(nav.id,{completed:true});toast('已标记完成')}catch(e){toast(e.message)}collectNext()};
 if(g('xn-skip'))g('xn-skip').onclick=()=>{collect.skipped.add(nav.id);collectNext()};
 g('xn-trail').onclick=()=>{trail.surface.length=trail.depths.length=trail.sky.length=0;trailKey='';drawTrail()};
}
/* 详情卡里加「导航到这里」 */
const _op=openPoint;openPoint=function(p){_op.apply(this,arguments);try{const a=document.querySelector('#panel-body .detail-actions');if(a&&!a.querySelector('#x-go')){const b=document.createElement('button');b.className='soft';b.id='x-go';b.textContent='导航到这里';b.onclick=()=>{setNav(p);toast('已设为导航目标')};a.appendChild(b)}}catch(e){}};

/* ---------- 收集模式 ---------- */
const collect={on:false,type:null,skipped:new Set(),done:0,total:0,opened:null};
function candidates(){return state.points.filter(p=>p.type===collect.type)}
function collectNext(){
 const all=candidates();collect.total=all.length;collect.done=all.filter(isDone).length;
 const todo=all.filter(p=>!isDone(p)&&!collect.skipped.has(p.id));
 if(!todo.length){toast('这一类已经全部完成');stopCollect(true);return}
 let ref;if(live()){ref=pl()}else{const c=map.getCenter();ref={lat:c.lat,lng:c.lng,layer:state.layer}}
 const same=todo.filter(p=>p.layer===ref.layer),pool=same.length?same:todo;
 let best=null,bd=1e18;for(const p of pool){const d=Math.hypot(p.lat-ref.lat,p.lng-ref.lng);if(d<bd){bd=d;best=p}}
 setNav(best,true);if(state.follow===false&&live())map.setView([best.lat,best.lng],Math.max(map.getZoom(),3));
}
function startCollect(type){collect.on=true;collect.type=type;collect.skipped=new Set();collect.opened=null;state.filters.add(type);try{localStorage.setItem('totk-filters-16',JSON.stringify([...state.filters]))}catch(e){}drawPoints(true);panel.hidden=true;panelKind=null;btn('collect').classList.add('on');collectNext()}
function stopCollect(quiet){collect.on=false;btn('collect').classList.remove('on');clearNav();if(!quiet)toast('已退出收集模式')}
/* 走到 100 米内自动弹出详情卡；目标被标记完成后自动换下一个 */
function collectTick(){if(!collect.on||!nav)return;const c=candidates();collect.total=c.length;collect.done=c.filter(isDone).length;
 const cur=state.points.find(p=>p.id===nav.id);if(cur&&isDone(cur)){collectNext();return}
 if(live()){const p=pl();if(p.layer===nav.layer&&Math.hypot(nav.lat-p.lat,nav.lng-p.lng)<100&&collect.opened!==nav.id){collect.opened=nav.id;openPoint(cur||nav.p)}}}
btn('collect').onclick=()=>{if(collect.on){stopCollect();return}
 showPanel('collect',()=>{const cnt={};for(const p of state.points){if(!types[p.type]||['guide','place'].includes(p.type)||String(p.id).startsWith('pin-'))continue;(cnt[p.type]=cnt[p.type]||{n:0,d:0}).n++;if(isDone(p))cnt[p.type].d++}
  panel.innerHTML='<h3>收集模式</h3><small>选一类：自动指向离你最近的未完成点；走到 100 米内弹出详情卡；到达后可「完成并下一个」。没有游戏位置时，以地图中心为参照。</small><div style="margin-top:8px"></div>'+Object.entries(cnt).sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>`<div class="row" data-t="${k}"><img src="assets/icons/${types[k][2]}.png"><span style="flex:1">${types[k][0]}</span><small>${v.d}/${v.n}</small></div>`).join('');
  panel.querySelectorAll('[data-t]').forEach(r=>r.onclick=()=>startCollect(r.dataset.t))})};

/* ---------- 材料刷点 ---------- */
let MT=null,matSel=new Set(),matCat='全部',matQ='';const matLayer=L.layerGroup().addTo(map);const matRend=L.canvas({padding:.3});
const LK={surface:'s',depths:'d',sky:'k'};
const PAL=['#ff6b6b','#ffd166','#6fe3ff','#b388ff','#98ffc3','#ff9f68','#f78fb3','#a0e426'];
function drawMats(){matLayer.clearLayers();if(!MT)return;let i=0;
 for(const id of matSel){const m=MT.mats.find(x=>x.id===id),col=PAL[i++%PAL.length];
  for(const q of MT.pts[id]||[]){if(q[3]!==LK[state.layer])continue;
   L.circleMarker([q[0],q[1]],{renderer:matRend,radius:4,color:'#05100f',weight:1,fillColor:col,fillOpacity:.9}).bindTooltip(`${m.cn} · 高度 ${q[2]} 米`).addTo(matLayer)}}}
function renderMat(){const cats=['全部',...new Set(MT.mats.map(m=>m.cat))];
 const list=MT.mats.filter(m=>(matCat==='全部'||m.cat===matCat)&&(!matQ||m.cn.includes(matQ)));
 panel.innerHTML=`<h3>材料刷点</h3><input id="xm-q" placeholder="搜索材料…" value="${escape(matQ)}"><div class="tabs">${cats.map(c=>`<button data-c="${c}" class="${c===matCat?'on':''}">${c}</button>`).join('')}</div><small>点选材料显示在当前层的位置（可多选，不同颜色）。来源：ROM 摆放数据，每个点是一处刷新位置。</small><div id="xm-list" style="margin-top:6px">`+list.map(m=>`<div class="row ${matSel.has(m.id)?'on':''}" data-m="${m.id}"><img src="assets/materials/${m.entry}.png" onerror="this.style.visibility='hidden'"><span style="flex:1">${escape(m.cn)}</span><small>${m.n}</small></div>`).join('')+'</div>';
 const q=panel.querySelector('#xm-q');q.oninput=()=>{matQ=q.value.trim();const pos=q.selectionStart;renderMat();const q2=panel.querySelector('#xm-q');q2.focus();q2.setSelectionRange(pos,pos)};
 panel.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{matCat=b.dataset.c;renderMat()});
 panel.querySelectorAll('[data-m]').forEach(r=>r.onclick=()=>{const id=+r.dataset.m;matSel.has(id)?matSel.delete(id):matSel.add(id);r.classList.toggle('on');btn('mat').classList.toggle('on',matSel.size>0);drawMats()})}
btn('mat').onclick=async()=>{if(!MT){try{MT=await fetch('assets/materials.json').then(r=>r.json())}catch(e){toast('材料数据加载失败');return}}
 showPanel('mat',renderMat)};


/* ---------- 详情卡增强：克洛格信息/运送路线、复制链接、避让 ---------- */
const kLayer=L.layerGroup().addTo(map);
const _op2=openPoint;openPoint=function(p){_op2.apply(this,arguments);try{
 kLayer.clearLayers();
 const body=document.getElementById('panel-body'),co=body&&body.querySelector('.detail-coordinates');
 if(p.type==='korok'&&p.kx&&co){const k=p.kx;const d=document.createElement('p');d.innerHTML=(k.no?`<b>克洛格 No.${k.no}</b>`:'')+(k.kt?` · 谜题类型：${escape(k.kt)}`:'')+(k.d?`<br>${escape(k.d)}`:'')+(k.path?`<br>运送路线已画在地图上（约 ${Math.round(k.dist||0)} 米）`:'');co.after(d);
  if(k.path){L.polyline(k.path,{color:'#05100f',weight:6,opacity:.6,interactive:false}).addTo(kLayer);L.polyline(k.path,{color:'#98ffc3',weight:3,dashArray:'6 6',interactive:false}).addTo(kLayer);L.circleMarker(k.path[0],{radius:5,color:'#98ffc3',fillOpacity:1,interactive:false}).addTo(kLayer)}}
 const a=body&&body.querySelector('.detail-actions');if(a&&!a.querySelector('#x-link')){const b=document.createElement('button');b.className='soft';b.id='x-link';b.textContent='复制链接';b.onclick=()=>{const u=location.origin+location.pathname+'?id='+encodeURIComponent(p.id);(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>toast('链接已复制'),()=>toast(u))};a.appendChild(b)}
 /* 避让：详情卡盖住目标点时，把地图平移一下 */
 setTimeout(()=>{const pn=document.getElementById('panel');if(!pn||pn.hidden||!p.lat)return;const r=pn.getBoundingClientRect(),mp=map.latLngToContainerPoint([p.lat,p.lng]),mr=map.getContainer().getBoundingClientRect();
  if(r.width<mr.width*.7&&mp.x+mr.left>r.left-30&&mp.x+mr.left<r.right)map.panBy([mp.x+mr.left-(r.left-90),0],{animate:false})},80)}catch(e){}};
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#close-panel'))kLayer.clearLayers()});

/* ---------- 深链：?id=点位id 或 ?q=名称 ---------- */
(function(){const u=new URLSearchParams(location.search),id=u.get('id'),q=u.get('q');if(!id&&!q)return;let tries=0;
 const t=setInterval(()=>{if(++tries>80){clearInterval(t);return}if(!state.points||state.points.length<100)return;
  const p=id?state.points.find(x=>x.id===id):state.points.find(x=>(name(x)||'').includes(q)||(x.name||'').toLowerCase().includes(q.toLowerCase()));
  clearInterval(t);if(!p){toast('没有找到：'+(id||q));return}
  state.filters.add(p.type);if(p.layer!==state.layer)setLayer(p.layer);map.setView([p.lat,p.lng],4);drawPoints(true);openPoint(p)},250)})();

/* ---------- 多层同显 ---------- */
let multiOn=false;const multiLayer=L.layerGroup().addTo(map),multiRend=L.canvas({padding:.2});const LCOL={surface:'#98ffc3',depths:'#b388ff',sky:'#6fe3ff'};let multiKey='';
function drawMulti(){const key=multiOn+'|'+state.layer+'|'+[...state.filters].sort().join()+'|'+map.getZoom()+'|'+map.getCenter().toString().slice(0,18)+'|'+(state.points?state.points.length:0);if(key===multiKey)return;multiKey=key;multiLayer.clearLayers();if(!multiOn||!state.points)return;
 const b=map.getBounds().pad(.2);let n=0;for(const p of state.points){if(p.layer===state.layer||!state.filters.has(p.type)||p.type==='guide'||!b.contains([p.lat,p.lng]))continue;if(++n>1500)break;
  L.circleMarker([p.lat,p.lng],{renderer:multiRend,radius:4,color:'#05100f',weight:1,fillColor:LCOL[p.layer],fillOpacity:.75}).bindTooltip(`${name(p)}（${{surface:'地表',depths:'地底',sky:'天空'}[p.layer]}）`).on('click',()=>{setLayer(p.layer);openPoint(p)}).addTo(multiLayer)}}
btn('multi').onclick=()=>{multiOn=!multiOn;btn('multi').classList.toggle('on',multiOn);multiKey='';drawMulti();if(multiOn)toast('其他层的点显示为小圆点：绿=地表、紫=地底、蓝=天空，点击可切过去')};
map.on('moveend',drawMulti);

/* ---------- 探索度 ---------- */
const GROUPS=[['探索',['shrine','tower','lightroot','cave','well','chasm','village','stable','temple','fountain','lab','tear','statue','cook']],['任务',['quest','guide']],['收集',['korok','chest','blueprint','sign','glider','upgrade','map','frog','sage','lost','mine','weapon','bow','shield','armor','npc','dispenser','bargainer']],['战斗',['lynel','hinox','talus','gleeok','molduga','octorok','construct','colgera','camp']]];
btn('explore').onclick=()=>showPanel('explore',()=>{const cnt={};for(const p of state.points){if(String(p.id).startsWith('pin-'))continue;const c=cnt[p.type]=cnt[p.type]||{n:0,d:0};c.n++;if(isDone(p))c.d++}
 let h='<h3>探索度</h3><small>已完成 = 存档里已解锁 或 你在详情卡里手动标记。点任意一行开始收集。</small>';
 for(const [g,ts] of GROUPS){const rows=ts.filter(t=>cnt[t]&&types[t]);const N=rows.reduce((a,t)=>a+cnt[t].n,0),D=rows.reduce((a,t)=>a+cnt[t].d,0);
  h+=`<h3 style="margin-top:12px">${g} <small>${D}/${N}</small></h3>`+rows.map(t=>{const c=cnt[t],pc=Math.round(c.d*100/c.n);return `<div class="row" data-t="${t}"><img src="assets/icons/${types[t][2]}.png"><span style="flex:1">${types[t][0]}<div style="height:3px;background:#243641;border-radius:2px;margin-top:3px"><div style="height:3px;width:${pc}%;background:#98ffc3;border-radius:2px"></div></div></span><small>${c.d}/${c.n}</small></div>`}).join('')}
 panel.innerHTML=h;panel.querySelectorAll('[data-t]').forEach(r=>r.onclick=()=>startCollect(r.dataset.t))});

/* ---------- 显示设置 ---------- */
const SZ_DEF={explore:100,collect:100,combat:100,chest:100,me:100,meAlpha:100};let SZ=Object.assign({},SZ_DEF);try{Object.assign(SZ,JSON.parse(localStorage.getItem('totk-x-size')||'{}'))}catch(e){}
const SGRP={explore:GROUPS[0][1],collect:GROUPS[2][1].filter(t=>t!=='chest'),combat:GROUPS[3][1],chest:['chest']};
const szStyle=document.createElement('style');document.head.appendChild(szStyle);
function applySize(){let c='';for(const [g,ts] of Object.entries(SGRP)){const k=SZ[g]/100;if(k===1)continue;for(const t of ts){const ic=types[t]&&types[t][2];if(ic)c+=`.poi-img img[src$="/icons/${ic}.png"]{transform:scale(${k})}`}}
 c+=`.player-shape{transform-origin:center;scale:${SZ.me/100};opacity:${SZ.meAlpha/100}}`;szStyle.textContent=c;try{localStorage.setItem('totk-x-size',JSON.stringify(SZ))}catch(e){}}
applySize();
btn('settings').onclick=()=>showPanel('settings',()=>{const L2=[['explore','探索类（神庙/鸟望台等）'],['collect','收集类'],['combat','战斗类（怪物）'],['chest','宝箱'],['me','我的位置标记大小'],['meAlpha','我的位置标记透明度']];
 panel.innerHTML='<h3>显示设置</h3><small>标点大小按类别调整（50%~160%），只改显示，不影响数据。</small>'+L2.map(([k,t])=>`<div style="margin-top:10px">${t} <b id="sz-${k}">${SZ[k]}%</b><input type="range" data-k="${k}" min="${k==='meAlpha'?20:50}" max="${k==='meAlpha'?100:160}" step="10" value="${SZ[k]}" style="padding:0"></div>`).join('')+'<div style="margin-top:12px"><button class="soft" id="sz-reset" style="padding:6px 10px;border-radius:8px;background:#16303d">恢复默认</button></div>';
 panel.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{SZ[r.dataset.k]=+r.value;panel.querySelector('#sz-'+r.dataset.k).textContent=r.value+'%';applySize()});
 panel.querySelector('#sz-reset').onclick=()=>{SZ=Object.assign({},SZ_DEF);applySize();panelKind=null;btn('settings').click()}});

/* ---------- 周期更新 ---------- */
let lastLayer=state.layer;
setInterval(()=>{try{recordTrail();if(state.layer!==lastLayer){lastLayer=state.layer;drawDragons();drawMats();kLayer.clearLayers();trailKey='';multiKey=''}drawMulti();drawTrail();if(nav||collect.on){updateNav();collectTick()}}catch(e){}},500);
})();

/* 神殿平面图铺在地图上（assets/temple-map.js；数据来自 assets/temple-viz.json 与 dungeon-*.json） */
;(function(){try{const s=document.createElement('script');s.src='assets/temple-map.js?v='+ASSET_V;document.head.appendChild(s)}catch(e){}})();
