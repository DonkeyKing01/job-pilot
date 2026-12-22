/* Pilo 工作台。沿用 WorkMap 的全流程、步骤条、全屏依赖图和现有业务组件。 */
(function(){
  'use strict';
  const JP=window.JP, {UI,html,cls,useState,useEffect,useRef,useLayoutEffect}=JP;
  const {Ic,Btn,Modal,Sw}=UI, H=JP.Hire;
  /* icons: git-branch paper-plane-tilt arrow-up-right funnel list-checks microphone plant users-three */
  const Mark=UI.HireMark=()=>html`<span class="hire-mark" aria-hidden="true"><${Ic} n="paper-plane-tilt"/></span>`;
  const CloudIcon=()=>html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 19a5 5 0 0 1-1-9.9 7 7 0 0 1 13.7 1.5A4.2 4.2 0 0 1 18 19Z"/></svg>`;
  const hosting=()=>JP.modal(Host);
  UI.HireGrant=({item,prompt})=>html`<${Modal} title="允许本次跨工作区访问？" foot=${html`
    <${Btn} k="p" on=${()=>{JP.close();H.start(prompt,item);}}>仅本次允许<//>
    <${Btn} on=${JP.close}>取消<//>`}>
    <b>${item[1]}</b>
    <p class="mt12">${JP.me.side==='s'?'Pilo 会按需读取职位、经历、简历和面试记录。每次投递仍需你确认。':'Pilo 会按角色权限查阅职位、候选人和面试记录。转交及对外通知仍需你确认。'}</p>
  <//>`;
  UI.HireCloud=()=>html`<button type="button" class="hire-cloud" onClick=${hosting} aria-label="云端托管设置"><${CloudIcon}/>${H.data().since?'托管已暂停':'云端托管'}<${Ic} n="caret-down" c="s"/></button>`;
  const Host=()=>{
    const d=H.data(), items=recent();
    return html`<${Modal} title="云端托管" foot=${html`<${Btn} k="p" on=${JP.close}>完成<//>`}>
      <div class="hire-host">
        <h4>Managed Agent <small>本地演示</small></h4>
        <div><section><b>后台运行</b><p>离开工作台后继续推进委托。暂停后保留进度，恢复时从原处接着做。</p></section>
          <${Sw} on=${!d.since} set=${H.pause} label="后台运行"/></div>
        <div><section><b>任务沙箱</b><p>${JP.me.side==='s'?'按会话读取职位、经历和简历。改写保存为新草稿，投递前由你核对附件。':'按当前角色读取招聘资料。转交、发布和发送通知均由你确认。'}</p></section><${Ic} n="lock-key" c="m"/></div>
        <div><section><b>跨工作区访问前询问</b><p>开启后，每次新委托都需要单独授权。</p></section>
          <${Sw} on=${!!d.ask} set=${H.setAsk} label="跨工作区访问前询问"/></div>
        ${JP.me.side==='s'&&html`<div><section><b>长期记忆</b><p>${d.memory?'循迹小车项目优先展示'+d.memory+'经历':'你确认的项目表达偏好会保存在这里。'}</p></section>
          ${d.memory&&html`<button class="lnk" onClick=${()=>H.saveMemory(null)}>移除</button>`}</div>`}
        <div><section><b>运行记录</b><p>${items.length} 项委托 · 当前身份为${JP.me.role}</p></section>
          ${items.length>0&&html`<button class="lnk" onClick=${()=>{JP.close();items[0].click();}}>查看最近任务</button>`}</div>
      </div>
    <//>`;
  };
  UI.HireExamples=({send,edit})=>html`<section class="hire-examples" aria-label="示例输入">
    ${H.examples().map(([,title,prompt,ic])=>html`<div class="hire-example" key=${title}>
      <button onClick=${()=>send(prompt)} title=${prompt}><${Ic} n=${ic} c="m"/><span>${title}</span></button>
      <button title="填入输入框" aria-label=${'填入示例 '+title} onClick=${()=>edit(prompt)}><${Ic} n="arrow-up-right" c="s"/></button>
    </div>`)}
  </section>`;
  UI.HireList=({term,active,pick})=>{
    const items=H.matches(term);
    if(!items.length)return null;
    return html`<section class="wbs-group"><h3>Pilo 委托</h3>
      ${items.map(({t,r})=>html`<div class=${cls('wbs-row',active&&t===H.active()&&'is-on')} key=${t.id+'-'+r?.i}>
        <button type="button" class="wbs-session" title=${t.prompt} onClick=${()=>pick(t.id,r?.i)}>
          <span>${r?.name||t.title}</span></button></div>`)}
    </section>`;
  };
  const tone=r=>r.busy?'busy':r.status.startsWith('待')?'pending':r.status==='等候汇总'?'hold':'done';
  const Status=({r})=>html`<span class=${'hire-status '+tone(r)}>${H.data().since&&r.busy?'已暂停':r.status}</span>`;
  const num=i=>'Session '+String(i+1).padStart(2,'0');
  function summary(t,rows){
    if(H.data().since)return '托管已暂停，执行进度已保存。';
    if(t.type==='car'){
      if(H.reviewDone(t))return '3 份简历已更新，2 套材料齐备。硬件结构岗还缺可公开的 CAD 图纸。';
      if(!rows[2].busy&&!t.choice)return rows[3].busy?'机器人研发岗需要你选一个重点。其他两个岗位继续准备。':'机器人研发岗等你选择简历重点。机械设计岗材料齐备，硬件结构岗待补图。';
      return t.choice?'已选'+t.choice+'，正在复核三份材料。':'先查原简历和项目资料，再分别更新三个岗位。';
    }
    if(t.type==='jobs')return rows[0].busy?'正在匹配后端校招岗位和已有经历。':
      t.jobs.filter(JP.HireJobs.sent).length+' / '+t.jobs.length+' 个岗位已投递。'+(t.jobs.every(JP.HireJobs.sent)?'每份定稿均可查看。':'逐岗核对简历与附件后确认投递。');
    return rows.some(r=>r.busy)?'正在汇总支付后端的申请、职位草稿和待发通知。':rows.map(r=>r.summary).join(' · ');
  }
  function mapTurn(t,rows,r){
    const stepLogs=[];
    const push=(s,l,parallel=false)=>stepLogs.push({...l,session:s.i,parallel});
    if(r)r.logs.forEach(l=>push(r,l));
    else{
      const parent=t.type==='car';
      const first=rows[0];
      // 步骤条按会话归并检索过程，全览仍保留每一个操作节点。
      if(parent)first.logs.slice(0,3).forEach((l,i)=>push(first,{
        ...l,inGroup:i>0,groupTitle:'检索原材料',groupBrief:first.busy?first.summary:'原简历与项目资料'
      }));
      let parallel=false;
      for(const s of rows.slice(parent?1:0)){
        if(!s.logs.length)continue;
        const l=s.logs.at(-1);
        push(s,{...l,title:s.name,brief:s.summary,waiting:tone(s)==='pending'},parallel);
        parallel=t.type!=='jobs'||s.i>0;
      }
      if(parent&&H.reviewDone(t))push(first,{...first.logs.at(-1),groupTitle:'汇总复核'});
    }
    const running=r?r.busy:rows.some(s=>s.busy)||(t.type==='car'&&t.choice&&!H.reviewDone(t));
    const waiting=r?tone(r)==='pending':rows.some(s=>tone(s)==='pending');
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
        html`${t.memory&&html`<p>上次你选了${t.memory}。</p>`}
        <div class="row"><${Btn} k="p" s="s" on=${()=>choose('调试')}>突出调试<//>
          <${Btn} s="s" on=${()=>choose('建模')}>突出建模<//>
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
    const compact=!r.busy&&(t.type!=='car'||(r.i===0&&H.reviewDone(t)));
    return html`<div class="hire-detail">
      <div class="hire-line"><span class="hire-kicker">${r.source}</span>
        ${compact&&html`<button class="hire-toggle" aria-expanded=${expanded} onClick=${()=>expand(!expanded)}>${expanded?'收起记录':'执行记录 · '+r.logs.length+' 步'} <${Ic} n=${expanded?'caret-down':'caret-right'} c="s"/></button>`}
        <span class="sp"></span><${Status} r=${r}/></div>
      ${(!compact||expanded)&&html`<ol class="hire-trace">${r.logs.map((l,i)=>html`<li key=${i} class=${cls(step===i+1&&'chosen',l.active&&'running')} ref=${step===i+1?item:null}>
        <${Ic} n=${l.active?'circle-notch':'check-circle'} c=${l.active?'m spin':'m'}/>
        <section><b>${l.title}</b><p>${l.text}</p></section></li>`)}
        ${!r.logs.length&&html`<p>上游检索完成后，自动接收对应材料。</p>`}</ol>`}
      ${!r.busy&&t.type==='car'&&html`
        ${r.i===2&&html`<${Robot} t=${t}/>`}
        ${r.i===0&&(H.reviewDone(t)?html`<${Review} t=${t}/>`:html`<p>${r.summary}</p>`)}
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
      <div class="hire-answer"><${Mark}/><div><b>Pilo</b><p>${summary(t,rows)}</p></div></div>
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
  const shouldTick=t=>t&&(H.time(t)<7500||(t.choice&&!H.reviewDone(t)));
  function useClock(t){
    const [,set]=useState(0);
    useEffect(()=>{
      if(!shouldTick(t)||H.data().since)return;
      const timer=setTimeout(()=>set(i=>i+1),330);
      return ()=>clearTimeout(timer);
    });
  }
  function recent(){
    return H.data().tasks.map(t=>({t,at:t.start,title:t.title,desc:summary(t,H.sessions(t)),click:()=>H.open(t.id)}))
      .concat(JP.WorkLog.list().filter(s=>s.hirePlan&&!s.archived).map(s=>({
        at:s.updated,title:s.title,desc:s.turns.at(-1)?.reply||'正在执行',click:()=>JP.WorkLog.choose(s.id)
      }))).sort((a,b)=>b.at-a.at);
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
    useClock(H.active()||H.data().tasks[0]);
    return html`<section class="asst" aria-label="Pilo">
      <header class="asst-h"><${Mark}/><div class="grow"><${UI.HireSwitch} page=${showPage}/></div>
        <button type="button" class="page-continue" onClick=${H.back}><${Ic} n="flow-arrow" c="s"/>去工作台</button>
        <button type="button" class="ibtn" aria-label="收起助手" onClick=${onHide}><${Ic} n="sidebar-simple" c="m"/></button>
      </header>
      <div class="asst-b hire-side">
        <button class="hire-local" onClick=${showPage}><${Ic} n="map-pin" c="m"/><span>本页助手 · ${ctx.label||'当前页面'}</span><${Ic} n="caret-right" c="s"/></button>
        ${recent().length>0&&html`<h4>最近委托</h4>${recent().slice(0,4).map(a=>html`<button onClick=${a.click}><b>${a.title}</b><p>${a.desc}</p></button>`)}`}
        <h4>示例输入</h4>${H.examples().slice(0,3).map(([,title,text])=>html`<button onClick=${()=>H.start(text)}>${text}</button>`)}
      </div>
      <footer class="asst-f"><div class="ask"><textarea ref=${box} rows="1" placeholder="交给 Pilo 处理" value=${value}
        onInput=${e=>type(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send();}}}/>
        <button type="button" class="send" aria-label="发送" disabled=${!value.trim()} onClick=${send}><${Ic} n="arrow-up" c="m"/></button>
      </div></footer>
    </section>`;
  };
  UI.HireDesk=({prefs,Composer,box,upload})=>{
    const t=H.active(), rows=t?H.sessions(t):[],r=rows[H.view().i], turn=t&&mapTurn(t,rows,r);
    const [selected,inspect]=useState({}), scroll=useRef();
    useClock(t||H.data().tasks[0]);
    const pick=(turn,i)=>{
      if(!i){
        if(r)return H.open(t.id);
        scroll.current?.scrollTo({top:0,behavior:'smooth'});
        return;
      }
      if(i>turn.stepLogs.length){
        if(!r&&t.type==='car'&&H.reviewDone(t))return H.open(t.id,0);
        if(!r&&t.type==='jobs')return H.open(t.id,0);
        const el=scroll.current;
        if(el)el.scrollTo({top:el.scrollHeight,behavior:'smooth'});
        return;
      }
      if(!r)return H.open(t.id,turn.stepLogs[i-1].session);
      inspect({id:turn.id,i});
    };
    const history=!t&&recent().slice(0,4);
    const key=turn?.id||'hire';
    const step=selected.id===key?selected.i:null;
    return html`<div class="wf-canvas wb-layout hire-desk">
      <${UI.WorkMap} turns=${t?[turn]:[]} current=${turn} onPick=${pick} chosen=${step?key+'-'+step:''} showMap=${prefs.showMap}/>
      <section class="wf-pane hire-main">
        <header class="wb-chat-head">
          ${t?html`<button class="hire-return" onClick=${()=>H.open(r?t.id:undefined)}><${Ic} n="arrow-left" c="s"/>${r?'委托总览':'Pilo'}</button><span class="hire-slash">/</span>
            <b>${r?r.name:t.title}</b>`:html`<${Mark}/><b>Pilo</b>`}
          <span class="sp"></span>
          ${r&&html`<button class="hire-session-picker" onClick=${e=>JP.menuList(e,rows.map(x=>({t:num(x.i)+' · '+x.name,on:x===r,do:()=>H.open(t.id,x.i)})),'切换会话')}>
            <${Ic} n="git-branch" c="s"/>${num(r.i)}<${Ic} n="caret-down" c="s"/></button>`}
          <${UI.HireCloud}/>
        </header>
        <div class="hire-scroll" key=${key} ref=${scroll}>
          ${H.data().since&&html`<div class="hire-paused">托管已暂停 <button class="lnk" onClick=${H.pause}>恢复运行</button></div>`}
          ${!t?html`<div class="hire-landing">
            <h1>${JP.me.side==='s'?'今天想推进哪件事？':'今天先处理哪项招聘任务？'}</h1>
            <${Composer} hire home box=${box} send=${H.start} busy=${!!H.data().since} stop=${H.pause} enterSend=${prefs.enterSend} upload=${upload}/>
            ${history.length>0&&html`<div class="hire-history"><h3>最近委托</h3>${history.map(a=>html`<button onClick=${a.click}><b>${a.title}</b><span>${a.desc}</span><${Ic} n="caret-right" c="s"/></button>`)}</div>`}
          </div>`:r?html`<${Detail} key=${key} t=${t} rows=${rows} r=${r} step=${step}/>`:html`<${Overview} t=${t} rows=${rows}/>`}
        </div>
      </section>
    </div>`;
  };
})();
