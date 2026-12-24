"use strict";
(()=>{
 const dlg=document.createElement("dialog");
 dlg.id="consult";dlg.setAttribute("aria-labelledby","consultTitle");document.body.append(dlg);
 dlg.innerHTML=`<header>
 <h2 id="consultTitle">联合复核</h2><small id="caseOutline"></small>
 <button id="agentExport" disabled><svg aria-hidden="true"><use href="#down"/></svg>导出复核记录</button>
 <button id="agentClose" aria-label="关闭联合复核"><svg aria-hidden="true"><use href="#close"/></svg></button></header>
 <div id="reviewPage"></div>
 <div class="askLine"><form>
 <label for="consultAsk">复核问题</label>
 <input id="consultAsk" readonly maxlength="100" required aria-label="核查问题" autocomplete="off">
 <button class="primary" type="submit">查看结果</button>
 <button type="button" id="qwenRun" title="只将问题和本案证据目录发送到本机模型">Qwen 取证</button>
 <button type="button" id="ctRun" hidden>从原始录波重构</button>
 </form><div role="status" id="caseProgress"></div></div>`;
 const $c=s=>dlg.querySelector(s),panel=$c("#reviewPage"),progress=$c("#caseProgress"),input=$c("#consultAsk");
 const local=$c("#qwenRun"),ct=$c("#ctRun"),save=$c("#agentExport");
 let job=null,report=null,selected=0,record,run,index;
 const post=(path,request,opts={})=>fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(request),...opts});
 const names={pending:"待核",verified:"已核",conflict:"有冲突",consistent:"相符"};
 const refNames={quality:"采样",waveform:"电流",feeder:"馈线",phys:"互感器",settings:"定值",relay:"保护",first_order:"动作边界",wave:"录波",record:"录波",checks:"待核",hashes:"源文件",chronology:"时序"};
 const badge=s=>'<span class="state '+esc(s)+'">'+esc(names[s]||'待核')+'</span>';
 const time=ms=>Number.isFinite(ms)?'<button class="seekMs" title="回到波形样点" data-ms="'+ms+'">'+(+ms.toFixed(4))+' ms ↗</button>':'—';
 const n=x=>Number.isFinite(x)?String(+x.toFixed(4)):'—';
 const table=(head,rows)=>'<div class="toolGrid"><table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 function details(step){
  const d=step.details;
  if(step.tool==="timing"&&d.rows?.length){
   return table(["时点","整段复算","逐相复算","差值 / ms","逐相日志"],d.rows.map(x=>[esc(x.label),esc(x.stage)+"<br>"+time(x.a),esc(x.phase)+"<br>"+time(x.b),n(x.delta_ms),esc(x.logs.join("、"))]))+
    "<small>差值为整段减逐相。两个时刻表示计时方式的影响，不代表统计置信区间。请核对设备的事件上报方式和定时器配置。</small>";
  }
  if(step.tool==="assignment"){
   const rows=d.rows||[];
   return '<small>配对取自本批次保存的模型输出。逐条计算日志时刻减复算时刻，在每条记录允许 ±2 ms 偏差时取交集。没有改动原时标。</small>'+
    (rows.length?table(['复算','录波时刻','日志','时差 / ms'],rows.slice(0,40).map(x=>[esc(x.key),time(x.ms),esc(x.event),n(x.delta_ms)])):'')+
    (rows.length>40?'<small>显示前 40 项。导出复核记录可查看全部配对。</small>':'');
  }
  if(step.tool==="windows"&&d.rows?.length){
   return table(['窗 / 首动','复算时刻','相别','A 相','B 相','C 相'],d.rows.map(x=>[n(x.window)+' / '+esc(x.key),time(x.ms),esc(x.phase),
    ...x.amps_A.map((v,i)=>x.phase==='ABC'[i]?'<b>'+n(v)+'</b>':n(v))]))+
    '<small>表中电流为各窗首动时的周波有效值，单位 A。加粗值对应动作记录中的相别。各窗之间没有合并推断。</small>';
  }
  if(step.tool==="quality"&&d.scores?.length)return table(['相别','网络分数','树模型分数'],d.scores.map(x=>[esc(x.phase),n(x.score),n(x.tree)]))+'<small>两项分数用于采样质量筛查，不能直接换算为故障概率。</small>';
  if(step.tool==="sequence"){
   const events=Object.entries(d.first||{}).flatMap(([kind,edges])=>edges.map(e=>({
    ms:e.ms,label:kind==='start'?'首次启动':'首次动作',item:esc(e.key)+' · '+esc(e.stage),
    log:esc(e.event_id||e.candidates?.join(" / ")||"待核")
   })));
   for(const x of d.contacts||[])events.push({ms:x.ms,label:x.initial?'初始位置':'接点变位',
    item:x.state==="open"?"分位":x.state==="closed"?"合位":"待核",log:esc(x.event_id||'—')});
   if(!events.length)return '';
   events.sort((a,b)=>a.ms-b.ms);
   const rows=events.map(e=>[time(e.ms),e.label,e.item,e.log]);
   const readings=[['首条 SOE',d.first_soe],['首次启动',d.first?.start],['首次动作',d.first?.trip]];
   const stamps=readings.map(([label,group])=>{
    const edge=group?.[0],tie=group?.length>1?'等 '+group.length+' 项':'';
    return '<div><dt>'+label+'</dt><dd>'+n(edge?.ms)+(Number.isFinite(edge?.ms)?' <small>ms</small>':'')+'</dd><small>'+esc(edge?.id||edge?.key||'')+' '+tie+'</small></div>';
   }).join('');
   return '<dl class="stamps">'+stamps+'</dl>'+table(['录波时刻','事件','复算 / 位置','SOE 或候选'],rows)+
    '<small>首条 SOE 按日志时间列示。接点时差包含多个环节，不能当作实测机械行程时间。</small>';
  }
  if(step.tool==='scope'&&d.contacts?.length)return table(['分位时刻','合位窗','来源','与所选动作的关系'],d.contacts.map(x=>[time(x.ms),n(x.window),esc(x.source),x.same?'同窗后续分位':'排除']));
  if(step.tool==="waveform")return (d.points?.length?table(['复算编号','时刻','独立计算 / A','原记录 / A'],d.points.map(x=>[esc(x.key),time(x.ms),n(x.calculated_A),n(x.recorded_A)])):"")+
   (d.peaks?.length?table(['相别','瞬时绝对峰值 / A','时刻'],d.peaks.map(x=>[esc(x.phase),n(x.peak_A),time(x.ms)])):"");
  if(step.tool==="settings"&&d.rows?.length)return table(['窗 / 段','动作','复算间隔 / ms','日志间隔 / ms','核查'],d.rows.slice(0,24).map(x=>[n(x.window)+' / '+esc(x.stage),time(x.trip_ms),n(x.elapsed_ms),n(x.soe_elapsed_ms),badge(x.status)]));
  if(step.tool==="order"&&d.stage){
   return table(['保护段','原延时','对照段','对照段首动'],[[esc(d.stage),n(d.delay_ms)+' ms',esc(d.rivals),time(d.rival_ms)]])+
   '<div class="probeLine"><label for="testDelay">'+esc(d.stage)+' 延时 / ms</label><input type="number" id="testDelay" min="0" max="999999" step="any" value="'+d.trial_ms+'"><output id="trialRead"></output></div>'+
   '<div class="trialSet">'+[["原值",d.delay_ms],["先动边界",d.before_ms],["并列上界",d.through_ms],["越过边界",d.through_ms+1]].map(([label,v])=>'<button data-delay="'+v+'">'+label+' '+n(v)+'</button>').join("")+'</div>'+
   '<p>计时区间　'+time(d.from_ms)+' → '+time(d.to_ms)+'</p><small>'+esc(d.condition)+' 交互试算仅供预览，导出以上次提交的复核为准。</small>';
  }
  if((step.tool==="ct"||step.tool==="replay")&&d.verdict){
   const yes=x=>x?'触发':'未触发';
   return '<h4>'+esc(d.model)+'　·　'+n(d.n)+' 点</h4>'+table(['判据','原始','重构后'],[['差动 87L','diff_'],['反时限','iec_'],['联合','']].map(([title,p])=>[title,yes(d['raw_'+p+'trip']),yes(d['reconstructed_'+p+'trip'])]))+
   '<p>'+esc(d.solver)+'　'+esc(d.verdict)+'</p>'+(d.witness_phase?'<p>反例位置　'+esc(d.witness_phase)+' 相　'+time(d.witness_ms)+'</p>':'')+
   '<small>'+n(d.fs_hz)+' Hz · 预测带平均半径 '+n(d.mean_radius_A)+' A。仅在给定输入和约束内有效。</small>';
  }
  return Number.isFinite(d.sample_ms)?time(d.sample_ms):'';
 }
 function field(ref){
  const path=ref.startsWith("/")?ref.slice(1).split("/"):ref.split(".");
  let value=record;
  for(const k of path){
   if(value==null||!Object.hasOwn(value,k))return '<p>当前记录无此字段。</p>';
   value=value[k];
  }
  let preview=JSON.stringify(value,null,2);
  if(preview?.length>980)preview=preview.slice(0,980)+"…（节选，完整数据见批次 JSON）";
  return '<details><summary><b>'+esc(refNames[path[0]]||"依据")+'</b> '+esc(ref)+'</summary><pre>'+esc(preview)+'</pre></details>';
 }
 function detailPage(){
  const step=report.steps[selected];
  if(!step)return;
  for(const b of dlg.querySelectorAll('[data-step]'))b.setAttribute("aria-pressed",String(+b.dataset.step===selected));
  const detail=$c("#agentDetail");
  const prev=report.steps.findIndex(x=>x.tool===step.triggered_by);
  const source=prev<0?'案卷':esc(report.steps[prev].name);
  const metadata='<div class="toolTitle"><b>'+esc(step.agent)+'复核</b><small>'+n(step.ms)+' ms</small></div>';
  detail.innerHTML='<div class="stepHeading"><h3>'+esc(step.name)+'</h3>'+badge(step.status)+'</div>'+
   '<p class="stepSummary">'+esc(step.summary)+'</p>'+details(step)+
   '<p class="handoff"><b>'+source+' → '+esc(step.agent)+'</b>　'+esc(step.why)+'</p>'+
   '<details class="traceFields"><summary>原始字段与调用记录 · '+step.refs.length+' 项</summary>'+
   metadata+step.refs.map(field).join("")+'</details>';
  detail.scrollTop=0;
  const trial=$c("#testDelay");
  if(trial){
   const d=step.details;
   trial.oninput=()=>{
    const v=trial.valueAsNumber;
    $c("#trialRead").textContent=(!Number.isFinite(v)||v<0||v>999999)?"检查输入":["单独首动","并列首动","晚于其他段","窗内不动作"][delayBand(d,v)];
   };
   trial.oninput();
  }
 }
 function followups(r){
  if(r.stop_reason)return '';
  const step=tool=>r.steps.find(x=>x.tool===tool);
  const items=[];
  if(step('windows')?.status==='verified'){
   if(r.focus_tool!=='windows')items.push(['重合前后是否同一相？','重合前后是否同一相？']);
   for(const x of step('windows').details.rows.slice(0,2)){
    if(/^R\d{1,10}$/.test(x.key))items.push(['第 '+n(x.window)+' 窗 · '+x.key+' 之后何时分闸？',x.key+' 动作后对应哪个分位接点？']);
   }
  }
  if(step('assignment')?.status==='verified'&&r.focus_tool!=='assignment')items.push(['模型配对能通过时标复查吗？','模型配对的共同偏移允许零时差吗？']);
  const buttons=items.filter(([,q])=>q!==r.question).slice(0,3).map(([label,q])=>
   '<button type="button" data-ask="'+esc(q)+'">'+esc(label)+'</button>').join('');
  return buttons?'<div class="followups"><h4>继续查本案</h4>'+buttons+'</div>':'';
 }
 function paint(){
  const r=report,rank=r.rank;
  const picks=rank?.picks?.length?'<section class="llm"><h4>Qwen 取证 · '+esc(rank.topic)+'</h4><small>按本机模型推荐顺序排列，不能据此确定因果。</small>'+
   rank.picks.map(p=>'<b>'+esc(p.label)+'</b>'+(p.relation?'<small>'+esc(p.relation)+'</small>':'')+field(p.path)).join('')+'</section>':'';
  const counts=['verified','pending','conflict'].map(s=>{
   const count=r.steps.filter(x=>x.status===s).length;
   return count?'<span>'+esc(names[s])+' '+count+'</span>':'';
  }).join('');
  const priority=r.steps.find(x=>x.status==='conflict')||r.steps.find(x=>x.status==='pending');
  const concern=r.stop_reason?'<h4>暂停原因</h4><p>'+esc(r.stop_reason)+'</p>':
   priority&&priority.summary!==r.reason?'<h4>'+esc(priority.name)+' · '+esc(names[priority.status])+'</h4><p>'+esc(priority.summary)+'</p>':'';
  const advice=r.actions.map(x=>'<li>'+esc(x)+'</li>').join('');
  panel.scrollTop=0;
  panel.innerHTML='<div class="recap"><div>'+badge(r.status)+'<strong>'+esc(r.title)+'</strong></div><small>'+counts+'</small></div>'+
   '<div class="workgroup"><div class="calls"><h4>复核项目</h4>'+r.steps.map((step,i)=>
   '<button data-step="'+i+'" title="'+esc(step.why)+'"><span>'+String(i+1).padStart(2,"0")+'</span><b>'+esc(step.name)+'</b>'+badge(step.status)+'</button>').join('')+
   '</div><section id="agentDetail"></section><section id="agentNotes">'+followups(r)+concern+
   '<h4>原案记录</h4><p>'+esc(r.reason)+'</p>'+picks+'<h4>建议复查</h4><ol>'+advice+'</ol>'+
   '<small>'+esc(r.limits)+'</small><details class="traceFields"><summary>批次与校验</summary><code>'+esc(run)+'</code>'+
   '<code>SHA-256　'+esc(r.review_sha256)+'</code><small>调用 '+r.steps.length+' 次 · '+n(r.elapsed_ms)+' ms（不含取证）</small></details></section></div>';
  detailPage();
 }
 function fresh(){return index===active&&batch?.run===run&&record===current()}
 function idle(){
  if(job)clearInterval(job.clock);
  job=null;save.disabled=!report;
  for(const el of $c("form").elements)el.disabled=false;
  panel.removeAttribute("aria-busy");
 }
 function stop(){
  if(job){
   job.ctrl.abort();
   if(job.payload.qwen)post('/assist/stop',{key:job.payload.key},{keepalive:true}).catch(()=>{});
   idle();
  }
 }
 async function perform(mode){
  if(!fresh()||job)return;
  if(!input.value.trim()){input.focus();return}
  const payload={run,index,case:record.id,question:input.value.trim(),qwen:mode==="rank",live:mode==="ct",key:null};
  const ticket={payload,ctrl:new AbortController()},start=Date.now();job=ticket;
  const update=()=>{progress.textContent=(payload.qwen?"Qwen2.5-VL-7B 正在本机筛选证据":payload.live?"读取内置原件，复算 MagNO-TTT 与 Z3":"读取复核结果")+"　"+Math.floor((Date.now()-start)/1000)+" 秒"};
  update();ticket.clock=setInterval(update,1000);
  for(const el of $c("form").elements)el.disabled=true;
  panel.setAttribute("aria-busy","true");report=null;save.disabled=true;
  panel.replaceChildren();
  try{
   const res=await fetch("./out/"+run+"/case-"+index+".json",{signal:ticket.ctrl.signal}),data=(await res.json())[payload.question];
   if(job!==ticket||!dlg.open)return;
   if(!res.ok)throw Error(data.error||"invalid");
   if(!fresh()||data.run!==run||data.index!==index||data.case!==record.id)throw Error("stale");
   report=data;
   const target=data.focus_tool||(payload.live?"replay":data.steps.some(x=>x.tool==="scope")?"scope":record.phys?.window?"ct":data.steps[0].status==="pending"?"quality":
    /延时|换段/.test(input.value)?"order":"sequence");
   selected=Math.max(0,data.steps.findIndex(x=>x.tool===target));
   paint();
   if(data.rank?.error)progress.textContent=(rankErrors[data.rank.error]||"本机取证未完成")+"。显示独立复核结果。";
   else if(data.rank)progress.textContent="Qwen2.5-VL-7B · "+data.rank.backend+" · "+(data.rank.elapsed_ms/1000).toFixed(1)+" 秒　已核对 "+data.rank.picks.length+" 个推荐编号";
   else progress.textContent=(payload.live?"原件复算状态见「从录波重构」。":"已载入本案预先核验的结果。")+"自由提问请使用证据检索。";
  }catch(e){
   if(job!==ticket)return;
   panel.replaceChildren();report=null;
   progress.textContent=e.message==="busy"?"正在处理另一批，请稍后重试。":e.message==="stale"?"批次回执无法核对。请重新载入记录。":"未能读取复核记录，请检查网络连接。";
  }finally{if(job===ticket)idle()}
 }
 panel.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b||!report)return;
  if(b.hasAttribute("data-ask")&&fresh()){
   input.value=b.dataset.ask;perform("standard");
  }else if(b.hasAttribute("data-step")){
   selected=+b.dataset.step;detailPage();
   if(matchMedia("(max-width:900px)").matches)$c('#agentDetail').scrollIntoView({block:'start'});
  }else if(b.hasAttribute("data-delay")){
   const v=$c("#testDelay");v.value=b.dataset.delay;v.oninput();
  }else if(b.hasAttribute("data-ms")&&fresh()){
   dlg.close();select(active,0);
   if(chart)chart.jump(+b.dataset.ms);
  }
 });
 save.onclick=()=>{
  if(!report||!fresh())return;
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
  link.download="联合复核_"+run+"_"+(index+1)+".json";
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
 };
 dlg.addEventListener("close",stop);
 $c("#agentClose").onclick=()=>dlg.close();
 $c("form").onsubmit=e=>{e.preventDefault();perform("standard")};
 input.oninput=()=>{report=null;save.disabled=true;panel.replaceChildren();progress.textContent="问题已修改，请查看结果。"};
 local.onclick=()=>perform("rank");
 ct.onclick=()=>perform("ct");
 $("#diagnose").onclick=()=>window.askReview();
 window.askReview=(question="",useModel=false)=>{
  if(inflight||!batch?.run||!current().id)return notify("请先打开一个可复核的批次。");
  if($("#playTrace")?.getAttribute("aria-pressed")==="true")$("#playTrace").click();
  if(!$("#inventory").hidden)$("#resumeCase").click();
  master(false);cancelAssistant();
  record=current();index=active;run=batch.run;
  ct.hidden=!(batch.preview&&record.id==="19_phys"&&record.phys?.window);
  $c("#caseOutline").textContent=[relay(record).bay,record.id].filter(Boolean).join("　/　");
  input.value=question==="按整段和逐相计时，首启、首动有何差异？"?question:record.phys?.window?"CT 重构前后的差动结果和 Z3 证书是否相符？":"核对首动、SOE、接点和定值，哪些证据还不充分？";
  report=null;panel.replaceChildren();
  dlg.showModal();dlg.scrollTop=0;perform("standard");
 };
})();
