// node tools/test.mjs --script=tools/flows/jobs-apps-integration.js
// Disposable browser fixture for beta 56e5329 and compatible builds.
const steps = [];
const must = (ok, label) => {
  if (!ok || T.err()) throw Error(label + ' ' + (T.err() || ''));
  steps.push(label);
};
try {
  await T.go('/s/jobs');
  const say = async text => {
    await T.type('.jg-compose textarea', text);
    T.q('[aria-label="发送目标要求"]').click();
    await T.sleep(140);
  };
  await say('上海后端校招，必须双休，年薪希望30万');
  must(T.has('必须双休') && T.has('年薪优先'), '按各自条件识别强弱');
  await say('杭州也可以');
  must(T.q('.jg-draft').textContent.includes('上海 / 杭州'), '追加城市保留原城市');
  await say('不考虑上海');
  must(!T.q('.jg-draft').textContent.includes('上海 / 杭州'), '排除城市');
  await say('月薪25k');
  await T.click('保存目标');
  must(!T.q('.jg-filter'), '薪资未确认时阻止保存');
  await say('13薪');
  await T.click('保存目标');
  must(T.q('.jg-filter') && T.has('32.5'), '年薪换算与确认保存');

  await T.go('/s/apps');
  const top = T.q('.ad-apps .ad-item'), app = JP.L.app('a9');
  must(app.st === 'prep' && top?.classList.contains('on') &&
    top.textContent.includes('置顶 · 待投递') && top.textContent.includes(JP.L.co(app.co).name) &&
    T.q('.ad-node.on')?.textContent.includes('生成定制简历') && T.q('.ad-finished-resume'),
    '待投递职位置顶且默认显示完整简历');
  await T.go('/s/apps/a9/resume');
  const resume = JP.L.resume(app.resume);
  const paper = T.q('.ad-finished-resume'), materials = T.q('.ad-materials');
  const lines = [...paper.querySelectorAll('li')].map(li => li.textContent.trim());
  const changes = resume.pending.filter(p => p.after).map(p => p.after.trim());
  materials.querySelector('summary').click();
  await T.sleep(100);
  must(!T.q('.ad-inline-editor') && materials.open && paper.textContent.includes(JP.S.profile.name) &&
    resume.items.every(it => materials.innerText.includes(JP.L.exp(it.exp).name) && paper.innerText.includes(JP.L.exp(it.exp).name)) &&
    lines.length === resume.items.reduce((n,it) => n + it.bullets.length,0) && lines.every(Boolean) &&
    changes.length > 0 && changes.every(after => lines.includes(after)), '材料过程与整份简历可读，预览包含待采纳修改');
  await T.click('确认定稿', T.q('.ad-result'));
  const locked = resume.items.flatMap(it => it.bullets.map(b => b.t.trim()));
  must(resume.locked && !resume.pending.length && changes.every(after => locked.includes(after)) &&
    location.hash.includes('/s/apps/a9/submit') && T.q('.ad-node.on')?.textContent.includes('核对与投递') &&
    app.st === 'prep' && app.at < 0, '一次采纳并定稿，进入核对且保留待投递状态');
  const days = T.qa('.ad-calendar .ad-day');
  must(days.length > 0 && days.every(d => d.querySelector('header b') && d.querySelector('.ad-event')), '日历按日期分组');
  await T.shot('cards');
  return {ok:true,checks:steps.length,steps,lines:lines.length,accepted:changes.length,days:days.length};
} catch (e) {
  return {ok:false,steps,error:e.message,route:location.hash,context:document.body.innerText.slice(0,700)};
}
