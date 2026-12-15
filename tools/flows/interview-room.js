// node tools/test.mjs --script=tools/flows/interview-room.js
// Run with the repository's tools/test.mjs in its disposable browser profile.
// All records are local demo data. Stop at the first formal interview question.
const steps = [], { IV, A, L } = JP;
const assert = (condition, name) => {
  if (!condition || T.err()) throw Error(name + ' ' + (T.err() || ''));
  steps.push(name);
};
const mock = () => IV.mock(JP.route.seg.at(-1));
const core = m => m.qs.filter(q => !IV.isWarmup(q));
const submit = async text => {
  await T.type('#practice-answer', text);
  await T.click(T.has('提交并查看报告') ? '提交并查看报告' : '提交回答', T.q('.practice-answer'));
};
let mediaRequests = 0;
const media = navigator.mediaDevices;
const original = media && Object.getOwnPropertyDescriptor(media, 'getUserMedia');
try {
  if (media) Object.defineProperty(media, 'getUserMedia', {configurable: true, value: async () => {
    mediaRequests++;
    throw new DOMException('Text-only test', 'NotAllowedError');
  }});
  JP.setView('classic');
  await T.as('seeker', '/s/iv?tab=mock');
  const choose = async (which, value) => {
    const el = T.qa('.main .sel')[which];
    if (!el) throw Error('缺少选择框 ' + which);
    el.value = value;
    el.dispatchEvent(new Event('change', {bubbles: true}));
    await T.sleep(100);
  };
  await choose(0, 'a3');
  await choose(1, '3');
  await T.click('准备入场');
  const session = mock();
  assert(session?.kind === 'mock' && core(session).length === 3 &&
    session.qs.length === 5 && T.has('入场检查'), '3 道岗位题，另有开场与收尾');
  assert(T.has('摄像头已关闭') && !T.q('.practice-self video').srcObject, '入场默认关闭摄像头');
  await T.click('大小窗');
  assert(T.q('.practice-video.pip'), '切换大小窗');
  await T.click('并排视图');
  assert(T.q('.practice-video:not(.pip)'), '切回并排视图');
  await T.click('进入面试');
  assert(T.q('.practice-question').textContent.includes('自我介绍'), '进入面试，先自我介绍');
  await submit('我最近做过支付和网关方面的后端项目。');
  assert(session.cur === 1 && T.q('.practice-eyebrow').textContent.includes('1 / 3'), '文本作答，题号从首道岗位题开始');
  await submit('做过相关项目。');
  assert(session.fo === 1 && T.has('追问 1 / 2'), '短回答触发追问');
  while (session.cur === 1) {
    if (!session.fo || session.fo > 2) throw Error('追问超限');
    await submit('我设计了对账差错重算方案，把异常数据分类，再做分批回放。我用 3 轮测试确认重复推送也能正确处理。');
  }
  await T.click('跳过', T.q('.practice-answer'));
  assert(session.cur === 3 && !IV.answered(core(session)[1]), '跳过一题');
  let turns = 0;
  while (!session.done && ++turns <= 5) {
    const q = session.qs[session.cur];
    await submit(IV.isWarmup(q) ? '我想了解团队的协作方式。' : IV.prepared(session));
  }
  const sum = IV.sum(session);
  assert(session.done && location.hash.includes('/s/iv/report/' + session.id) &&
    T.qa('.practice-report-card').length === 5, '逐题报告包含开场和收尾');
  assert(sum.unanswered === 1 && sum.good + sum.weak + sum.miss === 2 && T.has('未作答'), '未作答单列，开场收尾不计分');
  await T.click('重新练习');
  const second = mock();
  assert(second.id !== session.id && core(second).length === 3 && T.has('入场检查'), '完整重练保留 3 道岗位题');
  await T.go('/s/iv/report/' + session.id);
  const row = T.qa('.practice-report-card')[1];
  if (!row.open) row.querySelector('summary').click();
  await T.click('重练这道题', row);
  const retry = mock();
  assert(retry.qs.length === 1 && retry.qs[0].q === core(session)[0].q, '单题重练保持题干');
  await T.click('进入面试');
  await T.click('跳过', T.q('.practice-answer'));
  assert(IV.sum(retry).unanswered === 1 && IV.sum(retry).miss === 0, '跳过重练题计入未作答');

  // Generate a local test invitation through the existing demo actions.
  const a = L.app('a9');
  A.rLock(a.resume);
  A.submit(a.id, {full: []});
  const c = L.candOfApp(a.id);
  await T.as('hr', '/e/cands/' + c.id);
  A.candPass(c.id);
  await T.as('mgr', '/e/cands/' + c.id);
  A.candToAi(c.id, ['go','sql']);
  A.planOk(c.id);
  await T.as('hr', '/e/cands/' + c.id);
  A.inviteSend(c.id, c.pending.draft, c.pending.dl);
  await T.as('seeker', '/s/iv');
  await T.click('开始面试', T.q('.main'));
  assert(T.has('谁能看到') && !T.btn('开始面试', T.q('.main')), '正式面试要求先确认可见范围');
  T.q('.main .chk input').click();
  await T.sleep(120);
  await T.click('开始面试', T.q('.main'));
  const formal = mock();
  assert(formal.kind === 'formal' && formal.qs.length === 2 &&
    !formal.qs.some(IV.isWarmup) && T.q('.iv-main') && !T.q('.practice-room'), '正式面试保留企业题目与原有独立界面');
  assert(mediaRequests === 0, '全程无摄像头或麦克风请求');
  return {ok:true,steps,sum,mediaRequests};
} catch (error) {
  return {ok:false,steps,error:error.message,route:location.hash,mediaRequests,context:document.body.innerText.slice(0,450)};
} finally {
  if (media) {
    if (original) Object.defineProperty(media,'getUserMedia',original);
    else delete media.getUserMedia;
  }
}
