(()=>{
// Original Studio v5 silent film. Playback never changes the selected recording.
const motion=matchMedia('(prefers-reduced-motion: reduce)')
document.getElementById('filmStart').addEventListener('click',()=>{
  if(document.getElementById('studioFilm'))return
  const layer=document.createElement('dialog')
  layer.id='studioFilm'
  layer.setAttribute('aria-label','录微片头回放')
  layer.innerHTML=`
    <video muted playsinline aria-label="开关柜与铁芯磁通演示"></video>
    <div class="film-actions">
      <button class="toggle">播放</button>
      <button class="skip" autofocus>跳过片头 <kbd aria-hidden="true">Esc</kbd></button>
    </div>
    <div class="film-title">
      <b>录微 <span>LuWei Studio</span></b>
      <p>原版演示片 · 片中读数与当前录波无关</p>
      <p role="status"></p>
      <progress aria-label="片头进度" max="1" value="0"></progress>
    </div>`
  document.body.append(layer)
  const v=layer.querySelector('video'),bar=layer.querySelector('progress')
  const skip=layer.querySelector('.skip'),toggle=layer.querySelector('.toggle')
  const note=layer.querySelector('[role="status"]')
  const close=()=>layer.close()
  const pause=()=>v.pause()
  const play=()=>{
    note.textContent=''
    v.play().catch(()=>{
      if(layer.open&&!v.error&&v.paused)note.textContent='播放已暂停，可再次播放或返回。'
    })
  }
  layer.onclose=()=>{
    motion.removeEventListener('change',pause)
    document.removeEventListener('visibilitychange',pause)
    document.removeEventListener('drop',close)
    v.pause()
    v.removeAttribute('src')
    v.load()
    layer.remove()
  }
  layer.onkeydown=e=>e.stopPropagation()
  skip.onclick=close
  toggle.onclick=()=>v.paused?play():pause()
  v.onplay=()=>{toggle.textContent='暂停'}
  v.onpause=()=>{toggle.textContent='播放'}
  v.ontimeupdate=()=>{if(v.duration)bar.value=v.currentTime/v.duration}
  v.onended=close
  v.onerror=()=>{
    note.textContent='本机片头无法播放，录波复核仍可使用。'
    toggle.hidden=true
    skip.focus()
  }
  motion.addEventListener('change',pause)
  document.addEventListener('visibilitychange',pause)
  document.addEventListener('drop',close)
  layer.showModal()
  v.muted=true
  v.src='./opening.webm'
  if(motion.matches)note.textContent='已减少动态效果，按播放观看。'
  else play()
})

})();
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

;
// Offline experiment ledger. No access to open case data or the settings editor.
(() => {
  "use strict";
  const methods = {both:"联合重构", control:"同预算续训", knots:"离散定值", area:"仅精确面积",
    pair:"仅双端交换", joint:"第十二批网络", distilled:"蒸馏树", local:"局部网络",
    adc_raw:"量化输入", both_29:"联合 · 29", both_71:"联合 · 71", both_113:"联合 · 113"};
  const groups = {primary:"四主工况合计", JA16:"JA ×16 · 1 mA", JA16_adc:"JA ×16 · 10 mA",
    JA16_r:"JA ×16 · 1 mA · 负载偏差", JA16_both:"JA ×16 · 10 mA · 负载偏差",
    Lucas16_both:"Lucas ×16 · 双干扰", JA1:"JA 原负载 · 1 mA"};
  const num = (v,d=3) => Number(v).toFixed(d);
  const signed = (v,d=3) => (v>0?"+":"") + num(v,d);
  const ppm = r => Number(r.area_pct)*1e4;
  const errors = r => ["D_fp","D_fn","OC_fp","OC_fn"].reduce((n,k)=>n+Number(r[k]),0);
  const hue = x => x < -1e-5 ? "lgWin" : x > 1e-5 ? "lgLoss" : "lgTie";
  const opt = (keys,labels,x) => keys.map(k=>`<option value="${k}" ${k===x?"selected":""}>${labels[k]}</option>`).join("");
  const btn = (key,idx,label,on) => `<button type="button" data-${key}="${idx}" aria-pressed="${idx===on}">${label}</button>`;
  const title = (a,b) => `<div class="lgTitle"><h3>${a}</h3><small>${b}</small></div>`;
  const item = (a,b) => `<div><small>${a}</small><b>${b}</b></div>`;
  const table = (head,rows) => `<div class="table" tabindex="0" aria-label="${head.join("，")}"><table><thead><tr>${head.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const note = `<p class="lgSub">分歧比例以 ppm 表示，数值越低，动作区域越接近理想参考。差动与过流分别归一后等权平均。它不等同于现场误动率。</p>`;

  window.renderLedger = async root => {
    root.textContent = "正在核对仿真数据…";
    let data;
    try {
      const res = await fetch("./ledger.json",{cache:"no-store"});
      if (!res.ok) throw Error();
      data = await res.json();
      if (data.schema!=="luwei.r13/1" || data.events.length!==192 || data.examples.length!==3) throw Error();
    } catch {
      root.textContent="账本不可用，请核对本地 ledger.json 与发行包的 SHA-256。未载入实验数字。";
      return;
    }
    if (!root.isConnected) return;
    let page=0, scope="primary", other="control", wave=2, lagScope="primary";
    const labels=["模型对照","波形复现","时标压力"];
    const find = selector => root.querySelector(selector);
    const exportView = () => {
      const current = {scope, other, ...data.scopes[scope], events:data.events, strata:data.strata,
        primaryTest:scope==="primary"?data.paired[other]:null, unit:"series in ppm, area_pct in percent"};
      const content = [current,{...data.examples[wave], order:["reference","adc_raw","control","both"],
        axes:"amps[method][terminal][phase][sample] in A, first[method][D,OC] indexed from 0 (-1 means absent), onset 64, 6400 Hz; ppm and mae exclude reference"},
        {scope:lagScope,lag:data.lag.filter(r=>r.scope===lagScope)}][page];
      const report = {schema:"luwei.r13.view/1",kind:labels[page],source:"独立仿真，未用于当前录波的保护判定",
        signed:data.signed,plan:data.plan,hashes:data.hashes,content};
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
      a.download="R13_"+labels[page]+"_"+[scope+"_"+other,data.examples[wave].event,lagScope][page]+".json";
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    };
    root.innerHTML = `<div class="lgBar"><b>独立留出仿真</b>
      <div class="lgTabs">${labels.map((v,i)=>btn("lgview",i,v,page)).join("")}</div>
      <button id="lgExport"><svg aria-hidden="true"><use href="#down"/></svg>导出本页</button></div>
      <div id="lgBody"></div>
      <details class="lgMeta surface"><summary>原始表与冻结记录　·　SHA-256</summary>
      <p>数据来自 PROTECT-90 电磁暂态仿真。训练 192 案、选轮 128 案、留出 192 案。两条线路共享事件，重复工况不增加独立样本数。以下为研究材料，未用于当前录波判定。</p>
      <p>事前约定冻结于 ${data.signed}。抽样清单与模型封存早于评分。时标扩展和波形选例为封存后分析。源码环境在 luwei 目录运行 <code>python -B ledger.py --verify</code> 可重算聚合表并逐字节验证账本。</p>
      ${[["抽样清单",data.plan],...Object.entries(data.hashes)].map(([f,h])=>`<div><span>${f}</span><code>${h}</code></div>`).join("")}</details>`;
    const body=find("#lgBody");
    find("#lgExport").onclick=exportView;
    root.querySelectorAll("[data-lgview]").forEach(el=>el.onclick=()=>{
      page=Number(el.dataset.lgview);
      root.querySelectorAll("[data-lgview]").forEach(v=>v.setAttribute("aria-pressed",String(v===el)));
      [overview,replay,stress][page]();
    });

    function overview(){
      body.innerHTML=`<div class="lgFilters">
        <label>工况<select id="lgScope">${opt(Object.keys(groups),groups,scope)}</select></label>
        <label>联合重构对照<select id="lgOther">${opt(Object.keys(data.paired),methods,other)}</select></label>
        <small>192 个独立事件　·　L12 与 L23</small>
      </div><div id="lgRows"></div>`;
      find("#lgScope").onchange=e=>{scope=e.target.value;compare()};
      find("#lgOther").onchange=e=>{other=e.target.value;compare()};
      compare();
    }

    function compare(){
      const {metrics,series}=data.scopes[scope], a=metrics.both, b=metrics[other];
      const delta=series.both.map((x,i)=>x-series[other][i]);
      const win=delta.filter(d=>hue(d)==="lgWin").length,loss=delta.filter(d=>hue(d)==="lgLoss").length;
      const order=delta.map((_,i)=>i).sort((i,j)=>data.strata[i]-data.strata[j]);
      const diff=ppm(a)-ppm(b), test=data.paired[other];
      const details = scope==="primary"?
        `<p class="lgSub">均差的 95% 区间为 ${signed(test.lo*1e4)} 至 ${signed(test.hi*1e4)} ppm。配对符号检验经 30 项 Holm 校正，p = ${Number(test.holm).toPrecision(3)}，${test.direction==="W"?"支持分歧缩小":"未达显著"}。</p>`:
        `<p class="lgSub">单工况仅作描述。预先约定的检验使用四主工况合计，未对当前子集检验。</p>`;
      find("#lgRows").innerHTML=`<div class="lgPair">
        <section class="surface lgSummary">
        ${title("定值域分歧","联合重构 − "+methods[other])}
        <div class="lgNumber ${hue(diff)}">${signed(diff)} <small>ppm</small></div>
        ${table(["指标","联合重构",methods[other]],[
          ["分歧 / ppm",num(ppm(a)),num(ppm(b))],
          ["误差 / mA",num(a.mae_mA,5),num(b.mae_mA,5)],
          ["动作位错误",errors(a)+" / "+2*a.views,errors(b)+" / "+2*b.views],
          ["过流首动偏差¹",a.OC_timediff+" / "+a.OC_common,b.OC_timediff+" / "+b.OC_common]])}
        <small>¹ 该方法与参考均动作时，首次动作时刻不同的组合数。</small>
        ${details}</section>
        <section class="surface lgField">${title("逐案分歧变化","每格一案　·　每层 24 案")}
        <div class="lgKeys"><span class="lgWin">− 改善 ${win}</span><span class="lgLoss">+ 退化 ${loss}</span><span>· 持平 ${192-win-loss}</span></div>
        <div id="lgMatrix" aria-label="按 8 个故障层排列，方向键移动查看事件">
        ${order.map((i,k)=>`<button type="button" class="${hue(delta[i])}" data-lgcell="${k}" tabindex="-1" aria-label="事件 ${data.events[i]}，差值 ${signed(delta[i],5)} ppm">${hue(delta[i])==="lgTie"?"·":delta[i]>0?"+":"−"}</button>`).join("")}</div>
        <div id="lgEvent" aria-live="polite"></div>
        <p class="lgSub">点击或用方向键逐案核对。结论按事件计数，差值绝对值不超过 0.00001 ppm 记为持平。</p>
        </section></div>
        <section class="surface lgTable">${title("主要对照与单种子结果",a.views+" 个线路工况组合　·　失败通道保留 "+a.failed_channels+" / "+(a.views*6))}
        ${table(["方法","分歧 / ppm","差动 / ppm","过流 / ppm","MAE / mA","误报 / 漏动"],Object.entries(metrics).map(([key,r])=>[
          methods[key],num(ppm(r)),num(r.D_pct*1e4),num(r.OC_pct*1e4),num(r.mae_mA,5),(+r.D_fp + +r.OC_fp)+" / "+(+r.D_fn + +r.OC_fn)]))}
        ${note}<p class="lgSub">JA 主工况采用 16 倍负载，量化间隔 1 或 10 mA，负载申报准确或偏差 ±3%。Lucas 双干扰采用 16 倍负载、10 mA 量化与 ±3% 偏差。另列 JA 原负载。联合重构先取三个种子的逐点中位数，再计算动作与误差。</p></section>`;
      const grid=find("#lgMatrix"), cells=Array.from(grid.children);
      let active=0;
      function select(k,focus){
        cells[active].tabIndex=-1;cells[active].removeAttribute("aria-current");
        active=k; cells[k].tabIndex=0; cells[k].setAttribute("aria-current","true");
        if(focus)cells[k].focus({preventScroll:true});
        const i=order[k];
        find("#lgEvent").innerHTML=`<div class="lgTitle"><b>事件 ${data.events[i]}　·　分层编号 ${data.strata[i]}</b><code class="${hue(delta[i])}">${signed(delta[i],5)} ppm</code></div>
          <small>联合重构 ${num(series.both[i],5)}　／　${methods[other]} ${num(series[other][i],5)} ppm</small>`;
      }
      grid.onclick=e=>{if(e.target.dataset.lgcell!=null)select(+e.target.dataset.lgcell,true)};
      grid.onkeydown=e=>{
        const cols=getComputedStyle(grid).gridTemplateColumns.split(" ").length;
        const step={ArrowUp:-cols,ArrowDown:cols,ArrowLeft:-1,ArrowRight:1}[e.key];
        if(step){e.preventDefault();select(Math.max(0,Math.min(191,active+step)),true)}
      };
      select(order.indexOf(delta.indexOf(Math.max(...delta))),false);
    }

    function replay(){
      body.innerHTML=`<div class="lgFilters">
        <label>事后选例<select id="lgExample">${data.examples.map((e,i)=>`<option value="${i}" ${i===wave?"selected":""}>${e.event} · ${e.label}</option>`).join("")}</select></label>
        <label>通道<select id="lgChannel">${["本端 A","本端 B","本端 C","对端 A","对端 B","对端 C"].map((v,i)=>`<option value="${i}">${v} 相</option>`).join("")}</select></label>
        <label>信号<select id="lgSignal"><option value="amp">二次电流 / A</option><option value="err">重构减参考 / mA</option></select></label></div>
        <section class="surface lgPlot"><div id="lgInfo"></div><div id="lgChart"></div>
        <input id="lgTime" type="range" min="0" max="383" step="1" aria-label="仿真采样点">
        <div id="lgReadout" aria-live="polite"></div></section><section class="surface lgTable" id="lgFirst"></section>`;
      const channel=find("#lgChannel"), signal=find("#lgSignal"), slider=find("#lgTime");
      function choose(){
        const v=data.examples[wave], all=v.amps.map(a=>a.flat());
        let mx=-1;
        all[1].forEach((s,k)=>s.forEach((x,i)=>{
          const d=Math.abs(x-all[0][k][i]);
          if (d>mx){mx=d;channel.value=k;slider.value=i}
        }));
        find("#lgInfo").innerHTML=title("事件 "+v.event+"　／　"+v.line,groups[v.group]+"　·　6,400 Hz　·　384 点");
        const when=i=>i<0?"未动作":num((i-64)/6.4,4);
        find("#lgFirst").innerHTML=title("默认定值首次动作","双端三相判据　·　时间单位 ms")+
          table(["方法","差动","过流","分歧 / ppm","MAE / mA"],v.first.map(([d,o],i)=>[
            ["理想参考","量化输入","同预算续训","联合重构"][i],when(d),when(o),i?num(v.ppm[i-1]):"—",i?num(v.mae[i-1],5):"—"]))+
          `<p class="lgSub">本例联合重构相对同预算续训的分歧变化为 ${signed(v.ppm[2]-v.ppm[1])} ppm。首动判据用双端三相计算，不随上方显示通道改变。默认通道取量化输入相对参考偏差最大处。</p>
          <p class="lgSub">参考为理想一次电流除以 400。记录含故障前 64 点和故障后 320 点，MAE 仅计后 320 点。选例来自主工况，最大变化按单个事件、线路和工况组合选择，不能替代总体配对检验。</p>`;
        draw();
      }
      function draw(){
        const v=data.examples[wave], k=+channel.value, err=signal.value==="err";
        const curves=v.amps.map(w=>w[Math.floor(k/3)][k%3]);
        const lines=err?[2,3]:[0,1,2,3], unit=err?"mA":"A";
        const y=curves.map(s=>s.map((a,i)=>err?(a-curves[0][i])*1000:a));
        const scale=Math.max(...lines.map(j=>Math.max(...y[j].map(Math.abs))),1e-6);
        const x=i=>46+i*730/383;
        const modes=["理想参考","量化输入","同预算续训","联合重构"];
        const chart=find("#lgChart");
        chart.innerHTML=`<svg viewBox="0 0 800 240" role="img" aria-label="${channel.selectedOptions[0].text} ${signal.selectedOptions[0].text}">
          ${[-1,-.5,0,.5,1].map(a=>`<path d="M46 ${106-90*a}h730"/><text x="41" y="${110-90*a}" text-anchor="end">${num(a*scale,1)}</text>`).join("")}
          ${[-10,0,10,20,30,40].map(ms=>`<path d="M${x(64+ms*6.4)} 15v182"/><text x="${x(64+ms*6.4)}" y="219" text-anchor="middle">${ms}</text>`).join("")}
          <text x="776" y="219" text-anchor="end">ms</text>
          ${lines.map(j=>`<polyline class="lgTrace${j}" points="${y[j].map((a,i)=>num(x(i),2)+","+num(106-90*a/scale,2)).join(" ")}"/>`).join("")}
          <line id="lgCursor" y1="10" y2="203"/></svg>`;
        function cursor(){
          const i=+slider.value;const marker=find("#lgCursor");
          marker.setAttribute("x1",x(i));marker.setAttribute("x2",x(i));
          find("#lgReadout").innerHTML=item("相对时间 / ms",num((i-64)/6.4,4))+
            lines.map(j=>item(`<span class="lgTrace${j}">${modes[j]} / ${unit}</span>`,num(y[j][i],5))).join("");
        }
        chart.onclick=e=>{const r=chart.querySelector("svg").getBoundingClientRect();slider.value=Math.round(((e.clientX-r.left)/r.width*800-46)*383/730);cursor()};
        slider.oninput=cursor;cursor();
      }
      find("#lgExample").onchange=e=>{wave=+e.target.value;choose()};
      channel.onchange=signal.onchange=draw;choose();
    }
    function stress(){
      body.innerHTML=`<div class="lgFilters"><label>统计范围<select id="lgLag">${opt(["primary","Lucas16_both","JA1"],groups,lagScope)}</select></label>
        <small>重构后施加远端延迟　·　每组 192 个独立事件</small></div><section class="surface lgTable" id="lgStress"></section>`;
      function update(){
        const rows=data.lag.filter(r=>r.scope===lagScope);
        find("#lgStress").innerHTML=title("两种时标下的差动误报","对照同步理想参考　·　"+rows[0].total+" 个组合")+
          ["time_tagged","uncorrected"].map((key,i)=>{
            const log=rows.filter(r=>r.clock===key && r.method==="both");
            return `<h4>${i?"未校正相角　／　封存后补充":"统一相角基准　／　事前约定"}</h4>
              ${log.map(r=>`<div class="lgLag"><code>${num(r.lag_samples/6.4,3)} ms</code><meter min="0" max="${r.total}" value="${r.fp}" aria-label="误报数"></meter><b>${r.fp} / ${r.total}</b></div>`).join("")}`;
          }).join("")+
          `<p class="lgSub">同一延迟下，理想电流也可能误报。这里将错开相量窗口与原始采样失步分开处理。实验仅改变重构后的判据输入，未检验网络对输入失步的鲁棒性。</p>`+
          table(["相角","延迟 / ms","理想误报","重构误报","重构漏动","与同延迟参考分歧"],rows.filter(r=>r.method==="both").map(r=>[
            r.clock==="time_tagged"?"统一基准":"未校正",r.lag_samples/6.4,
            rows.find(o=>o.clock===r.clock && o.lag_samples===r.lag_samples && o.method==="reference").fp,r.fp,r.fn,r.vs_same_delay]));
      }
      find("#lgLag").onchange=e=>{lagScope=e.target.value;update()};update();
    }
    overview();
  };
})();

;
"use strict";
// Read-only trial. Both views share exact coordinates, never rounded labels.
window.mount87=function(host,record,locate,ratio){
 if(!host)return;
 const p=record.phys,m=p.setting_map,w=p.window,c=p.comparison,box=p.setting_band;
 const [,,,,current,k2,knee,pick]=w.settings, names=["原始折算","重构中心"],keys=["raw","reconstructed"];
 const fmt=x=>x!==0&&x<1e-5?x.toExponential(3):String(+x.toFixed(6));
 const Q=s=>{
  if(typeof s!=="string"||s.length>1100||!/^\d+(\/[1-9]\d*)?$/.test(s))throw Error();
  const [a,b=1n]=s.split("/").map(BigInt);
  return [a,b];
 };
 const cmp=([a,b],[x,y])=>a*y-b*x;
 const str=([n,d])=>d===1n?String(n):n+"/"+d;
 const asNum=([x,y])=>{
  if(!x)return 0;
  const shift=b=>BigInt(Math.max(0,b.toString(2).length-53)), a=shift(x),b=shift(y);
  return Number(x>>a)/Number(y>>b)*2**Number(a-b);
 };

 const find=(rows,k)=>{
  let l=0,r=rows.length;
  while(l+1<r){const j=(l+r)>>1;if(cmp(rows[j].k,k)<=0n)l=j;else r=j}
  return l;
 };
 function parse(data,band){
  if(data?.schema!==(band?"luwei.87l-band/1":"luwei.87l-map/1")||!Array.isArray(data.rows)||
     !data.rows.length||data.rows.length>(band?9:6)*w.n+2||
     !Number.isFinite(data.summary?.area_value)||data.summary.area_value<0||
     ![current,k2,pick,knee].every(x=>Number.isFinite(x)&&x>=0)||current>k2||k2>2)return;
  const fields=band?["necessary","possible"]:keys;
  const rows=data.rows.map(r=>({k:Q(r.k),amps:fields.map(k=>Q(r[k])),at:fields.map(k=>r[k+"_point"])}));
  if(rows[0].k[0]||cmp(rows.at(-1).k,ratio(k2)))return;
  for(let j=0;j<rows.length;j++){
   const u=rows[j],prev=rows[j-1];
   if(j&&cmp(prev.k,u.k)>=0n||band&&cmp(u.amps[0],u.amps[1])>0n)return;
   for(const i of [0,1]){
    const point=u.at[i];
    if(!Number.isFinite(asNum(u.amps[i]))||(j&&cmp(prev.amps[i],u.amps[i])<0n))return;
    if(!u.amps[i][0]?point!==null:!(Array.isArray(point)&&point.length===2&&point.every((a,h)=>Number.isInteger(a)&&a>=0&&a<(h?3:w.n))))return;
   }
  }
  if(!band&&keys.some((k,i)=>cmp(rows[find(rows,ratio(current))].amps[i],Q(c[k].diff.pickup.exact_A))))return;
  return rows;
 }
 let points,limits;
 try{points=parse(m,false)}catch{return}
 if(!points)return;
 function readBand(){
  if(!/^[0-9a-f]{64}$/.test(box?.tube_sha256)||box.tube_sha256!==p.certificate?.tube_sha256||
     p.input_error||p.ratio_warning||!Array.isArray(p.certificate.settings)||
     p.certificate.settings.length!==w.settings.length||w.settings.some((v,i)=>v!==p.certificate.settings[i])||
     w.n!==384||!Array.isArray(w.radius_A)||w.radius_A.length!==w.n||
     !w.radius_A.every(r=>Array.isArray(r)&&r.length===3&&r.every(x=>Number.isFinite(x)&&x>=0)))return;
  const rows=parse(box,true);
  if(!rows)return;
  // Include every breakpoint of both views, even the isolated right endpoint.
  for(const {k} of [...rows,...points]){
   const [l,u]=rows[find(rows,k)].amps,v=points[find(points,k)].amps[1];
   if(cmp(l,v)>0n||cmp(v,u)>0n)return;
  }
  const best=box.summary.widest;
  if(best){
   const k=Q(best.k),y=Q(best.I);
   if(cmp(k,ratio(k2))>0n||find(rows,k)!==best.row)return;
   const [l,u]=rows[best.row].amps;
   if(cmp(y,l)<0n||cmp(y,u)>=0n)return;
  }else if(rows.some(({amps:[l,u]})=>cmp(l,u)))return;
  return rows;
 }
 try{limits=readBand()}catch{limits=null}
 let band=false,rows=points,N=rows.length,widest=m.summary.widest;
 let knot=ratio(current),level=ratio(pick),j,zoom=false;
 host.innerHTML='<summary>87L 连续定值图<span></span></summary>'+
  '<div class="mapMode"><div role="group" aria-label="试算依据"><button data-projection="point">原始 / 重构</button><button data-projection="band">计入电流误差</button></div>'+
  '<span>第二斜率 <b>'+fmt(k2)+'</b>　折点 <b>'+fmt(knee)+' A</b></span></div><p class="mapIntro"></p>'+
  '<div class="mapBody"><div><div class="mapKey"></div>'+
  '<svg id="mapPlot" role="img" aria-label="横轴第一制动斜率，纵轴二次启动电流。可在下方输入精确试算参数。"></svg>'+
  '<div class="mapNav"><button data-do="prev">上一段</button><button data-do="next">下一段</button><button data-do="zoom">放大当前段</button><button data-do="wide">最宽分歧</button></div></div>'+
  '<div class="mapRead"><div class="mapInputs"><label>第一斜率 k₁<input id="probeK" type="number" min="0" max="'+k2+'" step="any"></label><label>启动值 I / A<input id="probeI" type="number" min="0" step="any"></label></div>'+
  '<output id="mapState" aria-live="polite"></output><div id="mapCells"></div>'+
  '<div class="mapNav"><button data-do="reset">回到原定值</button><button data-do="save">导出试算 JSON</button></div></div></div>'+
  '<details class="mapMath"><summary>当前区间、临界等号与精确分数</summary><p id="mapBounds"></p><p id="mapExact"></p>'+
  '<p>临界点按时间、相别取首个并列点。严格低于临界才触发。手输按双精度比较，取临界使用精确分数。图形和显示小数仅辅助读数。</p>'+
  '<p id="mapArea"></p></details><p class="mapNote"></p>';
 const q=s=>host.querySelector(s),btn=a=>q('[data-do="'+a+'"]'),field=q("#probeK"),amp=q("#probeI"),plot=q("#mapPlot"),state=q("#mapState");
 let frame=null,exportData=null;
 const mode=q(".mapMode [role=group]");
 mode.hidden=!limits;
 function project(active){
  band=active;rows=band?limits:points;N=rows.length;
  const summary=band?box.summary:m.summary;
  widest=summary.widest;
  for(const b of mode.children)b.setAttribute("aria-pressed",(b.dataset.projection==="band")===band);
  const label=band?(widest?"存在待核区间":"域内边界重合"):(widest?"存在差动分歧":"差动边界重合");
  q("summary span").textContent=label+" · "+(N>1?(N-1)+" 段及终点":"单一斜率");
  q(".mapIntro").textContent=band?"固定双端重构电流及逐点误差范围。待核区为 L ≤ I < U，两界重合时该区为空。":
   "固定本案双端电流。选图中任意位置，对照原始与重构结果。"+(!limits?"本案缺少可核验的误差带，仅显示零半径试算。":"");
  q(".mapKey").innerHTML=band?"<span>下界 L</span><span>上界 U</span><span>待核区</span>":
    "<span>原始折算</span><span>重构中心</span><span>差动分歧</span>";
  btn("wide").textContent=band?"最宽待核":"最宽分歧";
  q("#mapArea").textContent=(band?"全域待核":"全域分歧")+"面积约 "+fmt(summary.area_value)+
    " A（启动值对无量纲斜率积分）。面积不代表错误率。"+(band?"逐点矩形范围内的电流可独立取值。":"反时限保持不变，联合判据为差动或反时限。");
  q(".mapNote").textContent=(band?"仅检验给定范围内的瞬时 87L。实际电流可能超出范围，域外无保证。此处不试算反时限或联合动作。":
    "仅作零半径试算，无法判断哪侧正确。")+"案卷、原定值和 Z3 条件证书保持不变。";
 }
 mode.onclick=e=>{
  const b=e.target.closest("button");
  if(!b||!limits||b.getAttribute("aria-pressed")==="true")return;
  project(!band);
  if(exportData)paint(exportData.origin);
  else btn("wide").disabled=!widest;
 };
 function graph(){
  if(!exportData||!host.open)return;
  const small=plot.clientWidth<480,W=small?342:660,H=small?256:330;
  const X0=small?51:67,X1=W-18,Y0=31,Y1=H-43;
  const k=asNum(knot),y=asNum(level);
  // An isolated endpoint has no width. Zoom to the interval on its left.
  const a=asNum(rows[zoom&&j===N-1&&j?j-1:j].k),b=asNum(rows[Math.min(j+1,N-1)].k);
  const pad=Math.max((b-a)*.2,k2*1e-6,1e-14);
  const low=zoom?Math.max(0,a-pad):0,high=zoom?Math.min(k2,b+pad):k2;
  const start=find(rows,ratio(low)),top=Math.min(Number.MAX_VALUE,Math.max(y,...rows[start].amps.map(asNum),.01)*1.12);
  const X=x=>high===low?(X0+X1)/2:X0+(x-low)*(X1-X0)/(high-low);
  const Y=h=>Y1-h/top*(Y1-Y0);
  const pos=(x,y)=>x.toFixed(3)+" "+y.toFixed(3);
  const txt=(x,y,s,anchor="middle")=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+s+'</text>';
  const path=(kind,d)=>'<path class="'+kind+'" d="'+d+'"/>';
  const dot=(kind,x,y,r)=>'<circle class="'+kind+'" cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
  let grid=txt(X0,16,"二次启动值 / A","start")+txt(X1,16,"k₁ = "+fmt(k),"end");
  const tick=(v,d)=>v===0?"0":Math.abs(v)<.001||Math.abs(v)>=1e4?v.toExponential(1):String(+v.toFixed(d));
  for(let i=0;i<5;i++){
   const v=top*(i/4);
   grid+=path("mesh","M"+pos(X0,Y(v))+"H"+X1)+txt(X0-7,Y(v)+4,tick(v,3),"end");
  }
  const count=high===low?0:(small?2:4);
  const digits=count?Math.min(14,Math.max(6,1-Math.floor(Math.log10((high-low)/count)))):6;
  for(let i=0;i<=count;i++){
   const v=low+(high-low)*i/(count||1);
   const label=v&&v<.001?v.toExponential(7):tick(v,digits);
   grid+=path("mesh","M"+pos(X(v),Y0)+"V"+Y1)+txt(X(v),Y1+18,label,i===count&&i?"end":!i&&label.length>10?"start":"middle");
  }
  grid+=txt((X0+X1)/2,H-4,"第一制动斜率 k₁");
  let shade="",d=["",""];
  for(let l=start;l<N;l++){
   const r=rows[l],lo=Math.max(low,asNum(r.k)),hi=Math.min(high,asNum((rows[l+1]||r).k));
   if(lo>high)break;
   const h=r.amps.map(asNum).map(Y);
   if(hi>lo)shade+="M"+pos(X(lo),h[0])+"H"+X(hi)+"V"+h[1]+"H"+X(lo)+"Z";
   for(let i=0;i<2;i++)d[i]+=(d[i]?"L":"M")+pos(X(lo),h[i])+"H"+X(hi);
  }
  plot.setAttribute("viewBox","0 0 "+W+" "+H);
  const marks=rows[j].amps.map((v,i)=>dot("l"+i,X(k),Y(asNum(v)),i?3:5)).join("");
  plot.innerHTML=grid+path("fillZone",shade)+path("l0",d[0])+path("l1",d[1])+
   path("cross","M"+pos(X0,Y(y))+"H"+X1+"M"+pos(X(k),Y0)+"V"+Y1)+marks+dot("pin",X(k),Y(y),5);
  frame={W,H,X0,X1,Y0,Y1,top,low,high};
 }

 const valid=f=>f.validity.valid&&Number.isFinite(f.valueAsNumber)&&f.valueAsNumber>=0&&
     (f.valueAsNumber>0||!/[1-9]/.test(f.value.split(/e/i)[0]));
 function paint(origin){
  j=find(rows,knot);
  const row=rows[j],r=rows[j+1],edges=row.amps.map(asNum);
  const trip=row.amps.map(t=>cmp(level,t)<0n);
  const status=b=>b==null?"待核":b?"触发":"未触发";
  let detail;
  if(band){
   const [necessary,possible]=trip;
   state.textContent=necessary?"I < L　域内必动作":possible?"L ≤ I < U　动作与制动均可 · 待核":"I ≥ U　域内均制动";
   state.classList.toggle("split",!necessary&&possible);
   detail=[edges[0]?"启动值低于下界时，域内均动作。":"此斜率下没有必动作区。",
           edges[1]?"启动值达到上界时，域内均制动。":"此斜率下所有非负启动值均制动。"];
   exportData={schema:"luwei.87l-band-trial/1",id:record.id,hashes:record.hashes,original_settings:w.settings,
     origin,k1:str(knot),I_A:str(level),row:j,map:box,
     scope:"固定逐点矩形电流域，仅试算瞬时 87L。域外无保证，不涉及反时限或联合动作，未变更案卷或原证书",
     tube_sha256:box.tube_sha256,original_certificate_sha256:p.certificate.sha256,
     necessary,possible,verdict:necessary?"necessary":possible?"ambiguous":"never"};
  }else{
   const joint=keys.map((name,i)=>trip[i]||c[name].iec?.trip===true?true:c[name].iec?.trip===false?false:null);
   const jointText=joint.includes(null)?"联合待核":joint[0]!==joint[1]?"联合分歧":"联合一致";
   const rel=trip[0]===trip[1]?"差动一致":trip[0]?"仅原始差动触发":"仅重构差动触发";
   state.textContent=rel+" · "+jointText;
   state.classList.toggle("split",trip[0]!==trip[1]||joint[0]!==joint[1]);
   detail=keys.map((k,i)=>"差动"+status(trip[i])+" · 反时限"+status(c[k].iec?.trip)+" · 联合"+status(joint[i]));
   exportData={schema:"luwei.87l-trial/1",id:record.id,hashes:record.hashes,original_settings:w.settings,
     scope:"固定两套电流的零半径试算，未变更案卷或原证书",origin,k1:str(knot),I_A:str(level),row:j,
     map:m,comparison:keys.map((side,i)=>({side,instant:trip[i],iec:c[side].iec.trip,joint:joint[i]}))};
  }
  q("#mapCells").innerHTML=(band?["下界 L","上界 U"]:names).map((title,i)=>{
   const t=row.at[i];
   return '<article><div><b>'+title+'</b><span>临界 ≈ '+fmt(edges[i])+' A</span></div>'+
    '<p>'+detail[i]+'</p>'+
    '<button data-limit="'+i+'">取精确临界</button>'+
    (t?'<button data-go="'+i+'">定位 '+"ABC"[t[1]]+' 相第 '+(t[0]+1)+' 点</button>':'<small> 无合格样点</small>')+'</article>';
  }).join("");
  q("#mapBounds").textContent=(r?"第 "+(j+1)+" 段，k₁ ∈ ["+str(row.k)+", "+str(r.k)+")":"终点 k₁ = "+str(row.k))+"。";
  q("#mapExact").textContent="本次 "+origin+"，k₁ = "+str(knot)+"，I = "+str(level)+" A。临界依次为 "+row.amps.map(str).join(" 和 ")+" A。";
  btn("prev").disabled=!j;btn("next").disabled=!r;
  btn("zoom").disabled=k2===0;
  btn("zoom").textContent=zoom?"查看全域":"放大当前段";
  btn("wide").disabled=!widest;
  btn("save").disabled=false;
  field.removeAttribute("aria-invalid");amp.removeAttribute("aria-invalid");
  graph();
 }
 function set(k,y,label){
  knot=k;level=y;
  field.value=asNum(k);amp.value=asNum(y);
  paint(label);
 }
 function reset(){zoom=false;set(ratio(current),ratio(pick),"原定值")}
 function adjust(e){
  if(e.target===field&&valid(field))knot=ratio(field.valueAsNumber);
  if(e.target===amp&&valid(amp))level=ratio(amp.valueAsNumber);
  if(!valid(field)||!valid(amp)){
   field.setAttribute("aria-invalid",String(!valid(field)));amp.setAttribute("aria-invalid",String(!valid(amp)));
   q("#mapCells").textContent="";state.textContent="第一斜率须在 0 至 "+k2+"，启动值须为有限非负数。";
   q("#mapExact").textContent=q("#mapBounds").textContent=plot.textContent="";
   frame=exportData=null;
   for(const k of ["save","next","prev","zoom"])btn(k).disabled=true;
   return;
  }
  paint("输入试算");
 }
 field.oninput=amp.oninput=adjust;
 q("#mapCells").onclick=e=>{
  const b=e.target.closest("button");
  if(!b)return;
  if(b.dataset.limit!=null)set(knot,rows[j].amps[+b.dataset.limit],"取精确临界");
  if(b.dataset.go!=null){
   locate(band?1:+b.dataset.go,...rows[j].at[+b.dataset.go]);
   if(band)document.querySelector('.ctGrid .zoom [aria-label="显示电流范围和见证点"][aria-pressed=false]')?.click();
  }
 };
 btn("reset").onclick=reset;
 btn("prev").onclick=()=>set(rows[j-1].k,level,"取左端点");
 btn("next").onclick=()=>set(rows[j+1].k,level,"取左端点");
 btn("wide").onclick=()=>set(Q(widest.k),Q(widest.I),btn("wide").textContent);
 btn("zoom").onclick=()=>{zoom=!zoom;paint(exportData.origin)};
 btn("save").onclick=()=>{
  if(!exportData)return;
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(exportData,null,2)],{type:"application/json"}));
  a.download=band?"87L_误差带试算.json":"87L_连续试算.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
 };
 plot.onclick=e=>{
  if(!frame)return;
  const {X0,X1,Y0,Y1,top,low,high}=frame;
  const t=new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse());
  if(t.x<X0||t.x>X1||t.y<Y0||t.y>Y1)return;
  const x=Math.min(k2,Math.max(0,low+(high-low)*((t.x-X0)/(X1-X0))));
  set(ratio(x),ratio(top*((Y1-t.y)/(Y1-Y0))),"图上选点");
 };
 host.ontoggle=graph;
 const observer=new ResizeObserver(()=>{if(host.isConnected)graph();else observer.disconnect()});
 observer.observe(plot);
 project(false);
 reset();
};

;
"use strict";
// The batch identity and relay results come from the existing workbench.
(() => {
  const states = {applied:"已载入", unchanged:"沿用原案", rejected:"拒绝替换", timeout:"超时未核"};
  const label = r => caseStatus(r) || "待核";
  function snapshot(group, r) {
    const q = relay(r), rec = r.record || {}, opts = group.opts;
    const trips = arr(q.chain).filter(e => e.kind === "trip" && Number.isFinite(e.ms));
    const t = trips.length ? trips.reduce((first,e) => Math.min(first,e.ms), Infinity) : null;
    const targets = trips.filter(e => e.ms === t).map(e => [e.stage,e.phase].filter(Boolean).join(" ") || "段别待核").sort().join(" / ");
    const applied = r.override_applied ?? r.override?.applied;
    const state = r.setting_state || (applied === true ? "applied" : applied === false ? "rejected" : r.override ? "timeout" : "unchanged");
    const settings = effectiveSettings(r);
    const stateText = state === "unchanged" && !settings.size ? "定值未取得" : states[state] || "待核";
    const noise = opts.noise ? opts.noise+" A · 种子 "+(r.intervention?.seed ?? group.options?.seed ?? "待核") : "未注入";
    const controls = {
      "回路": join([opts.bus || "自动", rec.station, rec.selected?.join("/") || "通道待核"]),
      "噪声": noise,
      "采样": join([rec.n, JSON.stringify(rec.rates)]),
      "测量口径": q.method || "待核",
      "限时": opts.deadline+" s"
    };
    return {r,t,targets,stateText,settings,controls,
      incomplete: !r.hashes.cfg || !r.hashes.dat || !rec.selected?.length || !rec.rates?.length || !settings.size ||
        !r.settings || !Array.isArray(q.chain) || q.code === "invalid" || state === "rejected" || state === "timeout" || !q.method || q.method === "unknown"};
  }

  function rowsFor(pair) {
    const {before,after} = pair;
    const byId = new Map(before.cases.map(r => [r.id,r]));
    const deadline = [before,after].map(g => g.receipt?.within_deadline ?? g.within_deadline);
    const timed = deadline.includes(false) ? "批次超时" : deadline.every(Boolean) ? "" : "限时待核";
    return after.cases.map((r,i) => {
      const a = snapshot(before, byId.get(r.id)), b = snapshot(after,r);
      const comparable = a.settings.size && b.settings.size;
      const keys = comparable ? [...new Set([...a.settings.keys(),...b.settings.keys()])] : [];
      const diffs = keys.filter(k => a.settings.get(k) !== b.settings.get(k))
        .map(k => k+"　"+(a.settings.get(k) ?? "未列")+" → "+(b.settings.get(k) ?? "未列"));
      const changed = Object.keys(a.controls).filter(k => a.controls[k] !== b.controls[k]);
      const why = join([timed, changed.length ? changed.join("、")+"改变" : "", (a.incomplete || b.incomplete) && "证据不全"]);
      const dt = a.t === null || b.t === null ? null : Number((b.t-a.t).toFixed(9));
      const different = Boolean(diffs.length || changed.length || a.t !== b.t || a.targets !== b.targets ||
        a.r.status !== b.r.status || a.stateText !== b.stateText || a.incomplete !== b.incomplete);
      return {i,id:r.id,a,b,diffs,comparable,dt,different,why};
    });
  }

  function csv(rows,pair) {
    const columns = ["改前批次","复算批次","案号","改前定值来源","复算定值来源","定值变化","改前首动作_ms","复算首动作_ms","复算减改前_ms",
      "改前首动对象","复算首动对象","改前复核状态","复算复核状态","不可单独归因于定值的原因","改前运行条件","复算运行条件","原始文件SHA256"];
    const cells = rows.map(({a,b,id,diffs,comparable,dt,why}) => [
      pair.before.run,pair.after.run,id,a.stateText,b.stateText,comparable ? diffs.join("；") || "未变" : "未核",
      a.t ?? "未取得",b.t ?? "未取得",dt ?? "未核",a.targets,b.targets,label(a.r),label(b.r),why,
      JSON.stringify(a.controls),JSON.stringify(b.controls),JSON.stringify(b.r.hashes)
    ]);
    const quote = value => {
      const s = String(value);
      const prefix = typeof value === "string" && /^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(s) ? "'" : "";
      return '"'+prefix+s.replaceAll('"','""')+'"';
    };
    const text = [columns,...cells].map(row => row.map(quote).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF",text],{type:"text/csv;charset=utf-8"}));
    link.download = "定值复算对照_"+pair.before.run+"_"+pair.after.run+".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),30000);
  }

  function rowHTML({a,b,id,i,diffs,comparable,dt,why}) {
    const trip = (s,side) => '<button class="text mono" data-impact-side="'+side+'" data-row="'+i+'" aria-label="'+
      esc(id+" "+(side==="before"?"改前":"复算")+" "+(s.t===null?"查看本案":ms(s.t)))+'">'+
      (s.t===null ? "未取得" : ms(s.t))+'</button><small>'+esc(s.targets || "查看本案")+'</small>';
    const delta = dt === null ? "未核" : dt === 0 ? "同时刻" :
      (dt>0 ? "延后 " : "提前 ")+(Math.abs(dt)<0.001 ? "&lt;0.001 ms" : ms(Math.abs(dt)));
    const diff = !comparable ? "定值待核" : !diffs.length ? "读值未变" :
      '<details><summary>'+diffs.length+' 项变更</summary>'+diffs.map(s=>'<p>'+esc(s)+'</p>').join("")+'</details>';
    const state = a.stateText === b.stateText ? b.stateText : a.stateText+" → "+b.stateText;
    const status = a.r.status === b.r.status ? badge(b.r.status,label(b.r)) :
      esc(label(a.r))+' → '+badge(b.r.status,label(b.r));
    return '<tr><td><b>'+esc(id)+'</b><small>'+esc(state)+'</small></td><td>'+diff+'</td>'+
      '<td>'+trip(a,"before")+'</td><td>'+trip(b,"after")+'</td><td>'+delta+
      (dt!==null && a.targets!==b.targets ? '<small>首动对象改变</small>' : "")+'</td><td>'+status+
      (why ? '<small class="warn">'+esc(why)+'</small>' : "")+'</td></tr>';
  }

  window.openImpact = () => {
    if (document.getElementById("impact")) return;
    const pair = paired;
    if (!pair || !sameInputs(pair.before,pair.after) || ![pair.before,pair.after].includes(batch))
      return notify("无法核对两批原文件，请在同一批录波上重算后再比较。");
    const rows = rowsFor(pair), changed = rows.filter(x=>x.different);
    const dialog = document.createElement("dialog");
    dialog.id = "impact";
    dialog.setAttribute("aria-labelledby","impactTitle");
    dialog.innerHTML = '<header><h2 id="impactTitle">定值复算对照</h2><button id="impactClose" autofocus>关闭</button></header>'+
      '<div class="impactTools"><label><input type="checkbox" id="impactOnly">只看变化</label><span role="status"></span><button id="impactCsv">导出 CSV</button></div>'+
      '<p id="impactWarning" class="warn">黄字所示记录存在其他变化或缺项，差异不能单独归因于定值。</p>'+
      '<div class="impactGrid"><table aria-label="逐案比较"><thead><tr><th>案号 / 定值来源</th><th>定值差异</th><th>改前首动</th><th>复算首动</th><th>首动变化</th><th>复核状态</th></tr></thead><tbody></tbody></table></div>'+
      '<p>点击时刻查看波形。首动取自复算事件链，时刻缺失不代表未动作。CSV 仅导出当前列表。</p>'+
      '<small>改前 '+esc(pair.before.run)+'　复算 '+esc(pair.after.run)+'</small>';
    const only = dialog.querySelector("#impactOnly"), download = dialog.querySelector("#impactCsv");
    const shown = () => only.checked ? changed : rows;
    function update() {
      const list = shown();
      dialog.querySelector('[role="status"]').textContent = "显示 "+list.length+" / "+rows.length+" 案，变化 "+changed.length+" 案";
      dialog.querySelector("tbody").innerHTML = list.map(rowHTML).join("") || '<tr><td colspan="6">未发现变化</td></tr>';
      dialog.querySelector(".impactGrid").scrollTop = 0;
      dialog.querySelector("#impactWarning").hidden=!list.some(x=>x.why);
      download.disabled = !list.length;
    }
    only.onchange = update;
    dialog.onclose = () => dialog.remove();
    dialog.onclick = e => {
      const button = e.target.closest("button");
      if (!button) return;
      if (button.id === "impactClose") return dialog.close();
      if (pair !== paired || inflight) { dialog.close(); return notify("批次已切换，请重新打开对照。"); }
      if (button === download) return csv(shown(),pair);
      const row = rows[+button.dataset.row], side = button.dataset.impactSide;
      if (!row || !["before","after"].includes(side)) return;
      const {r,t} = side === "before" ? row.a : row.b;
      dialog.close();
      activate(source,row.id,0,pair[side]);
      if (chart && t !== null && t >= r.wave?.ms?.[0] && t <= r.wave?.ms?.at(-1)) {
        chart.jump(t);
        $(".plot")?.scrollIntoView({block:"start"});
      } else if (t !== null) notify("首动时刻不在可用波形范围内，请核对保护证据。");
    };
    update();
    document.body.append(dialog);
    dialog.showModal();
  };
})();

;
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

;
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
;
"use strict";

// 只量取同一合位窗内复算首动到分位接点的记录间距。SOE 仅作索引。
function tripIntervals(r,times,contacts){
 const q=r?.chronology;
 if(!Array.isArray(q?.windows)||!times?.length||!Array.isArray(contacts)||
    (r.contact_check&&r.contact_check.status!=="matched"))return [];
 const aligned=q.aligned===true&&!r.alignment_required, openings=new Map(), result=[];
 for(let i=1;i<contacts.length;i++){
  const prev=contacts[i-1],edge=contacts[i];
  if(!(prev.ms<edge.ms)||prev.state===edge.state)return [];
  if(prev.state==="closed"&&edge.state==="open")openings.set(edge.ms,Math.max(times[0],prev.ms));
 }
 for(const w of q.windows){
  const {closed_ms:lo,end_ms:b,first_trip:trips}=w;
  if(w.end_is_open!==true||!Number.isFinite(lo)||openings.get(b)!==lo||b>times.at(-1)||
     !Array.isArray(trips)||!trips.length)continue;
  const a=trips[0].ms;
  if(!Number.isFinite(a)||a<lo||a>=b||trips.some(e=>e.ms!==a||!e.key))continue;
  const keys=trips.map(e=>e.key);
  const logs=aligned?[...new Set(trips.map(e=>e.event_id).filter(Boolean))]:[];
  result.push({window:w.window,a,b,dt:b-a,keys,logs,aligned});
 }
 return result;
}

;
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

;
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

;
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

;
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
;
"use strict";

// Use the same contact gate as the device replay. Never shift the source clock.
window.paintTwinCursor = function paintTwinCursor(container, r) {
 const pane = document.createElement("section");
 pane.className = "twinCursor";
 container.replaceChildren(pane);
 const note = document.createElement("p");
 note.className = "tcNote";
 function unavailable(message) {
  note.textContent = message;
  pane.replaceChildren(note);
 }
 const q = r?.chronology, T = r?.wave?.ms, currents = r?.wave?.i;
 if (!Array.isArray(q?.windows) || q.windows.length < 2)
  return unavailable("需同一条录波内的两个合位窗。当前没有第二个合位窗。");
 if (q.aligned!==true || r.alignment_required)
  return unavailable("录波与日志尚未对时，暂不比较两次动作。");
 if (r.status !== "consistent" || (r.contact_check && r.contact_check.status !== "matched"))
  return unavailable("动作或接点记录仍有待核项。请先核对保护证据。");
 if (!Array.isArray(T) || T.length < 2 || !Array.isArray(currents) || currents.length !== 3 ||
     currents.some(v => !Array.isArray(v) || v.length !== T.length) ||
     T.some((t,i) => !Number.isFinite(t) || (i && t <= T[i-1])))
  return unavailable("三相电流不完整或时标不连续，无法对齐。");
 const contacts = arr(relay(r).breaker);
 if (contacts.some(c => !Number.isFinite(c?.ms) || !["open","closed"].includes(c.state)))
  return unavailable("分合位接点状态或时刻不完整。");
 const intervals = tripIntervals(r, T, contacts.slice().sort((a,b) => a.ms-b.ms));
 const pair = q.windows.slice(0,2).map(w => intervals.find(v => v.window === w.window));
 if (pair.some(w => !w?.aligned || !w.logs.length || !(w.dt > 0)) ||
     pair[0].window === pair[1].window || pair[0].b > q.windows[1].closed_ms)
  return unavailable("前两个合位窗缺少可核对的首动、日志或分位接点，暂不计算时差。");

 // Union of actual sample offsets, at nanosecond precision. No extrapolation.
 const samples = pair.map((w,k) => {
  const byOffset = new Map();
  T.forEach((t,i) => {
   if (t >= q.windows[k].closed_ms && t < w.b)
    byOffset.set(Math.round((t-w.a)*1e6)/1e6, i);
  });
  return byOffset;
 });
 if (samples.some(m => m.size < 2)) return unavailable("合位窗内样点不足，无法绘制波形。");
 const ticks = [...new Set([0,...samples[0].keys(),...samples[1].keys()])].sort((a,b)=>a-b);
 const first = ticks[0], last = Math.max(pair[0].dt,pair[1].dt);
 const X = t => (600*(t-first)/(last-first)).toFixed(3);
 const delta = pair[1].dt - pair[0].dt;
 pane.innerHTML = '<div class="tcTop"><strong>按复算首动对齐</strong><select aria-label="双窗电流相别"><option>A 相</option><option>B 相</option><option>C 相</option><option selected>各窗峰值相</option></select></div>' +
  '<div class="tcDelta">首动至分位，第二窗' + (Math.abs(delta)<1e-9 ? "与第一窗相同" :
   '比第一窗'+(delta>0?'长 ':'短 ')+'<strong>'+ms(Math.abs(delta))+'</strong>') + '</div>';
 const phase = pane.querySelector("select");
 // Display the largest absolute sample separately for each window. No fault classification.
 const strongest=samples.map(win=>{
  const peaks=currents.map(phase=>{
   let peak=0;
   for(const i of win.values()){
    if(!Number.isFinite(phase[i]))return NaN;
    peak=Math.max(peak,Math.abs(phase[i]));
   }
   return peak;
  });
  const peak=Math.max(...peaks);
  return peak>0 && peaks.indexOf(peak)===peaks.lastIndexOf(peak)?peaks.indexOf(peak):-1;
 });
 if(strongest.includes(-1)){phase.selectedIndex=0;phase.options[3].disabled=true}
 const channel=k=>phase.selectedIndex===3?strongest[k]:phase.selectedIndex;
 const tracks = pair.map((w,k) => {
  const track = document.createElement("div");
  track.className = "tcTrack";
  track.innerHTML = '<div class="tcRead"><b>窗 '+esc(w.window)+'</b><button type="button" title="定位原始录波"></button><span></span></div>' +
   '<svg viewBox="0 0 600 80" width="100%" height="74" preserveAspectRatio="none" role="img" aria-label="合位窗 '+esc(w.window)+' 二次电流">' +
   '<path d="M0 40H600 M0 6H600 M0 74H600" stroke="#323539"/>' +
   '<path d="M'+X(0)+' 0V80 M'+X(w.dt)+' 0V80" stroke="#979ba2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>' +
   '<path fill="none" stroke="'+(k?'#eca75a':'#79d2bc')+'" stroke-width="1.4" vector-effect="non-scaling-stroke"/>' +
   '<line y1="0" y2="80" stroke="#f8fafc" vector-effect="non-scaling-stroke"/></svg>' +
   '<small>首动 '+ms(w.a)+' → 分位 '+ms(w.b)+'　相隔 '+ms(w.dt)+'</small>';
  pane.append(track);
  const svg=track.querySelector("svg"), button=track.querySelector("button");
  const cursor=svg.querySelector("line"), reading=track.querySelector("span");
  button.onclick=()=>{
   const i=samples[k].get(ticks[range.valueAsNumber]);
   if (i !== undefined) window.seekWorkspace(T[i]);
  };
  svg.onpointerdown=svg.onpointermove=e=>{
   const rect=svg.getBoundingClientRect();
   if (rect.width) move(nearestSample(ticks,first+(e.clientX-rect.left)/rect.width*(last-first)));
  };
  return {label:track.querySelector("b"),curve:svg.querySelector("path[fill=none]"),cursor,button,reading};
 });
 const controls = document.createElement("div");
 controls.className = "tcControl";
 controls.innerHTML='<output></output><button type="button">回到首动</button>';
 const range=document.createElement("input");
 range.type="range";range.className="tcRange";range.min="0";range.max=String(ticks.length-1);
 range.setAttribute("aria-label","双窗同步游标");
 pane.append(controls,range,note);
 function move(index) {
  range.value=String(index);
  const t=ticks[index], label="相对首动 "+(t>0?"+":"")+ms(t);
  controls.firstElementChild.textContent=label;
  range.setAttribute("aria-valuetext",label);
  tracks.forEach(({cursor,button,reading},k)=>{
   const i=samples[k].get(t);
   cursor.setAttribute("x1",X(t));cursor.setAttribute("x2",X(t));
   button.disabled=i===undefined;button.textContent=ms(T[i]);
   reading.textContent=amp(currents[channel(k)][i]);
  });
  link.disabled=tracks.some(({button})=>button.disabled);
 }
 function draw() {
  let peak=0;
  samples.forEach((win,k)=>{
   const values=currents[channel(k)];
   for (const i of win.values()) if (Number.isFinite(values[i])) peak=Math.max(peak,Math.abs(values[i]));
  });
  tracks.forEach(({curve,label},k)=>{
   const values=currents[channel(k)];
   label.textContent="窗 "+pair[k].window+" · "+"ABC"[channel(k)]+" 相";
   curve.ownerSVGElement.setAttribute("aria-label",label.textContent+" 二次电流");
   let d="",pen="M";
   for (const [t,i] of samples[k]) {
    if (!Number.isFinite(values[i])) {pen="M";continue}
    d+=pen+X(t)+" "+(40-34*values[i]/(peak||1)).toFixed(2);
    pen="L";
   }
   curve.setAttribute("d",d);
  });
  note.textContent=(q.windows.length>2?"仅对照前两窗。":"")+(r.record?.n>T.length?"抽点预览。":"")+
   (phase.selectedIndex===3?"各窗显示电流绝对峰值最大的相。":"")+"两轨共用 ±"+fmt(peak,4)+" A 量程。点时间查看原样点。分位时刻及缺样处留空。记录时差不能当作机械分闸时间。";
  move(range.valueAsNumber);
 }
 controls.lastElementChild.onclick=()=>move(ticks.indexOf(0));
 const link=document.createElement("button");
 link.type="button";link.textContent="多轨对照";
 link.onclick=()=>{
  const times=samples.map(win=>T[win.get(ticks[range.valueAsNumber])]);
  if(times.every(Number.isFinite))window.openScopeView(...times);
 };
 controls.append(link);
 range.oninput=()=>move(range.valueAsNumber);
 phase.onchange=draw;
 range.value=String(ticks.indexOf(0));draw();
 return pair;
};

;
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

;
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

;
"use strict";
(()=>{
 const start=$("#welcome"), dialog=$("#mechanism"), poster=$("#wPoster"), film=$("#motionFilm");
 const seek=$("#mSeek"),play=$("#mPlay"),cad=$("#motion3D"),hint=$("#mHint"),defaultHint=hint.textContent;
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const events=[[0,"初始合位"],[224,"分闸"],[337,"重合"],[586,"再分闸"]];
 const pictures=[],framesPS=[],ps=$("#motionPS");
 let loading,poses,path,sim,playing,teaser,last;

 const bundles=[{"url":"./studio-bcf4861b6d.bin","ends":[0,116946,234762,352538,470904,589370,708608,827152,947872,1067332,1186654,1306264,1425906,1545936,1666286,1786468,1907104,2028076,2149170,2270410,2391722,2513338,2634980,2756512,2878256,3000280,3122282,3244432,3366796,3489364,3612192,3734336,3856960,3979512],"type":"image/webp"},{"url":"./studio-b005a2d3d4.bin","ends":[0,53735,107487,161256,215029,268817,322605,376489,430315,484140,537999,591874,645750,699658,753663,807666,861791,915877,970062,1024341,1078784,1133469,1188096,1242601,1297150,1351655,1406261,1460750,1515291,1569820,1624300,1678902,1733501,1787969,1842483,1897047,1951560,2006035,2060632,2115216,2169786,2224374],"type":"image/png"}];
 async function packedImage(i,siemens){
  const b=bundles[Number(siemens)];
  b.request??=fetch(b.url).then(async r=>{
   if(!r.ok)throw Error('帧文件未就绪');
   const blob=await r.blob();
   if(blob.size!==b.ends.at(-1))throw Error('帧文件不完整');
   return blob
  });
  const frames=await b.request;
  const src=URL.createObjectURL(frames.slice(b.ends[i],b.ends[i+1],b.type));
  try{const img=new Image();img.src=src;await img.decode();return img}
  finally{URL.revokeObjectURL(src)}
 }
 async function picture(i,siemens=false,posterOnly=false){
  const dest=siemens?framesPS:pictures;
  if(dest[i])return dest[i];
  if(!posterOnly){
   try{return dest[i]=await packedImage(i,siemens)}
   catch{ /* The original frames remain available as a fallback. */ }
  }
  const img=new Image();
  img.src=siemens?"./motion_ps/frames/"+String(i).padStart(2,"0")+".png":"./motion_blend/frames/"+String(i).padStart(3,"0")+".webp";
  await img.decode();dest[i]=img;return img;
 }
 function paint(canvas,i){
  const ctx=canvas.getContext("2d");
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage((canvas===ps?framesPS:pictures)[i],0,0,canvas.width,canvas.height);
 }
 async function init(){
  const [geometry,track]=await Promise.all(["./motion_blend/pose.json","./motion_ps/native_motion.json"].map(async u=>(await fetch(u)).json()));
  const rows=track.frames;
  if(track.transition_ms!==40||track.stroke_mm!==28||geometry.length!==33||geometry.some((v,i)=>v.frame!==i||
   Math.abs(v.gap_mm-i*28/32)>.001||![v.gap_mm,v.crank_deg,v.spring_mm].every(Number.isFinite))||
   rows.length!==587||rows.some((v,i)=>v.t_ms!==i||!Number.isFinite(v.tip_mm)||Math.abs(v.joint_mm+v.tip_mm-860)>.001||
    !Number.isFinite(v.joint_mm)||v.joint_mm<-.001||v.joint_mm>28.001)||
   events.some(([ms],i)=>!rows.some(v=>v.t_ms===ms&&Math.abs(v.joint_mm-(i%2)*28)<.001))) throw Error("motion");
  for(let j=0;j<33;j+=5)await Promise.all(geometry.slice(j,j+5).map(v=>picture(v.frame)));
  poses=geometry;path=rows;
 }
 function ready(){return loading??=init().catch(e=>{loading=null;throw e})}
 function poseAt(ms){
  const gap=path[Math.round(ms)].joint_mm;
  return poses[Math.round(gap*32/28)];
 }
 // Start with one quiet stroke. Keep import available even if the model files are missing.
 async function preview(){
  try{
   await picture(32,false,true);paint(poster,32);
   await new Promise(resolve=>setTimeout(resolve,250));
   if(reduced.matches||start.hidden||dialog.open||matchMedia("(max-width: 800px)").matches||navigator.connection?.saveData)return;
   await ready();
   if(start.hidden||dialog.open)return;
   const t=performance.now();
   function next(now){
    if(start.hidden||dialog.open||reduced.matches)return;
    const n=Math.max(0,Math.min(1,(now-t)/1650));
    paint(poster,poseAt(184+n*40).frame);
    if(n<1)teaser=requestAnimationFrame(next);
   }
   teaser=requestAnimationFrame(next);
  }catch{
   if(!pictures[32]){
    $("#wMachine").hidden=true;
    $("#wError").textContent="机构画面暂时不可用。仍可查看内置案例。";
   }
  }
 }
 window.showStart=()=>{
  if(inflight)return;
  start.hidden=false;$("#wError").textContent="";
  const resume=$("#wResume");
  resume.hidden=!batch;
  if(batch)resume.textContent="继续查看　"+(sampleTitle(current())||current().id||"当前记录")+" →";
  start.scrollTop=0;
  $("#tryDemo").focus({preventScroll:true});
  if(!pictures[32])preview();
 };
 window.dismissStart=()=>{cancelAnimationFrame(teaser);start.hidden=true};
 $("#wResume").onclick=()=>{dismissStart();showLaunch()};
 $("#openPair").onclick=()=>$("#files").click();
 $("#openBatch").onclick=()=>$("#directory").click();
 $("#tryDemo").onclick=async()=>{
  if(inflight)return;
  inflight=true;$("#wError").textContent="";
  try{
   await firstView(true);
  }finally{
   inflight=false;
   if(start.hidden)showLaunch();
  }
 };
 document.addEventListener("keydown",e=>{
  if(start.hidden||$("dialog[open]"))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="o"){
   e.preventDefault();if(!inflight)$("#tryDemo").click();
  }
  if(e.key==="Escape"&&batch&&!inflight)$("#wResume").click();
 });
 const busy=$("#busy");
 new MutationObserver(()=>{start.inert=!busy.hidden}).observe(busy,{attributes:true,attributeFilter:["hidden"]});
 function pause(){
  cancelAnimationFrame(playing);playing=0;play.textContent=+seek.value===586?"重播":"播放";
 }
 function draw(ms){
  seek.value=Math.round(ms);$("#mTime").textContent=seek.value+" ms";
  const t=+seek.value,p=poseAt(t),gap=Math.min(28,Math.max(0,path[t].joint_mm));
  $("#mGap").textContent=Number(gap.toFixed(3))+" mm";
  $("#mState").textContent=gap===0?"合位":gap===28?"分位":t>224&&t<337?"正在合闸":"正在分闸";
  if(!cad.hidden)sim?.stroke(gap);
  $("#mNeedle").style.left=(ms/586*100)+"%";
  // Interpolate the secondary readouts between the two nearest Blender poses.
  const pos=gap*32/28,lo=poses[Math.floor(pos)],hi=poses[Math.ceil(pos)];
  const read=key=>(lo[key]+(hi[key]-lo[key])*(pos-lo.frame)).toFixed(1);
  $("#mCrank").textContent=read("crank_deg")+"°";
  $("#mSpring").textContent=read("spring_mm")+" mm";
  if(!ps.hidden){
   const clamp=x=>Math.max(0,Math.min(40,t-x));
   const frame=clamp(184)-clamp(297)+clamp(546);
   if(+ps.dataset.pose!==frame){paint(ps,frame);ps.dataset.pose=frame}
   $("#mTip").textContent=Number(path[t].tip_mm.toFixed(3))+" mm";
  }
  if(last!==p){
   paint(film,p.frame);
   last=p;
  }
  for(const btn of $("#mEvents").children)btn.setAttribute("aria-pressed",btn.value===seek.value);
  if(!playing)play.textContent=ms>=586?"重播":"播放";
 }
 function toggle(){
  if(playing)return pause();
  if(+seek.value>=586)draw(0);
  // Slow down contact travel more than the holds, while preserving the recorded event axis.
  const times=[0,184,224,297,337,546,586],clock=[0,620,2120,2770,4270,5010,6510];
  function at(v,x,y){
   const i=x.findIndex(t=>t>v);
   return i<0?y.at(-1):y[i-1]+(v-x[i-1])*(y[i]-y[i-1])/(x[i]-x[i-1]);
  }
  const base=performance.now()-at(+seek.value,times,clock);
  function next(now){
   const ms=at(Math.max(0,now-base),clock,times);
   draw(ms);if(ms===586)pause();else playing=requestAnimationFrame(next);
  }
  play.textContent="暂停";playing=requestAnimationFrame(next);
 }
 play.onclick=toggle;
 seek.oninput=()=>{pause();draw(+seek.value)};
 for(const [ms,label] of events){
  const b=document.createElement("button");b.value=ms;b.textContent=label;b.title=ms+" ms";
  b.onclick=()=>{pause();draw(ms)};
  $("#mEvents").append(b);
 }
 function switchView(live){
  cad.hidden=!live;film.hidden=live;ps.hidden=true;
  $("#mPs").setAttribute("aria-pressed","false");
  $("#mHeight").hidden=true;$("#mAngle").hidden=$("#mElastic").hidden=false;
  $("#mCad").setAttribute("aria-pressed",String(live));$("#mFilm").setAttribute("aria-pressed",String(!live));
  $("#mOrbit").hidden=!live;
  hint.textContent=live?"拖动旋转，滚轮缩放。调整剖切深度可查看触头内部。":defaultHint;
 }
 $("#mFilm").onclick=()=>switchView(false);
 $("#mPs").onclick=async()=>{
  const resume=!!playing;pause();
  $("#mFilm").disabled=$("#mCad").disabled=$("#mPs").disabled=true;
  hint.textContent="正在载入西门子机构剖面…";
  try{
   for(let j=0;j<41;j+=5)await Promise.all(Array.from({length:Math.min(5,41-j)},(_,k)=>picture(j+k,true)));
   if(!dialog.open)return;
   switchView(false);film.hidden=true;ps.hidden=false;
   $("#mFilm").setAttribute("aria-pressed","false");$("#mPs").setAttribute("aria-pressed","true");
   $("#mAngle").hidden=$("#mElastic").hidden=true;$("#mHeight").hidden=false;
   hint.textContent="Process Simulate 原生视图。拖动滑杆，查看三相触头的同步位移。";
   draw(+seek.value);if(resume&&!playing)toggle();
  }catch{hint.textContent="西门子视图缺少画面，请检查 motion_ps 目录。"}
  finally{$("#mFilm").disabled=$("#mCad").disabled=$("#mPs").disabled=false}
 };
 $("#mCut").oninput=()=>sim?.cut(+$("#mCut").value/100);
 $("#mReset").onclick=()=>{sim?.reset();$("#mCut").value=50;sim?.cut(.5)};
 $("#mCad").onclick=async()=>{
  switchView(true);
  if(!sim){
   $("#mPs").disabled=$("#mCad").disabled=true;
   hint.textContent="正在载入三维模型…";
   try{
    const {cabinet}=await import("./cabinet.js");
    sim=await cabinet(cad,new AbortController().signal,{teaching:true});
   }catch{
    switchView(false);hint.textContent="未能载入三维剖面，仍可拖动下方滑杆查看机构联动。";return;
   }finally{$("#mPs").disabled=$("#mCad").disabled=false}
  }
  if(!cad.hidden&&dialog.open){
   switchView(true);sim.stroke(path[+seek.value].joint_mm);$("#mCut").oninput();
  }
 };
 $("#mWave").onclick=e=>{
  if(!path)return;
  const box=e.currentTarget.getBoundingClientRect();
  pause();draw(Math.max(0,Math.min(586,(e.clientX-box.left)/box.width*586)));
 };
 async function showTrace(){
  const example=await readExample();
  const record=example?.cases.find(r=>r.id==="01_reclose");
  if(!record?.wave||record.relay?.bay!=="F-103"||!dialog.open)return;
  const {ms,i}=record.wave,limit=ms.findIndex(v=>v>=586);
  if(limit<1)return;
  const ctx=$("#mTrace").getContext("2d");
  ctx.clearRect(0,0,1800,104);
  const peak=Math.max(...i.flat().map(Math.abs))||1;
  for(const [channel,y] of i.entries()){
   ctx.strokeStyle=["#6cddc3","#95b9fc","#ffb457"][channel];ctx.lineWidth=1.7;ctx.beginPath();
   for(let n=0;n<=limit;n++)ctx.lineTo(ms[n]/586*1800,52-y[n]*49/peak);
   ctx.stroke();
  }
  $("#mJump").hidden=!!batch&&(!batch.preview||current().id!==record.id||batch.run!==example.run);
  $("#mWave").hidden=false;
 }
 $("#mJump").onclick=async()=>{
  const ms=+seek.value;
  dialog.close();
  if(!batch)await $("#tryDemo").onclick();
  else if(!start.hidden)$("#wResume").click();
  if(batch?.preview&&current().id==="01_reclose")window.seekWorkspace(ms);
 };
 window.showMechanism=async()=>{
  if(dialog.open||inflight)return;
  cancelAnimationFrame(teaser);
  if(pictures[32])paint(poster,32);
  switchView(false);dialog.showModal();dialog.scrollTop=0;
  $("#mJump").hidden=$("#mWave").hidden=true;
  showTrace();
  play.disabled=seek.disabled=$("#mCad").disabled=$("#mPs").disabled=true;$("#mEvents").inert=true;
  hint.textContent="正在载入分合闸动作…";
  try{await ready()}catch{
   hint.textContent="机构数据不完整。请检查录微目录中的 motion_blend 和 motion_ps。";return;
  }
  if(!dialog.open)return;
  hint.textContent=defaultHint;play.disabled=seek.disabled=$("#mCad").disabled=$("#mPs").disabled=false;$("#mEvents").inert=false;
  draw(reduced.matches?224:0);if(!reduced.matches)toggle();
 };
 $("#wMachine").onclick=showMechanism;
 $("#mClose").onclick=()=>dialog.close();
 dialog.onclose=pause;
 document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
})();