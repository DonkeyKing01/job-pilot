/* 主对话按任务时钟展示调度与回传。过程可重看，展开和收起均不推进业务。 */
(function(){
  const JP=window.JP, {html,UI,useState,cls}=JP, {Ic}=UI, H=JP.Hire;
  const plans={
    car:['保留三份简历原稿，只补入循迹小车项目。','共用一次材料检索，按岗位分别改写，最后一起核对附件。',[
      '查原稿和小车项目资料，整理三份申请可以共用的材料。',
      '把装配图和实物照交给机械设计会话，同步更新作品集。',
      '把支架建模和调试记录交给研发会话，比较两种写法。',
      '把图纸和比赛要求交给结构会话，核对哪些文件可以提交。']],
    jobs:['以澄明支付为主投，优先选后端方向和任职条件相近的岗位。','先对照求职条件和已确认的经历，再给每个岗位分配独立的简历版本。',[
      '筛选同类岗位，查找已有申请和可以复用的项目。']],
    hr:['把待初筛简历、在编职位和待发通知分开。三项可以同时进行。','初筛只看支付后端。职位草稿按负责人核对，通知按收件人逐份准备。',[
      '按岗位标准对照候选人的项目原文，找出需要复筛的细节。',
      '对照到岗时间、岗位职责和审批进度，整理待核对项。',
      '分别核对面试邀请和结果通知，发出前交给你确认。']]
  };
  function events(t,rows){
    const [start,split]=plans[t.type];
    const log=[];
    const note=(at,label,text,i)=>log.push({at,label,text,i});
    note(0,'Pilo',start);
    note(1650,'Pilo',split);
    for(const r of rows){
      const {i,name,after,logs,summary,end}=r;
      if(r.upcoming)continue;
      const current=logs.at(-1);
      const result=r.busy?current?.text:summary;
      note(after,'分派 · '+name,assignment(t,r)+(result?'\n'+result:''),i);
      if(t.type==='car'&&i===0){
        if(t.choice){
          const review=logs.find(x=>x.returnPhase);
          if(review)note(review.at,'复核简历和附件',r.busy?current.text:logs.at(-1).text,0);
        }
      }
      if(t.type==='car'&&i===2&&t.choice){
        note(t.decided,'确认简历重点','你选择了突出'+t.choice+'经历。\n'+H.carCopy[t.choice],i);
      }
    }
    return log.filter(e=>e.at<=H.time(t)).sort((a,b)=>a.at-b.at);
  }
  const duration=ms=>{
    const sec=Math.max(0,Math.floor(ms/1000)), min=Math.floor(sec/60);
    if(!sec)return '不到 1 秒';
    return [min?min+' 分钟':'',sec%60?sec%60+' 秒':''].filter(Boolean).join(' ');
  };
  const assignment=(t,r)=>plans[t.type][2][r.i]||'对照'+r.name+'的职位要求挑选经历，核对简历版本和投递进度。';
  // 日志以各会话开始为原点，主任务只计一次并行时间，等人选择的空档单独扣除。
  function elapsed(t,rows,r){
    const end=Math.max(...(r?[r]:rows).map(x=>x.end));
    const ms=Math.min(H.time(t),end);
    const start=r?.after||0;
    const gap=t.choice&&(!r||r.i===0||r.i===2)
      ?Math.max(0,Math.min(ms,r?.resumed||t.decided)-(r?.initialEnd||Math.max(...rows.map(x=>x.initialEnd)))):0;
    return Math.max(0,ms-start-gap);
  }
  function Activity({ms,busy,paused,stage,plan,items,focus,open}){
    const [expanded,set]=useState(false),[selected,choose]=useState(-1),target=JP.useRef();
    JP.useLayoutEffect(()=>{if(focus){set(true);choose(focus-1);}},[focus]);
    JP.useLayoutEffect(()=>{
      if(expanded&&selected>=0)target.current?.scrollIntoView({block:'nearest'});
    },[expanded,selected,focus]);
    if(!items.length&&!plan&&!busy)return null;
    const live=busy&&!paused;
    return html`<section class="pilo-activity">
      <button class="pilo-expand" type="button" aria-expanded=${expanded} onClick=${()=>set(!expanded)}>
        ${live&&html`<${Ic} n="circle-notch" c="s spin"/>`}
        ${busy?html`<span>${paused?'已暂停':stage||'正在理解目标'}</span>`:null}
        <span>${busy?'· ':''}用时 ${duration(ms)}</span><${Ic} n=${expanded?'caret-down':'caret-right'} c="s"/>
      </button>
      ${expanded&&html`<div class="pa-body">
        ${plan&&html`<div class="pa-plan"><${Ic} n="sparkle" c="s"/><div><b>执行思路</b><p>${plan}</p></div></div>`}
        ${items.map((item,i)=>{
          const picked=selected===i;
          return html`<div key=${i} ref=${picked?target:null} class=${cls('pa-call',picked&&'is-open')}>
            <button class="pa-tool" type="button" aria-expanded=${picked} onClick=${()=>choose(picked?-1:i)}>
              <${Ic} n=${item.active&&live?'circle-notch':item.icon||JP.stepInfo(item.k)[1]} c=${item.active&&live?'s spin':'s'}/>
              <span>${item.title}</span>
              ${item.brief&&item.brief!==item.title&&item.brief!==item.text&&html`<small>${item.brief}</small>`}
              <${Ic} n=${picked?'caret-down':'caret-right'} c="s"/>
            </button>
            ${picked&&html`<div class="pa-output">
              ${item.text&&html`<p>${item.text}</p>`}
              ${open&&item.index!=null&&html`<button class="hire-toggle" onClick=${()=>open(item.index)}>${item.link||'查看详情'}<${Ic} n="arrow-up-right" c="s"/></button>`}
            </div>`}
          </div>`;
        })}
      </div>`}
    </section>`;
  }
  UI.PiloDispatch=({t,rows})=>{
    const entries=events(t,rows);
    const items=entries.slice(2).map(({label,text,i})=>({
      title:label,icon:label.startsWith('分派')?'git-branch':'file-text',brief:label.startsWith('分派')?rows[i].status:'',
      index:i,text,link:'打开子会话'
    }));
    const busy=rows.some(r=>r.busy);
    const running=rows.filter(r=>r.busy&&!r.upcoming);
    const stage=running.length>1?'正在并行处理子会话':running[0]?.logs.at(-1)?.title||'正在规划任务';
    return html`<${Activity} ms=${elapsed(t,rows)} busy=${busy} paused=${!!H.data().since} stage=${stage}
      plan=${entries.slice(0,2).map(x=>x.text).join('')} items=${items} open=${i=>H.open(t.id,i)}/>`;
  };
  UI.PiloChild=({t,rows,r,step})=>html`<${Activity} ms=${elapsed(t,rows,r)} busy=${r.busy}
    paused=${!!H.data().since} stage=${r.logs.at(-1)?.title||r.status} focus=${step}
    plan=${assignment(t,r)} items=${r.logs}/>`;
  UI.PiloProgress=({turn,open,paused})=>{
    const [,tick]=JP.useState(0);
    JP.useEffect(()=>{
      if(!turn.busy||paused)return;
      const timer=setInterval(()=>tick(x=>x+1),1000);
      return ()=>clearInterval(timer);
    },[turn.busy,paused]);
    const logs=turn.stepLogs;
    const end=turn.busy?(paused&&H.data().since||Date.now()):turn.ended||logs.at(-1)?.at;
    const ms=Math.max(0,(end-turn.at-(turn.pausedMs||0))||0);
    const items=logs.map((n,i)=>({...n,index:i+1}));
    const plan=turn.planSummary||(!turn.linkLabel&&logs.length>1?'先'+logs[0].title+'，再'+logs[1].title+'。':'');
    return html`<${Activity} key=${turn.id} ms=${ms} busy=${turn.busy} paused=${paused} stage=${JP.WorkLog.partial(turn)?'正在整理回复':logs.at(-1)?.title}
      items=${items} plan=${plan} open=${open}/>`;
  };
})();
