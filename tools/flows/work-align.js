// node tools/test.mjs --script=tools/flows/work-align.js --w=1707 --h=888
// 比较三种身份的固定控件，任务详情与新对话的输入区分别布局。
const samples = {}, shifts = {}, errors = [], steps = [];
function measure(name, el, center = false) {
  if (!el || !el.offsetWidth) throw Error('缺少 ' + name + ' ' + location.hash);
  const r = el.getBoundingClientRect();
  const box = center ? [r.x + r.width/2, r.y + r.height/2] : [r.left, r.top, r.right, r.bottom];
  if (r.left < -1 || r.right > innerWidth+1) errors.push(name + ' 横向溢出');
  const previous = samples[name] ||= [];
  const delta = Math.max(0,...previous.flatMap(p=>p.map((x,i)=>Math.abs(box[i]-x))));
  previous.push(box);
  if (delta > (shifts[name]?.px || 0)) shifts[name] = {px:delta, at:steps.at(-1)};
}
async function sample(state) {
  await document.fonts.ready;
  steps.push(JP.me.id + ' ' + state);
  if (T.err()) throw Error(T.err());
  if (document.documentElement.scrollWidth > innerWidth + 1) errors.push(steps.at(-1) + ' 横向溢出');
  const nav = T.qa('.seeker-nav button');
  if (nav.length !== 6) throw Error('主导航数量异常');
  nav.forEach((el,i) => measure('导航'+(i+1),el,true));
  for (const sel of ['.jp-logo','.jp-brand','.seeker-mode','[aria-label=消息]','[aria-label=设置]','.hn-who']) {
    measure(sel,T.q('.seeker-bar '+sel),true);
  }
  if (state === '首页' || state === '职位') {
    if (!T.q('.main') || T.q('.seeker-nav .on')?.innerText.trim() !== state) throw Error('未进入 '+state);
    return;
  }
  for (const sel of ['.wb-sidebar','.wm-board','.wb-chat']) measure(sel,T.q(sel));
  if (state !== '执行中') measure('输入框',T.q('.wb-home .wb-composer'));
}
JP.setView('agent');
for (const id of ['seeker','hr','mgr']) {
  await T.as(id, id === 'seeker' ? '/s/home' : '/e/home');
  await sample('工作台');
  const tabs = T.qa('.wb-groups button');
  for (const tab of tabs.slice(1)) {
    tab.click();
    await T.sleep(70);
    await sample(tab.textContent);
  }
  tabs[0].click();
  for (const label of ['首页','职位']) {
    await T.click(label,T.q('.seeker-nav'));
    await sample(label);
    T.q('.seeker-mode').click();
    await T.sleep(240);
    await sample(label+'进入工作台');
  }
  T.q('.wb-ask').click();
  await T.sleep(1000);
  if (!T.q('.wm-strip')) throw Error('任务未开始');
  await sample('执行中');
  await T.click('停止执行',T.q('.wb-dock'));
}
const maxShift = Math.max(0,...Object.values(shifts).map(s=>s.px));
return {ok: !errors.length && maxShift <= 1, width:innerWidth, height:innerHeight, steps, maxShift, shifts, errors};
