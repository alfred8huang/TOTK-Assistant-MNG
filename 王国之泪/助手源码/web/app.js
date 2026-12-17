'use strict';
const paths={wish:'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M18 16l.8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8z',cheat:'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z',gamepad:'M7 8h10a4 4 0 0 1 4 4v5a2 2 0 0 1-3 1l-3-2H9l-3 2a2 2 0 0 1-3-1v-5a4 4 0 0 1 4-4z M6 12h4 M8 10v4 M16 11h.01 M18 14h.01',sky:'M5 16h14a3 3 0 0 0 .2-6 5 5 0 0 0-9-2 4 4 0 0 0-5.2 8z',surface:'M3 19 10 5l4 8 3-5 5 11H3 M7 12h6',depths:'M3 6h18l-5 13-4-5-4 5L3 6 M8 6l4 8 4-8',plus:'M12 4v16 M4 12h16',minus:'M4 12h16',locate:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',filter:'M3 4h18l-7 8v7l-4 2v-9L3 4',route:'M12 3 3 12l9 9 9-9-9-9 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',path:'M5 20c0-4 6-3 6-7s-6-3-6-7 M5 4h.01 M18 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M18 14v6 M15 17h6',book:'M12 5Q7 2 3 4v16q4-2 9 1 5-3 9-1V4q-4-2-9 1v16',search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6'};
for(const el of document.querySelectorAll('[data-icon]'))el.insertAdjacentHTML('afterbegin',`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[el.dataset.icon]}"></path></svg>`);
const sv=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"></path></svg>`;
const ICON={lock:sv('M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v9H5z M12 15v2'),unlock:sv('M7 11V8a5 5 0 0 1 9.5-1.8 M5 11h14v9H5z'),repair:sv('M20 12a8 8 0 1 1-2.3-5.7 M20 4v5h-5')};
const WICON={sun:sv('M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M19 5l-1.5 1.5 M6.5 17.5 5 19'),cloud:sv('M6 18h11a4 4 0 0 0 .5-8 6 6 0 0 0-11.4-1A4.5 4.5 0 0 0 6 18z'),drizzle:sv('M6 14h11a3.5 3.5 0 0 0 .4-7 5.5 5.5 0 0 0-10.5-.8A4 4 0 0 0 6 14z M9 17l-1 2 M13 17l-1 2'),rain:sv('M6 13h11a3.5 3.5 0 0 0 .4-7 5.5 5.5 0 0 0-10.5-.8A4 4 0 0 0 6 13z M8 16l-1.2 3 M12 16l-1.2 3 M16 16l-1.2 3'),bolt:sv('M6 13h11a3.5 3.5 0 0 0 .4-7 5.5 5.5 0 0 0-10.5-.8A4 4 0 0 0 6 13z M12.5 13 10 17h3l-1.5 4'),blizzard:sv('M12 3v18 M4.5 7.5l15 9 M19.5 7.5l-15 9 M9.5 4.5 12 7l2.5-2.5 M9.5 19.5 12 17l2.5 2.5'),snow:sv('M12 3v18 M5 7l14 10 M19 7 5 17')};
/* 心心按 1/4 颗显示:life 的单位是 1/4 颗 */
function heartsHtml(life,n){const h='M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z';let o='';for(let i=0;i<n;i++){const f=Math.max(0,Math.min(1,((life||0)-i*4)/4));o+=`<span class="hrt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${h}"/></svg><svg class="f" viewBox="0 0 24 24" aria-hidden="true" style="clip-path:inset(0 ${(100-f*100).toFixed(0)}% 0 0)"><path d="${h}"/></svg></span>`}return o}
/* 滑块已填充部分(用 --fill 给 CSS 画进度条) */
function paintRange(el){if(!el||el.type!=='range')return;const mn=+el.min||0,mx=+el.max||1,v=+el.value||0;el.style.setProperty('--fill',Math.max(0,Math.min(100,mx>mn?(v-mn)/(mx-mn)*100:0))+'%')}

const ASSET_V=Date.now().toString(36),$=id=>document.getElementById(id),escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const types={shrine:['神庙','','shrine'],tower:['鸟望台','','tower'],lightroot:['破魔之根','','lightroot'],cave:['洞窟','','cave'],well:['水井','','well'],chasm:['深穴','','chasm'],village:['村镇','','village'],stable:['驿站','','stable'],tear:['龙之泪','','tear'],lab:['研究所','','lab'],fountain:['大妖精','','fountain'],temple:['神殿','','castle'],bargainer:['魔人像','','bargainer'],shop:['商店','','general'],inn:['旅馆','','inn'],dispenser:['装置贩卖机','','dispenser'],korok:['克洛格','','korok'],guide:['专题攻略','','guide'],place:['地点','','square'],quest:['任务','','quest'],map:['残旧的地图','','map'],frog:['发光青蛙','','frog'],sage:['贤者的遗志','','sage'],lost:['魔犹伊遗失物','','lost'],statue:['女神雕像','','statue'],weapon:['武器','','weapon'],bow:['弓与箭','','bow'],shield:['盾牌','','shield'],armor:['防具','','armor'],cook:['烹饪点','','cook'],chest:['宝箱','','chest'],lynel:['莱尼尔','','lynel'],hinox:['独眼巨人','','hinox'],talus:['岩石巨人','','talus'],gleeok:['古栗欧克','','gleeok'],molduga:['莫尔德拉吉克','','molduga'],octorok:['八爪怪','','octorok'],construct:['方块魔像','','construct'],colgera:['巨霸伽马','','colgera'],camp:['怪物营地','','camp'],blueprint:['设计图石板','','blueprint'],sign:['卡邦达立牌','','sign'],glider:['滑翔伞布料','','glider'],upgrade:['升级素材','','upgrade'],mine:['矿场','','mine'],npc:['特殊NPC','','npc']};
const layerNames={surface:'地表',sky:'天空',depths:'地底'};
const alias={'Lookout Landing':'监视堡垒','Kakariko Village':'卡卡利科村','Hateno Village':'哈特诺村','Lurelin Village':'沃托里村','Tarrey Town':'一始村','Zora’s Domain':'卓拉领地',"Zora's Domain":'卓拉领地','Rito Village':'利特村','Goron City':'鼓隆城','Gerudo Town':'格鲁德小镇','Hyrule Castle':'海拉鲁城堡','Great Sky Island':'初始空岛'};
let labels=[],GUIDES=[];
function loadFilters(){const def=['shrine','tower','lightroot','village','stable','cave','well','temple'];try{const n=localStorage.getItem('totk-filters-16');if(n)return JSON.parse(n);const o=localStorage.getItem('totk-filters-15');return [...(o?JSON.parse(o):def),'guide']}catch(e){return [...def,'guide']}}
const state={layer:'surface',follow:true,position:null,points:[],cheats:[],panel:null,marker:null,lastPosition:null,filters:new Set(loadFilters()),route:JSON.parse(localStorage.getItem('totk-route')||'[]'),showLabels:localStorage.getItem('totk-labels')!=='off',hideCompleted:false,doneFilter:(()=>{try{return localStorage.getItem('totk-done-filter')||(localStorage.getItem('totk-hide-completed')==='yes'?'todo':'all')}catch(e){return 'all'}})(),journal:{},progress:{done:{},found:{}},status:'waiting',capabilities:{}};
const crs=L.extend({},L.CRS.Simple,{transformation:new L.Transformation(564/12032,282,-564/12032,282)});
const map=L.map('map',{crs,zoomControl:false,attributionControl:false,minZoom:0,maxZoom:6,maxBounds:[[-7000,-7000],[7000,7000]],preferCanvas:true,fadeAnimation:false,zoomAnimation:false,markerZoomAnimation:false}).setView([0,0],1);
const tiles={};for(const layer of Object.keys(layerNames))tiles[layer]=L.tileLayer(`/tiles/${layer}/{z}/{x}_{y}.jpg`,{tileSize:564,noWrap:true,bounds:[[-6016,-6016],[6016,6016]],maxZoom:6});tiles.surface.addTo(map);
/* 龙之泪纹样：完成后在地图上显示该处的大纹样；放大到一定程度就隐藏（只在远景显示） */
const GLYPH_MIN_SPAN=5900;/* 与游戏一致：画面横向能看到的宽度（游戏坐标）小于这个值就不显示纹样 */let TG=null,glyphKey='';const glyphLayer=L.layerGroup().addTo(map);
fetch('/assets/tear-glyphs.json?v='+ASSET_V).then(r=>r.json()).then(j=>{TG=j;drawGlyphs()}).catch(()=>{});
function drawGlyphs(){if(!TG)return;const vb=map.getBounds();const show=(vb.getEast()-vb.getWest())>=GLYPH_MIN_SPAN;const ids=show?Object.keys(TG).filter(id=>{const p=state.points.find(q=>q.id===id);return p&&p.layer===state.layer&&isDone(p)}):[];const key=ids.join(',');if(key===glyphKey)return;glyphKey=key;glyphLayer.clearLayers();for(const id of ids){const g=TG[id];L.imageOverlay('/assets/glyphs/'+g.img+'?v='+ASSET_V,g.bounds,{opacity:.95,interactive:false,className:'tear-glyph'}).addTo(glyphLayer)}}
map.on('zoomend resize',drawGlyphs);
const poi=L.layerGroup().addTo(map),routeLayer=L.layerGroup().addTo(map),labelLayer=L.layerGroup().addTo(map);
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,4500)}
let ZP={};fetch('/assets/zh-places.json?v='+ASSET_V).then(r=>r.json()).then(j=>{ZP=j;ZP["Dragon's Tear"]='龙之泪';try{pointGeneration++;drawPoints(true)}catch(e){}}).catch(()=>{});
const zhName=n=>(n&&(ZP[n]||ZP[String(n).replace(/’/g,"'")]))||alias[n]||n;
let ZH={};fetch('/assets/zh-names.json?v='+ASSET_V).then(r=>r.json()).then(j=>{ZH=j}).catch(()=>{});
let LANG='zh';try{LANG=localStorage.getItem('lang')==='en'?'en':'zh'}catch(e){}
function name(p){if(p.zh&&LANG!=='en')return p.zh;if(LANG==='en'&&p.name)return p.name;if(ZH[p.id])return ZH[p.id].zh;if(p.name&&ZP[p.name])return ZP[p.name];if(!p.name&&p.type==='korok')return '克洛格 · '+regionOf(p);return (LANG==='en'?p.name:zhName(p.name))||types[p.type]?.[0]||p.id||p.type}
const SAVE_TYPES=new Set(['shrine','tower','lightroot','tear','cave','chasm','well','village','stable','temple']);function isDone(p){if(state.progress.available&&SAVE_TYPES.has(p.type))return !!state.progress.done?.[p.id];return !!(state.journal[p.id]?.completed||state.progress.done?.[p.id])}
function saveRoute(){localStorage.setItem('totk-route',JSON.stringify(state.route));renderRoute()}
function markerIcon(type,done=false){const t=types[type]||['','','square'];const big=type!=='korok';return L.divIcon({className:'poi-icon',iconSize:big?[26,28]:[16,16],iconAnchor:big?[13,14]:[8,8],html:`<div class="poi-img ${done?'completed':''} ${big?'':'small'}"><img src="/assets/icons/${t[2]}.png?v=${ASSET_V}" alt="" draggable="false">${done?'<b>✓</b>':''}</div>`})}
const minZoomByType={cave:3,well:3,chasm:2,dispenser:3,shop:4,inn:4,place:3,korok:4,lab:2,fountain:2,bargainer:2,chest:4,lynel:2,hinox:2,talus:3,gleeok:2,molduga:2,octorok:3,construct:3,colgera:2,camp:3,blueprint:3,sign:4,glider:3,upgrade:3,mine:3,npc:3,quest:3,map:3,frog:3,sage:3,lost:4,statue:3,weapon:4,bow:4,shield:4,armor:4,cook:3};
let pointGeneration=0,drawKey='',drawBounds=null,drawZoom=-1,drawing=false;
const pointMarkers=new Map(),placeLabels=new Map(),iconCache=new Map();
function drawPoints(force=false){
 try{drawGlyphs()}catch(e){}
 if(drawing||document.hidden||window.companionSuspended)return;
 force=force===true;const view=map.getBounds(),zoom=map.getZoom();
 const key=state.layer+'|'+[...state.filters].sort().join(',')+'|'+pointGeneration+'|'+state.showLabels+'|'+state.doneFilter;
 if(!force&&key===drawKey&&zoom===drawZoom&&drawBounds?.contains(view))return;
 drawing=true;const changed=key!==drawKey;drawKey=key;drawZoom=zoom;drawBounds=view.pad(.4);
 try{
 if(changed){poi.clearLayers();pointMarkers.clear();labelLayer.clearLayers();placeLabels.clear();}
 const wantedLabels=new Set();
 const labelBoxes=[];
 if(state.showLabels)for(let i=0;i<labels.length;i++){
  const l=labels[i];if(l.layer!==state.layer||zoom<l.minZoom||zoom>l.maxZoom||!drawBounds.contains([l.lat,l.lng]))continue;
  const at=map.latLngToContainerPoint([l.lat,l.lng]),text=LANG==='en'?l.name:zhName(l.name),width=Math.max(55,text.length*(/[一-鿿]/.test(text)?12:7)),box=[at.x-width/2,at.y-11,at.x+width/2,at.y+11];
  if(labelBoxes.some(b=>box[0]<b[2]+10&&box[2]>b[0]-10&&box[1]<b[3]+5&&box[3]>b[1]-5))continue;labelBoxes.push(box);
  wantedLabels.add(i);if(!placeLabels.has(i)){const t=L.tooltip({permanent:true,direction:'center',className:'label-map',interactive:false}).setLatLng([l.lat,l.lng]).setContent(escape(text)).addTo(labelLayer);placeLabels.set(i,t);}
 }
 for(const [i,t]of placeLabels)if(!wantedLabels.has(i)){labelLayer.removeLayer(t);placeLabels.delete(i);}
 const wanted=new Set();let count=0;
 for(const p of state.points){
  if(p.layer!==state.layer||!state.filters.has(p.type)||(state.doneFilter==='todo'&&isDone(p))||(state.doneFilter==='done'&&!isDone(p))||zoom<(minZoomByType[p.type]||0))continue;count++;
  if(!drawBounds.contains([p.lat,p.lng]))continue;
  const id=p.layer+'|'+p.type+'|'+p.id+'|'+p.lat+'|'+p.lng;wanted.add(id);if(pointMarkers.has(id))continue;
  const iconKey=p.type+'|'+isDone(p);
  if(!iconCache.has(iconKey))iconCache.set(iconKey,markerIcon(p.type,isDone(p)));
  const marker=L.marker([p.lat,p.lng],{icon:iconCache.get(iconKey),title:name(p),alt:name(p)});
  marker.bindTooltip(()=>escape(name(p)),{direction:'top',className:'poi-name'});marker.on('click',e=>{L.DomEvent.stopPropagation(e);openPoint(p)});
  marker.addTo(poi);pointMarkers.set(id,marker);
 }
 for(const [id,m]of pointMarkers)if(!wanted.has(id)){poi.removeLayer(m);pointMarkers.delete(id);}
 $('point-count').textContent=`当前显示 ${count} 个点位`;
 }finally{drawing=false}
}
function renderRoute(){routeLayer.clearLayers();const ps=state.route.filter(p=>p.layer===state.layer);if(ps.length>1){const ll=ps.map(p=>[p.lat,p.lng]);L.polyline(ll,{color:'#1b1405',weight:10,opacity:.75,lineJoin:'round',lineCap:'round',interactive:false}).addTo(routeLayer);L.polyline(ll,{color:'#f2cf5b',weight:6,opacity:.95,lineJoin:'round',lineCap:'round',interactive:false}).addTo(routeLayer)}ps.forEach((p,i)=>L.marker([p.lat,p.lng],{icon:L.divIcon({className:'poi-icon',iconSize:[22,22],html:`<div class="poi-shape gold">${i+1}</div>`})}).addTo(routeLayer))}
let saveMarker=null;
function drawSavePos(){const p=state.progress?.player;if(saveMarker){map.removeLayer(saveMarker);saveMarker=null}if(!p||!p.layer||p.layer!==state.layer)return;saveMarker=L.marker([p.lat,p.lng],{icon:L.divIcon({className:'poi-icon',iconSize:[22,22],html:'<div class="save-pin">存</div>'}),zIndexOffset:1500}).addTo(map);saveMarker.bindTooltip('上次存档位置',{direction:'top',className:'poi-name'})}
/* 神庙内实时位置：进神庙后游戏坐标会跳进一块很小的“神庙内部坐标区”，地图上看就是林克瞬移到中部乱点。
   办法：检测到“从外面一下子跳进内部坐标区”，就把标记固定在离进入前位置最近的神庙入口（神庙点本身就是入口坐标，与 totkmap 的入口表逐座对得上，差≤2.1 m）。*/
const SHRINE_BOX={x:[-250,400],z:[-550,300],y:[-100,300]};
function inShrineBox(s){return s.x>=SHRINE_BOX.x[0]&&s.x<=SHRINE_BOX.x[1]&&s.z>=SHRINE_BOX.z[0]&&s.z<=SHRINE_BOX.z[1]&&s.y>=SHRINE_BOX.y[0]&&s.y<=SHRINE_BOX.y[1]}
function layerOfY(y){return y<-300?'depths':y>1000?'sky':'surface'}
function nearestShrine(x,z,y,max){let b=null,bd=max;const ly=layerOfY(y);for(const p of state.points){if(p.type!=='shrine'||p.layer!==ly)continue;const d=Math.hypot(p.lat+z,p.lng-x);if(d<bd){bd=d;b=p}}return b}
function shrineInterior(s){
 const inb=inShrineBox(s);
 if(!inb){state.inShrine=null;state.inBoxPrev=false;state.lastOutside={x:s.x,z:s.z,y:s.y};return null}
 if(!state.inBoxPrev){/* 刚进入内部坐标区：只在这一拍判断 */
  state.inBoxPrev=true;state.inShrine=null;
  let ref=state.lastOutside;
  if(ref){if(Math.hypot(s.x-ref.x,s.z-ref.z)<150)ref=null}/* 走进来的（真实地形），不是瞬移 */
  else{const pl=state.progress&&state.progress.player;if(pl&&pl.lat!=null)ref={x:pl.lng,z:-pl.lat,y:pl.layer==='sky'?1500:pl.layer==='depths'?-500:100}}/* 一开局就在里面：退回存档位置 */
  if(ref)state.inShrine=nearestShrine(ref.x,ref.z,ref.y,120)
 }
 return state.inShrine||null
}
function setLayer(layer){if(!tiles[layer]||layer===state.layer)return;map.removeLayer(tiles[state.layer]);tiles[layer].addTo(map);state.layer=layer;for(const b of document.querySelectorAll('[data-layer]'))b.classList.toggle('selected',b.dataset.layer===layer);drawPoints(true);renderRoute();drawSavePos();if(state.panel==='filter')openPanel('filter')}
map.on('moveend zoomend',drawPoints);map.on('dragstart',()=>{state.follow=false;$('follow').classList.remove('selected')});map.on('click',e=>{const p={id:'pin-'+Date.now(),name:'我的标记',type:'标记',layer:state.layer,lat:e.latlng.lat,lng:e.latlng.lng};const w=document.createElement('div');w.innerHTML=`<strong>地图标记</strong><p>${Math.round(p.lng)}, ${Math.round(p.lat)}</p>`;const b=document.createElement('button');b.className='primary';b.textContent='加入路书';b.onclick=()=>{state.route.push(p);saveRoute();map.closePopup();toast('已加入路书')};w.append(b);L.popup().setLatLng(e.latlng).setContent(w).openOn(map)});
$('zoom-in').onclick=()=>map.zoomIn();$('zoom-out').onclick=()=>map.zoomOut();$('follow').onclick=()=>{state.follow=!state.follow;$('follow').classList.toggle('selected',state.follow);if(state.follow&&state.position)map.setView([-state.position.z,state.position.x],Math.max(4,map.getZoom()));else if(state.follow)toast('正在等待游戏里的林克位置')};
for(const b of document.querySelectorAll('[data-layer]'))b.onclick=()=>setLayer(b.dataset.layer);
$('close-panel').onclick=closePanel;for(const b of document.querySelectorAll('[data-panel]'))b.onclick=()=>state.panel===b.dataset.panel?closePanel():openPanel(b.dataset.panel);
function notifyOverlayPanel(){try{window.webkit?.messageHandlers?.ns2Overlay?.postMessage({type:'panelChanged',panel:state.panel||''})}catch(e){}}
function closePanel(){$('panel').classList.remove('point-panel');$('panel').hidden=true;state.panel=null;document.querySelectorAll('.bottom button').forEach(b=>b.classList.remove('active'));notifyOverlayPanel()}
function openPanel(which){try{openPanel0(which);notifyOverlayPanel()}catch(e){const b=$('panel-body');if(b)b.innerHTML='<h2>出错了</h2><p style="color:#ffb4a8">'+escape(String(e&&e.stack||e)).slice(0,900)+'</p>'}}
function openPanel0(which){$('panel').scrollTop=0;$('panel').classList.remove('point-panel');state.panel=which;$('panel').hidden=false;document.querySelectorAll('.bottom button').forEach(b=>b.classList.toggle('active',b.dataset.panel===which));const body=$('panel-body');if(which==='filter'){body.innerHTML='<h2>地图显示</h2><p>地名与地点图标可以独立控制。完成状态在地点详情里手动标记。洞窟、水井、商店和克洛格在放大后才显示，避免远景太密。</p><div id="progress-summary" class="status-note"></div><div class="row lang-row"><span>地名语言</span><div class="segmented" id="lang-seg"><button data-lang="zh" class="'+(LANG==='en'?'':'on')+'">中文</button><button data-lang="en" class="'+(LANG==='en'?'on':'')+'">English</button></div></div><div class="row"><span>显示地名</span><button id="labels-toggle" class="toggle'+(state.showLabels?' on':'')+'" role="switch" aria-checked="'+state.showLabels+'" aria-label="显示地名"></button></div><div class="row"><span>完成状态</span></div><div class="segmented" id="done-seg" role="group" aria-label="完成状态">'+[['all','全部'],['todo','未完成'],['done','已完成']].map(([v,t])=>`<button data-done="${v}" aria-pressed="${state.doneFilter===v}" class="${state.doneFilter===v?'on':''}">${t}</button>`).join('')+'</div><div class="row filter-head"><h3>地点图标</h3><label class="mini-switch"><span>全选</span><input class="check" id="filter-all" type="checkbox"></label></div><div class="chip-grid">'+Object.entries(types).filter(([k])=>k!=='place').map(([k,t])=>{const n=state.points.filter(p=>p.type===k&&p.layer===state.layer).length,on=state.filters.has(k);return `<button class="chip${on?'':' off'}" data-filter="${k}" aria-pressed="${on}"><img class="filter-icon" src="/assets/icons/${t[2]}.png?v=${ASSET_V}" alt=""><span>${t[0]}</span><small>${n}</small></button>`}).join('')+'</div>';const FKEYS=Object.keys(types).filter(k=>k!=='place'),syncAll=()=>{const n=FKEYS.filter(k=>state.filters.has(k)).length,all=$('filter-all');all.checked=n===FKEYS.length;all.indeterminate=n>0&&n<FKEYS.length},saveFilters=()=>{localStorage.setItem('totk-filters-16',JSON.stringify([...state.filters]));drawPoints()};body.querySelectorAll('[data-filter]').forEach(x=>x.onclick=()=>{const k=x.dataset.filter,on=!state.filters.has(k);on?state.filters.add(k):state.filters.delete(k);x.classList.toggle('off',!on);x.setAttribute('aria-pressed',on);syncAll();saveFilters()});$('filter-all').onchange=e=>{for(const k of FKEYS)e.target.checked?state.filters.add(k):state.filters.delete(k);body.querySelectorAll('[data-filter]').forEach(x=>{const on=state.filters.has(x.dataset.filter);x.classList.toggle('off',!on);x.setAttribute('aria-pressed',on)});syncAll();saveFilters()};syncAll();body.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{if(b.dataset.lang===LANG)return;LANG=b.dataset.lang;try{localStorage.setItem('lang',LANG)}catch(e){}location.reload()});$('labels-toggle').onclick=e=>{state.showLabels=!state.showLabels;e.currentTarget.classList.toggle('on',state.showLabels);e.currentTarget.setAttribute('aria-checked',state.showLabels);localStorage.setItem('totk-labels',state.showLabels?'on':'off');drawPoints(true)};renderProgressSummary();body.querySelectorAll('[data-done]').forEach(b=>b.onclick=()=>{state.doneFilter=b.dataset.done;try{localStorage.setItem('totk-done-filter',state.doneFilter)}catch(e){}body.querySelectorAll('[data-done]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});drawPoints(true)})}
if(which==='search'){body.innerHTML='<h2>搜寻</h2><input id="search-query" type="search" placeholder="地点名称、类型，或坐标 X 北向 高度" aria-label="搜寻地点"><div id="search-results" class="results"></div>';const inp=$('search-query');inp.oninput=()=>search(inp.value);search('');inp.focus()}
if(which==='route'){renderRoutePanel(body)}
if(which==='guide'){renderGuideLibrary()}if(which==='journey'){renderJourney()}
if(which==='console'){renderConsole();poll(true);}if(which==='wish'){renderWishPanel();poll(true)}if(which==='cheats'){renderCheatsPanel();poll(true)}}
function jump(p){setLayer(p.layer);state.follow=false;$('follow').classList.remove('selected');map.setView([p.lat,p.lng],5);closePanel()}
const DEV_ZH={'Light':'灯','Flame Emitter':'火龙头','Frost Emitter':'冰龙头','Shock Emitter':'雷龙头','Beam Emitter':'光线头','Battery':'备用电池','Construct Head':'魔像头','Balloon':'热气球','Fan':'风扇机','Portable Pot':'便携锅','Time Bomb':'计时炸弹','Wing':'翼','Cart':'平台车','Homing Cart':'追踪平台车','Steering Stick':'控制杆','Small Wheel':'小轮胎','Big Wheel':'大轮胎','Mirror':'镜子','Rocket':'火箭','Cannon':'大炮','Spring':'弹簧','Hydrant':'放水栓','Stake':'桩','Sled':'滑橇','Stabilizer':'不倒翁','Hover Stone':'浮空石'};
let dispenserData=null;
async function loadDispensers(){if(dispenserData)return dispenserData;try{const r=await fetch('/assets/dispenser-items.json');dispenserData=r.ok?await r.json():{}}catch(e){dispenserData={}}return dispenserData}
const devName=k=>LANG==='en'?k:(DEV_ZH[k]||k);
const devText=p=>p.type==='dispenser'&&dispenserData&&dispenserData[p.id]?dispenserData[p.id].items.map(devName).join(' '):'';
loadDispensers();
function search(q){q=q.trim();const nums=q.split(/[，,\s]+/).map(Number);if(q&&nums.length>=2&&nums.every(Number.isFinite)){const p={lat:nums[1],lng:nums[0],layer:nums.length>2?layerOfY(nums[2]):state.layer,name:'坐标位置'};$('search-results').innerHTML=`<button class="result" id="coordinate-jump"><span>前往坐标 ${escape(q)}</span></button>`;$('coordinate-jump').onclick=()=>jump(p);return}const all=[...state.points,...labels.map(p=>({...p,type:'地名'}))],results=all.filter(p=>!q||`${name(p)} ${p.name} ${types[p.type]?.[0]} ${layerNames[p.layer]} ${devText(p)}`.toLowerCase().includes(q.toLowerCase())).slice(0,80);$('search-results').innerHTML=results.length?results.map((p,i)=>`<button class="result" data-result="${i}"><span class="dot"></span><span>${escape(name(p))}<small>${escape(types[p.type]?.[0]||p.type)} · ${layerNames[p.layer]}</small></span></button>`).join(''):'<p>没有找到匹配地点，也可以输入坐标。</p>';document.querySelectorAll('[data-result]').forEach(b=>b.onclick=()=>{const p=results[+b.dataset.result];jump(p);if(p.type!=='地名')openPoint(p)})}
let statsViewKey='';
function scalarSupports(f){const raw=state.raw||{},c=state.capabilities||{};if(Array.isArray(raw.scalar_fields))return raw.scalar_fields.includes(f);return !!c.scalars&&(Array.isArray(c.fields)?c.fields.includes(f):true)}
function scalarOn(){const raw=state.raw||{};return Array.isArray(raw.scalar_fields)?raw.scalar_fields.length>0:!!(state.capabilities||{}).scalars}
function lockSupports(f){const raw=state.raw||{};return Array.isArray(raw.lock_fields)?raw.lock_fields.includes(f):scalarSupports(f)}
function renderWishPanel(){$('panel-body').innerHTML='<h2 class="console-title"><strong>HYRULE</strong>向女神许愿</h2>'+`<div class="section" id="wish-section"><div class="stat-head"><span>向女神许愿</span><span id="wish-status">等待连接</span></div><p>选择物品后，女神会将它放在林克前方。每次一件，出现后请自行捡起。灰色条目暂不支持直接生成。</p><input id="wish-search" type="search" placeholder="搜索物品名称或 ID" aria-label="搜索许愿物品"><select id="wish-cat" aria-label="物品类别" style="margin:8px 0;width:100%"><option value="">全部类别</option></select><div id="wish-list" class="results wish-list" role="listbox" aria-label="许愿物品"></div><button id="wish-go" class="primary wish-go" disabled>先选一件物品</button><div id="wish-note" class="status-note" role="status" hidden></div></div>`;$('wish-search').oninput=renderWishList;$('wish-go').onclick=makeWish;loadWishCatalog().then(()=>{renderWishList();updateWish()});updateWish()}
function renderConsole(){statsViewKey='';const ready=state.status==='live',can=scalarOn();const statRow=(title,field,type,min,max,step=1)=>{const inp=`<input type="${type}" data-stat="${field}" min="${min}" max="${max}" step="${step}" aria-label="${title}" ${can?'':'disabled'}>`;return `<div data-row="${field}" class="gc-block"><div class="stat-head"><span>${title}</span><span data-read="${field}">—</span></div><div class="stat-control">${type==='range'?`<div class="gc-range">${inp}</div>`:inp}<button class="padlock" data-lock="${field}" aria-label="锁定${title}" aria-pressed="false" ${can?'':'disabled'}>${ICON.unlock}</button></div></div>`};
$('panel-body').innerHTML=`<h2 class="console-title"><strong>HYRULE</strong>游戏控制台</h2><div class="status-note" id="console-status">${ready?'已连接到游戏。':escape(state.raw?.message||'等待游戏连接，读取存档后显示实际数值。')}</div>${!ready?saveStatsHtml():''}${!ready?'<button id="launch-game" class="primary" style="margin-top:12px">启动游戏并连接地图</button>':''}<div id="cap-missing" class="status-note" hidden></div><div data-cap="scalars"><div class="section" data-need="life,max_life"><div class="hearts" id="heart-icons" role="img" aria-label="血量未读取">${heartsHtml(0,5)}</div>${statRow('心心','life','range',.25,40,.25)}${statRow('心心上限','max_life','range',1,40)}<button class="soft reset-btn" data-reset="hearts" disabled>${ICON.repair}<span>重置心心</span></button><p>调整上限不会自动补满心心。锁定保持当前数值；离开当前场景或重启游戏后自动解除。</p></div><div class="section">${statRow('体力','stamina','range',0,3000,10)}${statRow('体力上限','max_stamina','range',1000,3000,200)}<button class="soft reset-btn" data-reset="stamina" disabled>${ICON.repair}<span>重置体力</span></button>${statRow('卢比','rupees','number',0,999999)}${statRow('箭矢','arrows','number',0,999)}</div><div class="section" data-need="durability">${['武器耐久','弓耐久','盾牌耐久'].map((label,c)=>`<div class="stat-head"><span>${label}</span><span data-count="${c}">背包 — 件</span></div><div class="durability-row"><div class="segmented">${['正常损耗','濒临损坏','永不损坏'].map((m,i)=>`<button data-dur="${c}:${i}" ${can?'':'disabled'}>${m}</button>`).join('')}</div><button class="padlock" data-repair="${c}" aria-label="恢复${label}" title="恢复${label}" ${can?'':'disabled'}>${ICON.repair}</button></div>`).join('')}<p>濒临损坏将耐久设为 1；永不损坏使用超高耐久并保持回补。</p></div></div><div data-cap="weather"><div class="section"><div class="stat-head"><span>气象控制台</span><span id="weather-status">${state.capabilities.weather?'可以切换':'等待连接'}</span></div><p>点选天气立即发送切换请求，锁定后持续保持所选天气。</p><div class="weather-row">${[[0,'sun','晴天'],[1,'cloud','阴天'],[2,'drizzle','小雨'],[3,'rain','大雨'],[7,'bolt','雷雨'],[5,'blizzard','暴雪'],[4,'snow','下雪']].map(([id,icon,label])=>`<button data-weather="${id}" ${state.capabilities.weather?'':'disabled'}><b>${WICON[icon]}</b><span>${label}</span></button>`).join('')}</div><div class="row"><span>锁定天气</span><button id="weather-lock" class="toggle" aria-label="锁定天气" role="switch" ${state.capabilities.weather?'':'disabled'}></button></div><button id="weather-auto" class="soft" ${state.capabilities.weather?'':'disabled'}>恢复自然天气</button></div></div><div class="section" id="fps-box" hidden><div class="stat-head"><span>锁帧</span><span id="fps-status"></span></div><p>由游戏内的锁帧接口执行；开启后优先于启动页的目标帧率，并与 MetalFX 补帧互斥。</p><div class="row"><select id="fps-lock"><option value="0">关闭</option><option value="30">30 FPS</option><option value="40">40 FPS</option><option value="60">60 FPS</option></select></div></div>`;
if($('launch-game'))$('launch-game').onclick=launchGame;
for(const el of document.querySelectorAll('[data-reset]'))el.onclick=()=>resetStats(el);updateResetButtons();
for(const el of document.querySelectorAll('input[type=range][data-stat]')){paintRange(el);el.addEventListener('input',()=>paintRange(el))}
for(const el of document.querySelectorAll('[data-stat]'))el.onchange=async()=>{let v=Number(el.value),field=el.dataset.stat;if(field==='life'||field==='max_life')v*=4;try{await api('/api/stat',{field,value:v});await poll(true)}catch(e){toast(e.message)}};
for(const el of document.querySelectorAll('[data-lock]'))el.onclick=async()=>{const field=el.dataset.lock,idx=['life','max_life','stamina','rupees','arrows'].indexOf(field);try{await api('/api/lock',{field,on:!state.raw?.locks?.[idx]});await poll(true)}catch(e){toast(e.message)}};
for(const el of document.querySelectorAll('[data-dur]'))el.onclick=async()=>{const [category,mode]=el.dataset.dur.split(':').map(Number);try{await api('/api/durability',{category,mode});await poll(true)}catch(e){toast(e.message)}};
for(const el of document.querySelectorAll('[data-repair]'))el.onclick=async()=>{const category=Number(el.dataset.repair);try{await api('/api/repair',{category,mode:state.raw?.durability_modes?.[category]===2?2:0});await poll(true)}catch(e){toast(e.message)}};

for(const el of document.querySelectorAll('[data-weather]'))el.onclick=()=>setWeather(Number(el.dataset.weather),!!state.raw?.weather_locked);
$('weather-lock').onclick=()=>setWeather(state.raw?.requested_weather>=0&&state.raw.requested_weather<=10?state.raw.requested_weather:0,!state.raw?.weather_locked);$('weather-auto').onclick=()=>setWeather(99,false);updateStats();}
async function setWeather(weather,locked){try{await api('/api/weather',{weather,locked});await poll(true)}catch(e){toast(e.message)}}
async function setFpsLock(v){try{await api('/api/fpslock',{fps:+v});toast(v==='0'?'已关闭锁帧':'已锁定 '+v+' FPS');await poll(true)}catch(e){toast(e.message);await poll(true)}}
function syncFps(){const box=$('fps-box');if(!box)return;const fl=state.raw?.fps_lock,isObj=fl&&typeof fl==='object',ok=!!state.raw?.fps_lock_supported||(isObj&&!!state.capabilities?.fpslock);box.hidden=!ok;if(ok){const sel=$('fps-lock'),val=isObj?(fl.current??(fl.configured==='auto'?0:fl.configured)):(fl||0);if(document.activeElement!==sel)sel.value=String(val||0);sel.onchange=()=>setFpsLock(sel.value)}}
function updateStats(){if(state.panel==='wish'){updateWish();return}if(state.panel!=='console')return;updateResetButtons();syncFps();const key=JSON.stringify([state.raw?.fps_lock,state.raw?.fps_lock_supported,state.status,state.capabilities,state.raw?.scalar_fields,state.raw?.lock_fields,state.raw?.stats,state.raw?.locks,state.raw?.equipment_counts,state.raw?.durability_modes,state.raw?.requested_weather,state.raw?.weather_locked,state.raw?.message]);if(key===statsViewKey)return;statsViewKey=key;const note=$('console-status');if(note)note.textContent=state.status==='live'?'已连接到游戏。':state.status==='no_player'?'连接组件已加载，请在游戏中读取存档。':state.raw?.message||'等待游戏连接';if($('launch-game'))$('launch-game').hidden=state.status==='live'||state.status==='no_player';const s=state.raw?.stats||{},can=scalarOn();{const caps=state.capabilities||{},has={scalars:scalarOn(),weather:!!caps.weather,cheats:!!caps.cheats||state.cheats.length>0},names={scalars:'心心体力、卢比箭矢、耐久',weather:'天气',cheats:'金手指开关'};for(const el of document.querySelectorAll('[data-cap]'))el.hidden=!has[el.dataset.cap];const miss=Object.keys(has).filter(k=>!has[k]&&k!=='cheats').map(k=>names[k]),note=$('cap-missing');if(note){note.hidden=!miss.length;note.textContent=miss.length?`当前游戏组件暂未提供：${miss.join('、')}。组件支持后会自动出现。`:''}}for(const el of document.querySelectorAll('[data-stat]')){const key=el.dataset.stat;el.disabled=!can||s[key]==null;if(s[key]==null)el.value=el.type==='range'?el.min:'';else if(document.activeElement!==el)el.value=(key==='life'||key==='max_life')?s[key]/4:s[key];if(key==='life')el.max=s.max_life/4||40;if(key==='stamina')el.max=s.max_stamina||3000;paintRange(el)}for(const el of document.querySelectorAll('[data-read]')){const key=el.dataset.read;let v=s[key];el.textContent=v==null?'—':key==='life'?`${v/4} / ${(s.max_life||0)/4}`:key==='max_life'?`${v/4} 颗`:key==='max_stamina'?`${(v/1000).toFixed(1)} 圈`:key==='stamina'?`${(v/1000).toFixed(1)} / ${((s.max_stamina||1000)/1000).toFixed(1)} 圈`:String(Math.round(v));}const icons=$('heart-icons');if(icons&&s.max_life){const max=Math.ceil(s.max_life/4),full=Math.floor(s.life/4);icons.innerHTML=heartsHtml(s.life,max);icons.setAttribute('aria-label',`血量 ${(s.life/4).toFixed(2).replace(/\.?0+$/,'')} / ${max} 颗`);}for(const el of document.querySelectorAll('[data-lock]')){const i=['life','max_life','stamina','rupees','arrows'].indexOf(el.dataset.lock),on=!!state.raw?.locks?.[i];el.classList.toggle('on',on);el.innerHTML=on?ICON.lock:ICON.unlock;el.disabled=!can;el.setAttribute('aria-pressed',on);}
for(const el of document.querySelectorAll('[data-count]')){const i=+el.dataset.count;el.textContent=`背包 ${state.raw?.equipment_counts?.[i]??'—'} 件${state.raw?.durability_modes?.[i]?' · 已锁定':''}`;}for(const el of document.querySelectorAll('[data-dur]')){const [c,m]=el.dataset.dur.split(':').map(Number);el.classList.toggle('on',(state.raw?.durability_modes?.[c]||0)===m);el.disabled=!can;}for(const el of document.querySelectorAll('[data-repair]'))el.disabled=!can;
for(const el of document.querySelectorAll('[data-weather]')){el.disabled=!state.capabilities.weather;el.classList.toggle('on',+el.dataset.weather===state.raw?.requested_weather);}if($('weather-lock')){$('weather-lock').disabled=!state.capabilities.weather;$('weather-lock').classList.toggle('on',!!state.raw?.weather_locked);$('weather-lock').setAttribute('aria-checked',!!state.raw?.weather_locked);}$('weather-status').textContent=state.capabilities.weather?'可以切换':'等待连接';{const sup=scalarSupports;for(const el of document.querySelectorAll('[data-stat]'))el.disabled=el.disabled||!sup(el.dataset.stat);for(const el of document.querySelectorAll('[data-lock]'))el.disabled=!can||!lockSupports(el.dataset.lock);for(const el of document.querySelectorAll('[data-dur],[data-repair]'))el.disabled=el.disabled||!sup('durability');for(const el of document.querySelectorAll('[data-row]'))el.hidden=!sup(el.dataset.row)&&!lockSupports(el.dataset.row);for(const el of document.querySelectorAll('[data-need]'))el.hidden=!el.dataset.need.split(',').some(sup);for(const el of document.querySelectorAll('[data-lock]'))el.hidden=!lockSupports(el.dataset.lock)}updateWish();}
const wish={items:null,pick:-1,busy:false,cool:false,cats:{food:'食材',meal:'料理',material:'素材',weapon:'武器',bow:'弓',shield:'盾牌',armor:'防具'},cat:''};
async function loadWishCatalog(){if(wish.items)return;try{const r=await fetch('assets/wish-catalog.json',{cache:'no-store'});if(!r.ok)throw Error();wish.items=(await r.json()).items.map((item,index)=>({...item,index}))}catch{wish.items=[];wishNote('许愿目录读取失败，请重新打开控制台。','unavailable')}}
function renderWishList(){const box=$('wish-list');if(!box||!wish.items)return;const q=($('wish-search')?.value||'').trim().toLowerCase();const sel=$('wish-cat');if(sel&&sel.options.length<2){for(const [k,v] of Object.entries(wish.cats)){const o=document.createElement('option');o.value=k;o.textContent=`${v}（${wish.items.filter(i=>i.category===k).length}）`;sel.appendChild(o)}sel.onchange=()=>{wish.cat=sel.value;renderWishList()}}const list=wish.items.filter(it=>(!wish.cat||it.category===wish.cat)&&(!q||it.name.toLowerCase().includes(q)||it.actor.toLowerCase().includes(q))).slice(0,80);box.innerHTML=list.length?list.map(it=>`<button class="result${it.index===wish.pick?' on':''}" role="option" aria-selected="${it.index===wish.pick}" data-wish="${it.index}" ${it.spawnable?'':'disabled'}><span>${escape(it.name)}<small>${escape(it.spawnable?((wish.cats[it.category]||'物品')+(it.delivery==='chest'?' · 宝箱领取':'')):it.spawn_reason)}</small></span></button>`).join(''):'<p class="empty">没有匹配的物品。</p>';box.querySelectorAll('[data-wish]').forEach(b=>b.onclick=()=>{wish.pick=+b.dataset.wish;renderWishList();updateWish()})}
function updateWish(){const go=$('wish-go');if(!go)return;const it=wish.items?.[wish.pick],live=state.status==='live',can=live&&!!state.capabilities.spawn;go.disabled=!can||!it||!it.spawnable||wish.busy||wish.cool;go.textContent=wish.busy?'正在许愿…':it?`许愿：${it.name}`:'先选一件物品';$('wish-status').textContent=!live?'等待读档':!state.capabilities.spawn?'游戏组件暂不支持':'女神在听'}
function wishNote(text,kind=''){const n=$('wish-note');if(!n)return;n.hidden=!text;n.textContent=text;n.className='status-note'+(kind?' '+kind:'')}
async function makeWish(){const it=wish.items?.[wish.pick];if(!it||!it.spawnable||wish.busy||wish.cool)return;wish.busy=wish.cool=true;setTimeout(()=>{wish.cool=false;updateWish()},1000);updateWish();wishNote(`正在为「${it.name}」许愿…`);try{const a=await api('/api/wish',{index:it.index});a.status==='granted'?wishNote(a.delivery==='chest'?`「${it.name}」的宝箱已出现，打开宝箱领取。`:`「${it.name}」已经出现在林克面前。`,'granted'):wishNote(`游戏已受理「${it.name}」，但没能确认它出现，请在游戏里看看。`,'unavailable')}catch(e){wishNote(e.message,'unavailable')}finally{wish.busy=false;updateWish()}}
const CHEAT_GROUPS=[['生命与体力',['无限生命','无限精力','无限体力','马匹无限冲刺精力','马匹无限冲刺']],['环境与状态',['潜行模式','耐高温与耐寒','耐高温','耐寒','免疫瘴气','伙伴技能无冷却']],['战斗',['武器快速蓄力','弓快速蓄力','快速射箭','伤害 2 倍','伤害2倍','伤害 4 倍','伤害4倍','无限箭矢']],['装备与物品',['装备无限耐久','物品数量 999','物品数量999','免费购物']],['左纳乌',['无限电池','无限左纳乌装置','左纳乌装置无限持续','佐纳乌装置无限持续']],['料理',['无限料理','料理效果无限时间']],['移动',['月球跳','提高跳跃高度','俯冲加速']]];
function cheatGroup(name){const n=String(name||'').replace(/^\d+[a-z]?[\s.、:：-]*/i,'').trim();if(isMult(n))return '战斗';for(const [g,list] of CHEAT_GROUPS)if(list.some(k=>n===k||n.startsWith(k)))return g;return '其他'}
const fixCheat=c=>{const n=String(c.name||'').replace(/^\d+[a-z]?[\s.、:：-]*/i,'').trim();const o={...c};if(o.note)o.note=String(o.note).replace(/[，,、；;]?\s*效果待验证/g,'').replace(/（模拟）/g,'').trim();if(n.startsWith('武器快速蓄力'))o.problem=o.problem||'暂不可用';if(n.startsWith('物品数量'))o.note='部分可用，其他物品暂不可用';return o};
const isMult=n=>/^(\d+[a-z]?[\s.、:：-]*)?伤害\s*(?:倍率\s*)?[24]\s*倍/.test(String(n||''));
function multBlock(c,list){if(c.on||!isMult(c.name))return '';const o=list.find(x=>x.on&&x.index!==c.index&&isMult(x.name)&&x.mode!=='startup');return o?'请先关闭「'+o.name+'」':''}
function cheatSub(c){return c.problem||multBlock(c,state.cheats)||c.note||''}
function cheatRow(c){const sub=cheatSub(c);if(c.mode==='startup')return `<div class="cheat-card startup" title="启动游戏时生效"><b>${escape(c.name)}</b><small>已启用 · 启动游戏时生效</small></div>`;const blk=multBlock(c,state.cheats),off=c.problem||blk||state.status!=='live';return `<button class="cheat-card${c.on?' on':''}${c.problem||blk?' blocked':''}" data-cheat="${c.index}" role="switch" aria-checked="${!!c.on}" aria-label="${escape(c.name)}" ${off?'disabled':''}><i class="cheat-dot"></i><b>${escape(c.name)}</b>${sub?`<small>${escape(sub)}</small>`:''}</button>`}
function renderCheats(){const box=$('cheat-list');if(!box)return;const nt=$('cheat-note');if(nt)nt.textContent=state.status==='live'?'开关与游戏同步。你开启过的会被记住，下次读档后自动恢复。':state.status==='no_player'?'连接组件已加载，请在游戏中读取存档。':'从助手启动游戏并读取存档后，可以操作当前已支持的功能。';if(!state.cheats.length){box.innerHTML='<p>连接游戏后显示可用开关。</p>';return}const by=new Map([...CHEAT_GROUPS.map(g=>[g[0],[]]),['其他',[]]]);for(const c of state.cheats)by.get(cheatGroup(c.name)).push(c);box.innerHTML=[...by].filter(([,l])=>l.length).map(([g,l])=>`<h3 class="cheat-group">${escape(g)}<small>${l.filter(c=>c.on).length}/${l.length}</small></h3><div class="cheat-grid">${l.map(cheatRow).join('')}</div>`).join('');document.querySelectorAll('[data-cheat]').forEach(b=>b.onclick=async()=>{const c=state.cheats.find(x=>x.index===+b.dataset.cheat);b.disabled=true;try{await api('/api/cheat',{index:c.index,on:!c.on});await poll(true)}catch(e){toast(e.message)}finally{b.disabled=false}})}
function renderCheatsPanel(){$('panel-body').innerHTML='<h2 class="console-title"><strong>HYRULE</strong>金手指</h2><div class="status-note" id="cheat-note"></div><div id="cheat-list"></div>';renderCheats()}
/* 重置用的基准:每次游戏进程第一次读到心心/体力时记下来,"重置"就恢复到这组数值。
   注意:这是助手连接时读到的值,不是存档里的原始值;如果游戏组件在连接前已经恢复过你以前的修改,基准里就带着那次修改。 */
function captureBaseline(s){const st=s&&s.stats;if(!s||s.status!=='live'||!st||st.max_life==null||st.max_stamina==null||st.life==null||st.stamina==null)return;if(state.baseline&&state.baseline.pid===s.pid)return;state.baseline={pid:s.pid,life:st.life,max_life:st.max_life,stamina:st.stamina,max_stamina:st.max_stamina}}
const RESET={hearts:{label:'重置心心',fields:['max_life','life'],lock:{life:0,max_life:1},desc:b=>`${b.life/4} / ${b.max_life/4} 颗`},stamina:{label:'重置体力',fields:['max_stamina','stamina'],lock:{stamina:2},desc:b=>`${(b.stamina/1000).toFixed(1)} / ${(b.max_stamina/1000).toFixed(1)} 圈`}};
function resetIdle(el){clearTimeout(el._t);el.classList.remove('confirm');const sp=el.querySelector('span');if(sp)sp.textContent=RESET[el.dataset.reset].label}
let resetting=false;
function updateResetButtons(){const ok=!resetting&&state.status==='live'&&!!state.baseline&&scalarOn();for(const el of document.querySelectorAll('[data-reset]')){el.disabled=!ok;const b=state.baseline;el.title=ok?`恢复为连接时的数值:${RESET[el.dataset.reset].desc(b)}`:'连接游戏并读到数值后可用'}}
async function resetStats(el){const kind=el.dataset.reset,r=RESET[kind],b=state.baseline;if(!b||resetting)return;const desc=r.desc(b);
 if(!el.classList.contains('confirm')){el.classList.add('confirm');el.querySelector('span').textContent='再点一次确认:恢复为 '+desc;el._t=setTimeout(()=>resetIdle(el),4000);return}
 resetIdle(el);resetting=true;updateResetButtons();
 let before={},locks=[],changed=false;const unlocked=[];
 try{
  const snapshot=await fetch('/api/state?view=console',{cache:'no-store',signal:AbortSignal.timeout(4000)}).then(r=>r.json());
  if(snapshot.status!=='live'||snapshot.pid!==b.pid||!Array.isArray(snapshot.locks))throw Error('游戏状态已改变，请刷新');
  before=snapshot.stats||{};locks=snapshot.locks;
  if(r.fields.some(f=>!Number.isFinite(before[f])))throw Error('请等待读取当前数值');
  for(const f of r.fields){const i=r.lock[f];if(i!==undefined&&locks[i]){unlocked.push(f);await api('/api/lock',{field:f,on:false})}}
  changed=true;
  for(const f of r.fields)await api('/api/stat',{field:f,value:b[f]});
  toast('已恢复为连接时的数值:'+desc)
 }catch(e){
  let failed=false;
  if(changed||unlocked.length){
   if(changed)for(const f of r.fields)try{await api('/api/stat',{field:f,value:before[f]})}catch{failed=true}
   for(const f of unlocked)try{await api('/api/lock',{field:f,on:true})}catch{failed=true}
  }
  toast(e.message+(failed?'，未能完整回滚，请核对数值和锁定状态':''))
 }finally{resetting=false;await poll(true);updateResetButtons()}}
async function api(url,data){const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const a=await r.json();if(!r.ok)throw Error(a.error||'操作未完成');return a}
async function launchGame(){try{const a=await api('/api/launch',{});toast(a.message)}catch(e){toast(e.message)}}
let first=true,pollBusy=false,pollTimer;
function pageActive(){return !document.hidden&&!window.companionSuspended}
function schedulePoll(){clearTimeout(pollTimer);if(pageActive())pollTimer=setTimeout(()=>poll(),state.panel==='console'?1000:500)}
async function poll(force=false){
 if(pollBusy||(!force&&!pageActive()))return;pollBusy=true;
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),4000);
 try{
  const r=await fetch('/api/state?view='+(state.panel==='console'?'console':'map'),{cache:'no-store',signal:abort.signal});
  if(r.status===401){location.reload();return}if(!r.ok)throw Error();
  let s=await r.json();const oldCheats=JSON.stringify(state.cheats),oldStatus=state.status;state.raw=s;captureBaseline(s);state.cheats=(s.cheats||[]).map(fixCheat);state.capabilities=s.capabilities||{};state.status=s.status;
  const live=s.status==='live';$('connection').className='badge'+(live?' live':'');
  $('connection').querySelector('span').textContent=live?'已连接 · '+layerNames[state.layer]+(state.follow?' · 跟随中':''):s.idle?'正在唤醒地图':s.status==='no_player'?'已连接 · 等待读档':s.game_running?'游戏已启动 · 组件未连接':'等待游戏连接';
  if(live){
   const nearO=Math.abs(s.x)<150&&Math.abs(s.z)<150&&s.y<100,farLast=state.lastPosition&&Math.hypot(state.lastPosition.x,state.lastPosition.z)>300,guess=Math.abs(s.x)>6100||Math.abs(s.z)>6100||(nearO&&(state.inShrine||farLast)),inside=typeof s.interior==='boolean'?s.interior:guess;
   if(inside&&state.lastPosition){s={...s,x:state.lastPosition.x,z:state.lastPosition.z};state.inShrine=true}else state.inShrine=false;
   state.position=s;const sh=shrineInterior(s);const at=sh?[sh.lat,sh.lng]:[-s.z,s.x],last=state.lastPosition;if(sh&&state.follow&&state.layer!==sh.layer)setLayer(sh.layer);
   const moved=!last||Math.abs(s.x-last.x)>.03||Math.abs(s.z-last.z)>.03;
   if(!state.marker)state.marker=L.marker(at,{icon:L.divIcon({className:'player-icon',iconSize:[22,24],iconAnchor:[11,14],html:'<div class="player-shape"></div>'}),zIndexOffset:2000}).addTo(map);
   else if(moved)state.marker.setLatLng(at);
   if(!last||Math.abs((s.heading||0)-(last.heading||0))>1){const shape=state.marker.getElement()?.querySelector('.player-shape');if(shape)shape.style.transform=`rotate(${s.heading||0}deg)`;}
   const coords=(sh?'神庙内 ':'')+`${Math.round(s.x)} ${Math.round(-s.z)} ${Math.round(s.y)}`;if($('coords').textContent!==coords)$('coords').textContent=coords;
   if(s.platform==='tk2'&&!state.inShrine){
     if(state.follow&&state.tk2Layer!==s.layer)setLayer(s.layer);
     state.tk2Layer=s.layer;
   }
   if(first){setLayer(sh?sh.layer:layerOfY(s.y));map.setView(at,4);first=false}
   else if(state.follow&&moved){const p=map.latLngToContainerPoint(at),size=map.getSize(),dead=Math.max(24,Math.min(80,size.x*.15));if(Math.abs(p.x-size.x/2)>dead||Math.abs(p.y-size.y/2)>dead)map.panTo(at,{animate:false});}
   if(!state.inShrine)state.lastPosition={x:s.x,z:s.z,heading:s.heading};
  }else if(s.platform==='tk2'){
   if(state.marker)state.marker.remove();
   state.marker=state.lastPosition=state.position=state.tk2Layer=null;
   state.inShrine=false;first=true;$('coords').textContent='—';
  }
  if(state.panel==='console'||state.panel==='wish')updateStats();if(state.panel==='cheats'&&(force||oldCheats!==JSON.stringify(state.cheats)||oldStatus!==state.status))renderCheats();
 }catch(e){$('connection').className='badge error';$('connection').querySelector('span').textContent='地图服务未连接'}
 finally{clearTimeout(timeout);pollBusy=false;schedulePoll()}
}
window.setCompanionVisible=visible=>{window.companionSuspended=!visible;clearTimeout(pollTimer);if(visible){drawPoints(true);poll()}};
document.addEventListener('visibilitychange',()=>window.setCompanionVisible(!document.hidden));
fetch('assets/markers.json').then(r=>r.json()).then(async ps=>{try{GUIDES=await fetch('assets/guides.json?v='+ASSET_V).then(r=>r.json());ps=ps.concat(GUIDES)}catch(e){}try{const ex=await fetch('assets/markers-extra.json?v='+ASSET_V).then(r=>r.json());ps=ps.concat(ex)}catch(e){}try{const q=await fetch('assets/quests.json?v='+ASSET_V).then(r=>r.json());ps=ps.concat(q)}catch(e){}try{const ke=await fetch('assets/korok-extra.json?v='+ASSET_V).then(r=>r.json());for(const p of ps)if(p.type==='korok'&&ke[p.id])p.kx=ke[p.id]}catch(e){}state.points=ps;pointGeneration++;drawPoints(true);renderRoute()}).catch(()=>toast('地点资料读取失败，请重新打开地图'));
poll();
async function loadJournal(){try{const r=await fetch('/api/journal',{cache:'no-store'});if(r.ok){state.journal=await r.json();pointGeneration++;drawPoints(true)}}catch{}}
async function loadProgress(){try{const r=await fetch('/api/progress',{cache:'no-store'});if(!r.ok)return;const d=await r.json();const key=JSON.stringify([d.modified,d.save,d.available]);if(key!==state.progressKey){state.progressKey=key;state.progress=d;pointGeneration++;drawPoints(true);renderProgressSummary();drawSavePos()}}catch{}}
function renderProgressSummary(){renderProgressInto($('progress-summary'));renderProgressInto($('hud-progress-body'))}
function renderProgressInto(el){if(!el)return;const GID=el.id==='hud-progress-body'?'goto-save-h':'goto-save';const d=state.progress;const order=['shrine','tower','lightroot','korok','cave','chasm','well','tear','village','stable','temple'];const manual={korok:1};let td=0,ta=0;const rows=order.filter(k=>types[k]).map(k=>{const all=state.points.filter(p=>p.type===k);if(!all.length)return '';const n=all.filter(isDone).length;if(!manual[k]){td+=n;ta+=all.length}const pc=Math.round(n*100/all.length);return `<div style="display:grid;grid-template-columns:5.5em 1fr 5em;gap:8px;align-items:center;margin:5px 0;font-size:13px"><span>${escape(types[k][0])}${manual[k]?'<small title="克洛格暂不能从存档自动读取，需在点位详情里手动标记"> 手动</small>':''}</span><span style="height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden"><i style="display:block;height:100%;width:${pc}%;background:#f2cf5b"></i></span><span style="text-align:right">${n}/${all.length}</span></div>`}).join('');const tp=ta?Math.round(td*100/ta):0;el.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px"><b>探索进度</b><span>${tp}% <small>(${td}/${ta}，不含克洛格)</small></span></div>${rows}<small>${escape(d.message||'尚未读取存档。')}</small>`+(d.player?.layer?'<button class="soft" id="'+GID+'" style="margin-top:8px">定位到上次存档位置</button>':'');if($(GID))$(GID).onclick=()=>{const p=d.player;setLayer(p.layer);state.follow=false;$('follow').classList.remove('selected');map.setView([p.lat,p.lng],Math.max(4,map.getZoom()));drawSavePos()}}
loadJournal();loadProgress();setInterval(()=>{if(pageActive())loadProgress()},20000);
fetch('assets/labels.json').then(r=>r.json()).then(l=>{labels=l;pointGeneration++;drawPoints(true)}).catch(()=>{});
window.NS2Bridge={
 togglePanel(which){if(state.panel===which)closePanel();else openPanel(which)},
 closePanel(){closePanel()},
 setMiniRadar(on){
  const active=!!on;
  document.documentElement.classList.toggle('mini-radar',active);
  if(active){
   if(state.panel)closePanel();
   map.closePopup();
   state.follow=true;
   const f=$('follow');if(f)f.classList.add('selected');
  }
  setTimeout(()=>{
   map.invalidateSize({animate:false});
   if(active&&state.position){
    const target=state.marker?state.marker.getLatLng():[-state.position.z,state.position.x];
    map.setView(target,Math.max(4,map.getZoom()),{animate:false});
   }
   drawPoints(true);
  },60);
 },
 focusRouteStep(payload){
  if(window.StepGuide&&window.StepGuide.syncFromExternal){window.StepGuide.syncFromExternal(payload);return}
  if(payload&&payload.lat!=null&&payload.lng!=null){
   if(payload.layer)setLayer(payload.layer);
   state.follow=false;const f=$('follow');if(f)f.classList.remove('selected');
   map.setView([payload.lat,payload.lng],Math.max(4,map.getZoom()),{animate:true});
  }
 }
};
try{window.webkit?.messageHandlers?.ns2Overlay?.postMessage({type:'mapReady'})}catch(e){}
const initialPanel=new URLSearchParams(location.search).get('panel');if(['console','filter','route','search','guide','journey'].includes(initialPanel))openPanel(initialPanel);
if(!['127.0.0.1','localhost'].includes(location.hostname))document.getElementById('launcher-home').hidden=true;

$('lang').innerHTML='<span class="lang-pill"><b class="'+(LANG==='en'?'':'on')+'">中</b><b class="'+(LANG==='en'?'on':'')+'">EN</b></span>';$('lang').title=LANG==='en'?'地名：English（点击切换为中文）':'地名：中文（点击切换为 English）';$('lang').onclick=()=>{LANG=LANG==='en'?'zh':'en';try{localStorage.setItem('lang',LANG)}catch(e){}location.reload()};
window.addEventListener('error',e=>{try{const b=$('panel-body');if(b&&!$('panel').hidden&&!b.innerHTML.trim())b.innerHTML='<h2>出错了</h2><p style="color:#ffb4a8">'+escape(e.message+' @'+(e.filename||'').split('/').pop()+':'+e.lineno)+'</p>'}catch(_){}});

function routeDistance(){let d=0;for(let i=1;i<state.route.length;i++){const a=state.route[i-1],b=state.route[i];if(a.layer===b.layer)d+=Math.hypot(a.lng-b.lng,a.lat-b.lat)}return d}
function routeCost(a,b){return (a.layer===b.layer?0:1e7)+Math.hypot(a.lng-b.lng,a.lat-b.lat)}
function pathLen(r){let d=0;for(let i=1;i<r.length;i++)d+=routeCost(r[i-1],r[i]);return d}
function optimizeFrom(pts,startIdx){const rest=pts.slice(),out=[rest.splice(startIdx,1)[0]];while(rest.length){const l=out[out.length-1];let bi=0,bd=1e18;rest.forEach((p,i)=>{const dd=routeCost(l,p);if(dd<bd){bd=dd;bi=i}});out.push(rest.splice(bi,1)[0])}
 let imp=true,guard=0;while(imp&&guard++<50){imp=false;for(let i=1;i<out.length-1;i++)for(let j=i+1;j<out.length;j++){const a=out[i-1],b=out[i],c=out[j],d=out[j+1];const before=routeCost(a,b)+(d?routeCost(c,d):0),after=routeCost(a,c)+(d?routeCost(b,d):0);if(after<before-1e-6){out.splice(i,j-i+1,...out.slice(i,j+1).reverse());imp=true}}}
 return out}
function optimizeRoute(r,fixedStart){if(r.length<3)return r.slice();if(fixedStart)return optimizeFrom(r,0);let best=null,bl=1e18;for(let k=0;k<r.length;k++){const o=optimizeFrom(r,k),l=pathLen(o);if(l<bl){bl=l;best=o}}return best}
function addTears(){const ids=new Set(state.route.map(p=>p.id));const t=state.points.filter(p=>p.type==='tear'&&!ids.has(p.id));if(!t.length)return 0;const hadRoute=state.route.length>0;state.route=optimizeRoute(state.route.concat(t),hadRoute);saveRoute();return t.length}
const LIGHT_DRAGON_HINT='<details class="status-note" style="margin-top:10px"><summary>🐉 光之龙在哪里找？</summary><p>光之龙（光龙）不是固定地点：它在天空沿着海拉鲁地图边缘绕一个顺时针大圈飞行，一圈约 2 小时，会反复循环。最好的守候点是西北的<b>赫布拉（Hebra）</b>一带，附近的天空瞭望塔上起飞即可；格鲁德高地、拉尼鲁山的瞭望塔也不错。它的高度会变化，需要滑翔加体力，或用兹纳乌装置升空接近。收集 12 处龙之泪的记忆与光龙互不影响，可随时去。</p></details>';
function renderRoutePanel(body){const r=state.route,d=routeDistance();
 body.innerHTML='<h2>我的路书</h2><p>点击地图或地点，可加入标记并按顺序连成路线。</p>'+(!r.length?'<p class="empty">尚未添加路线点。</p><div class="route-tools"><button class="soft" id="route-tears">加入全部龙之泪并排最优路线</button></div>'+LIGHT_DRAGON_HINT+'':`<div class="status-note">${r.length} 个点 · 同层总距离约 ${d>=1000?(d/1000).toFixed(1)+' 公里':Math.round(d)+' 米'}</div><div class="route-tools"><button class="soft" id="route-sort">最优路线</button><button class="soft" id="route-tears">加入全部龙之泪</button><button class="soft" id="route-copy">复制为文字</button><button class="soft" id="route-clear">清空</button></div>`+LIGHT_DRAGON_HINT+r.map((p,i)=>`<div class="result"><span>${i+1}. ${escape(name(p))}<small>${layerNames[p.layer]} · ${Math.round(p.lng)}, ${Math.round(p.lat)}</small></span><button class="soft" data-up="${i}" ${i?'':'disabled'} aria-label="上移">↑</button><button class="soft" data-down="${i}" ${i<r.length-1?'':'disabled'} aria-label="下移">↓</button><button class="soft" data-jump="${i}">查看</button><button class="soft" data-remove="${i}" aria-label="删除路线点">×</button></div>`).join(''));
 body.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>jump(r[+b.dataset.jump]));
 body.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{r.splice(+b.dataset.remove,1);saveRoute();openPanel('route')});
 const mv=(i,j)=>{[r[i],r[j]]=[r[j],r[i]];saveRoute();openPanel('route')};
 body.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>mv(+b.dataset.up,+b.dataset.up-1));
 body.querySelectorAll('[data-down]').forEach(b=>b.onclick=()=>mv(+b.dataset.down,+b.dataset.down+1));
 if($('route-sort'))$('route-sort').onclick=()=>{const b=pathLen(r);state.route=optimizeRoute(r,true);saveRoute();openPanel('route');const a=pathLen(state.route);toast(a<b-1?'已优化（以第一个点为起点）':'当前已是较优顺序')};
 if($('route-tears'))$('route-tears').onclick=()=>{const n=addTears();toast(n?`已加入 ${n} 处龙之泪并排好路线`:'龙之泪已全部在路书中');openPanel('route')};
 if($('route-clear'))$('route-clear').onclick=()=>{if(confirm('清空全部路线点？')){state.route=[];saveRoute();openPanel('route')}};
 if($('route-copy'))$('route-copy').onclick=async()=>{const t=r.map((p,i)=>`${i+1}. ${name(p)}（${layerNames[p.layer]} ${Math.round(p.lng)}, ${Math.round(p.lat)}）`).join('\n');try{await navigator.clipboard.writeText(t);toast('路线已复制')}catch{const h=window.webkit?.messageHandlers?.companion;if(h){h.postMessage({action:'copy',text:t});toast('路线已复制')}else toast('复制失败')}}}

function saveStatsHtml(){const s=state.progress?.stats;if(!s||!Object.keys(s).length)return '';const t=s.playtime,time=t!=null?`${Math.floor(t/3600)} 小时 ${Math.floor(t/60)%60} 分`:'—';return `<div class="status-note" style="margin-top:10px"><strong>存档数据（只读）</strong><br>心心上限 ${s.max_life!=null?s.max_life/4:'—'} 颗 · 体力上限 ${s.max_stamina!=null?(s.max_stamina/1000).toFixed(1):'—'} 圈 · 卢比 ${s.rupees??'—'} · 游玩时间 ${time}<small>这是上次存档时的数值；连接游戏后会显示实时数值。</small></div>`}
