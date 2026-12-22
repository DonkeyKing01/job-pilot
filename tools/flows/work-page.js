// node tools/test.mjs --script=tools/flows/work-page.js
// 用真实输入框和顶栏切换视图，兼容岗位中已有的历史消息。
const steps=[], session=()=>JP.WorkLog.current(), last=()=>session()?.turns.at(-1);
const check=(ok,label)=>{if(!ok||T.err())throw Error(label+' '+(T.err()||''));steps.push(label);};
const wait=async(test,label)=>{
  const deadline=Date.now()+12000;
  while(!test()){
    if(T.err()||Date.now()>=deadline)throw Error(label+' '+(T.err()||'超时'));
    await T.sleep(80);
  }
  await T.sleep(120);
};
const mode=async label=>{
  const button=T.q('.seeker-mode');
  if(!button?.textContent.includes(label))throw Error('找不到顶栏入口 '+label);
  button.click();
  await wait(()=>T.q(label==='AI 工作台'?'.wb-composer textarea':'.main'),'切换到'+label);
};
const assistant=async()=>{
  if(!T.q('.asst .ask textarea'))T.q('[aria-label="本页助手"]')?.click();
  await wait(()=>T.q('.asst .ask textarea'),'打开本页助手');
  if(T.q('.hire-local')){
    T.q('.hire-local').click();
    await wait(()=>T.q('.asst .ask textarea')&&!T.q('.hire-local'),'切换到本页助手');
  }
};
const ask=async(text,work=false)=>{
  await T.type(work?'.wb-composer textarea':'.asst .ask textarea',text);
  const button=T.q(work?'.wb-send':'.asst .send');
  if(!button||button.disabled)throw Error('无法发送 '+text);
  button.click();
  await T.sleep(100);
};
const messages=()=>T.qa('.asst .msg.me').map(m=>m.textContent.trim());
const done=async text=>{
  await wait(()=>last()?.prompt===text&&!last().busy,'等待结果 '+text);
  check(last().status==='completed'&&last().reply,'完成任务 '+text);
};
const resume='/s/apps/a9/resume', prep='/s/apps/a3/prep';
const initial='检查一下还差什么', order='按 JD 调整项目顺序', calendar='查看本周日程', progress='查看投递进度';
try{
  JP.setView('classic');
  await T.as('seeker',resume);await assistant();
  const history=messages();
  await ask(initial);
  check(messages().at(-1)===initial,'本页助手收到检查请求');
  await mode('AI 工作台');
  check(last()?.prompt===initial&&last().busy,'执行中切换保留当前任务');
  const original=session().id;
  await done(initial);
  await T.click('全览',T.q('.wm-head'));
  check(last().stepLogs.length===3&&T.qa('.wm-world .wm-node:not(.wm-input):not(.wm-result)').length===3,'执行图和日志记录三个检查步骤');
  await T.click('返回对话',T.q('.wm-head'));
  await T.shot('resume');
  await ask(order,true);await done(order);
  const turn=last();
  check(session().id===original&&/顺序|排序/.test(turn.reply)&&
    (turn.ctx?.appId==='a9'||turn.ctx?.key==='app:a9'||turn.ctx?.rid===JP.L.app('a9').resume||
      turn.refs?.some(r=>(r.kind==='app'&&r.id==='a9')||(r.kind==='resume'&&r.id===JP.L.app('a9').resume))),
    '追问沿用同一职位的简历');
  await mode('标准视图');await assistant();
  check(JP.route.path===resume,'切回原岗位的简历页');
  const returned=messages();
  check(returned.slice(-2).join('|')===[initial,order].join('|')&&history.every((m,i)=>returned[i]===m),
    '原有消息和两次请求都在本页助手中');
  check(T.qa('.asst .msg.ai').at(-1)?.textContent.includes(turn.reply),'本页助手显示工作台的结果');
  await T.shot('return');
  await T.go(prep);await assistant();
  check(!messages().some(m=>[initial,order].includes(m)),'其他岗位保留独立记录');
  await T.go('/s/home');await assistant();
  await ask(calendar);await mode('AI 工作台');await done(calendar);
  check(session().id!==original&&last().stepLogs.some(n=>n.k==='schedule'),'首页日程任务独立于岗位对话');
  await T.click('新对话',T.q('.wb-sidebar'));
  await ask(progress,true);await done(progress);
  await mode('标准视图');await assistant();
  check(JP.route.path==='/s/home'&&messages().at(-1)===progress,'首页助手显示新建工作台对话');
  await T.shot('home');
  const draft='请帮我核对下周的面试时间';
  await T.type('.asst .ask textarea',draft);
  await mode('AI 工作台');
  check(T.q('.wb-composer textarea').value===draft&&last()?.prompt===progress,'未发送草稿随视图切换保留');
  return {ok:true,steps};
}catch(e){return {ok:false,error:e.message,steps,path:location.hash,prompt:last()?.prompt,ctx:last()?.ctx?.key,reply:last()?.reply,context:document.body.innerText.slice(-320)};}
