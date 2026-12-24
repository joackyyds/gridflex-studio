"use strict";
(()=>{
 const notes=[],sheet=document.createElement('dialog');
 sheet.id="handover";
 sheet.setAttribute("aria-labelledby","sheetTitle");
 document.body.append(sheet);
 const windows=r=>arr(r.chronology?.windows).filter(w=>Number.isFinite(w.closed_ms)&&Number.isFinite(w.end_ms)&&w.end_ms>w.closed_ms);
 const rowEvent=(w,k)=>arr(w[k]).find(e=>Number.isFinite(e.ms));
 const count=()=>{const n=$("#noteCount");n.textContent=notes.length;n.hidden=!notes.length};
 const timed=w=>rowEvent(w,"first_trip")||rowEvent(w,"first_start");
 
 function show(title,markup){
  sheet.innerHTML='<header class="between"><h2 id="sheetTitle">'+esc(title)+'</h2><button id="endSheet" aria-label="关闭">'+icon("close")+'</button></header><div class="sheetBody">'+markup+'</div>';
  if(!sheet.open)sheet.showModal();
  $("#endSheet").onclick=()=>sheet.close();
  sheet.scrollTop=0;
 }
 function stamp(r,i,check=null,snap=null){
  const label=snap?.event;
  return {case:r.id,run:batch.run,scope:$("#runInfo").textContent.split("   /   ")[0].trim(),index:i,
   station:r.record?.station,hashes:r.hashes,noise_A:batch.opts.noise,settings:r.setting_state,
   status:caseStatus(r),reason:r.reason,selected:r.record?.selected,
   point:snap?{...snap,preview:r.record?.n>r.wave.ms.length}:null,check,
   title:check?check.title:label?join([eventTitle(label),label.stage,label.key,label.id]):snap?"三相电流读数":"本案记录",
   time:check?check.ms:snap?.ms,ref:check?check.path:snap?"/wave/ms/"+snap.index:"/status"};
 }
 function caption(e){
  const s=e.point;
  const line=s?join([e.noise_A>0?"注入噪声 σ "+amp(e.noise_A):null,s.preview?"抽点预览":"录波",ms(s.ms),s.amps.map((a,k)=>"ABC"[k]+" "+amp(a)).join("　")]):e.check?.detail||e.reason;
  const mark=s?.event;
  return '<strong>'+esc(e.case)+'　'+esc(e.title)+'</strong><p>'+esc(line)+'</p>'+
   (mark?'<p>'+esc(join(["事件时标 "+ms(mark.ms),mark.event_id&&"日志 "+mark.event_id,mark.phase&&mark.phase+" 相"]))+'</p>':"")+
   (e.check?'<p>'+esc(join([Number.isFinite(e.check.ms)?ms(e.check.ms):null,e.check.action]))+'</p>':"");
 }
 function write(e,index){
  show("复核交接单",'<div class="paperClip">'+caption(e)+'</div><label for="memo">复核意见或待补资料</label><textarea autofocus maxlength="1200" rows="4" id="memo" placeholder="填写需下一位复核人核对的内容"></textarea><small>旁注单独保存，不改变复算结果。关闭页面前请导出。</small><div class="sheetActions"><button id="listNotes">交接清单</button><button id="saveNote">保存本条</button></div>');
  $("#memo").value=e.memo||"";
  $("#memo").focus();
  $("#listNotes").onclick=listNotes;
  $("#saveNote").onclick=async()=>{
   if(!e.caseSha256){
    if(e.run!==batch.run||!items()[e.index])return;
    const saveButton=$("#saveNote"); saveButton.disabled=true;
    try{e.caseSha256=await fingerprint(items()[e.index])}
    catch{if($("#saveNote"))$("#saveNote").disabled=false;notify("无法核对本案数据，交接记录没有保存。");return}
    if(!sheet.open||saveButton!==$("#saveNote")||!$("#memo"))return;
   }
   e.memo=$("#memo").value.trim();
   if(index==null)notes.push(e);else notes[index]=e;
   count();sheet.close();notify("已记入交接单 · "+notes.length+" 条，关闭页面前请导出");
  };
 }
 function picture(e){
  if(!e.point)return "";
  const r=items()[e.index],s=e.point;
  if(!r||r.id!==e.case||batch.run!==e.run)return "";
  const ticks=r.wave.ms,lo=Math.max(0,nearestSample(ticks,s.ms-24)),hi=Math.min(ticks.length-1,nearestSample(ticks,s.ms+24));
  if(hi<=lo||hi-lo>5000||ticks[hi]<=ticks[lo]||ticks.slice(lo,hi+1).some((x,k)=>!Number.isFinite(x)||(k&&x<=ticks[lo+k-1])))return "";
  const sub=r.wave.i.map(ys=>ys.slice(lo,hi+1));
  if(!sub.every(ys=>ys.every(Number.isFinite)))return "";
  const peak=Math.max(.0000001,...sub.map(ys=>Math.max(...ys.map(Math.abs))));
  const X=i=>+(6+(ticks[i]-ticks[lo])/(ticks[hi]-ticks[lo])*588).toFixed(2);
  const colors=["#007363","#ad5500","#2953a3"];
  return '<svg viewBox="0 0 600 90" class="cut" aria-label="交接点附近三相二次电流"><path d="M6 45H594" stroke="#ccd6dc"/>'+
    sub.map((ys,k)=>'<polyline stroke="'+colors[k]+'" points="'+ys.map((y,j)=>X(lo+j)+','+(45-40*y/peak).toFixed(2)).join(" ")+'" fill="none" stroke-width="1.2"/>').join("")+
    '<path d="M'+X(s.index)+' 2v86" stroke="#182c36" stroke-dasharray="3 2"/></svg><small>'+ms(ticks[lo])+' — '+ms(ticks[hi])+'　±'+amp(peak)+'　A 绿　B 橙　C 蓝　虚线为所选样点</small>';
 }
 function collect(e){
  e.cut=picture(e);write(e);
 }
 window.saveQuestion=({c,i})=>collect(stamp(items()[i],i,c));
  // Import only annotations. All evidence, snippets and field paths come from the loaded case.
 const fingerprints=new WeakMap();
 async function fingerprint(r){
  if(!fingerprints.has(r)){
   const bytes=new TextEncoder().encode(JSON.stringify([r,batch.options,batch.opts]));
   fingerprints.set(r,crypto.subtle.digest("SHA-256",bytes).then(h=>Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,"0")).join("")));
  }
  return fingerprints.get(r);
 }
 async function restore(file){
  const pane=$("#backResult"),loaded=batch,added=[];
  if(!file)return;
  pane.textContent="";
  try{
   if(file.size>8*1024*1024)throw Error("交接文件超过 8 MiB。");
   const doc=JSON.parse(await file.text());
   if(doc.schema!=="luwei.handover/1"||!Array.isArray(doc.entries)||!doc.entries.length||doc.entries.length>500)throw Error("需要本软件导出的交接 JSON，单次最多 500 条。");
   const ids=new Map(items().map((r,i)=>[r.id,i]));
   let mismatched=0,duplicates=0;
   for(const old of doc.entries){
    const i=ids.get(old?.case), r=items()[i];
    if(!r||!old.caseSha256||old.caseSha256!==await fingerprint(r)||typeof old.memo!=="string"||old.memo.length>1200||(!Array.isArray(r.checks)&&old.check)){
     mismatched++;continue;
    }
    if(batch!==loaded||!sheet.open||pane!==$("#backResult"))return;
    let check=null,snap=null;
    if(old.check){
     check=arr(r.checks).find(c=>JSON.stringify(c)===JSON.stringify(old.check));
     if(!check){mismatched++;continue}
    }else if(old.point){
     const j=old.point.index,t=r.wave?.ms?.[j],amps=r.wave?.i?.map(a=>a[j]);
     if(!Number.isInteger(j)||j<0||!Number.isFinite(t)||t!==old.point.ms||!amps||JSON.stringify(amps)!==JSON.stringify(old.point.amps)){mismatched++;continue}
     const event=old.point.event?(r.chronology?.events||chain(r)).find(ev=>JSON.stringify(ev)===JSON.stringify(old.point.event)):null;
     if(old.point.event&&(!event||!Number.isFinite(event.ms)||nearestSample(r.wave.ms,event.ms)!==j||event.ms<r.wave.ms[0]||event.ms>r.wave.ms.at(-1)||(r.chronology&&needsClock(r.chronology,event)))){mismatched++;continue}
     snap={index:j,ms:t,amps,event};
    }
    const e=stamp(r,i,check,snap);
    if(e.ref!==old.ref){mismatched++;continue}
    e.memo=old.memo;e.caseSha256=old.caseSha256;e.cut=picture(e);
    if([...notes,...added].some(o=>o.run===e.run&&o.index===i&&o.ref===e.ref&&o.title===e.title&&o.memo===e.memo&&o.check===e.check)){duplicates++;continue}
    added.push(e);
   }
   if(batch!==loaded||pane!==$("#backResult"))return;
   notes.push(...added);count();listNotes();
   $("#backResult").textContent="已载入 "+added.length+" 条，重复 "+duplicates+" 条。未匹配 "+mismatched+" 条。"+(mismatched?"请核对文件、定值与复算条件。":"");
  }catch(e){pane.textContent=e instanceof SyntaxError?"无法解析该文件，请选择原交接 JSON。":e.message}
 }

 function listNotes(){
  show("复核交接单",'<p class="muted">本次会话共 '+notes.length+' 条。每条保留原案编号、批次和依据，人工意见单独列出。</p>'+
   notes.map((e,i)=>'<section class="paperClip">'+caption(e)+'<p class="manual">'+esc(e.memo||"未填旁注")+'</p><small>'+esc(e.scope)+'　'+esc(e.run)+'</small><div class="sheetActions">'+(e.run===batch.run&&items()[e.index]?.id===e.case?'<button data-return-to="'+i+'">回到依据</button>':'<small>其他批次</small>')+'<button data-edit-note="'+i+'">编辑</button><button data-delete-note="'+i+'">移除</button></div></section>').join("")+
   '<p id="backResult" role="status"></p><div class="sheetActions"><input type="file" id="readFile" hidden accept=".json"><button id="readBack">载入交接 JSON</button><button id="writeHere">记录当前案</button><button id="saveJson" '+(notes.length?"":"disabled")+'>导出 JSON</button><button id="savePaper" '+(notes.length?"":"disabled")+'>导出打印版</button></div><small>刷新前请导出。载入时按案号、原始文件与复算结果核对，只有匹配的旁注可回到原波形。打印版可用浏览器另存 PDF。</small>');
  $("#readBack").onclick=()=>$("#readFile").click();
  $("#readFile").onchange=e=>restore(e.target.files[0]);
  const writeHere=$("#writeHere");
  // Both launch views cover the desk without destroying its chart or selected issue.
  const page=document.body.matches(".onDeck,.projectOn")||!$("#inventory").hidden?null:tab;
  const issue=page===5?ticket:null, point=page===0?chart?.snapshot():null;
  writeHere.disabled=page===7||!batch;
  writeHere.textContent=page===7?"请返回录波记案":issue?"记录所选待核项":point?"记录游标 · "+ms(point.ms):"记录本案";
  writeHere.onclick=()=>issue?window.saveQuestion(issue):collect(stamp(current(),active,null,point));
  $("#savePaper").onclick=()=>download("html");
  $("#saveJson").onclick=()=>download("json");
  all("[data-edit-note]").forEach(b=>b.onclick=()=>{const i=+b.dataset.editNote;write({...notes[i]},i)});
  all("[data-delete-note]").forEach(b=>b.onclick=()=>{
   if(b.textContent!=="确认移除"){b.textContent="确认移除";return}
   notes.splice(+b.dataset.deleteNote,1);count();listNotes();
  });
  all("[data-return-to]").forEach(b=>b.onclick=()=>{
   const e=notes[+b.dataset.returnTo];
   if(e.run!==batch.run||items()[e.index]?.id!==e.case)return;
   sheet.close();
   if(e.check){
    scopeCase=true;step=0;ticket={c:e.check,i:e.index};
    select(e.index,5);revealTicket();
   }else{
    ticket=null;select(e.index,0);
    if(e.point){const j=e.point.event?arr(current().chronology?.events).indexOf(e.point.event):-1;if(j>=0)chart?.event(j);else chart?.jump(e.point.ms);$("#trace")?.scrollIntoView({block:"nearest"})}
   }
  });
 }
 document.getElementById("notes").onclick=listNotes;
 function download(ext){
  const html=ext==="html";
  const markup=html?'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\'"><title>录微 · 复核交接单</title><style>body{margin:32px auto;max-width:740px;font:14px/1.55 "Microsoft YaHei",sans-serif;color:#182c36;padding:0 12px}h1{font-size:21px}section{break-inside:avoid;border-top:2px solid #1d504c;margin-top:16px;padding-top:8px;overflow-wrap:anywhere}p{margin:5px 0;white-space:pre-wrap}small,code{display:block;font-size:11px;color:#435a69}svg{width:100%;max-height:106px}article{margin:9px 0;padding-left:12px;border-left:3px solid #007363} @page{size:A4;margin:16mm}</style><h1>录微　保护复核交接单</h1>共 '+notes.length+' 条　｜　人工旁注不改变原案判定。'+notes.map((e,i)=>'<section>'+(i+1)+'. '+caption(e)+(e.cut||"")+'<article><b>人工意见</b><p>'+esc(e.memo||"未填")+'</p></article><p>'+esc(join([e.scope,e.station,"原案 "+e.status,e.reason]))+'</p><code>'+esc(e.run+" / review.json#/cases/"+e.index+e.ref)+'</code>'+Object.entries(e.hashes||{}).map(([k,v])=>'<code>'+esc(k+" SHA-256 "+v)+'</code>').join("")+'</section>').join("")+'</html>':
   JSON.stringify({schema:"luwei.handover/1",entries:notes.map(({cut,...e})=>e)},null,2);
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([markup],{type:html?"text/html;charset=utf-8":"application/json"}));
  a.download="录微_交接单_"+Date.now()+"."+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }

 // Compare each closed interval on the recording's own time axis. No log realignment.
 function compareWindows(r,ws){
  const opts=ws.map((w,i)=>'<option value="'+i+'">合位窗 '+esc(w.window)+'</option>').join("");
  const sel=(id,name)=>'<label>'+name+' <select id="'+id+'">'+opts+'</select></label>';
  show("合位窗对照",'<div class="pairPick">'+sel("windowOne","实线")+sel("windowTwo","虚线")+'<label>相别 <select id="phasePick"><option>A</option><option>B</option><option>C</option></select></label><label>零点 <select id="basis"><option>合位窗起点</option><option>复算首启</option><option>复算首动</option></select></label></div><div id="overlay"></div>');
  $("#windowTwo").selectedIndex=1;
  const t=r.wave.ms;
  function plot(){
   const pane=$("#overlay"),i=$("#windowOne").selectedIndex,j=$("#windowTwo").selectedIndex;
   if(i===j){pane.textContent="请选择两个不同的合位窗。";return}
   const chosen=[ws[i],ws[j]],phase=$("#phasePick").selectedIndex,basis=$("#basis").selectedIndex;
   const zeros=chosen.map(w=>basis?rowEvent(w,basis===1?"first_start":"first_trip")?.ms:w.closed_ms);
   if(!zeros.every(Number.isFinite)){pane.textContent="有窗口缺少这一事件，请改用合位窗起点。";return}
   const parts=chosen.map((w,k)=>{
    const pts=[];
    for(let m=0;m<t.length;m++)if(t[m]>=w.closed_ms&&(w.end_is_open?t[m]<w.end_ms:t[m]<=w.end_ms))pts.push([t[m]-zeros[k],r.wave.i[phase][m]]);
    return pts;
   });
   if(parts.some(a=>a.length<2||a.some(p=>!p.every(Number.isFinite)))){pane.textContent="窗口内的有效样点不足，无法叠看。";return}
   const ymin=parts.reduce((peak,ps)=>ps.reduce((m,p)=>Math.max(m,Math.abs(p[1])),peak),.001);
   const peak=Math.ceil(ymin*100)/100;
   const left=Math.min(0,...parts.map(a=>a[0][0])),right=Math.max(0,...parts.map(a=>a.at(-1)[0]));
   if(!(right>left)){pane.textContent="录波时标异常，无法叠看。";return}
   const X=x=>+(43+(x-left)*600/(right-left)).toFixed(2),Y=y=>+(109-83*y/peak).toFixed(2);
   const line=(x,y,u,v,color)=>'<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke="'+color+'"/>';
   let s='<svg viewBox="0 0 680 223" role="img" aria-label="同相电流按所选时刻对齐"><g fill="currentColor" font-size="12">';
   for(let m=0;m<6;m++){
    const x=left+m*(right-left)/5,u=X(x);
    s+=line(u,23,u,193,"#375060")+'<text x="'+u+'" y="211" text-anchor="middle">'+fmt(x,1)+(m===5?" ms":"")+'</text>';
   }
   for(const y of [-peak,0,peak])s+=line(43,Y(y),643,Y(y),"#496578")+'<text x="39" y="'+(Y(y)+4)+'" text-anchor="end">'+fmt(y,2)+'</text>';
   s+=line(X(0),15,X(0),196,"#c9dfed")+'<text x="5" y="13">A</text></g>';
   parts.forEach((a,k)=>s+='<polyline stroke-width="1.65" fill="none" stroke="'+(k?"#ffbd75":"#5fe1b9")+'" '+(k?'stroke-dasharray="5 3"':"")+' points="'+a.map(([x,y])=>X(x)+","+Y(y)).join(" ")+'"/>');
   const duration=w=>{const a=rowEvent(w,"first_start"),b=rowEvent(w,"first_trip");return a&&b?ms(b.ms-a.ms):"—"};
   pane.innerHTML=s+'</svg><p class="muted">'+(r.record?.n>t.length?"抽点预览":"录波样点")+' · 二次电流，横轴相对所选零点。分位样点不计入合位窗。下表为原始时标，首启和首动可能来自不同保护段。</p>'+
    table(["窗口","零点","复算首启","复算首动","首启至首动","分位接点"],chosen.map((w,k)=>[
     '<button class="text" data-jump-window="'+(k?j:i)+'">'+(k?"虚线":"实线")+" · "+esc(w.window)+'</button>',ms(zeros[k]),
      ...["first_start","first_trip"].map(key=>arr(w[key]).map(e=>esc(join([e.stage,e.phase,ms(e.ms)]))).join("<br>")||"—"),
      duration(w),w.end_is_open?ms(w.end_ms):"—"]));
   all("[data-jump-window]").forEach(b=>b.onclick=()=>{sheet.close();$("#win"+b.dataset.jumpWindow).click()});
  }
  all(".pairPick select").forEach(el=>el.onchange=plot);plot();
 }
  // Only link unique (window, stage, phase) pairs on identical contact intervals.
 window.orderChange=(a,b)=>{
  const before=windows(a),after=windows(b);
  if(!before.length||before.length!==after.length||before.some((w,i)=>["window","closed_ms","end_ms","end_is_open"].some(k=>w[k]!==after[i][k])))return "";
  const id=e=>JSON.stringify([e.stage,e.phase]);
  const trips=(r,w)=>arr(r.chronology.events).filter(e=>e.window===w.window&&e.source==="calc"&&e.kind==="trip"&&e.stage&&Number.isFinite(e.ms)).sort((x,y)=>x.ms-y.ms);
  const caption=e=>join([e.stage,e.phase&&e.phase+" 相"]);
  const blocks=[];
  for(const w of before){
   const A=trips(a,w),B=trips(b,w);
   if(!A.length||!B.length||A.length>16||B.length>16||!A[0].phase||!B[0].phase)continue;
   if(A[1]?.ms===A[0].ms||B[1]?.ms===B[0].ms||id(A[0])===id(B[0]))continue;
   const unique=(arr,e)=>arr.filter(x=>id(x)===id(e)).length===1;
   if(![A[0],B[0]].every(e=>unique(A,e)&&unique(B,e)))continue;
   const h=29*Math.max(A.length,B.length);
   const lines=A.map((e,i)=>{
    const j=B.findIndex(x=>id(x)===id(e));
    if(j<0||!e.phase||!unique(A,e)||!unique(B,e))return "";
    const y=i*29+14.5,v=j*29+14.5;
    return '<path d="M0 '+y+' H10 L90 '+v+' H100" stroke="'+(!i?'#c87927':!j?'#198775':'#88a1a9')+'" fill="none" stroke-width="2" vector-effect="non-scaling-stroke"/>';
   }).join("");
   const col=(arr,side)=>'<div>'+arr.map((e,i)=>'<button data-view="'+side+'" data-ms="'+e.ms+'" data-calc="'+esc(e.key)+'" title="'+esc(caption(e))+'"><span>'+esc(caption(e))+'</span><code>'+ms(e.ms)+'</code></button>').join("")+'</div>';
   blocks.push('<section class="switchDiagram"><div class="switchIntro"><strong>合位 '+esc(w.window)+' · 首动段变化</strong><span>'+esc(caption(A[0]))+' → '+esc(caption(B[0]))+'</span><small>按动作先后排列，点击时刻回查。<br>连线对应同段、同相的唯一动作。</small></div><div class="switchChart"><b>改前</b><span></span><b>复算</b>'+col(A,"before")+'<span class="links"><svg viewBox="0 0 100 '+h+'" preserveAspectRatio="none" height="'+h+'" aria-hidden="true">'+lines+'</svg></span>'+col(B,"after")+'</div></section>');
  }
  return blocks.join("");
 };

 window.reviewStrip=r=>{
  const ws=windows(r);
  const actions=ws.map((w,i)=>'<button id="win'+i+'" data-scope-window="'+i+'" aria-pressed="false" title="定位本窗首动或首启">合位 '+esc(w.window)+' <code>'+fmt(w.closed_ms,3)+'–'+fmt(w.end_ms,3)+' ms</code></button>').join("");
  return '<div class="eventTools"><div class="windowSet">'+(ws.length?'<button id="entire" aria-pressed="true">全记录</button>'+actions:'<small>按原录波时标查看</small>')+'</div>'+(ws.length>1?'<button id="pairView">'+icon("wave")+'窗间对照</button>':"")+'<button id="markPoint" title="保存游标时刻及附近三相电流">'+icon("mark")+'记录此点</button></div>';
 };
 window.mountReview=r=>{
  window.exposeEvent=null;
  if(tab!==0||!$("#markPoint"))return;
  const ws=windows(r),ticks=r.wave.ms,events=r.chronology?.events;
  $("#markPoint").onclick=()=>collect(stamp(r,active,null,chart?.snapshot()));
  const set=b=>all(".windowSet button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
  if($("#entire"))$("#entire").onclick=e=>{chart.window(ticks[0],ticks.at(-1),-1);set(e.currentTarget)};
  all("[data-scope-window]").forEach(b=>b.onclick=()=>{
   const w=ws[+b.dataset.scopeWindow], event=timed(w),i=event?events.findIndex(e=>e.source==="calc"&&e.key===event.key&&e.ms===event.ms):-1;
   set(chart.window(w.closed_ms,w.end_ms,i,w)?b:$("#entire"));
  });
  if($("#pairView"))$("#pairView").onclick=()=>compareWindows(r,ws);
  if(!events?.length)return;
  const sources=[["all","全部"],["calc","复算"],["soe","SOE"],["contact","接点"],["wave","越限"],["comm","通信"]].filter(([k])=>k==="all"||events.some(e=>e.source===k));
  const flow=$(".chronology .flow");
  flow.insertAdjacentHTML("beforebegin",'<div class="srcFilter">'+sources.map(([k,v])=>'<button data-source-filter="'+k+'" aria-pressed="'+(k==="all")+'">'+v+'</button>').join("")+'</div>');
  const buttons=all(".srcFilter button"),rows=all(".chronology [data-index]");
  function filter(k){
   buttons.forEach(b=>b.setAttribute("aria-pressed",String(k===b.dataset.sourceFilter)));
   rows.forEach(b=>b.hidden=k!=="all"&&k!==b.dataset.source);
   $(".chronology .between small").textContent=rows.filter(b=>!b.hidden).length+" 条";
   flow.scrollTop=0;
  }
  buttons.forEach(b=>b.onclick=()=>filter(b.dataset.sourceFilter));
  window.exposeEvent=i=>{
   const b=rows[i];
   if(b?.hidden)filter("all");
   if(b)flow.scrollTop=b.offsetTop-flow.clientHeight/2+b.clientHeight/2;
  };
 };
})();