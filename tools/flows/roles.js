const checks = [];
const must = (ok, text) => { if (!ok) throw new Error(text); };
const step = async (name, run) => { await run(); must(!T.err(), T.err()); checks.push(name); };
await step('三角色导航和页面隔离', async () => {
  await T.as('mgr', '/e/home'); must(T.has('招聘需求') && !T.has('整体面试安排'), '负责人入口错误');
  await T.go('/e/flow'); must(T.has('这个功能由其他角色负责'), '负责人可进入管理者配置');
  await T.as('admin', '/e/home'); must(T.has('流程设计') && T.has('需求审核'), '管理者入口错误');
  await T.as('hr', '/e/home'); must(T.has('AI 排期') && T.has('我的待办'), 'HR 入口错误');
  must(T.q('.role-agent') && T.q('.role-canvas-port'), '左右结构缺失');
});
await step('负责人需求对话、卡片总结、管理者审核、HR 发布交接', async () => {
  await T.as('mgr', '/e/needs?job=j2');
  await T.type('.role-special-compose textarea', '需要3人，完成接口开发并补充异常测试'); await T.click('发送并整理草稿');
  must(T.q('.role-output-card').textContent.includes('招聘需求总结'), '未输出卡片');
  await T.click('提交管理者审核'); must(JP.S.ent.company.roleTrial.needs.j2.status === 'submitted', '需求未提交');
  await T.as('admin', '/e/approval?job=j2'); await T.click('通过并交给HR');
  must(JP.S.ent.company.roleTrial.needs.j2.status === 'approved', '需求未批准');
  await T.as('hr', '/e/positions?job=j2'); await T.click('整理并发布JD'); await T.click('确认发布', T.q('.modal'));
  must(JP.L.job('j2').st === 'open', 'HR 发布未生效');
});
await step('管理者通过对话生成并应用共享流程', async () => {
  await T.as('admin', '/e/flow'); await T.type('.role-special-compose textarea', '负责人提出需求，管理者审核，HR发布JD，安排两轮面试');
  await T.click('生成流程草稿'); must(T.has('业务终面'), '未生成两轮流程');
  await T.click('确认并应用流程'); must(JP.S.ent.company.roleTrial.workflow.some(n => n.id === 'second'), '流程未保存');
  await T.as('hr', '/e/home'); must(T.has('业务终面'), 'HR 未看到共享流程');
  must(T.q('[data-node="screen"] .role-dot'), '本人待办红点缺失');
  must(!T.q('[data-node="approve"] .role-dot'), '他人环节错误显示本人待办');
});
let cid;
await step('岗位候选人、排期、日程、面试间与共享会话', async () => {
  await T.as('hr', '/e/schedule?job=j1'); await T.click('生成候选时间');
  const options = T.qa('.role-time-option'); must(options.length, '无可用时间'); options[0].click(); await T.sleep(100);
  await T.click('确认排期并发送演示邀请');
  const session = JP.S.ent.company.roleTrial.sessions[0]; cid = session.cid;
  must(session && T.has('整体面试安排'), '未进入安排页');
  await T.go('/e/room/' + cid + '?job=j1'); await T.click('联系候选人');
  must(T.has('候选人消息') && T.has('邀请你于'), '没有共享排期会话');
  await T.type('.role-messenger textarea', '请提前准备项目材料'); await T.click('发送消息', T.q('.role-messenger'));
  must(JP.S.ent.company.roleTrial.threads[cid].some(m => m.text === '请提前准备项目材料'), '消息未保存');
  await T.go('/e/conversations?job=j1&cand=' + cid); must(T.has('请提前准备项目材料'), '会话未恢复');
});
await step('负责人记录面试、培养 Agent 与管理者查看', async () => {
  await T.as('mgr', '/e/room/' + cid + '?job=j1'); await T.type('.role-review-panel textarea', '接口异常处理清晰，后续补充压测依据'); await T.click('保存面试记录');
  must(JP.S.ent.company.roleTrial.rooms[cid].note.includes('异常处理'), '面试记录未保存');
  await T.go('/e/cultivate?job=j1'); await T.type('.role-special-compose textarea', '第一周梳理链路，第二周完成压测与复盘'); await T.click('发送并整理草稿'); await T.click('确认培养安排');
  must(JP.S.ent.company.roleTrial.plans.j1.status === 'confirmed', '培养安排未确认');
  await T.as('admin', '/e/cultivate?job=j1'); must(T.has('第二周完成压测与复盘'), '管理者未看到计划');
});
return { ok: true, checks };
