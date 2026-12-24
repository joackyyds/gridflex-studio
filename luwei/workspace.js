"use strict";
(()=>{
 const root=$("#projectView"), qs=s=>root.querySelector(s);
 const shape={
  prev:"M15 5l-7 7 7 7",next:"M9 5l7 7-7 7",export:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  mark:"M3 12h4l3-7 4 14 3-7h4",
  home:"M3 11l9-8 9 8v9h-6v-6H9v6H3z",
  inbox:"M7 4h10l4 10v5H3v-5zM3 14h5l2 3h4l2-3h5",
  docs:"M6 3h8l5 5v13H6zM13 3v6h6",
  issue:"M19 8a8 8 0 1 1-3-3M18 4l2-1 1 3M7 14l4-5 3 4 6-8",
  project:"M11 7H8a5 5 0 0 0 0 10h4m-4-4h8m-4-7h4a5 5 0 1 1 0 10h-2",
  branch:"M6 8v8m1 0q10 0 10-9M3.5 5.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m0 13a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m11-14a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  glass:"M16 16l5 5M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0",
  more:"M5 12h.1m6.9 0h.1m6.9 0h.1",
  plus:"M5 12h14M12 5v14",close:"M6 6l12 12M18 6 6 18",
  down:"M7 10l5 5 5-5",right:"M10 7l5 5-5 5",back:"M14 7l-5 5 5 5",
  pulse:"M14 2 4 14h7l-1 8 10-12h-7z",
  node:"M3 3h5v5H3zM16 16h5v5h-5zM12 6h3a3 3 0 1 1 0 6H9a3 3 0 1 0 0 6h3",
  star:"M12 2l2.9 6.4 6.8.8-5 4.9 1.3 7-6-3.4-6 3.4 1.3-7-5-4.9 6.8-.8z",
  table:"M3 4h18v16H3zM3 9h18M3 14h18M9 9v11",
  machine:"M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10",
  tool:"M3 19 15 7M14 5l4-3 4 4-3 4-3-3M3 17l4 4-4 1zM3 6l3-3 15 15-3 3z",
  chart:"M5 18v-4m7 4V5m7 13V9",send:"M4 10 21 3l-7 17-3-7zM11 13 21 3",
  answer:"M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 3v-4l-1-1V6zM7 9h10m-10 4h6",
  check:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6",
  note:"M14 4H5v16h15v-9M10 13l1-3 8-8 3 3-8 8-4 1z",
  cpu:"M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3m4-13h3m-3 6h3M2 9h3m-3 6h3",
  up:"M12 20V5m-6 6 6-6 6 6",book:"M4 4h16v16H4zM8 4v16m3-11h5m-5 4h4",
  screen:"M4 4h16v13H4zM2 20h20",
  menu:"M3 6h18M3 12h18M3 18h18",expand:"M14 4h6v6m-6 0 6-6M10 20H4v-6m6 0-6 6"
 };
 const svg=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="i-'+name+'"><path d="'+shape[name]+'"/></svg>';
 const btn=(act,ico,txt='',title=txt)=>'<button type="button" data-job="'+act+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+(ico?svg(ico):'')+(txt?'<span>'+esc(txt)+'</span>':'')+'</button>';
 const titleOf=r=>sampleTitle(r)||r.id||"未命名记录";
 const bayOf=r=>relay(r).bay||r.record?.station||"回路待核";
 const statusOf=r=>caseStatus(r)||"待核";
 const tags=["概览","事件日志","双窗对照","录波清单"];
 let mode=location.hash!=="#home",section=location.hash==="#twins"?"twins":"summary",filterBy="all",shown,expandList=false;
 let pins=new Set(),record=null,query="",listTop=0,returnTo=null,fromScope=null;
 let twin=null,draft="",pairReady=false;
 const offsets=new Map();
 const matched=()=>keys().filter(i=>{
  const r=items()[i];
  return (filterBy==="all"||r.status===filterBy)&&[titleOf(r),bayOf(r),r.id].join(" ").toLowerCase().includes(query.trim().toLowerCase());
 });
 function remember(){
  if(root.hidden||!record)return;
  const reader=qs(".wk-reader");
  if(section==="list")listTop=reader.scrollTop;else offsets.set(section,reader.scrollTop);
  const slider=qs(".tcRange");
  if(slider)twin={value:slider.value,phase:qs(".tcTop select").selectedIndex};
 }
 function go(next){
  if(next===section)return;
  remember();section=next;displaySection();
 }
 function backLabel(){
  const label=fromScope?"多轨录波":mode?"工作区":"工作台";
  const back=$("#studioIntro");
  back.querySelector(".studioName").textContent=label;
  back.title="返回"+label;
  back.setAttribute("aria-label",back.title);
  const mini=$("#miniHome span");
  if(mini)mini.textContent=mode?"回到工作区":"回到工作台";
 }
 window.syncProjectRecord=()=>{
  if(fromScope&&fromScope!==current()){fromScope=null;backLabel()}
 };

 const keys=()=>items().map((_,i)=>i);
 const openDesk=page=>$('[data-workspace="'+page+'"]').click();
 const safeScope=(start,end)=>typeof window.openScopeView==="function"?window.openScopeView(start,end):openDesk(0);
 const strip=()=>root.classList.remove("navOpen");
 function showClassic(){mode=false;window.closeProject();backLabel();$("#launch").scrollTop=0;$("#lhHome").focus()}
 window.closeProject=()=>{
  remember();
  if(!root.hidden&&root.contains(document.activeElement))returnTo=document.activeElement;
  root.hidden=true;document.body.classList.remove("projectOn");strip();dismiss()
 };
 window.seekWorkspace=(t,eventIndex)=>{
  const scope=$("#scopeView");
  if(scope.open){fromScope=current();scope.close();backLabel()}
  openDesk(0);
  if(!chart){openDesk(2);return}
  if(Number.isInteger(eventIndex)&&current().chronology?.events?.[eventIndex]){
   const e=current().chronology.events[eventIndex];
   const check=eventWarning(e);
   chart.event(eventIndex);
   if(check||tab!==0)return;
   const row=$('.chronology [data-index="'+eventIndex+'"]');
   if(row)row.parentElement.scrollTop=row.offsetTop-row.parentElement.clientHeight/2;
  }else if(Number.isFinite(t))chart.jump(t);
  $("#seek")?.focus({preventScroll:true});$(".plot")?.scrollIntoView({block:"nearest"})
 };
 function eventWarning(e){
  const r=current(),times=r.wave?.ms;
  if(needsClock(r.chronology,e))return "对时待核";
  if(!times?.length||!Number.isFinite(e.ms))return "查来源";
  return e.ms<times[0]||e.ms>times.at(-1)?"录波窗外":"";
 }
 $("#lhDesk").onclick=()=>{mode=true;drawProject()};
 $("#studioIntro").onclick=()=>{
  if(inflight)return;
  const reopen=fromScope===current();fromScope=null;backLabel();
  showLaunch();
  if(reopen)safeScope()
 };
 backLabel();
 function dismiss(){
  if(qs(".wk-compose")?.open)qs(".wk-compose").close();
  qs(".wk-compose")?.remove()
 }
 const group=(name,inside)=>'<details open><summary>'+name+svg('down')+'</summary>'+inside+'</details>';
 function recordBtn(i){
  const r=items()[i];
  return btn('rec-'+i,'node',titleOf(r),bayOf(r)+' · '+titleOf(r)).replace('<button ','<button aria-current="'+String(i===active)+'" ')
 }
 function displayNav(){
  const short=[...pins].filter(i=>items()[i]);
  const favorites=short.length?short.map(recordBtn).join(''):'<small>点星号收藏当前记录</small>';
  const list=keys().filter(i=>!short.includes(i));
  const nav=qs(".wk-left");
  const off=nav.scrollTop, folded=Array.from(nav.querySelectorAll("details"),d=>!d.open);
  nav.innerHTML='<div class="wk-import">'+btn("upload","plus","导入文件")+btn("folder","docs","导入目录")+'</div>'+
   '<div class="wk-first">'+btn("list","inbox","录波清单")+btn("trace","pulse","录波与时序")+btn("scope","chart","多轨录波")+btn("twin","branch","设备复盘")+'</div>'+
   group("复核工具",btn("check","answer","联合复核")+btn("settings","tool","定值重算")+btn("notes","note","交接单")+btn("guide","machine","设备导览 · 示例")+btn("classic","home","触头工作台"))+
   group("收藏",favorites)+
   group(source==="example"?"内置示例":"本批记录",list.slice(0,expandList?list.length:6).map(recordBtn).join('')+(list.length>6?btn("all","more",expandList?"收起":"展开全部 "+list.length+" 条"):""));
  nav.querySelectorAll("details").forEach((d,i)=>{d.open=!folded[i]});
  qs(".wk-first [data-job=list]").setAttribute("aria-current",String(section==="list"));
  qs(".wk-rail [data-job=summary]").setAttribute("aria-current",String(section==="summary"));
  qs(".wk-rail [data-job=list]").setAttribute("aria-current",String(section==="list"));
  nav.scrollTop=off;
  qs('[data-job="pin"]').setAttribute('aria-pressed',String(pins.has(active)));
  const pin=qs('[data-job="pin"]');
  pin.title=pins.has(active)?"取消收藏":"收藏当前记录";pin.setAttribute("aria-label",pin.title);
 }
 function localActions(){
  return btn("scope","chart","多轨录波")+btn("guide","machine","设备导览","设备导览 · F-103 示例")+btn("mode","check","在线复盘","查看数据来源")+btn("ask","send","助手","向当前记录提问");
 }
 function receipt(r){
  if(!paired&&source!=="local")return "";
  let label="本地导入 · "+items().length+" 条记录", action=btn("list","inbox","检查清单");
  if(paired){
   const [before,after]=[paired.before,paired.after].map(b=>b.cases.find(x=>x.id===r.id));
   const left=effectiveSettings(before),right=effectiveSettings(after);
   const changed=[...new Set([...left.keys(),...right.keys()])].filter(k=>left.get(k)!==right.get(k));
   let setting=!left.size||!right.size?"定值待核":changed.length?"定值变化 "+changed.length+" 项":"读取定值未变";
   if(after.override_applied===false)setting="本案未应用替换定值";
   label=viewName()+"结果 · "+setting;
   action=btn("difference","tool","改前对照");
  }
  if((batch.receipt?.within_deadline??batch.within_deadline)===false)label+=" · 批次超时";
  return '<div class="wk-receipt"><span>'+esc(label)+'<small>当前导出批次 '+esc(batch.run)+'</small></span>'+action+'</div>'
 }
 function details(){
  const r=current(),line=bayOf(r);
  const windows=arr(r.chronology?.windows);
  const sourceLabel=({example:"内置示例",local:"本地导入",osc:"OscGrid 实录",pairs:"剩磁对照",contrasts:"对照案例",units:"换算示例"})[source]||"本地记录";
  qs(".wk-path").innerHTML=btn("nav","menu","","切换导航")+btn("list","inbox",sourceLabel,"回到录波清单")+svg("right")+btn("summary","node",line,titleOf(r))+btn("pin","star","","收藏当前记录");
  const waves=document.createElement("div");
  waves.className="wk-waves";
  const points=window.paintTwinCursor(waves,r);
  pairReady=!!points;
  const desc=points?'从保护首动到接点分位，第一窗相隔 '+ms(points[0].dt)+'，第二窗相隔 '+ms(points[1].dt)+'。':(r.reason||statusOf(r));
  const main=qs(".wk-main");
  main.innerHTML='<div class="wk-titleIcon">'+svg("node")+'</div><h2>'+esc(titleOf(r))+'</h2><p class="wk-lead">'+esc(desc)+'</p>'+(points&&batch.preview?'<button class="wk-compare" data-job="twins">对比两次分闸 <svg><use href="#arrow"/></svg></button>':'')+
    '<div class="wk-meta">'+btn("check",r.status==="consistent"?"check":"issue",statusOf(r))+btn("log","chart",windows.length?windows.length+" 个合位窗":"事件日志")+btn("twin","machine",line)+btn("source","docs",r.id||sourceLabel)+'</div>'+
    receipt(r)+(r.corroboration?'<div class="wk-receipt"><span>'+esc(r.corroboration.type?r.corroboration.type+' 波形候选 · 整案待核':'独立复核待核')+'<small>逐相定时限及电压、电流突变</small></span>'+btn("inspectWave","pulse","核对依据")+'</div>':'')+'<details open class="wk-files"><summary>查看本案'+svg("down")+'</summary><div>'+btn("trace","docs","录波与时序")+btn("evidence","docs","保护证据")+btn("quality","docs","采样质量")+btn("twin","machine","设备复盘")+btn("motion","machine","机构演示")+'</div></details>'+
    (points?'<h3>两次动作对照</h3>':'<h3>复核记录</h3><div class="wk-points"></div>');
  if(points)main.append(waves);
  else eventLog(qs(".wk-points"),true);
 }
 function eventLog(holder,brief=false){
  const events=arr(current().chronology?.events);
  if(!events.length){
   holder.innerHTML='<p>没有可定位的时序事件。</p>'+btn("evidence","docs","查看保护证据");return;
  }
  const rows=events.map((e,i)=>[e,i]);
  const highlights=brief?rows.filter(([e])=>e.first||e.source==="contact"):rows;
  const entries=highlights.length?highlights:rows.slice(0,5);
  holder.innerHTML='<div class="wk-log">'+entries.map(([e,i])=>{
   const warning=eventWarning(e);
   return '<button data-job="event-'+i+'" title="'+esc(warning?warning+" · 核对来源":"定位此事件")+'"><span>'+esc(eventTitle(e))+'</span><span>'+esc([e.key||e.id,e.stage,e.phase].filter(Boolean).join(" · "))+(warning?'<em>'+esc(warning)+'</em>':'')+'</span><b>'+ms(e.ms)+'</b></button>';
  }).join("")+'</div>';
 }
 function steps(){
  const area=qs(".wk-steps"),limited=query.trim()||filterBy!=="all",ids=limited?matched():keys(),pos=ids.indexOf(active);
  const prev=area.querySelector('[data-job=prev]'),next=area.querySelector('[data-job=next]');
  prev.disabled=pos<=0;next.disabled=pos===ids.length-1;
  const counter=area.querySelector('[data-job=list]');
  counter.querySelector('span').textContent=pos<0?"命中 "+ids.length+" 条":(limited?"已筛 ":"")+(pos+1)+" / "+ids.length;
  counter.title=limited?"返回筛选结果":"打开录波清单";
 }
 function showList(){
  const main=qs(".wk-main");
  main.innerHTML='<h2>录波清单</h2><div class="wk-find">'+svg("glass")+'<input id="wkFind" type="search" autocomplete="off" placeholder="搜索记录、回路或案号" aria-label="搜索记录、回路或案号"><select aria-label="复核状态"><option value="all">全部</option><option value="pending">待核</option><option value="conflict">冲突</option><option value="consistent">相符</option></select></div><div class="wk-list"></div>';
  const input=qs("#wkFind"),sel=qs(".wk-find select");
  sel.value=filterBy;input.value=query;
  const reset=document.createElement("button");
  reset.textContent="清除";reset.type="button";qs(".wk-find").append(reset);
  function fill(){
   filterBy=sel.value;query=input.value;
   const ids=matched();
   reset.hidden=!query&&filterBy==="all";
   qs(".wk-list").innerHTML=ids.map(i=>{
    const r=items()[i];
    return '<button data-job="rec-'+i+'" aria-current="'+(i===active)+'"><span>'+svg('node')+esc(titleOf(r))+'<small>'+esc(r.id)+'</small></span><span>'+esc(bayOf(r))+'</span><span data-state="'+esc(r.status)+'">'+esc(statusOf(r))+'</span></button>';
   }).join("")||'<p>没有匹配的记录。请清除筛选或换个关键词。</p>';
   steps()
  }
  input.oninput=sel.onchange=()=>{qs(".wk-reader").scrollTop=0;fill()};fill();
  reset.onclick=()=>{sel.value="all";input.value="";fill();input.focus()};
  input.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing&&e.keyCode!==229)qs(".wk-list button")?.click()};
 }
 function displaySection(){
  const main=qs(".wk-main");main.replaceChildren();
  const views={summary:0,log:1,twins:2,list:3};
  qs(".wk-tabs").querySelectorAll("button").forEach((b,i)=>b.setAttribute("aria-pressed",String(i===views[section])));
  if(section==="summary")details();
  if(section==="log"){main.innerHTML='<h2>事件日志</h2><p class="wk-caption">'+esc(titleOf(current()))+' · 点事件可核对来源</p><div class="wk-points"></div>';eventLog(qs(".wk-points"))}
  if(section==="twins"){
   main.innerHTML='<h2>双窗对照</h2><div class="wk-waves"></div>';
   if(!window.paintTwinCursor(qs('.wk-waves'),current())){
    main.insertAdjacentHTML("beforeend",'<div class="wk-links">'+btn("log","docs","查看事件日志")+btn("evidence","tool","核对保护证据")+'</div>');
   }
  }
  if(section==="list")showList();
  if(twin&&qs(".tcRange")){
   qs(".tcTop select").selectedIndex=twin.phase;
   qs(".tcRange").value=twin.value;
   qs(".tcTop select").dispatchEvent(new Event("change"));
  }
  qs(".wk-reader").scrollTop=section==="list"?listTop:offsets.get(section)||0;
  displayNav();steps();
 }
 function compose(){
  dismiss();
  const dlg=document.createElement("dialog");dlg.className="wk-compose";dlg.setAttribute("aria-label","询问本案");
  dlg.innerHTML='<div class="wk-composeHead">'+btn("prompt-0","note","复核")+btn("prompt-1","answer","提问")+btn("prompt-2","branch","对照")+
   '<span class="wk-machine">'+svg("screen")+'示例工作区</span>'+btn("maximize","expand","","放大或还原")+btn("close","close","","关闭")+'</div>'+
   '<div class="wk-entry"><label><span>'+svg("node")+esc(titleOf(current()))+'</span><textarea id="wkQuestion" rows="3" aria-describedby="wkCount" aria-label="输入问题" placeholder="核对当前记录中的事件、接点与定值"></textarea></label>'+
   '<div class="wk-foot">'+svg("docs")+'<span>'+esc(bayOf(current()))+'</span>'+svg("cpu")+'<select id="wkEngine" aria-label="复核方式"><option value="local">本机复核</option><option value="qwen">Qwen 取证</option></select>'+
   '<output id="wkCount" aria-live="polite"></output><small>Ctrl + Enter</small>'+btn("submit","up","","提交问题")+'</div></div>';
  root.append(dlg);
  const input=qs("#wkQuestion");
  const suggestions=["核对首动、SOE 和接点，哪些证据还不够？","",pairReady?"两次保护动作分别对应哪条分位接点？":"当前记录的保护动作与定值是否相符？"];
  const limit=$("#consultAsk").maxLength, send=qs('[data-job="submit"]');
  function count(){
   const n=Array.from(input.value).length;
   qs("#wkCount").textContent=n>limit?"请删减 "+(n-limit)+" 字":n+" / "+limit;
   send.disabled=n>limit||!input.value.trim()
  }
  input.oninput=()=>{draft=input.value;count()};
  const prompts=dlg.querySelectorAll('[data-job^="prompt-"]');
  prompts.forEach((b,i)=>b.onclick=()=>{
    prompts.forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
    input.value=i===1?draft:suggestions[i];count();input.focus();input.setSelectionRange(input.value.length,input.value.length)
  });
  qs('[data-job="maximize"]').onclick=()=>dlg.classList.toggle("wk-large");
  qs('[data-job="close"]').onclick=dismiss;
  dlg.addEventListener("cancel",()=>dlg.remove(),{once:true});
  const submit=()=>{
   if(send.disabled){input.focus();return}
   const text=input.value.trim(),qwen=qs("#wkEngine").value==="qwen";
   if(!text){input.focus();return}
   draft="";dismiss();window.askReview(text,qwen)
  };
  qs('[data-job="submit"]').onclick=submit;
  input.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing&&(e.ctrlKey||e.metaKey)){e.preventDefault();submit()}};
  dlg.showModal();prompts[draft?1:0].click();
 }
 function openRecord(i){
  if(!items()[i])return;
  if(i===active){go("summary");return}
  const stay=section==="log"||section==="twins";
  ticket=null;select(i,0);
  if(!stay)section="summary";
  window.showLaunch();
 }
 const actions={
  prev:()=>{const ids=matched();openRecord(ids[ids.indexOf(active)-1])},
  next:()=>{const ids=matched();openRecord(ids[ids.indexOf(active)+1])},
  start:()=>window.showStart(),motion:()=>window.showMechanism(),classic:showClassic,guide:()=>$("#guide").click(),scope:()=>safeScope(),
  difference:()=>{
   openDesk(0);
   const panel=$("#panel .revisit"),more=panel?.querySelector(":scope > details");
   if(more)more.open=true;
   panel?.scrollIntoView({block:"start"});$("#impactOpen")?.focus({preventScroll:true})
  },
  inspectWave:()=>openDesk(1),trace:()=>openDesk(0),twin:()=>openDesk("twin"),settings:()=>$("#adjust").click(),check:()=>$("#diagnose").click(),
  upload:()=>$("#import").click(),folder:()=>$("#importFolder").click(),notes:()=>$("#notes").click(),
  evidence:()=>openDesk(2),quality:()=>openDesk(3),source:()=>openDesk(5),ct:()=>openDesk(4),ask:()=>openDesk(6),
  find:()=>{go("list");qs("#wkFind").focus();qs("#wkFind").select()},
  mode:()=>{notify($("#runInfo").textContent+"。仅供在线复盘，不写入装置。")},
  pin:()=>{if(pins.has(active))pins.delete(active);else pins.add(active);displayNav()},
  all:()=>{expandList=!expandList;displayNav()},
  nav:()=>root.classList.toggle("navOpen"),shade:strip
 };
 root.addEventListener("click",e=>{
  const job=e.target.closest("button[data-job]")?.dataset.job;
  if(!job||inflight)return;
  if(job!=="nav"&&job!=="pin"&&job!=="all")strip();
  if(job.startsWith("rec-"))return openRecord(Number(job.slice(4)));
  if(job.startsWith("event-")){
   const i=Number(job.slice(6)),e=current().chronology.events[i];
   if(!Number.isFinite(e.ms)||!current().wave){openDesk(2);return}
   window.seekWorkspace(e.ms,i);return
  }
  if(["summary","twins","list","log"].includes(job)){
   go(job);return;
  }
  if(Object.hasOwn(actions,job))actions[job]();
 });
 document.addEventListener("keydown",e=>{
  if(root.hidden||!$("#welcome").hidden||$("dialog[open]")||e.isComposing)return;
  if($(":popover-open"))return;
  if(e.key==="Escape"){
   if(root.classList.contains("navOpen"))strip();
   else go("summary");
   return;
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();actions.find()}
 });
 window.drawProject=()=>{
  if(!mode)return;
  fromScope=null;backLabel();
  const resume=root.hidden;
  root.hidden=false;document.body.classList.add("projectOn");
  if(shown===batch&&record===current()&&qs(".wk-reader")){
   if(!resume){remember();displaySection()}
   (returnTo?.isConnected&&returnTo.getClientRects().length?returnTo:qs(".wk-tabs [aria-pressed=true]")).focus({preventScroll:true});
   returnTo=null;
   return
  }
  const navOffset=shown===batch?qs(".wk-left")?.scrollTop:0;
  if(shown!==batch){
   if(shown)section="summary";
   shown=batch;filterBy="all";query="";listTop=0;expandList=false;pins=new Set([active]);
   if(source==="example"&&items().length>1)pins.add(1);
  }
  record=current();twin=null;draft="";offsets.clear();returnTo=null;
  const rail=btn("classic","mark","","触头工作台")+btn("summary","home","","首页")+btn("list","inbox","","批次记录")+btn("guide","machine","","设备导览")+btn("scope","branch","","多轨录波")+btn("find","glass","","搜索 Ctrl+K");
  const tabs=["summary","log","twins","list"].map((v,i)=>btn(v,null,tags[i])).join("");
  root.innerHTML='<button class="wk-shade" data-job="shade" aria-label="收起导航"></button>'+
   '<div class="wk-shell"><nav class="wk-rail" aria-label="工作区">'+rail+'</nav>'+
   '<aside class="wk-side"><div class="wk-top"><button class="wk-start" data-job="start" title="返回开始页"><svg><use href="#arrow"/></svg>开始</button><b>录微</b>'+btn("find","glass","","搜索录波 Ctrl+K")+'</div><div class="wk-left"></div></aside></div>'+
   '<div class="wk-body"><div class="wk-bar"><div class="wk-path"></div>'+'<div class="wk-steps">'+btn("prev","prev","","上一条记录")+btn("list",null,"清单","返回录波清单")+btn("next","next","","下一条记录")+'</div>'+btn("upload","plus","导入")+btn("notes","note","交接单")+btn("settings","tool","定值重算")+btn("export","export","导出","导出本批结果").replace("<button ",'<button popovertarget="exports" ')+'</div>'+
   '<div class="wk-options"><div class="wk-tabs">'+tabs+'</div><div class="wk-tools">'+localActions()+'</div></div>'+
   '<div class="wk-reader"><div class="wk-main"></div></div></div>';
  if(section!=="summary")details();
  displaySection();
  if(navOffset)qs(".wk-left").scrollTop=navOffset;
 };
 window.addEventListener("DOMContentLoaded",()=>{
  if(location.hash==="#scope"){
   const ready=()=>{
    if(!batch||root.hidden)return;
    watch.disconnect();
    if(location.hash==="#scope")safeScope();
    else compose()
   };
   const watch=new MutationObserver(ready);watch.observe(root,{attributes:true});ready();
  }
 });
})();
