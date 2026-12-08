/* JobPilot 原型 · 企业端 · 首页和职位：待办、职位列表、职位详情、新建职位（HR 填条件，用人经理写工作内容，助手起草任职要求）。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, UI = JP.UI, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ava, Empty, Hd, Note, PageHead, Page, Kv, EditLine, Input, Sel, Field, Stamp } = UI;
  const me = id => JP.me.id === id;
  const jn = j => j.short || j.title || '未命名职位';
  const ST = { open: ['招聘中', 'mint'], draft: ['未发布', 'lemon'], closed: ['已关闭', 'plain'] };
  const Pipe = ({ id, go }) => { const cnt = L.stageCount(id); return html`<div class="pipe">${JP.STG_ORDER.map(k => html`<a onClick=${() => JP.go('/e/cands?job=' + id + '&stage=' + k)}><small>${JP.STG[k].t}</small><b>${cnt[k]}</b></a>`)}</div>`; };

  /* ── 首页 ───────────────────────────────────────────── */
  const EHome = ({ ctx }) => {
    const s = JP.S.ent, r = JP.me, todos = L.eTodos(r.id), now = JP.now(), h = now.getHours(), [ask, setAsk] = useState('');
    const evs = L.eEvents().filter(e => JP.D(e.at) > new Date(now.getTime() - 3600000) && JP.dayDiff(e.at) <= 3 && (r.id !== 'itv' || e.by === 'itv' || e.ai));
    const jobs = s.jobs.filter(j => j.st === 'open'), part = h < 11 ? '早上' : h < 13 ? '中午' : h < 18 ? '下午' : '晚上';
    const send = v => { const x = (v || ask).trim(); if (!x) return; setAsk(''); JP.openAsst(); JP.ask(ctx, x); };
    return html`<${Page}>
      <section class="hero"><div><p class="hello">${JP.fmt.wd(now)}${part}好，${r.name} · 澄明支付 ${r.role}</p><h1 class="dsp">${todos.length ? html`有<mark>${todos.length} 件事</mark>等你处理` : '现在没有要你处理的事'}</h1>
          <p class="sub">${todos.length ? '先处理：' + todos[0].t + (todos[0].sub ? '，' + todos[0].sub : '') + '。' : '有新的事会放到这里。'}</p></div>
        <div><form class="ask big" onSubmit=${e => { e.preventDefault(); send(); }}><${Ic} n="sparkle" /><input type="text" aria-label="交给助手" placeholder="交给助手，比如：这个职位卡在哪个环节" value=${ask} onInput=${e => setAsk(e.target.value)} /><kbd>Ctrl K</kbd><button type="submit" class="send" aria-label="发送" disabled=${!ask.trim()}><${Ic} n="arrow-up" c="m" /></button></form>
          <div class="sug mt8">${ctx.sug.map(x => html`<button type="button" onClick=${() => send(x)}>${x}</button>`)}</div></div></section>
      <div class="cols mt24"><div>
        <${Hd} t="待办" sub=${todos.length ? '只显示轮到你的' : ''} />
        <div class="card">${todos.length ? todos.map((t, i) => html`<a class="msgrow" style=${i ? '' : 'border-top:0'} onClick=${() => JP.go(t.go)}><span class="num">${i + 1}</span><div class="grow"><p class="b">${t.t}${t.nudge ? html` <${Tag} c="coral">提醒<//>` : null}</p>${t.sub ? html`<p class="sm mut">${t.sub}</p>` : null}</div><${Btn} s="s" k="p">去处理<//></a>`) : html`<${Empty} ic="check" t="都处理完了" sub="有新的事会出现在这里。" />`}</div>
        <${Hd} t="招聘进度" sub=${jobs.length + ' 个职位在招'}><${Lnk} go="/e/data">看数据<//><//>
        ${jobs.map(j => { const cnt = L.stageCount(j.id); return html`<div class="card pad-s"><div class="row"><b style="font-size:15px"><a onClick=${() => JP.go('/e/jobs/' + j.id)}>${jn(j)}</a></b><span class="sm mut">招 ${j.hc} 人 · ${JP.fmt.left(j.dl)} · 收到 ${cnt.all} 份投递</span><span class="sp"></span><${Lnk} go=${'/e/cands?job=' + j.id}>看候选人<//></div><div class="mt8"><${Pipe} id=${j.id} /></div></div>`; })}
      </div><aside>
        <${Hd} t="接下来的面试" sub="今天到三天后" /><div class="card pad-s">${evs.length ? evs.map(e => html`<a class="file" onClick=${() => JP.go('/e/cands/' + e.c.id)}><time class="mono b sm" style="width:92px">${JP.fmt.day(e.at)} ${JP.fmt.hm(e.at)}</time><span class="grow"><b>${e.c.name}</b> · ${e.t}<br /><span class="sm mut">${e.jn}${e.by ? ' · ' + L.who(e.by) : ''}</span></span>${e.done ? html`<${Tag} c="plain">已面<//>` : null}</a>`) : html`<p class="sm mut">这几天没有面试安排。</p>`}<p class="mt8"><${Lnk} go="/e/iv">全部面试安排<//></p></div>
        <${Hd} t="候选人动态" /><div class="card pad-s">${s.msgs.length ? html`<ul class="tl">${s.msgs.slice(0, 6).map(m => html`<li class="y"><time>${JP.fmt.ago(m.at)}</time><a class="srcl" onClick=${() => m.cand && JP.go('/e/cands/' + m.cand)}><b>${m.from}</b></a>　${m.t}</li>`)}</ul>` : html`<p class="sm mut">候选人投递、补充材料、选面试时间，都会出现在这里。</p>`}</div>
      </aside></div>
    <//>`;
  };

  /* ── 职位列表 ───────────────────────────────────────── */
  const EJobs = () => { const s = JP.S.ent;
    const create = () => { const id = A.jobNew(); JP.go('/e/jobs/' + id + '/edit'); };
    return html`<${Page}>
      <${PageHead} title="职位" sub=${s.jobs.filter(j => j.st === 'open').length + ' 个招聘中' + (s.jobs.some(j => j.st === 'draft') ? '，' + s.jobs.filter(j => j.st === 'draft').length + ' 个未发布' : '') + '。'}><${Btn} k="p" ic="plus" on=${create}>新建职位<//><//>
      <div class="card tblw"><table class="tbl"><thead><tr><th>职位</th><th>状态</th><th>流程中</th><th>收到投递</th><th>截止</th><th>负责人</th><th></th></tr></thead><tbody>${s.jobs.map(j => { const cnt = L.stageCount(j.id), left = j.reqs.filter(r => !r.ok).length;
        return html`<tr class="click" onClick=${() => JP.go('/e/jobs/' + j.id + (j.st === 'draft' ? '/edit' : ''))}><td><b>${jn(j)}</b><small>${[j.type, j.area || j.city, j.pay, '招 ' + j.hc + ' 人'].filter(Boolean).join(' · ')}</small></td>
          <td><${Tag} c=${ST[j.st][1]}>${ST[j.st][0]}<//>${j.st === 'draft' ? html`<small>${left ? left + ' 条任职要求待确认' : j.okMgr ? '可以发布了' : j.reqs.length ? '等生成 JD' : '还在填写'}</small>` : j.ver ? html`<small>第 ${j.ver} 版</small>` : null}</td>
          <td class="mono">${j.st === 'draft' ? '' : cnt.live}</td><td class="mono">${j.st === 'draft' ? '' : cnt.all}</td><td class="nw">${j.st === 'draft' ? '' : JP.fmt.md(j.dl)}</td><td>${L.who(j.owner)}、${L.who(j.mgr)}</td><td><${Ic} n="caret-right" c="s" /></td></tr>`; })}</tbody></table></div>
    <//>`; };

  const JdView = ({ j }) => { const d = A.jobJD(j);
    return html`<h3 style="font-size:18px;font-weight:700">${d.title || '未命名职位'}</h3><p class="sm mut mt4">${d.meta.join('　')}</p>
      <h4 class="sech">工作内容</h4><ul class="plain mt8">${d.duties.map(x => html`<li>${x}</li>`)}</ul>
      <h4 class="sech">任职要求</h4><ol class="plain dec mt8">${d.reqs.map(x => html`<li>${x}</li>`)}</ol>
      ${d.plus.length ? html`<h4 class="sech">加分项</h4><ul class="plain mt8">${d.plus.map(x => html`<li>${x}</li>`)}</ul>` : null}
      <h4 class="sech">招聘条件</h4><p class="ink2 mt8">${d.cond.join('；')}</p>`; };

  /* ── 职位详情 ───────────────────────────────────────── */
  const EJob = ({ id }) => { const j = L.job(id); if (!j || j.co !== 'cm') return html`<${Page}><${Empty} ic="briefcase" t="没有这个职位"><${Btn} on=${() => JP.go('/e/jobs')}>回职位列表<//><//><//>`;
    const cnt = L.stageCount(id), bank = JP.S.ent.bank.items;
    return html`<${Page}>
      <${PageHead} crumb=${[['职位', '/e/jobs'], [jn(j)]]} title=${j.title} sub=${[j.type, j.area || j.city, j.pay, '招 ' + j.hc + ' 人', j.st === 'open' ? JP.fmt.md(j.dl) + '截止' : ''].filter(Boolean).join('　')}>
        <${Btn} on=${() => JP.go('/e/workspace/' + id)}>岗位工作区<//><${Tag} c=${ST[j.st][1]} lg=${true}>${ST[j.st][0]}<//>${j.st === 'draft' ? html`<${Btn} k="p" on=${() => JP.go('/e/jobs/' + id + '/edit')}>继续编辑<//>` : html`<${Btn} k="p" ic="users-three" on=${() => JP.go('/e/cands?job=' + id)}>看候选人<//>`}
        ${j.st === 'open' && me('hr') ? html`<${Btn} on=${() => JP.confirm({ title: '关闭「' + jn(j) + '」', body: '关闭后求职者搜不到这个职位，也不能再投。已经在流程里的候选人不受影响。', ok: '关闭职位', k: 'd', on: () => { A.jobClose(id); JP.toast('职位已关闭'); } })}>关闭职位<//>` : null}<//>
      ${j.st !== 'draft' ? html`<${Pipe} id=${id} />` : null}
      <div class="cols mt16"><div><div class="card pad"><${JdView} j=${j} /></div>
          <${Hd} t="任职要求的来源" />
          <div class="card tblw"><table class="tbl"><thead><tr><th>任职要求</th><th>来源</th><th>核实方式</th><th>题库</th></tr></thead><tbody>${j.reqs.map(r => html`<tr><td>${r.text}${r.w === 3 ? html` <${Tag} c="plain" sq=${true}>重点<//>` : null}</td><td class="sm ink2">${r.from}</td><td class="nw">${JP.VF[r.vf]}</td><td class="mono">${(bank[r.key] || []).length} 道</td></tr>`)}</tbody></table></div></div>
        <aside><div class="card pad"><${Kv} rows=${[['所在团队', j.team], ['HR', L.who(j.owner)], ['用人经理', L.who(j.mgr)], j.posted ? ['发布时间', JP.fmt.md(j.posted)] : null, ['版本', j.ver ? '第 ' + j.ver + ' 版' : '未发布'], j.st !== 'draft' ? ['收到投递', cnt.all + ' 份，' + cnt.live + ' 人在流程中'] : null]} /><p class="mt12"><${Lnk} go="/e/iv?tab=bank">看题库和评分表<//></p></div>
          <div class="card pad"><h3 class="b" style="font-size:15px">记录</h3><ul class="tl mt12">${j.hist.slice().reverse().map(x => html`<li class="d"><time>${JP.fmt.ago(x.at)}</time>${x.t}</li>`)}</ul></div></aside></div>
    <//>`; };

  /* ── 新建和编辑职位 ─────────────────────────────────── */
  const JobEdit = ({ id }) => {
    const j = L.job(id), [task, setTask] = useState(''), [req, setReq] = useState('');
    if (!j || j.co !== 'cm') return html`<${Page}><${Empty} ic="briefcase" t="没有这个职位" /><//>`;
    if (j.st !== 'draft') return html`<${Page}><${Empty} ic="check-circle" t=${'「' + jn(j) + '」已经发布了'}><${Btn} on=${() => JP.go('/e/jobs/' + id)}>看职位详情<//><//><//>`;
    const hr = me('hr'), mgr = me('mgr'), set = fn => A.jobSet(id, fn), left = j.reqs.filter(r => !r.ok).length, condOk = !!(j.title && j.pay && j.cond.grad);
    const F = (label, v, on, ph) => html`<${Field} label=${label}>${hr ? html`<${Input} v=${v || ''} set=${on} ph=${ph} />` : html`<p class="ro">${v || html`<span class="mut">还没填</span>`}</p>`}<//>`;
    const turn = !condOk ? ['hr', '填写招聘条件'] : !j.tasks.length ? ['mgr', '填写工作内容'] : !j.reqs.length ? ['mgr', '让助手起草任职要求'] : left ? ['mgr', '确认 ' + left + ' 条任职要求'] : !j.okMgr ? ['mgr', '生成 JD'] : ['hr', '检查 JD 并发布'];
    const mine = me(turn[0]);
    return html`<header class="ws-h" style="padding-bottom:12px"><div class="ws-t"><a class="ibtn" aria-label="返回" onClick=${() => JP.go('/e/jobs')}><${Ic} n="arrow-left" /></a><h1>${jn(j)}</h1><${Tag} c="lemon">未发布<//>
        <span class="sm nw">${mine ? html`<b>轮到你：</b>` : html`等${L.who(turn[0])}：`}${turn[1]}</span>
        <div class="acts">${!left && j.reqs.length && !j.okMgr && mgr ? html`<${Btn} s="s" k="p" on=${() => { A.jobConfirm(id); JP.toast('任职要求已确认，JD 已生成，等周岚发布'); }}>确认并生成 JD<//>` : null}${j.okMgr && hr ? html`<${Btn} s="s" k="p" ic="megaphone" on=${() => JP.confirm({ title: '发布「' + jn(j) + '」', body: '发布后求职者马上能搜到，可以开始投递。之后看简历、出面试题，都按这份任职要求来。', ok: '发布', out: true, on: () => { A.jobPublish(id); JP.toast('已发布，求职者现在能搜到了'); JP.go('/e/jobs/' + id); } })}>发布<//>` : null}</div></div></header>
      <div class="ws-b"><div class="ws-scroll"><div class="ws-in" style="max-width:860px">
        <div class="card pad"><div class="row"><span class="num">1</span><h3 class="b grow" style="font-size:15.5px">招聘条件</h3><span class="sm mut">HR 填写</span></div>
          <div class="g3 mt12">${F('职位名称', j.title, v => set(x => { x.title = v; }), '比如：后端开发实习生')}<${Field} label="类型">${hr ? html`<${Sel} v=${j.type} set=${v => set(x => { x.type = v; })} opts=${[['校招', '校招'], ['实习', '实习']]} />` : html`<p class="ro">${j.type}</p>`}<//>${F('招聘人数', String(j.hc), v => set(x => { x.hc = parseInt(v, 10) || 1; }))}
            ${F('薪资', j.pay, v => set(x => { x.pay = v; }), '比如：250 元 / 天')}${F('工作地点', j.area, v => set(x => { x.area = v; }))}${F('届别', j.cond.grad, v => set(x => { x.cond.grad = v; }))}
            ${F('学历', j.cond.deg, v => set(x => { x.cond.deg = v; }))}${F('到岗时间', j.cond.start, v => set(x => { x.cond.start = v; }))}${j.type === '实习' ? F('每周到岗', j.cond.days, v => set(x => { x.cond.days = v; })) : F('所在团队', j.team, v => set(x => { x.team = v; }))}</div></div>
        <div class="card pad"><div class="row"><span class="num">2</span><h3 class="b grow" style="font-size:15.5px">工作内容</h3><span class="sm mut">用人经理填写</span></div>
          <p class="sm mut mt8">写入职后实际要做的事，不用写要求。助手会按这里的内容起草任职要求。</p>
          ${j.tasks.length ? html`<ol class="plain dec mt12">${j.tasks.map((t, i) => html`<li>${mgr ? html`<${EditLine} v=${t} on=${v => set(x => { x.tasks[i] = v; })} /> <button type="button" class="ibtn" style="display:inline-grid;width:22px;height:22px;vertical-align:-5px" aria-label="删除" onClick=${() => set(x => { x.tasks.splice(i, 1); })}><${Ic} n="x" c="s" /></button>` : t}</li>`)}</ol>` : html`<p class="mut mt12">${mgr ? '' : '用人经理还没写。'}</p>`}
          ${mgr ? html`<div class="row mt12"><${Input} v=${task} set=${setTask} ph="加一条，比如：协助开发商户对账查询接口" onEnter=${v => { if (v.trim()) { set(x => { x.tasks.push(v.trim()); }); setTask(''); } }} /><${Btn} dis=${!task.trim()} on=${() => { set(x => { x.tasks.push(task.trim()); }); setTask(''); }}>添加<//></div>` : null}</div>
        <div class="card pad"><div class="row"><span class="num">3</span><h3 class="b grow" style="font-size:15.5px">任职要求</h3>${j.reqs.length ? html`<${Tag} c=${left ? 'lemon' : 'mint'}>${left ? left + ' 条待确认' : '都已确认'}<//>` : null}<span class="sm mut">助手起草，用人经理确认</span></div>
          ${j.reqs.length ? html`<ol class="reqs mt12">${j.reqs.map((r, i) => html`<li class=${r.ok ? '' : 'todo'}><span class="mono mut">${i + 1}</span><div class="grow"><p>${mgr ? html`<${EditLine} v=${r.text} area=${true} on=${v => A.reqSet(id, r.id, { text: v })} />` : r.text}</p><small>${r.from}${r.prev ? '。原来写的是：' + r.prev : ''}</small>
              <div class="row g6 mt8">${mgr ? html`<button type="button" class=${cls('fchip', r.w === 3 && 'on')} onClick=${() => A.reqSet(id, r.id, { w: r.w === 3 ? 2 : 3 })}>重点</button><div style="width:150px"><${Sel} s=${true} v=${r.vf} set=${v => A.reqSet(id, r.id, { vf: v })} opts=${Object.keys(JP.VF).map(k => [k, JP.VF[k]])} /></div>` : html`${r.w === 3 ? html`<${Tag} c="plain" sq=${true}>重点<//>` : null}<${Tag} c="plain" sq=${true}>${JP.VF[r.vf]}<//>`}</div></div>
              <div class="row g6">${r.ok ? html`<${Tag} c="mint" ic="check">已确认<//>` : mgr ? html`<${Btn} s="s" k="p" on=${() => A.reqOk(id, r.id, true)}>确认<//>` : html`<${Tag} c="lemon">待确认<//>`}${mgr ? html`<button type="button" class="ibtn tip" data-tip="删除" aria-label="删除" onClick=${() => A.reqOk(id, r.id, false)}><${Ic} n="trash" c="m" /></button>` : null}</div></li>`)}</ol>`
            : html`<div class="empty" style="padding:24px"><b>还没有任职要求</b><span>${j.tasks.length ? '助手可以按上面的工作内容起草，每条都会写明是从哪条工作内容来的。' : '先写工作内容。'}</span>${mgr && j.tasks.length ? html`<${Btn} ic="sparkle" on=${() => { A.jobDraftReqs(id); JP.toast('起草好了，逐条确认就行'); }}>让助手起草<//>` : null}</div>`}
          ${mgr && j.reqs.length ? html`<div class="row mt12"><${Input} v=${req} set=${setReq} ph="自己加一条要求" onEnter=${v => { if (v.trim()) { A.reqAdd(id, v.trim()); setReq(''); } }} /><${Btn} dis=${!req.trim()} on=${() => { A.reqAdd(id, req.trim()); setReq(''); }}>添加<//></div>` : null}</div>
        ${j.okMgr ? html`<div class="card pad"><div class="row"><span class="num">4</span><h3 class="b grow" style="font-size:15.5px">JD 预览</h3><span class="sm mut">求职者看到的样子</span><${Stamp} out=${true} /></div><div class="box mt12" style="background:var(--card)"><${JdView} j=${j} /></div></div>` : null}
      </div></div></div>`;
  };
  const JobNew = () => { JP.useEffect(() => { const id = A.jobNew(); JP.go('/e/jobs/' + id + '/edit', true); }, []); return null; };

  JP.page('e/home', props => html`<${JP.RoleHome} ...${props} />`, { ctx: () => ({ key: 'home', label: '', sug: ['今天有哪些要处理', '这个职位卡在哪个环节'] }) });
  JP.page('e/jobs/new', JobNew, {});
  JP.page('e/jobs/:id/edit', JobEdit, { asst: true, ctx: p => { const j = L.job(p.id); return { key: 'job:' + p.id, jobId: p.id, edit: true, label: j ? jn(j) : '', sug: ['参考同类职位补充要求', '把要求写得具体一点', '起草任职要求'], hello: '关于这个职位，有什么要我做的' }; } });
  JP.page('e/jobs/:id', EJob, { ctx: p => { const j = L.job(p.id); return { key: 'job:' + p.id, jobId: p.id, label: j ? jn(j) : '', sug: ['这个职位卡在哪个环节', '今天有哪些要处理'] }; } });
  JP.page('e/jobs', EJobs, { ctx: () => ({ key: 'jobs', label: '', sug: ['今天有哪些要处理'] }) });

  /* 编辑职位时的助手技能 */
  const SHARP = { go: '用 Go 或 Java 独立写过一个完整的模块，能讲清接口设计和测试', sql: '写过带索引设计的表结构，能说清一条慢查询是怎么定位的', test: '给自己的代码写过单元测试，做过一次接口压测并能说清结果', obs: '遇到过一次线上或联调问题，能说清是怎么一步步查到原因的', collab: '有需要别人配合才能完成的经历，能说清自己是怎么推进的', perf: '做过一次性能优化，能说清优化前后的数据和改动', dist: '做过限流、幂等或一致性相关的功能，能说清异常情况怎么处理', design: '独立写过模块级的方案，能说清比较过哪些做法' };
  const onlyMgr = fn => (ctx, text) => (me('mgr') ? fn(ctx, text) : { steps: [], done: () => ({ text: '任职要求由用人经理来定，这一步等陈屹处理。' }) });
  JP.skill({ id: 'j.draft', side: 'e', when: c => c.edit, m: /起草|生成.*要求|写.*要求/, run: onlyMgr(ctx => { const j = L.job(ctx.jobId); if (!j.tasks.length) return { steps: [], done: () => ({ text: '还没有工作内容。先写几条入职后实际要做的事，我再按这些内容起草任职要求。' }) };
    return { steps: ['读取 ' + j.tasks.length + ' 条工作内容', '每条工作内容对应到需要的能力', '写成任职要求，标明来源'], done: () => { const n0 = j.reqs.length; A.jobDraftReqs(ctx.jobId); const n = L.job(ctx.jobId).reqs.length - n0; return { text: n ? '起草了 ' + n + ' 条任职要求，每条后面写了对应哪条工作内容。逐条确认就行，不合适的可以直接改或删。' : '现有的任职要求已经覆盖了每条工作内容，没有要加的。' }; } }; }) });
  JP.skill({ id: 'j.ref', side: 'e', when: c => c.edit, m: /同类|参考|别的公司|市场|补充/, run: onlyMgr(ctx => { const j = L.job(ctx.jobId), same = JP.JOBS.filter(x => x.cat === j.cat && x.type === j.type), cnt = {};
    same.forEach(x => x.reqs.forEach(r => { cnt[r.key] = (cnt[r.key] || 0) + 1; }));
    return { steps: ['找出 ' + same.length + ' 个同类型、同方向的在招职位', '统计它们的任职要求', '和这个职位的对比'], done: () => { const have = j.reqs.map(r => r.key), k = Object.keys(cnt).filter(x => !have.includes(x) && SHARP[x]).sort((a, b) => cnt[b] - cnt[a])[0];
      if (!k) return { text: '同类职位常见的要求，这个职位都已经有了。' };
      JP.set(() => { L.job(ctx.jobId).reqs.push({ id: JP.uid('q'), key: k, text: SHARP[k], w: 2, vf: k === 'collab' ? 'iv' : 'doc', ok: false, by: 'ai', from: '参考同类职位：' + same.length + ' 个里有 ' + cnt[k] + ' 个提到' }); L.job(ctx.jobId).okMgr = false; });
      return { text: same.length + ' 个同类职位里，有 ' + cnt[k] + ' 个提到了「' + JP.SK[k] + '」，这个职位现在没有。加了一条放在最后，等你确认。和工作内容对不上的话可以删掉。' }; } }; }) });
  JP.skill({ id: 'j.sharp', side: 'e', when: c => c.edit, m: /具体|模糊|写清楚|太虚|可判断/, run: onlyMgr((ctx, text) => { const j = L.job(ctx.jobId), n = /第\s*(\d)\s*条/.exec(text), r = n ? j.reqs[+n[1] - 1] : j.reqs.find(x => /了解|熟悉|良好|较强|清楚/.test(x.text) && SHARP[x.key] && !x.prev);
    return { steps: ['找出不好判断的说法', '改成能在材料或面试里核实的写法'], done: () => { if (!r || !SHARP[r.key]) return { text: '现在的每条要求都写了具体要看什么，没有需要改的。' };
      A.reqSet(ctx.jobId, r.id, { prev: r.text, text: SHARP[r.key], ok: false }); return { text: '改了第 ' + (j.reqs.indexOf(r) + 1) + ' 条。原来的写法看简历时不好判断，现在写明了要能讲清什么。原文留在下面，等你确认。' }; } }; }) });
  JP.skill({ id: 'j.jd', side: 'e', when: c => c.edit, m: /JD|发布/i, run: ctx => ({ steps: ['检查招聘条件、工作内容和任职要求'], done: () => { const j = L.job(ctx.jobId), left = j.reqs.filter(r => !r.ok).length;
    if (left) return { text: '还有 ' + left + ' 条任职要求没确认，确认完才能生成 JD。' };
    if (!j.reqs.length) return { text: '还没有任职要求。' };
    if (!j.okMgr) { if (!me('mgr')) return { text: '任职要求都确认了，等陈屹点「确认并生成 JD」。' }; A.jobConfirm(ctx.jobId); return { text: 'JD 生成好了，在最下面可以预览。接下来等周岚检查后发布。' }; }
    return { text: 'JD 已经生成，' + (me('hr') ? '检查没问题的话点右上角的「发布」。' : '等周岚发布。') }; } }) });
})();
