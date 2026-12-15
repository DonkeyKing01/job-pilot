// node tools/test.mjs --script=tools/flows/work-page-actions.js
// 在独立浏览器里校验旧版存档与跨视图的一次性确认。
const steps=[],ok=(x,m)=>{if(!x||T.err())throw Error(m+' '+(T.err()||''));steps.push(m);};
try{
  const test=JSON.parse(JSON.stringify(JP.S));test.v=12;test.ent.company={roleTrial:{}};test.exps[0].name='迁移后仍保留';
  localStorage.setItem('jobpilot.state',JSON.stringify(test));JP.boot();
  ok(JP.S.exps[0].name==='迁移后仍保留'&&JP.S.v===9&&!JP.S.ent.company&&Object.keys(JP.ROLES).length===3,'兼容短期预览存档，保持求职者资料');
  JP.setView('classic');await T.as('seeker','/s/apps/a9/resume');await T.sleep(220);
  await T.click('查看画布',T.q('.asst'));await T.sleep(310);
  const log=JP.WorkLog;
  ok(log.current().turns.length===1&&T.btn('查找材料',T.q('.wb-page-out')),'历史会话带入工作台');
  await T.click('查找材料',T.q('.wb-page-out'));
  await T.sleep(260);for(let i=0;i<130&&log.current().turns.at(-1)?.busy;i++)await T.sleep(100);
  const reply=log.current().turns.at(-1);
  ok(reply.title&&reply.pageResult?.acts?.[0]?.run==='repoEvidence','在工作台继续本页操作');
  await T.click('关联材料',T.q('.wb-dialog'));await T.sleep(260);
  ok(!T.btn('关联材料',T.q('.wb-dialog'))&&T.has('已关联材料'),'一次性确认保留');
  await T.click('传统视图',T.q('.seeker-bar'));await T.sleep(250);
  ok(T.has('已关联材料')&&T.btn('采纳修改',T.q('.asst-b')),'后续操作卡同步回投递页');
  await T.click('采纳修改',T.q('.asst-b'));await T.sleep(240);
  await T.click('查看画布',T.q('.asst'));await T.sleep(290);
  ok(!T.btn('采纳修改',T.q('.wb-dialog'))&&reply.notes.at(-1).picked==='采纳修改','在本页采纳后工作台不重复执行');
  const current=log.current();
  ok(JSON.parse(localStorage.getItem('jobpilot.trace.v1.seeker.'+current.id)).turns.at(-1).notes.at(-1).picked==='采纳修改','选择已写回原对话');
  return {ok:true,steps};
}catch(e){return {ok:false,error:e.message,steps,context:document.body.innerText.slice(-450)}}
