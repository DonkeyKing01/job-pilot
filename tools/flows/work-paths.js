// node tools/test.mjs --script=tools/flows/work-paths.js
// 逐条从聊天发起，避免把参考路径当作已执行的步骤。
JP.setView('agent');
await T.as('seeker','/s/home');
const {Goals:G, WorkLog:log}=JP, steps=[];
const check=(ok,name)=>{if (!ok || T.err()) throw Error(name+' '+(T.err()||'')); steps.push(name);};
const ask=async text=>{
  if(log.current()) await T.click('新对话');
  await T.type('.wb-composer textarea',text);
  T.q('.wb-send').click();
  await T.sleep(205);
  const t=log.current()?.turns.at(-1);
  for(let i=0;i<100 && t?.busy;i++) await T.sleep(95);
  await T.sleep(100);
  if(!t||t.status!=='completed')throw Error(text+' '+t?.status);
  return t;
};
try {
  for(const [text,keys] of [
    ['整理经历','assets,exps'],['准备下一场面试','exps,resume,mock'],
    ['查看专业能力画像','exps,mock,grow'],['成长趋势','exps,mock,grow,trend'],
    ['目标岗位发展规划','exps,mock,grow,match'],['面试复盘','apply,grow'],
    ['对比 Offer','apply,offer'],['查看本周日程','schedule'],['查看公开设置','privacy'],
    ['查看投递进度','apply,schedule'],['新增经历：图书馆导览，负责原型设计','exps'],
    ['你好','']
  ]) {
    const t=await ask(text);
    check(t.stepLogs.map(s=>s.k).join(',')===keys && !t.reply.includes('undefined'),text+' · '+t.title);
  }
  const gs=['找上海的后端开发校招岗位','找上海和杭州的后端开发校招岗位'].map(g=>G.save(G.draft(g)));
  check(gs.every(Boolean)&&G.active().length===2,'两套含重复职位的求职目标');
  const t=await ask('筛选岗位'), set=new Set(gs.flatMap(g=>G.results(g)));
  check(t.groupGoals?.length===2&&set.size===t.ids.length&&t.ids.every(j=>set.has(j))&&T.q('.wg-total').innerText.includes(String(set.size)), '按目标合并去重，得到 '+set.size+' 个职位');
  await T.shot('goals');
  await T.click('查看职位',T.q('.wg-result'));
  const flow=G.funnel(gs);
  const values=T.qa('.jg-step b').map(x=>+x.textContent);
  check(values.join(',')===[flow.raw,flow.hard,flow.soft,t.ids.length].join(','),'职位页逐层核对 · '+values.join(' → '));
  return {ok:true,steps};
} catch(e) {return {ok:false,steps,error:e.message,route:location.hash,context:document.body.innerText.slice(0,400)};}
