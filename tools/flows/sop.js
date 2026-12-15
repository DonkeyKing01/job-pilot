const results = [];
const must = (v, m) => { if (!v) throw new Error(m); };
const step = async (name, fn) => { await fn(); results.push(name); };
const P = () => JP.S.ent.company.process;
let id, original;
await step('巡检按岗位读取实时待办，不修改招聘结论', async () => {
  await T.as('hr', '/e/process/j1'); const before = JSON.stringify(JP.S.ent.cands);
  await T.click('运行流程巡检');
  must(P().runs.j1 && P().runs.j1.tasks.length, '未生成跟进清单');
  must(before === JSON.stringify(JP.S.ent.cands), '巡检修改了候选人');
  await T.type('.company-dialog textarea', '现在有哪些工作需要跟进'); await T.click('发送给流程助手');
  must(T.has('最近一次巡检发现'), '没有依据数据回答');
});
await step('从岗位生成独立 SOP 草稿并标明历史复盘来源', async () => {
  await T.click('复盘并沉淀SOP'); T.q('.modal input[type=checkbox]').click(); await T.sleep(60);
  await T.click('生成SOP草稿'); id = P().sops[0].id;
  must(P().sops[0].status === 'draft', '初始状态错误');
  must(P().sops[0].findings.length === JP.S.ent.review.finds.length, '复盘未引用');
  must(T.has('与当前岗位为不同批次'), '混淆历史与当前批次');
});
await step('HR 编辑、提交；面试官不能查看未发布草稿', async () => {
  await T.type('.company-sop-layout input', '后端岗位能力验证 SOP');
  await T.click('提交负责人审核'); must(P().sops[0].status === 'review', '提交未保存');
  await T.as('itv', '/e/knowledge/' + id); must(T.has('没有该 SOP 的查看权限'), '未发布草稿泄露给面试官');
});
await step('负责人退回原因必填，再提交后审核发布', async () => {
  await T.as('mgr', '/e/knowledge/' + id); await T.click('退回修改');
  must(P().sops[0].status === 'review', '无原因也能退回');
  const areas = T.qa('.company-sop-layout textarea'); await T.type(areas[areas.length - 1], '请补充适用团队'); await T.click('退回修改');
  must(P().sops[0].status === 'draft', '退回失败');
  await T.click('提交负责人审核'); await T.click('审核并发布'); await T.click('确认发布', T.q('.modal'));
  must(P().sops[0].status === 'published', '发布失败'); await T.shot('sop-published'); original = JSON.stringify(P().sops[0].steps);
});
await step('发布版本可查看、复制为新岗位草稿，保留来源', async () => {
  await T.as('itv', '/e/knowledge/' + id); must(T.has('后端岗位能力验证 SOP'), '已发布内容不可见');
  await T.as('hr', '/e/knowledge/' + id); await T.click('应用为岗位流程草稿'); await T.click('确认复制', T.q('.modal'));
  must(JP.S.ent.company.drafts.j2.length, '未生成岗位草稿');
  must(P().applications[0].sopId === id && P().applications[0].sopVersion === 1, '丢失来源版本');
  await T.click('添加阶段'); must(JSON.stringify(P().sops.find(x => x.id === id).steps) === original, '复用修改了原 SOP');
});
await step('修订保留旧版本，归档后禁止新复用', async () => {
  await T.as('mgr', '/e/knowledge/' + id); await T.click('创建修订版');
  must(P().sops[0].version === 2 && P().sops[0].parentId === id && P().sops[0].status === 'draft', '修订版本错误');
  must(P().sops.find(x => x.id === id).status === 'published', '修改了旧版本');
  await T.go('/e/knowledge/' + id); await T.click('归档'); await T.click('确认归档', T.q('.modal'));
  must(P().sops.find(x => x.id === id).status === 'archived', '未归档');
  must(T.qa('button').find(x => x.textContent.includes('应用为岗位流程草稿')).disabled, '归档版仍可复用');
});
await T.go('/e/knowledge');
return { ok: true, checks: results };
