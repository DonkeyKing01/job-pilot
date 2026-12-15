/* 求职者的任务规划与操作卡片，两端共用 Workbench。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, UI = JP.UI, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Stamp, Empty, Sw, Input, Chk, Lv } = UI;

  const resumeTarget = () => {
    const apps = JP.S.apps.filter(a => a.st === 'prep' && L.resume(a.resume));
    return apps.find(a => !L.resume(a.resume).locked) || apps[0];
  };

  const parseJobFilter = (text, base) => {
    const p = Object.assign({ noBigSmall: L.prefOn('wk'), city: '', onlyNew: false, payMin: 0 }, base || {});
    if (/重置|全部|清除/.test(text)) return { noBigSmall: false, city: '', onlyNew: false, payMin: 0 };
    if (/大小周/.test(text)) p.noBigSmall = !/取消排除/.test(text);
    const city = JP.S.profile.want.cities.find(c => text.includes(c)) || text.match(/上海|杭州|苏州|南京|北京|深圳|广州|成都|武汉/)?.[0];
    if (/不限城市/.test(text)) p.city = '';
    else if (city) p.city = city;
    if (/新增|今天/.test(text)) p.onlyNew = !/取消/.test(text);
    const pm = /(\d{2})\s*万/.exec(text);
    if (pm) p.payMin = +pm[1];
    return p;
  };
  const runJobFilter = p => {
    let list = L.jobsPass();
    if (p.noBigSmall) list = list.filter(v => v.job.wk !== '大小周');
    if (p.city) list = list.filter(v => v.job.city === p.city);
    if (p.onlyNew) list = list.filter(v => v.isNew);
    if (p.payMin) list = list.filter(v => (v.job.max || 0) >= p.payMin);
    return list.slice().sort((a, b) => b.score - a.score);
  };
  const jobLabelOf = p => {
    const a = [];
    if (p.noBigSmall) a.push('排除大小周');
    if (p.city) a.push(p.city);
    if (p.onlyNew) a.push('今日新增');
    if (p.payMin) a.push(p.payMin + '万+');
    return a.length ? a.join(' · ') : '按当前意向';
  };

  const planAgent = (side, text, hintKind, activeCtx, pageCtx) => {
    const s = JP.S;
    const lastW = (activeCtx && activeCtx.widget) || '';
    const appHit = s.apps.find(a => text.includes(L.co(a.co).name) || text.includes(L.co(a.co).name.slice(0, 2)));
    let kind = hintKind || '';
    if (!kind) {
      if (lastW === 'resume' && /全部采纳|采纳|定稿|校准|按材料改|按实测/.test(text)) kind = 'resume_follow';
      else if (lastW === 'jobs' && /大小周|上海|杭州|苏州|南京|北京|深圳|新增|万|重置|全部|只看|记住/.test(text)) kind = 'filter';
      else if (lastW === 'calendar' && /发|同意|改期|确认/.test(text)) kind = 'schedule';
      else if (/冲突|改期|日程|这周|本周/.test(text)) kind = 'schedule';
      else if (/邮件|核实|拓扑/.test(text)) kind = 'mail';
      else if (/授权|查看申请|栖云|公开|对外/.test(text)) kind = 'privacy';
      else if (/offer|延期|砺石|星栈/i.test(text)) kind = 'offer';
      else if (/编辑分组|整理材料|补材料|补充材料|导入证据/.test(text)) kind = 'assets';
      else if (/简历|定稿|澄明|采纳|校准/.test(text)) kind = 'resume';
      else if (/材料|素材|分组|上传|仓库|github|压测/i.test(text)) kind = 'assets';
      else if (/经历|确认|提取/.test(text)) kind = 'exps';
      else if (/资料|意向|偏好|软条件/.test(text)) kind = 'profile';
      else if (/匹配/.test(text)) kind = 'match';
      else if (/职位|岗位|找工作|推荐|新增|大小周|上海|杭州|苏州|南京|年薪|筛|过滤/.test(text)) kind = 'filter';
      else if (/面试|模拟|追问|屿山|练一次|自我介绍|面经/.test(text)) kind = 'mock';
      else if (/成长|短板|能力|提升|计划|复盘/.test(text)) kind = 'grow';
      else if (/待办|今天.*处理|要我处理|全部待办/.test(text)) kind = 'triage';
      else {
        const sk = JP.findSkill ? JP.findSkill(pageCtx || JP.ctx, text) : null;
        if (sk) {
          const mapK = sk.id.startsWith('r.') ? 'resume' : sk.id.startsWith('job.') ? 'filter' : sk.id.startsWith('p.') ? 'mock' : sk.id.startsWith('g.') ? 'grow' : 'apply';
          return {
            steps: [{ k: mapK, run: () => '按当前上下文检索并整理结果' }],
            finish: () => { const r0 = sk.run(pageCtx || JP.ctx, text), out = r0 && r0.done ? r0.done() : { text: '已完成。' }; return { widget: 'skill', skillOut: out, drawerPath: out.go || '', ctx: activeCtx, reply: out.text || '已完成处理。' }; }
          };
        }
        kind = 'triage';
      }
    }

    const target = appHit || L.app(activeCtx?.appId) || resumeTarget();
    if (['resume', 'resume_follow', 'match'].includes(kind) && (!target || !L.resume(target.resume))) {
      return { steps: [], finish: () => ({ drawerPath: '/s/apps', reply: '请在投递页选择要处理的岗位和简历。' }) };
    }
    if (kind === 'resume_follow') {
      const a = target;
      const doFix = /校准|按材料|按实测/.test(text), doAcc = /采纳/.test(text), doLock = /定稿/.test(text);
      const steps = [];
      if (doFix) steps.push({ k: 'exps', run: () => { const fixes = resumeFixes(L.resume(a.resume)); if (fixes.length === 1) { A.claimFix(fixes[0].id, true); return '已按材料更新经历描述'; } return fixes.length ? '有多条修改建议，请逐条确认' : '当前简历暂无待核对的材料数据'; } });
      steps.push({ k: doLock ? 'lock' : 'resume', run: () => {
        const r = L.resume(a.resume);
        if (doAcc && r.pending.length) { const n = r.pending.length; A.rAcceptAll(r.id); return '已采纳第 ' + r.n + ' 版的全部 ' + n + ' 处修改建议'; }
        if (doLock && r.pending.length) return '请先处理待确认的修改再定稿';
        if (doLock && !r.locked) { A.rLock(r.id); return '第 ' + r.n + ' 版已定稿锁定，可直接确认投递'; }
        return '已同步最新定制简历状态';
      } });
      return {
        steps,
        finish: () => { const rNow = L.resume(a.resume); return { widget: 'resume', params: { appId: a.id }, drawerPath: '/s/apps/' + a.id + '/resume', ctx: { widget: 'resume', appId: a.id }, reply: L.co(a.co).name + '定制简历第 ' + rNow.n + ' 版已更新：' + (rNow.locked ? '已定稿锁定，可前往确认投递。' : rNow.pending.length ? '仍有 ' + rNow.pending.length + ' 处修改待确认。' : '全部修改已采纳，可直接回复「定稿」锁定版本。') }; }
      };
    }
    if (kind === 'schedule') return {
      source: 'cal',
      steps: [{ k: 'schedule', run: () => { const c = L.clashes(); return c.length ? '检测到两场面试仅隔 ' + c[0].gap + ' 分钟，已起草改期邮件' : '核对本周日历，无时间冲突'; } }],
      finish: () => { const c = L.clashes(); return { widget: 'calendar', drawerPath: '/s/iv', ctx: { widget: 'calendar' }, reply: c.length ? JP.fmt.day(c[0].a.at) + '的' + c[0].a.t + '与' + c[0].b.t + '仅隔 ' + c[0].gap + ' 分钟。改期邮件已起草好，请确认后发送。' : '未来 7 天日程顺畅，没有冲突。' }; }
    };
    if (kind === 'mail') return {
      source: 'mail',
      steps: [{ k: 'apply', run: () => { const chk = s.apps.filter(a => a.st === 'check' && a.mail); return chk.length ? '识别到 ' + chk[0].mail.from + ' 发件域名与历史记录不一致' : '邮箱招聘通知均已核实'; } }],
      finish: () => { const chk = s.apps.filter(a => a.st === 'check' && a.mail); return { widget: 'mail', drawerPath: chk.length ? '/s/apps/' + chk[0].id : '/s/msg', ctx: { widget: 'mail' }, reply: chk.length ? '有 ' + chk.length + ' 封发件地址异常的通知，请核实邮件内容后选择处理方式。' : '所有异常通知邮件均已处理完毕。' }; }
    };
    if (kind === 'privacy') return {
      steps: [{ k: 'privacy', run: () => '读取 L' + s.vis.level + ' 公开设置与 ' + s.vis.reqs.filter(q => q.st === 'open').length + ' 条企业查看申请' }],
      finish: () => { const open = s.vis.reqs.filter(q => q.st === 'open'); return { widget: 'privacy', drawerPath: '/s/resume?tab=open', ctx: { widget: 'privacy' }, reply: open.length ? open[0].co + ' 申请查看项目完整材料，授权期限为 ' + open[0].days + ' 天，请在下方审批。' : '暂无待审批的企业查看申请，下方可调整 L1-L3 公开范围。' }; }
    };
    if (kind === 'profile') return {
      steps: [
        { k: 'privacy', run: () => '读取硬软条件与 ' + s.prefs.filter(p => p.st === 'ask').length + ' 条待确认偏好' },
        { k: 'filter', run: () => '按当前意向实时匹配出 ' + L.jobsPass().length + ' 个岗位' }
      ],
      finish: () => ({ widget: 'exp', params: { tab: 'want' }, drawerPath: '/s/resume?tab=me', ctx: { widget: 'exp' }, reply: '已加载你的求职意向（当前符合硬条件 ' + L.jobsPass().length + ' 个岗位），下方可直接增改意向城市与软条件。' })
    };
    if (kind === 'assets' || kind === 'exps') {
      const batches = s.inbox.filter(b => b.st === 'new');
      const batch = kind === 'assets' && (batches.find(b => text.includes(b.name)) || (/分组|整理|上传|课程材料/.test(text) && batches[0]));
      return {
        steps: [
          { k: 'assets', run: () => '找到 ' + batches.length + ' 批待整理材料与 ' + (s.conns.repo.on ? JP.sum(s.exps, e => e.repo?.more?.length || 0) : 0) + ' 份待导入的仓库文件' },
          { k: 'exps', run: () => '当前还有 ' + JP.sum(s.exps, e => e.claims.filter(c => !c.ok).length) + ' 条经历描述待确认' }
        ],
        finish: () => ({ widget: 'exp', params: { tab: 'todo' }, drawerPath: batch ? '/s/resume/import/' + batch.id : '/s/resume?tab=exp', ctx: { widget: 'exp' }, reply: batch ? '请在「' + batch.name + '」中编辑分组，确认后再收录为项目经历。' : '可以在下方核对经历描述和待整理的材料。' })
      };
    }
    if (kind === 'filter') {
      const base = lastW === 'jobs' ? activeCtx.jobParams : null;
      const params = parseJobFilter(text, base);
      return {
        steps: [
          { k: 'privacy', run: () => '加载硬条件（' + s.profile.want.cities.join('、') + ' · ' + s.profile.want.pay + ' 万+）' },
          { k: 'filter', run: () => '按「' + jobLabelOf(params) + '」从 ' + L.jobsOpen().length + ' 个在招岗位筛出 ' + runJobFilter(params).length + ' 个' },
          { k: 'match', run: () => '结合 ' + L.myClaims().length + ' 条已确认经历证据完成排序' }
        ],
        finish: () => { const rows = runJobFilter(params), lbl = jobLabelOf(params); return { widget: 'jobs', params, drawerPath: '/s/jobs', ctx: { widget: 'jobs', jobParams: params }, reply: '按「' + lbl + '」筛出 ' + rows.length + ' 个符合硬条件的岗位。可继续调整城市、薪资或工作制。' }; }
      };
    }
    if (kind === 'match') return {
      steps: [
        { k: 'exps', run: () => '汇总 ' + L.myClaims().length + ' 条已确认经历证据' },
        { k: 'match', run: () => { const a = target, sum = L.matchSum(L.matchOf(L.job(a.jobId), L.myClaims())); return L.co(a.co).name + '：' + sum.ok + ' 条有材料，' + sum.self + ' 条仅本人描述，' + sum.check + ' 条待面试核实'; } }
      ],
      finish: () => { const a = target; return { widget: 'resume', params: { appId: a.id }, drawerPath: '/s/apps/' + a.id + '/match', ctx: { widget: 'resume', appId: a.id }, reply: '已完成' + L.co(a.co).name + '的任职要求逐条对照，下方可直接处理对应定制简历修改。' }; }
    };
    if (kind === 'resume') {
      const a = target;
      return {
        steps: [
          { k: 'assets', run: () => '检查代码仓库与项目附件材料' },
          { k: 'exps', run: () => { return resumeFixes(L.resume(a.resume)).length ? '有材料数据与简历描述存在差异，请核对' : '核对项目经历证据状态'; } },
          { k: 'match', run: () => { const sum = L.matchSum(L.matchOf(L.job(a.jobId), L.myClaims())); return '重算' + L.co(a.co).name + '匹配度：' + sum.ok + ' 条有材料证明'; } },
          { k: 'resume', run: () => { const r = L.resume(a.resume); if (/全部采纳|采纳/.test(text) && r.pending.length) A.rAcceptAll(r.id); else if (/定稿/.test(text) && !r.locked && !r.pending.length) A.rLock(r.id); const rn = L.resume(a.resume); return rn.locked ? '第 ' + rn.n + ' 版已定稿锁定' : '汇总第 ' + rn.n + ' 版 ' + rn.pending.length + ' 处待确认改动'; } }
        ],
        finish: () => { const rNow = L.resume(a.resume); return { widget: 'resume', params: { appId: a.id }, drawerPath: '/s/apps/' + a.id + '/resume', ctx: { widget: 'resume', appId: a.id }, reply: L.co(a.co).name + '定制简历第 ' + rNow.n + ' 版已就绪。' + (rNow.locked ? '可查看已定稿的简历。' : rNow.pending.length ? '请逐项核对修改建议。' : '可查看完整简历并确认定稿。') }; }
      };
    }
    if (kind === 'offer') return {
      steps: [
        { k: 'apply', run: () => '读取已进入 Offer 阶段的 ' + s.apps.filter(a => a.st === 'offer').length + ' 条投递' },
        { k: 'offer', run: () => '比对年薪、签字费、公积金与未确认条款' }
      ],
      finish: () => ({ widget: 'offers', drawerPath: '/s/apps/offers', ctx: { widget: 'offers' }, reply: '你有 ' + s.apps.filter(a => L.offerOpen(a)).length + ' 个 Offer 待答复，可在下方核对条款和截止日期。' })
    };
    if (kind === 'mock') {
      const a = appHit || (/下一场/.test(text) ? null : L.app(activeCtx?.appId)) || JP.nextInterview();
      if (!a) return { steps: [], finish: () => ({ drawerPath: '/s/iv?tab=mock', reply: '暂无即将开始的面试。可以在模拟面试页选择岗位练习。' }) };
      const wantIntro = /自我介绍/.test(text);
      return {
        steps: [
          { k: 'exps', run: () => '提取与' + L.co(a.co).name + '最相关的实习与项目经历' },
          { k: 'resume', run: () => '定位简历中缺乏材料证明的薄弱描述' },
          { k: 'mock', run: () => { if (wantIntro && JP.WS && JP.WS.genIntro) { const t = JP.WS.genIntro(a); JP.set(() => { L.app(a.id).ws.intro = t; }); return '已按定制简历生成自我介绍，并定位 ' + JP.IV.focus(a).length + ' 个追问重点'; } return '定位 ' + JP.IV.focus(a).length + ' 个高频追问点，就绪模拟面试'; } }
        ],
        finish: () => ({ widget: 'iv', params: { appId: a.id, showIntro: wantIntro }, drawerPath: '/s/apps/' + a.id + '/prep', ctx: { widget: 'iv', appId: a.id }, reply: (wantIntro ? '已按定制简历写好自我介绍，' : '') + '围绕' + L.co(a.co).name + '梳理出 ' + JP.IV.focus(a).length + ' 个最可能被追问的点，可直接在对话中开练模拟面试。' })
      };
    }
    if (kind === 'grow') return {
      steps: [
        { k: 'mock', run: () => '汇总历次模拟面试与复盘薄弱项' },
        { k: 'grow', run: () => '对照意向岗位生成 ' + s.tasks.filter(k => !k.done).length + ' 项提升任务' }
      ],
      finish: () => ({ widget: 'grow', drawerPath: '/s/grow?tab=dev', ctx: { widget: 'grow' }, reply: '已汇总当前能力短板与提升计划，可直接在下方勾选完成或追加任务。' })
    };
    return {
      steps: [
        { k: 'exps', run: () => '扫描经历库：' + JP.sum(s.exps, e => e.claims.filter(c => !c.ok).length) + ' 条经历待确认' },
        { k: 'resume', run: () => '检视定制简历：' + JP.sum(s.resumes, r => (!r.locked && r.pending ? r.pending.length : 0)) + ' 处改动待确认' },
        { k: 'schedule', run: () => '检查本周日历与邮件：' + L.clashes().length + ' 处面试冲突、' + s.apps.filter(a => a.st === 'check').length + ' 封异常邮件' },
        { k: 'offer', run: () => '核对 Offer 答复：' + s.apps.filter(a => L.offerOpen(a)).length + ' 个进行中 Offer' }
      ],
      finish: () => { const ts = L.todosOpen(); return { widget: 'triage', drawerPath: '/s/apps', ctx: { widget: 'triage' }, reply: ts.length ? '已按主流程巡检完毕，当前共有 ' + ts.length + ' 件事等你处理（按紧急程度排好），点击下方任意一项即可处理，或直接点击上方任意带红点子节点查看并处理。' : '当前所有求职待办均已清零。' }; }
    };
  };

  const InlineMock = ({ mid, onOpenDrawer }) => {
    const m = JP.IV.mock(mid), [ans, setAns] = useState('');
    if (!m) return null;
    const job = L.job(L.app(m.appId).jobId), entries = [];
    m.qs.forEach(q => q.turns.forEach(tn => { entries.push({ who: 'ai', t: tn.q }); entries.push({ who: 'me', t: tn.a || '未作答' }); }));
    if (!m.done && m.ask) entries.push({ who: 'ai', t: m.ask });
    const send = () => { if (!ans.trim() || m.done) return; const txt = ans.trim(); setAns(''); JP.IV.answer(mid, txt); };
    const fillAnswer = () => { const d = JP.IV.prepared(m); if (d) setAns(d); };
    const sum = JP.IV.sum(m), current = m.qs[m.cur], skills = m.qs.filter(q => !JP.IV.isWarmup(q));
    const progress = m.done || !current ? '已完成' : JP.IV.isWarmup(current) ? JP.IV.topic(current)
      : '第 ' + (skills.indexOf(current) + 1) + ' / ' + skills.length + ' 道岗位题';
    return html`<div class="cf-card">
      <div class="cf-card-h"><${Tag} c="lemon">模拟面试<//><b>${L.jobName(job)}</b><span class="sm mut">${progress}</span><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer(m.done ? '/s/iv/report/' + mid : '/s/iv/mock/' + mid)}>全屏面试室</button></div>
      <div class="cf-mock-log">${entries.map((x, i) => html`<div key=${i} class=${cls('cf-ml', x.who === 'me' ? 'me' : 'ai')}><span class="sm mut">${x.who === 'me' ? '你的回答' : '面试官'}</span><p>${x.t}</p></div>`)}</div>
      ${m.done ? html`<div class="cf-card-f"><${Tag} c="mint">讲清 ${sum.good} 题<//>${sum.weak + sum.miss ? html`<${Tag} c="coral">待加强 ${sum.weak + sum.miss} 题<//>` : null}${sum.unanswered ? html`<${Tag} c="plain">未作答 ${sum.unanswered} 题<//>` : null}<span class="sp"></span><${Btn} s="xs" k="p" on=${() => onOpenDrawer('/s/iv/report/' + mid)}>查看完整报告<//></div>`
        : html`<div class="cf-mock-in"><input type="text" class="inp s" placeholder="输入回答，按 Enter 提交" value=${ans} onInput=${e => setAns(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } }} /><${Btn} s="xs" dis=${!!ans.trim()} on=${fillAnswer}>起草回答<//><${Btn} s="xs" k="p" dis=${!ans.trim()} on=${send}>回答<//></div>`}
    </div>`;
  };

  // 只在当前简历中处理实际引用的描述。
  const resumeFixes = r => {
    if (!r || r.locked) return [];
    const ids = new Set([...r.items.flatMap(it => it.bullets.map(b => b.c)), ...r.pending.map(p => p.c)]);
    return [...ids].filter(Boolean).map(id => L.claim(id)?.c).filter(c => c?.fix);
  };

  /* ── 8. 业务操作卡片 ──── */
  const ActionCard = ({ turn, onAsk, onOpenDrawer, onStartMock, onPulse }) => {
    const w = turn.widget, s = JP.S;
    const [subTab, setSubTab] = useState((turn.params && turn.params.tab) || 'todo');
    const [newTask, setNewTask] = useState(''), [newSoft, setNewSoft] = useState('');
    if (!w || w === 'none') return null;
    if (w === 'mock' && turn.mockId) return html`<${InlineMock} mid=${turn.mockId} onOpenDrawer=${onOpenDrawer} />`;

    if (w === 'triage') {
      const ts = L.todosOpen(), mapK = { clash: 'schedule', prep: 'resume', claims: 'exps', access: 'privacy', offer: 'offer', pref: 'profile', verify: 'mail' };
      return html`<div class="cf-card"><div class="cf-card-h"><b>待处理事项</b><span class="sm mut">${ts.length} 件</span><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/s/apps')}>全部投递</button></div>
        ${ts.length ? html`<div class="cf-list">${ts.map((t, i) => html`<div class="cf-li" key=${t.key}><span class="mono b mut" style="width:20px">${i + 1}</span><div class="grow"><b>${t.title}</b><small>${t.small}${t.dueT ? ' · ' + t.dueT : ''}</small></div>${t.out ? html`<${Stamp} out=${true} />` : null}<${Btn} s="xs" k="p" on=${() => onAsk(t.title, mapK[t.type])}>去处理<//></div>`)}</div>` : html`<div class="cf-ok"><${Ic} n="check-circle" c="s" /><span>所有待办均已处理完毕。</span></div>`}</div>`;
    }
    if (w === 'calendar') {
      const list = L.clashes();
      if (!list.length) return html`<div class="cf-ok"><${Ic} n="check-circle" c="s" /><span>当前日程无冲突。</span></div>`;
      const c = list[0], a = L.app(c.b.appId);
      const mail = JP.sp((a.contact || 'HR') + '您好：\n感谢安排' + JP.fmt.wd(c.b.at) + ' ' + JP.fmt.hm(c.b.at) + ' 的' + c.b.short + '。当天有其他安排，请问还有其他可选的面试时间吗？谢谢。\n' + s.profile.name);
      return html`<div class="cf-card cf-gate-card"><div class="cf-card-h"><b>面试日程冲突 · 确认发送改期邮件</b><span class="sp"></span><${Stamp} out=${true} /></div>
        <div class="cf-card-b"><div class="q-2" style="margin-top:0"><div class="clash"><span class="slot"><time>${JP.fmt.hm(c.a.at)}</time>${c.a.t}<small>${c.a.where}，约 ${c.a.dur} 分钟</small></span><em>中间只有 ${c.gap} 分钟</em><span class="slot"><time>${JP.fmt.hm(c.b.at)}</time>${c.b.t}<small>${c.b.where}</small></span></div><div class="box"><b class="sm">改期邮件草稿（发给${c.b.co} ${a.contact || 'HR'}）</b><p class="mail mt6">${mail}</p></div></div></div>
        <div class="cf-card-f"><${Btn} s="s" k="p" on=${() => { A.clashSend(a.id, mail); onPulse('schedule'); JP.toast('改期邮件已发出'); }}>确认发送邮件<//>${UI.MailModal ? html`<${Btn} s="s" on=${() => JP.modal(UI.MailModal, { title: '编辑改期邮件', to: c.b.co, text: mail, on: x => { A.clashSend(a.id, x); onPulse('schedule'); JP.toast('改期邮件已发出'); } })}>编辑邮件<//>` : null}</div></div>`;
    }
    if (w === 'mail') {
      const chk = s.apps.filter(a => a.st === 'check' && a.mail);
      if (!chk.length) return html`<div class="cf-ok"><${Ic} n="check-circle" c="s" /><span>异常结果邮件已核实完毕。</span></div>`;
      const a = chk[0];
      return html`<div class="cf-card"><div class="cf-card-h"><b>${L.co(a.co).name} · 异常域名邮件核实</b><span class="sp"></span><span class="mono sm mut">${a.mail.from}</span></div>
        <div class="cf-card-b"><div class="mail"><b>${a.mail.sub}</b>${'\n'}${a.mail.body}</div></div>
        <div class="cf-card-f"><${Btn} s="s" on=${() => { A.verifyMail(a.id, true); onPulse('apply'); JP.toast('已记为未通过'); }}>记为未通过<//><${Btn} s="s" on=${() => { A.verifyMail(a.id, false); onPulse('apply'); JP.toast('已标记为等待结果'); }}>继续等待<//></div></div>`;
    }
    if (w === 'privacy') {
      const v = s.vis, open = v.reqs.filter(q => q.st === 'open');
      return html`<div class="cf-card"><div class="cf-card-h"><b>对外展示与企业查看申请</b><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/s/resume?tab=open')}>完整设置</button></div>
        <div class="cf-card-b col g10"><div class="box row"><div class="grow"><b>允许企业搜到我</b><p class="sm mut">当前公开到 L${v.level}，完整材料需逐次审批</p></div><${Sw} on=${v.on} set=${x => { A.visSet({ on: x }); onPulse('privacy'); }} label="允许企业搜到我" /></div>
          ${open.map(q => html`<div class="box" style="border-color:var(--ink)" key=${q.id}><div class="row"><b>${q.co} · 申请查看完整材料</b><span class="sp"></span><${Stamp} out=${true} /></div><p class="sm ink2 mt4">${q.who}：${q.why}。同意后 ${q.days} 天内可查看材料，期间可收回授权。</p><div class="row g6 mt8"><${Btn} s="xs" k="p" on=${() => { A.accessReply(q.id, true); onPulse('privacy'); JP.toast('已同意，' + q.days + ' 天内有效'); }}>同意查看<//><${Btn} s="xs" on=${() => { A.accessReply(q.id, false); onPulse('privacy'); JP.toast('已拒绝'); }}>拒绝<//></div></div>`)}
          ${!open.length ? html`<div class="cf-ok"><${Ic} n="check-circle" c="s" /><span>暂无待审批查看申请。</span></div>` : null}</div></div>`;
    }
    if (w === 'exp') {
      const exp = s.exps.find(e => e.claims.some(c => !c.ok)), pend = exp ? exp.claims.filter(c => !c.ok) : [], sure = pend.filter(c => !c.guess), inbox = s.inbox.filter(b => b.st === 'new');
      const fixes = s.exps.flatMap(e => e.claims.filter(c => c.fix));
      const repoMore = !s.conns.repo.on ? [] : s.exps.flatMap(e => (e.repo?.more || []).map(f => ({ e, f })));
      const wnt = s.profile.want, CITY = ['上海', '杭州', '苏州', '南京', '北京', '深圳'];
      return html`<div class="cf-card"><div class="cf-card-h"><div class="tabs hn-cv-tabs">
          <button type="button" class=${subTab === 'todo' ? 'on' : ''} onClick=${() => setSubTab('todo')}>经历与素材</button>
          <button type="button" class=${subTab === 'want' ? 'on' : ''} onClick=${() => setSubTab('want')}>求职意向</button>
        </div><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/s/resume?tab=exp')}>展开完整档案</button></div>
        <div class="cf-card-b">
          ${subTab === 'todo' ? html`<div class="col g10">
            ${fixes.map(c => html`<div class="box row" key=${c.id} style="background:var(--lemon-2)"><div class="grow"><b class="sm">描述修改建议</b><p class="sm ink2 mt4">${c.fix.why} 建议改为：${c.fix.text}</p></div><${Btn} s="xs" k="p" on=${() => { A.claimFix(c.id, true); onPulse('exps'); JP.toast('已更新描述'); }}>采纳修改<//></div>`)}
            ${pend.length ? html`<div class="box"><div class="row"><b class="sm">${exp.name} · ${pend.length} 条待确认</b><span class="sp"></span>${sure.length ? html`<${Btn} s="xs" k="p" on=${() => { A.claimsOkAll(exp.id); onPulse('exps'); JP.toast('已确认 ' + sure.length + ' 条'); }}>批量确认<//>` : null}</div>
              ${sure.length && sure.length < pend.length ? html`<p class="sm mut mt4">批量确认只收录非推断项，助手推断的内容需单独确认。</p>` : null}
              <ol class="says mt8">${pend.map(c => html`<li key=${c.id}><${Ev} s=${c.guess ? 'check' : c.ev} t=${c.guess ? '推断' : ''} /><div><p>${c.text}</p></div><div class="row g6"><${Btn} s="xs" k=${c.guess ? '' : 'p'} on=${() => { A.claimOk(c.id, true); onPulse('exps'); JP.toast('已确认'); }}>确认描述<//><${Btn} s="xs" on=${() => { A.claimOk(c.id, false); onPulse('exps'); JP.toast('已删除描述'); }}>删除描述<//></div></li>`)}</ol></div>` : null}
            ${inbox.map(b => html`<div class="box row" key=${b.id}><${Ic} n="folders" c="m" /><div class="grow"><b>${b.name}</b><p class="sm mut">${b.files.length} 个文件待整理为项目经历</p></div><${Btn} s="xs" k="p" on=${() => onOpenDrawer('/s/resume/import/' + b.id)}>编辑分组<//></div>`)}
            ${repoMore.map(({ e, f }) => html`<div class="box row" key=${f.id}><${Ic} n="git-branch" c="m" /><div class="grow"><b class="mono sm">${f.name}</b><p class="sm mut">${e.name} · 仓库文件待关联</p></div><${Btn} s="xs" k="p" on=${() => JP.UI.linkRepoFile(e, f)}>关联描述<//></div>`)}
            ${!pend.length && !inbox.length && !repoMore.length && !fixes.length ? html`<div class="cf-ok"><${Ic} n="check-circle" c="s" /><span>所有经历、课程材料与仓库证据均已整理完成。</span></div>` : null}
          </div>` : html`<div class="col g10"><p class="sm b">意向城市（实时符合硬条件：${L.jobsPass().length} 个岗位）</p><div class="row wrap g6">${CITY.map(c => html`<button type="button" class=${cls('fchip cf-sm-chip', wnt.cities.includes(c) && 'on')} onClick=${() => { A.wantSet({ cities: wnt.cities.includes(c) ? wnt.cities.filter(x => x !== c) : wnt.cities.concat(c) }); onPulse('privacy'); }}>${c}</button>`)}</div>
            <div class="row g6"><${Input} v=${newSoft} set=${setNewSoft} ph="添加一句软条件，例如：希望有转正机会" onEnter=${v => { if (v.trim()) { A.wantSoftAdd(v); onPulse('privacy'); setNewSoft(''); } }} /><${Btn} s="xs" dis=${!newSoft.trim()} on=${() => { A.wantSoftAdd(newSoft); onPulse('privacy'); setNewSoft(''); }}>添加<//></div></div>`}
        </div></div>`;
    }
    if (w === 'jobs') {
      const p = turn.params || {}, list = runJobFilter(p), ask = s.prefs.find(x => x.st === 'ask');
      return html`<div class="cf-card"><div class="cf-card-h"><b>岗位筛选结果 · ${list.length} 个</b><span class="sm mut">${jobLabelOf(p)}</span><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/s/jobs')}>查看全部职位</button></div>
        <div class="cf-shelf-bar"><span class="sm mut">快速调整：</span>
          <button type="button" class=${cls('fchip cf-sm-chip', p.noBigSmall && 'on')} onClick=${() => onAsk(p.noBigSmall ? '取消排除大小周' : '排除大小周', 'filter')}>排除大小周</button>
          ${s.profile.want.cities.slice(0, 2).map(city => html`<button type="button" class=${cls('fchip cf-sm-chip', p.city === city && 'on')} onClick=${() => onAsk(p.city === city ? '不限城市' : '只看' + city + '的岗位', 'filter')}>${city}</button>`)}
          <button type="button" class=${cls('fchip cf-sm-chip', p.onlyNew && 'on')} onClick=${() => onAsk(p.onlyNew ? '取消今日新增筛选' : '只看今天新增岗位', 'filter')}>今日新增</button></div>
        ${ask ? html`<div class="cf-banner-row"><span class="sm grow">待确认偏好：<b>${ask.t}</b>（${ask.from}）</span><${Btn} s="xs" k="p" on=${() => { A.prefSet(ask.id, 'on'); onPulse('filter'); JP.toast('已记住偏好'); }}>保存偏好<//><${Btn} s="xs" on=${() => { A.prefSet(ask.id, 'del'); onPulse('filter'); }}>忽略<//></div>` : null}
        <table class="tbl"><thead><tr><th>公司与职位</th><th>地点 · 薪资</th><th>证据匹配</th><th></th></tr></thead><tbody>
          ${list.slice(0, 5).map(v => html`<tr key=${v.job.id}><td><b>${v.co.name} · ${v.job.short || v.job.title}</b>${v.isNew ? html` <${Tag} c="coral">新<//>` : null}<small>${v.job.wk} · ${JP.fmt.md(v.job.dl)}截止</small></td>
            <td class="nw">${v.job.city}<small>${L.payText(v.job)}</small></td><td><${Ev} s="ok" t=${v.sum.ok + ' 条有材料'} /></td>
            <td class="nw"><div class="row g6">${v.app ? html`<${Btn} s="xs" on=${() => onOpenDrawer('/s/apps/' + v.app.id)}>工作区<//>` : html`<${Btn} s="xs" k="p" on=${() => { const aid = A.startApp(v.job.id); onPulse('resume'); JP.toast('已生成匹配分析与定制简历'); onOpenDrawer('/s/apps/' + aid); }}>准备投递<//>`}<${Btn} s="xs" on=${() => onOpenDrawer('/s/jobs/' + v.job.id)}>详情<//></div></td></tr>`)}
        </tbody></table></div>`;
    }
    if (w === 'resume') {
      const a = L.app(turn.params?.appId), r = a && L.resume(a.resume);
      if (!a || !r) return null;
      return html`<div class="cf-card"><div class="cf-card-h"><b>${r.name} · 第 ${r.n} 版</b><${Tag} c=${r.locked ? 'mint' : 'lemon'}>${r.locked ? '已定稿' : '未定稿'}<//><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/s/apps/' + a.id + '/resume')}>查看完整简历</button></div>
        <div class="cf-card-b col g8">
          ${resumeFixes(r).map(c => html`<div class="box row" key=${c.id} style="background:var(--mint-2);border-color:#15803D"><div class="grow"><b class="sm">描述修改建议</b><p class="sm ink2 mt4">${c.fix.why} 建议改为：${c.fix.text}</p></div><${Btn} s="xs" k="p" on=${() => { A.claimFix(c.id, true); onPulse('resume'); JP.toast('已更新描述'); }}>采纳修改<//></div>`)}
          ${r.pending.length ? r.pending.map(p => html`<div class="chg" style="margin:0" key=${p.id}><small>${p.kind === 'edit' ? '替换描述' : '调整排序'}</small>${p.before ? html`<p><del>${p.before}</del></p><p><ins>${p.after}</ins></p>` : null}<p class="why-t">${p.why}</p><div class="row g6 mt8"><${Btn} s="xs" k="p" on=${() => { A.rAccept(r.id, p.id); onPulse('resume'); JP.toast('已采纳'); }}>采纳<//><${Btn} s="xs" on=${() => { A.rReject(r.id, p.id); onPulse('resume'); JP.toast('已拒绝'); }}>拒绝<//></div></div>`) : html`<div class="cf-ok"><${Ic} n="check-circle" c="s" /><span>${r.locked ? '已定稿锁定，可前往确认投递。' : '待确认修改已处理完毕，可以定稿。'}</span></div>`}
        </div>
        <div class="cf-card-f">${r.pending.length ? html`<${Btn} s="s" k="p" on=${() => { A.rAcceptAll(r.id); onPulse('resume'); JP.toast('已采纳全部修改'); }}>全部采纳<//>` : null}${!r.locked ? html`<${Btn} s="s" k=${r.pending.length ? '' : 'p'} dis=${!!r.pending.length} on=${() => { A.rLock(r.id); onPulse('lock'); JP.toast('第 ' + r.n + ' 版已定稿'); }}>定稿<//>` : (a.at < 0 ? html`<${Btn} s="s" k="p" on=${() => onOpenDrawer('/s/apps/' + a.id + '/submit')}>核对投递<//>` : null)}<${Btn} s="s" on=${() => JP.printResume && JP.printResume(r.id)}>导出 PDF<//></div></div>`;
    }
    if (w === 'offers') {
      const os = s.apps.filter(a => a.st === 'offer' && a.offer);
      const due = os.filter(a => L.offerOpen(a) && a.offer.reply).sort((a, b) => JP.D(a.offer.reply) - JP.D(b.offer.reply))[0];
      const delay = due ? JP.sp(L.co(due.co).name + ' HR 您好：\n感谢贵司的 Offer。我希望有些时间仔细考虑，请问答复时间可以延后吗？\n' + s.profile.name) : '';
      return html`<div class="cf-card"><div class="cf-card-h"><b>Offer 逐项对比</b><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/s/apps/offers')}>完整对比与答复</button></div>
        <table class="tbl"><thead><tr><th>公司</th><th>年薪估算</th><th>形态</th><th>答复截止</th><th>未确认项</th></tr></thead><tbody>${os.map(a => html`<tr key=${a.id}><td><b>${L.co(a.co).name}</b></td><td class="mono b">${a.offer.year} 万</td><td>${a.offer.oral ? html`<${Tag} c="dash">口头<//>` : '书面'}</td><td>${a.offer.reply ? JP.fmt.md(a.offer.reply) : '待书面'}</td><td>${(a.offer.unknown || []).length ? html`<${Tag} c="lemon">${a.offer.unknown.length} 项待确认<//>` : '齐全'}</td></tr>`)}</tbody></table>
        <div class="cf-card-f">${due && UI.MailModal ? html`<${Btn} s="s" k="p" on=${() => JP.modal(UI.MailModal, { title: '起草延期邮件', to: L.co(due.co).name + ' · HR', text: delay, on: x => { A.offerAsk(due.id, 'delay', x); onPulse('offer'); JP.toast('延期邮件已发出'); } })}>起草延期邮件<//>` : null}<${Btn} s="s" on=${() => onOpenDrawer('/s/apps/offers')}>详细对比与决定<//></div></div>`;
    }
    if (w === 'iv') {
      const a = L.app(turn.params?.appId);
      if (!a) return null;
      const focus = JP.IV.focus(a);
      return html`<div class="cf-card"><div class="cf-card-h"><b>${L.co(a.co).name} · 面试追问重点</b><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/s/apps/' + a.id + '/prep')}>完整准备与面经</button></div>
        <div class="cf-card-b col g8">${turn.params && turn.params.showIntro && a.ws.intro ? html`<div class="box"><b class="sm">自我介绍草稿</b><p class="sm ink2 mt4" style="white-space:pre-wrap">${a.ws.intro}</p></div>` : null}
          <div class="col g6">${focus.slice(0, 3).map(f => html`<div class="row top g8 sm" key=${f.key}><${Ev} s=${f.st} t=${JP.SK[f.key]} /><span class="ink2 grow">${f.t}</span></div>`)}</div></div>
        <div class="cf-card-f"><${Btn} s="s" k="p" ic="play" on=${() => onStartMock(a.id)}>在对话中开始模拟面试<//><${Btn} s="s" on=${() => onAsk('给' + L.co(a.co).name + '写一段自我介绍', 'mock')}>生成自我介绍<//><${Btn} s="s" on=${() => onOpenDrawer('/s/iv?tab=notes')}>查看面经<//></div></div>`;
    }
    if (w === 'grow') {
      const open = s.tasks.filter(k => !k.done);
      return html`<div class="cf-card"><div class="cf-card-h"><b>能力提升计划 · ${open.length} 项未完成</b><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/s/grow?tab=dev')}>查看发展规划</button></div>
        <div class="cf-card-b col g6">${open.map(k => html`<div class="todo-li" key=${k.id}><${Chk} on=${false} set=${() => { A.taskDone(k.id, true); onPulse('grow'); }} /><div class="grow"><p>${k.t}</p><small>${k.why}</small></div></div>`)}
          <div class="row g6 mt8"><${Input} v=${newTask} set=${setNewTask} ph="追加一项提升任务" onEnter=${v => { if (v.trim()) { A.taskAdd({ t: v.trim(), why: '手动添加' }); onPulse('grow'); setNewTask(''); } }} /><${Btn} s="xs" dis=${!newTask.trim()} on=${() => { A.taskAdd({ t: newTask.trim(), why: '手动添加' }); onPulse('grow'); setNewTask(''); }}>添加<//></div></div></div>`;
    }
    if (w === 'skill' && turn.skillOut) {
      const out = turn.skillOut;
      const runAct = a => { if (a.go) onOpenDrawer(a.go); else if (a.run === 'send') onAsk(a.arg); else if (JP.RUN && JP.RUN[a.run]) JP.RUN[a.run](a.arg, JP.ctx, {}); };
      return html`<div class="col g8">${out.card && out.card.items ? html`<div class="msg-card" style="margin-top:0">${out.card.title ? html`<h5>${out.card.title}</h5>` : null}<ul>${out.card.items.map((it, i) => html`<li key=${i}><i>${it.k || i + 1}</i><span>${it.t}</span></li>`)}</ul></div>` : null}${out.acts && out.acts.length ? html`<div class="row wrap g6">${out.acts.map((a, i) => html`<${Btn} key=${i} s="xs" k=${a.pri ? 'p' : ''} on=${() => runAct(a)}>${a.t}<//>`)}</div>` : null}</div>`;
    }
    return null;
  };

  JP.seekerPlan = planAgent;
  UI.HarnessShell = ({path,q,ctx}) => html`<${UI.Workbench} planAgent=${planAgent} ActionCard=${ActionCard} ctx=${ctx} path=${path} q=${q} />`;
})();
