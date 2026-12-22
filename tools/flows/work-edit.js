// node tools/test.mjs --script=tools/flows/work-edit.js
// 在独立浏览器中往返同一条记录，确认两种视图读取相同 ID、修改能双向传递。
JP.setView('agent');
await T.as('seeker', '/s/home');
const { A, L } = JP, steps = [];
const check = (ok, label) => {
  if (!ok || T.err()) throw Error(label + ' @ ' + location.hash + ' ' + (T.err() || ''));
  steps.push(label);
};
const click = async selector => {
  const button = T.q(selector);
  if (!button) throw Error('找不到 ' + selector);
  button.click();
  await T.sleep(230);
};
const library = async kind => {
  await T.click('求职资料');
  await click('.wb-kinds [data-kind="' + kind + '"]');
};
const editor = () => T.q('.wb-panel .work-editor');
const nameField = name => editor().querySelector('[name="' + name + '"]');
const save = () => T.click('保存', editor());
const traditional = async path => {
  await T.click('在传统视图打开', T.q('.wb-editor-footer'));
  check(JP.view === 'classic' && JP.route.path === path, '打开对应的传统页面 ' + path);
};
const reopen = async (kind, id, text) => {
  await click('.seeker-mode');
  await library(kind);
  await T.type('.wb-library-tools input', text);
  await T.click(text, T.q('.wb-lines'));
  check(JP.view === 'agent' && editor()?.dataset.id === id, '切回工作台后定位同一条记录 ' + kind);
};
try {
  await library('exp');
  await T.click('新建经历', T.q('.wb-library-tools'));
  const count = JP.S.exps.length;
  await T.type(nameField('name'), '课程项目记录');
  await T.type(nameField('role'), '交互设计');
  await T.click('添加描述', editor());
  await T.type(nameField('description'), '负责访谈和可用性测试。');
  check(JP.S.exps.length === count, '编辑中的经历仅保存在草稿里');
  await save();
  const eid = editor().dataset.id, exp = L.exp(eid);
  check(exp.role === '交互设计' && exp.claims.length === 1 && JP.S.exps.length === count + 1, '新建经历与描述只写入一次');
  await traditional('/s/resume/exp/' + eid);
  check(T.has('课程项目记录') && T.has('负责访谈和可用性测试。'), '传统经历详情显示工作台的经历与描述');
  A.expSet(eid, { name: '无障碍课程项目' });
  A.claimEdit(exp.claims[0].id, '组织了三轮可用性测试。');
  await reopen('exp', eid, '无障碍课程项目');
  check(nameField('name').value === '无障碍课程项目' && nameField('description').value === '组织了三轮可用性测试。', '工作台读到传统页更新的经历');
  await T.type(nameField('role'), '本地编辑');
  A.expSet(eid, { role: '另一窗口的编辑' });
  await T.sleep(120);
  check(editor().querySelector('.we-warning') && nameField('role').value === '本地编辑' && !T.btn('保存', editor()), '其他窗口发生修改时保留草稿并阻止覆盖');
  await T.click('重新载入', editor());
  check(nameField('role').value === '另一窗口的编辑', '重新载入当前经历');

  await library('resume');
  const base = L.versOf('r0')[0];
  await T.click('新建版本', T.q('.wb-library-tools'));
  check(!editor().querySelector('textarea'), '复制前保留定稿只读状态');
  await T.click('创建新版本', editor());
  const rid = editor().dataset.id, resume = L.resume(rid);
  const bullet = resume.items[0].bullets[0], original = L.bullet(base, base.items[0].bullets[0]).text;
  await T.type(nameField('description'), '维护校内课程平台。');
  await save();
  check(rid !== base.id && resume.n === base.n + 1 && L.bullet(base, base.items[0].bullets[0]).text === original, '编辑新版本时保留旧版原文');
  await traditional('/s/resume/ver/' + rid);
  check(T.has('维护校内课程平台。'), '传统简历显示工作台保存的描述');
  A.rBullet(rid, bullet.id, '维护课程平台并补充测试用例。');
  await reopen('resume', rid, '第 ' + resume.n + ' 版');
  check(nameField('description').value === '维护课程平台并补充测试用例。', '工作台读到传统页更新的简历');

  await library('app');
  await T.click('添加记录', T.q('.wb-library-tools'));
  await T.type(nameField('co'), '晨曦数字');
  await T.type(nameField('title'), '产品设计师');
  await T.type(nameField('city'), '南京');
  await save();
  const aid = editor().dataset.id;
  check(L.job(L.app(aid).jobId).title === '产品设计师', '工作台新建手动投递');
  await traditional('/s/apps/' + aid);
  check(T.q('.ad-head').textContent.includes('晨曦数字') && T.q('.ad-item.on').textContent.includes('产品设计师'), '传统投递页选中工作台新建的记录');
  await T.click('更新进度', T.q('.ad-head'));
  const [stage, status] = T.qa('.modal select');
  for (const [field, value] of [[stage, '3'], [status, 'go']]) {
    field.value = value;
    field.dispatchEvent(new Event('change', { bubbles: true }));
    await T.sleep(100);
  }
  await T.type('.modal input[type="date"]', '2026-12-11');
  await T.type('.modal input[type="time"]', '10:00');
  await T.click('保存', T.q('.modal'));
  check(L.app(aid).ev?.at === '2026-12-11T10:00', '传统投递页保存面试安排');
  await reopen('app', aid, '晨曦数字');
  check(editor().innerText.includes('一面') && editor().innerText.includes('10:00'), '工作台读到更新后的投递进度与时间');
  return { ok: true, steps };
} catch (error) {
  return { ok: false, steps, error: error.message, path: location.hash, context: (T.q('.wb-panel') || document.body).innerText.slice(0, 350) };
}
