/* 主对话按任务时钟展示调度与回传。过程可重看，展开和收起均不推进业务。 */
(function(){
  const JP=window.JP, {html,UI,useState,cls}=JP, {Ic}=UI, H=JP.Hire;
  const plans={
    car:['先找出正在准备的三份申请，保留各自的简历原稿。','先共用一次检索，再把项目材料按岗位拆开。三份改稿会回到原会话复核。',[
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
    const [start,split,tasks]=plans[t.type];
    const log=[];
    const note=(at,label,text,i)=>log.push({at,label,text,i});
    note(0,'Pilo',start);
    note(1650,'Pilo',split);
    for(const r of rows){
      const {i,name,after,logs,summary,end}=r;
      if(r.upcoming)continue;
      const assign=tasks[i]||'按'+logs[0].text.split('\n')[0]+'的要求挑选经历，核对简历和投递进度。';
      note(after,'分派 · '+name,assign,i);
      const initial=logs.filter(l=>!l.returnPhase);
      if(initial[2])note(initial[2].at+500,name,initial[2].title+' · '+initial[2].brief,i);
      if(t.type==='car'&&i===0){
        note(rows[1].after-300,'检索与复核','已找到三份原稿和小车项目记录，三个岗位可以并行准备。',0);
        if(t.choice){
          const review=logs.find(x=>x.returnPhase);
          if(review)note(review.at+250,'Pilo','三份草稿已收齐，交回检索会话，逐岗比对改动和附件。',0);
          note(end,'回传 · 检索与复核',summary,0);
        }
        continue;
      }
      if(t.type==='car'&&i===2){
        if(initial[4])note(initial[4].at+900,name,'简历只剩一条经历的位置。等你选择建模或调试，另外两个岗位继续处理。',i);
        if(t.choice)note(t.decided,'你','突出'+t.choice+'经历。',i);
        else continue;
      }
      note(end,'回传 · '+name,summary,i);
    }
    return log.filter(e=>e.at<=H.time(t)).sort((a,b)=>a.at-b.at);
  }
  function Activity({entries,running,paused,open,label}){
    const [all,set]=useState(null);
    if(!entries.length)return null;
    const live=running&&!paused&&all!==false;
    const visible=all===true?entries:live?entries.slice(-2):[];
    return html`<section class="pilo-activity">
      <button class="pilo-expand" type="button" aria-expanded=${all===true} onClick=${()=>set(all===true?false:true)}>
        <${Ic} n=${running&&!paused?'circle-notch':'git-branch'} c=${running&&!paused?'s spin':'s'}/>
        ${all===true?'收起记录':paused&&running?'已暂停':label} <span>${entries.length} 条</span>
        <${Ic} n=${all===true?'caret-down':'caret-right'} c="s"/>
      </button>
      ${visible.length>0&&html`<ol>${visible.map(e=>html`<li key=${e.at} class=${cls(live&&e===entries.at(-1)&&'current')}>
        ${e.i!=null?html`<button type="button" onClick=${()=>open(e.i)}>${e.label}<${Ic} n="caret-right" c="s"/></button>`:html`<b>${e.label}</b>`}
        <span>${e.text}</span>
      </li>`)}</ol>`}
    </section>`;
  }
  UI.PiloDispatch=({t,rows})=>html`<${Activity} entries=${events(t,rows)} running=${rows.some(r=>r.busy)}
    paused=${!!H.data().since} label="调度记录" open=${i=>H.open(t.id,i)}/>`;
  UI.PiloProgress=({turn,open,paused})=>{
    const entries=turn.stepLogs.map((n,i)=>({i:i+1,at:n.at,label:n.title,text:n.text||n.brief}));
    return html`<${Activity} key=${turn.id} entries=${entries} running=${turn.busy} open=${open} label="执行记录" paused=${paused}/>`;
  };
})();
