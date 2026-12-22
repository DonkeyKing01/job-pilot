/* Pilo 工作台。沿用 WorkMap 的全流程、步骤条、全屏依赖图和现有业务组件。 */
(function(){
  'use strict';
  const JP=window.JP, {UI,html,cls,useState,useEffect,useRef,useLayoutEffect}=JP;
  const {Ic,Btn,Modal}=UI, H=JP.Hire;
  /* icons: git-branch paper-plane-tilt arrow-up-right funnel list-checks microphone plant users-three */
  const Mark=UI.HireMark=()=>html`<span class="hire-mark" aria-hidden="true"><${Ic} n="paper-plane-tilt"/></span>`;
  UI.HireManual=({title,url})=>html`<${Modal} title=${title} foot=${html`
      <${Btn} k="p" on=${()=>{JP.close();JP.setView('classic',url);}}>前往处理<//>
      <${Btn} on=${JP.close}>取消<//>`}>
    <p>你已在自定义规则中将这项操作设为本人处理。</p>
  <//>`;
  UI.HireGrant=({item,prompt})=>html`<${Modal} title="允许 Pilo 执行这项任务？" foot=${html`
    <${Btn} k="p" on=${()=>{JP.close();H.start(prompt,item);}}>仅本次允许<//>
    <${Btn} on=${JP.close}>取消<//>`}>
    <b>${item[1]}</b>
    <p class="mt12">${JP.me.side==='s'?'Pilo 会按需读取职位、经历、简历和面试记录。每次投递仍需你确认。':'Pilo 会按角色权限查阅职位、候选人和面试记录。转交及对外通知仍需你确认。'}</p>
  <//>`;
  UI.HireExamples=({send,edit})=>html`<section class="hire-examples" aria-label="示例输入">
    ${H.examples().map(([,title,prompt,ic])=>html`<div class="hire-example" key=${title}>
      <button onClick=${()=>send(prompt)} title=${prompt}><${Ic} n=${ic} c="m"/><span>${title}</span></button>
      <button title="填入输入框" aria-label=${'填入示例 '+title} onClick=${()=>edit(prompt)}><${Ic} n="arrow-up-right" c="s"/></button>
    </div>`)}
  </section>`;
  const tone=r=>r.busy?'busy':r.status.startsWith('待')?'pending':r.status==='等候汇总'?'hold':'done';
  const Status=({r})=>html`<span class=${'hire-status '+tone(r)}>${H.data().since&&r.busy?'已暂停':r.status}</span>`;
  const num=i=>'Session '+String(i+1).padStart(2,'0');
  function summary(t,rows){
    if(H.data().since&&rows.some(r=>r.busy))return '托管已暂停，执行进度已保存。';
    if(t.type==='car'){
      if(H.reviewDone(t))return (t.approved?'已保存机械设计和机器人研发两套定稿。':'3 份简历已更新，2 套材料齐备。')+'硬件结构岗还缺可公开的 CAD 图纸。';
      if(!rows[2].busy&&!t.choice)return rows[3].busy?'机器人研发岗需要你选一个重点。其他两个岗位继续准备。':'机器人研发岗等你选择简历重点。机械设计岗材料齐备，硬件结构岗待补图。';
      if(t.choice)return rows[2].busy?'按你的选择突出'+t.choice+'，正在更新机器人研发岗的简历。':'三份改稿都已收回，我来核对简历和附件。';
      return rows[0].busy?'我先查原简历和小车项目资料，再分别更新三个岗位。':'三个岗位正在分别准备。点开任意会话，都能看到正在改哪一段。';
    }
    if(t.type==='jobs')return rows[0].busy?'正在匹配后端校招岗位和已有经历。':rows.some(r=>r.busy)?'已选定 '+t.jobs.length+' 个岗位，正在逐岗对照项目经历和当前简历版本。':
      t.jobs.filter(JP.HireJobs.sent).length+' / '+t.jobs.length+' 个岗位已投递。'+(t.jobs.every(JP.HireJobs.sent)?'每份定稿均可查看。':'逐岗核对简历与附件后确认投递。');
    if(rows.some(r=>r.busy))return rows[2].upcoming?'我来核对支付后端的新申请，同时准备职位草稿和待发通知。':'三个会话已分别接手初筛、职位草稿和候选人通知。';
    if(rows[0].status==='待筛选')return '建议先看支付后端的候选人。选好人选后，可以直接转交给陈屹复筛。';
    if(rows[1].status==='待核对')return '初筛已完成。接下来请核对职位草稿里的任职要求。';
    return rows[2].status==='待发送'?'还有通知等你核对。确认收件人和内容后就可以发送。':'初筛、职位草稿和通知都处理完了。';
  }
  function mapTurn(t,rows,r){
    const stepLogs=[];
    const push=(s,l,parallel=false)=>stepLogs.push({...l,session:s.i,parallel});
    if(r)r.logs.forEach(l=>push(r,l));
    else{
      const parent=t.type==='car';
      const first=rows[0];
      // 步骤条按会话归并检索过程，全览仍保留每一个操作节点。
      if(parent)first.logs.filter(l=>!l.returnPhase).forEach((l,i)=>push(first,{
        ...l,inGroup:i>0,groupTitle:'检索原材料',groupBrief:first.busy?first.summary:'原简历与项目资料'
      }));
      let parallel=false;
      for(const s of rows.slice(parent?1:0)){
        if(!s.logs.length)continue;
        const l=s.logs.at(-1);
        push(s,{...l,title:s.name,brief:s.summary,waiting:tone(s)==='pending'},parallel);
        parallel=t.type!=='jobs'||s.i>0;
      }
      if(parent)first.logs.filter(l=>l.returnPhase).forEach((l,i)=>push(first,{...l,inGroup:i>0,groupTitle:'汇总复核'}));
    }
    const running=r?r.busy:rows.some(s=>s.busy)||(t.type==='car'&&t.choice&&!H.reviewDone(t));
    const waiting=r?tone(r)==='pending':t.type==='car'?!t.approved:rows.some(s=>tone(s)==='pending');
    return {id:t.id+'-'+(r?.i??'all'),prompt:r?.name||t.prompt,stepLogs,busy:!!running&&!H.data().since,
      title:r?'会话进度':'Pilo 汇总',reply:r?.summary||summary(t,rows),waiting};
  }
  const Robot=({t})=>{
    const [memo,remember]=useState(false);
    const choose=choice=>{
      H.patch(t,{choice,decided:H.time(t),approved:false});
      if(memo)H.saveMemory(choice);
    };
    return html`<div class="hire-decision">
      <b>建模和调试，面试时哪项你更有把握？</b>
      ${t.choice?html`<p>${t.choice==='调试'?'调试。我调低探头后，过弯就没再丢线。':'建模。底盘和传感器支架是我画的。'}</p>
        <div class="hire-copy">${H.carCopy[t.choice]}</div>
        <button class="lnk sm" onClick=${()=>H.patch(t,{choice:null,approved:false})}>重新选择</button>`:
        html`${t.memory&&html`<p>按你的偏好，建议突出${t.memory}。</p>`}
        <div class="row">${(t.memory==='建模'?['建模','调试']:['调试','建模']).map((x,i)=>html`
          <${Btn} k=${i?'f':'p'} s="s" on=${()=>choose(x)}>突出${x}<//>`)}
          <label><input type="checkbox" checked=${memo} onChange=${e=>remember(e.target.checked)}/> 记住这次偏好</label></div>`}
    </div>`;
  };
  const Review=({t})=>html`<div class="hire-review">
    <h4>投递材料预览</h4>
    ${[['机械设计实习','负责循迹小车底盘装配，校核轮组与传感器支架的安装位置。','装配图、实物照片'],
       ['机器人研发实习',H.carCopy[t.choice],t.choice==='建模'?'建模记录':'循迹调试记录'],
       ['硬件结构实习','根据探头安装位置设计可调支架，预留紧固件和走线空间。','图纸在保密期内，暂缓投递']].map(([job,copy,files])=>html`<div><b>${job}</b><p>${copy}</p><small>${files}</small></div>`)}
    ${t.approved?html`<p>已保存两套定稿。硬件结构岗保留草稿。</p>`:html`<${Btn} k="p" s="s" on=${()=>H.patch(t,{approved:true})}>已核对，保存两套定稿<//>`}
  </div>`;
  const Drafts=({t})=>html`<div class="hire-drafts">${t.drafts.length?'':'暂无待核对草稿'}
    ${t.drafts.map(id=>{
      const j=JP.S.ent.jobs.find(j=>j.id===id);
      if(!j)return null;
      const jd=JP.A.jobJD(j),checked=t.checked.includes(id);
      return html`<section><div class="row"><b class="grow">${jd.title}</b><span>${j.st!=='draft'?'已发布':checked?'已核对':'待核对'}</span></div>
        <p>${jd.meta.join(' · ')}</p><details><summary>工作内容和任职要求</summary>
        <ul>${[...jd.duties,...jd.reqs].map(x=>html`<li>${x}</li>`)}</ul></details>
        <div class="row"><${Btn} s="s" on=${()=>JP.setView('classic','/e/jobs/'+id+(j.st==='draft'?'/edit':''))}>查看职位<//>
        ${!checked&&j.st==='draft'&&html`<${Btn} k="p" s="s" on=${()=>H.patch(t,{checked:[...t.checked,id]})}>标记已核对<//>`}
        <small>${JP.L.jobTurn(j)?.t}</small></div></section>`;
    })}</div>`;
  function Detail({t,rows,r,step}){
    const [compare,setCompare]=useState(null);
    const [all,showAll]=useState(false);
    const [expanded,expand]=useState(false);
    const item=useRef();
    useLayoutEffect(()=>{if(step)expand(true);},[step]);
    useLayoutEffect(()=>{item.current?.scrollIntoView({block:'nearest'});},[step,expanded]);
    const compact=!r.busy;
    return html`<div class="hire-detail">
      <div class="hire-line"><span class="hire-kicker">${r.source}</span>
        ${compact&&html`<button class="hire-toggle" aria-expanded=${expanded} onClick=${()=>expand(!expanded)}>${expanded?'收起记录':'执行记录'} <${Ic} n=${expanded?'caret-down':'caret-right'} c="s"/></button>`}
        <span class="sp"></span><${Status} r=${r}/></div>
      ${(!compact||expanded)&&html`<ol class="hire-trace">${r.logs.map((l,i)=>html`<li key=${i} class=${cls(step===i+1&&'chosen',l.active&&'running')} ref=${step===i+1?item:null}>
        <${Ic} n=${l.active?'circle-notch':'check-circle'} c=${l.active?'m spin':'m'}/>
        <section><b>${l.title}</b><p>${l.text}</p></section></li>`)}
        ${!r.logs.length&&html`<p>${r.status==='待分派'?'Pilo 正在准备任务和相关资料。':'上游检索完成后，自动接收对应材料。'}</p>`}</ol>`}
      ${compact&&!expanded&&t.type==='car'&&r.i>0&&r.i!==2&&html`<div class="hire-copy">${r.logs.find(l=>l.k==='resume').text}<p>${r.logs.at(-1).text}</p></div>`}
      ${!r.busy&&t.type==='car'&&html`
        ${r.i===2&&html`<${Robot} t=${t}/>`}
        ${r.i===0&&(H.reviewDone(t)?html`<${Review} t=${t}/>`:html`<p>${r.summary}</p>
          ${rows.slice(1).map(x=>html`<button class="hire-child" onClick=${()=>H.open(t.id,x.i)}>${x.name}<span class="sp"></span><${Status} r=${x}/><${Ic} n="caret-right" c="s"/></button>`)}`)}
        ${r.i!==0&&html`<button class="lnk" onClick=${()=>H.open(t.id,0)}>查看汇总复核</button>`}`}
      ${!r.busy&&t.type==='jobs'&&html`<${UI.HireApplications} ids=${t.jobs} jobId=${t.jobs[r.i-1]}/>`}
      ${!r.busy&&t.type==='hr'&&(r.i===1?html`<${Drafts} t=${t}/>`:compare?html`
          <button class="lnk" onClick=${()=>setCompare(null)}>返回初筛名单</button>
          <${UI.HireCompare} ids=${compare}/>`:html`
        ${r.i===0&&html`<button class="lnk" onClick=${()=>showAll(!all)}>${all?'只看支付后端':'按职位显示全部申请'}</button>`}
        <${UI.HireRecruit} ids=${r.i===2?t.notice:all?t.groups:t.screen} kind=${r.i===2?'notice':'screen'} onCompare=${setCompare}/>`)}
    </div>`;
  }
  function Overview({t,rows}){
    const next=rows.find(r=>tone(r)==='pending'&&r.status!=='待补图');
    const done=t.type==='car'&&H.reviewDone(t);
    return html`<div class="hire-overview">
      <div class="hire-ask">${t.prompt}</div>
      <div class="hire-answer"><${Mark}/><div class="grow"><p>${summary(t,rows)}</p>
        <${UI.PiloDispatch} t=${t} rows=${rows}/>
      </div></div>
      <div class="hire-line"><h3>${t.title}</h3>
        ${done?html`<${Btn} s="s" k="p" on=${()=>H.open(t.id,0)}>${t.approved?'查看定稿':'核对材料'}<//>`:
        next&&html`<${Btn} s="s" k="p" on=${()=>H.open(t.id,next.i)}>${t.type==='car'?'选择简历重点':t.type==='jobs'?'核对投递':'继续处理'}<//>`}
      </div>
      <div class="hire-queue">${rows.map(r=>html`<button key=${r.i} onClick=${()=>H.open(t.id,r.i)}>
        <span class="hire-number">${num(r.i)}</span><b>${r.name}</b><span class="hire-summary">${r.summary}</span>
        <${Status} r=${r}/><${Ic} n="caret-right" c="s"/></button>`)}</div>
      ${t.type==='hr'&&JP.RecruitTasks.state(t.groups||t.screen).handed.map(c=>html`<p class="hire-handoff">${c.name} 已转交 · 复筛负责人 ${JP.L.who(JP.L.job(c.jobId).mgr)}</p>`)}
      ${t.type==='jobs'&&!rows.some(r=>r.busy)&&html`<button class="lnk" onClick=${()=>H.open(t.id,0)}>管理五份简历与投递记录</button>`}
    </div>`;
  }
  const shouldTick=t=>H.sessions(t).some(r=>r.busy);
  function useClock(){
    const [,set]=useState(0);
    useEffect(()=>{
      if(H.data().since||!H.data().tasks.some(shouldTick))return;
      const timer=setTimeout(()=>set(i=>i+1),330);
      return ()=>clearTimeout(timer);
    });
  }
  // 聊天中只提示状态变化，重新打开工作台时不补发历史提醒。
  H.useNotices=prefs=>{
    const prev=useRef(new Map());
    useClock();
    useEffect(()=>{
      const next=new Map();
      const report=(id,title,status)=>{
        const before=prev.current.get(id);
        next.set(id,status);
        if(!before||before===status||status==='busy'||H.data().since)return;
        if(status==='waiting'&&prefs.notifyAction!==false)JP.toast(title+' · 等你确认');
        if(status==='done'&&prefs.notifyDone!==false)JP.toast(title+' · 已完成');
      };
      for(const t of H.data().tasks){
        const rows=H.sessions(t);
        const state=t.type==='car'?(t.approved?'done':H.reviewDone(t)||(!rows[2].busy&&!t.choice)?'waiting':'busy'):
          rows.some(r=>r.busy)?'busy':rows.some(r=>tone(r)==='pending')?'waiting':'done';
        report(t.id,t.title,state);
      }
      for(const s of JP.WorkLog.list()){
        const t=s.turns.at(-1);
        if(s.hirePlan&&t)report(t.id,s.title,t.busy?'busy':t.status!=='completed'?'stopped':t.waiting?'waiting':'done');
      }
      prev.current=next;
    });
  };
  function recent(){
    const items=H.data().tasks.map(t=>({id:t.id,t,at:t.createdAt||t.start,prompt:t.prompt,title:t.title,desc:summary(t,H.sessions(t))}));
    for(const s of JP.WorkLog.list()){
      if(!s.hirePlan||s.archived||!s.turns.length)continue;
      const last=s.turns.at(-1);
      items.push({id:s.id,s,at:s.turns[0].at,title:s.title,prompt:s.turns[0].prompt,
        desc:(JP.WorkLog.partial(last)||last.reply||'我已把这项任务交给「'+s.title+'」会话。').replace(/下方列出前 \d+ 位。$/,'')});
    }
    return items.sort((a,b)=>b.at-a.at);
  }
  UI.HireSwitch=({select,page})=>{
    const choose=e=>{
      const t=H.active()||H.data().tasks[0];
      const actual=JP.WorkLog.list().filter(s=>!s.archived).slice(0,4);
      JP.menuList(e,[
        {ic:'paper-plane-tilt',t:'Pilo',on:!!page,do:select||(()=>H.open())},
        {ic:'chats-circle',t:'本页助手',on:!page,do:page||(()=>{})},
        t&&'-',...(t?H.sessions(t).map(r=>({ic:'git-branch',t:num(r.i)+' · '+r.name,sub:r.status,do:()=>H.open(t.id,r.i)})):[]),
        actual.length>0&&'-',...actual.map(s=>({ic:'chats-circle',t:s.title,do:()=>{
          JP.U.resumeDesk=location.hash.slice(1);
          JP.WorkLog.choose(s.id);
          JP.setView('agent','/'+JP.me.side+'/home');
        }}))
      ],'切换会话');
    };
    return html`<button type="button" class="hire-switcher" onClick=${choose} aria-label="切换会话"><b>${page?'Pilo':'本页助手'}</b><${Ic} n="caret-down" c="s"/></button>`;
  };
  UI.HireSide=({ctx,onHide,showPage,box})=>{
    const [value,type]=useState('');
    const send=()=>{if(value.trim())H.start(value);};
    useClock();
    const latest=recent()[0];
    return html`<section class="asst" aria-label="Pilo">
      <header class="asst-h"><${Mark}/><div class="grow"><${UI.HireSwitch} page=${showPage}/></div>
        <button type="button" class="page-continue" onClick=${H.back}><${Ic} n="flow-arrow" c="s"/>去工作台</button>
        <button type="button" class="ibtn" aria-label="收起助手" onClick=${onHide}><${Ic} n="sidebar-simple" c="m"/></button>
      </header>
      <div class="asst-b hire-side">
        <button class="hire-local" onClick=${showPage}><${Ic} n="map-pin" c="m"/><span>本页助手 · ${ctx.label||'当前页面'}</span><${Ic} n="caret-right" c="s"/></button>
        ${latest&&html`<button onClick=${()=>H.open(latest.id)}><b>${latest.prompt}</b><p>${latest.desc}</p></button>`}
        ${H.preferences().showExamples!==false&&html`<h4>示例输入</h4>${H.examples().slice(0,3).map(([,title,text])=>html`<button onClick=${()=>H.start(text)}>${text}</button>`)}`}
      </div>
      <footer class="asst-f"><div class="ask"><textarea ref=${box} rows="1" placeholder="交给 Pilo 处理" value=${value}
        onInput=${e=>type(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send();}}}/>
        <button type="button" class="send" aria-label="发送" disabled=${!value.trim()} onClick=${send}><${Ic} n="arrow-up" c="m"/></button>
      </div></footer>
    </section>`;
  };
  function Earlier({openSession}){
    const examples=JP.WorkLog.list();
    return JP.piloHistory(JP.me.id).map(([prompt,reply,slug],i)=>{
      const linked=slug&&examples.find(s=>s.id==='sample-'+JP.me.id+'-'+slug&&!s.archived);
      return html`<article key=${i} class="hire-message hire-earlier">
        <div class="hire-ask">${prompt}</div>
        <div class="hire-answer"><${Mark}/><div><p>${reply}</p>
          ${linked&&html`<button class="hire-toggle" onClick=${()=>openSession(linked.id)}>
            <${Ic} n="git-branch" c="s"/>${linked.title}<${Ic} n="caret-right" c="s"/>
          </button>`}
        </div></div>
      </article>`;
    });
  }
  UI.HireDesk=({prefs,Composer,box,upload,openSession})=>{
    const history=recent(), active=history.find(a=>a.id===H.view().id)||history[0];
    const t=active?.t, rows=t?H.sessions(t):[],r=rows[H.view().i];
    const turn=t?mapTurn(t,rows,r):active?.s?.turns.at(-1);
    const [selected,inspect]=useState({}), scroll=useRef(), anchor=useRef();
    const key=turn?.id||'hire';
    const step=selected.id===key?selected.i:null;
    const reveal=()=>{const el=scroll.current, row=anchor.current;
      if(el&&row)el.scrollTop+=row.getBoundingClientRect().top-el.getBoundingClientRect().top-10;};
    const following=useRef(true);
    useLayoutEffect(()=>{
      following.current=true;
      if(active&&!r)reveal();
    },[key]);
    // 回看旧消息时保留阅读位置，最新回复和执行中的长记录跟随末尾。
    useLayoutEffect(()=>{
      const el=scroll.current;
      if(!el||!following.current)return;
      if((r?.busy&&!step)||(active?.s&&active===history[0]))el.scrollTop=el.scrollHeight;
      else if(r&&!r.busy&&!step)el.scrollTop=0;
    },[key,turn?.stepLogs.length,turn?.busy,active?.s&&active.desc]);
    const pick=(turn,i)=>{
      if(active?.s)return openSession(active.id,turn,i);
      if(!i){
        if(r)return H.open(t.id);
        reveal();
        return;
      }
      if(i>turn.stepLogs.length){
        if(!r&&t.type==='car'&&H.reviewDone(t))return H.open(t.id,0);
        if(!r&&t.type==='jobs')return H.open(t.id,0);
        reveal();
        return;
      }
      if(!r)return H.open(t.id,turn.stepLogs[i-1].session);
      inspect({id:turn.id,i});
    };
    const compose=home=>html`<${Composer} hire home=${home} box=${box} send=${H.start} busy=${!!H.data().since} stop=${H.pause}
      session=${{id:'pilo-main'}} showExamples=${prefs.showExamples!==false} enterSend=${prefs.enterSend} upload=${upload}/>`;
    return html`<div class="wf-canvas wb-layout hire-desk">
      <${UI.WorkMap} turns=${turn?[turn]:[]} current=${turn} onPick=${pick} chosen=${step?key+'-'+step:''} showMap=${prefs.showMap}/>
      <section class="wf-pane hire-main">
        <header class="wb-chat-head">
          ${r?html`<button class="hire-return" onClick=${()=>H.open(t.id)}><${Ic} n="arrow-left" c="s"/>回到 Pilo</button><span class="hire-slash">/</span>
            <b>${r.name}</b>`:html`<${Mark}/><b>Pilo</b>`}
          <span class="sp"></span>
          ${r&&html`<button class="hire-session-picker" onClick=${e=>JP.menuList(e,rows.map(x=>({t:num(x.i)+' · '+x.name,on:x===r,do:()=>H.open(t.id,x.i)})),'切换会话')}>
            <${Ic} n="git-branch" c="s"/>${num(r.i)}<${Ic} n="caret-down" c="s"/></button>`}
          ${!r&&active&&active!==history[0]&&html`<button class="lnk sm" onClick=${()=>H.open()}>回到最新</button>`}
        </header>
        <div class="hire-scroll" key=${key} ref=${scroll} onScroll=${e=>{
          const el=e.currentTarget;
          following.current=el.scrollHeight-el.scrollTop-el.clientHeight<42;
        }}>
          ${H.data().since&&html`<div class="hire-paused">托管已暂停 <button class="lnk" onClick=${H.pause}>恢复运行</button></div>`}
          ${!r&&html`<${Earlier} openSession=${openSession}/>`}
          ${r?html`<${Detail} key=${key} t=${t} rows=${rows} r=${r} step=${step}/>`:
            history.slice().reverse().map(a=>html`<article class="hire-message" key=${a.id} ref=${a===active?anchor:null}>
              ${a===active&&a.t?html`<${Overview} t=${a.t} rows=${rows}/>`:html`
                <div class="hire-ask">${a.prompt}</div>
                <div class="hire-answer"><${Mark}/><div class="grow"><p>${a.desc}</p>
                  ${a.s&&a===active&&html`<${UI.PiloProgress} turn=${turn} paused=${!!H.data().since} open=${i=>openSession(a.id,turn,i)}/>`}
                  <button class="hire-toggle" type="button" onClick=${()=>a.s?openSession(a.id):H.open(a.id)}>
                    ${a.s?'打开会话':'查看任务进度'}<${Ic} n="caret-right" c="s"/>
                  </button>
                </div></div>`}
            </article>`)}
        </div>
        ${!r&&html`<div class="wb-dock">${compose(!active)}</div>`}
      </section>
    </div>`;
  };
})();
