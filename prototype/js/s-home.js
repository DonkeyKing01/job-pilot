/* JobPilot 原型 · 求职者端 · 首页：待办、投递进度、本周日程、助手动态。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Stamp, Beads, Hd, Note, Page, Modal, Area, Chk } = JP.UI;

  /* 邮件草稿：确认前可以改 */
  const MailModal = ({ title, to, text, ok, on }) => {
    const [t, setT] = useState(text);
    return html`<${Modal} title=${title} foot=${html`<${Btn} k="p" ic="paper-plane-tilt" on=${() => { JP.close(); on(t); }}>${ok || '确认发送'}<//><${Btn} k="f" on=${JP.close}>取消<//><span class="sp"></span><${Stamp} out=${true} />`}>
      <p class="sm mut">收件人：${to}</p><div class="mt8"><${Area} v=${t} set=${setT} rows="7" /></div><p class="sm mut mt8">助手起草，发出前你可以改。</p><//>`;
  };
  JP.UI.MailModal = MailModal;
  /* 改期邮件只说这个时间来不了，不提另一场面试 */
  const clashMail = c => { const b = c.b, a = L.app(b.appId), far = /线下/.test(b.where || ''); return JP.sp((a.contact || 'HR') + '您好：\n感谢安排' + JP.fmt.wd(b.at) + ' ' + JP.fmt.hm(b.at) + ' 的' + b.short + '。这个时间我前面还有别的安排，' + (far ? '赶不到' + b.where.split('，')[0] : '中间来不及') + '。请问能不能调整到下周一上午？给您添麻烦了。\n刘一航'); };

  /* 每种待办一张卡：是什么事、助手做了什么、依据是什么、确认之后会怎样 */
  const BODY = {
    clash: ({ t }) => { const c = t.c, a = L.app(c.b.appId), mail = clashMail(c);
      return html`<div class="q-2"><div class="clash"><span class="slot"><time>${JP.fmt.hm(c.a.at)}</time>${c.a.t}<small>${c.a.where}，约 ${c.a.dur} 分钟</small></span><em>中间只有 ${c.gap} 分钟${/线下/.test(c.b.where || '') ? '，赶不到' + c.b.where.split('，')[0] : ''}</em><span class="slot"><time>${JP.fmt.hm(c.b.at)}</time>${c.b.t}<small>${c.b.where}</small></span></div>
        <${Note} title="确认之后">给${c.b.co}的${a.contact || 'HR'}发这封改期邮件：<p class="mail">${mail}</p><//></div>
        <footer class="q-f"><${Btn} k="p" on=${() => { A.clashSend(a.id, mail); JP.toast('改期邮件已发出'); }}>确认发送<//><${Btn} on=${() => JP.modal(MailModal, { title: '改期邮件', to: c.b.co + ' · ' + (a.contact || 'HR'), text: mail, on: x => { A.clashSend(a.id, x); JP.toast('改期邮件已发出'); } })}>改邮件<//><span class="sp"></span><${Lnk} on=${() => A.snooze(t.key, true)}>不改期<//></footer>`; },
    prep: ({ t }) => { const a = t.a, r = t.r, job = L.job(a.jobId), v = L.jobView(job), gap = v.rows.find(x => x.st !== 'ok');
      const stepT = !r ? '' : r.pending.length ? '定制简历第 ' + r.n + ' 版有 ' + r.pending.length + ' 处修改，等你确认。' : r.locked ? '定制简历第 ' + r.n + ' 版已定稿，可以投了。' : '定制简历第 ' + r.n + ' 版还没定稿。';
      return html`<p class="q-s">${stepT}</p><div class="q-2"><ul class="why">
          <li class=${v.pass ? '' : 'gap'}><i><${Ic} n=${v.pass ? 'check' : 'exclamation-mark'} /></i>硬性条件 ${v.hard.length} 项${v.pass ? '全部符合' : '有不符合的'}</li>
          <li><i><${Ic} n="check" /></i>任职要求 ${v.sum.n} 条里 ${v.sum.ok} 条有材料证明</li>
          ${gap ? html`<li class="gap"><i><${Ic} n="exclamation-mark" /></i>「${JP.SK[gap.req.key]}」${gap.st === 'self' ? '只有本人描述' : gap.st === 'check' ? '要靠面试核实' : '没有相关经历'}，已经记进面试准备</li>` : null}</ul>
        <${Note} title=${r && r.locked ? '确认投递之后' : '接下来'}>${r && r.locked ? html`${L.co(a.co).name}这个职位的招聘团队能看到简历第 ${r.n} 版，和你选择附上的项目材料。投出后可以撤回。` : html`确认修改后定稿，再确认投递。定稿的版本不能再改，要改就另出一版。`}<//></div>
        <footer class="q-f"><${Btn} k="p" on=${() => JP.go('/s/apps/' + a.id + (r && r.locked ? '/submit' : '/resume'))}>${r && r.locked ? '去投递' : r && r.pending.length ? '去确认修改' : '去定稿'}<//><${Btn} on=${() => JP.go('/s/apps/' + a.id)}>打开岗位工作区<//><span class="sp"></span><${Lnk} on=${() => A.snooze(t.key, true)}>稍后<//></footer>`; },
    claims: ({ t }) => { const e = t.e, sure = t.cs.filter(c => !c.guess);
      return html`<p class="q-s">确认了才会写进项目经历，简历里才能用。</p><ol class="says">${t.cs.map(c => { const f = c.src ? L.file(e, c.src.f) : null; return html`<li><${Ev} s=${c.guess ? 'check' : c.ev} t=${c.guess ? '助手推断' : ''} /><div><p>${c.text}</p>
          ${c.guess ? html`<small>${c.note}</small><p class="row g6 mt8"><${Btn} s="s" on=${() => A.claimOk(c.id, true)}>是我推动的<//><${Btn} s="s" on=${() => A.claimOk(c.id, false)}>不是，删掉<//></p>` : f ? html`<figure class="slip"><figcaption><span class="mono">${f.name}</span>${c.src.loc}</figcaption><p>${c.src.q}</p></figure>` : null}</div>
          <${Lnk} on=${() => JP.showSrc(c.id)}>看材料<//></li>`; })}</ol>
        <footer class="q-f">${sure.length ? html`<${Btn} k="p" on=${() => { A.claimsOkAll(e.id); JP.toast('已写进项目经历'); }}>确认${sure.length < t.cs.length ? '前 ' + sure.length + ' 条' : '这 ' + sure.length + ' 条'}<//>` : null}<${Btn} on=${() => JP.go('/s/resume/exp/' + e.id)}>逐条修改<//><span class="sp"></span><${Lnk} on=${() => A.snooze(t.key, true)}>稍后<//></footer>`; },
    access: ({ t }) => { const q = t.q, e = q.exp && L.exp(q.exp);
      return html`<p class="q-s">${q.who}想看${e ? '「' + e.name + '」的经历详情和来源材料' : '你公开的项目经历和来源材料'}，${q.why}。同意后 ${q.days} 天内有效，到期自动失效，中途也可以收回。</p>
        <footer class="q-f"><${Btn} k="p" on=${() => { A.accessReply(q.id, true); JP.toast('已同意，' + q.days + ' 天内有效'); }}>同意 ${q.days} 天<//><${Btn} on=${() => JP.go('/s/resume?tab=open')}>看公开设置<//><span class="sp"></span><${Lnk} on=${() => A.accessReply(q.id, false)}>拒绝<//></footer>`; },
    tinvite: ({ t }) => html`<p class="q-s">对方看到了你公开的简历，觉得和这个职位比较合适。可以先看职位，再决定投不投。</p>
        <footer class="q-f"><${Btn} k="p" on=${() => JP.go('/s/jobs/' + t.q.jobId)}>看职位<//><span class="sp"></span><${Lnk} on=${() => A.tinviteReply(t.q.id, false)}>不考虑<//></footer>`,
    offer: ({ t }) => { const a = t.a, o = a.offer, other = JP.S.apps.filter(x => x.id !== a.id && L.offerOpen(x)), u = other.find(x => x.offer.unknown && x.offer.unknown.length);
      const to = JP.fmt.md(new Date(JP.D(o.reply).getTime() + 5 * 86400000));
      const delay = JP.sp(L.co(a.co).name + ' HR 您好：\n非常感谢贵司的 Offer。我还有一家公司的书面结果预计本周内出来，想把情况了解清楚再做决定。请问答复时间能否延到 ' + to + '？\n刘一航');
      return html`<p class="q-s">${L.co(a.co).name}：年薪约 ${o.year} 万，${o.form}。${u ? L.co(u.co).name + '的书面 Offer 还没到，有 ' + u.offer.unknown.length + ' 项没确认。' : ''}</p>
        ${u ? html`<${Note}>建议先向${L.co(a.co).name}申请延期，同时请${L.co(u.co).name}把书面 Offer 发过来。<//>` : null}
        <footer class="q-f"><${Btn} k="p" on=${() => JP.go('/s/apps/offers')}>看逐项对比<//><${Btn} on=${() => JP.modal(MailModal, { title: '申请延期答复', to: L.co(a.co).name + ' · HR', text: delay, on: x => { A.offerAsk(a.id, 'delay', x); JP.toast('延期邮件已发出'); } })}>起草延期邮件<//><span class="sp"></span><${Lnk} on=${() => A.snooze(t.key, true)}>稍后<//></footer>`; },
    pref: ({ t }) => html`<p class="q-s">${t.p.from}。记住以后，这类职位会排到后面，不会藏起来。</p>
        <footer class="q-f"><${Btn} k="p" on=${() => A.prefSet(t.p.id, 'on')}>记住<//><span class="sp"></span><${Lnk} on=${() => A.prefSet(t.p.id, 'del')}>不用<//></footer>`,
    verify: ({ t }) => { const a = t.a, m = a.mail;
      return html`<p class="q-s">发件地址是 <span class="mono">${m.from}</span>，之前的邮件都来自 <span class="mono">${m.usual}</span>，所以没有直接当成结果。</p>
        <div class="mail"><b>${m.sub}</b>${'\n'}${m.body}</div>
        <footer class="q-f"><${Btn} on=${() => A.verifyMail(a.id, true)}>是结果通知，记为未通过<//><${Btn} on=${() => A.verifyMail(a.id, false)}>不是，继续等<//><span class="sp"></span><${Lnk} on=${() => A.snooze(t.key, true)}>稍后<//></footer>`; },
    invite: ({ t }) => { const a = t.a, inv = a.invite, evs = L.events();
      if (inv.kind === 'ai') return html`<p class="q-s">${L.co(a.co).name}邀请你参加一轮 AI 面试，共 ${inv.n} 道题，约 ${inv.min || 30} 分钟，${JP.fmt.mdw(inv.dl)}前完成。这是正式面试，作答记录和报告对这个职位的招聘团队可见。</p>
        <footer class="q-f"><${Btn} k="p" on=${() => JP.go('/s/iv/formal/' + a.id)}>开始面试<//><${Btn} on=${() => JP.RUN.mockStart(a.id)}>先练一次<//><${Btn} on=${() => JP.go('/s/apps/' + a.id + '/prep')}>看面试准备<//></footer>`;
      return html`<p class="q-s">${inv.round}，${inv.where || '线上'}，约 45 分钟。选一个时间，${a.src === 'mail' ? '助手会回复邮件确认。' : '对方会同步收到。'}</p>
        <div class="row wrap">${inv.slots.map(sl => { const hit = evs.find(e => e.kind !== 'dl' && e.at.slice(0, 10) === sl.slice(0, 10) && Math.abs(JP.D(e.at) - JP.D(sl)) < 5400000); return html`<${Btn} on=${() => { A.slotPick(a.id, sl); JP.toast(inv.round + '定在 ' + JP.fmt.dt(sl)); }} title=${hit ? '和「' + hit.t + '」挨得很近' : ''}>${JP.fmt.mdw(sl)} ${JP.fmt.hm(sl)}${hit ? html`<${Tag} c="coral">有冲突<//>` : null}<//>`; })}</div>`; },
    supp: ({ t }) => { const a = t.a, sp = a.supp.filter(x => !x.sent && !x.skip);
      return html`<p class="q-s">你给 ${sp.length} 条经历补上了材料（${sp.map(x => x.name).join('、')}）。${L.co(a.co).name}看到的还是投递时的版本，同步后对方会看到这条经历有了材料。</p>
        <footer class="q-f"><${Btn} k="p" on=${() => { A.suppSend(a.id, true); JP.toast('已同步给' + L.co(a.co).name); }}>同步给${L.co(a.co).name}<//><span class="sp"></span><${Lnk} on=${() => A.suppSend(a.id, false)}>不用<//></footer>`; },
    feedback: ({ t }) => { const f = (t.a.ws.feedback || []).filter(x => !x.read)[0], got = [(f.good.length || f.more.length) && '这一轮的反馈', f.need.length && '可以补充的材料'].filter(Boolean);
      return html`<p class="q-s">${f.round}${f.pass ? '通过了' : '没有通过'}。对方附了${got.join('和')}。</p>
        <footer class="q-f"><${Btn} k="p" on=${() => JP.go('/s/apps/' + t.a.id + '/review')}>看反馈<//></footer>`; }
  };
  const TodoCard = ({ t, i }) => { const B = BODY[t.type]; return html`<article class="card q"><header class="q-h"><span class="num">${i + 1}</span><div class="q-t"><small>${t.small}</small><h3>${t.title}</h3></div>${t.dueT ? html`<span class=${cls('due', !t.hot && t.type !== 'clash' && 'plain')}>${t.hot || t.type === 'clash' ? html`<${Ic} n="clock-countdown" />` : null}${t.dueT}</span>` : null}<${Stamp} out=${!!t.out} /></header><${B} t=${t} /></article>`; };
  JP.UI.TodoCard = TodoCard;

  const Lane = ({ a }) => { const i = L.appInfo(a); return html`<a class=${cls('lane', i.cls)} onClick=${() => JP.go('/s/apps/' + a.id)}><b>${L.co(a.co).name}</b><strong>${i.label}</strong><${Beads} v=${i.beads} /><small>${i.note}</small></a>`; };
  const WeekGrid = () => { const days = L.week(0), today = JP.iso(JP.now()).slice(0, 10), clash = {}; L.clashes().forEach(c => { clash[c.a.id] = clash[c.b.id] = 1; });
    return html`<div class="wk">${days.map(d => { const k = JP.iso(d).slice(0, 10), evs = L.eventsOn(d); return html`<div class=${k === today ? 'today' : ''}><b>${JP.fmt.wd(d)}<i>${d.getDate()}</i></b>${evs.map(e => html`<a class=${cls('evt', e.kind === 'dl' && 'dl', e.kind === 'cal' && 'cal', clash[e.id] && 'hit')} onClick=${() => e.appId && JP.go('/s/apps/' + e.appId)} title=${e.t + (e.where ? ' · ' + e.where : '')}><time>${JP.fmt.hm(e.at)}${e.kind === 'dl' ? ' 截止' : ''}</time>${e.co ? JP.cj(e.co.slice(0, 2), e.short.replace('截止', '')) : e.t}${e.moving ? '（改期中）' : ''}</a>`)}</div>`; })}</div>`; };
  JP.UI.WeekGrid = WeekGrid;

  const Home = ({ ctx }) => {
    const s = JP.S, todos = L.todosOpen(), later = L.todos().filter(t => t.later), apps = L.appsSorted(), now = JP.now(), h = now.getHours();
    const [ask, setAsk] = useState(''), [showLater, setShowLater] = useState(false);
    const part = h < 5 ? '夜里' : h < 11 ? '早上' : h < 13 ? '中午' : h < 18 ? '下午' : '晚上', when = h < 18 && h >= 5 ? '今天' : '今晚';
    const send = v => { const x = (v || ask).trim(); if (!x) return; setAsk(''); JP.openAsst(); JP.ask(ctx, x); };
    const sets = L.appSets(), live = sets.live.length, prep = sets.prep.length;
    const next = L.events().filter(e => JP.D(e.at) > now && JP.dayDiff(e.at) > 6 - ((now.getDay() + 6) % 7) && JP.dayDiff(e.at) < 15);
    const logs = s.log.filter(x => JP.dayDiff(x.at) === 0).slice(0, 7), rec = L.jobsRec(), tasks = s.tasks.filter(k => !k.done).slice(0, 3);
    const first = todos[0];
    return html`<${Page}>
      <section class="hero"><div><p class="hello">${JP.fmt.wd(now)}${part}好，${s.profile.name.slice(1) === '一航' ? '小刘' : s.profile.name}</p>
        <h1 class="dsp">${todos.length ? html`${when}有<mark>${todos.length} 件事</mark>等你处理` : html`${when}没有要你处理的事`}</h1>
        <p class="sub">${first ? '最紧的一件：' + first.small.split(' · ')[0] + '，' + first.title + (first.dueT && first.type !== 'clash' ? '，' + first.dueT : '') + '。不着急的排在后面，一件一件来。' : '助手还在照常刷新进度、看邮件、搜新职位，有事会放到这里。'}</p></div>
        <div><form class="ask big" onSubmit=${e => { e.preventDefault(); send(); }}><${Ic} n="sparkle" /><input type="text" aria-label="交给助手" placeholder="交给助手，比如：准备屿山网络的面试" value=${ask} onInput=${e => setAsk(e.target.value)} /><kbd>Ctrl K</kbd><button type="submit" class="send" aria-label="发送" disabled=${!ask.trim()}><${Ic} n="arrow-up" c="m" /></button></form>
          <div class="sug mt8">${ctx.sug.map(x => html`<button type="button" onClick=${() => send(x)}>${x}</button>`)}</div></div></section>

      <${Hd} t="投递进度" sub=${live + ' 个流程中' + (prep ? '，' + prep + ' 个准备中' : '') + '。黄色的是轮到你了'}><${Lnk} go="/s/apps">看全部<//><//>
      <div class="lanes">${apps.map(a => html`<${Lane} key=${a.id} a=${a} />`)}</div>

      <div class="cols mt24">
        <section aria-label="待办"><${Hd} t="待办" sub=${todos.length ? todos.length + ' 件，按截止时间排' : ''}><span class="sm mut">盖「对外」章的，确认后会发出去或被对方看到</span><//>
          ${todos.length ? todos.map((t, i) => html`<${TodoCard} key=${t.key} t=${t} i=${i} />`) : html`<div class="card"><div class="empty"><i><${Ic} n="check" c="l" /></i><b>都处理完了</b><span>有新的事助手会放到这里。</span></div></div>`}
          ${later.length ? html`<p class="mt16"><${Lnk} on=${() => setShowLater(!showLater)}>${showLater ? '收起' : '稍后处理的 ' + later.length + ' 件'}<//></p>${showLater ? later.map(t => html`<div class="card pad-s row mt8"><div class="grow"><small class="mut sm">${t.small}</small><p class="b">${t.title}</p></div><${Btn} s="s" on=${() => A.snooze(t.key, false)}>放回待办<//></div>`) : null}` : null}
        </section>
        <aside>
          <${Hd} t="这一周" sub=${JP.fmt.md(L.week(0)[0]) + '到 ' + JP.fmt.md(L.week(0)[6])}><${Lnk} go="/s/iv">日程<//><//>
          <div class="card pad-s"><${WeekGrid} />${next.length ? html`<hr class="hr" /><p class="sm ink2">下周：${next.map(e => JP.fmt.wd(e.at) + ' ' + e.t).join('，')}</p>` : null}</div>
          <${Hd} t="助手今天做了什么" sub=${s.auto.paused ? '自动处理已暂停' : ''} />
          <div class="card pad-s">${logs.length ? html`<ol class="acts-log">${logs.map(x => html`<li class=${x.k || ''}><time>${JP.fmt.hm(x.at)}</time><p onClick=${() => x.go && JP.go(x.go)} style=${x.go ? 'cursor:pointer' : ''}>${x.k === 'you' ? html`<b>轮到你</b>` : x.k === 'halt' ? html`<b>未完成</b>` : null}${x.t}</p></li>`)}</ol>` : html`<p class="mut sm">今天还没有记录。</p>`}</div>
          <${Hd} t="职位" sub=${'今天新增 ' + L.jobsOpen().filter(v => v.isNew).length + ' 个'}><${Lnk} go="/s/jobs">去看看<//><//>
          <div class="card pad-s"><div class="funnel"><div><small>在招</small><b>${L.jobsOpen().length}</b></div><${Ic} n="arrow-right" /><div><small>满足硬性条件</small><b>${L.jobsPass().length}</b></div><${Ic} n="arrow-right" /><div class="last"><small>推荐</small><b>${rec.length}</b></div></div>
            ${rec[0] ? html`<p class="sm ink2 mt12">排在最前的是 <b style="color:var(--ink)">${L.jobName(rec[0].job)}</b>。${rec[0].hits.length ? '对上了：' + rec[0].hits.join('、') + '。' : ''}${L.sumText(rec[0].sum)}。${rec[0].unk.length ? '不清楚的：' + rec[0].unk.join('、') + '。' : ''}</p>` : null}</div>
          ${tasks.length ? html`<${Hd} t="提升计划" sub=${tasks.length + ' 件没做完'}><${Lnk} go="/s/grow">全部<//><//><div class="card pad-s">${tasks.map(k => html`<div class="todo-li"><${Chk} on=${false} set=${() => A.taskDone(k.id, true)} /><div class="grow"><p>${k.t}</p><small>${k.why}</small></div></div>`)}</div>` : null}
        </aside>
      </div>
    <//>`;
  };
  JP.page('s/home', Home, { ctx: () => ({ key: 'home', label: '', sug: ['这周有什么安排', '有没有新职位', '帮我准备屿山网络的面试', '手上的 Offer 怎么选'], hello: '想做什么，直接说' }) });
})();
