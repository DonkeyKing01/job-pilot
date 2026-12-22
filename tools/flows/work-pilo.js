// node tools/test.mjs --script=tools/flows/work-pilo.js
// 使用演示任务的时钟跳过等待。暂停期间记录和用户确认必须保持不变。
const steps=[], H=JP.Hire;
const earlier='.hire-message.hire-earlier', liveTask='.hire-message:not(.hire-earlier)';
const check=(v,label)=>{if(!v||T.err())throw Error(label+' '+(T.err()||''));steps.push(label);};
const click=async sel=>{
  const el=T.q(sel);
  if(!el)throw Error('找不到 '+sel);
  el.click();
  await T.sleep(180);
};
const start=async type=>{
  const choice=H.examples().find(ex=>ex[0]===type);
  H.start(choice[2]);
  await T.sleep(180);
  return H.active();
};
async function advance(t,ms){
  H.patch(t,{start:Date.now()-ms});
  await T.sleep(160);
}
try{
  JP.setView('agent');
  for(const [id,slug] of [['mgr','compare'],['hr','screen'],['seeker','cm']]){
    await T.as(id,id==='seeker'?'/s/home':'/e/home');
    H.open();
    await T.sleep(180);
    const intro=T.qa(earlier);
    check(intro.length===4&&intro.every(el=>el.querySelector('.hire-ask')?.textContent.trim()&&el.querySelector('.hire-answer p')?.textContent.trim()),id+' 主对话保留四轮预置问答');
    check(!T.q(liveTask)&&T.qa('.hire-example').length===6,id+' 新任务开始前保留六个示例');
    await click(earlier+' .hire-toggle');
    check(JP.WorkLog.current()?.id==='sample-'+id+'-'+slug,id+' 从主对话打开对应的历史会话');
    check(T.q('.cf-turn .pilo-expand')?.textContent.includes('用时')&&!T.q('.cf-turn .pa-body'),id+' 历史执行过程默认折叠');
    await click('.cf-turn .pilo-expand');
    await click('.cf-turn .pa-tool');
    check(T.q('.cf-turn .pa-output')?.textContent.trim()&&T.q('.cf-turn .pa-plan'),id+' 展开执行思路和工具结果');
    await T.click('回到 Pilo',T.q('.wb-chat-head'));
    check(T.qa(earlier).length===4&&!T.q(liveTask),id+' 返回 Pilo 后预置对话保持完整');
    if(id==='hr'){
      const t=await start('hr');
      await advance(t,21000);
      check(H.sessions(t).map(x=>x.logs.length).join(',')==='8,7,7','初筛、职位草稿和通知分别保留过程');
    }
  }
  const task=await start('car');
  check(T.qa('.wbs-child').length===0,'分派前保留原会话列表');
  await advance(task,5000);
  check(T.qa('.wbs-child').length===1,'先检索共用材料');
  H.pause();
  const clock=H.time(task);
  await T.sleep(380);
  check(H.time(task)===clock,'暂停时进度不变');
  H.pause();
  await advance(task,12500);
  check(T.qa('.wbs-child').length===4&&H.sessions(task).slice(1).every(x=>x.busy),'三个岗位并行处理');
  await advance(task,23500);
  check(H.sessions(task)[2].status==='待你选择'&&!H.reviewDone(task),'等待用户选择简历重点');
  check(!T.q(liveTask+' .hire-queue'),'等待确认时自动收起子会话');
  await click(liveTask+' .pa-children');
  await T.click('机器人研发实习',T.q(liveTask+' .hire-queue'));
  check(T.q('.hire-detail .pilo-expand')?.textContent.includes('用时'),'子会话显示实际执行用时');
  await T.click('突出调试',T.q('.hire-decision'));
  await advance(task,34000);
  await click('.hire-return');
  await click(liveTask+' .pilo-expand');
  await T.click('确认简历重点',T.q(liveTask+' .pa-body'));
  check(T.q(liveTask+' .pilo-activity').textContent.includes('突出调试经历')&&H.reviewDone(task),'主对话保存用户选择和复核结果');
  await T.click('核对材料',T.q(liveTask+' .hire-overview'));
  check(T.q('.hire-review').textContent.includes('红外传感器'),'核对分岗简历预览');
  const jobs=await start('jobs');
  await advance(jobs,25000);
  check(H.sessions(jobs).map(x=>x.logs.length).join(',')==='5,6,6,6,6,6','主投及四个同类岗位各自保存履历核对步骤');
  check(T.qa(earlier).length===4&&T.qa(liveTask).length===2&&T.qa(liveTask+' .pilo-expand').length===2,'保留四轮预置问答，前后两项任务都可以回看执行过程');
  return {ok:true,steps};
}catch(e){return {ok:false,error:e.message,steps,context:document.body.innerText.slice(-280)};}
