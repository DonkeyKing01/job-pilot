/* JobPilot 原型 · 求职者端 · 简历编辑器。岗位工作区的「定制简历」和简历页的通用版都用它。
   左边和助手说，右边直接改；助手的修改标在原文上，逐条采纳、拒绝或自己改；每句话标明有没有材料证明。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useEffect, useRef } = JP, L = JP.L, A = JP.A, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Drawer, Modal, EditLine, Empty } = JP.UI;

  const BulletEdit = ({ v, on, off }) => { const [t, setT] = useState(v), ref = useRef();
    useEffect(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); el.style.height = el.scrollHeight + 'px'; } }, []);
    return html`<textarea ref=${ref} rows="1" value=${t} onInput=${e => { setT(e.target.value); e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }} onBlur=${() => on(t)} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); on(t); } if (e.key === 'Escape') off(); }}></textarea>`; };
  const Chg = ({ p, rid, children, label, onSelf }) => html`<div class="chg"><small><${Ic} n="sparkle" c="s" />${label}</small>${children}${p.why ? html`<p class="why-t">${p.why}</p>` : null}
    <div class="row"><${Btn} s="xs" k="p" on=${() => A.rAccept(rid, p.id)}>采纳<//><${Btn} s="xs" on=${() => A.rReject(rid, p.id)}>拒绝<//>${onSelf ? html`<${Btn} s="xs" on=${onSelf}>手动编辑<//>` : null}</div></div>`;

  /* 简历抬头：联系方式、求职意向，加上作品集里填的链接 */
  const Meta = ({ p }) => html`<p class="rs-meta"><span>${p.phone}</span><span>${p.mail}</span><span>现居${p.city}</span><span>求职意向：${p.want.dir}</span>${(JP.S.links || []).map(x => html`<span>${x.t}：${x.u}</span>`)}</p>`;
  /* 导出用的干净版面：只有确认过的内容，不带材料标记和没处理的修改 */
  const CleanPaper = ({ rid }) => { const r = L.resume(rid), p = JP.S.profile; if (!r) return null;
    const Sec = (kind, t) => { const xs = r.items.map(it => ({ it, e: L.exp(it.exp) })).filter(x => x.e && (kind === 'intern') === (x.e.kind === 'intern')); return xs.length ? html`<section class="rs-sec"><h3>${t}</h3>${xs.map(x => html`<div class="rs-item"><div class="rs-it"><b>${x.e.name}</b><span>${x.e.role}</span><span class="r">${x.e.time}</span></div><ul class="rs-b">${x.it.bullets.map(b => html`<li>${L.bullet(r, b).text}</li>`)}</ul></div>`)}</section>` : null; };
    return html`<article class="paper view"><h2 class="rs-name">${p.name}</h2><${Meta} p=${p} />
      <section class="rs-sec"><h3>教育经历</h3>${p.edu.map(e => html`<div class="rs-item"><div class="rs-it"><b>${e.school}</b><span>${e.major} · ${e.deg}</span><span class="r">${e.time}</span></div><p class="ink2">${e.note}</p></div>`)}</section>
      ${Sec('intern', '实习经历')}${Sec('proj', '项目经历')}<section class="rs-sec"><h3>专业技能</h3><p class="mt8">${r.skills}</p></section></article>`; };
  JP.UI.CleanPaper = CleanPaper;
  JP.printResume = rid => { const r = L.resume(rid); if (!r) return; if (r.pending.length) JP.toast('还有 ' + r.pending.length + ' 处修改没确认，导出的是已确认的内容'); JP.ui(u => { u.print = rid; }); setTimeout(() => window.print(), 300); };
  window.addEventListener('afterprint', () => JP.ui(u => { u.print = null; }));

  const VersDrawer = ({ rid, pick }) => { const r = L.resume(rid), vs = L.versOf(r.base);
    const diff = (a, b) => { const ta = [], tb = []; a.items.forEach(it => it.bullets.forEach(x => ta.push(L.bullet(a, x).text))); b.items.forEach(it => it.bullets.forEach(x => tb.push(L.bullet(b, x).text))); return { add: ta.filter(x => !tb.includes(x)), del: tb.filter(x => !ta.includes(x)) }; };
    return html`<${Drawer} title="版本记录" sub=${r.name}>${vs.map((v, i) => { const prev = vs[i + 1], d = prev ? diff(v, prev) : null; return html`<div class="card pad-s" style="margin-top:${i ? 12 : 0}px"><div class="row"><b>第 ${v.n} 版</b><${Tag} c=${v.locked ? 'mint' : 'lemon'}>${v.locked ? '已定稿' : '未定稿'}<//>${v.id === rid ? html`<${Tag} c="plain">正在看<//>` : null}<span class="sp"></span><span class="sm mut">${JP.fmt.ago(v.at)}</span></div>
      ${v.log ? html`<p class="sm ink2 mt8">${v.log}</p>` : null}
      ${d && (d.add.length || d.del.length) ? html`<div class="sm mt8">${d.add.map(x => html`<p><ins style="text-decoration:none;background:var(--mint-2)">加：${x}</ins></p>`)}${d.del.map(x => html`<p class="mut"><del>删：${x}</del></p>`)}</div>` : d ? html`<p class="sm mut mt8">和第 ${prev.n} 版相比，只调整了顺序或措辞。</p>` : null}
      ${v.id !== rid ? html`<p class="mt8"><${Btn} s="s" on=${() => { JP.close(); pick(v.id); }}>查看这一版<//></p>` : null}</div>`; })}<//>`; };

  const BackupDialog = ({ rid, onRestore }) => {
    const r = L.resume(rid), history = JP.ResumeHistory.list(rid), [selected, setSelected] = useState(history[0]?.id);
    const item = history.find(x => x.id === selected);
    if (!r || !item) return null;
    const restore = () => {
      const next = JP.ResumeHistory.restore(rid, item.id);
      if (!next) return;
      JP.close();
      if (onRestore) onRestore(next);
      JP.toast('已恢复为第 ' + L.resume(next).n + ' 版草稿');
    };
    return html`<${JP.UI.Modal} title=${'恢复备份 · ' + r.name} foot=${html`
      <${Btn} k="p" on=${restore}>${r.locked ? '恢复为新版本' : '恢复这份草稿'}<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <select class="sel" aria-label="选择备份" value=${selected} onChange=${e => setSelected(e.target.value)}>
        ${history.map((snap, i) => html`<option value=${snap.id}>${'#' + (history.length - i) + '　' + JP.fmt.md(snap.at) + ' ' + JP.fmt.hm(snap.at) + '　' + snap.label + '前'}</option>`)}
      </select>
      <p class="sm mut mt12">${r.locked ? '另存为草稿，保留已定稿和已投递的版本。' : '恢复前会备份当前内容，随时可以换回。'}</p>
      ${item.data.items.map(it => html`<section class="mt16"><b>${L.exp(it.exp)?.name || '已删除的项目'}</b>
        ${it.bullets.map(b => html`<p class="mt4 sm">${b.t}</p>`)}</section>`)}
      <p class="mt12 sm">${item.data.skills}</p>
      ${item.data.pending.length > 0 && html`<p class="mt12 sm mut">${item.data.pending.length} 处助手建议待确认</p>`}
    <//>`;
  };
  const HireVersions = ({ rid, onRestore, compact }) => {
    const r = L.resume(rid);
    if (!r) return null;
    const sent = JP.S.apps.some(a => a.at >= 0 && a.resume === rid), count = r.backups?.length || 0;
    return html`<div class="hire-versions">
      ${!compact && html`<b>第 ${r.n} 版 · ${sent ? '已投递' : r.locked ? '已定稿' : '草稿'}</b>`}
      ${!r.locked && html`<span class="sm mut">修改前自动备份</span>`}
      ${count > 0 && html`<${Btn} s="s" on=${() => JP.modal(BackupDialog, { rid, onRestore })}>恢复备份 (${count})<//>`}
    </div>`;
  };
  JP.UI.HireVersions = HireVersions;

  const ResumeEditor = ({ rid, appId, pick, onLocked }) => {
    const r = L.resume(rid), s = JP.S, p = s.profile, app = appId && L.app(appId), job = app && L.job(app.jobId), ro = r.locked, sent = app && app.at >= 0;
    const [ed, setEd] = useState(null), [hi, setHi] = useState(-1), [drag, setDrag] = useState(null), [over, setOver] = useState(null);
    const cover = job ? L.resumeCover(r, job) : null, hiSet = hi >= 0 && cover ? cover[hi].hit.map(h => h.id) : [];
    const pend = k => r.pending.filter(k);
    const sec = kind => r.items.map((it, i) => ({ it, i, e: L.exp(it.exp) })).filter(x => x.e && (kind === 'intern') === (x.e.kind === 'intern'));
    const addMenu = (ev, it) => { const un = L.unusedClaims(r, it.exp); JP.menuList(ev, un.map(c => ({ t: JP.cut(c.text, 30), sub: JP.EV[c.ev].t, do: () => A.rBulletAdd(rid, it.exp, c.id) })).concat(un.length ? ['-'] : [], [{ ic: 'pencil-simple', t: '自己写一句', sub: '会标成仅本人描述', do: () => { const id = A.rBulletAdd(rid, it.exp, null, ''); setEd(id); } }]), '从这段经历里选'); };
    const expMenu = ev => { const have = r.items.map(x => x.exp), left = s.exps.filter(e => !have.includes(e.id) && e.claims.some(c => c.ok)); JP.menuList(ev, left.length ? left.map(e => ({ t: e.name, sub: e.type + (job ? ' · 对得上 ' + L.expRel(e, job) + ' 条任职要求' : ''), do: () => A.rItemAdd(rid, e.id) })) : [{ t: '经历都已经写进来了', do: () => {} }], '添加经历'); };
    const lock = () => JP.confirm({ title: '把第 ' + r.n + ' 版定稿', body: (r.pending.length ? '还有 ' + r.pending.length + ' 处助手的修改没有处理，定稿时会放弃这些修改。\n' : '') + '定稿后这一版不能再改，投递时用的就是它。之后想改，可以另出一版。', ok: '定稿', out: false, on: () => { A.rLock(rid); JP.toast('第 ' + r.n + ' 版已定稿'); if (onLocked) onLocked(); } });
    const Bullet = ({ b, it }) => { const v = L.bullet(r, b), pe = pend(x => x.bid === b.id)[0];
      if (ed === b.id) return html`<li key=${b.id}><${BulletEdit} v=${pe && pe.kind === 'edit' ? pe.after : v.text} on=${t => { setEd(null); if (!t.trim()) A.rBulletDel(rid, b.id); else A.rBullet(rid, b.id, t); }} off=${() => { setEd(null); if (!v.text) A.rBulletDel(rid, b.id); }} /></li>`;
      if (pe && pe.kind === 'edit') { const nc = pe.c ? L.claim(pe.c) : null; return html`<li key=${b.id} class="chg-li"><${Chg} p=${pe} rid=${rid} label="助手建议改这一句" onSelf=${() => setEd(b.id)}><p><del>${pe.before}</del></p><p><ins>${nc ? nc.c.text : pe.after}</ins>${nc ? html`<${Ev} s=${nc.c.ev} on=${() => JP.showSrc(nc.c.id)} />` : null}</p><//></li>`; }
      if (pe && pe.kind === 'del') return html`<li key=${b.id} class="chg-li"><${Chg} p=${pe} rid=${rid} label="助手建议删掉这一句"><p><del>${v.text}</del></p><//></li>`;
      return html`<li key=${b.id} class=${cls(!ro && 'ed', hiSet.includes(b.id) && 'hl')} onClick=${() => !ro && setEd(b.id)}>${v.text}<${Ev} s=${v.ev} on=${e => { e.stopPropagation(); if (v.claim) JP.showSrc(v.claim.id); else JP.toast('这句是你自己写的，没有关联项目经历里的材料'); }} />
        ${!ro ? html`<span class="tools" onClick=${e => e.stopPropagation()}><button type="button" class="tip" data-tip="让助手改这句" aria-label="让助手改这句" onClick=${() => { JP.openAsst(); JP.ask(JP.ctx, '改写这一句：' + v.text); }}><${Ic} n="sparkle" /></button><button type="button" class="tip" data-tip="删除" aria-label="删除" onClick=${() => A.rBulletDel(rid, b.id)}><${Ic} n="trash" /></button></span>` : null}</li>`; };
    const Item = ({ x, n }) => { const { it, i, e } = x, mv = pend(q => q.kind === 'move' && q.exp === it.exp)[0], dp = pend(q => q.kind === 'drop' && q.exp === it.exp)[0], adds = pend(q => q.kind === 'add' && q.exp === it.exp);
      return html`<div key=${it.exp} class=${cls('rs-item', drag === it.exp && 'drag', over === it.exp && drag && drag !== it.exp && 'over')} draggable=${!ro} onDragStart=${ev => { setDrag(it.exp); ev.dataTransfer.effectAllowed = 'move'; }} onDragEnd=${() => { setDrag(null); setOver(null); }} onDragOver=${ev => { if (drag) { ev.preventDefault(); setOver(it.exp); } }} onDrop=${ev => { ev.preventDefault(); if (drag && drag !== it.exp) A.rMove(rid, drag, i); setDrag(null); setOver(null); }}>
        ${mv ? html`<${Chg} p=${mv} rid=${rid} label="助手建议调整顺序"><p>把这段经历排到「${(L.exp((r.items[mv.to] || it).exp) || e).name}」前面。</p><//>` : null}
        ${dp ? html`<${Chg} p=${dp} rid=${rid} label="助手建议去掉这段经历"><p><del>${e.name}</del></p><//>` : null}
        <div class="rs-it">${!ro ? html`<${Ic} n="dots-six-vertical" c="hand" />` : null}<b>${e.name}</b><span>${e.role}</span><span class="r">${e.time}</span>
          ${!ro ? html`<span class="it-tools"><button type="button" class="ibtn tip" data-tip="上移" aria-label="上移" onClick=${() => A.rMove(rid, it.exp, i - 1)}><${Ic} n="arrow-up" c="s" /></button><button type="button" class="ibtn tip" data-tip="下移" aria-label="下移" onClick=${() => A.rMove(rid, it.exp, i + 1)}><${Ic} n="arrow-down" c="s" /></button><button type="button" class="ibtn tip" data-tip="去掉这段经历" aria-label="去掉这段经历" onClick=${() => A.rItemDel(rid, it.exp)}><${Ic} n="x" c="s" /></button></span>` : null}</div>
        <ul class="rs-b">${it.bullets.map(b => Bullet({ b, it }))}
          ${adds.map(a => { const nc = a.c ? L.claim(a.c) : null; return html`<li class="chg-li"><${Chg} p=${a} rid=${rid} label="助手建议加一句"><p><ins>${nc ? nc.c.text : a.after}</ins>${nc ? html`<${Ev} s=${nc.c.ev} on=${() => JP.showSrc(nc.c.id)} />` : null}</p><//></li>`; })}</ul>
        ${!ro ? html`<button type="button" class="addline" onClick=${ev => addMenu(ev, it)}><${Ic} n="plus" c="s" />添加描述</button>` : null}</div>`; };
    const Sec = ({ kind, t }) => { const xs = sec(kind), newItems = pend(q => q.kind === 'addItem' && ((L.exp(q.exp) || {}).kind === 'intern') === (kind === 'intern'));
      if (!xs.length && !newItems.length && ro) return null;
      return html`<section class="rs-sec"><h3>${t}${!ro && kind !== 'intern' ? html`<span class="r"><button type="button" class="addline" style="margin:0" onClick=${expMenu}><${Ic} n="plus" c="s" />添加经历</button></span>` : null}</h3>
        ${xs.map((x, n) => Item({ x, n: n + 1 }))}
        ${newItems.map(q => { const e = L.exp(q.exp); return html`<div class="rs-item"><${Chg} p=${q} rid=${rid} label=${'助手建议加上「' + e.name + '」'}>${q.bullets.map(c => html`<p><ins>${L.claim(c).c.text}</ins></p>`)}<//></div>`; })}
        ${!xs.length && !newItems.length ? html`<p class="mut sm mt8">这一栏还没有内容。</p>` : null}</section>`; };
    return html`<div class="ws-b">
      <div class="toolbar"><button type="button" class="btn btn-s btn-f" onClick=${e => JP.menuList(e, L.versOf(r.base).map(v => ({ t: '第 ' + v.n + ' 版', sub: (v.locked ? '已定稿' : '未定稿') + ' · ' + JP.fmt.ago(v.at), on: v.id === rid, do: () => pick(v.id) })), r.name)}>第 ${r.n} 版<${Ic} n="caret-down" c="s" /></button>
        <${Tag} c=${ro ? 'mint' : 'lemon'}>${ro ? (sent && app.resume === rid ? '已投递的版本' : '已定稿') : '未定稿'}<//><span class="meta">${ro ? JP.fmt.agoX(r.at) + '定稿，不能再改' : '改动自动保存 · ' + JP.fmt.ago(r.at)}</span>
        <${HireVersions} rid=${rid} compact=${true} onRestore=${pick} /><span class="sp"></span>
        ${r.pending.length ? html`<span class="b nw">${r.pending.length} 处修改等你确认</span><${Btn} s="s" on=${() => A.rAcceptAll(rid)}>全部采纳<//><span class="vsep"></span>` : null}
        <${Btn} s="s" k="f" ic="clock-counter-clockwise" on=${() => JP.drawer(VersDrawer, { rid, pick })}>版本记录<//><${Btn} s="s" k="f" ic="download-simple" on=${() => JP.printResume(rid)}>导出 PDF<//>
        ${ro ? html`<${Btn} s="s" ic="copy" on=${() => { const id = A.rNew(rid); pick(id); JP.toast('已复制出第 ' + L.resume(id).n + ' 版，可以继续改'); }}>创建新版本<//>` : html`<${Btn} s="s" k="p" ic="seal-check" on=${lock}>定稿<//>`}</div>
      <div class="desk"><article class=${cls('paper', ro && 'view')}>
        <h2 class="rs-name">${p.name}</h2><${Meta} p=${p} />
        <section class="rs-sec"><h3>教育经历</h3>${p.edu.map(e => html`<div class="rs-item"><div class="rs-it"><b>${e.school}</b><span>${e.major} · ${e.deg}</span><span class="r">${e.time}</span></div><p class="ink2" style="padding-left:0">${e.note}</p></div>`)}</section>
        ${Sec({ kind: 'intern', t: '实习经历' })}${Sec({ kind: 'proj', t: '项目经历' })}
        <section class="rs-sec"><h3>专业技能</h3><p class="mt8">${ro ? r.skills : html`<${EditLine} v=${r.skills} on=${t => A.rSkills(rid, t)} ph="写上你熟悉的语言、框架和工具" />`}</p></section>
      </article>
      ${cover ? html`<aside class="cover"><h4>任职要求写到了几条</h4><ol>${cover.map((c, i) => html`<li class=${c.hit.length ? 'in' : ''} onMouseEnter=${() => setHi(i)} onMouseLeave=${() => setHi(-1)}><i>${c.hit.length ? html`<${Ic} n="check" />` : null}</i><span>${c.req.text}<br /><span class="mut">${c.hit.length ? '简历里有 ' + c.hit.length + ' 句相关，' + JP.EV[c.st].t : '简历里还没写到'}</span></span></li>`)}</ol><p class="sm mut mt12">鼠标移到一条要求上，左边会标出对应的句子。</p></aside>` : null}</div>
    </div>`;
  };
  JP.UI.ResumeEditor = ResumeEditor;

  /* ── 简历相关的助手技能。只挑已经确认过的经历，不替你编内容。 ───────────── */
  const KEY_OF = [[/性能|延迟|快/, 'perf'], [/分布式|一致|幂等|限流/, 'dist'], [/数据库|SQL|索引|查询/i, 'sql'], [/协作|沟通|团队/, 'collab'], [/设计|方案/, 'design'], [/支付|交易|对账/, 'pay'], [/测试/, 'test'], [/Go|Java/i, 'go'], [/开源/, 'oss']];
  const inResume = c => !!c.rid && !L.resume(c.rid).locked;
  const usedIn = r => { const u = {}; r.items.forEach(it => it.bullets.forEach(b => { if (b.c) u[b.c] = 1; })); return u; };
  JP.skill({ id: 'r.order', side: 's', when: inResume, m: /顺序|排序|往前|靠前/, run: ctx => { const r = L.resume(ctx.rid), job = ctx.jobId && L.job(ctx.jobId);
    if (!job) return { steps: [], done: () => ({ text: '通用版没有对应的职位，顺序可以直接拖动经历来调整。' }) };
    return { steps: ['读取 ' + job.reqs.length + ' 条任职要求', '看每段经历对得上几条'], done: () => {
      const list = []; ['intern', 'proj'].forEach(kind => { const xs = r.items.map((it, i) => ({ it, i, e: L.exp(it.exp) })).filter(x => x.e && (x.e.kind === 'intern') === (kind === 'intern')); const best = xs.slice().sort((a, b) => L.expRel(b.e, job) - L.expRel(a.e, job)); best.forEach((x, n) => { if (list.length < 2 && xs[n] && x.it.exp !== xs[n].it.exp && L.expRel(x.e, job) > L.expRel(xs[n].e, job) && !r.pending.some(p => p.kind === 'move' && p.exp === x.it.exp)) list.push({ kind: 'move', exp: x.it.exp, to: xs[n].i, why: '「' + x.e.name + '」对得上 ' + L.expRel(x.e, job) + ' 条任职要求，比排在它前面的多。' }); }); });
      if (!list.length) return { text: '现在的顺序已经是按和任职要求的相关程度排的，不用调。' };
      A.rPropose(ctx.rid, list); return { text: '建议调整 ' + list.length + ' 处顺序，已经标在简历上，你确认一下。' };
    } }; } });
  JP.skill({ id: 'r.focus', side: 's', when: inResume, m: /突出|强调|重点写|多写/, run: (ctx, text) => { const k = (KEY_OF.find(x => x[0].test(text)) || [])[1], r = L.resume(ctx.rid);
    if (!k) return { steps: [], done: () => ({ text: '想突出哪方面？比如「突出性能优化」「突出分布式」。' }) };
    return { steps: ['在项目经历里找「' + JP.SK[k] + '」相关的内容', '对照这版简历已经写了哪些'], done: () => {
      const used = usedIn(r), have = r.items.map(x => x.exp), cand = L.myClaims().filter(c => c.tags.includes(k) && !used[c.id] && !r.pending.some(p => p.c === c.id));
      if (!cand.length) { const n = L.myClaims().filter(c => c.tags.includes(k)).length; return { text: n ? '项目经历里「' + JP.SK[k] + '」相关的 ' + n + ' 条已经都写进这版简历了。' : '项目经历里还没有「' + JP.SK[k] + '」相关的内容。这部分我不能替你编，需要你先在项目经历里补上。', acts: n ? [] : [{ t: '去项目经历', go: '/s/resume?tab=exp' }] }; }
      const list = cand.slice(0, 2).map(c => { const it = r.items.find(x => x.exp === c.exp), vague = it && it.bullets.find(b => !b.c && !r.pending.some(p => p.bid === b.id));
        if (!have.includes(c.exp)) return { kind: 'addItem', exp: c.exp, bullets: [c.id], why: '这段经历里有「' + JP.SK[k] + '」相关的内容，这版简历还没写。' };
        return vague ? { kind: 'edit', bid: vague.id, c: c.id, before: vague.t, after: c.text, why: '原来这句比较笼统，换成了项目经历里有具体内容的那条。' } : { kind: 'add', exp: c.exp, c: c.id, why: '项目经历里有这条，和「' + JP.SK[k] + '」直接相关。' }; });
      A.rPropose(ctx.rid, list);
      const self = cand.slice(0, 2).filter(c => c.ev === 'self');
      return { text: '加了 ' + list.length + ' 处和「' + JP.SK[k] + '」相关的修改，标在简历上了。' + (self.length ? '其中 ' + self.length + ' 条目前只有本人描述，面试时可能被追问。' : ''), acts: self.length ? [{ t: '查找材料', run: 'send', arg: '帮我找这句话的材料' }] : [] };
    } }; } });
  JP.skill({ id: 'r.short', side: 's', when: inResume, m: /压缩|精简|一页|太长|删/, run: ctx => { const r = L.resume(ctx.rid), job = ctx.jobId && L.job(ctx.jobId);
    return { steps: ['统计这版简历的长度', job ? '找出和任职要求关系不大的句子' : '找出重复或笼统的句子'], done: () => {
      const ks = job ? [].concat.apply([], job.reqs.map(q => L.keysOf(q.key))) : [], list = [];
      r.items.forEach(it => it.bullets.forEach(b => { const v = L.bullet(r, b); if (list.length < 3 && it.bullets.length > 2 && !r.pending.some(p => p.bid === b.id) && (job ? !v.tags.some(t => ks.includes(t)) : !b.c)) list.push({ kind: 'del', bid: b.id, why: job ? '这句和 ' + job.reqs.length + ' 条任职要求都对不上。' : '这句没有关联项目经历，内容也比较笼统。' }); }));
      if (!list.length) return { text: '现在共 ' + L.resumeCount(r) + ' 句，每句都对得上任职要求，没有明显可以删的。' };
      A.rPropose(ctx.rid, list); return { text: '现在共 ' + L.resumeCount(r) + ' 句。建议删掉 ' + list.length + ' 句，已经标出来了，逐条确认就行。' };
    } }; } });
  JP.skill({ id: 'r.rewrite', side: 's', when: inResume, m: /改写|改一下|润色|优化一下|具体/, run: (ctx, text) => { const r = L.resume(ctx.rid), m = /改写这一句：(.+)$/.exec(text);
    return { steps: ['读取这句话所在的经历', '在已确认的项目经历里找更具体的说法'], done: () => {
      let target = null; r.items.forEach(it => it.bullets.forEach(b => { const v = L.bullet(r, b); if (!target && (m ? v.text === m[1] : !b.c) && !r.pending.some(p => p.bid === b.id)) target = { it, b, v }; }));
      if (!target) return { text: '这版里的句子都来自你确认过的项目经历。想改哪句可以直接点那句话改，或者告诉我想突出什么。' };
      const used = usedIn(r), tags = target.v.tags.length ? target.v.tags : A.guessTags(target.v.text), alt = L.exp(target.it.exp).claims.filter(c => c.ok && !used[c.id] && (!tags.length || c.tags.some(t => tags.includes(t))))[0];
      if (!alt) return { text: '「' + JP.cut(target.v.text, 20) + '」这句，项目经历里没有更具体的内容可以换。我不能替你编数据。你可以直接点这句话自己改，或者先去项目经历里补充。', acts: [{ t: '去项目经历', go: '/s/resume/exp/' + target.it.exp }] };
      A.rPropose(ctx.rid, [{ kind: 'edit', bid: target.b.id, c: alt.id, before: target.v.text, after: alt.text, why: '换成了项目经历里更具体的一条。' }]);
      return { text: '改好了，标在简历上了。' + (alt.ev === 'self' ? '新的这句目前只有本人描述，没有材料。' : '新的这句有材料证明。') };
    } }; } });
  JP.skill({ id: 'r.check', side: 's', when: c => !!c.rid, m: /检查|能不能投|定稿|还差/, run: ctx => { const r = L.resume(ctx.rid), job = ctx.jobId && L.job(ctx.jobId);
    return { steps: ['检查没处理的修改', '逐句核对有没有材料', job ? '对照任职要求' : '检查篇幅'], done: () => {
      let self = 0; r.items.forEach(it => it.bullets.forEach(b => { if (L.bullet(r, b).ev === 'self') self++; }));
      const cov = job ? L.resumeCover(r, job) : [], miss = cov.filter(c => !c.hit.length), items = [];
      if (r.pending.length) items.push({ t: '还有 ' + r.pending.length + ' 处修改没确认' });
      if (self) items.push({ t: self + ' 句只有本人描述，面试时可能被追问' });
      miss.forEach(c => items.push({ t: '没写到：' + c.req.text }));
      return { text: items.length ? '看了一遍，有 ' + items.length + ' 点要留意：' : '看了一遍，没有问题，可以定稿。', card: items.length ? { items } : null };
    } }; } });
  /* 给只有本人描述的经历找材料：先看连接的代码仓库里有没有没导入的文件 */
  JP.skill({ id: 'r.evidence', side: 's', when: c => !!c.rid || !!c.expId || !!c.appId, m: /找.*材料|补.*材料|有没有材料/, run: ctx => {
    const r = ctx.rid && L.resume(ctx.rid), ids = r ? Object.keys(usedIn(r)).concat(r.pending.map(p => p.c).filter(Boolean)) : ctx.expId ? L.exp(ctx.expId).claims.map(c => c.id) : L.myClaims().map(c => c.id);
    const xs = ids.map(id => L.claim(id)).filter(x => x && x.c.ev === 'self'), hit = xs.find(x => x.e.repo && x.e.repo.more.length);
    return { steps: ['找出只有本人描述的句子', '查看已连接的代码仓库'].concat(hit ? ['在 ' + hit.e.repo.name + ' 里找到没导入的文件'] : []), done: () => {
      if (!xs.length) return { text: '这里的句子都有材料了。' };
      if (!hit) return { text: '有 ' + xs.length + ' 句只有本人描述，代码仓库里没找到对应的文件。如果你手上有材料，可以上传；公司内部的数据带不出来的，面试时讲清楚就行。', acts: [{ t: '上传材料', run: 'addEvidence', arg: xs[0].c.id }] };
      const f = hit.e.repo.more[0];
      return { text: '「' + JP.cut(hit.c.text, 26) + '」这句，仓库的 ' + f.name + ' 尚未导入。要将这份材料关联到该描述吗？', acts: [{ t: '关联材料', run: 'repoEvidence', arg: { claim: hit.c.id, file: f.id }, pri: true, once: true }, { t: '取消', run: 'noop', once: true }] };
    } }; } });
  JP.RUN.addEvidence = id => JP.UI.addEvidence(id);
  JP.RUN.repoEvidence = (arg, ctx) => { A.evidenceFromRepo(arg.claim, arg.file); const x = L.claim(arg.claim), say = ctx.say || (o=>JP.aiSay(JP.me.id+'|'+ctx.key,o));
    if (x?.c.src?.f !== arg.file) return say({ text: '未匹配到这条描述，请核对材料或选择其他文件。' });
    say({ text: '已关联材料。' + (x.c.fix ? x.c.fix.why + '要按材料改吗？' : ''), acts: x.c.fix ? [{ t: '采纳修改', run: 'claimFix', arg: { id: arg.claim, yes: true }, pri: true, once: true }, { t: '保持原样', run: 'claimFix', arg: { id: arg.claim, yes: false }, once: true }] : null }); };
  JP.RUN.claimFix = arg => { A.claimFix(arg.id, arg.yes); JP.toast(arg.yes ? '已按材料修改，用到这句的简历会一起更新' : '保持原样'); };
})();
