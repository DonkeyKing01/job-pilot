/* 企业端新增页面的交互回归：个人配置隔离、流程版本、角色权限、培养复核。 */
const checks = [];
const must = (ok, text) => { if (!ok) throw new Error(text); };
const step = async (name, run) => { await run(); checks.push(name); };
await step('HR 首页：定制模块并保存', async () => {
  await T.as('hr', '/e/home');
  await T.click('添加与管理模块');
  const labels = T.qa('.modal label.chk');
  must(labels.length === 4, '模块选项数量不符');
  labels[3].querySelector('input').click(); await T.sleep(80);
  await T.click('上移', T.qa('.company-pref')[1]);
  await T.click('保存工作台');
  must(JP.S.ent.company.prefs.hr.hidden.includes('activity'), '隐藏配置未保存');
  must(JP.S.ent.company.prefs.hr.order[0] === 'jobs', '排序未保存');
  await T.go('/e/jobs'); await T.go('/e/home');
  must(!T.qa('.company-module').some(x => x.innerText.includes('协作动态')), '返回后隐藏失效');
});
await step('用人负责人：首页配置与 HR 隔离', async () => {
  await T.as('mgr', '/e/home');
  must(T.has('陈屹') && T.has('协作动态'), '负责人配置受到 HR 影响');
  must(!JP.S.ent.company.prefs.mgr, '负责人配置被写入');
});
await step('卡片拖动、宽度保存与返回页面恢复', async () => {
  await T.click('编辑布局');
  const source = T.q('[data-widget="activity"] .company-drag-handle'), target = T.q('[data-widget="tasks"]');
  const dt = new DataTransfer(), r = target.getBoundingClientRect();
  source.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
  target.dispatchEvent(new DragEvent('dragover', { bubbles: true, dataTransfer: dt }));
  target.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: dt, clientY: r.top + 2 }));
  await T.sleep(120);
  must(JP.S.ent.company.prefs.mgr.order[0] === 'activity', '拖动排序未保存');
  await T.click('整行', T.q('[data-widget="activity"]'));
  must(JP.S.ent.company.prefs.mgr.widths.activity === 'wide', '宽度未保存');
  await T.click('完成布局'); await T.go('/e/jobs'); await T.go('/e/home');
  must(T.qa('[data-widget]')[0].dataset.widget === 'activity', '返回后排序未恢复');
  must(T.q('[data-widget="activity"]').classList.contains('wide'), '返回后宽度未恢复');
});
await step('岗位工作区：切换画布并展开节点', async () => {
  await T.go('/e/workspace/j1'); await T.click('AI工作流');
  must(T.qa('.company-node').length === 6, '画布节点缺失');
  T.qa('.company-node')[2].click(); await T.sleep(100);
  must(T.has('进入下一步的条件') && T.has('接收的内容'), '节点详情不完整');
  JP.closeAll(); await T.sleep(80);
});
await step('对话生成草稿，保存版本，保留原候选人状态', async () => {
  await T.go('/e/workflow/j1');
  const before = JP.S.ent.cands.map(x => x.id + ':' + x.stage).join('|');
  await T.type('.company-dialog textarea', '设计实习生，先看作品集，AI案例分析，不需要HR终面，财务确认预算，导师安排培养');
  await T.click('生成流程草稿');
  must(T.has('作品集复核') && T.has('预算审批'), '关键词没有生成阶段');
  must(!T.qa('.company-builder-stage').some(x => x.innerText.includes('HR 终面')), '应移除 HR 终面');
  await T.click('保存草稿');
  must(JP.S.ent.company.drafts.j1.length === 6, '草稿未保存');
  await T.click('确认流程版本'); await T.click('确认保存版本', T.q('.modal'));
  must(JP.S.ent.company.workflows.j1.version === 2, '流程版本未保存');
  must(before === JP.S.ent.cands.map(x => x.id + ':' + x.stage).join('|'), '现有候选人被意外迁移');
  await T.go('/e/workspace/j1'); must(T.has('流程第 2 版'), '岗位没有读取新版本');
});
await step('面试官：配置只读且没有配置按钮', async () => {
  await T.as('itv', '/e/workflow/j1');
  const btn = T.qa('button').find(x => x.innerText.includes('确认流程版本'));
  must(btn && btn.disabled, '面试官能够发布流程');
  must(!T.qa('.g2 input').length, '面试官能够编辑阶段');
});
await step('培养复核：用人负责人填写依据后确认', async () => {
  await T.as('mgr', '/e/grow');
  await T.type('.company-growth textarea', '异常测试覆盖完整，已核查 PR 与测试记录；下一阶段补充压测。');
  await T.click('确认达标');
  must(JP.S.ent.company.growth[0].tasks[1].state === 'done', '培养复核未保存');
  must(T.has('异常测试覆盖完整'), '未展示复核反馈');
});
await step('跨部门协作：仅 HR 可改配置', async () => {
  await T.as('hr', '/e/team');
  T.q('.company-collab input').click(); await T.sleep(100);
  must(!JP.S.ent.company.collaboration.finance, 'HR 设置未保存');
  await T.as('mgr', '/e/team');
  must(T.qa('.company-collab input').every(x => x.disabled), '负责人能修改协作配置');
});
return { ok: true, checks };
