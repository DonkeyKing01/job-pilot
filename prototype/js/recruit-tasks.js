/* 招聘工作台。保留执行时的对象范围，进度和操作权限始终从候选人记录读取。 */
(function () {
  'use strict';
  const JP = window.JP, L = JP.L;
  const role = () => JP.me.id === 'hr' ? 'hr' : 'mgr';
  const name = j => j?.short || j?.title || '未命名职位';
  const enterpriseJob = id => JP.by(JP.S.ent.jobs, id);
  const jobUrl = j => '/e/jobs/' + j.id + (j.st === 'draft' ? '/edit' : '');
  const candUrl = c => '/e/cands/' + c.id;
  const listUrl = (j, stage) => '/e/cands?job=' + j.id + (stage ? '&stage=' + stage : '');
  const ref = (kind, x) => ({kind, id:x.id});
  const refsOf = (kind, xs) => xs.map(x => ref(kind,x));
  const item = (title, detail, url) => ({title, detail, url});
  const stage = c => L.candTurn(c).t;
  const notice = c => c.stage === 'out' ? c.out?.notice : c.pending;
  const pending = c => !notice(c)?.sent && !!notice(c)?.draft;
  const waitingFor = (c, kind) => kind === 'notice'
    ? pending(c) && L.candTurn(c).who === 'hr' && (c.stage === 'out' || c.sub === 'invite' || c.sub === 'notify')
    : c.stage === 'screen';
  // 创建任务时冻结 ID 列表。已转交、已发送的记录仍留在原会话中。
  function ids(kind = 'screen', jobId) {
    const rows = L.candsOf(jobId).filter(c => waitingFor(c, kind));
    if (kind === 'notice') rows.sort((a,b) => Number(b.sub === 'invite') - Number(a.sub === 'invite'));
    return rows.map(c => c.id);
  }
  function state(list, kind = 'screen') {
    const all = [...new Set(list || [])].map(id => L.cand(id)).filter(Boolean);
    const waiting = all.filter(c => waitingFor(c, kind));
    const handed = all.filter(c => c.hist?.some(h => h.s === 'mgr'));
    const sent = all.filter(c => !pending(c) && (c.stage === 'out'
      ? c.out?.notice?.sent
      : c.iv?.invite?.at || c.acts?.some(a => a.t.includes('通过通知'))));
    return {all, waiting, handed, sent};
  }
  const due = c => c.offer?.reply ? ' · ' + JP.fmt.dt(c.offer.reply) + ' 前答复' : '';
  const skill = k => JP.SK[k] || k;
  const keys = rows => rows.map(r => skill(r.req.key)).join('、');
  const open = j => j.st === 'open';
  const draftStatus = j => {
    const t = L.jobTurn(j);
    return t ? '待' + (t.who === 'hr' ? ' HR ' : '用人负责人') + t.t : '';
  };

  function describe({kind,id}) {
    if (!id) return;
    const record = (title, detail, url, ic, value) => {
      const raw = JSON.stringify([title,detail,value]);
      let sig = 0;
      for (let i=0;i<raw.length;i++) sig = (Math.imul(sig,31) + raw.charCodeAt(i)) | 0;
      return {kind,id,title,detail,url,ic,sig};
    };
    if (kind === 'job') {
      const j = enterpriseJob(id);
      if (!j) return;
      const count = L.stageCount(id);
      const state = j.st === 'draft' ? draftStatus(j) : (open(j) ? '在招' : '已关闭') + ' · ' + count.live + ' 人在流程中';
      return record(name(j), [j.city,state].filter(Boolean).join(' · '), jobUrl(j), 'briefcase', [j,count]);
    }
    if (kind === 'talent') {
      const t = L.talent(id);
      if (!t) return;
      const level = L.talentSee(t);
      const title = level >= 2 ? t.name : L.maskName(t);
      const detail = [t.dir,t.grad + ' 届',['','基本信息','简历摘要','已授权查看材料'][level]].join(' · ');
      return record(title, detail, '/e/talent?tid=' + id, 'user', [t.cities,level >= 2 ? t.sk : t.sk.map(s => s.key)]);
    }
    const c = L.cand(id);
    if (!c) return;
    const jn = name(enterpriseJob(c.jobId)), p = c.iv?.plan, r = c.iv?.report;
    if (kind === 'cand') return record(c.name, jn + ' · ' + stage(c), candUrl(c), 'user', c);
    if (kind === 'plan' && p) return record(c.name + ' · 面试方案', p.qs.length + ' 道题 · ' + (p.ok ? '已确认' : '待确认'), '/e/iv/plan/' + id, 'list-checks', p);
    if (kind === 'report' && r) return record(c.name + ' · 面试报告', r.items.length + ' 道题 · ' + (r.reviewed ? '已复核' : '待复核'), '/e/iv/report/' + id, 'clipboard-text', r);
  }

  function groups() {
    const {jobs,cands} = JP.S.ent;
    const mgr = role() === 'mgr', j = jobs.find(open), draft = jobs.find(x => x.st === 'draft');
    const person = sub => cands.find(c => c.sub === sub)?.name;
    const who = cands.find(c => c.stage === (mgr ? 'mgr' : 'screen'))?.name;
    const target = j ? name(j).replace(/（.*?）/g,'') : '';
    const todo = ['list-checks','查看待办','按招聘环节整理今天需要我处理的事'];
    const cal = ['calendar-dots','查看面试日程','接下来三天有哪些面试，哪些人还没完成 AI 面试？'];
    const msg = ['envelope-simple','核对通知草稿','整理待发的面试邀请和结果通知，核对收件人和内容'];
    const plan = ['microphone',mgr ? '检查面试方案' : '查看面试方案',person('plan') ? '检查' + person('plan') + '的面试方案，看看哪些经历还需要追问' : '检查待确认的 AI 面试方案'];
    const report = ['clipboard-text',mgr ? '复核面试报告' : '查看面试报告',person('report') ? '整理' + person('report') + '的面试报告，标出需要复核的原话' : '汇总待复核的 AI 面试报告'];
    return [
      ['招聘待办',mgr ? [todo, ['users-three','复核候选人','复核通过初筛的候选人，列出需要面试核实的经历'], plan, report]
        : [todo, ['funnel','简历初筛','对照在招职位的要求，整理待初筛简历和证明材料'], cal, msg]],
      ['职位与人才',[
        ['briefcase','检查职位要求',draft ? '检查「' + name(draft) + '」发布前还有哪些要求待确认' : '查看所有在招职位和任职要求'],
        ['users-three','查找人才','查找 2027 届后端开发人才，看看每人公开了哪些资料'],
        ['file-text','核对项目材料',who ? '对照岗位要求，看看' + who + '的项目还有哪些缺少材料证明' : '查找有性能优化材料证明的候选人'],
        ['chart-bar','分析招聘进度',j ? '看看' + target + '的招聘流程卡在哪个环节' : '查看职位和待确认的任职要求']
      ]],
      ['面试与录用',[
        ...(mgr ? [cal,['clipboard-text','整理面试评价','哪些面试还需要我填写评价或决定下一轮？']] : [plan,report]),
        ['paper-plane-tilt','跟进 Offer','汇总待发的 Offer 和已发出的答复期限'],
        ['arrows-clockwise','查看招聘复盘','整理上一轮实习招聘复盘中待确认的建议']
      ]]
    ];
  }

  // 从选中的业务对象、上一步引用或上轮结果恢复范围。用户点名的职位和候选人优先。
  function resolve(text, ctx) {
    const {jobs,cands} = JP.S.ent;
    const selected = ctx.selected || (ctx.scope?.length === 1 && ctx.scope[0]) || (ctx.tid && !/初筛|面试|招聘|职位|通知|复筛/.test(text) && {kind:'talent',id:ctx.tid});
    const named = cands.find(c => text.includes(c.name));
    const order = /第([一二三四五六七八九\d]+)[位个名]/.exec(text)?.[1];
    const index = order ? Number(order) || '一二三四五六七八九'.indexOf(order) + 1 : 0;
    const ids = ctx.scope?.filter(x => ['cand','plan','report'].includes(x.kind)).map(x => x.id) || ctx.ids || [];
    const id = selected && ['cand','plan','report'].includes(selected.kind) ? selected.id : ctx.candId;
    const job = jobs.find(j => [j.title,j.short,name(j).split('（')[0],j.id].some(s => s && text.includes(s))) ||
      jobs.find(j => /风控/.test(text) ? /风控/.test(name(j)) : /后端.*实习|实习.*后端/.test(text) ? /后端/.test(name(j)) && j.type === '实习' : /支付|后端|校招/.test(text) && /后端/.test(name(j)) && j.type === '校招') ||
      (/实习/.test(text) && jobs.find(j => open(j) && j.type==='实习'));
    const all = /全部|所有|各个?职位|在招职位|通过初筛的候选人|待发的|接下来三天|今天.*处理/.test(text);
    const plural = /哪些人|谁的|哪几位|这几|有几|初筛|复筛|筛选|汇总|待发/.test(text);
    const cand = named || L.cand(index ? ids[index-1] : (job || all || plural ? null : id));
    const focus = enterpriseJob(cand?.jobId) || job || (!all && enterpriseJob(selected?.kind === 'job' ? selected.id : ctx.jobId));
    return {cand,job:focus,selected,ids,invalid:order && !cand};
  }

  function plan(text, ctx) {
    ctx ||= {};
    text = text.trim();
    const {jobs,cands,bank,review} = JP.S.ent, mgr = role() === 'mgr';
    const {cand,job,selected,ids,invalid} = resolve(text,ctx);
    const pool = job ? L.candsOf(job.id) : cands;
    // “换成风控呢”“第二位呢”沿用上轮任务，保留这次选中的对象。
    if (/呢[？?]?$|^换成|^再看/.test(text) && !/通知|复筛|初筛|方案|招聘|复盘|要求|简历|报告|材料|面试|评价|日程|授权/.test(text)) {
      if (cand && ['面试方案','面试报告','通知草稿','面试评价'].includes(ctx.task)) text += ctx.task;
      if (!cand && job && ['简历初筛','业务复筛','招聘进度','职位要求'].includes(ctx.task)) text += ctx.task;
      if (ctx.task === '人才搜索' && /届|方向|前端|后端|数据/.test(text)) text += '人才';
    }
    const steps = [];
    const step = (k,title,brief,text,refs=[]) => steps.push({k,title,run:()=>({text,brief,refs})});
    const finish = (title,brief,reply,url,refs=[],items=[],waiting=false,extra={}) => {
      const list = [...new Set(refs.filter(x => ['cand','plan','report'].includes(x.kind)).map(x=>x.id))];
      const next = {key:steps.at(-1).k,task:title,jobId:job?.id,ids:cand && ids.includes(cand.id) ? ids : list,
        candId:cand?.id || (list.length === 1 ? list[0] : undefined),...extra};
      return {steps,finish:()=>({title,brief,reply,url,refs,items,waiting,ctx:next})};
    };
    const jobStep = js => step('e_jd','读取职位要求',js.length + ' 个职位',
      js.map(j => name(j) + ' · ' + j.reqs.length + ' 条任职要求').join('\n') || '当前没有相关职位。',refsOf('job',js));
    const stageKey = mgr ? 'e_mgr' : 'e_screen';
    if (invalid) {
      step(stageKey,'核对名单',ids.length + ' 人','上次结果里有 ' + ids.length + ' 位候选人。');
      return finish('选择候选人','请核对姓名','请提供候选人姓名，或从上次名单中选择。','/e/cands',[],[],false,ctx);
    }

    if (/待办|今天.*处理|今日.*处理|轮到我|先做什么/.test(text)) {
      const todos = L.eTodos(role());
      const by = mgr ? 'mgr' : 'screen';
      const queue = cands.filter(c=>c.stage===by && L.candTurn(c).who===role());
      const notes = cands.filter(c=>pending(c) || (c.stage==='offer' && c.sub==='draft'));
      const iv = cands.filter(c=>['plan','report','decide'].includes(c.sub) || (L.candTurn(c).who === role() && stage(c).includes('评价')));
      const count = queue.length + (mgr ? ' 份简历待业务复筛' : ' 份简历待初筛');
      step(stageKey,'按职位整理简历',count,jobs.filter(open).map(j => name(j) + ' · ' + queue.filter(c=>c.jobId===j.id).length + ' 人').join('\n') || '暂无在招职位。',refsOf('cand',queue));
      const other = mgr ? iv.length + ' 项面试任务待处理' : notes.length + ' 份通知待发';
      step(mgr ? 'e_eval' : 'e_offer',mgr ? '核对面试进度' : '核对待发通知',other,
        (mgr ? iv : notes).map(c=>c.name+' · '+stage(c)).join('\n') || '当前没有待处理记录。',refsOf('cand',mgr ? iv : notes));
      const items = todos.map(t => item(t.t,t.sub || '查看任务',t.go));
      const refs = (mgr ? iv : notes).map(c=>ref(['plan','report'].includes(c.sub) ? c.sub : 'cand',c)).concat(refsOf('cand',queue));
      const brief = todos.length + ' 项待办';
      const intro = todos.length ? [queue.length && count,(mgr ? iv : notes).length && other].filter(Boolean).join('，') || todos[0].t : '当前待办已处理完';
      return finish('招聘待办',brief,intro + '。',items[0]?.url || '/e/home',refs,items,!!todos.length,{jobId:undefined,candId:undefined});
    }

    if (/人才|授权|邀投/.test(text) || selected?.kind === 'talent') {
      const year = /(\d{4})\s*届/.exec(text)?.[1] || ctx.year, dir = /后端|数据|测试|前端/.exec(text)?.[0] || ctx.dir;
      const all = L.talents();
      const list = all.filter(t => (!year || +year === t.grad) && (!dir || t.dir.includes(dir))
        && (selected?.kind !== 'talent' || selected.id === t.id) && (!/已授权|有授权|同意/.test(text) || L.talentSee(t) === 3))
        .sort((a,b)=>L.talentSee(b)-L.talentSee(a) || a.active-b.active);
      const refs = refsOf('talent',list);
      const full = list.filter(t=>L.talentSee(t)===3).length, basic = list.filter(t=>L.talentSee(t)===1).length;
      const brief = list.length + ' 位人才';
      step('e_talent','匹配求职意向',brief,'在 ' + all.length + ' 份公开资料中，按' + [year && '届别',dir && '方向','可见范围'].filter(Boolean).join('、') + '检索。', refs);
      step('e_talent','检查材料授权',full + ' 人已授权',basic + ' 人公开了基本信息，' + (list.length-full-basic) + ' 人公开至简历摘要。',refs.filter(x=>L.talentSee(L.talent(x.id))===3));
      const items = refs.slice(0,6).map(x=>{const d = describe(x);return item(d.title,d.detail,d.url);});
      return finish('人才搜索',brief,'找到 ' + brief + '，其中 ' + full + ' 人已授权查看项目材料。' + (list.length > items.length ? '下方列出前 ' + items.length + ' 位。' : ''),'/e/talent',refs,items,false,{year,dir,tid:selected?.kind==='talent'?selected.id:undefined,jobId:undefined,candId:undefined});
    }

    if (/上一轮|上轮|复盘.*建议/.test(text) || (/复盘/.test(text) && !job)) {
      const edits = review.finds.filter(x=>x.st==='open');
      const url = '/e/data?tab=review';
      const brief = edits.length + ' 条待确认';
      const [head,tail] = [review.funnel[0],review.funnel.at(-1)];
      step('e_review','读取上轮招聘结果',tail[1] + ' 人' + tail[0],review.job + ' · ' + head[1] + ' 份投递，' + tail[1] + ' 人' + tail[0] + '。');
      step('e_bank','核对题库改动', '第 ' + bank.ver + ' 版', edits.filter(f=>f.add || f.swap).map(f=>f.fix).join('\n') || '题库改动已处理。');
      step('e_review','整理改进建议',brief, edits.map(x=>x.t).join('\n') || '建议已处理完。');
      return finish('招聘复盘',brief,review.job + '有 ' + edits.length + ' 条改进建议待确认。' + (edits[0] ? edits[0].t + '。' + edits[0].d : ''),url,[],edits.map(x=>item(x.t,x.fix,url)),mgr && !!edits.length);
    }

    if (/漏斗|招聘进度|招聘数据|卡在|停留|转化率|通过率|复盘|瓶颈/.test(text) || (!cand && /呢|再看|换成/.test(text) && ctx.key === 'e_review')) {
      const j = job || jobs.find(open);
      if (j && j.st !== 'draft') {
        const count = L.stageCount(j.id), funnel = L.funnel(j.id).filter(x=>x.n);
        const slow = [...funnel].sort((a,b)=>b.days-a.days)[0], refs = [ref('job',j)];
        const brief = slow ? slow.t + ' · ' + slow.days.toFixed(1) + ' 天' : '暂无投递';
        const waiting = slow ? L.candsOf(j.id).filter(c=>c.stage===slow.k) : [];
        step('e_screen','统计投递去向',count.all + ' 份投递',name(j) + '有 ' + count.live + ' 人在流程中。',refs);
        step('e_review','比较平均停留时间',brief,funnel.map(x=>x.t + ' · ' + x.days.toFixed(1) + ' 天').join('\n') || '还没有可比较的记录。',refsOf('cand',waiting));
        const items = funnel.map(r=>item(r.t, '进入 ' + r.n + ' 人 · 当前 ' + r.now + ' 人 · 通过 ' + r.pass + ' 人 · 平均 ' + r.days.toFixed(1) + ' 天',listUrl(j,r.k)));
        return finish('招聘进度',brief,name(j) + '收到 ' + count.all + ' 份投递。' + (slow ? JP.cj('平均停留最久的是',slow.t) + '，用时 ' + slow.days.toFixed(1) + ' 天，目前有 ' + slow.now + ' 人在这一环节。' : ''),'/e/data?job='+j.id,refs,items,false,{jobId:j.id});
      }
    }

    if ((/日程|排期|几场面试|面试安排|哪些面试|哪天|什么时候面试|面试时间|近期面试/.test(text) || /^(?:看一下|查看)?(?:今天|明天|后天)?(?:的)?面试[？?]?$/.test(text)) && !/评价|决定/.test(text)) {
      const day = /明天/.test(text) ? 1 : /后天/.test(text) ? 2 : /今天/.test(text) ? 0 : null;
      const events = L.eEvents().filter(e=>!e.done && JP.D(e.at)>=JP.now() && (day == null ? JP.dayDiff(e.at)<=3 : JP.dayDiff(e.at)===day)
        && (!job || e.c.jobId===job.id) && (!cand || cand.id===e.c.id));
      const calls = events.filter(e=>!e.ai), ends = events.filter(e=>e.ai);
      const brief = calls.length + ' 场面试';
      const line = e => JP.fmt.dt(e.at) + ' · ' + e.c.name + ' · ' + e.t;
      step('e_plan','核对面试时间',brief,calls.map(line).join('\n') || '这段时间没有已预约的面试。',refsOf('cand',calls.map(e=>e.c)));
      step('e_plan','检查作答期限',ends.length + ' 人待作答',ends.map(line).join('\n') || '这段时间没有临近截止的 AI 面试。',refsOf('plan',ends.map(e=>e.c)));
      return finish('面试日程',brief,(day == null ? '接下来三天' : ['今天','明天','后天'][day]) + '有 ' + brief + '，另有 ' + ends.length + ' 场 AI 面试等待作答。','/e/iv',refsOf('cand',events.map(e=>e.c)),
        events.map(e=>item(e.c.name + ' · ' + e.t,JP.fmt.dt(e.at) + ' · ' + e.jn,candUrl(e.c))));
    }

    if (/offer|录用|答复期限/i.test(text)) {
      const xs = (cand ? [cand] : pool).filter(c=>c.offer);
      const drafts = xs.filter(c=>c.offer.st==='draft'), sent = xs.filter(c=>c.offer.st==='sent');
      const brief = drafts.length + ' 份待发送';
      step('e_eval','查看录用记录',xs.length + ' 份 Offer',xs.map(c=>c.name + ' · ' + stage(c)).join('\n') || '暂无相关记录。',refsOf('cand',xs));
      step('e_offer','核对答复期限',sent.length + ' 人待答复',sent.map(c=>c.name + due(c)).join('\n') || '暂无待答复的 Offer。',refsOf('cand',sent));
      return finish('Offer 进度',brief,xs.length ? '共有 ' + xs.length + ' 份 Offer，' + brief + '，' + sent.length + ' 份等待候选人答复。' : (cand ? cand.name + '当前状态为「' + stage(cand) + '」。' : '暂时没有 Offer 记录。'),
        cand ? candUrl(cand) : job ? listUrl(job,'offer') : '/e/cands',refsOf('cand',xs),xs.map(c=>item(c.name,stage(c) + (c.offer.st==='sent' ? due(c) : ''),candUrl(c))),!mgr && !!drafts.length);
    }

    if (/通知|淘汰|回复|发出|发送|面试邀请|待发|拒信/.test(text) || (cand && pending(cand) && /草稿|内容|发给/.test(text))) {
      const xs = (cand ? [cand] : pool).filter(pending);
      const brief = xs.length + ' 份待发';
      step('e_eval','核对候选人进度',(cand ? 1 : pool.length) + ' 人',cand ? cand.name + ' · ' + stage(cand) : '逐一核对投递状态、面试进度和已记录的决定。',cand ? [ref('cand',cand)] : []);
      step('e_offer','检查收件人与草稿',brief,xs.map(c=>c.name + ' · ' + stage(c)).join('\n') || '当前没有待发草稿。',refsOf('cand',xs));
      const reply = xs.length ? (xs.length === 1 ? notice(xs[0]).draft + '\n\n' : '共 ' + brief + '。') + '由 HR 核对后发送。' :
        cand ? cand.name + '当前状态为「' + stage(cand) + '」，没有待发通知。' : '当前没有待发通知。';
      return finish('通知草稿',brief,reply,xs.length ? candUrl(xs[0]) : cand ? candUrl(cand) : '/e/msg',refsOf('cand',xs),xs.map(c=>item(c.name + ' · ' + stage(c),name(enterpriseJob(c.jobId)) + (notice(c).dl ? ' · ' + JP.fmt.dt(notice(c).dl) + ' 截止' : ''),candUrl(c))),!mgr && !!xs.length);
    }

    if (/报告|作答内容|原话|回答记录/.test(text) || selected?.kind==='report' && !/方案|评价|材料/.test(text)) {
      const xs = cand ? [cand].filter(c=>c.iv?.report) : pool.filter(c=>c.iv?.report && (/所有|全部|已复核/.test(text) ? !/已复核/.test(text) || c.iv.report.reviewed : c.sub==='report'));
      const refs = refsOf('report',xs);
      const answers = xs.flatMap(c=>c.iv.report.items.map(a=>({c,a})));
      const flagged = answers.filter(x=>(x.a.score ?? x.a.ai)<4);
      const brief = flagged.length ? flagged.length + ' 条可追问' : answers.length + ' 条作答';
      step('e_plan','核对面试题目',xs.length + ' 份面试方案',xs.map(c=>c.name + ' · ' + c.iv.report.items.length + ' 道题').join('\n') || '暂无对应的已完成面试。',refsOf('plan',xs.filter(c=>c.iv.plan)));
      step('e_report','定位作答原话',brief,'共 ' + answers.length + ' 道题，' + flagged.length + ' 道评分低于 4 分。已复核的题目采用人工评分。',refs);
      const items = [...flagged,...answers.filter(x=>!flagged.includes(x))].slice(0,6).map(({c,a})=>
        item(c.name + ' · ' + skill(a.key) + ' · ' + (a.score != null ? '复核 ' + a.score : 'AI 建议 ' + a.ai) + ' 分', a.quotes?.[0] || a.q,'/e/iv/report/'+c.id));
      const openN = xs.filter(c=>!c.iv.report.reviewed).length;
      const reply = xs.length ? (xs.length === 1 ? xs[0].name + '的报告' + (openN ? '待复核' : '已复核') + '，共 ' + answers.length + ' 道题。' : '共 ' + xs.length + ' 份面试报告，' + openN + ' 份待复核。') + (flagged.length ? '建议先对照原话核实' + [...new Set(flagged.map(x=>skill(x.a.key)))].join('、') + '。' : '可以对照原话逐题核实评分。') : (cand ? cand.name + '还没有面试报告。当前进度为「' + stage(cand) + '」。' : '当前没有符合条件的面试报告。');
      return finish('面试报告',brief,reply,items[0]?.url || (cand ? candUrl(cand) : '/e/iv?tab=todo'),refs,items,mgr && !!openN);
    }

    if (/评价|面评|下一轮|决定|决策|去留/.test(text)) {
      const xs = cand ? [cand] : pool.filter(c=>L.candTurn(c).who===role() && (c.sub==='decide' || stage(c).includes('评价')));
      const reviewed = xs.filter(c=>c.iv?.report?.reviewed);
      step('e_report','查看面试记录',reviewed.length + ' 份已复核',reviewed.map(c=>c.name + ' · ' + (c.iv.report.note || '已复核')).join('\n') || '没有已复核的 AI 面试记录。',refsOf('report',reviewed));
      const waiting = xs.filter(c=>L.candTurn(c).who===role() && (c.sub==='decide' || stage(c).includes('评价')));
      const brief = waiting.length + ' 人待处理';
      step('e_eval','核对评价进度',brief,xs.map(c=>c.name + ' · ' + stage(c)).join('\n') || '待办中没有评价任务。',refsOf('cand',xs));
      const items = xs.map(c=>item(c.name + ' · ' + stage(c),c.hrIv?.eval?.note || c.r2?.eval?.note || c.iv?.report?.note || name(enterpriseJob(c.jobId)),candUrl(c)));
      const count = waiting.filter(c=>c.sub==='decide').length;
      return finish('面试评价',brief,cand ? cand.name + ' · ' + stage(cand) : waiting.length ? [waiting.length>count && (waiting.length-count) + ' 份评价待填写',count && count + ' 位候选人等待下一轮决定'].filter(Boolean).join('，') + '。' : '当前没有待填写的评价或待确认的决定。',items[0]?.url || '/e/iv?tab=todo',refsOf('cand',xs),items,!!waiting.length);
    }

    const topic = [[/性能|压测/,'perf'],[/数据库|SQL/i,'sql'],[/分布式|幂等/,'dist'],[/协作|沟通/,'collab'],[/方案设计/,'design'],[/Go|Java/i,'go'],[/Python/i,'py'],[/数据分析/,'data']].find(([test])=>test.test(text))?.[1];
    if (/题库|评分表|评分标准/.test(text) && !/面试方案/.test(text)) {
      const target = job || jobs.find(open);
      const ks = topic ? [topic] : target ? target.reqs.map(r=>r.key) : Object.keys(bank.items);
      const url = '/e/iv?tab=bank', miss = ks.filter(k=>!bank.items[k]?.length);
      const total = JP.sum(ks,k=>bank.items[k]?.length || 0);
      jobStep(target ? [target] : []);
      step('e_bank','检查题库覆盖',total+' 道题','第 ' + bank.ver + ' 版题库覆盖 ' + (ks.length-miss.length) + ' 项能力。');
      return finish('题库和评分表',total+' 道题','核对了 ' + ks.length + ' 项能力。' + (miss.length ? '「'+miss.map(skill).join('、')+'」还没有对应的题目。' : '每项都有对应的题目。'),url,target ? [ref('job',target)] : [],
        ks.map(k=>item(skill(k)+' · '+(bank.items[k]?.length || 0)+' 道题',JP.RUBRIC[k]?.[2] || bank.items[k]?.[0]?.q || '待补充',url)),false,{jobId:target?.id});
    }

    if (/面试方案|出题|问什么|怎么面|追问|提问|准备面试|加一道|补一道|加题|面试题|安排.*面试/.test(text) || selected?.kind==='plan' && !/材料/.test(text)) {
      const xs = cand ? [cand] : pool.filter(c=>c.sub==='plan');
      const c = xs[0];
      if (!c || xs.length>1) {
        const refs = refsOf('plan',xs), brief = xs.length+' 份待确认';
        jobStep(job ? [job] : jobs.filter(open));
        step('e_plan','整理待确认方案',brief,xs.map(x=>x.name + ' · ' + x.iv.plan.qs.length + ' 道题').join('\n') || '没有待确认的面试方案。',refs);
        return finish('面试方案',brief, xs.length ? '选择候选人可逐题核对方案。' : '当前没有待确认方案。可以提供候选人姓名，按简历准备追问。','/e/iv?tab=todo',refs,refs.map(x=>describe(x)),mgr && !!xs.length);
      }
      const gaps = L.candMatch(c).filter(r=>r.st!=='ok');
      const p = c.iv?.plan, want = topic ? [topic] : gaps.map(r=>r.req.key);
      const draft = !p || /加一道|补一道|加题|出题/.test(text);
      const qs = draft ? JP.A.planDraft(c,want.length ? want.slice(0,3) : ['design']) : p.qs;
      const blind = gaps.filter(r=>!qs.some(q=>q.key===r.req.key));
      const url = p ? '/e/iv/plan/'+c.id : candUrl(c);
      const refs = [ref(p ? 'plan' : 'cand',c)], brief = qs.length + (draft ? ' 道建议题' : ' 道面试题');
      step('e_mgr','定位待核实的经历',gaps.length + ' 项待核实',keys(gaps) || '任职要求均有材料支持。',[ref('cand',c)]);
      step('e_bank','对照题库和评分表','第 ' + bank.ver + ' 版',qs.map(q=>skill(q.key) + ' · ' + (JP.RUBRIC[q.key]?.[2] || '核实实际做法和结果')).join('\n') || '待补充题目。');
      step('e_plan',draft ? '准备面试追问' : '检查方案覆盖',brief,qs.map(q=>q.q).join('\n') || '当前方案中还没有题目。',refs);
      const reply = (draft ? '为'+c.name+'整理了 '+brief+'。' : c.name+'的方案'+(p.ok ? '已确认' : '待确认')+'，共 '+brief+'。') + (blind.length ? '还可补问' + keys(blind) + '。' : gaps.length ? '已覆盖需要核实的 '+gaps.length+' 项要求。' : '每项要求均有材料支持。');
      return finish('面试方案',brief,reply,url,refs,qs.map(q=>item(skill(q.key),q.q,url)),mgr && c.sub==='plan',{jobId:c.jobId});
    }

    const screening = /初筛|复筛|筛选|筛简历|候选人|简历|证明|核实|材料/.test(text);
    if (!cand && (job?.st==='draft' || (!screening && (job || /职位|岗位|JD|任职要求|发布|草稿/i.test(text))))) {
      const js = job ? [job] : jobs.filter(j=>!/草稿|待发布/.test(text) || j.st==='draft');
      const drafts = js.filter(j=>j.st==='draft');
      const brief = drafts.length ? drafts.length+' 份草稿' : js.length+' 个职位';
      const urls = refsOf('job',js);
      jobStep(js);
      step('e_jd','检查发布条件',brief,js.map(j=>name(j) + ' · ' + (L.jobTurn(j)?.t || (open(j) ? '在招' : '已关闭'))).join('\n') || '没有待发布的职位。',urls);
      const j = js.length===1 ? js[0] : null;
      const items = j ? j.reqs.map(r=>item(skill(r.key) + (r.ok ? ' · 已确认' : ' · 待确认'),r.text,jobUrl(j))) : urls.map(x=>describe(x));
      const reply = j ? name(j) + ' · ' + (j.st==='draft' ? draftStatus(j) : open(j) ? '在招' : '已关闭') + '。' : '在招 ' + js.filter(open).length + ' 个职位，另有 ' + drafts.length + ' 份草稿。';
      return finish('职位要求',brief,reply,j ? jobUrl(j) : '/e/jobs',urls,items,drafts.some(x=>L.jobTurn(x)?.who===role()),{jobId:j?.id});
    }

    if (cand) {
      const rows = L.candMatch(cand), gaps = rows.filter(r=>r.st!=='ok'), ok = rows.length-gaps.length;
      const brief = ok + '/' + rows.length + ' 项有材料';
      const refs = [ref('cand',cand)];
      jobStep([job]);
      step(cand.stage==='screen' ? 'e_screen' : 'e_mgr','核对项目材料',brief,L.sumText(L.matchSum(rows)) || '职位暂无任职要求。',refs);
      const focus = /哪几条|缺少|没有|还差|待核实|需要核实/.test(text) ? gaps : rows;
      const items = focus.map(r=>item(skill(r.req.key)+' · '+JP.EV[r.st].t,r.hit[0]?.text || r.req.text,candUrl(cand)));
      return finish('候选人材料',brief,cand.name + ' · ' + stage(cand) + '。' + ok + ' 项要求有材料证明。' + (gaps.length ? '还需核实' + keys(gaps) + '。' : ''),candUrl(cand),refs,items,L.candTurn(cand).who===role());
    }

    if (!screening && !topic && !/复核|初选|初审|简历|面试|证据|分析|进度/.test(text)) {
      step(stageKey,'检查当前任务','请补充目标','可以指定职位、候选人或招聘环节。');
      return finish('选择招聘任务','等待补充','可以告诉我职位或候选人的名字，或选择一项待办继续。','/e/home',[],L.eTodos(role()).slice(0,4).map(t=>item(t.t,t.sub,t.go)));
    }
    const by = /复筛|复核|通过初筛/.test(text) ? 'mgr' : /初筛/.test(text) ? 'screen' : mgr ? 'mgr' : 'screen';
    const needsProof = topic && /证明|材料|谁/.test(text);
    const scoped = ids.length && /其中|这几|他们|她们|刚才|只看/.test(text);
    const xs = pool.filter(c=>scoped ? ids.includes(c.id) : needsProof && !/初筛|复筛/.test(text) ? JP.STG_ORDER.includes(c.stage) : c.stage===by);
    const match = xs.map(c=>({c,rows:L.candMatch(c)}));
    const valid = match.filter(x=>!needsProof || x.rows.some(r=>r.st==='ok' && L.keysOf(r.req.key).includes(topic)));
    const refs = refsOf('cand',valid.map(x=>x.c));
    const url = job && job.st!=='draft' ? listUrl(job,needsProof ? '' : by) : '/e/cands';
    const title = needsProof ? '材料核对' : by==='screen' ? '简历初筛' : '业务复筛';
    const brief = valid.length + (needsProof ? ' 人有材料' : ' 份待处理');
    jobStep(job ? [job] : jobs.filter(open));
    step(by==='mgr' ? 'e_mgr' : 'e_screen','核对任职要求与经历',brief,valid.map(({c,rows})=>c.name+' · '+L.sumText(L.matchSum(rows))).join('\n') || '当前没有符合条件的候选人。',refs);
    const items = valid.map(({c,rows})=>{
      const gaps = rows.filter(r=>r.st!=='ok');
      const hit = needsProof && rows.find(r=>r.st==='ok' && L.keysOf(r.req.key).includes(topic));
      const hard = (c.hard || []).filter(r=>r.ask || !r.pass).map(r=>r.k);
      const evidence = hit ? hit.hit[0].text : rows.length-gaps.length+' 项有材料' + (hard.length ? ' · 需核对' + hard.join('、') : '') + (gaps.length ? ' · 待核实' + keys(gaps) : '');
      return item(c.name+' · '+name(enterpriseJob(c.jobId)),evidence,candUrl(c));
    });
    const summary = needsProof ? xs.length + ' 人中，' + valid.length + ' 人有「' + skill(topic) + '」的材料证明。' :
      xs.length + ' 份简历待' + (by==='screen' ? '初筛' : '业务复筛') + '。' + (xs.length ? '选择候选人可查看项目原文和材料来源。' : '');
    return finish(title,brief,summary,url,refs,items,!needsProof && !!xs.length && (by==='mgr')===mgr);
  }

  JP.RecruitTasks = {groups,plan,describe,ids,state};
})();
