// node tools/test.mjs --script=tools/flows/recruit-tasks.js
// 核对两种身份的全部入口、跨轮追问、授权范围和只读边界。
const api = JP.RecruitTasks, checks = [];
const check = (x,msg) => { if(!x || T.err()) throw Error(msg + ' ' + (T.err() || '')); };
function run(text,ctx) {
  const before = JSON.stringify(JP.S);
  const p = api.plan(text,ctx);
  const logs = p.steps.map(s=>{
    check(JP.idleMap.nodes.some(n=>n.id===s.k) && s.title, '画布节点 ' + s.k);
    return s.run();
  });
  const result = p.finish();
  check(result.reply && result.title && !/undefined|NaN/.test(JSON.stringify([result,logs])),text);
  check(logs.every(s=>s.text && s.brief),'缺少步骤说明 ' + text);
  for (const v of [...logs,result]) for (const ref of v.refs) {
    const live = api.describe(ref);
    check(live?.id===ref.id && live.kind===ref.kind && JP.matchRoute(live.url),'引用失效 ' + ref.id);
  }
  for (const v of [result,...result.items]) check(v.url.startsWith('/e/') && JP.matchRoute(v.url),v.url);
  check(before===JSON.stringify(JP.S),'查询改变了业务数据 ' + text);
  return result;
}
try {
  for (const id of ['hr','mgr']) {
    await T.as(id,'/e/home');
    for (const [name,group] of api.groups()) {
      check(group.length===4,name);
      for (const [,title,text] of group) {
        const out = run(text);
        check(out.items.length && out.title!=='选择招聘任务',title);
        checks.push(id+' · '+title);
      }
    }
    const by = id==='hr' ? 'screen' : 'mgr';
    const list = run(id==='hr' ? '整理待初筛的简历' : '复核候选人');
    check(list.refs.length===JP.L.stageCount()[by] && list.refs.every(r=>JP.L.cand(r.id).stage===by),'名单范围');
    const first = run('第一位面试该问什么',list.ctx);
    const second = run('第二位呢',first.ctx);
    check(first.title==='面试方案' && second.title===first.title && first.ctx.candId===list.refs[0].id && second.ctx.candId===list.refs[1].id,'保留名单和追问意图');
    const funnel = run('支付校招的招聘进度');
    check(run('换成风控呢',funnel.ctx).url==='/e/data?job=j3','切换职位');
    const shortlist = run('查找 2027 届后端人才');
    check(run('只看已授权的',shortlist.ctx).refs.every(x=>JP.L.talentSee(JP.L.talent(x.id))===3),'授权范围');
    for (const t of JP.L.talents().filter(t=>JP.L.talentSee(t)===1)) {
      check(api.describe({kind:'talent',id:t.id}).title===JP.L.maskName(t),'人才姓名脱敏');
    }
    const target = JP.S.ent.cands.find(c=>c.out?.notice?.draft && !c.out.notice.sent);
    const draft = run('起草一份通知',{candId:target.id});
    check(draft.reply.includes(target.out.notice.draft) && draft.waiting===(id==='hr'),'通知保留 HR 确认');
    checks.push(id+' · 追问、可见范围与通知确认');
  }
  return {ok:true,checks};
} catch (e) { return {ok:false,error:e.message,checks}; }
