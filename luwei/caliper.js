"use strict";
// A is fixed. B follows the existing chart cursor, except while inspecting A.
window.createCaliper = function({r,T,lines,move,focusInterval,cv}) {
 const ruler=cv.closest(".plot").querySelector(".ruler");
 const strip=document.createElement("div");
 strip.className="caliper";
 ruler.after(strip);
 if(T.some((t,i)=>!Number.isFinite(t)||(i>0&&t<=T[i-1]))||
    lines.length!==3||lines.some(ys=>ys.length!==T.length||!ys.every(Number.isFinite))){
   strip.textContent="时标或三相样点不完整，暂停区间测量。";
   return {paint(){},destroy(){strip.remove()}};
 }
 const run=typeof batch!=="undefined"?batch?.run:"";
 const preview=r.record?.n>T.length;
 const calc=r.chronology?.events?.filter(e=>e.source==="calc")||r.relay?.chain||[];
 const first=kind=>calc.reduce((t,e)=>e.kind===kind&&Number.isFinite(e.ms)?Math.min(t,e.ms):t,Infinity);
 let start=first("start"),trip=first("trip");
 const shortcut=()=>start>=T[0]&&start<trip&&trip<=T.at(-1)&&nearestSample(T,start)<nearestSample(T,trip);
 strip.innerHTML=
  '<div class="calBar" role="group" aria-label="双游标测量">'+
   '<button type="button" data-cal="set">固定 A</button>'+
   '<span class="calHint">移动游标 B 测时差</span>'+
   '<button type="button" data-cal="first" title="按复算首启动和首动作定位到最近样点">首启 → 首动</button>'+
   '<div class="calTools" hidden>'+
    '<button type="button" data-cal="a" title="定位 A，保留 B">A</button>'+
    '<button type="button" data-cal="b" title="返回 B，移动游标可调整 B">B</button>'+
    '<strong class="calDelta" title="B 时刻减 A 时刻"></strong>'+
    '<button type="button" data-cal="zoom">放大区间</button>'+
    '<button type="button" data-cal="values" aria-expanded="false">区间值 ▾</button>'+
   '</div></div>'+
  '<div class="calData" hidden>'+
   '<div class="calNumbers" role="table" aria-label="三相区间测量，二次安培">'+
    '<div role="row"><span role="columnheader">二次 A</span><span role="columnheader">A 相</span><span role="columnheader">B 相</span><span role="columnheader">C 相</span></div>'+
    ["绝对峰值","样点 RMS"].map(label=>'<div role="row"><span role="rowheader">'+label+'</span><span role="cell"></span><span role="cell"></span><span role="cell"></span></div>').join("")+
   '</div><div class="calBar"><small></small><button type="button" data-cal="csv">导出区间 CSV</button></div></div>';
 const get=sel=>strip.querySelector(sel), button=name=>get('[data-cal="'+name+'"]');
 const data=get(".calData"),tools=get(".calTools"),hint=get(".calHint"),delta=get(".calDelta");
 const cells=strip.querySelectorAll('[role="cell"]');
 const short=v=>String(+v.toFixed(6));
 const time=i=>short(T[i])+" ms";
 let a=null,b=0,inspecting=false,at=0,fromEvent=false;
 button("first").hidden=!shortcut();

 function sampleKind(lo,hi){
   const step=T[lo+1]-T[lo];
   for(let i=lo+2;i<=hi;i++){
     if(Math.abs(T[i]-T[i-1]-step)>2.1e-6)return "非等间隔";
   }
   return hi-lo<2?"间隔不足两段":"等间隔";
 }
 function numbers(){
   const lo=Math.min(a,b),hi=Math.max(a,b),n=hi-lo+1;
   for(let k=0;k<3;k++){
     let peak=0,sum=0;
     for(let i=lo;i<=hi;i++){
       const v=lines[k][i];
       peak=Math.max(peak,Math.abs(v));
       sum+=v*v;
     }
     const rms=Math.sqrt(sum/n);
     cells[k].textContent=String(+peak.toPrecision(7));
     cells[k+3].textContent=String(+rms.toPrecision(7));
     cells[k].title=String(peak)+" A";
     cells[k+3].title=String(rms)+" A";
   }
   const info=[preview?"抽点预览":null,sampleKind(lo,hi),n+" 点（含两端）",r.intervention?"已注入噪声":null,fromEvent?"按复算时刻就近取样":null];
   get("small").textContent=info.filter(Boolean).join(" · ")+"。按样点等权计算，不作保护判据。";
 }
 function update(){
   const set=a!==null;
   tools.hidden=!set;
   hint.hidden=set&&!preview&&!fromEvent;
   if(!hint.hidden)hint.textContent=[preview?"抽点预览":"",!set?"移动游标 B 测时差":fromEvent?"按复算时刻就近取样":""].filter(Boolean).join(" · ");
   button("set").textContent=set?"清除 A":"固定 A";
   button("first").hidden=!shortcut()||set;
   if(!set)return;
   button("a").textContent="A "+time(a);
   button("b").textContent="B "+time(b);
   button("a").setAttribute("aria-current",String(inspecting));
   button("b").setAttribute("aria-current",String(!inspecting));
   const dt=T[b]-T[a];
   delta.textContent="Δt "+(dt>0?"+":"")+short(dt)+" ms";
   button("zoom").disabled=a===b;
   if(!data.hidden)numbers();
 }
 function expand(open){
   data.hidden=!open;
   button("values").setAttribute("aria-expanded",String(open));
   button("values").textContent=open?"收起 ▴":"区间值 ▾";
   if(open)numbers();
 }
 button("set").onclick=()=>{
   a=a===null?at:null;
   b=at;
   inspecting=fromEvent=false;
   expand(false);update();move(at);
 };
 button("a").onclick=()=>{inspecting=true;move(a)};
 button("b").onclick=()=>{inspecting=false;move(b)};
 button("first").onclick=()=>{
   a=nearestSample(T,start);b=nearestSample(T,trip);
   inspecting=false;fromEvent=true;
   update();move(b);focusInterval(a,b);
 };
 button("zoom").onclick=()=>focusInterval(Math.min(a,b),Math.max(a,b));
 button("values").onclick=()=>expand(data.hidden);
 button("csv").onclick=()=>{
   const lo=Math.min(a,b),hi=Math.max(a,b);
   const metadata=[r.id,run,r.hashes?.cfg,r.hashes?.dat,r.record?.selected?.join("|"),
     r.intervention?.noise_A??0,r.intervention?.seed,preview?"抽点预览":"全点回放",sampleKind(lo,hi),
     T[a],T[b],+(T[b]-T[a]).toFixed(6)];
   const quote=value=>{
     if(typeof value==="number")return String(value);
     const s=String(value??"").replace(/[\r\n\t]/g," ");
     return '"'+(/^\s*[=+@\-＝＋＠－]/u.test(s)?"'":"")+s.replace(/"/g,'""')+'"';
   };
   const prefix=metadata.map(quote).join(",");
   const rows=["案号,运行编号,CFG_SHA256,DAT_SHA256,ABC通道号,注入噪声σ_A,噪声种子,回放范围,采样间隔,A_ms,B_ms,B减A_ms,回放点号_从1起,时刻_ms,IA_二次A,IB_二次A,IC_二次A"];
   for(let i=lo;i<=hi;i++)rows.push([prefix,i+1,T[i],lines[0][i],lines[1][i],lines[2][i]].join(","));
   const link=document.createElement("a");
   link.href=URL.createObjectURL(new Blob(["\uFEFF",rows.join("\r\n"),"\r\n"],{type:"text/csv;charset=utf-8"}));
   link.download="区间-"+String(r.id??"录波").replace(/[\\/:*?"<>|\x00-\x1F]/g,"_").slice(0,60)+"-"+(lo+1)+"-"+(hi+1)+".csv";
   link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),10000);
 };
 function paint({ctx,cursor,begin,end,x,top,bottom}){
   at=cursor;
   if(a===null){b=at;return}
   if(!inspecting||cursor!==a){
     inspecting=false;
     if(cursor!==b)fromEvent=false;
     b=cursor;
   }
   update();
   const left=Math.max(begin,Math.min(a,b)),right=Math.min(end,Math.max(a,b));
   ctx.save();
   if(right>left){
     ctx.fillStyle="rgba(105,200,230,.10)";
     ctx.fillRect(x(left),top,x(right)-x(left),bottom-top);
   }
   for(const i of [a,b]){
     if(i<begin||i>end)continue;
     const pos=x(i),color=i===a?"#ffcf82":"#d7f4ff";
     if(i!==cursor){
       ctx.strokeStyle=color;ctx.setLineDash([5,3]);ctx.lineWidth=1.25;
       ctx.beginPath();ctx.moveTo(pos,top);ctx.lineTo(pos,bottom);ctx.stroke();
     }
     ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(pos,top+7);
     ctx.lineTo(pos-4,top);ctx.lineTo(pos+4,top);ctx.fill();
   }
   ctx.restore();
 }
 update();
 function setWindow(w){
   a=null;inspecting=fromEvent=false;
   start=w?w.first_start?.[0]?.ms:first("start");
   trip=w?w.first_trip?.[0]?.ms:first("trip");
   button("first").textContent=(w?"窗 "+w.window+" · ":"")+"首启 → 首动";
   expand(false);update();
 }
 return {paint,setWindow,destroy(){strip.remove()}};
};
