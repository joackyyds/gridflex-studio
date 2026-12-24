"use strict";
// Layout reference: https://discuss.saleae.com/t/i-want-to-measure-between-two-different-channels/2709
// Track arrangement: https://discuss.saleae.com/t/logic-2-4-2/1886
(()=>{
 const box=document.getElementById("scopeView"), find=s=>box.querySelector(s);
 const paths={
  back:"M20 12H4l7-7M4 12l7 7",close:"m5 5 14 14M5 19 19 5",
  play:"M6 3v18l15-9Z",pause:"M5 4h5v16H5ZM14 4h5v16h-5Z",
  add:"M10 6v8M6 10h8M15 15l6 6M18 10a8 8 0 1 0-16 0 8 8 0 1 0 16 0",
  sub:"M6 10h8M15 15l6 6M18 10a8 8 0 1 0-16 0 8 8 0 1 0 16 0",
  fit:"M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5m1-3h16m-3-3 3 3-3 3m-10 0-3-3 3-3",
  marker:"M6 4H18v8l-6 5-6-5zM12 17v4",
  rules:"M3 16 16 3l5 5-13 13ZM7 12l2 2m1-5 3 3m0-6 2 2",
  rows:"M3 4h18v16H3zM3 9h18M3 14h18M10 9v11",
  pair:"M3 8v9m18-9v9M3 13h18M7 10l-3 3 3 3m10-6 3 3-3 3",
  go:"M3 12h17m-6-6 6 6-6 6",more:"M4 7h16M4 12h16M4 17h16",
  prev:"M14 6l-6 6 6 6M4 6v12",next:"M10 6l6 6-6 6M20 6v12"
 };
 const svg=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k==="hide"?"close":k]+'"/></svg>';
 const control=(k,title)=>'<button type="button" data-sv="'+k+'" title="'+title+'" aria-label="'+title+'">'+svg(k)+'</button>';
 const cmd=k=>find('[data-sv="'+k+'"]');
 const palette=["#d3d3d4","#dcb86a","#91a2fc","#63c89d","#6fb3ff","#ff727e"],markers=["#ff747a","#66c9ff"];
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const channels=[["D0","断路器","合位 / 分位"],["E0","保护动作","复算"],["E1","装置日志","SOE"],["A0","A 相电流","二次侧 · A"],["A1","B 相电流","二次侧 · A"],["A2","C 相电流","二次侧 · A"]];
 const signalLabel=(e)=>e.source==="contact"?(e.kind==="open"?"接点分位":"接点合位"):
  [e.source==="soe"?"SOE":e.key,e.source==="soe"?e.id:"",e.stage,eventKind.get(e.kind)||"事件",e.phase].filter(Boolean).join(" ");
 const timeLabel=t=>fmt(t,5)+" ms";
 let saved;
 window.syncScopeRecord=()=>{
  if(saved&&(saved.batch!==batch||saved.record!==current()))saved=null;
 };
 window.openScopeView=function(msA,msB){
  if(box.open||!batch||inflight)return;
  // A synchronous reopen can precede the dialog's queued close event.
  box.onclose?.();
  window.syncScopeRecord();
  const r=current(),T=arr(r.wave?.ms),I=arr(r.wave?.i),q=r.chronology;
  const t0=T[0],t1=T.at(-1),span=t1-t0, aligned=q?.aligned===true&&!r.alignment_required;
  const label=sampleTitle(r)||r.id||"当前记录", bay=relay(r).bay||r.record?.station||"";
  const heading=[bay,label].filter(Boolean).join("  /  ");
  if(!(span>0&&T.every((v,i)=>Number.isFinite(v)&&(!i||v>T[i-1]))&&I.length===3&&I.every(a=>a?.length===T.length))){
   box.innerHTML='<div class="svBlank"><strong>'+esc(heading)+'</strong><p>缺少可对齐的三相电流或有效采样时标，无法显示多轨录波。</p><button>返回当前记录</button></div>';
   find("button").onclick=()=>box.close();box.showModal();return;
  }
  const valid=t=>Number.isFinite(t)&&t>=t0&&t<=t1;
  const contacts=arr(relay(r).breaker).slice().sort((a,b)=>a.ms-b.ms);
  if((r.contact_check&&r.contact_check.status!=="matched")||contacts.some((x,i)=>!Number.isFinite(x.ms)||!["closed","open"].includes(x.state)||(i&&x.ms===contacts[i-1].ms)))contacts.length=0;
  const pairs=tripIntervals(r,T,contacts).filter(w=>w.aligned&&valid(w.a)&&valid(w.b));
  const original=arr(q?.events);
  const actions=original.filter(e=>valid(e.ms)&&e.source==="calc"&&["trip","start","reset"].includes(e.kind));
  const logs=aligned?original.filter(e=>valid(e.ms)&&e.source==="soe"):[];
  const edges=contacts.slice(1).filter(c=>valid(c.ms)).map(c=>{
   const kind=c.state==="open"?"open":"close";
   const matches=original.filter(e=>e.source==="contact"&&e.kind===kind&&e.ms===c.ms);
   return matches.length===1?matches[0]:{ms:c.ms,source:"contact",kind};
  });
  const events=[...actions,...edges,...logs].sort((a,b)=>a.ms-b.ms);
  const first=pairs[0],supplied=valid(msA)||valid(msB);
  const prior=supplied?null:saved;
  const points=prior?.points??[valid(msA)?msA:first?.a??t0,valid(msB)?msB:first?.b??t1];
  function pairedEvents(p){
   return p?[actions.find(e=>e.ms===p.a&&e.kind==="trip"&&e.key===p.keys[0]&&e.window===p.window),
             edges.find(e=>e.ms===p.b&&e.kind==="open")]:[null,null];
  }
  const exactPair=()=>pairs.find(p=>p.a===points[0]&&p.b===points[1]);
  let anchors=prior?prior.anchors.map(e=>events.includes(e)?e:null):pairedEvents(exactPair());
  const peaks=I.map(v=>v.reduce((m,n)=>Number.isFinite(n)?Math.max(Math.abs(n),m):m,0));
  const max=Math.max(...peaks)||1;
  const audit=(!aligned?"日志未对时，SOE 未叠加。":"")+(!contacts.length?"缺少已核接点。":"");
  const intro=source==="example"?"内置示例":source==="local"?"本地录波":"当前批次";
  box.innerHTML=`
   <div class="svDevice"><button id="svBack" aria-label="返回当前记录">${svg("back")}返回</button><span>${intro}</span></div>
   <div class="svToolbar">
    <b title="${esc(heading)}">${esc(heading)}</b>
    ${control("prev","上一条记录事件")}${control("play","慢放 0.1 倍速，空格切换")}${control("next","下一条记录事件")}<i></i>
    ${control("sub","缩小 −")}${control("add","放大 +")}${control("fit","全程 0")}${control("pair","缩放到双游标区间 F")}
    ${control("rows","显示或隐藏测量面板")}${control("close","关闭 Esc")}
   </div>
   <div class="svLabels">${channels.map(([n,name,sub])=>'<div><em>'+n+'</em><span>'+name+'<small>'+sub+'</small></span></div>').join("")}</div>
   <canvas id="svCanvas" tabindex="0" aria-label="六轨录波。按 A 或 B 选游标，左右方向键移动一采样点，Shift 加速，回车跳转"></canvas>
   <div class="svPanel">
    <div id="svMarks">
     <div class="svBlock"><h3>时间标记${control("hide","关闭侧栏")}</h3>
      <div class="svPair">${["A","B"].map((s,i)=>'<button data-pin="'+i+'"><em>'+s+'</em><strong></strong></button>').join("")}</div>
      <div class="svDiff"><span>Δt</span><b id="svDuration"></b></div>
      <p id="svExplanation"></p>
     </div>
     <div class="svBlock"><h3>测量<span>最近样点 · A</span></h3>
      <div class="svMeasure"></div>
      <button id="svJump">在录波中定位 <span>A</span>${svg("go")}</button>
     </div>
    </div>
    <div class="svBlock svLog">
     <h3>事件<span>${events.length} 条</span>${control("hide","关闭侧栏")}</h3>
     <p class="svWarning" ${audit?"":"hidden"}>${audit}</p>
     <div id="svEvents">${events.map((e,i)=>'<button class="'+(e.source==="contact"?"svContact":e.source==="soe"?"svSOE":"")+'" data-e="'+i+'" title="'+esc(signalLabel(e))+'"><i></i><span>'+esc(signalLabel(e))+'</span><b>'+timeLabel(e.ms)+'</b></button>').join("")||"暂无可对齐事件"}</div>
    </div>
    <div id="svKeys" class="svBlock" hidden><h3>操作${control("hide","关闭侧栏")}</h3><p>单击轨道移动选中的游标。拖动标记或按 A、B 切换。左右键逐点移动，按住 Shift 一次移动十点。</p><p>拖动空白处平移，滚轮缩放。按住 Shift 拖动可重新框选两点。</p><p>按 F 查看选区，0 恢复全程。空格慢放，回车定位到录波分析。</p><p>测量取离标记最近的显示样点，标记之间是记录时差，不代表机械分闸耗时。</p></div>
   </div>
   <div class="svRail">${control("marker","时间标记与测量")}${control("rules","测量与刻度")}${control("rows","事件表")}${control("more","操作说明")}</div>
   <div class="svStatus">
    <div id="svWindows">${pairs.map((p,i)=>'<button data-pair="'+i+'">合位窗 '+esc(p.window)+'</button>').join("")}</div>
    <span class="svHint"></span><b id="svSpan"></b><button id="svJumpMini"></button>
   </div>`;
  const canvas=find("canvas"),g=canvas.getContext("2d"),pins=[...box.querySelectorAll("[data-pin]")];
  const narrow=()=>box.clientWidth<=940;
  let chips=[];
  let selected=prior?.selected??0,lo=prior?.lo??t0,hi=prior?.hi??t1,W=0,H=0,row=[],hover=null,drag=null,playing=false,raf=0,last=0;
  const minimum=Math.min(span,4*span/(T.length-1));
  const x=t=>(t-lo)*W/(hi-lo),at=u=>clamp(lo+u/W*(hi-lo),lo,hi);
  function range(a,b){
   const width=clamp(b-a,minimum,span);
   lo=clamp(a,t0,t1-width);hi=lo+width;
  }
  function zoom(f,t=points[selected]>=lo&&points[selected]<=hi?points[selected]:(lo+hi)/2){
   const factor=Math.max(f,minimum/(hi-lo));range(t-(t-lo)*factor,t+(hi-t)*factor);draw();
  }
  function pairZoom(){
   const l=Math.min(...points),r=Math.max(...points),margin=Math.max((r-l)*.1,minimum/2);
   range(l-margin,r+margin);draw();
  }
  function reveal(t){
   if(t<lo||t>hi){const h=(hi-lo)/2;range(t-h,t+h)}
  }
  function jump(){
   pause();
   const e=anchors[selected],t=points[selected];
   window.seekWorkspace(t,e?.ms===t?arr(r.chronology?.events).indexOf(e):-1);
  }
  function adjacent(dir){
   const i=events.indexOf(anchors[selected]);
   if(i>=0)return events[i+dir];
   return dir===1?events.find(e=>e.ms>=points[selected]):events.findLast(e=>e.ms<=points[selected]);
  }
  function update(){
   const [a,b]=points,pair=exactPair(),event=anchors[selected];
   const p=pair&&pairedEvents(pair).every((e,i)=>e===anchors[i])?pair:null;
   const loc=points.map(t=>nearestSample(T,t));
   pins.forEach((btn,i)=>{
    btn.querySelector("strong").textContent=timeLabel(points[i]);
    btn.setAttribute("aria-pressed",String(i===selected));
    btn.title=anchors[i]?signalLabel(anchors[i]):"自选时刻";
   });
   find("#svDuration").textContent=timeLabel(Math.abs(b-a));
   find("#svExplanation").textContent=p?"合位窗 "+p.window+" · 复算首动至接点分位":!supplied&&!first&&a===t0&&b===t1?"未配对，显示全程。":"游标间距 · 自选时刻";
   find(".svMeasure").innerHTML='<span>相别</span><span>A</span><span>B</span>'+I.map((v,j)=>'<em>'+"ABC"[j]+' 相</em>'+loc.map(i=>'<b title="样点 '+timeLabel(T[i])+'">'+fmt(v[i],4)+'</b>').join("")).join("");
   const key="AB"[selected];
   find("#svJump span").textContent=key+(event?" · "+(event.key||event.id||signalLabel(event)):"");
   find("#svJumpMini").textContent="定位 "+key+" · "+timeLabel(points[selected]);
   cmd("prev").disabled=!adjacent(-1);
   cmd("next").disabled=!adjacent(1);
   box.querySelectorAll("[data-pair]").forEach(b=>b.setAttribute("aria-pressed",String(pairs[+b.dataset.pair]===p)));
   for(const b of box.querySelectorAll("[data-e]"))b.setAttribute("aria-current",String(events[+b.dataset.e]===event));
   draw();
  }
  function move(t,i=selected,event=null){
   selected=i;points[i]=t;anchors[i]=event;reveal(t);update();
  }
  function selectEvent(e){
   pause();move(e.ms,selected,e);
   find('#svEvents [aria-current="true"]')?.scrollIntoView({block:"nearest"});
  }
  function stepEvent(dir){
   const e=adjacent(dir);
   if(e)selectEvent(e);
  }
  function pause(){
   playing=false;cancelAnimationFrame(raf);cmd("play").innerHTML=svg("play");
   cmd("play").setAttribute("aria-label",cmd("play").title="慢放 0.1 倍速，空格切换");
  }
  function play(){
   if(playing){pause();return}
   playing=true;cmd("play").innerHTML=svg("pause");last=performance.now();
    cmd("play").setAttribute("aria-label",cmd("play").title="暂停慢放");
   if(points[selected]>=t1)move(t0);
   function frame(t){
    if(t-last>=34){
     move(Math.min(t1,points[selected]+(t-last)*.1));last=t;
     if(points[selected]>=t1){pause();return}
    }
    if(playing)raf=requestAnimationFrame(frame);
   }
   raf=requestAnimationFrame(frame);
  }
  function line(x1,y1,x2,y2,color){
   g.beginPath();g.strokeStyle=color;g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
  }
  function text(str,x,y,color="#c7c7ca",align="left"){
   g.fillStyle=color;g.textAlign=align;g.fillText(str,x,y);
  }
  function draw(){
   if(!box.open||!W||!H)return;
   g.fillStyle="#1b1b1d";g.fillRect(0,0,W,H);
   const ruler=row[0][0],step=(hi-lo)/Math.max(2,W/96),pow=10**Math.floor(Math.log10(step));
   const tick=pow*[1,2,2.5,5,10].find(v=>v*pow>=step);
   const ax=x(points[0]),bx=x(points[1]);
   g.fillStyle="#85b9ff0c";g.fillRect(ax,ruler,bx-ax,H-ruler);
   g.textBaseline="middle";g.font='600 11px "Segoe UI",sans-serif';
   for(let j=0;j<Math.ceil((hi-lo)/tick)+1;j++){
    const t=(Math.ceil(lo/tick)+j)*tick,u=Math.round(x(t))+.5;
    if(u>W+1)break;
    g.setLineDash([4,4]);line(u,ruler-6,u,H,"#3c3c40");g.setLineDash([]);
    if(u<W-44)text(timeLabel(t),u+3,ruler-11,"#dedee1");
   }
   function empty(j,label){
    const [top,h]=row[j];text(label,W/2,top+h/2,"#a9a9af","center")
   }
   row.forEach(([top])=>line(0,top,W,top,"#515155"));
   const [dy,dh]=row[0];
   if(contacts.length){
    const sy=c=>dy+(c.state==="closed" ? .22 : .78)*dh;
    contacts.forEach((c,i)=>{
     const n=contacts[i+1],left=clamp(x(c.ms),0,W),right=n?clamp(x(n.ms),0,W):W;
     if(right>left)line(left,sy(c),right,sy(c),palette[0]);
     if(n&&n.ms>=lo&&n.ms<=hi)line(right,sy(c),right,sy(n),palette[0]);
    });
    text("合",7,dy+dh*.22-9);text("分",7,dy+dh*.78+8);
   }else empty(0,"接点待核");
   chips=[];
   [actions,logs].forEach((evs,i)=>{
    const [top,h]=row[i+1],mid=top+h/2;
    if(!evs.length){empty(i+1,i===1&&!aligned?"日志时基待核":"无对应事件");return}
    const shown=evs.filter(e=>e.ms>=lo&&e.ms<=hi);
    const color=palette[i+1];
    for(const e of shown){
     const u=x(e.ms);
     line(u,mid-13,u,mid+13,color);
     g.fillStyle=color;g.fillRect(u-2,mid-2,4,4);
    }
    // Label the marked operations first. Every other transition stays in the list.
    const rank=e=>e===anchors[selected]?0:e.ms===points[selected]?1:points.includes(e.ms)?2:e.first?3:e.kind==="trip"?4:5;
    for(const e of shown.sort((a,b)=>rank(a)-rank(b)||a.ms-b.ms)){
     const u=x(e.ms),id=(i===0?e.key:e.id)||eventKind.get(e.kind)||"事件";
     const w=Math.ceil(g.measureText(id).width)+14;
     const left=clamp(u+1,0,W-w);
     if(chips.some(c=>c.track===i+1&&left<c.end+5&&left+w>c.left-5))continue;
     chips.push({left,end:left+w,mid,track:i+1,event:e});
     g.fillStyle=color;g.fillRect(left,mid-10,w,20);
     text(id,left+7,mid,"#18181a");
    }
   });
   const a0=Math.max(0,nearestSample(T,lo)-1),a1=Math.min(T.length-1,nearestSample(T,hi)+1);
   g.font='11px "Segoe UI",sans-serif';
   I.forEach((v,j)=>{
    const [top,h]=row[j+3],center=top+h/2,s=.40*h/max;
    g.setLineDash([3,4]);line(0,center,W,center,"#49494c");g.setLineDash([]);
    g.beginPath();g.strokeStyle=palette[3+j];g.lineWidth=1.45;
    let seen=false;
    for(let i=a0;i<=a1;i++){
     if(!Number.isFinite(v[i])){seen=false;continue}
     const u=x(T[i]),y=center-v[i]*s;
     if(seen)g.lineTo(u,y);else g.moveTo(u,y);seen=true;
    }
    g.stroke();g.lineWidth=1;
    if(h>60){text("+"+fmt(max,2)+" A",7,top+12);text("−"+fmt(max,2)+" A",7,top+h-12)}
    for(let i=0;i<2;i++){
     const k=nearestSample(T,points[i]);
     if(!Number.isFinite(v[k]))continue;
     g.fillStyle=markers[i];g.beginPath();g.arc(x(points[i]),center-v[k]*s,3.3,0,Math.PI*2);g.fill();
    }
    if(hover!=null){
     const k=nearestSample(T,at(hover)),label=amp(v[k]),w=g.measureText(label).width+12,l=clamp(hover+(hover<W/2?10:-w-10),0,W-w);
     g.fillStyle="#34343a";g.fillRect(l,center-11,w,22);text(label,l+6,center,"#fff");
    }
   });
   if(Math.abs(ax-bx)>82&&Math.min(ax,bx)>0&&Math.max(ax,bx)<W){
    line(ax,10,bx,10,"#88888d");
    const dt=timeLabel(Math.abs(points[1]-points[0])),width=g.measureText(dt).width+10;
    g.fillStyle="#1b1b1d";g.fillRect((ax+bx-width)/2,0,width,19);
    text(dt,(ax+bx)/2,10,"#dedee4","center");
   }
   for(const j of [1-selected,selected]){
    const u=x(points[j]);if(u<0||u>W)continue;
    line(u,15,u,H,markers[j]+(j===selected?"ce":"87"));
    const left=clamp(u-(j===0?19:0),0,W-19);
    g.fillStyle=j===0?"#af424b":"#187da5";g.fillRect(left,1,19,17);
    text("AB"[j],left+9.5,10,"white","center");
    if(j===selected)line(left,1,left+19,1,"#fff");
   }
   if(hover!=null)line(hover,ruler-4,hover,H,"#cccccc99");
   find(".svHint").textContent=hover!=null?"游标读数　"+timeLabel(T[nearestSample(T,at(hover))]):"滚轮缩放　拖动平移　Shift + 拖动选区";
   find("#svSpan").textContent="视窗 "+timeLabel(hi-lo);
   cmd("add").disabled=hi-lo<=minimum+1e-9;
   cmd("sub").disabled=hi-lo>=span-1e-9;
  }
  function size(){
   const rect=canvas.getBoundingClientRect(),scale=Math.min(2,devicePixelRatio||1);
   W=rect.width;H=rect.height;if(!W||!H)return;
   canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);g.setTransform(scale,0,0,scale,0,0);
   row=[...box.querySelector(".svLabels").children].map(el=>{const r=el.getBoundingClientRect();return [r.top-rect.top,r.height]});
   draw();
  }
  function pointer(e){return clamp(e.clientX-canvas.getBoundingClientRect().left,0,W)}
  function hitAt(e){
   const u=pointer(e),y=e.clientY-canvas.getBoundingClientRect().top;
   const chip=chips.find(c=>u>=c.left&&u<=c.end&&Math.abs(y-c.mid)<=10);
   if(chip)return {ms:chip.event.ms,event:chip.event};
   const track=row.findIndex(([a,h])=>y>=a&&y<a+h);
   const evs=[edges,actions,logs][track]||[];
   let closest={ms:T[nearestSample(T,at(u))]},dist=8;
   for(const e of evs){
    const d=Math.abs(x(e.ms)-u);
    if(d<dist){closest={ms:e.ms,event:e};dist=d}
   }
   return closest;
  }
  function pinAt(u,e){
   if(e.clientY-canvas.getBoundingClientRect().top<=20){
    for(const j of [selected,1-selected]){
     const mark=x(points[j]),left=clamp(mark-(j===0?19:0),0,W-19);
     if(mark>=0&&mark<=W&&u>=left&&u<=left+19)return j;
    }
   }
   const a=Math.abs(x(points[0])-u),b=Math.abs(x(points[1])-u);
   return Math.min(a,b)>9?-1:a===b?selected:a<b?0:1;
  }
  canvas.onpointerdown=e=>{
   if(e.button!==0||drag)return;
   pause();canvas.focus();canvas.setPointerCapture(e.pointerId);hover=null;
   const u=pointer(e),t=hitAt(e);
   drag={id:e.pointerId,lo,hi,u,t,pin:pinAt(u,e),range:e.shiftKey,moved:false};
  };
  canvas.onpointermove=e=>{
   const u=pointer(e);
   if(!drag){
    canvas.classList.toggle("onPin",pinAt(u,e)>=0);hover=u;draw();return;
   }
   if(drag.id!==e.pointerId)return;
   const dx=u-drag.u;
   if(!drag.moved&&Math.abs(dx)<3)return;
   drag.moved=true;
   if(drag.range||drag.pin!==-1){
    const hit=hitAt(e);
    if(drag.range){points[0]=drag.t.ms;anchors[0]=drag.t.event}
    move(hit.ms,drag.range?1:drag.pin,hit.event);
   }
   else{
    const shift=(drag.hi-drag.lo)*dx/W;
    range(drag.lo-shift,drag.hi-shift);draw();
   }
  };
  canvas.onpointerup=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!drag.moved){
    if(drag.pin>=0&&!drag.range&&!drag.t.event)choose(drag.pin);
    else move(drag.t.ms,drag.range?1:selected,drag.t.event);
   }
   drag=null;
  };
  canvas.onpointercancel=()=>{drag=null};
  canvas.onpointerleave=()=>{hover=null;draw()};
  canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.24:1/1.24,at(pointer(e)))};
  function choose(i){pause();selected=i;reveal(points[i]);update()}
  function run(k){
   if(k==="play"){play();return}
   pause();
   if(k==="back"||k==="close"){box.close();return}
   if(k==="add"||k==="sub")zoom(k==="add" ? .65 : 1/.65);
   if(k==="pair")pairZoom();
   if(k==="fit"){lo=t0;hi=t1;draw()}
   if(k==="prev"||k==="next")stepEvent(k==="prev"?-1:1);
  }
  let panelKey="";
  function panel(k){
   panelKey=k;
   box.classList.toggle("svOpen",!!k);
   cmd("rows").setAttribute("aria-expanded",String(!!k));
   find("#svKeys").hidden=k!=="more";
   find("#svMarks").hidden=k==="rows"||k==="more";
   find(".svLog").hidden=k==="rules"||k==="more";
   for(const b of box.querySelectorAll(".svRail button"))b.setAttribute("aria-pressed",String(b.dataset.sv===k));
  }
  box.onclick=e=>{
   const btn=e.target.closest("button");if(!btn)return;
   const {sv,pin,pair,e:idx}=btn.dataset;
   if(btn.closest(".svRail"))panel(btn.getAttribute("aria-pressed")==="true"?"":sv);
   else if(sv==="rows")panel(panelKey?"":"marker");
   else if(sv==="hide")panel("");
   else if(btn.id==="svBack")run("close");
   else if(btn.id==="svJump"||btn.id==="svJumpMini")jump();
   else if(sv)run(sv);
   else if(pin!=null){choose(+pin);if(narrow())panel("")}
   else if(idx!=null){selectEvent(events[+idx]);if(narrow())panel("")}
   else if(pair!=null){
    pause();const p=pairs[+pair];points[0]=p.a;points[1]=p.b;anchors=pairedEvents(p);selected=0;
    if(p.a<lo||p.b>hi){
     const c=(p.a+p.b)/2,h=Math.max((hi-lo)/2,(p.b-p.a)*.6);
     range(c-h,c+h);
    }
    if(narrow())panel("");
    update();
   }
  };
  box.onkeydown=e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.key==="Escape"||e.key==="Tab")return;
   if(e.target.closest("button")&&["Enter"," "].includes(e.key))return;
   const cmd={" ":"play","+":"add","=":"add","-":"sub","0":"fit","f":"pair"}[e.key.toLowerCase()];
   const key=e.key.toLowerCase();
   if(cmd)run(cmd);
   else if(key==="a"||key==="b")choose(key==="a"?0:1);
   else if(key==="arrowleft"||key==="arrowright"){
    const i=nearestSample(T,points[selected]);
    pause();move(T[clamp(i+(key==="arrowleft"?-1:1)*(e.shiftKey?10:1),0,T.length-1)]);
   }
   else if(key==="enter")jump();
   else return;
   e.preventDefault();e.stopPropagation();
  };
  const thisBatch=batch;
  const compact=matchMedia("(max-width:940px)").matches;
  panel(prior?.compact===compact?prior.panelKey:compact?"":"marker");
  box.showModal();canvas.focus();update();size();
  const resize=new ResizeObserver(size);resize.observe(canvas);
  box.onclose=()=>{
   if(box.open)return;
   if(batch===thisBatch&&current()===r)saved={batch,record:r,points,anchors,selected,lo,hi,panelKey,compact};
   pause();resize.disconnect();box.replaceChildren();box.onclick=box.onkeydown=box.onclose=null;
  };
 };
})();
