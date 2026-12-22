/* JobPilot 原型 · 求职者端 · 投递：全部投递的进度、Offer 对比。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Logo, Beads, Tabs, Empty, Note, PageHead, Page, Modal, Field, Input, Sel, Stamp } = JP.UI;

  const AddModal = () => { const [co, setCo] = useState(''), [title, setTitle] = useState(''), [city, setCity] = useState(''), [at, setAt] = useState('0');
    return html`<${Modal} title="添加一条投递记录" foot=${html`<${Btn} k="p" dis=${!co.trim() || !title.trim()} on=${() => { const id = A.extAdd({ co: co.trim(), title: title.trim(), city, at: +at }); JP.close(); JP.go('/s/apps/' + id); }}>添加<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <p class="sm mut">在别的地方投的也可以记在这里。邮箱里收到这家公司的面试邀请和结果时，会自动更新到这条记录上。</p>
      <div class="col mt12"><${Field} label="公司"><${Input} v=${co} set=${setCo} ph="公司名称" auto=${true} /><//><${Field} label="职位"><${Input} v=${title} set=${setTitle} ph="职位名称" /><//>
        <div class="g2"><${Field} label="城市"><${Input} v=${city} set=${setCity} ph="工作城市" /><//><${Field} label="现在到哪一步"><${Sel} v=${at} set=${setAt} opts=${JP.F7.map((x, i) => [String(i), x])} /><//></div></div><//>`; };
  /* 手动改进度：给没有同步、邮箱也识别不到的情况用 */
  const StageModal = ({ id }) => { const a = L.app(id), [at, setAt] = useState(String(Math.max(0, a.at))), [st, setSt] = useState(a.st === 'prep' ? 'wait' : a.st), [d, setD] = useState(''), [tm, setTm] = useState('14:00');
    return html`<${Modal} title="更新进度" foot=${html`<${Btn} k="p" on=${() => { A.appSet(id, { at: +at, st, ev: st === 'go' && d ? { at: d + 'T' + tm, dur: 45, t: a.flow[+at], where: '线上' } : null }); JP.close(); JP.toast('进度已更新，来源记为手动填写'); }}>保存<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <div class="col"><div class="g2"><${Field} label="环节"><${Sel} v=${at} set=${setAt} opts=${a.flow.map((x, i) => [String(i), x])} /><//><${Field} label="状态"><${Sel} v=${st} set=${setSt} opts=${[['go', '已安排，待进行'], ['wait', '已完成，等结果'], ['offer', '拿到 Offer'], ['end', '未通过']]} /><//></div>
        ${st === 'go' ? html`<div class="g2"><${Field} label="日期"><${Input} v=${d} set=${setD} type="date" /><//><${Field} label="时间"><${Input} v=${tm} set=${setTm} type="time" /><//></div>` : null}</div><//>`; };
  JP.UI.StageModal = StageModal;

  const SrcTag = ({ a }) => html`<span class="seen tip" data-tip=${'最近更新：' + JP.fmt.ago(a.upd)}><${Ic} n=${a.src === 'sync' ? 'arrows-clockwise' : a.src === 'mail' ? 'envelope-simple' : 'pencil-simple'} c="s" />${JP.SRC[a.src]}</span>`;
  JP.UI.SrcTag = SrcTag;
  const quickNext = a => {
    if (a.st === 'check') return { t: '核实邮件', go: '/s/apps/' + a.id + '?detail=1' };
    if (a.supp && a.supp.some(x => !x.sent && !x.skip)) return { t: '同步材料', go: '/s/apps/' + a.id + '?detail=1' };
    if (a.st === 'offer') return { t: '比 Offer', go: '/s/apps?tab=offers' };
    if (a.st === 'prep') { const r = L.resume(a.resume); return r && r.locked ? { t: '去投递', go: '/s/apps/' + a.id + '/submit' } : { t: '改简历', go: '/s/apps/' + a.id + '/resume?detail=1' }; }
    if (a.ev && !a.ev.done && JP.D(a.ev.at) > JP.now()) return { t: '面试准备', go: '/s/apps/' + a.id + '/prep' };
    if (a.st === 'end') return { t: '看复盘', go: '/s/apps/' + a.id + '/review' };
    return null;
  };
  const Row = ({ a }) => { const i = L.appInfo(a), j = L.job(a.jobId), qn = quickNext(a);
    return html`<tr class="click" onClick=${() => JP.go('/s/apps/' + a.id)}><td><div class="row"><${Logo} co=${a.co} s="s" /><div><b>${L.co(a.co).name}</b><small>${j.short || j.title} · ${j.city}</small></div></div></td>
      <td><div class="row g6"><${Tag} c=${i.cls === 'you' ? 'lemon' : i.cls === 'offer' ? 'mint' : i.cls === 'end' ? 'plain' : a.st === 'wait' ? 'dash' : 'sky'}>${i.label}<//></div></td>
      <td><${Beads} v=${i.beads} /></td><td>${i.note}${a.warn ? html`<small style="color:var(--coral-ink)">${a.warn}</small>` : null}</td><td><${SrcTag} a=${a} /></td>
      <td class="nw" onClick=${e => e.stopPropagation()}>${qn ? html`<${Btn} s="xs" k=${i.cls === 'you' ? 'p' : ''} on=${() => JP.go(qn.go)}>${qn.t}<//>` : html`<span class="mut sm">${JP.fmt.ago(a.upd)}</span>`}</td></tr>`; };

  const Apps = ({ q }) => {
    const all = L.appsSorted(), tab = q.tab || 'live', offers = all.filter(a => a.offer && (a.st === 'offer' || a.offer.ans)), n = L.appSets();
    const sets = { live: all.filter(a => a.st !== 'end'), you: all.filter(a => a.st !== 'end' && L.needsYou(a)), end: all.filter(a => a.st === 'end'), all };
    const list = sets[tab] || all;
    return html`<${Page}>
      <${PageHead} title="投递" sub=${sets.live.length + ' 个进行中' + (n.prep.length ? '，' + n.prep.length + ' 个准备中' : '') + '，' + n.you.length + ' 个需要你处理。'}>
        <${Btn} on=${() => JP.go('/s/apps')}>返回投递工作区<//><${Btn} ic="plus" on=${() => JP.modal(AddModal)}>添加记录<//><${Btn} k="p" ic="magnifying-glass" on=${() => JP.go('/s/jobs')}>找职位<//><//>
      <${Tabs} v=${tab} on=${k => JP.go('/s/apps?tab=' + k, true)} items=${[{ k: 'live', t: '进行中', n: sets.live.length, q: 1 }, { k: 'you', t: '需要你处理', n: sets.you.length }, { k: 'offers', t: 'Offer 对比', n: offers.length }, { k: 'end', t: '已结束', n: sets.end.length, q: 1 }, { k: 'all', t: '全部', n: all.length, q: 1 }]} />
      ${tab === 'offers' ? html`<div class="mt16"><${OffersBody} /></div>` : html`<div class="card tblw mt16">${list.length ? html`<table class="tbl"><thead><tr><th>公司和职位</th><th>当前状态</th><th>流程进度</th><th>备注</th><th>进度来源</th><th>一步直达</th></tr></thead><tbody>${list.map(a => html`<${Row} key=${a.id} a=${a} />`)}</tbody></table>` : html`<${Empty} ic="paper-plane-tilt" t="这里还没有投递" sub="去职位页挑一个，点「准备投递」。"><${Btn} on=${() => JP.go('/s/jobs')}>找职位<//><//>`}</div>
      <p class="sm mut mt12">流程进度里的圆点：实心是已经过的环节，蓝色是正在进行的，虚线是在等结果。点右侧按钮直达当前步骤。</p>`}
    <//>`;
  };

  const OFFER_ROWS = [['form', 'Offer 形式'], ['year', '年薪（税前）', o => (o.year ? '约 ' + o.year + ' 万' : '')], ['month', '月薪', o => (o.month ? o.month + ' × ' + o.n + ' 薪' : '')], ['sign', '签字费'], ['fund', '公积金比例'], ['city', '工作地点'], ['wk', '工作时间'], ['team', '所在团队'], ['hukou', '落户'], ['trial', '试用期'], ['reply', '答复期限', o => (o.reply ? JP.fmt.mdw(o.reply) : '')]];
  const OffersBody = () => {
    const os = JP.S.apps.filter(a => a.offer && (a.st === 'offer' || a.offer.ans));
    if (!os.length) return html`<div class="card"><${Empty} ic="scales" t="现在手上还没有 Offer" sub="拿到之后在这里逐项对比。" /></div>`;
    const val = (a, r) => { const o = a.offer, v = r[2] ? r[2](o) : o[r[0]]; return v; };
    const diff = r => new Set(os.map(a => val(a, r) || '')).size > 1;
    const unk = os.filter(a => a.offer.unknown && a.offer.unknown.length && !a.offer.ans), wkPref = L.prefOn('wk');
    const ask = a => { const o = a.offer, names = o.unknown.map(k => (OFFER_ROWS.find(r => r[0] === k) || [0, k])[1]); JP.modal(JP.UI.MailModal, { title: '询问 Offer 条款', to: L.co(a.co).name + ' · ' + (a.contact || 'HR'), text: (a.contact || 'HR') + '您好：\n感谢您电话告知录用意向。想请问书面 Offer 大概什么时候能发出？另外有几项想提前确认一下：' + names.join('、') + '。方便的话请在书面 Offer 里一并写明。\n刘一航', on: x => { A.offerAsk(a.id, 'written', x); JP.toast('邮件已发出'); } }); };
    const delayAsk = a => { const o = a.offer, to = JP.fmt.md(new Date(JP.D(o.reply).getTime() + 5 * 86400000)); JP.modal(JP.UI.MailModal, { title: '申请延期答复', to: L.co(a.co).name + ' · ' + (a.contact || 'HR'), text: JP.sp(L.co(a.co).name + ' HR 您好：\n非常感谢贵司的 Offer。我还有一家公司的书面结果预计本周内出来，想把情况了解清楚再做决定。请问答复时间能否延到 ' + to + '？\n刘一航'), on: x => { A.offerAsk(a.id, 'delay', x); JP.toast('延期邮件已发出'); } }); };
    /* 企业在这里发布的职位，答复会同步给对方；去官网投的和手动记的，只是记下自己的决定 */
    const decide = (a, yes) => { const inSite = L.job(a.jobId).site === 'in', self = '这个 Offer 不是在这里收到的，确认后只会记下你的决定，记得自己回复对方。';
      JP.confirm({ title: (yes ? '接受' : '放弃') + L.co(a.co).name + '的 Offer', body: yes ? (inSite ? '确认后对方会收到你接受 Offer 的答复。' : self) + '其他流程中的投递不受影响，需要的话你再逐个处理。' : (inSite ? '确认后对方会收到你放弃 Offer 的答复。' : self) + '这一步不能撤回。', ok: yes ? '确认接受' : '确认放弃', k: yes ? 'p' : 'd', out: inSite, on: () => { A.offerAns(a.id, yes); JP.toast(yes ? '已接受' : '已放弃'); } }); };
    return html`<div>
      ${unk.length ? html`<${Note}>${unk.map(a => L.co(a.co).name + '还有 ' + a.offer.unknown.length + ' 项没确认' + (a.offer.oral ? '，目前只有电话里的口头说法' : '')).join('；')}。建议拿到书面 Offer、问清这几项之后再做决定。${wkPref && os.some(a => /大小周/.test((L.co(a.co).facts.find(f => f.k === '工作时间') || {}).v || '')) ? '另外，你设了不考虑大小周，其中一家有非官方的说法提到大小周，值得当面问一下。' : ''}<//>` : null}
      <div class="card tblw mt16"><table class="tbl offer"><thead><tr><th></th>${os.map(a => html`<th><div class="row"><${Logo} co=${a.co} s="s" /><div><b style="font-size:15px;color:var(--ink)">${L.co(a.co).name}</b><small style="display:block;font-weight:400">${L.job(a.jobId).short || L.job(a.jobId).title}</small></div>${a.offer.ans ? html`<${Tag} c=${a.offer.ans === 'yes' ? 'mint' : 'plain'}>${a.offer.ans === 'yes' ? '已接受' : '已放弃'}<//>` : a.offer.oral ? html`<${Tag} c="dash">口头<//>` : null}</div></th>`)}</tr></thead>
        <tbody>${OFFER_ROWS.map(r => html`<tr><td>${r[1]}</td>${os.map(a => { const v = val(a, r), u = (a.offer.unknown || []).includes(r[0]); return html`<td class=${!u && v && diff(r) ? 'diff' : ''}>${u || !v ? html`<${Tag} c="dash">还没确认<//>` : v}</td>`; })}</tr>`)}
          <tr><td>非官方信息</td>${os.map(a => { const fs = L.co(a.co).facts.filter(f => !f.off && f.src); return html`<td>${fs.length ? fs.map(f => html`<p class="sm">${f.v}<span class="mut">（${f.src}）</span></p>`) : html`<span class="mut sm">没有查到</span>`}</td>`; })}</tr>
          <tr><td></td>${os.map(a => html`<td>${a.offer.ans ? html`<span class="sm mut">${JP.fmt.md(a.offer.ansAt)}${a.offer.ans === 'yes' ? '已接受' : '已放弃'}</span>` : html`<div class="row wrap g6">${a.offer.unknown && a.offer.unknown.length ? html`<${Btn} s="s" dis=${!!(a.offer.asked && a.offer.asked.kind === 'written')} on=${() => ask(a)}>${a.offer.asked && a.offer.asked.kind === 'written' ? '已发邮件询问' : '询问条款'}<//>` : null}${a.offer.reply ? html`<${Btn} s="s" dis=${!!(a.offer.asked && a.offer.asked.kind === 'delay')} on=${() => delayAsk(a)}>${a.offer.asked && a.offer.asked.kind === 'delay' ? '已发延期邮件' : '申请延期'}<//>` : null}<${Btn} s="s" k="p" on=${() => decide(a, true)}>接受<//><${Btn} s="s" on=${() => decide(a, false)}>放弃<//><${Lnk} on=${() => JP.go('/s/apps/' + a.id)}>查看投递记录<//></div>`}</td>`)}</tr></tbody></table></div>
      <p class="sm mut mt12">年薪按月薪乘薪数估算，不含签字费和补贴。</p>
    </div>`;
  };
  const Offers = () => {
    const os = JP.S.apps.filter(a => a.offer && (a.st === 'offer' || a.offer.ans));
    return html`<${Page}><${PageHead} back=${() => JP.back('/s/apps')} crumb=${[['投递', '/s/apps'], ['Offer 对比']]} title="Offer 对比" sub=${os.length ? '手上有 ' + os.length + ' 个 Offer。不一样的地方标了黄色，还没确认的条款单独标出。' : ''} /><${OffersBody} /><//>`;
  };

  const ApplicationDesk = ({ id, step, q }) => {
    const apps = L.appsSorted().slice().sort((x,y)=>(y.st==='prep')-(x.st==='prep')), a = L.app(id || q.app) || apps[0], [filter,setFilter] = useState(''), [panel,setPanel] = useState(''), [leftOpen,setLeftOpen] = useState(true), [rightOpen,setRightOpen] = useState(true);
    if (!a || (!id && q.tab)) return html`<${Apps} q=${q} />`;
    if (q.detail === '1') return html`<${JP.UI.ApplicationDetail} id=${a.id} step=${step} q=${q} />`;
    const job = L.job(a.jobId), current = step || panel || (a.st==='prep'?'resume':'match'), rid = q.v && L.resume(q.v)?.base === L.resume(a.resume)?.base ? q.v : a.resume, base = '/s/apps/' + a.id;
    const ctx = {key:'app:'+a.id, appId:a.id, jobId:a.jobId, rid, step:current, label:L.jobName(job), hello:'围绕这个岗位，推进下一步', sug:current === 'resume' ? ['按 JD 调整项目顺序','选择要突出的能力','检查一下还差什么'] : ['下一步该做什么','帮我准备这家的面试','按 JD 调整项目顺序']};
    const show = (k) => {setPanel(k); JP.go(base+'/'+k);};
    const activePanel = current;
    const resume = L.resume(rid), preview = A.resumePreview(resume), events = [];
    apps.forEach(x=>{const j=L.job(x.jobId); if(x.ev && !x.ev.done) events.push({app:x,date:x.ev.at,label:x.ev.t,kind:'面试'}); if(x.st==='prep' && j.dl) events.push({app:x,date:j.dl,label:'投递截止',kind:'截止'}); if(x.offer && x.offer.reply && !x.offer.ans) events.push({app:x,date:x.offer.reply,label:'Offer 答复',kind:'截止'});});
    events.sort((x,y)=>x.date.localeCompare(y.date));
    const groups = [...new Set(events.map(x=>x.date.slice(0,10)))];
    const nodes = [['match','读取与匹配 JD','对照岗位要求与经历证据'],['resume',resume ? (resume.locked ? '查看定稿' : '核对定制简历') : '生成定制简历',resume ? ('第 '+resume.n+' 版 · '+(resume.locked ? '已定稿' : resume.pending.length ? resume.pending.length+' 处待确认' : '草稿')):'等待建立简历'],['submit','核对与投递',a.at>=0?'已投递，追踪结果':'核对版本与公开范围'],['prep','面试准备','结合邀请与薄弱项准备'],['review','复盘与成长','反馈回流到经历与成长']];
    const manual = (part, version) => JP.go(base + (part ? '/' + part : '') + '?detail=1' + (version ? '&v=' + version : ''));
    const result = html`<article class="ad-result" key=${a.id+activePanel}><header><span class="tag mint">Agent 工作结果</span><b>${(nodes.find(x=>x[0]===activePanel)||nodes[0])[1]}</b></header>
       ${activePanel==='resume' ? (resume?html`<p class="sm mut">已根据当前 JD 整理 ${preview.items.length} 段经历，请核对简历内容。</p>
      <div class="row wrap mt12">
        <${JP.UI.HireVersions} rid=${rid} onRestore=${v => manual('resume',v)} />
        <span class="sp"></span>
        <${Btn} s="s" on=${()=>manual('resume',rid)}>${resume.locked ? '查看版本' : '编辑简历'}<//>
      </div>
      <details class="ad-materials"><summary>查看材料整理过程</summary>
      <p>读取已确认经历 → 对照 JD 能力要求 → 优先选入相关材料 → 生成岗位简历</p>
      ${preview.items.map(it=>{const e=JP.S.exps.find(e=>e.id===it.exp);return html`<p><b>${e?.name}</b> · ${it.bullets.length} 条描述　${job.reqs.filter(r=>e?.claims.some(c=>c.ok&&c.tags.some(k=>L.keysOf(r.key).includes(k)))).map(r=>r.text).join('；')||'补充经历背景'}</p>`})}</details>
      <section class="ad-finished-resume"><h2>${JP.S.profile.name}</h2><p>${JP.S.profile.deg} · ${JP.S.profile.grad} 届</p><p>求职方向 · ${job.title}</p>
      ${preview.items.map(it=>{const e=L.exp(it.exp);return html`<section><h3>${e?.name}</h3><ul>${it.bullets.map(b=>html`<li>${L.bullet(preview,b).text}</li>`)}</ul></section>`})}
      </section><div class="row mt12 wrap"><${Btn} k="p" on=${()=>{if(!resume.locked){if(resume.pending.length)A.rAcceptAll(rid);A.rLock(rid)}show('submit')}}>${resume.locked ? (a.at>=0 ? '查看投递记录' : '核对投递') : '确认定稿'}<//>
        ${!resume.locked && html`<span class="sm mut">${resume.pending.length ? '将采纳 ' + resume.pending.length + ' 处修改并锁定这版简历。' : '定稿后将锁定这版简历。'}投递前还需确认。</span>`}</div>
      `:html`<p>请先生成该岗位的简历。</p><${Btn} on=${()=>{const target=A.startApp(a.jobId);JP.go('/s/apps/'+target+'/resume')}}>生成简历<//>`):activePanel==='submit'?html`<${JP.UI.ApplicationSubmit} a=${a} />`:activePanel==='prep'?html`<${JP.WS.Prep} a=${a} />`:activePanel==='review'?html`<${JP.WS.Review} a=${a} />`:html`<${JP.UI.ApplicationMatch} a=${a} />`}</article>`;
    return html`<div class=${'ad-desk '+(!leftOpen?'ad-left-hidden ':'')+(!rightOpen?'ad-right-hidden':'')}><aside class="ad-left"><div class="row"><h2 class="grow">我的投递</h2><button type="button" class="lnk sm" onClick=${()=>JP.modal(AddModal)}>添加记录</button><button class="ad-fold" aria-label="收起职位列表" onClick=${()=>setLeftOpen(false)}>‹</button></div><${Input} v=${filter} set=${setFilter} ph="搜索公司或岗位" /><div class="row mt12"><${Btn} s="s" on=${()=>JP.go('/s/jobs')}>找职位<//><${Btn} s="s" on=${()=>JP.go('/s/apps/offers')}>Offer 对比<//></div><div class="ad-apps">${apps.filter(x=>L.jobName(L.job(x.jobId)).includes(filter)).map(x=>html`<button class=${'ad-item '+(x.id===a.id?'on':'')} onClick=${()=>JP.go('/s/apps/'+x.id)}><b>${x.id===apps[0].id&&x.st==='prep'&&html`<span class="ad-pin">置顶 · 待投递</span>`}${L.co(x.co).name}</b><span>${L.job(x.jobId).short || L.job(x.jobId).title}</span><small>${L.appInfo(x).label}${L.needsYou(x)?' · ● 待处理':''}</small></button>`)}</div></aside><main class="ad-center"><header class="ad-head"><div class="ad-toolbar"><button onClick=${()=>JP.go('/s/apps?tab=live')}>投递列表</button><button onClick=${()=>manual()}>岗位总览</button><button aria-label="切换职位列表" onClick=${()=>setLeftOpen(!leftOpen)}>${leftOpen?'收起列表':'展开职位列表'}</button><span class="sp"></span><button aria-label="切换投递日历" onClick=${()=>setRightOpen(!rightOpen)}>${rightOpen?'收起日历':'展开投递日历'}</button></div><div class="row"><h2 class="grow">${L.jobName(job)}</h2>${a.src !== 'sync' && a.at >= 0 && !['end','offer'].includes(a.st) && html`<${Btn} s="s" on=${()=>JP.modal(StageModal,{id:a.id})}>更新进度<//>`}</div><div class="ad-flow">${nodes.map(([k,t,sub],i)=>html`<button class=${'ad-node '+(activePanel===k?'on':'')} onClick=${()=>show(k)}><small>0${i+1} ${k==='resume'&&resume&&resume.locked?'· 已完成':''}</small><b>${t}</b><span>${sub}</span></button>`)}</div></header><div class="ad-chat"><${JP.UI.Asst} key=${a.id+current} ctx=${ctx} onHide=${()=>{}}>${result}<//></div></main><aside class="ad-right"><div class="row"><h3 class="grow">投递日历</h3><button class="ad-fold" aria-label="收起投递日历" onClick=${()=>setRightOpen(false)}>›</button></div><p class="sm mut">面试安排与投递截止时间</p><div class="ad-calendar">${groups.map(d=>html`<section class="ad-day"><header><b>${JP.fmt.md(d)}</b><small>${JP.fmt.wd(d)}</small></header>${events.filter(e=>e.date.slice(0,10)===d).map(e=>html`<button class=${'ad-event '+(e.app.id===a.id?'on':'')} onClick=${()=>JP.go('/s/apps/'+e.app.id+(e.kind==='面试'?'/prep':'/submit'))}><time>${e.date.includes('T')?JP.fmt.hm(e.date):'时间待确认'}</time><b>${L.co(e.app.co).name}</b><span>${e.label}</span><small>${JP.SRC[e.app.src]}</small></button>`)}</section>`)}</div><h4 class="mt20">等待更新 / 暂无日期</h4>${apps.filter(x=>!events.some(e=>e.app.id===x.id)).map(x=>html`<button class="ad-wait" onClick=${()=>JP.go('/s/apps/'+x.id)}><b>${x.id===apps[0].id&&x.st==='prep'&&html`<span class="ad-pin">置顶 · 待投递</span>`}${L.co(x.co).name}</b><span>${L.appInfo(x).label}</span><small>${L.appInfo(x).note}</small></button>`)}</aside></div>`;
  };
  JP.UI.ApplicationDesk = ApplicationDesk;
  JP.page('s/apps/offers', Offers, { ctx: () => ({ key: 'offers', label: 'Offer 对比', sug: ['手上的 Offer 怎么选'] }) });
  JP.page('s/apps', ApplicationDesk, { ctx: () => ({ key: 'apps', label: '', sug: ['哪些需要我处理', '这周有什么安排', '查看投递进度'] }) });
})();
