/* 侧栏和工作台共用会话。页面来源保留对象 ID 和返回地址。 */
(function(){
  'use strict';
  const JP=window.JP, L=JP.L, bridges=new Map();
  Object.defineProperty(JP,'PageChat',{get(){
    const role=JP.me.id;
    if(!bridges.has(role))bridges.set(role,createBridge(role,JP.WorkLog));
    return bridges.get(role);
  }});
  function createBridge(role,log) {
    const employer=role!=='seeker', home=employer?'/e/home':'/s/home', drafts=new Map();
    const path=()=>location.hash.slice(1).split('?view=')[0];
    const backLabel=url=>'返回'+(({home:'首页',jobs:'职位',cands:'候选人',talent:'人才',data:'数据',apps:'投递',grow:'成长',iv:'面试',resume:'我的',msg:'消息',set:'设置'})[url.split(/[/?]/)[2]]||'原页面');
    const originOf=ctx=>({
      key:ctx.key,label:ctx.label||({home:'首页',jobs:'职位',cands:'候选人',talent:'人才',data:'数据',grow:'成长',iv:'面试',resume:'我的',offers:'Offer 对比'})[ctx.key]||'当前页面',
      appId:ctx.appId,jobId:ctx.jobId,rid:ctx.rid,expId:ctx.expId,step:ctx.step,url:path(),
      candId:ctx.candId,tid:ctx.tid,plan:ctx.plan,edit:ctx.edit
    });
    const refsOf=ctx=>[['talent',ctx.tid],[ctx.plan?'plan':'cand',ctx.candId],['resume',ctx.rid],['app',ctx.appId],['exp',ctx.expId],['job',ctx.jobId]]
      .filter(([,id])=>id).map(([kind,id])=>({kind,id}));
    const samePage=(s,ctx)=>s.origin?.key===ctx.key&&(!employer||s.origin.jobId===ctx.jobId);
    // 显式选择优先于页面匹配。同一页面可以有任意多条独立会话。
    let selected;
    const fresh=()=>!log.current()&&JP.U.manualSession===role&&JP.U.workPage?.url===path();
    const select=(ctx,mode,session)=>{
      selected={mode,id:session?.id,url:path()};
      if(mode==='pilo')delete JP.U.manualSession;
      else JP.U.manualSession=role;
      if(mode==='new')JP.U.workPage=originOf(ctx);
      else delete JP.U.workPage;
      log.choose(session?.id||null);
    };
    const personal=()=>!log.current()&&!fresh()&&selected?.url===path()&&selected.mode==='pilo';
    const find=ctx=>{
      const active=log.current();
      if(active&&selected?.url===path()&&selected.id===active.id)return active;
      if(active&&samePage(active,ctx))return active;
      if(ctx.key==='home'&&active&&!active.origin)return active;
      if(active&&!active.origin&&refsOf(ctx).some(r=>active.turns.at(-1)?.refs?.some(x=>x.kind===r.kind&&x.id===r.id)))return active;
    };
    const legacy=ctx=>fresh()||personal()||log.list().some(s=>s.historyKey===ctx.key)?[]:(JP.S.threads[role+'|'+ctx.key]||[]);
    const keys={
      'r.order':['match','resume'],'r.focus':['exps','resume'],'r.short':['resume'],'r.rewrite':['resume','exps','resume'],
      'r.check':['resume','exps','match'],'r.evidence':['exps','assets','assets'],
      'ws.next':['apply'],'ws.gap':['match'],'p.intro':['resume','exps','intro'],'p.qs':['match','mock'],
      'job.fit':['filter','match'],'job.start':['filter','match','resume'],'job.ot':['filter'],'job.pref':['privacy','filter'],
      'g.gap':['grow'],'prep':['match','mock','mock'],'week':['apply','schedule'],'jobs':['draft','filter','match'],
      'offer':['apply','offer'],'where':['apply'],'todo':['apply']
    };
    const stepIds=(id,i)=>{
      if(employer){
        if(id.startsWith('j.'))return 'e_jd';
        if(id==='stuck')return 'e_review';
        if(id==='c.notice')return 'e_offer';
        if(id==='iv.add')return i?'e_plan':'e_bank';
        if(id==='c.ask')return ['e_mgr','e_bank','e_plan'][i]||'e_plan';
        if(id==='c.gaps'&&i===1)return 'e_jd';
        return role==='hr'?'e_screen':'e_mgr';
      }
      const steps=keys[id]||['privacy'];
      return steps[i]||steps.at(-1);
    };
    // 首次继续旧会话时只转换已有的消息，保留当时的按钮和处理结果。
    const resume=ctx=>{
      const existing=find(ctx);
      if(existing)return existing;
      const old=legacy(ctx);
      if(!old.length)return;
      const origin=originOf(ctx), turns=[];
      let prompt;
      for(const m of old){
        if(m.who==='me'){prompt=m;continue;}
        if(!prompt&&turns.length){turns.at(-1).notes.push({...m});continue;}
        const stepLogs=(m.steps||[]).map(text=>({
          k:employer?(ctx.plan?'e_plan':ctx.edit?'e_jd':stepIds('',0)):/要求|匹配/.test(text)?'match':/经历|材料/.test(text)?'exps':ctx.rid?'resume':'apply',
          title:text,text,refs:[],at:m.at
        }));
        turns.push({id:m.id,prompt:prompt?.text||origin.label,at:prompt?.at||m.at,ended:m.at,origin,stepLogs,
          title:'处理结果',status:'completed',ctx:employer?origin:{appId:origin.appId},inputRefs:[],refs:[],notes:[],
          reply:m.text,pageResult:{...m},busy:false});
        prompt=null;
      }
      if(turns.length)return log.importPage(origin,turns);
    };
    // 沿用当前页面登记的操作。页面与工作台只展示同一份结果，不重放 done()。
    const plan=(ctx,text,fromPage=false)=>{
      if(!ctx)return;
      if((ctx.appId&&!L.app(ctx.appId))||(ctx.rid&&!L.resume(ctx.rid))||(ctx.expId&&!L.exp(ctx.expId))){
        return {steps:[],finish:()=>({title:'原记录已移除',reply:'原记录已移除，请在「资料」中重新选择。',waiting:true})};
      }
      if(employer&&((ctx.candId&&!L.cand(ctx.candId))||(ctx.jobId&&!L.job(ctx.jobId)))){
        return {steps:[],finish:()=>({title:'原记录已移除',reply:'请在「资料」中重新选择职位或候选人。',waiting:true})};
      }
      const skill=JP.findSkill(ctx,text);
      if(employer&&skill?.id==='etodo'&&/待办|今天.*处理|今日.*处理/.test(text))return JP.RecruitTasks.plan(text,ctx);
      if(!skill || (!fromPage&&!skill.when&&skill.id!=='pause'&&!(ctx.appId&&['where','prep'].includes(skill.id))))return;
      if(!JP.S.conns.cal.on&&skill.id==='week')return;
      if(skill.id==='r.evidence'&&!JP.S.conns.repo.on)return {
        steps:[],finish:()=>({title:'数据源已关闭',reply:'代码仓库已关闭。请在工作台设置中开启后重新发送。',waiting:true})
      };
      const spec=skill.run(ctx,text);
      if(!spec)return;
      const refs=refsOf(ctx);
      return {steps:(spec.steps||[]).map((title,i)=>{
        const k=stepIds(skill.id,i);
        const name=JP.stepInfo(k)[0];
        const stepRefs=k==='exps'&&ctx.rid?L.resume(ctx.rid).items.map(x=>({kind:'exp',id:x.exp})):
          k==='match'&&ctx.jobId?[{kind:'job',id:ctx.jobId}]:refs;
        const label=skill.id==='r.check'?['检查简历','核对材料',ctx.jobId?'核对岗位要求':'检查篇幅'][i]:name;
        return {k,title:label,run:()=>({text:title,refs:stepRefs})};
      }),finish:()=>{
        const out=spec.done?.()||{};
        const resultRefs=skill.id==='p.intro'?[{kind:'intro',id:ctx.appId},...refs]:refs;
        return {pageResult:out,reply:out.text||'已完成。',title:out.card?.title||'处理结果',
          ctx:employer?{jobId:ctx.jobId,candId:ctx.candId}:{appId:ctx.appId},refs:resultRefs,waiting:!!out.acts?.some(a=>a.once)};
      }};
    };
    const draftKey=(s,ctx)=>s?.id||(employer&&ctx?.jobId?ctx.key+'|'+ctx.jobId:ctx?.key)||'home';
    const draft=(s,ctx)=>drafts.get(draftKey(s,ctx))||'';
    const write=(s,ctx,value)=>{
      const k=draftKey(s,ctx);
      if(value)drafts.set(k,value);else drafts.delete(k);
    };
    const activePageTurns=new Set();
    const ask=(ctx,text,target)=>{
      const s=target===undefined?resume(ctx):target;
      if(s?.turns.at(-1)?.busy)return;
      const origin=s?.origin&&!samePage(s,ctx)?s.origin:originOf(ctx);
      const tid=log.start({text,sessionId:s?.id||null,origin,page:origin,planAgent:JP.seekerPlan,pagePlan:()=>plan(origin,text,true)});
      if(!tid)return;
      write(s,ctx,'');
      const session=log.current(), turn=session.turns.at(-1);
      selected={mode:'history',id:session.id,url:path()};
      delete JP.U.workPage;
      activePageTurns.add(tid);
      JP.ui(u=>{u.busy=1;u.asst=u.asst||{};u.asst[JP.route.pat]=true;});
      const done=log.sub(()=>{
        if(turn.busy)return;
        done();activePageTurns.delete(tid);
        if(!activePageTurns.size)JP.ui(u=>{u.busy=0;});
        if(JP.me.id!==role)return;
        const go=turn.pageResult?.go;
        if(go&&JP.view==='classic'&&path()===origin.url&&session.id===log.current()?.id)JP.go(go);
      });
    };
    const messages=(s,ctx)=>{
      if(!s)return legacy(ctx);
      return s.turns.flatMap(t=>{
        const partial=log.partial(t);
        const ai={...t.pageResult,id:t.id,who:'ai',turn:t,session:s,steps:t.stepLogs.map(n=>n.title),
          n:t.stepLogs.length-(t.busy&&!partial?1:0),busy:t.busy,text:partial||t.reply};
        return [{id:t.id+'-me',who:'me',text:t.prompt},ai,...(t.notes||[]).map(m=>({...m,turn:t,session:s}))];
      });
    };
    const open=ctx=>{
      const prev=find(ctx), pending=draft(prev,ctx);
      const s=resume(ctx),origin=s?.origin&&!samePage(s,ctx)?s.origin:originOf(ctx);
      if(s&&!prev&&pending){write(prev,ctx,'');write(s,ctx,pending);}
      if(!s&&ctx.key==='home'&&!draft(s,ctx)&&log.current()){
        JP.U.resumeDesk=origin.url;JP.setView('agent',home);return;
      }
      log.choose(s?.id||null);
      JP.U.workPage=origin;
      if(s && (!s.origin || s.origin.url!==origin.url || s.origin.rid!==origin.rid||s.origin.edit!==origin.edit||s.origin.plan!==origin.plan)){
        s.origin=origin;
        log.savePage(s.id);
      }
      JP.U.resumeDesk=path();
      JP.setView('agent',home);
    };
    // 只在用户点击时运行操作，把一次性选择和补充回复一并写回原会话。
    const act=(s,t,m,a)=>{
      if(!s||!t||!m||!m.acts?.includes(a)||t.busy)return;
      const ctx=t.origin||s.origin;
      if(a.once){m.acts=null;m.picked=a.t;t.waiting=false;log.savePage(s.id);}
      if(a.go){JP.setView('classic',a.go);return;}
      if(a.run==='send'){
        if(JP.view==='agent'&&JP.harnessAsk)JP.harnessAsk(a.arg);
        else ask(ctx,a.arg,s);
        return;
      }
      const say=o=>{
        (t.notes||=[]).push({id:JP.uid('ms'),who:'ai',...o});
        t.waiting=!!o.acts?.some(x=>x.once);
        log.savePage(s.id);
      };
      JP.RUN[a.run]?.(a.arg,{...ctx,say},m);
    };
    return {find,select,personal,fresh,resume,samePage,backLabel,plan,ask,open,messages,act,draft,write};
  }
})();
