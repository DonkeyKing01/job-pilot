/* JobPilot 原型 · 求职者端 · 岗位工作区：面试准备、复盘。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useEffect } = JP, L = JP.L, A = JP.A, IV = JP.IV, WS = JP.WS, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Stamp, Note, Hd, Area, Sel, Empty, Chk } = JP.UI;

  /* 自我介绍：从这版简历里取内容，写出来的每一句都是简历上有的 */
  WS.genIntro = a => {
    const p = JP.S.profile, r = L.resume(a.resume), job = L.job(a.jobId), xs = r.items.map(it => ({ e: L.exp(it.exp), t: it.bullets.map(b => L.bullet(r, b).text.replace(/。$/, '')) }));
    const intern = xs.find(x => x.e.kind === 'intern'), proj = xs.find(x => x.e.kind !== 'intern');
    return '面试官好，我是' + p.name + '，' + p.edu[0].school + p.edu[0].major + '专业' + p.deg + '在读，' + p.grad + ' 年毕业，主要做' + p.want.dir + '。\n'
      + (intern ? '实习期间我在' + intern.e.name + '做' + intern.e.role.split(' · ')[0] + '，' + intern.t.slice(0, 2).join('；') + '。\n' : '')
      + (proj ? '项目方面，我做过「' + proj.e.name + '」，' + proj.t.slice(0, 2).join('；') + '。\n' : '')
      + '这个职位的工作内容里有「' + (job.duties[1] || job.duties[0] || job.title) + '」，和我做过的事情比较接近，希望有机会加入。';
  };
  const mockLine = m => { const s = IV.sum(m); return (s.good + s.weak + s.miss + s.unanswered) + ' 道岗位题，' + s.good + ' 道讲清楚了' + (s.weak + s.miss ? '，' + (s.weak + s.miss) + ' 道没讲清' : '') + (s.unanswered ? '，' + s.unanswered + ' 道未作答' : ''); };
  WS.mockLine = mockLine;
  const Slots = ({ a }) => { const inv = a.invite, evs = L.events();
    return html`<div class="row wrap mt12">${inv.slots.map(sl => { const hit = evs.find(e => e.kind !== 'dl' && e.at.slice(0, 10) === sl.slice(0, 10) && Math.abs(JP.D(e.at) - JP.D(sl)) < 5400000); return html`<${Btn} on=${() => { A.slotPick(a.id, sl); JP.toast(inv.round + '定在 ' + JP.fmt.dt(sl)); }}>${JP.fmt.mdw(sl)} ${JP.fmt.hm(sl)}${hit ? html`<${Tag} c="coral">和${hit.co || hit.t}挨着<//>` : null}<//>`; })}</div>`; };

  WS.Prep = ({ a }) => {
    const job = L.job(a.jobId), co = L.co(a.co), focus = IV.focus(a), notes = JP.NOTES.filter(n => n.co === a.co), mocks = L.mocksOf(a.id).sort((x, y) => (x.at < y.at ? 1 : -1));
    const inv = a.invite && a.invite.st === 'open' ? a.invite : null, next = a.ev && !a.ev.done && JP.D(a.ev.at) > JP.now() ? a.ev : null, live = JP.S.mocks.find(m => m.appId === a.id && !m.done && m.kind === 'mock');
    const [n, setN] = useState('5'), [intro, setIntro] = useState(a.ws.intro || ''), stp = L.wsSteps(a).find(x => x.k === 'prep');
    useEffect(() => { setIntro(a.ws.intro || ''); }, [a.ws.intro]);
    const saveIntro = t => JP.set(() => { L.app(a.id).ws.intro = t; });
    return html`<div class="ws-b"><div class="ws-scroll"><div class="ws-in">
      ${inv && inv.kind === 'ai' ? html`<div class="card pad" style="background:var(--lemon-2)"><div class="row"><${Ic} n="microphone-stage" c="l" /><div class="grow"><b style="font-size:16px">${co.name}的 AI 面试 · 正式</b><p class="ink2">共 ${inv.n} 道题，约 ${inv.min || 30} 分钟，${JP.fmt.mdw(inv.dl)} ${JP.fmt.hm(inv.dl)} 前完成。作答记录和报告对这个职位的招聘团队可见。</p></div><${Stamp} out=${true} /><${Btn} k="p" on=${() => JP.go('/s/iv/formal/' + a.id)}>开始面试<//></div></div>`
        : inv ? html`<div class="card pad" style="background:var(--lemon-2)"><b style="font-size:16px">${inv.round}：选一个时间</b><p class="ink2">${inv.where || '线上'}，约 45 分钟。${a.src === 'mail' ? '选好后助手会回复邮件确认。' : '选好后对方会同步收到。'}</p><${Slots} a=${a} /></div>`
        : next ? html`<div class="card pad" style="background:var(--sky-2)"><div class="row"><${Ic} n="calendar-dots" c="l" /><div class="grow"><b style="font-size:16px">${next.t} · ${JP.fmt.mdw(next.at)} ${JP.fmt.hm(next.at)}</b><p class="ink2">${next.where}，约 ${next.dur || 45} 分钟。${next.moving ? '已申请改期，等对方回复。' : ''}</p></div><${Btn} k="p" on=${() => JP.RUN.mockStart(a.id)}>模拟练习<//></div></div>`
        : a.at < 0 ? html`<div class="banner plain"><${Ic} n="info" />还没投递。可以先练着，题目会按这版简历和任职要求出。</div>` : a.st === 'end' ? null : html`<div class="banner plain"><${Ic} n="hourglass" />${stp.out}。${a.st === 'offer' || a.st === 'check' ? '' : '有新的安排会出现在首页的待办里。'}</div>`}
      <div class="cols mt16"><div>
        <${Hd} t="最可能被追问的" sub=${focus.length ? '按这版简历和任职要求对出来的' : ''} />
        <div class="card">${focus.length ? html`<div class="card-b" style="padding-top:6px">${focus.map(f => html`<div class="mrow"><div class="grow"><p class="b">${JP.SK[f.key]}<span class="sm mut" style="font-weight:400;margin-left:8px">${f.req.text}</span></p><p class="ink2">${f.t}</p>
            ${f.hit ? html`<p class="sm mut mt4">简历上写的是：${f.hit.text} ${f.hit.c && L.claim(f.hit.c) && f.st === 'self' ? html`<a class="srcl" onClick=${() => JP.UI.addEvidence(f.hit.c)}><${Ic} n="upload-simple" />补充材料</a>` : null}</p>` : null}</div><${Ev} s=${f.st} /></div>`)}</div>` : html`<${Empty} ic="check" t="简历上的经历都有材料" sub="重点是把做的过程讲清楚。" />`}</div>
        ${notes.length ? html`<${Hd} t="面经" sub=${notes.length + ' 条，来自求职社区，不是官方信息'} /><div class="card pad">${notes.map((x, i) => html`${i ? html`<hr class="hr" />` : null}<div class="row"><b>${x.round}</b><span class="sm mut">${x.src} · ${JP.fmt.ymd(x.at)}</span><span class="sp"></span><${Tag} c="dash">非官方<//></div><ul class="plain mt8">${x.pts.map(p => html`<li>${p}</li>`)}</ul>`)}</div>` : null}
      </div><aside>
        <${Hd} t="模拟面试"><${Stamp} out=${false} /><//>
        <div class="card pad"><p class="ink2">按这版简历和任职要求提问，会追问。练习记录只有你自己能看到，不会给企业。</p>
          <div class="row mt12">${live ? html`<${Btn} k="p" on=${() => JP.go('/s/iv/mock/' + live.id)}>继续练习<//>` : html`<div style="width:104px"><${Sel} v=${n} set=${setN} opts=${IV.sizes} /></div><${Btn} k="p" ic="play" on=${() => JP.RUN.mockStart(a.id, { n })}>开始练习<//>`}</div>
          ${mocks.length ? html`<hr class="hr" />${mocks.map(m => html`<a class="file" onClick=${() => JP.go('/s/iv/report/' + m.id)}><${Ic} n="clipboard-text" /><span class="grow">${JP.fmt.ago(m.at)}　${mockLine(m)}</span><${Ic} n="caret-right" c="s" /></a>`)}` : html`<p class="sm mut mt12">还没练过。</p>`}</div>
        <${Hd} t="自我介绍" sub="1 分钟左右" />
        <div class="card pad">${intro ? html`<${Area} v=${intro} set=${t => { setIntro(t); saveIntro(t); }} rows="9" /><p class="row sm mut mt8">约 ${intro.replace(/\s/g, '').length} 字，照着念大约 ${Math.max(1, Math.round(intro.replace(/\s/g, '').length / 240 * 10) / 10)} 分钟<span class="sp"></span><${Lnk} on=${() => saveIntro(WS.genIntro(a))}>重新生成<//></p>` : html`<p class="ink2">按这版简历写一段开场，每句话都是简历上有的。写完你可以改。</p><p class="mt12"><${Btn} ic="sparkle" on=${() => saveIntro(WS.genIntro(a))}>生成自我介绍<//></p>`}</div>
      </aside></div></div></div></div>`;
  };

  WS.Review = ({ a }) => {
    const co = L.co(a.co), fbs = a.ws.feedback || [], rvs = a.ws.reviews || [], mocks = L.mocksOf(a.id), formal = L.formalOf(a.id), rounds = a.flow.filter(x => /面/.test(x));
    const [round, setRound] = useState(/面/.test(a.flow[a.at] || '') ? a.flow[a.at] : rounds[0] || '一面'), [notes, setNotes] = useState(''), [draft, setDraft] = useState(null), [voice, setVoice] = useState('');
    useEffect(() => { if (fbs.some(f => !f.read)) A.feedbackRead(a.id); }, [fbs.length]);
    const toTask = t => { A.taskAdd({ t, why: '来自' + co.name + '的面试复盘。', kind: 'practice', from: a.id }); JP.toast('已加入提升计划'); };
    const has = t => JP.S.tasks.find(k => k.t === t);
    return html`<div class="ws-b"><div class="ws-scroll"><div class="ws-in"><div class="cols"><div>
      ${fbs.length ? html`<${Hd} t="企业的反馈" sub=${'来自' + co.name} />${fbs.map(f => html`<div class="card pad"><div class="row"><b style="font-size:15.5px">${f.round}</b><${Tag} c=${f.pass ? 'mint' : 'plain'}>${f.pass ? '通过' : '未通过'}<//><span class="sp"></span><span class="sm mut">${JP.fmt.ago(f.at)}</span></div>
          ${f.good.length || f.more.length || f.need.length ? html`<div class="g2 mt12 stack0">${f.good.length || f.more.length ? html`<${Note} c="mint" title="这一轮的反馈">${f.good.map(x => html`<p>${x}</p>`)}${f.more.map(x => html`<p>${x}</p>`)}<//>` : null}
            ${f.need.length ? html`<${Note} title="可以补的材料">${f.need.map(x => html`<p>${x}</p>`)}<//>` : null}</div>` : null}<div class="mt12 stack0"><${Note} c="sky" title="接下来">${f.next}<//></div></div>`)}` : null}
      <${Hd} t="我的复盘" sub="面完尽快记，越具体越有用" />
      ${rvs.map(rv => html`<div class="card pad"><div class="row"><b style="font-size:15.5px">${rv.round}</b><span class="sm mut">${JP.fmt.md(rv.at)}</span></div>${rv.notes ? html`<p class="quote mt12">${rv.notes}</p>` : null}
        <div class="g2 mt12 stack0"><${Note} c="mint" title="答得好的">${rv.good.length ? rv.good.map(x => html`<p>${x}</p>`) : html`<p class="mut">没有记</p>`}<//><${Note} c="coral" title="没答好的">${rv.bad.length ? rv.bad.map(x => html`<p>${x}</p>`) : html`<p class="mut">没有记</p>`}<//></div><div class="mt12 stack0">
          <${Note} title="下次怎么改">${rv.next.length ? rv.next.map(x => html`<p class="row top g6"><span class="grow">${x}</span>${has(x) ? html`<${Tag} c="plain">${has(x).done ? '已做完' : '已在计划里'}<//>` : html`<${Btn} s="xs" on=${() => toTask(x)}>加入计划<//>`}</p>`) : html`<p class="mut">没有记</p>`}<//></div></div>`)}
      <div class="card pad"><div class="row"><b style="font-size:15px">记一场面试</b><span class="sp"></span><div style="width:120px"><${Sel} v=${round} set=${setRound} opts=${rounds.map(x => [x, x])} /></div></div>
        <div class="mt12"><${Area} v=${notes} set=${t => { setNotes(t); setDraft(null); }} rows="4" ph="想到什么写什么：问了哪些题，哪道答得顺，哪道卡住了。比如：问了缓存和数据库不一致怎么办，答得还行。问对账那段的数字怎么测的，没讲清。" /></div>
        ${draft ? html`<div class="g2 mt12 stack0"><${Note} c="mint" title="答得好的">${draft.good.length ? draft.good.map(x => html`<p>${x}</p>`) : html`<p class="mut">没提到</p>`}<//><${Note} c="coral" title="没答好的">${draft.bad.length ? draft.bad.map(x => html`<p>${x}</p>`) : html`<p class="mut">没提到</p>`}<//></div><div class="mt12 stack0"><${Note} title="下次怎么改">${draft.next.length ? draft.next.map(x => html`<p>${x}</p>`) : html`<p class="mut">没有</p>`}<//></div>` : null}
        <div class="row mt12">${draft ? html`<${Btn} k="p" on=${() => { A.reviewSave(a.id, Object.assign({ round, at: JP.stamp(), notes }, draft)); setNotes(''); setDraft(null); JP.toast('复盘已保存'); }}>保存复盘<//><${Lnk} on=${() => setDraft(null)}>重新整理<//>` : html`<${Btn} ic="sparkle" dis=${notes.trim().length < 6} on=${() => setDraft(A.sortNotes(notes))}>整理复盘<//><span class="sm mut">按你写的内容分成三部分，不会添加你没写的东西。</span>`}</div></div>
    </div><aside>
      ${formal ? html`<${Hd} t="AI 面试作答记录" /><div class="card pad-s"><a class="file" onClick=${() => JP.go('/s/iv/report/' + formal.id)}><${Ic} n="microphone-stage" /><span class="grow">${JP.fmt.ago(formal.at)}　${formal.qs.length} 道题，已提交给${co.name}</span><${Ic} n="caret-right" c="s" /></a></div>` : null}
      <${Hd} t="模拟面试的报告" sub=${mocks.length ? mocks.length + ' 份' : ''} />
      <div class="card pad-s">${mocks.length ? mocks.map(m => html`<a class="file" onClick=${() => JP.go('/s/iv/report/' + m.id)}><${Ic} n="clipboard-text" /><span class="grow">${JP.fmt.ago(m.at)}　${WS.mockLine(m)}</span><${Ic} n="caret-right" c="s" /></a>`) : html`<p class="sm mut">这个岗位还没练过。</p>`}</div>
      ${L.job(a.jobId).site === 'in' && a.at >= 2 ? html`<${Hd} t="给企业的面试体验反馈" /><div class="card pad">${a.ws.voice ? html`<p class="quote">${a.ws.voice.t}</p><p class="sm mut mt8">${JP.fmt.agoX(a.ws.voice.at)}已提交。对方只能看到内容，看不到是谁写的。</p>` : html`<p class="ink2 sm">流程顺不顺、等得久不久、题目合不合理，都可以说。对方看不到是谁写的，会用在他们的招聘复盘里。</p><div class="mt8"><${Area} v=${voice} set=${setVoice} rows="3" ph="比如：AI 面试追问得很细，但做完不知道自己答得怎么样。" /></div><p class="mt8"><${Btn} s="s" dis=${voice.trim().length < 4} on=${() => { A.voice(a.id, voice.trim()); JP.toast('已提交'); }}>提交反馈<//></p>`}</div>` : null}
      <${Hd} t="时间线" /><div class="card pad-s"><ul class="tl">${a.tl.slice().reverse().slice(0, 8).map(x => html`<li class="d"><time>${JP.fmt.ago(x.at)} · ${JP.SRC[x.src] || ''}</time>${x.t}</li>`)}</ul></div>
    </aside></div></div></div></div>`;
  };

  JP.skill({ id: 'p.intro', side: 's', when: c => !!c.appId, m: /自我介绍/, run: ctx => ({ steps: ['读取这版简历', '挑出实习和最相关的项目', '写成一段话'], done: () => { const a = L.app(ctx.appId), t = WS.genIntro(a); JP.set(() => { L.app(ctx.appId).ws.intro = t; }); return { text: '写好了，放在面试准备里。每句话都是简历上有的，约 ' + t.replace(/\s/g, '').length + ' 字。你可以直接在那里改。', go: ctx.step === 'prep' ? '' : '/s/apps/' + a.id + '/prep' }; } }) });
  JP.skill({ id: 'p.qs', side: 's', when: c => !!c.appId, m: /出.*题|练练|会问什么|题目/, run: ctx => ({ steps: ['读取任职要求和这版简历', '先挑没有材料证明的几条出题'], done: () => { const a = L.app(ctx.appId), qs = IV.build(a, 4); return { text: '按这版简历，最可能被问到的是这几道：', card: { items: qs.map(q => ({ k: JP.SK[q.key], t: q.q })) }, acts: [{ t: '模拟练习', run: 'mockStart', arg: a.id, pri: true }] }; } }) });
})();
