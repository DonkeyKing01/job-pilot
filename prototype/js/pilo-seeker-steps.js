/* 求职委托的过程记录。每次返回独立的步骤，计时和会话状态由 Hire 管理。 */
(function () {
  'use strict';
  const JP = window.JP, H = JP.Hire, L = JP.L;
  const step = (k, title, text, brief) => ({ k, title, text, brief });

  function car(t) {
    return [
      [
        step('match', '定位三份申请', '机械设计、机器人研发、硬件结构三个实习岗都已有投递材料。本次只补入工程导论的循迹小车项目。', '三份在准备的申请'),
        step('resume', '调取各岗原稿', '逐岗对照原简历和附件清单。机械设计岗还要更新作品集，机器人研发岗的项目栏只剩一条。', '保留原稿，分岗增补'),
        step('assets', '查找小车原件', '从「工程导论 · 循迹小车」找到底盘装配图、小车实物照片、支架建模记录、循迹调试记录和参赛图纸。', '装配图、照片和项目记录'),
        step('exps', '整理项目线索', '装配图和照片能对照轮组与支架的位置。建模记录能说明支架怎么设计，调试记录能说明小车过弯时为什么丢线。', '装配、建模与循迹调试'),
        step('match', '分派岗位任务', '机械设计岗补装配过程和作品图，机器人研发岗比较两种经历写法，硬件结构岗核对支架图纸的提交要求。', '三个岗位分别准备')
      ],
      [
        step('match', '提取装配要求', '机械设计岗看重装配能力。小车项目里可以展示底盘、轮组和传感器支架如何装在一起。', '底盘总装与位置校核'),
        step('assets', '对照装配图和实物', '装配图展示轮组和支架在底盘上的相对位置，实物照片能看到装好后的整车。', '零件位置与装配结果'),
        step('exps', '提炼个人工作', '项目目标是让小车沿线行驶。机械设计简历里重点写你负责的底盘装配和安装位置校核。', '底盘装配、安装位置校核'),
        step('resume', '补入机械设计简历', '工程导论 · 循迹小车\n负责循迹小车底盘装配，校核轮组与传感器支架的安装位置。', '新增一条装配经历'),
        step('assets', '编排作品集配图', '先放「底盘装配图」，标明轮组与传感器支架的位置。再放「小车实物照片」，展示装配结果。', '底盘装配图、实物照片')
      ],
      [
        step('match', '核对研发岗要求', '机器人研发岗同时涉及机械建模和整机调试。小车项目的两类记录都能对应岗位要求。', '建模和调试均可选'),
        step('resume', '核对简历余量', '保留原有项目后，简历还能容纳一条小车经历。根据侧重点选取一份配套记录。', '可追加一条项目经历'),
        step('assets', '整理建模方案', '支架建模记录能展示底盘与支架的配合关系。\n面试可以展开讲支架装在哪里、如何检查装配间隙。', '底盘建模与间隙校核'),
        step('assets', '整理调试方案', '调试记录里有小车在弯道丢线的现象。\n面试可以展开讲探头高度如何影响循迹，以及调整后小车过弯的表现。', '弯道丢线与探头高度'),
        step('exps', '确认面试侧重点', (t.memory ? '上次你倾向突出' + t.memory + '。' : '') +
          '这次面试，你更有把握讲清支架怎么建模，还是探头怎么调试？选好后再配上对应记录。', '等你选择建模或调试')
      ],
      [
        step('match', '核对结构岗交付要求', '硬件结构岗需要支架设计的 CAD 源文件。小车实物照片能展示安装效果，源文件还要单独核对。', '岗位要求提供 CAD 源文件'),
        step('assets', '定位支架图纸', '支架设计出自循迹小车的参赛图纸。图纸里可对照探头安装位置、紧固件和走线空间。', '循迹小车参赛图纸'),
        step('resume', '补入结构设计经历', '工程导论 · 循迹小车\n根据探头安装位置设计可调支架，预留紧固件和走线空间。', '可调支架设计'),
        step('lock', '核对图纸公开范围', '参赛图纸仍在保密期内。CAD 源文件留在个人资料库，从这次投递的附件清单中排除。', '参赛图纸仍在保密期'),
        step('apply', '列出待补材料', '保留硬件结构岗的简历草稿。待补一份可公开的支架 CAD 源文件，再核对这份申请。', '暂缓投递，待补图')
      ]
    ];
  }

  // 每个岗位对应两条材料线索和一条简历摘录。只从本人确认的描述或当前版本取正文。
  const focus = {
    j1:  [['dist', 'perf'], ['ci11', '定位对账职责'], ['c32', '核对支付回调'], 'c13'],
    g81: [['cache', 'sql'], ['c15', '查阅限流设计'], ['ci13', '核对慢查询经历'], 'c11'],
    g12: [['design', 'perf'], ['c11', '核对模块设计'], ['c13', '对照接口优化数据'], 'ci12'],
    g57: [['sql', 'dist'], ['c31', '查阅订单模块'], ['c15', '核对多实例计数'], 'c32'],
    g67: [['collab', 'sql'], ['c24', '查找接口协作经历'], ['ci14', '核对跨团队分工'], 'ci13']
  };

  function screening(jobs, claims) {
    const lead = jobs.find(j => j.id === 'j1') || jobs[0];
    const person = L.mePerson(), name = j => L.co(j.co).name;
    const others = jobs.filter(j => j !== lead);
    const checks = jobs.map(j => ({ j, hard: L.hardOf(j, person) }));
    const pending = checks.flatMap(({ j, hard }) => hard.filter(x => !x.pass || x.ask).map(x => name(j) + '的' + x.k));
    const sources = [...new Set(claims.map(c => c.expName))];
    const existing = jobs.filter(j => L.appOfJob(j.id)).map(name);
    const todo = jobs.length - existing.length;
    return [
      step('filter', '读取主投岗位', L.jobName(lead) + ' · ' + lead.city + '\n' + lead.duties[0] + '。', name(lead) + ' · ' + lead.city),
      step('filter', '比对同类后端岗', others.map(j => name(j) + ' · ' + j.title + ' · ' + j.city).join('\n') || '本次仅查看主投岗位。', '另选 ' + others.length + ' 个后端校招岗'),
      step('match', '核对申请条件', [person.grad + ' 届', person.deg, person.start].filter(Boolean).join(' · ') +
        '\n' + (pending.length ? '需核对' + pending.join('、') + '。' : '这 ' + jobs.length + ' 个岗位的届别、学历、城市和到岗时间均符合当前资料。'), pending.length ? '有 ' + pending.length + ' 项需核对' : '届别、学历、城市和到岗时间'),
      step('exps', '清点已确认经历', sources.length ? sources.join('、') + '，共 ' + claims.length + ' 条已确认描述。按岗位分别核对出处。' : '请先在个人经历里确认可用于简历的描述。', sources.length + ' 段经历 · ' + claims.length + ' 条描述'),
      step('resume', '分配简历版本', (existing.length ? existing.join('、') + '沿用已有的申请版本。' : '') +
        (todo ? (existing.length ? '其余 ' : '共 ') + todo + ' 个岗位先列出可用经历，准备简历时再生成草稿。' : ''), '各岗位独立核对版本')
    ];
  }

  function sourceRow([id, title], claims) {
    const c = claims.find(x => x.id === id);
    if (!c) return step('exps', title, '当前已确认经历里缺少这条描述，先留空。', '待补充经历');
    const file = c.src && L.file(L.exp(c.exp), c.src.f);
    const from = file ? [file.name, c.src.loc].filter(Boolean).join(' · ') : '本人自述';
    return step(file ? 'assets' : 'exps', title, c.expName + ' · ' + from + '\n' + c.text, c.expName + ' · ' + (file ? file.name : from));
  }

  function draftRow(id, preview, claims) {
    if (!preview) {
      const c = claims.find(x => x.id === id);
      return step('resume', '拟定简历要点', c ? c.expName + '\n' + c.text : '待补充可引用的项目描述。', c?.expName || '待补充');
    }
    const lines = preview.items.flatMap(it => it.bullets.map(b => ({ exp: it.exp, b })));
    const line = lines.find(x => x.b.c === id) || lines[0];
    const version = '第 ' + preview.n + ' 版';
    return step('resume', preview.locked ? '查看定稿摘录' : '预览简历要点', line
      ? version + ' · ' + L.exp(line.exp)?.name + '\n' + L.bullet(preview, line.b).text
      : '这版简历还没有项目描述。', version + ' · ' + preview.items.length + ' 段经历');
  }

  function application(job, claims) {
    const id = job.id;
    const rows = L.matchOf(job, claims);
    const hits = [...new Set(rows.flatMap(row => row.hit.map(c => c.id)))];
    const [keys, first, second, quote] = focus[id] || [
      [], [hits[0], '定位相关经历'], [hits[1], '核对补充材料'], hits[2] || hits[0]
    ];
    const reqs = job.reqs.filter(req => keys.includes(req.key));
    const app = L.appOfJob(id), resume = app && L.resume(app.resume);
    const preview = resume && JP.A.resumePreview(resume);
    const coverage = preview ? L.resumeCover(preview, job) : rows;
    const missing = coverage.filter(x => !x.hit.length).map(x => JP.SK[x.req.key] || x.req.text);
    const covered = (coverage.length - missing.length) + ' / ' + coverage.length + ' 项有相关描述';
    const status = JP.HireJobs.status(id), sent = JP.HireJobs.sent(id);
    const files = (app?.share?.full || []).map(x => L.exp(x)?.name).filter(Boolean);
    const next = sent ? (files.length ? '随附来源材料为' + files.join('、') + '。' : '本次仅投递简历。')
      : status === '已截止' ? '该岗位已过申请期限。'
      : !resume ? '可根据已确认经历准备本岗简历。'
      : resume.locked ? '核对定稿和附件后，由你确认投递。'
      : resume.pending.length ? '有 ' + resume.pending.length + ' 处建议修改，逐项核对后再定稿。'
      : '可在本岗预览或编辑简历，再确认定稿。';
    return [
      step('match', '摘录岗位要求', L.jobName(job) + ' · ' + job.city + '\n' + (reqs.length ? reqs : job.reqs.slice(0, 2)).map(r => r.text).join('\n'), job.title + ' · ' + job.city),
      sourceRow(first, claims),
      sourceRow(second, claims),
      draftRow(quote, preview, claims),
      step('match', preview ? '核对简历覆盖' : '核对经历覆盖', covered + '。' +
        (missing.length ? '仍缺少' + missing.join('、') + '相关的经历描述。' :
          preview ? '可在岗位要求下逐条查看对应的简历内容。' : '可用已确认的经历准备岗位简历。'), covered),
      step('apply', '核对投递进度', L.co(job.co).name + ' · ' + status + '\n' + next, status)
    ];
  }

  H.seekerSteps = t => {
    if (t.type === 'car') return car(t);
    if (t.type !== 'jobs' || !t.jobs?.length) return [];
    const jobs = t.jobs.map(L.job), claims = L.myClaims();
    return [screening(jobs, claims), ...jobs.map(j => application(j, claims))];
  };
})();
