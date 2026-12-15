/* JobPilot 原型 · 求职者端 · 投递：全部投递的进度、Offer 对比。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Logo, Beads, Tabs, Empty, Note, PageHead, Page, Modal, Field, Input, Sel, Stamp } = JP.UI;

  const AddModal = () => { const [co, setCo] = useState(''), [title, setTitle] = useState('后端开发工程师'), [city, setCity] = useState('上海'), [at, setAt] = useState('0');
    return html`<${Modal} title="添加一条投递记录" foot=${html`<${Btn} k="p" dis=${!co.trim() || !title.trim()} on=${() => { const id = A.extAdd({ co: co.trim(), title: title.trim(), city, at: +at }); JP.close(); JP.go('/s/apps/' + id); }}>添加<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <p class="sm mut">在别的地方投的也可以记在这里。邮箱里收到这家公司的面试邀请和结果时，会自动更新到这条记录上。</p>
      <div class="col mt12"><${Field} label="公司"><${Input} v=${co} set=${setCo} ph="公司名称" auto=${true} /><//><${Field} label="职位"><${Input} v=${title} set=${setTitle} /><//>
        <div class="g2"><${Field} label="城市"><${Input} v=${city} set=${setCity} /><//><${Field} label="现在到哪一步"><${Sel} v=${at} set=${setAt} opts=${JP.F7.map((x, i) => [String(i), x])} /><//></div></div><//>`; };
  /* 手动改进度：给没有同步、邮箱也识别不到的情况用 */
  const StageModal = ({ id }) => { const a = L.app(id), [at, setAt] = useState(String(Math.max(0, a.at))), [st, setSt] = useState(a.st === 'prep' ? 'wait' : a.st), [d, setD] = useState(''), [tm, setTm] = useState('14:00');
    return html`<${Modal} title="更新进度" foot=${html`<${Btn} k="p" on=${() => { A.appSet(id, { at: +at, st, ev: st === 'go' && d ? { at: d + 'T' + tm, dur: 45, t: a.flow[+at], where: '线上' } : null }); JP.close(); JP.toast('进度已更新，来源记为手动填写'); }}>保存<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <div class="col"><div class="g2"><${Field} label="环节"><${Sel} v=${at} set=${setAt} opts=${a.flow.map((x, i) => [String(i), x])} /><//><${Field} label="状态"><${Sel} v=${st} set=${setSt} opts=${[['go', '已安排，待进行'], ['wait', '已完成，等结果'], ['offer', '拿到 Offer'], ['end', '未通过']]} /><//></div>
        ${st === 'go' ? html`<div class="g2"><${Field} label="日期"><${Input} v=${d} set=${setD} type="date" /><//><${Field} label="时间"><${Input} v=${tm} set=${setTm} type="time" /><//></div>` : null}</div><//>`; };
  JP.UI.StageModal = StageModal;

  const SrcTag = ({ a }) => html`<span class="seen tip" data-tip=${'最近更新：' + JP.fmt.ago(a.upd)}><${Ic} n=${a.src === 'sync' ? 'arrows-clockwise' : a.src === 'mail' ? 'envelope-simple' : 'pencil-simple'} c="s" />${JP.SRC[a.src]}</span>`;
  JP.UI.SrcTag = SrcTag;
  const quickNext = a => {
    if (a.st === 'check') return { t: '核实邮件', go: '/s/apps/' + a.id };
    if (a.supp && a.supp.some(x => !x.sent && !x.skip)) return { t: '同步材料', go: '/s/apps/' + a.id };
    if (a.st === 'offer') return { t: '比 Offer', go: '/s/apps?tab=offers' };
    if (a.st === 'prep') { const r = L.resume(a.resume); return r && r.locked ? { t: '去投递', go: '/s/apps/' + a.id + '/submit' } : { t: '改简历', go: '/s/apps/' + a.id + '/resume' }; }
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
      <${PageHead} title="投递" sub=${n.live.length + ' 个流程中' + (n.prep.length ? '，' + n.prep.length + ' 个准备中' : '') + '，' + n.you.length + ' 个需要你处理。'}>
        <${Btn} ic="plus" on=${() => JP.modal(AddModal)}>添加记录<//><${Btn} k="p" ic="magnifying-glass" on=${() => JP.go('/s/jobs')}>找职位<//><//>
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
    const ask = a => { const o = a.offer, names = o.unknown.map(k => (OFFER_ROWS.find(r => r[0] === k) || [0, k])[1]); JP.modal(JP.UI.MailModal, { title: '问清没确认的条款', to: L.co(a.co).name + ' · ' + (a.contact || 'HR'), text: (a.contact || 'HR') + '您好：\n感谢您电话告知录用意向。想请问书面 Offer 大概什么时候能发出？另外有几项想提前确认一下：' + names.join('、') + '。方便的话请在书面 Offer 里一并写明。\n刘一航', on: x => { A.offerAsk(a.id, 'written', x); JP.toast('邮件已发出'); } }); };
    const delayAsk = a => { const o = a.offer, to = JP.fmt.md(new Date(JP.D(o.reply).getTime() + 5 * 86400000)); JP.modal(JP.UI.MailModal, { title: '申请延期答复', to: L.co(a.co).name + ' · ' + (a.contact || 'HR'), text: JP.sp(L.co(a.co).name + ' HR 您好：\n非常感谢贵司的 Offer。我还有一家公司的书面结果预计本周内出来，想把情况了解清楚再做决定。请问答复时间能否延到 ' + to + '？\n刘一航'), on: x => { A.offerAsk(a.id, 'delay', x); JP.toast('延期邮件已发出'); } }); };
    /* 企业在这里发布的职位，答复会同步给对方；去官网投的和手动记的，只是记下自己的决定 */
    const decide = (a, yes) => { const inSite = L.job(a.jobId).site === 'in', self = '这个 Offer 不是在这里收到的，确认后只会记下你的决定，记得自己回复对方。';
      JP.confirm({ title: (yes ? '接受' : '放弃') + L.co(a.co).name + '的 Offer', body: yes ? (inSite ? '确认后对方会收到你接受 Offer 的答复。' : self) + '其他流程中的投递不受影响，需要的话你再逐个处理。' : (inSite ? '确认后对方会收到你放弃 Offer 的答复。' : self) + '这一步不能撤回。', ok: yes ? '确认接受' : '确认放弃', k: yes ? 'p' : 'd', out: inSite, on: () => { A.offerAns(a.id, yes); JP.toast(yes ? '已接受' : '已放弃'); } }); };
    return html`<div>
      ${unk.length ? html`<${Note}>${unk.map(a => L.co(a.co).name + '还有 ' + a.offer.unknown.length + ' 项没确认' + (a.offer.oral ? '，目前只有电话里的口头说法' : '')).join('；')}。建议拿到书面 Offer、问清这几项之后再做决定。${wkPref && os.some(a => /大小周/.test((L.co(a.co).facts.find(f => f.k === '工作时间') || {}).v || '')) ? '另外，你设了不考虑大小周，其中一家有非官方的说法提到大小周，值得当面问一下。' : ''}<//>` : null}
      <div class="card tblw mt16"><table class="tbl offer"><thead><tr><th></th>${os.map(a => html`<th><div class="row"><${Logo} co=${a.co} s="s" /><div><b style="font-size:15px;color:var(--ink)">${L.co(a.co).name}</b><small style="display:block;font-weight:400">${L.job(a.jobId).short || L.job(a.jobId).title}</small></div>${a.offer.ans ? html`<${Tag} c=${a.offer.ans === 'yes' ? 'mint' : 'plain'}>${a.offer.ans === 'yes' ? '已接受' : '已放弃'}<//>` : a.offer.oral ? html`<${Tag} c="dash">口头<//>` : null}</div></th>`)}</tr></thead>
        <tbody>${OFFER_ROWS.map(r => html`<tr><td>${r[1]}</td>${os.map(a => { const v = val(a, r), u = (a.offer.unknown || []).includes(r[0]); return html`<td class=${!u && v && diff(r) ? 'diff' : ''}>${u || !v ? html`<${Tag} c="dash">还没确认<//>` : v}</td>`; })}</tr>`)}
          <tr><td>非官方信息</td>${os.map(a => { const fs = L.co(a.co).facts.filter(f => !f.off && f.src); return html`<td>${fs.length ? fs.map(f => html`<p class="sm">${f.v}<span class="mut">（${f.src}）</span></p>`) : html`<span class="mut sm">没有查到</span>`}</td>`; })}</tr>
          <tr><td></td>${os.map(a => html`<td>${a.offer.ans ? html`<span class="sm mut">${JP.fmt.md(a.offer.ansAt)}${a.offer.ans === 'yes' ? '已接受' : '已放弃'}</span>` : html`<div class="row wrap g6">${a.offer.unknown && a.offer.unknown.length ? html`<${Btn} s="s" dis=${!!(a.offer.asked && a.offer.asked.kind === 'written')} on=${() => ask(a)}>${a.offer.asked && a.offer.asked.kind === 'written' ? '已发邮件询问' : '问清没确认的'}<//>` : null}${a.offer.reply ? html`<${Btn} s="s" dis=${!!(a.offer.asked && a.offer.asked.kind === 'delay')} on=${() => delayAsk(a)}>${a.offer.asked && a.offer.asked.kind === 'delay' ? '已发延期邮件' : '申请延期'}<//>` : null}<${Btn} s="s" k="p" on=${() => decide(a, true)}>接受<//><${Btn} s="s" on=${() => decide(a, false)}>放弃<//><${Lnk} on=${() => JP.go('/s/apps/' + a.id)}>看投递记录<//></div>`}</td>`)}</tr></tbody></table></div>
      <p class="sm mut mt12">年薪按月薪乘薪数估算，不含签字费和补贴。</p>
    </div>`;
  };
  const Offers = () => {
    const os = JP.S.apps.filter(a => a.offer && (a.st === 'offer' || a.offer.ans));
    return html`<${Page}><${PageHead} back=${() => JP.back('/s/apps')} crumb=${[['投递', '/s/apps'], ['Offer 对比']]} title="Offer 对比" sub=${os.length ? '手上有 ' + os.length + ' 个 Offer。不一样的地方标了黄色，还没确认的条款单独标出。' : ''} /><${OffersBody} /><//>`;
  };

  const ApplicationDesk = ({ id, step, q }) => {
    const apps = L.appsSorted(), a = L.app(id || q.app) || apps[0], [filter,setFilter] = useState(''), [panel,setPanel] = useState('');
    if (!a) return html`<${Apps} q=${q} />`;
    const job = L.job(a.jobId), current = step || 'match', rid = q.v && L.resume(q.v) ? q.v : a.resume, base = '/s/apps/' + a.id;
    const ctx = {key:'app:'+a.id, appId:a.id, jobId:a.jobId, rid, step:current, label:L.jobName(job), hello:'围绕这个岗位，推进下一步', sug:current === 'resume' ? ['按 JD 调整项目顺序','突出性能优化','检查一下还差什么'] : ['下一步该做什么','帮我准备这家的面试','按 JD 调整项目顺序']};
    const show = (k) => {setPanel(k); JP.go(base+'/'+k);};
    const activePanel = step || panel;
    return html`<div class="ad-desk"><aside class="ad-left"><h2>我的投递</h2><${Input} v=${filter} set=${setFilter} ph="搜索公司或岗位" /><div class="row mt12"><${Btn} s="s" on=${()=>JP.go('/s/jobs')}>添加职位<//><${Btn} s="s" on=${()=>JP.go('/s/apps/offers')}>Offer 对比<//></div><div class="ad-apps">${apps.filter(x=>L.jobName(L.job(x.jobId)).includes(filter)).map(x=>html`<button class=${'ad-item '+(x.id===a.id?'on':'')} onClick=${()=>{setPanel('');JP.go('/s/apps/'+x.id);}}><b>${L.co(x.co).name}</b><span>${L.job(x.jobId).short || L.job(x.jobId).title}</span><small>${L.appInfo(x).label}${L.needsYou(x)?' · ● 待处理':''}</small></button>`)}</div></aside><main class="ad-center"><header class="ad-head"><h2>${L.jobName(job)}</h2><p>${L.appInfo(a).label} · 当前岗位独立保存简历和对话</p><div class="ad-steps">${[['match','JD 匹配'],['resume','定制简历'],['submit','确认投递'],['prep','面试准备'],['review','复盘']].map(([k,t])=>html`<button class=${activePanel===k?'on':''} onClick=${()=>show(k)}>${t}</button>`)}</div></header><div class="ad-task">${activePanel==='resume' && L.resume(rid)?html`<${JP.UI.ResumeEditor} key=${rid} rid=${rid} appId=${a.id} pick=${rid=>JP.go(base+'/resume?v='+rid)} onLocked=${()=>show('submit')} />`:activePanel==='match'?html`<${JP.UI.ApplicationMatch} a=${a} />`:activePanel==='submit'?html`<${JP.UI.ApplicationSubmit} a=${a} />`:activePanel==='prep'?html`<${JP.WS.Prep} a=${a} />`:activePanel==='review'?html`<${JP.WS.Review} a=${a} />`:html`<div class="card pad"><b>下一步：${a.st==='prep'?'按当前 JD 准备定制简历':'跟进当前进度与面试安排'}</b><p class="mt8">点击流程框查看产出，或在下方告诉助手你的要求。</p><${Btn} k="p" on=${()=>show(a.st==='prep'?'resume':'prep')}>开始处理<//></div>`}</div><div class="ad-chat"><${JP.UI.Asst} key=${a.id+current} ctx=${ctx} onHide=${()=>{}} /></div></main><aside class="ad-right"><h3>整体投递进度</h3><p class="sm mut mt8">跨公司查看近期任务与时间安排</p>${apps.map(x=>html`<button class=${'ad-progress '+(x.id===a.id?'on':'')} onClick=${()=>JP.go('/s/apps/'+x.id)}><b>${L.co(x.co).name}</b><small>${L.appInfo(x).label}</small><div class="mt8"><${Beads} v=${L.appInfo(x).beads} /></div><p>${x.ev?JP.fmt.dt(x.ev.at)+' '+x.ev.t:L.appInfo(x).note}</p><small>${JP.SRC[x.src]} · ${JP.fmt.ago(x.upd)}</small></button>`)}</aside></div>`;
  };
  JP.UI.ApplicationDesk = ApplicationDesk;
  JP.page('s/apps/offers', Offers, { ctx: () => ({ key: 'offers', label: 'Offer 对比', sug: ['手上的 Offer 怎么选'] }) });
  JP.page('s/apps', ApplicationDesk, { ctx: () => ({ key: 'apps', label: '', sug: ['哪些需要我处理', '这周有什么安排', '拓扑互联到哪一步了'] }) });
})();
