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
