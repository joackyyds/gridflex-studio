"use strict";
(()=>{
 const rail=$("#ixRail"), drawer=$("#inventory"), guide=$("#exhibit");
 const glyph=name=>'<svg class="ix" aria-hidden="true"><use href="#ix-'+name+'"/></svg>';
 const sections=[
  ["board","home","批次总览"],["twin","product","设备复盘"],["0","waveform","录波与时序"],
  ["1","monitoring","故障研判"],["2","shield","保护证据"],["3","report-linechart","采样质量"],
  ["4","layers","CT 重构与验证"],["5","table","批次复核"],["6","search","证据检索"],["7","compare","仿真对照"]
 ];
 $("#sections").innerHTML=sections.map(([id,i,title])=>'<button data-workspace="'+id+'" aria-label="'+title+'">'+glyph(i)+'<span>'+title+'</span></button>').join("");
 const light=$("#changeTheme");
 $("#appearance").append(light);
 function appearance(){
  const dark=document.documentElement.dataset.theme==="night";
  light.innerHTML=glyph(dark?"sun":"moon")+"<span>"+(dark?"浅色":"深色")+"外观</span>";
 }
 light.addEventListener("click",appearance);appearance();
 function expand(on){
  document.body.classList.toggle("ixWide",on);
  for(const btn of [$("#slideRail"),$("#openRail")]){
   btn.setAttribute("aria-expanded",String(on));
   btn.setAttribute("aria-label",on?"收起导航":"展开导航");
  }
  $("#slideRail use").setAttribute('href','#ix-double-chevron-'+(on?"left":"right"));
 }
 const toggle=()=>expand(!document.body.classList.contains("ixWide"));
 $("#slideRail").onclick=$("#openRail").onclick=toggle;
 document.addEventListener("pointerdown",e=>{
  if(matchMedia("(max-width:1280px)").matches&&!rail.contains(e.target)&&!$("#openRail").contains(e.target))expand(false);
 });
 function activeView(){
  const mode=!drawer.hidden?"board":$("#studio")?"twin":String(tab);
  for(const el of all("[data-workspace]"))el.setAttribute("aria-current",el.dataset.workspace===mode?"page":"false");
  if(!$("#studio"))document.body.classList.remove("inFocus");
 }
 function show(id){
  if(inflight||!batch)return;
  window.hideLaunch?.();
  if(matchMedia("(max-width:1280px)").matches)expand(false);
  master(false);
  if(id==="board"){overview();return}
  drawer.hidden=true;
  if(id==="twin"){
   if(!$("#studio")){
    if(!$("#cabinet"))select(active,0);
    if($("#cabinet"))$("#cabinet").click();
    else notify("这条记录没有可用于三维复盘的电流波形。");
   }
  }else{
   $("#studio")?.close();
   if(tab!==Number(id))select(active,Number(id));
  }
  activeView();
 }
 for(const btn of all("[data-workspace]"))btn.onclick=()=>show(btn.dataset.workspace);
 document.addEventListener("keydown",e=>{
  if(e.key!=="Escape"||$("dialog[open]")||$(":popover-open"))return;
  if(document.body.classList.contains("ixWide")){e.stopImmediatePropagation();expand(false)}
  else if(!drawer.hidden){e.stopImmediatePropagation();drawer.hidden=true;activeView()}
  else if(document.body.classList.contains("inFocus")){e.stopImmediatePropagation();focusMode(false)}
 },true);
 const views=new MutationObserver(activeView);
 views.observe($(".shell"),{childList:true});
 views.observe($("#tabs"),{childList:true});
 activeView();

 // The grid lists existing records. Opening a row preserves the original batch and evidence.
 function overview(){
  if($("#playTrace")?.getAttribute("aria-pressed")==="true")$("#playTrace").click();
  focusMode(false);
  drawer.hidden=false;
  const list=items(),count=kind=>list.filter(c=>c.status===kind).length;
  const label=source==="example"?"内置示例":source==="local"?"本地导入":"当前批次";
  drawer.innerHTML='<div class="ixTitle"><h2>批次总览</h2><button id="resumeCase">返回当前记录</button></div>'+
   '<p class="batchLine">'+label+'　/　'+list.length+' 条记录<br>相符 '+count("consistent")+'　　 待核 '+count("pending")+'　　 冲突 '+count("conflict")+'</p>'+
   '<div class="ixGrid"><div class="ixList"><table><thead><tr><th>记录</th><th>回路</th><th>复核状态</th></tr></thead><tbody></tbody></table></div>'+
   '<div class="ixFind"><label for="lookup">检索记录</label><input id="lookup" type="search" autocomplete="off" placeholder="搜索案号、回路或状态">'+
   '<div class="ixFilters"></div><div class="ixDesc" role="status"></div><section id="batchPreview" aria-label="所选记录预览"></section></div></div>';
  $("#resumeCase").onclick=()=>{drawer.hidden=true;activeView()};
  const input=$("#lookup"),body=drawer.querySelector("tbody");
  const preview=$("#batchPreview");
  function inspect(row,r,name,bay){
   if(row===body.querySelector('[data-preview]'))return;
   body.querySelector('[data-preview]')?.removeAttribute('data-preview');
   row.dataset.preview='';
   const wave=r.wave, times=wave?.ms;
   preview.innerHTML='<div class="previewBay">'+esc(bay)+'</div><h3>'+esc(name)+'</h3>';
   if(times?.length>1&&wave.i?.length===3){
    const chart=document.createElement('canvas');
    chart.width=840;chart.height=232;chart.setAttribute('role','img');chart.setAttribute('aria-label','三相二次电流缩略图');
    const pen=chart.getContext('2d');
    pen.lineWidth=2;pen.strokeStyle='#384551';pen.beginPath();pen.moveTo(0,116);pen.lineTo(840,116);pen.stroke();
    const peak=wave.i.reduce((max,v)=>v.reduce((m,x)=>Number.isFinite(x)?Math.max(m,Math.abs(x)):m,max),0)||1;
    const duration=times.at(-1)-times[0]||1;
    wave.i.forEach((v,j)=>{
     pen.beginPath();pen.strokeStyle=['#67e6d2','#ffa354','#92aeff'][j];pen.lineWidth=2.6;
     let cont=false;
     v.forEach((x,k)=>{
      if(!Number.isFinite(x)){cont=false;return}
      const u=840*(times[k]-times[0])/duration,y=116-98*x/peak;
      if(cont)pen.lineTo(u,y);else pen.moveTo(u,y);
      cont=true;
     });pen.stroke();
    });
    preview.append(chart);
    const desc=document.createElement('small');
    desc.textContent='三相二次电流　'+ms(times[0])+' – '+ms(times.at(-1));
    preview.append(desc);
   }
   const reason=document.createElement('div');reason.className='previewReason';
   reason.textContent=r.reason||caseStatus(r)||'待核';
   preview.append(reason);
   const go=document.createElement('button');
   go.textContent='打开记录';go.onclick=()=>row.click();preview.append(go);
  }
  let group="";
  function rows(){
   const fragment=document.createDocumentFragment();
   let first,chosen;
   const q=input.value.toLowerCase().trim();
   list.forEach((r,j)=>{
    const name=sampleTitle(r)||r.id, bay=relay(r).bay||r.record?.station||"—", status=caseStatus(r)||"待核";
    if(group&&r.status!==group||q&&![name,bay,status,r.id].join(" ").toLowerCase().includes(q))return;
    const row=document.createElement("tr");
    const open=document.createElement("button");
    open.textContent=name;open.title=r.id;
    row.insertCell().append(open);row.insertCell().textContent=bay;row.insertCell().textContent=status;
    row.onclick=()=>{drawer.hidden=true;select(j,0);$("#cabinet")?.click();activeView()};
    row.dataset.state=r.status;
    const previewRow=()=>inspect(row,r,name,bay);
    row.onpointerenter=previewRow;open.onfocus=previewRow;
    first??=previewRow;if(j===active)chosen=previewRow;
    fragment.append(row);
   });
   const n=fragment.childElementCount;
   body.replaceChildren(fragment);
   preview.replaceChildren();
   if(first)(chosen||first)();else preview.textContent='没有符合条件的记录。';
   drawer.querySelector(".ixDesc").textContent=n+" / "+list.length+" 案";
  }
  for(const [k,label] of [["","全部"],["pending","待核"],["conflict","冲突"],["consistent","相符"]]){
   const btn=document.createElement('button');
   btn.textContent=label;btn.setAttribute("aria-pressed",String(!k));
   btn.onclick=()=>{group=k;for(const x of btn.parentNode.children)x.setAttribute("aria-pressed",String(x===btn));rows()};
   drawer.querySelector(".ixFilters").append(btn);
  }
  input.oninput=rows;rows();activeView();drawer.scrollTop=0;
 }
 // Keep the order of the actual waveform and the scene when the viewport changes.
 function focusMode(on){
  document.body.classList.toggle("inFocus",on);
  const button=$("#stageFull");
  if(button){
   button.setAttribute("aria-pressed",String(on));
   button.innerHTML=glyph(on?"full-screen-exit":"full-screen")+(on?"标准视图":"专注复盘");
  }
 }
 window.attachReview=(section)=>{
  const area=section.querySelector(".bayScene");
  const head=document.createElement("div");head.className="reviewHead";
  const h=document.createElement("h2");
  h.textContent=[relay(current()).bay||current().record?.station,"设备复盘"].filter(Boolean).join(" · ");
  const full=document.createElement("button");full.id="stageFull";
  full.onclick=()=>focusMode(!document.body.classList.contains("inFocus"));
  const reset=section.querySelector(".resetView");
  head.append(h,full);area.prepend(head);
  const panel=section.querySelector(".sequence");
  const launch=document.createElement("button");
  launch.className="guideLink";launch.innerHTML=glyph('image')+'设备导览';
  launch.onclick=()=>openGuide();
  panel.insertBefore(launch,$("#exitStudio"));
  const sub=document.createElement("div");sub.className="navCube";
  for(const [item,label] of [["zoom-in","放大"],["zoom-out","缩小"],["fit-to-screen","恢复视角"]]){
   const b=document.createElement("button");b.innerHTML=glyph(item);b.title=label;b.setAttribute("aria-label",label);
   b.onclick=()=>item==="fit-to-screen"?reset.click():section.dispatchEvent(new CustomEvent('zoom-camera',{detail:item==="zoom-in"?.84:1/.84}));
   sub.append(b);
  }
  area.append(sub);
  focusMode(document.body.classList.contains("inFocus"));activeView();
 };
 window.dismissOverview=()=>{drawer.hidden=true;window.hideLaunch?.()};
 // These four positions belong to the bundled example only. Never seek a customer's record.
 function originalExample(){return source==="example"&&batch?.preview&&current()?.id==="01_reclose"&&!batch.opts?.override}
 window.openContact=picked=>{
  if(!originalExample()||inflight)return;
  const record=current();
  show("twin");
    const scene=$("#studio");
    if(!scene)return;
    const move=()=>{
     if(!originalExample()||record!==current()||scene!==$("#studio"))return;
     const idx=arr(relay(current()).breaker).filter(c=>Number.isFinite(c.ms)).slice().sort((a,b)=>a.ms-b.ms).findIndex(r=>r.ms===picked.ms&&r.state===picked.position);
     if(idx<0){notify("当前记录与示例不一致。");return}
     scene.querySelector('[data-view="3"]').click();
     scene.querySelectorAll(".records button")[idx].click();
    };
    if(scene.querySelector('[data-view="3"]').disabled)scene.addEventListener('lens-ready',move,{once:true});
    else move();
 };
 async function linkPositions(){
  const box=guide.querySelector(".verifyScene"),note=box.querySelector(".pInfo p");
  const jump=box.querySelector("#fromProof"),points=box.querySelector(".pProof");
  const [ps,bl]=box.querySelectorAll("img"),[z1,z2]=box.querySelectorAll("output");
  try{
   const response=await fetch('./positions.json');
   if(!response.ok)throw Error();
   const rows=await response.json();
   let picked;
   function selectPose(row,b){
    picked=row;
    const {ms,position,ps_mm,blend_mm}=row;
    ps.src="./ps_link/PS_"+position+".png";
    bl.src="./pavilion/hero"+(position==="closed"?"_closed":"")+".png";
    z1.textContent=ps_mm+" mm";z2.textContent=blend_mm+" mm";
    for(const btn of points.children)btn.setAttribute("aria-pressed",String(btn===b));
    note.textContent=ms+" ms　"+(position==="closed"?"合位":"分位")+"　·　两模型位移差 "+Math.abs(ps_mm-blend_mm)+" mm";
   }
   for(const row of rows){
    const b=document.createElement("button");
    b.textContent=row.ms+" ms"+(row.position==="closed"?"　合位":"　分位");
    b.onclick=()=>selectPose(row,b);points.append(b);
   }
   selectPose(rows[1],points.children[1]);
   jump.onclick=()=>{
    if(!originalExample())return;
    guide.close();window.openContact(picked);
   };
   jump.disabled=false;
   jump.hidden=!originalExample();
  }catch{note.textContent="模型核对表缺失或两份记录不一致。请检查示例文件。";jump.hidden=true}
 }
 const miniGuide=document.createElement("button");
 miniGuide.id="miniGuide";miniGuide.innerHTML=glyph('product')+"<span>设备导览</span>";
 const launchButton=document.createElement("button");
 launchButton.id="miniHome";launchButton.innerHTML=glyph("home")+"<span>回到工作台</span>";
 launchButton.onclick=()=>{expand(false);window.showLaunch?.()};
 $("#appearance").prepend(launchButton,miniGuide);
 miniGuide.onclick=()=>{expand(false);openGuide()};
 let reading;
 function openGuide(){
  if(guide.open||inflight||!batch||!current())return;
  if($("#playTrace")?.getAttribute("aria-pressed")==="true")$("#playTrace").click();
  if(!guide.childElementCount)buildGuide();
  const jump=guide.querySelector("#fromProof"),demo=originalExample();
  const id=current().id||"记录 "+(active+1),back=guide.querySelector('[data-open="close"]');
  guide.querySelector(".pContext b").textContent=demo?"录微 Studio":"F-103 教学示例";
  back.querySelector("span").textContent=id;
  back.title="返回原案 "+id;
  guide.querySelector('[data-open="twin"]').textContent=demo?"复盘":"原案复盘";
  jump.hidden=jump.disabled||!demo;
  if(reading?.run!==batch.run||reading?.index!==active||reading?.id!==id){
   reading={run:batch.run,index:active,id,top:0};
   guide.querySelector(".moments button:last-child").click();
   guide.querySelector(".wipeKeys button:nth-child(2)").click();
   guide.querySelector(".pProof button:nth-child(2)")?.click();
  }
  guide.showModal();
  // Retain the exact offset on the same screen. After reflow, resume the chapter.
  if(reading.chapter&&(reading.width!==guide.clientWidth||reading.height!==guide.clientHeight))
   reading.chapter.scrollIntoView({behavior:"instant"});
  else guide.scrollTop=reading.top;
  guide.onscroll();
 }
 $("#guide").onclick=openGuide;
 function buildGuide(){
  guide.innerHTML=`
  <div class="pGlobal"><div>
   <button data-open="board" title="录微 Studio · 批次总览" aria-label="批次总览"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 13h5l4-10 5 18 4-10h4"/></svg></button>
   <button class="siteMenu" aria-controls="guideTopics" aria-expanded="false" aria-label="功能导航"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h18M3 16h18"/></svg></button>
   <nav id="guideTopics" aria-label="录微功能">
    <button data-open="0">录波与时序</button><button data-open="1">故障研判</button><button data-open="2">保护证据</button>
    <button data-open="3">采样质量</button><button data-open="4">CT 重构</button><button data-open="5">批次复核</button>
    <button data-open="6">证据检索</button><button data-open="7">仿真对照</button>
   </nav>
   <button data-open="6" title="证据检索" aria-label="证据检索">`+glyph("search")+`</button>
  </div></div>
  <div class="pLocal"><div><div class="pContext"><b>录微 Studio</b>
   <button data-open="close" autofocus><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M10 3 5 8l5 5"/></svg>返回 <span></span></button>
  </div><nav aria-label="设备导览">
   <button class="chapterMenu" aria-label="章节导航" aria-expanded="false" aria-controls="guideChapters"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 8 8 8 8-8"/></svg></button>
   <div id="guideChapters"><button data-stop="entry">概览</button><button data-stop="proof">动作联检</button><button data-stop="cabinet">开关柜</button><button data-stop="breaker">断路器</button><button data-stop="winding">互感器</button></div>
   <button data-open="twin">复盘</button></nav></div></div>
  <section class="pHero" id="entry">
   <h2>看清分合闸</h2>
   <div class="productImg">
    <img alt="真空灭弧室分位剖面示意" src="./pavilion/hero.png">
    <div class="contactPair" hidden>
     <div><img src="./pavilion/hero_closed.png" alt="合位触头局部示意"></div>
     <div><img src="./pavilion/hero.png" alt="分位触头局部示意"></div>
    </div>
   </div>
   <div class="moments" role="group" aria-label="切换 F-103 接点时刻">
    <button aria-pressed="false">109.5 ms 复算首动</button><i></i><h3>复算首动与接点分位相隔 <span>114.5 ms</span></h3><button aria-pressed="true">224 ms 接点分位</button>
   </div>
   <div class="imageActions">
    <button class="contactToggle" aria-pressed="false">并排放大触头</button>
    <button class="compareJump">滑动对比</button>
   </div>
   <small>F-103 内置示例。两次记录的时差不能用作机械分闸时间。</small>
  </section>
  <section class="verifyScene" id="proofPlate">
   <div class="pIntro"><div><small>动作联检</small><h2>同一接点，双重视角。</h2></div>
    <p>选一个时刻。看整柜中的断路器切换位置，再从灭弧室剖面核对动触头的位移。</p></div>
   <div class="pCompare">
    <figure><img src="./ps_link/PS_open.png" alt="Process Simulate 原生柜体"><figcaption>Process Simulate <output></output></figcaption></figure>
    <figure><img src="./pavilion/hero.png" alt="Blender 灭弧室剖面"><figcaption>Blender <output></output></figcaption></figure>
   </div>
   <div class="pProof" role="group" aria-label="F-103 接点时刻"></div>
   <div class="pInfo"><p aria-live="polite">正在读取位移记录…</p><button disabled hidden id="fromProof">定位到录波</button></div>
   <small>两套模型共用 F-103 接点记录，示意行程为 28 mm。接点记录无法还原机构速度和三相动作先后。</small>
  </section>
  <section class="productShot" id="cabinetPlate">
   <img alt="开关柜装配示意" src="./pavilion/cabinet.png">
   <div><b>馈线开关柜</b><h2>从整柜到部件。</h2>
   <p>展开柜体，沿三相回路查看保护装置、断路器和电流互感器。</p>
   <button data-lens="0">查看整柜</button></div>
  </section>
  <section id="breakerPlate">
   <div class="pIntro"><div><small>真空断路器</small><h2>触头间隙，一拉就看清。</h2></div>
   <p>拖动分界线，在同一位置对照两幅剖面。左侧触头闭合，右侧触头分离。</p></div>
   <div class="wipe">
    <img src="./opening/contact.png" alt="224 ms 分位时的灭弧室剖面示意">
    <img src="./opening/closed.png" alt="109.5 ms 合位时的灭弧室剖面示意">
    <span aria-hidden="true"><i>‹　›</i></span>
    <input type="range" aria-label="拖动对比分合位，向右显示合位" min="0" max="100" value="50">
   </div>
   <div class="wipeKeys">
    <button>109.5 ms 合位</button><button>左右对照</button><button>224 ms 分位</button>
   </div>
   <div class="pInfo"><small>F-103 内置示例。分界线只切换图像，不代表时间或触头行程。</small><button data-lens="3">查看触头</button></div>
  </section>
  <section class="productShot" id="windingPlate">
   <img alt="电流互感器二次侧绕组" src="./pavilion/winding.png">
   <div><b>电流互感器</b><h2>看绕组，读电流。</h2>
   <p>移动录波游标，对照同一时刻 A、B、C 三相二次电流。</p>
   <button data-lens="2">查看相电流</button></div>
  </section>`;
  linkPositions();
  const stills=guide.querySelectorAll(".moments button"),image=guide.querySelector(".productImg img");
  const compare=guide.querySelector(".contactPair"),toggle=guide.querySelector(".contactToggle");
  function compareContacts(on){
   compare.hidden=!on;
   image.hidden=on;
   toggle.setAttribute("aria-pressed",String(on));
   toggle.textContent=on?"返回三相剖面":"并排放大触头";
   for(const x of stills)x.setAttribute("aria-pressed",String(on||image.src.endsWith(x===stills[0]?"hero_closed.png":"hero.png")));
  }
  toggle.onclick=()=>compareContacts(compare.hidden);
  stills.forEach((b,i)=>b.onclick=()=>{
   image.src=i?"./pavilion/hero.png":"./pavilion/hero_closed.png";
   image.alt=i?"真空灭弧室分位剖面示意":"真空灭弧室合位剖面示意";
   compareContacts(false);
  });
  // Both poses use the same camera. The slider clips pixels, never interpolates travel.
  const wipe=guide.querySelector(".wipe"),range=wipe.querySelector("input");
  const presets=Array.from(guide.querySelectorAll(".wipeKeys button"));
  function scrub(){
   const part=range.valueAsNumber;
   wipe.style.setProperty("--cut",part+"%");
   range.setAttribute("aria-valuetext","合位图占 "+part+"%，分位图占 "+(100-part)+"%");
   presets.forEach((b,k)=>b.setAttribute("aria-pressed",String(part===100-50*k)));
  }
  range.oninput=scrub;
  presets.forEach((b,k)=>b.onclick=()=>{range.value=100-50*k;scrub()});
  scrub();
  const menus=Array.from(guide.querySelectorAll("[aria-controls]"));
  function expandMenu(selected){
   menus.forEach(b=>b.setAttribute("aria-expanded",String(b===selected)));
  }
  for(const b of menus)b.onclick=()=>expandMenu(b.getAttribute("aria-expanded")==="true"?null:b);
  guide.addEventListener("click",e=>{if(!e.target.closest("[aria-controls]"))expandMenu()});
  guide.addEventListener("close",()=>expandMenu());
  guide.addEventListener("cancel",e=>{
   const open=menus.find(b=>b.getAttribute("aria-expanded")==="true");
   if(open){e.preventDefault();expandMenu();open.focus()}
  });
  guide.querySelector(".compareJump").onclick=()=>{
   range.value=50;scrub();guide.querySelector('[data-stop="breaker"]').click();
   range.focus({preventScroll:true});
  };
  const links=Array.from(guide.querySelectorAll("[data-stop]"));
  const targets=links.map(b=>guide.querySelector(b.dataset.stop==="entry"?"#entry":"#"+b.dataset.stop+"Plate"));
  function track(){
   if(!guide.open)return;
   const i=Math.max(0,targets.findLastIndex(x=>x.getBoundingClientRect().top<guide.clientHeight*.45));
   Object.assign(reading,{top:guide.scrollTop,chapter:targets[i],width:guide.clientWidth,height:guide.clientHeight});
   links.forEach((b,k)=>b.setAttribute("aria-current",String(i===k)));
  }
  guide.onscroll=track;
  links.forEach((btn,i)=>btn.onclick=()=>targets[i].scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"}));
  for(const b of guide.querySelectorAll('[data-open],[data-lens]')){
   b.onclick=()=>{
    guide.close();
    if(b.dataset.open==="close")return;
    show(b.dataset.open||"twin");
    if(b.dataset.lens!==undefined){
     const target=$('#studio [data-view="'+b.dataset.lens+'"]');
     if(target&&!target.disabled)target.click();
     else if(target)$("#studio").addEventListener('lens-ready',()=>target.click(),{once:true});
    }
   };
  }
  links[0].setAttribute("aria-current","true");
 }
})();
