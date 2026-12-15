// node tools/test.mjs --script=tools/flows/work-starters.js
JP.setView('agent');
await T.as('seeker','/s/home');
const steps=[], last=()=>JP.WorkLog.current()?.turns.at(-1);
const check=(value,msg)=>{ if(!value||T.err())throw Error(msg+' '+(T.err()||'')); steps.push(msg); };
const idle=async()=>{for(let i=0;i<160&&last()?.busy;i++)await T.sleep(80);await T.sleep(110);};
const next=async()=>{await T.click('新对话',T.q('.wb-sidebar'));};
const items=[
  ['求职准备',['材料分组','职位清单','简历检查结果','面试准备']],
  ['投递跟进',['日程安排','邮件核对','投递记录','Offer 对比']],
  ['资料与成长',['经历草稿','公开设置','成长趋势','发展规划']]
];
try{
  for (const [group,titles] of items){
    for (const [i,title] of titles.entries()){
      if(last())await next();
      await T.click(group,T.q('.wb-groups'));
      const buttons=T.qa('.wb-ask'), prompt=buttons[i].querySelector('.wb-task-text span').textContent;
      if(!i)await T.shot('tasks-'+items.findIndex(x=>x[0]===group));
      buttons[i].click();await T.sleep(210);await idle();
      const t=last();
      check(t?.prompt===prompt&&t.title===title&&t.stepLogs.length>0&&t.status==='completed'&&T.qa('.wm-stage').length===12&&!!T.q('.wm-stage.here')&&!/undefined|NaN/.test(t.reply),title+' · '+prompt);
      if(title==='材料分组')check(t.refs[0].kind==='batch'&&T.has('编辑分组'),'点击材料任务可继续编辑分组');
      if(title==='职位清单'||title==='简历检查结果'||title==='成长趋势'){
        if(title==='职位清单')check(t.ids.length===10,'上海校招筛选');
        if(title==='简历检查结果')check(t.reply.includes('3 项有材料证明')&&t.params.appId==='a9','核对澄明支付岗位材料');
        await T.shot('task-'+t.stepLogs.at(-1).k);
        const b=T.q('.wb-next-task');
        if(!b)throw Error('缺少追问 '+title+' '+JSON.stringify(t.goalDraft));
        b.click();await T.sleep(190);await idle();
        const u=last();
        check(u.parent===t.id&&u.status==='completed'&&(title==='职位清单'?u.ids?.length===13:title==='简历检查结果'?u.title==='经历核对'&&u.refs.length===4:u.title==='发展规划'),'追问沿用上下文 · '+title);
      }
    }
  }
  await next();
  T.q('.wb-edit-prompt').click();await T.sleep(120);
  T.q('.wb-send').click();await T.sleep(190);await idle();
  check(last().title==='材料分组'&&last().refs[0].id===JP.S.inbox[0].id,'通过输入框发送也能关联同一批材料');
  await next();
  await T.click('资料与成长',T.q('.wb-groups'));
  T.q('.wb-edit-prompt').click();await T.sleep(180);
  const box=T.q('.wb-composer textarea');
  check(!last()&&box.value.includes('图书馆导览')&&document.activeElement===box,'先编辑提问');
  await T.type('.wb-composer textarea','新增经历：校园地图，负责场地调研');
  T.q('.wb-send').click();await T.sleep(190);await idle();
  check(last().form?.draft.name==='校园地图'&&!JP.S.exps.some(e=>e.name==='校园地图'),'编辑后按新内容运行，草稿等待保存');
  return {ok:true,steps};
}catch(e){return {ok:false,error:e.message,steps,at:last()?.title,context:document.body.innerText.slice(-420)};}
