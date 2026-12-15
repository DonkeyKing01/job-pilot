/* JobPilot 原型 · 企业端 · 人才库、数据和复盘、消息、设置。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, UI = JP.UI, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Ava, Lv, Tabs, Empty, Hd, Note, PageHead, Page, Kv, Modal, Drawer, Input, Area, Sel, Chk, Field, Sw, Stamp } = UI;
  const me = id => JP.me.id === id;
  const jn = j => j.short || j.title;
  const openJobs = () => JP.S.ent.jobs.filter(j => j.st === 'open');

  /* ── 人才库 ─────────────────────────────────────────── */
  const tName = (t, see) => (see >= 2 ? t.name : L.maskName(t));
  const reqOf = tid => JP.S.ent.treqs.find(q => q.tid === tid && q.st !== 'no' && q.st !== 'off');
  const ReqModal = ({ tid }) => { const t = L.talent(tid), jobs = openJobs(), [job, setJob] = useState((jobs[0] || {}).id), [why, setWhy] = useState('');
    const text = why.trim() || '用于「' + jn(L.job(job)) + '」的简历初筛';
    return html`<${Modal} title="申请查看完整的项目材料" foot=${html`<${Btn} k="p" on=${() => { A.tReq(tid, job, text); JP.close(); JP.toast('申请已发出，对方同意后才能查看'); }}>发出申请<//><${Btn} k="f" on=${JP.close}>取消<//><span class="sp"></span><${Stamp} out=${true} />`}>
      <p class="sm mut">对方会收到这条申请，同意后 7 天内可以查看经历详情和来源材料。每次查看都会记在对方的查看记录里。</p>
      <div class="col mt12"><${Field} label="用于哪个职位"><${Sel} v=${job} set=${setJob} opts=${jobs.map(j => [j.id, jn(j)])} /><//><${Field} label="用途，对方能看到"><${Input} v=${why} set=${setWhy} ph=${text} /><//></div><//>`; };
  const TalentDrawer = ({ tid }) => { const t = L.talent(tid); if (!t) return null; const see = L.talentSee(t), q = reqOf(tid), full = see >= 3 && t.me ? JP.S.exps.filter(e => !JP.S.vis.hide.includes(e.id)) : null;
    return html`<${Drawer} title=${tName(t, see)} sub=${[see >= 2 ? t.sch : '', L.tierDeg(t), t.major, t.grad + ' 届'].filter(Boolean).join(' · ')} w="w">
      <div class="row"><span class="sm mut">公开范围</span><${Lv} n=${see} /><b class="sm">${['', '基本信息', '简历摘要', '完整的项目材料'][see]}</b>${see >= 3 && q && q.okAt ? html`<span class="sm mut">${JP.fmt.agoX(q.okAt)}同意，7 天内有效</span>` : null}</div>
      <div class="mt12"><${Kv} rows=${[['求职意向', t.dir], ['意向城市', t.cities.join('、')], ['最近活跃', t.active ? t.active + ' 天前' : '今天']]} /></div>
      <h4 class="sech">技能</h4><div class="chips mt8">${t.sk.map(x => (see >= 2 ? html`<${Ev} s=${x.ev} t=${JP.SK[x.key]} />` : html`<${Tag} c="plain">${JP.SK[x.key]}<//>`))}</div>
      ${see < 2 ? html`<${Note} c="plain"><p>对方只公开了基本信息，看不到姓名、学校和经历。可以邀请投递，投递后能看到对方选择附上的材料。</p><//>` : null}
      ${see >= 2 && !full ? html`<h4 class="sech">经历摘要</h4>${t.exps.map(x => html`<div class="box mt8"><div class="row"><b>${x.name}</b><span class="sp"></span><${Ev} s=${x.ev} /></div><p class="sm ink2 mt4">${x.one}</p>${see >= 3 && x.srcName ? html`<p class="sm mut mt4">材料：${x.srcName}</p>` : null}</div>`)}` : null}
      ${full ? html`<h4 class="sech">项目经历和材料</h4>${full.map(e => html`<div class="box mt8"><div class="row"><b>${e.name}</b><span class="sm mut">${e.role} · ${e.time}</span></div><ul class="cbul">${e.claims.filter(c => c.ok).map(c => html`<li>${c.text}<${Ev} s=${c.ev} on=${() => { const f = c.src ? L.file(e, c.src.f) : null; JP.set(st => { st.vis.log.unshift({ at: JP.stamp(), co: '澄明支付', what: L.roleName(JP.me) + '查看了「' + e.name + '」的材料' }); }); JP.drawer(UI.SrcDrawer, { text: c.text, ev: c.ev, file: f, loc: c.src && c.src.loc, q: c.src && c.src.q, expName: t.name + ' · ' + e.name }); }} /></li>`)}</ul></div>`)}` : null}
      ${see === 2 ? html`<${Note} c="plain"><p>经历详情和来源材料没有直接公开。${q ? (q.st === 'wait' ? '申请已经发出，等对方答复。' : '') : 'HR 可发起查看申请，授权后 7 天内有效。'}</p><//>` : null}
      <${TalentActions} t=${t} details=${true} /><//>`; };
  const TalentActions = ({ t, details }) => {
    const see = L.talentSee(t), q = reqOf(t.id), inv = JP.S.ent.tinv.some(x => x.tid === t.id);
    const saved = JP.S.ent.pool.some(p => p.tid === t.id), canContact = me('hr') && openJobs().length > 0;
    const invite = e => JP.menuList(e, openJobs().map(j => ({ t: jn(j), sub: j.type + ' · ' + j.city, do: () => { A.tInvite(t.id, j.id); JP.toast('邀请已发出'); } })), '邀请投递哪个职位');
    return html`<div class="row mt12 g6 wrap">
      ${details ? null : html`<${Btn} s="s" on=${() => JP.drawer(TalentDrawer, { tid: t.id })}>查看<//>`}
      ${see === 2 && q ? html`<${Tag} c="dash">等待授权<//>` : see === 2 && canContact ? html`<${Btn} s="s" on=${() => JP.modal(ReqModal, { tid: t.id })}>申请看完整材料<//>` : null}
      ${see >= 3 ? html`<${Tag} c="mint">已授权<//>` : null}
      ${inv ? html`<${Tag} c="plain">已邀请投递<//>` : canContact ? html`<${Btn} s="s" on=${invite}>邀请投递<//>` : null}
      <span class="sp"></span><button type="button" class="ibtn tip" data-tip=${saved ? '移出人才库' : '存入人才库'} aria-label=${saved ? '移出人才库' : '存入人才库'} onClick=${() => A.tSave(t.id, !saved)}><${Ic} n=${saved ? 'star-fill' : 'star'} /></button>
    </div>`;
  };
  const TalentCard = ({ t }) => { const see = L.talentSee(t);
    return html`<article class="card pad-s"><div class="row top"><${Ava} ch=${tName(t, see)[0]} c="c4" /><div class="grow" style="min-width:0"><div class="row"><b style="font-size:15px"><a onClick=${() => JP.drawer(TalentDrawer, { tid: t.id })}>${tName(t, see)}</a></b><span class="sm mut">${[see >= 2 ? t.sch : '', L.tierDeg(t), t.major, t.grad + ' 届'].filter(Boolean).join(' · ')}</span><span class="sp"></span><span class="tip" data-tip=${'公开范围' + ['', '基本信息', '简历摘要', '完整的项目材料'][see]}><${Lv} n=${see} /></span></div>
        <p class="sm ink2 mt4">意向：${t.dir} · ${t.cities.join('、')}</p>
        <div class="chips mt8">${t.sk.map(x => (see >= 2 ? html`<${Ev} s=${x.ev} t=${JP.SK[x.key]} />` : html`<${Tag} c="plain">${JP.SK[x.key]}<//>`))}</div>
        ${see >= 2 ? html`<p class="sm mut mt8">${t.exps.slice(0, 2).map(x => x.name).join('、')}${t.exps.length > 2 ? ' 等 ' + t.exps.length + ' 段经历' : ''}</p>` : null}</div></div>
      <${TalentActions} t=${t} /></article>`; };
  const SKS = ['go', 'dist', 'perf', 'sql', 'design', 'collab', 'cache', 'mq', 'py', 'test'];
  const Talent = ({ q }) => {
    const s = JP.S.ent, tab = q.tab || 'find', all = L.talents(), [sk, setSk] = useState([]), [ok, setOk] = useState(false), [grad, setGrad] = useState(''), [dir, setDir] = useState(''), [kw, setKw] = useState('');
    JP.useEffect(() => {
      if (!q.tid) return;
      if (L.talent(q.tid)) JP.drawer(TalentDrawer, { tid: q.tid });
      else JP.toast('这份简历已停止公开或已移除');
    }, [q.tid]);
    const hitN = t => sk.filter(k => t.sk.some(x => x.key === k && x.ev === 'ok')).length;
    const list = all.filter(t => { const see = L.talentSee(t); return (!grad || String(t.grad) === grad) && (!dir || t.dir === dir) && sk.every(k => t.sk.some(x => x.key === k && (!ok || (see >= 2 && x.ev === 'ok')))) && (!kw || (see >= 2 && (t.name + t.sch).includes(kw)) || t.major.includes(kw)); }).sort((a, b) => hitN(b) - hitN(a) || a.active - b.active);
    const okReq = s.treqs.filter(x => x.st === 'ok' && !x.seen).length;
    JP.useEffect(() => {
      if (tab !== 'req' || !okReq || !me('hr')) return;
      const timer = setTimeout(A.tSeen, 400);
      return () => clearTimeout(timer);
    }, [tab, okReq, JP.me.id]);
    return html`<${Page}>
      <${PageHead} title="人才" sub=${'共 ' + all.length + ' 份公开简历，项目材料须经本人授权。'} />
      <${Tabs} v=${tab} on=${k => JP.go('/e/talent?tab=' + k, true)} items=${[{ k: 'find', t: '人才搜索' }, { k: 'req', t: '申请和邀请', n: okReq || s.treqs.length + s.tinv.length, q: okReq ? 0 : 1 }, { k: 'pool', t: '人才库', n: s.pool.length, q: 1 }]} />
      ${tab === 'find' ? html`<div class="card pad-s mt16"><div class="row wrap"><div class="search" style="max-width:220px"><${Ic} n="magnifying-glass" c="m" /><${Input} v=${kw} set=${setKw} ph="搜专业、学校或姓名" /></div><div style="width:120px"><${Sel} v=${dir} set=${setDir} opts=${[['', '全部方向'], ['后端开发', '后端开发'], ['数据开发', '数据开发'], ['测试开发', '测试开发'], ['算法', '算法']]} /></div><div style="width:112px"><${Sel} v=${grad} set=${setGrad} opts=${[['', '全部届别'], ['2027', '2027 届'], ['2028', '2028 届']]} /></div><${Chk} on=${ok} set=${setOk}>选中的技能要有材料证明<//></div>
          <div class="row wrap g6 mt12"><span class="sm b">技能</span>${SKS.map(k => html`<button type="button" class=${cls('fchip', sk.includes(k) && 'on')} onClick=${() => setSk(sk.includes(k) ? sk.filter(x => x !== k) : sk.concat(k))}>${JP.SK[k]}</button>`)}</div></div>
        <p class="sm mut mt12">找到 ${list.length} 位。${sk.length ? '选中的技能里有材料证明的越多，排得越靠前。' : '按最近活跃排序。'}</p>
        <div class="g2 mt12 stack0">${list.map(t => html`<${TalentCard} key=${t.id} t=${t} />`)}</div>${list.length ? null : html`<div class="card mt12"><${Empty} ic="binoculars" t="没有符合条件的人" sub="少选几个技能试试。" /></div>`}` : null}
      ${tab === 'req' ? html`<${Hd} t="查看申请" sub=${s.treqs.length + ' 条'} /><div class="card tblw">${s.treqs.length ? html`<table class="tbl"><thead><tr><th>对象</th><th>用途</th><th>状态</th><th>发出</th><th></th></tr></thead><tbody>${s.treqs.map(x => { const t = L.talent(x.tid); return t ? html`<tr><td class="b">${tName(t, L.talentSee(t))}<small>${L.tierDeg(t)} · ${t.grad} 届</small></td><td>${x.why}</td><td><${Tag} c=${x.st === 'ok' ? 'mint' : x.st === 'wait' ? 'dash' : 'plain'}>${{ ok: '对方已同意', wait: '等对方答复', no: '对方已拒绝', off: '对方已收回' }[x.st]}<//></td><td class="mut nw">${JP.fmt.ago(x.at)}</td><td>${x.st === 'ok' ? html`<${Btn} s="s" on=${() => JP.drawer(TalentDrawer, { tid: x.tid })}>查看<//>` : null}</td></tr>` : null; })}</tbody></table>` : html`<${Empty} ic="eye" t="还没有发出过查看申请" />`}</div>
        <${Hd} t="投递邀请" sub=${s.tinv.length + ' 条'} /><div class="card tblw">${s.tinv.length ? html`<table class="tbl"><thead><tr><th>对象</th><th>职位</th><th>状态</th><th>发出</th></tr></thead><tbody>${s.tinv.map(x => { const t = L.talent(x.tid), c = t && t.me ? JP.S.ent.cands.find(y => y.me && y.jobId === x.jobId) : null; return t ? html`<tr><td class="b">${tName(t, L.talentSee(t))}</td><td>${jn(L.job(x.jobId))}</td><td><${Tag} c=${c ? 'mint' : x.st === 'no' ? 'plain' : 'dash'}>${c ? '已投递' : x.st === 'no' ? '对方不考虑' : x.st === 'seen' ? '对方在准备' : '已发出'}<//></td><td class="mut nw">${JP.fmt.ago(x.at)}</td></tr>` : null; })}</tbody></table>` : html`<${Empty} ic="paper-plane-tilt" t="还没有发出过邀请" />`}</div>` : null}
      ${tab === 'pool' ? html`<div class="card tblw mt16">${s.pool.length ? html`<table class="tbl"><thead><tr><th>人才</th><th>技能</th><th>标签</th><th>备注</th><th>存入</th><th></th></tr></thead><tbody>${s.pool.map(p => { const t = L.talent(p.tid); if (!t) return null; const see = L.talentSee(t); return html`<tr><td class="b"><a onClick=${() => JP.drawer(TalentDrawer, { tid: t.id })}>${tName(t, see)}</a><small>${L.tierDeg(t)} · ${t.grad} 届 · ${t.dir}</small></td><td><div class="chips">${t.sk.slice(0, 3).map(x => html`<${Tag} c="plain">${JP.SK[x.key]}<//>`)}</div></td>
          <td><${UI.EditLine} v=${p.tags.join('、')} ph="加标签" on=${v => A.tTag(p.tid, v.split(/[、,，\s]+/).filter(Boolean))} /></td><td><${UI.EditLine} v=${p.note} ph="写备注" on=${v => A.tTag(p.tid, p.tags, v)} /></td><td class="mut nw">${JP.fmt.ago(p.at)}</td><td><${Lnk} on=${() => A.tSave(p.tid, false)}>移出<//></td></tr>`; })}</tbody></table>` : html`<${Empty} ic="star" t="人才库还是空的" sub="搜索时点星标，可以把合适的人存进来，以后有职位再联系。" />`}</div>` : null}
    <//>`;
  };

  /* ── 数据和复盘 ─────────────────────────────────────── */
  const Bars = ({ rows, max, cl }) => html`<ul class="bars">${rows.map(r => html`<li><span>${r[0]}</span><div class="track"><div class=${cls('fill', r[3] || cl)} style=${'width:' + Math.max(2, Math.round(r[1] / (max || 1) * 100)) + '%'}></div></div><b>${r[2]}</b></li>`)}</ul>`;
  const Data = ({ q }) => {
    const s = JP.S.ent, tab = q.tab || 'now', jobs = s.jobs.filter(j => j.st !== 'draft'), jobId = q.job && L.job(q.job) ? q.job : (jobs[0] || {}).id, job = L.job(jobId), rv = s.review;
    const f = jobId ? L.funnel(jobId) : [], cs = L.candsOf(jobId), cnt = L.stageCount(jobId), srcs = {}; cs.forEach(c => { srcs[c.src] = (srcs[c.src] || 0) + 1; });
    const slow = f.filter(r => r.n).slice().sort((a, b) => b.days - a.days)[0], offers = cs.filter(c => c.stage === 'offer' || c.stage === 'hired').length, voice = s.voice || [];
    const unsent = cs.filter(c => c.out && !c.out.notice.sent).length, openF = rv.finds.filter(x => x.st === 'open').length;
    return html`<${Page}>
      <${PageHead} title="数据" />
      <${Tabs} v=${tab} on=${k => JP.go('/e/data?tab=' + k, true)} items=${[{ k: 'now', t: '招聘数据' }, { k: 'review', t: '招聘复盘', n: openF }]} />
      ${tab === 'now' && job ? html`<div class="row mt16"><div style="width:260px"><${Sel} v=${jobId} set=${v => JP.go('/e/data?job=' + v, true)} opts=${jobs.map(j => [j.id, jn(j)])} /></div><span class="sm mut">${JP.fmt.md(job.posted)}发布，${JP.fmt.left(job.dl)}</span></div>
        <div class="g4 mt16 stack0"><div class="card stat"><small>收到投递</small><b>${cnt.all}</b><span>${cnt.live} 人在流程中</span></div><div class="card stat"><small>发出 Offer</small><b>${offers}<span style="font-size:15px;font-weight:400"> / ${job.hc}</span></b><span>计划招 ${job.hc} 人</span></div><div class="card stat"><small>停留最久的环节</small><b>${slow ? slow.t : '暂无'}</b><span>${slow ? '平均 ' + slow.days.toFixed(1) + ' 天' : ''}</span></div><div class="card stat"><small>未发送的淘汰通知</small><b>${unsent}</b><span>${unsent ? '候选人还在等结果' : '都已发出'}</span></div></div>
        <div class="cols mt16"><div><div class="card pad"><h3 class="b" style="font-size:15px">各环节</h3><table class="tbl mt8"><thead><tr><th>环节</th><th>进入人数</th><th>当前人数</th><th>通过人数</th><th>通过率</th><th>平均停留</th></tr></thead><tbody>${f.map(r => html`<tr class="click" onClick=${() => JP.go('/e/cands?job=' + jobId + '&stage=' + r.k)}><td class="b">${r.t}</td><td><div class="row"><div class="track" style="width:120px;height:14px;border-radius:5px;background:var(--panel);overflow:hidden"><div style=${'height:100%;border-radius:5px;background:var(--sky);border:1.5px solid var(--ink);width:' + Math.round(r.n / (f[0].n || 1) * 100) + '%'}></div></div><span class="mono">${r.n}</span></div></td><td class="mono">${r.now}</td><td class="mono">${r.pass}</td><td class="mono">${r.n && (r.k !== 'offer' || r.pass) ? Math.round(r.rate * 100) + '%' : ''}</td><td class="mono">${r.n ? r.days.toFixed(1) + ' 天' : ''}</td></tr>`)}</tbody></table></div></div>
          <aside><div class="card pad"><h3 class="b" style="font-size:15px">投递来源</h3><div class="mt8"><${Bars} rows=${Object.keys(srcs).map(k => [k, srcs[k], srcs[k] + ' 人'])} max=${cnt.all} cl="m" /></div></div>
            <div class="card pad"><h3 class="b" style="font-size:15px">候选人的面试体验反馈</h3>${voice.length ? voice.slice(0, 4).map(v => html`<p class="quote mt8">${v.t}<small>${JP.fmt.ago(v.at)} · 匿名</small></p>`) : html`<p class="sm mut mt8">这一轮还没有收到反馈。候选人在复盘时可以匿名填写。</p>`}</div></aside></div>` : null}
      ${tab === 'review' ? html`<div class="banner plain mt16"><${Ic} n="info" /><span><b>${rv.job}</b>　${JP.fmt.md(rv.closed)}结束，计划招 ${rv.hc} 人，入职 ${rv.funnel[5][1]} 人。${openF ? '助手指出了 ' + rv.finds.length + ' 个问题，还有 ' + openF + ' 条建议等用人负责人确认。' : '建议都处理完了。'}</span></div>
        <div class="cols mt16"><div><${Hd} t="助手指出的问题" sub="采纳后会直接改题库或设置，下一轮招聘用新的" />
            ${rv.finds.map((x, i) => html`<div class="card pad"><div class="row top"><span class="num">${i + 1}</span><div class="grow"><b style="font-size:15.5px">${x.t}</b><p class="ink2 mt4">${x.d}</p><${Note} title="建议"><p>${x.fix}</p>${x.add ? x.add.qs.map(t => html`<p class="mt4">「${t}」</p>`) : null}${x.swap ? html`<p class="mt4">「${x.swap.q}」</p>` : null}<//>
              <div class="row mt12">${x.st === 'open' ? (me('mgr') ? html`<${Btn} k="p" on=${() => { A.reviewFix(x.id, true); JP.toast(x.sla ? '已打开评价提醒' : '题库已更新到第 ' + JP.S.ent.bank.ver + ' 版'); }}>采纳并更新<//><${Btn} on=${() => A.reviewFix(x.id, false)}>不采纳<//>` : html`<${Tag} c="lemon">待用人负责人确认<//>`) : html`<${Tag} c=${x.st === 'ok' ? 'mint' : 'plain'} ic=${x.st === 'ok' ? 'check' : ''}>${x.st === 'ok' ? '已采纳' : '没有采纳'}<//><span class="sm mut">${L.who(x.by)} · ${JP.fmt.ago(x.at)}</span>${x.st === 'ok' && !x.sla ? html`<${Lnk} go="/e/iv?tab=bank">看题库<//>` : x.st === 'ok' ? html`<${Lnk} go="/e/set">看设置<//>` : null}`}</div></div></div></div>`)}</div>
          <aside><div class="card pad"><h3 class="b" style="font-size:15px">各环节人数</h3><div class="mt8"><${Bars} rows=${rv.funnel.map(x => [x[0], x[1], x[1] + ' 人'])} max=${rv.funnel[0][1]} /></div></div>
            <div class="card pad"><h3 class="b" style="font-size:15px">各环节平均用时</h3><div class="mt8"><${Bars} rows=${rv.time.map(x => [x[0], x[1], x[1] + ' 天', x[1] > 4 ? 'c' : 'l'])} max=${6} /></div></div>
            <div class="card pad"><h3 class="b" style="font-size:15px">候选人的反馈</h3>${rv.voice.map(v => html`<p class="quote mt8">${v.t}<small>${JP.fmt.ymd(v.at)} · 匿名</small></p>`)}</div></aside></div>` : null}
    <//>`;
  };

  /* ── 消息 ───────────────────────────────────────────── */
  const EMsgs = () => { const s = JP.S.ent, sent = [];
    s.cands.forEach(c => { if (c.iv && c.iv.invite && c.iv.invite.text) sent.push({ at: c.iv.invite.at, c, t: 'AI 面试邀请', body: c.iv.invite.text }); if (c.out && c.out.notice.sent) sent.push({ at: c.out.notice.sent, c, t: '结果通知', body: c.out.notice.text || c.out.notice.draft || '' }); });
    sent.sort((a, b) => (a.at < b.at ? 1 : -1));
    return html`<${Page}><${PageHead} title="消息" sub="候选人的动态，和发给候选人的通知。" />
      <div class="cols even"><div><${Hd} t="候选人动态" /><div class="card">${s.msgs.length ? s.msgs.map((m, i) => html`<a class="msgrow" style=${i ? '' : 'border-top:0'} onClick=${() => m.cand && JP.go('/e/cands/' + m.cand)}><${Ava} ch=${m.from[0]} s="s" c="c4" /><div class="grow"><p><b>${m.from}</b>　${m.t}</p></div><span class="sm mut nw">${JP.fmt.ago(m.at)}</span></a>`) : html`<${Empty} ic="bell" t="暂时没有新动态" sub="候选人投递、补充材料、选面试时间、答复 Offer，都会出现在这里。" />`}</div></div>
        <div><${Hd} t="发出的通知" sub=${sent.length + ' 条'} /><div class="card">${sent.length ? sent.slice(0, 12).map((m, i) => html`<a class="msgrow" style=${i ? '' : 'border-top:0'} onClick=${() => JP.go('/e/cands/' + m.c.id)}><${Ic} n="paper-plane-tilt" /><div class="grow" style="min-width:0"><p><b>${m.c.name}</b>　${m.t}</p><p class="sm mut" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m.body.replace(/\n/g, ' ')}</p></div><span class="sm mut nw">${JP.fmt.ago(m.at)}</span></a>`) : html`<${Empty} ic="paper-plane-tilt" t="还没有发出过通知" />`}</div></div></div><//>`; };

  /* ── 设置 ───────────────────────────────────────────── */
  const CAN = [
    ['新建、发布和关闭职位', 1, 0],
    ['填写工作内容、确认任职要求', 0, 1],
    ['查看已授权材料、记录备注', 1, 1],
    ['简历初筛、邀请投递、申请查看材料', 1, 0],
    ['业务复筛、确认面试方案、复核 AI 面试报告', 0, 1],
    ['二面与评价', 0, 1],
    ['HR 面与评价', 1, 0],
    ['决定面试结果和录用意向', 0, 1],
    ['发送面试邀请、结果通知和 Offer', 1, 0]
  ];
  const TM = [['invite', 'AI 面试邀请'], ['pass', '通过通知'], ['outScreen', '结果通知（未进入面试）'], ['out', '结果通知（面试后未通过）']];
  const ESet = () => { const s = JP.S.ent;
    return html`<${Page}><${PageHead} title="设置" sub="澄明支付" />
      <div class="card pad"><h3 class="b" style="font-size:15px">成员</h3><table class="tbl mt8"><thead><tr><th>姓名</th><th>角色</th><th>部门</th><th>负责范围</th></tr></thead><tbody>${s.members.map(m => html`<tr><td><div class="row"><${Ava} ch=${m.name[0]} s="s" c="c4" /><b>${m.name}</b>${JP.me.id === m.id ? html`<${Tag} c="plain">你<//>` : null}</div></td><td>${m.role}</td><td>${m.dept}</td><td class="ink2">${m.scope}</td></tr>`)}</tbody></table></div>
      <div class="card pad"><h3 class="b" style="font-size:15px">角色权限</h3><table class="tbl mt8"><thead><tr><th>操作</th><th>HR</th><th>用人负责人</th></tr></thead><tbody>${CAN.map(r => html`<tr><td>${r[0]}</td>${[1, 2].map(i => html`<td>${r[i] ? html`<${Ic} n="check" c="m" />` : ''}</td>`)}</tr>`)}</tbody></table><p class="sm mut mt8">助手可起草任职要求、面试题和通知，整理面试回答。评分和录用决定由招聘团队确认。</p></div>
      <div class="card pad"><h3 class="b" style="font-size:15px">招聘流程</h3><div class="row wrap mt12">${JP.STG_ORDER.map((k, i) => html`${i ? html`<${Ic} n="arrow-right" c="s" />` : null}<span class="tag lg">${JP.STG[k].t}<span class="mut" style="font-weight:400">${L.who(JP.STG[k].who)}</span></span>`)}</div>
        <div class="todo-li mt12"><div class="grow"><p class="b">面试评价提醒</p><small>面试结束 ${s.sla.hours} 小时内没有填评价，自动提醒面试官</small></div><${Sw} on=${s.sla.evalRemind} set=${v => A.entSet(e => { e.sla.evalRemind = v; })} label="面试评价提醒" /></div></div>
      <div class="card pad"><h3 class="b" style="font-size:15px">通知模板</h3><p class="sm mut mt4">助手起草通知时用这里的写法。大括号里的内容会自动换成候选人和职位的信息。</p>${TM.map(t => html`<div class="mt12"><${Field} label=${t[1]}><${Area} v=${s.tmpl[t[0]]} set=${v => A.entSet(e => { e.tmpl[t[0]] = v; })} rows="5" /><//></div>`)}</div><//>`; };

  JP.page('e/talent', Talent, { ctx: (p, q) => {
    const t = q.tid && L.talent(q.tid);
    return { key: t ? 'talent:' + t.id : 'talent', tid: t?.id, label: t ? tName(t, L.talentSee(t)) : '', sug: ['今天有哪些要处理'] };
  } });
  JP.page('e/data', Data, { ctx: (p, q) => ({ key: 'data', jobId: q.job || 'j1', label: '', sug: ['这个职位卡在哪个环节', '今天有哪些要处理'] }) });
  JP.page('e/msg', EMsgs, { ctx: () => ({ key: 'home', label: '', sug: ['今天有哪些要处理'] }) });
  JP.page('e/set', ESet, { ctx: () => ({ key: 'home', label: '', sug: ['今天有哪些要处理'] }) });
})();
