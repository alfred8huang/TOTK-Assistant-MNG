/* 王泪助手 · 存档编辑器 新界面层(只改界面,不动存档读写引擎)
   - 默认中文
   - 给每个输入框加上常驻文字标签
   - 每个物品页加搜索框
   - 左侧大图标导航 */
(function(){
	try{
		if(!localStorage.getItem('zelda-totk-sge-settings'))
			localStorage.setItem('zelda-totk-sge-settings', JSON.stringify({lang:'zh'}));
	}catch(e){}

	function labelText(el){ return el.dataset.tooltip || el.title || el.dataset.label || ''; }
	function labelize(root){
		var els=root.querySelectorAll('.row-item-right input, .row-item-right select');
		for(var i=0;i<els.length;i++){
			var el=els[i];
			var txt=labelText(el);
			if(!el.dataset.u2){
				el.dataset.u2='1';
				var w=document.createElement('label');
				w.className='u2-field';
				var s=document.createElement('span');
				s.textContent=txt;
				el.parentNode.insertBefore(w, el);
				w.appendChild(s);
				w.appendChild(el);
				if(txt) el.dataset.label=txt;
			}else{
				var sp=el.parentNode && el.parentNode.firstChild;
				if(sp && sp.tagName==='SPAN' && txt && sp.textContent!==txt){ sp.textContent=txt; el.dataset.label=txt; }
			}
		}
	}

	function addSearch(){
		var tabs=document.querySelectorAll('#the-editor>div[id^="tab-"]');
		for(var i=0;i<tabs.length;i++){
			var tab=tabs[i];
			var cont=tab.querySelector('[id^="container-"]');
			var h3=tab.querySelector('h3');
			if(!cont || !h3 || tab.querySelector('.u2-search')) continue;
			var box=document.createElement('input');
			box.type='search';
			box.className='u2-search';
			box.placeholder='搜索…';
			(function(cont){
				box.addEventListener('input', function(){
					var q=this.value.trim().toLowerCase();
					var rows=cont.querySelectorAll('.row-item');
					for(var j=0;j<rows.length;j++){
						var left=rows[j].querySelector('.row-item-left');
						var t=(left? left.textContent : rows[j].textContent).toLowerCase();
						rows[j].style.display=(!q || t.indexOf(q)>=0)? '' : 'none';
					}
				});
			})(cont);
			h3.appendChild(box);
		}
	}


	/* ========== 首页仪表盘:游戏风格的状态方块 ========== */
	var G=function(id,c1,c2){return '<linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+c1+'"/><stop offset="1" stop-color="'+c2+'"/></linearGradient>'};
	var ICONS={
		rupee:'<svg viewBox="0 0 48 48"><defs>'+G('gR','#8dffb0','#0fa955')+'</defs><polygon points="24,3 39,15 39,33 24,45 9,33 9,15" fill="url(#gR)" stroke="#d6ffe4" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 15L24 22L39 15M24 22V45M9 33L24 22L39 33" fill="none" stroke="#eafff1" stroke-opacity=".55" stroke-width="1.2"/><polygon points="24,3 39,15 24,22 9,15" fill="#fff" fill-opacity=".28"/></svg>',
		heart:'<svg viewBox="0 0 48 48"><defs>'+G('gH','#ff7d7d','#cf2237')+'</defs><path d="M24 43C8 31 3 22 3 14.5 3 8.5 8 4 14 4c4 0 7.500 2 10 6.200C26.500 6 30 4 34 4c6 0 11 4.500 11 10.500C45 22 40 31 24 43Z" fill="url(#gH)" stroke="#ffe0d8" stroke-width="1.6" stroke-linejoin="round"/><path d="M11 13c1-3 4-5 7-4.500" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.600" stroke-linecap="round"/></svg>',
		stamina:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="16" fill="rgba(0,0,0,.35)" stroke="#2a4a2c" stroke-width="8"/><circle cx="24" cy="24" r="16" fill="none" stroke="#a6f25c" stroke-width="8" stroke-linecap="round" stroke-dasharray="75 100" transform="rotate(-90 24 24)"/><circle cx="24" cy="24" r="16" fill="none" stroke="#f1ff7a" stroke-opacity=".55" stroke-width="2.500" stroke-dasharray="75 100" transform="rotate(-90 24 24) scale(1)" /><circle cx="24" cy="24" r="5" fill="#cfff8f" fill-opacity=".85"/></svg>',
		battery:'<svg viewBox="0 0 48 48"><defs>'+G('gB','#9af3ff','#2bb4d8')+'</defs><rect x="4" y="12" width="35" height="24" rx="5" fill="rgba(0,0,0,.35)" stroke="#8eeeff" stroke-width="2"/><rect x="39" y="19" width="5" height="10" rx="1.800" fill="#8eeeff"/><g fill="url(#gB)"><rect x="8" y="16" width="6" height="16" rx="1.500"/><rect x="16" y="16" width="6" height="16" rx="1.500"/><rect x="24" y="16" width="6" height="16" rx="1.500"/><rect x="32" y="16" width="4" height="16" rx="1.500" fill-opacity=".35"/></g></svg>',
		pony:'<svg viewBox="0 0 48 48"><path d="M13 41V22a11 11 0 0 1 22 0v19" fill="none" stroke="#e7d9a8" stroke-width="6.500" stroke-linecap="round" stroke-linejoin="round"/><g fill="#e7d9a8"><circle cx="13" cy="30" r="1.800" fill="#0b1a24"/><circle cx="35" cy="30" r="1.800" fill="#0b1a24"/><circle cx="13" cy="37" r="1.800" fill="#0b1a24"/><circle cx="35" cy="37" r="1.800" fill="#0b1a24"/></g></svg>',
		sword:'<svg viewBox="0 0 48 48" fill="none" stroke="#dfd2a0" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"><path d="M24 3l5 8v19h-10V11z" fill="#dfd2a0" fill-opacity=".18"/><path d="M10 30h28v5H10zM21 35v7h6v-7"/></svg>',
		bow:'<svg viewBox="0 0 48 48" fill="none" stroke="#dfd2a0" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5c18 4 28 14 28 19s-10 15-28 19"/><path d="M12 5L12 43"/><path d="M12 24H42M36 18l6 6-6 6"/></svg>',
		shield:'<svg viewBox="0 0 48 48" fill="none" stroke="#dfd2a0" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4l16 5v13c0 10-7 17-16 22C15 39 8 32 8 22V9z" fill="#dfd2a0" fill-opacity=".16"/><path d="M24 13l7 3v6c0 5-3.500 9-7 11-3.500-2-7-6-7-11v-6z"/></svg>'
	};
	var TILES=[
		{id:'number-rupees',ic:'rupee',cls:'big'},
		{id:'select-max-hearts',ic:'heart',cls:'big'},
		{id:'select-max-stamina',ic:'stamina',cls:'big'},
		{id:'select-max-battery',ic:'battery',cls:'big'},
		{id:'number-pony-points',ic:'pony',cls:'big'},
		{id:'number-pouch-size-swords',ic:'sword',cls:'small'},
		{id:'number-pouch-size-bows',ic:'bow',cls:'small'},
		{id:'number-pouch-size-shields',ic:'shield',cls:'small'}
	];
	function labelOf(id){
		var l=document.querySelector('label[for="'+id+'"]');
		return l? l.textContent.trim() : '';
	}
	function zhOptions(){
		var sel=document.getElementById('select-max-hearts');
		if(sel && !sel.dataset.zh){
			sel.dataset.zh='1';
			for(var i=0;i<sel.options.length;i++){var m=/^(\d+) hearts?$/.exec(sel.options[i].text);if(m)sel.options[i].text=m[1]+' 颗心';}
		}
		sel=document.getElementById('select-max-stamina');
		if(sel && !sel.dataset.zh){
			sel.dataset.zh='1';
			for(var j=0;j<sel.options.length;j++){
				var t=sel.options[j].text;
				if(/Infinite/i.test(t)) t='∞ 无限';
				else t=t.replace(/(\d+) wheels?/,'$1 圈').replace('+',' + ');
				sel.options[j].text=t;
			}
		}
	}
	function buildDash(){
		var home=document.getElementById('tab-home');
		if(!home || home.querySelector('.u2-dash')) { refreshDash(); return; }
		for(var k=0;k<TILES.length;k++) if(!document.getElementById(TILES[k].id)) return;
		var dash=document.createElement('div');dash.className='u2-dash';
		var big=document.createElement('div');big.className='u2-grid u2-big';
		var small=document.createElement('div');small.className='u2-grid u2-small';
		TILES.forEach(function(t){
			var el=document.getElementById(t.id);
			var row=el.closest('.row');
			var tile=document.createElement('div');tile.className='u2-tile '+t.cls;
			tile.innerHTML='<div class="u2-ic">'+ICONS[t.ic]+'</div><div class="u2-lab"></div><div class="u2-val"></div>';
			tile.querySelector('.u2-val').appendChild(el);
			tile.dataset.for=t.id;
			(t.cls==='big'?big:small).appendChild(tile);
			if(row) row.classList.add('u2-hidden');
		});
		/* 版本 / 游玩时长做成信息条 */
		var info=document.createElement('div');info.className='u2-info';
		['span-version','span-playtime'].forEach(function(id){
			var sp=document.getElementById(id);if(!sp)return;
			var row=sp.closest('.row');var lab=row&&row.querySelector('label');
			var chip=document.createElement('div');chip.className='u2-chip';
			chip.innerHTML='<span class="u2-cl"></span><b></b>';
			chip.querySelector('b').appendChild(sp);
			chip.dataset.src=id;
			info.appendChild(chip);
			if(row) row.classList.add('u2-hidden');
		});
		var ph=home.querySelector('h3[data-translate="Pouch size"]');if(ph)ph.classList.add('u2-hidden');
		var px=document.getElementById('float-pos-x');var prow=px&&px.closest('.row');if(prow){prow.classList.add('u2-pos');var pl=prow.querySelector('label');}
		dash.appendChild(info);dash.appendChild(big);dash.appendChild(small);
		var h3=home.querySelector('h3');
		if(h3) h3.parentNode.insertBefore(dash,h3.nextSibling); else home.insertBefore(dash,home.firstChild);
		refreshDash();
	}
	function refreshDash(){
		zhOptions();
		var tiles=document.querySelectorAll('.u2-tile');
		for(var i=0;i<tiles.length;i++){var l=labelOf(tiles[i].dataset.for);if(l)tiles[i].querySelector('.u2-lab').textContent=l;}
		var chips=document.querySelectorAll('.u2-chip');
		for(var j=0;j<chips.length;j++){
			var sp=document.getElementById(chips[j].dataset.src);var row=null;
			var lab=document.querySelector('#tab-home .u2-hidden label:not([for])');
			var labs=document.querySelectorAll('#tab-home .u2-hidden>div:first-child>label:not([for])');
			var txt=labs[j]? labs[j].textContent.trim():'';
			if(txt) chips[j].querySelector('.u2-cl').textContent=txt;
		}
	}


	var CHIPS=[['全部',''],['经验','DefeatedEnemyNum.* OR EnemyBattleData.*'],['马匹','HorseList'],['自动建造','AutoBuilder.'],['滑翔伞布料','OwnedParasailPattern.'],['塔','tower'],['龙坐标','Dragon_'],['呀哈哈已找到','IsAppearKorok.'],['呀哈哈搬运','KorokCarryProgress.'],['神庙','DungeonState.Dungeon'],['光根','ArrivalPointState.'],['图鉴','PictureBookData.'],['藏宝图','IsFindTreasureMap.*'],['任务','event'],['amiibo','amiibo']];
	function buildChips(){
		var inp=document.getElementById('input-custom-filter');
		if(!inp||document.querySelector('.u2-chips'))return;
		var box=document.createElement('div');box.className='u2-chips';
		CHIPS.forEach(function(c,i){
			var b=document.createElement('button');b.type='button';b.className='u2-chipbtn'+(i===0?' on':'');b.textContent=c[0];
			b.onclick=function(){
				inp.value=c[1];inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));
				box.querySelectorAll('.u2-chipbtn').forEach(function(x){x.classList.toggle('on',x===b)});
			};
			box.appendChild(b);
		});
		inp.closest('.mb-20').appendChild(box);
		inp.addEventListener('input',function(){box.querySelectorAll('.u2-chipbtn').forEach(function(x,i){x.classList.toggle('on',CHIPS[i][1]===inp.value)})});
		inp.placeholder='搜索变量…';
	}



	function shortPath(p){var parts=p.split('/').filter(Boolean);return parts.length>2?'…/'+parts.slice(-2).join('/'):p}
	function u2toast(msg,bad){
		var t=document.createElement('div');t.className='u2-toast'+(bad?' bad':'');t.textContent=msg;document.body.appendChild(t);
		setTimeout(function(){t.classList.add('out')},2600);setTimeout(function(){t.remove()},3200);
	}
	function useConfigured(){
		fetch('/api/save/file',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('read');return r.arrayBuffer()}).then(function(ab){
			tempFile=new MarcFile(ab.byteLength);
			tempFile.fileName='progress.sav';
			tempFile._u8array=new Uint8Array(ab);
			tempFile._dataView=new DataView(ab);
			tempFile.__direct=true;
			_tempFileLoadFunction();
		}).catch(function(){u2toast('读取存档失败,请改用「选择存档文件」',true)});
	}
	if(typeof window.saveChanges==='function'&&!window.saveChanges.__u2){
		var origSC=window.saveChanges;
		window.saveChanges=function(){
			if(window.tempFile&&tempFile.__direct){SavegameEditor.save();tempFile.save();return}
			return origSC.apply(this,arguments);
		};
		window.saveChanges.__u2=true;
	}
	if(window.MarcFile&&!MarcFile.prototype.__u2wrapped){
		var origSave=MarcFile.prototype.save;
		MarcFile.prototype.save=function(){
			if(!this.__direct)return origSave.apply(this,arguments);
			var u8=this._u8array,bin='',CH=0x8000;
			for(var i=0;i<u8.length;i+=CH)bin+=String.fromCharCode.apply(null,u8.subarray(i,i+CH));
			fetch('/api/save/write',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:btoa(bin)})})
			.then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})})
			.then(function(x){if(x.ok&&x.j.ok)u2toast('已保存(上一版存为 '+x.j.backup+')');else u2toast((x.j&&(x.j.error||x.j.message))||'保存失败',true)})
			.catch(function(){u2toast('保存失败',true)});
		};
		MarcFile.prototype.__u2wrapped=true;
	}


	/* ===== 完成度:每个方块配一个游戏风格的小图标 ===== */
	var CI={
		'Skyview Towers':'<path d="M18 42l3-22h6l3 22M16 20h16l-2-7H18zM21 13V7h6v6M20 30h8"/>',
		'Shrines':'<path d="M9 40V22a15 15 0 0 1 30 0v18"/><path d="M17 40V25a7 7 0 0 1 14 0v15"/><circle cx="24" cy="30" r="2.2" fill="currentColor"/>',
		'Lightroots':'<circle cx="24" cy="14" r="7"/><path d="M24 21v21M17 42h14M19 26l-5 16M29 26l5 16" opacity=".9"/>',
		'Koroks':'<path d="M24 6c11 3 15 14 8 24-3 4-8 7-8 12-6-4-13-8-13-18C11 14 16 8 24 6z"/><circle cx="20" cy="22" r="1.8" fill="currentColor"/><circle cx="29" cy="22" r="1.8" fill="currentColor"/><path d="M20 29c3 2 6 2 9 0"/>',
		'Strayed koroks':'<path d="M20 8c9 2 12 11 6 19-2 3-6 5-6 9-5-3-10-6-10-14 0-7 4-12 10-14z"/><path d="M33 33l8 0M37 28l5 5-5 5"/>',
		'Bubbuls':'<path d="M24 8c3 6 11 9 11 19a11 11 0 0 1-22 0C13 17 21 14 24 8z"/><circle cx="20" cy="27" r="1.8" fill="currentColor"/><circle cx="28" cy="27" r="1.8" fill="currentColor"/>',
		'Locations':'<path d="M24 43S11 30 11 20a13 13 0 0 1 26 0c0 10-13 23-13 23z"/><circle cx="24" cy="20" r="4.5"/>',
		'Caves':'<path d="M6 40C8 22 16 10 24 10s16 12 18 30z"/><path d="M16 40c0-8 3-13 8-13s8 5 8 13"/>',
		'Wells':'<ellipse cx="24" cy="18" rx="14" ry="6"/><path d="M10 18v16c0 3 6 6 14 6s14-3 14-6V18"/><ellipse cx="24" cy="18" rx="7" ry="2.5"/>',
		'Chasms':'<circle cx="24" cy="24" r="17"/><path d="M14 18l6 5-3 5 6 4-2 6M30 14l-4 6 5 4-3 6"/>',
		'Hinox':'<path d="M5 24c6-9 12-13 19-13s13 4 19 13c-6 9-12 13-19 13S11 33 5 24z"/><circle cx="24" cy="24" r="7"/><circle cx="24" cy="24" r="2.6" fill="currentColor"/>',
		'Talus':'<path d="M10 40l-3-14 9-14 9 3 10-3 8 12-4 16z"/><path d="M18 20l6 8 8-9M24 28v12" opacity=".8"/>',
		'Molduga':'<path d="M4 36c5-5 8-5 12 0s8 5 12 0 8-5 12 0M24 32c0-12 4-20 12-22-1 8-3 14-6 22"/><path d="M12 28l-5-8"/>',
		'Flux Construct':'<path d="M24 5l16 9v20L24 43 8 34V14z"/><path d="M8 14l16 9 16-9M24 23v20"/>',
		'Frox':'<circle cx="15" cy="15" r="6"/><circle cx="33" cy="15" r="6"/><path d="M7 30c0-9 8-12 17-12s17 3 17 12c0 6-7 11-17 11S7 36 7 30z"/><path d="M15 32c5 3 13 3 18 0"/>',
		'Gleeok':'<path d="M8 40c0-12 4-22 12-26l-4-8 10 5 10-5-2 8c6 4 8 12 6 26"/><circle cx="21" cy="24" r="2" fill="currentColor"/><circle cx="31" cy="24" r="2" fill="currentColor"/>',
		"Sage's Wills":'<path d="M24 4l5 14 15 1-12 9 4 15-12-9-12 9 4-15L4 19l15-1z"/><circle cx="24" cy="25" r="4"/>',
		'Old maps':'<path d="M6 12l12-4 12 4 12-4v28l-12 4-12-4-12 4z"/><path d="M18 8v28M30 12v28"/>',
		'Addison signposts':'<path d="M6 10h32v16H6zM38 18l4 4-4 4"/><path d="M22 26v16M14 42h16"/><path d="M12 16h18M12 21h12" opacity=".8"/>',
		'Schema stones':'<path d="M12 6h24l4 6v30H8V12z"/><path d="M16 18h16M16 24h10M16 30h14"/><circle cx="32" cy="32" r="3"/>',
		'Yiga schematics':'<path d="M24 4l17 20-17 20L7 24z"/><circle cx="24" cy="24" r="6"/><circle cx="24" cy="24" r="2" fill="currentColor"/>',
		'Hyrule Compendium':'<path d="M8 8h13a5 5 0 0 1 3 1 5 5 0 0 1 3-1h13v31H27a5 5 0 0 0-3 2 5 5 0 0 0-3-2H8z"/><path d="M24 9v32"/>',
		'span-experience-edit':'<path d="M14 8h20v8a10 10 0 0 1-20 0zM14 11H7c0 6 3 9 8 9M34 11h7c0 6-3 9-8 9M24 26v8M16 40h16M18 34h12"/>',
		'span-pristine-weapons-edit':'<path d="M24 3l5 8v19H19V11zM10 30h28v5H10zM21 35v7h6v-7"/><path d="M36 8l2-4M40 13l4-2" opacity=".8"/>',
		'Map pins':'<path d="M24 43S11 30 11 20a13 13 0 0 1 26 0c0 10-13 23-13 23z"/><circle cx="24" cy="20" r="4.5"/>'
	};
	var CI_DEF='<circle cx="24" cy="24" r="14"/><path d="M24 14v10l7 4"/>';
	function iconifyCounters(){
		var cs=document.querySelectorAll('#tab-home .container-counter');
		for(var i=0;i<cs.length;i++){
			var c=cs[i];if(c.querySelector('.u2-cic'))continue;
			var st=c.querySelector('strong');var key=st?st.getAttribute('data-translate'):(c.id==='map-pins-edit'?'Map pins':c.id);
			var d=document.createElement('div');d.className='u2-cic';
			d.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+(CI[key]||CI_DEF)+'</svg>';
			c.insertBefore(d,c.firstChild);
		}
	}

	function buildStart(){
		var dz=document.getElementById('dragzone');
		if(!dz||dz.querySelector('.u2-start'))return;
		var box=document.createElement('div');box.className='u2-start';
		var svgFolder='<svg viewBox="0 0 48 48" fill="none" stroke="#f4d98c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 14a3 3 0 0 1 3-3h11l4 5h17a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="#f4d98c" fill-opacity=".16"/><path d="M24 36V24M18 29l6-6 6 6"/></svg>';
		var svgStar='<svg viewBox="0 0 48 48" fill="none" stroke="#f4d98c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M24 5l5.200 12.300L42 18.600l-9.800 8.500L35.200 40 24 33l-11.200 7 3-12.900L6 18.600l12.800-1.300z" fill="#f4d98c" fill-opacity=".16"/></svg>';
		function tile(svg,title,sub,fn){
			var b=document.createElement('button');b.type='button';b.className='u2-stile';
			b.innerHTML='<span class="u2-sic">'+svg+'</span><b>'+title+'</b><small>'+sub+'</small>';
			b.onclick=fn;return b;
		}
		box.appendChild(tile(svgFolder,'选择存档文件','打开窗口自己找到 progress.sav,也可以直接拖进来',function(){document.getElementById('file-load').click()}));
		var t2=tile(svgStar,'使用已设定的存档','正在查找存档位置…',useConfigured);
		t2.classList.add('u2-direct');t2.disabled=true;
		box.appendChild(t2);
		fetch('/api/save/info',{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){
			var sm=t2.querySelector('small');
			if(j&&j.found){t2.disabled=false;t2.dataset.path=j.path;sm.innerHTML='直接读取你设定的存档<br>保存时覆盖,并保留一份备份<br><span class="u2-path"></span>';sm.querySelector('.u2-path').textContent=shortPath(j.path)}
			else{sm.textContent='还没有找到存档。到「启动设置」里设好存档位置后再来。'}
		}).catch(function(){t2.querySelector('small').textContent='只能在这台 Mac 上使用这个功能。'});
		dz.insertBefore(box,dz.firstChild);
	}

	function run(){
		buildDash();buildChips();buildStart();iconifyCounters();
		var ed=document.getElementById('the-editor');
		if(!ed) return;
		labelize(ed);
		addSearch();
	}

	var timer=null;
	function schedule(){ if(timer) return; timer=setTimeout(function(){timer=null;run()},120); }
	document.addEventListener('DOMContentLoaded', function(){
		new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
		run();
	});
})();
