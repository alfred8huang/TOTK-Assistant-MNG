'use strict';
const $=id=>document.getElementById(id);
let graphics={},pictureDirty=false,applyingPicture=false;
let service={},game={},nativeInfo={},refreshTimer,refreshing=false,activePage='home',nativeReady=false,dirty=false,launchTimer;
const pageNames={home:'冒险首页',settings:'启动设置',devices:'设备连接',resources:'离线资源',save:'随身神手通',cheats:'金手指'};
const languages={'zh-Hans':'简体中文','zh-Hant':'繁體中文','en-US':'English',ja:'日本語',ko:'한국어',fr:'Français',de:'Deutsch',es:'Español',it:'Italiano',nl:'Nederlands',ru:'Русский','pt-BR':'Português (Brasil)'};
function native(action,more={}){const handler=window.webkit?.messageHandlers?.companion;if(!handler)return false;handler.postMessage({action,...more});return true}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,5500)}
function go(page){if(!pageNames[page])page='home';activePage=page;for(const section of document.querySelectorAll('.page'))section.hidden=section.id!=='page-'+page;for(const button of document.querySelectorAll('[data-page]'))button.classList.toggle('active',button.classList.contains('nav')&&button.dataset.page===page);$('breadcrumb').textContent=pageNames[page];history.replaceState(null,'','#'+page);window.scrollTo(0,0);if(page==='devices')refresh();if(page==='resources')refreshOffline();window.dispatchEvent(new Event('companion-page'))}
for(const button of document.querySelectorAll('[data-page]'))button.onclick=()=>go(button.dataset.page);
document.querySelector('.brand').onclick=event=>{event.preventDefault();go('home')};
for(const button of document.querySelectorAll('[data-open]'))button.onclick=()=>{location.href=button.dataset.open==='guide'?'/?panel=guide':'/'};
for(const button of document.querySelectorAll('[data-native]'))button.onclick=()=>{if(!native(button.dataset.native))toast('请在王国之泪助手应用中使用这个功能。')};
for(const button of document.querySelectorAll('[data-reveal]'))button.onclick=()=>{if(!native('reveal',{target:button.dataset.reveal}))toast('请在助手应用中打开本地文件夹。')};
function showSavedSettings(settings){const s=settings||{};$('summary-resolution').textContent=s.resolution?s.resolution.replace('x',' × '):'—';$('summary-fps').textContent=s.fps?s.fps+' FPS':'—';$('summary-language').textContent=languages[s.language]||s.language||'—';if(!dirty)for(const key of ['resolution','fps','fpslock','language'])if(s[key])$(key).value=s[key]}
window.receiveNative=info=>{nativeReady=true;nativeInfo=info;showSavedSettings(info.settings);$('game-path').textContent=info.game_path;$('save-directory').textContent=info.save_directory||'尚未选择';$('save-file').textContent=info.save_file||'尚未找到存档';$('cache-path').textContent=info.cache_path;
 $('game-found').textContent=!info.game_found?'请选择游戏':info.game_trusted?(info.game_hash_locked?'已确认游戏':'已找到游戏'):'需要确认';$('game-found').classList.toggle('neutral',!info.game_found||!info.game_trusted);
 $('trust-game').hidden=!info.game_found||(info.game_trusted&&info.game_hash_locked);
 $('game-note').textContent=!info.game_found?'没有找到游戏。构建好游戏后，用“选择游戏…”指向它。':!info.game_trusted?'游戏程序和上次确认的不同（例如重新构建过）。确认无误后点“确认这是我的游戏”。':info.component?'启动前会核对游戏版本与你确认过的程序。':'当前助手没有地图连接组件：可以启动游戏，但实时位置和控制台要等组件重建后才能用。';
 $('save-settings').disabled=false;$('settings-note').textContent=dirty?'设置已修改，保存后下次启动生效。':'已读取保存的设置。';$('start-game').disabled=!!info.starting||!info.game_found;for(const button of document.querySelectorAll('[data-native],[data-reveal]'))button.disabled=false;
 if(info.starting){$('start-game').textContent='正在打开游戏…';$('launch-hint').textContent='正在使用已保存的设置启动游戏。'}else{clearTimeout(launchTimer);renderGame()}if(info.notice)toast(info.notice);renderHome()};
$('settings-form').onchange=()=>{dirty=true;$('settings-note').textContent='设置已修改，保存后下次启动生效。'};
$('settings-form').onsubmit=event=>{event.preventDefault();if(!nativeReady){toast('请在助手应用中保存启动设置。');return}const settings=Object.fromEntries(['resolution','fps','fpslock','language'].map(key=>[key,$(key).value]));dirty=false;$('save-settings').disabled=true;if(!native('save-settings',{settings})){$('save-settings').disabled=false;toast('未连接助手应用，设置尚未保存。')}};
async function post(path,data){const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(6000)});const result=await response.json();if(!response.ok)throw Error(result.error||'操作未完成');return result}
$('start-game').onclick=async()=>{if(native('game'))return;$('start-game').disabled=true;try{const result=await post('/api/launch',{});toast(result.message)}catch(error){toast(error.name==='TimeoutError'?'启动请求超时，请先确认游戏是否已打开，再重试。':error.message)}finally{renderGame()}};
async function copyText(text){if(!text)return;if(native('copy',{text})){toast('访问地址已复制');return}try{await navigator.clipboard.writeText(text);toast('访问地址已复制')}catch{toast('请使用二维码或手动复制地址。')}}
$('copy-url').onclick=()=>copyText(service.urls?.[0]);$('copy-tailscale').onclick=()=>copyText(service.tailscale_urls?.[0]);
for(const box of [$('lan'),$('lan-home')])box.onchange=async()=>{const want=box.checked;$('lan').disabled=$('lan-home').disabled=true;try{service=await post('/api/share',{enabled:want});renderService()}catch(error){toast(error.message);$('lan').checked=$('lan-home').checked=!!service.lan_enabled}finally{$('lan').disabled=$('lan-home').disabled=false}};
$('copy-home').onclick=()=>copyText(service.urls?.[0]);
$('launch-hint').onclick=()=>{if($('launch-hint').dataset.goto)go($('launch-hint').dataset.goto)};
$('rotate').onclick=async()=>{$('rotate').disabled=true;try{service=await post('/api/access/rotate',{});renderService();toast('密码已更换，其他设备需要重新连接。')}catch(error){toast(error.message)}finally{$('rotate').disabled=false}};
function renderService(){const on=!!service.lan_enabled,url=service.urls?.[0];$('lan').checked=on;$('url').textContent=on?(url||'未找到局域网地址，请先连接网络。'):'局域网访问已关闭';$('code').textContent=service.access_code?service.access_code.slice(0,4)+' '+service.access_code.slice(4):'—';const qrOn=!!(on&&url);$('qr').hidden=!qrOn;$('qr-off').hidden=qrOn;$('qr-off').textContent=on?'等待网络地址':'共享已关闭';if(qrOn&&$('qr').dataset.url!==url){$('qr').src='/api/share-qr?'+Date.now();$('qr').dataset.url=url}$('copy-url').disabled=!qrOn;$('share-hint').textContent=on?'Mac 需保持开机，助手服务需保持运行。公共 Wi-Fi 可能限制设备互访。':'共享已关闭。这台 Mac 上仍可使用地图。';const ts=service.tailscale_urls?.[0];$('tailscale-row').hidden=!(on&&ts);$('tailscale-url').textContent=ts||'';$('service-label').textContent='本地地图服务已就绪';$('service-dot').classList.add('online');renderHome()}
function renderGame(){const live=game.status==='live';const running=live||game.game_running||game.status==='no_player'||game.idle;$('status').classList.toggle('live',live);$('status').querySelector('span').textContent=live?'游戏已连接':game.idle?'游戏运行中 · 节能待机':game.status==='no_player'?'组件已连接 · 等待读档':running?'游戏运行中 · 等待组件':'等待开始冒险';if(nativeInfo.starting)return;$('start-game').disabled=nativeReady&&!nativeInfo.game_found&&!running;$('start-game').innerHTML=(running?'返回游戏':'启动游戏')+'<svg><use href="#i-arrow"/></svg>';$('launch-hint').textContent=nativeReady&&!nativeInfo.game_found&&!running?'还没有找到游戏，可以在“启动设置”中选择。':live?'地图已连接，随时打开实时地图。':game.idle?'打开地图后，位置同步会自动恢复。':running?(game.message||'进入游戏并读取存档，地图会自动连接。'):'启动后选择存档，地图会自动连接。';const coords=[game.x,game.z,game.y];$('position').textContent=live&&coords.every(Number.isFinite)?`林克位置　${Math.round(game.x)}　${Math.round(-game.z)}　${Math.round(game.y)}`:'天空 · 地表 · 地底';renderHome()}
async function refresh(){clearTimeout(refreshTimer);if(document.hidden||window.companionSuspended||refreshing)return;refreshing=true;try{const fetchJson=async path=>{const response=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(3500)});if(!response.ok)throw Error('服务不可用');return response.json()};const [s,g,p]=await Promise.all([fetchJson('/api/service'),fetchJson('/api/state?view=launcher'),fetchJson('/api/graphics')]);service=s;game=g;graphics=p;renderService();renderGame();renderGraphics()}catch{$('service-label').textContent='本地服务尚未就绪';$('service-dot').classList.remove('online');$('status').querySelector('span').textContent='等待本地服务';$('lan').disabled=true;$('copy-url').disabled=true;$('rotate').disabled=true;$('apply-picture').disabled=true;$('picture-chip').textContent='等待画质状态';return}finally{refreshing=false;if(!document.hidden&&!window.companionSuspended)refreshTimer=setTimeout(refresh,5000)}$('lan').disabled=false;$('rotate').disabled=!service.access_code}
window.setCompanionVisible=visible=>{window.companionSuspended=!visible;if(visible)refresh();else clearTimeout(refreshTimer)};
document.addEventListener('visibilitychange',()=>window.setCompanionVisible(!document.hidden));

function renderGraphics(){
 const known=['off','metalfx','native-2k'].includes(graphics.mode);
 $('picture-chip').textContent=(graphics.connected?'当前画质 · ':graphics.game_running?'画质 · ':'下次启动 · ')+graphics.label;
 $('graphics-status').textContent=graphics.connected?'与游戏同步':graphics.game_running?'需从助手启动':'下次启动生效';
 $('apply-picture').textContent=graphics.connected?'应用到当前游戏':'保存画质模式';
 $('apply-picture').disabled=applyingPicture||(graphics.game_running&&!graphics.can_switch);
 if(!pictureDirty&&known)$('picture-mode').value=graphics.mode;
 $('graphics-note').textContent=applyingPicture?'正在等待游戏确认…':graphics.connected?'当前游戏：'+graphics.label+'。游戏内按 3 切换后，这里会自动更新。':graphics.game_running?'请保存退出后，从助手启动一次，启用双向切换。':'保存后，下次启动游戏时生效。游戏内按 3 可继续切换。';
}
$('picture-mode').onchange=()=>{pictureDirty=true};
$('apply-picture').onclick=async()=>{
 const mode=$('picture-mode').value;applyingPicture=true;renderGraphics();
 try{const result=await post('/api/graphics',{mode});pictureDirty=false;toast(result.message);await refresh()}
 catch(error){toast(error.name==='TimeoutError'?'画质请求超时，尚未确认，请等待状态刷新后再试。':error.message)}
 finally{applyingPicture=false;renderGraphics()}
};

// ---- 离线资源 ----
let offline={},offlineTimer;
const fmt=n=>Number(n||0).toLocaleString('zh-CN');
async function refreshOffline(){clearTimeout(offlineTimer);try{const r=await fetch('/api/offline',{cache:'no-store'});offline=await r.json();renderOffline()}catch{}finally{const busy=offline.job?.running;if(!document.hidden&&(busy||activePage==='resources'))offlineTimer=setTimeout(refreshOffline,busy?1500:6000)}}
function renderOffline(){if(!offline.tiles)return;const t=offline.tiles,j=offline.job||{};
 for(const b of document.querySelectorAll('[data-mode]'))b.classList.toggle('on',b.dataset.mode===offline.mode);
 $('tiles-desc').textContent=`天空、地表、地底三层，${offline.mode==='full'?'全部 7 级缩放':'前 6 级缩放（最大一级在浏览时缓存）'}，共 ${fmt(t.total)} 张。下载可以中断，下次继续。`;
 $('cache-path').textContent=offline.path;$('offline-size').textContent=offline.size_mb>=1024?(offline.size_mb/1024).toFixed(2)+' GB':offline.size_mb+' MB';
 const tp=t.total?Math.min(100,t.have/t.total*100):0;$('tiles-meter').style.width=tp+'%';
 $('tiles-badge').textContent=`${fmt(t.have)} / ${fmt(t.total)}`;
 $('tiles-note').textContent=j.running?j.message:(j.message||(tp>=99.9?'离线地图已完整保存。':'已保存 '+tp.toFixed(1)+'%；浏览过的区域也会自动缓存。'));
 $('download-tiles').disabled=!!j.running;$('cancel-download').hidden=!j.running;
 $('download-tiles').textContent=t.have>0&&tp<99.9?'继续下载离线地图':tp>=99.9?'检查并补齐':'下载离线地图';
 const L=t.layers||{},row=(a,b,miss)=>`<li${miss?' class="miss"':''}><span>${a}</span><span>${b}</span></li>`;
 $('coverage').innerHTML=['surface','sky','depths'].map((k,i)=>row('底图 · '+['地表','天空','地底'][i],`${fmt(L[k]?.have)} / ${fmt(L[k]?.total)}`,(L[k]?.have||0)<(L[k]?.total||0))).join('');
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=async()=>{try{offline=await post('/api/offline/mode',{mode:b.dataset.mode});renderOffline()}catch(e){toast(e.message)}};
$('download-tiles').onclick=async()=>{try{offline=await post('/api/offline/download',{});renderOffline();refreshOffline()}catch(e){toast(e.message)}};
$('cancel-download').onclick=async()=>{try{await post('/api/offline/cancel',{});refreshOffline()}catch(e){toast(e.message)}};

$('save-settings').disabled=true;for(const button of document.querySelectorAll('[data-native],[data-reveal]'))button.disabled=!window.webkit?.messageHandlers?.companion;
if(!native('info')){$('settings-note').textContent='请在助手应用中读取和保存游戏设置。';$('game-path').textContent='游戏位置在助手应用中管理。'}
go(location.hash.slice(1));refresh();

(async function progressCard(){const rows=$('progress-rows');if(!rows)return;const T=[['shrine','神庙','/assets/icons/shrine.png'],['tower','鸟望台','/assets/icons/tower.png'],['lightroot','破魔之根','/assets/icons/lightroot.png'],['korok','克洛格','/assets/icons/korok.png'],['tear','龙之泪','/assets/icons/tear.png']];
 async function load(){try{const [m,j,pr]=await Promise.all([fetch('/assets/markers.json').then(r=>r.json()),fetch('/api/journal',{cache:'no-store'}).then(r=>r.json()),fetch('/api/progress',{cache:'no-store'}).then(r=>r.json()).catch(()=>({done:{}}))]);
  rows.innerHTML=T.map(([k,n])=>{const all=m.filter(p=>p.type===k),done=all.filter(p=>j[p.id]?.completed||pr.done?.[p.id]).length,pct=all.length?Math.round(done/all.length*100):0;return `<div class="prow"><span class="pname">${n}</span><div class="pbar"><i style="width:${pct}%"></i></div><span class="pnum">${done}/${all.length}</span></div>`}).join('')}catch{rows.textContent='暂时读不到进度'}}
 load();setInterval(()=>{if(!document.hidden)load()},30000)})();

/* ---- 首页易用性:状态点 / 出发前检查 / 手机连接卡(思路:打开就能看到状态和二维码,出问题一步跳到处理页) ---- */
function setDot(name,cls,text){const d=$(name+'-dot'),l=$(name+'-label');if(d)d.className=cls;if(l)l.textContent=text}
function renderHome(){
 const live=game.status==='live',running=live||game.game_running||game.status==='no_player'||game.idle;
 setDot('game',live?'online':running?'warn':'',live?'游戏已连接':running?'游戏运行中 · 等待连接':'游戏未运行');
 setDot('save',!nativeReady?'':nativeInfo.save_file?'online':'warn',!nativeReady?'存档 · 在应用中查看':nativeInfo.save_file?'存档已找到':'未找到存档');
 const on=!!service.lan_enabled,url=service.urls?.[0],qrOn=!!(on&&url);
 $('lan-home').checked=on;$('lan-home').disabled=$('lan').disabled;
 $('url-home').textContent=on?(url||'未找到局域网地址,请先连接网络。'):'局域网访问已关闭';
 $('code-home').textContent=service.access_code?service.access_code.slice(0,4)+' '+service.access_code.slice(4):'—';
 $('copy-home').disabled=!qrOn;$('qr-home').hidden=!qrOn;$('qr-home-off').hidden=qrOn;$('qr-home-off').textContent=on?'等待网络地址':'共享已关闭';
 if(qrOn&&$('qr-home').dataset.url!==url){$('qr-home').src='/api/share-qr?'+Date.now();$('qr-home').dataset.url=url}
 $('phone-hint').textContent=!on?'打开右上角开关后生成二维码。':qrOn?'手机与 Mac 在同一网络,扫码后输入密码。':'连接 Wi-Fi 后会自动出现地址。';
 const more=(service.urls||[]).slice(1),box=$('more-urls');box.hidden=!(on&&more.length);box.replaceChildren();
 if(on&&more.length){const t=document.createElement('p');t.textContent='这台 Mac 有多个网络地址,二维码使用第一个。连不上时可试试:';box.append(t);for(const u of more){const r=document.createElement('div');r.className='copy-row';const c=document.createElement('code');c.textContent=u;const b=document.createElement('button');b.className='secondary small';b.textContent='复制';b.onclick=()=>copyText(u);r.append(c,b);box.append(r)}}
 const items=[];
 if(!nativeReady)items.push(['idle','游戏位置','在王国之泪助手应用里查看','settings']);
 else if(!nativeInfo.game_found)items.push(['bad','游戏位置','还没有找到游戏,点这里去选择','settings']);
 else if(!nativeInfo.game_trusted)items.push(['warn','游戏位置','游戏程序和上次确认的不同,点这里确认','settings']);
 else items.push(['ok','游戏位置','已找到并确认','settings']);
 if(nativeReady&&nativeInfo.game_found)items.push([nativeInfo.component?'ok':'warn','地图连接组件',nativeInfo.component?'已就绪,实时位置与控制台可用':'未检测到:能启动游戏,但实时位置和控制台不可用','settings']);
 items.push([nativeReady?(nativeInfo.save_file?'ok':'warn'):'idle','存档',nativeReady?(nativeInfo.save_file?'已找到最新存档':'还没找到存档(不影响启动)'):'在应用里查看','save']);
 items.push([service.urls?'ok':'idle','本地地图服务',service.urls?'已就绪':'正在启动','devices']);
 const list=$('checklist');list.replaceChildren();
 for(const [cls,name,note,page] of items){const li=document.createElement('li'),b=document.createElement('button');b.className=cls;const m=document.createElement('span');m.className='mark';m.textContent=cls==='ok'?'✓':cls==='idle'?'·':'!';const w=document.createElement('span'),s=document.createElement('strong'),n=document.createElement('small');s.textContent=name;n.textContent=note;w.append(s,n);b.append(m,w);b.onclick=()=>go(page);li.append(b);list.append(li)}
 const todo=items.filter(i=>i[0]==='bad'||i[0]==='warn').length;
 $('ready-badge').textContent=!nativeReady?'浏览器中查看':todo?`${todo} 项需要处理`:'全部就绪';$('ready-badge').classList.toggle('neutral',!!todo||!nativeReady);
 const hint=$('launch-hint'),need=nativeReady&&nativeInfo.game_found&&!nativeInfo.game_trusted&&!running&&!nativeInfo.starting;
 hint.classList.toggle('link',need);if(need){hint.textContent='游戏程序和上次确认的不同,点这里去启动设置确认。';hint.dataset.goto='settings'}else delete hint.dataset.goto;
}
