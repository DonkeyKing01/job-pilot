/* 求职工作台 · 历史只存当时的观察值和业务 ID。当前结果始终按 ID 读取。 */
(function () {
  'use strict';
  const JP = window.JP, A = JP.A, L = JP.L, W = JP.Work = {};
  const label = a => L.co(a.co)?.name + ' · ' + (L.job(a.jobId)?.short || L.job(a.jobId)?.title || '');
  const ref = (kind,id) => ({kind,id});
  W.sections = [
    ['exp','经历','folders'], ['goal','求职目标','funnel'], ['resume','简历','file-text'],
    ['app','投递','paper-plane-tilt'], ['mock','面试','microphone'], ['task','提升计划','plant'],
    ['batch','材料','paperclip'], ['job','收藏职位','star'], ['profile','个人意向','user']
  ];
  W.list = kind => {
    const s = JP.S;
    switch (kind) {
      case 'goal': return JP.Goals.list();
      case 'exp': return s.exps;
      case 'resume': return s.resumes.slice().sort((a,b) => b.at.localeCompare(a.at));
      case 'app': return L.appsSorted();
      case 'mock': return s.mocks.slice().reverse();
      case 'task': return s.tasks;
      case 'batch': return s.inbox;
      case 'job': return s.fav.map(id => L.job(id)).filter(Boolean);
      case 'profile': return [{id:'me'}];
      default: return [];
    }
  };
  W.describe = ({kind,id}) => {
    const s = JP.S;
    const item = (title, detail, url, value) => {
      const raw = JSON.stringify(value ?? [title,detail]);
      let sig = 0;
      for (let i=0;i<raw.length;i++) sig = (Math.imul(sig,31)+raw.charCodeAt(i))|0;
      return {kind,id,title,detail,url,sig,ic: W.sections.find(f=>f[0]===kind)?.[2] || 'file-text'};
    };
    if (kind==='profile') {
      const w = s.profile.want;
      return item('求职意向',[w.dir,w.type,w.cities.join('、')].filter(Boolean).join(' · '),'/s/resume?tab=me',w);
    }
    if (!id) return;
    if (kind==='exp') {
      const e = L.exp(id);
      if (e) return item(e.name, [e.role || e.type, e.claims.length+' 条描述',e.files.length+' 份材料'].join(' · '),'/s/resume/exp/'+id,[e.name,e.role,e.type,e.time,e.sum,e.claims,e.files.map(f=>f.id)]);
    }
    if (kind==='resume') {
      const r = L.resume(id);
      if (r) return item(r.name + ' · 第 '+r.n+' 版', (r.locked ? '已定稿' : '草稿')+' · '+r.items.length+' 段经历 · '+r.pending.length+' 处待确认','/s/resume/ver/'+id,[r.locked,r.items.map(it=>it.bullets.map(b=>L.bullet(r,b).text)),r.pending,r.name]);
    }
    if (kind==='goal') {
      const g = JP.Goals.list().find(g=>g.id===id);
      if (g) return item(g.name, JP.Goals.summary(g),'/s/jobs', [g.version,g.name,g.tags]);
    }
    if (kind==='job') {
      const j = L.job(id);
      if (j) return item(L.co(j.co).name+' · '+(j.short||j.title),[j.city,j.type,L.payText(j)].join(' · '),'/s/jobs/'+id,[j.st,j.ver,s.fav.includes(id),L.appOfJob(id)?.id]);
    }
    if (kind==='app' || kind==='intro') {
      const a = L.app(id);
      if (a) return kind==='intro' ? item('自我介绍 · '+L.co(a.co).name, a.ws?.intro||'待填写','/s/apps/'+id+'/prep')
        : item(label(a), [L.appInfo(a).label,a.ev?.t,a.ev?.at?.slice(5,16).replace('T',' ')].filter(Boolean).join(' · '),'/s/apps/'+id,[a.at,a.st,a.ev,a.offer,a.resume]);
    }
    if (kind==='batch') {
      const b = JP.by(s.inbox,id);
      if (b) return item(b.name,b.files.length+' 份文件 · '+(b.st==='new'?'待整理':'已整理'),'/s/resume/import/'+id);
    }
    if (kind==='mock') {
      const m=JP.IV.mock(id);
      if (m) return item(label(L.app(m.appId)),(m.kind==='formal'?'正式面试':'模拟练习')+' · '+(m.done?'已结束':'进行中'),m.done?'/s/iv/report/'+id:'/s/iv/mock/'+id,[m.done,m.cur,m.fo]);
    }
    if (kind==='task') {
      const task = s.tasks.find(t=>t.id===id);
      if (task) return item(task.t,task.done?'已完成':'待完成','/s/grow?tab=dev');
    }
  };
  W.note = (refs=[]) => refs.map(r=>W.describe(r)).filter(Boolean).map(({kind,id,sig,title,detail})=>{
    let body='';
    if(kind==='resume'){
      const r=L.resume(id);
      body=r.items.map(it=>[L.exp(it.exp)?.name,...it.bullets.map(b=>L.bullet(r,b).text)].filter(Boolean).join('\n')).join('\n\n');
    } else if(kind==='exp'){
      const e=L.exp(id);
      body=[e.sum,...e.claims.map(c=>c.text)].filter(Boolean).join('\n');
    } else if(kind==='intro') body=detail;
    return {kind,id,sig,title,detail:JP.cut(detail||'',120),body:body?JP.cut(body,2800):undefined};
  });
  const refs = (kind,rows) => rows.filter(Boolean).map(x=>ref(kind,x.id));
  const expsOf = r => r ? r.items.map(i=>L.exp(i.exp)).filter(Boolean) : JP.S.exps;
  const steps = {
    assets:['读取材料','folders'],exps:['核对经历','clipboard-text'],privacy:['读取意向','user'],filter:['筛选岗位','funnel'],
    soft:['软性偏好','star'],trend:['成长趋势','chart-bar'],match:['匹配岗位','scales'],resume:['检查简历','file-text'],lock:['核对版本','lock-key'],apply:['查看投递','paper-plane-tilt'],
    schedule:['检查日程','calendar-dots'],offer:['比较录用条件','scales'],mock:['准备面试','microphone'],grow:['汇总计划','plant'],
    request:['任务','chats-circle'],result:['查看结果','check-circle'],draft:['整理条件','pencil-simple'],intro:['生成自我介绍','file-text']
  };
  W.stepInfo = k => steps[k] || ['处理任务','sparkle'];
  // 只定位实际执行的步骤。同一工具在筛选、岗位核对和能力分析中可能有不同用途。
  W.locate = (t,n,i) => {
    const title = n?.title || n?.name;
    switch (n?.k) {
      case 'assets': case 'exps': return 'exp';
      case 'privacy': return 'profile';
      case 'draft': return 'goal';
      case 'filter': case 'soft': return 'filter';
      case 'match':
        if (title==='能力对标') return 'ability';
        if (title==='能力匹配' || title==='整理推荐') return 'filter';
        if (title==='读取职位' || title==='读取岗位要求') return 'match';
        return ['filter','soft'].includes(t?.stepLogs?.[i-1]?.k) ? 'filter' : 'match';
      case 'resume': return 'resume';
      case 'lock': return 'submit';
      case 'apply': case 'schedule': case 'offer': case 'mail': return 'record';
      case 'intro': return 'prep';
      case 'mock':
        if (title==='面试记录' || title==='读取面试记录' || title==='练习报告') return 'report';
        if (title==='创建练习' || title==='模拟面试' || t?.hint==='interviewStart') return 'mock';
        return 'prep';
      case 'report': return 'report';
      case 'grow': return title==='我的复盘' ? 'record' : 'ability';
      case 'trend': return 'ability';
      default: return null;
    }
  };
  const source = (k,a) => {
    const s = JP.S, r = a && L.resume(a.resume);
    switch(k) {
      case 'privacy': return [ref('profile','me')];
      case 'assets': return [...refs('batch',s.inbox.filter(b=>b.st==='new')),...refs('exp',expsOf(r).filter(e=>e.files.length))];
      case 'exps': return refs('exp',expsOf(r));
      case 'lock': case 'resume': return r ? [ref('resume',r.id)] : refs('resume',s.resumes.filter(r=>r.pending.length));
      case 'match': return a ? [ref('job',a.jobId)] : [];
      case 'apply': return refs('app',s.apps.filter(a=>a.st!=='end'));
      case 'schedule': return refs('app',s.apps.filter(x=>x.ev && !x.ev.done));
      case 'offer': return refs('app',s.apps.filter(a=>a.offer));
      case 'mock': return a ? [ref('app',a.id)] : refs('mock',s.mocks);
      case 'grow': return refs('task',s.tasks);
      default: return [];
    }
  };
  const offerSummary = () => {
    const apps = JP.S.apps.filter(a=>L.offerOpen(a));
    return apps.length ? apps.map(a=>L.co(a.co).name+' '+(a.offer.year||'待确认')+' 万/年').join('，') : '当前没有待答复的 Offer';
  };
  // 步骤只返回实际读取的对象。等待用户确认的草稿留在对话内。
  W.plan = (text,hint,ctx,legacy,page) => {
    const s = JP.S, G = JP.Goals, selected = ctx?.selected;
    const step = (k,fn,options={})=>({k,...options,run:fn});
    const blocked=name=>({steps:[],finish:()=>({
      title:'数据源已关闭',waiting:true,reply:name+'已关闭。请在输入框下方的「数据源」中开启后重新发送。'
    })});
    if(/仓库|github/i.test(text)&&!s.conns.repo.on)return blocked('代码仓库');
    const chosen = selected?.kind==='app' ? L.app(selected.id) : selected?.kind==='resume' ? L.app(L.resume(selected.id)?.appId) : null;
    const byName = s.apps.find(a=>text.includes(L.co(a.co).name));
    const app = byName || chosen || L.app(ctx?.appId);
    const job = selected?.kind==='job' && L.job(selected.id);
    if (selected?.id&&!W.describe(selected)) return {steps:[],finish:()=>({reply:'引用的记录已移除，请重新选择。'})};
    const scope = (ctx?.scope || []).filter(r=>r.kind==='exp').map(r=>L.exp(r.id)).filter(Boolean);
    if(scope.length && /经历|材料|项目/.test(text) && !/简历|面试/.test(text)){
      const links=refs('exp',scope);
      return {steps:[step('exps',()=>({text:scope.map(e=>e.name).join('、'),brief:scope.length+' 段引用经历',refs:links})),
        step('assets',()=>({text:JP.sum(scope,e=>e.files.length)+' 份材料',refs:links}))],
        finish:()=>({title:'经历核对',reply:scope.map(e=>e.name+' · '+e.claims.filter(c=>!c.ok).length+' 条待确认').join('，'),refs:links})};
    }
    const batch = selected?.kind==='batch' ? JP.by(s.inbox,selected.id) :
      /分组|整理材料/.test(text) && s.inbox.find(b=>b.st==='new'&&b.name&&text.includes('「'+b.name+'」'));
    const focus = selected?.kind==='exp' && L.exp(selected.id);
    const draft0 = ctx?.goalDraft;
    const targetGoal = selected?.kind==='goal' ? selected.id : ctx?.goalId;
    const jobIntent = hint==='filter' || (!hint && (/求职目标|设置目标|目标岗位|求职条件|筛选|推荐.*(?:岗位|职位)|找工作|找.*岗|找.*实习|找.*校招|找.*职位|搜.*职位|^岗位$|^职位$|薪资|大小周|双休|年薪|月薪/.test(text) ||
      ((draft0 || targetGoal || ctx?.widget==='jobs') && /城市|上海|杭州|北京|南京|广州|深圳|实习|校招|杭州|增加|改成|[0-9].*[万薪kK]|只看|不限|后端|前端/.test(text))));
    if (!batch && jobIntent && !/简历|面试准备|发展规划|职业规划|成长|能力对标|复盘|offer|录用条件/i.test(text)) {
      const base = /新建|新增|另建|再建/.test(text) ? null : (draft0 || targetGoal);
      const useProfile = /^(按我的求职意向筛选岗位|查看推荐职位|推荐职位|推荐岗位|找工作|帮我找工作|筛选岗位|职位|岗位)$/.test(text);
      const enabledGoals = useProfile && !base ? G.active() : [];
      const active = enabledGoals[0], multi = enabledGoals.length>1;
      const draft = active || G.draft(useProfile && !base ? '沿用我的求职意向' : text,base);
      if (!draft) return {steps:[], finish:()=>({reply:'原目标已删除，请在「求职资料」中重新选择。'})};
      const ids = [], issues = active?[]:G.issues(draft), summary = multi?enabledGoals.map(g=>G.summary(g)).join('；'):G.summary(draft);
      const linked=multi?refs('goal',enabledGoals):draft.id?[ref('goal',draft.id)]:[];
      let data;
      const ops = [step('draft',()=>({brief:multi?enabledGoals.length+' 套已启用的目标':undefined,text:summary || '需要补充岗位方向、城市和求职类型',refs:linked.length?linked:useProfile?[ref('profile','me')]:[]}),{title:'求职目标'})];
      if (!issues.length) ops.push(
        step('filter',()=>{ data=G.funnel(multi?enabledGoals:draft);return {brief:data.raw+' → '+data.hard+' 个职位',text:'已收录 '+data.raw+' 个在招职位，按岗位范围、资格和硬性条件保留 '+data.hard+' 个。'}; },{title:'硬性条件'}),
        step('soft',()=>({brief:data.hard+' → '+data.soft+' 个职位',text:'对照软性偏好后保留 '+data.soft+' 个职位。未披露的偏好信息留待核实。'}),{title:'软性偏好'}),
        step('match',()=>{ids.push(...data.ids);const enabled=(multi?enabledGoals:[draft]).some(g=>g.tags.some(t=>t.enabled&&t.kind==='ability'));return {
          text:(enabled?'按已启用的能力条件筛选。':'能力画像仅用于排序。')+'综合软性偏好与能力匹配度，得到 '+ids.length+' 个职位。',
          brief:enabled?data.soft+' → '+ids.length+' 个职位':'按匹配度排序',refs:ids.slice(0,5).map(id=>ref('job',id))};},{title:'能力匹配'})
      );
      return {steps:ops, finish:()=>({
        widget:'goal',goalDraft:multi?null:draft,groupGoals:multi?enabledGoals.map(g=>g.id):null,savedGoal:multi?null:active?.id,ids,issues,ctx:{widget:'goal',goalDraft:active?null:draft,goalId:multi?null:draft.id},
        brief:issues.length?'请补充求职条件':ids.length+' 个职位',title:issues.length?'待补充条件':'职位清单', reply:issues.length?issues.join(' '):'找到 '+ids.length+' 个符合条件的职位。'+(multi?'已合并 '+enabledGoals.length+' 套求职目标的结果，并去掉重复职位。':active?'已使用当前启用的求职目标。':'可以继续修改条件，确认后保存为求职目标。'),
        refs:[...linked, ...ids.slice(0,8).map(id=>ref('job',id))], waiting:!!issues.length
      })};
    }
    if (hint==='capture' || (!batch && /(?:新建|新增|添加|记录|录入|创建|写一段|整理一段).{0,16}(?:经历|项目|实习)/.test(text))) {
      const raw = hint==='capture' ? '' : text.replace(/^.*?(?:新建|新增|添加|记录|录入|创建|写一段|整理一段)(?:一段|一个|我的)?(?:项目经历|实习经历|经历|项目|实习)?[：:，\s]*/,'');
      const [name,...rest] = raw.split(/[，。；,;\n]/);
      const form = {kind:'exp',id:'',draft:{name:name.replace(/[「」“”]/g,'').trim(),type:/实习/.test(text)?'实习':'个人项目',kind:/实习/.test(text)?'intern':'proj',sum:rest.join('，')}};
      return {steps:[step('exps',()=>({text:form.draft.name||'待填写经历名称'}),{title:'整理经历'})],
        finish:()=>({title:'经历草稿',form,reply:'请核对经历名称和描述，保存后会同步到「我的」。',waiting:true})};
    }
    if (batch) {
      const groups=A.importDraft(batch.id), record=ref('batch',batch.id);
      return {steps:[
        step('assets',()=>({text:batch.name+' · '+batch.files.length+' 份文件',refs:[record]})),
        step('exps',()=>({text:groups.map(g=>g.name+' · '+g.files.length+' 份').join('，'),refs:[record]}),{title:'整理分组'})
      ],finish:()=>({title:'材料分组',reply:'已按项目整理文件，请核对分组和名称后再收录。',refs:[record],waiting:true,drawerPath:'/s/resume/import/'+batch.id})};
    }
    if (focus && !/简历|面试/.test(text)) {
      return {steps:[step('assets',()=>({text:focus.name+' · '+focus.files.length+' 份文件',refs:[selected]})),
        step('exps',()=>({text:focus.claims.filter(c=>c.ok).length+' 条已确认，'+focus.claims.filter(c=>!c.ok).length+' 条待确认',refs:[selected]}))],
        finish:()=>({title:'经历详情',reply:focus.sum || '可以在经历中补充项目简介和可核对的材料。',refs:[selected]})};
    }
    if (!hint && /成长趋势|能力画像|能力对标|发展规划|职业规划|我的能力/.test(text)) {
      const trend=/趋势/.test(text), dev=/规划|对标/.test(text);
      let profile, stats, plan;
      const ops=[
        step('exps',()=>({text:L.myClaims().length+' 条已确认经历描述',refs:refs('exp',s.exps.filter(e=>e.claims.some(c=>c.ok)))}),{title:'经历与素材'}),
        step('mock',()=>{const ms=s.mocks.filter(m=>m.done);return {text:ms.length+' 份已结束的面试记录',refs:refs('mock',ms)};},{title:'面试记录',parallel:true}),
        step('grow',()=>{profile=L.capProfile();return {text:profile.items.length+' 项能力 · '+profile.stats.evidence+' 条证据'};},{title:'专业能力画像'})
      ];
      if(trend)ops.push(step('trend',()=>{stats=L.capTrend(6);return {text:'近 6 个月 · '+stats.events.length+' 条成长事件'};},{title:'成长趋势'}));
      if(dev)ops.push(step('match',()=>{plan=L.capDevPlan();return {text:L.jobName(plan.job)+' · '+plan.gaps.length+' 项差距',refs:[ref('job',plan.jobId)]};},{title:'能力对标'}));
      return {steps:ops,finish:()=>({
        title:dev?'发展规划':trend?'成长趋势':'能力分布',
        reply:dev?'对照'+L.jobName(plan.job)+'，有 '+plan.gaps.length+' 项能力需要提升。可以在发展规划中核对并确认计划。':
          trend?'近 6 个月收录 '+stats.events.length+' 条成长事件，可查看每月变化。':'根据 '+profile.stats.evidence+' 条证据，整理了 '+profile.items.length+' 项能力。',
        url:'/s/grow'+(dev?'?tab=dev':trend?'?tab=trend':'')
      })};
    }
    if (!hint && /复盘/.test(text)) {
      const apps=app?[app]:s.apps.filter(a=>a.ws?.reviews?.length||a.ws?.feedback?.length);
      return {steps:[step('apply',()=>({text:apps.length+' 个相关职位',refs:refs('app',apps)})),
        step('grow',()=>({text:JP.sum(apps,a=>a.ws?.reviews?.length||0)+' 条已保存复盘',refs:refs('app',apps)}),{title:'我的复盘'})],
        finish:()=>({title:'复盘与成长',reply:app?'已找到'+label(app)+'的复盘记录，可在投递页填写笔记、整理并保存。':'请在投递中选择需要复盘的职位。',url:app?'/s/apps/'+app.id+'/review':'/s/apps',refs:refs('app',apps)})};
    }
    if (!hint && /投递进度|投递记录|我的投递|求职进度|在哪一步|投递情况|投递日历/.test(text)) {
      const rows = L.appsSorted();
      return {steps:[step('apply',()=>({brief:rows.length+' 条投递记录',text:rows.length+' 条记录，'+rows.filter(a=>a.st==='prep').length+' 条准备中',refs:refs('app',rows)})),
        step('schedule',()=>({text:rows.filter(a=>a.ev&&!a.ev.done).length+' 项后续安排',refs:source('schedule')}))],
        finish:()=>({title:'投递记录',brief:'查看最新进度',reply:'已按当前进度整理投递记录，选择职位可查看或更新进度。',refs:refs('app',rows),category:'app'})};
    }
    if (hint==='createResume' || (job && /投递|生成.*简历|定制简历/.test(text))) {
      if (!job) return {steps:[],finish:()=>({reply:'请在职位列表中选择一个在招职位。'})};
      let aid;
      return {steps:[
        step('match',()=>({text:L.jobName(job),refs:[selected]}),{title:'读取职位'}),
        step('exps',()=>({text:L.myClaims().length+' 条已确认描述',refs:source('exps')}),{parallel:true}),
        step('resume',()=>{const prior=L.appOfJob(job.id); aid=A.startApp(job.id); const a=L.app(aid);
          return {text:prior?'已找到此岗位的投递记录':'已生成岗位简历，等待确认',refs:[ref('app',aid),...(a.resume?[ref('resume',a.resume)]:[])]};
        },{title:'准备投递'})
      ],finish:()=>{const a=L.app(aid); return {title:'投递准备',reply:label(a)+'的记录已同步至「投递」。',ctx:{appId:aid,widget:'resume'},refs:[...(a.resume?[ref('resume',a.resume)]:[]),ref('app',aid)]};}};
    }
    if (hint==='resume' || hint==='resume_follow' || hint==='match' || (!hint && /简历|定稿|采纳|校准|按材料改|按实测|匹配分析/.test(text) && !/面试|自我介绍|公开|授权/.test(text))) {
      const a=selected?.kind==='resume' ? chosen : app || s.apps.find(a=>a.st==='prep' && a.resume && !L.resume(a.resume)?.locked);
      const rid=selected?.kind==='resume' ? selected.id : a?.resume;
      const r=L.resume(rid);
      if (!r) return {steps:[],finish:()=>({reply:'请先选择要检查的简历。',category:'resume'})};
      const j=a&&L.job(a.jobId), related=expsOf(r);
      let evidence='';
      const ops=[step('exps',()=>({text:related.length+' 段经历 · '+JP.sum(related,e=>e.files.length)+' 份材料',brief:related.length+' 段 · '+JP.sum(related,e=>e.files.length)+' 份材料',refs:refs('exp',related)}),{title:'读取经历'})];
      if (j) ops.push(step('match',()=>({text:label(a)+' · '+j.reqs.length+' 项要求',brief:L.co(a.co).name+' · '+j.reqs.length+' 项',refs:[ref('job',j.id)]}),{title:'读取岗位要求',parallel:true}),
        step('match',()=>{const sum=L.matchSum(L.matchOf(j,L.myClaims()));evidence=`${j.reqs.length} 项岗位要求中，${sum.ok} 项有材料证明，${sum.self} 项只有个人描述，${sum.check} 项待核实。`;return {brief:sum.ok+' 项有材料证明',text:sum.ok+' 项有材料，'+sum.self+' 项仅本人描述，'+sum.check+' 项待核实',refs:[ref('app',a.id)]};}));
      ops.push(step('resume',()=>({brief:'V'+r.n+' · '+(r.locked?'已定稿':r.pending.length+' 处待确认'),text:'第 '+r.n+' 版 · '+(r.locked?'已定稿':r.pending.length+' 处修改待确认'),refs:[ref('resume',rid)]})));
      return {steps:ops,finish:()=>({
        title:'简历检查结果',brief:r.locked?'已定稿':r.pending.length?'等待确认修改':'已完成检查',reply:r.name+' · '+evidence+(r.locked?'这版简历已定稿，可另存新版本。':r.pending.length?'有 '+r.pending.length+' 处修改建议，请逐项核对。':'当前版本没有待确认的修改。'),
        widget:a&&a.resume===rid?'resume':'',params:a?{appId:a.id}:{},ctx:{appId:a?.id,widget:'resume',selected:ref('resume',rid)},
        refs:[ref('resume',rid),...(a?[ref('app',a.id)]:[])],waiting:!r.locked&&r.pending.length>0
      })};
    }
    if (hint==='interviewStart' && app) {
      const mid=JP.IV.start(app.id,{n:5});
      return {steps:[step('mock',()=>({text:label(app)+' · '+JP.IV.mock(mid).qs.filter(q=>!JP.IV.isWarmup(q)).length+' 道岗位题',refs:[ref('mock',mid)]}),{title:'创建练习'})],
        finish:()=>({title:'模拟面试',widget:'mock',mockId:mid,ctx:{widget:'iv',appId:app.id},reply:'已开始模拟练习，可以在对话中作答。',refs:[ref('mock',mid)]})};
    }
    // 其余已实现的工具沿用两端共用的业务动作及确认卡片。
    const normal = hint==='resume_follow'?'resume':hint || (/自我介绍/.test(text)?'mock':/提升计划|成长|短板/.test(text)?'grow':'');
    const plan = legacy('s',text,normal,app?{...ctx,appId:app.id}:ctx,page);
    // 按实际调用的数据源检查权限，覆盖快捷入口和上下文追问。
    if(plan.source && !s.conns[plan.source].on)return blocked(plan.source==='cal'?'日历':'邮箱');
    const interview = plan.steps.some(x=>x.k==='mock') && !plan.steps.some(x=>x.k==='grow');
    const a = interview ? (byName || (/下一场/.test(text)?null:app) || JP.nextInterview()) : app;
    const triage = plan.steps.length===4 && plan.steps[3].k==='offer';
    if(triage && !hint && !/待办|今天.*处理|要我处理|有什么事|待处理|要做什么/.test(text)){
      return {steps:[],finish:()=>({title:'补充目标',reply:'你想处理哪项求职任务？可以说“筛选岗位”或“准备下一场面试”。',waiting:true})};
    }
    const planned=triage?plan.steps.filter(p=>p.k!=='schedule'||(s.conns.cal.on&&s.conns.mail.on)):plan.steps;
    const ops=planned.map((p,i)=>step(p.k,()=>{
      let content=p.run ? p.run() : '';
      const linked=p.k==='privacy' && /公开|授权|查看申请/.test(text)?[]:
        p.k==='apply'&&plan.steps.some(q=>q.k==='offer')?source('offer'):source(p.k,triage?null:a);
      if (p.k==='grow') content=s.tasks.filter(t=>!t.done).length+' 项待完成的提升任务';
      if (p.k==='mock' && !interview) content=s.mocks.filter(m=>m.done).length+' 次已结束的面试';
      if (p.k==='offer'&&!triage) content=offerSummary();
      if (interview && a && p.k==='exps') content=linked.length+' 段相关经历 · '+L.co(a.co).name;
      if (interview && a && p.k==='resume') {
        const r=L.resume(a.resume);
        content=r?'第 '+r.n+' 版 · '+JP.sum(r.items,it=>it.bullets.filter(b=>L.bullet(r,b).ev==='self').length)+' 条描述待补材料':'暂无关联简历';
      }
      return {text:content,refs:linked};
    },{parallel:triage && !!(i%2) || interview && i===1, title: p.k==='privacy'&&/公开|授权|查看申请/.test(text)?'检查授权':p.k==='mock'&&!interview?'读取面试记录':p.k==='offer'&&triage?'核对 Offer':''}));
    return {steps:ops, finish:()=>{
      const o=plan.finish(), w=o.widget, aid=o.params?.appId;
      if(w==='triage') o.reply='当前有 '+L.todosOpen().length+' 件待办，已按处理顺序列出。';
      const group={exp:'exp',grow:'task',offers:'app',mail:'app',calendar:'app'}[w];
      const outRefs=aid?[...(o.params.showIntro?[ref('intro',aid)]:[]),ref('app',aid)]:
        w==='exp' && o.params?.tab==='want'?[ref('profile','me')]:
        w==='exp'?[...refs('batch',s.inbox.filter(b=>b.st==='new')),...refs('exp',s.exps)]:
        w==='offers'?source('offer'):w==='grow'?source('grow'):w==='calendar'?source('schedule'):w==='mail'?refs('app',s.apps.filter(a=>a.st==='check')):[];
      return {...o,drawerPath:w==='privacy'?'/s/resume?tab=ver':o.drawerPath,refs:outRefs,category:group,title:({exp:'经历与意向',triage:'待办清单',calendar:'日程安排',privacy:'公开设置',mail:'邮件核对',offers:'Offer 对比',iv:'面试准备',grow:'提升计划'})[w]||'处理结果'};
    }};
  };
})();
