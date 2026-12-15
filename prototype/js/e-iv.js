/* JobPilot 原型 · 企业端 · 面试：面试安排、面试方案、AI 面试报告复核、题库和评分表。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, UI = JP.UI, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Ava, Tabs, Empty, Hd, Note, PageHead, Page, Kv, EditLine, Input, Area, Sel } = UI;
  const me = id => JP.me.id === id;
  const jn = j => j.short || j.title;
  const rubric = k => JP.RUBRIC[k] || ['讲不清', '能讲清做法', '做法、取舍和代价都讲得清'];

  const Hub = ({ q }) => {
    const s = JP.S.ent, tab = q.tab || 'cal', evs = L.eEvents(), now = JP.now(), up = evs.filter(e => JP.D(e.at) > new Date(now.getTime() - 86400000)), mineT = L.eTodos(JP.me.id).filter(t => t.interview);
    const days = {}; up.forEach(e => { (days[e.at.slice(0, 10)] = days[e.at.slice(0, 10)] || []).push(e); });
    const [key, setKey] = useState('perf'), [nq, setNq] = useState(''), bank = s.bank, keys = Object.keys(bank.items);
    return html`<${Page}>
      <${PageHead} title="面试" sub=${'近期安排 ' + up.length + ' 项 · 我的待办 ' + mineT.length + ' 项'} />
      <${Tabs} v=${tab} on=${k => JP.go('/e/iv?tab=' + k, true)} items=${[{ k: 'cal', t: '面试安排', n: up.length, q: 1 }, { k: 'todo', t: '我的待办', n: mineT.length }, { k: 'bank', t: '题库和评分表', n: JP.sum(keys, k => bank.items[k].length), q: 1 }]} />
      ${tab === 'cal' ? html`<div class="mt16">${Object.keys(days).length ? Object.keys(days).map(d => html`<${Hd} t=${JP.fmt.day(d)} sub=${JP.fmt.mdw(d)} /><div class="card tblw"><table class="tbl"><tbody>${days[d].map(e => html`<tr class="click" onClick=${() => JP.go('/e/cands/' + e.c.id)}><td class="mono b" style="width:70px">${JP.fmt.hm(e.at)}</td><td><b>${e.c.name}</b><small>${[e.c.sch, e.c.deg].filter(Boolean).join(' · ')}</small></td><td>${e.t}<small>${e.jn}</small></td><td>${e.by ? L.who(e.by) : '候选人自己完成'}<small>${e.where}</small></td>
            <td style="width:150px">${e.ai ? html`<${Tag} c="sky">等候选人作答<//>` : e.done ? html`<${Tag} c="mint">评价已填<//>` : JP.D(e.at) < now ? html`<${Tag} c="lemon">评价待填写<//>` : html`<${Tag} c="plain">已约<//>`}</td></tr>`)}</tbody></table></div>`) : html`<div class="card"><${Empty} ic="calendar-dots" t="近期没有面试安排" /></div>`}</div>` : null}
      ${tab === 'todo' ? html`<div class="card mt16">${mineT.length ? mineT.map((t, i) => html`<a class="msgrow" style=${i ? '' : 'border-top:0'} onClick=${() => JP.go(t.go)}><${Ic} n=${t.ic} /><div class="grow"><p class="b">${t.t}</p><p class="sm mut">${t.sub}</p></div><${Btn} s="s" k="p">处理<//></a>`) : html`<${Empty} ic="check" t="面试相关的事都处理完了" />`}</div>` : null}
      ${tab === 'bank' ? html`<div class="cols l3 mt16"><div class="card pad-s"><p class="sm mut">第 ${bank.ver} 版 · ${JP.fmt.agoX(bank.at)}更新</p><div class="col g6 mt8">${keys.map(k => html`<a class=${cls('file', key === k && 'on')} onClick=${() => setKey(k)}><span class="grow b">${JP.SK[k]}</span><small>${bank.items[k].length} 道</small></a>`)}</div></div>
          <div><div class="card pad"><div class="row"><h3 class="b" style="font-size:15.5px">${JP.SK[key]}</h3><span class="sm mut">面试方案里核实这项能力时，优先用这里的题</span></div>
              ${bank.items[key].length ? bank.items[key].map((x, i) => html`<div class="box mt12"><div class="row top"><span class="mono mut">${i + 1}</span><div class="grow"><p class="b"><${EditLine} v=${x.q} area=${true} on=${v => A.bankSet(key, x.id, { q: v })} /></p>${x.f.length ? html`<p class="sm ink2 mt4">追问：${x.f.join('　')}</p>` : null}<p class="sm mut mt4">${x.by === 'ai' ? '复盘时助手建议加入' : L.who(x.by) + '添加'} · ${JP.fmt.ymd(x.at)}${x.isNew ? html` <${Tag} c="lemon">新加的<//>` : null}</p></div><button type="button" class="ibtn tip" data-tip="删除" aria-label="删除" onClick=${() => A.bankDel(key, x.id)}><${Ic} n="trash" c="m" /></button></div></div>`) : html`<${Empty} ic="question" t="这项能力还没有题" sub="面试方案里会由助手临时起草，建议补上固定的题。" />`}
              <div class="row mt12"><${Input} v=${nq} set=${setNq} ph="加一道题" onEnter=${v => { if (v.trim()) { A.bankAdd(key, v.trim()); setNq(''); } }} /><${Btn} dis=${!nq.trim()} on=${() => { A.bankAdd(key, nq.trim()); setNq(''); }}>添加<//></div></div>
            <div class="card pad"><h3 class="b" style="font-size:15px">评分表</h3><table class="tbl mt8"><tbody>${rubric(key).map((x, i) => html`<tr><td class="mono b" style="width:64px">${[1, 3, 5][i]} 分</td><td>${x}</td></tr>`)}</tbody></table><p class="sm mut mt8">2 分和 4 分在相邻两档之间。</p></div></div></div>` : null}
    <//>`;
  };

  /* 面试方案：助手按要核实的任职要求起草，面试官改完确认 */
  const Plan = ({ id }) => {
    const c = L.cand(id), [nk, setNk] = useState('');
    if (!c || !c.iv) return html`<${Page}><${Empty} ic="list-checks" t="这位候选人还没有安排 AI 面试"><${Btn} on=${() => JP.go('/e/cands' + (c ? '/' + id : ''))}>返回<//><//><//>`;
    const job = L.job(c.jobId), plan = c.iv.plan || { qs: [], ok: false }, can = me('mgr') && c.stage === 'ai' && c.sub === 'plan' && !plan.ok, rows = L.candMatch(c), bank = JP.S.ent.bank.items;
    const qs = plan.qs || [], set = fn => A.planSet(id, fn), more = job.reqs.filter(r => !qs.some(x => x.key === r.key));
    const add = k => set(p => { p.qs = (p.qs || []).concat(A.planDraft(c, [k])); });
    return html`<header class="ws-h" style="padding-bottom:12px"><div class="ws-t"><a class="ibtn" aria-label="返回" onClick=${() => JP.back('/e/cands/' + id)}><${Ic} n="arrow-left" /></a><h1>${c.name} · AI 面试方案</h1><${Tag} c=${plan.ok ? 'mint' : 'lemon'}>${plan.ok ? '已确认' : '待确认'}<//><span class="sm mut nw">${jn(job)}</span>
        <div class="acts">${can ? html`<${Btn} s="s" k="p" dis=${!qs.length} on=${() => { A.planOk(id); JP.toast('方案已确认，待 HR 发送邀请'); JP.back('/e/cands/' + id); }}>确认方案<//>` : plan.ok ? html`<span class="sm mut">${L.who(plan.by)} · ${JP.fmt.agoX(plan.at)}确认</span>` : html`<span class="sm mut">待用人负责人确认</span>`}</div></div></header>
      <div class="ws-b"><div class="ws-scroll"><div class="ws-in" style="max-width:880px">
        <div class="card pad"><div class="row"><h3 class="b" style="font-size:15px">这场面试要核实什么</h3><span class="sp"></span><span class="sm mut">${L.who(job.mgr)}选的</span></div>
          <div class="col g8 mt12">${c.iv.keys.map(k => { const r = rows.find(x => x.req.key === k); return r ? html`<div class="box row top"><div class="grow"><p class="b">${r.req.text}</p><p class="sm mut">${r.hit[0] ? '简历上写的是：' + r.hit[0].text : '简历里没有相关内容'}</p></div><${Ev} s=${r.st} /></div>` : null; })}</div></div>
        <${Hd} t="题目" sub=${qs.length + ' 道，每道最多追问两次，约 ' + Math.max(10, qs.length * 7) + ' 分钟'} />
        ${qs.length ? qs.map((x, i) => html`<div class="card pad"><div class="row top"><span class="num">${i + 1}</span><div class="grow"><div class="row"><${Tag} c="plain">${JP.SK[x.key]}<//><span class="sm mut">${x.from}</span></div>
            <p class="b mt8" style="font-size:15px">${can ? html`<${EditLine} v=${x.q} area=${true} on=${v => set(p => { p.qs[i].q = v; })} />` : x.q}</p>
            ${x.f.map((f, k) => html`<p class="row top g6 mt4 ink2"><span class="sm mut nw" style="padding-top:1px">追问 ${k + 1}</span><span class="grow">${can ? html`<${EditLine} v=${f} on=${v => set(p => { p.qs[i].f[k] = v; })} />` : f}</span>${can ? html`<button type="button" class="ibtn" style="width:22px;height:22px" aria-label="删除追问" onClick=${() => set(p => { p.qs[i].f.splice(k, 1); })}><${Ic} n="x" c="s" /></button>` : null}</p>`)}
            ${can && x.f.length < 2 ? html`<p class="mt4"><${Lnk} on=${() => set(p => { p.qs[i].f.push('能再具体一点吗？'); })}>加一个追问<//></p>` : null}
            <div class="g3 mt12 stack0">${rubric(x.key).map((t, k) => html`<div class="box sm"><b class="mono">${[1, 3, 5][k]} 分</b><p class="ink2">${t}</p></div>`)}</div></div>
            ${can ? html`<button type="button" class="ibtn tip" data-tip="去掉这道题" aria-label="去掉这道题" onClick=${() => set(p => { p.qs.splice(i, 1); })}><${Ic} n="trash" c="m" /></button>` : null}</div></div>`) : html`<div class="card"><${Empty} ic="list-checks" t="还没有题目" /></div>`}
        ${can ? html`<div class="row mt16 wrap"><span class="sm b">再加一道：</span>${job.reqs.map(r => html`<button type="button" class="fchip" onClick=${() => add(r.key)}><${Ic} n="plus" />${JP.SK[r.key]}<span class="mut">${(bank[r.key] || []).length ? '题库' : '助手起草'}</span></button>`)}</div>` : null}
        <${Note} c="plain"><p>候选人看到的只有题目。追问要不要问，看候选人的回答：答得太短、没有数字、看不出本人做了什么，会先追问这些，再用上面写的追问。</p><//>
      </div></div></div>`;
  };

  /* AI 面试报告：助手整理回答和建议分，面试官复核后才算数 */
  const Report = ({ id }) => {
    const c = L.cand(id), rep = c && c.iv && c.iv.report, [sc, setSc] = useState({}), [note, setNote] = useState('');
    if (!rep) return html`<${Page}><${Empty} ic="clipboard-text" t=${c ? c.name + '还没有完成 AI 面试' : '没有这位候选人'}><${Btn} on=${() => JP.go('/e/cands' + (c ? '/' + id : ''))}>返回<//><//><//>`;
    const job = L.job(c.jobId), done = !!rep.reviewed, can = me('mgr') && c.stage === 'ai' && c.sub === 'report' && !done, t = L.candTurn(c);
    const val = it => (done ? it.score : sc[it.key] || it.ai), M = UI.candModals;
    return html`<${Page}>
      <${PageHead} back=${() => JP.back('/e/cands/' + id)} crumb=${[['候选人', '/e/cands?job=' + c.jobId], [c.name, '/e/cands/' + id], ['AI 面试报告']]} title=${c.name + ' · AI 面试报告'} sub=${jn(job) + '　' + JP.fmt.mdw(rep.at) + '完成　' + rep.items.length + ' 道题'}>
        <${Tag} c=${done ? 'mint' : 'lemon'} lg=${true}>${done ? L.who(rep.reviewed.by) + '已复核' : '待复核'}<//>
        ${can ? html`<${Btn} k="p" on=${() => { A.reportReview(id, Object.assign({}, ...rep.items.map(it => ({ [it.key]: val(it) }))), note.trim()); JP.toast('复核完成，请确认是否进入二面'); }}>复核完成<//>` : null}
        ${done && c.stage === 'ai' && c.sub === 'decide' && me('mgr') ? html`<${Btn} k="p" on=${() => JP.modal(M.DecideModal, { id, pass: true })}>进入二面<//><${Btn} on=${() => JP.modal(M.DecideModal, { id, pass: false })}>不通过<//>` : null}<//>
      <div class=${cls('banner', t.who === JP.me.id ? '' : 'plain')}><${Ic} n="info" /><span>${done ? '下方为复核后的评分，候选人仅能看到 HR 发出的反馈。' : can ? '助手已根据回答整理建议分。请对照原话逐题复核，可直接调整评分。' : '助手已整理候选人回答和建议分，待用人负责人复核。'}</span></div>
      ${rep.items.map((it, i) => html`<div class="card pad"><div class="row top"><span class="num">${i + 1}</span><div class="grow"><div class="row"><${Tag} c="plain">${JP.SK[it.key]}<//><${Tag} c=${JP.GRADE[it.g].c}>助手整理：${JP.GRADE[it.g].t}<//></div><p class="b mt8" style="font-size:15px">${it.q}</p>
          ${it.turns ? it.turns.map((tn, k) => html`${k ? html`<p class="sm mut mt12">追问：${tn.q}</p>` : null}<p class="quote mt8">${tn.a || '没有作答'}${tn.why && tn.why.length ? html`<small>${tn.why.join('；').replace(/你本人/g, '本人')}</small>` : null}</p>`) : it.quotes.map(x => html`<p class="quote mt8">${x}</p>`)}</div>
          <div style="width:216px;flex:none"><p class="sm mut">${done ? '复核评分' : '建议分 ' + it.ai + (can ? '，可调整' : '')}</p><span class=${cls('score mt4', !can && !done && 'ai')}>${[1, 2, 3, 4, 5].map(n => (can ? html`<button type="button" class=${val(it) === n ? 'on' : ''} onClick=${() => setSc(Object.assign({}, sc, { [it.key]: n }))}>${n}</button>` : html`<i class=${val(it) === n ? 'on' : ''}>${n}</i>`))}</span>
            <p class="sm mut mt8">${rubric(it.key)[val(it) <= 2 ? 0 : val(it) <= 3 ? 1 : 2]}</p></div></div></div>`)}
      ${can ? html`<div class="card pad"><h3 class="b" style="font-size:15px">复核意见</h3><div class="mt8"><${Area} v=${note} set=${setNote} rows="3" ph="记录已核实的能力和二面需要追问的问题" /></div></div>` : rep.note ? html`<div class="card pad"><h3 class="b" style="font-size:15px">复核意见</h3><p class="quote mt8">${rep.note}<small>${L.who(rep.reviewed.by)} · ${JP.fmt.ago(rep.reviewed.at)}</small></p></div>` : null}
    <//>`;
  };

  JP.page('e/iv/plan/:id', Plan, { asst: true, ctx: p => { const c = L.cand(p.id); return { key: 'cand:' + p.id, candId: p.id, jobId: c && c.jobId, plan: true, label: c ? c.name + ' · 面试方案' : '', sug: me('mgr') && c?.sub === 'plan' ? ['加一道方案设计的题', '哪几条还没有材料证明'] : ['哪几条还没有材料证明'] }; } });
  JP.page('e/iv/report/:id', Report, { ctx: p => { const c = L.cand(p.id); return { key: 'cand:' + p.id, candId: p.id, jobId: c && c.jobId, label: c ? c.name + ' · 面试报告' : '', sug: ['哪几条还没有材料证明', me('mgr') ? '面试该问什么' : '起草一份通知'] }; } });
  JP.page('e/iv', Hub, { ctx: () => ({ key: 'iv', label: '', sug: ['今天有哪些要处理'] }) });

  const KEYS = [[/性能/, 'perf'], [/数据库|SQL/i, 'sql'], [/分布式|幂等/, 'dist'], [/协作|沟通/, 'collab'], [/设计|方案/, 'design'], [/Go|Java/i, 'go']];
  JP.skill({ id: 'iv.add', side: 'e', when: c => !!c.plan, m: /加一道|再来一道|加题|补一道/, run: (ctx, text) => { const k = (KEYS.find(x => x[0].test(text)) || [0, 'design'])[1], c = L.cand(ctx.candId);
    if (!me('mgr') || c.stage !== 'ai' || c.sub !== 'plan' || c.iv.plan?.ok) return { steps: [], done: () => ({ text: me('mgr') ? '当前面试方案已结束编辑。' : '面试题由用人负责人编辑和确认。' }) };
    return { steps: ['在题库里找「' + JP.SK[k] + '」的题', '结合简历上的说法改写'], done: () => {
      const active = L.cand(ctx.candId);
      if (!me('mgr') || active?.stage !== 'ai' || active.sub !== 'plan' || active.iv.plan?.ok) return { text: '面试任务已变更，请查看最新方案。' };
      const q = A.planDraft(active, [k])[0]; A.planSet(ctx.candId, p => { p.qs = (p.qs || []).concat(q); }); return { text: '加了一道「' + JP.SK[k] + '」的题，放在最后：\n' + q.q + '\n不合适可以直接改。' }; } }; } });
})();
