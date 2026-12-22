/* 招聘会话读取本次任务关联的记录。筛选、审批和发信均在原招聘页面确认。 */
(function () {
  'use strict';
  const JP = window.JP, L = JP.L;
  const row = (k,title,text,brief) => ({k,title,text,brief});
  const names = items => items.map(c => c.name).join('、');
  const skills = rows => rows.map(r => JP.SK[r.key] || r.key).join('、');
  const title = j => j.short || j.title;
  JP.Hire.recruitSteps = t => {
    const s = JP.RecruitTasks.state(t.screen,'screen');
    const j = L.job('j1'), core = skills(j.reqs.filter(r => r.w === 3));
    const people = s.all.map(c => ({c,rows:L.candMatch(c)}));
    const blockers = s.all.filter(c => !c.hard?.length || c.hard.some(r => !r.pass || r.ask));
    const hits = people.flatMap(({c,rows}) => rows.map(r => ({name:c.name,r,b:r.hit?.[0]})));
    const proof = hits.find(x => x.r.req.key === 'dist' && x.r.st === 'ok' && x.b?.srcName)
      || hits.find(x => x.r.st === 'ok' && x.b?.srcName);
    const ask = hits.find(x => x.r.req.key === 'perf' && x.r.st === 'self' && x.b)
      || hits.find(x => x.r.st === 'self' && x.b);
    const coverage = people.map(({c,rows}) => c.name+' '+L.matchSum(rows).ok+'/'+rows.length).join('，');
    const handoff = s.waiting.length+' 人待初筛，'+s.handed.length+' 人已转交';
    const screening = [
      row('e_jd','读取职位要求',title(j)+'，重点核对 '+core+'。',title(j)),
      row('e_screen','调取应聘材料',s.all.length ? names(s.all)+'的简历和随附项目材料。' : '该职位暂无新申请。',s.all.length+' 份申请'),
      row('e_screen','核对硬性条件',blockers.length ? names(blockers)+'的申请条件需要复核。' : s.all.length ? '届别、学历、工作地点和到岗时间均符合要求。' : '暂无申请可核对。',blockers.length+' 人待核实'),
      row('e_screen','追溯项目依据',proof ? proof.name+'的《'+proof.b.expName+'》'+proof.b.srcName+'写明，'+proof.b.text : '暂无可定位到原文的项目材料。',proof ? proof.name+' · '+proof.b.srcName : '暂无项目依据'),
      row('e_screen','标出待核实项',ask ? ask.name+'在简历中写道「'+ask.b.text+'」复筛时可追问'+(ask.r.req.key === 'perf' ? '测试环境和测量方法。' : '具体分工和产出。') : '暂无仅凭自述的匹配项。',ask ? ask.name+' · '+skills([ask.r.req]) : '暂无待核实项'),
      row('e_screen','对照任职要求',coverage ? '逐项对照项目材料，'+coverage+' 项有据可查。' : '暂无可比对的申请。',coverage || '暂无申请'),
      row('e_mgr','核对复筛名单',s.handed.length ? names(s.handed)+'已转交'+L.who(j.mgr)+'复筛。' : s.waiting.length ? '待 HR 确定通过初筛的人选，再交给'+L.who(j.mgr)+'复筛。' : '暂无转交记录。',s.handed.length+' 人已转交'),
      row('e_mgr','回报筛选进度',handoff+'。'+(s.waiting.length ? '待处理名单为'+names(s.waiting)+'。' : ''),handoff)
    ];

    const drafts = JP.S.ent.jobs.filter(d => d.st === 'draft' && t.drafts?.includes(d.id));
    const left = drafts.filter(d => !t.checked?.includes(d.id));
    const intern = drafts.find(d => d.id === 'j2'), risk = drafts.find(d => d.id === 'j4');
    const owners = drafts.map(d => {
      const turn = L.jobTurn(d);
      return title(d)+'待'+(turn?.who === 'mgr' ? L.who(d.mgr) : ' HR ')+(turn?.t || '核对');
    });
    const tasks = d => d.tasks.slice(0,2).join('，')+'。';
    const summary = (drafts.length-left.length)+' 份已核对，'+left.length+' 份待核对';
    const jobs = [
      row('e_jd','读取职位草稿',drafts.map(title).join('、') || '本次任务下暂无在编草稿。',drafts.length+' 份草稿'),
      row('e_jd','核对实习安排',intern ? [intern.cond.grad,intern.cond.start+'到岗',intern.cond.days,intern.cond.len].filter(Boolean).join('，')+'。' : '后端实习岗已不在本次待核对草稿中。',intern ? intern.cond.days || title(intern) : '无实习草稿'),
      row('e_jd','提取后端职责',intern ? tasks(intern) : '当前没有待核对的后端实习职责。',intern ? title(intern) : '无后端草稿'),
      row('e_jd','提取风控职责',risk ? tasks(risk) : '当前没有待核对的风控职责。',risk ? title(risk) : '无风控草稿'),
      row('e_jd','对照关键能力',drafts.map(d => title(d)+'重点看 '+skills(d.reqs.filter(r => r.w === 3))).join('。') || '暂无任职要求待核对。','核对各岗重点要求'),
      row('e_jd','核查审批进度',owners.join('。') || '暂无待审批草稿。','按职位核对负责人'),
      row('e_jd','回报草稿进度',summary+'。'+(left.length ? left.map(title).join('、')+'待 HR 核对。' : ''),summary)
    ];

    const n = JP.RecruitTasks.state(t.notice,'notice');
    const invite = n.all.find(c => c.pending?.kind === 'invite') || n.all.find(c => c.iv?.invite && c.stage === 'ai');
    const qs = invite?.iv?.plan?.qs || [];
    const dl = invite?.pending?.dl || invite?.iv?.invite?.dl;
    const deadline = dl && JP.fmt.mdw(dl)+' '+JP.fmt.hm(dl);
    const results = n.all.filter(c => c.stage === 'out' || c.pending?.kind === 'pass');
    const decisions = results.map(c => c.name+(c.stage === 'out' ? '在'+JP.STG[c.out.stage].see+'后结束流程' : '进入'+c.pending.next));
    const sent = n.sent.length+' 份已发，'+n.waiting.length+' 份待发';
    const notices = [
      row('e_plan','核对收件人',n.all.map(c => c.name+' · '+title(L.job(c.jobId))).join('，') || '本次没有待发通知。',n.all.length+' 位收件人'),
      row('e_plan','读取面试方案',qs.length ? invite.name+'的面试围绕'+skills(qs)+'展开。' : '暂无 AI 面试方案待核对。',qs.length ? invite.name+' · '+qs.length+' 道题' : '无面试方案'),
      row('e_plan','核对邀请时间',deadline ? invite.name+'的面试约 '+Math.max(10,qs.length*7)+' 分钟，截止时间为 '+deadline+'。' : '暂无面试截止时间。',deadline || '无截止时间'),
      row('e_report','核对面试结果',decisions.join('。') || '暂无结果通知待核对。',names(results) || '无结果通知'),
      row('e_offer','检查通知内容',results.length ? '对外通知列明职位和面试结果，面试评分与内部评语留在候选人档案。' : '按候选人核对邀请中的职位与时间。','核对对外内容'),
      row('e_offer','核对待发草稿',n.waiting.length ? names(n.waiting)+'的通知待 HR 逐份确认发送。' : '本次通知均已处理。',n.waiting.length+' 份待确认'),
      row('e_offer','回报发送进度',sent+'。'+(n.sent.length ? '已发送给'+names(n.sent)+'。' : ''),sent)
    ];
    return [screening,jobs,notices];
  };
})();
