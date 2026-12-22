// node tools/test.mjs --script=tools/flows/work-goals.js
// 通过界面操作，让工作台和标准视图轮流编辑同一个目标，再由原对话创建投递准备。
const steps = [], { L, Goals: G, WorkLog } = JP;
const check = (ok, title) => {
  if (!ok || T.err()) throw Error(title + ' ' + (T.err() || ''));
  steps.push(title);
};
const waitFor = async condition => {
  for (let n = 0; n < 130; n++) {
    if (condition()) return;
    if (T.err()) throw Error(T.err());
    await T.sleep(100);
  }
  throw Error('等待页面更新超时');
};
const click = async selector => {
  const el = T.q(selector);
  if (!el || el.disabled) throw Error('入口不可用 ' + selector);
  el.click();
  await T.sleep(260);
};
const nav = title => T.click(title, T.q('.seeker-nav'));
const result = () => T.q('.wg-result');
const turns = () => WorkLog.current()?.turns || [];
const goal = () => G.list().find(g => g.id === turns()[0]?.savedGoal);
const waitTurn = async n => {
  await waitFor(() => turns().length === n && !turns()[n - 1].busy);
  check(turns()[n - 1].status === 'completed', '第 ' + n + ' 轮执行完成');
};
try {
  await T.go('/s/home?view=agent');
  await T.click('新对话',T.q('.wb-sidebar'));
  check(T.q('.wb-home') && !turns().length && !G.list().length &&
    T.qa('.wm-node').every(el => el.disabled), '新对话的画布未产生记录');

  await T.type('.wb-composer textarea', '帮我找上海的后端开发校招岗位');
  await click('.wb-send');
  await waitTurn(1);
  const first = turns()[0];
  check(first.widget === 'goal' && !first.savedGoal && !G.list().length &&
    first.ids.length && result()?.textContent.includes('上海'), '聊天生成可核对的草稿和匹配职位');
  check(T.qa('.wm-node').map(el => el.dataset.step).join('|') === 'request|draft|filter|soft|match|result',
    '画布包含实际执行的提取、筛选和推荐');
  await T.click('保存目标', result());
  const id = goal()?.id;
  check(id && goal().version === 1 && G.list().length === 1 &&
    first.refs.some(r => r.kind === 'goal' && r.id === id), '确认后将唯一目标关联到本轮结果');

  await nav('职位');
  check(T.qa('.jg-goal').length === 1 && T.q('.jg-goal').textContent.includes('上海') &&
    Number(T.qa('.jg-step b').at(-1).textContent) === first.ids.length, '标准视图读取同一目标及筛选数量');
  await T.click('对话修改', T.q('.jg-goal'));
  await T.type('.jg-compose textarea', '杭州也可以');
  await click('[aria-label="发送目标要求"]');
  await T.click('保存目标', T.q('.jg-draft'));
  check(goal()?.version === 2 && G.summary(goal()).includes('杭州') && G.list().length === 1,
    '标准视图编辑原目标，保留标识');

  await click('.seeker-mode');
  check(turns()[0].id === first.id && result()?.textContent.includes('杭州') &&
    result().textContent.includes('v2'), '原对话的结果卡显示修改后的目标');
  await click('.wm-result');
  const link = T.q('.wb-detail [data-item="goal"]');
  check(link?.textContent.includes('杭州') && link.querySelector('.wb-update') &&
    !T.q('.wb-snapshot').textContent.includes('杭州'), '节点保留当时记录并标识当前目标更新');
  await click('.wb-detail [data-item="goal"]');
  check(T.q('.wg-form')?.dataset.id === id && T.q('.wg-form [aria-label="意向城市"]').value.includes('杭州'),
    '从执行记录打开最新目标');
  await T.type('.wg-form [aria-label="意向城市"]', '上海、杭州、北京');
  check(!G.summary(goal()).includes('北京'), '编辑期间保留已保存数据');
  await T.click('保存目标', T.q('.wg-form'));
  check(goal()?.version === 3 && G.list().length === 1 && result().textContent.includes('北京'),
    '工作台编辑回写同一目标并刷新结果');
  await T.click('在标准视图打开', T.q('.wb-editor-footer'));
  check(T.qa('.jg-goal').length === 1 && T.q('.jg-goal').textContent.includes('北京') &&
    T.q('.jg-goal').textContent.includes('v3'), '标准视图可见工作台最新修改');
  await click('.seeker-mode');

  const ids = G.results(goal());
  const index = ids.findIndex(j => !L.appOfJob(j));
  check(index >= 0, '推荐中包含可准备投递的新职位');
  while (T.qa('.wg-job').length <= index) {
    const count = T.qa('.wg-job').length;
    await T.click('加载更多', result());
    if (T.qa('.wg-job').length <= count) throw Error('职位列表未加载更多结果');
  }
  const job = L.job(ids[index]), row = T.qa('.wg-job')[index];
  check(row.textContent.includes(L.co(job.co).name), '目标当前结果与岗位顺序一致');
  const before = JP.S.apps.length;
  await T.click('准备投递', row);
  await waitTurn(2);
  const next = turns()[1], app = L.appOfJob(job.id);
  check(next.parent === first.id && next.selected?.id === job.id && app &&
    JP.S.apps.length === before + 1 && app.st === 'prep' && app.at < 0,
    '所选职位只创建一条待投递记录');
  check(L.resume(app.resume) && ['app','resume'].every(kind =>
    next.refs.some(r => r.kind === kind && r.id === (kind === 'app' ? app.id : app.resume))),
    '新的执行结果关联到实际投递和定制简历');
  await nav('投递');
  const item = T.qa('.ad-item').find(el => el.textContent.includes(L.co(job.co).name) &&
    el.textContent.includes(job.short || job.title));
  check(item, '传统投递列表出现新记录');
  item.click();
  await T.sleep(330);
  check(location.hash.includes('/s/apps/' + app.id) && T.q('.ad-finished-resume'),
    '标准视图可打开新投递、核对定制简历');
  return {ok:true, steps};
} catch (e) {
  return {ok:false, steps, error:e.message, route:location.hash, context:document.body.innerText.slice(0,520)};
}
