"use strict";
// Deterministic queries. All citations point to the selected review.json case.
const delayBand=(x,d)=>[x.before_ms,x.through_ms,x.any_ms,Infinity].findIndex(v=>v!=null&&d<=v+x.epsilon_ms);
const delayStates=["先动作","同时动作","后动作","窗内无动作"];
const topics=[
 ["首发与动作","哪一段先动作？"],["冲突与待核","为什么需要复核？"],["接点时序","断路器何时分合？"],
 ["故障与采样","能确定故障相别吗？"],["定值试算","有哪些定时限可以试算？"],["CT 与反例","Z3 给出了什么证据？"]
];
// Link a compound trip question to source records. No inference by nearest time.
function tripQuery(text){
 const q=text.normalize("NFKC").toUpperCase().replace(/\s/g,"");
 if(/[RLDEGST]\d{1,10}|CT饱和|重构|差动|Z3|试算|设为|调整|改为|出厂|铭牌|序列号|厂家|下发|写入/.test(q))return false;
 const command=/跳闸|跳开|首跳|分闸令|分断(?:命令|指令)|分闸命令|跳令|首动|首个动作|动作|保护出口|先跳|发跳|跳脱|跳了|跳的|切除|首发/.test(q);
 const log=/SOE|日志|事件|报文|记录|台账|留痕|时标|时间戳|对得上|对上|对应|吻合|对齐|匹配/.test(q);
 const contact=/断路器|接点|触点|开关|分位|合位|变位|分闸|合闸|位置|反馈|分合|分开|回执|52[AB]/.test(q);
 return (command&&(log||contact))||(log&&contact&&/首|最早|第一|随后|之后|后来|链|跳|核对/.test(q))||/跳闸链|跳闸证据|首跳|首次跳闸|最早跳闸/.test(q);
}
function uniqueLog(r,ids,e,rows){
 const b=relay(r);
 return r.status==="consistent"&&b.status==="consistent"&&b.code==="unique"&&!r.alignment_required&&
   ids.length===1&&ids[0]===e.event_id&&rows.length===1&&rows[0].kind===e.kind&&
   arr(b.chain).filter(x=>x.event_id===e.event_id).length===1;
}
function tripProof(r,q){
 const b=relay(r),logs=arr(b.events),contacts=arr(b.breaker),lines=[];
 const text=q.normalize("NFKC").toUpperCase().replace(/\s/g,"");
 const stage=text.match(/I0?>{1,3}(?!>)/)?.[0];
 const seq=/第二次跳|第2次跳|第二个跳|第二个动作|第2个动作/.test(text);
 const last=/最后(?:发出|一|的|一次|跳|动作)|末次|末笔|末尾倒查/.test(text);
 const phase=text.match(/([ABC])相/)?.[1];
 const useGround=!stage&&/接地|零序/.test(text);
 const afterOpen=/(?:分闸|跳开|分位|断开)(?:之|以)?后/.test(text);
 const beforeClose=/(?:重合闸?|重新合闸?|合回去|再合闸?)(?:之|以)?前/.test(text);
 const afterClose=/(?:重合(?:闸)?|再合|重新合|合回去|合位)(?:成功|恢复|重新合上|上|完成)?(?:(?:以|之)?后|算起|开始)|第[二2](?:次|个)?(?:合位|合闸|窗)|再跳|再次跳|二次跳|跳闸后重合又/.test(text);
 const gap=afterOpen&&beforeClose;
 const range=text.match(/(\d+(?:\.\d+)?)(?:MS|毫秒)?(?:至|~|到|—|-)(\d+(?:\.\d+)?)(?:MS|毫秒)/);
 const bounds=range?[+range[1],+range[2]]:null;
 // Apply the scope before picking an extremum. Do not fall back to the first event in the case.
 const valid=contacts.every((x,i)=>Number.isFinite(x.ms)&&(!i||contacts[i-1].ms<x.ms)&&["closed","open"].includes(x.state));
 const firstOpen=valid?contacts.find((x,i)=>i>0&&x.state==="open"&&contacts[i-1].state==="closed"):null;
 const firstClose=firstOpen?contacts.find(x=>x.ms>firstOpen.ms&&x.state==="closed"):null;
 const second=afterClose&&!gap;
 const outside=/第(?:[三四五六七八九十]|[3-9]|\d\d+)(?:个|次)?(?:跳|合位|合闸|窗|动作)|倒数|之前的|昨晚|今天|昨天/.test(text)||
  (/\d(?:MS|毫秒|秒)/.test(text)&&!range)||(bounds&&bounds[0]>bounds[1])||
  (afterOpen&&!firstOpen)||(beforeClose&&!firstClose)||(second&&!firstClose)||
  /(?:第[一二12]次)?(?:分闸|合闸|重合|跳开)(?:以|之)?前/.test(text)&&!beforeClose;
 const name=join([gap?"分闸至重合间隙":second?"重合后":afterOpen?"首次分闸后":beforeClose?"首次重合前":"",
  bounds&&ms(bounds[0])+" 至 "+ms(bounds[1]),stage||useGround&&"零序",phase&&phase+" 相",last?"末次跳闸":seq?"第二个动作时刻":""]);
 const trips=outside?[]:arr(b.chain).filter(e=>e.kind==="trip"&&Number.isFinite(e.ms)&&
   (!second||e.ms>=firstClose.ms&&e.window===2)&&(!afterOpen||e.ms>firstOpen.ms)&&(!beforeClose||e.ms<firstClose.ms)&&
   (!bounds||e.ms>=bounds[0]&&e.ms<=bounds[1])&&
   (!phase||String(e.phase||"").includes(phase))&&(!stage||e.stage===stage)&&(!useGround||/^I0>/.test(e.stage)));
 const times=[...new Set(trips.map(e=>e.ms))].sort((x,y)=>x-y);
 const time=last?times.at(-1):times[seq?1:0];
 const hits=trips.filter(e=>e.ms===time);
 const result=(title,note,status,sections)=>{
  const excluded=[...new Set(text.match(/剩余寿命|寿命|姓名|住址|电话号码|检修费用|采购价格|身份证|工号|联系方式|个人资料/g)||[])];
  if(excluded.length)note+=" 本案没有“"+excluded.join("、")+"”的取证依据，该部分无法确认。";
  const a=traceAnswer(r,{question:q,topic:0,title,note,lines,tripProof:{status,sections,excluded}});
  for(const p of ["/relay/code","/relay/status","/alignment_required","/relay/hall","/relay/breaker"])
   if(traceValue(r,p)!=null)a.context.push(p);
  a.criterion="按复算时刻保留并列项。日志使用原时标，接点只说明观测到的位置变化。";
  return a;
 };
 if(!hits.length){
  if(r.reason)lines.push({path:"/reason",title:"原案记录",text:r.reason,page:2});
  if(outside)return result("当前问法超出可选范围","请用复算编号查询该次动作，或到保护证据页逐条核对。","unavailable",[]);
  return result("没有可核实的"+(name||"首动")+"记录","未找到对应的复算跳闸时刻。不能从日志或开关位置反推跳闸。","unavailable",[]);
 }
 const sections=[],matched=new Set(),candidates=new Set(),inspect=new Set(),otherPhase=new Set();
 let certain=true;
 for(const e of hits){
  const path="/relay/chain/"+b.chain.indexOf(e);
  lines.push({path,title:join([e.key,e.stage,e.phase&&e.phase+" 相"]),text:join(["复算动作",ms(time),e.window&&"合位窗 "+e.window]),page:2,at:time});
  const ids=[...new Set([e.event_id,...arr(e.candidates)].filter(id=>id!=null))];
  const linked=logs.filter(v=>ids.includes(v.id));
  const bound=uniqueLog(r,ids,e,linked);
  if(!bound)certain=false;
  for(const row of linked)(bound?matched:candidates).add(row);
  // An unpaired record can be counterevidence. Never pair by proximity.
  if(!linked.length&&e.stage){
   for(const v of logs)if(v.kind==="trip"&&v.stage===e.stage){
    if((v.phase||"")===(e.phase||""))inspect.add(v);
    else if(b.code==="unsupported"){
     inspect.add(v);
     otherPhase.add(v);
    }
   }
  }
 }
 if(matched.size!==hits.length)certain=false;
 const conflicts=b.code==="infeasible"||b.code==="unsupported"||r.status==="conflict";
 const records=[...new Set([...matched,...candidates,...inspect])];
 const state=certain?"matched":conflicts?"conflict":r.alignment_required?"clock":records.length?"candidate":"missing";
 const label={matched:"日志唯一对应",conflict:"日志冲突",clock:"时标待核",candidate:"日志待核",missing:"缺少可配对日志"}[state];
 const mark=hits.length>1?join([name,hits.length+" 项并列首动"]):name||"首个跳闸";
 sections.push({label:mark,value:ms(time),detail:hits.map(e=>join([e.key,e.stage,e.phase])).join("、"),start:0});
 const logStart=lines.length;
 for(const v of records){
  const role=certain?"匹配日志":otherPhase.has(v)?"相别字段不符，未配对":inspect.has(v)?"同段排查，未配对":"候选日志";
  lines.push({path:"/relay/events/"+logs.indexOf(v),title:role+" "+v.id,text:join(["原始 SOE",v.stage,v.phase&&v.phase+" 相",ms(v.ms)]),page:2});
 }
 sections.push({label,value:records.length>1?records.length+" 条记录":records.length?ms(records[0].ms):"未确认",
  detail:records.length?records.map(v=>v.id).join("、"):"请核对日志覆盖范围",start:records.length?logStart:null});
 const index=valid?contacts.findIndex((x,i)=>i>0&&x.ms>time&&contacts[i-1].state!==x.state):-1;
 const after=contacts[index],position=after?.state==="open"?"分位":"合位";
 const contactText=!valid?"接点时序待核":!after?"未见后续变位":"随后记录"+position;
 sections.push({label:contactText,value:after?ms(after.ms):"未知",detail:after?"接点 "+(index+1):"不可用跳令代替",start:after?lines.length:null});
 if(after)lines.push({path:"/relay/breaker/"+index,title:"随后首个变位 · "+position,text:ms(after.ms),page:0,at:after.ms});
 const note=certain?"复算与原始 SOE 可唯一对应。":(r.reason||b.reason||"")+" "+(otherPhase.size?"同段日志有相别字段不符，不能配对。":"保留疑点，不认定配对。");
 return result(mark+" · "+label,note+(after?" 接点只作时序对照。":" "+contactText+"，分合位置变化未确认。"),state,sections);
}
function tripBoard(proof){
 return '<div class="tripBoard" role="group" aria-label="三处独立来源" data-state="'+proof.status+'">'+proof.sections.map((x,i)=>
  '<button type="button" '+(x.start==null?'disabled':'data-rank="'+x.start+'"')+'><small>0'+(i+1)+'　'+esc(x.label)+'</small><b>'+esc(x.value)+'</b><span>'+esc(x.detail)+(x.start!=null?icon("arrow"):"")+'</span></button>'
 ).join("")+'</div>';
}
function responseFor(r,question){
 const q=question.normalize("NFKC").trim(),a=relay(r),checks=arr(r.checks),lines=[];
 const add=(path,title,text,page,at)=>lines.push({path,title,text,page,at:Number.isFinite(at)?at:null});
 const answer=(topic,title,note)=>traceAnswer(r,{question:q,topic,title,note,lines});
 const find=(text,token)=>String(text??"").toUpperCase()===token.toUpperCase();
 const order=q.match(/^(I0?>{1,3})\s*(?:延时|改为|设为)?\s*(\d+(?:\.\d+)?)\s*(?:毫秒|ms)[?]?$/i);
 const norm=q.replace(/[?!。\s]/g,"");
 const token=norm.match(/^([RLDEGST]\d{1,10})$/i)?.[1]||
  (q&&arr(a.events).some(e=>find(e.id,q))?q:null);
 const eventLine=(x,i)=>{
  add("/relay/chain/"+i,join([x.key,x.stage,x.phase&&x.phase+" 相"]),join([eventKind.get(x.kind),ms(x.ms),Number.isFinite(x.current_A)&&"复算 "+amp(x.current_A)]),2,x.ms);
 };
 if(token){
  arr(a.chain).forEach((e,i)=>{if(find(e.key,token)||find(e.event_id,token)||arr(e.candidates).some(id=>find(id,token)))eventLine(e,i)});
  arr(a.events).forEach((e,i)=>{if(find(e.id,token))add("/relay/events/"+i,"原始日志 "+e.id,join([eventKind.get(e.kind),e.stage,e.phase&&e.phase+" 相",ms(e.ms)]),2)});
  return answer(0,lines.length?"找到 "+lines.length+" 条相关记录":"本案没有这个编号",lines.length?"点击编号可查看原表中的对应行。":"请查阅本案保护证据，确认记录编号与回路。");
 }
 if(tripQuery(q))return tripProof(r,q);
 if(order||/^(有哪些定时限可以试算|定值|试算|定时限|延时)$/.test(norm)){
  const delay=order?Number(order[2]):null;
  if(order&&(!Number.isFinite(delay)||delay>3600000))return answer(4,"延时超出试算范围","请输入 0 至 3600000 毫秒。");
  const candidates=[];
  arr(r.first_order).forEach((x,i)=>{
   if(order&&!find(x.stage,order[1]))return;
   const d=order?delay:x.delay_ms, n=delayBand(x,d), band=Math.min(n,2);
   const proof=x.witness?.[band];
   const label=delayStates[n];
   const msg=join(["现值 "+ms(x.delay_ms),order&&"试算 "+ms(d),x.rival_ms!=null?"其他段首动 "+ms(x.rival_ms):"其他段未动作",
     proof?"计时依据 "+ms(proof.from_ms)+" 至 "+ms(proof.to_ms):"未形成连续启动"]);
   add("/first_order/"+i,"窗 "+x.window+" · "+x.stage+" · "+label,msg,2,proof?.to_ms);
   lines[lines.length-1].order=i;
   lines[lines.length-1].trial=d;
   candidates.push(label);
  });
  if(!lines.length)return answer(4,"本案没有对应的定时限证据","请核对段名、整定配置和合位窗。此处不对缺失数据或反时限曲线插值。");
  return answer(4,order?order[1].toUpperCase()+" · "+ms(delay)+" · "+(new Set(candidates).size===1?candidates[0]:"各窗动作次序不同"):"已计算 "+lines.length+" 个段次",
    order?"只变更所选段的延时，固定录波、接点和其他段。此结果为条件试算，未改写本案定值。":"输入段名和延时，例如 I>>> 23 ms。每个合位窗单独计算。");
 }
 if(/^(谁先动作|哪一段先动作|哪段先动作|哪个先动作|首发与动作|首发|首动|首次动作|最先启动|首个动作|谁先启动|动作顺序)$/.test(norm)){
  for(const type of ["start","trip"]){
   const xs=arr(a.chain).filter(x=>x.kind===type&&Number.isFinite(x.ms));
   const t0=Math.min(...xs.map(x=>x.ms));
   const group=arr(r.first_groups?.[type]);
   const keys=new Set(group.map(x=>x.key));
   arr(a.chain).forEach((e,i)=>{if(e.kind===type&&(group.length?keys.has(e.key):e.ms===t0))eventLine(e,i)});
  }
  const act=lines.filter(o=>a.chain[+o.path.split("/").pop()]?.kind==="trip");
  const head=act.length===1?act[0].title+" 首动":act.length>1?act.length+" 项并列首动":"没有可确定的首动记录";
  return answer(0,head,r.status==="consistent"?(a.reason||r.reason||"请结合现场证据核对动作条件。"):join(["以下为电学复算，日志对应关系仍需核实",r.reason||a.reason]));
 }
 if(/^(为什么需要复核|待核|为什么待核|为什么冲突|冲突与待核|冲突|原因|运维建议)$/.test(norm)){
  add("/reason","本案结论",r.reason||"缺少结论",2);
  checks.forEach((c,i)=>add("/checks/"+i,c.title,join([c.detail,c.action]),Math.max(0,pages.indexOf(c.tab)),c.ms));
  if(!checks.length)arr(r.advice).forEach((x,i)=>add("/advice/"+i,"建议 "+(i+1),x,2));
  return answer(1,checks.length?checks.length+" 项需要核对":"当前没有列出的待核项","按复核单顺序列出。日志匹配并不能确定故障起因。");
 }
 if(/^(断路器何时分合|接点时序|接点|合闸|重合闸|分闸|断路器)$/.test(norm)){
  arr(a.breaker).forEach((x,i)=>add("/relay/breaker/"+i,({closed:"合位",open:"分位"})[x.state]||"位置未知",ms(x.ms),0,x.ms));
  return answer(2,lines.length?"断路器位置记录 "+lines.length+" 条":"无可用的断路器位置序列","第一条记录描述初始状态。分合位接点与保护命令分列，不能用命令代替接点。");
 }
 if(/^(能确定故障相别吗|故障与采样|故障相别|相别|故障|采样|数据质量)$/.test(norm)){
  const m=r.feeder,f=m?.fault;
  if(f)add("/feeder/fault","馈线候选 "+(f.type||"待核"),join([f.reason||m.reason,f.phase&&"相别 "+f.phase]),1,f.first_pickup_ms);
  if(a.quality)add("/relay/quality","采样筛查",join([a.quality.flag==="ok"?"未触发主筛查":"需核实采集条件",arr(a.quality.dispute).length?"筛查方法存在分歧":""]),3);
  arr(m?.fault_windows).forEach((v,i)=>add("/feeder/fault_windows/"+i,"合位窗 "+(i+1),join([windowType(v),v.fault?.reason||v.reason]),1,v.fault?.first_pickup_ms));
  return answer(3,f?.status==="pending"?"故障相别仍待核实":f?"本案候选 "+(f.type||"待核"):"缺少相别证据",m?.reason||r.reason||"请检查电流、电压和采样通道。");
 }
 if(/^(Z3给出了什么证据|CT与反例|CT|Z3|证书|反例|CT饱和|分项翻转|CT翻转)$/i.test(norm)){
  const p=r.phys||{},cert=p.certificate;
  const c=p.comparison;
  let heading="缺少双端分项复算记录",detail="请确认同步双端电流、相电压和定值齐备，再复算。";
  if(c?.raw&&c.reconstructed){
   const changes=ctChanges(c);
   heading=c.changed?"联合判据翻转":changes.length?"联合一致，分项翻转":"联合判据一致";
   const state=v=>typeof v!=="boolean"?"待核":v?"触发":"未触发";
   detail=["diff","iec"].map(k=>(k==="diff"?"瞬时差动":"反时限")+state(c.raw[k]?.trip)+" → "+state(c.reconstructed[k]?.trip)).join("，")+"。";
   add("/phys/comparison",heading,detail+"在 CT 页点选峰值样点，核对原始折算值与重构中心。",4);
  }
  if(p.reason)add("/phys/reason","重构边界",p.reason,4);
  if(cert)add("/phys/certificate","条件证书",join([cert.verdict,cert.solver&&String(cert.solver),cert.sha256]),4);
  checks.forEach((c,i)=>{if(c.tab==="physics")add("/checks/"+i,c.title,join([c.detail,c.action]),4)});
  if(/翻转$/.test(norm))return answer(5,heading,detail+(c?.raw&&c.reconstructed?"两次复算共用录波，仍须独立核对。":""));
  return answer(5,cert?.verdict==="SAT_COUNTEREXAMPLE"?"给定边界内存在反例":cert?"本案已生成条件证书":"本案没有可核对的求解证书",
   "反例仅针对所列测量范围与假设，不能直接认定设备误动。");
 }
 return answer(-1,"未识别这个查询","可用六类预设问题、参照或日志编号，或输入定时限段名与延时。查询只读取当前案例。");
}

// Keep raw SOE and recomputed times on their respective clocks. A row link is not a match.
function traceValue(r,path){
 return path.slice(1).split("/").reduce((x,k)=>{
  const key=k.replace(/~1/g,"/").replace(/~0/g,"~");
  return x!=null&&typeof x==="object"&&Object.hasOwn(x,key)?x[key]:undefined;
 },r);
}
function traceAnswer(r,a){
 const b=relay(r),times=arr(r.wave?.ms),logs=arr(b.events),chain=arr(b.chain);
 const byId=new Map();
 logs.forEach((x,i)=>{
  if(!byId.has(x.id))byId.set(x.id,[]);
  byId.get(x.id).push(i);
 });
 const offset=arr(b.offsets).map(([lo,hi])=>ms(lo)+" 至 "+ms(hi)).join("、");
 const criteria=[
  join([methodNames.get(b.method),offset&&"可行共同时差 "+offset,"以电学复算定位波形，SOE 保留原时标。并列与多解均保留。"]),
  "依次核查输入条件、配对冲突和候选解释。单个时间差不能确定故障原因。",
  "按接点采集时刻追溯分合位。没有接点时保留未知。",
  "结合波形、采样筛查与分窗依据。相别候选仍须独立证据核实。",
  "各合位窗分别比较连续计时与其他段首动。计时区间终点只用于验证边界。",
  "核对证书假设和电流范围。求解器给出的见证值与录波样点分列。"
 ];
 const actions=["逐条核对动作段、相别和 SOE。","核实原始资料和记录时标。","对照接点与动作命令，检查相邻变位。","复核三相电压、电流及故障前基准。","到保护证据页核对计时区间和其他段首动。","对照两端原始录波、定值及独立日志。"];
 const relevant=[["relay"],null,["relay"],["fault","quality"],null,["physics"]][a.topic];
 const check=arr(r.checks).find(c=>c.action&&(relevant?relevant.includes(c.tab):a.topic===1));
 a.criterion=criteria[a.topic];
 a.next=check?.action||actions[a.topic];
 const context=["/reason","/status","/relay/method","/relay/offsets","/relay/reason"];
 if(a.topic===0)context.push("/first_groups","/relay/firstTrip","/relay/first");
 if(check)context.push("/checks/"+r.checks.indexOf(check));
 a.context=context.filter(path=>traceValue(r,path)!=null);
 for(const x of a.lines){
  const value=traceValue(r,x.path),refs=x.references=[];
  const ref=(path,label)=>{
   if(traceValue(r,path)!=null&&!refs.some(v=>v.path===path))refs.push({path,label});
  };
  const soe=(j,label)=>ref("/relay/events/"+j,join([label,logs[j].id,ms(logs[j].ms)]));
  const row=(j,label)=>ref("/relay/chain/"+j,join([label,chain[j].key,ms(chain[j].ms)]));
  if(x.path.startsWith("/relay/chain/")){
   row(+x.path.split("/").pop(),"复算");
   const ids=[...new Set([value.event_id,...arr(value.candidates)])].filter(id=>id!=null&&byId.has(id));
   const matched=uniqueLog(r,ids,value,ids.flatMap(id=>byId.get(id).map(j=>logs[j])));
   x.text=join([x.text,matched?"匹配日志 "+value.event_id:ids.length?"候选日志 "+str(ids):"日志待核"]);
   for(const id of ids){
    for(const j of byId.get(id))soe(j,matched?"SOE":"候选 SOE");
   }
   for(const prefix of ["/relay/stageSettings","/settings/earth_stages"]){
    arr(traceValue(r,prefix)).forEach((s,i)=>{
     if(s.id===value.stage)ref(prefix+"/"+i,join([s.id,"启动 "+amp(s.ip_A),s.curve==="DT"?"延时 "+ms(s.delay_ms):s.curve+" · TMS "+fmt(s.tms,4)]));
    });
   }
  }else if(x.path.startsWith("/relay/events/")){
   soe(+x.path.split("/").pop(),"原始 SOE");
  }else if(x.path.startsWith("/checks/")){
   if(value.path?.startsWith("/"))ref(value.path,"核查依据");
   if(value.code==="relay_unsupported"||value.code==="relay_infeasible"){
    // Unmatched IDs named explicitly in the diagnosis. Never infer a pair by nearest time.
    const ids=new Set(String(b.reason||"").match(/[A-Za-z]+\d+/g));
    if(b.hall)ref("/relay/hall","日志争用");
    chain.forEach((e,j)=>{if(arr(b.hall?.refs).includes(e.key)||ids.has(e.key))row(j,"待核参照")});
    logs.forEach((e,j)=>{if(arr(b.hall?.logs).includes(e.id)||ids.has(e.id))soe(j,"待核 SOE")});
   }
  }else if(x.order!=null){
   chain.forEach((e,j)=>{
    if(e.key===value.trip)row(j,"现值动作");
    if(arr(value.rivals).includes(e.key))row(j,"其他段");
   });
  }
  if(x.path==="/phys/certificate"&&value.witness&&r.phys.window){
   const w=r.phys.window,z=value.witness;
   if(Number.isInteger(z.t)&&z.t>=0&&z.t<w.n)
    ref("/phys/certificate/witness",join(["定位反例",z.clause,"第 "+(z.t+1)+" 点",ms(w.start_ms+1000*z.t/w.fs_hz)]));
  }
  if(x.at!=null&&x.page!==4&&times.length){
   const k=nearestSample(times,x.at);
   const inRange=x.at>=times[0]&&x.at<=times[times.length-1];
   if(inRange){
    const paths=["/wave/ms/"+k,...[0,1,2].map(j=>"/wave/i/"+j+"/"+k)];
    const [t,...currents]=paths.map(p=>traceValue(r,p));
    if([t,...currents].every(Number.isFinite))
     x.sample={index:k,ms:t,values_A:currents,preview:times.length!==r.record?.n,paths};
   }
  }
 }
 return a;
}
function traceReceipt(r,a){
 const paths=new Set(a.lines.map(x=>x.path));
 for(const p of a.context)paths.add(p);
 for(const x of a.lines){
  for(const v of x.references)paths.add(v.path);
  for(const p of x.sample?.paths||[])paths.add(p);
 }
 return {format:"luwei-query/1",id:r.id,run:batch?.run,batch:source,view:viewName(),inputs:r.hashes,status:r.status,
  record:r.record,intervention:r.intervention,override:r.override,source:r.source,
  scope:"仅离线复核。路径相对当前案例。样点下标从零开始，ABC 为本案二次侧瞬时值。试算不修改正式定值。",...a,
  sources:Array.from(paths,path=>({path,record:traceValue(r,path)}))};
}
function traceCite(x,i){
 const s=x.sample;
 const anchors=x.references.map(({path,label})=>{
  const row=path.match(/^\/relay\/(chain|events)\/(\d+)$/);
  if(row)return '<button class="text" data-lookup="'+(row[1]==="chain"?"chain":"soe")+'" data-row="'+row[2]+'">'+esc(label)+icon("arrow")+'</button>';
  if(path==="/phys/certificate/witness")return '<button class="text" data-lookup="ct">'+esc(label)+icon("arrow")+'</button>';
  return '<small>'+esc(label)+'</small>';
 }).join("");
 const point=s?'<div class="tracePoint">'+timeJump(s.ms)+'<small>'+
  (s.preview?"预览":"录波")+"第 "+(s.index+1)+" 点"+(s.ms!==x.at?" · 邻近样点":"")+
  ' · 二次瞬时值</small>'+s.values_A.map((v,j)=>'<span class="phase'+j+'">'+"ABC"[j]+' '+amp(v)+'</span>').join("")+'</div>':"";
 return '<section tabindex="-1"><div><code>'+(x.evidenceId?'E'+String(x.evidenceId).padStart(2,"0"):String(i+1).padStart(2,"0"))+'</code><strong>'+esc(x.title)+'</strong></div>'+
  '<p>'+esc(x.text)+'</p>'+(anchors?'<div class="traceLinks">'+anchors+'</div>':"")+point+
  '<div class="assistRow"><code>'+esc(x.path)+'</code>'+
  (x.order!=null?'<button class="text" data-order-go="'+i+'">查看试算'+icon('arrow')+'</button>':link(pageNames[x.page],x.page))+'</div></section>';
}

let cancelAssistant=()=>{};
window.addEventListener("pagehide",()=>cancelAssistant());
const rankErrors={
 memory:"本机可用内存不足",
 scope:"问题超出取证目录",
 offline:"本机 Ollama 或模型未就绪",busy:"本机正处理另一条取证请求",timeout:"本机检索超时",
 stopped:"已停止本次检索",sparse:"当前目录不足两项证据",stale:"批次与证据不一致",
 size:"本批超过模型检索的 16 MiB 范围",rejected:"模型返回的编号未通过校验",invalid:"无法读取本次请求"
};
function rankedEvidence(r,q,rank){
 const {focus,picks,count}=rank;
 if(!Number.isInteger(focus)||!topics[focus]||!Array.isArray(picks)||picks.length<2||picks.length>4||
   !Number.isInteger(count)||count>32||rank.model!=="qwen2.5vl:7b"||
   new Set(picks.map(p=>p.id)).size!==picks.length||new Set(picks.map(p=>p.path)).size!==picks.length)throw Error("rejected");
 const cache=new Map();
 function query(text){
  if(!cache.has(text))cache.set(text,responseFor(r,text));
  return cache.get(text);
 }
 const lines=picks.map(({id,path})=>{
  if(!Number.isInteger(id)||id<1||id>count||typeof path!=="string")throw Error("rejected");
  const v=traceValue(r,path);
  if(v==null)throw Error("stale");
  const text=path.startsWith("/relay/chain/")?v.key:path.startsWith("/relay/events/")?v.id:null;
  const topic=path.startsWith("/phys/")?5:path.startsWith("/first_order/")?4:
    path.startsWith("/relay/breaker/")?2:path==="/feeder/fault"||path==="/relay/quality"?3:1;
  const x=query(text||topics[topic][1]).lines.find(x=>x.path===path);
  if(!x)throw Error("stale");
  return {...x,evidenceId:id};
 });
 if(tripQuery(q)){
  const a=tripProof(r,q);
  const overlap=lines.filter(x=>a.lines.some(y=>x.path===y.path));
  a.rank=rank;
  a.note+=" 模型推荐 "+lines.length+" 项，其中 "+overlap.length+" 项在下列证据内。三项来源由规则独立核对。";
  for(const x of a.lines)x.evidenceId=overlap.find(y=>y.path===x.path)?.evidenceId;
  for(const x of lines)if(!a.context.includes(x.path))a.context.push(x.path);
  return a;
 }
 const base=query(topics[focus][1]);
 return {...base,question:q,lines,rank,title:(focus===1?"待核清单":topics[focus][0])+" · 建议先查这 "+lines.length+" 项",
   note:"Qwen 从本案 "+count+" 项候选中选证并排序。数值与判据均取自本案，顺序仅供复核。"};
}
function rankRail(a){
 return '<nav class="rankRail" aria-label="模型推荐的取证顺序">'+a.lines.map((x,i)=>
   '<button type="button" data-rank="'+i+'"><code>E'+String(x.evidenceId).padStart(2,"0")+'</code><span>'+esc(x.title)+(x.path.startsWith("/relay/breaker/")?" · "+esc(ms(x.at)):"")+'</span>'+icon("arrow")+'</button>').join("")+'</nav>';
}

function assistantPanel(){
 return '<section id="assistant" aria-label="本案证据检索"><div class="assistGrid"><aside class="assistNav"><div class="assistLabel">'+icon("shield")+' 证据检索</div>'+
 '<p>选择核查内容</p>'+topics.map(([title],i)=>'<button data-query="'+i+'"><span>0'+(i+1)+'</span>'+title+icon("arrow")+'</button>').join("")+
 '<small>仅查询本案，可回查复算记录、SOE 和波形。</small></aside><div class="assistBody">'+
 '<form id="ask"><label for="question">查证据或试算延时</label><button type="button" class="tripShortcut" id="tripProof">核对跳闸证据链</button><div><input id="question" required maxlength="100" autocomplete="off" placeholder="记录号 R004 或定时限 I>>> 23 ms"><button type="submit">查本案'+icon("arrow")+'</button></div>'+
 '<div class="rankControl"><button type="button" id="askLocal">'+icon("list")+'本机排序（可选）</button>'+
 '<small id="rankStatus" role="status">仅点击时调用本机 Qwen2.5-VL 7B · CPU。仅读问题和本案目录，不改裁决与定值。</small></div></form>'+
 '<div id="assistResult" aria-live="polite"></div></div></div></section>';
}

function mountAssistant(r){
 const ask=$("#ask"),q=$("#question"),result=$("#assistResult");
 const local=$("#askLocal"),status=$("#rankStatus"),ready=status.textContent,button=local.innerHTML;
 const renderAnswer=a=>{
  all("#assistant [data-query]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.query===a.topic)));
  result.innerHTML='<div class="assistLead"><div class="between"><small>'+esc(r.id)+' · '+(a.tripProof?"跳闸证据链":a.rank?"Qwen 取证顺序":esc(topics[a.topic]?.[0]||"本案查询"))+'</small><span>原案 '+badge(r.status,caseStatus(r))+'</span>'+'</div>'+
   '<h3>'+esc(a.title)+'</h3><p>'+esc(a.note)+'</p></div>'+
   (a.tripProof?tripBoard(a.tripProof):a.rank?rankRail(a):"")+
   (a.lines.length?'<div class="traceBasis"><p><b>判据</b>'+esc(a.criterion)+'</p><p><b>下一步</b>'+esc(a.next)+'</p></div>'+
    '<div class="between traceHead"><strong>事实与依据</strong><button type="button" id="saveProof">'+icon("down")+'导出本次查询</button></div>'+
    '<div class="assistCites">'+a.lines.map(traceCite).join("")+'</div>':"");
  all("#assistResult [data-rank]").forEach(b=>b.onclick=()=>{
   const target=all("#assistResult .assistCites section")[+b.dataset.rank];
   target.focus({preventScroll:true});target.scrollIntoView({block:"center"});
  });
  all("#assistResult [data-lookup]").forEach(b=>b.onclick=()=>{
   const {lookup,row}=b.dataset;
   if(lookup==="ct"){
    select(active,4);$("#locate")?.click();$("#seek")?.focus({preventScroll:true});return;
   }
   select(active,2);
   const target=$('[data-'+lookup+'-index="'+row+'"]');
   target?.focus({preventScroll:true});
   target?.scrollIntoView({block:"center",inline:"nearest"});
  });
  all("[data-order-go]").forEach(b=>b.onclick=()=>{
   const x=a.lines[+b.dataset.orderGo];select(active,2);
   const order=$("#orderStage");
   if(!order)return;
   order.value=String(x.order);order.dispatchEvent(new Event("change"));
   const delay=$("#orderDelay");delay.value=String(x.trial);delay.dispatchEvent(new Event("input"));
   delay.scrollIntoView({block:"center"});delay.focus({preventScroll:true});
  });
  if($("#saveProof"))$("#saveProof").onclick=()=>{
   const file=traceReceipt(r,a);
   const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:"application/json"}));
   const dl=document.createElement("a");dl.download="录微_查询证据.json";dl.href=url;dl.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
  };
 };
 let job;
 const post=(path,body,opt={})=>fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(body),cache:"no-store",redirect:"error",...opt});
 const finish=msg=>{
  if(job){clearInterval(job.clock);clearTimeout(job.timer)}
  job=null;local.innerHTML=button;local.removeAttribute("aria-busy");
  status.textContent=msg||ready;
 };
 const stop=msg=>{
  if(!job)return;
  job.ctrl.abort();
  post("/assist/stop",{key:job.key},{keepalive:true}).catch(()=>{});
  finish(msg||ready);
 };
 cancelAssistant=()=>stop();
 const explore=text=>{
  stop();q.value=text;status.textContent=ready;renderAnswer(responseFor(r,text));
 };
 const fallback=(text,reason)=>{
  const reply=responseFor(r,text);
  renderAnswer(reply);
  status.textContent=(Object.hasOwn(rankErrors,reason)?rankErrors[reason]:rankErrors.offline)+"，已返回规则查询。";
 };
 q.oninput=()=>{
  stop();status.textContent=ready;
  result.innerHTML='<small>按回车执行规则查询，或点选 Qwen 整理取证顺序。</small>';
 };
 local.disabled=true;local.onclick=async()=>{
  const text=q.value.trim();
  if(job){stop();fallback(text,"stopped");return}
  if(!text){q.focus();return}
  const key=crypto.randomUUID().replaceAll("-",""),ctrl=new AbortController();
  const ticket={key,ctrl},run=batch.run,index=active;
  const valid=()=>job===ticket&&q.isConnected&&r===current()&&batch.run===run&&q.value.trim()===text;
  job=ticket;
  local.innerHTML=icon("close")+"停止检索";local.setAttribute("aria-busy","true");
  const start=Date.now(),tick=()=>status.textContent="本机 CPU 正在筛选证据 · "+Math.floor((Date.now()-start)/1000)+" 秒，超时将自动返回规则查询。";
  tick();ticket.clock=setInterval(tick,1000);
  ticket.timer=setTimeout(()=>{if(valid()){stop();fallback(text,"timeout")}},90000);
  result.innerHTML='<div class="rankPending">'+icon("list")+'<strong>'+esc(r.id)+'</strong>等待本案证据编号</div>';
  try{
   const res=await post("/assist",{run,index,case:r.id,key,question:text},{signal:ctrl.signal});
   const rank=await res.json();
   if(!valid())return;
   if(!res.ok)throw Error(rank.error);
   if(rank.key!==key||rank.run!==run||rank.index!==index)throw Error("stale");
   const a=rankedEvidence(r,text,rank);
   renderAnswer(a);
   finish("本机 Qwen2.5-VL 7B · CPU · "+fmt(rank.elapsed_ms/1000,1)+" 秒。仅选证排序，不改裁决与定值。");
  }catch(e){
   if(!valid())return;
   finish();fallback(text,e.message);
  }
 };
 $("#tripProof").onclick=()=>explore("首次跳闸和 SOE 是否相符，随后断路器是什么位置？");
 ask.onsubmit=e=>{e.preventDefault();explore(q.value.trim())};
 all("#assistant [data-query]").forEach(b=>b.onclick=()=>explore(topics[+b.dataset.query][1]));
 explore(topics[r.phys?.certificate?5:r.status==="consistent"&&relay(r).chain?.length?0:1][1]);
}

const mode=document.getElementById("changeTheme");
mode.addEventListener("click",()=>{
 const night=document.documentElement.dataset.theme!=="night";
 document.documentElement.dataset.theme=night?"night":"day";
 mode.textContent=night?"浅色":"深色";
});
