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
const mode = async () => { await click('.seeker-mode'); await T.sleep(120); };
await T.as('seeker', '/s/home');
await nav('我的');
check(!T.q('.rail') && T.qa('.seeker-nav button').length === 6, '顶栏六个原入口');
check(T.qa('.main .tabs [role=tab]').length === 3 && T.has('经历与素材'), '我的三个页签');
await T.click('资料与意向');
check(JP.route.q.tab === 'me', '资料与意向');
await T.click('简历与公开');
const tabUrl = location.hash;
await mode();
check(T.q('.wf-board') && T.q('.wf-shell'), '进入 AI 工作台');
await mode();
check(location.hash === tabUrl && T.q('.main'), '切回原页签');
await click('.seeker-bar .hn-who');
check(T.has('退出登录') && !/成长|资料与|素材|设置|简历/.test(T.q('.menu').innerText), '账号菜单去重');
JP.closeAll();
await click('.seeker-bar [aria-label="本页助手"]');
check(T.q('.asst'), '本页助手');
await click('.seeker-bar [aria-label="本页助手"]');
for (const [label, selector] of [['职位','.jg-shell'], ['投递','.ad-desk'], ['面试','.main .tabs'], ['成长','.cap-sum'], ['首页','.hero']]) {
  await nav(label);
  check(T.q(selector) && T.q('.seeker-nav [aria-current=page]')?.innerText.includes(label), label);
  if (label === '投递' || label === '职位') {
    const saved = location.hash;
    await mode();
    check(T.q('.wf-board'), label + '进入工作台');
    await mode();
    check(location.hash === saved && T.q(selector), label + '返回原页面');
  }
}
await T.as('hr', '/e/home');
check(T.q('.ent .rail') && !T.q('.seeker-nav'), '企业端沿用原侧栏');
return {ok:true, steps};
