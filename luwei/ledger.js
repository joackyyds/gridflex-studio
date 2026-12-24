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
