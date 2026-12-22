// node tools/test.mjs --script=tools/flows/seeker-nav.js
// 真实点击顶栏，检查原有入口与两种视图之间的跳转。
const steps = [];
const check = (value, label) => {
  if (!value || T.err()) throw Error(label + ' ' + location.hash + ' ' + (T.err() || ''));
  steps.push(label);
};
const click = async selector => {
  const el = T.q(selector);
  if (!el) throw Error('找不到 ' + selector);
  el.click();
  await T.sleep(260);
};
const nav = label => T.click(label, T.q('.seeker-nav'));
// 只检查操作入口，城市、时段等真实数据选项和统计数字可以单独展示。
const checkActions = page => {
  const labels = T.qa('button,.btn,.lnk').filter(el => el.getClientRects().length).map(el => el.innerText.trim());
  const sample = labels.filter(t => /^(拆成.+段|确认前.+条|是我推动的|不是，删掉|只看上海|帮我准备屿山网络的面试|同意查看\s*\d+\s*天|去看看|不用)$/.test(t));
  check(!sample.length, page + '操作文案' + sample.join('、'));
};
const mode = async () => { await click('.seeker-mode'); await T.sleep(120); };
await T.as('seeker', '/s/home');
await nav('我的');
check(!T.q('.rail') && T.qa('.seeker-nav button').length === 6, '顶栏六个原入口');
check(T.qa('.main .tabs [role=tab]').length === 3 && T.has('经历与素材'), '我的三个页签');
checkActions('我的');
await T.click('资料与意向');
check(JP.route.q.tab === 'me', '资料与意向');
await T.click('简历与公开');
const tabUrl = location.hash;
await mode();
check(T.q('.wf-board') && T.q('.wf-shell'), '进入 AI 工作台');
checkActions('AI 工作台');
await mode();
check(location.hash === tabUrl && T.q('.main'), '切回原页签');
await click('.seeker-bar .hn-who');
check(T.has('退出登录') && !/成长|资料与|素材|设置|简历/.test(T.q('.menu').innerText), '账号菜单去重');
JP.closeAll();
await click('.seeker-bar [aria-label="Pilo"]');
check(T.q('.asst .hire-switcher') && T.q('.hire-side .hire-new'), 'Pilo 侧栏提供新建会话入口');
await click('.seeker-bar [aria-label="Pilo"]');
check(!T.q('.asst'), '收起 Pilo 侧栏');
for (const [label, selector] of [['职位','.jg-shell'], ['投递','.ad-desk'], ['面试','.main .tabs'], ['成长','.cap-sum'], ['首页','.hero']]) {
  await nav(label);
  check(T.q(selector) && T.q('.seeker-nav [aria-current=page]')?.innerText.includes(label), label);
  checkActions(label);
  if (label === '投递') {
    const title = T.q('.ad-left h2');
    check(title.offsetHeight < 38 && T.btn('添加记录', T.q('.ad-left')) && T.btn('找职位', T.q('.ad-left')), '投递列表标题与操作入口');
  }
  if (label === '投递' || label === '职位') {
    const saved = location.hash;
    await mode();
    check(T.q('.wf-board'), label + '进入工作台');
    await mode();
    check(location.hash === saved && T.q(selector), label + '返回原页面');
  }
}
await T.as('hr', '/e/home');
check(!T.q('.ent .rail') && T.q('.ent .seeker-nav'), '两端共用顶部导航');
return {ok:true, steps};
