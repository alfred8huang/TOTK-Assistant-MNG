(function(){
const hud=document.getElementById('hud');if(!hud)return;
const narrow=matchMedia('(max-width:600px)').matches;
let collapsed=false;try{const v=localStorage.getItem('hud-collapsed');collapsed=v===null?narrow:v==='1'}catch(e){collapsed=narrow}
function apply(){hud.classList.toggle('collapsed',collapsed)}
apply();
hud.addEventListener('click',e=>{if(e.target.closest('#hud-progress-body > div:first-child')){collapsed=!collapsed;try{localStorage.setItem('hud-collapsed',collapsed?'1':'0')}catch(_){}apply()}});
const lang=(()=>{try{return localStorage.getItem('lang')==='en'?'en':'zh'}catch(e){return'zh'}})();
hud.querySelectorAll('#hud-lang button').forEach(b=>{b.classList.toggle('on',b.dataset.lang===lang);b.onclick=()=>{if(b.dataset.lang===lang)return;try{localStorage.setItem('lang',b.dataset.lang)}catch(e){}location.reload()}});
const t=document.getElementById('hud-labels');
function sync(){t.classList.toggle('on',!!state.showLabels);t.setAttribute('aria-checked',!!state.showLabels)}
sync();
t.onclick=()=>{state.showLabels=!state.showLabels;try{localStorage.setItem('totk-labels',state.showLabels?'on':'off')}catch(e){}drawPoints(true);sync();const p=document.getElementById('labels-toggle');if(p){p.classList.toggle('on',state.showLabels);p.setAttribute('aria-checked',state.showLabels)}};

// 隐藏/呼出:卡片向左滑出,屏幕边缘留一个玻璃把手
let hidden=false;try{hidden=localStorage.getItem('hud-hidden')==='1'}catch(e){}
const tab=document.createElement('button');tab.id='hud-tab';tab.setAttribute('aria-label','显示探索进度');tab.innerHTML='<b>进度</b>';document.body.appendChild(tab);
const x=document.createElement('button');x.id='hud-hide';x.setAttribute('aria-label','隐藏探索进度');x.innerHTML='<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>';hud.appendChild(x);
function vis(){hud.classList.toggle('away',hidden);tab.classList.toggle('show',hidden);try{localStorage.setItem('hud-hidden',hidden?'1':'0')}catch(e){}}
x.onclick=()=>{hidden=true;vis()};tab.onclick=()=>{hidden=false;vis()};vis();
try{renderProgressSummary()}catch(e){}
setTimeout(()=>{try{renderProgressSummary()}catch(e){}},1500);
})();
