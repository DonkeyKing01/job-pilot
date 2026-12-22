/* JobPilot 原型 · 求职者端 · 岗位工作区：总览（流程图）、匹配分析、定制简历、投递。面试准备和复盘在 s-ws2.js。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useRef, useLayoutEffect } = JP, L = JP.L, A = JP.A, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Stamp, Logo, Beads, Empty, Note, Kv, Drawer, Modal, Chk, Hd } = JP.UI;
  const STEPS = [['match', '匹配分析'], ['resume', '定制简历'], ['submit', '投递'], ['prep', '面试准备'], ['review', '复盘']];
  const WS = (JP.WS = {});

  const JdDrawer = ({ id }) => { const j = L.job(id), co = L.co(j.co);
    return html`<${Drawer} title=${co.name + ' · ' + (j.short || j.title)} sub=${[j.area || j.city, L.payText(j, true), j.type, j.srcName + (j.ver ? ' · 第 ' + j.ver + ' 版' : '')].join('　')} foot=${html`<${Btn} k="f" on=${JP.close}>关闭<//>`}>
      <h4 class="b">工作内容</h4><ul class="plain mt8">${j.duties.map(d => html`<li>${d}</li>`)}</ul>
      <h4 class="b mt20">任职要求</h4><ol class="plain dec mt8">${j.reqs.map(r => html`<li>${r.text}</li>`)}</ol>
      ${j.plus && j.plus.length ? html`<h4 class="b mt20">加分项</h4><ul class="plain mt8">${j.plus.map(d => html`<li>${d}</li>`)}</ul>` : null}
      <hr class="hr" /><${Kv} rows=${[['届别', (j.cond && j.cond.grad) || j.hard.grad + ' 届'], ['学历', j.hard.deg + '及以上'], ['到岗时间', j.hard.start || '未写'], ['截止', JP.fmt.md(j.dl) + ' ' + JP.fmt.hm(j.dl)]]} /><//>`; };

  /* ── 总览：把这个岗位从准备到复盘画成一张图。每一步产出什么、传给谁、现在轮到谁，都在图上。 ───── */
  const DIR = { r: [1, 0], l: [-1, 0], t: [0, -1], b: [0, 1] };
  const Wires = ({ edges, dep }) => {
    const ref = useRef(), [g, setG] = useState(null), last = useRef('');
    useLayoutEffect(() => {
      const root = ref.current && ref.current.parentElement; if (!root) return;
      const calc = () => {
        const rb = root.getBoundingClientRect(), pos = {};
        root.querySelectorAll('[data-n]').forEach(el => { const r = el.getBoundingClientRect(); pos[el.dataset.n] = { x: r.left - rb.left, y: r.top - rb.top, w: r.width, h: r.height }; });
        const pt = (n, s, f) => { const p = pos[n]; return !p ? null : s === 'r' ? [p.x + p.w, p.y + p.h * f] : s === 'l' ? [p.x, p.y + p.h * f] : s === 't' ? [p.x + p.w * f, p.y] : [p.x + p.w * f, p.y + p.h]; };
        const paths = edges.map(e => {
          const a = pt(e.from, e.fs, e.ff === undefined ? 0.5 : e.ff), b = pt(e.to, e.ts, e.tf === undefined ? 0.5 : e.tf); if (!a || !b) return null;
          const d = Math.max(26, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.42), u = DIR[e.ts], end = [b[0] + u[0] * 10, b[1] + u[1] * 10];
          const c1 = [a[0] + DIR[e.fs][0] * d, a[1] + DIR[e.fs][1] * d], c2 = [end[0] + u[0] * d, end[1] + u[1] * d];
          const bz = t => { const m = 1 - t; return [m * m * m * a[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * end[0], m * m * m * a[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * end[1]]; };
          const px = [-u[1] * 5.5, u[0] * 5.5];
          return { k: e.from + e.to, d: 'M' + a.map(Math.round) + ' C' + c1.map(Math.round) + ' ' + c2.map(Math.round) + ' ' + end.map(Math.round), mid: bz(e.lt || 0.5), arrow: [b, [end[0] + px[0], end[1] + px[1]], [end[0] - px[0], end[1] - px[1]]].map(p => p.map(Math.round).join(',')).join(' '), e };
        }).filter(Boolean);
        const out = { w: root.scrollWidth, h: root.scrollHeight, paths }, sig = JSON.stringify(out);
        if (sig !== last.current) { last.current = sig; setG(out); }
      };
      calc();
      const ro = new ResizeObserver(calc); ro.observe(root);
      return () => ro.disconnect();
    }, [dep]);
    return html`<svg class="wires" ref=${ref} width=${g ? g.w : 0} height=${g ? g.h : 0}>${g ? g.paths.map(p => html`<g key=${p.k}><path d=${p.d} class=${p.e.c || ''} /><polygon points=${p.arrow} class=${p.e.c || ''} /></g>`) : null}</svg>
      ${g ? g.paths.filter(p => p.e.t).map(p => html`<span key=${'l' + p.k} class=${cls('wire-l', p.e.c === 'back' && 'back', p.e.warn && 'stale')} style=${'left:' + Math.round(p.mid[0]) + 'px;top:' + Math.round(p.mid[1]) + 'px'}>${p.e.t}</span>`) : null}`;
  };
  const Node = ({ n, col, row, st, src, ext, ic, t, go, children, foot }) => html`<div data-n=${n} class=${cls('node', st, src && 'src', ext && 'ext', go && 'link')} style=${'grid-column:' + col + ';grid-row:' + row} onClick=${go ? () => JP.go(go) : null}>
    <div class="node-h"><${Ic} n=${ic} />${t}${st && JP.WS_ST[st] ? html`<${Tag} c=${st === 'you' ? 'ink' : st === 'warn' ? 'coral' : ''}>${JP.WS_ST[st]}<//>` : src ? html`<${Tag} c="plain">来源<//>` : null}</div>
    <div class="node-b">${children}</div>${foot ? html`<div class="node-f" onClick=${e => e.stopPropagation()}>${foot}</div>` : null}</div>`;
  const Overview = ({ a }) => {
    const s = JP.S, job = L.job(a.jobId), st = {}, steps = L.wsSteps(a); steps.forEach(x => { st[x.k] = x; });
    const r = L.resume(a.resume), sum = L.matchSum(L.matchOf(job, L.myClaims())), mine = L.myClaims(), todoC = JP.sum(s.exps, e => e.claims.filter(c => !c.ok).length);
    const base = '/s/apps/' + a.id + '/', next = L.wsNext(a), sent = a.at >= 0, i = L.appInfo(a), mocks = L.mocksOf(a.id), tasks = s.tasks.filter(k => !k.done).length;
    const inSite = job.site === 'in', fb = (a.ws.feedback || []).length;
    const edges = [
      { from: 'jd', to: 'match', fs: 'r', ts: 'l', tf: 0.3, t: job.reqs.length + ' 条要求' },
      { from: 'exp', to: 'match', fs: 'r', ts: 'l', ff: 0.25, tf: 0.72, t: mine.length + ' 条已确认的描述', lt: 0.42, warn: st.match.st === 'warn' },
      { from: 'match', to: 'resume', fs: 'r', ts: 'l', t: '对照结果' },
      { from: 'resume', to: 'submit', fs: 'r', ts: 'l', t: r ? '第 ' + r.n + ' 版' : '' },
      { from: 'submit', to: 'ext', fs: 'b', ts: 't', c: 'cross', t: sent ? '简历' + (a.share && a.share.full.length ? ' + ' + a.share.full.length + ' 段经历的材料' : '') : '简历和项目材料' },
      { from: 'ext', to: 'prep', fs: 'l', ts: 'r', c: 'cross', t: '进度、邀请' },
      { from: 'prep', to: 'review', fs: 'l', ts: 'r', t: '面试记录' },
      { from: 'review', to: 'exp', fs: 'l', ts: 'r', ff: 0.6, tf: 0.72, c: 'back', t: '要补的材料' },
      { from: 'review', to: 'resume', fs: 't', ts: 'b', ff: 0.72, tf: 0.3, c: 'back', t: '要改的句子' }
    ];
    return html`<div class="ws-b">
      <div class="flow-bar">${next ? html`<${Tag} c="lemon" lg=${true}>下一步<//><b>${next.t}</b><span class="ink2">${next.hint || next.sub || next.out}</span><${Btn} s="s" k="p" on=${() => JP.go(base + next.k + '?detail=1')}>去处理<//>` : html`<${Tag} c="mint" lg=${true}>${a.st === 'end' ? '已结束' : '没有要你处理的'}<//><span class="ink2">${a.st === 'end' ? '可以看看复盘，把经验带到别的岗位。' : sent ? '材料已经在对方那里了，有进展会放到首页的待办。' : ''}</span>`}
        <span class="sp"></span><div class="flow-legend"><span><i style="background:var(--lemon)"></i>轮到你</span><span><i style="background:var(--mint)"></i>已完成</span><span><i style="background:var(--sky)"></i>等企业</span><span><i style="border-color:var(--coral-ink);background:var(--coral-2)"></i>企业的进度</span><span><i style="border-style:dashed"></i>未开始</span></div></div>
      <div class="flow-wrap"><div class="flow">
        <${Wires} edges=${edges} dep=${JP.rev + a.id} />
        <${Node} n="jd" col="1" row="1" src=${true} ic="briefcase" t="职位 JD" foot=${html`<${Btn} on=${() => JP.drawer(JdDrawer, { id: job.id })}>查看<//>`}><span class="big">${job.reqs.length}<small>条任职要求</small></span><p>${job.srcName}${job.ver ? '，第 ' + job.ver + ' 版' : ''}。${JP.fmt.md(job.dl)}截止。</p><//>
        <${Node} n="match" col="2" row="1" st=${st.match.st} ic="list-checks" t="匹配分析" go=${base + 'match?detail=1'} foot=${st.match.st === 'warn' ? html`<${Btn} k="p" on=${() => JP.go(base + 'match?detail=1')}>查看变化<//>` : null}>
          <span class="big">${sum.ok}<small>/ ${sum.n} 条有材料证明</small></span><ul class="mini">${sum.self ? html`<li><${Ic} n="quotes" />${sum.self} 条仅本人描述</li>` : null}${sum.check ? html`<li><${Ic} n="question" />${sum.check} 条待面试核实</li>` : null}${sum.none ? html`<li><${Ic} n="minus" />${sum.none} 条暂无相关经历</li>` : null}</ul>
          ${st.match.st === 'warn' ? html`<p class="warnline">项目经历有更新，结果变了。看看简历要不要跟着改。</p>` : null}<//>
        <${Node} n="resume" col="3" row="1" st=${st.resume.st} ic="file-text" t="定制简历" go=${base + 'resume?detail=1'}>
          ${r ? html`<span class="big">第 ${r.n} 版<small>${r.locked ? (sent ? '已投递' : '已定稿') : '未定稿'}</small></span><p>${r.items.length} 段经历，${L.resumeCount(r)} 句。</p>${r.pending.length ? html`<p class="youline">助手改了 ${r.pending.length} 处，等你确认。</p>` : !r.locked ? html`<p class="youline">改完了就定稿，定稿后才能投。</p>` : null}` : html`<p>还没有简历。</p>`}<//>
        <${Node} n="submit" col="4" row="1" st=${st.submit.st} ic="paper-plane-tilt" t="投递" go=${base + 'submit?detail=1'}>
          ${sent ? html`<span class="big">已投递</span><p>${JP.fmt.mdw(a.sentAt || a.tl[0].at)}，用的是第 ${r ? r.n : ''} 版。${a.share ? (a.share.full.length ? '附了 ' + a.share.full.length + ' 段经历的材料。' : '没有附材料。') : ''}</p>` : html`<span class="big">${a.dl ? JP.fmt.left(a.dl.at) : '还没投'}</span><p>${st.submit.sub}。${inSite ? '确认后对方马上能收到。' : '这个职位要去官网投。'}</p>`}<//>
        <${Node} n="exp" col="1" row="2" src=${true} ic="folders" t="我的项目经历" go="/s/resume?tab=exp">
          <span class="big">${s.exps.length}<small>段经历，${mine.length} 条描述已确认</small></span>${todoC ? html`<p class="youline">还有 ${todoC} 条新整理出的描述等你确认。</p>` : html`<p>每条都标了有没有材料证明。</p>`}<//>
        <${Node} n="review" col="2" row="2" st=${st.review.st} ic="arrows-clockwise" t="复盘" go=${base + 'review?detail=1'}>
          <span class="big">${st.review.out}</span><p>${fb ? '收到 ' + fb + ' 条企业反馈。' : ''}${tasks ? '提升计划里还有 ' + tasks + ' 件没做完。' : '面试后在这里记下问了什么、哪里没答好。'}</p><//>
        <${Node} n="prep" col="3" row="2" st=${st.prep.st} ic="chats-circle" t="面试准备" go=${base + 'prep?detail=1'} foot=${a.st !== 'end' ? html`<${Btn} k=${st.prep.st === 'you' ? 'p' : ''} on=${() => JP.RUN.mockStart(a.id)}>模拟面试<//>` : null}>
          <span class="big">${st.prep.out}</span><p>${st.prep.sub ? st.prep.sub + '。' : ''}${a.st !== 'end' && a.st !== 'offer' && JP.IV.focus(a).length ? '有 ' + JP.IV.focus(a).length + ' 个点最可能被追问。' : ''}</p><//>
        <${Node} n="ext" col="4" row="2" ext=${true} ic="buildings" t=${L.co(a.co).name + '的进度'}>
          ${sent ? html`<span class="big" style="color:var(--ink)">${i.label}</span><div class="mt8"><${Beads} v=${i.beads} /></div><p class="mt8">${a.flow.join(' → ')}</p><p class="sm mut mt4">进度来源：${JP.SRC[a.src]}，${JP.fmt.agoX(a.upd)}更新</p>` : html`<p>投递后，对方的处理进度会显示在这里：${a.flow.slice(1).join(' → ')}。</p>`}<//>
        <div class="flow-tl"><b>最近的记录</b>${a.tl.slice(-4).reverse().map(x => html`<span><time>${JP.fmt.ago(x.at)} · ${JP.SRC[x.src] || ''}</time>${x.t}</span>`)}</div>
      </div></div></div>`;
  };

  /* ── 匹配分析 ───────────────────────────────────────── */
  const VF_T = { doc: '企业凭材料核实', both: '企业看材料，面试时也会问', iv: '企业在面试时核实' };
  const Match = ({ a }) => {
    const job = L.job(a.jobId), rows = L.matchOf(job, L.myClaims()), sum = L.matchSum(rows), hard = L.hardOf(job, L.mePerson()), stale = L.wsStale(a), sent = a.at >= 0;
    const tip = r => (r.st === 'ok' ? '' : r.st === 'self' ? '只有你自己的描述。补一份材料就能变成有材料证明；补不了的，面试时准备好讲清数据和做法。' : r.st === 'check' ? '这条企业要在面试里核实。准备一件具体的事，说清分歧、你做了什么、结果怎样。' : '项目经历里没有相关内容。做过的话，先去项目经历里补上；没做过的不用硬写，面试被问到时照实说。');
    const seen = () => A.wsRefresh(a.id);
    return html`<div class="ws-b"><div class="ws-scroll"><div class="ws-in">
      ${stale ? html`<div class="banner coral"><${Ic} n="warning" /><span>项目经历有更新，下面是按最新经历算的结果。定制简历是按之前的结果写的，看看要不要跟着改。</span><span class="sp"></span><${Btn} s="s" k="p" on=${() => { seen(); JP.go('/s/apps/' + a.id + '/resume?detail=1'); }}>核对简历<//><${Btn} s="s" on=${seen}>标记已读<//></div>` : null}
      <div class="cols w3 mt16"><div>
        <div class="card"><div class="card-h"><h3>任职要求逐条对照</h3><span>${job.reqs.length} 条。企业看你的材料时，用的是同一份对照。</span></div><div class="card-b"><ol class="match">${rows.map((r, i) => html`<li>
          <span class="no">${i + 1}</span><h4>${r.req.text}<small>${r.req.w === 3 ? '重点 · ' : ''}${VF_T[r.req.vf] || VF_T.doc}</small></h4><${Ev} s=${r.st} />
          <div class="evd">${r.hit.slice(0, 2).map(h => html`<p>${h.text}<br /><span class="from">${h.expName}　${JP.EV[h.ev].t}</span> ${h.src ? html`<a class="srcl" onClick=${() => JP.showSrc(h.id)}><${Ic} n="file-text" />查看材料</a>` : html`<a class="srcl" onClick=${() => JP.UI.addEvidence(h.id)}><${Ic} n="upload-simple" />补充材料</a>`}</p>`)}
            ${r.hit.length > 2 ? html`<p class="from">还有 ${r.hit.length - 2} 条相关经历</p>` : null}${tip(r) ? html`<p class="from">${tip(r)}</p>` : null}</div></li>`)}</ol></div></div>
        <p class="row mt20"><span class="sp"></span>${sent ? null : html`<${Btn} k="p" icr="arrow-right" on=${() => JP.go('/s/apps/' + a.id + '/resume?detail=1')}>核对定制简历<//>`}</p>
      </div><aside class="side">
        <div class="card pad-s"><${JP.UI.Tri} sum=${sum} /><p class="sm mut mt12">${a.ws.matchAt ? '上次分析：' + JP.fmt.ago(a.ws.matchAt) : ''}</p></div>
        <div class="card pad-s"><h4 class="b">硬性条件</h4><${JP.UI.HardList} rows=${hard.map(x => Object.assign({}, x, { have: x.ask ? '待确认' : x.pass ? '' : x.have }))} /></div>
        <${Note} c="plain" title="这几种标记是什么意思"><p><b>有材料证明</b>：这句话能在你的材料里找到出处。</p><p><b>仅本人描述</b>：只有你自己这么写，没有材料。</p><p><b>待面试核实</b>：材料证明不了，企业会在面试里问。</p><//>
      </aside></div></div></div></div>`;
  };

  /* ── 投递 ───────────────────────────────────────────── */
  const PreviewModal = ({ appId, share }) => { const a = L.app(appId), job = L.job(a.jobId), r = L.resume(a.resume), c = WS.snapPreview(a, job, r, share);
    return html`<${Modal} title=${L.co(a.co).name + '看到的样子'} w="xw" foot=${html`<${Btn} on=${JP.close}>关闭<//><span class="sp"></span><span class="sm mut">对方点「有材料证明」时，附了材料的经历能看到出处，没附的看不到内容。</span>`}><div class="ent" style="background:var(--bg);margin:0 -22px;padding:18px 22px">${JP.UI.CandBody ? html`<${JP.UI.CandBody} c=${c} ro=${true} />` : null}</div><//>`; };
  WS.snapPreview = (a, job, r, share) => { const p = JP.S.profile; return { id: 'preview', me: true, preview: true, jobId: job.id, name: p.name, sch: p.edu[0].school, tier: p.edu[0].tier, deg: p.deg, grad: p.grad, major: p.edu[0].major, edu: p.edu, skills: r.skills, src: '主动投递', stage: 'screen', hist: [], notes: [], acts: [], decisions: [], resumeName: '定制简历第 ' + r.n + ' 版', hard: L.hardOf(job, L.mePerson()),
    exps: r.items.map(it => { const e = L.exp(it.exp), full = share.full.includes(it.exp); return { id: e.id, kind: e.kind, name: e.name, role: e.role, time: e.time, full, bullets: it.bullets.map(b => { const v = L.bullet(r, b), c = v.claim, f = c && c.src ? L.file(e, c.src.f) : null; return { t: v.text, ev: v.ev, key: v.tags[0] || '', tags: v.tags, srcName: f ? f.name : '', src: f && full ? { file: f, loc: c.src.loc, q: c.src.q } : null }; }) }; }) }; };
  const FILL = [['姓名', p => p.name], ['手机', p => p.phone], ['邮箱', p => p.mail], ['学校', p => p.edu[0].school], ['专业', p => p.edu[0].major], ['学历', p => p.deg], ['毕业时间', p => p.grad + ' 年 6 月'], ['意向城市', p => p.want.cities.join('、')], ['到岗时间', p => p.want.start], ['期望薪资', p => '年薪 ' + p.want.pay + ' 万以上']];
  const FillModal = ({ appId }) => { const p = JP.S.profile, a = L.app(appId), r = L.resume(a.resume);
    return html`<${Modal} title="网申常用信息" w="w" foot=${html`<${Btn} on=${JP.close}>关闭<//>`}><p class="sm mut">官网表单里常见的字段都在这里，点右边的按钮复制。项目经历按这版简历的内容整理。</p>
      <table class="tbl mt12"><tbody>${FILL.map(f => html`<tr><td class="mut nw" style="width:96px">${f[0]}</td><td>${f[1](p)}</td><td style="width:60px"><${Btn} s="xs" on=${() => { try { navigator.clipboard.writeText(f[1](p)); } catch (e) { /* 复制不了就算了 */ } JP.toast('已复制'); }}>复制<//></td></tr>`)}
        ${r.items.map(it => { const e = L.exp(it.exp), t = it.bullets.map(b => L.bullet(r, b).text).join('\n'); return html`<tr><td class="mut" style="vertical-align:top">${e.name}</td><td style="white-space:pre-wrap">${t}</td><td style="vertical-align:top"><${Btn} s="xs" on=${() => { try { navigator.clipboard.writeText(t); } catch (er) { /* 复制不了就算了 */ } JP.toast('已复制'); }}>复制<//></td></tr>`; })}</tbody></table><//>`; };
  /* 撤回投递：在这里投的职位（企业发布的），对方会同步看到；去官网投的和手动记的，只是记一笔 */
  WS.withdraw = (a, then) => { const inSite = L.job(a.jobId).site === 'in';
    JP.confirm({ title: '撤回投递', body: inSite ? '撤回后对方会看到你已撤回，不能再查看你附上的材料。这一步不能撤销。' : '这条投递不是在这里投出的，撤回后只会在这里记为已撤回，记得自己联系对方。这一步不能撤销。', ok: '撤回', k: 'd', out: inSite, on: () => { A.appDrop(a.id); JP.toast('已撤回投递'); if (then) then(); } }); };
  const Submit = ({ a }) => {
    const job = L.job(a.jobId), r = L.resume(a.resume), hard = L.hardOf(job, L.mePerson()), pass = hard.every(x => x.pass), sent = a.at >= 0, inSite = job.site === 'in', co = L.co(a.co).name;
    const withFiles = r ? r.items.filter(it => { const e = L.exp(it.exp); return e && e.files.length && it.bullets.some(b => { const v = L.bullet(r, b); return v.claim && v.claim.src; }); }).map(it => it.exp) : [];
    const [selection, setSelection] = useState({ rid: '', ids: [] });
    const full = selection.rid === r?.id ? selection.ids : [];
    const setFull = ids => setSelection({ rid: r.id, ids });
    const share = { full: full.filter(x => withFiles.includes(x)) };
    const cov = r ? L.matchSum(L.resumeCover(r, job)) : null, closed = JP.D(job.dl) < JP.now();
    const logs = JP.S.vis.log.filter(x => x.co === co).slice(0, 5), c = L.candOfApp(a.id);
    if (sent) return html`<div class="ws-b"><div class="ws-scroll"><div class="ws-in" style="max-width:820px">
      <div class="banner mint"><${Ic} n="check-circle" />${JP.fmt.mdw(a.sentAt || a.tl[0].at)}已投递，现在是「${L.appInfo(a).label}」。<${Btn} s="s" on=${() => JP.go('/s/apps/' + a.id + '/prep')}>面试准备<//></div>
      <div class="card pad mt16"><h3 class="b" style="font-size:15px">投递记录</h3><div class="mt12"><${Kv} wide=${true} rows=${[['投递时间', JP.fmt.mdw(a.sentAt || a.tl[0].at) + ' ' + JP.fmt.hm(a.sentAt || a.tl[0].at)], ['用的简历', html`<a class="srcl" onClick=${() => JP.go('/s/apps/' + a.id + '/resume?detail=1')}>${r ? L.resumeLabel(r) : ''}</a>`], a.share ? ['附上的材料', a.share.full.length ? a.share.full.map(x => L.exp(x).name).join('、') : '没有附材料，对方只能看到文字和标记'] : null, ['进度来源', JP.SRC[a.src]], (a.supp || []).some(x => x.sent) ? ['投递后补充', a.supp.filter(x => x.sent).map(x => x.name + '（' + JP.fmt.ago(x.sent) + '）').join('、')] : null]} /></div></div>
      ${c ? html`<div class="card pad"><h3 class="b" style="font-size:15px">对方的查看记录</h3>${logs.length ? html`<ul class="tl mt12">${logs.map(x => html`<li class="d"><time>${JP.fmt.ago(x.at)}</time>${x.what}</li>`)}</ul>` : html`<p class="sm mut mt8">对方还没有打开过你的材料。</p>`}</div>` : null}
      <div class="card pad"><h3 class="b" style="font-size:15px">时间线</h3><ul class="tl mt12">${a.tl.slice().reverse().map(x => html`<li class="d"><time>${JP.fmt.ago(x.at)} · ${JP.SRC[x.src] || ''}</time>${x.t}</li>`)}</ul></div>
      ${a.st !== 'end' && a.st !== 'offer' ? html`<p class="mt16"><${Lnk} on=${() => WS.withdraw(a)}>撤回投递<//></p>` : null}
    </div></div></div>`;
    const send = (materials) => {
      const latest = L.app(a.id), current = L.job(a.jobId), version = L.resume(latest?.resume);
      if (JP.me.side !== 's' || !latest || latest.at >= 0 || !current || !version?.locked ||
          version.id !== r.id || version.at !== r.at || current.ver !== job.ver ||
          !L.hardOf(current, L.mePerson()).every(x => x.pass) || (inSite && JP.D(current.dl) < JP.now()) ||
          materials.full.some(id => !L.exp(id)?.files.length)) {
        JP.toast('申请信息已更新，请重新核对');
        return;
      }
      A.submit(a.id, materials);
      JP.toast(inSite ? '已投递，' + co + '的招聘团队现在能看到了' : '已记为已投递，用的是这版简历');
    };
    const doSubmit = () => JP.confirm({ title: '确认投递', body: '向' + co + '投递「' + (job.short || job.title) + '」。\n\n对方能看到：' + L.resumeLabel(r).replace(/^.*第/, '定制简历第') + (share.full.length ? '，以及 ' + share.full.length + ' 段经历的来源材料（' + share.full.map(x => L.exp(x).name).join('、') + '）' : '，没有附来源材料') + '。\n投出后可以撤回。', ok: '确认投给' + co, out: true, on: () => send(share) });
    return html`<div class="ws-b"><div class="ws-scroll"><div class="ws-in" style="max-width:820px">
      ${closed ? html`<div class="banner coral"><${Ic} n="warning" />这个职位已经过了截止时间。</div>` : null}
      <div class="card pad"><div class="row"><span class="num">1</span><h3 class="b grow" style="font-size:15.5px">硬性条件</h3><${Tag} c=${pass ? 'mint' : 'coral'}>${pass ? (hard.some(x => x.ask) ? '符合，有 1 项待确认' : '全部符合') : '有不符合的'}<//></div><${JP.UI.HardList} rows=${hard} you=${true} /></div>
      <div class="card pad"><div class="row"><span class="num">2</span><h3 class="b grow" style="font-size:15.5px">简历</h3>${r && r.locked ? html`<${Tag} c="mint">已定稿<//>` : html`<${Tag} c="lemon">未定稿<//>`}</div>
        ${r && r.locked ? html`<p class="ink2 mt12">用${L.resumeLabel(r).replace(/^.*第/, '定制简历第')}，${r.items.length} 段经历，${L.resumeCount(r)} 句。${cov.n} 条任职要求里写到了 ${cov.n - cov.none} 条。</p><p class="mt8"><${Lnk} go=${'/s/apps/' + a.id + '/resume?detail=1'}>查看简历<//></p>` : html`<p class="ink2 mt12">${r && r.pending.length ? '简历里还有 ' + r.pending.length + ' 处修改没确认。' : ''}定稿之后才能投，定稿的版本不能再改。</p><p class="mt12"><${Btn} k="p" on=${() => JP.go('/s/apps/' + a.id + '/resume?detail=1')}>核对简历<//></p>`}</div>
      ${inSite ? html`<div class="card pad"><div class="row"><span class="num">3</span><h3 class="b grow" style="font-size:15.5px">附上哪些经历的材料</h3><${Tag} c="plain">${share.full.length ? '已选 ' + share.full.length + ' 段' : '仅投递简历'}<//><${Stamp} out=${true} /></div>
        <p class="ink2 mt12">附上之后，对方点开一句话就能看到它出自哪份材料的哪一段。不附的话，对方只能看到文字和「有材料证明」的标记。附上的材料只有这个职位的招聘团队能看。</p>
        <div class="col g8 mt12">${r ? r.items.map(it => { const e = L.exp(it.exp), can = withFiles.includes(it.exp), n = it.bullets.filter(b => { const v = L.bullet(r, b); return v.claim && v.claim.src; }).length; return html`<div class="box row"><${Chk} on=${can && full.includes(it.exp)} dis=${!can} set=${v => setFull(v ? full.concat(it.exp) : full.filter(x => x !== it.exp))}><b>${e.name}</b><//><span class="sm mut grow">${can ? n + ' 句有出处，来自 ' + e.files.length + ' 份材料' : '这段经历没有可以附的材料'}</span></div>`; }) : null}</div>
        <p class="mt12"><${Btn} ic="eye" dis=${!r || !r.locked} on=${() => JP.modal(PreviewModal, { appId: a.id, share })}>预览企业视角<//></p></div>
        <div class="row mt20"><${Btn} k="p" ic="paper-plane-tilt" dis=${!r || !r.locked || !pass || closed} on=${doSubmit}>核对投递内容<//><span class="sm mut">${!pass ? '硬性条件不符合，投不了。' : !r || !r.locked ? '先把简历定稿。' : '投出后对方马上能收到。'}</span></div>`
      : html`<div class="card pad"><div class="row"><span class="num">3</span><h3 class="b grow" style="font-size:15.5px">去官网投递</h3></div>
        <p class="ink2 mt12">这个职位是从${co}官网收录的，要去官网填表。先导出简历 PDF，表单里常见的字段也整理好了，提交后请在这里点击「标记已投递」。</p>
        <div class="row mt12 wrap"><${Btn} ic="download-simple" dis=${!r || !r.locked} on=${() => JP.printResume(a.resume)}>导出简历 PDF<//><${Btn} ic="clipboard-text" dis=${!r} on=${() => JP.modal(FillModal, { appId: a.id })}>网申常用信息<//><${Btn} k="p" ic="check" dis=${!r || !r.locked || !pass} on=${() => send({ full: [] })}>标记已投递<//></div></div>`}
    </div></div></div>`;
  };

  /* ── 外壳：标题、步骤条 ─────────────────────────────── */
  const Ws = ({ id, step, q }) => {
    const a = L.app(id); if (!a) return html`<div class="page"><div class="page-in"><${Empty} ic="paper-plane-tilt" t="没有这条投递"><${Btn} on=${() => JP.go('/s/apps')}>回投递列表<//><//></div></div>`;
    const job = L.job(a.jobId), i = L.appInfo(a), steps = L.wsSteps(a), base = '/s/apps/' + id, rid = step === 'resume' && q.v && L.resume(q.v)?.base === L.resume(a.resume)?.base ? q.v : a.resume;
    const more = e => JP.menuList(e, [a.src !== 'sync' && a.at >= 0 ? { ic: 'pencil-simple', t: '手动更新进度', sub: '企业没有同步、邮箱也没识别到的时候用', do: () => JP.modal(JP.UI.StageModal, { id }) } : null, { ic: 'briefcase', t: '打开职位页', do: () => JP.go('/s/jobs/' + job.id) }, '-', a.st !== 'end' && !(a.at >= 0 && a.st === 'offer') ? { ic: 'x', t: a.at < 0 ? '不投了，删除这个岗位工作区' : '撤回投递', do: () => (a.at < 0 ? JP.confirm({ title: '删除这个岗位工作区', body: '定制简历和匹配分析会一起删除，项目经历不受影响。', ok: '删除', k: 'd', on: () => { A.appDrop(id); JP.go('/s/apps'); } }) : WS.withdraw(a, () => JP.go('/s/apps'))) } : null]);
    const C = !step ? Overview : step === 'match' ? Match : step === 'submit' ? Submit : step === 'prep' ? WS.Prep : step === 'review' ? WS.Review : null;
    const pendSupp = (a.supp || []).filter(x => !x.sent && !x.skip);
    return html`<header class="ws-h">
      <div class="ws-t"><a class="ibtn" onClick=${() => JP.go(base)} aria-label="返回"><${Ic} n="arrow-left" /></a><${Logo} co=${a.co} s="s" /><h1>${L.co(a.co).name} · ${job.short || job.title}</h1>
        <${Tag} c=${i.cls === 'you' ? 'lemon' : i.cls === 'offer' ? 'mint' : i.cls === 'end' ? 'plain' : 'sky'}>${i.label}<//><span class="sm mut nw">${i.note}</span>
        <div class="acts"><select class="sel inp s" style="width:152px" aria-label="切换其他投递" value=${id} onChange=${e => JP.go('/s/apps/' + e.target.value + (step ? '/' + step : '') + '?detail=1')}>${L.appsSorted().map(x => html`<option value=${x.id}>${L.co(x.co).name} · ${L.appInfo(x).label}</option>`)}</select><${Btn} s="s" k="f" ic="briefcase" on=${() => JP.drawer(JdDrawer, { id: job.id })}>查看 JD<//><button type="button" class="ibtn" aria-label="更多" onClick=${more}><${Ic} n="dots-three" /></button></div></div>
      <nav class="stepper"><a class=${cls('ov', !step && 'on')} onClick=${() => JP.go(base + '?detail=1')}><${Ic} n="flow-arrow" c="m" />总览</a>
        ${steps.map((s, n) => html`${n ? html`<span class="sep"></span>` : null}<a class=${cls(s.st, step === s.k && 'on')} onClick=${() => JP.go(base + '/' + s.k + '?detail=1')}><i>${s.st === 'done' ? html`<${Ic} n="check" c="s" />` : n + 1}</i>${s.t}</a>`)}</nav>
    </header>
    ${a.st === 'check' && a.mail ? html`<div class="ws-alert"><${Tag} c="lemon">结果邮件待核实<//><span class="sm grow">发件地址 <b class="mono">${a.mail.from}</b>（历史来自 ${a.mail.usual}）：${a.mail.sub}</span><${Btn} s="xs" k="p" on=${() => { A.verifyMail(a.id, true); JP.toast('已记为未通过'); }}>记为未通过<//><${Btn} s="xs" on=${() => { A.verifyMail(a.id, false); JP.toast('已忽略继续等'); }}>继续等待<//></div>` : null}
    ${pendSupp.length ? html`<div class="ws-alert"><${Tag} c="mint">补充材料<//><span class="sm grow">新补了 ${pendSupp.length} 条材料（${pendSupp.map(x => x.name).join('、')}），是否同步给${L.co(a.co).name}？</span><${Btn} s="xs" k="p" on=${() => { A.suppSend(a.id, true); JP.toast('已同步'); }}>同步给对方<//><${Btn} s="xs" on=${() => A.suppSend(a.id, false)}>取消同步<//></div>` : null}
    ${step === 'resume' ? html`<${JP.UI.ResumeEditor} key=${rid} rid=${rid} appId=${id} pick=${v => JP.go(base + '/resume?detail=1&v=' + v, true)} onLocked=${() => { if (a.resume === rid && a.at < 0) JP.go(base + '/submit?detail=1'); }} />` : C ? html`<${C} a=${a} />` : html`<${Empty} t="没有这一步" />`}`;
  };
  JP.UI.ApplicationDetail = Ws;
  JP.UI.ApplicationMatch = Match;
  JP.UI.ApplicationSubmit = Submit;
  const SUG = { '': ['下一步该做什么', '帮我准备这家的面试'], match: ['哪条最该补', '帮我找这句话的材料'], resume: ['按 JD 调整项目顺序', '选择要突出的能力', '检查一下还差什么', '帮我找这句话的材料'], submit: ['检查一下还差什么'], prep: ['出几道题练练', '写一段自我介绍'], review: ['下一步该做什么'] };
  const ctxOf = (p, q) => { const a = L.app(p.id); if (!a) return { key: 'apps' }; const job = L.job(a.jobId), step = p.step || ''; return { key: 'app:' + p.id, appId: p.id, jobId: a.jobId, step, rid: step === 'resume' && q.v && L.resume(q.v)?.base === L.resume(a.resume)?.base ? q.v : a.resume, label: L.co(a.co).name + ' · ' + (job.short || job.title), sug: SUG[step] || SUG[''], hello: '关于这个岗位，有什么要我做的' }; };
  JP.page('s/apps/:id/:step', JP.UI.ApplicationDesk, { asst: true, ctx: ctxOf });
  JP.page('s/apps/:id', JP.UI.ApplicationDesk, { asst: false, ctx: ctxOf });

  JP.skill({ id: 'ws.next', side: 's', when: c => !!c.appId, m: /下一步|该做什么|接下来|怎么推进/, run: ctx => ({ steps: ['看这个岗位的五个步骤各到哪了'], done: () => { const a = L.app(ctx.appId), n = L.wsNext(a), st = L.wsSteps(a);
    return { text: n ? '现在该做的是「' + n.t + '」：' + (n.hint || n.sub || n.out) + '。' : a.st === 'end' ? '这个岗位的流程已经结束了。可以看看复盘，把经验带到别的岗位。' : '现在没有要你处理的，在等对方。', card: { title: '五个步骤', items: st.map(x => ({ k: JP.WS_ST[x.st], t: x.t + '：' + x.out })) }, acts: n ? [{ t: '去' + n.t, go: '/s/apps/' + a.id + '/' + n.k, pri: true }] : [] }; } }) });
  JP.skill({ id: 'ws.gap', side: 's', when: c => !!c.appId, m: /最该补|先补|差什么|短板|哪条/, run: ctx => ({ steps: ['读取匹配分析', '按任职要求的重要程度排'], done: () => { const a = L.app(ctx.appId), rows = L.matchOf(L.job(a.jobId), L.myClaims()).filter(r => r.st !== 'ok').sort((x, y) => y.req.w - x.req.w || ({ self: 0, none: 1, check: 2 })[x.st] - ({ self: 0, none: 1, check: 2 })[y.st]);
    if (!rows.length) return { text: '每条任职要求都有材料证明，没有要补的。' };
    const r = rows[0], h = r.hit[0];
    return { text: '最该先处理的是第 ' + (r.i + 1) + ' 条「' + r.req.text + '」，现在是' + JP.EV[r.st].t + '。' + (r.st === 'self' ? '你写的是「' + JP.cut(h.text, 24) + '」，补一份材料就能变成有材料证明。' : r.st === 'check' ? '这条靠面试核实，建议先练一次。' : '项目经历里没有相关内容。'), acts: r.st === 'self' ? [{ t: '查找材料', run: 'send', arg: '帮我找这句话的材料', pri: true }] : r.st === 'check' ? [{ t: '模拟面试', run: 'mockStart', arg: a.id, pri: true }] : [{ t: '去项目经历', go: '/s/resume?tab=exp' }] }; } }) });
})();
