/* JobPilot 原型 · 求职者端 · 成长、消息、设置。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, UI = JP.UI, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Stamp, Tabs, Empty, Hd, Note, PageHead, Page, Sw, Chk, Input } = UI;
  const RANK = { good: 2, weak: 1, miss: 0 };

  /* ── 成长 ───────────────────────────────────────────── */
  const gapText = (o, total) => { const last = o.turns.length ? o.turns.slice().sort((a, b) => (a.at < b.at ? 1 : -1))[0] : null;
    return total + ' 个意向职位里有 ' + o.need + ' 个要求它。' + (o.ok ? '你有 ' + o.ok + ' 条相关经历有材料证明' : o.self ? '你有 ' + o.self + ' 条相关经历，' + (o.self > 1 ? '都' : '') + '只有本人描述' : '项目经历里还没有相关内容') + (last ? '；最近一次模拟面试这方面' + JP.GRADE[last.g].t + '。' : '；还没在模拟面试里练过。'); };
  const Grow = () => {
    const s = JP.S, sk = L.skills(), list = sk.list.filter(o => o.need || o.ok || o.self), [t, setT] = useState(''), [showDone, setShowDone] = useState(false);
    const worst = o => (o.turns.length ? o.turns.slice().sort((a, b) => (a.at < b.at ? 1 : -1))[0].g : '');
    const gaps = list.filter(o => o.need >= 2 && (!o.ok || worst(o) === 'weak' || worst(o) === 'miss')).sort((a, b) => b.need - a.need).slice(0, 3);
    const open = s.tasks.filter(k => !k.done), done = s.tasks.filter(k => k.done), mocks = s.mocks.filter(m => m.done && m.kind === 'mock');
    const mockApp = () => (s.apps.find(a => a.ev && JP.D(a.ev.at) > JP.now()) || s.apps.find(a => a.st !== 'end') || {}).id;
    const practice = k => {
      const m = JP.by(mocks, k.from);
      const tip = m && m.tips.find(t => t.task === k.id);
      const q = tip && m.qs.find(x => x.key === tip.key && x.claim === tip.claim);
      if (q) JP.RUN.mockStart(m.appId, { retry: q });
      else JP.RUN.mockStart(L.app(k.from)?.id || mockApp());
    };
    const fromT = k => { const m = JP.by(s.mocks, k.from); return m ? JP.fmt.md(m.at) + '的模拟面试' : k.from && L.app(k.from) ? L.co(L.app(k.from).co).name + '的复盘' : k.from === 'rv1' ? '远舟科技的复盘' : '自己加的'; };
    const hist = mocks.map(m => ({ at: m.at, t: '模拟面试：' + L.co(L.app(m.appId).co).name + ' ' + m.round + '，' + JP.WS.mockLine(m), go: '/s/iv/report/' + m.id })).concat(done.filter(k => k.doneAt).map(k => ({ at: k.doneAt, t: '做完了：' + k.t }))).sort((a, b) => (a.at < b.at ? 1 : -1));
    return html`<${Page}>
      <${PageHead} title="成长" sub="对照意向职位的要求，看每项能力有没有材料、面试里讲得怎么样，接下来补什么。" />
      <div class="cols"><div>
        ${gaps.length ? html`<${Hd} t="现在的短板" sub="意向职位要求得多，目前材料或面试表现还不够的" />${gaps.map(o => { const c = L.myClaims().find(x => x.tags.includes(o.key) && x.ev === 'self'); return html`<div class="card pad"><div class="row"><b style="font-size:16px">${JP.SK[o.key]}</b><${Ev} s=${L.skillState(o)} />${worst(o) ? html`<${Tag} c=${JP.GRADE[worst(o)].c}>面试：${JP.GRADE[worst(o)].t}<//>` : null}</div><p class="ink2 mt8">${gapText(o, sk.total)}</p>
            <div class="row mt12">${c ? html`<${Btn} s="s" on=${() => UI.addEvidence(c.id)}>给现有的经历补材料<//>` : null}<${Btn} s="s" on=${() => JP.RUN.mockStart(mockApp())}>练一次<//>${s.tasks.some(k => k.key === o.key && !k.done) ? html`<${Tag} c="plain">已在计划里<//>` : html`<${Btn} s="s" on=${() => { A.taskAdd({ t: '把「' + JP.SK[o.key] + '」练到能讲清一件具体的事', why: gapText(o, sk.total), kind: 'practice', key: o.key }); JP.toast('已加入提升计划'); }}>加入计划<//>`}</div></div>`; })}` : null}
        <${Hd} t="能力评估" sub=${'对照 ' + sk.total + ' 个意向职位的任职要求'} />
        <div class="card tblw"><table class="tbl"><thead><tr><th>能力</th><th>项目经历里的材料</th><th>模拟面试的表现</th><th>意向职位里要求它的</th></tr></thead><tbody>${list.map(o => html`<tr><td class="b">${JP.SK[o.key]}</td>
          <td><${Ev} s=${L.skillState(o)} t=${o.ok ? o.ok + ' 条有材料证明' : o.self ? o.self + ' 条仅本人描述' : '暂无相关经历'} />${o.ok && o.self ? html`<small>另有 ${o.self} 条仅本人描述</small>` : null}</td>
          <td>${o.turns.length ? html`<span class="beads">${o.turns.slice().sort((a, b) => (a.at < b.at ? -1 : 1)).slice(-6).map(x => html`<i class="tip" data-tip=${JP.fmt.md(x.at) + ' ' + JP.GRADE[x.g].t} style=${'background:var(--' + (x.g === 'good' ? 'mint' : x.g === 'weak' ? 'lemon' : 'coral') + ')'}></i>`)}</span><small>最近：${JP.GRADE[worst(o)].t}</small>` : html`<span class="mut sm">没练过</span>`}</td>
          <td>${o.need ? html`<div class="row"><div class="track" style="flex:1;height:10px;border-radius:5px;background:var(--panel);overflow:hidden"><div style=${'height:100%;border-radius:5px;background:var(--ink);width:' + Math.round(o.need / sk.total * 100) + '%'}></div></div><span class="mono sm">${o.need} / ${sk.total}</span></div>` : html`<span class="mut sm">没有职位要求</span>`}</td></tr>`)}</tbody></table></div>
        <p class="sm mut mt12">圆点是每次模拟面试里这项能力的表现，从早到晚排：绿色是讲清楚了，黄色是不够具体，红色是没答到点上。</p>
      </div><aside>
        <${Hd} t="提升计划" sub=${open.length + ' 件没做完'} />
        <div class="card pad-s">${open.length ? open.map(k => html`<div class="todo-li"><${Chk} on=${false} set=${() => { A.taskDone(k.id, true); JP.toast('做完了一件'); }} /><div class="grow"><p>${k.t}</p><small>${k.why}</small><small>${'来自' + (/^\d/.test(fromT(k)) ? ' ' : '') + fromT(k)}${k.due ? ' · ' + JP.fmt.day(k.due) + '前' : ''}</small>
            <p class="row g6 mt8">${k.kind === 'evidence' && k.claim && L.claim(k.claim) ? html`<${Btn} s="xs" k="p" on=${() => UI.addEvidence(k.claim)}>去补材料<//>` : k.kind === 'practice' ? html`<${Btn} s="xs" on=${() => practice(k)}>练一次<//>` : null}<${Lnk} on=${() => A.taskDel(k.id)}>不做了<//></p></div></div>`) : html`<p class="sm mut">计划里的事都做完了。</p>`}
          <div class="row mt12"><${Input} v=${t} set=${setT} s=${true} ph="自己加一件" onEnter=${v => { if (v.trim()) { A.taskAdd({ t: v.trim(), why: '', kind: 'self' }); setT(''); } }} /><${Btn} s="s" dis=${!t.trim()} on=${() => { A.taskAdd({ t: t.trim(), why: '', kind: 'self' }); setT(''); }}>添加<//></div>
          ${done.length ? html`<p class="mt12"><${Lnk} on=${() => setShowDone(!showDone)}>${showDone ? '收起' : '做完的 ' + done.length + ' 件'}<//></p>${showDone ? done.map(k => html`<div class="todo-li done"><${Chk} on=${true} set=${() => A.taskDone(k.id, false)} /><div class="grow"><p>${k.t}</p></div></div>`) : null}` : null}</div>
        <${Hd} t="成长记录" /><div class="card pad-s">${hist.length ? html`<ul class="tl">${hist.slice(0, 8).map(x => html`<li class="d"><time>${JP.fmt.md(x.at)}</time>${x.go ? html`<a class="srcl" onClick=${() => JP.go(x.go)}>${x.t}</a>` : x.t}</li>`)}</ul>` : html`<p class="sm mut">还没有记录。</p>`}</div>
      </aside></div>
    <//>`;
  };

  /* ── 消息 ───────────────────────────────────────────── */
  /* icons: chats-circle flag eye seal-check bell envelope-simple calendar-dots git-branch */
  const KIND = { iv: ['面试', 'chats-circle'], res: ['结果', 'flag'], acc: ['查看申请', 'eye'], offer: ['Offer', 'seal-check'], sys: ['提醒', 'bell'] };
  const Msgs = ({ q }) => { const s = JP.S, k = q.k || '', list = s.msgs.filter(m => !k || m.kind === k), unread = s.msgs.filter(m => !m.read).length;
    const open = m => { A.msgRead(m.id); JP.go(m.go || (m.appId ? '/s/apps/' + m.appId : '/s/home')); };
    return html`<${Page} narrow=${true}>
      <${PageHead} title="消息" sub="企业发来的通知，和从邮箱里识别出的招聘邮件。">${unread ? html`<${Btn} on=${() => A.msgRead()}>全部标为已读<//>` : null}<//>
      <div class="row wrap g6">${[['', '全部']].concat(Object.keys(KIND).filter(x => s.msgs.some(m => m.kind === x)).map(x => [x, KIND[x][0]])).map(x => html`<button type="button" class=${cls('fchip', k === x[0] && 'on')} onClick=${() => JP.go('/s/msg' + (x[0] ? '?k=' + x[0] : ''), true)}>${x[1]}</button>`)}</div>
      <div class="card mt16">${list.length ? list.map((m, i) => html`<a class="msgrow" style=${i ? '' : 'border-top:0'} onClick=${() => open(m)}><span class=${cls('pulse-dot', m.read && 'off')}></span><${Ic} n=${(KIND[m.kind] || KIND.sys)[1]} /><div class="grow"><p><b>${m.from}</b>　${m.t}</p><p class="sm ink2">${m.body}</p></div><div style="text-align:right"><p class="sm mut nw">${JP.fmt.ago(m.at)}</p><span class="seen"><${Ic} n=${m.src === 'mail' ? 'envelope-simple' : m.src === 'hand' ? 'pencil-simple' : 'arrows-clockwise'} c="s" />${JP.SRC[m.src] || '企业同步'}</span></div></a>`) : html`<${Empty} ic="bell" t="没有消息" />`}</div>
    <//>`; };

  /* ── 设置 ───────────────────────────────────────────── */
  const CONN = { mail: ['envelope-simple', '识别面试邀请和结果通知。只读取招聘相关的邮件，识别到的内容会标明来自邮箱。'], cal: ['calendar-dots', '把面试写进日历，并且发现面试和你自己的安排有没有冲突。'], repo: ['git-branch', '读取设计文档、提交记录和测试结果，作为项目经历的材料。'] };
  const AUTO = [['refresh', '刷新投递进度', '定时查看企业同步过来的状态和邮箱里的通知'], ['mail', '识别邮件里的面试邀请和结果', '识别到之后放进待办，由你确认'], ['search', '搜索新职位', '每天按你的求职意向搜一轮，核对硬性条件后排进推荐']];
  const ASK = ['投递和撤回投递', '发邮件、回复企业', '确认面试时间、申请改期', '同意或拒绝企业查看你的项目材料', '接受或放弃 Offer', '把新整理出的内容写进项目经历', '给简历定稿'];
  const Settings = () => { const s = JP.S, p = s.profile;
    return html`<${Page} narrow=${true}>
      <${PageHead} title="设置" />
      <div class="card pad"><h3 class="b" style="font-size:15px">账号</h3><div class="row mt12"><${UI.Ava} ch=${p.name[0]} s="l" /><div class="grow"><b style="font-size:16px">${p.name}</b><p class="sm mut">${p.edu[0].school} · ${p.edu[0].major} · ${p.grad} 届${p.deg}</p><p class="sm mut">${p.mail}　${p.phone}</p></div><${Btn} s="s" on=${() => JP.go('/s/resume?tab=me')}>改个人信息<//></div></div>
      <div class="card pad"><h3 class="b" style="font-size:15px">外部连接</h3>${Object.keys(s.conns).map(k => { const c = s.conns[k]; return html`<div class="todo-li"><${Ic} n=${CONN[k][0]} c="l" /><div class="grow"><p class="b">${c.name}<span class="sm mut" style="font-weight:400;margin-left:8px">${c.on ? '已连接 ' + c.acc : '未连接'}</span></p><small>${CONN[k][1]}</small></div><${Sw} on=${c.on} set=${v => JP.set(st => { st.conns[k].on = v; })} label=${c.name} /></div>`; })}</div>
      <div class="card pad"><div class="row"><div class="grow"><h3 class="b" style="font-size:15px">助手可以自己做的事</h3><p class="sm mut">这些事不会对外发出任何东西，做完会记在首页的「助手今天做了什么」里。</p></div><${Btn} s="s" k=${s.auto.paused ? 'p' : ''} ic=${s.auto.paused ? 'play' : 'pause'} on=${() => JP.set(st => { st.auto.paused = !st.auto.paused; })}>${s.auto.paused ? '恢复自动处理' : '全部暂停'}<//></div>
        ${AUTO.map(x => html`<div class="todo-li"><div class="grow"><p class="b">${x[1]}</p><small>${x[2]}</small></div><${Sw} on=${s.auto[x[0]] && !s.auto.paused} set=${v => JP.set(st => { st.auto[x[0]] = v; if (v) st.auto.paused = false; })} label=${x[1]} /></div>`)}
        <hr class="hr" /><p class="b">这些事一定会先问你</p><div class="chips mt8">${ASK.map(x => html`<${Tag} c="plain">${x}<//>`)}</div></div>
      <div class="card pad"><h3 class="b" style="font-size:15px">助手记住的偏好</h3><p class="sm mut mt4">会影响职位怎么排。每条都写了是从哪来的，不对就删掉。</p>${s.prefs.map(x => html`<div class="todo-li"><div class="grow"><p>${x.t}${x.st === 'ask' ? html`<${Tag} c="lemon">等你确认<//>` : null}</p><small>来自：${x.from}</small></div>${x.st === 'ask' ? html`<${Btn} s="xs" k="p" on=${() => A.prefSet(x.id, 'on')}>记住<//>` : null}<${Lnk} on=${() => A.prefSet(x.id, 'del')}>删除<//></div>`)}</div>
    <//>`; };

  JP.page('s/grow', Grow, { ctx: () => ({ key: 'grow', label: '', sug: ['我的短板是什么', '这周有什么安排'] }) });
  JP.page('s/msg', Msgs, { ctx: () => ({ key: 'home', label: '', sug: ['哪些需要我处理'] }) });
  JP.page('s/set', Settings, { ctx: () => ({ key: 'home', label: '', sug: ['暂停自动处理'] }) });
  JP.skill({ id: 'g.gap', side: 's', when: c => c.key === 'grow', m: /短板|弱|提升|补什么/, run: () => ({ steps: ['汇总项目经历里的材料', '汇总历次模拟面试的表现', '对照意向职位的任职要求'], done: () => { const sk = L.skills(), list = sk.list.filter(o => o.need >= 2 && !o.ok).sort((a, b) => b.need - a.need).slice(0, 3);
    return { text: list.length ? '对照 ' + sk.total + ' 个意向职位，最该补的是这几项：' : '意向职位要求得多的几项能力，你都有材料证明。', card: list.length ? { items: list.map(o => ({ k: JP.SK[o.key], t: gapText(o, sk.total) })) } : null }; } }) });
})();
