/* JobPilot 原型 · 助手：对话面板、技能匹配、分步执行。
   技能就是「一句话 → 做几步事 → 给出结果和下一步」。每个页面登记自己的技能，助手只在对应的页面用。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useEffect, useRef } = JP, L = JP.L, A = JP.A, cls = JP.cls;
  const { Ic, Btn } = JP.UI;
  const skills = [];
  JP.RUN = {};
  /* {id, side, when(ctx), m: 正则, run(ctx, text) → {steps, done() → {text, card, acts}}} */
  JP.skill = o => skills.push(o);
  const tkey = ctx => JP.me.id + '|' + ctx.key;
  const thread = ctx => JP.me.side==='s'
    ? JP.PageChat.messages(JP.PageChat.find(ctx),ctx) : JP.S.threads[tkey(ctx)] || [];
  JP.thread = thread;
  const find = (ctx, text) => skills.filter(k => k.side === JP.me.side && (!k.when || k.when(ctx))).sort((a, b) => (b.when ? 1 : 0) - (a.when ? 1 : 0)).find(k => k.m.test(text));
  JP.findSkill = find;
  /* 当前页面能用的说法，给建议按钮和兜底回复用 */
  const sugOf = ctx => (ctx.sug || []).filter(t => find(ctx, t));

  let timer = 0;
  JP.ask = (ctx, text) => {
    if (JP.view === 'agent' && !JP.route.path.startsWith('/s/apps') && JP.harnessAsk) { JP.harnessAsk(text, ctx); return; }
    if (JP.me.side==='s') return JP.PageChat.ask(ctx,text);
    if (JP.U.busy) return;
    const key = tkey(ctx), mid = JP.uid('ms'), k = find(ctx, text);
    let r;
    try { r = k ? k.run(ctx, text) : null; } catch (e) { console.error(e); r = null; }
    if (!r) { const sg = sugOf(ctx); r = { steps: [], done: () => ({ text: sg.length ? '这句话我在这个页面还处理不了。这里可以让我做这些：' : '这句话我还处理不了。可以到具体的页面再试，比如岗位工作区或者简历。', acts: sg.map(t => ({ t, run: 'send', arg: t })) }) }; }
    JP.set(s => { const th = (s.threads[key] = s.threads[key] || []); th.push({ id: JP.uid('ms'), who: 'me', text, at: JP.stamp() }); th.push({ id: mid, who: 'ai', steps: r.steps || [], n: 0, busy: true, at: JP.stamp() }); });
    JP.ui(u => { u.busy = 1; u.asst = u.asst || {}; u.asst[JP.route.pat || ''] = true; });
    const total = (r.steps || []).length;
    let n = 0;
    const end = () => {
      let res; try { res = r.done ? r.done() : {}; } catch (e) { console.error(e); res = { text: '这一步没做成，稍后再试一次。' }; }
      JP.set(s => { const m = JP.by(s.threads[key], mid); if (m) Object.assign(m, { text: res.text || '', card: res.card || null, acts: res.acts || null, busy: false, n: total }); });
      JP.ui(u => { u.busy = 0; });
      if (res.go) JP.go(res.go);
    };
    const step = () => { if (n >= total) return end(); n++; JP.set(s => { const m = JP.by(s.threads[key], mid); if (m) m.n = n - 1; }); timer = setTimeout(step, 520); };
    timer = setTimeout(step, total ? 380 : 620);
  };
  /* 助手主动说一句，不需要用户先开口 */
  JP.aiSay = (key, o) => JP.set(s => { const th = (s.threads[key] = s.threads[key] || []); th.push(Object.assign({ id: JP.uid('ms'), who: 'ai', at: JP.stamp(), steps: [], n: 0 }, o)); });
  JP.RUN.send = (arg, ctx) => JP.ask(ctx, arg);
  JP.RUN.noop = () => {};
  JP.RUN.go = arg => JP.go(arg);
  JP.fixThreads = () => { const s = JP.S; Object.keys(s.threads).forEach(k => s.threads[k].forEach(m => { if (m.busy) { m.busy = false; m.text = m.text || '刚才处理到一半中断了，可以再发一次。'; } })); };

  const Msg = ({ m, ctx, tk }) => {
    if (m.who === 'me') return html`<div class="msg me">${m.text}</div>`;
    const click = a => {
      if (m.turn) {
        const data=m.turn.id===m.id?m.turn.pageResult:m.turn.notes.find(x=>x.id===m.id);
        return JP.PageChat.act(m.session,m.turn,data,a);
      }
      if (a.once) JP.set(s => { const x = JP.by(s.threads[tk], m.id); if (x) { x.acts = null; x.picked = a.t; } }); if (a.go) JP.go(a.go); else if (JP.RUN[a.run]) JP.RUN[a.run](a.arg, ctx, m); };
    return html`<div class="msg ai">
      ${m.steps && m.steps.length ? html`<ul class="steps">${m.steps.map((s, i) => (m.busy && i > m.n ? null : html`<li class=${!m.busy || i < m.n ? 'done' : ''}><${Ic} n=${!m.busy || i < m.n ? 'check' : 'circle-notch'} c=${m.busy && i >= m.n ? 'spin' : ''} /><span>${s}</span></li>`))}</ul>` : null}
      ${m.busy && !m.text && !(m.steps && m.steps.length) ? html`<span class="typing"><i></i><i></i><i></i></span>` : null}
      ${m.text ? html`<div class="txt">${m.text}</div>` : null}
      ${m.card ? html`<div class="msg-card">${m.card.title && html`<h5>${m.card.title}</h5>`}<ul>${m.card.items.map((it, i) => html`<li><i>${it.k || i + 1}</i><span>${it.t}</span></li>`)}</ul></div>` : null}
      ${m.acts && m.acts.length ? html`<div class="acts">${m.acts.map(a => html`<${Btn} s="s" k=${a.pri ? 'p' : ''} on=${() => click(a)}>${a.t}<//>`)}</div>` : null}
      ${m.picked ? html`<p class="sm mut mt8">你选了：${m.picked}</p>` : null}
    </div>`;
  };

  JP.UI.PageMessage=Msg;
  const Asst = ({ ctx, onHide, children }) => {
    const seeker=JP.me.side==='s', bridge=JP.PageChat;
    const [,refresh]=useState(0);
    const session=seeker&&bridge.find(ctx),busy=seeker?!!session?.turns.at(-1)?.busy:!!JP.U.busy;
    JP.useLayoutEffect(()=>{
      if(!seeker)return;
      bridge.visible=ctx;
      const sub=JP.WorkLog.sub(()=>refresh(v=>v+1));
      return ()=>{sub();if(bridge.visible===ctx)bridge.visible=null;};
    },[seeker,ctx]);
    const clear=()=>{
      if(seeker&&session){JP.WorkLog.archive(session.id);JP.toast('对话已归档');}
      else JP.set(s => { s.threads[tkey(ctx)] = []; });
    };
    const tk = tkey(ctx), th = seeker?bridge.messages(session,ctx):thread(ctx), [t, setT] = useState(()=>seeker?bridge.draft(session,ctx):''), body = useRef(), box = useRef();
    JP.useLayoutEffect(()=>{if(seeker)setT(bridge.draft(session,ctx));},[seeker,session?.id,tk]);
    const last = th[th.length - 1], sig = th.length + ':' + (last?.text?.length||0) + ':' + (last ? (last.n || 0) + (last.busy ? 'b' : '') + (last.acts ? 'a' : '') : '');
    JP.useLayoutEffect(()=>{
      const el=body.current;
      if(!el)return;
      // 投递页下方还有完整简历，切回来时先对齐最后一条消息。
      const end=session&&children&&el.querySelectorAll(':scope > .msg');
      const tail=end?.[end.length-1];
      if(tail)el.scrollTop+=tail.getBoundingClientRect().bottom-el.getBoundingClientRect().bottom+12;
      else el.scrollTop=el.scrollHeight;
    },[sig,tk,session?.id]);
    useEffect(() => { JP.focusAsk = () => box.current && box.current.focus(); return () => { JP.focusAsk = null; }; }, []);
    const send = v => { const x = (v || t).trim(); if (!x || busy) return; setT(''); if(seeker)bridge.write(session,ctx,''); JP.ask(ctx, x); };
    const sug = sugOf(ctx), paused = JP.me.side === 's' && JP.S.auto.paused;
    return html`<section class="asst" aria-label="助手">
      <header class="asst-h"><span class="bot-i"><${Ic} n="sparkle" c="m" /></span><div class="grow"><b>${seeker?'本页助手':'助手'}</b><small class=${cls('asst-st', busy ? 'busy' : paused ? 'off' : '')}><i></i>${busy ? '处理中' : paused ? '自动处理已暂停' : '在线'}</small></div>
        ${seeker&&html`<button type="button" class="page-continue" onClick=${()=>bridge.open(ctx)}><${Ic} n="flow-arrow" c="s"/>${th.length?'查看画布':'去工作台'}</button>`}
        ${th.length ? html`<button type="button" class="ibtn tip tb" disabled=${seeker&&busy} data-tip=${session?'归档对话':'清空对话'} aria-label=${session?'归档对话':'清空对话'} onClick=${clear}><${Ic} n=${session?'tray':'broom'} c="m" /></button>` : null}
        <button type="button" class="ibtn tip tb" data-tip="收起" aria-label="收起助手" onClick=${onHide}><${Ic} n="sidebar-simple" c="m" /></button></header>
      ${ctx.label ? html`<div class="asst-ctx"><${Ic} n="map-pin" c="s" />当前：<b>${ctx.label}</b></div>` : null}
      <div class="asst-b" ref=${body}>
        ${th.length ? th.map(m => html`<${Msg} key=${m.id} m=${m} ctx=${ctx} tk=${tk} />`) : html`<div class="asst-empty"><h4>${ctx.hello || '想做什么，直接说'}</h4><p>${ctx.tip || '可以让我做一件事，也可以问某个结果是怎么来的。做了哪几步、改了哪里，都会列出来。'}</p></div>`}
        ${children}
      </div>
      <footer class="asst-f">
        ${sug.length && !busy ? html`<div class="sug">${sug.slice(0, 4).map(x => html`<button type="button" onClick=${() => send(x)}>${x}</button>`)}</div>` : null}
        <div class="ask"><textarea ref=${box} rows="1" placeholder="给助手发消息" value=${t} onInput=${e => { setT(e.target.value);if(seeker)bridge.write(session,ctx,e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(120, e.target.scrollHeight) + 'px'; }} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); e.target.style.height = 'auto'; } }}></textarea>
          ${seeker&&busy ? html`<button class="send" aria-label="停止执行" title="停止执行" onClick=${()=>JP.WorkLog.stop(session.id)}><${Ic} n="pause" c="m"/></button>` : html`<button type="button" class="send" aria-label="发送" disabled=${!t.trim() || !!busy} onClick=${() => send()}><${Ic} n="arrow-up" c="m" /></button>`}</div>
      </footer>
    </section>`;
  };
  JP.UI.Asst = Asst;

  /* ── 求职者端：在哪个页面都能用的技能 ─────────────────────── */
  const appByText = (text, ctx) => JP.S.apps.find(a => text.includes(L.co(a.co).name) || text.includes(L.co(a.co).name.slice(0, 2))) || (ctx.appId && L.app(ctx.appId)) || null;
  JP.nextInterview = () => JP.S.apps.filter(a => a.st !== 'end' && a.ev && !a.ev.done && JP.D(a.ev.at) > JP.now()).sort((a, b) => JP.D(a.ev.at) - JP.D(b.ev.at))[0];
  JP.skill({ id: 'prep', side: 's', m: /准备.*面试|面试.*准备|模拟面试/, run: (ctx, text) => {
    const a = /下一场/.test(text) ? JP.nextInterview() : appByText(text, ctx) || JP.nextInterview();
    if (!a) return { steps: [], done: () => ({ text: '请告诉我想准备哪家公司的面试，或到模拟面试页选择岗位。', acts: [{ t: '选择岗位', go: '/s/iv?tab=mock' }] }) };
    const job = L.job(a.jobId), name = L.jobName(job);
    return { steps: ['读取' + L.co(a.co).name + '的 JD 和你' + (a.at >= 0 ? '投的那版简历' : '准备投的简历'), '找出面试最可能问到的点', '整理面经里提到的题目'], done: () => {
      const f = JP.IV.focus(a), notes = JP.NOTES.filter(n => n.co === a.co);
      return { text: '按「' + name + '」准备好了。' + (f.length ? '有 ' + f.length + ' 个点最可能被追问' : '简历上的经历都有材料，重点是把过程讲清楚') + (notes.length ? '，另外找到 ' + notes.length + ' 条面经。' : '。'),
        card: f.length ? { title: '最可能被追问的', items: f.slice(0, 3).map(x => ({ t: JP.SK[x.key] + '：' + x.t })) } : null,
        acts: [{ t: '打开面试准备', go: '/s/apps/' + a.id + '/prep', pri: true }, { t: '进入模拟面试', run: 'mockStart', arg: a.id }] };
    } };
  } });
  JP.RUN.mockStart = (appId, options) => {
    // 由助手发起时第二个参数是页面上下文。仅指定题量或重练时另开一场。
    if (!options?.retry && !options?.n) options = undefined;
    const live = !options && JP.S.mocks.find(m => m.appId === appId && m.kind === 'mock' && !m.done);
    const id = live ? live.id : JP.IV.start(appId, options);
    JP.go('/s/iv/mock/' + id);
  };
  JP.skill({ id: 'week', side: 's', m: /这周|本周|日程|安排|哪天/, run: () => ({ steps: ['读取投递进度里的面试和截止时间', '对照你的日历'], done: () => {
    const now = JP.now(), evs = L.events().filter(e => JP.D(e.at) > now && JP.dayDiff(e.at) <= 8), cl = L.clashes();
    return { text: evs.length ? '接下来一周有 ' + evs.length + ' 件事。' + (cl.length ? JP.fmt.day(cl[0].a.at) + '有两场面试只隔 ' + cl[0].gap + ' 分钟，建议改期其中一场。' : '没有时间冲突。') : '接下来一周没有面试和截止时间。',
      card: evs.length ? { title: '日程', items: evs.map(e => ({ k: JP.fmt.day(e.at), t: JP.fmt.hm(e.at) + ' ' + e.t + (e.where ? '（' + e.where + '）' : '') })) } : null,
      acts: [{ t: cl.length ? '查看日程冲突' : '查看日程', go: '/s/iv' }] };
  } }) });
  JP.skill({ id: 'jobs', side: 's', m: /(新|找|搜|推荐|有没有).*(职位|岗位|工作)|(职位|岗位).*(新|推荐)/, run: () => ({ steps: ['按你的意向筛了一遍在招职位', '逐个核对硬性条件', '按匹配情况排序'], done: () => {
    const all = L.jobsOpen().length, pass = L.jobsPass().length, rec = L.jobsRec();
    return { text: '在招 ' + all + ' 个，满足硬性条件的 ' + pass + ' 个，按匹配情况挑了 ' + rec.length + ' 个推荐给你。排在前面的是：',
      card: { items: rec.slice(0, 3).map(v => ({ t: L.jobName(v.job) + '。' + L.sumText(v.sum) + '。' })) }, acts: [{ t: '去职位页', go: '/s/jobs', pri: true }] };
  } }) });
  JP.skill({ id: 'offer', side: 's', m: /offer/i, run: () => ({ steps: ['读取手上的 Offer', '逐项对比，标出还没确认的条款'], done: () => {
    const os = JP.S.apps.filter(a => a.st === 'offer' && a.offer);
    if (!os.length) return { text: '现在手上还没有 Offer。' };
    const unk = os.filter(a => a.offer.unknown && a.offer.unknown.length);
    return { text: '手上有 ' + os.length + ' 个 Offer。' + os.map(a => L.co(a.co).name + '年薪约 ' + a.offer.year + ' 万' + (a.offer.reply ? '，' + JP.fmt.md(a.offer.reply) + '前答复' : '，书面的还没到')).join('；') + '。' + (unk.length ? L.co(unk[0].co).name + '还有 ' + unk[0].offer.unknown.length + ' 项没确认，建议先问清楚再决定。' : ''), acts: [{ t: '看逐项对比', go: '/s/apps/offers', pri: true }] };
  } }) });
  JP.skill({ id: 'where', side: 's', m: /到哪|进度|怎么样了|有消息/, run: (ctx, text) => {
    const a = appByText(text, ctx);
    if (!a) return { steps: ['读取全部投递'], done: () => { const n = L.appSets(); return { text: '流程中的有 ' + n.live.length + ' 个' + (n.prep.length ? '，准备中的 ' + n.prep.length + ' 个' : '') + '。需要你处理的：' + (n.you.map(x => L.co(x.co).name).join('、') || '暂时没有') + '。', acts: [{ t: '看投递进度', go: '/s/apps', pri: true }] }; } };
    return { steps: ['读取' + L.co(a.co).name + '的投递记录'], done: () => { const i = L.appInfo(a), last = a.tl[a.tl.length - 1]; return { text: L.co(a.co).name + '现在是「' + i.label + '」' + (i.note ? '，' + i.note : '') + '。最近一条记录：' + JP.fmt.ago(last.at) + '，' + last.t + '（' + JP.SRC[last.src] + '）。' + (a.tip ? a.tip : ''), acts: [{ t: '打开这个岗位', go: '/s/apps/' + a.id, pri: true }] }; } };
  } });
  JP.skill({ id: 'todo', side: 's', m: /待办|要我?处理|什么事|该做什么/, run: () => ({ steps: ['读取待办'], done: () => { const ts = L.todosOpen(); return { text: ts.length ? '现在有 ' + ts.length + ' 件事等你处理，按紧急程度排：' : '现在没有需要你处理的事。', card: ts.length ? { items: ts.slice(0, 5).map(t => ({ t: t.small.split(' · ')[0] + '：' + t.title + (t.dueT ? '（' + t.dueT + '）' : '') })) } : null, acts: [{ t: '去首页处理', go: '/s/home', pri: true }] }; } }) });
  JP.skill({ id: 'pause', side: 's', m: /暂停|别自动|停一下|继续自动|恢复自动/, run: (ctx, text) => ({ steps: [], done: () => { const on = /继续|恢复/.test(text); JP.set(s => { s.auto.paused = !on; }); return { text: on ? '好的，自动处理恢复了：刷新进度、识别邮件里的面试邀请、搜索新职位。' : '好的，自动处理先停了。我不会再自己刷新进度、识别邮件、搜索职位，你让我做的事照常做。说「继续自动处理」可以恢复。' }; } }) });

  /* ── 企业端：在哪个页面都能用的技能 ─────────────────────── */
  JP.skill({ id: 'etodo', side: 'e', m: /待办|要我?处理|什么事|今天/, run: () => ({ steps: ['读取你负责的职位和候选人'], done: () => { const ts = L.eTodos(JP.me.id); return { text: ts.length ? JP.me.name + '，现在有 ' + ts.length + ' 件事等你处理：' : '现在没有需要你处理的事。', card: ts.length ? { items: ts.slice(0, 6).map(t => ({ t: t.t + (t.sub ? '（' + t.sub + '）' : '') })) } : null, acts: ts.length ? [{ t: '打开第一件', go: ts[0].go, pri: true }] : [] }; } }) });
  JP.skill({ id: 'stuck', side: 'e', m: /卡在|哪个环节|慢|进度/, run: ctx => ({ steps: ['读取候选人在各环节的停留时间', '和其他环节对比'], done: () => {
    const jid = ctx.jobId || 'j1', f = L.funnel(jid).filter(r => r.n), slow = f.slice().sort((a, b) => b.days - a.days)[0], job = L.job(jid);
    if (!slow) return { text: '这个职位还没有候选人。' };
    return { text: '「' + (job.short || job.title) + '」里停留最久的环节是' + slow.t + '，平均 ' + slow.days.toFixed(1) + ' 天，现在有 ' + slow.now + ' 人在这一步。', card: { title: '各环节平均停留', items: f.map(r => ({ k: r.days.toFixed(1) + ' 天', t: r.t + '，进入 ' + r.n + ' 人，通过 ' + r.pass + ' 人' })) }, acts: [{ t: '看招聘数据', go: '/e/data', pri: true }] };
  } }) });
})();
