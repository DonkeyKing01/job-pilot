/* JobPilot 企业端：个人工作台、岗位工作区、流程配置、入职培养、协作权限。
   与原招聘引擎共用岗位和候选人。新增配置保存在 ent.company；AI 搭建为本地规则演示。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L;
  const { Page, PageHead, Btn, Tag, Ic, Hd, Input, Area, Sel, Field, Chk, Modal, Drawer, Empty } = JP.UI;
  const clone = x => JSON.parse(JSON.stringify(x));
  const stages = () => [
    { id: 'screen', name: 'HR 初筛', owner: 'hr', input: '简历、岗位条件', output: '条件核对与待验证问题', gate: '确认符合岗位基本条件', kind: '人工确认' },
    { id: 'mgr', name: '负责人复核', owner: 'mgr', input: '能力证据、初筛疑问', output: '验证重点', gate: '确认进入能力验证', kind: '人工确认' },
    { id: 'ai', name: 'AI 能力验证', owner: 'itv', input: '岗位标准、能力证据', output: '回答记录、能力报告', gate: '面试官复核方案与报告', kind: 'AI 处理' },
    { id: 'r2', name: '业务面试', owner: 'itv', input: '验证报告、待追问问题', output: '评分与评价依据', gate: '提交面试评价', kind: '人工确认' },
    { id: 'hr', name: 'HR 终面', owner: 'hr', input: '业务评价、到岗意向', output: '录用条件与建议', gate: '负责人确认用人决定', kind: '人工确认' },
    { id: 'offer', name: '录用与培养交接', owner: 'mgr', input: '录用结论、能力差距', output: 'Offer、培养计划草稿', gate: 'HR 确认发送；主管接手培养', kind: '结果交付' }
  ];
  JP.CompanyStages = stages;
  JP.companyInitial = () => ({
    process: { runs: {}, sops: [], applications: [] }, prefs: {}, workflows: {}, drafts: {}, history: [], collaboration: { finance: true, admin: true, it: true },
    growth: [{ id: 'g1', name: '林知夏', job: '后端开发实习生', mentor: '陈屹', week: '第 2 周 / 共 4 周', demo: true,
      gap: '能完成接口开发；异常处理和压测记录需要补足。',
      tasks: [
        { id: 't1', title: '熟悉支付回调链路', standard: '提交链路图，讲清重试与幂等策略', result: '链路图及讲解记录', state: 'done', note: '链路梳理清楚，已完成复核。' },
        { id: 't2', title: '独立完成回调接口与异常测试', standard: '覆盖重复回调、超时与异常重试，提交测试记录', result: '回调模块 PR、测试用例与运行截图', state: 'review', note: '' },
        { id: 't3', title: '完成一次接口压测与复盘', standard: '说明测试条件、瓶颈和优化前后结果', result: '', state: 'todo', note: '' }
      ] }]
  });
  const C = () => JP.S.ent.company;
  const save = fn => JP.set(s => fn(s.ent.company));
  const manage = () => ['hr', 'mgr'].includes(JP.me.id);
  const title = j => j.short || j.title;
  const workflow = id => C().workflows[id] || { version: 1, steps: stages() };
  const visibleJobs = () => JP.S.ent.jobs.filter(j => JP.me.id === 'hr' || j.owner === JP.me.id || j.mgr === JP.me.id || (JP.me.id === 'itv' && L.eEvents().some(e => e.c && e.c.jobId === j.id && e.by === 'itv')));
  const widgets = { tasks: '我的待办', jobs: '我负责的岗位', schedule: '我的日程', activity: '协作动态' };
  const prefs = () => C().prefs[JP.me.id] || { order: ['tasks', 'jobs', 'schedule', 'activity'], hidden: [], pins: [] };
  const prefSet = fn => save(c => { if (!c.prefs[JP.me.id]) c.prefs[JP.me.id] = clone(prefs()); fn(c.prefs[JP.me.id]); });
  const move = (arr, i, delta) => { const n = i + delta; if (n < 0 || n >= arr.length) return; [arr[i], arr[n]] = [arr[n], arr[i]]; };
  const Customize = () => {
    const [p, setP] = useState(clone(prefs()));
    const change = fn => { const n = clone(p); fn(n); setP(n); };
    return html`<${Modal} title="定制我的工作台" foot=${html`<${Btn} k="p" on=${() => { save(c => { c.prefs[JP.me.id] = p; }); JP.close(); JP.toast('已保存，只应用于你的工作台'); }}>保存工作台<//><${Btn} on=${JP.close}>取消<//>`}>
      <p class="sm mut">选择需要的模块，调整阅读顺序。岗位权限沿用企业设置。</p>
      <div class="col mt16">${p.order.map((k, i) => html`<div class="company-pref row"><${Chk} on=${!p.hidden.includes(k)} set=${v => change(n => { n.hidden = v ? n.hidden.filter(x => x !== k) : n.hidden.concat(k); })}>${widgets[k]}<//><span class="sp"></span><${Btn} s="s" dis=${i === 0} on=${() => change(n => move(n.order, i, -1))}>上移<//><${Btn} s="s" dis=${i === p.order.length - 1} on=${() => change(n => move(n.order, i, 1))}>下移<//></div>`)}</div>
    <//>`;
  };
  const deskDefaults = { jobs: { x: 60, y: 70 }, tasks: { x: 800, y: 70 }, schedule: { x: 1540, y: 70 }, activity: { x: 800, y: 720 } };
  const FreeDesk = ({ module }) => {
    const p = prefs(), [positions, setPositions] = useState(() => clone(p.freePositions || deskDefaults));
    const [zoom, setZoom] = useState(.7), [active, setActive] = useState(''), hold = JP.useRef(null), port = JP.useRef(null);
    const keys = p.order.filter(k => !p.hidden.includes(k));
    const point = k => positions[k] || deskDefaults[k];
    const dragStart = (e, key) => {
      if (e.button !== 0 || e.target.closest('.company-free-hide')) return;
      const at = point(key); hold.current = { key, sx: e.clientX, sy: e.clientY, x: at.x, y: at.y, last: at };
      e.currentTarget.setPointerCapture(e.pointerId); setActive(key); e.preventDefault();
    };
    const dragMove = e => {
      const d = hold.current; if (!d || !d.key) return;
      const at = { x: Math.max(20, Math.min(2640, d.x + (e.clientX - d.sx) / zoom)), y: Math.max(20, Math.min(1740, d.y + (e.clientY - d.sy) / zoom)) };
      d.last = at; setPositions(n => Object.assign({}, n, { [d.key]: at }));
    };
    const dragEnd = () => { const d = hold.current; if (!d || !d.key) return; prefSet(n => { n.freePositions = Object.assign({}, positions, { [d.key]: d.last }); }); hold.current = null; setActive(''); };
    const keyboard = (e, key) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault(); const d = e.shiftKey ? 80 : 20, at = point(key);
      const next = { x: Math.max(20, Math.min(2640, at.x + (e.key === 'ArrowRight' ? d : e.key === 'ArrowLeft' ? -d : 0))), y: Math.max(20, Math.min(1740, at.y + (e.key === 'ArrowDown' ? d : e.key === 'ArrowUp' ? -d : 0))) };
      const all = Object.assign({}, positions, { [key]: next }); setPositions(all); prefSet(n => { n.freePositions = all; });
    };
    const links = [['jobs', 'tasks', '岗位与待处理事项'], ['tasks', 'schedule', '面试与跟进安排'], ['schedule', 'activity', '结果与协作记录']];
    return html`<div class="company-free-shell"><div class="company-free-legend"><span>拖动卡片标题，自由安排位置；拖动画布空白处浏览</span><span><i class="company-dot"></i> 轮到我处理　<i class="company-dot mint"></i> 协作与记录</span></div>
      <div class="company-free-viewport" ref=${port} onPointerDown=${e => { if (e.button !== 0 || e.target.closest('.company-free-card')) return; hold.current = { pan: true, sx: e.clientX, sy: e.clientY, x: port.current.scrollLeft, y: port.current.scrollTop }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove=${e => { const d = hold.current; if (d && d.pan) { port.current.scrollLeft = d.x - e.clientX + d.sx; port.current.scrollTop = d.y - e.clientY + d.sy; } }} onPointerUp=${() => { if (hold.current && hold.current.pan) hold.current = null; }} onPointerCancel=${() => { hold.current = null; }}>
        <div style=${'width:' + 3240 * zoom + 'px;height:' + 2240 * zoom + 'px;position:relative'}><div class="company-free-world" style=${'transform:scale(' + zoom + ')'}>
          <svg class="company-free-lines" width="3240" height="2240" aria-hidden="true"><defs><marker id="company-flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#16201B" /></marker></defs>${links.filter(l => keys.includes(l[0]) && keys.includes(l[1])).map(l => { const a = point(l[0]), b = point(l[1]), right = b.x >= a.x, sx = a.x + (right ? 560 : 0), sy = a.y + 190, tx = b.x + (right ? 0 : 560), ty = b.y + 190, bend = Math.max(100, Math.abs(tx - sx) / 2), sign = right ? 1 : -1; return html`<g><path d=${'M' + sx + ',' + sy + ' C' + (sx + bend * sign) + ',' + sy + ' ' + (tx - bend * sign) + ',' + ty + ' ' + tx + ',' + ty} fill="none" stroke="#16201B" stroke-width="3" marker-end="url(#company-flow-arrow)" /><rect x=${(sx + tx) / 2 - 95} y=${(sy + ty) / 2 - 18} width="190" height="36" rx="18" fill="white" stroke="#16201B" stroke-width="2" /><text x=${(sx + tx) / 2} y=${(sy + ty) / 2 + 5} text-anchor="middle" font-size="14" fill="#16201B">${l[2]}</text></g>`; })}</svg>
          ${keys.map(k => { const at = point(k); return html`<article key=${k} data-widget=${k} class=${'company-free-card ' + k + (active === k ? ' dragging' : '')} style=${'left:' + at.x + 'px;top:' + at.y + 'px'}><div class="company-free-title" onPointerDown=${e => dragStart(e, k)} onPointerMove=${dragMove} onPointerUp=${dragEnd} onPointerCancel=${dragEnd} onKeyDown=${e => keyboard(e, k)} tabindex="0" role="button" aria-label=${'拖动' + widgets[k] + '，方向键移动'}><${Ic} n=${{ jobs: 'briefcase', tasks: 'check', schedule: 'chats-circle', activity: 'users-three' }[k]} /><b>${widgets[k]}</b><span class="sp"></span><span class="tag plain">${k === 'tasks' ? '待处理' : k === 'jobs' ? '工作来源' : '协作'}</span><button class="company-free-hide" aria-label=${'隐藏' + widgets[k]} onClick=${() => prefSet(n => { n.hidden.push(k); })}>×</button></div><div class="company-free-content">${module(k)}</div></article>`; })}
        </div></div>
      </div><div class="company-free-controls"><button onClick=${() => setZoom(Math.max(.35, +(zoom - .1).toFixed(2)))} aria-label="缩小画布">−</button><span>${Math.round(zoom * 100)}%</span><button onClick=${() => setZoom(Math.min(1.2, +(zoom + .1).toFixed(2)))} aria-label="放大画布">＋</button><button onClick=${() => { setPositions(clone(deskDefaults)); prefSet(n => { n.freePositions = clone(deskDefaults); }); port.current.scrollTo(0, 0); setZoom(.7); }}>整理画布</button></div></div>`;
  };
  JP.CompanyHome = ({ ctx }) => {
    const [ask, setAsk] = useState(''), todos = L.eTodos(JP.me.id), p = prefs();
    const jobs = visibleJobs().slice().sort((a, b) => Number(p.pins.includes(b.id)) - Number(p.pins.includes(a.id)));
    const events = L.eEvents().filter(e => JP.D(e.at) >= JP.now() && (JP.me.id === 'itv' ? e.by === 'itv' : jobs.some(j => e.c && e.c.jobId === j.id))).slice(0, 5);
    const send = () => { if (!ask.trim()) return; JP.openAsst(); JP.ask(ctx, ask.trim()); setAsk(''); };
    const module = k => {
      if (k === 'tasks') return html`<section class="company-module company-wide"><${Hd} t="我的待办" sub="只显示轮到你处理的工作" /><div class="card">${todos.length ? todos.map((t, i) => html`<div class="company-todo"><span class="num">${i + 1}</span><div class="grow"><b>${t.t}</b><p class="sm mut">${t.sub}</p></div>${t.nudge ? html`<${Tag} c="coral">需要跟进<//>` : null}<${Btn} s="s" k=${i === 0 ? 'p' : ''} on=${() => JP.go(t.go)}>去处理<//></div>`) : html`<${Empty} ic="check" t="当前待办已处理完" />`}</div></section>`;
      if (k === 'jobs') return html`<section class="company-module company-wide"><${Hd} t="我负责的岗位" sub=${jobs.length + ' 个'}><${Btn} s="s" on=${() => JP.go('/e/jobs')}>全部职位<//><//><div class="card tblw"><table class="tbl"><thead><tr><th>岗位</th><th>收到投递</th><th>流程中</th><th>我的关注</th><th></th></tr></thead><tbody>${jobs.map(j => { const n = L.stageCount(j.id); return html`<tr><td><b>${title(j)}</b><small>${j.type} · ${j.team || '澄明支付'} · ${j.st === 'draft' ? '未发布' : '招聘中'}</small></td><td>${n.all}</td><td>${n.live}</td><td><button class="lnk" onClick=${() => prefSet(n => { n.pins = n.pins.includes(j.id) ? n.pins.filter(x => x !== j.id) : n.pins.concat(j.id); })}>${p.pins.includes(j.id) ? '取消置顶' : '置顶岗位'}</button></td><td><${Btn} s="s" on=${() => JP.go('/e/workspace/' + j.id)}>进入工作区<//></td></tr>`; })}</tbody></table>${jobs.length ? null : html`<${Empty} t="暂时没有分配给你的岗位" />`}</div></section>`;
      if (k === 'schedule') return html`<section class="company-module"><${Hd} t="我的日程" /><div class="card pad">${events.length ? events.map(e => html`<button class="company-event" onClick=${() => JP.go('/e/cands/' + e.c.id)}><time>${JP.fmt.day(e.at)}<b>${JP.fmt.hm(e.at)}</b></time><span><b>${e.c.name} · ${e.t}</b><small>${e.jn}</small></span><${Ic} n="caret-right" /></button>`) : html`<p class="mut">暂无待进行的面试。</p>`}<div class="mt12"><${Btn} s="s" on=${() => JP.go('/e/iv')}>打开面试日历<//></div></div></section>`;
      const msgs = JP.S.ent.msgs.filter(m => !m.cand || jobs.some(j => (L.cand(m.cand) || {}).jobId === j.id)).slice(0, 4);
      return html`<section class="company-module"><${Hd} t="协作动态" /><div class="card pad"><ul class="tl">${msgs.map(m => html`<li class="y"><time>${JP.fmt.ago(m.at)}</time><b>${m.from}</b>　${m.t}</li>`)}</ul>${msgs.length ? null : html`<p class="mut">你关注的岗位动态会出现在这里。</p>`}<p class="sm mut mt12">当前视角：${JP.me.role}。切换账号可查看其他成员的工作台。</p></div></section>`;
    };
    return html`<div class="company-freepage"><div class="company-freehead"><div class="company-heading"><div><p class="hello">澄明支付 / ${JP.me.role}工作台</p><h1>${JP.me.name}，${todos.length ? html`有 <mark>${todos.length} 件事</mark> 等你处理` : '今天的待办已完成'}</h1><p class="mut">${{ hr: '跟进候选人、协调面试，让每个环节按时接续。', mgr: '确认能力标准，复核候选人，把用人判断接到培养。', itv: '准备好每场面试，记录能够支持判断的依据。' }[JP.me.id]}</p></div><div class="row"><${Btn} on=${() => JP.modal(Customize)}>添加与管理模块<//><${Btn} on=${() => JP.go('/e/jobs')}>招聘岗位<//></div></div>
      <form class="company-ask" onSubmit=${e => { e.preventDefault(); send(); }}><${Ic} n="sparkle" /><input aria-label="工作台助手指令" value=${ask} onInput=${e => setAsk(e.target.value)} placeholder=${JP.me.id === 'mgr' ? '让助手查一查：支付核心岗位还有哪些能力需要验证？' : '交给助手：今天有哪些需要我跟进的候选人？'} /><${Btn} s="s" dis=${!ask.trim()} on=${send}>交给助手<//></form>
      </div><${FreeDesk} module=${module} />
      ${p.order.every(k => p.hidden.includes(k)) ? html`<${Empty} t="工作台还没有模块"><${Btn} on=${() => JP.modal(Customize)}>添加模块<//><//>` : null}
    </div>`;
  };

  const NodeDetail = ({ step, jobId }) => html`<${Drawer} title=${step.name} sub=${'负责人：' + L.who(step.owner)}><div class="col"><${Tag} c=${step.kind === 'AI 处理' ? 'mint' : 'lemon'}>${step.kind}<//><${Field} label="接收的内容"><p>${step.input}</p><//><${Field} label="本阶段产出"><p>${step.output}</p><//><${Field} label="进入下一步的条件"><p>${step.gate}</p><//><div class="note plain"><p>AI 整理材料并提出建议，阶段负责人确认本轮结果。</p></div><${Btn} k="p" on=${() => { JP.closeAll(); JP.go('/e/cands?job=' + jobId + '&stage=' + (JP.STG[step.id] ? step.id : 'screen')); }}>查看相关候选人<//></div><//>`;
  const Workspace = ({ id }) => {
    const j = L.job(id), [view, setView] = useState('list'), [selected, setSelected] = useState(0);
    if (!j || !visibleJobs().some(x => x.id === id)) return html`<${Page}><${Empty} t="这个岗位不在你的工作范围内" /><//>`;
    const f = workflow(id), cs = L.candsOf(id), count = L.stageCount(id), step = f.steps[Math.min(selected, f.steps.length - 1)];
    return html`<${Page}><${PageHead} crumb=${[['职位', '/e/jobs'], [title(j)]]} title=${title(j) + ' · 工作区'} sub=${j.team + ' · HR ' + L.who(j.owner) + ' · 用人负责人 ' + L.who(j.mgr)}><${Btn} on=${() => JP.go('/e/jobs/' + id)}>岗位资料与标准<//><${Btn} on=${() => JP.go('/e/process/' + id)}>流程助手与复盘<//>${manage() ? html`<${Btn} on=${() => JP.go('/e/workflow/' + id)}>配置招聘流程<//>` : null}<//>
      <div class="company-summary"><span><b>${count.all}</b> 收到投递</span><span><b>${count.live}</b> 在流程中</span><span>流程第 ${f.version} 版</span><span class="sp"></span><div class="company-seg">${[['list', '招聘列表'], ['canvas', 'AI 工作流']].map(x => html`<button class=${view === x[0] ? 'on' : ''} onClick=${() => setView(x[0])}>${x[1]}</button>`)}</div></div>
      ${view === 'list' ? html`<div class="company-stagebar">${f.steps.map((s, i) => html`<button class=${selected === i ? 'on' : ''} onClick=${() => setSelected(i)}><small>${s.name}</small><b>${cs.filter(c => c.stage === s.id).length}</b></button>`)}</div><div class="row mt16"><h2 class="b">${step.name}</h2><span class="sm mut">${step.gate}</span><span class="sp"></span><${Btn} s="s" on=${() => JP.drawer(NodeDetail, { step, jobId: id })}>阶段说明<//></div><div class="card tblw mt12"><table class="tbl"><thead><tr><th>候选人</th><th>学历与专业</th><th>当前状态</th><th>下一步</th></tr></thead><tbody>${cs.filter(c => c.stage === step.id).map(c => html`<tr><td><b>${c.name}</b><small>${c.sch}</small></td><td>${c.deg} · ${c.major}</td><td>${JP.STG[c.stage] ? JP.STG[c.stage].t : c.stage}</td><td><${Btn} s="s" on=${() => JP.go('/e/cands/' + c.id)}>查看证据与处理<//></td></tr>`)}</tbody></table>${cs.some(c => c.stage === step.id) ? null : html`<${Empty} t="这个阶段暂无候选人" sub="可切换其他阶段查看。" />`}</div>` : html`<div class="company-canvas"><div class="company-canvas-caption"><${Ic} n="sparkle" /><b>从岗位标准到培养交接</b><span class="mut">选择节点查看输入、输出与确认条件</span></div><div class="company-flow">${f.steps.map((s, i) => html`${i ? html`<span class="company-edge"><${Ic} n="arrow-right" /></span>` : null}<button class=${'company-node ' + (s.kind === 'AI 处理' ? 'ai' : '')} onClick=${() => JP.drawer(NodeDetail, { step: s, jobId: id })}><span class="sm mut">${s.kind} / ${L.who(s.owner)}</span><b>${s.name}</b><p>${s.output}</p><span class="tag plain">${cs.filter(c => c.stage === s.id).length} 位候选人</span></button>`)}</div><p class="sm mut">岗位能力标准与授权证据作为共同输入；人工确认结果后进入下一阶段。</p></div>`}
      <div class="company-workfoot"><section><h3>能力标准</h3><p class="mut sm">${j.reqs.length} 条要求，${j.reqs.filter(r => r.w === 3).length} 条重点验证。</p><${Btn} s="s" on=${() => JP.go('/e/jobs/' + id)}>查看要求与来源<//></section><section><h3>评价与反馈</h3><p class="mut sm">对照证据复核 AI 报告，形成后续验证重点。</p><${Btn} s="s" on=${() => JP.go('/e/iv?tab=todo')}>打开面试工作区<//></section><section><h3>入职培养</h3><p class="mut sm">从用人评价中接续能力差距与阶段任务。</p><${Btn} s="s" on=${() => JP.go('/e/grow')}>查看培养计划<//></section></div>
    <//>`;
  };

  /* 本地可解释规则生成草稿，不调用外部模型、不自动发通知或迁移候选人。 */
  const draftFrom = text => {
    const s = stages();
    if (/作品集|设计/.test(text)) { s[1].name = '作品集复核'; s[1].input = '作品集、项目过程与个人贡献'; s[1].output = '设计能力证据、待验证问题'; }
    if (/案例|笔试/.test(text)) { s[2].name = 'AI 案例分析'; s[2].output = '案例作答、能力分析与待追问问题'; }
    if (/不需要HR终面|不要HR终面|无需HR终面|不设HR终面|一次面试/.test(text)) s.splice(s.findIndex(x => x.id === 'hr'), 1);
    if (/财务|预算/.test(text)) s.splice(s.length - 1, 0, { id: 'budget', name: '预算审批', owner: 'hr', input: '录用条件、预算区间', output: '预算审批结论', gate: '财务协作人确认', kind: '人工确认' });
    if (/培养|导师/.test(text)) s[s.length - 1].output = 'Offer、导师与四周培养计划';
    return s;
  };
  const Workflow = ({ id }) => {
    const j = L.job(id), editable = manage(), [draft, setDraft] = useState(clone(C().drafts[id] || workflow(id).steps));
    const [prompt, setPrompt] = useState('HR 初筛，负责人复核，AI 能力验证，业务面试，HR 终面，录用后交给导师制定培养计划。');
    const [selected, setSelected] = useState(0), [message, setMessage] = useState('描述公司的招聘方式，助手会生成一份待确认的流程草稿。');
    if (!j || !visibleJobs().some(x => x.id === id)) return html`<${Page}><${Empty} t="没有这个岗位的流程权限" /><//>`;
    const edit = (key, value) => setDraft(draft.map((x, i) => i === selected ? Object.assign({}, x, { [key]: value }) : x));
    const current = draft[Math.min(selected, draft.length - 1)], active = workflow(id), imported = C().process.applications.find(x => x.jobId === id);
    const store = () => { save(c => { c.drafts[id] = clone(draft); }); JP.toast('流程草稿已保存'); };
    const publish = () => {
      if (!editable) return;
      if (draft.some(s => !s.name.trim() || !s.input.trim() || !s.output.trim() || !s.gate.trim())) return JP.toast('请补全每个阶段的名称、输入、输出和完成条件');
      JP.confirm({ title: '保存为新的流程版本', body: '这份配置保存为岗位流程第 ' + (active.version + 1) + ' 版。当前原型用于流程展示与协作设计，已有候选人继续按原招聘引擎处理，不会被自动迁移。', ok: '确认保存版本', on: () => { save(c => { c.workflows[id] = { version: active.version + 1, steps: clone(draft), by: JP.me.id, at: JP.stamp() }; delete c.drafts[id]; c.history.unshift({ jobId: id, version: active.version + 1, by: JP.me.id, at: JP.stamp() }); }); JP.toast('新流程版本已保存'); } });
    };
    return html`<${Page}><${PageHead} crumb=${[['职位', '/e/jobs'], [title(j), '/e/workspace/' + id], ['流程配置']]} title="定制招聘流程" sub=${title(j) + ' · 当前第 ' + active.version + ' 版'}><${Btn} dis=${!editable} on=${store}>保存草稿<//><${Btn} k="p" dis=${!editable} on=${publish}>确认流程版本<//><//>
      ${imported ? html`<div class="note plain" style="margin-bottom:16px">最近引用 SOP 第 ${imported.sopVersion} 版。<button class="lnk" onClick=${() => JP.go('/e/knowledge/' + imported.sopId)}>查看来源与审核记录</button>；仍需确认岗位适用性后保存流程版本。</div>` : null}<div class="company-builder"><aside class="company-dialog"><div class="row"><${Ic} n="sparkle" /><b>和助手一起搭建</b></div><p class="sm mut mt12">说清招聘对象、面试轮次、负责人和审批要求。</p><div class="company-response">${message}</div><${Area} v=${prompt} set=${setPrompt} rows="7" ph="例如：设计实习生，先看作品集，再进行 AI 案例分析，不需要 HR 终面，最后交导师培养。" /><${Btn} k="p" dis=${!editable || !prompt.trim()} on=${() => { const next = draftFrom(prompt); setDraft(next); setSelected(0); setMessage('已生成 ' + next.length + ' 个阶段。请逐一确认负责人、输入输出和完成条件，支持继续手动调整。'); }}>生成流程草稿<//><p class="sm mut mt12">原型演示：按关键词组合流程模板，尚未接入大模型。</p><hr /><h4>流程设计要点</h4><p class="sm mut mt8">每个阶段明确接收什么、交付什么、由谁确认。财务、行政和 IT 以协作任务接入。</p><${Btn} s="s" on=${() => JP.go('/e/team')}>成员与协作权限<//></aside>
      <section><div class="row"><b>阶段预览</b><span class="sp"></span><${Tag} c="lemon">待确认草稿<//><${Btn} s="s" dis=${!editable} on=${() => { setDraft(draft.concat({ id: 'custom_' + Date.now(), name: '新增阶段', owner: 'hr', input: '待补充', output: '待补充', gate: '负责人确认', kind: '人工确认' })); setSelected(draft.length); }}>添加阶段<//></div><div class="company-builder-list">${draft.map((s, i) => html`<div class=${'company-builder-stage ' + (selected === i ? 'on' : '')}><button class="grow" onClick=${() => setSelected(i)}><span class="num">${i + 1}</span><span><b>${s.name}</b><small>${L.who(s.owner)} / ${s.kind}</small></span></button><${Btn} s="s" dis=${!editable || i === 0} on=${() => { const n = clone(draft); move(n, i, -1); setDraft(n); setSelected(i - 1); }}>上移<//><${Btn} s="s" dis=${!editable || i === draft.length - 1} on=${() => { const n = clone(draft); move(n, i, 1); setDraft(n); setSelected(i + 1); }}>下移<//></div>`)}</div>
      <div class="card pad mt16"><div class="row"><h3>阶段设置</h3><span class="sp"></span><${Btn} s="s" dis=${!editable || draft.length < 2} on=${() => { setDraft(draft.filter((s, i) => i !== selected)); setSelected(0); }}>删除阶段<//></div>${editable ? html`<div class="g2 mt12"><${Field} label="阶段名称"><${Input} v=${current.name} set=${v => edit('name', v)} /><//><${Field} label="负责人"><${Sel} v=${current.owner} set=${v => edit('owner', v)} opts=${[['hr', '周岚 / HR'], ['mgr', '陈屹 / 用人负责人'], ['itv', '宋砚 / 面试官']]} /><//><${Field} label="输入材料"><${Input} v=${current.input} set=${v => edit('input', v)} /><//><${Field} label="输出成果"><${Input} v=${current.output} set=${v => edit('output', v)} /><//><${Field} label="完成条件"><${Input} v=${current.gate} set=${v => edit('gate', v)} /><//><${Field} label="节点类型"><${Sel} v=${current.kind} set=${v => edit('kind', v)} opts=${['人工确认', 'AI 处理', '结果交付'].map(x => [x, x])} /><//></div>` : html`<p class="mut mt12">你可以查看流程；流程配置由 HR 和用人负责人共同维护。</p>`}</div></section></div>
    <//>`;
  };

  const Growth = () => {
    const [selected, setSelected] = useState('g1'), [feedback, setFeedback] = useState(''), g = C().growth.find(x => x.id === selected), editable = JP.me.id === 'mgr';
    const review = (task, pass) => { if (!editable) return; if (!feedback.trim()) return JP.toast('先填写复核依据'); save(c => { const t = c.growth.find(x => x.id === selected).tasks.find(x => x.id === task.id); t.note = feedback.trim(); t.state = pass ? 'done' : 'todo'; }); setFeedback(''); JP.toast(pass ? '阶段结果已确认' : '已退回补充，继续完成任务'); };
    return html`<${Page}><${PageHead} title="入职培养" sub="接续录用评价，把能力差距转为阶段任务与复核依据。"><${Tag} c="plain">培养场景演示数据<//><//><div class="company-growth"><aside><h3>已入职员工</h3>${C().growth.map(x => html`<button class=${'company-person ' + (selected === x.id ? 'on' : '')} onClick=${() => setSelected(x.id)}><span class="company-avatar">${x.name[0]}</span><span><b>${x.name}</b><small>${x.job}</small><small>${x.week}</small></span></button>`)}<p class="sm mut mt16">人才搜索保留潜在候选人；这里跟进入职后的培养任务。</p></aside><section><div class="company-growth-head"><div><h2>${g.name}的培养计划</h2><p class="mut">${g.job} · 导师 ${g.mentor} · ${g.week}</p></div><${Tag} c="sky">培养进行中<//></div><div class="note plain mt16"><h4>从录用评价接续的能力差距</h4><p>${g.gap}</p></div><${Hd} t="阶段任务与成果" sub=${g.tasks.filter(t => t.state === 'done').length + ' / ' + g.tasks.length + ' 已完成'} />${g.tasks.map((t, i) => html`<article class="card pad"><div class="row"><span class="num">${i + 1}</span><h3 class="grow">${t.title}</h3><${Tag} c=${t.state === 'done' ? 'mint' : t.state === 'review' ? 'lemon' : 'plain'}>${{ done: '已复核', review: '待导师复核', todo: '待完成' }[t.state]}<//></div><p class="sm mut mt12">达标标准</p><p>${t.standard}</p>${t.result ? html`<div class="company-result"><${Ic} n="paperclip" /><span>已提交：${t.result}</span></div>` : null}${t.note ? html`<p class="sm mt12">复核反馈：${t.note}</p>` : null}${t.state === 'review' ? html`<div class="mt12"><${Area} v=${feedback} set=${setFeedback} rows="2" ph=${editable ? '填写复核依据，以及下一阶段需要补足的内容' : '由导师填写复核意见'} /><div class="row mt8"><${Btn} s="s" k="p" dis=${!editable} on=${() => review(t, true)}>确认达标<//><${Btn} s="s" dis=${!editable} on=${() => review(t, false)}>退回补充<//></div></div>` : null}</article>`)}</section></div><//>`;
  };
  const Team = () => {
    const editable = JP.me.id === 'hr', c = C();
    return html`<${Page}><${PageHead} crumb=${[['设置', '/e/set'], ['成员与协作']]} title="成员与协作权限" sub="招聘核心角色按岗位参与；其他部门按任务提供支持。" /><div class="card tblw"><table class="tbl"><thead><tr><th>成员</th><th>角色</th><th>工作范围</th><th>主要操作</th></tr></thead><tbody>${JP.S.ent.members.map(m => html`<tr><td><b>${m.name}</b><small>${m.dept}</small></td><td>${m.role}</td><td>${m.scope}</td><td>${m.role === 'HR' ? '招聘条件、初筛、通知、日程协调' : m.role === '用人经理' ? '能力标准、用人判断、培养计划' : '面试方案、能力验证、评价复核'}</td></tr>`)}</tbody></table></div><${Hd} t="跨部门协作" sub="只共享任务所需信息" /><div class="card pad">${[['finance', '财务', '预算审批', '岗位、录用预算、审批结论'], ['admin', '行政', '入职准备', '姓名、到岗时间、工位与设备需求'], ['it', 'IT / 信息部门', '账号与访问权限', '姓名、部门、到岗时间、所需系统']].map(x => html`<div class="company-collab"><${Chk} on=${c.collaboration[x[0]]} dis=${!editable} set=${v => save(n => { n.collaboration[x[0]] = v; })}>启用${x[1]}协作<//><span><b>${x[2]}</b><small>可见字段：${x[3]}</small></span><${Tag} c="plain">任务范围<//></div>`)}</div><p class="mut sm mt16">HR 可配置协作入口。面试评价和完整候选人材料不随协作任务共享。当前原型记录配置，部门账号与真实审批接口待接入。</p><//>`;
  };
  JP.page('e/workspace/:id', Workspace, { ctx: p => ({ key: 'job:' + p.id, jobId: p.id, label: '岗位工作区', sug: ['这个职位卡在哪个环节'] }) });
  JP.page('e/workflow/:id', Workflow, { ctx: p => ({ key: 'job:' + p.id, jobId: p.id, label: '招聘流程' }) });
  JP.page('e/grow', Growth, { ctx: () => ({ key: 'growth', label: '入职培养' }) });
  JP.page('e/team', Team, { ctx: () => ({ key: 'team', label: '成员与协作' }) });
})();
