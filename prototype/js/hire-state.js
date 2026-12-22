/* Pilo 的原型调度。委托按身份隔离，子会话按委托创建，工作区只是数据来源。
   时钟只推进本地演示，业务写入由现有手动操作完成。 */
(function(){
  'use strict';
  const JP=window.JP;
  const seeker=[
    ['car','更新三份实习简历','把工程导论的循迹小车项目补进三个实习岗已有的简历和投递材料。','git-branch'],
    ['jobs','准备五个岗位的投递','主投澄明支付，再找四个同类后端校招岗，用现有材料分别定稿并投递。','paper-plane-tilt'],
    ['log','筛选岗位','找出上海和杭州的后端校招岗位，优先考虑双休。','funnel'],
    ['log','准备面试','根据投递简历，帮我准备面试自我介绍。','microphone'],
    ['log','核对投递进度','汇总我的投递进度，列出待处理事项。','list-checks'],
    ['log','回顾成长','结合我的项目和面试记录，看看最近的成长趋势。','plant']
  ];
  function examples(){
    if(JP.me.side==='s')return seeker;
    const groups=JP.RecruitTasks.groups().flatMap(x=>x[1]);
    const rows=JP.me.id==='hr'?[2,4,5,7,10]:[1,2,3,4,5,7];
    const list=rows.map(i=>['log',groups[i][1],groups[i][2],groups[i][0]]);
    if(JP.me.id==='hr')list.unshift(['hr','跟进后端校招','初筛支付后端的三份简历，转交业务复筛，再核对职位草稿、面试邀请和结果通知。','users-three']);
    return list;
  }
  const data=()=>JP.S.hire?.[JP.me.id]||{tasks:[]};
  const write=fn=>JP.set(s=>{
    s.hire ||= {};
    fn(s.hire[JP.me.id] ||= {tasks:[]});
  });
  const view=()=>((JP.U.hire ||= {})[JP.me.id] ||= {});
  const active=()=>data().tasks.find(t=>t.id===view().id);
  const open=(id,i)=>{
    if(JP.view==='classic')JP.U.resumeDesk=location.hash.slice(1);
    delete JP.U.manualSession;
    delete JP.U.workPage;
    Object.assign(view(),{id,i});
    JP.WorkLog.choose(null);
    JP.setView('agent','/'+JP.me.side+'/home');
  };
  const back=()=>{
    if(JP.WorkLog.current()||JP.U.manualSession===JP.me.id){
      if(JP.view==='classic')JP.U.resumeDesk=location.hash.slice(1);
      JP.setView('agent','/'+JP.me.side+'/home');
    }else open(view().id,view().i);
  };
  const patch=(t,delta)=>write(d=>Object.assign(d.tasks.find(a=>a.id===t.id),delta));
  function pause(){
    write(d=>{
      const now=Date.now();
      if(d.since){
        for(const s of JP.WorkLog.list()){
          const turn=s.turns.at(-1);
          if(s.hirePlan&&turn?.busy)turn.pausedMs=(turn.pausedMs||0)+now-d.since;
        }
        for(const t of d.tasks){t.createdAt??=t.start;t.start+=now-d.since;}
        delete d.since;
      }else d.since=now;
    });
  }
  const time=t=>Math.max(0,(data().since||Date.now())-t.start);
  const pref=()=>data().memory;
  const saveMemory=value=>write(d=>d.memory=value);
  const setAsk=value=>write(d=>d.ask=value);
  const instruct=value=>write(d=>d.instructions=value.trim());
  const preferences=()=>{
    try{return JSON.parse(localStorage.getItem('jobpilot.workbench.prefs.'+JP.me.id))||{};}catch{return {};}
  };
  const rules=()=>data().rules||{[examples()[0][1]]:'auto'};
  const setRule=(title,mode)=>write(d=>{
    d.rules||={...rules()};
    if(mode)d.rules[title]=mode;
    else delete d.rules[title];
  });
  const manualRoute=title=>({
    '更新三份实习简历':'/s/resume','准备五个岗位的投递':'/s/jobs','筛选岗位':'/s/jobs',
    '准备面试':'/s/iv','核对投递进度':'/s/apps','回顾成长':'/s/grow',
    '跟进后端校招':'/e/cands?job=j1','查看面试日程':'/e/iv','检查职位要求':'/e/jobs',
    '查找人才':'/e/talent','分析招聘进度':'/e/data','跟进 Offer':'/e/cands'
  }[title]||(JP.me.side==='s'?'/s/home':/面试/.test(title)?'/e/iv':'/e/cands'));
  const carCopy={
    '调试':'调整红外传感器的安装高度，解决循迹小车在弯道丢线的问题。',
    '建模':'建立底盘与传感器支架的三维模型，校核装配间隙和安装位置。'
  };
  function start(raw,granted){
    const prompt=raw.trim();
    if(!prompt)return;
    if(JP.view==='classic')JP.U.resumeDesk=location.hash.slice(1);
    if(data().since){JP.toast('请先恢复云端托管');return;}
    const options=examples();
    // 完整示例可重复演示。自由输入直接抽取本角色的一条演示路径，记录结果，重开时沿用。
    const item=granted||options.find(x=>x[2]===prompt||prompt.includes(x[1]))||options[Math.floor(Math.random()*options.length)];
    const [type,title,plan]=item;
    const mode=rules()[title];
    if(mode==='manual'){
      JP.modal(JP.UI.HireManual,{title,url:manualRoute(title)});
      return;
    }
    // 示例原句和明确点名的动作视为明确要求，随机演示路径需再确认。
    const explicit=prompt===plan||prompt.includes(title);
    if(!granted&&(data().ask||mode==='ask'||(mode==='request'&&!explicit))){
      JP.modal(JP.UI.HireGrant,{item,prompt});
      return;
    }
    if(type==='log'){
      const page=JP.ctx;
      JP.WorkLog.start({text:prompt,sessionId:null,page,planAgent:JP.seekerPlan,
        pagePlan:()=>JP.me.side==='e'?JP.RecruitTasks.plan(plan,page||{}):JP.Work.plan(plan,null,null,JP.seekerPlan,page)});
      linkChild(plan,title);
      return;
    }
    const t={id:JP.uid('hire'),type,title,plan,prompt,start:Date.now()};
    t.createdAt=t.start;
    if(type==='car')t.memory=pref();
    if(type==='jobs')t.jobs=JP.HireJobs.ids();
    if(type==='hr'){
      t.screen=JP.RecruitTasks.ids('screen','j1');
      t.groups=JP.RecruitTasks.ids('screen');
      t.notice=JP.RecruitTasks.ids('notice');
      t.drafts=JP.S.ent.jobs.filter(j=>j.st==='draft').map(j=>j.id);
      t.checked=[];
    }
    write(d=>d.tasks.unshift(t));
    open(t.id);
  }
  function linkChild(plan,title){
    const child=JP.WorkLog.current();
    if(!child)return;
    child.hirePlan=plan;
    JP.WorkLog.rename(child.id,title);
    open(child.id);
  }
  // 日志与原有路径画布共用步骤键，点击图中节点进入对应 Session。
  const row=(k,title,text,brief)=>({k,title,text,brief:brief||text});
  // 以每项任务自己的时钟安排并行进度。用户选择后才启动写稿和回传。
  const STEP=1350, INIT=3300;
  const reviewAt=t=>t.decided+STEP*2;
  const reviewDone=t=>!!t.choice&&time(t)>=reviewAt(t)+STEP*3;
  // 侧栏、画布、主对话共用一次资料比对。仅在业务记录变化时重新读取。
  const sources=new WeakMap();
  function sourceSteps(t){
    const saved=sources.get(t);
    if(saved?.rev===JP.rev)return saved.flow;
    const flow=t.type==='hr'?JP.Hire.recruitSteps(t):JP.Hire.seekerSteps(t);
    sources.set(t,{rev:JP.rev,flow});
    return flow;
  }
  function sessions(t){
    const ms=time(t), paused=!!data().since;
    const flow=sourceSteps(t);
    const out=[];
    function add(name,source,after,status,summary){
      const i=out.length, steps=flow[i];
      const end=after+steps.length*STEP;
      out.push({i,name,source,after,end,initialEnd:end,status,summary,steps:steps.map((l,n)=>({...l,at:after+n*STEP}))});
    }
    function extend(i,at,steps){
      out[i].resumed=at;
      out[i].steps.push(...steps.map((l,n)=>({...l,at:at+n*STEP,returnPhase:true})));
      out[i].end=at+steps.length*STEP;
    }
    if(t.type==='car'){
      const reviewed=reviewDone(t);
      add('检索与复核','职位、我的、投递',INIT,reviewed?'已完成':'等候汇总',reviewed?'已核对 3 份草稿，2 套齐备':'已分派三个岗位，等待回传');
      const split=out[0].end;
      add('机械设计实习','简历、作品集',split,'已完成','已补入装配经历和两份附件');
      add('机器人研发实习','项目、简历',split+400,t.choice?'已完成':'待你选择',t.choice?'重点展示'+t.choice+'经历':'建模和调试，面试时哪项更有把握？');
      add('硬件结构实习','简历、参赛材料',split+850,'待补图','缺少可公开的 CAD 源文件');
      if(t.choice){
        extend(2,t.decided,[
          row('resume','按你的选择更新简历',carCopy[t.choice]),
          row('assets','回传机器人研发稿','把'+(t.choice==='建模'?'支架建模':'循迹调试')+'记录附在项目经历后，交给检索会话核对。')
        ]);
        extend(0,reviewAt(t),[
          row('resume','比对三份改动','机械设计补入底盘装配，机器人研发突出'+t.choice+'，硬件结构补入支架设计。三份原稿各自保留。'),
          row('lock','复核附件','机械设计岗附装配图和照片，机器人研发岗附'+t.choice+'记录。硬件结构岗的参赛图纸还在保密期。'),
          row('apply','汇总给 Pilo','已回传三份简历预览和附件清单。两份材料齐备，结构岗待补图。')
        ]);
      }
    }else if(t.type==='jobs'){
      add('筛选后端校招岗位','职位、个人经历',INIT,'已完成','已选定 '+t.jobs.length+' 个岗位');
      t.jobs.forEach((id,i)=>{
        const j=JP.L.job(id);
        add(JP.L.co(j.co).name,'职位、简历、投递',out[0].end+i*450,JP.HireJobs.sent(id)?'已投递':'待核对',JP.HireJobs.status(id));
      });
    }else{
      const s=JP.RecruitTasks.state(t.screen,'screen'),n=JP.RecruitTasks.state(t.notice,'notice');
      const left=t.drafts.filter(id=>!t.checked.includes(id)&&JP.S.ent.jobs.some(j=>j.id===id&&j.st==='draft'));
      add('初筛与业务复筛','职位、候选人',INIT,s.waiting.length?'待筛选':'已完成',flow[0].at(-1).brief);
      add('职位草稿','职位、任职要求',INIT+950,left.length?'待核对':'已完成',flow[1].at(-1).brief);
      add('面试与结果通知','面试、候选人',INIT+1900,n.waiting.length?'待发送':'已完成',flow[2].at(-1).brief);
    }
    return out.map(({steps,...r})=>{
      const logs=steps.filter(x=>x.at<=ms);
      const latest=logs.at(-1);
      const busy=ms<r.end&&(!latest||latest.at+STEP>ms);
      if(busy&&latest&&!paused)latest.active=true;
      const upcoming=ms<r.after;
      const waiting=upcoming&&(t.type==='hr'||!r.i)?'待分派':'等待上游';
      return {...r,logs,busy,upcoming,
        status:busy?latest?'执行中':waiting:r.status,
        summary:busy?latest?.title||(waiting==='待分派'?'正在准备任务':'等待检索结果'):r.summary};
    });
  }
  function matches(term){
    const find=str=>str.toLowerCase().includes(term.toLowerCase());
    return data().tasks.flatMap(t=>{
      const all=!term||find([t.title,t.plan,t.prompt].join(' '));
      return sessions(t).filter(r=>!r.upcoming&&(all||find([r.name,r.summary,r.source,...r.logs.map(l=>l.title+l.text)].join(' ')))).map(r=>({t,r}));
    });
  }
  JP.Hire={examples,data,view,active,open,back,start,linkChild,patch,pause,time,pref,preferences,saveMemory,setAsk,instruct,rules,setRule,reviewDone,carCopy,sessions,matches};
})();
