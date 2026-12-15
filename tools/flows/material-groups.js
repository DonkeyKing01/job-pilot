// node tools/test.mjs --script=tools/flows/material-groups.js
const steps = [], { L, A } = JP;
const check = (ok, label) => {
  if (!ok || T.err()) throw Error(label + ' ' + (T.err() || ''));
  steps.push(label);
};
const set = async (node, value, event = 'change') => {
  node.value = value;
  node.dispatchEvent(new Event(event, {bubbles:true}));
  await T.sleep(120);
};
const groupCount = () => T.qa('.group-name').length;
const confirm = async () => {
  await T.click('确认整理');
  await T.sleep(2150);
};
try {
  JP.setView('classic');
  await T.as('seeker','/s/resume');
  const news = () => JP.S.inbox.find(b => b.id === 'b1');
  const n = JP.S.exps.length, plan = JSON.stringify(JP.S.inboxPlan.b1);
  const actions = () => [...T.q('.import-banner').querySelectorAll('button')].map(el => el.innerText.trim()).join('|');
  const first = T.q('.import-banner');
  check(['编辑分组','查看文件'].every(t => T.btn(t, first)?.innerText.trim() === t), '分组入口只说明操作');
  await T.click('查看文件', T.q('.import-banner'));
  check(!groupCount() && !T.btn('确认整理') && T.qa('.import-groups .file').length === news().files.length, '只读预览展示本批全部文件');
  await T.click('编辑分组', T.q('.main'));
  check(groupCount() === 2 && T.qa('.group-file').length === 9, '编辑页保留原分组及九份文件');
  await T.shot('editing');
  await set(T.q('.group-name'), '  ', 'input');
  check(T.q('.import-confirm button:disabled'), '组名为空时禁止提交');
  await set(T.q('.group-name'), '课程项目', 'input');
  await set(T.q('.group-file'), 'new');
  check(groupCount() === 3 && T.qa('.group-file').length === 9, '可新建分组并转移文件');
  await T.click('合并分组');
  check(groupCount() === 1 && T.qa('.group-file').length === 9, '可合并为一组');
  await T.click('重置分组');
  check(groupCount() === 2 && T.q('.group-name').value !== '课程项目' && JP.S.exps.length === n &&
    news().st === 'new' && plan === JSON.stringify(JP.S.inboxPlan.b1), '编辑与重置期间保留源数据');
  await set(T.q('.group-name'), '分布式存储实验', 'input');
  const target = T.q('.group-file').options[1].value;
  await set(T.q('.group-file'), target);
  await set(T.q('.group-file'), 'new');
  await confirm();
  const projects = news().into.map(id => L.exp(id));
  check(projects.length === 3 && JP.S.exps.length === n + 3 && projects[0].name === '分布式存储实验', '按确认后的名称和分组写入三段经历');
  check(projects.flatMap(p => p.files).length === news().files.length &&
    projects.every(p => p.claims.every(c => !c.src || p.files.some(f => f.id === c.src.f))) &&
    projects.flatMap(p => p.claims).length === JP.S.inboxPlan.b1.flatMap(p => p.claims).length, '每条描述保留同组来源，文件与描述均无遗漏');
  const bid = A.upload('结课报告', [{name:'报告.txt', size:300, text:'我负责完成了系统的测试并编写了说明文档。'}]);
  await T.go('/s/resume');
  check(actions() === '编辑分组|查看文件', '单文件和多分组入口一致');
  await T.click('编辑分组', T.q('.import-banner'));
  check(JP.route.path.endsWith('/' + bid), '打开用户所选批次');
  check(groupCount() === 1 && !T.q('.group-file') && !T.btn('合并分组'), '单文件上传无多余分组合并操作');
  await confirm();
  check(JP.S.exps.length === n + 4 && JP.S.inbox.find(b => b.id === bid).into.length === 1, '单文件生成一段经历');
  const x = L.claim('c13'), file = x.e.repo.more[0];
  const unrelated = A.claimAdd(x.e.id, '负责撰写接口文档。');
  A.evidenceFromRepo(unrelated, file.id);
  check(L.claim(unrelated).c.ev === 'self' && !L.claim(unrelated).c.fix && x.e.repo.more.includes(file), '无关材料保留在仓库且不改写描述');
  A.evidenceFromRepo(x.c.id, file.id);
  check(x.c.src?.f === file.id && x.c.fix?.text.includes('213 毫秒') && x.c.text.includes('210 毫秒'), '保留原描述并按材料生成修改建议');
  return {ok:true,steps};
} catch (e) {
  return {ok:false,steps,error:e.message,route:location.hash,context:document.body.innerText.slice(0,440)};
}
