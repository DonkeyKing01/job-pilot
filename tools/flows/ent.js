await T.as('mgr', '/e/home');
JP.setView('classic');
await T.sleep(150);
// 企业端的支线流程：写职位到发布、筛选和淘汰、面试方案和报告、人才库申请、复盘采纳、题库、助手的每个说法。
const log = [], S = () => JP.S, E = () => JP.S.ent, L = JP.L, A = JP.A;
const must = (c, m) => { if (!c) throw new Error('断言失败：' + m); };
const step = async (name, fn) => { try { const r = await fn(); if (T.err()) throw new Error('页面报错：' + T.err()); log.push('✓ ' + name + (r !== undefined ? ' → ' + r : '')); } catch (e) { log.push('✗ ' + name + ' :: ' + e.message + ' @ ' + location.hash); JP.closeAll(); } };
const modalOk = async text => { const m = T.q('.modal'); must(m, '没有弹窗（' + text + '）'); await T.click(text, m); };
const ask = async text => { JP.openAsst(); await T.sleep(120); await T.type('.asst .ask textarea', text); T.q('.asst .send').click(); await T.sleep(200); await T.idle(); const ms = T.qa('.asst .msg.ai'); return ms[ms.length - 1].textContent; };
const queue = async n => { JP.set(s => { s.clock += n; }); await T.sleep(1500); };
const find = f => E().cands.find(f);

await step('旧版面试分派与对话迁移，求职者材料保持原样', async () => {
  const original = JSON.stringify(JP.S), old = JSON.parse(original);
  const load = newValue => window.dispatchEvent(new StorageEvent('storage', { key: 'jobpilot.state', newValue }));
  const id = old.ent.cands.find(c => c.stage === 'r2' && c.sub === 'eval').id;
  const legacy = old.ent.cands.find(c => c.id === id);
  legacy.r2.by = 'itv';
  legacy.remind = { by: 'hr', to: 'itv', t: '面试评价待填写', at: JP.stamp() };
  old.ent.members.push({ id: 'itv', role: '面试官' });
  old.threads['itv|cand:' + id] = [{ who: 'me', text: '请整理面试记录', at: JP.stamp() }];
  old.exps[0].name = '保留已编辑的求职经历';
  try {
    load(JSON.stringify(old));
    await T.as('itv', '/e/cands/' + id);
    must(JP.me.id === 'mgr' && E().members.length === 2, '旧身份未迁移');
    must(L.cand(id).r2.by === 'mgr' && L.remindOf(L.cand(id))?.to === 'mgr', '在途分派未迁移');
    must(T.btn('填写面试评价') && S().threads['mgr|cand:' + id].at(-1).text === '请整理面试记录', '面试操作或对话丢失');
    must(S().exps[0].name === old.exps[0].name, '求职者材料丢失');
  } finally { load(original); }
});
await step('两个企业身份共享候选人记录，分别处理本人待办', async () => {
  must(Object.values(JP.ROLES).filter(x => x.side === 'e').map(x => x.id).sort().join() === 'hr,mgr', '企业角色');
  must(E().members.length === 2, '企业成员');
  const plan = find(c => c.sub === 'plan'), report = find(c => c.sub === 'report'), eval2 = find(c => c.stage === 'r2' && c.sub === 'eval');
  for (const c of [plan, report, eval2]) {
    must(c && L.candTurn(c).who === 'mgr', '面试待办归属');
    const task = t => t.go.endsWith('/' + c.id) && t.interview;
    must(L.eTodos('mgr').filter(task).length === 1 && !L.eTodos('hr').some(task), '面试待办重复或遗漏');
  }
  await T.as('hr', '/e/iv/plan/' + plan.id);
  must(!T.btn('确认方案'), 'HR 不可确认方案');
  A.planOk(plan.id);
  must(plan.sub === 'plan', 'HR 越权确认');
  await T.go('/e/iv/report/' + report.id);
  must(!T.btn('复核完成'), 'HR 不可复核');
  await T.as('mgr', '/e/jobs');
  must(!T.btn('新建职位'), '负责人不可新建职位');
  await T.go('/e/talent?tid=me');
  must(T.q('.drawer')?.textContent.includes('刘一航') && !T.btn('申请看完整材料', T.q('.drawer')), '人才详情未按身份打开');
  JP.closeAll();
});
await step('用人负责人：职位 j2 让助手补充和改写，逐条确认，生成 JD', async () => { await T.as('mgr', '/e/jobs/j2/edit'); const a = await ask('参考同类职位补充要求'); const n = L.job('j2').reqs.length; const b = await ask('把要求写得具体一点'); must(L.job('j2').reqs.some(r => r.prev), '没有改写'); let g = 0; while (T.btn('确认', T.q('.reqs')) && g++ < 12) { await T.click('确认', T.q('.reqs')); } must(!L.job('j2').reqs.some(r => !r.ok), '还有没确认的'); await T.click('确认并生成JD'); must(L.job('j2').okMgr, '没生成 JD'); must(T.has('JD 预览'), '没有预览'); return n + ' 条 | ' + a.slice(0, 24) + ' | ' + b.slice(0, 24); });
await step('HR：发布 j2，求职者端能搜到', async () => { await T.as('hr', '/e/jobs/j2/edit'); await T.click('发布'); await modalOk('发布'); await T.sleep(300); must(L.job('j2').st === 'open', L.job('j2').st); must(L.jobs().some(v => v.job.id === 'j2'), '求职者端的职位里没有'); const v = L.jobs().find(x => x.job.id === 'j2'); return '小刘硬性条件 ' + (v.pass ? '符合' : '不符合') + '，' + L.sumText(v.sum); });
await step('HR：从零新建一个职位', async () => { await T.go('/e/jobs'); await T.click('新建职位'); await T.sleep(300); const id = location.hash.split('/')[3]; must(L.job(id), '没建'); const inputs = T.qa('.ws-scroll input.inp'); await T.type(inputs[0], '测试开发实习生'); await T.type(inputs[2], '200 元 / 天'); must(L.job(id).title === '测试开发实习生', '标题没存'); await T.as('mgr', '/e/jobs/' + id + '/edit'); for (const t of ['给支付回调接口写自动化测试', '参与压测，整理压测报告', '和开发一起排查线上问题']) { await T.type(T.qa('.ws-scroll input.inp').pop(), t); await T.click('添加'); } must(L.job(id).tasks.length === 3, 'tasks ' + L.job(id).tasks.length); await T.click('让助手起草'); must(L.job(id).reqs.length >= 2, 'reqs ' + L.job(id).reqs.length); const c = await ask('生成 JD'); return L.job(id).reqs.map(r => JP.SK[r.key]).join('、') + ' | ' + c.slice(0, 20); });
await step('HR：初筛通过一位、淘汰一位并发通知', async () => { await T.as('hr', '/e/cands?job=j1&stage=screen'); const cs = L.candsOf('j1').filter(c => c.stage === 'screen'); must(cs.length === 3, 'screen ' + cs.length); await T.go('/e/cands/' + cs[0].id); await T.click('通过初筛'); must(L.cand(cs[0].id).stage === 'mgr', 'stage'); await T.go('/e/cands/' + cs[2].id); await T.click('淘汰'); await modalOk('确认淘汰'); must(L.cand(cs[2].id).stage === 'out', 'stage'); must(/感谢你投递/.test(L.cand(cs[2].id).out.notice.draft) && !/参加/.test(L.cand(cs[2].id).out.notice.draft), '筛选阶段的通知应该用投递结果的模板'); await T.click('看通知草稿并发送'); await modalOk('确认发送'); must(L.cand(cs[2].id).out.notice.sent, '通知没发'); return cs[0].name + ' 通过，' + cs[2].name + ' 淘汰'; });
await step('HR：发出积压的那封淘汰通知', async () => { const c = find(x => x.out && !x.out.notice.sent); must(c, '没有积压的'); must(c.out.stage === 'ai' && c.iv.report && c.iv.report.reviewed && /AI 面试里.+没有讲清/.test(c.out.reason), '积压的这位应该有报告和对得上的原因 ' + c.out.reason); await T.go('/e/cands/' + c.id); await T.click('看通知草稿并发送'); must(T.has('会一起发给候选人的反馈'), '弹窗里没有反馈'); await modalOk('确认发送'); must(c.out.notice.sent, '没发'); return c.name + '：' + c.out.reason; });
let cid = '';
await step('用人负责人：安排 AI 面试 → 确认方案（改题、加题）→ HR 发邀请 → 候选人作答 → 复核 → 决定', async () => { const c = L.candsOf('j1').find(x => x.stage === 'mgr'); cid = c.id; await T.as('mgr', '/e/cands/' + cid); const a = await ask('面试该问什么'); await T.click('安排AI面试'); await modalOk('安排'); must(c.stage === 'ai' && c.iv.plan.qs.length, '没有方案'); await T.click('确认面试方案'); const n = c.iv.plan.qs.length; await ask('加一道方案设计的题'); must(c.iv.plan.qs.length === n + 1, '没加题'); await T.click('确认方案'); await T.sleep(200); await T.as('hr', '/e/cands/' + cid); const d = await ask('起草一份通知'); await T.click('发面试邀请'); await modalOk('确认发送'); must(c.sub === 'invited', c.sub); await queue(6); must(c.sub === 'report' && c.iv.report, '候选人没作答 ' + c.sub); await T.as('mgr', '/e/iv/report/' + cid); T.qa('.score button')[1].click(); await T.sleep(100); await T.type('.page textarea', '性能那道题讲得不清楚，二面再问。'); await T.click('复核完成'); must(c.iv.report.reviewed && c.iv.report.items[0].score === 2, '复核没存 ' + c.iv.report.items[0].score); must(L.eTodos('mgr').filter(x => x.go === '/e/cands/' + cid).length === 1, '经理决策待办应唯一'); await T.click('不通过'); await modalOk('确认'); must(c.stage === 'out', c.stage); return c.name + ' | ' + a.slice(0, 18) + ' | ' + d.slice(0, 18); });
await step('用人负责人：填写二面评价并决定 → HR 发通知 → 候选人选时间', async () => { const c = find(x => x.stage === 'r2' && x.sub === 'eval'); must(c, '没有待评价的'); await T.as('mgr', '/e/cands/' + c.id); await T.click('填写面试评价'); T.qa('.modal .score button')[3].click(); await T.type('.modal textarea', '方案取舍讲得清楚。'); await modalOk('提交评价'); must(c.sub === 'decide', c.sub); await T.click('进入HR面'); await modalOk('确认'); must(c.stage === 'hr' && c.sub === 'notify', c.stage + '/' + c.sub); await T.as('hr', '/e/cands/' + c.id); await T.click('发通知并给出可选时间'); await modalOk('确认发送'); must(c.sub === 'slot', c.sub); await queue(5); must(c.sub === '' && c.hrIv.at, '候选人没选时间'); return c.name + ' HR 面 ' + JP.fmt.dt(c.hrIv.at); });
await step('人才库：筛选、存入、邀请、申请看小刘的材料 → 小刘同意 → 能看到材料并留下查看记录', async () => { await T.as('hr', '/e/talent'); T.qa('.fchip')[1].click(); await T.sleep(150); must(T.qa('article.card').length >= 1, '筛选后没人'); T.qa('.fchip')[1].click(); await T.sleep(100); const me = L.talent('me'); must(me && L.talentSee(me) === 2, '小刘 see=' + (me && L.talentSee(me))); A.tSave('tl4', true); A.tInvite('tl6', 'j1'); const card = T.qa('article.card').find(x => x.textContent.includes('刘一航')); await T.click('申请看完整材料', card); await modalOk('发出申请'); must(S().vis.reqs.some(q => q.tq && q.st === 'open'), '求职者端没有收到申请'); await T.as('seeker', '/s/home'); const c = T.qa('.card.q').find(x => x.textContent.includes('澄明支付') && x.textContent.includes('查看申请')); must(c, '首页没有这条待办'); await T.click('同意查看', c); await T.as('hr', '/e/talent?tab=req'); must(L.talentSee(L.talent('me')) === 3, 'see 没变成 3'); await T.sleep(600); JP.drawer(JP.UI.Drawer, {}); JP.closeAll(); await T.go('/e/talent'); await T.click('查看', T.qa('article.card').find(x => x.textContent.includes('刘一航'))); must(T.q('.drawer .cbul'), '抽屉里没有项目材料'); T.q('.drawer .cbul .ev').click(); await T.sleep(200); must(/查看了「/.test(S().vis.log[0].what), '没有查看记录'); JP.closeAll(); await T.go('/e/talent?tab=pool'); await T.go('/e/talent?tab=req'); return S().vis.log[0].what; });
await step('复盘：用人负责人采纳 3 条建议，题库和设置跟着变', async () => { await T.as('mgr', '/e/data?tab=review'); const v0 = E().bank.ver, n0 = E().bank.items.collab.length; let g = 0; while (T.btn('采纳并更新') && g++ < 5) await T.click('采纳并更新'); must(!E().review.finds.some(f => f.st === 'open'), '还有没处理的'); must(E().bank.items.collab.length === n0 + 2, '沟通协作的题没加'); must(E().sla.evalRemind, '提醒没打开'); await T.go('/e/iv?tab=bank'); return '题库第 ' + v0 + ' 版 → 第 ' + E().bank.ver + ' 版'; });
await step('题库：加题、改题、删题', async () => { await T.go('/e/iv?tab=bank'); const n = E().bank.items.perf.length; await T.type(T.qa('.card input.inp').pop(), '讲一次你做压测的经历：压的是什么，怎么判断结果可信？'); await T.click('添加'); must(E().bank.items.perf.length === n + 1, '没加'); T.qa('.box .ibtn').pop().click(); await T.sleep(150); must(E().bank.items.perf.length === n, '没删'); });
await step('助手：企业端的几个说法', async () => { const out = []; await T.as('hr', '/e/home'); for (const t of ['今天有哪些要处理', '这个职位卡在哪个环节', '帮我写首诗']) out.push((await ask(t)).replace(/\s+/g, '').slice(0, 20)); await T.go('/e/cands?job=j1'); out.push((await ask('谁的性能优化有材料证明')).replace(/\s+/g, '').slice(0, 26)); const c = L.candsOf('j1').find(x => x.stage === 'mgr'); await T.go('/e/cands/' + c.id); out.push((await ask('哪几条还没有材料证明')).replace(/\s+/g, '').slice(0, 26)); return out.join(' | '); });
await step('设置：改模板、切提醒；消息页', async () => { await T.as('hr', '/e/set'); await T.type(T.qa('.page textarea')[0], '{name}同学：邀请你参加「{job}」的 AI 面试，{dl}前完成。'); must(/邀请你参加/.test(E().tmpl.invite), '模板没存'); await T.go('/e/msg'); must(T.qa('.msgrow').length >= 2, '消息页是空的'); });
await step('HR 与用人负责人逐页检查', async () => { const bad = []; for (const role of ['hr', 'mgr']) { await T.as(role, '/e/home'); for (const p of ['/e/home', '/e/jobs', '/e/jobs/j1', '/e/jobs/j2', '/e/cands', '/e/cands?job=j3', '/e/cands?job=j1&stage=out', '/e/iv', '/e/iv?tab=todo', '/e/iv?tab=bank', '/e/talent', '/e/talent?tab=req', '/e/talent?tab=pool', '/e/data', '/e/data?job=j3', '/e/data?tab=review', '/e/msg', '/e/set'].concat(E().cands.slice(0, 26).map(c => '/e/cands/' + c.id))) { await T.go(p); if (T.err() || /undefined|NaN|\[object/.test(document.body.innerText)) bad.push(role + p + ' ' + (T.err() || (document.body.innerText.match(/.{14}(undefined|NaN|\[object).{14}/) || [''])[0])); } } must(!bad.length, bad.slice(0, 6).join(' ; ')); return ['hr', 'mgr'].map(r => r + '=' + L.eTodos(r).length).join(' '); });
return { ok: !log.some(x => x[0] === '✗'), steps: log };
