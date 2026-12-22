/* 共用工作台。对话是操作入口，执行画布定位历史步骤，资料面板直接编辑业务对象。 */
(function () {
  'use strict';
  const JP=window.JP,{html,cls,useState,useEffect,useRef,useLayoutEffect,UI,L,A}=JP;
  const {Ic,Btn,TopBar}=UI;
  const clock=ms=>typeof ms==='number'?new Date(ms).toLocaleTimeString('zh-CN',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'}):(ms||'').slice(11,16);
  // 推荐任务从当前资料中取对象，标题用于定位，整句请求送进同一执行入口。
  const library=()=>JP.me.side==='e'?JP.RecruitLibrary:JP.Work;
  const taskGroups=()=>{
    const {apps,profile,inbox,vis}=JP.S;
    const batch=inbox.find(b=>b.st==='new'), next=JP.nextInterview();
    const drafts=apps.filter(a=>a.st==='prep'&&a.resume&&L.resume(a.resume)&&!L.resume(a.resume).locked);
    const app=drafts.find(a=>L.resume(a.resume).pending.length)||drafts[0];
    const org=a=>L.co(a.co)?.name||'';
    const city=profile.want.cities[0]||'', dir=profile.want.dir||'';
    const req=vis.reqs.find(q=>q.st==='open');
    return [
      ['求职准备',[
        batch?['folders','整理经历',`把「${batch.name}」里的 ${batch.files.length} 份材料按项目分组`,{kind:'batch',id:batch.id}]:
          ['folders','整理经历','检查我的项目和实习经历，找出待确认的描述'],
        ['funnel','筛选岗位',city&&dir?`帮我找${city}的${dir}${profile.want.type==='实习'?'实习':'校招'}岗位`:'按我的求职意向筛选岗位'],
        app?['file-text','检查定制简历',`对照${org(app)}的岗位要求，核对简历里的证明材料`,{kind:'resume',id:app.resume}]:
          ['file-text','查看投递进度','查看投递记录，找出还在准备的职位'],
        next?['microphone','准备下一场面试',`帮我准备${org(next)}的面试，列出可能的追问`,{kind:'app',id:next.id}]:
          ['microphone','面试复盘','整理面试复盘，查看各个职位的反馈']
      ]],
      ['投递跟进',[
        ['calendar-dots','检查面试日程','查看本周日程，检查两场面试之间的时间够不够'],
        ['envelope-simple','核对招聘邮件','核对招聘邮件，找出发件地址异常的通知'],
        ['paper-plane-tilt','查看投递进度','整理投递记录，看看哪些职位有后续安排'],
        ['scales','对比 Offer','对比手里的 Offer，列出年薪、待确认条款和答复期限']
      ]],
      ['资料与成长',[
        ['pencil-simple','新增项目经历','新增经历：图书馆导览，负责路线查询和楼层切换设计'],
        ['lock-key','查看公开设置',req?`查看${req.co}申请的材料范围和授权期限`:'查看我的公开设置和企业查看申请'],
        ['chart-bar','查看成长趋势','整理近半年的成长趋势，看看能力变化'],
        ['plant','制定发展规划','对照目标岗位，找出能力差距，制定发展规划']
      ]]
    ];
  };
  const Starters=({send,edit})=>{
    const [group,switchGroup]=useState(0),groups=JP.me.side==='e'?JP.RecruitTasks.groups():taskGroups();
    return html`<div class="wb-hints">
      <div class="wb-groups" role="group" aria-label="任务分类">
        ${groups.map(([name],i)=>html`<button type="button" aria-pressed=${i===group} onClick=${()=>switchGroup(i)}>${name}</button>`)}
      </div>
      <div class="wb-suggestions">
        ${groups[group][1].map(([ic,name,prompt,record])=>html`<div class="wb-suggest" key=${name}>
          <button type="button" class="wb-ask" onClick=${()=>send(prompt,undefined,record)}>
            <span class="wb-task-icon"><${Ic} n=${ic} c="m"/></span>
            <span class="wb-task-text"><b>${name}</b><span>${prompt}</span></span>
          </button>
          <button type="button" class="wb-edit-prompt" aria-label=${'编辑'+name+'的提问'} title="编辑提问" onClick=${()=>edit(prompt)}><${Ic} n="pencil-simple" c="s"/></button>
        </div>`)}
      </div>
    </div>`;
  };
  function Item({data,select,readOnly}) {
    const o=library().describe(data);
    if(!o) return html`<div class="wb-line wb-missing">${data.title||'原记录'} · 已移除</div>`;
    return html`<button type="button" class="wb-line" data-item=${o.kind} onClick=${()=>select({kind:o.kind,id:o.id})}>
      <i><${Ic} n=${o.ic} c="m" /></i><span class="grow"><b>${o.title}</b><small>${o.detail}</small></span>
      ${data.sig!=null&&o.sig!==data.sig&&html`<span class="wb-update">有更新</span>`}
      <${Ic} n=${readOnly||JP.me.side==='e'?'caret-right':'pencil-simple'} c="s" />
    </button>`;
  }
  function Library({category,select,ask}){
    const W=library(),[kind,setKind]=useState(category||'exp'),[term,filter]=useState('');
    const list=W.list(kind).map(x=>W.describe({kind,id:x.id})).filter(r=>r&&(!term||[r.title,r.detail].join(' ').toLowerCase().includes(term.trim().toLowerCase())));
    const create={goal:'新建目标',exp:'新建经历',app:'添加记录',resume:'新建版本'}[kind];
    return html`<div class="wb-library">
      <div class="wb-kinds">${W.sections.map(([k,t])=>html`<button type="button" class=${cls(kind===k&&'on')} data-kind=${k} onClick=${()=>{setKind(k);filter('');}}>${t}</button>`)}</div>
      <div class="row wb-library-tools"><input class="inp grow" type="search" aria-label="搜索资料" placeholder="搜索名称或内容" value=${term} onInput=${e=>filter(e.target.value)} />
        ${create&&html`<${Btn} s="s" k="p" ic="plus" on=${()=>select({kind,id:''})}>${create}<//>`}
      </div>
      <p class="sm mut">与标准视图同步 · ${list.length} 条记录</p>
      <div class="wb-lines">${list.map(o=>html`<${Item} key=${o.id} data=${o} select=${select} readOnly=${['mock','batch','job'].includes(kind)} />`)}</div>
      ${!list.length && html`<p class="wb-empty">${term?'没有匹配记录':'暂时没有记录'}</p>`}
      ${kind==='mock'&&html`<${Btn} s="s" on=${()=>ask('准备下一场面试')}>面试准备<//>`}
    </div>`;
  }
  const nodeOf=(t,i)=>i===0?{title:'任务目标',text:t.prompt,at:t.at,refs:t.inputRefs}:i<=t.stepLogs.length?t.stepLogs[i-1]:{title:t.title||'执行结果',text:t.reply,at:t.ended,refs:t.refs};
  function Detail({t,i,select,go,focus,follow,editForm,lib}) {
    const n=nodeOf(t,i);
    if(!n)return null;
    const refs=n.refs||[],result=i>t.stepLogs.length;
    const kind=refs[0]?.kind;
    return html`<div class="wb-detail">
      <div class="wb-meta">${clock(n.at)}　·　${i===0?'输入':result?'结果':'步骤 '+i+' / '+t.stepLogs.length}</div>
      <h3>${n.title||n.name}</h3>
      <p class="wb-observation">${n.text}</p>
      ${t.parent&&i===0&&html`<button class="lnk" onClick=${()=>focus(t.parent)}>查看引用的步骤</button>`}
      ${refs.length>0 && html`<details class="wb-snapshot"><summary>执行时的记录 · ${refs.length} 项</summary>
        ${refs.map(r=>html`<div><b>${r.title}</b><p>${r.detail}</p>${r.body&&html`<p class="wb-observation">${r.body}</p>`}</div>`)}</details>`}
      <div class="wb-details-actions">
        <${Btn} s="s" ic="chats-circle" on=${()=>focus(t.id)}>定位对话<//>
        <${Btn} s="s" k="p" on=${()=>follow(t,i)}>从这里继续<//>
      </div>
      ${result && t.form && html`<${Btn} on=${editForm}>编辑草稿<//>`}
      ${result && t.goalDraft&&!t.savedGoal && html`<${Btn} on=${()=>select({kind:'goal',id:t.goalDraft.id||'',draft:t.goalDraft})}>编辑目标<//>`}
      ${refs.length>0?html`<h4>当前资料</h4><div class="wb-lines">${refs.map(r=>html`<${Item} data=${r} key=${r.kind+r.id} select=${select} readOnly=${['mock','batch','job'].includes(r.kind)} />`)}</div>`:
        result&&t.category?html`<${Btn} on=${()=>lib(t.category)}>查看记录<//>`:
        result&&(t.url||t.drawerPath)&&html`<${Btn} on=${()=>go(t.url||t.drawerPath)}>打开详情<//>`}
    </div>`;
  }
  function Extra({data,select,open}) {
    const [txt,change]=useState(()=>L.app(data.id)?.ws?.intro||'');
    const o=library().describe(data);
    if(!o)return html`<p>原记录已移除</p>`;
    if(data.kind==='batch'){
      const b=JP.by(JP.S.inbox,data.id);
      const hit=JP.matchRoute(o.url);
      return html`<div class="wb-batch">${b.st==='done'&&html`<div class="wb-lines">${b.into.map(id=>html`<${Item} data=${{kind:'exp',id}} select=${select} />`)}</div>`}
        <${hit.m.r.C} ...${hit.m.p} q=${hit.q} /><//>`;
    }
    if(data.kind==='intro') return html`<div class="col"><h3>${o.title}</h3>
      <textarea class="ta" aria-label="自我介绍" rows="12" value=${txt} onInput=${e=>change(e.target.value)}></textarea>
      <${Btn} k="p" dis=${!txt.trim()} on=${()=>{JP.set(()=>{L.app(o.id).ws.intro=txt.trim();});JP.toast('已同步到面试准备');}}>保存修改<//></div>`;
    if(data.kind==='task') {
      const task=JP.S.tasks.find(x=>x.id===data.id);
      return html`<div class="col"><h3>${task.t}</h3><p>${task.why}</p><${Btn} k="p" on=${()=>A.taskDone(task.id,!task.done)}>${task.done?'重新打开':'标记完成'}<//></div>`;
    }
    return html`<div class="col"><h3>${o.title}</h3><p>${o.detail}</p><${Btn} k="p" on=${()=>open(o.url)}>${JP.IV.mock(data.id)?.done?'查看报告':'继续面试'}<//></div>`;
  }
  const Composer=({box,send,busy,stop,source,clear,upload,home,enterSend,session,origin,hire,showExamples})=>{
    const employer=JP.me.side==='e';
    const [text,setText]=useState(()=>JP.PageChat.draft(session,origin)),[conns,show]=useState(false);
    const write=v=>{JP.PageChat.write(session,origin,v);setText(v);};
    const run=()=>{if(!busy&&text.trim()){send(text);write('');show(false);}};
    const tools=[['mail','邮箱'],['cal','日历'],['repo','代码仓库']];
    const edit=prompt=>{
      write(text.trim()?text.trimEnd()+'\n'+prompt:prompt);
      show(false);box.current?.focus();
      requestAnimationFrame(()=>{const el=box.current;if(el)el.setSelectionRange(el.value.length,el.value.length);});
    };
    return html`<div class="wb-composer">
      ${source&&html`<button class="wb-mention" onClick=${clear}><${Ic} n="git-branch" c="s" />${source.title}<${Ic} n="x" c="s" /></button>`}
      <textarea rows=${home&&!hire?2:1} ref=${box} aria-label="主输入框" value=${text} placeholder=${source?'接着这个步骤继续提问':hire?'交给 Pilo 处理':home?(employer?'描述招聘任务，或引用职位和候选人资料':'描述你的求职目标，或上传一份材料'):'继续输入任务或补充条件'} onInput=${e=>write(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&(enterSend||e.ctrlKey||e.metaKey)){e.preventDefault();run();}}}></textarea>
      <footer>
        ${employer?html`<button type="button" onClick=${upload}><${Ic} n="folders" c="m" />引用资料</button>`:html`
        <button type="button" disabled=${busy} onClick=${upload}><${Ic} n="paperclip" c="m" />上传材料</button><i></i>
        <button type="button" onClick=${()=>show(!conns)}><${Ic} n="link" c="m" />数据源<${Ic} n="caret-down" c="s" /></button>`}
        ${hire&&!home&&showExamples&&html`<button type="button" onClick=${e=>JP.menuList(e,JP.Hire.examples().map(([,t,text,ic])=>({ic,t,do:()=>edit(text)})))}>
          <${Ic} n="sparkle" c="m"/>示例输入<${Ic} n="caret-down" c="s"/></button>`}
        <span class="sp"></span>
        ${busy?html`<button class="wb-stop" onClick=${stop}>${hire?'恢复运行':'停止执行'}</button>`:html`<button class="wb-send" title=${enterSend?'Enter 发送':'Ctrl + Enter 发送'} type="button" aria-label="发送" disabled=${!text.trim()} onClick=${run}><${Ic} n="arrow-up" c="m" /></button>`}
      </footer>
      ${conns&&html`<div class="wb-conns" onKeyDown=${e=>{if(e.key==='Escape')show(false);}}><div class="row"><b class="grow">数据源</b><button aria-label="关闭数据源" onClick=${()=>show(false)}><${Ic} n="x" c="s" /></button></div>
      ${tools.map(([k,t])=>html`<div class="row"><span class="grow">${t}</span><${UI.Sw} label=${t} on=${JP.S.conns[k].on} set=${v=>JP.set(s=>{s.conns[k].on=v;})}/></div>`)}</div>`}
    </div>${home&&(hire?showExamples&&html`<${UI.HireExamples} send=${send} edit=${edit}/>`:html`<${Starters} send=${send} edit=${edit} />`)}`;
  };
  JP.UI.Workbench=({planAgent,ActionCard,ctx,path,q})=>{
    const store=JP.WorkLog, side=JP.me.side, employer=side==='e', W=library();
    const prefKey='jobpilot.workbench.prefs.'+JP.me.id;
    const [settings,showSettings]=useState(false);
    const [prefs,setPrefs]=useState(()=>{
      return {enterSend:true,showMap:true,collapsed:innerWidth<1190,...JP.Hire.preferences()};
    });
    const changePrefs=delta=>setPrefs(prev=>{
      const next={...prev,...delta};
      try{localStorage.setItem(prefKey,JSON.stringify(next));}catch{}
      return next;
    });
    const toggle=()=>changePrefs({collapsed:!prefs.collapsed});
    const [,refresh]=useState(0),[stack,panels]=useState([]),[focusId,focus]=useState(''),[source,refer]=useState(null);
    const stream=useRef(),box=useRef(),runRef=useRef(),panelBox=useRef();
    useLayoutEffect(()=>store.sub(()=>refresh(n=>n+1)),[]);
    JP.Hire.useNotices(prefs);
    const s=store.current(), turns=s?.turns||[],current=turns.find(t=>t.id===focusId)||turns.at(-1),busy=!!turns.at(-1)?.busy;
    const origin=s?.origin||(!s&&JP.U.workPage);
    const pane=stack.at(-1);
    const go=url=>{delete JP.U.resumeDesk;JP.setView('classic',url);};
    const open=p=>panels([p]);
    const add=p=>panels(prev=>prev.concat(p));
    const back=()=>panels(prev=>prev.slice(0,-1));
    const lib=(category=employer?'job':'exp')=>open({view:'library',category,title:'资料'});
    const select=(r,tid)=>add({view:'edit',r,tid,title:W.sections.find(x=>x[0]===r.kind)?.[1]||'资料详情'});
    const route=p=>{
      if(employer)return go(p);
      const [, ,area,part,id]=p.split('?')[0].split('/');
      if(area==='resume'&&part==='import')return select({kind:'batch',id});
      if(area==='resume'&&part==='exp')return select({kind:'exp',id});
      if(area==='resume'&&part==='ver')return select({kind:'resume',id});
      if(area==='jobs'&&part)return select({kind:'job',id:part});
      if(area==='apps'&&part&&part!=='offers'&&(!id||id==='resume')){
        const a=L.app(part);
        if(a)return select(id==='resume'?{kind:'resume',id:a.resume}:{kind:'app',id:part});
      }
      go(p);
    };
    const choose=id=>{JP.U.manualSession=JP.me.id;delete JP.U.workPage;delete JP.U.resumeDesk;showSettings(false);panels([]);focus('');refer(null);store.choose(id);};
    const hireOpen=!s&&!origin&&!pane&&JP.U.manualSession!==JP.me.id;
    const openHire=(id,index)=>{choose(null);JP.Hire.open(id,index);};
    const openSession=(id,t,i)=>{choose(id);if(t)inspect(t,i);};
    const send=(text,hint,record,previous,step)=>{
      if(busy)return;
      const pagePlan=origin&&!hint&&!record&&!source?()=>JP.PageChat.plan(origin,text):undefined;
      if(s?.hirePlan&&JP.Hire.data().since){JP.toast('请先恢复云端托管');return;}
      const id=store.start({text,hint,origin:origin||undefined,pagePlan,selected:record||source?.record,parent:previous||source?.tid,parentStep:previous?step:source?.index,planAgent,page:origin||ctx});
      if(id)JP.PageChat.write(s,origin,'');
      focus(id);panels([]);refer(null);
    };
    runRef.current=send;
    useEffect(()=>{
      JP.focusAsk=()=>box.current?.focus();
      JP.harnessAsk=text=>runRef.current(text);
      return ()=>{JP.focusAsk=null;JP.harnessAsk=null;};
    },[]);
    useEffect(()=>{
      const shortcuts=e=>{
        if(settings||JP.U.modal||JP.U.drawer||JP.U.menu||e.defaultPrevented||e.isComposing)return;
        if(e.key==='Escape'){panels([]);return;}
        if(!(e.ctrlKey||e.metaKey)||e.altKey||e.repeat)return;
        if(e.key.toLowerCase()==='b'&&!e.shiftKey){e.preventDefault();toggle();}
        if(e.key.toLowerCase()==='o'&&e.shiftKey){e.preventDefault();choose(null);requestAnimationFrame(()=>box.current?.focus());}
      };
      window.addEventListener('keydown',shortcuts);return()=>window.removeEventListener('keydown',shortcuts);
    },[settings,prefs.collapsed]);
    useEffect(()=>{
      if(path==='/s/resume'&&['me','want'].includes(q.tab))lib('profile');
      else if(path==='/s/resume'&&['ver','open'].includes(q.tab))lib('resume');
      else if(path.startsWith('/s/resume/'))route(path);
      else if(path==='/s/resume')lib('exp');
      else if(path.startsWith('/s/iv'))lib('mock');
      else if(path==='/s/grow')lib('task');
    },[path,q.tab]);
    useLayoutEffect(()=>{if(panelBox.current)panelBox.current.scrollTop=0;},[pane]);
    const scroll=id=>{
      const el=stream.current;
      if(!el)return;
      const target=[...el.querySelectorAll('[data-turn]')].find(x=>x.dataset.turn===id);
      if(target)el.scrollTop+=target.getBoundingClientRect().top-el.getBoundingClientRect().top-15;
    };
    useLayoutEffect(()=>{scroll(current?.id);},[s?.id,current?.id,busy]);
    const jump=id=>{focus(id);panels([]);scroll(id);};
    const inspect=(t,i)=>{focus(t.id);scroll(t.id);open({view:'node',tid:t.id,index:i,title:'执行详情'});};
    const follow=(t,i)=>{
      const n=nodeOf(t,i);
      refer({tid:t.id,index:i,title:n.title||n.name,record:n.refs?.length===1?n.refs[0]:null});
      jump(t.id);box.current?.focus();
    };
    const upload=async()=>{
      const fs=await UI.pickFiles(true);
      if(!fs.length)return;
      const name=fs.length===1?fs[0].name.replace(/\.[^.]+$/,''):'新上传的材料';
      const id=A.upload(name,fs);
      const prompt='整理材料「'+name+'」';
      runRef.current(prompt,'assets',{kind:'batch',id});
      if(hireOpen)JP.Hire.linkChild(prompt,'整理材料 · '+name);
    };
    const panelTurn=pane?.tid&&turns.find(t=>t.id===pane.tid);
    const editor=pane?.view==='edit'?pane.r:null;
    const live = editor&&W.describe(editor);
    const selected=t=>r=>select(r,t.id);
    const accepted=(t,o)=>{store.link(t.id,{kind:'goal',id:o.id});};
    const saved=r=>{
      if(panelTurn && (panelTurn.form||editor?.kind==='goal'||!editor?.id||editor?.kind==='job')) store.link(panelTurn.id,r);
      panels(prev=>prev.slice(0,-1).concat({...prev.at(-1),r}));
    };
    const content=()=>{
      if(!pane)return;
      if(pane.view==='library')return html`<${Library} category=${pane.category} select=${r=>select(r)} ask=${send} />`;
      if(pane.view==='node'&&panelTurn)return html`<${Detail} t=${panelTurn} i=${pane.index} select=${selected(panelTurn)} focus=${jump} follow=${follow} editForm=${()=>select(panelTurn.form,panelTurn.id)} lib=${lib} go=${route} />`;
      if(!editor)return null;
      const Editor=employer?UI.RecruitRecord:editor.kind==='goal'?UI.WorkGoal:['intro','mock','task','batch'].includes(editor.kind)?Extra:UI.WorkEditor;
      return html`<${Editor} key=${editor.kind+editor.id} refData=${editor} data=${editor} onSelect=${saved} onOpen=${go} onClose=${back}
        onSave=${g=>{if(panelTurn)accepted(panelTurn,g);}} open=${go} select=${r=>select(r)}/>
        ${live&&html`<div class="wb-editor-footer"><button class="lnk" onClick=${()=>go(live.url)}>在标准视图打开</button>
          <span class="sp"></span><${Btn} s="s" ic="link" on=${()=>{refer({title:live.title,record:editor});panels([]);box.current?.focus();}}>引用到对话<//></div>`}`;
    };
    const result=t=>{
      if(t.busy) {
        const partial=store.partial(t);
        if(partial)return html`<p class="wb-reply wb-writing">${partial}</p>`;
        return null;
      }
      const r=t.refs?.[0];
      const resume=t.refs?.find(r=>r.kind==='resume');
      const hasNewResume=t.widget==='resume'&&resume&&L.app(t.params.appId)?.resume!==resume.id;
      const pageMsg=(data,main)=>html`<${UI.PageMessage} key=${main?t.id:data.id}
        m=${{...data,who:'ai',id:main?t.id:data.id,text:main?'':data.text,steps:[],turn:t,session:s}} ctx=${t.origin} />`;
      return html`<p class="wb-reply">${t.reply}</p>
        ${t.pageResult&&html`<div class="wb-page-out">
          ${(t.pageResult.acts?.length||t.pageResult.card||t.pageResult.picked)?pageMsg(t.pageResult,true):null}
          ${(t.notes||[]).map(o=>pageMsg(o,false))}
        </div>`}
        ${employer&&html`<${UI.RecruitResult} turn=${t} go=${go}
          refresh=${t===turns.at(-1)&&!busy?()=>send(t.prompt,'refresh',t.selected,t.id):null} />`}
        ${t.widget==='goal'?html`<${UI.GoalResult} turn=${t} onSave=${o=>accepted(t,o)} onSelect=${selected(t)}
          onPrepare=${id=>send('准备投递 · '+JP.Work.describe({kind:'job',id}).title,'createResume',{kind:'job',id},t.id)} />`:
          !hasNewResume&&t.widget&&html`<${ActionCard} turn=${t} onAsk=${(msg,hint)=>send(msg,hint,null,t.id)}
            onOpenDrawer=${route} onStartMock=${id=>send('开始模拟面试','interviewStart',{kind:'app',id},t.id)}
            onPulse=${()=>refresh(x=>x+1)} />`}
        ${t.widget!=='goal'&&html`<div class="wb-result-actions">
          ${t.form&&html`<${Btn} k="p" s="s" on=${()=>select(t.form,t.id)}>编辑草稿<//>`}
          ${t.url&&t.linkLabel?html`<button type="button" class="pa-file pa-file-head" aria-label=${'查看'+t.linkLabel} onClick=${()=>go(t.url)}>
            <span class="pa-folder"><${Ic} n=${employer?'users-three':'file-text'} c="m"/></span>
            <span class="pa-children"><b>${t.linkLabel}</b><span>标准视图</span></span>
            <span class="pa-open">打开</span>
          </button>`:t.url&&(!employer||!t.items?.some(item=>item.url===t.url))&&html`<${Btn} k="p" s="s" on=${()=>go(t.url)}>${'查看'+t.title}<//>`}
          ${t.status==='failed'||t.status==='stopped'?html`<${Btn} s="s" on=${()=>send(t.prompt,t.hint,t.selected,t.parent)}>重新执行<//>`:null}
          ${r&&!employer&&html`<${Btn} s="s" on=${()=>select(r,t.id)}>${({exp:'编辑经历',resume:'查看简历',app:'查看投递',intro:'编辑自我介绍',batch:'编辑分组',profile:'编辑意向',task:'查看任务',mock:'查看练习'})[r.kind]||'查看详情'}<//>`}
          ${t.category&&html`<${Btn} s="s" on=${()=>lib(t.category)}>查看全部<//>`}
          ${t===current&&t.stepLogs.length>0&&!t.linkLabel&&html`<button class="lnk sm" onClick=${()=>inspect(t,t.stepLogs.length+1)}>执行详情</button>`}
        </div>`}`;
    };
    const followUp=t=>{
      if(t!==turns.at(-1)||t.status!=='completed'||t!==current)return;
      const i=t.stepLogs.findIndex(n=>n.k==='exps'&&n.refs?.some(r=>r.kind==='exp'));
      let prompt;
      if(t.widget==='resume'&&i>=0)prompt='核对这些经历的材料';
      if(t.widget==='goal'&&t.goalDraft&&!t.savedGoal&&!t.issues?.length){
        const cities=t.goalDraft.tags.find(k=>k.key==='cities'&&k.enabled)?.value;
        if(cities?.includes('上海')&&!cities.includes('杭州'))prompt='杭州也可以';
        else if(t.ids?.length===0&&t.goalDraft.tags.some(k=>k.key==='type'&&k.value==='实习'))prompt='改成校招';
      }
      if(t.title==='成长趋势')prompt='查看目标岗位发展规划';
      if(!prompt)return;
      return html`<button type="button" class="wb-next-task" onClick=${()=>send(prompt,null,null,t.id,t.widget==='resume'?i+1:undefined)}><${Ic} n="git-branch" c="s"/>${prompt}<${Ic} n="arrow-right" c="s"/></button>`;
    };
    const composer=html`<${Composer} key=${s?.id||origin?.key||'new'} session=${s} origin=${origin} box=${box} send=${send} busy=${busy} enterSend=${prefs.enterSend} stop=${()=>store.stop(s.id)} source=${source} clear=${()=>refer(null)} upload=${employer?()=>lib():upload} home=${!s} />`;
    return html`<div class="wf-shell wb" data-chat-size=${prefs.fontSize||'normal'}>
      <${TopBar} side=${side} cur="" onBrand=${()=>openHire()} onSwitch=${()=>go(live?.url||origin?.url||location.hash.slice(1)||'/'+side+'/home')} onMsg=${()=>go('/'+side+'/msg')} onSet=${()=>go('/'+side+'/set')} />
      <div class=${cls('wb-workspace',prefs.collapsed&&'wb-slim')}>
      <${UI.WorkSidebar} current=${s} collapsed=${prefs.collapsed} onToggle=${toggle} choose=${choose} hireOpen=${hireOpen} openHire=${openHire}
        onLibrary=${()=>lib()} onSettings=${()=>showSettings(true)} onProfile=${()=>go(employer?'/e/set':'/s/resume?tab=me')} />
      ${hireOpen ? html`<${UI.HireDesk} Composer=${Composer} box=${box} openSession=${openSession} prefs=${prefs} upload=${employer?()=>lib():upload} />` : html`<div class="wf-canvas wb-layout">
        <${UI.WorkMap} key=${s?.id||'new'} turns=${turns} current=${current} showMap=${prefs.showMap} onFocus=${t=>jump(t.id)} onPick=${inspect} chosen=${pane?.view==='node'?pane.tid+'-'+pane.index:''} panel=${pane} />
        <div class="wf-body">
          <section class="wf-pane wf-main wb-chat" aria-label="AI 对话工作区">
            <header class="wb-chat-head"><${Ic} n="sparkle" c="m" /><b>${s?.title||'AI 工作台'}</b><span class="sp"></span>
              ${(s?.hirePlan||s?.id.startsWith('sample-'))&&html`<button class="page-continue" onClick=${()=>openHire(s.hirePlan?s.id:undefined)}><${Ic} n="arrow-left" c="s"/>回到 Pilo</button>`}
              ${origin?.url&&html`<button type="button" class="page-continue" title=${origin.label} onClick=${()=>go(origin.url)}>
                <${Ic} n="arrow-left" c="s"/><span>${JP.PageChat.backLabel(origin.url)}</span>
              </button>`}
            </header>
            ${!s ? html`<div class="wb-home"><div class="wb-welcome">
              <h1 class="dsp">${employer?'想先处理哪件招聘任务？':'你想先做什么？'}</h1>
              ${composer}
            </div></div>`:html`<div class="wf-chat-zone wb-dialog">
              <div class="wf-stream" ref=${stream}><div class="wf-stream-in">
                ${turns.map(t=>html`<div class="cf-turn" data-turn=${t.id} key=${t.id}>
                  <div class="cf-user-row">
                    ${t.parent&&html`<button type="button" class="wb-source" title="查看引用的对话" aria-label="查看引用的对话" onClick=${()=>jump(t.parent)}><${Ic} n="git-branch" c="s"/></button>`}
                    <div class="cf-user">${t.prompt}</div>
                  </div>
                  <div class="cf-ai-block">
                    ${(t.busy||t.stepLogs.length>0)&&html`<${UI.PiloProgress} turn=${t} paused=${!!s.hirePlan&&!!JP.Hire.data().since} open=${i=>inspect(t,i)}/>`}
                    ${result(t)}${followUp(t)}
                  </div>
                </div>`)}
              </div></div>
              <div class="wb-dock">${composer}</div>
            </div>`}
          </section>
          ${pane&&html`<aside class=${cls('wf-pane wb-panel',editor?.kind==='batch'&&'wide')} aria-label="工作台详情">
            <header class="wb-chat-head">${stack.length>1&&html`<button class="wm-tool" aria-label="返回" onClick=${back}><${Ic} n="arrow-left" c="m" /></button>`}
              <b>${pane.title}</b><span class="sp"></span><button class="wm-tool" aria-label="关闭详情" onClick=${()=>panels([])}><${Ic} n="x" c="m"/></button>
            </header>
            <div class="wb-panel-body" ref=${panelBox}>${content()}</div>
          </aside>`}
        </div>
      </div>
      `}
      ${settings&&html`<${UI.WorkSettings} prefs=${prefs} onChange=${changePrefs} go=${go} onPilo=${()=>openHire()} onClose=${()=>showSettings(false)} />`}
      </div>
    </div>`;
  };
})();
