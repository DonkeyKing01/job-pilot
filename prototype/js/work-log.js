/* 执行记录和对话按会话独立落盘。切换视图不会销毁正在执行的任务。 */
(function () {
  'use strict';
  const JP = window.JP;
  const logs=new Map();
  Object.defineProperty(JP,'WorkLog',{get(){
    const role=JP.me.id;
    if(!logs.has(role))logs.set(role,createLog(role));
    return logs.get(role);
  }});
  function createLog(role) {
    const employer=role!=='seeker';
    const prefix='jobpilot.trace.v1.'+role+'.', activeKey='jobpilot.trace.active'+(employer?'.'+role:'');
    const note=refs=>employer?(refs||[]).map(r=>JP.RecruitTasks.describe(r)).filter(Boolean):JP.Work.note(refs);
    const sessions = new Map(), runs = new Map(), watchers = new Set();
    // 展示中的文字只放在内存里，整段结束后再保存回复和操作卡片。
    const partials = new WeakMap();
    const stepMs = p => {
      if (p.parallel) return 980;
      if (['resume','match','grow','mock','offer'].includes(p.k)) return 1340;
      if (['filter','soft','schedule'].includes(p.k)) return 1170;
      return 1040;
    };
    let current = null, warned = false;
    const emit=()=>watchers.forEach(f=>f());
    const notify=()=>{
      if (!warned){warned=true;JP.toast('本机存储空间不足，新的执行记录仅在本次打开期间保留。');}
    };
    const choose=id=>{
      current=id;
      try {if (id) sessionStorage.setItem(activeKey,id);else sessionStorage.removeItem(activeKey);} catch {}
      emit();
    };
    const save = (s, touch=true)=>{
      if(touch)s.updated=Date.now();
      sessions.set(s.id,s);
      try {localStorage.setItem(prefix+s.id,JSON.stringify(s));} catch {notify();}
      emit();
    };
    const read = (value,initial=false)=>{
      try {
        const s=JSON.parse(value);
        if(!s?.id || !Array.isArray(s.turns))return;
        if(initial) for (const t of s.turns) {
          if(!t.busy) continue;
          t.busy=false;t.status='stopped';t.title='已中断';t.reply='上次执行被中断，已保留完成的步骤。';
          t.stepLogs.forEach(n=>n.active=false);
        }
        sessions.set(s.id,s);
      } catch {}
    };
    try {
      for(let i=0;i<localStorage.length;i++) {
        const k=localStorage.key(i);
        if(k?.startsWith(prefix))read(localStorage.getItem(k),true);
      }
      // 旧工作台保存过的对话也可以回看。
      for(const id of role==='mgr'?['mgr','itv']:[role]){
        const old=JSON.parse(sessionStorage.getItem('jobpilot.wf.v6.'+id)||'null');
        for(const s of old?.list||[]){
          if(sessions.has(s.id))continue;
          if(employer)for(const t of s.turns){
            t.refs=[]; t.inputRefs=[]; t.url=t.drawerPath; t.widget=null;
            for(const n of t.stepLogs)n.title=JP.stepInfo(n.k)[0];
            t.title=t.stepLogs.at(-1)?.title||'处理结果';
            t.status='completed';
          }
          read(JSON.stringify(s),true);
        }
      }
    } catch {}
    for(const s of JP.historyExamples(role)){
      const saved=sessions.get(s.id);
      if(!saved)sessions.set(s.id,s);
      else for(const sample of s.turns){
        const old=saved.turns.find(x=>x.id===sample.id&&x.prompt===sample.prompt);
        if(old&&old.reply===sample.reply)Object.assign(old,{planSummary:sample.planSummary,stepLogs:sample.stepLogs,ended:sample.ended});
      }
    }
    try {current=sessionStorage.getItem(activeKey);} catch {}
    if(!sessions.has(current)||sessions.get(current).archived)current=null;
    window.addEventListener('storage',e=>{
      if(!e.key?.startsWith(prefix))return;
      const id=e.key.slice(prefix.length);
      if(runs.has(id))return;
      if (e.newValue) read(e.newValue); else sessions.delete(id);
      if (id===current && (!sessions.has(id)||sessions.get(id).archived)) { choose(null); return; }
      emit();
    });
    window.addEventListener('jobpilot:goals',emit);
    function end(s,t,status,msg) {
      const run=runs.get(s.id);
      if (!run||run.tid!==t.id)return;
      clearTimeout(run.timer);
      runs.delete(s.id);
      partials.delete(t);
      t.stepLogs.forEach(x=>x.active=false);
      t.busy=false;t.ended=Date.now();t.status=status;
      if (msg) {
        t.reply=msg;
        t.title=status==='failed'?'执行中断':'已停止';
      }
      save(s);
    }
    function stop(id) {
      const s=sessions.get(id);
      if (!s || !runs.has(id)) return;
      const t=s.turns.at(-1), shown=partials.get(t);
      end(s,t,'stopped',shown?shown+'…（已停止）':'已停止执行，完成的步骤已保留。');
    }
    function start({text,hint,selected,parent,parentStep,planAgent,page,pagePlan,origin,sessionId=current}) {
      text=text.trim();
      if(!text || runs.has(sessionId))return;
      const taskName=employer&&JP.RecruitTasks.groups().flatMap(([,rows])=>rows).find(row=>row[2]===text)?.[1];
      const title=taskName||(origin?.label?origin.label.split(' · ')[0]+' · '+text:text);
      const s=sessions.get(sessionId)||{id:JP.uid('cs'),title:JP.cut(title,24),turns:[],ctx:null};
      if(origin)s.origin=origin;
      if(s.archived)s.archived=false;
      const prior=parent && s.turns.find(t=>t.id===parent);
      const base=prior?prior.ctx:s.ctx;
      const upstream=prior && parentStep>0 && prior.stepLogs[parentStep-1];
      const context=selected?{selected,appId:selected.kind==='app'?selected.id:undefined}:upstream?{...base,selected:null,scope:upstream.refs||[]}:base;
      const t={id:JP.uid('t'),prompt:text,hint,at:Date.now(),busy:true,status:'running',stepLogs:[],parent:parent||null,
        parentStep,selected:selected && {kind:selected.kind,id:selected.id},inputRefs:note(selected?[selected]:upstream?.refs),refs:[]};
      if(origin)t.origin=origin;
      s.turns.push(t);
      const run={tid:t.id,timer:null};
      runs.set(s.id,run);
      save(s);choose(s.id);
      const fail=()=>end(s,t,'failed','这一步未完成。请检查所选资料，或重新描述要处理的任务。');
      let plan=pagePlan, i=0;
      const reply=out=>{
        const refs=note(out.refs);
        const finish=()=>{
          Object.assign(t,out,{refs});
          s.ctx=out.ctx||null;
          end(s,t,'completed');
        };
        const letters=Array.from(out.reply||'');
        if(letters.length<3 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
        const duration=Math.min(2100,Math.max(950,letters.length*31));
        const started=performance.now();
        t.stepLogs.forEach(n=>n.active=false);
        const write=()=>{
          if(runs.get(s.id)!==run)return;
          if(JP.me.id!==role)return stop(s.id);
          if(s.hirePlan&&JP.Hire.data().since){run.timer=setTimeout(write,400);return;}
          const fraction=(performance.now()-started)/duration;
          if(fraction>=1)return finish();
          const count=Math.max(1,Math.floor(letters.length*fraction));
          partials.set(t,letters.slice(0,count).join(''));
          run.timer=setTimeout(write,65);
          emit();
        };
        write();
      };
      const advance=()=>{
        if (runs.get(s.id)!==run) return;
        if (JP.me.id!==role) {stop(s.id);return;}
        if(s.hirePlan&&JP.Hire.data().since){run.timer=setTimeout(advance,400);return;}
        try {
          if(typeof plan==='function')plan=plan();
          plan ||= employer ? JP.RecruitTasks.plan(text,{...page,...context}) : JP.Work.plan(text,hint,context,planAgent,page);
          if(!i&&s.hirePlan)plan=JP.Hire.extendPlan(plan,s,t);
          const p=plan.steps[i];
          if(p){
            const observation=p.run();
            const [name]=JP.stepInfo(p.k);
            const prev=t.stepLogs.at(-1);
            if(prev)prev.active=false;
            t.stepLogs.push({k:p.k,title:p.title||name,text:observation.text,brief:observation.brief,refs:note(observation.refs),parallel:!!p.parallel,active:true,at:Date.now()});
            i++;save(s);
            run.timer=setTimeout(advance,stepMs(p));
          } else reply(plan.finish());
        } catch(e) {console.error(e);fail();}
      };
      run.timer=setTimeout(advance,780);
      return t.id;
    }
    // 管理操作沿用原会话 ID 和消息时间，避免置顶、改名打乱最近对话排序。
    const manage=(id,patch)=>{
      const s=sessions.get(id);
      if(!s)return false;
      Object.assign(s,patch);
      if(patch.archived && id===current)choose(null);
      save(s,false);
      return true;
    };
    window.addEventListener('pagehide',()=>[...runs.keys()].forEach(stop));
    return {
      stopAll:()=>[...runs.keys()].forEach(stop),
      list:()=>[...sessions.values()].sort((a,b)=>(b.updated||0)-(a.updated||0)), current:()=>sessions.get(current),
      rename:(id,text)=>{const title=String(text||'').trim();return !!title && manage(id,{title});},
      pin:(id,value=true)=>manage(id,{pinned:!!value}),
      archive:id=>!runs.has(id)&&manage(id,{archived:true}),
      restore:id=>manage(id,{archived:false}),
      partial:t=>partials.get(t)||'',
      importPage:(origin,turns)=>{
        const s={id:JP.uid('cs'),title:JP.cut(origin.label||turns[0].prompt,24),turns,origin,ctx:turns.at(-1).ctx,historyKey:origin.key};
        save(s);return s;
      },
      savePage:id=>{const s=sessions.get(id);if(s)save(s,false);},
      choose,start,stop,sub:f=>{watchers.add(f);return ()=>watchers.delete(f);},
      link:(tid,r)=>{
        const s=sessions.get(current),t=s?.turns.find(t=>t.id===tid);
        if (!t || !r?.id) return;
        const live=note([r])[0];
        if(!live)return;
        if(!t.refs.some(x=>x.id===r.id&&x.kind===r.kind)) t.refs.unshift(live);
        t.waiting=false;
        if(r.kind==='goal' && !t.groupGoals) {
          t.savedGoal=r.id;t.ctx={goalId:r.id,widget:'goal'};
        } else if(r.kind==='exp') {
          t.form=null;t.ctx={selected:{kind:r.kind,id:r.id}};
        }
        if(s.turns.at(-1)===t)s.ctx=t.ctx;
        save(s);
      }
    };
  }
})();
