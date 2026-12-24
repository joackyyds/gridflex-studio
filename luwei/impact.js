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
