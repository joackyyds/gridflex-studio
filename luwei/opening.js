"use strict";
(()=>{
 const home=$("#launch"), plot=$("#lhPlot"), tip=$("#lhTip"), picker=$("#lhWindow");
 const nameOf=r=>sampleTitle(r)||r.id||"未命名记录", bayOf=r=>relay(r).bay||r.record?.station||"回路待核";
 const text=(id,s)=>{$("#lh"+id).textContent=s};
 const toWorkspace=k=>$('[data-workspace="'+k+'"]').click();
 const colors=["#00816f","#df742e","#476ada"],enabled=[true,true,true];
 let state="all", wave, interval, contacts, peak, hover=-1, demo=false, pose;
 const times=()=>wave?.ms||[];
 const status=r=>caseStatus(r)||"待核";
 function next(j){
  if(inflight||!items()[j])return;
  if(active!==j){ticket=null;select(j,0)}
  showLaunch();
 }
 function startTrace(at){
  toWorkspace(0);
  if(Number.isFinite(at)){
   chart?.jump(at);
   $("#seek")?.focus({preventScroll:true});
   $(".plot")?.scrollIntoView({block:"nearest"});
  }
 }
 window.hideLaunch=()=>{
  if(home.hidden)return;
  window.closeProject?.();home.hidden=true;document.body.classList.remove("onDeck");
 };
 window.showLaunch=function showDesk(){
  if(!items().length||inflight)return;
  master(false);document.body.classList.remove("ixWide","inFocus");
  $("#studio")?.close();$("#inventory").hidden=true;
  document.body.classList.add("onDeck");home.hidden=false;
  home.scrollTop=0;hover=-1;tip.hidden=true;
  const r=current(), title=nameOf(r);
  const type={example:"内置示例",local:"本地录波",pairs:"剩磁对照",osc:"OscGrid 实录",units:"单位换算演示",contrasts:"合成反例"};
  text("Source",[type[source]||"当前批次",viewName()].filter(Boolean).join(" · "));
  text("Bay",bayOf(r)+(r.status==="pending"?" · 待核":r.status==="conflict"?" · 冲突":""));text("Title",title);$("#lhTitle").title=title;$("#lhTitle").toggleAttribute("data-long",title.length>10);
  text("Count",String(items().length).padStart(2,"0"));text("Current",String(active+1).padStart(2,"0"));
  $("#lhPrev").disabled=active===0;$("#lhNext").disabled=active===items().length-1;
  $("#lhCheck").disabled=!batch.run||!r.id;$("#lhSettings").disabled=$("#adjust").disabled;
  demo=source==="example"&&batch.preview&&r.id==="01_reclose"&&!batch.opts?.override
   &&(!r.contact_check||r.contact_check.status==="matched")&&r.chronology?.aligned===true&&!r.alignment_required
   &&arr(relay(r).breaker).length===4&&[0,224,337,586].every((t,i)=>{
    const c=relay(r).breaker[i];
    return c.ms===t&&c.state===(i%2?"open":"closed");
   });
  const ct=!!r.phys?.window;
  $("#lhPhoto").src=demo?"./opening/contact.png":ct?"./pavilion/winding.png":"./atelier/section.png";
  $("#lhPlate").classList.toggle("lh-still",!demo);
  $("#lhPlate").classList.toggle("lh-ct",ct&&!demo);
  $("#lhPhoto").hidden=false;$("#lhClosed").hidden=true;
  $("#lhPlate").title=demo?"在设备复盘中查看该接点":"打开设备导览";
  $("#lhCaption").innerHTML="<span>"+(ct?"电流互感器":"馈线开关柜")+" · 示意</span>"+icon("arrow");
  pose=null;
  const w=r.wave;
  wave=w?.ms?.length>1&&w.ms.at(-1)>w.ms[0]&&w.i?.length===3&&w.i.every(v=>v?.length===w.ms.length)?w:null;
  peak=wave?wave.i.reduce((max,v)=>v.reduce((m,x)=>Number.isFinite(x)?Math.max(m,Math.abs(x)):m,max),0):0;
  enabled.fill(true);
  all("#lhPhases button").forEach(btn=>btn.setAttribute("aria-pressed","true"));
  $("#lhPhases").hidden=!wave;plot.hidden=!wave;$("#lhMissing").hidden=!!wave;
  $("#lhOpen").innerHTML=(wave?"设备复盘":"查看记录")+icon("arrow");
  contacts=arr(relay(r).breaker).filter(c=>Number.isFinite(c.ms)).slice().sort((a,b)=>a.ms-b.ms);
  const windows=arr(r.chronology?.windows);
  picker.replaceChildren(...windows.map(w=>new Option("合位窗 "+w.window,w.window)));
  picker.hidden=windows.length<2;
  state="all";$("#lhFind").value="";
  text("Total",items().length);
  $("#lhGroups").replaceChildren();
  for(const [k,label] of [["all","全部"],["pending","待核"],["conflict","冲突"],["consistent","相符"]]){
   const b=document.createElement("button");b.textContent=label;b.dataset.group=k;
   b.onclick=()=>{state=k;listRows()};
   $("#lhGroups").append(b);
  }
  listRows();showWindow();window.drawProject?.();
 };
 function showWindow(){
  const r=current(),win=arr(r.chronology?.windows)[picker.selectedIndex];
  interval=tripIntervals(r,times(),contacts).find(w=>w.window===win?.window&&w.aligned);
  const steps=$("#lhTimes");steps.replaceChildren();
  const rows=[];
  const add=(label,t,kind)=>{
   if(!Number.isFinite(t))return;
   const btn=document.createElement("button");
   btn.className="lh-point "+kind;
   btn.innerHTML="<i></i><span>"+esc(label)+"</span><b>"+fmt(t,3)+" <em>ms</em></b>";
   btn.disabled=!wave||t<times()[0]||t>times().at(-1);
   btn.onclick=()=>startTrace(t);
   btn.onpointerenter=btn.onfocus=()=>probe(t);
   btn.onpointerleave=btn.onblur=clearProbe;
   steps.append(btn);rows.push(t);
  };
  const start=win?.first_start?.[0],trip=win?.first_trip?.[0];
  add("保护启动",start?.ms,"start");
  add("复算首动",trip?.ms,"trip");
  if(win?.end_is_open&&contacts.some(c=>c.ms===win.end_ms&&c.state==="open")&&(!r.contact_check||r.contact_check.status==="matched")){
   add("接点分位",win.end_ms,"open");
   const closed=contacts.find(c=>c.ms>win.end_ms&&c.state==="closed");
   add("接点再合",closed?.ms,"close");
  }
  if(!rows.length)steps.textContent="未找到可核对的动作时刻";
  const summary=$("#lhSummary");
  if(r.status!=="consistent"&&r.reason)summary.textContent=r.reason.split("。")[0]+"。";
  else if(interval)summary.innerHTML="复算首动与分位接点相隔 <strong>"+fmt(interval.dt,3)+" ms</strong>。";
  else summary.textContent=(!r.chronology?.aligned||r.alignment_required)&&win?"时标待核，暂不计算动作与接点的时差。":(r.reason||status(r));
  summary.title=r.reason||summary.textContent;
  clearProbe();
 }
 function listRows(){
  const needle=$("#lhFind").value.trim().toLowerCase(),frag=document.createDocumentFragment();
  for(const b of $("#lhGroups").children)b.setAttribute("aria-pressed",String(b.dataset.group===state));
  items().forEach((r,j)=>{
   const name=nameOf(r),bay=bayOf(r);
   if(state!=="all"&&state!==r.status||![name,bay,r.id,status(r)].join(" ").toLowerCase().includes(needle))return;
   const row=document.createElement("button"),stamp=arr(r.chronology?.windows).find(w=>w.first_trip?.length)?.first_trip[0]?.ms;
   row.className="lh-columns";row.title=name;row.dataset.match=r.status||"pending";
   row.setAttribute("aria-current",String(active===j));
   row.innerHTML='<span>'+icon("wave")+esc(name)+'</span><span>'+esc(bay)+'</span><span>'+ms(stamp)+'</span><span><i></i>'+esc(status(r))+'</span>'+icon("arrow");
   row.onclick=()=>{next(j);$("#lhTitle").focus({preventScroll:true})};
   frag.append(row);
  });
  if(!frag.childElementCount)frag.append("没有匹配的录波");
  $("#lhResults").replaceChildren(frag);
 }
 function showPose(t){
  if(!demo||!interval||!Number.isFinite(t))return;
  const {position,k}=contactAt(contacts,t);
  const step=contacts[k];
  if(step!==pose){
   pose=step;
   $("#lhPhoto").hidden=position!=="open";$("#lhClosed").hidden=position!=="closed";
  }
  const caption=$("#lhCaption");
  caption.firstElementChild.textContent=position==="unknown"?"接点待核":ms(t)+"　"+(position==="closed"?"合位":"分位")+"示意";
 }
 function probe(t){
  if(!wave||t<times()[0]||t>times().at(-1))return;
  hover=nearestSample(times(),t);draw();
 }
 function clearProbe(){hover=-1;tip.hidden=true;draw()}
 const margin=43;
 function atPoint(e){
  const rect=plot.getBoundingClientRect(),T=times();
  const fraction=Math.max(0,Math.min(1,(e.clientX-rect.left-margin)/(rect.width-margin-13)));
  return T[0]+fraction*(T.at(-1)-T[0]);
 }
 plot.onpointermove=e=>probe(atPoint(e));
 plot.onpointerleave=clearProbe;
 plot.onclick=e=>startTrace(atPoint(e));
 plot.onkeydown=e=>{
  if(["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){
   e.preventDefault();
   const count=times().length;
   hover=e.key==="Home"?0:e.key==="End"?count-1:Math.min(count-1,Math.max(0,hover+(e.key==="ArrowLeft"?-1:1)));
   draw();
  }else if(e.key==="Enter"||e.key===" "){
   e.preventDefault();startTrace(times()[hover]??interval?.a??times()[0]);
  }
 };
 plot.onblur=clearProbe;
 function draw(){
  if(home.hidden||!wave||!plot.clientWidth)return;
  showPose(hover>=0?times()[hover]:interval?.b);
  const W=plot.clientWidth,H=plot.clientHeight,s=Math.min(3,devicePixelRatio||1);
  if(plot.width!==Math.round(W*s)||plot.height!==Math.round(H*s)){
   plot.width=Math.round(W*s);plot.height=Math.round(H*s);
  }
  const g=plot.getContext("2d"),T=times(),range=T.at(-1)-T[0],top=16,btm=H-26,right=W-13;
  g.setTransform(s,0,0,s,0,0);g.clearRect(0,0,W,H);
  const x=t=>margin+(t-T[0])/range*(right-margin),zero=(top+btm)/2;
  const scale=(btm-top)/2/(peak||1)*.95;
  function line(l,u,r,b,c){
   g.beginPath();g.strokeStyle=c;g.moveTo(l,u);g.lineTo(r,b);g.stroke()
  }
  g.lineWidth=1;g.fillStyle="#62717b";g.font='12px "Segoe UI",Arial,sans-serif';
  g.textAlign="right";g.textBaseline="middle";
  for(const ratio of [-1,-.5,0,.5,1]){
   const y=zero-ratio*scale*(peak||1);
   line(margin,y,right,y,ratio===0?"#c6d2d3":"#e8edee");
   if(Number.isInteger(ratio))g.fillText(fmt(ratio*(peak||1),2),margin-9,y,margin-11);
  }
  const target=range/Math.max(2,Math.floor((right-margin)/95));
  const unit=10**Math.floor(Math.log10(target));
  const tick=unit*[1,2,2.5,5,10].find(k=>k*unit>=target);
  const ticks=Math.ceil(range/tick);
  for(let i=0;i<=ticks;i++){
   const t=i===ticks?T.at(-1):T[0]+tick*i,l=x(t);
   if(i<ticks&&right-l<74)continue;
   line(l,top,l,btm,"#e8edee");
   g.textAlign=i===ticks?"right":"center";
   g.fillText(fmt(t,1)+(i===ticks?" ms":""),l,H-9);
  }
  if(interval){
   const left=x(interval.a),end=x(interval.b);
   g.fillStyle="#00816f10";g.fillRect(left,top,end-left,btm-top);
   g.setLineDash([3,3]);
   line(left,top,left,btm,colors[0]);line(end,top,end,btm,colors[1]);g.setLineDash([]);
   if(end-left>100&&left>margin+40&&end<right-40){
    g.textAlign="center";g.fillStyle="#006e60";g.fillText("首动 "+fmt(interval.a,2),left,8);
    g.fillStyle="#a64e1e";g.fillText("分位 "+fmt(interval.b,2),end,8);
   }
  }
  g.lineWidth=1.55;g.lineJoin="round";
  wave.i.forEach((series,j)=>{
   if(!enabled[j])return;
   g.beginPath();g.strokeStyle=colors[j];
   let active=false;
   for(let i=0;i<T.length;i++){
    if(!Number.isFinite(series[i])){active=false;continue}
    const u=x(T[i]),v=zero-scale*series[i];
    if(active)g.lineTo(u,v);else g.moveTo(u,v);
    active=true;
   }
   g.stroke();
  });
  if(hover>=0){
   const left=x(T[hover]);
   line(left,top,left,btm,"#28383e");
   tip.hidden=false;
   tip.textContent=ms(T[hover])+"    "+wave.i.map((a,i)=>enabled[i]?"ABC"[i]+"   "+amp(a[hover]):"").filter(Boolean).join("    ");
   tip.classList.toggle("tipLeft",left>W/2);
  }
 }
 new ResizeObserver(draw).observe(plot);
 for(const [i,key] of ["A","B","C"].entries()){
  const btn=document.createElement("button");btn.innerHTML="<i></i>"+key+" 相";
  btn.onclick=()=>{
   enabled[i]=!enabled[i];btn.setAttribute("aria-pressed",String(enabled[i]));draw();
  };
  $("#lhPhases").append(btn);
 }
 $("#lhFind").oninput=listRows;
 picker.onchange=showWindow;
 $("#lhOpen").onclick=()=>{if(!inflight)wave?toWorkspace("twin"):startTrace()};
 $("#lhAnalysis").onclick=()=>startTrace();
 $("#lhPrev").onclick=()=>next(active-1);
 $("#lhNext").onclick=()=>next(active+1);
 $("#lhHome").onclick=()=>home.scrollTop=0;
 $("#lhList").onclick=()=>{$("#lhFind").focus({preventScroll:true});$(".lh-library").scrollIntoView({block:"start"})};
 for(const [key,target] of Object.entries({File:"import",Folder:"importFolder",Settings:"adjust",Check:"diagnose",Guide:"guide"})){
  $("#lh"+key).onclick=()=>{if(!inflight)$("#"+target).click()};
 }
 $("#lhPlate").onclick=()=>{
  if(demo&&pose)window.openContact({ms:pose.ms,position:pose.state});
  else $("#guide").click();
 };
 home.onscroll=()=>{
  const records=$(".lh-library").getBoundingClientRect().top<$(".lh-bar").clientHeight+20;
  $("#lhHome").setAttribute("aria-current",records?"false":"page");
  $("#lhList").setAttribute("aria-current",records?"page":"false");
 };

})();