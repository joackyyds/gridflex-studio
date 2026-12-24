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
