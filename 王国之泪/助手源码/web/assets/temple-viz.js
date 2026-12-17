// 神殿立体模型：纯代码 WebGL，几何来自游戏碰撞数据（assets/dungeon-*.json，由提取脚本生成）。
// 数据：assets/temple-viz.json（书里的条目按机关 hash 对应）。入口：window.renderTempleViz(id, box)。
(function(){
if(window.renderTempleViz)return;
const ver=()=>typeof ASSET_V!=='undefined'?ASSET_V:Date.now();
const cache={};
const getJSON=u=>cache[u]||(cache[u]=fetch('assets/'+u+'?v='+ver()).then(r=>{if(!r.ok)throw new Error(u);return r.json()}));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const FLOORS=[['B3','B3'],['B2','B2'],['B1','B1'],['1F','1 楼'],['2F','2 楼'],['3F','3 楼'],['4F','4 楼'],['5F','5 楼'],['6F','6 楼'],['7F','7 楼'],['其他','上层/甲板']];
const FLOOR_NAMES=Object.fromEntries(FLOORS);
const FCOL={B3:[.36,.33,.76],B2:[.30,.48,.85],B1:[.20,.72,.66],'1F':[.86,.72,.36],
 '2F':[.70,.57,.87],'3F':[.89,.54,.36],'4F':[.35,.67,.88],'5F':[.57,.75,.40],
 '6F':[.86,.45,.55],'7F':[.66,.50,.85],'其他':[.62,.67,.74]};
// 机关类型 → [中文名, 颜色, 默认显示的图层]
const TYPES={
 lock:['锁','#dfd2a0',1],chest:['宝箱','#4cfeaa',1],updraft:['上升气流','#7fd6ff',1],laser:['激光','#ff6b6b',1],
 door:['门/闸门','#b6c2cc',0],jump_platform:['跳台','#8be07a',0],boss_entrance:['Boss 入口','#c9a7ff',1],lid:['顶盖','#7fd6ff',1],
 terminal:['终端','#ffffff',1],teleport:['传送点','#6aa8ff',1],mechanism:['其他机关','#8394a3',0],ice_obstacle:['冰障碍','#bfe8ff',0],
 boss:['Boss','#c9a7ff',1],boss_barrier:['Boss 屏障','#c9a7ff',0],
 water_faucet:['水龙头','#6aa8ff',0],water_pipe:['水管','#6aa8ff',0],water_gate:['水闸','#6aa8ff',1],water_bucket:['水桶','#6aa8ff',0],
 waterfall:['瀑布','#9fd3ff',0],fire_trap:['火焰陷阱','#ff9a4d',0],floating_platform:['浮空平台','#8be07a',0],puzzle_ball:['谜题球','#e0a86a',0],
 rotating_puzzle:['旋转谜题','#e0a86a',0],electrical_mechanism:['电力机关','#ffe066',0],sludge_obstacle:['淤泥障碍','#7a5c8a',0],
 bubble_emitter:['气泡','#9fd3ff',0],lock_housing:['锁外壳','#dfd2a0',0],gate_fastener:['闸门扣','#b6c2cc',0],boss_arena_sludge:['Boss 场淤泥','#7a5c8a',0],checkpoint:['检查点','#ffffff',0],
 minecart:['矿车','#ffa468',0],rail:['轨道和转轨机关','#d99b66',0],rock:['可口岩','#f76c69',0],water_pump:['放水栓','#63ccfa',0],
 mirror:['镜子','#b7e9ff',0],light:['光源和受光机关','#ffe59b',0],lift:['升降台','#81d8c1',0],nest:['吉波得巢','#db88bf',0],
 construct_part:['魔像零件与箱体','#7ce8bd',1],objective:['剧情调查点','#ffe08a',1],loot_enemy:['敌人掉落宝箱','#4cfeaa',0]
};
const HIDE_ALWAYS=new Set(['laser_emitter']);

const CSS=`
.tv{margin:0 0 18px}
.tv h3{margin:16px 0 8px}
.tv-intro{color:#9eacb9;font-size:14px;line-height:1.7;margin:0 0 10px}
.tv-bar{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;align-items:center}
.tv-bar button{border:1px solid #283b4a;background:#132333;color:#eff5f6;border-radius:8px;padding:6px 10px;font-size:13px;cursor:pointer}
.tv-bar button.on{background:#29445e;border-color:#b9a165;color:#fff}
.tv-bar .tv-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;vertical-align:baseline}
.tv-wrap{position:relative;width:100%;height:380px;border:1px solid #283b4a;border-radius:12px;background:#06121e;overflow:hidden}
.tv-wrap canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.tv-wrap .tv-top{touch-action:none;cursor:grab}
.tv-wrap .tv-top:active{cursor:grabbing}
.tv-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#9eacb9;font-size:14px;padding:20px;text-align:center}
.tv-hint{color:#9eacb9;font-size:12px;margin:4px 2px 0}
.tv-wrap.tv-holo::after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(120,200,255,.05) 0 1px,transparent 1px 3px),radial-gradient(ellipse at 50% 45%,transparent 55%,rgba(0,8,16,.55) 100%)}
.tv-wrap.tv-full{position:fixed;inset:0;z-index:99990;height:100%;border-radius:0;border:0}
.tv-wrap canvas.tv-mini{inset:auto;left:10px;bottom:10px;width:112px;height:112px;pointer-events:none;border:1px solid #1d5b78;border-radius:14px;background:rgba(3,14,24,.72)}
.tv-hud{position:absolute;left:10px;top:10px;max-width:70%;padding:7px 11px;border:1px solid #1d5b78;border-radius:12px;background:rgba(3,14,24,.72);color:#bfefff;font-size:13px;line-height:1.5;cursor:pointer;z-index:2}
.tv-hud small{color:#8fc7dc;font-size:12px}.tv-hud .tv-off{color:#7f98a6}
.tv-q{display:none;position:absolute;right:10px;top:10px;gap:6px;z-index:3}
.tv-wrap.tv-full .tv-q{display:flex}
.tv-q button{border:1px solid #1d5b78;background:rgba(3,14,24,.8);color:#eff5f6;border-radius:8px;padding:8px 12px;font-size:14px;cursor:pointer}
.tv-q button.on{background:#29445e;border-color:#b9a165}
.tv-q button:disabled{opacity:.4}
.tv-compact{margin:0}
.tv-compact .tv-pre,.tv-compact .tv-intro,.tv-compact h3,.tv-compact .tv-hint,.tv-compact .tv-cut,.tv-compact #tv-layers,.tv-compact #tv-locks,.tv-compact #tv-lock-body,.tv-compact .tv-nc,.tv-compact .tv-card,.tv-compact .tv-tells{display:none}
.tv-compact .tv-wrap{height:calc(100% - 96px)}
.tv-compact .tv-bar{margin:6px 0 0}
.tv-compact .tv-sel{min-height:0;margin:6px 0 0;padding:6px 10px;font-size:13px}
.tv-sep{width:1px;height:22px;background:#283b4a;margin:0 4px}
.tv-bar button:disabled{opacity:.4;cursor:default}
.tv-cut{display:flex;align-items:center;gap:10px;margin:8px 0;font-size:13px;color:#cfe3ee}
.tv-cut input{flex:1}
.tv-sel{border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:10px 12px;margin:10px 0;background:rgba(255,255,255,.08);-webkit-backdrop-filter:blur(16px) saturate(1.5);backdrop-filter:blur(16px) saturate(1.5);font-size:14px;line-height:1.7;min-height:44px}
.tv-sel b{color:#f4d98c}
.tv-sel .soft{margin-left:8px}
.tv-chip{display:inline-block;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#e6f2f8;border-radius:999px;padding:2px 10px;font-size:12px;margin:0 4px 4px 0}
.tv-steps li.on{background:#ffd16622;border-radius:6px}
.tv-h5{margin:12px 0 2px;font-size:13px;color:#ffd166}
.tv-wps{list-style:none;margin:4px 0 0;padding:0}
.tv-wps li{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;cursor:pointer;font-size:14px}
.tv-wps li.on{background:#ffd16626}
.tv-wps li b{flex:none;width:22px;height:22px;border-radius:50%;background:#ffd166;color:#06121e;display:flex;align-items:center;justify-content:center;font-size:12px}
.tv-wps li small{margin-left:auto;color:#8fa6b3;font-size:12px}
.tv-steps{margin:6px 0 0;padding-left:1.4em;line-height:1.85;font-size:15px}
.tv-card{border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:12px 14px;margin:10px 0;background:linear-gradient(155deg,rgba(255,255,255,.10),rgba(255,255,255,.03)),rgba(12,28,42,.36);box-shadow:inset 0 1px 0 rgba(255,255,255,.22)}
.tv-card h4{margin:0 0 6px;color:#f4d98c;font-size:15px}
.tv-weak{color:#4cfeaa}
.tv-tells{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}
.tv-tell{border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:10px;background:rgba(255,255,255,.07);font-size:13.5px;line-height:1.6}
.tv-tell svg{width:100%;height:96px;display:block;margin-bottom:6px}
.tv-nc{color:#c4d6e2;font-size:13px;line-height:1.7}
.tv-pre{border:1px solid rgba(255,255,255,.24);border-radius:18px;padding:12px 14px;margin:0 0 14px;background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.04) 55%,rgba(255,255,255,.09)),rgba(14,32,48,.34);-webkit-backdrop-filter:blur(20px) saturate(1.7);backdrop-filter:blur(20px) saturate(1.7);box-shadow:inset 0 1px 0 rgba(255,255,255,.32),0 8px 24px rgba(0,0,0,.22)}
.tv-pre summary{cursor:pointer;font-weight:700;color:#f7e2a2;font-size:14.5px;list-style:none;display:flex;align-items:center;gap:6px;text-shadow:0 1px 3px rgba(0,0,0,.4)}
.tv-pre summary::-webkit-details-marker{display:none}
.tv-pre-trig{margin:8px 0 6px;color:#edf5fa;font-size:13px;line-height:1.65}
.tv-pre-prep{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0 8px}
.tv-pre-list{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:7px}
.tv-pre-list li{display:flex;align-items:flex-start;gap:9px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);font-size:13px;line-height:1.55}
.tv-pre-list li b{flex:none;width:22px;height:22px;border-radius:50%;background:linear-gradient(160deg,#7df5ce,#35d6ad);color:#06121e;display:flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:700;margin-top:1px}
.tv-pre-list li .tv-pre-txt{flex:1;min-width:0}
.tv-pre-list li .tv-pre-txt strong{display:block;color:#fbf8ef;font-size:13px;font-weight:600;margin-bottom:2px}
.tv-pre-list li .tv-pre-txt span{display:block;color:rgba(232,243,250,.86);font-size:12px;line-height:1.5}
.tv-pre-actions{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.tv-legend{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 2px;font-size:11.5px;color:#b8cddb}
.tv-legend span{display:inline-flex;align-items:center;gap:4px}
.tv-legend i{display:inline-block;width:12px;height:3px;border-radius:2px}
@media (prefers-reduced-motion:no-preference){
 .tv-ring{transform-box:fill-box;transform-origin:center;animation:tvring 1.6s ease-in infinite}
 .tv-ring2{animation-delay:.8s}
 .tv-sway{transform-box:fill-box;transform-origin:center;animation:tvsway 2.2s ease-in-out infinite alternate}
 .tv-up{animation:tvup 2s linear infinite}
}
@keyframes tvring{0%{transform:scale(1);opacity:.9}100%{transform:scale(.12);opacity:.1}}
@keyframes tvsway{0%{transform:translateX(-10px)}100%{transform:translateX(10px)}}
@keyframes tvup{0%{transform:translateY(24px);opacity:0}30%{opacity:1}100%{transform:translateY(-34px);opacity:0}}
`;
function injectCSS(){if(document.getElementById('tv-css'))return;const s=document.createElement('style');s.id='tv-css';s.textContent=CSS;document.head.appendChild(s)}

const TELL_SVG={
 portal:`<svg viewBox="0 0 160 96"><circle class="tv-ring" cx="80" cy="48" r="38" fill="none" stroke="#9b7bff" stroke-width="3"/><circle class="tv-ring tv-ring2" cx="80" cy="48" r="38" fill="none" stroke="#c9b8ff" stroke-width="2"/><circle cx="80" cy="48" r="7" fill="#9b7bff"/><text x="80" y="90" fill="#eff5f6" font-size="12" text-anchor="middle">脚下出现 → 按 A A</text></svg>`,
 tornado:`<svg viewBox="0 0 160 96"><g fill="none" stroke="#7fd6ff" stroke-width="3" stroke-linecap="round"><ellipse class="tv-sway" cx="80" cy="18" rx="44" ry="8"/><ellipse class="tv-sway" style="animation-delay:.3s" cx="80" cy="36" rx="34" ry="7"/><ellipse class="tv-sway" style="animation-delay:.6s" cx="80" cy="53" rx="24" ry="6"/><ellipse class="tv-sway" style="animation-delay:.9s" cx="80" cy="69" rx="14" ry="5"/></g><text x="80" y="92" fill="#eff5f6" font-size="12" text-anchor="middle">找缺口 / 升高</text></svg>`,
 sludge:`<svg viewBox="0 0 160 96"><g fill="#7a5c8a"><rect class="tv-sway" x="50" y="26" width="60" height="34" rx="6"/><circle class="tv-sway" style="animation-delay:.4s" cx="46" cy="54" r="10"/><circle class="tv-sway" style="animation-delay:.8s" cx="116" cy="54" r="10"/></g><path d="M20 80 Q80 56 140 80" fill="none" stroke="#4cfeaa" stroke-width="3" stroke-dasharray="5 4"/><text x="80" y="92" fill="#eff5f6" font-size="12" text-anchor="middle">朝它跑并跳开 / 泼水</text></svg>`,
 debris:`<svg viewBox="0 0 160 96"><g fill="#8fa3b3"><rect class="tv-up" x="34" y="60" width="9" height="9"/><rect class="tv-up" style="animation-delay:.5s" x="64" y="64" width="12" height="12"/><rect class="tv-up" style="animation-delay:1s" x="98" y="60" width="8" height="8"/><rect class="tv-up" style="animation-delay:1.4s" x="124" y="64" width="11" height="11"/></g><text x="80" y="92" fill="#eff5f6" font-size="12" text-anchor="middle">碎石升空 · 继续贴近</text></svg>`
};
function preQuestHTML(pq){
 if(!pq)return '';
 const prep=(pq.prep||[]).map(x=>`<span class="tv-chip">${esc(x)}</span>`).join('');
 const steps=(pq.approach||[]).map((a,i)=>{const title=a.title||a.t||'';const desc=a.desc||a.d||'';const pos=a.pos||a.p;return `<li><b>${i+1}</b><div class="tv-pre-txt"><strong>${esc(title)}</strong><span>${esc(desc)}</span></div>${pos?`<button class="soft" data-pre-loc="${i}">📍 定位</button>`:''}</li>`;}).join('');
 const hasPos=(pq.approach||[]).some(a=>a.pos||a.p);
 return `<details class="tv-pre" open><summary>🧭 开启前置与抵达路线${pq.quest?' · '+esc(pq.quest):''}</summary>${pq.trigger?`<div class="tv-pre-trig">触发条件：${esc(pq.trigger)}</div>`:''}${prep?`<div class="tv-pre-prep">${prep}</div>`:''}${steps?`<ol class="tv-pre-list">${steps}</ol>`:''}${hasPos?`<div class="tv-pre-actions"><button class="soft" id="tv-pre-all">📍 地图标出全段抵达路线</button></div>`:''}</details>`;
}
function bossHTML(b){
 if(!b)return '';
 const ph=b.phases.map(p=>`<div class="tv-card"><h4>${esc(p.name)}</h4><div>打哪里：<b class="tv-weak">${esc(p.weak)}</b></div><ol class="tv-steps">${p.how.map(h=>`<li>${esc(h)}</li>`).join('')}</ol></div>`).join('');
 const lo=`<div class="tv-card"><h4>推荐配置</h4>${b.loadout.map(l=>`<div><span class="tv-chip">${esc(l.k)}</span>${esc(l.v)}</div>`).join('')}</div>`;
 const tl=`<div class="tv-tells">${b.tells.map(t=>`<div class="tv-tell">${TELL_SVG[t.id]||''}<b>${esc(t.name)}</b><br>${esc(t.answer)}</div>`).join('')}</div>`;
 return `<h3>Boss：${esc(b.name)}</h3>${ph}${lo}<h3>招式预警</h3>${tl}${b.reward?`<p class="tv-nc">通关奖励：${esc(b.reward)}</p>`:''}`;
}

// ===== 矩阵 =====
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]};
const persp=(f,a,n,fa)=>{const t=1/Math.tan(f/2);return [t/a,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0]};
const look=(e,c,u)=>{const z=norm(sub(e,c)),x=norm(cross(u,z)),y=cross(z,x);return {m:[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1],x,y}};
const mul=(a,b)=>{const o=new Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o};
const proj=(m,p)=>{const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];if(w<=1e-4)return null;return [(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w,w]};

const VS=`attribute vec3 aPos;attribute vec3 aNrm;uniform mat4 uVP;uniform vec2 uOff;varying vec3 vN;varying float vZ;varying vec3 vP;void main(){vN=aNrm;vZ=aPos.z;vP=aPos;vec4 p=uVP*vec4(aPos,1.0);p.xy+=uOff*p.w;gl_Position=p;}`;
const FS=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uCol;uniform float uAlpha;uniform float uClip;uniform float uFlat;uniform vec3 uLight;uniform float uHolo;uniform vec3 uEye;uniform vec2 uDepth;uniform float uFade;uniform vec2 uZRange;varying vec3 vN;varying float vZ;varying vec3 vP;
void main(){
 if(vZ>uClip)discard;
 if(uHolo>.5){
  float a=uAlpha;
  if(uFlat<.5){vec3 vd=normalize(uEye-vP);float f=1.0-abs(dot(normalize(vN),vd));a*=.25+1.6*f*f;}
  float d=distance(uEye,vP);a*=clamp(1.35-(d-uDepth.x)/uDepth.y,.3,1.0);
  if(uFade>0.0)a*=clamp(1.0-length(vP.xy)/uFade,0.0,1.0);
  gl_FragColor=vec4(uCol,a);return;
 }
 float k=1.0;if(uFlat<.5){vec3 nrm=normalize(vN);float d1=max(dot(nrm,uLight),0.0);float d2=max(dot(nrm,-uLight),0.0);float hg=mix(.84,1.08,clamp((vZ-uZRange.x)/max(1.0,uZRange.y-uZRange.x),0.0,1.0));k=(.28+.62*d1+.16*d2)*hg;}
 gl_FragColor=vec4(uCol*k,uAlpha);
}`;
// 只留棱线：相邻两面夹角够大、或只属于一个面的边（碰撞网格全画三角边太乱）
function featEdges(tri,tn,minLen,cosT){
 const q=v=>Math.round(v*40),key=p=>q(p[0])+','+q(p[1])+','+q(p[2]),map=new Map();
 const add=(a,b,N)=>{const ka=key(a),kb=key(b);if(ka===kb)return;const k=ka<kb?ka+'|'+kb:kb+'|'+ka,e=map.get(k);if(e)e.n.push(N);else map.set(k,{a,b,n:[N]})};
 for(let i=0;i<tn.length;i++){const N=tn[i];if(Math.abs(N[0])+Math.abs(N[1])+Math.abs(N[2])<.5)continue;const a=tri[i*3],b=tri[i*3+1],c=tri[i*3+2];add(a,b,N);add(b,c,N);add(c,a,N)}
 const out=[];
 for(const e of map.values()){if(Math.hypot(e.a[0]-e.b[0],e.a[1]-e.b[1],e.a[2]-e.b[2])<minLen)continue;if(e.n.length!==2||dot(e.n[0],e.n[1])<cosT)out.push(e.a[0],e.a[1],e.a[2],e.b[0],e.b[1],e.b[2])}
 return out;
}

const BEACON=new Set(['lock','chest','boss_entrance','lid','terminal','objective']);
function Viewer(wrap,geo,T,onPick){
 const glc=wrap.querySelector('.tv-gl'),ov=wrap.querySelector('.tv-top');
 const gl=glc.getContext('webgl',{antialias:true,alpha:false})||glc.getContext('experimental-webgl');
 if(!gl)return null;
 const ctx=ov.getContext('2d');
 // 几何整理：中心化
 const all=[];geo.meshes.forEach(m=>{for(let i=0;i<m.vertices.length;i+=3)all.push(m.vertices[i],m.vertices[i+1],m.vertices[i+2])});
 const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
 for(let i=0;i<all.length;i+=3)for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],all[i+k]);mx[k]=Math.max(mx[k],all[i+k])}
 const C=[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2],R=Math.hypot(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])/2;
 const rel=p=>[p[0]-C[0],p[1]-C[1],p[2]-C[2]];
 // 着色器
 const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
 const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error('link');
 gl.useProgram(pr);
 const L={pos:gl.getAttribLocation(pr,'aPos'),nrm:gl.getAttribLocation(pr,'aNrm')},U=n=>gl.getUniformLocation(pr,n);
 const u={vp:U('uVP'),col:U('uCol'),a:U('uAlpha'),clip:U('uClip'),flat:U('uFlat'),light:U('uLight'),holo:U('uHolo'),eye:U('uEye'),depth:U('uDepth'),fade:U('uFade'),off:U('uOff'),zRange:U('uZRange')};
 // 按楼层分组建缓冲（面、全部三角边、只留棱线的边；tf 供“我在哪层”判断）
 const groups={};
 geo.meshes.forEach(m=>{
  const g=groups[m.floor]||(groups[m.floor]={p:[],n:[],e:[],tri:[],tn:[]});
  const v=m.vertices,ind=m.indices;
  for(let t=0;t<ind.length;t+=3){
   const a=ind[t]*3,b=ind[t+1]*3,c=ind[t+2]*3;
   const P=[[v[a]-C[0],v[a+1]-C[1],v[a+2]-C[2]],[v[b]-C[0],v[b+1]-C[1],v[b+2]-C[2]],[v[c]-C[0],v[c+1]-C[1],v[c+2]-C[2]]];
   const N=norm(cross(sub(P[1],P[0]),sub(P[2],P[0])));
   for(const q of P){g.p.push(q[0],q[1],q[2]);g.n.push(N[0],N[1],N[2])}
   g.e.push(...P[0],...P[1],...P[1],...P[2],...P[2],...P[0]);
   g.tri.push(P[0],P[1],P[2]);g.tn.push(N);
  }
 });
 const buf=(arr)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);return b};
 Object.values(groups).forEach(g=>{
  g.h=featEdges(g.tri,g.tn,R*.05,.35);g.h2=featEdges(g.tri,g.tn,R*.012,.7);
  g.tf=new Float32Array(g.tri.length*3);for(let i=0;i<g.tri.length;i++)g.tf.set(g.tri[i],i*3);
  g.tri=g.tn=null;
  g.bp=buf(g.p);g.bn=buf(g.n);g.be=buf(g.e);g.bh=buf(g.h);g.bh2=buf(g.h2);g.count=g.p.length/3;g.ecount=g.e.length/3;g.hcount=g.h.length/3;g.hcount2=g.h2.length/3;
 });
 // 机关节点
 const nodes=T.nodes;
 // 状态
 const st={yaw:-.75,pitch:.62,zoom:1,tx:0,ty:0,tz:0,floor:'all',sel:null,route:null,path:null,me:null,meInfo:null,holo:false,follow:false,headingUp:false,touched:false,hi:-1,layers:new Set(),clip:mx[2]-C[2]+1};
 Object.entries(TYPES).forEach(([k,v])=>{if(v[2])st.layers.add(k)});
 let W=0,H=0,dpr=1,VP=null,V=null;
 function resize(){dpr=window.devicePixelRatio||1;const r=wrap.getBoundingClientRect();W=r.width;H=r.height;if(!W)return;for(const c of[glc,ov]){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}draw()}
 function camera(){
  const d=R*1.65/st.zoom,cp=Math.cos(st.pitch),sp=Math.sin(st.pitch);
  const tg=[st.tx,st.ty,st.tz],e=[tg[0]+d*cp*Math.cos(st.yaw),tg[1]+d*cp*Math.sin(st.yaw),tg[2]+d*sp];
  V=look(e,tg,[0,0,1]);VP=mul(persp(.7,W/H,Math.max(1,d-R*1.6),d+R*2),V.m);
 }
 const scr=p=>{const q=proj(VP,rel(p));return q?{x:(q[0]*.5+.5)*W,y:(1-(q[1]*.5+.5))*H,w:q[2]}:null};
 function visible(n){return st.layers.has(n.type)&&(st.floor==='all'||n.floor===st.floor||st.sel===n.id)}
 // ===== 全息透视：只描棱线、面几乎透明并发光；底下一块橙色网格地台 =====
 const HOLO=[.26,.82,1],mixc=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 const gridZ=mn[2]-C[2]-3,GE=R*1.12;let gstep=R/7;{const p=Math.pow(10,Math.floor(Math.log10(gstep)));gstep=Math.round(gstep/p)*p||p}
 const gridArr=[];for(let x=-Math.ceil(GE/gstep)*gstep;x<=GE+1e-6;x+=gstep)gridArr.push(x,-GE,gridZ,x,GE,gridZ,-GE,x,gridZ,GE,x,gridZ);
 const gridBuf=buf(gridArr),gridCount=gridArr.length/3;
 function drawHolo(){
  camera();
  gl.viewport(0,0,glc.width,glc.height);gl.clearColor(.016,.05,.09,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
  gl.uniformMatrix4fv(u.vp,false,new Float32Array(VP));gl.uniform1f(u.clip,st.clip);
  const d=R*1.65/st.zoom,cp=Math.cos(st.pitch),sp=Math.sin(st.pitch);
  gl.uniform3f(u.eye,st.tx+d*cp*Math.cos(st.yaw),st.ty+d*cp*Math.sin(st.yaw),st.tz+d*sp);
  gl.uniform2f(u.depth,Math.max(1,d-R),R*2.4);
  gl.enableVertexAttribArray(L.pos);gl.disableVertexAttribArray(L.nrm);gl.vertexAttrib3f(L.nrm,0,0,1);
  gl.uniform1f(u.flat,1);gl.uniform1f(u.fade,GE);gl.uniform2f(u.off,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,gridBuf);gl.vertexAttribPointer(L.pos,3,gl.FLOAT,false,0,0);
  gl.uniform3f(u.col,1,.55,.14);gl.uniform1f(u.a,.55);gl.drawArrays(gl.LINES,0,gridCount);
  gl.uniform1f(u.fade,0);
  const px=2*dpr;
  for(const f of Object.keys(groups)){
   const g=groups[f],on=st.floor==='all'||f===st.floor,base=mixc(FCOL[f]||[.7,.7,.7],HOLO,.55);
   gl.enableVertexAttribArray(L.nrm);
   gl.bindBuffer(gl.ARRAY_BUFFER,g.bp);gl.vertexAttribPointer(L.pos,3,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,g.bn);gl.vertexAttribPointer(L.nrm,3,gl.FLOAT,false,0,0);
   gl.uniform1f(u.flat,0);gl.uniform3f(u.col,base[0],base[1],base[2]);gl.uniform1f(u.a,on?.05:.01);
   gl.drawArrays(gl.TRIANGLES,0,g.count);
   gl.disableVertexAttribArray(L.nrm);gl.vertexAttrib3f(L.nrm,0,0,1);
   gl.bindBuffer(gl.ARRAY_BUFFER,g.bh);gl.vertexAttribPointer(L.pos,3,gl.FLOAT,false,0,0);
   gl.uniform1f(u.flat,1);gl.uniform3f(u.col,base[0],base[1],base[2]);
   const A=on?.34:.035;
   for(const o of [[0,0,1],[1,0,.4],[-1,0,.4],[0,1,.4],[0,-1,.4]]){gl.uniform2f(u.off,o[0]*px/glc.width,o[1]*px/glc.height);gl.uniform1f(u.a,A*o[2]);gl.drawArrays(gl.LINES,0,g.hcount)}
  }
  gl.uniform2f(u.off,0,0);gl.depthMask(true);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);
  overlay();
 }
 // ===== 线稿：淡色填充（每层一个色）+ 干净的深色棱线，被挡住的线不画；没选中的楼层退成半透明影子 =====
 function drawSketch(){
  camera();
  gl.viewport(0,0,glc.width,glc.height);gl.clearColor(.043,.075,.114,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.uniformMatrix4fv(u.vp,false,new Float32Array(VP));gl.uniform1f(u.clip,st.clip);
  const lt=norm([.4,-.5,.8]);gl.uniform3f(u.light,lt[0],lt[1],lt[2]);
  const px=dpr*.8,isOn=f=>st.floor==='all'||f===st.floor;
  const keys=Object.keys(groups).sort((a,b)=>(isOn(a)?0:1)-(isOn(b)?0:1));
  gl.enableVertexAttribArray(L.pos);
  for(const f of keys){
   const g=groups[f],on=isOn(f),c=mixc(FCOL[f]||[.7,.7,.7],[.95,.97,.99],.62);
   gl.enableVertexAttribArray(L.nrm);
   gl.bindBuffer(gl.ARRAY_BUFFER,g.bp);gl.vertexAttribPointer(L.pos,3,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,g.bn);gl.vertexAttribPointer(L.nrm,3,gl.FLOAT,false,0,0);
   gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);
   if(on){gl.disable(gl.BLEND);gl.depthMask(true);gl.uniform1f(u.a,1)}else{gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1f(u.a,.08)}
   gl.uniform1f(u.flat,0);gl.uniform3f(u.col,c[0],c[1],c[2]);gl.drawArrays(gl.TRIANGLES,0,g.count);
   gl.disable(gl.POLYGON_OFFSET_FILL);
   gl.disableVertexAttribArray(L.nrm);gl.vertexAttrib3f(L.nrm,0,0,1);
   gl.bindBuffer(gl.ARRAY_BUFFER,g.bh2);gl.vertexAttribPointer(L.pos,3,gl.FLOAT,false,0,0);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
   gl.uniform1f(u.flat,1);if(on)gl.uniform3f(u.col,.05,.08,.12);else gl.uniform3f(u.col,.7,.82,.92);
   for(const o of [[0,0],[1,0],[0,1]]){gl.uniform2f(u.off,o[0]*px*2/glc.width,o[1]*px*2/glc.height);gl.uniform1f(u.a,on?.9:.12);gl.drawArrays(gl.LINES,0,g.hcount2)}
   gl.uniform2f(u.off,0,0);
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
  overlay();
 }
 const PATH_COL={walk:[1,.84,.42],glide:[.48,.86,1],up:[.30,.98,.66],asc:[.84,.66,1],drop:[1,.54,.44]};
 function drawPath3D(){
  if(!st.path||st.path.length<2)return;
  const buckets={};
  for(let i=1;i<st.path.length;i++){
   const A=rel([st.path[i-1].x,st.path[i-1].y,st.path[i-1].z]),B=rel([st.path[i].x,st.path[i].y,st.path[i].z]),m=st.path[i].m||'walk';
   const key=PATH_COL[m]?m:'walk',segs=buckets[key]||(buckets[key]=[]);
   const steps=m==='glide'?12:6;
   let prev=A;
   for(let k=1;k<=steps;k++){
    const t=k/steps,arc=m==='glide'?Math.sin(t*Math.PI)*Math.hypot(B[0]-A[0],B[1]-A[1])*.14:0;
    const cur=[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t+arc];
    if(k%2===1||m==='walk')segs.push(prev[0],prev[1],prev[2],cur[0],cur[1],cur[2]);
    prev=cur;
   }
  }
  const keys=Object.keys(buckets);if(!keys.length)return;
  if(!st._pb)st._pb=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,st._pb);
  gl.disableVertexAttribArray(L.nrm);gl.vertexAttrib3f(L.nrm,0,0,1);
  gl.uniform1f(u.flat,1);gl.uniform1f(u.clip,1e9);gl.uniform2f(u.off,0,0);gl.uniform1f(u.fade,0);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.lineWidth(2.5);
  for(const k of keys){
   const segs=buckets[k],c=PATH_COL[k];if(!segs.length)continue;
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(segs),gl.DYNAMIC_DRAW);
   gl.vertexAttribPointer(L.pos,3,gl.FLOAT,false,0,0);
   gl.depthFunc(gl.LEQUAL);gl.uniform3f(u.col,c[0],c[1],c[2]);gl.uniform1f(u.a,.95);gl.drawArrays(gl.LINES,0,segs.length/3);
   gl.depthFunc(gl.GREATER);gl.uniform3f(u.col,c[0],c[1],c[2]);gl.uniform1f(u.a,.28);gl.drawArrays(gl.LINES,0,segs.length/3);
  }
  gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);
 }
 function draw(){
  if(!W)return;
  gl.useProgram(pr);gl.uniform1f(u.holo,st.holo?1:0);gl.uniform2f(u.off,0,0);gl.uniform1f(u.fade,0);gl.uniform2f(u.zRange,mn[2]-C[2],mx[2]-C[2]);
  if(st.holo)drawHolo();else drawSketch();
  drawPath3D();
  drawMini();
 }
 // ===== 我在哪：实时位置、楼层识别、小地图 =====
 const FN=FLOOR_NAMES,NEAR=new Set(['lock','chest','boss_entrance','terminal','teleport','lid','boss','objective']);
 const mini=wrap.querySelector('.tv-mini'),mctx=mini&&mini.getContext('2d'),hudEl=wrap.querySelector('.tv-hud'),MS=112;
 let mkey='',onFloor=null,onFollowOff=null;
 function setHandlers(h){onFloor=h.onFloor||null;onFollowOff=h.onFollowOff||null}
 function dropFollow(){if(st.follow){st.follow=false;onFollowOff&&onFollowOff()}}
 function drawMini(){
  if(!mctx)return;
  const md=window.devicePixelRatio||1,hl=st.floor!=='all'?st.floor:(st.meInfo&&st.meInfo.f)||'';
  const key=[st.yaw.toFixed(3),hl,st.me?st.me.x.toFixed(1)+','+st.me.y.toFixed(1)+','+((st.me.h||0)|0):'',md].join('|');
  if(key===mkey)return;mkey=key;
  if(mini.width!==Math.round(MS*md))mini.width=mini.height=Math.round(MS*md);
  mctx.setTransform(md,0,0,md,0,0);mctx.clearRect(0,0,MS,MS);
  const cy=Math.cos(st.yaw),sy=Math.sin(st.yaw),sc=(MS/2-9)/Math.max(1,Math.hypot(mx[0]-mn[0],mx[1]-mn[1])/2);
  // 小地图的“上”=3D 画面里“远离镜头”的方向，随旋转一起转，和大画面对得上
  const tp=(x,y)=>[MS/2+(x*-sy+y*cy)*sc,MS/2-(x*-cy+y*-sy)*sc];
  mctx.lineWidth=1;
  for(const f of Object.keys(groups)){
   const c=mixc(FCOL[f]||[.7,.7,.7],HOLO,.5),h=groups[f].h;
   mctx.strokeStyle=`rgba(${c.map(v=>Math.round(v*255)).join(',')},${hl?(f===hl?.85:.14):.4})`;mctx.beginPath();
   for(let i=0;i<h.length;i+=6){const A=tp(h[i],h[i+1]),B=tp(h[i+3],h[i+4]);mctx.moveTo(A[0],A[1]);mctx.lineTo(B[0],B[1])}
   mctx.stroke();
  }
  if(st.me){
   const r=rel([st.me.x,st.me.y,st.me.z]),P=tp(r[0],r[1]),hd=(st.me.h||0)*Math.PI/180,F=tp(r[0]+Math.sin(hd)*20,r[1]+Math.cos(hd)*20),an=Math.atan2(F[1]-P[1],F[0]-P[0]);
   mctx.fillStyle='#2f9bff';mctx.strokeStyle='#fff';mctx.lineWidth=2;mctx.beginPath();mctx.arc(P[0],P[1],4.5,0,7);mctx.fill();mctx.stroke();
   mctx.fillStyle='#fff';mctx.beginPath();mctx.moveTo(P[0]+Math.cos(an)*15,P[1]+Math.sin(an)*15);mctx.lineTo(P[0]+Math.cos(an+.5)*9,P[1]+Math.sin(an+.5)*9);mctx.lineTo(P[0]+Math.cos(an-.5)*9,P[1]+Math.sin(an-.5)*9);mctx.closePath();mctx.fill();
  }
 }
 // 玩家脚下最近的一层：取 z 不高于该点（容差 4）的最高三角形（坐标是已居中的）
 function floorAt(x,y,z){
  let bz=-1e9,bf=null;
  for(const f in groups){const A=groups[f].tf;
   for(let i=0;i<A.length;i+=9){
    const ax=A[i],ay=A[i+1],bx=A[i+3],by=A[i+4],cx=A[i+6],cy=A[i+7];
    if((x<ax&&x<bx&&x<cx)||(x>ax&&x>bx&&x>cx)||(y<ay&&y<by&&y<cy)||(y>ay&&y>by&&y>cy))continue;
    const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(d)<1e-9)continue;
    const l1=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/d,l2=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/d,l3=1-l1-l2;
    if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;
    const zz=l1*A[i+2]+l2*A[i+5]+l3*A[i+8];
    if(zz<=z+4&&zz>bz){bz=zz;bf=f}
   }}
  return bf?{f:bf,z:bz}:null;
 }
 function setHud(){
  if(!hudEl)return;
  const m=st.me;if(!m){hudEl.innerHTML='<span class="tv-off">未检测到你在这座神殿里</span>';return}
  const fi=st.meInfo&&st.meInfo.f;let near=null,nd=1e9;
  nodes.forEach(n=>{if(!NEAR.has(n.type))return;const d=Math.hypot(n.x-m.x,n.y-m.y,(n.z-m.z)*.6);if(d<nd){nd=d;near=n}});
  hudEl.innerHTML=`<b>● 我在 ${esc(fi?(FN[fi]||fi):'神殿内')}</b> · 高 ${Math.round(m.z-(T.zOffset||0))}`+(near?`<br><small>最近：${esc(near.name)} · ${Math.round(nd)} 米</small>`:'');
 }
 // p = {x,y,z,h}（世界坐标）或 null；返回玩家现在是不是在这座神殿里
 function live(p){
  const was=!!st.me,inside=!!p&&p.x>mn[0]-12&&p.x<mx[0]+12&&p.y>mn[1]-12&&p.y<mx[1]+12&&p.z>mn[2]-45&&p.z<mx[2]+90;
  if(!inside){if(was){st.me=null;st.meInfo=null;setHud();draw()}else if(!hudEl||!hudEl.firstChild)setHud();return false}
  const r=rel([p.x,p.y,p.z]),fa=floorAt(r[0],r[1],r[2]);
  st.me={x:p.x,y:p.y,z:p.z,h:p.h};st.meInfo={f:fa?fa.f:null,gz:fa?fa.z+C[2]:null};
  if(st.follow){
   if(fa&&st.floor!==fa.f){st.floor=fa.f;onFloor&&onFloor(fa.f)}
   if(st.headingUp&&Number.isFinite(p.h)){
    const hd=p.h*Math.PI/180,tyaw=Math.atan2(-Math.cos(hd),-Math.sin(hd));
    let diff=tyaw-st.yaw;while(diff>Math.PI)diff-=Math.PI*2;while(diff<-Math.PI)diff+=Math.PI*2;
    st.yaw+=diff*.28;
   }
   if(!was||Math.hypot(r[0]-st.tx,r[1]-st.ty,r[2]-st.tz)>R*.004)goto({tx:r[0],ty:r[1],tz:r[2],zoom:st.zoom},420);
  }
  setHud();draw();return true;
 }
 function centerMe(){if(!st.me)return;const r=rel([st.me.x,st.me.y,st.me.z]);goto({tx:r[0],ty:r[1],tz:r[2],zoom:Math.max(st.zoom,2)},500)}
 function setFollow(on){
  st.follow=!!on;
  if(!on)st.headingUp=false;
  if(on&&st.me){const fi=st.meInfo&&st.meInfo.f;if(fi&&st.floor!==fi){st.floor=fi;onFloor&&onFloor(fi)}centerMe()}
 }
 function setHeadingUp(on){
  st.headingUp=!!on;
  if(on&&st.me&&Number.isFinite(st.me.h)){const hd=st.me.h*Math.PI/180;st.yaw=Math.atan2(-Math.cos(hd),-Math.sin(hd));draw()}
 }
 function overlay(){
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  const list=[];
  nodes.forEach(n=>{if(!visible(n)||(n.z-C[2])>st.clip+2)return;const s=scr([n.x,n.y,n.z]);if(s)list.push({n,s});n._s=s});
  nodes.forEach(n=>{if(!list.find(o=>o.n===n))n._s=null});
  list.sort((a,b)=>b.s.w-a.s.w);
  for(const {n,s:s0} of list){
   let s=s0;
   if(BEACON.has(n.type)){const t=scr([n.x,n.y,n.z+R*.07]);if(t){const c0=(TYPES[n.type]||['','#cfe3ee'])[1];ctx.save();ctx.globalAlpha=.9;ctx.strokeStyle=c0;ctx.fillStyle=c0;ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(s0.x,s0.y,9,4,0,0,7);ctx.globalAlpha=.25;ctx.fill();ctx.globalAlpha=.9;ctx.stroke();ctx.beginPath();ctx.moveTo(s0.x,s0.y);ctx.lineTo(t.x,t.y);ctx.stroke();ctx.restore();s=t;n._s=t}}
   const col=(TYPES[n.type]||['','#cfe3ee'])[1],dimmed=n.type==='mechanism'||n.type==='door'||n.type==='jump_platform'||n.type==='laser'||n.type==='ice_obstacle';
   ctx.globalAlpha=dimmed?.8:1;
   if(n.type==='updraft'&&n.h){const t=scr([n.x,n.y,n.z+n.h]);if(t){ctx.strokeStyle=col;ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.lineTo(t.x,t.y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(t.x,t.y-6);ctx.lineTo(t.x+5,t.y+3);ctx.lineTo(t.x-5,t.y+3);ctx.closePath();ctx.fill()}}
   if(n.type==='lock'||n.type==='objective'){ctx.fillStyle=col;ctx.beginPath();ctx.arc(s.x,s.y,11,0,7);ctx.fill();ctx.fillStyle='#06121e';ctx.font='bold 13px -apple-system,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n.n??'锁',s.x,s.y+.5)}
   else if(n.type==='chest'){const c={gem:'#4cfeaa',weapon:'#e0a86a',misc:'#cfe3ee',unknown:'#7a8794'}[n.kind]||col;ctx.fillStyle=c;ctx.fillRect(s.x-6,s.y-6,12,12);ctx.fillStyle='#06121e';ctx.font='bold 9px -apple-system,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n.n??'',s.x,s.y+.5)}
   else if(n.type==='lid'||n.type==='boss_entrance'||n.type==='boss'){ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(s.x,s.y-9);ctx.lineTo(s.x+9,s.y);ctx.lineTo(s.x,s.y+9);ctx.lineTo(s.x-9,s.y);ctx.closePath();ctx.fill()}
   else if(n.type==='terminal'||n.type==='teleport'){ctx.strokeStyle=col;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(s.x,s.y,7,0,7);ctx.stroke()}
   else if(n.type==='updraft'){ctx.fillStyle=col;ctx.beginPath();ctx.arc(s.x,s.y,4.5,0,7);ctx.fill()}
   else{ctx.fillStyle=col;ctx.fillRect(s.x-3,s.y-3,6,6)}
   if(st.sel===n.id){ctx.globalAlpha=1;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(s.x,s.y,16,0,7);ctx.stroke()}
  }
  ctx.globalAlpha=1;
  if(st.route){const pts=st.route.map(id=>nodes.find(n=>n.id===id)).filter(Boolean).map(n=>scr([n.x,n.y,n.z])).filter(Boolean);
   if(pts.length>1){ctx.setLineDash([7,5]);ctx.lineWidth=2.5;ctx.strokeStyle='#4cfeaa';ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.stroke();ctx.setLineDash([])}}
  if(st.path&&st.path.length){
   const sp=st.path.map(q=>scr([q.x,q.y,q.z]));
   for(let i=1;i<st.path.length;i++){
    const a=sp[i-1],b=sp[i];if(!a||!b)continue;
    const on=st.hi<0||st.hi===i||st.hi===i-1;
    ctx.globalAlpha=on?1:.35;
    const ang=Math.atan2(b.y-a.y,b.x-a.x),ax=a.x+(b.x-a.x)*.62,ay=a.y+(b.y-a.y)*.62;
    ctx.fillStyle='#ffd166';ctx.beginPath();ctx.moveTo(ax+Math.cos(ang)*8,ay+Math.sin(ang)*8);ctx.lineTo(ax+Math.cos(ang+2.5)*8,ay+Math.sin(ang+2.5)*8);ctx.lineTo(ax+Math.cos(ang-2.5)*8,ay+Math.sin(ang-2.5)*8);ctx.closePath();ctx.fill();
   }
   st.path.forEach((q,i)=>{const c=sp[i];if(!c)return;const on=st.hi===i;
    ctx.globalAlpha=1;ctx.fillStyle=on?'#ffffff':'#ffd166';ctx.beginPath();ctx.arc(c.x,c.y,on?12:9,0,7);ctx.fill();
    ctx.fillStyle='#06121e';ctx.font='bold 11px -apple-system,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(i+1,c.x,c.y+.5);
    if(on||st.hi<0&&(i===0||i===st.path.length-1)){ctx.font='12px -apple-system,sans-serif';const tw=ctx.measureText(q.t).width+10;let lx=Math.max(4,Math.min(W-tw-4,c.x-tw/2)),ly=c.y-26;ctx.fillStyle='#06121ee6';ctx.fillRect(lx,ly-9,tw,18);ctx.fillStyle='#ffe9a8';ctx.textAlign='left';ctx.fillText(q.t,lx+5,ly+.5)}
   });
   ctx.globalAlpha=1;
  }
  // 罗盘方位标（N/E/S/W）
  for(const [lbl,dx,dy,hi] of [['北 N',0,1,1],['东 E',1,0,0],['南 S',0,-1,0],['西 W',-1,0,0]]){
   const cp=scr([C[0]+dx*R*.95,C[1]+dy*R*.95,mn[2]]);
   if(!cp||cp.x<12||cp.x>W-12||cp.y<12||cp.y>H-12)continue;
   ctx.font='bold 11px -apple-system,sans-serif';const tw=ctx.measureText(lbl).width+10;
   ctx.fillStyle=hi?'rgba(20,56,44,.88)':'rgba(6,18,30,.75)';ctx.fillRect(cp.x-tw/2,cp.y-9,tw,18);
   ctx.strokeStyle=hi?'#4cfeaa':'#3b5a73';ctx.lineWidth=1;ctx.strokeRect(cp.x-tw/2,cp.y-9,tw,18);
   ctx.fillStyle=hi?'#98ffc3':'#9eacb9';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(lbl,cp.x,cp.y+.5);
  }
  // 玩家到选中目标的高差引导线
  if(st.me&&st.sel){
   const tn=nodes.find(n=>n.id===st.sel),mc=scr([st.me.x,st.me.y,st.me.z]),tc=tn&&scr([tn.x,tn.y,tn.z]);
   if(mc&&tc){
    ctx.save();ctx.strokeStyle='#4cfeaa';ctx.lineWidth=2;ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(mc.x,mc.y);ctx.lineTo(tc.x,tc.y);ctx.stroke();ctx.setLineDash([]);
    const hd=Math.round(Math.hypot(tn.x-st.me.x,tn.y-st.me.y)),dz=Math.round(tn.z-st.me.z);
    const txt=`${hd}m · ${Math.abs(dz)<3?'同层':(dz>0?'↑ +'+dz:'↓ '+dz)+'m'}`;
    ctx.font='bold 11px -apple-system,sans-serif';const tw=ctx.measureText(txt).width+10,mx2=(mc.x+tc.x)/2,my2=(mc.y+tc.y)/2;
    ctx.fillStyle='rgba(6,18,30,.9)';ctx.fillRect(mx2-tw/2,my2-10,tw,20);ctx.strokeStyle='#4cfeaa';ctx.lineWidth=1;ctx.strokeRect(mx2-tw/2,my2-10,tw,20);
    ctx.fillStyle='#98ffc3';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,mx2,my2+.5);ctx.restore();
   }
  }
  if(st.me){
   const m=st.me,c=scr([m.x,m.y,m.z]),gz=st.meInfo&&st.meInfo.gz!=null?st.meInfo.gz:m.z-R*.05,g=scr([m.x,m.y,gz]);
   const off=!c||c.x<14||c.x>W-14||c.y<14||c.y>H-14||(c.x<MS+14&&c.y>H-MS-14)||(hudEl&&c.x<hudEl.offsetWidth+14&&c.y<hudEl.offsetHeight+14);
   ctx.globalAlpha=1;
   if(off){ // 在画面外：贴边画个箭头，指向我所在的方向
    const r=rel([m.x,m.y,m.z]),v=[r[0]-st.tx,r[1]-st.ty,r[2]-st.tz];
    let sx=dot(v,V.x),sy=-dot(v,V.y);if(Math.abs(sx)+Math.abs(sy)<1e-6){sx=0;sy=-1}
    const k=Math.min((W/2-28)/Math.max(1e-6,Math.abs(sx)),(H/2-28)/Math.max(1e-6,Math.abs(sy))),an=Math.atan2(sy,sx);
    let ax=W/2+sx*k,ay=H/2+sy*k;
    const hb=hudEl?hudEl.offsetHeight+26:0,hr=hudEl?hudEl.offsetWidth+26:0;  // 避开左上提示框和左下小地图
    if(ax<MS+34&&ay>H-MS-34)ay=H-MS-38;
    if(ax<hr&&ay<hb)ay=hb+10;
    ctx.fillStyle='#2f9bff';ctx.strokeStyle='#fff';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(ax+Math.cos(an)*15,ay+Math.sin(an)*15);ctx.lineTo(ax+Math.cos(an+2.4)*12,ay+Math.sin(an+2.4)*12);ctx.lineTo(ax+Math.cos(an-2.4)*12,ay+Math.sin(an-2.4)*12);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.font='bold 12px -apple-system,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText('我',ax-Math.cos(an)*13,ay-Math.sin(an)*13);
   }else{
    if(g){ // 脚下的地面圈 + 垂线，看得出我站在哪一层
     ctx.strokeStyle='#2f9bff';ctx.lineWidth=1.5;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(g.x,g.y);ctx.stroke();ctx.setLineDash([]);
     ctx.fillStyle='rgba(47,155,255,.22)';ctx.beginPath();ctx.ellipse(g.x,g.y,17,6.5,0,0,7);ctx.fill();ctx.stroke();
    }
    const hd=(m.h||0)*Math.PI/180,f=scr([m.x+Math.sin(hd)*6,m.y+Math.cos(hd)*6,m.z]);
    ctx.fillStyle='rgba(3,14,24,.88)';ctx.beginPath();ctx.arc(c.x,c.y,15,0,7);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='#2f9bff';ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(c.x,c.y,8,0,7);ctx.fill();ctx.stroke();
    if(f){const an=Math.atan2(f.y-c.y,f.x-c.x);ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(c.x+Math.cos(an)*26,c.y+Math.sin(an)*26);ctx.lineTo(c.x+Math.cos(an+.45)*17,c.y+Math.sin(an+.45)*17);ctx.lineTo(c.x+Math.cos(an-.45)*17,c.y+Math.sin(an-.45)*17);ctx.closePath();ctx.fill()}
    ctx.font='bold 12px -apple-system,sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillStyle='#fff';ctx.fillText('我',c.x,c.y-30);
   }
  }
  ctx.textBaseline='alphabetic';
 }
 // 交互：单指/左键旋转（松手有惯性）；双指捏合缩放并一起平移；Shift/右键/中键拖动平移；滚轮/触控板缩放；双击或双击轻点复位
 const ptr=new Map();let moved=0,lastTap=0,vyaw=0,vpitch=0,coast=0,lastT=0,g2=null;
 const clampPitch=p=>Math.min(1.52,Math.max(-1.2,p));
 const panBy=(dx,dy)=>{const k=2*Math.tan(.35)*(R*1.65/st.zoom)/H;st.tx+=(-dx*V.x[0]+dy*V.y[0])*k;st.ty+=(-dx*V.x[1]+dy*V.y[1])*k;st.tz+=(-dx*V.x[2]+dy*V.y[2])*k};
 const stopMotion=()=>{cancelAnimationFrame(coast);cancelAnimationFrame(anim)};
 const mid=()=>{const [a,b]=[...ptr.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}};
 ov.addEventListener('pointerdown',e=>{try{ov.setPointerCapture(e.pointerId)}catch(_){}stopMotion();st.touched=true;ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;vyaw=vpitch=0;if(ptr.size===2){g2=mid();moved=99}});
 ov.addEventListener('pointermove',e=>{
  const o=ptr.get(e.pointerId);if(!o)return;const dx=e.clientX-o.x,dy=e.clientY-o.y;
  ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptr.size>=2&&g2){const n=mid();if(g2.d>0&&n.d>0)st.zoom=Math.min(10,Math.max(.4,st.zoom*n.d/g2.d));if(!st.follow)panBy(n.x-g2.x,n.y-g2.y);g2=n;moved=99;draw();return}
  moved+=Math.abs(dx)+Math.abs(dy);
  if(e.shiftKey||e.buttons===2||e.buttons===4){dropFollow();panBy(dx,dy)}
  else{const ay=-dx*.008,ap=dy*.008;st.yaw+=ay;st.pitch=clampPitch(st.pitch+ap);vyaw=ay;vpitch=ap;lastT=performance.now()}
  draw();
 });
 ov.addEventListener('pointerup',e=>{
  const was2=ptr.size>=2;ptr.delete(e.pointerId);if(ptr.size<2)g2=null;
  if(was2||moved>=6){
   if(!was2&&performance.now()-lastT<80&&(Math.abs(vyaw)>.002||Math.abs(vpitch)>.002)){const step=()=>{vyaw*=.93;vpitch*=.93;st.yaw+=vyaw;st.pitch=clampPitch(st.pitch+vpitch);draw();if(Math.abs(vyaw)>.0004||Math.abs(vpitch)>.0004)coast=requestAnimationFrame(step)};coast=requestAnimationFrame(step)}
   return;
  }
  const r=ov.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=null,bd=26;
  nodes.forEach(n=>{if(!n._s)return;const d=Math.hypot(n._s.x-x,n._s.y-y);if(d<bd){bd=d;best=n}});
  if(best){onPick(best.id);return}
  const now=performance.now();if(now-lastTap<320){view('iso');lastTap=0}else lastTap=now;
 });
 ov.addEventListener('pointercancel',e=>{ptr.delete(e.pointerId);if(ptr.size<2)g2=null});
 ov.addEventListener('wheel',e=>{e.preventDefault();stopMotion();st.zoom=Math.min(10,Math.max(.4,st.zoom*Math.exp(-e.deltaY*(e.ctrlKey?.012:.0016))));draw()},{passive:false});
 ov.addEventListener('contextmenu',e=>e.preventDefault());
 function view(name){const v={top:[-1.5708,1.52],iso:[-.75,.62],side:[-.75,.05]}[name];if(v){st.yaw=v[0];st.pitch=v[1]}if(!st.follow){st.tx=st.ty=st.tz=0;st.zoom=1}draw()}
 let anim=0;
 function goto(t,ms){cancelAnimationFrame(anim);const s0={tx:st.tx,ty:st.ty,tz:st.tz,zoom:st.zoom},t0=performance.now();
  const step=now=>{const k=Math.min(1,(now-t0)/(ms||600)),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;for(const q of['tx','ty','tz','zoom'])st[q]=s0[q]+(t[q]-s0[q])*e;draw();if(k<1)anim=requestAnimationFrame(step)};anim=requestAnimationFrame(step)}
 function fit(pts){if(!pts||!pts.length)return;const a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];pts.forEach(q=>{const r=rel([q.x,q.y,q.z]);for(let k=0;k<3;k++){a[k]=Math.min(a[k],r[k]);b[k]=Math.max(b[k],r[k])}});
  const ext=Math.max(b[0]-a[0],b[1]-a[1],(b[2]-a[2])*.8,30);goto({tx:(a[0]+b[0])/2,ty:(a[1]+b[1])/2,tz:(a[2]+b[2])/2,zoom:Math.min(8,Math.max(.6,R*1.65/(ext*2.3)))},700)}
 function focus(q){const r=rel([q.x,q.y,q.z]);goto({tx:r[0],ty:r[1],tz:r[2],zoom:Math.min(8,Math.max(st.zoom,R*1.65/90))},500)}
 const ro=new ResizeObserver(()=>resize());ro.observe(wrap);
 return {st,draw,view,fit,focus,floorAt,rel,zRange:[mn[2]-C[2],mx[2]-C[2]],C,R,resize,live,centerMe,setFollow,setHeadingUp,dropFollow,setHandlers,setHolo(on){st.holo=!!on;wrap.classList.toggle('tv-holo',st.holo);mkey='';draw()}};
}

function pathPts(T,l){const off=T.zOffset||0;return (l.path||[]).map(q=>({x:q.p[0],y:q.p[1],z:q.p[2]+off,t:q.t,m:q.m,s:q.s}))}

function buildNodes(geo,T){
 const marks=T.marks||{},off=T.zOffset||0;
 const nodes=[];
 geo.actors.forEach(a=>{
  if(HIDE_ALWAYS.has(a.type)||!TYPES[a.type])return;
  const m=marks[a.hash];
  if(a.type==='lid'&&!m)return;
  const n={id:m?.id||('A'+a.hash.slice(-8)),type:a.type,x:a.x,y:a.y,z:a.z,floor:a.floor,n:m?.n,hash:a.hash,
   name:m?.name||(TYPES[a.type][0]),item:m?.item,note:m?.note||'',drop:m?.drop||a.parameters?.Drop__DropActor,instance:a.name};
  if(a.type==='chest'){const drop=m?.drop||a.parameters?.Drop__DropActor||'',txt=drop+(m?.item||'');n.kind=/Item_Ore|宝石|蛋白石|左纳尼乌姆/.test(txt)?'gem':/Weapon_|刃|矛|弓|盾/.test(txt)?'weapon':txt?'misc':'unknown';if(!m){n.name='宝箱';n.item=drop?'游戏数据：'+drop:''}}
  if(a.type==='updraft'&&a.scale)n.h=a.scale[1];
  n.bz=n.z-off;// 书里/游戏地图显示的高度
  nodes.push(n);
 });
 return nodes;
}

window.renderTempleViz=function(id,box,opts){
 return getJSON('temple-viz.json').then(async all=>{
  const T=all[id];if(!T||!box||box.querySelector('.tv'))return;
  injectCSS();
  const root=document.createElement('div');root.className='tv'+(opts&&opts.compact?' tv-compact':'');
  root.innerHTML=`${preQuestHTML(T.preQuest)}<h3>立体模型</h3><p class="tv-intro">${esc(T.intro)}</p><div class="tv-wrap"><canvas class="tv-gl"></canvas><canvas class="tv-top"></canvas><canvas class="tv-mini"></canvas><div class="tv-hud"></div><div class="tv-q"><button data-q="follow" disabled>跟随我</button><button data-q="head" disabled>航向跟随</button><button data-q="holo">透视</button><button data-q="exit">退出全屏</button></div><div class="tv-msg">正在载入模型…</div></div>`;
  box.insertBefore(root,box.firstChild);
  const wrap=root.querySelector('.tv-wrap'),msg=root.querySelector('.tv-msg');
  let geo;try{geo=await getJSON(T.geo)}catch(e){msg.textContent='没有找到模型数据（'+T.geo+'）。';return}
  T.nodes=buildNodes(geo,T);
  const present=new Set(T.nodes.map(n=>n.type));
  const layerBtns=Object.keys(TYPES).filter(k=>present.has(k)).map(k=>`<button data-ly="${k}" class="${TYPES[k][2]?'on':''}"><span class="tv-dot" style="background:${TYPES[k][1]}"></span>${esc(TYPES[k][0])}</button>`).join('');
  const floorBtns=['all',...FLOORS.map(f=>f[0]).filter(f=>geo.meshes.some(m=>m.floor===f))].map(k=>`<button data-f="${k}" class="${k==='all'?'on':''}">${k==='all'?'全部楼层':esc(FLOORS.find(f=>f[0]===k)[1])}</button>`).join('');
  const lockName=n=>(T.lockFmt||'第 {n} 把锁').replace('{n}',n);
  const lockBtns=(T.locks||[]).map(l=>`<button data-l="${l.n}">${esc(lockName(l.n))}</button>`).join('');
  const rest=document.createElement('div');
  rest.innerHTML=`<div class="tv-bar" id="tv-views"><button data-v="iso" class="on">斜视</button><button data-v="top">俯视</button><button data-v="side">侧视</button><span class="tv-sep"></span><button id="tv-holo" title="切换成发光线框：墙和地板都看得穿">全息透视</button><button id="tv-follow" disabled title="进游戏、走进这座神殿后可用">跟随我</button><button id="tv-head" disabled title="跟随我时自动按林克朝向旋转视角">航向跟随</button><button id="tv-full">全屏</button></div>
   <p class="tv-hint">单指拖动旋转，双指捏合缩放、一起拖动平移（电脑：滚轮缩放，Shift+拖动平移）；双击复位，点标记看详情。左下小地图和左上提示一直显示“我”在哪层哪里；进了游戏神殿后可点“跟随我”。</p>
   <div class="tv-cut"><span>切开看内部</span><input type="range" id="tv-clip" min="0" max="1000" value="1000"><span id="tv-clipv"></span></div>
   <div class="tv-bar" id="tv-floors">${floorBtns}</div>
   <div class="tv-bar" id="tv-layers">${layerBtns}</div>
   <div class="tv-sel" id="tv-sel">点一个标记${lockBtns?'，或选下面的路书':''}。</div>
   ${lockBtns?`<h3>${esc(T.locksTitle||(T.locks.length+' 把锁怎么走'))}</h3><div class="tv-bar" id="tv-locks">${lockBtns}</div><div id="tv-lock-body"></div>`:''}
   ${T.after?`<p class="tv-nc">${esc(T.after)}</p>`:''}
   ${(T.noCoord||[]).length?`<h3>书里有、场景里没有的</h3><div class="tv-nc">${T.noCoord.map(t=>'· '+esc(t)).join('<br>')}</div>`:''}
   ${bossHTML(T.boss)}`;
  wrap.after(rest);
  let V;
  const sel=root.querySelector('#tv-sel'),body=root.querySelector('#tv-lock-body');
  const fname=f=>(FLOORS.find(x=>x[0]===f)||[0,'—'])[1];
  const showNode=nid=>{
   const n=T.nodes.find(x=>x.id===nid);if(!n)return;V.st.sel=nid;
   const bx=Math.round(n.x*10)/10,by=Math.round(n.y*10)/10,bz=Math.round(n.bz*10)/10;
   sel.innerHTML=`<b>${esc(n.name)}</b>${n.item?'：'+esc(n.item):''}<br><small>${bx}、${by}、${bz}　${esc(fname(n.floor))}</small>${n.note?'<br>'+esc(n.note):''}<button class="soft" id="tv-loc">📍 在地图上定位</button>`;
   const b=sel.querySelector('#tv-loc');if(b&&typeof sgLocate==='function')b.onclick=()=>sgLocate([{x:n.x,y:n.y,z:n.bz}]);else if(b)b.remove();
   V.draw();
  };
  try{V=Viewer(wrap,geo,T,showNode)}catch(e){V=null;console.warn(e)}
  if(!V){msg.textContent='这台设备的浏览器不支持 WebGL，无法显示立体模型。';return}
  msg.remove();
  const zr=V.zRange,clip=root.querySelector('#tv-clip'),clipv=root.querySelector('#tv-clipv');
  const setClip=()=>{const t=+clip.value/1000;V.st.clip=zr[0]+(zr[1]-zr[0])*t+(t>=1?2:0);clipv.textContent=t>=1?'不切':Math.round(V.st.clip+V.C[2]-(T.zOffset||0))+' 以下';V.draw()};
  clip.oninput=setClip;
  const syncFloorUI=f=>root.querySelectorAll('#tv-floors button').forEach(x=>x.classList.toggle('on',x.dataset.f===f));
  if(T.preQuest&&T.preQuest.approach&&typeof sgLocate==='function'){
   root.querySelectorAll('[data-pre-loc]').forEach(btn=>{btn.onclick=()=>{const a=T.preQuest.approach[+btn.dataset.preLoc];const pos=a&&(a.pos||a.p);if(pos)sgLocate([{x:pos[0],y:pos[1],z:pos[2]}])}});
   const allBtn=root.querySelector('#tv-pre-all');
   if(allBtn)allBtn.onclick=()=>{const pts=T.preQuest.approach.map(a=>a.pos||a.p).filter(Boolean).map(p=>({x:p[0],y:p[1],z:p[2]}));if(pts.length)sgLocate(pts)};
  }else{root.querySelectorAll('[data-pre-loc],#tv-pre-all').forEach(b=>b.remove())}
  const showLock=num=>{
   const l=T.locks.find(x=>x.n===num);if(!l)return;
   root.querySelectorAll('#tv-locks button').forEach(b=>b.classList.toggle('on',+b.dataset.l===num));
   const legend=`<div class="tv-legend"><span><i style="background:#ffd66b"></i>步行</span><span><i style="background:#7ad8ff"></i>滑翔</span><span><i style="background:#4dfaa8"></i>上升气流</span><span><i style="background:#d6a8ff"></i>通天术／机关</span><span><i style="background:#ff8a70"></i>跳下</span></div>`;
   body.innerHTML=`<div class="tv-card"><h4>${esc(lockName(l.n))}：${esc(l.title)}</h4><div>${l.tools.map(t=>`<span class="tv-chip">${esc(t)}</span>`).join('')}</div><ol class="tv-steps">${l.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>${l.path?`<h5 class="tv-h5">路书（点路标聚焦该层）</h5>${legend}<ol class="tv-wps">${l.path.map((q,i)=>`<li data-i="${i}"><b>${i+1}</b>${esc(q.t)}<small>${({walk:'走',glide:'滑翔',up:'上升气流',drop:'跳下',asc:'通天术／机关'})[q.m]||''}</small></li>`).join('')}</ol>${T.routeNote?`<p class="tv-nc">${esc(T.routeNote)}</p>`:''}`:(l.route?'':'<p class="tv-nc">书里没有路线坐标，只标了锁的位置。</p>')}</div>`;
   const pts=l.path?pathPts(T,l):null;V.st.path=pts;V.st.hi=-1;V.st.route=l.path?null:(l.route||null);showNode('L'+num);
   if(pts){V.fit(pts);body.querySelectorAll('.tv-wps li').forEach(li=>li.onclick=()=>{const i=+li.dataset.i;V.st.hi=V.st.hi===i?-1:i;body.querySelectorAll('.tv-wps li').forEach(x=>x.classList.toggle('on',+x.dataset.i===V.st.hi));body.querySelectorAll('.tv-steps li').forEach((x,k)=>x.classList.toggle('on',V.st.hi>=0&&k===pts[V.st.hi].s));if(V.st.hi>=0){const q=pts[V.st.hi];const r=V.rel([q.x,q.y,q.z]);const fa=V.floorAt(r[0],r[1],r[2]);if(fa){V.st.floor=fa.f;syncFloorUI(fa.f)}V.focus(q)}else{V.st.floor='all';syncFloorUI('all');V.fit(pts)}})}
  };
  root.querySelector('#tv-views').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;root.querySelectorAll('#tv-views button[data-v]').forEach(x=>x.classList.toggle('on',x===b));V.view(b.dataset.v)});
  root.querySelector('#tv-floors').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;root.querySelectorAll('#tv-floors button').forEach(x=>x.classList.toggle('on',x===b));V.st.floor=b.dataset.f;V.dropFollow();V.draw()});
  root.querySelector('#tv-layers').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.ly;const on=!V.st.layers.has(k);on?V.st.layers.add(k):V.st.layers.delete(k);b.classList.toggle('on',on);V.draw()});
  const lk=root.querySelector('#tv-locks');if(lk)lk.addEventListener('click',e=>{const b=e.target.closest('button');if(b)showLock(+b.dataset.l)});
  setClip();V.resize();
  // —— 全息透视 / 跟随我 / 全屏 / 实时位置 ——
  const bH=root.querySelector('#tv-holo'),bF=root.querySelector('#tv-follow'),bHead=root.querySelector('#tv-head'),bFull=root.querySelector('#tv-full');
  const qF=wrap.querySelector('[data-q=follow]'),qHead=wrap.querySelector('[data-q=head]'),qH=wrap.querySelector('[data-q=holo]'),qX=wrap.querySelector('[data-q=exit]');
  const setHoloUI=on=>{bH.classList.toggle('on',on);qH.classList.toggle('on',on)};
  const setFollowUI=on=>{bF.classList.toggle('on',on);qF.classList.toggle('on',on);if(!on)setHeadUI(false)};
  const setHeadUI=on=>{bHead.classList.toggle('on',on);qHead.classList.toggle('on',on)};
  const toggleHolo=()=>{const on=!V.st.holo;V.setHolo(on);setHoloUI(on)};
  const toggleFollow=()=>{const on=!V.st.follow;V.setFollow(on);setFollowUI(on)};
  const toggleHead=()=>{const on=!V.st.headingUp;if(on&&!V.st.follow){V.setFollow(true);setFollowUI(true)}V.setHeadingUp(on);setHeadUI(on)};
  V.setHandlers({onFloor:syncFloorUI,onFollowOff:()=>setFollowUI(false)});
  bH.onclick=qH.onclick=toggleHolo;bF.onclick=qF.onclick=toggleFollow;bHead.onclick=qHead.onclick=toggleHead;
  wrap.querySelector('.tv-hud').onclick=()=>V.centerMe();
  // 全屏：把画面挪到 body 下（面板有玻璃特效时 fixed 会被困住），退出时放回原处
  const ph=document.createComment('tv');
  const setFull=on=>{
   if(on===wrap.classList.contains('tv-full'))return;
   if(on){wrap.parentNode.insertBefore(ph,wrap);document.body.appendChild(wrap)}else if(ph.parentNode){ph.parentNode.insertBefore(wrap,ph);ph.remove()}
   wrap.classList.toggle('tv-full',on);bFull.classList.toggle('on',on);V.resize();
  };
  bFull.onclick=()=>setFull(!wrap.classList.contains('tv-full'));qX.onclick=()=>setFull(false);
  const onKey=e=>{if(e.key==='Escape'&&wrap.classList.contains('tv-full'))setFull(false)};document.addEventListener('keydown',onKey);
  const livePos=()=>{try{const s=state.position;if(!s||!state.raw||state.raw.status!=='live'||state.inShrine)return null;if(![s.x,s.y,s.z].every(Number.isFinite))return null;return {x:s.x,y:-s.z,z:s.y,h:s.heading||0}}catch(e){return null}};
  let wasIn=false;
  const tick=()=>{
   if(!wrap.isConnected&&!wrap.classList.contains('tv-full')){clearInterval(timer);document.removeEventListener('keydown',onKey);return}
   const inside=V.live(livePos());
   if(inside!==wasIn){
    wasIn=inside;bF.disabled=qF.disabled=bHead.disabled=qHead.disabled=!inside;
    if(inside&&!V.st.touched&&!V.st.sel&&!V.st.path){V.setFollow(true);setFollowUI(true)}   // 打开面板时人就在神殿里：自动跟随一次
    if(!inside&&V.st.follow){V.setFollow(false);setFollowUI(false)}
   }
  };
  const timer=setInterval(tick,400);tick();
 });
};
window.TempleVizCore={getJSON,buildNodes,TYPES,FLOORS,FLOOR_NAMES,FCOL,Viewer,pathPts};
})();
