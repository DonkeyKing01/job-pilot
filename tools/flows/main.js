JP.setView('classic');
// 主线流程：小刘投澄明支付，从确认简历修改一直走到接受 Offer，两端交替操作，全部通过界面上的按钮完成。
// 每一步之后核对另一端的数据有没有跟着变。返回 {ok, steps, fail}。
const log = [], S = () => JP.S, app = () => JP.L.app('a9'), cand = () => JP.L.candOfApp('a9');
const step = async (name, fn) => { try { const r = await fn(); log.push('✓ ' + name + (r ? ' → ' + r : '')); } catch (e) { log.push('✗ ' + name + ' :: ' + e.message + (T.err() ? ' | page: ' + T.err() : '')); throw e; } };
const must = (c, m) => { if (!c) throw new Error('断言失败：' + m); };
const modalOk = async text => { const m = T.q('.modal'); must(m, '没有弹窗（' + text + '）'); await T.click(text, m); };
try {
  // ── 求职者：确认修改、定稿、投递 ──
  await step('首页有 7 件待办', async () => { await T.as('seeker', '/s/home'); const n = JP.L.todosOpen().length; must(n === 7, '待办数 ' + n); return n; });
  await step('匹配分析 3/2/1', async () => { const s = JP.L.matchSum(JP.L.matchOf(JP.L.job('j1'), JP.L.myClaims())); must(s.ok === 3 && s.self === 2 && s.check === 1, JSON.stringify(s)); return JSON.stringify(s); });
  await step('简历：让助手找材料', async () => { await T.go('/s/apps/a9/resume'); await T.click('查找材料'); await T.idle(); must(T.has('关联材料'), '没出现材料'); await T.click('关联材料'); await T.sleep(300); must(JP.L.claim('c13').c.ev === 'ok', 'c13 仍无材料'); await T.click('采纳修改'); await T.sleep(200); must(/213/.test(JP.L.claim('c13').c.text), '没按材料改'); return JP.L.claim('c13').c.text; });
  await step('匹配变成 4/1/1，读取与匹配 JD 提示经历更新', async () => {
    const s = JP.L.matchSum(JP.L.matchOf(JP.L.job('j1'), JP.L.myClaims()));
    must(s.ok === 4 && s.self === 1 && s.check === 1, JSON.stringify(s));
    must(JP.L.wsStale(app()), '没有标有变化');
    await T.go('/s/apps/a9');
    must(T.q('.ad-apps .ad-item.on')?.textContent.includes('置顶 · 待投递') && T.q('.ad-finished-resume'), '待投递岗位未置顶或缺少完整简历');
    await T.click('读取与匹配 JD', T.q('.ad-flow'));
    must(location.hash.includes('/a9/match') && T.q('.ad-result .banner')?.textContent.includes('项目经历有更新'), '匹配分析没有更新提示');
    must(T.has('核对简历'), '匹配页没有提示');
    await T.click('标记已读', T.q('.ad-result'));
    must(!JP.L.wsStale(app()) && !T.q('.ad-result .banner.coral'), '确认后仍标着有变化');
  });
  await step('核对整份简历，采纳修改并定稿', async () => {
    await T.click('生成定制简历', T.q('.ad-flow'));
    const r = JP.L.resume(app().resume), paper = T.q('.ad-finished-resume');
    const edits = r.pending.filter(p => p.after), moves = r.pending.filter(p => p.kind === 'move');
    const expected = p => p.c ? JP.L.claim(p.c).c.text : p.after;
    must(!r.locked && edits.length && edits.every(p => paper?.textContent.includes(expected(p))), '预览没有展示待定稿的修改');
    must(r.items.every(it => paper.textContent.includes(JP.L.exp(it.exp).name)), '简历经历不完整');
    const preview = [...paper.querySelectorAll('section')].map(section => ({
      name: section.querySelector('h3').textContent,
      bullets: [...section.querySelectorAll('li')].map(li => li.textContent)
    }));
    await T.click('确认定稿', T.q('.ad-result'));
    const final = JP.L.resume(app().resume);
    must(!final.pending.length && edits.every(p => final.items.some(it => it.bullets.some(b => b.id === p.bid && b.t === expected(p)))), '修改未全部采纳');
    must(moves.every(p => final.items[p.to]?.exp === p.exp), '经历排序未更新');
    must(final.locked, '未定稿');
    const locked = final.items.map(it => ({
      name: JP.L.exp(it.exp).name,
      bullets: it.bullets.map(b => b.t)
    }));
    must(JSON.stringify(preview) === JSON.stringify(locked), '预览和定稿的经历顺序或内容不一致');
    must(location.hash.includes('/submit') && app().st === 'prep' && app().at < 0, '应先核对投递 ' + location.hash);
  });
  await step('预览对方看到的样子', async () => { await T.click('预览企业视角'); must(T.q('.modal .cbul'), '预览里没有简历'); JP.close(); await T.sleep(100); });
  await step('确认投递', async () => { await T.click('确认投递'); await modalOk('确认投递'); await T.sleep(300); must(app().at === 0, 'app.at=' + app().at); must(cand() && cand().stage === 'screen', '企业端没有候选人'); return cand().id; });
  const cid = cand().id;
  // ── HR 初筛 ──
  await step('HR 看到新投递并通过初筛', async () => { await T.as('hr', '/e/home'); must(T.has('投递了「支付核心后端（校招）」') && S().ent.msgs[0].from === '刘一航', '候选人动态里没有这次投递'); await T.go('/e/cands?job=j1&stage=screen'); must(T.has('刘一航'), '列表里没有刘一航'); await T.go('/e/cands/' + cid); must(T.has('支付结算部') || T.has('云岫科技'), '详情里没有简历'); must(T.has('联系方式在发出面试邀请后显示'), '联系方式不该提前显示'); must(S().vis.log[0].co === '澄明支付', '查看记录没写'); await T.click('通过初筛'); must(cand().stage === 'mgr', cand().stage); must(app().at === 1, '求职者端没变成简历筛选'); });
  // ── 用人负责人安排 AI 面试 ──
  await step('用人负责人安排 AI 面试', async () => { await T.as('mgr', '/e/cands/' + cid); await T.click('安排 AI 面试'); await modalOk('安排'); must(cand().stage === 'ai' && cand().sub === 'plan', cand().stage + '/' + cand().sub); return cand().iv.keys.join(','); });
  await step('用人负责人确认方案', async () => { await T.as('mgr', '/e/iv/plan/' + cid); must(T.qa('.card .num').length >= 2, '方案里没有题'); await T.click('确认方案'); await T.sleep(200); must(cand().sub === 'invite', cand().sub); });
  await step('HR 发面试邀请', async () => { await T.as('hr', '/e/cands/' + cid); await T.click('发面试邀请'); await modalOk('确认发送'); must(cand().sub === 'invited', cand().sub); must(app().invite && app().invite.kind === 'ai' && app().invite.st === 'open', '求职者端没有邀请'); must(app().at === 2, 'app.at=' + app().at); must(T.has('138****2718'), '发出邀请后应显示联系方式'); });
  // ── 求职者参加 AI 面试 ──
  await step('求职者首页出现面试邀请', async () => { await T.as('seeker', '/s/home'); must(T.has('AI 面试'), '首页没有邀请'); must(JP.L.todosOpen().some(t => t.type === 'invite'), '待办里没有邀请'); });
  await step('参加 AI 面试', async () => { await T.go('/s/iv/formal/a9'); const cb = T.q('.chk input'); cb.click(); await T.sleep(100); await T.click('开始面试'); await T.sleep(400); must(location.hash.includes('/s/iv/mock/'), location.hash); const mid = location.hash.split('/').pop(); let guard = 0;
    while (!JP.IV.mock(mid).done && guard++ < 30) { await T.sleep(900); const m = JP.IV.mock(mid); if (m.done) break; await T.type('.iv-f textarea', JP.IV.prepared(m)); T.q('.iv-f .send').click(); await T.sleep(200); }
    must(JP.IV.mock(mid).done, '面试没结束'); await T.sleep(400); must(cand().sub === 'report' && cand().iv.report, '企业端没有报告'); must(app().st === 'wait', 'app.st=' + app().st); return cand().iv.report.items.map(i => i.key + ':' + i.g + ':' + i.ai).join(' '); });
  await step('用人负责人复核报告', async () => { await T.as('mgr', '/e/iv/report/' + cid); must(T.qa('.quote').length >= 2, '报告里没有回答原话'); await T.click('复核完成'); must(cand().sub === 'decide', cand().sub); });
  await step('HR 提醒用人负责人，对方的待办里看得到', async () => { await T.as('hr', '/e/cands/' + cid); await T.click('提醒陈屹'); must(cand().remind && cand().remind.to === 'mgr', '没记下提醒'); must(T.has('已提醒'), '提醒后按钮没变'); await T.as('mgr', '/e/home'); must(T.has('周岚提醒你处理'), '用人负责人的待办里没有提醒'); });
  await step('用人负责人决定进入二面', async () => { await T.as('mgr', '/e/cands/' + cid); await T.click('进入二面'); await modalOk('确认'); must(cand().stage === 'r2' && cand().sub === 'notify', cand().stage + '/' + cand().sub); must(app().at === 2, '通知发出前求职者不该看到'); });
  await step('HR 发通过通知', async () => { await T.as('hr', '/e/cands/' + cid); await T.click('发通知并给出可选时间'); must(T.qa('.modal input[type=datetime-local]').length === 3, '没有 3 个时间'); await modalOk('确认发送'); must(cand().sub === 'slot', cand().sub); must(app().at === 3 && app().invite.kind === 'slots', '求职者端没更新'); must((app().ws.feedback || []).length === 1, '没有反馈'); });
  await step('求职者选二面时间并看反馈', async () => { await T.as('seeker', '/s/home'); const t = JP.L.todosOpen().find(x => x.type === 'invite'); must(t, '没有选时间的待办'); const card = T.qa('.card.q').find(x => x.textContent.includes('澄明支付') && /\d{2}:\d{2}/.test(x.textContent)); must(card, '没有澄明支付选时间的卡片'); const b = [...card.querySelectorAll('.btn')].find(x => /\d{2}:\d{2}/.test(x.textContent)); must(b, '没有时间按钮'); b.click(); await T.sleep(300); must(app().ev && app().ev.t === '二面', '日程没写'); must(cand().r2.at === app().ev.at && cand().sub === '', '企业端没同步'); await T.go('/s/apps/a9/review'); must(T.has('企业的反馈'), '复盘页没有反馈'); });
  await step('用人负责人填写二面评价', async () => { await T.as('mgr', '/e/cands/' + cid); await T.click('面试已结束，填写评价'); T.qa('.modal .score button')[3].click(); await T.sleep(80); await T.type('.modal textarea', '方案讲得清楚，问到异常情况也有考虑。'); await modalOk('提交评价'); must(cand().sub === 'decide', cand().sub); });
  await step('用人负责人决定进入 HR 面，HR 发通知，求职者选时间', async () => { await T.as('mgr', '/e/cands/' + cid); await T.click('进入 HR 面'); await modalOk('确认'); must(cand().stage === 'hr', cand().stage); await T.as('hr', '/e/cands/' + cid); await T.click('发通知并给出可选时间'); await modalOk('确认发送'); must(app().at === 4, 'app.at=' + app().at); const fbs = app().ws.feedback || [], f2 = fbs[fbs.length - 1]; must(fbs.length === 2 && f2.round === '二面' && f2.good.length === 1 && /Go/.test(f2.good[0]), '二面的反馈应该来自二面评价 ' + JSON.stringify(f2)); JP.A.slotPick('a9', app().invite.slots[2]); await T.sleep(200); must(cand().hrIv.at, 'HR 面时间没同步'); });
  await step('HR 填评价，用人负责人确认录用', async () => { await T.as('hr', '/e/cands/' + cid); await T.click('面试已结束，填写评价'); await T.type('.modal textarea', '意向明确，到岗时间没问题。'); await modalOk('提交评价'); must(cand().sub === 'decide', cand().sub); await T.as('mgr', '/e/cands/' + cid); await T.click('进入 Offer 环节'); await modalOk('确认'); must(cand().stage === 'offer' && cand().sub === 'draft', cand().stage + '/' + cand().sub); await T.as('hr', '/e/cands/' + cid); });
  await step('HR 发 Offer', async () => { await T.click('填写并发出 Offer'); await modalOk('确认发出'); must(cand().sub === 'sent', cand().sub); must(app().st === 'offer' && app().offer && app().offer.year > 30, JSON.stringify(app().offer)); return app().offer.month + ' × ' + app().offer.n + ' = ' + app().offer.year; });
  await step('求职者在 Offer 对比里看到 3 个并接受', async () => { await T.as('seeker', '/s/apps/offers'); must(T.qa('table.offer thead th').length === 4, 'Offer 列数 ' + T.qa('table.offer thead th').length); const idx = T.qa('table.offer thead th').findIndex(th => th.textContent.includes('澄明支付')); must(idx > 0, '表头里没有澄明支付'); const col = T.qa('table.offer tbody tr').pop().children[idx]; await T.click('接受', col); await modalOk('确认接受'); must(app().offer.ans === 'yes', '没接受'); must(cand().stage === 'hired', cand().stage); });
  await step('企业端数据页能打开', async () => { await T.as('mgr', '/e/data'); must(!T.err(), T.err()); const f = JP.L.funnel('j1'); return f.map(r => r.t + r.n).join(' '); });
  return { ok: true, steps: log };
} catch (e) { return { ok: false, steps: log, hash: location.hash }; }
