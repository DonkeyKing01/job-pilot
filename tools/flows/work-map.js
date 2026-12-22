// node tools/test.mjs --script=tools/flows/work-map.js
const steps=[];
const check=(ok,t)=>{if(!ok||T.err())throw Error(t+' '+(T.err()||''));steps.push(t);};
const log=()=>JP.WorkLog.current();
const last=()=>log()?.turns.at(-1);
const tap=async sel=>{const x=T.q(sel);if(!x)throw Error(sel);x.click();await T.sleep(180);};
const send=async text=>{await T.type('.wb-composer textarea',text);await tap('.wb-send');};
const waitFor=async condition=>{
  for(let i=0;i<175;i++){
    if(condition())return;
    if(T.err())throw Error(T.err());
    await T.sleep(80);
  }
  throw Error('等待执行状态超时');
};
const idle=async()=>{await waitFor(()=>!last()?.busy);await T.sleep(100);};
const progressive=!matchMedia('(prefers-reduced-motion: reduce)').matches;
try {
  JP.setView('agent');
  await T.as('seeker','/s/home');
  await T.click('新对话');
  check(!log()&&T.qa('.wm-node:disabled').length===12,'初始只显示灰色示意，未生成执行记录');
  await T.shot('empty');
  const clean=()=>!/(流程参考|求职主流程|演示|示例|原型)/.test(document.body.innerText);
  check(!T.q('.wm-head select,.wm-tasks') && clean() && T.has('练习报告') && T.has('投递记录'),'新对话直接展示一张灰色画布');
  await T.click('数据源',T.q('.wb-composer'));
  check(T.q('.wb-conns') && clean(),'数据源直接显示可用选项');
  await tap('[aria-label="关闭数据源"]');
  await T.click('检查定制简历',T.q('.wb-hints'));
  check(last().busy&&!last().stepLogs.length&&T.has('正在理解目标'),'理解目标期间主流程保持灰色');
  await waitFor(()=>last().stepLogs.length>0);
  check(last().busy&&last().stepLogs[0].at-last().at>=700&&!T.q('.wm-result'),'稍作停顿后按顺序显示实际步骤');
  check(T.qa('.wm-stage').length===12 && T.q('.wm-stage.doing')&&T.q('.wm-stage:disabled'),'执行中保留全流程并高亮当前环节');
  await T.shot('doing');
  if(progressive){
    await waitFor(()=>T.q('.wb-writing'));
    const first=T.q('.wb-writing').textContent;
    check(last().busy&&first.length&&!T.q('.wm-result')&&!T.q('.wm-stage.doing')&&!T.q('.chg'),'回复期间步骤已结束，操作卡片等待完整回复');
    await waitFor(()=>T.q('.wb-writing')?.textContent.length>first.length);
    check(T.q('.wb-writing').textContent.startsWith(first),'回复按顺序逐步展开');
  }
  await idle();
  check(last().stepLogs.slice(1).every((n,i)=>n.at-last().stepLogs[i].at>=900),'执行步骤之间保留阅读时间');
  check(last().status==='completed'&&last().stepLogs.length===4&&T.qa('.wm-node').length===6,'检查简历产生四个步骤和结果');
  check(!T.q('.wm-tasks')&&clean(),'单个任务隐藏切换入口');
  check(T.qa('.wm-stage').length===12 && T.q('.wm-stage.here')?.dataset.stage==='resume' && T.qa('.wm-stage.in-round').length===3,'完成后定位定制简历，标记本轮读过的经历与职位');
  await T.shot('resume');
  await tap('[data-stage="exp"]');
  check(T.q('.wm-stage.here')?.dataset.stage==='exp','点已执行环节，定位到对应步骤');
  check(T.has('执行详情')&&T.q('.wb-detail [data-item="exp"]'),'点击节点查看对应经历');
  const snapshot=last().stepLogs[0].refs[0];
  const title=snapshot.title;
  await T.shot('detail');
  JP.A.expSet(snapshot.id,{name:'更新后的项目名称'});
  await T.sleep(160);
  check(T.has('有更新')&&snapshot.title===title&&T.q('.wb-line').innerText.includes('更新后的项目名称'),'历史信息固定，关联资料显示最新改动');
  await T.click('从这里继续');
  check(T.q('.wb-mention'),'引用历史步骤');
  await send('查看投递进度');
  await idle();
  check(log().turns.length===2&&last().parent===log().turns[0].id&&last().status==='completed','从历史步骤发起新的对话分支');
  check(T.q('.wm-stage.here')?.dataset.stage==='record'&&T.q('[data-stage="resume"].seen'),'新一轮定位投递，上轮简历仍可回看');
  check(!T.q('.wm-strip,.wb-turn-info')&&!/第\s*\d+\s*轮/.test(T.q('.wb-layout').innerText),'长对话收起执行步骤和编号');
  await tap('[aria-label="查看执行图"]');
  check(T.qa('.wm-stage').length===12,'全览保留主路径');
  check(T.q('.wm-overview')&&T.q('.wm-branch')&&T.qa('.wm-world .wm-input').length===2,'全览包含上游任务和分支连线');
  await T.shot('overview');
  await tap('[aria-label="返回对话"]');
  await tap('[aria-label="任务记录"]');
  check(T.qa('.menu button').length===2 && T.q('.menu').textContent.includes('查看投递进度'),'任务记录按内容列出操作');
  await tap('.wm-task-menu button:last-child');
  check(T.q('[data-stage="resume"].here')&&!T.q('.menu'),'选择任务定位简历');
  await T.click('回到最新');
  check(T.q('[data-stage="record"].here'),'返回最新任务');
  await tap('[aria-label="收起画布"]');
  check(!T.q('.wm-world')&&T.q('.wb-composer'),'画布可收起');
  await tap('[aria-label="展开画布"]');
  await T.click('新对话');
  check(!log()&&T.q('.wm-wait'),'新对话恢复空画布');
  await tap('.wb-sidebar [aria-label="搜索会话"]');
  await tap('.wb-sidebar .wbs-session');
  check(log().turns.length===2,'重新载入历史对话');
  await send('查看待办');
  await waitFor(()=>last().stepLogs.length>0);
  await T.click('停止执行');
  check(last().status==='stopped'&&!last().busy&&last().stepLogs.length===1,'停止后保留实际步骤');
  if(progressive){
    await send('查看本周日程');
    await waitFor(()=>JP.WorkLog.partial(last()));
    const interrupted=last(), prefix=JP.WorkLog.partial(interrupted);
    await T.click('停止执行');
    check(!interrupted.busy&&interrupted.status==='stopped'&&interrupted.reply.startsWith(prefix)&&!JP.WorkLog.partial(interrupted),'停止回复保留已经输出的文字');
  }
  const sid=log().id;
  await send('检查定制简历');
  await T.click('新对话');
  await send('查看本周日程');
  await waitFor(()=>!last().busy&&!JP.WorkLog.list().find(x=>x.id===sid).turns.at(-1).busy);
  check(log().id!==sid&&last().stepLogs[0].k==='schedule'&&JP.WorkLog.list().find(x=>x.id===sid).turns.at(-1).status==='completed','跨对话并行任务写回各自上下文');
  await T.click('标准视图');
  check(!T.q('.seeker-nav em')&&T.has('求职概览')&&!T.has('等你处理')&&!T.has('最紧的一件'),'首页无数字标签与问候式标题');
  return {ok:true,steps};
} catch(e) {return {ok:false,steps,error:e.message,route:location.hash,context:document.body.innerText.slice(0,360)};}
