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
  const back=()=>open(view().id,view().i);
  const patch=(t,delta)=>write(d=>Object.assign(d.tasks.find(a=>a.id===t.id),delta));
  function pause(){
    write(d=>{
      const now=Date.now();
      if(d.since){
        for(const t of d.tasks)t.start+=now-d.since;
        delete d.since;
      }else d.since=now;
    });
  }
  const time=t=>Math.max(0,(data().since||Date.now())-t.start);
  const pref=()=>data().memory;
  const saveMemory=value=>write(d=>d.memory=value);
  const setAsk=value=>write(d=>d.ask=value);
  const reviewDone=t=>t.choice&&time(t)>=Math.max(t.decided,5700)+1400;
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
    const item=granted||options.find(x=>x[2]===prompt)||options[Math.floor(Math.random()*options.length)];
    const [type,title,plan]=item;
    if(data().ask&&!granted){
      JP.modal(JP.UI.HireGrant,{item,prompt});
      return;
    }
    if(type==='log'){
      delete JP.U.workPage;
      JP.U.manualSession=JP.me.id;
      const page=JP.ctx;
      JP.WorkLog.start({text:prompt,sessionId:null,page,planAgent:JP.seekerPlan,
        pagePlan:()=>JP.me.side==='e'?JP.RecruitTasks.plan(plan,page||{}):JP.Work.plan(plan,null,null,JP.seekerPlan,page)});
      const child=JP.WorkLog.current();
      if(child){
        child.hirePlan=plan;
        JP.WorkLog.rename(child.id,title);
      }
      JP.setView('agent','/'+JP.me.side+'/home');
      return;
    }
    const t={id:JP.uid('hire'),type,title,plan,prompt,start:Date.now()};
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
  // 日志与原有路径画布共用步骤键，点击图中节点进入对应 Session。
  const row=(k,title,text,brief)=>({k,title,text,brief:brief||text});
  function sessions(t){
    const ms=time(t);
    const out=[];
    const add=(name,source,after,steps,status,summary)=>{
      const count=Math.min(steps.length,Math.max(0,1+Math.floor((ms-after)/850)));
      const busy=ms<after+steps.length*850;
      const logs=steps.slice(0,count);
      if(busy&&logs.length&&!data().since)logs.at(-1).active=true;
      out.push({i:out.length,name,source,logs,busy,status:busy?count?'执行中':'等待上游':status,
        summary:busy?logs.at(-1)?.title||'等待检索结果':summary});
    };
    if(t.type==='car'){
      const ready=reviewDone(t);
      const retr=[
        row('match','读取岗位要求','机械设计侧重装配，机器人研发侧重建模与调试，硬件结构要求 CAD 源文件。'),
        row('resume','调取原简历','保留三份原稿和附件清单，为每个岗位另建草稿。'),
        row('assets','检索项目材料','工程导论 · 循迹小车。已找到装配图、实物照片、调试记录和参赛图纸。')
      ];
      if(ms>=5700)retr.push(row('lock','检查附件范围','机械设计岗有两份附件。硬件结构岗的图纸仍在保密期，暂不附上。'));
      if(ready)retr.push(row('resume','核对并回传 Pilo','三份简历均已更新。两份材料齐备，硬件结构岗待补公开图纸。'));
      add('检索与复核','职位、我的、投递',0,retr,ready?'已完成':ms<2550?'执行中':'等候汇总',ready?'已核对 3 份草稿，2 套齐备':'已分派三个岗位，等待回传');
      add('机械设计实习','简历、作品集',2550,[
        row('match','对照装配要求','优先展示底盘总装及装配验证。'),
        row('resume','追加项目经历','负责循迹小车底盘装配，校核轮组与传感器支架的安装位置。'),
        row('assets','更新作品集','追加底盘装配图和小车实物照片。')
      ],'已完成','已补入装配经历和两份附件');
      const robot=[row('exps','比对两段经历','项目中有支架建模和循迹调试两类材料，简历还能放一条。')];
      if(t.choice)robot.push(row('resume','更新简历',carCopy[t.choice]));
      add('机器人研发实习','项目、简历',2550,robot,t.choice?'已完成':'待你选择',t.choice?'重点展示'+t.choice+'经历':'建模和调试，面试时哪项更有把握？');
      add('硬件结构实习','简历、参赛材料',2550,[
        row('match','检查岗位要求','该岗位需要提供支架设计的 CAD 源文件。'),
        row('resume','补入结构设计','根据探头安装位置设计可调支架，预留紧固件和走线空间。'),
        row('assets','核对参赛规则','参赛图纸仍在保密期，源文件已留在个人资料库。')
      ],'待补图','缺少可公开的 CAD 源文件');
    }else if(t.type==='jobs'){
      add('筛选后端校招岗位','职位、个人经历',0,[
        row('filter','筛选同类岗位',t.jobs.map(id=>JP.L.co(JP.L.job(id).co).name).join('、')),
        row('exps','核对已有经历','从已确认经历中挑选与后端岗位要求相符的项目。')
      ],'已完成','已选定 '+t.jobs.length+' 个岗位');
      t.jobs.forEach(id=>{
        const j=JP.L.job(id);
        add(JP.L.co(j.co).name,'职位、简历、投递',1700,[
          row('match','读取岗位要求',j.title+' · '+j.city),
          row('resume','匹配项目经历','按岗位要求整理简历，保留原版本。'),
          row('apply','核对投递进度',JP.HireJobs.status(id))
        ],JP.HireJobs.sent(id)?'已投递':'待核对',JP.HireJobs.status(id));
      });
    }else{
      const s=JP.RecruitTasks.state(t.screen,'screen'),n=JP.RecruitTasks.state(t.notice,'notice');
      add('初筛与业务复筛','职位、候选人',0,[
        row('e_jd','读取岗位标准','支付核心后端 · 校招'),
        row('e_screen','整理候选人材料',s.all.map(c=>c.name).join('、')||'暂无新申请'),
        row('e_mgr','核对交接进度',s.handed.length+' 人已转交业务复筛')
      ],s.waiting.length?'待筛选':'已完成',s.waiting.length+' 人待初筛，'+s.handed.length+' 人已转交');
      const left=t.drafts.filter(id=>!t.checked.includes(id)&&JP.S.ent.jobs.some(j=>j.id===id&&j.st==='draft'));
      add('职位草稿','职位、任职要求',850,[row('e_jd','汇总草稿','定位负责人的待核对项，保留审批记录。')],left.length?'待核对':'已完成',left.length+' 份待核对');
      add('面试与结果通知','面试、候选人',850,[
        row('e_plan','核对面试安排','读取待发邀请和对应的面试安排。'),
        row('e_offer','整理通知',n.waiting.map(c=>c.name).join('、')||'通知已处理')
      ],n.waiting.length?'待发送':'已完成',n.sent.length+' 份已发，'+n.waiting.length+' 份待发');
    }
    return out;
  }
  function matches(term){
    const find=str=>str.toLowerCase().includes(term.toLowerCase());
    return data().tasks.flatMap(t=>{
      if(!term||find([t.title,t.plan,t.prompt].join(' ')))return [{t}];
      return sessions(t).filter(r=>find([r.name,r.summary,r.source,...r.logs.map(l=>l.title+l.text)].join(' '))).map(r=>({t,r}));
    });
  }
  JP.Hire={examples,data,view,active,open,back,start,patch,pause,time,pref,saveMemory,setAsk,reviewDone,carCopy,sessions,matches};
})();
