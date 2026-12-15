/* 执行记录和对话按会话独立落盘。切换视图不会销毁正在执行的任务。 */
(function () {
  'use strict';
  const JP = window.JP;
  const prefix = 'jobpilot.trace.v1.seeker.', activeKey='jobpilot.trace.active';
  const sessions = new Map(), runs = new Map(), watchers = new Set();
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
    current=sessionStorage.getItem(activeKey);
    if(!sessions.has(current) || sessions.get(current).archived)current=null;
    // 旧工作台保存过的对话也可以回看。
    const old=JSON.parse(sessionStorage.getItem('jobpilot.wf.v6.seeker')||'null');
    if (old?.list) for(const s of old.list) {
      if(!sessions.has(s.id))read(JSON.stringify(s),true);
    }
  } catch {}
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
    if (s && runs.has(id))end(s,s.turns.at(-1),'stopped','已停止执行，完成的步骤已保留。');
  }
  function start({text,hint,selected,parent,parentStep,planAgent,page}) {
    text=text.trim();
    if(!text || runs.has(current))return;
    const s=sessions.get(current)||{id:JP.uid('cs'),title:JP.cut(text,20),turns:[],ctx:null};
    if(s.archived)s.archived=false;
    const prior=parent && s.turns.find(t=>t.id===parent);
    const base=prior?prior.ctx:s.ctx;
    const upstream=prior && parentStep>0 && prior.stepLogs[parentStep-1];
    const context=selected?{selected,appId:selected.kind==='app'?selected.id:undefined}:upstream?{...base,selected:null,scope:upstream.refs||[]}:base;
    const t={id:JP.uid('t'),prompt:text,hint,at:Date.now(),busy:true,status:'running',stepLogs:[],parent:parent||null,
      parentStep,selected:selected && {kind:selected.kind,id:selected.id},inputRefs:JP.Work.note(selected?[selected]:upstream?.refs),refs:[]};
    s.turns.push(t);
    const run={tid:t.id,timer:null};
    runs.set(s.id,run);
    save(s);choose(s.id);
    const fail=()=>end(s,t,'failed','这一步未完成。请检查所选资料，或重新描述要处理的任务。');
    let plan;
    try {plan=JP.Work.plan(text,hint,context,planAgent,page);} catch (e) {console.error(e);fail();return t.id;}
    let i=0;
    const advance=()=>{
      if (runs.get(s.id)!==run) return;
      if (JP.me.id!=='seeker') {stop(s.id);return;}
      try {
        const p=plan.steps[i];
        if(p){
          const observation=p.run();
          const [name]=JP.Work.stepInfo(p.k);
          const prev=t.stepLogs.at(-1);
          if(prev)prev.active=false;
          t.stepLogs.push({k:p.k,title:p.title||name,text:observation.text,brief:observation.brief,refs:JP.Work.note(observation.refs),parallel:!!p.parallel,active:true,at:Date.now()});
          i++;save(s);
          run.timer=setTimeout(advance,520);
        } else {
          const out=plan.finish();
          Object.assign(t,out,{refs:JP.Work.note(out.refs)});
          s.ctx=out.ctx||null;
          end(s,t,'completed');
        }
      } catch(e) {console.error(e);fail();}
    };
    run.timer=setTimeout(advance,140);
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
  JP.WorkLog={
    list:()=>[...sessions.values()].sort((a,b)=>(b.updated||0)-(a.updated||0)), current:()=>sessions.get(current),
    rename:(id,text)=>{const title=String(text||'').trim();return !!title && manage(id,{title});},
    pin:(id,value=true)=>manage(id,{pinned:!!value}),
    archive:id=>!runs.has(id)&&manage(id,{archived:true}),
    restore:id=>manage(id,{archived:false}),
    choose,start,stop,sub:f=>{watchers.add(f);return ()=>watchers.delete(f);},
    link:(tid,r)=>{
      const s=sessions.get(current),t=s?.turns.find(t=>t.id===tid);
      if (!t || !r?.id) return;
      const live=JP.Work.note([r])[0];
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
})();
