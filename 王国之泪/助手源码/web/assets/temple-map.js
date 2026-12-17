// 神殿平面图：把游戏碰撞数据按俯视渲染成每层一张图，对齐铺在地图上（拉近到神殿时显示）。
// 依赖 app.js 的全局：map state L openPoint；数据复用 temple-viz.js 的 TempleVizCore。
(function(){
'use strict';
if(window.__templeMap)return;window.__templeMap=true;
const SCALE=5;        // 图片分辨率：每个地图单位多少像素
const MIN_ZOOM=4;     // 缩放到这个级别以上才显示
const built={};       // id -> {T,nodes,bounds,overlays,order,markers}
let card=null,core=null,active=null,floor='all',ctl=null,busy=false,reg=null,lensOn=false,lensEl=null,lensV=null,lensId=null,mouse=null,raf=0,zooming=false,routeN=null,live=null,autoOn=true,lensMe=false,prog={},hudKey='';

const css=`#tm-ctl{position:absolute;left:344px;right:96px;bottom:92px;z-index:560;display:none;flex-direction:column;gap:8px;background:#071521f0;border:1px solid #2a3d4c;border-radius:14px;padding:10px 12px;color:#eff5f6;font-size:13px;box-shadow:0 6px 24px #0008}
@media(max-width:900px){#tm-ctl{left:10px;right:10px}#tm-card{left:10px!important;right:10px!important;width:auto!important}}
#tm-ctl .r1,#tm-ctl .r2,#tm-ctl .r3{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#tm-ctl .tmnm{color:#dfd2a0;font-weight:700;font-size:14px}
#tm-ctl .tmlb{color:#8fa6b3;font-size:12px;flex:none}
#tm-ctl .tmseg{display:flex;background:#0d1d2b;border:1px solid #283b4a;border-radius:9px;overflow:hidden}
#tm-ctl .tmseg button{border:0;border-radius:0;background:transparent;padding:6px 11px}
#tm-ctl button{background:#132333;border:1px solid #283b4a;border-radius:9px;padding:6px 11px;font-size:13px;color:#eff5f6;cursor:pointer;font-family:inherit}
#tm-ctl button.on{background:#2b4a66;border-color:#c9b274;color:#fff}
#tm-ctl button.go{background:#12382c;border-color:#98ffc3;color:#98ffc3;font-weight:700;margin-left:auto}
#tm-ctl .tmdst button{border-color:#6b5a24;color:#ffe9a8}
#tm-ctl .tmdst button.on{background:#5a4812;border-color:#ffd166;color:#fff}
#tm-ctl .tmtip{color:#8fa6b3;font-size:12px;line-height:1.5}
#tm-ctl .tmlive{color:#98ffc3;font-weight:600;font-size:13px}
#tm-card{position:absolute;right:96px;top:68px;z-index:570;display:none;width:min(390px,calc(100vw - 470px));max-height:calc(100vh - 350px);overflow:auto;background:#071521f2;border:1px solid #6b5a24;border-radius:14px;padding:12px 14px;color:#eff5f6;font-size:14px;box-shadow:0 8px 28px #000a}
#tm-card h4{margin:0 0 6px;font-size:15px;color:#ffe9a8;display:flex;align-items:center;gap:8px}
#tm-card h4 button{margin-left:auto;background:transparent;border:0;color:#8fa6b3;font-size:18px;cursor:pointer;line-height:1}
#tm-card .tmt{margin-bottom:6px}
#tm-card .tmt span{display:inline-block;background:#12273a;border:1px solid #283b4a;border-radius:999px;padding:1px 9px;font-size:12px;margin:0 5px 4px 0;color:#cfe3ee}
#tm-card .tmnx{display:none;align-items:center;gap:10px;background:#3a2f0a;border:1px solid #ffd166;border-radius:10px;padding:8px 10px;margin:4px 0 8px}
#tm-card .tmnx .tmar{font-size:26px;color:#ffd166;line-height:1;transition:transform .3s}
#tm-card .tmnx b{color:#fff}
#tm-card .tmnx small{display:block;color:#ffe9a8;font-size:12px}
#tm-card ol{margin:0;padding-left:0;list-style:none}
#tm-card li{display:flex;gap:9px;align-items:flex-start;padding:6px 6px;border-radius:8px;cursor:pointer;line-height:1.55}
#tm-card li i{flex:none;width:21px;height:21px;margin-top:1px;border-radius:50%;background:#ffd166;color:#06121e;font:700 12px/21px -apple-system,sans-serif;text-align:center;font-style:normal}
#tm-card li.cur{background:#ffd16626;outline:1px solid #ffd16688}
#tm-card li.done{opacity:.45}
#tm-card .tmr{display:flex;gap:8px;margin-top:8px}
#tm-card .tmr button{background:#132333;border:1px solid #283b4a;border-radius:8px;padding:4px 10px;color:#eff5f6;font-size:12px;cursor:pointer}
.tm-wp{display:flex;align-items:center;gap:4px;transform:translate(-9px,-9px);white-space:nowrap;pointer-events:auto}
.tm-wp i{flex:none;width:18px;height:18px;border-radius:50%;background:#ffd166;color:#06121e;font:700 11px/18px -apple-system,sans-serif;text-align:center;font-style:normal;border:2px solid #06121ecc;box-sizing:border-box}
.tm-wp span{background:#06121eda;color:#ffe9a8;font:600 11px -apple-system,sans-serif;border-radius:6px;padding:1px 6px}
.tm-lens .cap{position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:3;background:#06121ecc;color:#98ffc3;font:600 11px -apple-system,sans-serif;border-radius:999px;padding:2px 10px;pointer-events:none;white-space:nowrap}
.tm-lens{position:absolute;z-index:565;width:300px;height:300px;margin:-150px 0 0 -150px;border-radius:50%;overflow:hidden;pointer-events:none;border:2px solid #98ffc3aa;box-shadow:0 0 0 1px #06121e,0 8px 28px #000a;display:none;transition:opacity .25s}
.tm-lens .tv-gl,.tm-lens .tv-top{position:absolute;inset:0;width:100%;height:100%}
.tm-lens::after{content:'';position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px;border:1.5px solid #fff;border-radius:50%;opacity:.8}
.tm-pin{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 12px -apple-system,sans-serif;color:#06121e;border:2px solid #06121ecc;box-sizing:border-box}
.tm-pin.sq{border-radius:5px;width:18px;height:18px;font-size:10px}
.tm-pin.dia{border-radius:3px;transform:rotate(45deg);width:16px;height:16px}
#tm-ctl button.go2{background:#12293d;border-color:#7fd6ff;color:#bfefff;font-weight:700;margin-left:auto}
#tm-ctl button.go2+button.go{margin-left:0}
#tm-dock{position:absolute;left:344px;top:68px;z-index:565;width:min(430px,calc(100vw - 480px));display:none;background:#071521f2;border:1px solid #2a3d4c;border-radius:14px;padding:8px 10px 10px;color:#eff5f6;box-shadow:0 8px 28px #000a}
#tm-dock .tmdh{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:14px;color:#dfd2a0;font-weight:700}
#tm-dock .tmdh button{margin-left:auto;background:transparent;border:0;color:#8fa6b3;font-size:20px;cursor:pointer;line-height:1}
@media(max-width:900px){#tm-dock{left:10px;right:10px;width:auto;top:60px}}
`;
function injectCSS(){if(document.getElementById('tm-css'))return;const s=document.createElement('style');s.id='tm-css';s.textContent=css;document.head.appendChild(s)}

function ensureCore(){
 if(window.TempleVizCore)return Promise.resolve(window.TempleVizCore);
 return new Promise((res,rej)=>{const s=document.createElement('script');s.src='assets/temple-viz.js?v='+ASSET_V;s.onload=()=>window.TempleVizCore?res(window.TempleVizCore):rej(new Error('core'));s.onerror=rej;document.head.appendChild(s)});
}

// 把某一层的网格俯视渲染成透明图
function renderFloor(geo,f,b,color){
 const width=b.x1-b.x0,height=b.y1-b.y0;
 const scale=Math.min(SCALE,4096/Math.max(width,height),Math.sqrt(8e6/(width*height)));
 const W=Math.ceil(width*scale),H=Math.ceil(height*scale);
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;const ctx=cv.getContext('2d');
 const tris=[];
 for(const m of geo.meshes){if(m.floor!==f)continue;const v=m.vertices,ind=m.indices;
  for(let t=0;t<ind.length;t+=3){const a=ind[t]*3,c=ind[t+1]*3,d=ind[t+2]*3;
   const ux=v[c]-v[a],uy=v[c+1]-v[a+1],uz=v[c+2]-v[a+2],wx=v[d]-v[a],wy=v[d+1]-v[a+1],wz=v[d+2]-v[a+2];
   const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx,l=Math.hypot(nx,ny,nz)||1;
   tris.push({z:(v[a+2]+v[c+2]+v[d+2])/3,k:Math.abs(nz/l),p:[v[a],v[a+1],v[c],v[c+1],v[d],v[d+1]]})}}
 tris.sort((p,q)=>p.z-q.z);
 const X=x=>(x-b.x0)*scale,Y=y=>(b.y1-y)*scale;
 const col=c=>Math.round(c*255);
 for(const t of tris){if(t.k<=.55)continue;
  const k=.55+.45*t.k;ctx.fillStyle=`rgba(${col(color[0]*k)},${col(color[1]*k)},${col(color[2]*k)},.62)`;
  ctx.beginPath();ctx.moveTo(X(t.p[0]),Y(t.p[1]));ctx.lineTo(X(t.p[2]),Y(t.p[3]));ctx.lineTo(X(t.p[4]),Y(t.p[5]));ctx.closePath();ctx.fill()}
 ctx.strokeStyle='rgba(12,22,32,.8)';ctx.lineWidth=1.6;ctx.lineCap='round';
 for(const t of tris){if(t.k>.55)continue;
  ctx.beginPath();ctx.moveTo(X(t.p[0]),Y(t.p[1]));ctx.lineTo(X(t.p[2]),Y(t.p[3]));ctx.lineTo(X(t.p[4]),Y(t.p[5]));ctx.closePath();ctx.stroke()}
 return cv;
}

async function build(id){
 if(built[id])return built[id];
 core=await ensureCore();
 const all=await core.getJSON('temple-viz.json'),T=all[id];if(!T)return null;
 const geo=await core.getJSON(T.geo);
 const nodes=core.buildNodes(geo,T);
 const b={x0:1e9,x1:-1e9,y0:1e9,y1:-1e9};
 for(const m of geo.meshes){const v=m.vertices;for(let i=0;i<v.length;i+=3){b.x0=Math.min(b.x0,v[i]);b.x1=Math.max(b.x1,v[i]);b.y0=Math.min(b.y0,v[i+1]);b.y1=Math.max(b.y1,v[i+1])}}
 b.x0-=2;b.y0-=2;b.x1+=2;b.y1+=2;
 const order=core.FLOORS.map(([f])=>f).filter(f=>geo.meshes.some(m=>m.floor===f));
 const overlays={};
 for(const f of order){
  const cv=renderFloor(geo,f,b,core.FCOL[f]||[.7,.7,.7]);
  const url=await new Promise(r=>cv.toBlob(bl=>r(URL.createObjectURL(bl))));
  overlays[f]=L.imageOverlay(url,[[b.y0,b.x0],[b.y1,b.x1]],{opacity:.9,interactive:false,zIndex:5});
 }
 const tris=[];let zmin=1e9,zmax=-1e9;
 for(const m of geo.meshes){const v=m.vertices,ind=m.indices;for(let i=0;i<v.length;i+=3){zmin=Math.min(zmin,v[i+2]);zmax=Math.max(zmax,v[i+2])}
  for(let t=0;t<ind.length;t+=3){const a=ind[t]*3,c=ind[t+1]*3,d=ind[t+2]*3;tris.push([m.floor,v[a],v[a+1],v[a+2],v[c],v[c+1],v[c+2],v[d],v[d+1],v[d+2]])}}
 return built[id]={id,T,geo,tris,zr:[zmin,zmax],nodes,bounds:b,overlays,order,markers:L.layerGroup(),route:L.layerGroup()};
}

const SHOW=new Set(['lock','chest','updraft','boss_entrance','lid','terminal','objective']);
function drawMarkers(o){
 o.markers.clearLayers();
 for(const n of o.nodes){
  if(!SHOW.has(n.type))continue;if(floor!=='all'&&n.floor!==floor)continue;
  const col=(core.TYPES[n.type]||[0,'#cfe3ee'])[1];
  let cls='',txt='';
  if(n.type==='lock'||n.type==='objective'){txt=n.n??'锁'}else if(n.type==='chest'){cls='sq';txt=n.n??''}else if(n.type==='updraft'){cls='dia'}else{cls='dia'}
  const icon=L.divIcon({className:'',iconSize:[22,22],iconAnchor:[11,11],html:`<div class="tm-pin ${cls}" style="background:${col}">${txt}</div>`});
  const mk=L.marker([n.y,n.x],{icon,zIndexOffset:2000});
  const fl=core.FLOOR_NAMES[n.floor]||'';
  mk.bindTooltip(`${n.name}${n.item?'：'+n.item:''}${fl?'（'+fl+'）':''}`,{direction:'top',offset:[0,-8]});
  mk.on('click',()=>open3D(o.id));
  o.markers.addLayer(mk);
 }
}

function drawRoute(o){
 o.route.clearLayers();
 const l=routeN&&(o.T.locks||[]).find(x=>x.n===routeN);
 const pts=l&&l.path?core.pathPts(o.T,l):null;
 o.curPts=pts;if(lensV)lensV.st.path=pts;
 if(!pts){hudKey='';return}
 for(const q of pts)q.floor=floorAt(o,q.x,q.y,q.z+3);
 for(let i=1;i<pts.length;i++){const m=pts[i].m;
  o.route.addLayer(L.polyline([[pts[i-1].y,pts[i-1].x],[pts[i].y,pts[i].x]],{color:'#ffd166',weight:4,opacity:.95,dashArray:m==='glide'||m==='drop'?'8 7':(m==='up'||m==='asc'?'2 7':null),interactive:false}))}
 pts.forEach((q,i)=>{const ic=L.divIcon({className:'',iconSize:[0,0],iconAnchor:[0,0],html:`<div class="tm-wp"><i>${i+1}</i><span>${q.t}</span></div>`});
  o.route.addLayer(L.marker([q.y,q.x],{icon:ic,zIndexOffset:3000,interactive:false}))});
 map.fitBounds(L.latLngBounds(pts.map(q=>[q.y,q.x])).pad(.5),{maxZoom:6,animate:true});
}
function setRoute(o,n){routeN=routeN===n?null:n;hudKey='';drawRoute(o);if(!routeN)o.curPts=null;if(ctl)ctl.querySelectorAll('[data-r]').forEach(b=>b.classList.toggle('on',+b.dataset.r===routeN));renderCard(o);lensKick()}

// ---- 我在这：实时位置、楼层识别、路书下一步 ----
function livePos(){
 try{const s=state.position;if(!s||!state.raw||state.raw.status!=='live'||state.inShrine)return null;
  if(![s.x,s.y,s.z].every(Number.isFinite))return null;return {x:s.x,y:-s.z,z:s.y,h:s.heading||0}}catch(e){return null}
}
// 玩家（或某点）脚下最近的一层：取 z 不高于该点（容差 4）的最高三角形
function floorAt(o,x,y,z){
 let bz=-1e9,bf=null;
 for(const t of o.tris){
  const ax=t[1],ay=t[2],bx=t[4],by=t[5],cx=t[7],cy=t[8];
  if((x<ax&&x<bx&&x<cx)||(x>ax&&x>bx&&x>cx)||(y<ay&&y<by&&y<cy)||(y>ay&&y>by&&y>cy))continue;
  const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-9)continue;
  const l1=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,l2=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,l3=1-l1-l2;
  if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;
  const zz=l1*t[3]+l2*t[6]+l3*t[9];
  if(zz<=z+4&&zz>bz){bz=zz;bf=t[0]}
 }
 return bf;
}
function liveTick(){
 const o=active&&built[active],p=livePos();
 if(!o||!p){if(live){live=null;if(o){hudKey='';updateHud(o)}if(lensV)lensV.st.me=null;lensKick()}return}
 const b=o.bounds,inside=p.x>b.x0-12&&p.x<b.x1+12&&p.y>b.y0-12&&p.y<b.y1+12&&p.z>o.zr[0]-45&&p.z<o.zr[1]+90;
 if(!inside){if(live){live=null;hudKey='';updateHud(o);if(lensV)lensV.st.me=null;lensKick()}return}
 const was=!!live;
 live={x:p.x,y:p.y,z:p.z,h:p.h,f:floorAt(o,p.x,p.y,p.z)};
 if(!was){showCtl(o)}
 if(autoOn&&live.f&&live.f!==floor&&o.order.includes(live.f)){floor=live.f;applyFloor(o)}
 // 路书进度：走到某个路标附近（水平 8、竖直 10）就算到了，直接跳到它的下一步
 const pts=o.curPts;
 if(pts){const k=o.id+':'+routeN;let i=prog[k]||0;
  for(let j=i;j<pts.length;j++){if(Math.hypot(pts[j].x-p.x,pts[j].y-p.y)<8&&Math.abs(pts[j].z-p.z)<10)i=j+1}
  prog[k]=i}
 if(lensV)lensV.st.me={x:p.x,y:p.y,z:p.z,h:p.h};
 if(lensMe){const pt=map.latLngToContainerPoint([p.y,p.x]);mouse={px:pt.x,py:pt.y,x:p.x,y:p.y}}
 lensKick();updateHud(o);
}
// 路书卡：标题、工具、步骤；在游戏里时顶部多一个“下一步”提示
function lockOf(o){return routeN&&(o.T.locks||[]).find(x=>x.n===routeN)}
function renderCard(o){
 if(!card){card=document.createElement('div');card.id='tm-card';(document.getElementById('map')?.parentElement||document.body).appendChild(card);
  card.onclick=e=>{const o2=active&&built[active];if(!o2)return;
   if(e.target.closest('[data-x]')){setRoute(o2,routeN);return}
   if(e.target.closest('[data-hud]')){const k=o2.id+':'+routeN,n=(o2.curPts||[]).length;prog[k]=e.target.closest('[data-hud]').dataset.hud==='reset'?0:Math.min(n,(prog[k]||0)+1);hudKey='';updateHud(o2);return}
   const li=e.target.closest('li[data-s]');if(li&&o2.curPts){const q=o2.curPts.find(p=>p.s===+li.dataset.s)||o2.curPts[0];map.setView([q.y,q.x],Math.max(map.getZoom(),6))}}}
 const l=lockOf(o);
 if(!l){card.style.display='none';card.innerHTML='';hudKey='';return}
 card.innerHTML=`<h4>${(o.T.lockFmt||'第 {n} 把锁').replace('{n}',l.n)} · ${l.title}<button data-x="1" title="关闭">×</button></h4><div class="tmt">${(l.tools||[]).map(t=>`<span>${t}</span>`).join('')}</div><div class="tmnx" id="tm-nxt"></div><ol>${l.steps.map((t,i)=>`<li data-s="${i}"><i>${i+1}</i><span>${t}</span></li>`).join('')}</ol>${live?'<div class="tmr"><button data-hud="skip">跳过这步</button><button data-hud="reset">重来</button></div>':''}`;
 card.style.display='block';hudKey='';updateHud(o);
}
function updateHud(o){
 // 底栏：我在哪层
 const lv=ctl&&ctl.querySelector('#tm-live');
 if(lv)lv.textContent=live?`● 我在 ${core.FLOOR_NAMES[live.f]||'—'} · 高 ${Math.round(live.z-(o.T.zOffset||0))}`:'';
 const nx=card&&card.querySelector('#tm-nxt');if(!nx)return;
 const pts=o.curPts,l=lockOf(o);
 if(!live||!pts){if(hudKey!=='off'){hudKey='off';nx.style.display='none';card.querySelectorAll('li').forEach(x=>x.classList.remove('cur','done'))}return}
 const i=Math.min(prog[o.id+':'+routeN]||0,pts.length);
 let h='',cur=-1;
 if(i>=pts.length){h='<b>✔ 这条路线走完了</b>'}
 else{
  const q=pts[i],dx=q.x-live.x,dy=q.y-live.y,d=Math.hypot(dx,dy),dz=q.z-live.z,rot=Math.round(Math.atan2(dx,dy)*180/Math.PI-live.h);
  const v=Math.abs(dz)<6?'':(dz>0?`，往上 ${Math.round(dz)}`:`，往下 ${Math.round(-dz)}`);
  const fl=q.floor&&q.floor!==live.f?`，先去 ${core.FLOOR_NAMES[q.floor]||q.floor}`:'';
  cur=q.s;
  h=`<span class="tmar" style="transform:rotate(${rot}deg)">▲</span><div><b>下一步：${q.t}</b><small>还有 ${Math.round(d)} 米${v}${fl}</small></div>`}
 const key=h+'|'+cur;
 if(key!==hudKey){hudKey=key;nx.innerHTML=h;nx.style.display='flex';
  card.querySelectorAll('li').forEach(x=>{const k=+x.dataset.s;x.classList.toggle('cur',k===cur);x.classList.toggle('done',cur<0?i>=pts.length:k<cur)})}
}
setInterval(liveTick,500);

function applyFloor(o){
 for(const f of o.order){o.overlays[f].setOpacity(floor==='all'?.6:(f===floor?.95:0))}
 drawMarkers(o);
 lensKick();if(ctl)ctl.querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('on',b.dataset.f===floor));
}

function open3D(id){
 try{const p=(state.points||[]).find(q=>q.id===id);if(p&&typeof openPoint==='function')openPoint(p)}catch(e){}
}

function showCtl(o){
 if(!ctl){injectCSS();ctl=document.createElement('div');ctl.id='tm-ctl';(document.getElementById('map')?.parentElement||document.body).appendChild(ctl)}
 const nm=core.FLOOR_NAMES,ls=(o.T.locks||[]).filter(l=>l.path),open=ctl._more;
 ctl.innerHTML=`<div class="r1"><span class="tmnm">${o.T.name}</span><div class="tmseg"><button data-f="all" class="${floor==='all'?'on':''}">全部</button>${o.order.map(f=>`<button data-f="${f}" class="${floor===f?'on':''}">${nm[f]}</button>`).join('')}</div><span class="tmlive" id="tm-live"></span><button class="go2${dockId===o.id?' on':''}" data-dock="1">立体窗口</button><button class="go" data-go="1">立体查看 ▸</button></div>`
  +(ls.length?`<div class="r2 tmdst"><span class="tmlb">去哪里？</span>${ls.map(l=>`<button data-r="${l.n}" class="${routeN===l.n?'on':''}">${l.n}. ${l.title}</button>`).join('')}</div>`:'')
  +`<div class="r3"><button data-more="1">${open?'收起 ▴':'更多 ▾'}</button>${open?`<button data-lens="1" class="${lensOn?'on':''}">🔍 立体放大镜</button>${live?`<button data-auto="1" class="${autoOn?'on':''}">自动切楼层</button><button data-me="1" class="${lensMe?'on':''}">放大镜跟着我</button>`:''}<span class="tmtip">${lensOn?'鼠标移到平面图上，圆圈里就是那里的立体结构（只显示当前楼层）':'打开后，鼠标移到哪，圆圈里就显示那里的立体结构'}</span>`:''}</div>`;
 ctl.style.display='flex';hudKey='';updateHud(o);renderCard(o);
 ctl.onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.dock){toggleDock(o);return}
  if(b.dataset.go){open3D(o.id);return}
  if(b.dataset.r){setRoute(o,+b.dataset.r);return}
  if(b.dataset.more){ctl._more=!ctl._more;showCtl(o);return}
  if(b.dataset.auto){autoOn=!autoOn;if(autoOn&&live&&live.f&&o.order.includes(live.f)){floor=live.f;applyFloor(o)}showCtl(o);return}
  if(b.dataset.me){lensMe=!lensMe;if(!lensMe)mouse=null;lensKick();showCtl(o);return}
  if(b.dataset.lens){lensOn=!lensOn;lensKick();showCtl(o);return}
  if(b.dataset.f){floor=b.dataset.f;autoOn=false;applyFloor(o);if(ctl._more)showCtl(o)}};
}

// ---- 立体窗口：浮在地图上的 3D 模型（线稿/全息、我在哪、跟随我、手势、全屏），不用离开地图 ----
let dock=null,dockId=null;
function closeDock(){if(dock){dock.style.display='none';const b=dock.querySelector('.tmdb');if(b)b.innerHTML=''}dockId=null}
function toggleDock(o){
 injectCSS();
 if(!dock){
  dock=document.createElement('div');dock.id='tm-dock';
  dock.innerHTML='<div class="tmdh"><span></span><button data-x="1" title="关闭">×</button></div><div class="tmdb"></div>';
  (document.getElementById('map')?.parentElement||document.body).appendChild(dock);
  dock.querySelector('[data-x]').onclick=()=>{closeDock();const o2=active&&built[active];if(o2)showCtl(o2)};
 }
 if(dockId===o.id){closeDock();showCtl(o);return}
 const body=dock.querySelector('.tmdb');body.innerHTML='';
 dock.querySelector('.tmdh span').textContent=o.T.name+' · 立体';
 dock.style.display='block';dockId=o.id;
 try{window.renderTempleViz&&window.renderTempleViz(o.id,body,{compact:true})}catch(e){console.warn('dock',e)}
 showCtl(o);
}

// ---- 立体镜：跟随光标的圆形 3D 视窗，缩放时变透明 ----
const LS=300;
function lensOpacity(){if(zooming)return .35;const z=map.getZoom();return Math.max(.72,Math.min(.97,.72+(z-MIN_ZOOM)*.12))}
function lensEnsure(o){
 if(!lensEl){lensEl=document.createElement('div');lensEl.className='tm-lens';lensEl.innerHTML='<canvas class="tv-gl"></canvas><canvas class="tv-top"></canvas><div class="cap">立体放大镜</div>';map.getContainer().appendChild(lensEl)}
 if(lensId!==o.id){
  lensV=null;lensId=o.id;
  lensEl.style.display='block';
  try{lensV=core.Viewer(lensEl,o.geo,Object.assign({},o.T,{nodes:o.nodes}),()=>{})}catch(e){console.warn('lens',e)}
  if(lensV){lensV.st.yaw=-1.5708;lensV.st.pitch=.95;drawRoute(o)}
 }
}
function lensUpdate(){
 raf=0;
 const o=active&&built[active];
 if(!lensOn||!o||!mouse){if(lensEl)lensEl.style.display='none';return}
 lensEnsure(o);
 if(!lensV){return}
 lensEl.style.display='block';
 lensEl.style.left=mouse.px+'px';lensEl.style.top=mouse.py+'px';lensEl.style.opacity=lensOpacity();
 const st=lensV.st;
 st.floor=floor;
 st.tx=mouse.x-lensV.C[0];st.ty=mouse.y-lensV.C[1];st.tz=0;
 // 让圆内的地面比例与地图一致：可视高度 = LS / (像素/单位)
 const ppu=564/12032*Math.pow(2,map.getZoom()),vis=LS/ppu,d=vis/(2*Math.tan(.35)),R=lensV.R;
 st.zoom=Math.min(8,Math.max(.4,R*1.65/d));
 lensV.draw();
}
function lensKick(){if(!raf)raf=requestAnimationFrame(lensUpdate)}
function lensBind(){
 const c=map.getContainer();
 c.addEventListener('pointermove',e=>{if(lensMe)return;const r=c.getBoundingClientRect(),ll=map.mouseEventToLatLng(e);mouse={px:e.clientX-r.left,py:e.clientY-r.top,x:ll.lng,y:ll.lat};lensKick()});
 c.addEventListener('pointerleave',()=>{if(lensMe)return;mouse=null;lensKick()});
 map.on('zoomstart',()=>{zooming=true;lensKick()});
 map.on('zoomend',()=>{zooming=false;lensKick()});
}
lensBind();

function hide(){
 if(!active)return;
 const o=built[active];if(o){for(const f of o.order)map.removeLayer(o.overlays[f]);map.removeLayer(o.markers);map.removeLayer(o.route)}
 closeDock();if(card)card.style.display='none';active=null;lensId=null;lensV=null;if(lensEl)lensEl.style.display='none';if(ctl)ctl.style.display='none';
}

async function loadRegistry(){
 if(reg)return reg;
 try{core=await ensureCore();const all=await core.getJSON('temple-viz.json');reg=Object.entries(all).filter(([k,v])=>v.layer&&v.geo).map(([k,v])=>({id:k,layer:v.layer,anchors:v.mapAnchors||[]}))}catch(e){reg=[]}
 return reg;
}

async function check(){
 if(busy)return;busy=true;
 try{
  if(map.getZoom()<MIN_ZOOM){hide();return}
  const list=await loadRegistry();
  const view=map.getBounds().pad(.3),ctr=map.getCenter();
  let best=null,bd=1e9;
  for(const r of list){
   if(r.layer!==state.layer)continue;
   const pt=(state.points||[]).find(q=>q.id===r.id);
   const anchors=pt?[[pt.lng,pt.lat],...r.anchors]:r.anchors;
   for(const [x,y] of anchors){
    if(!view.contains([y,x]))continue;
    const d=Math.hypot(y-ctr.lat,x-ctr.lng);if(d<bd){bd=d;best=r}
   }
  }
  if(!best){hide();return}
  if(active===best.id)return;
  hide();
  const o=await build(best.id);if(!o)return;
  // 构建期间用户可能已移走：再确认一次
  if(map.getZoom()<MIN_ZOOM||state.layer!==best.layer)return;
  active=best.id;floor=o.order.includes('1F')?'1F':'all';
  for(const f of o.order)o.overlays[f].addTo(map);
  o.markers.addTo(map);o.route.addTo(map);routeN=null;drawRoute(o);applyFloor(o);showCtl(o);
 }catch(e){console.warn('temple-map',e)}finally{busy=false}
}

map.on('zoomend moveend',check);
setInterval(check,600);
check();
})();
