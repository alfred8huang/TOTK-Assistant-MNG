/*
	Offline blueprint (.cai / CmbAct) preview for the TotK editor.
	Format (little endian): "CmbAct\0\0", u8 version, u8 actorCount, u8 ?, u8 ?, then actors of 0x118 bytes:
	  0x00 3x4 float matrix (rows: r0 r1 r2 tx), 0x98 name[64], 0xd8 second name[64] (fused item)
*/
var CaiViewer=(function(){
	var ACTOR_SIZE=280, ACTORS_OFFSET=12, MAX_ACTORS=22;
	var _str=function(u8, off, len){
		var s='';
		for(var i=0; i<len && u8[off+i]; i++)
			s+=String.fromCharCode(u8[off+i]);
		return s;
	};
	var parse=function(bytes){
		var u8=new Uint8Array(bytes);
		if(u8.length<ACTORS_OFFSET || _str(u8,0,6)!=='CmbAct')
			return null;
		var dv=new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
		var count=Math.min(u8[9], MAX_ACTORS);
		var actors=[];
		for(var i=0; i<count; i++){
			var o=ACTORS_OFFSET + i*ACTOR_SIZE;
			if(o+ACTOR_SIZE>u8.length)
				break;
			var f=function(k){return dv.getFloat32(o+k*4, true);};
			var name=_str(u8, o+152, 64);
			if(!name)
				continue;
			actors.push({
				name:name,
				fused:_str(u8, o+216, 64),
				pos:[f(3), f(7), f(11)],
				//local axes in world space = matrix columns
				axes:[[f(0),f(4),f(8)],[f(1),f(5),f(9)],[f(2),f(6),f(10)]]
			});
		}
		return actors;
	};

	var CUBE=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
	var EDGES=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
	var colorOf=function(name){
		if(/^SpObj_/.test(name)) return '#5cc8ff';
		if(/^AsbObj_/.test(name)) return '#8fdc7a';
		if(/^DgnObj_/.test(name)) return '#ffb15c';
		return '#d9d9d9';
	};
	var CSS='#caiv-overlay{position:fixed;inset:0;z-index:99999;background:rgba(8,10,16,.72);display:flex;align-items:center;justify-content:center;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}'+
		'#caiv-box{width:min(920px,94vw);height:min(620px,90vh);background:#12151c;color:#e8e8e8;border:1px solid rgba(255,255,255,.18);border-radius:18px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.5);font:13px/1.4 -apple-system,system-ui,sans-serif}'+
		'#caiv-bar{display:flex;gap:8px;align-items:center;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.12)}'+
		'#caiv-bar b{flex:1;font-size:14px}'+
		'#caiv-bar button{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:10px;padding:4px 10px;cursor:pointer}'+
		'#caiv-bar button:hover{background:rgba(255,255,255,.2)}'+
		'#caiv-main{flex:1;display:flex;min-height:0}'+
		'#caiv-canvas{flex:1;min-width:0;cursor:grab;touch-action:none}'+
		'#caiv-list{width:250px;overflow:auto;border-left:1px solid rgba(255,255,255,.12);padding:8px 12px;font-size:12px}'+
		'#caiv-list div{padding:2px 0;word-break:break-all}'+
		'#caiv-list small{color:#9aa}';
	var open=function(bytes, opts){
		opts=opts||{};
		var T=function(s){return (window.Locale && Locale._)? Locale._(s) : s;};
		var actors=parse(bytes);
		if(!actors || !actors.length){
			if(window.UI) UI.toast(T('Preview failed'));
			return false;
		}
		close();
		if(!document.getElementById('caiv-style')){
			var st=document.createElement('style'); st.id='caiv-style'; st.textContent=CSS; document.head.appendChild(st);
		}
		var ov=document.createElement('div'); ov.id='caiv-overlay';
		ov.innerHTML='<div id="caiv-box"><div id="caiv-bar"><b></b>'+
			'<button data-v="top"></button><button data-v="front"></button><button data-v="side"></button><button data-v="iso"></button>'+
			(opts.onlineOpen? '<button data-v="online"></button>':'')+
			'<button data-v="close">&#10005;</button></div>'+
			'<div id="caiv-main"><canvas id="caiv-canvas"></canvas><div id="caiv-list"></div></div></div>';
		document.body.appendChild(ov);
		var $=function(s){return ov.querySelector(s);};
		$('#caiv-bar b').textContent=(opts.title||T('Blueprint'))+' · '+actors.length+' '+T('parts');
		$('[data-v=top]').textContent=T('Top'); $('[data-v=front]').textContent=T('Front');
		$('[data-v=side]').textContent=T('Side'); $('[data-v=iso]').textContent=T('3D');
		if(opts.onlineOpen) $('[data-v=online]').textContent=T('Online viewer');
		var counts={};
		actors.forEach(function(a){counts[a.name]=(counts[a.name]||0)+1;});
		var listHtml='';
		Object.keys(counts).sort().forEach(function(n){
			listHtml+='<div><span style="color:'+colorOf(n)+'">&#9632;</span> '+n.replace(/</g,'&lt;')+' <small>&times;'+counts[n]+'</small></div>';
		});
		var fusedList=actors.filter(function(a){return a.fused;});
		if(fusedList.length){
			listHtml+='<div style="margin-top:8px"><small>'+T('Fused materials')+'</small></div>';
			fusedList.forEach(function(a){listHtml+='<div><small>'+a.fused.replace(/</g,'&lt;')+'</small></div>';});
		}
		$('#caiv-list').innerHTML=listHtml;

		//center + scale
		var c=[0,0,0];
		actors.forEach(function(a){for(var k=0;k<3;k++) c[k]+=a.pos[k]/actors.length;});
		var radius=0.5;
		actors.forEach(function(a){
			var d=Math.sqrt(Math.pow(a.pos[0]-c[0],2)+Math.pow(a.pos[1]-c[1],2)+Math.pow(a.pos[2]-c[2],2));
			if(d+0.5>radius) radius=d+0.5;
		});
		var view={yaw:0.6, pitch:0.5};
		var canvas=$('#caiv-canvas'), ctx=canvas.getContext('2d');
		var draw=function(){
			var dpr=window.devicePixelRatio||1, w=canvas.clientWidth, h=canvas.clientHeight;
			canvas.width=w*dpr; canvas.height=h*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
			ctx.clearRect(0,0,w,h);
			var scale=Math.min(w,h)/2/radius*0.85;
			var cy=Math.cos(view.yaw), sy=Math.sin(view.yaw), cp=Math.cos(view.pitch), sp=Math.sin(view.pitch);
			var proj=function(p){
				var x=p[0]-c[0], y=p[1]-c[1], z=p[2]-c[2];
				var x1=x*cy+z*sy, z1=-x*sy+z*cy;          //yaw around Y
				var y2=y*cp-z1*sp, z2=y*sp+z1*cp;         //pitch around X
				return [w/2+x1*scale, h/2-y2*scale, z2];
			};
			//ground grid
			ctx.strokeStyle='rgba(255,255,255,.07)'; ctx.lineWidth=1;
			var gmin=c[1]-radius;
			for(var g=-Math.ceil(radius); g<=Math.ceil(radius); g++){
				var a=proj([c[0]+g,gmin,c[2]-radius]), b=proj([c[0]+g,gmin,c[2]+radius]);
				ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke();
				a=proj([c[0]-radius,gmin,c[2]+g]); b=proj([c[0]+radius,gmin,c[2]+g]);
				ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke();
			}
			//far parts first
			var order=actors.map(function(a,i){return {i:i,z:proj(a.pos)[2]};}).sort(function(p,q){return q.z-p.z;});
			order.forEach(function(o){
				var a=actors[o.i], half=0.28;
				var pts=CUBE.map(function(v){
					var p=[a.pos[0],a.pos[1],a.pos[2]];
					for(var k=0;k<3;k++) for(var m=0;m<3;m++) p[m]+=a.axes[k][m]*v[k]*half;
					return proj(p);
				});
				var col=colorOf(a.name);
				ctx.strokeStyle=col; ctx.lineWidth=1.5;
				EDGES.forEach(function(e){ctx.beginPath(); ctx.moveTo(pts[e[0]][0],pts[e[0]][1]); ctx.lineTo(pts[e[1]][0],pts[e[1]][1]); ctx.stroke();});
				var cp2=proj(a.pos);
				ctx.fillStyle=col; ctx.globalAlpha=.9; ctx.beginPath(); ctx.arc(cp2[0],cp2[1],2.5,0,6.283); ctx.fill(); ctx.globalAlpha=1;
			});
		};
		var setView=function(yaw,pitch){view.yaw=yaw; view.pitch=pitch; draw();};
		var drag=null;
		canvas.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY}; canvas.setPointerCapture(e.pointerId); canvas.style.cursor='grabbing';});
		canvas.addEventListener('pointermove',function(e){
			if(!drag) return;
			view.yaw+=(e.clientX-drag.x)*0.01; view.pitch=Math.max(-1.5,Math.min(1.5,view.pitch+(e.clientY-drag.y)*0.01));
			drag={x:e.clientX,y:e.clientY}; draw();
		});
		var up=function(){drag=null; canvas.style.cursor='grab';};
		canvas.addEventListener('pointerup',up); canvas.addEventListener('pointercancel',up);
		ov.addEventListener('click',function(e){
			var v=e.target && e.target.getAttribute && e.target.getAttribute('data-v');
			if(e.target===ov || v==='close') close();
			else if(v==='top') setView(0,1.5);
			else if(v==='front') setView(0,0);
			else if(v==='side') setView(1.5708,0);
			else if(v==='iso') setView(0.6,0.5);
			else if(v==='online') opts.onlineOpen();
		});
		document.addEventListener('keydown',_esc);
		window.addEventListener('resize',draw);
		ov._draw=draw;
		draw();
		return true;
	};
	var _esc=function(e){if(e.key==='Escape') close();};
	var close=function(){
		var ov=document.getElementById('caiv-overlay');
		if(ov){
			window.removeEventListener('resize',ov._draw);
			ov.remove();
		}
		document.removeEventListener('keydown',_esc);
	};
	return {parse:parse, open:open, close:close};
})();
