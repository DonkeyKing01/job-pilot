/* JobPilot 原型 · 企业端 · 候选人：按环节看、候选人详情、每个角色在每一步能做的事。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useEffect } = JP, L = JP.L, A = JP.A, UI = JP.UI, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Ava, Tabs, Empty, Hd, Note, PageHead, Page, Kv, Modal, Drawer, Area, Input, Sel, Chk, Field } = UI;
  const me = id => JP.me.id === id;
  const jn = j => j.short || j.title;
  const stageTag = c => html`<${Tag} c=${c.stage === 'out' || c.stage === 'quit' ? 'plain' : c.stage === 'offer' || c.stage === 'hired' ? 'mint' : 'sky'}>${c.stage === 'quit' && c.offer && c.offer.st === 'no' ? '已放弃 Offer' : JP.STG[c.stage].t}<//>`;
  const sumChips = sum => html`<span class="row g6 wrap">${sum.ok ? html`<${Ev} s="ok" t=${String(sum.ok)} />` : null}${sum.self ? html`<${Ev} s="self" t=${String(sum.self)} />` : null}${sum.check ? html`<${Ev} s="check" t=${String(sum.check)} />` : null}${sum.none ? html`<${Ev} s="none" t=${String(sum.none)} />` : null}</span>`;

  /* 候选人的简历和匹配分析。求职者投递前预览「对方看到的样子」用的也是这个组件。 */
  const CandBody = ({ c, left, right }) => {
    const job = L.job(c.jobId), rows = L.candMatch(c), sum = L.matchSum(rows), kinds = [['intern', '实习经历'], ['proj', '项目经历']];
    return html`<div class="cols"><div><div class="card pad">
        <div class="row"><${Ava} ch=${c.name[0]} s="l" c="c4" /><div class="grow"><b style="font-size:18px">${c.name}</b><p class="sm mut">${[c.sch, c.tier, c.deg, c.major, c.grad + ' 届'].filter(Boolean).join(' · ')}</p>${c.me && !c.preview ? html`<p class="sm mut">${c.iv && c.iv.invite ? c.phone + '　' + c.mail : '联系方式在发出面试邀请后显示'}</p>` : null}</div><span class="sm mut">${c.resumeName || '简历第 ' + (c.resumeN || 1) + ' 版'}</span></div>
        ${c.edu ? html`<h4 class="sech">教育经历</h4>${c.edu.map(e => html`<div class="row sm mt4"><b>${e.school}</b><span class="ink2">${e.major} · ${e.deg}</span><span class="sp"></span><span class="mut">${e.time}</span></div>`)}` : null}
        ${kinds.map(k => { const xs = c.exps.filter(e => (e.kind === 'intern') === (k[0] === 'intern')); return xs.length ? html`<h4 class="sech">${k[1]}</h4>${xs.map(e => html`<div class="mt12"><div class="row"><b>${e.name}</b><span class="sm ink2">${e.role}</span><span class="sp"></span><span class="sm mut">${e.time}</span></div>
          <ul class="cbul">${e.bullets.map(b => html`<li>${b.t}<${Ev} s=${b.ev} on=${() => JP.showCandSrc(c, e, b)} />${b.late ? html`<${Tag} c="lemon">投递后补充<//>` : null}</li>`)}</ul></div>`)}` : null; })}
        ${c.skills ? html`<h4 class="sech">专业技能</h4><p class="sm ink2 mt4">${c.skills}</p>` : null}
        <p class="sm mut mt16">点每句话后面的标记，可以看它出自哪份材料。只有候选人投递时附上的材料才看得到内容。</p></div>${left}</div>
      <aside><div class="card pad"><div class="row"><h3 class="b" style="font-size:15px">匹配分析</h3><span class="sp"></span><span class="sm mut">${jn(job)} · ${job.reqs.length} 条任职要求</span></div><div class="mt12"><${UI.Tri} sum=${sum} /></div>
          <ol class="mt8">${rows.map((r, i) => html`<li class="mrow"><span class="mono mut">${i + 1}</span><div class="grow"><p>${r.req.text}</p>${r.hit[0] ? html`<p class="sm mut">${r.hit[0].expName}：${JP.cut(r.hit[0].text, 36)}</p>` : html`<p class="sm mut">简历里没有相关内容</p>`}</div><${Ev} s=${r.st} /></li>`)}</ol>
          <p class="sm mut mt8">助手只做对照，不给通过或淘汰的结论。</p></div>
        <div class="card pad"><h3 class="b" style="font-size:15px">硬性条件</h3><${UI.HardList} rows=${c.hard} you=${!!c.preview} /></div>${right}</aside></div>`;
  };
  UI.CandBody = CandBody;

  /* ── 各一步的操作弹窗 ───────────────────────────────── */
  const REASONS = ['硬性条件不符', '任职要求里多数没有相关经历', '项目经历和岗位方向差得比较远', '同批候选人里匹配度靠后'];
  const OutModal = ({ id }) => { const c = L.cand(id), [r, setR] = useState(REASONS[1]), [t, setT] = useState('');
    return html`<${Modal} title=${c.name + ' · 淘汰'} foot=${html`<${Btn} k="d" on=${() => { A.candOut(id, t.trim() || r); JP.close(); JP.toast('已记为淘汰，通知由 HR 确认后发出'); }}>确认淘汰<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <p class="sm mut">原因只在内部可见。给候选人的通知由助手起草，HR 确认后才发出。</p><div class="col g8 mt12">${REASONS.map(x => html`<${Chk} radio=${true} on=${r === x && !t} set=${() => { setR(x); setT(''); }}>${x}<//>`)}</div><div class="mt12"><${Input} v=${t} set=${setT} ph="或者写一句别的原因" /></div><//>`; };
  const AiModal = ({ id }) => { const c = L.cand(id), rows = L.candMatch(c), [keys, setKeys] = useState(rows.filter(r => r.st !== 'ok').map(r => r.req.key).slice(0, 4));
    return html`<${Modal} title=${c.name + ' · 安排 AI 面试'} foot=${html`<${Btn} k="p" dis=${!keys.length} on=${() => { A.candToAi(id, keys); JP.close(); JP.toast('面试方案已起草，请确认题目'); }}>安排<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <p class="sm mut">选择面试需要核实的任职要求。助手已勾选缺少材料的部分，你确认题目后，由 HR 发送邀请。</p>
      <div class="col g8 mt12">${rows.map(r => html`<div class="box row"><${Chk} on=${keys.includes(r.req.key)} set=${v => setKeys(v ? keys.concat(r.req.key) : keys.filter(k => k !== r.req.key))}><span>${r.req.text}</span><//><span class="sp"></span><${Ev} s=${r.st} /></div>`)}</div><//>`; };
  const sentNotice = (id, msg) => {
    JP.close();
    const task = JP.Hire?.active?.();
    const back = task?.type === 'hr' && task.notice?.includes(id) && JP.view === 'classic';
    JP.toast(msg, back ? {t:'返回招聘任务', on:()=>JP.Hire.back()} : undefined);
  };
  const InviteModal = ({ id }) => { const c = L.cand(id), p = c.pending || {}, [t, setT] = useState(p.draft || ''), [d, setD] = useState((p.dl || '').slice(0, 10));
    const due = v => JP.fmt.mdw(v+'T23:59') + ' 23:59';
    const deadline = v => {
      if (d && v) setT(t.replace(due(d), due(v)));
      setD(v);
    };
    const expired = d && JP.D(d+'T23:59') <= JP.now();
    return html`<${Modal} title=${c.name + ' · 发 AI 面试邀请'} foot=${html`<${Btn} k="p" ic="paper-plane-tilt" dis=${!t.trim() || !d || expired || c.sub !== 'invite'} on=${() => { A.inviteSend(id, t, d + 'T23:59'); sentNotice(id, c.name + '的邀请已发出'); }}>确认发送<//><${Btn} k="f" on=${JP.close}>取消<//><span class="sp"></span><${UI.Stamp} out=${true} />`}>
      <${Field} label="完成期限" hint=${expired ? '请选择还未到期的日期' : ''}><${Input} v=${d} set=${deadline} type="date" /><//><div class="mt12"><${Field} label="邀请内容" hint="助手起草，发出前可以改。"><${Area} v=${t} set=${setT} rows="7" /><//></div><//>`; };
  const DecideModal = ({ id, pass }) => { const c = L.cand(id), [t, setT] = useState(''), next = { ai: '进入二面', r2: '进入 HR 面', hr: '进入 Offer 环节' }[c.stage];
    return html`<${Modal} title=${c.name + ' · ' + (pass ? next : '不进入下一轮')} foot=${html`<${Btn} k=${pass ? 'p' : 'd'} on=${() => { A.decide(id, pass, t.trim()); JP.close(); JP.toast(pass ? '已记录，待 HR 确认并发出通知' : '已记录，待 HR 确认并发出淘汰通知'); }}>确认<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <p class="sm mut">${pass ? '候选人要等 HR 发出通知后才会看到。' : '淘汰通知由 HR 确认后发出。'}</p><div class="mt12"><${Area} v=${t} set=${setT} rows="3" ph=${pass ? '记录决策依据或后续关注点，仅招聘团队可见' : '原因，只在内部可见'} /></div><//>`; };
  const toLocal = iso => iso.slice(0, 16);
  const NoticeModal = ({ id }) => { const c = L.cand(id), out = c.stage === 'out', p = out ? c.out.notice : c.pending || {}, [t, setT] = useState(p.draft || ''), [sl, setSl] = useState((p.slots || []).map(toLocal)), fb = A.fbOf(c);
    return html`<${Modal} title=${c.name + ' · ' + JP.cj('发', out ? '结果通知' : p.round + '通过通知')} w="w" foot=${html`<${Btn} k="p" ic="paper-plane-tilt" dis=${!t.trim() || (out ? p.sent : c.sub !== 'notify' || !sl.some(Boolean))} on=${() => { A.noticeSend(id, t, sl.filter(Boolean)); sentNotice(id, c.name + '的通知已发出'); }}>确认发送<//><${Btn} k="f" on=${JP.close}>取消<//><span class="sp"></span><${UI.Stamp} out=${true} />`}>
      <${Field} label="通知内容" hint="助手起草，发出前可以改。"><${Area} v=${t} set=${setT} rows="7" /><//>
      ${out ? null : html`<p class="b sm mt16">${p.next}的可选时间</p><div class="g3 mt8">${sl.map((x, i) => html`<input class="inp" type="datetime-local" value=${x} onInput=${e => setSl(sl.map((y, k) => (k === i ? e.target.value : y)))} />`)}</div>`}
      ${fb.any ? html`<p class="b sm mt16">会一起发给候选人的反馈</p><div class="g2 mt8 stack0">${fb.good.length || fb.more.length ? html`<${Note} c="mint" title="这一轮的反馈">${fb.good.concat(fb.more).map(x => html`<p>${x}</p>`)}<//>` : null}${fb.need.length ? html`<${Note} title="可以补的材料">${fb.need.map(x => html`<p>${x}</p>`)}<//>` : null}</div><p class="sm mut mt8">按面试官的结论整理，不含分数和内部备注。</p>` : null}<//>`; };
  const EvalModal = ({ id }) => { const c = L.cand(id), job = L.job(c.jobId), keys = job.reqs.map(r => r.key), [sc, setSc] = useState({}), [t, setT] = useState(''), [pass, setPass] = useState(true);
    return html`<${Modal} title=${c.name + ' · ' + JP.STG[c.stage].t + '评价'} w="w" foot=${html`<${Btn} k="p" dis=${!t.trim()} on=${() => { A.evalSubmit(id, { scores: sc, note: t.trim(), pass }); JP.close(); JP.toast('评价已提交'); }}>提交评价<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <table class="tbl"><tbody>${job.reqs.map(r => html`<tr><td>${r.text}</td><td style="width:170px"><span class="score">${[1, 2, 3, 4, 5].map(n => html`<button type="button" class=${sc[r.key] === n ? 'on' : ''} onClick=${() => setSc(Object.assign({}, sc, { [r.key]: n }))}>${n}</button>`)}</span></td></tr>`)}</tbody></table>
      <p class="sm mut mt8">没问到的可以不打分。1 分是完全讲不清，3 分是能讲清做法，5 分是做法、取舍和代价都讲得清。</p>
      <div class="mt12"><${Area} v=${t} set=${setT} rows="3" ph="写几句依据：问了什么，候选人是怎么答的" /></div>
      <div class="row mt12"><span class="b sm">你的建议</span><${Chk} radio=${true} on=${pass} set=${() => setPass(true)}>通过<//><${Chk} radio=${true} on=${!pass} set=${() => setPass(false)}>不通过<//><span class="sm mut">${me('hr') ? '由用人负责人决定是否录用' : '提交评价后可决定是否进入下一轮'}</span></div><//>`; };
  const OfferModal = ({ id }) => { const c = L.cand(id), o = c.offer || {}, [m, setM] = useState(o.month || '24k'), [n, setN] = useState(String(o.n || 15)), [sg, setSg] = useState(o.sign || ''), [fd, setFd] = useState(o.fund || '12%'), [d, setD] = useState((o.reply || '').slice(0, 10));
    return html`<${Modal} title=${c.name + ' · 发 Offer'} foot=${html`<${Btn} k="p" ic="paper-plane-tilt" dis=${!m || !d} on=${() => { A.offerSend(id, { month: m, n: +n, sign: sg, fund: fd, reply: d + 'T18:00' }); JP.close(); JP.toast('Offer 已发出'); }}>确认发出<//><${Btn} k="f" on=${JP.close}>取消<//><span class="sp"></span><${UI.Stamp} out=${true} />`}>
      <div class="g2"><${Field} label="月薪"><${Input} v=${m} set=${setM} /><//><${Field} label="薪数"><${Sel} v=${n} set=${setN} opts=${[['13', '13 薪'], ['14', '14 薪'], ['15', '15 薪'], ['16', '16 薪']]} /><//><${Field} label="签字费"><${Input} v=${sg} set=${setSg} ph="没有就留空" /><//><${Field} label="公积金比例"><${Input} v=${fd} set=${setFd} /><//><${Field} label="答复期限"><${Input} v=${d} set=${setD} type="date" /><//></div>
      <p class="sm mut mt12">发出后候选人会在 Offer 对比里看到这些条款。</p><//>`; };
  UI.candModals = { OutModal, AiModal, InviteModal, DecideModal, NoticeModal, EvalModal, OfferModal };

  /* 这位候选人现在轮到谁、能做什么 */
  const Turn = ({ c }) => { const t = L.candTurn(c), mine = t.who && me(t.who), id = c.id, s = c.stage, sub = c.sub, open = (M, p) => () => JP.modal(M, Object.assign({ id }, p || {})), rm = L.remindOf(c);
    const iv = s === 'r2' ? c.r2 : s === 'hr' ? c.hrIv : null, early = !mine && !sub && iv && iv.at && !iv.eval && me(iv.by);
    let acts = null;
    if (mine) {
      if (s === 'screen') acts = html`<${Btn} k="p" on=${() => { A.candPass(id); JP.toast('已转交' + L.who(L.job(c.jobId).mgr) + '复筛'); }}>通过初筛 · 转交${L.who(L.job(c.jobId).mgr)}<//><${Btn} on=${open(OutModal)}>淘汰<//>`;
      else if (s === 'mgr') acts = html`<${Btn} k="p" on=${open(AiModal)}>安排 AI 面试<//><${Btn} on=${open(OutModal)}>淘汰<//>`;
      else if (s === 'out') acts = html`<${Btn} k="p" on=${open(NoticeModal)}>看通知草稿并发送<//>`;
      else if (s === 'offer' && sub === 'draft') acts = html`<${Btn} k="p" on=${open(OfferModal)}>填写并发出 Offer<//>`;
      else if (sub === 'plan') acts = html`<${Btn} k="p" on=${() => JP.go('/e/iv/plan/' + id)}>确认面试方案<//>`;
      else if (sub === 'invite') acts = html`<${Btn} k="p" on=${open(InviteModal)}>发面试邀请<//>`;
      else if (sub === 'report') acts = html`<${Btn} k="p" on=${() => JP.go('/e/iv/report/' + id)}>复核面试报告<//>`;
      else if (sub === 'decide') acts = html`<${Btn} k="p" on=${open(DecideModal, { pass: true })}>进入${{ ai: '二面', r2: ' HR 面', hr: ' Offer 环节' }[s]}<//><${Btn} on=${open(DecideModal, { pass: false })}>不通过<//>${s === 'ai' ? html`<${Btn} k="f" on=${() => JP.go('/e/iv/report/' + id)}>看面试报告<//>` : null}`;
      else if (sub === 'notify') acts = html`<${Btn} k="p" on=${open(NoticeModal)}>发通知并给出可选时间<//>`;
      else acts = html`<${Btn} k="p" on=${open(EvalModal)}>填写面试评价<//>`;
    }
    return html`<div class=${cls('banner', mine ? '' : 'plain')}><${Ic} n=${mine ? 'hand-pointing' : t.who === 'cand' ? 'hourglass' : t.who ? 'user' : 'check'} /><span><b>${mine ? '轮到你：' : t.who === 'cand' ? '等候选人：' : t.who ? '等' + L.who(t.who) + '：' : ''}</b>${t.t}</span>${mine && rm ? html`<${Tag} c="coral">${L.who(rm.by)}提醒你处理<//>` : null}<span class="sp"></span>
      ${acts}${s === 'out' && c.out?.by === JP.me.id && !c.out.notice?.sent ? html`<${Btn} on=${() => { A.candBack(id); JP.toast('已撤销淘汰'); }}>撤销淘汰<//>` : null}${early ? html`<${Btn} s="s" on=${open(EvalModal)}>面试已结束，填写评价<//>` : null}${!mine && t.who && t.who !== 'cand' ? (rm ? html`<span class="sm mut nw">${JP.fmt.agoX(rm.at)}已提醒</span>` : html`<${Btn} s="s" on=${() => { A.remind(id); JP.toast('已提醒' + L.who(t.who) + '，会出现在对方的待办里'); }}>提醒${L.who(t.who)}<//>`) : null}</div>`; };

  const CandPage = ({ id }) => {
    const c = L.cand(id), [note, setNote] = useState('');
    useEffect(() => { if (c && c.me) A.candSeen(id); }, [id]);
    if (!c) return html`<${Page}><${Empty} ic="users-three" t="没有这位候选人"><${Btn} on=${() => JP.go('/e/cands')}>回候选人列表<//><//><//>`;
    const job = L.job(c.jobId), rep = c.iv && c.iv.report, tl = c.hist.map(h => ({ at: h.at, t: h.s === 'screen' ? '投递，进入简历初筛' : '进入' + (/^[A-Z]/.test(JP.STG[h.s].t) ? ' ' : '') + JP.STG[h.s].t, by: h.by })).concat((c.acts || []).map(x => ({ at: x.at, t: x.t, by: x.by }))).sort((a, b) => (a.at < b.at ? 1 : -1));
    return html`<${Page}>
      <${PageHead} back=${() => JP.back('/e/cands?job=' + c.jobId)} crumb=${[['候选人', '/e/cands?job=' + c.jobId], [jn(job), '/e/cands?job=' + c.jobId], [c.name]]} title=${c.name} sub=${html`${stageTag(c)}　${c.src}　${JP.fmt.md(c.at)}投递`}><${UI.HireReturn} id=${id} /><//>
      <${Turn} c=${c} />
      <div class="mt16"><${CandBody} c=${c} left=${html`
        ${c.supp && c.supp.length ? html`<div class="card pad"><h3 class="b" style="font-size:15px">投递后补充的材料</h3>${c.supp.map(x => html`<div class="todo-li"><${Ic} n="paperclip" /><div class="grow"><p>${x.name}</p><small>${JP.fmt.agoX(x.at)}补充，对应「${JP.cut(x.text, 28)}」</small></div></div>`)}</div>` : null}
        ${c.iv ? html`<div class="card pad"><div class="row"><h3 class="b" style="font-size:15px">AI 面试</h3><span class="sp"></span>${c.iv.plan ? html`<${Lnk} go=${'/e/iv/plan/' + id}>看面试方案<//>` : null}${rep ? html`<${Lnk} go=${'/e/iv/report/' + id}>看面试报告<//>` : null}</div>
          <div class="mt12"><${Kv} wide=${true} rows=${[['要核实的', c.iv.keys.map(k => JP.SK[k]).join('、')], ['面试方案', c.iv.plan ? (c.iv.plan.qs ? c.iv.plan.qs.length + ' 道题，' : '') + (c.iv.plan.ok ? L.who(c.iv.plan.by) + '已确认' : '待用人负责人确认') : '还没起草'], c.iv.invite ? ['邀请', JP.fmt.agoX(c.iv.invite.at) + '发出' + (c.iv.invite.dl ? '，' + JP.fmt.md(c.iv.invite.dl) + '前完成' : '')] : null, c.iv.done ? ['作答', JP.fmt.agoX(c.iv.done.at) + '完成'] : null, rep ? ['报告', rep.reviewed ? L.who(rep.reviewed.by) + '已复核' : '待用人负责人复核'] : null]} /></div>
          ${rep ? html`<table class="tbl mt12"><thead><tr><th>任职要求</th><th>助手整理</th><th>${rep.reviewed ? '复核评分' : '建议分'}</th></tr></thead><tbody>${rep.items.map(it => html`<tr><td>${JP.SK[it.key]}</td><td><${Tag} c=${JP.GRADE[it.g].c}>${JP.GRADE[it.g].t}<//></td><td class="mono">${it.score || it.ai} / 5</td></tr>`)}</tbody></table>${rep.note ? html`<p class="quote mt12"><small>${L.who(rep.reviewed.by)}的复核意见</small>${rep.note}</p>` : null}` : null}</div>` : null}
        ${[['r2', '二面'], ['hrIv', 'HR 面']].map(x => { const iv = c[x[0]]; return iv ? html`<div class="card pad"><h3 class="b" style="font-size:15px">${x[1]}</h3><div class="mt12"><${Kv} wide=${true} rows=${[['面试官', L.who(iv.by)], ['时间', iv.at ? JP.fmt.mdw(iv.at) + ' ' + JP.fmt.hm(iv.at) + '，' + iv.where : iv.slots ? '给了 ' + iv.slots.length + ' 个时间，等候选人选' : '还没定'], iv.eval ? ['评价', (iv.eval.pass ? '建议通过。' : '建议不通过。') + iv.eval.note] : null, iv.eval && Object.keys(iv.eval.scores || {}).length ? ['打分', Object.keys(iv.eval.scores).map(k => JP.SK[k] + ' ' + iv.eval.scores[k]).join('　')] : null]} /></div></div>` : null; })}
        ${c.offer ? html`<div class="card pad"><h3 class="b" style="font-size:15px">Offer</h3><div class="mt12"><${Kv} wide=${true} rows=${[['状态', c.offer.st === 'draft' ? '待发送' : c.offer.st === 'yes' ? '候选人已接受' : c.offer.st === 'no' ? '候选人已放弃' : '已发出，等答复'], c.offer.month ? ['薪资', c.offer.month + ' × ' + c.offer.n + ' 薪' + (c.offer.sign ? '，签字费 ' + c.offer.sign : '')] : c.offer.pay ? ['薪资', c.offer.pay] : null, c.offer.reply ? ['答复期限', JP.fmt.mdw(c.offer.reply)] : null]} /></div></div>` : null}
        ${c.out ? html`<div class="card pad"><h3 class="b" style="font-size:15px">淘汰记录</h3><div class="mt12"><${Kv} wide=${true} rows=${[['环节', JP.STG[c.out.stage].t], ['原因', c.out.reason], ['决定人', L.who(c.out.by) + '，' + JP.fmt.ago(c.out.at)], ['通知', c.out.notice.sent ? JP.fmt.agoX(c.out.notice.sent) + '已发出' : '助手已起草，等 HR 确认后发出']]} /></div></div>` : null}
        ${(c.decisions || []).length ? html`<div class="card pad"><h3 class="b" style="font-size:15px">决定记录</h3>${c.decisions.map(d => html`<div class="todo-li"><${Ic} n="gavel" /><div class="grow"><p>${JP.STG[d.stage].t}后：${d.pass ? '进入下一轮' : '不通过'}</p><small>${L.who(d.by)} · ${JP.fmt.ago(d.at)}${d.note ? ' · ' + d.note : ''}</small></div></div>`)}</div>` : null}
      `} right=${html`
        <div class="card pad"><h3 class="b" style="font-size:15px">内部备注</h3><p class="sm mut">只有招聘团队能看到。</p>${c.notes.map(n => html`<div class="todo-li"><${Ava} ch=${L.who(n.by)[0]} s="s" c="c4" /><div class="grow"><p>${n.t}</p><small>${L.who(n.by)} · ${JP.fmt.ago(n.at)}</small></div></div>`)}
          <div class="row mt12"><${Input} v=${note} set=${setNote} s=${true} ph="写一句备注" onEnter=${v => { if (v.trim()) { A.candNote(id, v.trim()); setNote(''); } }} /><${Btn} s="s" dis=${!note.trim()} on=${() => { A.candNote(id, note.trim()); setNote(''); }}>添加<//></div></div>
        <div class="card pad"><h3 class="b" style="font-size:15px">时间线</h3><ul class="tl mt12">${tl.slice(0, 12).map(x => html`<li class="d"><time>${JP.fmt.ago(x.at)}${x.by && x.by !== 'sys' ? ' · ' + L.who(x.by) : ''}</time>${x.t}</li>`)}</ul></div>
      `} /></div>
    <//>`;
  };

  /* ── 候选人列表：按职位、按环节 ─────────────────────────── */
  const Cands = ({ q }) => {
    const s = JP.S.ent, jobs = s.jobs.filter(j => j.st !== 'draft'), jobId = q.job && L.job(q.job) ? q.job : (jobs[0] || {}).id, job = L.job(jobId), cnt = L.stageCount(jobId), stage = q.stage || '', [mine, setMine] = useState(false), [kw, setKw] = useState('');
    const url = (j, st) => '/e/cands?job=' + j + (st ? '&stage=' + st : '');
    const [review,setReview] = useState(null);
    const show = kind => {
      if (review?.kind === kind) return setReview(null);
      const ids = kind === 'compare' ? list.filter(c=>c.stage==='screen').map(c=>c.id) : JP.RecruitTasks.ids(kind);
      setReview({kind,ids});
    };
    let list = L.candsOf(jobId).filter(c => (!stage || c.stage === stage) && (!mine || L.candTurn(c).who === JP.me.id) && (!kw || c.name.includes(kw) || c.sch.includes(kw)));
    const rank = c => (L.candTurn(c).who === JP.me.id ? 0 : 1) * 100 + (c.stage === 'out' || c.stage === 'quit' ? 50 : JP.STG_ORDER.indexOf(c.stage));
    list = list.sort((a, b) => rank(a) - rank(b) || (a.at < b.at ? 1 : -1));
    const myN = L.candsOf(jobId).filter(c => L.candTurn(c).who === JP.me.id).length;
    if (!job) return html`<${Page}><${PageHead} title="候选人" /><div class="card"><${Empty} ic="users-three" t="还没有发布职位" /></div><//>`;
    return html`<${Page}>
      <${PageHead} title="候选人" sub=${jn(job) + '：收到 ' + cnt.all + ' 份投递，' + cnt.live + ' 人在流程中，' + myN + ' 人轮到你处理。'}>${me('hr') && html`
        <${Btn} s="s" on=${()=>show('screen')}>${review?.kind==='screen'?'收起分组':'按职位初筛'}<//>
        <${Btn} s="s" on=${()=>show('notice')}>${review?.kind==='notice'?'收起通知':'跟进通知'}<//>
      `}<${Btn} on=${() => JP.go('/e/jobs/' + jobId)}>看职位<//><//>
      <${Tabs} v=${jobId} on=${k => { setReview(null); JP.go(url(k, ''), true); }} items=${jobs.map(j => ({ k: j.id, t: jn(j), n: L.stageCount(j.id).live, q: 1 }))} />
      <div class="pipe mt16"><a class=${!stage ? 'on' : ''} onClick=${() => JP.go(url(jobId, ''), true)}><small>全部</small><b>${cnt.all}</b></a>
        ${JP.STG_ORDER.map(k => { const n = L.candsOf(jobId).filter(c => c.stage === k && L.candTurn(c).who === JP.me.id).length; return html`<a class=${stage === k ? 'on' : ''} onClick=${() => JP.go(url(jobId, k), true)}><small>${JP.STG[k].t}</small><b>${cnt[k]}</b>${n ? html`<em>${n} 人轮到你</em>` : null}</a>`; })}
        <a class=${stage === 'out' ? 'on' : ''} onClick=${() => JP.go(url(jobId, 'out'), true)}><small>已淘汰</small><b>${cnt.out}</b></a></div>
      <div class="row wrap g8 mt16"><div class="search" style="flex:0 0 210px;max-width:210px"><${Ic} n="magnifying-glass" c="m" /><${Input} v=${kw} set=${setKw} ph="搜姓名或学校" /></div><button type="button" class=${cls('fchip', mine && 'on')} onClick=${() => setMine(!mine)}>只看轮到我处理的</button>${me('hr') && (review?.kind==='compare' || list.filter(c=>c.stage==='screen').length>1) && html`<${Btn} s="s" on=${()=>show('compare')}>${review?.kind==='compare'?'收起对比':'对比初筛人选'}<//>`}<span class="sp"></span><span class="sm mut">匹配一栏的数字是任职要求的条数：有材料证明、仅本人描述、待面试核实、暂无相关经历</span></div>
      ${review && me('hr') && html`<div class="mt16">${review.kind==='compare'
        ? html`<${UI.HireCompare} ids=${review.ids} />`
        : html`<${UI.HireRecruit} ids=${review.ids} kind=${review.kind} />`}</div>`}
      <div class="card tblw mt12">${list.length ? html`<table class="tbl"><thead><tr><th>候选人</th><th>匹配</th><th>硬性条件</th><th>环节</th><th>当前状态</th><th>来源</th><th>操作</th></tr></thead><tbody>${list.map(c => { const t = L.candTurn(c), sum = L.matchSum(L.candMatch(c)), bad = c.hard.filter(x => !x.pass);
        const openQuick = ev => { ev.stopPropagation(); if (c.me) A.candSeen(c.id); JP.drawer(() => { const cur = L.cand(c.id); return cur ? html`<${Drawer} w="w" title=${cur.name} sub=${L.schLine(cur) + ' · ' + cur.src} foot=${html`<${Btn} k="p" on=${() => { JP.close(); JP.go('/e/cands/' + cur.id); }}>查看详情<//><span class="sp"></span><${Btn} k="f" on=${JP.close}>关闭<//>`}><${Turn} c=${cur} /><div class="mt12"><${CandBody} c=${cur} /></div><//>` : null; }); };
        return html`<tr class="click" onClick=${() => JP.go('/e/cands/' + c.id)}><td><div class="row"><${Ava} ch=${c.name[0]} s="s" c="c4" /><div><b>${c.name}</b>${c.me && c.supp && c.supp.length ? html` <${Tag} c="lemon">补了材料<//>` : null}<small>${L.schLine(c)}</small></div></div></td>
          <td>${sumChips(sum)}</td><td>${bad.length ? html`<span style="color:var(--coral-ink)">${bad.map(x => x.k).join('、')}不符</span>` : '符合'}</td><td>${stageTag(c)}</td><td>${t.who === JP.me.id ? html`<${Tag} c="lemon">轮到你<//> ` : null}<span class=${t.who === JP.me.id ? '' : 'ink2'}>${t.t}</span></td><td class="mut">${c.src}</td><td class="nw"><${Btn} s="xs" on=${openQuick}>快览<//></td></tr>`; })}</tbody></table>` : html`<${Empty} ic="users-three" t="这里没有候选人" sub=${stage || mine || kw ? '换个筛选条件试试。' : '职位发布后，投递会出现在这里。'} />`}</div>
    <//>`;
  };

  JP.page('e/cands/:id', CandPage, { ctx: p => { const c = L.cand(p.id); return { key: 'cand:' + p.id, candId: p.id, jobId: c && c.jobId, label: c ? c.name + ' · ' + jn(L.job(c.jobId)) : '', sug: ['哪几条还没有材料证明', me('mgr') ? '面试该问什么' : '起草一份通知'] }; } });
  JP.page('e/cands', Cands, { ctx: (p, q) => ({ key: 'cands', jobId: q.job || 'j1', label: '', sug: ['谁的性能优化有材料证明', '这个职位卡在哪个环节', '今天有哪些要处理'] }) });

  const KEYS = [[/性能/, 'perf'], [/数据库|SQL/i, 'sql'], [/分布式/, 'dist'], [/协作|沟通/, 'collab'], [/设计|方案/, 'design'], [/Go|Java/i, 'go']];
  JP.skill({ id: 'c.find', side: 'e', when: c => c.key === 'cands', m: /谁|哪些人|哪几位|有没有人/, run: (ctx, text) => { const k = (KEYS.find(x => x[0].test(text)) || [0, 'perf'])[1], job = L.job(ctx.jobId);
    return { steps: ['读取「' + jn(job) + '」在流程中的候选人', '逐个看「' + JP.SK[k] + '」这条有没有材料'], done: () => { const live = L.candsOf(ctx.jobId).filter(c => JP.STG_ORDER.includes(c.stage)), ok = live.filter(c => L.candMatch(c).some(r => r.req.key === k && r.st === 'ok'));
      return { text: '在流程中的 ' + live.length + ' 人里，' + ok.length + ' 人的「' + JP.SK[k] + '」有材料证明。' + (ok.length ? '' : '其余的只有本人描述，或者简历里没有相关内容。'), card: ok.length ? { items: ok.slice(0, 6).map(c => ({ k: JP.STG[c.stage].t, t: c.name + '，' + c.sch + '。' + JP.cut((L.candMatch(c).find(r => r.req.key === k).hit[0] || {}).text || '', 30) })) } : null }; } }; } });
  JP.skill({ id: 'c.gaps', side: 'e', when: c => !!c.candId, m: /没有材料|还差|哪几条|疑点|核实/, run: ctx => ({ steps: ['读取候选人的简历和材料', '对照任职要求'], done: () => { const c = L.cand(ctx.candId), rows = L.candMatch(c).filter(r => r.st !== 'ok');
    return { text: rows.length ? c.name + '有 ' + rows.length + ' 条任职要求还没有材料证明：' : c.name + '的每条任职要求都有材料证明。', card: rows.length ? { items: rows.map(r => ({ k: JP.EV[r.st].t, t: r.req.text + (r.hit[0] ? '。简历上写的是「' + JP.cut(r.hit[0].text, 24) + '」' : '') })) } : null, acts: c.stage === 'mgr' && me('mgr') ? [{ t: '安排 AI 面试', run: 'aiModal', arg: c.id, pri: true }] : [] }; } }) });
  const openTask = (id, modal, allowed) => {
    const c = L.cand(id);
    if (!c || L.candTurn(c).who !== JP.me.id || !allowed(c)) return JP.toast('这项操作已结束或已转交，请查看当前进度');
    JP.modal(modal, { id });
  };
  JP.RUN.aiModal = id => openTask(id, AiModal, c => c.stage === 'mgr');
  JP.RUN.screenOut = id => openTask(id, OutModal, c => c.stage === 'screen');
  JP.skill({ id: 'c.ask', side: 'e', when: c => !!c.candId, m: /问什么|面试方案|出题|怎么面/, run: ctx => ({ steps: ['找出没有材料证明的任职要求', '从题库里取对应的题', '结合简历上的说法改写'], done: () => { const c = L.cand(ctx.candId), keys = L.candMatch(c).filter(r => r.st !== 'ok').map(r => r.req.key).slice(0, 3), qs = A.planDraft(c, keys.length ? keys : ['design']);
    return { text: '建议重点问这几道，都针对还没有材料证明的地方：', card: { items: qs.map(q => ({ k: JP.SK[q.key], t: q.q })) }, acts: c.stage === 'mgr' && me('mgr') ? [{ t: '安排 AI 面试', run: 'aiModal', arg: c.id, pri: true }] : c.iv && c.iv.plan ? [{ t: '打开面试方案', go: '/e/iv/plan/' + c.id }] : [] }; } }) });
  JP.skill({ id: 'c.notice', side: 'e', when: c => !!c.candId, m: /通知|起草|怎么回复/, run: ctx => ({ steps: ['读取候选人现在的环节', '按通知模板起草'], done: () => { const c = L.cand(ctx.candId), p = c.stage === 'out' ? c.out.notice : c.pending;
    if (!p || !p.draft || p.sent) return { text: '现在没有要发给' + c.name + '的通知。等有了决定，我会起草好放在这里，由 HR 确认后发出。' };
    return { text: '草稿在这里，发出前可以改：\n\n' + p.draft, acts: me('hr') ? [{ t: '打开并发送', run: c.sub === 'invite' ? 'inviteModal' : 'noticeModal', arg: c.id, pri: true }] : [] }; } }) });
  JP.RUN.noticeModal = id => openTask(id, NoticeModal, c => c.stage === 'out' || c.sub === 'notify');
  JP.RUN.inviteModal = id => openTask(id, InviteModal, c => c.sub === 'invite');
})();
