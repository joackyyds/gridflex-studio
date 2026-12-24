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
