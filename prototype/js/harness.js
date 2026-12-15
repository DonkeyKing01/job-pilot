/* JobPilot · AI 工作台：5 主阶段 × 细粒度子节点线性工作流 + 可点击待办抽屉 + 渐进式多轮执行 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useEffect, useRef } = JP, L = JP.L, A = JP.A, UI = JP.UI, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Stamp, Empty, Sw, Input, Chk, Lv } = UI;

  /* ── 1. 两级工作流拓扑：5 个水平主节点 + 各主节点下 2-3 个清晰子节点 ──── */
  const resumeTarget = () => {
    const apps = JP.S.apps.filter(a => a.st === 'prep' && L.resume(a.resume));
    return apps.find(a => !L.resume(a.resume).locked) || apps[0];
  };
  const seekerStages = () => {
    const s = JP.S;
    const todoExp = s.exps.find(e => e.claims.some(c => !c.ok));
    const todoClaims = JP.sum(s.exps, e => e.claims.filter(c => !c.ok).length);
    const newInbox = s.inbox.filter(b => b.st === 'new').length;
    const repoMore = ((L.exp('p1') || {}).repo || {}).more ? L.exp('p1').repo.more.length : 0;
    const openAccess = s.vis.reqs.filter(q => q.st === 'open').length;

    const newJobs = L.jobsOpen().filter(v => v.isNew).length;
    const openTinv = s.vis.invites.filter(q => q.st === 'open').length;
    const passCount = L.jobsPass().length;
    const staleMatch = s.apps.filter(a => a.st !== 'end' && L.wsStale(a)).length;

    const prepApps = s.apps.filter(a => a.st === 'prep');
    const pendApp = resumeTarget();
    const pendR = pendApp ? L.resume(pendApp.resume) : null;
    const fixes = JP.sum(s.exps, e => e.claims.filter(c => c.fix).length);
    const pendEdits = JP.sum(prepApps, a => { const r = L.resume(a.resume); return r && !r.locked ? r.pending.length : 0; }) + fixes;
    const unlockedCount = prepApps.filter(a => { const r = L.resume(a.resume); return r && !r.locked && !r.pending.length; }).length;

    const clashN = L.clashes().length;
    const chkApp = s.apps.find(a => a.st === 'check' && a.mail);
    const mailN = s.apps.filter(a => a.st === 'check' && a.mail).length;
    const invApp = s.apps.find(a => a.invite && a.invite.st === 'open');
    const invN = s.apps.filter(a => a.invite && a.invite.st === 'open').length;
    const suppN = s.apps.filter(a => a.supp && a.supp.some(x => !x.sent && !x.skip)).length;
    const liveApps = L.appSets().live.length;

    const offers = s.apps.filter(a => L.offerOpen(a));
    const offerTodo = offers.filter(a => a.offer.reply && !a.offer.asked).length;
    const fbUnread = s.apps.filter(a => a.ws.feedback && a.ws.feedback.some(f => !f.read)).length;
    const openTasks = s.tasks.filter(k => !k.done).length;

    return [
      {
        k: 'st_exps', step: '01', t: '经历与意向', ic: 'identification-card',
        go: todoExp ? '/s/resume/exp/' + todoExp.id : newInbox ? '/s/resume?tab=exp' : openAccess ? '/s/resume?tab=open' : '/s/resume?tab=exp',
        subs: [
          { k: 'exps', t: '经历证据', ic: 'list-checks', n: todoClaims, hint: s.exps.length + '段', go: todoExp ? '/s/resume/exp/' + todoExp.id : '/s/resume?tab=exp' },
          { k: 'assets', t: '素材仓库', ic: 'folders', n: newInbox, hint: repoMore ? '+' + repoMore + '文件' : '已同步', go: '/s/resume?tab=exp' },
          { k: 'privacy', t: '意向与公开', ic: 'lock-key', n: openAccess, hint: 'L' + s.vis.level, go: openAccess ? '/s/resume?tab=open' : '/s/resume?tab=me' }
        ]
      },
      {
        k: 'st_jobs', step: '02', t: '岗位筛选', ic: 'magnifying-glass',
        go: '/s/jobs',
        subs: [
          { k: 'filter', t: '条件筛选', ic: 'funnel', n: openTinv, hint: newJobs ? '+' + newJobs + '新' : passCount + '岗', go: '/s/jobs' },
          { k: 'match', t: '匹配分析', ic: 'chart-bar', n: 0, hint: staleMatch ? '待重算' : passCount + '符合', go: pendApp ? '/s/apps/' + pendApp.id + '/match' : '/s/jobs' }
        ]
      },
      {
        k: 'st_resume', step: '03', t: '定制简历', ic: 'file-text',
        go: pendApp ? '/s/apps/' + pendApp.id + '/resume' : '/s/resume?tab=open',
        subs: [
          { k: 'resume', t: '修改确认', ic: 'pencil-simple', n: pendEdits, hint: '无改动', go: pendApp ? '/s/apps/' + pendApp.id + '/resume' : '/s/resume?tab=open' },
          { k: 'lock', t: '定稿投递', ic: 'check-circle', n: unlockedCount, hint: pendR && pendR.locked ? '已定稿' : '未定稿', go: pendApp ? '/s/apps/' + pendApp.id + (pendR && pendR.locked ? '/submit' : '/resume') : '/s/apps' }
        ]
      },
      {
        k: 'st_apply', step: '04', t: '投递与日程', ic: 'paper-plane-tilt',
        go: clashN ? '/s/iv' : chkApp ? '/s/apps/' + chkApp.id : '/s/apps',
        subs: [
          { k: 'apply', t: '进度与邮件', ic: 'envelope-simple', n: mailN + suppN, hint: liveApps + '进行中', go: chkApp ? '/s/apps/' + chkApp.id : '/s/apps?tab=you' },
          { k: 'schedule', t: '日程协调', ic: 'calendar-dots', n: clashN + invN, hint: '顺畅', go: clashN ? '/s/iv' : invApp ? '/s/apps/' + invApp.id + '/prep' : '/s/iv' }
        ]
      },
      {
        k: 'st_iv', step: '05', t: '面试与 Offer', ic: 'scales',
        go: offers.length ? '/s/apps/offers' : '/s/iv?tab=mock',
        subs: [
          { k: 'mock', t: '模拟面试', ic: 'chats-circle', n: fbUnread, hint: '可开练', go: '/s/iv?tab=mock' },
          { k: 'offer', t: 'Offer 决策', ic: 'scales', n: offerTodo, hint: offers.length ? offers.length + '个' : '暂无', go: '/s/apps/offers' },
          { k: 'grow', t: '复盘成长', ic: 'plant', n: 0, hint: openTasks ? openTasks + '项' : '已清', go: '/s/grow' }
        ]
      }
    ];
  };

  const entStages = () => {
    const s = JP.S.ent, role = JP.me.id, ts = L.eTodos(role);
    const jdTodos = ts.filter(t => /职位|要求|JD|发布/.test(t.t));
    const talN = role === 'hr' ? s.treqs.filter(q => q.st === 'ok' && !q.seen).length : 0;
    const openJobs = s.jobs.filter(j => j.st === 'open').length;

    const scrN = s.cands.filter(c => c.stage === 'screen').length;
    const mgrN = s.cands.filter(c => c.stage === 'mgr').length;

    const planCands = s.cands.filter(c => c.stage === 'ai' && c.sub === 'plan');
    const planN = role === 'itv' ? planCands.length : 0;

    const repTodos = ts.filter(t => /报告/.test(t.t));
    const evalTodos = ts.filter(t => /评价|决定|邀请|通知/.test(t.t) && !/淘汰通知|Offer/.test(t.t));

    const noticeCands = s.cands.filter(c => (c.stage === 'out' && c.out && c.out.notice && !c.out.notice.sent) || (c.stage === 'offer' && c.sub === 'draft'));
    const revN = s.review.finds.filter(f => f.st === 'open').length;

    return [
      {
        k: 'st_ejd', step: '01', t: '职位与寻访', ic: 'briefcase',
        go: jdTodos[0] ? jdTodos[0].go : '/e/jobs',
        subs: [
          { k: 'e_jd', t: '职位与 JD', ic: 'briefcase', n: jdTodos.length, hint: openJobs + '在招', go: jdTodos[0] ? jdTodos[0].go : '/e/jobs' },
          { k: 'e_talent', t: '公开人才库', ic: 'binoculars', n: talN, hint: L.talents().length + '位', go: talN ? '/e/talent?tab=req' : '/e/talent' }
        ]
      },
      {
        k: 'st_escreen', step: '02', t: '简历筛选', ic: 'users-three',
        go: role === 'mgr' ? '/e/cands?job=j1&stage=mgr' : '/e/cands?job=j1&stage=screen',
        subs: [
          { k: 'e_screen', t: 'HR 初筛', ic: 'users-three', n: role === 'hr' ? scrN : 0, hint: scrN + '人', go: '/e/cands?job=j1&stage=screen' },
          { k: 'e_mgr', t: '经理筛选', ic: 'user', n: role === 'mgr' ? mgrN : 0, hint: mgrN + '人', go: '/e/cands?job=j1&stage=mgr' }
        ]
      },
      {
        k: 'st_eplan', step: '03', t: '面试方案', ic: 'clipboard-text',
        go: planCands[0] ? '/e/iv/plan/' + planCands[0].id : '/e/iv?tab=bank',
        subs: [
          { k: 'e_plan', t: 'AI 方案', ic: 'clipboard-text', n: planN, hint: planCands.length ? planCands.length + '待定' : '就绪', go: planCands[0] ? '/e/iv/plan/' + planCands[0].id : '/e/iv' },
          { k: 'e_bank', t: '题库评分', ic: 'list-checks', n: 0, hint: '第' + s.bank.ver + '版', go: '/e/iv?tab=bank' }
        ]
      },
      {
        k: 'st_eeval', step: '04', t: '评估与报告', ic: 'chats-circle',
        go: repTodos[0] ? repTodos[0].go : evalTodos[0] ? evalTodos[0].go : '/e/iv',
        subs: [
          { k: 'e_report', t: '报告复核', ic: 'file-text', n: repTodos.length, hint: '无积压', go: repTodos[0] ? repTodos[0].go : '/e/iv?tab=todo' },
          { k: 'e_eval', t: '面评决定', ic: 'chats-circle', n: evalTodos.length, hint: '顺畅', go: evalTodos[0] ? evalTodos[0].go : '/e/iv' }
        ]
      },
      {
        k: 'st_eoffer', step: '05', t: 'Offer 与复盘', ic: 'paper-plane-tilt',
        go: role === 'hr' && noticeCands[0] ? '/e/cands/' + noticeCands[0].id : '/e/data?tab=review',
        subs: [
          { k: 'e_offer', t: '通知与 Offer', ic: 'paper-plane-tilt', n: role === 'hr' ? noticeCands.length : 0, hint: '已同步', go: noticeCands[0] ? '/e/cands/' + noticeCands[0].id : '/e/cands' },
          { k: 'e_review', t: '漏斗复盘', ic: 'chart-bar', n: role === 'mgr' ? revN : 0, hint: '已同步', go: '/e/data?tab=review' }
        ]
      }
    ];
  };

  /* ── 2. 路由中文标题与节点反查 ──────────────────────────────────────── */
  const titleOfRoute = p => {
    if (!p) return '详情视图';
    if (p.includes('/s/apps/offers') || p.includes('tab=offers')) return 'Offer 对比与决策';
    if (p.includes('/s/resume/import/')) return '编辑分组';
    if (p.includes('/resume')) return p.includes('/s/apps/') ? '定制简历' : '经历与档案';
    if (p.includes('/match')) return '任职要求匹配分析';
    if (p.includes('/submit')) return '投递确认';
    if (p.includes('/s/jobs')) return '岗位筛选与详情';
    if (p.includes('/s/apps/')) return '岗位工作区';
    if (p.includes('/s/apps')) return '投递进度';
    if (p.includes('/s/iv/mock/')) return '模拟面试室';
    if (p.includes('/s/iv/report/')) return '模拟面试报告';
    if (p.includes('/s/iv')) return '日程与面试准备';
    if (p.includes('/s/grow')) return '能力评估与提升计划';
    if (p.includes('/s/msg')) return '消息中心';
    if (p.includes('/s/set')) return '外部连接与设置';
    if (p.includes('/e/jobs')) return '职位管理与 JD';
    if (p.includes('/e/cands')) return '候选人筛选与详情';
    if (p.includes('/e/iv/plan')) return 'AI 面试方案';
    if (p.includes('/e/iv')) return '面试评估与题库';
    if (p.includes('/e/talent')) return '公开人才库';
    if (p.includes('/e/data')) return '招聘漏斗与复盘';
    return '详情视图';
  };

  const subOfRoute = (side, p) => {
    if (!p) return '';
    if (side === 'e') {
      if (p.includes('/e/talent')) return 'e_talent';
      if (p.includes('/e/jobs')) return 'e_jd';
      if (p.includes('stage=mgr')) return 'e_mgr';
      if (p.includes('/e/cands')) return 'e_screen';
      if (p.includes('/e/iv/plan')) return 'e_plan';
      if (p.includes('tab=bank')) return 'e_bank';
      if (p.includes('/e/iv/report') || p.includes('tab=todo')) return 'e_report';
      if (p.includes('/e/iv')) return 'e_eval';
      if (p.includes('/e/data')) return 'e_review';
      return '';
    }
    if (p.includes('/s/apps/') && p.includes('/match')) return 'match';
    if (p.includes('/s/apps/') && p.includes('/submit')) return 'lock';
    if (p.includes('/s/apps/') && p.includes('/resume')) return 'resume';
    if (p.includes('/s/resume/exp')) return 'exps';
    if (p.includes('tab=open') || p.includes('tab=me')) return 'privacy';
    if (p.includes('/s/resume')) return 'assets';
    if (p.includes('/s/jobs')) return 'filter';
    if (p.includes('tab=offers') || p.includes('/offers')) return 'offer';
    if (p.includes('/s/grow')) return 'grow';
    if (p.includes('/s/iv/mock') || p.includes('/s/iv/report') || p.includes('tab=mock') || p.includes('tab=notes')) return 'mock';
    if (p.includes('/s/iv')) return 'schedule';
    if (p.includes('/s/apps')) return 'apply';
    return '';
  };

  /* ── 3. 岗位筛选状态机 ──────────────────────────────────────────────── */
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

  /* ── 4. 上下文感知多轮 Agent 规划器（每步定位到具体子节点，驱动两级动效） ─ */
  const planAgent = (side, text, hintKind, activeCtx, pageCtx) => {
    const s = JP.S;
    if (side === 'e') {
      const lastW = (activeCtx && activeCtx.widget) || '';
      let k = hintKind || '';
      if (!k) {
        if (/人才/.test(text)) k = 'e_talent';
        else if (/职位|草稿|JD|要求|发布/i.test(text)) k = 'e_jd';
        else if (/初筛|候选人|筛选/.test(text)) k = JP.me.id === 'mgr' ? 'e_mgr' : 'e_screen';
        else if (/题库|评分|方案/.test(text)) k = 'e_plan';
        else if (/报告|评价|面试/.test(text)) k = 'e_eval';
        else if (/通知|淘汰|Offer|许向晚/i.test(text)) k = 'e_offer';
        else if (/漏斗|数据|复盘|风控|支付|卡在/.test(text) || lastW === 'eoffer') k = 'e_review';
        else k = JP.me.id === 'itv' ? 'e_eval' : JP.me.id === 'mgr' ? 'e_mgr' : 'e_screen';
      }
      if (k === 'e_talent') return {
        steps: [{ k: 'e_talent', run: () => '检索到 ' + L.talents().length + ' 位公开人才（含 L1-L3 授权状态）' }],
        finish: () => ({ widget: 'etalent', drawerPath: '/e/talent', ctx: { widget: 'etalent' }, reply: '已检索公开人才库，可直接在下方查看或展开完整筛选与邀投。' })
      };
      if (k === 'e_jd') return {
        steps: [{ k: 'e_jd', run: () => '在招 ' + s.ent.jobs.filter(j => j.st === 'open').length + ' 个，草稿 ' + s.ent.jobs.filter(j => j.st === 'draft').length + ' 个' }],
        finish: () => ({ widget: 'ejobs', drawerPath: '/e/jobs/j2/edit', ctx: { widget: 'ejobs' }, reply: '已读取全部职位与未发布草稿，下方可直接进入编辑、确认任职要求或新建职位。' })
      };
      if (k === 'e_screen' || k === 'e_mgr') {
        const stg = k === 'e_mgr' ? 'mgr' : 'screen';
        return {
          steps: [
            { k: 'e_jd', run: () => '加载岗位任职要求与硬条件标准' },
            { k: stg === 'mgr' ? 'e_mgr' : 'e_screen', run: () => '拉取 ' + s.ent.cands.filter(c => c.stage === stg).length + ' 位待筛选候选人' }
          ],
          finish: () => ({ widget: 'escreen', params: { stage: stg }, drawerPath: '/e/cands?job=j1&stage=' + stg, ctx: { widget: 'escreen', stage: stg }, reply: '已按材料证据排好待筛候选人，可直接在下方通过初筛或查看完整简历。' })
        };
      }
      if (k === 'e_plan' || k === 'e_eval') return {
        steps: [
          { k: 'e_bank', run: () => '读取第 ' + s.ent.bank.ver + ' 版题库与评分表' },
          { k: 'e_plan', run: () => '检查待确认 AI 面试方案' },
          { k: 'e_eval', run: () => '汇总 ' + L.eTodos(JP.me.id).filter(t => /面试|方案|报告|评价/.test(t.t)).length + ' 项待处理评估任务' }
        ],
        finish: () => ({ widget: 'eiv', drawerPath: '/e/iv', ctx: { widget: 'eiv' }, reply: '已汇总当前轮到你处理的面试方案、报告复核与评价任务。' })
      };
      const jid = /风控|j3/.test(text) ? 'j3' : /支付|后端|j1/.test(text) ? 'j1' : (activeCtx && activeCtx.jobId) || 'j1';
      return {
        steps: [
          { k: 'e_eval', run: () => '汇总各环节候选人面评与流转耗时' },
          { k: 'e_offer', run: () => '发现 ' + s.ent.cands.filter(c => c.stage === 'out' && c.out && c.out.notice && !c.out.notice.sent).length + ' 份待审批淘汰通知' },
          { k: 'e_review', run: () => { const fnl = L.funnel(jid), slow = fnl.filter(r => r.n).slice().sort((a, b) => b.days - a.days)[0]; return '定位「' + (L.job(jid).short || jid) + '」最长停留环节：' + (slow ? slow.t + '（' + slow.days.toFixed(1) + ' 天）' : '无'); } }
        ],
        finish: () => ({ widget: 'eoffer', params: { jobId: jid }, drawerPath: '/e/data?tab=review', ctx: { widget: 'eoffer', jobId: jid }, reply: '已同步待发通知与「' + (L.job(jid).short || L.job(jid).title) + '」漏斗复盘，可在此直接审批发出或切换职位对比。' })
      };
    }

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

  /* ── 5. 两级线性工作流面板（5 主节点水平箭头连接 + 各主节点下清晰子节点） ─ */
  const StagePipeline = ({ stages, compact, collapsed, onToggleCollapse, runState, pulseKey, openSubKey, onOpenNode }) => {
    const isRunning = !!(runState && runState.active);
    const activeSub = isRunning ? runState.active : '';
    const prevSub = isRunning ? (runState.prevKey || '') : '';
    const visitedSet = new Set((isRunning && runState.visited) || []);

    const stageIdxOfSub = sk => stages.findIndex(st => st.subs.some(sub => sub.k === sk));
    const activeStageIdx = isRunning ? stageIdxOfSub(activeSub) : -1;
    const prevStageIdx = isRunning && prevSub ? stageIdxOfSub(prevSub) : -1;
    const visitedStageIdxs = isRunning ? stages.map((st, i) => (st.subs.some(sub => visitedSet.has(sub.k)) ? i : -1)).filter(i => i >= 0) : [];
    const firstRunStage = visitedStageIdxs.length ? Math.min.apply(null, visitedStageIdxs) : activeStageIdx;
    const totalRed = JP.sum(stages, st => JP.sum(st.subs, x => x.n));

    const showGrid = !collapsed || isRunning;
    const activeStageObj = activeStageIdx >= 0 ? stages[activeStageIdx] : null;
    const activeSubObj = activeStageObj ? activeStageObj.subs.find(x => x.k === activeSub) : null;

    return html`<section class=${cls('wf-board', compact && 'compact', isRunning && 'running', !showGrid && 'folded')} aria-label="流程主干与子节点">
      <div class="wf-board-h">
        ${isRunning && activeSubObj ? html`<span class="wf-run-pill"><i class="wf-pdot spin"></i>正在运行：<b>${activeStageObj.t} · ${activeSubObj.t}</b></span>`
          : html`<span class="wf-bh-title"><i class="wf-cl-dot"></i><b>流程总览</b><span class="sm mut">${totalRed ? totalRed + ' 项待处理 · 点击任意子节点展开处理' : '全部流程已同步'}</span></span>`}
        <span class="sp"></span>
        ${!isRunning ? html`<button type="button" class="wf-fold-btn" onClick=${onToggleCollapse}>${showGrid ? '收起工作流' : '展开工作流'}</button>` : null}
      </div>
      ${showGrid ? html`<div class="wf-pipe">
        ${stages.map((st, idx) => {
          const stWorking = isRunning && idx === activeStageIdx;
          const stVisited = isRunning && !stWorking && st.subs.some(sub => visitedSet.has(sub.k));
          const stSelected = !isRunning && st.subs.some(sub => sub.k === openSubKey);
          const arrowFlowing = isRunning && prevStageIdx >= 0 && activeStageIdx > prevStageIdx && idx >= prevStageIdx && idx < activeStageIdx;
          const arrowVisited = isRunning && !arrowFlowing && firstRunStage >= 0 && idx >= firstRunStage && idx < activeStageIdx;
          return html`<div key=${st.k} class=${cls('wf-stage', stWorking && 'working', stVisited && 'visited', stSelected && 'selected')} data-wfstage=${st.k}>
            <button type="button" class="wf-st-h" title=${'查看「' + st.t + '」'} onClick=${() => onOpenNode(st.go, st.subs[0].k)}>
              <span class="wf-st-num">${st.step}</span>
              <b class="wf-nt">${st.t}</b>
            </button>
            <div class="wf-subs">
              ${st.subs.map(sub => {
                const working = isRunning && activeSub === sub.k;
                const visited = isRunning && !working && visitedSet.has(sub.k);
                const selected = !isRunning && openSubKey === sub.k;
                const flashing = !isRunning && pulseKey === sub.k;
                return html`<button type="button" key=${sub.k} data-wfn=${sub.k} class=${cls('wf-sub', working && 'working', visited && 'visited', selected && 'selected', flashing && 'flash')} title=${sub.t + '（点击打开对应详情页）'} onClick=${() => onOpenNode(sub.go, sub.k)}>
                  <span class="wf-sub-ic"><${Ic} n=${working ? 'circle-notch' : visited ? 'check' : sub.ic} c=${working ? 's spin' : 's'} /></span>
                  <span class="wf-sub-t">${sub.t}</span>
                  ${sub.n > 0 ? html`<em class="wf-sub-badge">${sub.n}</em>` : html`<span class="wf-sub-hint">${sub.hint}</span>`}
                </button>`;
              })}
            </div>
            ${idx < stages.length - 1 ? html`<div class=${cls('wf-conn', arrowFlowing && 'flowing', arrowVisited && 'visited')} aria-hidden="true">
              <svg viewBox="0 0 22 14" width="22" height="14">
                <line class="base" x1="1" y1="7" x2="15" y2="7" />
                ${arrowFlowing ? html`<line class="beam" x1="1" y1="7" x2="15" y2="7" />` : null}
                <polygon points="21,7 14,3.5 14,10.5" />
              </svg>
            </div>` : null}
          </div>`;
        })}
      </div>` : null}
    </section>`;
  };

  /* ── 6. 抽屉顶部待处理快捷条（保证点红点进抽屉后都能就地处理并消减红点） ── */
  const DrawerActionStrip = ({ side, drawerPath, onPulse }) => {
    if (side !== 's') return null;
    const s = JP.S;
    if (drawerPath.startsWith('/s/jobs')) {
      const ask = s.prefs.find(x => x.st === 'ask');
      if (!ask) return null;
      return html`<div class="wf-dr-alert">
        <div class="row g8"><${Tag} c="lemon">偏好建议<//><span class="sm grow">是否记住偏好「<b>${ask.t}</b>」（${ask.from}）？</span>
          <${Btn} s="xs" k="p" on=${() => { A.prefSet(ask.id, 'on'); onPulse('filter'); JP.toast('已记住偏好'); }}>保存偏好<//>
          <${Btn} s="xs" on=${() => { A.prefSet(ask.id, 'del'); onPulse('filter'); }}>忽略<//>
        </div>
      </div>`;
    }
    return null;
  };

  /* ── 7. 对话内嵌模拟面试 ────────────────────────────────────────────── */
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
    if (w === 'ejobs') return html`<div class="cf-card"><div class="cf-card-h"><b>澄明支付 · 职位列表</b><span class="sp"></span><${Btn} s="xs" k="p" ic="plus" on=${() => onOpenDrawer('/e/jobs/new')}>新建职位<//></div><div class="cf-list">${s.ent.jobs.map(j => html`<div class="cf-li" key=${j.id}><div class="grow"><b>${j.short || j.title}</b><small>${j.type} · ${j.city} · ${j.pay}</small></div><${Tag} c=${j.st === 'open' ? 'mint' : 'lemon'}>${j.st === 'open' ? '招聘中' : '草稿'}<//><${Btn} s="xs" on=${() => onOpenDrawer('/e/jobs/' + j.id + (j.st === 'draft' ? '/edit' : ''))}>打开<//></div>`)}</div></div>`;
    if (w === 'escreen') {
      const stg = (turn.params && turn.params.stage) || 'screen', list = s.ent.cands.filter(c => c.stage === stg);
      return html`<div class="cf-card"><div class="cf-card-h"><b>${stg === 'mgr' ? '用人经理筛选' : 'HR 初筛'} · ${list.length} 人</b><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/e/cands')}>全部候选人</button></div>
        ${list.length ? html`<div class="cf-list">${list.slice(0, 6).map(c => html`<div class="cf-li" key=${c.id}><div class="grow"><b>${c.name}</b><small>${c.sch} · ${c.major}</small></div>${stg === 'screen' && JP.me.id === 'hr' ? html`<${Btn} s="xs" k="p" on=${() => { A.candPass(c.id); onPulse('e_screen'); JP.toast('已通过初筛，转用人经理'); }}>通过初筛<//>` : null}<${Btn} s="xs" on=${() => onOpenDrawer('/e/cands/' + c.id)}>看简历<//></div>`)}</div>` : html`<div class="cf-ok"><${Ic} n="check-circle" c="s" /><span>当前环节候选人已全部筛选完毕。</span></div>`}</div>`;
    }
    if (w === 'eiv') {
      const mine = L.eTodos(JP.me.id).filter(t => /面试|方案|报告|评价/.test(t.t));
      return html`<div class="cf-card"><div class="cf-card-h"><b>面试评估任务</b><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/e/iv?tab=bank')}>题库与评分表</button></div>
        ${mine.length ? html`<div class="cf-list">${mine.map((t, i) => html`<div class="cf-li" key=${i}><div class="grow"><b>${t.t}</b><small>${t.sub}</small></div><${Btn} s="xs" k="p" on=${() => onOpenDrawer(t.go)}>处理<//></div>`)}</div>` : html`<div class="cf-ok"><${Ic} n="check-circle" c="s" /><span>当前无待处理面试任务。</span></div>`}</div>`;
    }
    if (w === 'eoffer') {
      const outs = s.ent.cands.filter(c => c.stage === 'out' && c.out && c.out.notice && !c.out.notice.sent), jid = (turn.params && turn.params.jobId) || 'j1', fnl = L.funnel(jid), finds = s.ent.review.finds.filter(f => f.st === 'open');
      return html`<div class="cf-card"><div class="cf-card-h"><b>通知审批与漏斗复盘</b><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/e/data?tab=review')}>完整数据与复盘</button></div>
        <div class="cf-card-b col g12">
          ${outs.map(c => html`<div class="box" style="border-color:var(--ink)" key=${c.id}><div class="row"><b>${c.name} · 淘汰通知待发送</b><span class="sp"></span><${Stamp} out=${true} /></div><p class="mail mt6">${c.out.notice.draft}</p><div class="row g6 mt8">${JP.me.id === 'hr' ? html`<${Btn} s="xs" k="p" on=${() => { A.noticeSend(c.id, c.out.notice.draft); onPulse('e_offer'); JP.toast('通知已发出'); }}>确认发出<//>` : html`<${Tag} c="lemon">待 HR 发出<//>`}</div></div>`)}
          <div><div class="row g6"><span class="sm mut">切换职位漏斗：</span>${s.ent.jobs.filter(j => j.st === 'open').map(j => html`<button type="button" key=${j.id} class=${cls('fchip cf-sm-chip', jid === j.id && 'on')} onClick=${() => onAsk('看' + (j.short || j.title) + '漏斗', 'e_review')}>${j.short || j.title}</button>`)}</div>
            <div class="pipe mt8">${fnl.map(r => html`<a key=${r.t} onClick=${() => onOpenDrawer('/e/cands?job=' + jid)}><small>${r.t}</small><b>${r.n}</b><small>${r.days.toFixed(1)} 天</small></a>`)}</div></div>
          ${finds.length && JP.me.id === 'mgr' ? html`<div class="box row"><div class="grow"><b class="sm">复盘建议：${finds[0].t}</b><p class="sm mut">${finds[0].fix}</p></div><${Btn} s="xs" k="p" on=${() => { A.reviewFix(finds[0].id, true); onPulse('e_review'); JP.toast('已采纳并更新'); }}>采纳并更新<//></div>` : null}
        </div></div>`;
    }
    if (w === 'etalent') return html`<div class="cf-card"><div class="cf-card-h"><b>公开人才库 · ${L.talents().length} 位</b><span class="sp"></span><button type="button" class="lnk sm" onClick=${() => onOpenDrawer('/e/talent')}>完整筛选与邀投</button></div><div class="cf-list">${L.talents().slice(0, 4).map(t => html`<div class="cf-li" key=${t.id}><div class="grow"><b>${L.talentSee(t) >= 2 ? t.name : L.maskName(t)}</b><small>${t.dir} · ${t.cities.join('、')}</small></div><${Lv} n=${L.talentSee(t)} /><${Btn} s="xs" on=${() => onOpenDrawer('/e/talent')}>查看<//></div>`)}</div></div>`;
    if (w === 'skill' && turn.skillOut) {
      const out = turn.skillOut;
      const runAct = a => { if (a.go) onOpenDrawer(a.go); else if (a.run === 'send') onAsk(a.arg); else if (JP.RUN && JP.RUN[a.run]) JP.RUN[a.run](a.arg, JP.ctx, {}); };
      return html`<div class="col g8">${out.card && out.card.items ? html`<div class="msg-card" style="margin-top:0">${out.card.title ? html`<h5>${out.card.title}</h5>` : null}<ul>${out.card.items.map((it, i) => html`<li key=${i}><i>${it.k || i + 1}</i><span>${it.t}</span></li>`)}</ul></div>` : null}${out.acts && out.acts.length ? html`<div class="row wrap g6">${out.acts.map((a, i) => html`<${Btn} key=${i} s="xs" k=${a.pri ? 'p' : ''} on=${() => runAct(a)}>${a.t}<//>`)}</div>` : null}</div>`;
    }
    return null;
  };

  JP.seekerPlan = planAgent;

  /* ── 9. 主工作台 Shell ──────────────────────────────────────────────── */
  const S_KEY = () => 'jobpilot.wf.v6.' + JP.me.id;
  const loadSess = () => { try { const o = JSON.parse(sessionStorage.getItem(S_KEY()) || 'null'); if (o && Array.isArray(o.list)) return o; } catch (e) {} return { list: [], activeId: null }; };
  const saveSess = st => { try { sessionStorage.setItem(S_KEY(), JSON.stringify(st)); } catch (e) {} };

  const HarnessShell = ({ side, m, pat, path, q, ctx }) => {
    if (side === 's') return html`<${UI.Workbench} planAgent=${planAgent} ActionCard=${ActionCard} ctx=${ctx} path=${path} q=${q} />`;
    const stages = side === 'e' ? entStages() : seekerStages();
    const subMap = {}; stages.forEach(st => st.subs.forEach(sub => { subMap[sub.k] = { sub, stage: st }; }));

    const [st, setSt] = useState(loadSess);
    const [input, setInput] = useState('');
    const [runState, setRunState] = useState(null);
    const [pulseKey, setPulseKey] = useState('');
    const [drawerPath, setDrawerPath] = useState('');
    const [activeSubKey, setActiveSubKey] = useState('');
    const [pop, setPop] = useState('');
    const [boardCollapsed, setBoardCollapsed] = useState(false);
    const timersRef = useRef([]), boxRef = useRef(), streamRef = useRef();

    const clearTimers = () => { timersRef.current.forEach(clearTimeout); timersRef.current = []; };
    useEffect(() => () => clearTimers(), []);
    useEffect(() => { clearTimers(); setSt(loadSess()); setRunState(null); setPulseKey(''); setDrawerPath(''); setActiveSubKey(''); setPop(''); setBoardCollapsed(false); }, [JP.me.id, side]);
    useEffect(() => { JP.focusAsk = () => boxRef.current && boxRef.current.focus(); return () => { JP.focusAsk = null; }; }, []);

    const qsStr = Object.keys(q).length ? '?' + new URLSearchParams(q).toString() : '';
    const fullPath = path + qsStr;
    useEffect(() => { if (pat === 's/home' || pat === 'e/home') { setDrawerPath(''); setActiveSubKey(''); } else { setDrawerPath(fullPath); } }, [fullPath, pat]);

    const updateSt = fn => setSt(prev => { const next = fn(prev); saveSess(next); return next; });
    const activeSess = st.list.find(x => x.id === st.activeId) || null;
    const turns = activeSess ? activeSess.turns : [];
    const isHome = !activeSess;
    const isBusy = !!(runState && runState.active);
    const openSubKey = drawerPath ? (activeSubKey || subOfRoute(side, drawerPath)) : '';

    useEffect(() => { const el = streamRef.current; if (!el) return; const last = el.querySelector('.cf-turn:last-child'); if (last) el.scrollTop = Math.max(0, last.offsetTop - 10); else el.scrollTop = el.scrollHeight; }, [turns.length, isBusy, st.activeId]);

    const pulseNode = k => { setPulseKey(k); setTimeout(() => setPulseKey(cur => (cur === k ? '' : cur)), 850); };
    const openDrawer = (p, subK) => { setPop(''); setActiveSubKey(subK || subOfRoute(side, p)); setDrawerPath(p); if (p !== fullPath) JP.go(p); };
    const closeDrawer = () => { setDrawerPath(''); setActiveSubKey(''); if (pat !== 's/home' && pat !== 'e/home') JP.go('/' + side + '/home'); };
    const onOpenNode = (goPath, subK) => {
      if (isBusy) return;
      if (drawerPath && openSubKey === subK && drawerPath === goPath) { closeDrawer(); return; }
      openDrawer(goPath, subK);
    };
    const newChat = () => { clearTimers(); setRunState(null); setBoardCollapsed(false); updateSt(p => Object.assign({}, p, { activeId: null })); setDrawerPath(''); setActiveSubKey(''); setPop(''); if (pat !== 's/home' && pat !== 'e/home') JP.go('/' + side + '/home'); };

    const runPrompt = (rawText, hintKind, overrideCtx) => {
      const text = String(rawText || input || '').trim();
      if (!text || isBusy) return;
      clearTimers(); setInput(''); setPop('');
      const sessCtx = activeSess ? activeSess.ctx : null;
      const plan = planAgent(side, text, hintKind, sessCtx, overrideCtx || ctx);
      const steps = plan.steps || [];
      const tid = JP.uid('t');

      updateSt(prev => {
        const pendingTurn = { id: tid, prompt: text, busy: true, stepLogs: [], at: JP.stamp() };
        if (!prev.activeId || !prev.list.some(x => x.id === prev.activeId)) {
          const sid = JP.uid('s');
          return { list: [{ id: sid, title: JP.cut(text, 16), ctx: null, turns: [pendingTurn], at: JP.stamp() }].concat(prev.list), activeId: sid };
        }
        return { list: prev.list.map(x => x.id === prev.activeId ? Object.assign({}, x, { turns: x.turns.concat(pendingTurn) }) : x), activeId: prev.activeId };
      });

      const STEP_MS = 680;
      const visited = [], logs = [];
      steps.forEach((step, idx) => {
        const tm = setTimeout(() => {
          let finding = '';
          try { finding = step.run ? step.run() : ''; } catch (err) { console.error(err); }
          const hit = subMap[step.k];
          const label = hit ? hit.stage.t + ' · ' + hit.sub.t : step.k;
          logs.push({ k: step.k, name: label, text: finding, active: true });
          if (logs.length > 1) logs[logs.length - 2].active = false;
          const prevKey = idx > 0 ? steps[idx - 1].k : '';
          if (prevKey && prevKey !== step.k && !visited.includes(prevKey)) visited.push(prevKey);
          setRunState({ active: step.k, prevKey, visited: visited.slice() });
          updateSt(prev => ({ list: prev.list.map(x => x.id === prev.activeId ? Object.assign({}, x, { turns: x.turns.map(tr => tr.id === tid ? Object.assign({}, tr, { stepLogs: logs.map(z => Object.assign({}, z)) }) : tr) }) : x), activeId: prev.activeId }));
        }, idx * STEP_MS);
        timersRef.current.push(tm);
      });

      const doneTm = setTimeout(() => {
        const out = plan.finish();
        logs.forEach(z => { z.active = false; });
        const lastKey = steps.length ? steps[steps.length - 1].k : '';
        setRunState(null);
        if (lastKey) pulseNode(lastKey);
        updateSt(prev => ({
          list: prev.list.map(x => x.id === prev.activeId ? Object.assign({}, x, {
            ctx: out.ctx || x.ctx,
            turns: x.turns.map(tr => tr.id === tid ? Object.assign({}, tr, { busy: false, stepLogs: logs.map(z => Object.assign({}, z)), reply: out.reply, widget: out.widget, skillOut: out.skillOut, params: out.params, drawerPath: out.drawerPath }) : tr)
          }) : x),
          activeId: prev.activeId
        }));
      }, Math.max(1, steps.length) * STEP_MS + 180);
      timersRef.current.push(doneTm);
    };

    const startMock = appId => {
      const mid = JP.IV.start(appId, { n: 5 }), coName = L.co(L.app(appId).co).name;
      const count = JP.IV.mock(mid).qs.filter(q => !JP.IV.isWarmup(q)).length;
      pulseNode('mock');
      updateSt(prev => {
        const tr = { id: JP.uid('t'), prompt: '开始 ' + coName + ' 模拟面试', busy: false, stepLogs: [{ k: 'mock', name: '面试与 Offer · 模拟面试', text: '生成 ' + count + ' 道岗位题，先从自我介绍开始', active: false }], reply: '模拟面试已开始，请在下方输入你的回答。', widget: 'mock', mockId: mid, at: JP.stamp() };
        if (!prev.activeId) { const sid = JP.uid('s'); return { list: [{ id: sid, title: coName + '模拟面试', ctx: { widget: 'iv', appId }, turns: [tr], at: JP.stamp() }].concat(prev.list), activeId: sid }; }
        return { list: prev.list.map(x => x.id === prev.activeId ? Object.assign({}, x, { turns: x.turns.concat(tr) }) : x), activeId: prev.activeId };
      });
    };

    const runRef = useRef(runPrompt); runRef.current = runPrompt;
    useEffect(() => { JP.harnessAsk = (txt, pageCtx) => runRef.current(txt, '', pageCtx); return () => { JP.harnessAsk = null; }; }, []);

    const s = JP.S;
    const conns = side === 's' ? [['mail', '邮箱', s.conns.mail.on], ['cal', '日历', s.conns.cal.on], ['repo', '代码仓库', s.conns.repo.on]] : [['ats', '投递直连', true], ['iv', '面试引擎', true], ['tal', '人才库', true]];
    const switchView = v => { if (v === 'classic') JP.setView('classic', drawerPath || ('/' + side + '/home')); else JP.setView('agent'); };
    const heroHints = side === 'e' ? ['拉取待初筛候选人列表', '发出积压淘汰通知并看漏斗', '检查草稿职位待确认的任职要求', '检索公开人才库'] : ['查看待办', '检查定制简历', '查看推荐职位', '准备下一场面试'];
    const drawerMatch = drawerPath && JP.matchRoute ? JP.matchRoute(drawerPath) : null;

    const ComposerBar = ({ placeholder }) => html`<div class="wf-comp-wrap">
      <div class="cf-box wf-composer">
        <div class="cf-in-row">
          <input ref=${boxRef} type="text" aria-label="主输入框" placeholder=${placeholder} value=${input} disabled=${isBusy} onInput=${e => setInput(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); runPrompt(); } }} />
          <button type="button" class="hn-send" aria-label="发送" disabled=${!input.trim() || isBusy} onClick=${() => runPrompt()}><${Ic} n="arrow-up" c="m" /></button>
        </div>
        <div class="wf-comp-foot">
          <button type="button" class=${cls('wf-conn-pill', pop === 'conn' && 'on')} onClick=${() => setPop(pop === 'conn' ? '' : 'conn')}>
            <i class="wf-pdot"></i><span>已连接：${conns.filter(c => c[2]).map(c => c[1]).join(' · ') || '未连接'}</span>
          </button>
          <span class="sp"></span>
          <span class="sm mut">Enter 发送</span>
        </div>
      </div>
      ${pop === 'conn' ? html`<div class="wf-conn-pop"><div class="row" style="padding:8px 12px;border-bottom:1px solid var(--line)"><b class="sm">已连接数据源与自动规则</b><span class="sp"></span><button type="button" class="ibtn" aria-label="关闭数据源弹窗" onClick=${() => setPop('')}><${Ic} n="x" c="s" /></button></div>
        <div class="wf-hist-list">
          ${side === 's' ? [['mail', '学校邮箱', s.conns.mail.acc], ['cal', '手机日历', s.conns.cal.acc], ['repo', '代码仓库', s.conns.repo.acc]].map(x => html`<div class="row" style="padding:6px 8px" key=${x[0]}><div class="grow"><b class="sm">${x[1]}</b><small class="mut" style="display:block">${x[2]}</small></div><${Sw} on=${s.conns[x[0]].on} set=${v => JP.set(st0 => { st0.conns[x[0]].on = v; })} label=${x[1]} /></div>`) : conns.map(x => html`<div class="row" style="padding:6px 8px" key=${x[0]}><b class="sm grow">${x[1]}</b><${Tag} c="mint">在线<//></div>`)}
          ${side === 's' ? html`<hr class="hr" style="margin:6px 0" /><div class="row" style="padding:4px 8px"><span class="sm grow">后台自动巡检（刷新进度/识邮件/搜职位）</span><${Sw} on=${!s.auto.paused} set=${v => JP.set(st0 => { st0.auto.paused = !v; })} label="后台自动巡检" /></div>` : null}
        </div></div>` : null}
    </div>`;

    return html`<div class="wf-shell">
      <${UI.TopBar} side=${side} cur=${drawerPath.includes('/msg') ? 'msg' : drawerPath.includes('/set') ? 'set' : ''} onBrand=${newChat} onSwitch=${switchView} onMsg=${() => openDrawer('/' + side + '/msg', '')} onSet=${() => openDrawer('/' + side + '/set', '')} />

      <div class="wf-canvas">
        <div class="wf-top-wrap">
          <${StagePipeline} stages=${stages} compact=${!isHome} collapsed=${boardCollapsed} onToggleCollapse=${() => setBoardCollapsed(!boardCollapsed)} runState=${runState} pulseKey=${pulseKey} openSubKey=${openSubKey} onOpenNode=${onOpenNode} />
        </div>

        <div class="wf-body">
          <section class=${cls('wf-main wf-pane', isHome && 'is-home')} aria-label="AI 对话工作区">
            <div class="wf-pane-h">
              <span class="row g6"><${Ic} n="sparkle" c="s" /><b class="sm">${isHome ? 'AI 工作助手' : (activeSess ? activeSess.title : 'AI 工作助手')}</b></span>
              <span class="sp"></span>
              ${!isHome ? html`<${Btn} s="xs" ic="plus" on=${newChat}>新对话<//>` : null}
              ${st.list.length ? html`<button type="button" class=${cls('fchip cf-sm-chip', pop === 'hist' && 'on')} onClick=${() => setPop(pop === 'hist' ? '' : 'hist')}>历史对话</button>` : null}
            </div>

            ${pop === 'hist' ? html`<div class="wf-hist-pop"><div class="row" style="padding:8px 12px;border-bottom:1px solid var(--line)"><b class="sm">历史对话 · ${st.list.length} 条</b><span class="sp"></span><button type="button" class="ibtn" aria-label="关闭历史对话" onClick=${() => setPop('')}><${Ic} n="x" c="s" /></button></div>
              <div class="wf-hist-list">${st.list.map(s0 => html`<button type="button" key=${s0.id} class=${cls('cf-s-item', st.activeId === s0.id && 'on')} onClick=${() => { updateSt(p => Object.assign({}, p, { activeId: s0.id })); setPop(''); }}><${Ic} n="chats-circle" c="s" /><span class="cf-s-title">${s0.title}</span><small class="mono mut nw">${s0.turns.length}</small></button>`)}</div></div>` : null}

            ${isHome ? html`<div class="wf-hero-ask">
              <div class="wf-hero-lead">
                <b class="dsp" style="font-size:26px">想推进哪一步，直接说</b>
                <p class="sm mut mt4">输入目标由 Agent 自动跨流程执行，或点击上方带红点子节点直接查看并处理</p>
              </div>
              <${ComposerBar} placeholder=${side === 'e' ? '告诉 Agent 你想做什么，例如：拉取待初筛候选人列表并看漏斗…' : '输入你的求职目标，或选择下方操作'} />
              <div class="cf-hints mt14">${heroHints.map(h => html`<button type="button" key=${h} onClick=${() => runPrompt(h)}>${h}</button>`)}</div>
            </div>` : html`<div class="wf-chat-zone">
              <div class="wf-stream" ref=${streamRef}>
                <div class="wf-stream-in">
                  ${turns.map(tr => html`<div class="cf-turn" key=${tr.id}>
                    <div class="cf-user-row"><div class="cf-user">${tr.prompt}</div></div>
                    <div class="cf-ai-block">
                      ${(tr.stepLogs || []).length ? html`<ol class="wf-steps">${tr.stepLogs.map((lg, i) => html`<li key=${i} class=${lg.active ? 'now' : 'done'}><${Ic} n=${lg.active ? 'circle-notch' : 'check'} c=${lg.active ? 's spin' : 's'} /><b>${lg.name}</b><span>${lg.text}</span></li>`)}</ol>` : null}
                      ${!tr.busy ? html`<p class="cf-reply">${tr.reply}</p>
                        <${ActionCard} turn=${tr} onAsk=${(txt, hk) => runPrompt(txt, hk)} onOpenDrawer=${p => openDrawer(p)} onStartMock=${startMock} onPulse=${pulseNode} />
                        ${tr.drawerPath ? html`<div class="cf-turn-foot"><button type="button" class="lnk sm" onClick=${() => openDrawer(tr.drawerPath)}>在右侧展开「${titleOfRoute(tr.drawerPath)}」</button></div>` : null}` : null}
                    </div>
                  </div>`)}
                </div>
              </div>
              <div class="wf-dock"><div class="wf-dock-in"><${ComposerBar} placeholder=${isBusy ? 'Agent 正在工作流节点中推进…' : side === 's' ? '输入下一步想处理的事项' : '继续告诉 Agent 下一步做什么（如「全部采纳」「定稿」「只看杭州」）'} /></div></div>
            </div>`}
          </section>

          ${drawerMatch ? html`<aside class="cf-drawer wf-pane" aria-label="详情抽屉">
            <div class="wf-pane-h">
              <b class="sm grow">${titleOfRoute(drawerPath)}</b>
              <button type="button" class="ibtn" aria-label="关闭详情" onClick=${closeDrawer}><${Ic} n="x" c="s" /></button>
            </div>
            <${DrawerActionStrip} side=${side} drawerPath=${drawerPath} onPulse=${pulseNode} />
            <div class="cf-dr-body"><${drawerMatch.m.r.C} ...${drawerMatch.m.p} q=${drawerMatch.q} ctx=${ctx} /></div>
          </aside>` : null}
        </div>
      </div>
    </div>`;
  };

  JP.UI.HarnessShell = HarnessShell;
})();
