"use strict";
(()=>{
 const start=$("#welcome"), dialog=$("#mechanism"), poster=$("#wPoster"), film=$("#motionFilm");
 const seek=$("#mSeek"),play=$("#mPlay"),cad=$("#motion3D"),hint=$("#mHint"),defaultHint=hint.textContent;
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const events=[[0,"初始合位"],[224,"分闸"],[337,"重合"],[586,"再分闸"]];
 const pictures=[],framesPS=[],ps=$("#motionPS");
 let loading,poses,path,sim,playing,teaser,last;
 async function picture(i,siemens=false){
  const dest=siemens?framesPS:pictures;
  if(dest[i])return dest[i];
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
   await picture(32);paint(poster,32);
   await new Promise(resolve=>setTimeout(resolve,250));
   if(reduced.matches||start.hidden||dialog.open)return;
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