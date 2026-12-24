"use strict";
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const esc=value=>String(value??"—").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const arr=x=>Array.isArray(x)?x:[], fmt=(v,n=2)=>Number.isFinite(v)?Number(v.toFixed(n)).toLocaleString("en-US",{maximumFractionDigits:n}):"—";
const ms=v=>Number.isFinite(v)?fmt(v,3)+" ms":"—", amp=v=>Number.isFinite(v)?fmt(v,4)+" A":"—";
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const statusLabels=new Map(Object.entries({consistent:"一致",conflict:"冲突",pending:"待核",candidate:"候选",no_signal:"未检出",suspected:"疑似",counterexample:"发现反例",conditional:"条件成立",invalid:"无效"}));
const tone=s=>s==="consistent"||s==="conditional"||s==="未触发"?"ok":s==="conflict"||s==="counterexample"?"bad":s==="candidate"||s==="no_signal"?"info":"warn";
const badge=(s,label)=>'<span class="badge '+tone(s)+'"><i></i>'+esc(label??statusLabels.get(s)??s??"待核")+'</span>';
const eventKind=new Map(Object.entries({start:"启动",reset:"复归",trip:"动作",open:"分闸",close:"合闸",info:"信息"}));
const methodNames=new Map(Object.entries({total:"逐相总有效值",fundamental:"逐相基波",maximum:"最大相基波",unknown:"口径未声明"}));
const kind=k=>esc(eventKind.get(k)??k), method=m=>esc(methodNames.get(m)??m);
const list=(xs,empty="暂无记录")=>xs?.length?"<ol>"+arr(xs).map(x=>"<li>"+esc(x)+"</li>").join("")+"</ol>":'<p class="muted">'+esc(empty)+'</p>';
const data=rows=>"<dl>"+rows.map(([k,v])=>"<div><dt>"+esc(k)+"</dt><dd>"+esc(v??"—")+"</dd></div>").join("")+"</dl>";
const body=(heading,html,right="")=>'<section class="surface"><div class="between"><h3>'+heading+'</h3>'+right+'</div>'+html+'</section>';
const table=(headers,rows,empty="暂无可用记录")=>rows.length?'<div class="table"><table><thead><tr>'+headers.map(x=>"<th>"+esc(x)+"</th>").join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr>"+r.map(c=>"<td>"+c+"</td>").join("")+"</tr>").join("")+'</tbody></table></div>':'<p class="muted">'+esc(empty)+'</p>';
const details=(name,value,id)=>value==null?"":"<details"+(id?' id="'+id+'" tabindex="-1"':"")+"><summary>"+esc(name)+"</summary><pre>"+esc(typeof value==="string"?value:JSON.stringify(value,null,2))+"</pre></details>";
const summary=rows=>'<div class="surface recap">'+rows.map(([key,value,hint,s,page])=>'<div class="'+(s?tone(s):"")+'"><small>'+esc(key)+'</small><strong>'+esc(value)+'</strong>'+(page?link(hint,page):'<span class="muted">'+esc(hint)+'</span>')+'</div>').join("")+'</div>';
const link=(text,page)=>'<button class="text" data-page="'+page+'">'+esc(text)+icon("arrow")+"</button>";
const join=parts=>parts.filter(x=>x!=null&&x!==""&&x!==false).join(" · ");
const str=xs=>Array.isArray(xs)?xs.join("、"):xs, code=x=>"<code>"+esc(x)+"</code>";
const editable=r=>Object.keys(r.settings||{}).length?r.settings:relay(r).stageSettings?.length?{stages:relay(r).stageSettings}:null;
const phi=r=>r.phase?.diagnosis??r.phase??{}, relay=r=>r.relay||{};
const tabsArt=[
 'M2 13H6L9 4l4 16 3-11 2 4h4',
 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12 21 3M17 3h4v4',
 'M12 2 4 5v7q0 6 8 10 8-4 8-10V5ZM8 12l3 3 5-6',
 'M3 20h18M5 16V9m5 7V5m5 11v-6m5 6V3',
 'M3 9a6 6 0 1 0 12 0A6 6 0 0 0 3 9M9 15a6 6 0 1 0 12 0 6 6 0 0 0-12 0',
 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 'M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0M15 15l6 6',
 'M3 4h18v16H3zM12 4v16M6 13l2-3 1 2M15 12l2-2 2 3'
];
const pageNames=["录波与时序","故障研判","保护证据","采样质量","CT 重构与验证","批次复核","证据检索","仿真对照"];
let source="example", saved={}, batch, active=0, tab=0, filter="all", chart, handle, inflight=false;
let paired=null;
const viewName=()=>paired?(batch===paired.before?"改前":"复算"):"";
const items=()=>batch?.cases||[], current=()=>items()[active]||{};
const timeJump=t=>Number.isFinite(t)?'<button class="text mono" data-ms="'+t+'">'+ms(t)+'</button>':"—";
const windowType=w=>w.fault?.type||(w.status==="no_signal"?"未检出":"待核");
const caseStatus=r=>r.status==="consistent"?(r.relay?.events?.length||r.relay?.chain?.length?"日志匹配":"未见冲突"):statusLabels.get(r.status);
function segmentAlert(r){
 const windows=arr(r.segments?.windows);
 return windows.some(w=>w.conflict)?"分段相别或类型待核":windows.some(w=>w.total>1)?"多段越限":"";
}
function faultLabel(r){
 const f=r.feeder, windows=arr(f?.fault_windows);
 if(windows.length>4)return windows.length+" 个合位窗";
 return windows.length>1?windows.map(windowType).join(" → "):f?.fault?.type;
}
function master(open){document.body.classList.toggle("open",open);$("#menu").setAttribute("aria-expanded",String(open))}
function notify(msg){if(!$("#welcome").hidden){$("#wError").textContent=msg;return}$("#notice").classList.toggle("hasNote",msg.startsWith("已记入"));clearTimeout(handle);$("#notice").textContent=msg;$("#notice").hidden=false;handle=setTimeout(()=>$("#notice").hidden=true,msg.startsWith("已记入")?2400:7500)}
// Display labels for the built-in teaching set only. Never derive a user's result from a filename.
const sampleNames=new Map(Object.entries({
 "01_reclose":"重合闸前后","02_ambiguous":"日志多解","03_conflict":"动作与日志","04_missing":"动作记录缺项",
 "05_shift":"时标偏差","06_inverse":"反时限过流","07_chatter":"接点与谐波","08_unsynced":"对时声明",
 "09_hall":"事件重复配对","10_harmonic":"基波与谐波","11_handover":"分段切换","12_unknown":"电流测量口径",
 "13_hold":"连续等值采样","14_noise":"采样噪声","15_frequency":"频率变化","16_colored":"相关噪声",
 "17_clear":"背景电流","18_step":"阶跃电流","19_phys":"双端互感器","20_ground":"接地过流",
 "21_inrush":"涌流判别","22_two_phase":"两相故障判别"
}));
const sampleTitle=r=>source==="example"&&sampleNames.get(r.id);
function caseList(){
 const allCases=items(), q=$("#query").value.trim().toLowerCase();
 const groups=[["all","全部"],["consistent","相符"],["pending","待核"],["conflict","冲突"]];
 $("#count").textContent=allCases.length+" 案";
 $("#filters").innerHTML=groups.map(([s,text])=>'<button data-filter="'+s+'" aria-pressed="'+(s===filter)+'">'+text+" "+allCases.filter(c=>s==="all"||c.status===s).length+"</button>").join("");
 $("#cases").innerHTML=allCases.map((c,j)=>{
   const call=relay(c), f=faultLabel(c), label=String(c.id??("记录 "+(j+1))), sub=join([c.setting_state==="applied"?"已载入":c.setting_state==="rejected"?"已拒绝":null,call.bay||c.record?.station,segmentAlert(c)||(f?f+" 候选":(c.record?.format||"资料待核"))]);
   const alias=sampleTitle(c);
   if((filter!=="all"&&c.status!==filter)||!(label+" "+sub+" "+(alias||"")).toLowerCase().includes(q))return "";
   if(alias)return '<button class="trainingCase '+tone(c.status)+'" data-case="'+j+'" aria-current="'+(j===active)+'" title="'+esc(sub)+'"><div class="row"><i class="dot"></i><b>'+esc(alias)+'</b><span class="slot">'+esc(call.bay||c.record?.station)+'</span></div><div class="between"><small class="truncate">'+esc(label)+'</small><span class="tag">'+esc(caseStatus(c)||"待核")+'</span></div></button>';
   return '<button data-case="'+j+'" aria-current="'+(active===j)+'" class="'+tone(c.status)+'"><div class="row"><i class="dot"></i><b title="'+esc(label)+'">'+esc(label)+'</b></div><div class="between"><small class="truncate">'+esc(sub)+'</small><span class="tag">'+esc(caseStatus(c)||"待核")+"</span></div></button>";
 }).join("")||'<div class="surface muted">没有符合条件的录波。</div>';
}
function select(j,page){
 if(!items()[j])return;
 const change=active!==j;
 active=j;window.syncScopeRecord?.();window.syncProjectRecord?.();tab=page; master(false); caseList(); render();
 if(change)$("#cases [aria-current=true]")?.scrollIntoView({block:"nearest"});
}
function activate(key,id,page=0,chosen=saved[key]){
 if(key!==source)paired=null;
 scopeCase=false;step=0;ticket=null;
 source=key;batch=chosen;filter="all";$("#query").value="";
 for(const k of ["example","pairs","osc","local"])$("#"+k).setAttribute("aria-pressed",String(k===key));
 const base=chosen.preview?"内置示例（已存结果）":key==="units"?"单位换算演示":key==="contrasts"?"合成反例":key==="example"?"演示案例":key==="pairs"?"剩磁对照":key==="osc"?"OscGrid 实录":"本地导入", info=[join([base,viewName()]),items().length+" 案",chosen.preview?"网页版 · 已存复核结果":fmt(batch.receipt?.seconds??batch.elapsed_s,2)+" s"+(batch.receipt?"（含打包）":"")];
 if(batch.ignored)info.splice(1,0,ignoredText(batch.ignored));
 if(batch.setting_scope)info.push("定值载入 "+batch.setting_scope.counts.applied+" 案 · 沿用 "+batch.setting_scope.counts.unchanged+" 案");
 else if(batch.opts.override)info.push("定值已载入 "+items().filter(r=>r.override_applied).length+"/"+items().length+" 案");
 if(batch.opts.noise>0)info.push("注入 σ "+batch.opts.noise+" A");
 if(batch.opts.bus)info.push("回路 "+batch.opts.bus);
 $("#runInfo").textContent=info.join("   /   ");
 $("#runInfo").title=$("#runInfo").textContent;
 const run=batch.run;
 const files=[["复核单（含初筛线索）","pdf"],["结论与证据","json","findings"],["完整结果","json"],["统计清单","csv"],["全部文件","zip"]];
 $("#exports").innerHTML='<p class="muted">导出'+(viewName()||"当前")+'批次 · '+items().length+' 案<br>'+code(run)+'</p>'+files.map(([label,ext,key="review"])=>'<a href="./out/'+run+'/'+key+'.'+ext+'" download="'+key+'-'+run+'.'+ext+'">'+label+'<code>'+ext.toUpperCase()+'</code></a>').join("");
 const check=document.createElement("button");
 check.type="button";check.className="contestExport";check.textContent="比赛预检 · 下载 JSON";
 check.onclick=async()=>{
  try{
   const rsp=await fetch("./out/"+run+"/contest.json");
   if(!rsp.ok)throw Error("批次未通过预检。请用原始文件重新运行。");
   const file=await rsp.blob(),data=JSON.parse(await file.text()),audit=data.audit;
   if(data.run!==run||batch.run!==run||audit.total!==items().length||audit.official_verified!==false)throw Error("请核对当前批次。");
   const url=URL.createObjectURL(file),node=document.createElement("a");
   node.href=url;node.download="contest-"+run+".json";node.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
   notify("本地预检　"+audit.completed+"/"+audit.total+" 案已处理 · "+audit.pending+" 待核 · "+audit.conflicts+" 冲突"+(audit.within_deadline?"":" · 超时")+"。未按官方字典评分。");
  }catch(e){notify(e.message)}
 };
 $("#exports").append(check);
 $("#download").disabled=false;
 select(Math.max(0,items().findIndex(item=>item.id===id)),page);
}
function sameInputs(before,after){
 // Batch exports are indivisible. A missing hash or unmatched case invalidates the entire comparison.
 if(before.cases.length!==after.cases.length)return false;
 const originals=new Map(before.cases.map(r=>[r.id,r]));
 return after.cases.every(r=>{
  const previous=originals.get(r.id), h=previous?.hashes, g=r.hashes;
  originals.delete(r.id);
  // The same incomplete case must stay pending, without disabling its intact neighbours.
  const eligible=(h?.cfg&&h.dat)||(previous?.status==="pending"&&r.status==="pending");
  return eligible&&h&&g&&Object.keys(h).length>0&&Object.keys(h).length===Object.keys(g).length&&
    Object.keys(h).every(k=>/^[0-9a-f]{64}$/.test(h[k])&&h[k]===g[k]);
 });
}
function effectiveSettings(r){
 const {stages,earth_stages,reclose,...other}=r.settings||{}, entries=new Map();
 for(const s of [...arr(stages),...arr(earth_stages)]){
  const {id,curve,ip_A,delay_ms,tms,...extra}=s;
  entries.set("保护段 "+id,join([curve,ip_A+" A",curve==="DT"?delay_ms+" ms":"TMS "+tms,Object.keys(extra).length?JSON.stringify(extra):""]));
 }
 if(reclose)entries.set("重合闸",JSON.stringify(reclose));
 for(const [k,v] of Object.entries(other))entries.set("其他 · "+k,JSON.stringify(v));
 const ct=r.phys?.window?.settings??r.phys?.certificate?.settings;
 const names=["变比","过流 A","TMS","曲线序号","低斜率","高斜率","折点 A","启动 A","负载 Ω","负载 H"];
 arr(ct).forEach((x,i)=>entries.set("CT "+names[i],String(x)));
 return entries;
}
function timingRow(a,b,kind,label){
 const times=[];
 const cells=[a,b].map((r,i)=>{
  const events=arr(relay(r).chain).filter(e=>e.kind===kind&&Number.isFinite(e.ms));
  if(!events.length)return "未取得";
  const t=times[i]=events.reduce((v,e)=>Math.min(e.ms,v),Infinity);
  const labels=events.filter(e=>e.ms===t).map(e=>join([e.stage,e.phase&&e.phase+" 相"]));
  return '<button class="text mono" data-view="'+(i?"after":"before")+'" data-ms="'+t+'">'+ms(t)+'</button> '+esc(str(labels));
 });
 const delta=times[1]-times[0];
 if(Math.abs(delta)>=.0005)cells[1]+=' <b class="shift">'+(delta>0?"延后":"提前")+ms(Math.abs(delta))+'</b>';
 return [label,...cells];
}
function comparison(r){
 if(!paired)return "";
 const {before,after}=paired, [a,b]=[before,after].map(g=>g.cases.find(x=>x.id===r.id));
 const [old,now]=[a,b].map(effectiveSettings);
 const changed=[...new Set([...old.keys(),...now.keys()])].filter(k=>old.get(k)!==now.get(k));
 const controls=(g,x)=>({
  "回路":join([g.opts.bus||"自动",x.record?.selected?.join("/")||"通道待核"]),
  "噪声":g.opts.noise?join(["σ "+g.opts.noise+" A","种子 "+(x.intervention?.seed??g.options?.seed??"待核")]):"未注入",
  "采样":x.record?.n?join([x.record.n+" 点",arr(x.record.rates).map(([hz,n])=>hz+" Hz 至 "+n+" 点").join("、")]):"待核",
  "测量口径":methodNames.get(relay(x).method)||"未声明",
  "限时":g.opts.deadline+" s"
 });
 const u=controls(before,a),v=controls(after,b),mixed=Object.keys(u).filter(k=>u[k]!==v[k]);
 const incomplete=!old.size||!now.size||[a,b].some(x=>!x.settings||!x.record?.selected?.length||!x.record.rates?.length)||
    [before,after].some(g=>!(g.receipt?.within_deadline??g.within_deadline));
 const caution=mixed.length?"同时核查"+str(mixed)+"变化，不能单独归因于定值":incomplete?"复算条件不完整，请核对原始资料":"回路、噪声与采样一致";
 const settingsRow=k=>[esc(k),esc(old.get(k)),esc(now.get(k))];
 const evidence=x=>badge(x.status)+" "+esc(relay(x).status?"日志"+(statusLabels.get(relay(x).status)||"待核"):"日志未核")+" · "+arr(relay(x).chain).length+" 条";
 const quality=x=>join([faultLabel(x)||"未定相",relay(x).quality?.dispute?.length?"采样分歧":({ok:"采样未报警",hold:"连续等值",rough:"采样待核"})[relay(x).quality?.flag]||"采样未筛查"]);
 const rows=[...changed.map(settingsRow),...mixed.map(k=>[k,esc(u[k]),esc(v[k])]),
   timingRow(a,b,"start","首次启动"),timingRow(a,b,"trip","首次动作"),
   ["复核状态",evidence(a),evidence(b)],["故障与采样",esc(quality(a)),esc(quality(b))]];
 const views=[["before","改前"],["after","复算"]].map(([k,label])=>'<button data-view="'+k+'" aria-pressed="'+(batch===paired[k])+'">'+label+'</button>').join("");
 const extra=g=>({批次:g.run,识别定值:Object.fromEntries(g===before?old:now),应用范围:g.setting_scope,覆盖请求:(g===before?a:b).setting_state==="unchanged"?"沿用原文件":g.opts.override||"沿用文件",条件:g===before?u:v});
 return '<section class="surface revisit '+(batch===before?"before":"after")+'"><div class="between"><h3>定值与条件变化</h3><button type="button" id="impactOpen">全批差异清单</button><div class="views" aria-label="切换整批结果及导出">'+views+'</div></div>'+
  '<p class="'+(mixed.length||incomplete?"alert":"muted")+'">同批文件已核对 · '+esc(caution)+'</p>'+
  settingReceipt(after,b)+window.orderChange(a,b)+
  (r.override?'<p class="overrideLine">'+esc(join([r.override.applied===true?"本案已替换":r.override.applied===false?"本案未替换":"应用状态待核",r.override.source,r.override.bay||"未指定回路","SHA-256 前 16 位 "+r.override.sha256.slice(0,16)]))+'</p>':"")+
  '<details><summary>'+(incomplete?"核对输入和判据":changed.length?"变更 "+changed.length+" 项定值":"本案读取定值未变")+'　·　当前查看并导出'+viewName()+'结果</summary>'+
  table(["本案","改前","复算"],rows)+
  details("完整定值、运行条件与原文件 SHA-256",{改前:extra(before),复算:extra(after),文件:r.hashes})+'</details></section>';
}
function render(){
 window.dismissOverview?.();
 cancelAssistant();
 previewObserver?.disconnect();previewObserver=null;
 $("#studio")?.close();
 chart?.destroy();chart=null;
 const r=current(), meta=r.record||{}, call=relay(r), opts=batch?.opts||{};
 const desc=join([source==="units"?"单位换算演示":source==="contrasts"?"合成反例":source==="example"?"内置示例":source==="pairs"?"剩磁对照":source==="osc"?"OscGrid 实录":"本地导入",call.bay||meta.station,opts.bus&&"回路 "+opts.bus,scopeLabels[r.setting_state]||opts.override&&(r.override_applied?"定值已载入":"定值未载入"),+opts.noise>0&&"已注入噪声"]);
 const rates=arr(meta.rates), freq=rates.length>1?rates.length+" 段变频":rates[0]?.[0]?fmt(rates[0][0])+" Hz":"按时标";
 $("#notes").disabled=false;
 $("#heading").innerHTML='<div class="eyebrow"><strong>'+esc(desc)+'</strong><span>/</span><code>'+(sampleTitle(r)?esc(r.id)+'　':'')+String(active+1).padStart(2,"0")+' / '+items().length+'</code></div><div class="titleLine"><h2'+(sampleTitle(r)?' class="trainingLabel"':'')+'>'+esc(sampleTitle(r)||r.id)+'</h2>'+badge(r.status,caseStatus(r))+caseButton(r)+'<div class="params">'+
 [["格式",join([meta.revision,meta.format])||"未读取"],["采样",freq],["点数",fmt(meta.n,0)]].map(([l,v])=>'<span>'+l+'<b>'+esc(v)+'</b></span>').join("")+'</div></div>';
 $("#tabs").innerHTML=pageNames.map((v,i)=>'<button data-page="'+i+'" aria-pressed="'+(tab===i)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+tabsArt[i]+'"/></svg>'+v+'</button>').join("");
 $("#tabs [aria-pressed=true]").scrollIntoView({block:"nearest",inline:"nearest"});
 $("#adjust").hidden=$("#download").hidden=tab===7;
 if(tab===7){
  $("#heading").innerHTML='<div class="eyebrow"><strong>独立仿真记录</strong><span>/</span>与本案判定分开</div><div class="titleLine"><h2>仿真对照</h2><button data-page="0">返回录波 · '+esc(r.id)+'</button></div>';
  $("#panel").innerHTML='<div id="ledgerPage"></div>';
  $("#desk").scrollTop=0;
  window.renderLedger($("#ledgerPage"));
  return;
 }
 $("#panel").innerHTML=((batch.receipt?.within_deadline??batch.within_deadline)===false?'<div class="note bad">本批超时，完成 '+fmt(batch.completed)+' / '+items().length+' 案。未完成记录按待核保留。</div>':"")+comparison(r)+[replay,fault,evidence,quality,physics,batchPanel,assistantPanel][tab](r);
 if((r.independent_checks&&tab!==1)||r.alignment_required||r.override_applied===false)$("#panel").insertAdjacentHTML("afterbegin",'<div class="note bad">'+esc(r.reason)+'</div>');
 if($("#impactOpen"))$("#impactOpen").onclick=window.openImpact;
 if($("#orderStage"))mountOrder(r);
 if($("#switchAsset"))mountSwitch(r);
 if($("#trace"))initChart(r);
 window.mountReview(r);
 if($("#trialChart"))mountTrial(r.phys.pair);
 if($("#shiftBars"))mountShift(r.phys.pair.line);
 $("#desk").scrollTop=0;
 if(tab===5)revealTicket();
 if(tab===6)mountAssistant(r);
}
function advice(r){
 const main=r.reason||relay(r).reason||"当前证据尚不足以建立结论。";
 return '<div class="two">'+body("复核依据",'<p>'+esc(main)+'</p>'+details("录波来源与适用范围",r.source)+details("输入文件 SHA-256",r.hashes),badge(r.status))+body("建议核查",list(arr(r.advice).slice(0,6),"请结合独立录波、原始定值和完整事件日志核对。"))+"</div>";
}
function chain(r){
 const events=arr(relay(r).chain);
 const a=events.length?events:arr(relay(r).events);
 return a.filter(x=>Number.isFinite(x.ms)).slice().sort((a,b)=>a.ms-b.ms);
}
const sourceLabels={soe:"SOE",wave:"波形越限",calc:"复算",contact:"接点",comm:"通信"};
const eventLabels={initial_closed:"初始合位",initial_open:"初始分位",pickup:"越限",lost:"断联",restored:"恢复"};
function eventTitle(e){
 if(!e.source)return eventKind.get(e.kind)||"事件";
 if(e.first&&(e.source==="comm"||e.source==="soe"))return "设备首报 · "+(eventLabels[e.kind]||eventKind.get(e.kind)||"SOE");
 if(e.source==="wave")return sourceLabels.wave;
 const action=e.first&&e.source==="calc"?(e.kind==="trip"?"首动":"首启"):null;
 return sourceLabels[e.source]+" · "+(action||eventLabels[e.kind]||eventKind.get(e.kind)||"待核");
}
function needsClock(q,e){
 return !q.aligned&&(e.source==="soe"||e.source==="comm");
}
function chronologyPanel(r){
 const q=r.chronology, rows=q.events, byWindow=new Map(q.windows.map(w=>[w.window,w]));
 const pendingLinks=new Set(q.interruptions.filter(g=>g.status!=="paired").flatMap(g=>g.ids));
 const entries=rows.map((e,i)=>{
  const group=byWindow.get(e.window);
  const tied=(e.source==="soe"||e.source==="comm")&&e.first?q.first_soe.length:e.first&&e.source==="calc"?arr(group?.["first_"+e.kind]).length:0;
  const extra=join([tied>1?"并列 ×"+tied:null,e.window?"窗 "+e.window:null,e.stage,e.phase,e.link,e.id,e.key,
    pendingLinks.has(e.id)?"配对待核":null,e.manual?"手动":null,e.source==="contact"&&r.contact_check&&r.contact_check.status!=="matched"?"接点待核":null,
    e.event_id?"日志 "+e.event_id:e.key?"关联待核":null,
    needsClock(q,e)?"对时待核":e.ms<r.wave.ms[0]||e.ms>r.wave.ms.at(-1)?"录波窗外":null]);
  return '<button data-index="'+i+'" data-source="'+esc(e.source)+'"><div class="between"><strong>'+esc(eventTitle(e))+'</strong>'+code(ms(e.ms))+'</div>'+
   (extra?'<small>'+esc(extra)+'</small>':"")+'</button>';
 }).join("");
 return '<section class="surface timeline chronology"><div class="between"><h3>事件顺序</h3><small>'+rows.length+' 条</small></div>'+
   '<div class="flow">'+(entries||'<p class="muted">证据不足，时序待核。</p>')+'</div>'+
   '<button class="text" id="chainSource">核对保护证据'+icon("arrow")+'</button></section>';
}
function chronologyPlot(q){
 const interrupts=arr(q.interruptions).map(x=>join([x.link,
  x.start_ms==null?"断联待核":ms(x.start_ms)+" 断联",x.end_ms==null?"恢复待核":ms(x.end_ms)+" 恢复",
  x.status==="paired"?"已配对":"配对待核",str(x.ids)]));
 return '<svg id="chronogram" aria-hidden="true"></svg><details class="timeBasis"><summary>'+
  (!q.aligned?"对时待核":q.interruptions.some(g=>g.status==="pending")?"通信配对待核":new Set(q.interruptions.map(g=>g.link)).size>1?"多链路断联明细":"时标依据 · ms")+'<small>故障起点待核</small></summary>'+
  '<p>'+esc(q.summary)+'</p>'+list([...interrupts,...arr(q.notes)])+'</details>';
}
// Same x transform as the waveform. Only pair communication edges on explicit evidence.
function eventTracks(q,svg){
 const rows=q.events, tracks=[["soe","首 SOE","#94bfff"],["wave","越限","#6fdcca"],["calc","首动","#ffbd6d"],["contact","接点","#b7abff"],["comm","通信","#ff96ad"]];
 const links=new Set(q.interruptions.map(g=>g.link));
 const lanes=tracks.map(([source,label,color])=>({label,color,source,points:[]}));
 rows.forEach((e,i)=>{
  if((e.source==="soe"||e.source==="comm")&&e.first)lanes[0].points.push({e,i});
  if(e.source!=="soe"&&(e.source!=="calc"||e.kind==="trip"&&e.first))
    lanes.find(l=>l.source===e.source)?.points.push({e,i});
 });
 let previous;
 return (x,width,left,right,cursor,selected)=>{
  const stamp=[width,left,right,selected].join("/");
  if(stamp!==previous){
   previous=stamp;
   svg.setAttribute("viewBox","0 0 "+width+" 110");
   svg.innerHTML='<path id="laneCursor" stroke="#f0f6fb99" pointer-events="none"/>'+lanes.map(({label,color,source,points},j)=>{
    const y=11+j*22;
    const lane='<g fill="'+color+'" data-lane="'+source+'" transform="translate(0 '+y+')"><text x="3" y="4">'+label+'</text>'+
      '<path d="M49 0H'+(width-12)+'" stroke="#304d61"/>';
    let info="",bars="",marks="",last=43;
    const visible=points.filter(({e})=>e.ms>=left&&e.ms<=right);
    if(!points.length)info=source==="comm"?"无显式记录":source==="calc"?"无首动记录":source==="wave"?"无越限记录":"待核";
    else if(needsClock(q,points[0].e))info="对时待核 · 见原始日志";
    else if(!visible.length)info="显示范围外";
    if(source==="comm"&&links.size===1&&q.aligned)for(const gap of q.interruptions){
     if(gap.status!=="paired"||gap.end_ms<left||gap.start_ms>right)continue;
     const a=x(Math.max(gap.start_ms,left)),b=x(Math.min(gap.end_ms,right));
     bars+='<rect x="'+a+'" y="-3" width="'+Math.max(1,b-a)+'" height="6" opacity=".45"/>';
     info="";
    }
    if(!info)for(let k=0;k<visible.length;k++){
     const {e,i}=visible[k],a=x(e.ms);
     let end=k;
     while(end+1<visible.length&&visible[end+1].e.ms===e.ms)end++;
     const sameTime=visible.slice(k,end+1);
     const mixed=sameTime.some(p=>p.e.kind!==e.kind);
     const name=mixed?"同刻":source==="contact"?({initial_closed:"初合",initial_open:"初分",open:"分",close:"合"})[e.kind]:
        source==="comm"?eventLabels[e.kind]:"";
     const next=visible[end+1]?x(visible[end+1].e.ms):width;
     const time=fmt(e.ms,3)+(end>k?" ×"+(end-k+1):"");
     let caption="",edge=a;
     for(const text of name?[name+" "+time,name+time,name]:end>k?[time,"×"+(end-k+1)]:[time]){
      const len=Array.from(text).reduce((v,c)=>v+(c.charCodeAt(0)>256?12:7),0);
      const tx=a+6+len<=next-5?a+6:a-len-6;
      if(tx<last+5||tx+len>next-4)continue;
      caption='<text x="'+tx+'" y="4">'+esc(text)+'</text>';
      edge=Math.max(a,tx+len);break;
     }
     marks+='<g data-locate="'+i+'"><title>'+esc((mixed?"同刻 "+sameTime.length+" 条，详见事件链":eventTitle(e))+" "+ms(e.ms))+'</title>'+
      '<rect x="'+(a-6)+'" y="-10" width="12" height="20" fill="transparent"/>'+
      '<path d="M'+a+' -5l5 5 -5 5 -5 -5Z" stroke="'+(sameTime.some(p=>p.i===selected)?"white":"none")+'"/>'+
      caption+'</g>';
     last=edge;
     k=end;
    }
    return lane+bars+marks+(info?'<text x="55" y="4" fill="#a8c0cf">'+info+'</text>':"")+'</g>';
   }).join("");
  }
  $("#laneCursor").setAttribute("d","M"+x(cursor)+" 0V110");
 };
}

function plotFrame(ct,q){
 return '<section class="plot"><div class="chartHead"><div class="row"><h3>'+(ct?"本端 CT 重构电流":"三相瞬时电流")+'</h3><small>'+(ct?"一次 A":current().record?.n>current().wave?.ms?.length?"二次 A · 抽点预览":"二次 A")+'</small></div>'+
 '<div class="zoom"><button data-zoom="-1" aria-label="缩小时间轴">−</button><button data-zoom="1" aria-label="放大时间轴">+</button><button data-zoom="0">全窗</button></div></div>'+
 '<div class="legend">' + ["A","B","C"].map((p,k)=>'<button class="series ph'+k+'" data-line="'+k+'" aria-pressed="true">'+p+' <span>—</span></button>').join("")+'<span class="mono" id="readout"></span></div>'+
 (ct?'<div id="proofValue" class="proofValue" hidden></div>':"")+
 '<canvas id="trace" aria-label="三相电流波形，使用下方时间滑块可读取逐点数值"></canvas><div class="ruler"><input type="range" id="seek" min="0" step="1" value="0" aria-label="读取样点"><small id="extent"></small></div>'+(q?chronologyPlot(q):"")+'</section>';
}
function reviewConflict(r){
 const windows=arr(r.segments?.windows).filter(w=>w.conflict);
 const example=source==="example"&&r.id==="01_reclose";
 if(!windows.length&&!example)return "";
 return '<div class="shortReason">'+(windows.length?'<span>合位窗 '+esc(windows.map(w=>w.window).join("、"))+' 的相别或类型有分歧。</span>'+link("逐段核对",1):"")+
  (example?'<button id="contrasts" class="text">分闸接点与电流对照 →</button>':"")+'</div>';
}
function replay(r){
 const call=relay(r), alarms=chain(r), f=r.feeder?.fault||{}, q=call.quality||{};
 const ok=arr(r.wave?.ms).length>1&&arr(r.wave?.i).length===3;
 const chronology=ok&&r.chronology;
 function first(kind,label){
  const rows=(chronology?chronology.events:alarms).filter(e=>e.kind===kind&&(!chronology||e.source==="calc"));
  const tied=!chronology&&r.first_groups?.[kind]?.length?r.first_groups[kind]:rows.filter(e=>e.ms===rows[0].ms);
  const timing=ms(tied[0]?.ms), computed=chronology||call.chain?.length;
  const tags=tied.map(e=>join([e.stage,e.phase,computed?e.key:e.id])||"待核");
  const logs=computed?tied.map(e=>r.status==="consistent"&&e.event_id?e.event_id:"待核"):[];
  return [(computed?"复算":"日志")+label+(tied.length>1?" · "+tied.length+" 项并发":""),timing,
   (tags.join(" / ")||"暂无证据")+(logs.length?"\n日志"+(logs.includes("待核")?"待核":" "+logs.join(" / ")):"")];
 }
 const tl=chronology?chronologyPanel(r):'<section class="surface timeline"><div class="between"><h3>'+(call.chain?.length?"复算事件":"原始日志")+'</h3><span class="muted">'+alarms.length+' 条</span></div><div class="flow">'+(alarms.map((x,i)=>
 '<button data-index="'+i+'" class="'+(x.kind==="trip"?"bad":x.kind==="start"?"ok":"info")+'"><div class="between"><strong>'+kind(x.kind)+'</strong>'+code(ms(x.ms))+'</div><small>'+esc(join([x.stage,x.phase&&x.phase+" 相",(r.status==="consistent"&&x.event_id)||x.id])||"未唯一对应")+'</small></button>').join("")||'<p class="muted">暂无可展示的事件。请核对日志与断路器接点。</p>')+'</div>'+link("核对保护证据",2)+'</section>';
 const interrupted=arr(r.p3).some(s=>s.status==="pending")?
  '<div class="note warn">P3 输入待核。'+esc(r.reason)+' '+link("核对未采信记录",2)+'</div>':!ok?'<div class="note warn">未取得可绘制的三相电流，检查文件配对、母线选择与采样质量。</div>':"";
 const ct=r.phys?.window?'<div class="ctLink">'+icon("shield")+'<strong>双端 CT</strong>'+badge(r.phys.status)+link("核对重构与证书",4)+'</div>':"";
 return interrupted+ct+(ok?window.reviewStrip(r):"")+(ok?'<div class="split">'+plotFrame(false,chronology)+tl+"</div>":"")+
 reviewConflict(r)+
 summary([first("start","首次启动"),first("trip","首次动作"),
 ["故障候选",segmentAlert(r)||faultLabel(r)||(f.status==="no_signal"?"未检出":"待核"),r.segments?.total?"逐段核对":arr(r.feeder?.fault_windows).length>1?"逐窗核对":"查看故障研判",segmentAlert(r)?"pending":f.status,1],
 ["采样筛查",q.flag==="ok"?(q.dispute?.length?"存在分歧":"未触发"):q.flag?"需核查":"未执行",q.hit?.length?str(q.hit)+" 相触发":q.dispute?.length?str(q.dispute)+" 相分歧":"查看采样质量",q.flag==="ok"&&!q.dispute?.length?"consistent":"pending",3]])+advice(r);
}

// Each interval is a separate piece of evidence. None replaces the original first pickup.
// All times here are recorder samples or trailing window endpoints.
function pulseTrace(p,seg){
 if(!p)return "";
 const v=p.view, names={short:"短时偏差",sustained:"持续偏差",ambiguous:"跨度待核",unavailable:"参照不足"};
 const metrics=(name,value)=>'<span>'+name+' <b>'+esc(value)+'</b></span>';
 const swap=p.without_h2;
 const counter=swap?'<div class="pulseResult"><b>'+(p.affected?"去掉筛查，候选或状态变化":"去掉筛查，候选与状态不变")+'</b> · 试算 '+esc(swap.type||swap.phase||"未定")+' '+(swap.status==="candidate"?"候选":"待核")+'<p>'+esc(swap.reason)+'</p></div>':"";
 let lead='<div class="pulseBox"><div class="pulseTop"><strong>'+names[p.status]+'</strong>'+
    (v?metrics("样点跨度",ms(p.duration_ms))+metrics("窗尾差",p.tail_ms===null?"未确认":ms(p.tail_ms)):"")+
    metrics("二次谐波",p.overlaps.length?p.overlaps.length+" 处交叠":"未交叠")+'</div>';
 if(v){
  const a=v.ms[0],b=v.ms.at(-1),x=t=>100*Math.max(0,Math.min(1,(t-a)/(b-a)));
  const scale=Math.max(...v.current_A.map(Math.abs),...v.reference_A.map(Math.abs),.001);
  const path=values=>values.map((s,i)=>(i?"L":"M")+x(v.ms[i]).toFixed(4)+" "+(50-42*s/scale).toFixed(3)).join(" ");
  const band=(l,r)=>'<rect x="'+x(l)+'%" y="2" height="7" width="'+Math.max(.38,x(r)-x(l))+'%" rx="2"/>';
  const bar=(cls,label,marks,what)=>'<div class="pulseTrack '+cls+'"><small>'+label+'</small><svg aria-hidden="true" width="100%" height="11">'+marks+'</svg><code>'+what+'</code></div>';
  lead+='<div class="pulsePlot"><div class="pulseLegend"><b>'+p.phase+' 相</b><span>录波电流</span><span>参照周波回放</span><small>±'+amp(scale)+'</small></div>'+
   '<button class="pulseGraph" aria-label="点击曲线定位到最近的展示样点">'+
   '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="pulseAxis" d="M0 50H100 M25 0V100 M50 0V100 M75 0V100"/>'+
   '<path class="pulseRef" d="'+path(v.reference_A)+'"/><path class="pulseCurrent" d="'+path(v.current_A)+'"/><path class="pulseCursor" d="M'+x(p.peak_ms)+' 0V100"/></svg></button>'+
   '<div class="pulseEnds"><code>'+ms(a)+'</code><small>录波 '+v.samples+' 点 · 图示 '+v.ms.length+' 点</small><code>'+ms(b)+'</code></div>'+
   bar("sampleLane",p.clusters>1?"多簇首末":"样点偏差",band(p.start_ms,p.end_ms),ms(p.start_ms)+" – "+ms(p.end_ms))+
   bar("firstLane","基波越限",band(p.h1_start_ms,p.h1_end_ms),ms(p.h1_start_ms)+" – "+ms(p.h1_end_ms))+
   bar("secondLane","谐波交叠",p.overlaps.map(t=>band(t.from_ms,t.to_ms)).join(""),p.overlaps.length?p.overlaps.length+" 处":"无")+
   '<input class="pulseRange" type="range" min="0" max="'+(v.ms.length-1)+'" value="'+v.peak_index+'" aria-label="移动样点对照游标">'+
   '<div class="pulseRead">'+pulseRead(v,v.peak_index)+'</div><div class="pulseActions"><button data-pulse="peak">回到峰差</button><button data-pulse="wave">实测定位</button><button data-pulse="ref">参照定位</button></div></div>'+
   '<small>三相峰差 '+amp(p.peak_A)+' · 显示门槛 '+amp(p.threshold_A)+' · '+p.above_samples+' 点超过门槛。虚线按同一合位窗的基准周波插值。</small>';
 }
 return lead+'<p>'+esc(p.reason)+'</p>'+p.overlaps.map(o=>'<p class="pulseTiming">'+o.phase+' 相筛查 '+ms(o.start_ms)+' – '+ms(o.end_ms)+' · 与基波交叠 '+ms(o.from_ms)+' – '+ms(o.to_ms)+'</p>').join("")+
   counter+'<small>样点首末不能确定物理投切时刻。二次谐波不足以确认涌流，试算保留原判。</small></div>';
}
function pulseRead(v,i){
 return '<span>录波 '+ms(v.ms[i])+'<b>'+amp(v.current_A[i])+'</b></span><span>参照 '+ms(v.ref_ms[i])+'<b>'+amp(v.reference_A[i])+'</b></span><span>差值<b>'+amp(v.current_A[i]-v.reference_A[i])+'</b></span>';
}
function pulsePoint(el,action,ev){
 const row=el.closest(".interval"),w=current().segments.windows[+row.dataset.window];
 const v=current().pulse.rows.find(p=>p.window===w.window&&p.index===w.segments[+row.dataset.interval].index).view;
 const picker=row.querySelector(".pulseRange");
 if(action==="peak")picker.value=v.peak_index;
 if(action==="graph"){
  const rect=el.getBoundingClientRect(),target=v.ms[0]+(v.ms.at(-1)-v.ms[0])*(ev.detail?(ev.clientX-rect.left)/rect.width:.5);
  picker.value=v.ms.reduce((p,t,i)=>Math.abs(t-target)<Math.abs(v.ms[p]-target)?i:p,0);
 }
 const i=+picker.value;
 if(action==="wave"||action==="ref")return intervalJump(el,action==="wave"?v.ms[i]:v.ref_ms[i],i);
 row.querySelector(".pulseCursor").setAttribute("d","M"+100*(v.ms[i]-v.ms[0])/(v.ms.at(-1)-v.ms[0])+" 0V100");
 row.querySelector(".pulseRead").innerHTML=pulseRead(v,i);
}
document.addEventListener("input",e=>{if(e.target.matches(".pulseRange"))pulsePoint(e.target,"slide")});
function intervalPanel(q){
 if(!q)return "";
 if(!q.total)return body("逐段核对 · 相电流基波",'<p class="muted">'+esc(q.windows.length?"未检出基波连续越限段，接地信号仍需单独核实。":q.summary)+'</p>');
 const windows=q.windows.map((w,i)=>{
  const range=w.end_ms-w.closed_ms;
  const blocks=w.segments.map(s=>'<rect class="'+(s.sustained?"long":"short")+'" x="'+
    100*(s.start_ms-w.closed_ms)/range+'%" width="'+100*s.duration_ms/range+'%" height="8"/>'+
    '<line class="'+(s.sustained?"long":"short")+'" x1="'+100*(s.start_ms-w.closed_ms)/range+
    '%" x2="'+100*(s.start_ms-w.closed_ms)/range+'%" y2="8"/>').join("");
  const rows=w.segments.map((s,j)=>{
   const p=arr(current().pulse?.rows).find(p=>p.window===w.window&&p.index===s.index);
   const hint=p&&p.overlaps.length?'<span class="pulseHint">二次谐波交叠 · '+(p.affected?"候选受筛查影响":"试算同判")+'</span>':p?.status==="short"?'<span class="pulseHint">短时偏差 · 核对基波窗尾</span>':"";
   const label=s.index===1?"首段":"第 "+s.index+" 段";
   const result=s.type||(s.phase?s.phase+" 相":"相别未定");
   const point=(t,name)=>Number.isFinite(t)?'<button class="text mono" data-interval-ms="'+t+'" aria-label="'+name+' '+ms(t)+'">'+ms(t)+'</button>':"—";
   const measured=v=>arr(v).length===3?v.map(x=>fmt(x,3)).join(" / "):"未取得";
   const flag=s.status==="candidate"&&!s.actionable?'<span class="badge warn"><i></i>候选待核</span>':badge(s.status);
   return '<div class="interval" data-window="'+i+'" data-interval="'+j+'">'+
    '<div class="intervalRow"><div><b>'+label+'</b><small>'+(s.sustained?"持续":"不足一周波")+'</small></div>'+
    '<div><small>越限首末点</small><div>'+point(s.start_ms,"起点")+' 至 '+point(s.end_ms,"末点")+'</div></div>'+
    '<div><small>跨度 · '+fmt(s.samples,0)+' 点</small><code>'+ms(s.duration_ms)+'</code></div>'+
    '<div><small>基波峰值</small><code>'+amp(s.peak_A)+'</code></div>'+
    '<div class="intervalVerdict"><strong>'+esc(result)+'</strong>'+flag+'</div>'+
    '<button class="toSignal" data-interval-ms="'+s.sample_ms+'" aria-label="第 '+w.window+' 窗'+label+'分析样点回放">看波形'+icon("arrow")+'</button></div>'+
    '<details><summary>核对证据 <span>'+esc(s.reason)+'</span>'+hint+'</summary>'+
    '<div class="intervalEvidence"><div><small>分析样点</small>'+point(s.sample_ms,"分析样点")+'</div>'+
    '<div><small>参照样点</small>'+point(s.pre_ms,"参照样点")+'</div>'+
    '<div><small>基波峰值时刻</small>'+point(s.peak_ms,"峰值")+'</div>'+
    '<div><small>残流增量 / 比值</small><code>'+amp(s.residual_delta_A)+' / '+fmt(s.residual_ratio,3)+'</code></div>'+
    '<div><small>相电流增量（A）· A / B / C</small><code>'+measured(s.delta_A)+'</code></div>'+
    '<div><small>电压比 · A / B / C</small><code>'+measured(s.voltage_ratio)+'</code></div></div>'+
    pulseTrace(p,s)+'</details></div>';
  }).join("");
  return '<section class="intervalWindow"><div class="intervalTitle"><b>合位窗 '+fmt(w.window,0)+'</b>'+
    '<code>'+ms(w.closed_ms)+' — '+ms(w.end_ms)+'</code><small>'+fmt(w.total,0)+' 段</small>'+
    (w.conflict?'<strong class="bad">相别或类型冲突</strong>':"")+'</div>'+
    (rows?'<svg class="intervalScale" aria-hidden="true">'+blocks+'</svg>':"")+
    (w.truncated?'<p class="note warn">详情仅列 '+w.segments.length+' 段。未列部分须核对原始文件。</p>':"")+
    rows+'<p class="intervalReason">'+esc(w.reason)+'</p></section>';
 }).join("");
 return '<section class="surface intervals"><div class="intervalTitle"><h3>逐段核对 · 相电流基波</h3>'+
  '<small>门槛 '+amp(q.ip_A)+'　 /　 一周波 '+ms(q.period_ms)+'</small>'+
  '<span class="intervalKey"><i class="short"></i>短段<i class="long"></i>持续段</span></div>'+
  windows+'<p class="muted">基波回落到门槛或以下即结束一段。连续越限不按相别拆分，后段不能代替首段或确认跳闸。</p></section>';
}
function intervalJump(b,point=+b.dataset.intervalMs,savedIndex=null){
 const row=b.closest(".interval"), i=+row.dataset.window, j=+row.dataset.interval;
 const w=current().segments.windows[i], s=w.segments[j], expanded=row.querySelector("details").open;
 const label="窗 "+w.window+" · 第 "+s.index+" 段";
 select(active,0);
 if(!chart)return;
 const header=document.createElement("div");
 header.className="intervalFocus";
 header.innerHTML='<button>返回逐段核对</button><b>'+esc(label)+'</b><span>'+ms(s.start_ms)+' 至 '+ms(s.end_ms)+'</span><small>游标就近定位</small>';
 header.querySelector("button").onclick=()=>{
  select(active,1);
  const target=$('.interval[data-window="'+i+'"][data-interval="'+j+'"]');
  target.querySelector("details").open=expanded;
  if(savedIndex!==null){
   const picker=target.querySelector(".pulseRange");picker.value=savedIndex;pulsePoint(picker,"slide");
   picker.focus({preventScroll:true});
  }else target.querySelector(".toSignal").focus({preventScroll:true});
  target.scrollIntoView({block:"center"});
 };
 $(".chartHead").after(header);
 chart.focusInterval(s,point);
 $(".plot").scrollIntoView({block:"nearest"});
 $("#seek").focus({preventScroll:true});
}
function faultWindows(f){
 const rows=arr(f.fault_windows);
 if(!rows.length)return f.fault_window_note?'<div class="note warn">合位分段待核 · '+esc(f.fault_window_note)+'</div>':"";
 const first=(name,events)=>{
  const refs=arr(events);
  return '<div><small>'+name+'</small>'+(refs.length?refs.map(e=>
   '<div>'+timeJump(e.ms)+' <span class="tripRef">'+esc(join([e.stage,e.phase&&e.phase+" 相"]))+'</span></div>'+
   '<small>'+esc(join([e.key,e.event_id?"日志 "+e.event_id:"日志关联待核"]))+'</small>'
  ).join(""):'<div class="muted">无可核记录</div>')+'</div>';
 };
 const segments=rows.map(row=>{
  const q=row.fault||{};
  return '<li tabindex="-1"><div class="contactHead"><strong>第 '+fmt(row.window,0)+' 窗</strong>'+badge(row.status)+
    '<span>'+ms(row.closed_ms)+' — '+ms(row.end_ms)+' · '+(row.end_is_open?"分闸":"录波结束")+'</span></div>'+
    '<div class="contactFacts"><div><small>波形候选</small><h4>'+esc(windowType(row))+'</h4>'+
      '<small>'+esc(q.phase?q.phase+" 相":"相别未定")+'</small></div>'+
    '<div><small>分析样点</small><div>'+timeJump(q.sample_ms)+'</div><small>基波越限 '+ms(q.first_pickup_ms)+'</small></div>'+
    first("首次启动",row.first_start)+first("首次动作",row.first_trip)+'</div>'+
    '<p>'+esc(row.reason||q.reason||"结合原始事件日志核对。")+'</p></li>';
 }).join("");
 return body("断路器合位分段",'<ol class="contactWindows">'+segments+'</ol>'+
  (f.fault_window_note?'<p class="muted">'+esc(f.fault_window_note)+'</p>':""),
  '<small>点击时刻查看波形</small>');
}
function breakerPanel(r){
 const rows=arr(r.feeder?.open_intervals), issues=arr(r.independent_checks);
 if(!rows.length&&!issues.length)return "";
 const legend={high:"超过启动值",below:"未超过启动值",short:"有效窗不足",no_setting:"缺相段定值"};
 const events=arr(relay(r).events), byId=new Map(events.map(e=>[e.id,e.ms]));
 const logs=new Map(arr(relay(r).chain).filter(x=>x.kind==="open"||x.kind==="close").map(x=>[x.kind+x.ms,x.event_id]));
 const contact=(t,k)=>{
  if(t==null)return '<span class="muted">至录波末</span>';
  const id=logs.get(k+t), when=byId.get(id);
  return timeJump(t)+'<small>'+(when==null?'未关联日志':esc(id)+' · '+ms(when))+'</small>';
 };
 const bars=rows.map(x=>{
  const hit=x.flag==="high", valid=Number.isFinite(x.sample_ms), lo=x.open_ms, span=x.end_ms-lo;
  const pct=v=>span>0?Math.min(100,Math.max(0,100*(v-lo)/span)):0;
  const start=pct(x.first_ms),last=pct(x.last_ms);
  const strip='<svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="6" fill="#e3eaee"/>'+
    (valid?'<rect x="'+start+'" width="'+(last-start)+'" height="6" fill="'+(hit?'#ffe0ae':'#a0dfce')+'"/><rect x="'+Math.min(99,pct(x.sample_ms))+'" width="1" height="6" fill="#143951"/>':'')+'</svg>';
  return '<div class="contactBand"><div>分位 '+contact(lo,"open")+'</div><div class="contactTrack">'+
    '<strong>'+(valid?esc(x.phase)+' 相 '+amp(x.peak_A)+' · '+timeJump(x.sample_ms):'—')+'</strong>'+strip+
    '<small>'+(valid?'有效窗 '+ms(x.first_ms)+' – '+ms(x.last_ms):'分位时长 '+ms(span))+'</small></div>'+
    '<div>'+(x.close_ms==null?"":"合位 ")+contact(x.close_ms,"close")+'</div><div class="limit"><b class="'+(hit?'bad':'')+'">'+esc(legend[x.flag])+'</b><small>'+esc(x.stage||"")+'　'+amp(x.ip_A)+'</small></div></div>';
 }).join("");
 return body("分位电流与接点核对",'<div class="contactProof">'+issues.map(x=>'<p>'+esc(x.detail)+' '+esc(x.action)+'</p>').join("")+bars+
  (rows.length?'<p class="muted">每段按自身时长显示。分闸后留出一周波，再用完整一周波计算基波。深色刻度标出峰值，点击时刻可回看录波。阈值取最低相过流启动值。</p>':'')+'</div>',
  source==="example"?'<button class="text" id="contrasts">查看 3 组模拟对照 →</button>':source==="contrasts"?'<button class="text" id="normalCase">返回原始演示</button>':"");
}
function residualReview(q){
 if(!q)return "";
 const w=q.window, t=w.ms, a=w.channel_A, b=w.sum_A;
 const n=t.length, first=t[0], last=t[n-1];
 const limit=Math.max(...a.map(Math.abs),...b.map(Math.abs));
 const X=v=>600*(v-first)/(last-first||1), Y=v=>80-73*v/(limit||1);
 const path=values=>values.map((v,i)=>(i?"L":"M")+X(t[i]).toFixed(3)+" "+Y(v).toFixed(3)).join("");
 const columns=[["瞬时峰值",q.peak_A,q.peak_ms],["基波有效值",q.h1_A,q.h1_ms],["二次谐波有效值",q.h2_A,q.h2_ms]];
 const x=X(q.peak_ms);
 return '<section class="surface" id="residualReview"><div class="resHead"><h3>残流与三相和</h3><span>通道 '+esc(q.channel)+'　折算系数 × '+esc(+q.scale.toPrecision(6))+'</span></div>'+
 '<div class="resBody"><div><div class="resLegend"><span>折算 3I0</span><span>IA + IB + IC</span><small>纵轴 ±'+amp(limit)+'</small></div>'+
 '<svg viewBox="0 0 600 160" preserveAspectRatio="none" role="img" aria-label="瞬时差值峰附近的两路电流，竖线指示峰值时刻">'+
 '<path class="grid" d="M0 40H600 M0 80H600 M0 120H600 M150 0V160 M300 0V160 M450 0V160"/>'+
 '<path class="sum" d="'+path(b)+'"/><path class="channel" d="'+path(a)+'"/><path class="peak" d="M'+x+' 0V160"/></svg>'+
 '<div class="resAxis"><span>'+ms(first)+'</span><span>'+ms(last)+'</span></div></div>'+
 '<div class="resMetrics"><b>全记录差值最大值</b>'+columns.map(([label,v,at])=>'<div><span>'+label+'</span><strong>'+amp(v)+'</strong>'+timeJump(at)+'</div>').join("")+
 '</div></div><p class="muted">竖线为瞬时差值峰。基波与二次谐波按整周波计算，点击时刻查看对应样点或窗末。'+esc(q.reason)+'</p></section>'+residualTrials(q);
}

function residualTrials(q){
 if(!q.trials?.length)return "";
 const last=Math.max(1,...q.trials.map(t=>t.chain.at(-1)?.ms||0));
 const lo=Math.min(0,...q.trials.map(t=>t.chain[0]?.ms||0));
 const names={"N":"N","-N":"−N","3N":"3N","-3N":"−3N","sum":"三相和"};
 function row(t){
   const first=(n,k)=>!q.configured?"未配置":n?timeJump(t["first_"+k+"_ms"])+'<small>'+esc(t["first_"+k].join("、"))+' · 共 '+n+' 次</small>':"无";
   const markers=t.chain.map(e=>{
     const at=5+210*(e.ms-lo)/(last-lo);
     return e.kind==="trip"?'<circle cx="'+at+'" cy="10" r="4"/>':'<path class="'+(e.kind==="start"?"start":"reset")+'" d="M'+at+' 3v14"/>';
   });
   const lane=q.configured?'<svg viewBox="0 0 220 20" aria-hidden="true"><path d="M5 10H215"/>'+markers.join("")+'</svg>':"";
   const fault=f=>esc([f.phase,f.type].filter(Boolean).join(" · ")||"—")+'<small>'+esc(statusLabels.get(f.status)??f.status)+'</small>';
   return '<div class="trialRow"><strong>'+names[t.mode]+'</strong>'+lane+
     '<div><small>首次启动</small>'+first(t.starts,"start")+'</div><div><small>首次跳闸</small>'+first(t.trips,"trip")+'</div>'+
     '<div><small>故障候选</small>'+fault(t.fault)+'</div></div>';
 }
 const focus=q.chain_changed||q.fault_changed;
 const chain=q.trials.map(t=>'<div><b>'+names[t.mode]+'</b> '+(t.chain.map(e=>timeJump(e.ms)+' '+esc(e.stage)+' '+kind(e.kind)).join("　")||(q.configured?"无接地事件":"未配置接地段"))+
   t.fault_windows.map(w=>'<div>合位窗 '+esc(w.window)+'　'+timeJump(w.sample_ms)+' '+esc([w.phase,w.type,statusLabels.get(w.status)].filter(Boolean).join(" · "))+'</div>').join("")+'</div>').join("");
 return '<section class="surface" id="residualTrials"><div class="resHead"><h3>残流口径复算</h3><span>'+(focus?badge("pending"):"未见分歧")+'</span></div>'+
   '<p>'+esc(q.summary)+'</p>'+(q.configured?'<div class="trialKey">接地段 · '+ms(lo)+' 至 '+ms(last)+'　<b>┃ 启动</b>　<i>● 跳闸</i>　│ 复归</div>':"")+
   q.trials.map(row).join("")+'<details><summary>逐段事件与合位窗</summary>'+chain+'</details><p class="muted">'+esc(q.polarity_note)+'</p></section>';
}
function harmonicWindows(h){
 const rows=arr(h.intervals);
 if(!Number.isFinite(rows[0]?.peak_ms))return "";
 const choices=rows.map((v,i)=>'<option value="'+i+'">'+esc(v.phase)+' 相　'+ms(v.start_ms)+' – '+ms(v.end_ms)+'</option>').join("");
 return '<section class="surface" id="h2Review"><div class="between"><h3>二次谐波复核</h3><label>越限段<select id="h2Range">'+choices+
 '</select></label></div><div id="h2Detail" aria-live="polite">'+harmonicDetail(h,rows[0])+'</div></section>';
}
function harmonicDetail(h,v){
 const pct=x=>Number.isFinite(x)?fmt(x*100,2)+"%":"—";
 const points=[{at_ms:v.peak_ms,ratio:v.ratio_peak,fundamental_A:v.fundamental_A,second_A:v.second_A,above:true},...arr(v.after)];
 const max=Math.max(h.ratio_cut*1.3,...points.map(p=>Number.isFinite(p.ratio)?p.ratio:0));
 const lanes=points.map((p,j)=>{
   const name=["峰值窗","+1 周波","+2 周波"][j];
   if(!Number.isFinite(p.at_ms))return '<div class="h2Lane absent"><div>'+name+'</div><span>'+ms(p.target_ms)+'</span><b>缺测</b><small>'+esc(p.reason)+'</small></div>';
   return '<div class="h2Lane"><div>'+name+'</div>'+timeJump(p.at_ms)+'<b>'+pct(p.ratio)+'</b><svg class="h2Track" aria-hidden="true" viewBox="0 0 100 16" preserveAspectRatio="none"><rect y="4" width="100" height="8"/><rect y="4" width="'+100*(p.ratio||0)/max+'" height="8"/><path d="M'+100*h.ratio_cut/max+' 0V16" vector-effect="non-scaling-stroke"/></svg><small>'+
    (p.above?"三项均过线":"未同时过线")+'　<span>基波 '+amp(p.fundamental_A)+'</span>　<span>二次 '+amp(p.second_A)+'</span></small></div>';
 }).join("");
 const pre=v.pre||{};
 const before=Number.isFinite(pre.peak_A)?'前窗采样峰值 '+amp(pre.peak_A)+(v.low_before?' ＜ ':' ≥ ')+amp(pre.threshold_A):esc(pre.reason);
 const close=Number.isFinite(v.close_ms)?'分→合接点 '+timeJump(v.close_ms)+'，至越限 '+ms(v.since_close_ms):'未核实同段分→合接点';
 return '<div class="h2Body"><div class="h2Fact"><strong>'+esc(v.phase)+' 相　'+pct(v.ratio_peak)+'</strong><div>峰值窗 '+timeJump(v.window_start_ms)+' – '+timeJump(v.peak_ms)+'</div><div>'+before+'</div><div>'+close+'</div></div><div class="h2Lanes">'+lanes+'</div></div>'+
 '<p class="muted">竖线为二次与基波比值门槛 '+pct(h.ratio_cut)+'。各窗按终点取值，另核对基波启动值和二次电流下限。点击时间回到波形。后窗仅显示该时点，不能单独证明持续越限。</p>';
}
document.addEventListener("change",e=>{
 if(e.target.id!=="h2Range")return;
 const h=current()?.feeder?.inrush, v=arr(h?.intervals)[+e.target.value];
 if(v)$("#h2Detail").innerHTML=harmonicDetail(h,v);
});

function proofPanel(r){
 const p=r.corroboration;
 if(!p)return "";
 const s=p.signal, e=p.per_phase;
 return body("独立复核 · "+(p.type?esc(p.type)+" 波形候选":"证据未闭合"),
  '<p>'+esc(p.reason)+'</p>'+
  data([["电流突变",ms(s.current?.step_ms)],["电压突变",ms(s.voltage?.step_ms)],["启动时差",ms(s.offset_ms)],["逐相首动",ms(e.first_trip_ms)]])+
  '<p>'+esc(s.reason)+" "+esc(e.reason)+'</p>'+
  (e.status==='verified'?'<p><button class="text" data-compare-timing>对照整段与逐相计时 ↗</button>　补查装置上报方式和独立同步录波后，再判断动作原因。</p>':'')+
  table(["日志","边沿","保护段","相别","逐相复算","日志时刻"],arr(e.rows).map(z=>[esc(z.event_id),kind(z.kind),esc(z.stage),esc(z.phase),timeJump(z.ms),ms(z.soe_ms)]),"未能逐条对应，暂不采信。"),
  badge(p.status));
}
function fault(r){
 const f=r.feeder||{}, z=f.fault||{}, h=f.inrush||{}, earth=f.earth||{}, ar=f.reclose||{}, p=phi(r);
 const box=(title,entry,extra="")=>body(title,'<p>'+esc(entry.reason||"该项暂无可用证据。")+'</p>'+extra,badge(entry.status));
 const phasors=arr(z.delta_A).map((v,k)=>[code("ABC"[k]),amp(v),fmt(z.voltage_ratio?.[k],3)]);
 const phases=arr(p.witness?.by_phase).map(x=>[esc(x.phase),fmt(x.quiet,4),fmt(x.change,4),fmt(x.artifact,4)]);
 return proofPanel(r)+(r.independent_checks?breakerPanel(r)+intervalPanel(r.segments)+faultWindows(f):intervalPanel(r.segments)+faultWindows(f)+breakerPanel(r))+'<div class="two">'+box((arr(f.fault_windows).length>1||r.segments?.total?"原首段研判 · ":"短路类型 · ")+esc(z.type||"待核"),z,
 data([["首越限时刻",ms(z.first_pickup_ms)],["判读时刻",ms(z.sample_ms)],["残流增量",amp(z.residual_delta_A)],["故障前参照",ms(z.pre_ms)]])+
 (z.support_count>0?'<p class="muted">'+(z.selection==="joint_median"?"跨时刻联合判读":"峰值判读")+" · "+fmt(z.support_count,0)+" 个参照点"+(Number.isFinite(z.line_voltage_ratio)?" · 线电压比 "+fmt(z.line_voltage_ratio,3):"")+'</p>':"")+
 table(["相别","电流增量","电压比"],phasors,"缺少可用的故障前后比较。")+
 (z.sequence_012_A?'<p class="muted">零、正、负序增量 '+arr(z.sequence_012_A).map(amp).join(" / ")+'</p>':""))+
 box("二次谐波线索",h, data([["二次谐波比阈值",fmt(h.ratio_cut,3)],["最短持续",ms(h.duration_ms)],["参数来源",h.ratio_cut?(h.configured?"配置文件":"含研究默认值"):"未配置"]])+
 table(["相","起点","终点","比值峰值"],arr(h.intervals).map(x=>[esc(x.phase),timeJump(x.start_ms),ms(x.end_ms),fmt(x.ratio_peak,3)]),"暂无满足判据的区间。"))+"</div>"+harmonicWindows(h)+residualReview(f.residual_check)+
 '<div class="two">'+box("接地过流 · "+esc(earth.source||"残流"),earth,
 table(["保护段","启动值","曲线","动作次数"],arr(earth.stages).map(x=>[esc(x.id),amp(x.ip_A),esc(x.curve),fmt(x.trips)]))+
 table(["时间","事件","段","电流"],arr(earth.chain).map(x=>[timeJump(x.ms),kind(x.kind),esc(x.stage),amp(x.current_A)]),"暂无接地过流事件。"))+
 box("重合闸配合",ar,table(["轮次","分闸","合闸","计划间隔","日志"],arr(ar.shots).map(x=>[esc(x.shot),timeJump(x.open_ms),ms(x.close_ms),ms(x.expected_ms),esc(x.event_id)]),"暂无可核对的重合闸。")+details("展开接点与配合判据",ar.shots))+"</div>"+
 body("单端扰动判相 · "+esc(join([p.phase,p.type])||"待核"),list(arr(p.reasons),"缺少适用的判相窗口。")+
 (phases.length?table(["相别","平稳分数","扰动分数","采样异常分数"],phases)+'<p class="muted">局部证据时刻 '+timeJump(p.support_ms)+'　分数仅供复核，扰动相不能单独证明短路类型。</p>':""),badge(p.status))+
 body("馈线复核建议",list(arr(f.advice)));
}
function orderCard(r){
 const rows=arr(r.first_order);
 if(!rows.some(x=>x.any_ms!=null))return "";
 return '<section class="surface ordering"><div class="between"><h3>首动次序试算</h3><select id="orderStage" aria-label="合位窗与保护段">'+
  rows.map((x,i)=>'<option value="'+i+'">合位窗 '+x.window+'　'+esc(x.stage)+' · '+(x.ground?'零序':'相段')+'</option>').join("")+
  '</select></div><div id="orderTrace"></div><div class="orderTools"><label>动作延时 <input type="number" step="any" min="0" max="3600000" required id="orderDelay" aria-label="试算动作延时毫秒"> ms</label><button class="text" id="orderReset">恢复</button>'+
  '<strong aria-live="polite" id="orderVerdict"></strong><button id="orderApply">带入重算'+icon("arrow")+'</button></div>'+
  '<div id="orderRanges" aria-label="选择延时区间试算"></div><p id="orderBasis"></p><p class="muted">固定录波、接点和其余定值。只比较已配置保护段的复算次序，不推断实际分闸原因。临时试算不改变本批导出。</p></section>';
}
function mountOrder(r){
 const rows=r.first_order, stage=$("#orderStage"), edit=$("#orderDelay"), apply=$("#orderApply");
 const entries=new Map(relay(r).chain.map(e=>[e.key,e]));
 const states=delayStates;
 const label=n=>fmt(n,6);
 const limits=x=>[x.before_ms,x.through_ms,x.any_ms];
 const order=delayBand;
 const row=()=>rows[+stage.value];
 function show(){
  const x=row(),d=edit.valueAsNumber,valid=edit.validity.valid&&Number.isFinite(d);
  const i=valid?order(x,d):-1;
  $("#orderVerdict").textContent=valid?x.stage+"　"+states[i]:"请填写有效延时";
  apply.disabled=!valid||!r.record?.station||d===x.delay_ms;
  all("#orderRanges button").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.idx===i)));
  const proof=valid&&x.witness[Math.min(i,2)];
  const where=["其余段首动前","截至其余段首动","整个合位窗"][Math.min(i,2)];
  $("#orderBasis").innerHTML=!valid?"":!proof?"本窗未形成满足启动条件的连续计时。":
    (i===3?"本窗最长连续计时不足。":"")+(x.rival_ms==null?"整个合位窗":where)+"，"+
    esc(proof.timer==="max"?"三相共用":x.ground?"零序":proof.timer+" 相")+"计时最长为 "+code(label(limits(x)[Math.min(i,2)])+" ms")+
    "，从 "+timeJump(proof.from_ms)+" 至 "+timeJump(proof.to_ms)+"。";
 }
 function load(){
  const x=row(), same=x.rivals.map(k=>entries.get(k)), actual=entries.get(x.trip);
  const tag=(title,es)=>'<div><small>'+title+'</small><div><b>'+esc(es.map(e=>e.stage).join("、")||"无动作")+'</b> '+timeJump(es[0]?.ms)+'</div>'+
      '<span>'+esc(es.map(e=>e.key+(e.event_id&&r.status==="consistent"?" / "+e.event_id:"")).join("、")||"—")+'</span></div>';
  const pickup=relay(r).chain.filter(e=>e.kind==="start"&&e.stage===x.stage&&e.ms>=x.closed_ms&&(x.open_ms==null||e.ms<x.open_ms));
  $("#orderTrace").innerHTML=tag("所选段首次启动",pickup.slice(0,1))+tag("按现定值动作 · "+label(x.delay_ms)+" ms",actual?[actual]:[])+tag("其余段最早动作",same);
  if(!pickup.length)$("#orderTrace b").textContent="无启动";
  let last=null;
  $("#orderRanges").innerHTML=[...limits(x),null].map((v,i)=>{
   if(i!==3&&(v==null||v===last))return "";
   const text=last==null?v==null?"任意非负延时":"0 至 "+label(v)+" ms":v==null?"超过 "+label(last)+" ms":"("+label(last)+", "+label(v)+"] ms";
   const demo=v==null?last==null?x.delay_ms:last+1:v;
   last=v;
   return '<button data-idx="'+i+'" data-delay="'+demo+'" aria-pressed="false" '+(demo>3600000?'disabled':'')+'><b>'+states[i]+'</b><span>'+esc(text)+'</span></button>';
  }).join("");
  edit.value=x.delay_ms;
  show();
 }
 $("#orderRanges").onclick=e=>{
  const b=e.target.closest("button[data-delay]");if(!b)return;
  edit.value=b.dataset.delay;show();
 };
 stage.onchange=load;edit.oninput=show;
 $("#orderReset").onclick=()=>{edit.value=row().delay_ms;show()};
 apply.onclick=()=>{
  if(apply.disabled)return;
  const x=row(),cfg=originalUnits(r);
  const s=cfg[x.ground?"earth_stages":"stages"].find(a=>a.id===x.stage);
  s.delay_ms=edit.valueAsNumber;
  showEdit();
  $("#override").value=JSON.stringify({bay:r.record.station,settings:cfg,phys_settings:r.phys?.window?.settings},null,2);
  editStages();
 };
 stage.value=String(Math.max(0,rows.findIndex(x=>x.state==="first"||x.state==="tie")));
 load();
}
function dictionaryCheck(r){
 const notes=arr(r.p3_contrasts);
 if(!notes.length)return "";
 const rows=notes.map(({word,examples})=>{
  const selected=[...new Set(r.device_events.filter(e=>e.code_word===word).map(e=>join([e.stage,e.p3_edge])))];
  const docs=Object.entries(examples).map(([source,[event,stage]])=>'<span>'+esc(source)+'<b>'+esc(join([stage,event]))+'</b></span>').join("");
  return '<div class="mappingNote"><span>码字 '+esc(word)+' · 本案采用<b>'+esc(selected.join(" / "))+'</b></span>'+docs+'</div>';
 }).join("");
 return rows+'<p class="muted">同一码字在不同资料中含义不同。请核对设备与固件。资料示例仅供比对，不参与本案计算。</p>';
}
function originalUnits(r){
 const cfg=structuredClone(editable(r));
 for(const s of arr(cfg?.stages)){
  const u=arr(r.active_units).find(item=>item.id===s.id);
  if(!u)continue;
  delete s.ip_A;
  for(const key of ["ip_value","ip_unit","application","ip_base","base_primary_A","ct_primary_A","ct_secondary_A"])s[key]=u[key];
 }
 return cfg;
}
function conversionCard(r){
 const units=arr(r.active_units),u=units[0];
 if(!u)return source==="example"&&r.id==="01_reclose"?body("P3 启动电流",'<p>打开同一回路的副本，核对标幺值、一次安培和二次安培的换算结果。</p>','<button id="unitExample" class="text">回放单位换算 →</button>'):"";
 const motor=u.application==="motor";
 const steps=units.map(x=>'<div class="unitFlow"><b>'+esc(x.id)+'</b><span>表内输入<strong>'+esc(x.ip_value)+(x.ip_unit==="pu"?" pu":" A 一次")+'</strong></span>'+
  '<span>一次电流<strong>'+esc(x.primary_A)+' A</strong></span><span>二次电流<strong>'+esc(x.ip_A)+' A</strong></span></div>').join("");
 return body("启动电流换算",'<div id="unitProof"><div class="unitBase"><span>'+(motor?"电机":"馈线")+' · '+esc(u.ip_base)+' 基准 <b>'+esc(u.base_primary_A)+' A</b></span><span>相 CT 额定 <b>'+esc(u.ct_primary_A)+' / '+esc(u.ct_secondary_A)+' A</b></span><span>1 pu 折算 <b>'+fmt(u.base_primary_A*u.ct_secondary_A/u.ct_primary_A,8)+' A 二次</b></span></div>'+steps+
 '<p class="muted">标幺值先乘'+(motor?"电机额定电流 Imot":"馈线额定电流 In")+'，再按 CT 变比折算。一次安培直接按变比折算。仅复核已导入的相过流段。</p>'+
 details("换算记录与资料编号",units)+'</div>','<button id="editUnits" class="text">按原单位重算</button>');
}
function rejectedSources(r){
 const pending=arr(r.p3).filter(s=>s.status==="pending");
 if(!pending.length)return "";
 const words=new Set(pending.map(s=>s.rejected_entry?.code_word).filter(x=>x!=null));
 const files=pending.map(s=>{
  const e=s.rejected_entry, rows=arr(s.raw_preview);
  const problem=e?'<div class="traceFields"><b>码字 '+esc(e.code_word)+'</b>'+Object.entries(e.fields||{}).map(([k,v])=>code(k+' = '+v)).join("")+'</div>':"";
  const raw=rows.map(x=>'<li'+(words.has(x.code_word)?' class="traceHit"':'')+'><b>'+esc(x.id)+' · '+(Number.isFinite(x.ms)?ms(x.ms):"原点待核")+'</b>'+code(x.event_text)+'</li>').join("");
  return '<article><div class="between">'+code(s.source)+(raw?'<small>显示 '+rows.length+' / '+esc(s.raw_count)+' 行</small>':"")+'</div><p>'+esc(arr(s.warnings).join(" · "))+'</p>'+problem+
   (raw?'<ul>'+raw+'</ul>':"")+'</article>';
 }).join("");
 return body("未采信的 P3 输入",'<div class="traceReview"><p>以下记录仅供追溯，未参与动作核对。请核实原始文件与本机事件字典后重新导入。</p>'+files+'</div>'+details("查看原始字段与文件校验值",r.p3),badge("pending"));
}
function evidence(r){
 const a=relay(r), h=a.hall, raw=arr(a.events), entries=arr(a.chain);
 const codes=arr(r.device_events);
 const tester=arr(r.p3).find(s=>s.format==="P3-Simple-Tester-transcribed"&&s.status==="parsed");
 const origin=tester?'<p class="muted testerOrigin">'+(tester.profile==="P3APS18025EN_F17"?
  "图 17 转录 · 4417 表示虚拟输入 1 置位。仅作信息记录，不计入保护动作。":
  "Simple Tester 事件转录 · 按本案现场字典解释。")+'</p>':"";
 const meter=codes.length?body("P3 事件原码",dictionaryCheck(r)+origin+table(["事件","相对时刻","码字","通道 / 子码","边沿","段名","原文及故障值"],codes.slice(0,200).map(e=>[
  code(e.id),ms(e.ms),code(e.code_word),code(e.channel+" / "+e.event_no),esc(e.p3_edge),esc(e.stage||"—"),esc(join([e.event_text,e.fault_value])||"—")]))+
  '<p class="muted">共 '+codes.length+' 条，最多显示前 200 条。日志时刻沿用原时间轴。不同设备字典不能混用。</p>'+details("码表及导入依据",r.p3)):"";
 return rejectedSources(r)+conversionCard(r)+orderCard(r)+meter+body("动作与定值核对",'<p>'+esc(a.reason||r.reason)+'</p>'+data([["计算口径",methodNames.get(a.method)||"未声明"],["可行共同时差",arr(a.offsets).map(v=>ms(v[0])+" 至 "+ms(v[1])).join("、")||"未确定"]])+
 (h?'<div class="note bad">日志争用 · '+esc(str(h.refs))+' 仅能使用 '+esc(str(h.logs))+'，缺 '+fmt(h.deficit)+' 条独立日志。</div>':"")+
 table(["参照","时间","事件","段名","相别","电流","日志候选"],entries.map((x,i)=>['<span data-chain-index="'+i+'" tabindex="-1">'+code(x.key)+'</span>',timeJump(x.ms),kind(x.kind),esc(x.stage||"—"),esc(x.phase||"—"),amp(x.current_A),code(str(x.candidates)||x.event_id||"未匹配")]),"未形成可验证的动作链。")+
 details("全局可行配对示例",a.alternatives),badge(a.status))+
 '<div class="two">'+body("定值清单",table(["保护段","启动值","曲线","延时 / TMS"],arr(a.stageSettings??r.settings?.stages).map(s=>[esc(s.id),amp(s.ip_A),esc(s.curve),s.curve==="DT"?ms(s.delay_ms):fmt(s.tms,4)])),'<button data-edit class="text">改定值并重算</button>')+
 body("原始事件日志",table(["事件号","时间","事件","段名","相别"],raw.map((e,i)=>['<span data-soe-index="'+i+'" tabindex="-1">'+code(e.id)+'</span>',ms(e.ms),kind(e.kind),esc(e.stage||"—"),esc(e.phase||"—")]),"未收到可用日志。"))+"</div>"+
 body("相段测量口径对照",table(["计算方式","首次启动","首次动作","首动保护段","动作数","峰值","证据"],arr(a.meters).map(m=>[method(m.method),ms(m.first_ms),ms(m.first_trip_ms),esc(str(m.trip_stages)||"—"),fmt(m.trip_n),amp(m.peak_A),badge(m.status)]))+
 '<p class="muted">同一份录波在不同测量口径下可能得到不同动作时刻。以装置声明口径复核。</p>'+
 details("断路器状态",a.breaker,"breakerRows")+details("P3 数据来源与映射",r.p3)+(r.override?details("本次定值替换依据",r.override):"")+details("本次使用的定值",r.settings)+details("保护复算记录",a));
}
function switchCard(r){
 const groups=arr(r.switches),check=r.contact_check;
 const checkInfo=check?'<div class="note '+(check.status==="matched"?"":"bad")+'">'+
    esc("分位 D"+check.mapping.open+" · 合位 D"+check.mapping.closed+" · 有效电平 "+check.mapping.active+"　"+check.reason)+
    (Number.isFinite(check.first_ms)?"　首处 "+timeJump(check.first_ms):"")+'</div>':"";
 if(!groups.length)return check?body("接点对照",checkInfo):"";
 const selected=groups.findIndex(g=>g.pair?.transitions>0||g.tracks.some(x=>x.changes));
 return '<section class="surface switches"><div class="between"><h3>开关量 · 位置与命令</h3><select id="switchAsset" aria-label="开关对象">'+
   groups.map((g,j)=>'<option value="'+j+'"'+(j===selected?" selected":"")+'>'+esc(g.label)+' · '+g.tracks.length+' 路</option>').join("")+
   '</select></div>'+checkInfo+'<div id="switchTrace"></div>'+
   '<p class="muted">按录波原序号列出，高电平画在上方。位置码按分位、合位排序，10 和 01 只表示原始位值。命令与位置分开，不自动填入接点表。</p>'+
   (source==="osc"?'<p class="muted">公开实录 · OscGrid v6　默认选 Bus-1 电流，开关按原对象另列。未附现场定值与完整 SOE。</p>':"")+'</section>';
}
function mountSwitch(r){
 const sel=$("#switchAsset"),out=$("#switchTrace");
 const names={open:"分位",close:"合位",cmd_open:"分闸命令",cmd_close:"合闸命令"};
 function draw(){
  const g=r.switches[+sel.value],pair=g.pair,tracks=g.tracks,end=g.end_ms;
  const box=[end,0];
  for(const tr of tracks)for(const e of tr.edges){box[0]=Math.min(box[0],e.ms);box[1]=Math.max(box[1],e.ms)}
  if(box[0]>box[1])box.reverse();
  const pad=Math.max(8,(box[1]-box[0])*.22);
  const lo=Math.max(0,box[0]-pad),hi=Math.min(end,box[1]+pad);
  const x=ms=>Math.max(0,Math.min(1000,1000*(ms-lo)/(hi-lo||1)));
  function line(tr){
   let v=tr.initial,from=lo,path="";
   for(const edge of tr.changes>tr.edges.length?tr.edges:[...tr.edges,{ms:hi,value:-1}]){
    if(edge.ms>=lo&&v>=0){
     const y=v?6:25;
     path+="M"+x(from)+" "+y+" H"+x(edge.ms);
     if(edge.value>=0&&edge.ms<=hi)path+=" V"+(edge.value?6:25);
    }
    v=edge.value;from=edge.ms;
   }
   const desc=names[tr.kind]+" D"+tr.index;
   const btn=tr.edges[0]?(r.wave?timeJump(tr.edges[0].ms):ms(tr.edges[0].ms))+(tr.changes>1?" · "+tr.changes+" 次":""):"无变位";
   return '<div class="switchRow '+(tr.kind.startsWith("cmd_")?"command":"")+'"><span>'+code("D"+tr.index)+esc(names[tr.kind])+'</span>'+
     '<svg aria-label="'+esc(desc+"，"+tr.changes+" 次变位")+'" viewBox="0 0 1000 31" preserveAspectRatio="none" role="img">'+
      '<path d="M0 6H1000 M0 25H1000" stroke="#304a5e" stroke-width="1" vector-effect="non-scaling-stroke"/>'+
      '<path d="'+path+'" vector-effect="non-scaling-stroke" stroke-width="2"/></svg><span>'+btn+'</span></div>';
  }
  const cropped=tracks.some(x=>x.changes>x.edges.length);
  const counts=pair?["01","10","00","11","missing"].map(k=>pair.counts[k]?code(k==="missing"?"缺测":k)+" "+fmt(pair.counts[k],0)+" 点":"").filter(Boolean).join("　"):"";
  const pairs=pair?.windows?.length?table(["位置码变化","前一互补点","后一互补点","中间不明点"],pair.windows.map(e=>[
   code(e.state==="open"?"01 → 10":"10 → 01"),r.wave?timeJump(e.left_ms):ms(e.left_ms),r.wave?timeJump(e.right_ms):ms(e.right_ms),fmt(e.gap_samples,0)])):"";
  out.innerHTML='<div class="switchPlot"><div class="switchRow"><span>通道与信号</span><div class="between"><span>'+ms(lo)+'</span><span>'+ms(hi)+'</span></div><span>首变位 · 次数</span></div>'+
   tracks.map(line).join("")+'</div><div class="switchCounts"><b>'+esc(g.note)+'</b><span>'+counts+'</span></div>'+pairs+
   (cropped||pair?.transitions>64?'<p class="note warn">仅列每路前 64 次变化和前 64 组区间，计数来自整份录波。</p>':"");
 }
 sel.onchange=draw;draw();
}
function quality(r){
 const a=relay(r),q=a.quality||{},m=r.record||{};
 const value=v=>Number.isFinite(v)?'<meter min="0" max="1" value="'+v+'"></meter>'+code(fmt(v,4)):"—";
 return switchCard(r)+body("逐相采样筛查",'<p>'+esc(q.detail||a.reason||r.reason||"资料不足，尚未完成模型筛查。")+"</p>"+
 (q.channels?table(["相别","网络分数","树模型分数","同相复核"],arr(q.channels).map(x=>[code(x.phase),value(x.score),value(x.tree),esc(x.agree?"共同触发":arr(q.dispute).includes(x.phase)?"两模型分歧":"未共同触发")]))+
 '<p class="muted">网络阈值 '+fmt(q.cutoff,5)+'，树模型阈值 '+fmt(q.treeCutoff,5)+'。同一相同时超限才因模型暂停分析。单方告警保留日志判断，整案待核。分数未作概率校准。</p>':"")+details("展开采样指标",a.quality),badge(!q.flag?"pending":q.flag!=="ok"?"pending":q.dispute?.length?"分歧":"未触发"))+
 '<div class="two">'+body("时间轴与采样段",table(["段","采样频率","截止样点"],arr(m.rates).map(([rate,end],i)=>[i+1,rate?fmt(rate,5)+" Hz":"按时标",fmt(end)]))+
 list(arr(m.warnings),"无额外解析提示。"),m.issues?.length?badge("pending"):"")+
 body("通道映射",table(["原序号","通道","本次电流"],arr(m.channels).map((ch,i)=>[code(i+1),esc(typeof ch==="string"?ch:ch?.name),esc("ABC"[arr(m.selected).indexOf(i+1)]||"—")]))+details("开关量通道",m.digital_channels))+"</div>"+
 body("原始文件指纹",data(Object.entries(r.hashes||{}))+details("注入条件",r.intervention)+details("录波解析摘要",m));
}
function hasRaw(w){
 return [w.raw_x_A,w.raw_y_A].every(a=>Array.isArray(a)&&a.length===w.n&&a.every(row=>arr(row).length===3&&row.every(Number.isFinite)));
}
function pairWave(pair){
 const [a,b]=pair.current_A||[];
 if(a?.length!==384||b?.length!==384)return "";
 const cx=i=>i*900/383,range=Math.max(1e-8,...a.map(Math.abs),...b.map(Math.abs));
 const path=q=>q.map((v,i)=>cx(i).toFixed(2)+","+(62-55*v/range).toFixed(2)).join(" ");
 const x=Number.isInteger(pair.index)?cx(pair.index):null;
 return '<div class="altRecord"><div><span>'+esc(pair.side+" "+pair.phase)+' 相 · 折算电流</span><span class="altZero">零初态</span><span class="altShift">改变初态</span></div>'+
 '<svg viewBox="0 0 900 124" preserveAspectRatio="none" role="img" aria-label="同一二次电流重建出的两条一次折算波形">'+
 '<path d="M0 62H900 M150 0V124 M300 0V124 M450 0V124 M600 0V124 M750 0V124" stroke="#375461" fill="none"/>'+
 '<polyline vector-effect="non-scaling-stroke" fill="none" stroke="#69e2bc" stroke-width="2" points="'+path(a)+'"/>'+
 '<polyline vector-effect="non-scaling-stroke" fill="none" stroke="#ffbc71" stroke-width="1.7" stroke-dasharray="6 3" points="'+path(b)+'"/>'+
 (x===null?"":'<path d="M'+x+' 0V124" stroke="white" stroke-dasharray="3 3"/>')+
 '</svg><div><span>0 ms</span><span>量程 ±'+amp(range)+'</span><span>'+ms(383000/pair.fs)+'</span></div></div>';
}
// Preview is scoped to a single render. It never writes through to the case or its settings.
let previewObserver;
function limitsReady(p){
 const l=p?.limits,ok=x=>Number.isFinite(x)&&x>=0;
 return l?.version===1&&arr(l.oc_A).length===2&&l.oc_A.every(s=>arr(s).length===257&&s.every(ok))&&
  arr(l.diff_A).length===2&&l.diff_A.every(ok)&&Number.isInteger(p.hold)&&p.hold>=1&&p.hold<=257&&
  ok(p.pickup_A)&&p.pickup_A>0&&ok(p.limit_A)&&p.limit_A>0&&ok(p.slope);
}
function readableTrial(v,pair){
 if(v===0)return "0";
 const others=pair.filter(x=>x!==v);
 for(let n=6;n<=15;n++){
  const value=v.toFixed(n);
  if(+value>0&&others.every(x=>x.toFixed(n)!==value))return value;
 }
 return String(v);
}
function splitRange(a,b,diff=false,exact=false){
 const lo=Math.min(a,b),hi=Math.max(a,b);
 if(hi===lo)return "正定值下无分歧区间";
 const num=v=>exact?String(v):readableTrial(v,[a,b]);
 return (diff||lo===0?"(":"[")+num(lo)+", "+num(hi)+(diff?"]":")")+" A";
}
function trialState(on){
 return '<strong class="'+(on?"didTrip":"held")+'">'+(on?"触发":"未触发")+'</strong>';
}
function limitTrial(pair,name){
 if(!limitsReady(pair))return '<p class="muted">缺少完整的两组边界数据，无法试算定值。请核对原始复算结果。</p>';
 const d=pair.limits.diff_A;
 return '<section class="surface trial" aria-labelledby="trialTitle">'+
  '<div class="between"><div><h3 id="trialTitle" tabindex="-1">定值试算</h3><code>'+esc(current().id)+'</code></div>'+
  '<button type="button" id="trialReset">恢复原值</button></div>'+
  '<p class="muted">仅比较两种剩磁假设。试算不改变原复算结果、Z3 证书或导出文件。</p>'+
  '<div class="trialGrid"><div class="trialGraph">'+
   '<div class="between"><h4>本端过流边界 · 二次 A</h4><div class="checkScope" role="group" aria-label="边界图范围">'+
   '<button type="button" data-scale="all" aria-pressed="true">全窗</button><button type="button" data-scale="near" aria-pressed="false">局部放大</button></div></div>'+
   '<div class="trialKey"><span>零初态</span><span>改变初态</span><span>启动电流</span></div>'+
   '<svg id="trialChart" role="img" aria-label="两种初态下，定时过流边界随连续帧数的变化"></svg>'+
   '<div id="trialScale"></div>'+
   '<p class="muted">横轴为连续帧数。每帧取一个完整周波的有效值，逐点滑动。阴影表示两种判据不同的电流范围。</p></div>'+
   '<div class="trialControls">'+
    '<div class="trialField"><label for="trialA">启动电流 · 二次 A</label><input id="trialA" type="number" step="any" min="0" inputmode="decimal" aria-describedby="trialError">'+
     '<input id="slideA" type="range" step="any" aria-label="拖动启动电流，二次安培"></div>'+
    '<div class="trialField"><label for="trialN">连续帧数 · 1–257</label><input id="trialN" type="number" min="1" max="257" step="1" inputmode="numeric" aria-describedby="trialError">'+
     '<input id="slideN" type="range" min="1" max="257" step="1" aria-label="拖动连续帧数"></div>'+
    '<div id="trialError" role="alert" hidden></div>'+
    '<div class="trialBase">原设定 '+code(pair.pickup_A+" A · "+pair.hold+" 帧")+'</div>'+
    '<div id="trialResult" aria-live="polite" aria-atomic="true"></div>'+
    '<button type="button" id="trialMid">试算区间中点</button></div></div>'+
  '<div class="diffRule"><div><h4>差动 · 原判据</h4><p>斜率 '+pair.slope+'，门槛 '+pair.limit_A+' A。正门槛小于或等于边界时触发。</p></div>'+
   '<div>'+d.map((v,i)=>'<div><span>'+(i?"改变初态":"零初态")+'</span>'+code(readableTrial(v,d)+" A")+trialState(pair.limit_A<=v)+'</div>').join("")+'</div>'+
   '<div><h4>差动分歧区间</h4>'+code(splitRange(...d,true))+
    (mapReady(pair)?'<div><button id="toDiff" type="button">试算差动边界 '+icon("arrow")+'</button></div>':"")+'</div></div>'+
  '<details class="trialNumbers"><summary>精确值 · 展开复制</summary><div></div></details>'+
  '<p class="muted">边界显示为近似值，按未舍入值比较。零初态取初始磁密 0，改变初态取 '+esc(name)+'。此处试算本端定时过流。差动原值保留供下方对照。</p></section>';
}
function drawTrial(lines,hold,pickup,near){
 const graph=$("#trialChart"),width=Math.max(210,Math.floor(graph.clientWidth)),height=210;
 const first=near?Math.max(1,Math.min(251,hold-3)):1,last=near?first+6:257;
 const part=lines.map(x=>x.slice(first-1,last)),n=last-first+1;
 const bottom=Math.min(...part.flat()),top=Math.max(...part.flat());
 const pad=Math.max((top-bottom)*.14,Math.abs(top)*1e-8,1e-9);
 const lo=Math.max(0,bottom-pad),hi=top+pad;
 const digits=Math.min(8,Math.max(2,Math.ceil(-Math.log10(hi-lo))+2));
 const left=Math.max(43,12+7*hi.toFixed(digits).length),right=width-9;
 const x=i=>left+(right-left)*(i-first+.5)/n,y=v=>height-27-(height-51)*(v-lo)/(hi-lo);
 const inside=pickup>=lo&&pickup<=hi;
 graph.setAttribute("viewBox","0 0 "+width+" "+height);
 const labels=Array.from({length:5},(_,i)=>{
  const v=lo+(hi-lo)*i/4,cy=y(v);
  if(inside&&Math.abs(cy-y(pickup))<15)return "";
  return '<path d="M'+left+' '+cy+'H'+right+'" stroke="#d9e5eb"/>'+
   '<text x="'+(left-7)+'" y="'+(cy+4)+'" text-anchor="end">'+v.toFixed(digits)+'</text>';
 }).join("")+(near?[0,2,4,6]:[0,64,128,192,256]).map((k,i)=>
  '<text x="'+x(k+first)+'" y="'+(height-6)+'" text-anchor="'+(i===0?"start":i===4?"end":"middle")+'">'+(k+first)+'</text>').join("");
 // A hold is an integer. The horizontal steps span one frame each.
 const paths=part.map(row=>row.flatMap((v,i)=>[x(first+i-.5)+","+y(v),x(first+i+.5)+","+y(v)]));
 const cursor=x(hold),color=["#006e60","#b65409"];
 graph.innerHTML=labels+'<polygon fill="#00ac961e" points="'+paths[0].concat([...paths[1]].reverse()).join(" ")+'"/>'+
  '<path d="M'+cursor+' 20V'+(height-25)+'" stroke="#687f93" stroke-dasharray="3 3"/>'+
  '<text x="'+Math.max(left+23,Math.min(cursor,right-24))+'" y="13" text-anchor="middle">'+hold+' 帧</text>'+
  paths.map((path,i)=>'<polyline fill="none" stroke="'+color[i]+'" stroke-width="2" '+(i?'stroke-dasharray="6 3"':'')+' points="'+path.join(" ")+'"/>').join("")+
  (inside?'<path d="M'+left+' '+y(pickup)+'H'+right+'" stroke="#6d4d9d" stroke-width="1.8" stroke-dasharray="2 3"/>'+
   '<text fill="#6d4d9d" font-weight="bold" x="'+(left-7)+'" y="'+(y(pickup)+4)+'" text-anchor="end">'+pickup.toFixed(digits)+'</text>':"")+
  '<circle cx="'+cursor+'" cy="'+y(lines[0][hold-1])+'" r="4.5" fill="white" stroke="'+color[0]+'" stroke-width="2"/>'+
  '<rect x="'+(cursor-3)+'" y="'+(y(lines[1][hold-1])-3)+'" width="6" height="6" fill="'+color[1]+'"/>';
 const caption=(near?"局部":"全窗")+" · "+first+"–"+last+" 帧"+(inside?"":" · 启动电流"+(pickup>hi?"高于":"低于")+"图示范围");
 $("#trialScale").textContent=caption;
 graph.setAttribute("aria-label",caption+"。选中 "+hold+" 帧，启动电流 "+pickup+" A。两条边界数值见试算结果。");
 return {lo,hi,inside};
}
function mapReady(p){
 const m=p.diff_map;
 if(!m||!Number.isFinite(m.k2)||m.k2<=0||m.k2>2||arr(m.paths).length!==2||
    !(p.slope>=0&&p.slope<=m.k2))return false;
 return m.paths.every((rows,i)=>arr(rows).length>0&&rows.length<=772&&rows.every((r,j)=>{
  if(arr(r).length!==5||!r.every(Number.isFinite))return false;
  const [k,a,b,c,t]=r;
  return k>=0&&a>=0&&b>=0&&(!j||(k>rows[j-1][0]&&a<rows[j-1][1]))&&
   (a>0?Number.isInteger(c)&&c>=0&&c<3&&Number.isInteger(t)&&t>=127&&t<=383&&a>=k*b:
    b===0&&c===-1&&t===-1);
 })&&rows.at(-1)[0]===m.k2&&rows.find(r=>r[0]>=p.slope)[1]===p.limits.diff_A[i]);
}
function diffPanel(p){
 if(!limitsReady(p)||!mapReady(p))return "";
 return '<section class="surface diffPanel" aria-labelledby="diffTitle">'+
  '<div class="between"><div><h3 id="diffTitle" tabindex="-1">差动判据试算</h3><code>'+esc(current().id)+'</code></div><button id="diffReset">恢复差动原值</button></div>'+
  '<p class="muted">仅改变这两种剩磁假设下的斜率和启动电流。查看判断何时改变，不改原始定值、证书或导出结果。</p>'+
  '<div class="trialGrid"><div class="trialGraph"><div class="between"><h4>差动边界 · 二次 A</h4><button id="diffZoom" aria-pressed="false">纵轴放大</button></div>'+
  '<div class="trialKey"><span>零初态</span><span>改变初态</span><span>启动电流</span></div>'+
  '<svg id="diffChart" role="img" aria-label="差动启动电流与斜率对应的阶梯边界"></svg>'+
  '<div id="diffScale"></div><p class="muted">横轴为制动斜率。点选图内位置可同时试算两个参数。浅色带内两种假设判断不同。边界接近时请核对精确值。</p></div>'+
  '<div class="trialControls"><div class="trialField"><label for="diffK">制动斜率</label><input type="number" step="any" id="diffK" min="0" max="'+p.diff_map.k2+'" inputmode="decimal" aria-describedby="diffError">'+
   '<input type="range" step="any" id="diffSlide" min="0" max="'+p.diff_map.k2+'" aria-label="拖动制动斜率"></div>'+
   '<div class="trialField"><label for="diffP">启动电流 · 二次 A</label><input type="number" id="diffP" min="0" step="any" inputmode="decimal" aria-describedby="diffError"></div>'+
   '<div id="diffError" role="alert" hidden></div><div id="diffValues" role="status" aria-live="polite"></div>'+
   '<button id="diffMid">试算分歧中点</button></div></div>'+
  '<div id="diffFrames"></div><details id="diffDetail"><summary>精确边界与计算规则</summary><div></div></details></section>';
}
function mountDiff(p,w){
 const {k2,paths}=p.diff_map,svg=$("#diffChart"),slider=$("#diffSlide"),k=$("#diffK"),a=$("#diffP"),
       error=$("#diffError"),mid=$("#diffMid"),info=$("#diffValues"),frames=$("#diffFrames"),fine=$("#diffDetail");
 const names=["零初态","改变初态"],full=Math.max(...paths.map(q=>q[0][1]),p.limit_A)*1.1;
 const zoom=$("#diffZoom");
 let magnified=false;
 zoom.onclick=()=>{magnified=!magnified;paint()};
 function paint(){
  const s=k.valueAsNumber,t=a.valueAsNumber,good=s>=0&&s<=k2;
  k.setAttribute("aria-invalid",!good);a.setAttribute("aria-invalid",!(t>0));
  error.hidden=good&&t>0;
  error.textContent=!good?"斜率范围为 0 至 "+k2:"请输入大于零的启动电流";
  for(const el of [info,frames,mid,svg,fine,$("#diffScale")])el.hidden=!error.hidden;
  zoom.disabled=!error.hidden;
  if(!error.hidden){svg.replaceChildren();info.replaceChildren();frames.replaceChildren();return}
  slider.value=s;
  const pair=paths.map(path=>path.find(r=>s<=r[0])),edges=pair.map(r=>r[1]),lo=Math.min(...edges),hi=Math.max(...edges);
  const changed=t>lo&&t<=hi;
  info.innerHTML=pair.map(([stop,op],i)=>'<div class="limitRow"><span>'+names[i]+'</span><code>'+readableTrial(op,edges)+' A</code>'+trialState(t<=op)+'</div>').join("")+
   '<p class="'+(changed?"different":"")+'">'+(changed?"两种假设有分歧":t<=lo?"两种假设均触发":"两种假设均未触发")+'</p><span>当前斜率下的分歧区间</span><code>'+esc(splitRange(lo,hi,true))+'</code>';
  mid.disabled=lo===hi;
  const delta=hi-lo;
  zoom.disabled=delta===0||delta>full*.4;
  if(zoom.disabled)magnified=false;
  zoom.textContent=magnified?"恢复纵轴":"纵轴放大";
  zoom.setAttribute("aria-pressed",String(magnified));
  mid.onclick=()=>{
   const center=lo+delta/2,shown=+readableTrial(center,edges);
   a.value=lo<shown&&shown<hi?shown:center>lo?center:hi;
   magnified=delta<.05*full;paint();
  };
  frames.innerHTML=pair.map(([stop,op,b,ph,end],i)=>'<div><span>'+names[i]+' · '+(op?'边界对应帧':'未达到制动条件')+'</span>'+
   (op?'<button data-frame="'+end+'">'+("ABC"[ph])+' 相 · 第 '+(end-126)+'–'+(end+1)+' 点 '+icon("arrow")+'</button>':
        '<b>无正启动值可触发</b>')+'</div>').join("");
  for(const bt of frames.querySelectorAll("button")){
   const idx=Number(bt.dataset.frame);
   bt.disabled=!chart||!w||w.n!==384||w.fs_hz!==p.fs||!Number.isFinite(w.start_ms);
   bt.onclick=()=>{chart.jump(w.start_ms+idx*1000/p.fs);$(".ctGrid .plot").scrollIntoView({block:"start"});$("#seek").focus({preventScroll:true})};
  }
  $("#diffDetail div").innerHTML='<p>逐相遍历 257 个整周波。动作量 ≥ 斜率 × 制动量且动作量 ≥ 正启动值时触发。显示符合制动条件的最大动作量，指向对应帧末点。并列时展示其中一帧，点号从分析窗首点 1 开始。边界帧与首次动作时刻可能不同。</p>'+
     pair.map(([stop,op,b],i)=>'<p>'+names[i]+(op?' · 动作量 '+op+' A，制动量 '+b+' A，本段斜率上界 '+stop:' · 无可用帧')+'</p>').join("")+
     '<code>'+esc(splitRange(lo,hi,true,true))+'</code>';
  const margin=Math.max(delta*.4,full*1e-9),floor=magnified?Math.max(0,lo-margin):0;
  const peak=magnified?hi+margin:full,span=peak-floor;
  const ticks=v=>magnified?v.toFixed(Math.max(0,Math.min(10,2-Math.floor(Math.log10(span))))):String(+v.toPrecision(4));
  const width=Math.max(210,svg.clientWidth),left=Math.max(51,9+7*ticks(peak).length),right=width-10,top=19,base=184;
  const X=v=>left+(right-left)*v/k2,Y=v=>base-(base-top)*(v-floor)/span;
  const text=(x,y,v,pos)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+pos+'">'+v+'</text>';
  const grid=[0,.25,.5,.75,1].map((f,j)=>{
   const yy=Y(floor+f*span),show=width<380?j%2===0:true;
   return '<path stroke="#deeaee" d="M'+left+' '+yy+'H'+right+'"/>'+text(left-6,yy+4,ticks(floor+f*span),'end')+
    (show?text(X(f*k2),204,+(k2*f).toPrecision(4),j===0?'start':j===4?'end':'middle'):"");
  }).join("");
  const curves=paths.map(path=>path.flatMap(([stop,op],j)=>[X(j?path[j-1][0]:0)+','+Y(op),X(stop)+','+Y(op)]));
  svg.setAttribute("viewBox","0 0 "+width+" 212");
  svg.innerHTML=grid+'<defs><clipPath id="diffClip"><rect x="'+left+'" y="17" width="'+(right-left)+'" height="169"/></clipPath></defs><g clip-path="url(#diffClip)"><polygon fill="#16ac9626" points="'+curves[0].concat([...curves[1]].reverse()).join(" ")+'"/>'+
   curves.map((points,j)=>'<path fill="none" stroke-width="2.4" stroke="'+(j?'#b65409" stroke-dasharray="6 3':'#006e60')+'" d="M'+points.join("L")+'"/>').join("")+
   '</g><path stroke="#557087" stroke-dasharray="3 3" d="M'+X(s)+' '+top+'V'+base+'"/>'+
   (t>=floor&&t<=peak?'<path stroke="#6d4d9d" stroke-width="2" stroke-dasharray="2 3" d="M'+left+' '+Y(t)+'H'+right+'"/><circle stroke="white" stroke-width="2" fill="#6d4d9d" r="5.2" cx="'+X(s)+'" cy="'+Y(t)+'"/>':"");
  $("#diffScale").textContent=(magnified?"纵轴放大 · ":"")+"斜率 "+s+" · 启动电流 "+t+" A"+(t<floor||t>peak?"（超出纵轴）":"");
  svg.setAttribute('aria-label',$("#diffScale").textContent+'。'+info.innerText);
  svg.onclick=e=>{
    const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*width/r.width,y=(e.clientY-r.top)*212/r.height;
    if(x<left||x>right||y<top||y>=base)return;
    k.value=Math.min(k2,+((x-left)/(right-left)*k2).toPrecision(6));a.value=+(floor+(base-y)/(base-top)*span).toPrecision(12);paint();
  };
 }
 function reset(){magnified=false;k.value=p.slope;a.value=p.limit_A;paint()}
 $("#diffReset").onclick=reset;
 $("#toDiff").onclick=()=>{$(".diffPanel").scrollIntoView({block:"start"});$("#diffTitle").focus({preventScroll:true})};
 slider.oninput=()=>{k.value=slider.value;paint()};
 k.oninput=a.oninput=paint;reset();
 return paint;
}
function mountTrial(pair){
 const lines=pair.limits.oc_A,amps=$("#trialA"),count=$("#trialN"),ra=$("#slideA"),rn=$("#slideN");
 const maxA=Math.ceil(Math.max(pair.pickup_A,...lines[0],...lines[1])*1.1);
 const error=$("#trialError"),result=$("#trialResult"),mid=$("#trialMid"),svg=$("#trialChart");
 let near=false,edges;
 function paint(){
  const p=Number(amps.value),h=Number(count.value);
  const validA=Number.isFinite(p)&&p>0,validN=Number.isInteger(h)&&h>=1&&h<=257;
  amps.setAttribute("aria-invalid",String(!validA));count.setAttribute("aria-invalid",String(!validN));
  error.hidden=validA&&validN;
  error.textContent=!validA?"请输入大于 0 的启动电流。":!validN?"连续帧数应为 1 至 257 的整数。":"";
  mid.hidden=$("#trialScale").hidden=!error.hidden;
  svg.toggleAttribute("hidden",!error.hidden);
  $(".trialNumbers").hidden=!error.hidden;
  if(!error.hidden){result.replaceChildren();svg.replaceChildren();$(".trialNumbers div").replaceChildren();return}
  const {inside,lo,hi}=drawTrial(lines,h,p,near);
  const magnify=near&&inside;
  ra.min=Math.min(p,magnify&&lo>0?lo:0.000001);
  ra.max=magnify?hi:Math.max(maxA,p);
  ra.value=p;rn.value=h;
  ra.setAttribute("aria-valuetext",p+" A");rn.setAttribute("aria-valuetext",h+" 帧");
  edges=lines.map(row=>row[h-1]);
  const different=(p<edges[0])!==(p<edges[1]);
  mid.hidden=edges[0]===edges[1];
  const original=p===pair.pickup_A&&h===pair.hold;
  result.innerHTML='<div class="between"><h4>'+(original?"过流 · 原设定":"过流 · 临时试算")+'</h4><strong class="'+
   (different?"didTrip":"held")+'">'+(different?"两种假设有分歧":"两种假设一致")+'</strong></div>'+
   edges.map((v,i)=>'<div class="limitRow"><span>'+(i?"改变初态":"零初态")+'</span>'+code(readableTrial(v,edges)+" A")+trialState(p<v)+'</div>').join("")+
   '<p>启动电流低于边界才触发。等于上界时，两种假设均不触发。</p>'+
   '<div class="rangeLabel between">过流分歧区间 · '+h+' 帧<span>宽 '+(+(1000*Math.abs(edges[0]-edges[1])).toPrecision(5))+' mA</span></div>'+code(splitRange(...edges));
  const d=pair.limits.diff_A;
  $(".trialNumbers div").innerHTML=[["启动电流",p+" A"],["连续帧数",h],["过流 · 零初态",edges[0]+" A"],["过流 · 改变初态",edges[1]+" A"],
   ["过流分歧区间",splitRange(...edges,false,true)],["差动 · 零初态",d[0]+" A"],["差动 · 改变初态",d[1]+" A"],
   ["差动分歧区间",splitRange(...d,true,true)]].map(([label,val])=>'<span>'+label+'</span>'+code(val)).join("");
 }
 function zoom(value){
  near=value;
  for(const b of all("[data-scale]"))b.setAttribute("aria-pressed",String((b.dataset.scale==="near")===near));
  paint();
 }
 function reset(){amps.value=pair.pickup_A;count.value=pair.hold;zoom(false)}
 ra.oninput=()=>{amps.value=+readableTrial(Number(ra.value),edges||[]);paint()};
 rn.oninput=()=>{count.value=rn.value;paint()};
 amps.oninput=count.oninput=paint;
 mid.onclick=()=>{
  const lo=Math.min(...edges),hi=Math.max(...edges),middle=lo+(hi-lo)/2;
  const rounded=+readableTrial(middle,edges);
  amps.value=lo<rounded&&rounded<hi?rounded:middle;zoom(true);
 };
 $("#trialReset").onclick=reset;
 for(const b of all("[data-scale]"))b.onclick=()=>zoom(b.dataset.scale==="near");
 $("#toTrial").onclick=()=>{
  $(".trial").scrollIntoView({block:"start"});
  $("#trialTitle").focus({preventScroll:true});
 };
 reset();
 const repaint=$("#diffChart")?mountDiff(pair,current().phys.window):null;
 previewObserver=new ResizeObserver(()=>{paint();repaint?.()});
 previewObserver.observe(svg);
 if(repaint)previewObserver.observe($("#diffChart"));
}
function shiftPanel(line){
 const rows=arr(line?.delay_scan);
 if(!rows.length)return "";
 const peak=Math.max(1,...rows.map(x=>x.shared_V));
 const bars=rows.map(x=>{
  const h=Math.max(1,Math.round(80*x.shared_V/peak));
  return '<button type="button" data-shift="'+x.samples+'" aria-label="对端电压偏移 '+x.samples+' 点，联合残差 '+fmt(x.shared_V,3)+' 伏">'+
   '<svg viewBox="0 0 20 80" preserveAspectRatio="none" aria-hidden="true"><rect x="1" width="18" y="'+(80-h)+'" height="'+h+'" rx="1"/></svg>'+
   '<span>'+(x.samples%4?"":x.samples>0?"+"+x.samples:x.samples)+'</span></button>';
 }).join("");
 return '<section class="surface voltage"><div class="between"><h3>对端电压错时试算</h3><button id="shiftZero" type="button">回到原时标</button></div>'+
  '<div class="shiftRead"><span>偏移量<b id="shiftTick"></b></span><span>原时标联合残差<b>'+fmt(line.shared_V,3)+' V</b></span><span>试算联合残差<b id="shiftValue" aria-live="polite"></b></span></div>'+
  '<div id="shiftBars" role="group" aria-label="选择对端电压偏移点数">'+bars+'</div>'+
  '<div class="between"><small>← 提前</small><small>采样点 · 6,400 Hz</small><small>滞后 →</small></div>'+
  '<p>点选柱形或用方向键试算。只移动窗内对端电压，边缘用端点补齐。两种解释共用分段点，取较大的电压残差。最小值不能确定真实钟差。原电流、判据与证书保持不变。</p></section>';
}
function mountShift(line){
 const bars=$("#shiftBars"), buttons=Array.from(bars.querySelectorAll("button"));
 function show(i,focus=false){
  const row=line.delay_scan[i];
  buttons.forEach((b,j)=>{b.setAttribute("aria-pressed",String(i===j));b.tabIndex=i===j?0:-1});
  $("#shiftTick").textContent=(row.samples>0?"+":"")+row.samples+" 点 · "+fmt(row.ms,6)+" ms";
  $("#shiftValue").textContent=fmt(row.shared_V,3)+" V";
  if(focus)buttons[i].focus({preventScroll:true});
 }
 buttons.forEach((b,i)=>b.onclick=()=>show(i));
 bars.onkeydown=e=>{
  const i=buttons.indexOf(e.target);
  const next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:buttons.length-1}[e.key];
  if(Number.isInteger(next)){e.preventDefault();show(Math.max(0,Math.min(buttons.length-1,next)),true)}
 };
 $("#shiftZero").onclick=()=>show(8);
 show(12);
}
function pairExplanation(pair,w){
 if(!pair||arr(pair.alternatives).length!==2)return "";
 const {index,fs,rem,line}=pair, changed=arr(pair.changed);
 const flux=Number.isFinite(rem)?(rem>0?"+":"")+(+rem.toFixed(2)===rem?rem.toFixed(2):String(rem))+" Bs":"";
 const title=pair.side+" "+pair.phase+" 相 "+flux;
 const count=v=>'<b>'+fmt(v,0)+'</b> 帧';
 const row=(label,key)=>'<tr><th scope="row">'+label+'</th>'+pair.alternatives.map(a=>'<td>'+count(a[key])+'</td>').join("")+'</tr>';
 const residual=v=>Number.isFinite(v)?String(+v.toPrecision(6)):"—";
 const check=(label,values,unit)=>'<tr class="lineResidual"><th scope="row">'+label+'</th>'+[0,1].map(i=>
  '<td><code title="'+esc(values[i])+'">'+residual(values[i])+' '+unit+'</code></td>').join("")+'</tr>';
 const evidence=line?check("弱式电压残差",line.kvl_V,"V")+check("充电平衡残差",line.healthy_kcl_A,"A"):"";
 const grid='<table aria-label="初始磁密假设对照"><thead><tr><th scope="col">'+(line?"复核项":"触发帧数")+'</th><th scope="col">初始磁密 0</th><th scope="col">'+esc(title)+'</th></tr></thead>'+
  '<tbody>'+row("整周波差动","diff")+row("本端定时过流","oc")+evidence+'</tbody></table>';
 const note=line?'<p class="lineScope">两列分别拟合线路分段点。共用分段点时，联合电压残差为 '+residual(line.shared_V)+' V。充电平衡按一次电流计算，仅适用于无区内故障、无支线的线路。端电压同步依赖输入声明。先核对时标与线路参数，残差仅供复核。</p>':"";
 const locatable=w&&Number.isInteger(index)&&index>=0&&index<w.n&&fs===w.fs_hz&&fs>0;
 const tick=locatable?w.start_ms+1000*index/fs:null;
 // The CT plot is mounted synchronously after physics() returns its markup.
 if(locatable)queueMicrotask(()=>{
  const button=$("#locatePair");
  if(button)button.onclick=()=>{
   chart?.jump(tick);
   $(".ctGrid .plot")?.scrollIntoView({block:"start"});
   $("#seek")?.focus({preventScroll:true});
  };
 });
 const locate=locatable?'<button type="button" id="locatePair">定位分歧 · 第 '+fmt(index+1,0)+' 点 '+icon("arrow")+'</button>':
  '<small>'+(index==null?"无分歧样点":"样点与展示窗口未对齐")+'</small>';
 const verdict=changed.length?esc(changed.join("、"))+" · 整窗判据翻转":"整窗判据未翻转";
 return '<section class="surface ctPair"><div class="between"><h3>同一录波下的两种解释</h3><strong class="badge '+(changed.length?"warn":"info")+'">'+verdict+'</strong></div>'+
  pairWave(pair)+'<div class="pairCompare"><div>'+grid+note+'<p>整周波差动门槛 '+amp(pair.limit_A)+'，斜率 '+fmt(pair.slope,4)+'。本端定时过流门槛 '+amp(pair.pickup_A)+'，须连续 '+fmt(pair.hold,0)+' 帧。</p></div>'+
  '<div class="pairDelta"><span>全窗最大差<b>'+amp(pair.peak_A)+'</b></span><span>前 64 点最大差<b>'+amp(pair.pre_A)+'</b></span>'+locate+(limitsReady(pair)?'<button id="toTrial" type="button">定值试算 '+icon("tune")+'</button>':"")+'</div></div>'+
  '<p>JA 示例铁心 · '+fmt(fs,0)+' Hz。两种一次驱动电流均折算到二次侧，差值以 A 计。白色虚线标出定位样点（若有）。此比较独立于冻结的 Z3 证书，不代表现场事实。</p>'+
  details("录波校验值",pair.record)+'</section>'+shiftPanel(line)+limitTrial(pair,title)+diffPanel(pair);
}
function ctChanges(c){
 return ["diff","iec"].filter(k=>typeof c?.raw?.[k]?.trip==="boolean"&&typeof c.reconstructed?.[k]?.trip==="boolean"&&c.raw[k].trip!==c.reconstructed[k].trip);
}
// Recover the exact binary64 value used by the frozen verifier, not a rounded decimal label.
function pickupRatio(value){
 const view=new DataView(new ArrayBuffer(8));
 view.setFloat64(0,value);
 const bits=view.getBigUint64(0),exp=bits>>52n,unit=1n<<52n;
 const significand=bits%unit+(exp?unit:0n),power=(exp||1n)-1075n;
 return power<0n?[significand,1n<<-power]:[significand<<power,1n];
}
function mountPickup(p,locate){
 const host=$("#ctPickup");
 if(!host)return;
 const w=p.window,s=w.settings,current=s?.[7],rows=[p.comparison.raw,p.comparison.reconstructed];
 const source=["原始折算","重构中心"],bounds=rows.map(r=>r.diff?.pickup);
 const valid=b=>Number.isFinite(b?.display_A)&&b.display_A>=0&&typeof b.exact_A==="string"&&/^\d+(\/[1-9]\d*)?$/.test(b.exact_A)&&
   Array.isArray(b.points)&&b.points.length<=3*w.n&&(b.points.length>0)===(b.display_A>0)&&
   b.points.every(pair=>arr(pair).length===2&&pair.every((x,j)=>Number.isInteger(x)&&x>=0&&x<(j?3:w.n)));
 if(!Number.isFinite(current)||current<0||!s.slice(0,8).every(Number.isFinite)||!bounds.every(valid))return;
 const edges=bounds.map(b=>{const [n,d=1n]=b.exact_A.split("/").map(BigInt);return [n,d]});
 const compare=([n,d],[a,b])=>n*b-a*d;
 const order=compare(...edges),levels=bounds.map(b=>b.display_A);
 const labels=levels.map(v=>readableTrial(v,levels));
 const point=([t,k])=>"ABC"[k]+" 相 · 第 "+(t+1)+" 点";
 function interval(joint){
  const always=rows.map(r=>joint?r.iec?.trip:false);
  if(always.some(v=>typeof v!=="boolean"))return "待核";
  if(always[0]&&always[1])return "无，两侧反时限均触发";
  if(always.some(Boolean))return "约 ["+labels[always[0]?1:0]+", ∞) A";
  if(!order)return "无";
  if(labels[0]===labels[1])return "两临界值极近，见精确值";
  const i=order<0?0:1;
  return "约 ["+labels[i]+", "+labels[1-i]+") A";
 }
 const card=(b,i)=>{
  const pts=b.points;
  const where=!pts.length?"<small>无样点严格通过制动条件</small>":
    (pts.length>1?'<label>并列 '+pts.length+' 处<select aria-label="'+source[i]+'并列边界样点">'+
     pts.map(pt=>'<option>'+point(pt)+'</option>').join("")+'</select></label>':"")+
    '<button type="button" data-limit-point="'+i+'" aria-label="定位'+source[i]+'差动边界样点">'+(pts.length>1?"定位":point(pts[0]))+icon("arrow")+'</button>';
  return '<article><div class="between"><h4>'+source[i]+'</h4><code>临界 ≈ '+labels[i]+' A</code></div>'+
   '<output></output><div class="cutPoint">'+where+'</div></article>';
 };
 host.innerHTML='<summary>试算 87L 启动值 · 二次 A　<span>差动分歧区间 '+interval(false)+'</span></summary>'+
  '<div class="cutControls"><label>启动值 <input id="cutInput" type="number" min="0" step="any" aria-label="临时差动启动值，二次安培"> A</label>'+
  '<button type="button" id="cutReset">原定值</button><button type="button" data-equal="0">取原始临界</button><button type="button" data-equal="1">取重构临界</button></div>'+
  '<div id="cutMessage" role="status"></div><div class="cutCards">'+bounds.map(card).join("")+'</div>'+
  '<p>差动分歧区间 '+interval(false)+'　·　联合分歧区间 '+interval(true)+'。联合判据取差动或反时限。</p>'+
  '<p>冻结本案两套电流和其他定值。只试算瞬时差动，不更新模型、Z3 证书或案卷，不用于设备整定。</p>'+
  '<details><summary>精确值与等号规则</summary><p>仅保留差流严格超过两段斜率门槛的样点。最大差流除以 CT 变比为临界值，无合格样点时记为零。启动值严格低于临界值才触发，等号不触发。并列点按时间、相别排列，边界点不代表首动时刻。</p>'+
  '<p>手输按双精度浮点值比较，临界按钮直接取精确分数。原定值 '+code(current)+' A，双斜率 '+code(s[4])+' / '+code(s[5])+'，折点 '+code(s[6])+' A。</p>'+
  bounds.map((b,i)=>'<p>'+source[i]+' '+code(b.exact_A)+' A</p>').join("")+'</details>';
 const field=$("#cutInput"),buttons=all("#ctPickup [data-equal]"),cards=all("#ctPickup article");
 function paint(index){
  const x=field.valueAsNumber,atLimit=index!=null;
  const valid=atLimit||field.validity.valid&&Number.isFinite(x)&&x>=0&&(x>0||!/[1-9]/.test(field.value.split(/e/i)[0]));
  field.setAttribute("aria-invalid",String(!valid));
  buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));
  $(".cutCards").hidden=!valid;
  const note=$("#cutMessage");
  if(!valid){note.textContent="请填写有限的非负启动值。";return}
  const q=atLimit?edges[index]:pickupRatio(x||0);
  const mode=atLimit?"取"+source[index]+"精确值":x===current?"原定值":"临时试算";
  const states=cards.map((card,i)=>{
   const relation=compare(q,edges[i]),diff=relation<0,iec=rows[i].iec?.trip;
   const joint=diff||iec===true?"触发":iec===false?"未触发":"待核";
   card.querySelector("output").textContent=(diff?"低于":relation?"高于":"等于")+"临界　差动"+(diff?"触发":"未触发")+" · 联合"+joint;
   return {diff,joint};
  });
  const [a,b]=states;
  const summary=a.joint==="待核"||b.joint==="待核"?"联合判据待核":
   a.diff!==b.diff?(a.joint!==b.joint?"差动与联合均有分歧":"差动分歧，联合一致"):
   a.joint!==b.joint?"差动一致，联合分歧":"差动与联合均一致";
  note.textContent=mode+" · "+summary+"　原定值 "+current+" A，等号不触发差动";
 }
 cards.forEach((card,i)=>{
  const b=card.querySelector("button");
  if(b)b.onclick=()=>locate(i,...bounds[i].points[card.querySelector("select")?.selectedIndex??0]);
 });
 buttons.forEach((b,i)=>b.onclick=()=>{field.value="";field.placeholder="精确临界";paint(i)});
 field.oninput=()=>{field.placeholder="";paint()};
 const reset=()=>{field.value=current;field.oninput()};
 $("#cutReset").onclick=reset;
 reset();
}
function ctElements(p,changes){
 const c=p.comparison,w=p.window;
 if(!c?.raw||!c.reconstructed||!hasRaw(w))return '<p class="note warn">缺少分项复算记录，请补齐两端原始电流并重新复算。</p>';
 const sections=[["diff","瞬时差动 87L","差流减门槛 > 0 A"],["iec","反时限 IEC","计时积分 ≥ 1"]];
 const warning=changes.length&&!c.changed?"联合结果相同，但分项发生翻转，须复核。":"";
 return '<section class="surface ctElements"><div>'+sections.map(([key,title,rule])=>{
   const changed=changes.includes(key);
   const line=(side,label)=>{
    const v=c[side][key];
    const level=key==="diff"?v?.gap_A:v?.peak_interval?.[0];
    const hasPoint=Number.isInteger(v?.t)&&v.t>=0&&v.t<w.n&&Number.isInteger(v.phase)&&v.phase>=0&&v.phase<3;
    let value="—";
    if(Number.isFinite(level)){
     if(key==="diff")value=(level>0?"+":"")+(level&&Math.abs(level)<.001?level.toExponential(2):fmt(level,3))+" A";
     else value=v.trip===false&&level>=.9999995?"< 1":level>0&&level<.000001?"< 0.000001":fmt(level,6);
    }
    const state=typeof v?.trip!=="boolean"?"待核":v.trip?"触发":"未触发";
    const mark=hasPoint?"ABC"[v.phase]+" 相 · 第 "+(v.t+1)+" 点":"";
    const locate=hasPoint?'<button type="button" data-peak="'+side+'" data-point="'+v.t+'" data-phase="'+v.phase+'" aria-label="'+title+'，'+label+'，定位'+mark+'">'+mark+icon("arrow")+'</button>':
      '<small>'+(key==="iec"&&v?.peak_interval?.[1]===0?"未累计":"无定位点")+'</small>';
    return '<div class="ctPeak"><small>'+label+'</small><b>'+state+'</b>'+code(value)+locate+'</div>';
   };
   return '<div><div class="row"><h4>'+title+'</h4>'+(changed?'<span class="badge warn">翻转</span>':'')+'<small>'+rule+'</small></div>'+
    line("raw","原始折算")+line("reconstructed","重构中心")+'</div>';
 }).join("")+'</div><p class="muted">'+(warning?'<b class="warn">'+warning+'</b> ':"")+
 '按未舍入值判定。点位对应整窗最大裕度或计时峰值，不能当作首动时刻。两次复算共用录波，结果一致仍须核对独立证据。</p>'+
 '<details id="ctPickup"><summary>87L 启动值边界待核</summary><p>请核实完整的双端电流与定值，并重新复算。</p></details></section>';
}
function physics(r){
 const p=r.phys||{}, w=p.window, c=p.certificate, z=c?.witness;
 if(!w)return body("CT 饱和重构与定值验证",'<p>'+esc(p.reason||"待补充同步双端电流、相电压、CT 参数及保护假设。")+'</p>',badge(p.status))+pairExplanation(p.pair,w)+advice(r);
 const {raw_trip:a,reconstructed_trip:b}=p.comparison||{};
 const changes=ctChanges(p.comparison);
 const comparable=typeof a==="boolean"&&typeof b==="boolean", flipped=comparable&&a!==b;
 const trip=v=>typeof v!=="boolean"?"待核":v?"触发":"未触发";
 const target=typeof c?.target_trip!=="boolean"?"未指定":c.target_trip?"应动作":"应制动";
 const verdict=c?.verdict==="SAT_COUNTEREXAMPLE"?"SAT · 有反例":c?.verdict==="UNSAT_CERTIFIED"?"UNSAT · 范围内无反例":"待核";
 const strip='<section class="surface ctDecision"><div><h3>整窗复算</h3><small>差动或反时限</small></div>'+
 '<div class="pair"><div><small>原始折算</small><b>'+trip(a)+'</b></div>'+icon("arrow")+'<div><small>重构中心</small><b>'+trip(b)+'</b></div></div>'+
 '<strong class="'+(flipped||changes.length?"warn":"info")+'">'+(flipped?"前后翻转 · 请复核":!comparable?"缺少对照":changes.length?"联合一致 · 查分项":"前后一致")+'</strong>'+
 '<div><small>待检假设</small><b>'+target+'</b></div><div><small>电流范围检验</small><b>'+verdict+'</b></div></section>';
 const witness=z?'<div class="witness"><h3>'+esc(z.clause==="both restrained"?"两项均制动":z.clause==="87L"?"差动动作反例":"反时限反例")+'</h3><small>第 '+fmt(z.t+1,0)+' 点 · '+esc("ABC"[z.phase])+' 相 · '+ms(w.start_ms+1000*z.t/w.fs_hz)+'</small>'+
  data([["本端见证",amp(z.local_A)],["对端见证",amp(z.remote_A)],["差动电流",amp(z.diff_A)],["制动电流",amp(z.bias_A)],["差流减门槛",amp(z.gap_A)],["反时限峰点","第 "+fmt(z.iec_peak_t+1)+" 点"]])+
  '<button id="locate">定位反例 '+icon("arrow")+'</button></div>':"";
 const constraint='<aside class="surface ctScope">'+witness+
  '<p>'+esc(z?"见证与假设冲突，仅在给定范围和规则内成立。":p.reason)+'</p><p class="muted">电流范围可能漏掉真值。现场动作须查独立录波和日志。</p></aside>';
 const readings=hasRaw(w)?'<section class="surface readings"><div class="between"><h3>双端同点读数</h3><small id="sampleTime"></small></div><div class="two">'+
  ["本端","对端"].map((name,i)=>'<div><h4>'+name+' · 一次 A</h4>'+table(["相","原始折算","重构中心","变化量"],["A","B","C"].map((ph,k)=>[ph,...[0,1,2].map(j=>'<code id="val'+i+k+j+'"></code>')]))+'</div>').join("")+
  '</div><p class="muted">变化量为重构中心减原始折算。游标读数随滑块更新。'+(z?"见证电流固定在求解器给出的样点。":"")+'</p></section>':
  '<p class="note info">未取得完整的双端原始折算序列，仅显示重构中心。</p>';
 return pairExplanation(p.pair,w)+strip+ctElements(p,changes)+'<details id="map87" class="surface"><summary>87L 连续定值图　<span>双斜率 · 待核</span></summary><p>缺少双端临界数据，无法试算。</p></details><div class="ctGrid">'+plotFrame(true)+constraint+'</div>'+readings+
 '<div class="two">'+body("双端重构依据",data([["模型",p.model],["同步窗",ms(w.start_ms)+" 起 · "+fmt(w.n)+" 点 · "+fmt(w.fs_hz)+" Hz"],["测试时修正",w.ttt?"已采用":"未采用"],["平均半宽",amp(w.mean_radius_A)],["饱和峰值 A / B / C",arr(w.sat_peak).map(v=>fmt(v,4)).join(" / ")],["异常分数",fmt(w.issue_score,8)]])+
 details("逐点电流与半径",w)+details("复算记录",p.comparison))+
 body("Z3 条件证书",'<p class="muted">'+esc(p.scope||p.reason)+'</p>'+(c?data([["检验假设",target],["求解结果",c.verdict],["求解器",c.solver]])+
 details("反例见证",z)+details("保护定值",c.settings)+details("查询与电流域 SHA-256",{query:c.sha256,tube:c.tube_sha256})+details("SMT 查询",c.smt):""),badge(p.status))+'</div>';
}
const steps=["全部","数据与时标","冲突与翻转","补充佐证"];
const pages=["wave","fault","relay","quality","physics"];
let scopeCase=false, step=0, ticket;
function caseButton(r){
 const back=tab!==5&&ticket?.i===active;
 const caption=back?"返回待核清单":Array.isArray(r.checks)?"待核项 "+r.checks.length:"本案清单";
 return '<button id="caseChecks" '+(back?'data-return':'')+'>'+icon("mark")+caption+'</button>';
}
function checkList(){
 const rows=[];
 items().forEach((r,i)=>{
  if(!scopeCase||i===active)arr(r.checks).forEach(c=>rows.push({c,i}));
 });
 return rows.sort((a,b)=>a.c.priority-b.c.priority);
}
function bindCheck({c:note,i}=ticket,r=items()[i]){
 const dest=pages.indexOf(note.tab);
 const valid=typeof note.path==="string"&&note.path.startsWith("/")&&!/~(?![01])/.test(note.path);
 const path=valid?note.path.split("/").slice(1):[];
 const value=path.reduce((x,k)=>{
  k=k.replace(/~1/g,"/").replace(/~0/g,"~");
  return x!==null&&typeof x==="object"&&Object.hasOwn(x,k)?x[k]:undefined;
 },r);
 const proof=valid&&value!==undefined?'<details class="checkProof"><summary>查看证据字段 '+code("review.json#/cases/"+i+note.path)+'</summary><pre>'+esc(JSON.stringify(value,null,2))+'</pre></details>':'<p class="muted">当前结果缺少证据字段，请核对原文件。</p>';
 const t=note.ms,ct=dest===4&&r.phys?.window;
 const ticks=arr(r.wave?.ms);
 const timed=Number.isFinite(t)&&(ct?t>=ct.start_ms&&t<=ct.start_ms+1000*(ct.x_A.length-1)/ct.fs_hz+1e-6:dest!==4&&ticks.length>1&&t>=ticks[0]&&t<=ticks.at(-1));
 return '<div class="checkSource">核查对象 '+code(r.id)+(r.record?.station&&r.record.station!==r.id?'<span>'+esc(r.record.station)+'</span>':"")+'<small>复算'+esc(statusLabels.get(r.status)||"待核")+'</small></div><h4>'+esc(note.title)+'</h4>'+
  '<p>'+esc(note.detail)+'</p><div class="checkAction"><strong>核查建议</strong>'+esc(note.action)+'</div>'+
  '<div class="checkLinks"><button type="button" data-save-check>记入交接单</button>'+(dest>=0?'<button data-proof>'+esc(pageNames[dest])+icon("arrow")+'</button>':"")+
  (timed?'<button data-at>'+icon("wave")+'定位 '+ms(t)+'</button>':"")+'</div>'+proof;
}
function queuePanel(){
 const rows=checkList(),filtered=rows.filter(({c})=>!step||step===c.priority);
 if(!filtered.some(({c})=>c===ticket?.c))ticket=filtered[0];
 const grouped=steps.map((label,i)=>'<button data-stage="'+i+'" aria-pressed="'+(step===i)+'">'+label+
   '<b>'+rows.filter(({c})=>!i||c.priority===i).length+'</b></button>').join("");
 const entries=filtered.map(({c,i},j)=>'<button data-issue="'+j+'" tabindex="'+(ticket.c===c?0:-1)+'" aria-current="'+(ticket.c===c)+'">'+
  '<span>'+esc(String(c.priority).padStart(2,"0"))+'</span><span><b>'+esc(c.title)+'</b><small>'+esc(items()[i].id)+'</small></span>'+icon("caret")+'</button>');
 const unavailable=items().some((r,i)=>(!scopeCase||i===active)&&!Array.isArray(r.checks));
 return '<section class="surface checks"><div class="between"><h3>'+icon("mark")+'待核清单</h3>'+
  '<div class="checkScope" role="group" aria-label="清单范围"><button data-scope="all" aria-pressed="'+!scopeCase+'">全批</button><button data-scope="case" aria-pressed="'+scopeCase+'">本案</button></div></div>'+
  '<p class="muted">'+(unavailable?'部分记录没有核查清单，请核对原始结果。':'按核查顺序排列，序号不表示故障等级。复算一致时，故障相别仍可能需要补证。')+'</p>'+
  '<div class="checkSteps" role="group" aria-label="按核查顺序筛选">'+grouped+'</div>'+
  (entries.length?'<div class="checkBody"><div class="checkRows" role="group" aria-label="核查项目">'+entries.join("")+'</div><div class="checkDetail" aria-live="polite">'+bindCheck()+'</div></div>':
   '<p class="emptyChecks">当前范围未列出核查项，仍需结合原始记录判断。</p>')+'</section>';
}
function revealTicket(){
 const entry=$(".checkRows [aria-current=true]");
 if(entry)entry.parentElement.scrollTop=entry.offsetTop-entry.parentElement.clientHeight/2+entry.clientHeight/2;
}
function refreshQueue(b){
 const selector=b.hasAttribute("data-stage")?"stage":"scope";
 $(".checks").outerHTML=queuePanel();
 revealTicket();
 $(".checks [data-"+selector+"][aria-pressed=true]").focus({preventScroll:true});
}
function pickIssue(b){
 const rows=checkList().filter(({c})=>!step||step===c.priority);
 ticket=rows[+b.dataset.issue];
 const prev=$(".checkRows [aria-current=true]");
 prev.setAttribute("aria-current","false");prev.tabIndex=-1;
 b.setAttribute("aria-current","true");b.tabIndex=0;
 const target=$(".checkDetail");
 target.innerHTML=bindCheck();
 if(target.getBoundingClientRect().left<=b.getBoundingClientRect().right)target.scrollIntoView({block:"nearest"});
}
document.addEventListener("keydown",e=>{
 const b=e.target.closest("[data-issue]");
 if(!b||e.metaKey||e.ctrlKey||e.altKey)return;
 const to=e.key==="ArrowDown"?b.nextElementSibling:e.key==="ArrowUp"?b.previousElementSibling:
  e.key==="Home"?b.parentNode.firstElementChild:e.key==="End"?b.parentNode.lastElementChild:null;
 if(to){e.preventDefault();to.focus();pickIssue(to)}
});
function openEvidence(at){
 if(!ticket)return;
 const {c,i}=ticket,dest=pages.indexOf(c.tab);
 if(dest<0)return;
 select(i,at&&dest!==4?0:dest);
 if(at&&chart){
  chart.jump(c.ms);
  $(".plot").scrollIntoView({block:"center"});
  $("#seek").focus({preventScroll:true});
 }else $("#tabs [aria-pressed=true]").focus({preventScroll:true});
}

function batchPanel(){
 const n=s=>items().filter(x=>x.status===s).length;
 return queuePanel()+summary([["处理记录",items().length,source==="units"?"单位换算演示":source==="contrasts"?"合成反例":source==="example"?"演示案例":source==="pairs"?"剩磁对照":source==="osc"?"OscGrid 实录":"本地文件"],["复算相符",n("consistent"),"已完成关联","consistent"],["待核",n("pending"),"需要补充证据","pending"],["冲突",n("conflict"),"检查矛盾记录","conflict"]])+
 body("批次记录",table(["文件","复算判定","故障候选","采样筛查","CT 与 Z3","采样点"],items().map((r,i)=>['<button class="text" data-case="'+i+'">'+esc(r.id)+'</button>',badge(r.status),esc(faultLabel(r)),esc(({ok:"未共同触发",hold:"连续等值",rough:"待核"})[relay(r).quality?.flag]||"未执行"),r.phys?.window||r.phys?.input_error?badge(r.phys.status):'<span class="muted" title="'+esc(r.phys?.reason||"未生成双端 CT 波形")+'">未重构</span>',fmt(r.record?.n)])),
 code(fmt(batch.elapsed_s,3)+" s"))+
 body("运行条件",data([["运行标识",batch.run],["已完成",String(batch.completed??items().length)+" / "+items().length],["含打包耗时",batch.receipt?fmt(batch.receipt.seconds,3)+" s":"未取得计时回执"],["限时",batch.opts.deadline+" s"],["母线选择",batch.opts.bus||"自动识别唯一回路"],["噪声标准差",amp(+batch.opts.noise)]])+details("定值覆盖",batch.opts.override||"沿用原配置")+details("计时回执与文件散列",batch.receipt));
}

function contactAt(contacts,tick){
 const k=contacts.findLastIndex(c=>c.ms<=tick), state=contacts[k]?.state;
 const conflict=k>0&&contacts.some(c=>c.ms===contacts[k].ms&&c.state!==state);
 return {k,conflict,position:!conflict&&["open","closed"].includes(state)?state:"unknown"};
}
function showCabinet(r,times,lines,cursor,move){
 const modal=document.createElement("section"), stop=new AbortController();
 modal.id="studio";
 modal.setAttribute("aria-label","录微设备与录波复盘");
 modal.innerHTML=`
 <div class="reviewBody">
  <div class="sequence">
   <div class="switchFile"><div class="fileCaption"><span>录波记录</span><span></span></div><select aria-label="更换复盘录波"></select></div>
   <div class="tourControl"><button class="followChain" aria-pressed="false">逐项复盘</button><button class="nextShot" title="下一事件">下一步</button></div>
   <div class="seqHead">事件序列 <span>时间 / ms</span></div>
   <nav class="story" aria-label="动作分镜"></nav>
   <button id="exitStudio" type="button">波形工作台 <svg aria-hidden="true"><use href="#wave"/></svg></button>
  </div>
  <div class="bayScene">
   <canvas aria-label="开关柜示意。拖动旋转，滚轮缩放。可使用上方视角和下方滑杆。"></canvas>
   <nav aria-label="柜体视角">`+["整柜","保护装置","互感器","断路器","机构剖切"].map((name,i)=>'<button data-view="'+i+'" aria-pressed="'+(i===0)+'">'+name+'</button>').join("")+`</nav>
   <div class="drawing">
    <span class="studioBay"></span><strong></strong><span class="partNote"></span>
   </div>
   <output class="glState" role="status">正在载入本地装配…</output>
   <div class="splitter">
    <label>分解 <input type="range" min="0" max="100" value="0" aria-label="装配分解程度"></label>
    <label hidden>剖切 <input type="range" min="0" max="100" value="50" aria-label="前后剖切深度"></label>
    <button class="cutAll" aria-pressed="false" hidden>全柜</button><div class="phases" hidden><button>三相</button><button>A</button><button>B</button><button>C</button></div>
    <button class="tracePath" aria-pressed="false" title="三色表示二次电流，亮度表示相对幅值。走线和光点速度为示意。">示意路径</button>
    <button class="resetView" title="恢复当前视角及模型缩放">复位</button>
   </div>
  </div>
  <div class="inspector">
   <div class="measureHead">当前样点 <span class="studioTime"></span></div>
   <div class="contact"></div>
   <div class="shotCaption"></div><div class="studioMeasure"></div>`+
   ["A","B","C"].map((a,i)=>'<div class="amps ph'+i+'"><span>'+a+' 相</span><meter min="0" max="1" value="0"></meter><output></output></div>').join("")+`
   <div class="intervalHead"><b>首动至分位</b><select aria-label="选择复算首动和接点窗"></select></div>
   <div class="intervalDelta"></div>
   <div class="ends"></div><button class="comparePoles" hidden disabled><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 3h6v14H2zM12 3h6v14h-6z"/></svg>对比触头位置</button><p class="basis"></p>
   <details class="recordList"><summary>接点明细</summary><div class="records"></div></details>
   <p class="scopeNote"></p>
  </div>
 </div>
 <div class="scope">
  <div class="scopeTop"><button id="playTrace"></button><span class="plotLabel">二次电流 / A</span><span class="legendABC"><i>A</i><i>B</i><i>C</i></span>
    <button class="pinTime">固定起点</button><output class="duration"></output></div>
  <div class="plotTape">
   <div class="scale"><span></span><span>0</span><span></span><b>接点</b></div>
   <div class="axis">
    <div class="timeBand" hidden><i></i><button type="button" aria-label="定位复算首动"></button><span></span><button type="button" aria-label="定位分位接点"></button></div>
    <svg class="history" viewBox="0 0 1000 110" preserveAspectRatio="none" aria-label="三相电流和接点随时间的变化，可拖动游标"></svg>
    <div class="rTicks"></div>
   </div>
  </div>
  <footer><button aria-label="上一个采样点">−</button><input type="range" min="0" step="1" aria-label="三维回放时刻"><button aria-label="下一个采样点">+</button><output></output></footer>
 </div>`;
 const shell=$(".shell"), get=s=>modal.querySelector(s),seek=get("footer input");
 modal.close=()=>{
  if(!modal.isConnected)return;
  pause();stop.abort();modal.remove();
  $("#cabinet")?.focus({preventScroll:true});
 };
 shell.append(modal);window.attachReview?.(modal);
 const pick=get('.switchFile select');
 items().forEach((c,i)=>pick.add(new Option(sampleTitle(c)||c.id,i,false,i===active)));
 pick.onchange=()=>{select(+pick.value,0);$("#cabinet")?.click()};
 get('.fileCaption span:last-child').textContent=String(active+1).padStart(2,'0')+' / '+String(items().length).padStart(2,'0');
 const contacts=arr(relay(r).breaker).filter(p=>Number.isFinite(p.ms)).slice().sort((a,b)=>a.ms-b.ms);
 const raw=arr(r.chronology?.events).filter(e=>e.source==='contact');
 get('.scopeNote').textContent=contacts.length?'接点驱动示意，行程与速度未实测。':raw.length?'原始接点未经确认，动触头已隐藏。':'缺少接点记录，动触头已隐藏。';
 const keys=contacts.map((p,i)=>{
  const b=document.createElement("button");
  b.textContent=ms(p.ms)+"　"+({open:"分位",closed:"合位"}[p.state]||"未知");
  b.disabled=p.ms<times[0]||p.ms>times.at(-1);
  b.onclick=()=>{const j=times.findIndex(t=>t>=p.ms);if(j>=0)sync(j)};
  get(".records").append(b);return b;
 });
 if(!keys.length)get(".recordList").hidden=true;
 get(".studioBay").textContent=[relay(r).bay||r.record?.station||"馈线",source==="example"?"内置示例":r.id].filter(Boolean).join("   /   ");
 get(".studioMeasure").textContent="二次侧瞬时电流 / A"+(r.record?.n>times.length?" · 抽点预览":"");
 const peak=lines.reduce((m,row)=>row.reduce((p,x)=>Number.isFinite(x)?Math.max(p,Math.abs(x)):p,m),0);
 const history=get('.history'), span=times.at(-1)-times[0], top=Math.ceil(peak*10)/10||1;
 const coord=v=>span>0?(v-times[0])*1000/span:0;
 const toX=i=>coord(times[i]);
 get(".scale span").textContent=fmt(top,2);
 get(".scale span:nth-child(3)").textContent=fmt(-top,2);
 const ticks=get(".rTicks");
 for(let i=0;i<=10;i++){
  const el=document.createElement("span");
  el.textContent=fmt(times[0]+span*i/10,1)+(i===10?" ms":"");
  ticks.append(el);
 }
 const marks=[...new Set([times[0],...contacts.map(c=>c.ms).filter(t=>t>times[0]&&t<times.at(-1)),times.at(-1)])];
 let digital="",previous;
 for(let i=0;i<marks.length-1;i++){
  const state=contactAt(contacts,marks[i]).position;
  if(state==="unknown"){previous=null;continue}
  const y=state==="open"?103:89;
  digital+=(previous?"L":"M")+coord(marks[i])+" "+y+"H"+coord(marks[i+1]);
  previous=state;
 }
 const paths=lines.map((data,j)=>{
  let d="",join=false;
  data.forEach((v,i)=>{
   if(!Number.isFinite(v)){join=false;return}
   d+=(join?"L":"M")+toX(i).toFixed(2)+" "+(42-38*v/top).toFixed(2);
   join=true;
  });
  return '<path stroke="'+["#67e6d2","#ffa354","#92aeff"][j]+'" d="'+d+'"/>';
 }).join("");
 history.innerHTML='<rect class="spanFill" width="0" y="0" height="109"/><path stroke="#54585f" d="M0 42H1000M0 82H1000"/>'+paths+
  '<path stroke="#e2d7bb" d="'+digital+'"/><line class="atA" y1="0" y2="109"/><line class="atB" y1="0" y2="109"/>';
 get(".scale b").textContent=digital?'合 / 分':'未核';
 history.onpointerdown=history.onpointermove=e=>{
  if(e.type==='pointermove'&&!(e.buttons&1))return;
  if(e.type==='pointerdown')history.setPointerCapture(e.pointerId);
  const rect=history.getBoundingClientRect(),stamp=times[0]+span*(e.clientX-rect.left)/rect.width;
  sync(nearestSample(times,stamp));
 };
 const intervals=tripIntervals(r,times,contacts);
 const range=get('.timeBand');
 const topLayer=document.createElementNS('http://www.w3.org/2000/svg','rect');
 topLayer.setAttribute('class','eventSpan');
 topLayer.setAttribute('height','109');
 topLayer.setAttribute('width','0');
 history.prepend(topLayer);
 const rangeKeys=range.querySelectorAll('button');
 rangeKeys.forEach((btn,k)=>btn.onclick=()=>get(k?'.ends button:last-child':'.ends button:first-child')?.click());
 const pair=get(".comparePoles");
 pair.hidden=!intervals.length;
 const captions=["fixed","moving"].map(name=>{
  const div=document.createElement("div");div.className="capTime "+name;div.hidden=true;
  get(".bayScene").append(div);return div;
 });
 const stateName=position=>({open:'分位',closed:'合位',unknown:'待核'})[position];
 let dual=false;
 pair.onclick=()=>{
  get('.ends button:last-child').click();
  if(contactAt(contacts,pin).position==="closed")lens(5);
 };

 const windowSelect=get(".intervalHead select");
 let pin=null;
 windowSelect.hidden=intervals.length<2;
 for(const w of intervals)windowSelect.add(new Option('合位窗 '+w.window,w.window));
 const marker=get(".atA"),band=get(".spanFill"),distance=get(".duration");
 function bracket(tick){
  const x=coord(tick),a=pin===null?x:coord(pin);
  marker.setAttribute('x1',a);marker.setAttribute('x2',a);
  marker.style.display=pin===null?'none':'';
  band.setAttribute('x',Math.min(x,a));band.setAttribute('width',Math.abs(x-a));
  distance.textContent=pin===null?'当前 '+ms(tick):ms(pin)+'  →  '+ms(tick)+'     Δ '+ms(tick-pin);
 }
 function pinAt(v){
  pin=v;get('.pinTime').textContent=v===null?'固定起点':'清除起点';bracket(times[index]);
 }
 get('.pinTime').onclick=()=>{
  if(dual)lens(3);
  pinAt(pin===null?times[index]:null);
 };
 function compare(w){
  const ends=get('.ends'),note=get('.basis');
  ends.replaceChildren();
  range.hidden=!w;
  topLayer.setAttribute('width','0');
  if(!w){
   get('.intervalDelta').textContent='待核';
   note.textContent="本窗没有可配对的复算首动与分位接点。";
   return;
  }
  const left=coord(w.a),right=coord(w.b);
  topLayer.setAttribute('x',left);topLayer.setAttribute('width',right-left);
  range.style.setProperty('--start',left/10+'%');
  range.style.setProperty('--end',right/10+'%');
  range.classList.toggle('compact',(right-left)<120);
  range.classList.toggle('tightStart',left<88);
  range.classList.toggle('tightEnd',right>912);
  rangeKeys[0].textContent='首动  '+fmt(w.a,3);
  rangeKeys[1].textContent='分位  '+fmt(w.b,3);
  rangeKeys[0].title='复算首动  '+ms(w.a);
  rangeKeys[1].title='分位接点  '+ms(w.b);
  range.querySelector('span').textContent=ms(w.dt);
  get('.intervalDelta').textContent=ms(w.dt);
  for(const [name,t,lens] of [["复算首动",w.a,1],["接点分位",w.b,3]]){
   const b=document.createElement('button'), stamp=document.createElement('code');
   stamp.textContent=ms(t);b.append(name,stamp);
   b.onclick=()=>{
    const i=times.findIndex(v=>v>=t);
    const shot=shots.find(x=>x.stamp===t&&x.lens===lens);
    views[lens].click();pinAt(w.a);sync(i,false,shot?.eid);
   };
   ends.append(b);
  }
  note.textContent=[w.keys.join(' / '),!w.aligned?'SOE 未对时':w.logs.length?'日志 '+w.logs.join(' / '):'日志待核'].join(' · ')+'。记录时差不能直接当作机械分闸时间。';
 }
 windowSelect.onchange=()=>{
  const w=intervals[windowSelect.selectedIndex];compare(w);
  if(dual)pair.click();else get('.ends button').click();
 };
 const strip=get('.story');
 const shots=[];
 let lastWindow;
 const windows=arr(r.chronology?.windows);
 arr(r.chronology?.events).forEach((event,eid)=>{
  const {source,kind,first,ms:stamp}=event;
  const lens=source==='contact'&&!kind.startsWith('initial_')?3:first&&source==='calc'?1:first&&source==='wave'?2:0;
  if(lens===3&&!contacts.some(p=>p.ms===stamp&&contactAt(contacts,stamp).position===p.state&&p.state===(kind==="close"?"closed":kind)))return;
  if(!lens||!Number.isFinite(stamp)||stamp<times[0]||stamp>times.at(-1))return;
  const btn=document.createElement('button');
  const label=document.createElement('span'),clock=document.createElement('code');
  const windowNo=event.window??windows.find(w=>stamp>=w.closed_ms&&stamp<=w.end_ms)?.window;
  if(windows.length>1&&windowNo!=null&&windowNo!==lastWindow){
   const mark=document.createElement('div');
   mark.className='windowIndex';mark.textContent='合位窗 '+windowNo;
   strip.append(mark);lastWindow=windowNo;
  }
  const caption=lens===3?(kind==='close'?'接点合位':'接点分位'):
     source==='wave'?'波形越限':kind==='start'?'保护启动':kind==='trip'?'保护首动':eventTitle(event);
  label.textContent=caption;clock.textContent=fmt(stamp,3);
  if(event.stage){
   const segment=document.createElement('small');segment.textContent=event.stage;
   label.append(segment);
  }
  btn.dataset.origin=source;
  btn.dataset.action=kind;
  btn.append(label,clock);btn.dataset.shot=eid;
  btn.title=[eventTitle(event),event.key,event.stage,event.phase,ms(stamp)].filter(Boolean).join(' · ');
  const j=lens===3?times.findIndex(t=>t>=stamp):nearestSample(times,stamp);
  btn.onclick=()=>{if(driver)views[lens].click();sync(j,false,eid)};
  strip.append(btn);
  shots.push({btn,eid,j,stamp,lens});
 });
 if(!shots.length)strip.textContent="当前录波没有可用动作时刻";
 function highlight(j,eid){
  const active=shots.find(x=>x.eid===eid)||shots.findLast(x=>x.j<=j);
  for(const x of shots)x.btn.setAttribute('aria-current',String(x===active));
  if(active&&strip.scrollWidth>strip.clientWidth){
   const pos=active.btn.getBoundingClientRect(), bounds=strip.getBoundingClientRect();
   if(pos.right>bounds.right)strip.scrollLeft+=pos.right-bounds.right;
   if(pos.left<bounds.left)strip.scrollLeft+=pos.left-bounds.left;
  }
  if(active&&strip.scrollHeight>strip.clientHeight){
   const pos=active.btn.getBoundingClientRect(), bounds=strip.getBoundingClientRect();
   if(pos.bottom>bounds.bottom)strip.scrollTop+=pos.bottom-bounds.bottom;
   if(pos.top<bounds.top)strip.scrollTop+=pos.top-bounds.top;
  }
 }
 let driver,index=cursor;
 const play=get("#playTrace");
 play.id="playTrace";
 play.textContent="▶　回放 0.1×";
 play.setAttribute("aria-pressed","false");
 play.disabled=!(span>0);

 const follow=get(".followChain"),track=get(".tracePath"),nextShot=get(".nextShot"),stampBox=get(".shotCaption");
 let stepTimer=0,stepNo=-1;
 const aligned=!!(r.chronology?.aligned&&!r.alignment_required&&contacts.length);
 const safeShots=shots.filter(x=>x.j>=0&&x.j<times.length);
 function halt(){
  clearTimeout(stepTimer);stepTimer=0;
  follow.setAttribute("aria-pressed","false");
  follow.textContent=stepNo>=0&&stepNo<safeShots.length-1?"继续逐项复盘":"逐项复盘";
 }
 function advance(auto){
  if(!modal.isConnected||document.hidden||!safeShots.length)return halt();
  if(frame)pause();
  stepNo=(stepNo+1)%safeShots.length;
  const shot=safeShots[stepNo];
  const sceneIndex=shot.lens===3?4:shot.lens;
  if(driver){
   lens(sceneIndex);
   if(sceneIndex===2&&track.getAttribute("aria-pressed")!=="true")track.click();
  }
  sync(shot.j,false,shot.eid);
  if(!auto||stepNo===safeShots.length-1)return halt();
  follow.setAttribute("aria-pressed","true");
  follow.textContent="暂停复盘";
  stepTimer=setTimeout(()=>advance(true),2900);
 }
 follow.disabled=nextShot.disabled=!aligned||!safeShots.length;
 if(follow.disabled)follow.textContent="时序待核";
 follow.onclick=()=>stepTimer?halt():advance(true);
 nextShot.onclick=()=>{halt();advance(false)};
 track.onclick=()=>{
  const on=track.getAttribute("aria-pressed")!=="true";
  track.setAttribute("aria-pressed",String(on));
  if(on&&!(["0","2"].includes(get("canvas").dataset.lens)))lens(0);
  driver?.path(on);sync(index);
 };
 function breakTour(e){
  if(e.target.closest(".followChain,.nextShot"))return;
  if(stepTimer)halt();
 }
 modal.addEventListener("pointerdown",breakTour,true);
 modal.addEventListener("keydown",breakTour,true);
 document.addEventListener("visibilitychange",halt,{signal:stop.signal});
 stop.signal.addEventListener("abort",halt,{once:true});
 let frame=0;
 function pause(){
  cancelAnimationFrame(frame);frame=0;
  play.setAttribute("aria-pressed","false");play.textContent="▶　回放 0.1×";
 }
 play.onclick=()=>{
  if(frame)return pause();
  if(index===times.length-1)sync(0);
  const t0=times[index], started=performance.now();
  play.textContent="Ⅱ　暂停";play.setAttribute("aria-pressed","true");
  function step(now){
   if(!modal.isConnected||document.hidden)return pause();
   const goal=t0+.1*(now-started);
   const j=nearestSample(times,goal);
   if(j!==index)sync(j,true);
   if(goal>=times.at(-1))pause();
   else frame=requestAnimationFrame(step);
  }
  frame=requestAnimationFrame(step);
 };
 document.addEventListener('visibilitychange',pause,{signal:stop.signal});
 const rows=Array.from(modal.querySelectorAll(".amps"));
 function sync(i,auto=false,eid=-1){
  if(frame&&!auto)pause();
  index=Math.min(times.length-1,Math.max(0,i));
  const tick=times[index];
  seek.value=index;seek.setAttribute("aria-valuetext",ms(tick));
  const x=toX(index);history.lastChild.setAttribute("x1",x);history.lastChild.setAttribute("x2",x);
  get(".studioTime").textContent=ms(tick);
  // A reclose starts a new window before its next protection trip.
  const period=windows.findLast(w=>Number.isFinite(w.closed_ms)&&tick>=w.closed_ms);
  const w=intervals.find(w=>w.window===period?.window)||intervals.findLast(w=>tick>=w.a)||intervals[0];
  if(!dual&&w&&+windowSelect.value!==w.window){windowSelect.value=w.window;compare(w)}
  if(dual)captions[1].textContent=ms(tick)+'  ·  '+stateName(contactAt(contacts,tick).position);
  bracket(tick);
  get("footer output").textContent=(index+1)+" / "+times.length;
  const {k,conflict,position}=contactAt(contacts,tick);
  get(".contact").textContent=({open:"断路器 · 分位",closed:"断路器 · 合位",unknown:conflict?"接点冲突 · 待核":"未确认接点位置"})[position];
  keys.forEach((b,j)=>b.setAttribute("aria-current",String(j===k&&!conflict)));
  const amps=lines.map(row=>row[index]);
  rows.forEach((row,j)=>{
   row.querySelector('output').textContent=fmt(amps[j],3);
   row.querySelector('meter').value=peak&&Number.isFinite(amps[j])?Math.abs(amps[j])/peak:0;
  });
  get('.contact').dataset.position=position;
  const activeShot=safeShots.find(x=>x.eid===eid)||safeShots.findLast(x=>x.stamp<=tick);
  if(!stepTimer&&eid>=0)stepNo=safeShots.indexOf(activeShot);
  const ev=activeShot&&r.chronology.events[activeShot.eid];
  const tracked=track.getAttribute("aria-pressed")==="true";
  const details=ev?[ev.source==="calc"?"复算":ev.source==="wave"?"基波":"接点",
   ev.phase?ev.phase+" 相":"",ev.stage||"",({pickup:"越限",start:"启动",trip:"动作",open:"分位",close:"合位"})[ev.kind],ms(ev.ms),
   aligned&&(ev.event_id||ev.key)?(ev.event_id||ev.key):""].filter(Boolean).join("  "):"尚无关键事件";
  stampBox.textContent=(aligned?"":"跨源时序待核 · ")+details+(tracked?"　路径示意，亮度随幅值变化":"");
  driver?.update(position,amps,peak,tick,ev?.phase);
  highlight(index,eid);move(index,eid);
 }
 get("#exitStudio").onclick=()=>modal.close();
 seek.max=times.length-1;
 seek.oninput=()=>sync(+seek.value);
 get('footer button').onclick=()=>sync(index-1);
 get('footer button:last-of-type').onclick=()=>sync(index+1);
 const views=Array.from(modal.querySelectorAll('[data-view]')), reset=get('.resetView');
 const [separate,cut]=modal.querySelectorAll('.splitter input');
 const phases=Array.from(modal.querySelectorAll('.phases button'));
 const cutAll=get('.cutAll');
 cutAll.onclick=()=>{
  const full=cutAll.getAttribute('aria-pressed')!=='true';
  cutAll.setAttribute('aria-pressed',String(full));
  get('.phases').hidden=full;
  phases.forEach((p,j)=>p.setAttribute('aria-pressed',String(j===0)));
  get('.drawing strong').textContent=full?"总装剖面":"触头与导座";
  get('.partNote').textContent=full?"简化装配 · 71 件":"简化装配 · 局部";
  driver.focus(full?6:4);driver.cut(+cut.value/100);
 };
 function lens(i){
  if(matchMedia("(max-width:856px)").matches)modal.scrollTop=0;
  dual=i===5;
  track.hidden=i!==0&&i!==2;
  if(track.hidden){track.setAttribute("aria-pressed","false");driver?.path(false)}
  pair.setAttribute("aria-pressed",String(dual));
  captions.forEach(c=>c.hidden=!dual);
  if(dual){
   captions[0].textContent=ms(pin)+'  ·  '+stateName(contactAt(contacts,pin).position);
   captions[1].textContent=ms(times[index])+'  ·  '+stateName(contactAt(contacts,times[index]).position);
  }

  views.forEach((o,j)=>o.setAttribute('aria-pressed',String(j===i)));
  get(".drawing strong").textContent=["馈线开关柜","继电保护装置","电流互感器","真空断路器","触头与导座","触头对照"][i];
  get(".partNote").textContent=["装配示意","面板复演","二次绕组","接点复演","简化装配 · 局部","同一接点 · 固定与当前"][i];
  separate.parentNode.hidden=i===1||i>=4;
  cutAll.hidden=cut.parentNode.hidden=i!==4;
  cutAll.setAttribute('aria-pressed','false');
  get('.phases').hidden=i<2||dual;
  reset.textContent=dual?'返回断路器':'复位';
  if(driver){driver.focus(i);if(i===4)driver.cut(+cut.value/100);sync(index,true)}
  phases.forEach((p,j)=>p.setAttribute('aria-pressed',String(j===0)));
 }
 phases.forEach((b,j)=>b.onclick=()=>{
  phases.forEach(o=>o.setAttribute("aria-pressed",String(o===b)));
  driver.phase(j-1);
 });
 reset.onclick=()=>dual?lens(3):lens(+get('[data-view][aria-pressed=true]').dataset.view);
 views.forEach((b,i)=>b.onclick=()=>lens(i));
 const controls=[track,cutAll,pair,...views,...phases,separate,cut,reset];
 controls.forEach(x=>x.disabled=true);
 separate.oninput=()=>driver.separate(+separate.value/100);
 cut.oninput=()=>driver.cut(+cut.value/100);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('dialog[open]')&&!$(':popover-open')&&e.target.tagName!=='SELECT')modal.close();
 },{signal:stop.signal});
 compare(intervals.find(w=>w.window===+windowSelect.value));
 lens(0);sync(index);
 import('./cabinet.js').then(api=>api.cabinet(get('canvas'),stop.signal)).then(scene=>{
  if(stop.signal.aborted)return;
  driver=scene;get('.glState').hidden=true;
  controls.forEach(x=>x.disabled=false);
  driver.separate(+separate.value/100);lens(0);sync(index,true);modal.dispatchEvent(new Event("lens-ready"));
 }).catch(error=>{
  if(!stop.signal.aborted)get('.glState').textContent="三维显示不可用，仍可核对时刻、电流和接点。";
 });
}
function nearestSample(T,t){
   let a=0,b=T.length-1;
   while(a<b){const m=(a+b)>>1;if(T[m]<t)a=m+1;else b=m}
   return a>0&&Math.abs(T[a-1]-t)<Math.abs(T[a]-t)?a-1:a;
 }
function initChart(r){
 const ct=tab===4, w=ct&&r.phys.window;
 let lines=ct?[0,1,2].map(k=>w.x_A.map(v=>v[k])):r.wave.i;
 const T=ct?w.x_A.map((_,i)=>w.start_ms+1000*i/w.fs_hz):r.wave.ms;
 const q=!ct&&r.chronology,tracks=q&&eventTracks(q,$("#chronogram"));
 const events=ct?[]:q?q.events:chain(r), n=T.length, colors=["#6fdcca","#ffab68","#91b4ff"];
 const contacts=ct?[]:arr(relay(r).breaker).filter(p=>Number.isFinite(p.ms)).sort((a,b)=>a.ms-b.ms);
 let contactText;
 if(!ct){
  const b=document.createElement("button");
  b.id="cabinet";b.title="打开设备剖面，联动当前回放时刻";
  b.innerHTML='<span class="engraving">FEEDER <i>/</i> 3D</span><strong>设备剖面</strong><span class="cbStatus"></span><span class="entry">三维回放 <svg viewBox="0 0 20 20"><path d="M4 16 16 4M4 4h12v12"/></svg></span><img alt="" src="./winding.png" draggable="false">';
  contactText=b.querySelector('.cbStatus');
  b.onclick=()=>showCabinet(r,T,lines,cursor,(i,eid)=>{if(eid>=0)jump(T[i],eid);else if(i!==cursor)jump(T[i])});
  $(".timeline").prepend(b);
 }
 const cv=$("#trace"), ctx=cv.getContext("2d"), slider=$("#seek"), visible=[true,true,true], names=all("[data-line] span");
 const pad=49, top=22, edge=12, bottom=24;
 let cursor=0, begin=0, end=n-1, pending=0, selected=-1, focused=null;
 const witness=ct&&r.phys.certificate?.witness, raw=ct&&hasRaw(w);
 let selectedWindow=null;
 let remote=false,showBand=true, mode=raw?"both":"center";
 const rawSample=(i,k)=>(remote?w.raw_y_A:w.raw_x_A)[i][k];
 const band=(i,k)=>ct&&mode!=="raw"&&showBand&&Number.isFinite(w.radius_A?.[i]?.[k])?Math.abs(w.radius_A[i][k]):0;
 const nearest=t=>nearestSample(T,t);
 function move(index){
   cursor=Math.max(0,Math.min(n-1,index));
   const range=end-begin;
   if(cursor<begin||cursor>end){begin=Math.max(0,Math.min(n-1-range,cursor-Math.floor(range/2)));end=begin+range;}
   if(selectedWindow&&(T[cursor]<selectedWindow.closed_ms||T[cursor]>selectedWindow.end_ms||(selectedWindow.end_is_open&&T[cursor]===selectedWindow.end_ms))){
    selectedWindow=null;measure?.setWindow?.(null);
    all(".windowSet button").forEach(x=>x.setAttribute("aria-pressed",String(x.id==="entire")));
   }
   slider.value=cursor;slider.setAttribute("aria-valuetext",ms(T[cursor]));
   if(!pending)pending=requestAnimationFrame(draw);
 }
 function sourceLink(e,i){
   const b=$("#chainSource"), a=relay(r);
   $(".timeBasis pre")?.remove();
   const row=e?.key?arr(a.chain).findIndex(v=>v.key===e.key):e?.id?arr(a.events).findIndex(v=>v.id===e.id&&v.ms===e.ms):-1;
   const w=e?.source==="wave"?q.windows.findIndex(v=>v.window===e.window):-1;
   const breaker=e?.source==="contact"&&arr(a.breaker).length;
   const label=row>=0?(e.key?"复算 ":"日志 ")+(e.key||e.id):w>=0?"第 "+e.window+" 个合位窗":breaker?"断路器状态":e?"事件来源":"保护证据";
   b.innerHTML="核对"+esc(label)+icon("arrow");
   b.onclick=()=>{
    if(e&&row<0&&w<0&&!breaker){
     const note=$(".timeBasis");note.open=true;
     note.insertAdjacentHTML("beforeend","<pre>"+esc("/chronology/events/"+i+"\n"+JSON.stringify(e,null,2))+"</pre>");
     note.scrollIntoView({block:"nearest"});note.querySelector("summary").focus({preventScroll:true});return;
    }
    select(active,w>=0?1:2);
    const target=w>=0?all(".contactWindows li")[w]:breaker?$("#breakerRows"):
     row>=0?$('[data-'+(e.key?"chain":"soe")+'-index="'+row+'"]'):$("#tabs [aria-pressed=true]");
    if(breaker&&target)target.open=true;
    target?.focus({preventScroll:true});target?.scrollIntoView({block:"center",inline:"nearest"});
   };
 }
 function jump(t,i=-1){
   selected=i;
   if(!ct)window.exposeEvent?.(i);
   for(const b of all("[data-index]"))b.setAttribute("aria-current",String(+b.dataset.index===i));
   if(q){
    sourceLink(events[i],i);
    if(i>=0&&(needsClock(q,events[i])||t<T[0]||t>T.at(-1))){
     $("#chainSource").click();return;
    }
   }
   move(nearest(t));
 }
 function focusInterval(s,t){
   focused=s;
   const padding=Math.max(20,.18*s.duration_ms);
   begin=nearest(Math.min(t,s.start_ms)-padding);end=nearest(Math.max(t,s.end_ms)+padding);
   if(end-begin<12){begin=0;end=n-1}
   jump(t);
 }
 slider.max=n-1;slider.oninput=()=>jump(T[+slider.value]);
 cv.onpointerdown=cv.onpointermove=e=>{
   if(e.type==="pointermove"&&!(e.buttons&1))return;
   const box=cv.getBoundingClientRect();
   const x=Math.max(0,Math.min(1,(e.clientX-box.left-pad)/(box.width-pad-edge)));
   jump(T[begin]+x*(T[end]-T[begin]));
 };
 all("[data-line]").forEach((b,i)=>b.onclick=()=>{
   if(visible[i]&&visible.filter(Boolean).length===1)return;
   visible[i]=!visible[i];b.setAttribute("aria-pressed",visible[i]);move(cursor);
 });
 all("[data-zoom]").forEach(b=>b.onclick=()=>{
   const k=+b.dataset.zoom, size=end-begin;
   if(!ct&&!k&&selectedWindow){
    selectedWindow=null;measure?.setWindow?.(null);
    all(".windowSet button").forEach(x=>x.setAttribute("aria-pressed",String(x.id==="entire")));
   }
   const range=k===0?n-1:Math.min(n-1,Math.max(12,k>0?Math.floor(size/2):size*2));
   begin=Math.max(0,Math.min(n-range-1,cursor-Math.round(range*(cursor-begin)/Math.max(size,1))));
   end=begin+range;move(cursor);
 });
 if(ct&&Array.isArray(w.y_A)){
  const choices=raw?[["both","叠看"],["raw","仅原始"],["center","仅重构"]]:[];
  $(".legend").insertAdjacentHTML("beforebegin",'<div class="traceKey">'+
   choices.map(([key,title])=>'<button data-trace="'+key+'" aria-pressed="'+(mode===key)+'">'+title+'</button>').join("")+
   (raw?'<small id="rawKey">原始折算</small>':"")+'<small id="centerKey">重构中心</small><small id="bandKey">电流范围</small></div>');
  function refresh(){
   lines=[0,1,2].map(k=>(remote?w.y_A:w.x_A).map((v,i)=>mode==="raw"?rawSample(i,k):v[k]));
   $(".chartHead h3").textContent=(remote?"对端":"本端")+(mode==="raw"?" CT 原始折算":mode==="both"?" CT 电流对照":" CT 重构电流");
   all("[data-trace]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.trace===mode));
   if(raw)$("#rawKey").hidden=mode==="center";
   $("#centerKey").hidden=mode==="raw";
   $("#centerKey").textContent=mode==="both"?"重构中心（读数）":"重构中心";
   $("#bandKey").hidden=mode==="raw"||!showBand;
   uncertainty.disabled=mode==="raw";
   uncertainty.setAttribute("aria-pressed",mode!=="raw"&&showBand);
   move(cursor);
  }
  all("[data-trace]").forEach(b=>b.onclick=()=>{mode=b.dataset.trace;refresh()});
  const button=document.createElement("button");button.textContent="看对端";button.setAttribute("aria-label","切换本端和对端");
  button.onclick=()=>{
   remote=!remote;
   button.textContent=remote?"看本端":"看对端";refresh();
  };
  const uncertainty=document.createElement("button");
  uncertainty.textContent="范围";uncertainty.setAttribute("aria-pressed","true");
  uncertainty.setAttribute("aria-label","显示电流范围和见证点");
  uncertainty.onclick=()=>{showBand=!showBand;refresh()};
  $(".zoom").prepend(button,uncertainty);
  refresh();
  function locate(t,phase){
   visible[phase]=true;all("[data-line]")[phase].setAttribute("aria-pressed","true");
   refresh();move(t);$(".ctGrid .plot").scrollIntoView({block:"start"});
   slider.focus({preventScroll:true});
  }
  function locateElement(i,t,phase){
   mode=i?"center":"raw";
   remote=false;button.textContent="看对端";
   locate(t,phase);
  }
  all("[data-peak]").forEach(b=>b.onclick=()=>locateElement(b.dataset.peak!=="raw",+b.dataset.point,+b.dataset.phase));
  mountPickup(r.phys,locateElement);
  window.mount87?.($("#map87"),r,locateElement,pickupRatio);
  if($("#locate"))$("#locate").onclick=()=>{
   showBand=true;if(mode==="raw")mode="both";
   locate(witness.t,witness.phase);
  };
 }
 function draw(){
  pending=0;
  const W=cv.clientWidth,H=cv.clientHeight,P=W-pad-edge,D=H-top-bottom;
  if(P<=0||D<=0)return;
  const d=Math.min(3,window.devicePixelRatio||1);
  if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=Math.round(W*d);cv.height=Math.round(H*d)}
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);
  const x=t=>pad+(t-T[begin])*P/Math.max(1e-12,T[end]-T[begin]);
  if(tracks)tracks(x,W,T[begin],T[end],T[cursor],selected);
  let peak=0;
  lines.forEach((ys,k)=>{if(visible[k])for(let i=begin;i<=end;i++)if(Number.isFinite(ys[i]))peak=Math.max(peak,Math.abs(ys[i])+band(i,k))});
  if(mode==="both")for(let k=0;k<3;k++)if(visible[k])for(let i=begin;i<=end;i++)peak=Math.max(peak,Math.abs(rawSample(i,k)));
  const mark=witness&&mode!=="raw"&&showBand&&visible[witness.phase]&&witness.t>=begin&&witness.t<=end;
  const markA=mark?(remote?witness.remote_A:witness.local_A):0;
  peak=Math.max(peak?peak*1.09:1,Math.abs(markA)/Math.max(.1,1-22/D));
  const scale=10**Math.floor(Math.log10(peak)),max=Math.ceil(peak/scale*4)*scale/4;
  const y=v=>top+D/2*(1-v/max);
  function segment(a,b,c,e,color){
   ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,e);ctx.stroke();
  }
  ctx.font='11px "Cascadia Mono",Consolas,"Microsoft YaHei UI",monospace';ctx.lineWidth=1;
  ctx.fillStyle="#a2a6af";ctx.textAlign="right";
  for(let i=-4;i<=4;i++){
   const v=i*max/4;
   segment(pad,y(v),W-edge,y(v),i?"#303238":"#585c64");
   if(i%2===0)ctx.fillText(Math.abs(v)<.001&&v!==0?v.toExponential(1):String(+v.toPrecision(3)),pad-8,y(v)+4,pad-7);
  }
  const ticks=Math.max(1,Math.floor(P/106));
  for(let j=0;j<=ticks;j++){
   const t=T[begin]+(T[end]-T[begin])*j/ticks;
   segment(x(t),top,x(t),H-bottom,"#303238");
   ctx.textAlign=j===ticks?"right":j===0?"left":"center";
   ctx.fillText(fmt(t,2)+(j===ticks?" ms":""),x(t),H-5,P/ticks*.63);
  }
  if(focused&&focused.end_ms>=T[begin]&&focused.start_ms<=T[end]){
   const l=Math.max(pad,x(focused.start_ms)), h=Math.min(W-edge,x(focused.end_ms));
   const tint=focused.sustained?"#6fdcca":"#ffab68";
   ctx.fillStyle=tint+"23";ctx.fillRect(l,top,Math.max(2,h-l),D);
   ctx.fillStyle=tint;ctx.fillRect(l,top,Math.max(2,h-l),3);
  }
  measure?.paint({ctx,cursor,begin,end,x:i=>x(T[i]),top,bottom:H-bottom});
  let prev=-100;
  for(const [k,e] of events.entries()){
   if(e.ms<T[begin]||e.ms>T[end]||q&&(needsClock(q,e)||k!==selected&&e.source==="soe"&&!e.first))continue;
   const pos=x(e.ms);
   if(k!==selected&&(pos-prev<49||(selected>=0&&Math.abs(x(events[selected].ms)-pos)<49)))continue;
   const color=k===selected?"#ffffff":e.kind==="trip"?"#ffbe71":"#afb1b9";
   ctx.fillStyle=color;ctx.textAlign=pos>W-52?"right":"left";
   ctx.fillText(e.source==="soe"?"SOE"+(eventKind.get(e.kind)||""):eventLabels[e.kind]||eventKind.get(e.kind)||"事件",pos,14,47);
   ctx.setLineDash([3,4]);segment(pos,top,pos,H-bottom,color+"85");ctx.setLineDash([]);
   prev=pos;
  }
  lines.forEach((ys,k)=>{
    names[k].textContent=amp(ys[cursor]);names[k].title=ct?(mode==="raw"?"原始折算":"重构中心 · 半宽 "+amp(w.radius_A?.[cursor]?.[k])):"";
    if(!visible[k])return;
    if(ct&&mode!=="raw"&&showBand&&w.radius_A?.length===n){
     ctx.beginPath();
     for(let i=begin;i<=end;i++)ctx.lineTo(x(T[i]),y(ys[i]+band(i,k)));
     for(let i=end;i>=begin;i--)ctx.lineTo(x(T[i]),y(ys[i]-band(i,k)));
     ctx.closePath();ctx.fillStyle=colors[k]+"29";ctx.fill();
    }
    ctx.strokeStyle=colors[k];ctx.lineWidth=1.55;ctx.lineJoin="round";
    if(mode==="both"){
     ctx.beginPath();ctx.setLineDash([5,4]);ctx.globalAlpha=.77;
     for(let i=begin;i<=end;i++)ctx.lineTo(x(T[i]),y(rawSample(i,k)));
     ctx.stroke();ctx.globalAlpha=1;ctx.setLineDash([]);
    }
    ctx.beginPath();if(mode==="raw")ctx.setLineDash([5,4]);
    let drawing=false;
    function append(i){if(drawing)ctx.lineTo(x(T[i]),y(ys[i]));else ctx.moveTo(x(T[i]),y(ys[i]));drawing=true}
    // Preserve extrema at dense zoom levels. Nonfinite points always break a segment.
    for(let i=begin;i<=end;){
      if(!Number.isFinite(ys[i])){drawing=false;i++;continue}
      let low=i,high=i;
      const col=Math.floor(x(T[i]));
      i++;
      if(end-begin>P*3)while(i<=end&&Number.isFinite(ys[i])&&Math.floor(x(T[i]))===col){
       if(ys[i]<ys[low])low=i;if(ys[i]>ys[high])high=i;i++;
      }
      append(Math.min(low,high));if(low!==high)append(Math.max(low,high));
    }
    ctx.stroke();ctx.setLineDash([]);
  });
  ctx.lineWidth=1.1;segment(x(T[cursor]),top,x(T[cursor]),H-bottom,"#f0f6fbc9");
  lines.forEach((ys,k)=>{
    if(visible[k]&&Number.isFinite(ys[cursor])){
     ctx.beginPath();ctx.arc(x(T[cursor]),y(ys[cursor]),3.8,0,Math.PI*2);
     ctx.fillStyle=colors[k];ctx.fill();ctx.strokeStyle="#18191c";ctx.stroke();
    }
  });
  if(raw){
   $("#sampleTime").textContent=ms(T[cursor])+" · 第 "+(cursor+1)+" 点";
   for(const [side,before,after] of [[0,w.raw_x_A,w.x_A],[1,w.raw_y_A,w.y_A]]){
    for(let k=0;k<3;k++){
     const a=before[cursor][k],b=after[cursor][k];
     [a,b,b-a].forEach((v,j)=>$("#val"+side+k+j).textContent=fmt(v,3));
    }
   }
  }
  if(ct)$("#proofValue").hidden=!mark;
  if(mark){
   const pos=x(T[witness.t]),v=y(markA);
   $("#proofValue").textContent="○ "+(remote?"对端":"本端")+" "+ "ABC"[witness.phase]+" 相见证  "+amp(markA)+"   ·   第 "+(witness.t+1)+" 点";
   ctx.beginPath();ctx.arc(pos,v,6,0,Math.PI*2);
   ctx.strokeStyle=colors[witness.phase];ctx.lineWidth=2.8;ctx.stroke();
   ctx.beginPath();ctx.arc(pos,v,8,0,Math.PI*2);ctx.strokeStyle="#fff";ctx.lineWidth=1;ctx.stroke();
  }
  if(contactText){
   const {position,conflict}=contactAt(contacts,T[cursor]);
   contactText.textContent=conflict?"接点冲突 · 待核":({closed:"断路器合位",open:"断路器分位",unknown:"接点未确认"})[position];
  }
  $("#readout").textContent=(end-begin<n-1?"局部 · ":"")+ms(T[cursor]);$("#extent").textContent=(!ct&&n<r.record?.n?"预览 ":"第 ")+fmt(cursor+1,0)+" / "+fmt(n,0)+" 点";
 }
 const measure=ct?null:window.createCaliper({r,T,lines,cv,move:i=>jump(T[i]),focusInterval:(lo,hi)=>{
   focused=null;
   const span=Math.min(n-1,Math.max(12,Math.ceil((hi-lo)*1.15)));
   begin=Math.max(0,Math.min(n-1-span,Math.floor((lo+hi-span)/2)));end=begin+span;move(cursor)
 }});
 const watch=new ResizeObserver(()=>move(cursor));watch.observe(cv);
 chart={jump,focusInterval,
  snapshot:()=>ct?null:{index:cursor,ms:T[cursor],amps:lines.map(y=>y[cursor]),event:selected>=0&&events[selected]&&(!q||!needsClock(q,events[selected]))&&events[selected].ms>=T[0]&&events[selected].ms<=T.at(-1)&&nearest(events[selected].ms)===cursor?events[selected]:null},
  window:(lo,hi,i,w=null)=>{
    selectedWindow=w;measure?.setWindow?.(w);
    focused=null;
    begin=nearest(lo); end=nearest(hi);
    if(w){if(T[begin]<lo)begin++;if(T[end]>hi||(w.end_is_open&&T[end]===hi))end--}
    if(end-begin<1){
     begin=0;end=n-1;selectedWindow=null;measure?.setWindow?.(null);
     notify("所选窗口内不足两个样点，请核对原始记录。");return false;
    }
    if(i>=0)chart.event(i);else jump(T[begin]);
    return true;
  },
  event:i=>jump(events[i].ms,i),destroy:()=>{measure?.destroy();watch.disconnect();cancelAnimationFrame(pending)}};
 let first=events.findIndex(e=>e.kind==="start"&&(!q||e.source==="calc"&&e.ms>=T[0]&&e.ms<=T.at(-1)));
 if(q){
  $("#chronogram").onclick=ev=>{
   const marker=ev.target.closest("[data-locate]");if(!marker)return;
   const i=+marker.dataset.locate;
   chart.event(i);
   const row=$('.chronology [data-index="'+i+'"]');
   if(row)row.parentElement.scrollTop=row.offsetTop-row.parentElement.clientHeight/2+row.clientHeight/2;
  };
  $("#chainSource").onclick=()=>select(active,2);
  if(first<0)first=events.findIndex(e=>!needsClock(q,e)&&e.ms>=T[0]&&e.ms<=T.at(-1)&&!e.kind.startsWith("initial_"));
 }else if(first<0&&events.length)first=0;
 if(first>=0)chart.event(first);else move(witness?.t??Math.floor(n/2));
 if(!ct&&T[n-1]-T[0]>1600&&n===r.record?.n){
  if(!events.length){
    let largest=0;
    for(let j=0;j<n;j++)for(const ys of lines)if(Math.abs(ys[j])>largest){largest=Math.abs(ys[j]);cursor=j}
  }
  const from=Math.max(T[0],Math.min(T[n-1]-220,T[cursor]-110));
  begin=nearest(from);end=nearest(from+220);
  if(end-begin<12){begin=0;end=n-1}
  move(cursor);
 }
}

let pristine;
const fresh=()=>({deadline:120,noise:0,bus:"",override:""});
const ignoredText=n=>"已忽略 "+n+" 个其他格式文件";
// Browsers include the selected folder itself in webkitRelativePath. Only retain its subdirectories.
const relativeDir=f=>(f.webkitRelativePath||"").split("/").slice(1,-1).join("/");
async function run(files,opts=fresh(),base=null,ignored=base?.ignored||0){
 if(inflight)return;
 if(files.length||base)return notify("请在本机版中导入录波或重算定值。");
 const key=opts.demo||"example", ids={"example": "c202612230000022", "pairs": "d202612240000001", "contrasts": "d202612240000002", "units": "d202612240000003", "osc": "d202612240000004"};
 const origin=batch,onProject=document.body.classList.contains("projectOn");
 inflight=true;
 const start=performance.now();
 $("#busy").hidden=false;$(".shell").inert=true;
 $("#progress").textContent=files.length?"正在分析 "+files.length+" 个文件"+(ignored?"，"+ignoredText(ignored):""):"正在载入演示案例";
 const update=()=>{$("#clock").textContent=fmt((performance.now()-start)/1000,1)+" s　/　限时 "+opts.deadline+" s"};
 update();const pulse=setInterval(update,300);
 for(const b of all(".top nav button"))b.disabled=true;
 try{
  const resp=await fetch("./out/"+ids[key]+"/review.json");
  const payload=await resp.json();
  if(!resp.ok||payload.error)throw new Error(payload.error||"本地复核服务返回错误");
  if(!/^[0-9a-f]+$/i.test(payload.run)||!arr(payload.cases).length)throw new Error("未生成可用复核批次，请检查输入。");
  try{
    const receipt=await fetch("./out/"+payload.run+"/receipt.json",{cache:"no-store"});
    if(receipt.ok)payload.receipt=await receipt.json();
  }catch{}
  const latest={...payload,files,opts,ignored};
  paired=base&&sameInputs(base,latest)?{before:base,after:latest}:null;
  const id=paired?current().id:undefined;
  if(key==="example"&&!pristine)pristine=latest;
  saved[key]=latest;activate(key,id,key==="pairs"?4:key==="osc"?3:key==="units"?2:key==="contrasts"?1:0);
  if(base&&!paired)notify("原文件指纹缺失或批次内容已改变。已清空对照，仅显示本次结果。");
 }catch(e){
  notify((base?"重算未完成，当前仍显示上次结果。":"")+(ignored?ignoredText(ignored)+"。":"")+(e.message||"请检查本地服务"));
  if(!batch)$("#panel").innerHTML=body("本次尚未取得复核结果",'<p>'+esc(e.message)+'</p><p class="muted">请检查网络连接。</p><button id="retry">重新载入演示</button>');
 }finally{
  clearInterval(pulse);$("#busy").hidden=true;$(".shell").inert=false;inflight=false;
  for(const b of all(".top nav button"))b.disabled=false;
  $("#notes").disabled=$("#download").disabled=!batch;
  if(origin!==batch&&batch&&(onProject||!$("#welcome").hidden)){window.dismissStart();window.showLaunch()}
 }
}
function receive(input){return notify("请在本机版中导入录波。");
 if(!input.length||inflight)return;
 $("#wError").textContent="";
 const files=Array.from(input).filter(f=>/\.(cfg|dat|csv|json|e2p|epz)$/i.test(f.name)||/_(events|soe)\.txt$/i.test(f.name));
 const ignored=input.length-files.length;
 const reject=msg=>notify((ignored?ignoredText(ignored)+"。":"")+msg);
 if(!files.length)return reject("未找到录波或配套文件。TXT 事件表请命名为 案名_events.txt 或 案名_soe.txt。");
 if(files.reduce((sum,f)=>sum+f.size,0)>150*1024*1024)return reject("单批超过 150 MiB，请改用命令行批量运行。");
 const paths=new Set(files.map(f=>(relativeDir(f)+"/"+f.name).toLowerCase()));
 if(paths.size!==files.length)return reject("同一目录有重名文件。不同目录含同名文件时，请选择共同的上级文件夹。");
 if(!$("#welcome").hidden&&files.length===1&&/\.(cfg|dat)$/i.test(files[0].name)){
  const file=files[0].name,other=file.slice(0,-3)+(/cfg$/i.test(file)?"dat":"cfg");
  return reject("还缺 "+other+"。请按住 Ctrl，同时选中 "+file+" 和 "+other+"。");
 }
 master(false);run(files,fresh(),null,ignored);
}
const scopeLabels={applied:"已载入",unchanged:"沿用原案定值",rejected:"未通过定值核验",timeout:"超时未核"};
function settingReceipt(group,r){
 const s=group.setting_scope;
 if(!s)return "";
 const c=s.counts;
 return '<div class="settingReceipt'+(c.rejected||c.timeout?' warn':'')+'"><strong>'+esc(s.kind==="case"?"单案":"同回路")+' · '+esc(s.target)+'</strong>'+
  [["载入",c.applied],["沿用",c.unchanged],["拒绝",c.rejected],["超时",c.timeout]].map(([label,n])=>'<span>'+label+' <b>'+esc(n)+'</b></span>').join("")+
  '<span>复算后本案 · '+esc(scopeLabels[r.setting_state]||"待核")+'</span></div>';
}
function targetPlan(){
 $("#problem").textContent="";
 const mode=$("#settingPlan input:checked").value, raw=$("#override").value.trim();
 const n=items().length;
 let obj;
 try{obj=JSON.parse(raw)}catch{}
 const bay=typeof obj?.bay==="string"?obj.bay:"";
 const found=bay?items().filter(x=>x.record?.station===bay).length:0;
 let status="", fields={},problem="";
 if(!raw)status="未填写定值。全部 "+n+" 案按原文件复跑。";
 else if(!obj||typeof obj!=="object"||Array.isArray(obj))status="请检查定值 JSON。";
 else if(mode==="case"){
  fields.case_id=current().id;
  status="<b>"+esc(current().id)+"</b> · 仅向本案提交，另 "+(n-1)+" 案沿用文件定值。";
  if(bay&&bay!==current().record?.station)status+=' <span class="warning">定值回路与当前录波不一致，核验失败时拒绝替换。</span>';
 }else if(mode==="bay"){
  if(!bay.trim())problem="同一回路需要定值 JSON 中的 bay。";
  else{
   fields.bay=bay;
   status="<b>"+esc(bay)+"</b> · 已读录波中 "+found+" 案同名，含其他子目录。以本次 CFG 校验为准。";
   if(!found)status+=' <span class="warning">未看到匹配回路。</span>';
  }
 }else{
  status='<span class="warning">向全部 '+n+' 案提交。</span> '+(bay?'回路不符的录波将标为待核。':'没有指定 bay，将尝试替换整批对应定值。');
 }
 $("#planReadout").innerHTML=(problem?'<span class="warning">'+esc(problem)+'</span>':status)+($("#noise").valueAsNumber>0?' <span class="warning">噪声对整批生效。</span>':'');
 return {fields,problem};
}
$("#settingPlan").onchange=targetPlan;
$("#noise").addEventListener("input",targetPlan);
function editStages(){
 targetPlan();
 const config=$("#override"), target=$("#stageFields");
 target.replaceChildren();
 try{
   const obj=JSON.parse(config.value);
   const stages=[...arr(obj?.stages??obj?.settings?.stages),...arr(obj?.earth_stages??obj?.settings?.earth_stages)];
   stages.forEach((s,i)=>{
     const second=s.curve==="DT"?"delay_ms":"tms";
     const row=document.createElement("div");row.className="three";
     row.innerHTML='<strong>'+esc(s.id)+' · '+esc(s.curve)+'</strong>';
     const units=s.ip_unit==="pu"||s.ip_unit==="primary_A";
     const reading=units?["ip_value",s.ip_unit==="pu"?"启动值 pu":"一次电流 A"]:["ip_A","启动电流 A"];
     const conversion=document.createElement("small");
     const showAmps=()=>{
       const value=s.ip_value, ct=s.ct_secondary_A/s.ct_primary_A;
       const out=value*ct*(s.ip_unit==="pu"?s.base_primary_A:1);
       conversion.textContent=Number.isFinite(out)&&out>0?"约 "+fmt(out,8)+" A 二次":"请核对电流与基准";
     };
     if(units){showAmps();row.querySelector("strong").append(conversion)}
     for(const [k,title] of [reading,[second,second==="delay_ms"?"动作延时 ms":"时间倍率 TMS"]]){
       const label=document.createElement("label");label.textContent=title;
       const input=document.createElement("input");input.type="number";input.step="any";input.min=0;input.value=s[k]??"";input.required=true;
       input.setAttribute("aria-label",s.id+" "+title);
       input.oninput=()=>{s[k]=input.valueAsNumber;if(units)showAmps();config.value=JSON.stringify(obj,null,2)};
       label.append(input);row.append(label);
     }
     target.append(row);
   });
 }catch{}
}
function fill(opts){
 for(const k of Object.keys(fresh()))$("#"+k).value=opts[k];
 $("#problem").textContent="";
 $("#scopeCase").checked=true;
 if(opts.bay)$("#scopeBay").checked=true;
 if(opts.override&&!opts.case_id&&!opts.bay)$("#scopeAll").checked=true;
 if(opts.case_id&&opts.case_id!==current().id)$("#override").value="";
 editStages();
}
function showEdit(){return notify("定值重算请使用本机版。");
 if(!batch)return notify("先导入录波或载入演示案例。");
 $("#editScope").textContent="从原文件重算整批 "+items().length+" 案。范围只控制定值，噪声与通道选择对整批生效。"+(paired?"以当前显示的"+viewName()+"结果为对照。":"源文件保持不变。");
 fill(batch.opts);$("#copyStages").disabled=!current().record?.station||(!editable(current())&&!current().phys?.window?.settings);
 $("#settings").showModal();$("#settings").scrollTop=0;
}
$("#adjust").onclick=showEdit;
$("#dismiss").onclick=()=>$("#settings").close();
$("#restore").onclick=()=>fill(fresh());
$("#copyStages").onclick=()=>{
 const r=current();
 $("#override").value=JSON.stringify({bay:r.record.station,settings:originalUnits(r)||undefined,phys_settings:r.phys?.window?.settings},null,2);
 editStages();
};
$("#override").oninput=editStages;
$("#recalc").onsubmit=e=>{
 e.preventDefault();
 const opts={deadline:$("#deadline").valueAsNumber,noise:$("#noise").valueAsNumber,bus:$("#bus").value.trim(),override:$("#override").value.trim()};
 if(opts.override){
  try{
    const obj=JSON.parse(opts.override);
    if(!obj||typeof obj!=="object"||Array.isArray(obj))throw Error("需要以对象填写定值");
  }catch(ex){$("#problem").textContent="无法读取定值 JSON。"+ex.message;return}
 }
 const plan=targetPlan();
 if(plan.problem){$("#problem").textContent=plan.problem;return}
 Object.assign(opts,plan.fields);
 $("#settings").close();run(batch.files,opts,batch);
};
$("#menu").onclick=()=>{$("#studio")?.close();master(!document.body.classList.contains("open"))};
$("#hide").onclick=$("#shade").onclick=()=>master(false);
$("#files").disabled=$("#directory").disabled=true;
$("#import").onclick=$("#drop").onclick=()=>$("#files").click();
$("#importFolder").onclick=()=>{
 if(!("webkitdirectory" in $("#directory")))return notify("当前浏览器不支持文件夹选择，请用批量导入选择文件。");
 $("#directory").click();
};
$("#directory").onchange=$("#files").onchange=e=>{receive(e.target.files);e.target.value=""};
$("#query").oninput=caseList;
$("#pairs").onclick=()=>{if(saved.pairs)activate("pairs",undefined,4);else run([],{...fresh(),demo:"pairs"})};
$("#osc").onclick=()=>{if(saved.osc)activate("osc",undefined,3);else run([],{...fresh(),demo:"osc",bus:"1"})};
$("#example").onclick=()=>{if(saved.example)activate("example");else run([])};
$("#local").onclick=()=>{if(saved.local)activate("local");else $("#files").click()};
document.addEventListener("keydown",e=>{if(e.key==="Escape")master(false)});
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 const d=b.dataset;
 if("compareTiming" in d)return window.askReview("按整段和逐相计时，首启、首动有何差异？");
 if("filter" in d){filter=d.filter;caseList()}
 else if("case" in d){ticket=null;select(+d.case,source==="pairs"?4:source==="osc"?3:source==="units"?2:source==="contrasts"?1:0)}
 else if(b.id==="unitExample")run([],{...fresh(),demo:"units"});
 else if(b.id==="contrasts")run([],{...fresh(),demo:"contrasts"});
 else if(b.id==="normalCase"){saved.example=pristine;activate("example","01_reclose",1)}
 else if(b.id==="caseChecks"){
  if(!("return" in d)){scopeCase=true;step=0;ticket=null}
  select(active,5);
  $(".checks").scrollIntoView({block:"nearest"});
  ($(".checkRows [aria-current=true]")||$(".checkScope [aria-pressed=true]")).focus({preventScroll:true});
 }
 else if("scope" in d){scopeCase=d.scope==="case";step=0;ticket=null;refreshQueue(b)}
 else if("stage" in d){step=+d.stage;refreshQueue(b)}
 else if("issue" in d)pickIssue(b);
 else if("saveCheck" in d&&ticket)window.saveQuestion(ticket);
 else if("proof" in d||"at" in d)openEvidence("at" in d);
 else if("page" in d){
  if(+d.page===5){scopeCase=false;step=0;ticket=null}
  select(active,+d.page);
 }
 else if("pulse" in d)pulsePoint(b,d.pulse);
 else if(b.matches(".pulseGraph"))pulsePoint(b,"graph",e);
 else if("intervalMs" in d)intervalJump(b);
 else if("index" in d)chart?.event(+d.index);
 else if((d.view==="before"||d.view==="after")&&paired){
  const chosen=paired[d.view];
  if(chosen!==batch||"ms" in d)activate(source,current().id,"ms" in d?0:tab,chosen);
  if("ms" in d){
   const j=d.calc?arr(current().chronology?.events).findIndex(x=>x.source==="calc"&&x.key===d.calc&&x.ms===+d.ms):-1;
   if(j>=0)chart?.event(j);else chart?.jump(+d.ms);
   $(".plot")?.scrollIntoView({block:"start"});
  }
 }
 else if("ms" in d){select(active,0);chart?.jump(+d.ms);$(".plot")?.scrollIntoView({block:"nearest"});$("#seek")?.focus({preventScroll:true})}
 else if(b.id==="editUnits"){showEdit();$("#copyStages").click()}
 else if("edit" in d)showEdit();
 else if(b.id==="retry")run([]);
});
$("#exports").onclick=()=>$("#exports").hidePopover();
document.addEventListener("dragover",e=>{e.preventDefault();if(!inflight&&!$("dialog[open]")&&e.dataTransfer.types.includes("Files"))$("#drag").hidden=false});
document.addEventListener("dragleave",e=>{if(!e.relatedTarget)$("#drag").hidden=true});
document.addEventListener("drop",e=>{
 e.preventDefault();$("#drag").hidden=true;
 if(inflight||$("dialog[open]"))return;
 if(Array.from(e.dataTransfer.items||[]).some(item=>item.webkitGetAsEntry?.()?.isDirectory))
  return notify("请点“打开文件夹”导入整个目录。拖放仅支持文件。");
 receive(e.dataTransfer.files);
});
// First load may reuse the verified original example. User inputs always go to /run.
async function readExample(){
 if(pristine?.preview)return pristine;
 try{
   const reply=await fetch("./out/c202612230000022/review.json",{cache:"no-store"});
   if(reply.ok&&reply.status===200){
     const record=await reply.json();
     const receipt=await fetch("./out/"+record.run+"/receipt.json",{cache:"no-store"});
     if(receipt.ok)return {...record,files:[],opts:fresh(),ignored:0,receipt:await receipt.json(),preview:true};
   }
 }catch{}
}
async function firstView(fromStart=false){
 $("#busy").hidden=false;$("#progress").textContent="读取内置录波";$(".shell").inert=true;
 for(const b of all(".top nav button"))b.disabled=true;
 const payload=await readExample();
 if(!payload&&fromStart){
  $("#busy").hidden=true;$(".shell").inert=false;
  for(const b of all(".top nav button"))b.disabled=false;
  return notify("无法读取示例。请检查网络连接后重试。");
 }
 if(!payload)await run([]);
 else{
  pristine=saved.example=payload;
  activate("example");
  if(fromStart)window.dismissStart();
  $("#busy").hidden=true;$(".shell").inert=false;
  for(const b of all(".top nav button"))b.disabled=false;
 }
 if(fromStart||!batch)return;
 if(!["#guide","#batch","#studio"].includes(location.hash)&&window.showLaunch){
  window.showLaunch();return;
 }
 $("#cabinet")?.click();
 if(location.hash==="#guide")$("#guide").click();
 if(location.hash==="#batch")$('[data-workspace="board"]').click();
}
document.addEventListener("DOMContentLoaded",()=>{
 if(!location.hash||location.hash==="#start"){
  window.showStart();document.body.classList.remove("loadingDesk");
 }else firstView().finally(()=>document.body.classList.remove("loadingDesk"));
},{once:true});
