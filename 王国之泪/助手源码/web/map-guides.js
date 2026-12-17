'use strict';
// 地点详情、攻略收藏与笔记。依赖 app.js 中的 $、state、types、layerNames、name、escape、toast、jump、drawPoints。
let regionCenters=null;const regionCache=new Map();
function regionOf(p){if(regionCache.has(p.id))return regionCache.get(p.id);if(!regionCenters){if(!labels.length)return '海拉鲁';regionCenters=labels.filter(l=>l.layer==='surface'&&l.maxZoom<=1)}let best='海拉鲁',bd=Infinity;for(const r of regionCenters){const d=(r.lat-p.lat)**2+(r.lng-p.lng)**2;if(d<bd){bd=d;best=r.name}}const zh=LANG!=='en',base=zh?zhName(best):best,out=p.layer==='sky'?base+(zh?' · 天空':' Sky'):base;if(!zh||Object.keys(ZP).length)regionCache.set(p.id,out);return out}
const doneWord=p=>p.type==='korok'?['已找到','未找到','标记已找到','取消已找到']:['已完成','未完成','标记完成','取消完成'];
const guideTypes=['shrine','tower','lightroot','tear','temple','cave','well','chasm','fountain'];
function guideBlock(p){
 if(p.type!=='guide'&&p.type!=='quest')return '';
 const li=a=>a.map(s=>`<li>${escape(s)}</li>`).join('');
 const links=(p.links||[]).filter(l=>/^https:\/\//.test(l.url)).map(l=>`<a class="wiki-link" href="#" data-ext="${escape(l.url)}">${escape(l.label)} ↗</a>`).join('');
 return `<div class="guide-block">${p.cat?`<span class="detail-badge">${escape(p.cat)}</span>`:''}${p.summary?`<p class="guide-summary">${escape(p.summary)}</p>`:''}${p.steps?.length?`<h3>步骤</h3><ol class="guide-steps">${li(p.steps)}</ol>`:''}${p.list?.length?`<h3>${escape(p.listTitle||'清单')}</h3><ul class="guide-steps">${li(p.list)}</ul>`:''}${p.notes?.length?`<h3>提示</h3><ul class="guide-steps">${li(p.notes)}</ul>`:''}${links}${p.src?`<p class="guide-src">资料来源：${escape(p.src)}</p>`:''}</div>`
}
let TOWER_G=null;function loadTowerG(){return TOWER_G?Promise.resolve(TOWER_G):fetch('assets/tower-guides.json').then(r=>r.json()).then(d=>TOWER_G=d).catch(()=>TOWER_G={})}
function wikiURL(p){return p.wiki?'https://www.zeldadungeon.net/wiki/'+encodeURIComponent(p.wiki.replace(/ /g,'_')):''}
function openExternal(url){const h=window.webkit?.messageHandlers?.companion;if(h)h.postMessage({action:'open-url',url});else window.open(url,'_blank','noopener')}
function openSaveEditor(){const h=window.webkit?.messageHandlers?.companion;if(h){h.postMessage({action:'save-editor'});return}if(['127.0.0.1','localhost'].includes(location.hostname))window.open('/editor/zelda-totk/index.html','_blank');else toast('存档编辑器只能在这台 Mac 上使用。')}
async function journalSave(id,patch){const r=await fetch('/api/guides/'+encodeURIComponent(id),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)});const a=await r.json();if(!r.ok)throw Error(a.error||'保存失败');state.journal[id]={completed:!!a.completed,notes:!!(a.note||a.images?.length)};pointGeneration++;drawPoints(true);return a}
function fileToDataURL(file){return new Promise((ok,bad)=>{if(file.size>3e6){bad(Error('单张图片请小于 3 MB'));return}const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>bad(Error('图片读取失败'));r.readAsDataURL(file)})}
async function openPoint(p){
 const panel=$('panel'),body=$('panel-body');state.panel='point';panel.hidden=false;panel.classList.add('point-panel');panel.scrollTop=0;if(typeof notifyOverlayPanel==='function')notifyOverlayPanel();
 document.querySelectorAll('.bottom button').forEach(b=>b.classList.remove('active'));
 const kind=types[p.type]?.[0]||p.type,wiki=wikiURL(p),canNote=!!p.id&&!String(p.id).startsWith('pin-');
 body.innerHTML=`<div class="detail-kicker">${escape(kind)} · ${escape(layerNames[p.layer]||'')}</div><h2>${escape(name(p))}</h2>${p.name&&name(p)!==p.name?`<p>${escape(p.name)}</p>`:''}<div class="detail-badges" id="detail-badges"></div><div class="detail-coordinates">X ${Math.round(p.lng)} · 北向 ${Math.round(p.lat)}${p.elv!=null?' · 高度 '+Math.round(p.elv):''}</div>${p.desc&&p.id&&String(p.id).startsWith('tm-')?`<p class="pt-desc" style="white-space:pre-wrap">${escape(p.desc)}</p>`:''}${p.type==='dispenser'?'<div class="dispenser-box" id="dispenser-box"></div>':''}${p.type==='tear'||p.type==='tower'?'<div class="dispenser-box" id="tear-box"></div>':''}<div class="detail-actions"><button class="soft" id="detail-route">加入路书</button><button class="soft" id="detail-center">在地图上定位</button>${canNote?'<button class="soft" id="detail-done">标记完成</button>':''}</div>${guideBlock(p)}<div class="sg-box" id="sg-box"></div>${LANG==='zh'&&ZH[p.id]?.p?`<a class="wiki-link" href="#" id="detail-bili">B站视频攻略（中文，第 ${ZH[p.id].p} P）↗</a>`:''}${LANG==='zh'&&ZH[p.id]?.g?`<a class="wiki-link" href="#" id="detail-gs">游民星空图文攻略（解谜与宝箱）↗</a>`:''}${p.type==='shrine'?`<a class="wiki-link" href="#" id="detail-yt">YouTube 全神庙合集（英文）↗</a>`:''}${wiki?`<a class="wiki-link" href="#" id="detail-wiki">在 Zelda Dungeon 百科查看图文攻略（英文）↗</a>`:''}${canNote?`<h3>我的笔记</h3><textarea id="note-text" placeholder="记下解法、宝箱位置、要带的材料……只保存在这台 Mac。"></textarea><div class="note-images" id="note-images"></div><label class="image-picker">添加截图<input type="file" id="note-file" accept="image/png,image/jpeg,image/webp" multiple></label><div class="note-actions"><button class="primary" id="note-save">保存笔记</button><a class="export-guide" id="note-export" href="/api/guides/${encodeURIComponent(p.id)}/export">导出为网页 ↓</a></div>`:''}`;
  if(p.type==='tear'||p.type==='tower'){const isT=p.type==='tower',box=$('tear-box');if(box){const anchors=state.points.filter(q=>q.id!==p.id&&q.layer===p.layer&&['tower','lightroot','shrine','stable'].includes(q.type)).map(q=>({q,d:Math.hypot(q.lng-p.lng,q.lat-p.lat)})).sort((a,b)=>a.d-b.d).slice(0,3);const dir=q=>{const dx=p.lng-q.lng,dy=p.lat-q.lat,a=(Math.atan2(dy,dx)*180/Math.PI+360)%360;return ['东','东北','北','西北','西','西南','南','东南'][Math.round(a/45)%8]};const intro=isT?`<p>鸟望台（天空瞭望塔）：操作塔顶终端解锁区域地图并弹射升空（共 15 座）。${p.elv!=null?'塔基高度约 '+Math.round(p.elv)+' 米。':''}</p><p>视频参考：<a class="wiki-link" href="#" data-ext="https://search.bilibili.com/all?keyword=${encodeURIComponent('王国之泪 '+name(p)+' 攻略')}">B站搜索 ↗</a></p>`:`<p>龙之泪共 12 处，可按任意顺序收集。${p.elv!=null?'目标高度约 '+Math.round(p.elv)+' 米。':''}</p>`;box.innerHTML=`<h3>周边传送锚点</h3>${intro}`+(anchors.length?'<div class="dev-chips">'+anchors.map((o,i)=>`<button class="soft tear-anchor" data-i="${i}">${escape(name(o.q))}：${o.d>=1000?(o.d/1000).toFixed(1)+' 公里':Math.round(o.d)+' 米'}，在其${dir(o.q)}方</button>`).join('')+'</div><small>先传送到上面最近的据点，再朝所标方向前进。</small>':'');if(isT)loadTowerG().then(d=>{let e=d[p.id];const en=LANG==='en'&&e&&e.en;if(!en&&window.renderTowerViz&&window.renderTowerViz(p.id,box,e))return;if(!e)return;if(en)e=e.en;const h=document.createElement('div');h.className='tower-guide';h.innerHTML=`<h3>${en?'Guide · Getting in':'图文攻略 · 怎么进塔'}</h3><p>${escape(e.how)}</p><ol class="guide-steps">${e.steps.map(x=>`<li>${escape(x)}</li>`).join('')}</ol>${e.tips?`<p><b>${en?'Tip:':'提示：'}</b>${escape(e.tips)}</p>`:''}`;box.insertBefore(h,box.children[1]||null)});else if(LANG!=='en'&&window.renderTearViz){window.renderTearViz(p.id,box);}box.querySelectorAll('[data-ext]').forEach(a=>a.onclick=e=>{e.preventDefault();openExternal(a.dataset.ext)});box.querySelectorAll('.tear-anchor').forEach(b=>b.onclick=()=>jump(anchors[+b.dataset.i].q))}}
 if(p.type==='dispenser')loadDispensers().then(d=>{const e=d[p.id],box=$('dispenser-box');if(!box)return;box.innerHTML=e?`<h3>${LANG==='en'?'Devices inside':'里面有这些装置'}</h3><div class="dev-chips">${e.items.map(k=>`<span class="dev-chip">${escape(devName(k))}</span>`).join('')}</div>`:''});
 renderShrineGuide(p);renderShrineInfo(p);if(window.enhanceGuideBlock)window.enhanceGuideBlock(p,body);
 $('detail-route').onclick=()=>{state.route.push({id:p.id,name:name(p),type:p.type,layer:p.layer,lat:p.lat,lng:p.lng});saveRoute();toast('已加入路书')};
 $('detail-center').onclick=()=>{setLayer(p.layer);state.follow=false;$('follow').classList.remove('selected');map.setView([p.lat,p.lng],Math.max(5,map.getZoom()))};
 if($('detail-bili'))$('detail-bili').onclick=e=>{e.preventDefault();openExternal('https://www.bilibili.com/video/BV18j411b7c9?p='+ZH[p.id].p)};
 if($('detail-gs'))$('detail-gs').onclick=e=>{e.preventDefault();openExternal('https://www.gamersky.com/handbook/202305/1595268'+(ZH[p.id].g>1?'_'+ZH[p.id].g:'')+'.shtml')};
 if($('detail-yt'))$('detail-yt').onclick=e=>{e.preventDefault();openExternal('https://www.youtube.com/playlist?list=PLuVl4u5ZJ-O59MbOLqMOFg2_WJhxdCWHw')};
 if($('detail-wiki'))$('detail-wiki').onclick=e=>{e.preventDefault();openExternal(wiki)};
 body.querySelectorAll('[data-ext]').forEach(x=>x.onclick=e=>{e.preventDefault();openExternal(x.dataset.ext)});
 if(!canNote)return;
 let note={completed:false,note:'',images:[]};
 const w=doneWord(p);const renderBadges=()=>{$('detail-badges').innerHTML=`<span class="detail-badge ${note.completed?'done':''}">${note.completed?w[0]:w[1]}</span>${p.type==='korok'?`<span class="detail-badge">${escape(regionOf(p))}</span>`:''}${note.note||note.images.length?'<span class="detail-badge">有笔记</span>':''}`;$('detail-done').textContent=note.completed?w[3]:w[2]};
 const renderImages=()=>{$('note-images').innerHTML=note.images.map((s,i)=>`<figure><img src="${s}" alt="笔记截图 ${i+1}"><button data-remove-image="${i}" aria-label="删除图片">×</button></figure>`).join('');$('note-images').querySelectorAll('[data-remove-image]').forEach(b=>b.onclick=()=>{note.images.splice(+b.dataset.removeImage,1);renderImages()})};
 try{const r=await fetch('/api/guides/'+encodeURIComponent(p.id),{cache:'no-store'});if(r.ok)note=await r.json()}catch{}
 if(state.panel!=='point'||!$('note-text'))return;
 $('note-text').value=note.note||'';renderImages();renderBadges();
 $('detail-done').onclick=async()=>{try{note=await journalSave(p.id,{completed:!note.completed});renderBadges();toast(note.completed?(p.type==='korok'?'已标记找到':'已标记完成'):'已取消标记')}catch(e){toast(e.message)}};
 $('note-file').onchange=async e=>{try{for(const f of e.target.files){if(note.images.length>=8)throw Error('每个地点最多 8 张图片');note.images.push(await fileToDataURL(f))}renderImages()}catch(err){toast(err.message)}e.target.value=''};
 $('note-save').onclick=async()=>{try{note=await journalSave(p.id,{note:$('note-text').value,images:note.images});renderBadges();toast('笔记已保存')}catch(e){toast(e.message)}};
}
function renderGuideLibrary(){
 const body=$('panel-body');
 const temples = [
  {id:'LargeDungeonWind', tag:'风', title:'风之神殿'},
  {id:'LargeDungeonWater1', tag:'水', title:'水之神殿'},
  {id:'LargeDungeonFire', tag:'火', title:'火之神殿'},
  {id:'LargeDungeonThunder', tag:'雷', title:'雷之神殿'},
  {id:'LargeDungeonSoul', tag:'魂', title:'魂之神殿'},
  {id:'LargeDungeonHyruleCastle', tag:'城', title:'海拉鲁城堡'}
 ];
 body.innerHTML=`<h2>攻略与收藏</h2><p>神庙、鸟望台、破魔之根、克洛格，以及 6 座神殿完整开启攻略与 3D 立体导航。点开可以定位、标记完成、写笔记。</p><div class="jn-launch-bar" style="flex-direction:column;align-items:stretch;gap:8px;margin-bottom:10px"><span>🏛️ 6 座神殿开启攻略 + 3D 立体导航直达</span><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">${temples.map(t=>`<button class="sh-btn" data-demo-shrine="${t.id}" style="justify-content:flex-start;text-align:left;padding:6px 9px"><b style="color:var(--mint,#64f4d4);margin-right:4px">${t.tag}</b> ${t.title}</button>`).join('')}</div></div><div class="library-filters"><input id="guide-query" type="search" placeholder="按名称搜索" aria-label="搜索攻略"><div class="segmented" id="guide-kinds">${['shrine','tower','lightroot','korok','tear','temple','guide'].map((k,i)=>`<button data-kind="${k}" class="${i===0?'on':''}">${types[k][0]}</button>`).join('')}</div><label class="row"><span>只看未完成 / 未找到</span><input class="check" type="checkbox" id="guide-open"></label><div id="guide-regions" class="region-grid"></div></div><div class="results" id="guide-results"></div>`;
 body.querySelectorAll('[data-demo-shrine]').forEach(b=>b.onclick=()=>{const p=state.points.find(x=>x.id===b.dataset.demoShrine);if(!p)return;setLayer(p.layer);state.follow=false;$('follow').classList.remove('selected');map.setView([p.lat,p.lng],5);openPoint(p)});
 let kind='shrine',region='';
 const drawRegions=()=>{const box=$('guide-regions');if(kind!=='korok'){box.innerHTML='';region='';return}const all=state.points.filter(p=>p.type==='korok'),by={};for(const p of all){const r=regionOf(p);(by[r]??=[0,0])[1]++;if(isDone(p))by[r][0]++}box.innerHTML=Object.entries(by).sort((a,b)=>a[0].localeCompare(b[0])).map(([r,[d,n]])=>`<button class="region-chip${r===region?' on':''}" data-region="${escape(r)}"><span>${escape(r)}</span><b>${d}/${n}</b><i style="width:${n?d/n*100:0}%"></i></button>`).join('');box.querySelectorAll('[data-region]').forEach(b=>b.onclick=()=>{region=region===b.dataset.region?'':b.dataset.region;drawRegions();draw()})};
 const draw=()=>{const q=$('guide-query').value.trim().toLowerCase(),open=$('guide-open').checked;const pool=state.points.filter(p=>p.type===kind&&(!region||regionOf(p)===region));const all=pool.filter(p=>(!q||`${name(p)} ${p.name}`.toLowerCase().includes(q))&&(!open||!isDone(p))).sort(kind==='guide'?(a,b)=>GUIDES.indexOf(a)-GUIDES.indexOf(b):(a,b)=>name(a).localeCompare(name(b),'zh'));const list=all.slice(0,300);const done=pool.filter(isDone).length,total=pool.length;
  $('guide-results').innerHTML=`<p>${types[kind][0]}${region?' · '+escape(region):''} · ${kind==='korok'?'已找到':'已完成'} ${done} / ${total}${all.length>list.length?` · 列表显示前 ${list.length} 个，可以用区域或搜索缩小范围`:''}</p>`+(list.length?list.map((p,i)=>`<button class="result" data-guide="${i}"><span class="dot" style="background:${isDone(p)?'#5aa0b8':'var(--mint)'}"></span><span>${escape(name(p))}<small>${p.cat?escape(p.cat)+' · ':''}${layerNames[p.layer]}${window.hasShrineViz&&window.hasShrineViz(p.id)?' · 2.5D 图解':''}${isDone(p)?(p.type==='korok'?' · 已找到':' · 已完成'):''}${state.journal[p.id]?.notes?' · 有笔记':''}</small></span></button>`).join(''):'<p class="empty">没有符合条件的地点。</p>');
  $('guide-results').querySelectorAll('[data-guide]').forEach(b=>b.onclick=()=>{const p=list[+b.dataset.guide];setLayer(p.layer);state.follow=false;$('follow').classList.remove('selected');map.setView([p.lat,p.lng],5);openPoint(p)})};
 $('guide-query').oninput=draw;$('guide-open').onchange=draw;
 $('guide-kinds').querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{kind=b.dataset.kind;region='';$('guide-kinds').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));drawRegions();draw()});
 drawRegions();draw();
}

// 神庙 / 神殿 图文攻略：页面图来自用户本机的攻略 PDF，只在这台 Mac 使用，不要随安装包分发。
let SG=null;function loadSG(){return SG?Promise.resolve(SG):fetch('assets/shrine-guides.json?v='+ASSET_V).then(r=>r.json()).then(d=>SG=d).catch(()=>SG={})}
function sgLightbox(src){const o=document.createElement('div');o.className='sg-lb';o.innerHTML=`<img src="${src}" alt="攻略原图"><button class="sg-lb-x" aria-label="关闭">×</button>`;o.onclick=()=>o.remove();document.body.appendChild(o)}

// ===== 攻略里的坐标 → 地图定位 =====
const SG_COORD=/(-?\d{3,4})、(-?\d{1,4})(?:、(-?\d{1,4}))?/g;
function sgLayerFor(z,cur){if(z==null)return cur;return layerOfY(z)}
function sgCoords(t){const out=[];let m;const re=new RegExp(SG_COORD.source,'g');while((m=re.exec(t)))out.push({x:+m[1],y:+m[2],z:m[3]!=null?+m[3]:null});return out}
function sgP(t){const h=escape(t).replace(SG_COORD,(s,x,y,z)=>`<a href="#" class="sg-loc" data-x="${x}" data-y="${y}" data-z="${z==null?'':z}">📍${s}</a>`);return `<p class="sg-text">${h}</p>`}
let _sgPins=null;function sgPinLayer(){if(!_sgPins)_sgPins=L.layerGroup().addTo(map);return _sgPins}
function sgLocate(pts,numbered){
 if(!pts.length)return;
 const layer=sgLayerFor(pts[0].z,state.layer);
 setLayer(layer);state.follow=false;const f=$('follow');if(f)f.classList.remove('selected');
 const g=sgPinLayer();g.clearLayers();const ll=[];
 pts.forEach((p,i)=>{if(sgLayerFor(p.z,layer)!==layer)return;ll.push([p.y,p.x]);L.marker([p.y,p.x],{icon:L.divIcon({className:'sg-pin',iconSize:[24,24],iconAnchor:[12,12],html:`<div>${numbered?i+1:'●'}</div>`}),zIndexOffset:3000}).bindTooltip(`${p.x}、${p.y}${p.z!=null?'、'+p.z:''}`).addTo(g)});
 const narrow=window.innerWidth<1100,padB=narrow?Math.round(innerHeight*.46)+70:0;
 if(ll.length>1)map.fitBounds(L.latLngBounds(ll).pad(.3),{maxZoom:6,paddingBottomRight:[0,padB]});else{map.setView(ll[0],Math.max(5,map.getZoom()));if(padB)map.panBy([0,padB/2],{animate:false})}
 toast('已在地图上标出 '+ll.length+' 个点位（'+layerNames[layer]+'）');
 if(window.innerWidth<1100)sgSheet(true);
}


function sgSheet(on){const pn=document.getElementById('panel');if(!pn||window.innerWidth>=1100)return;pn.classList.toggle('sheet',on);let b=document.getElementById('sg-sheet-toggle');if(!b){b=document.createElement('button');b.id='sg-sheet-toggle';b.onclick=()=>{const half=pn.classList.toggle('sheet');b.textContent=half?'⌃ 展开全屏':'⌄ 收起到半屏';pn.scrollTop=0};pn.prepend(b)}b.textContent=on?'⌃ 展开全屏':'⌄ 收起到半屏'}
function sgBackBtn(){const old=document.getElementById('sg-back');if(old)old.remove();const p=window._sgP;if(!p)return;const b=document.createElement('button');b.id='sg-back';b.textContent='‹ 返回攻略';b.onclick=()=>{b.remove();openPoint(p)};document.body.appendChild(b);const pn=document.getElementById('panel');if(pn){const mo=new MutationObserver(()=>{if(!pn.hidden){b.remove();mo.disconnect()}});mo.observe(pn,{attributes:true,attributeFilter:['hidden']})}}
function sgJump(i){const el=document.getElementById('sg-h'+i);if(el)el.scrollIntoView({behavior:'smooth',block:'start'})}
function sgBind(box,e,id){
 box.querySelectorAll('.sg-loc').forEach(a=>a.onclick=ev=>{ev.preventDefault();sgLocate([{x:+a.dataset.x,y:+a.dataset.y,z:a.dataset.z===''?null:+a.dataset.z}])});
 let lastH='';const src=e.steps?.length?e.steps:(e.text||[]).map(t=>({t}));const items=[];
 src.forEach(s=>{if(s.h)lastH=s.h;const c=sgCoords(s.t);if(c.length)items.push({t:s.t,c,h:lastH})});
 if(!items.length)return;
 const key='totk-sg-done';let all={};try{all=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
 const mine=new Set(all[id]||[]);
 const short=t=>t.length>44?t.slice(0,44)+'…':t;
 const lab=it=>it.h?`<b>${escape(it.h)}</b><small>${it.c[0].x}、${it.c[0].y}${it.c[0].z!=null?'、'+it.c[0].z:''}</small>`:escape(short(it.t));
 const rows=items.map((it,i)=>`<div class="sg-li"><input type="checkbox" data-i="${i}" ${mine.has(i)?'checked':''} aria-label="已去过"><span>${lab(it)}</span><button class="soft" data-g="${i}" title="在地图上定位">📍</button></div>`).join('');
 const html=`<h3>要去的地方（${items.length}）</h3><div class="sg-listbtns"><button class="soft" id="sg-all">在地图上标出全部</button><button class="soft" id="sg-clear">清除标记</button></div>${items.length>6?`<details class="sg-fold"><summary>展开清单</summary><div class="sg-list">${rows}</div></details>`:`<div class="sg-list">${rows}</div>`}`;
 const first=box.querySelector('.sg-text');if(first)first.insertAdjacentHTML('beforebegin',html);else box.insertAdjacentHTML('beforeend',html);
 box.querySelectorAll('.sg-li input').forEach(c=>c.onchange=()=>{const s=new Set(all[id]||[]);c.checked?s.add(+c.dataset.i):s.delete(+c.dataset.i);all[id]=[...s];try{localStorage.setItem(key,JSON.stringify(all))}catch{}});
 box.querySelectorAll('.sg-li [data-g]').forEach(b=>b.onclick=()=>sgLocate(items[+b.dataset.g].c.slice(0,1)));
 $('sg-all').onclick=()=>sgLocate(items.map(it=>it.c[0]),true);
 $('sg-clear').onclick=()=>{sgPinLayer().clearLayers();toast('已清除地图上的标记')};
}
// 神殿立体示意图（纯代码绘制，assets/temple-viz.js，数据在 assets/temple-viz.json；没有数据的神殿不显示）
function sgTempleViz(id,box){
 if(!/^LargeDungeon/.test(id))return;
 const go=()=>window.renderTempleViz&&window.renderTempleViz(id,box);
 if(window.renderTempleViz)return go();
 const s=document.createElement('script');s.src='assets/temple-viz.js?v='+ASSET_V;s.onload=go;document.head.appendChild(s);
}
function renderShrineGuide(p){
 window._sgP=p;{const pn=document.getElementById('panel');if(pn)pn.classList.remove('sheet');const t=document.getElementById('sg-sheet-toggle');if(t)t.remove();const bb=document.getElementById('sg-back');if(bb)bb.remove()}
 const box=$('sg-box');if(!box||LANG==='en')return;
 if(window.hasShrineViz&&window.hasShrineViz(p.id)){window.renderShrineViz(p.id,box);return}
 loadSG().then(d=>{
  const e=d[p.id];if(!e||state.panel!=='point'||!$('sg-box'))return;
  if(window.hasAtlasViz&&window.hasAtlasViz(p.id)&&window.renderAtlasViz(p.id,box,e))return;
  const n=e.pages.length,range=e.pages[0]===e.pages[n-1]?`第 ${e.pages[0]} 页`:`第 ${e.pages[0]}–${e.pages[n-1]} 页`;
  const cells=[['攻略编号',e.n],['副标题',e.sub],['补充说明',e.fit],['额外收获',e.reward]].filter(c=>c[1]);
  const info=cells.length?`<table class="sg-info"><tr>${cells.map(c=>`<th>${escape(c[0])}</th>`).join('')}</tr><tr>${cells.map(c=>`<td>${escape(c[1])}</td>`).join('')}</tr></table>`:'';
  const xyz=(e.loc?`<p class="sg-text">${escape(e.loc)}</p>`:'')+(e.xyz?sgP('坐标「'+e.xyz.join('、')+'」附近。'):'');
  const txt=(e.text||[]).map(sgP).join('');
  if(e.steps?.length){
   const hs=e.steps.map((s,si)=>s.h?[si,s.h]:null).filter(Boolean);const jump=hs.length>=4?`<div class="sg-jump">${hs.map(h=>`<button class="soft" onclick="sgJump(${h[0]})">${escape(h[1].replace(/^[^：:（(]*?(第|宝箱|Boss)/,'$1').slice(0,12))}</button>`).join('')}</div>`:'';
   box.innerHTML=`<h3>攻略</h3>${info}${xyz}${jump}`+e.steps.map((s,si)=>`${s.h?`<h3 id="sg-h${si}">${escape(s.h)}</h3>`:''}${sgP(s.t)}${(s.imgs||(s.img?[s.img]:[])).map(x=>`<img class="sg-step" loading="lazy" src="assets/guide-pages/${x}.webp" alt="攻略截图">`).join('')}`).join('');
   box.querySelectorAll('.sg-step').forEach(im=>im.onclick=()=>sgLightbox(im.src));
   sgBind(box,e,p.id);
   sgTempleViz(p.id,box);
   return;
  }
  box.innerHTML=`<h3>攻略</h3>${info}${e.note&&!(e.text||[]).length?`<p class="sg-text">${escape(e.note)}</p>`:''}${xyz}${txt}<h3>图文截图</h3><p class="sg-note">共 ${n} 页截图（原件${range}，只在这台 Mac 上显示）${e.extra?.length?'，另有 '+e.extra.length+' 张补充长图':''}。点图可放大。</p><button class="primary" id="sg-open">展开图文攻略</button><div class="sg-secs" id="sg-secs"></div><div class="sg-pages" id="sg-pages"></div>`;
  const show=()=>{
   $('sg-open').hidden=true;
   $('sg-pages').innerHTML=e.pages.map(q=>`<img loading="lazy" id="sg-p${q}" src="assets/guide-pages/p${String(q).padStart(3,'0')}.webp" alt="攻略第 ${q} 页">`).join('')+(e.extra||[]).map(x=>`<img loading="lazy" src="assets/guide-pages/${x}.webp" alt="补充截图">`).join('');
   $('sg-pages').querySelectorAll('img').forEach(im=>im.onclick=()=>sgLightbox(im.src));
   if(e.secs?.length){$('sg-secs').innerHTML=e.secs.map(s=>`<button class="soft" data-sp="${s.p}">${escape(s.t)}</button>`).join('');$('sg-secs').querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{$('sg-p'+b.dataset.sp)?.scrollIntoView({behavior:'smooth',block:'start'})})}
  };
  $('sg-open').onclick=show;
  sgBind(box,e,p.id);
 });
}


// 神庙速览（来自 totkmap 的中英文神庙攻略：试炼名 / 位置 / 提示 / 宝箱）
let SI=null;function loadSI(){return SI?Promise.resolve(SI):fetch('assets/shrine-info.json?v='+ASSET_V).then(r=>r.json()).then(d=>SI=d).catch(()=>SI={})}
function renderShrineInfo(p){
 if(p.type!=='shrine')return;
 if(LANG!=='en'&&window.hasShrineViz&&window.hasShrineViz(p.id))return;
 loadSI().then(d=>{
  const e=d[p.id],box=$('sg-box');if(!e||!box||state.panel!=='point')return;
  const old=$('sg-info');if(old)old.remove();
  const en=LANG==='en',g=k=>e[k+(en?'_en':'_zh')]||e[k+(en?'_zh':'_en')]||'';
  const rows=[[en?'Trial':'试炼',g('trial')],[en?'Where':'位置',g('place')],[en?'Tips':'提示',g('note')],[en?'Chest':'宝箱',g('chest')]].filter(r=>r[1]);
  if(!rows.length)return;
  box.insertAdjacentHTML('beforebegin',`<div id="sg-info" class="sg-info-box"><h3>${en?'Quick guide':'神庙速览'}</h3>${rows.map(r=>`<p class="sg-text"><b>${escape(r[0])}</b>　${escape(r[1])}</p>`).join('')}</div>`);
 });
}

// ===== 游玩历程：按攻略书的顺序（区域0 → 终章）走一遍 =====
// 数据由 tools/data-pipeline/build_journey.py 从书签大纲生成（assets/journey.json）；图标沿用地图图标。
let JN=null;function loadJN(){return JN?Promise.resolve(JN):fetch('assets/journey.json?v='+ASSET_V).then(r=>r.json()).then(d=>JN=d).catch(()=>JN=[])}
const JN_ICON={shrine:'shrine',tower:'tower',temple:'castle',boss:'castle',tear:'tear',step:'guide',quest:'guide'};
const JN_KIND={shrine:'神庙',tower:'鸟望台',temple:'神殿',boss:'Boss 战',tear:'龙之泪记忆',step:'主线步骤',quest:'任务'};
function jnLoad(){try{return new Set(JSON.parse(localStorage.getItem('totk-journey-done')||'[]'))}catch(e){return new Set()}}
function jnSave(s){try{localStorage.setItem('totk-journey-done',JSON.stringify([...s]))}catch(e){}}
const jnKey=i=>i.p+'|'+i.t;
const jnShort=r=>(r.r===99?'终章':'区域'+r.r)+' '+(r.r===99?'':r.name.split(/[\[［（(，,：:]/)[0].trim());
async function renderJourney(){
 const body=$('panel-body');body.innerHTML='<h2>游玩历程</h2><p>读取中…</p>';
 const data=await loadJN();if(state.panel!=='journey')return;
 const byId=new Map(state.points.map(p=>[p.id,p])),manual=jnLoad(),open=new Set();
 const isDn=i=>!!(manual.has(jnKey(i))||(i.id&&byId.has(i.id)&&isDone(byId.get(i.id))));
 const stat=r=>{let d=0;for(const i of r.items)if(isDn(i))d++;return [d,r.items.length]};
 const firstUndone=()=>{for(const r of data)for(const i of r.items)if(!isDn(i))return [r,i];return [null,null]};
 let cur;try{cur=+localStorage.getItem('totk-journey-region')}catch(e){}
 if(!data.some(r=>r.r===cur)||localStorage.getItem('totk-journey-region')==null)cur=(firstUndone()[0]||data[0]||{}).r;
 body.innerHTML=`<h2>游玩历程</h2><p>按区域推荐顺序推进主线与神庙。神庙、鸟望台、神殿会自动同步存档进度，其他步骤可手动勾选。点击神庙可直接查看 2.5D 解谜图与定位。</p><div class="jn-total" id="jn-total"></div><button id="jn-next" class="primary" style="margin:8px 0">跳到下一步</button><div class="region-grid" id="jn-regions"></div><div id="jn-list"></div>`;
 const drawTotal=()=>{let d=0,n=0;for(const r of data){const [a,b]=stat(r);d+=a;n+=b}$('jn-total').innerHTML=`<span>总进度 <b>${d} / ${n}</b></span><i style="width:${n?d/n*100:0}%"></i>`};
 const drawRegions=()=>{$('jn-regions').innerHTML=data.map(r=>{const [d,n]=stat(r);return `<button class="region-chip${r.r===cur?' on':''}" data-r="${r.r}"><span>${escape(jnShort(r))}</span><b>${d}/${n}</b><i style="width:${n?d/n*100:0}%"></i></button>`}).join('');$('jn-regions').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{cur=+b.dataset.r;try{localStorage.setItem('totk-journey-region',cur)}catch(e){}drawRegions();drawList()})};
 const ext=i=>[...(i.body||[]),...(i.sub||[])];
 const drawList=(focusKey)=>{
  const r=data.find(x=>x.r===cur);if(!r){$('jn-list').innerHTML='';return}
  const nx=firstUndone()[1];
  const hasSG = window.StepGuide && window.StepGuide.hasRegion && window.StepGuide.hasRegion(r.r);
  const sgReg = hasSG ? window.StepGuide.regions[r.r] : null;
  const launchBar=hasSG?`<div class="jn-launch-bar"><span>🗺️ ${escape(sgReg.name)}已支持大地图「风格 B」步骤路书浮卡</span><div style="display:flex;gap:6px">${sgReg.diagramKey?`<button class="sh-btn" id="jn-gsi-diag">${escape(sgReg.diagramLabel||'机制图')}</button>`:''}<button class="sh-btn is-primary" id="jn-open-step-hud">开启地图路书</button></div></div>`:'';
  $('jn-list').innerHTML=`<h3 class="jn-head">${escape(r.r===99?r.name:'区域'+r.r+' · '+r.name)}</h3>`+launchBar+r.items.map((i,x)=>{const dn=isDn(i),k=jnKey(i),pt=i.id&&byId.get(i.id),ex=open.has(k);
   return `<div class="jn-row${dn?' done':''}${i===nx?' next':''}" data-k="${escape(k)}"><button class="jn-main" data-x="${x}"><img src="/assets/icons/${JN_ICON[i.k]}.png?v=${ASSET_V}" alt=""><span>${escape(i.t)}<small>${JN_KIND[i.k]}${i===nx?' · 下一步':''}${i.id&&window.hasShrineViz&&window.hasShrineViz(i.id)?' · 2.5D 图解':''}${!pt&&ext(i).length?` · ${ext(i).length} 条要点 ${ex?'▴':'▾'}`:''}</small></span></button><button class="jn-check${dn?' on':''}" data-c="${x}" aria-pressed="${dn}" aria-label="${dn?'取消完成':'标记完成'}">${dn?'✓':''}</button></div>`+(ex&&ext(i).length?`<ul class="jn-sub">${ext(i).map(s=>`<li>${escape(s)}</li>`).join('')}</ul>`:'')}).join('');
  if($('jn-open-step-hud'))$('jn-open-step-hud').onclick=()=>{closePanel();if(document.documentElement.classList.contains('embed-mode')&&window.webkit?.messageHandlers?.ns2Overlay){window.webkit.messageHandlers.ns2Overlay.postMessage({type:'openRoutePanel',regionId:r.r})}else{window.StepGuide.openRegion(r.r)}};if($('jn-gsi-diag')&&sgReg?.diagramKey)$('jn-gsi-diag').onclick=()=>window.openDiagramModal&&window.openDiagramModal(sgReg.diagramKey);
  $('jn-list').querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const i=r.items[+b.dataset.x],pt=i.id&&byId.get(i.id);if(pt){setLayer(pt.layer);state.follow=false;$('follow').classList.remove('selected');map.setView([pt.lat,pt.lng],5);openPoint(pt);return}if(!ext(i).length)return;const k=jnKey(i);open.has(k)?open.delete(k):open.add(k);drawList(k)});
  $('jn-list').querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const i=r.items[+b.dataset.c],k=jnKey(i);manual.has(k)?manual.delete(k):manual.add(k);jnSave(manual);drawTotal();drawRegions();drawList(k)});
  if(focusKey){const el=[...$('jn-list').querySelectorAll('.jn-row')].find(e=>e.dataset.k===focusKey);if(el)el.scrollIntoView({block:'center'})}
 };
 $('jn-next').onclick=()=>{const [r,i]=firstUndone();if(!r){toast('已经走完全部历程');return}cur=r.r;try{localStorage.setItem('totk-journey-region',cur)}catch(e){}drawRegions();drawList(jnKey(i))};
 drawTotal();drawRegions();drawList();
}
