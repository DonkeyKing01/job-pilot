// 抓一组中间状态的截图：面试对话、报告、弹窗、抽屉、菜单、助手对话、企业端各角色。
const S = () => JP.S, L = JP.L, A = JP.A, out = [];
const ask = async text => { JP.openAsst(); await T.sleep(120); await T.type('.asst .ask textarea', text); T.q('.asst .send').click(); await T.sleep(200); await T.idle(); };
const shot = async n => { await T.sleep(250); await T.shot(n); out.push(n); };

await T.as('seeker', '/s/apps/a9/resume');
await ask('帮我找这句话的材料');
await shot('01_resume_asst_found');
await T.click('用这份材料'); await T.sleep(400);
await shot('02_resume_asst_fix');
await T.click('按材料改'); await T.sleep(300);
await T.click('版本记录'); await shot('03_versions_drawer'); JP.closeAll();
T.q('.rs-b .ev.ok').click(); await T.sleep(300); await shot('04_src_drawer'); JP.closeAll();
await T.go('/s/apps/a9'); await shot('05_ws_overview_stale');
await T.go('/s/apps/a9/resume'); await T.click('全部采纳'); await T.click('定稿'); await shot('06_lock_confirm');
await T.click('定稿', T.q('.modal')); await T.sleep(400); await shot('07_submit_ready');
await T.click('预览对方看到的样子'); await shot('08_preview_modal'); JP.closeAll();
await T.click('确认投递'); await shot('09_submit_confirm'); await T.click('确认投递', T.q('.modal')); await T.sleep(400);
await shot('10_submitted'); await T.go('/s/apps/a9'); await shot('11_ws_overview_sent');

// 模拟面试间
await T.go('/s/apps/a3/prep'); await T.click('开始');
const mid = location.hash.split('/').pop();
await T.click('进入面试'); await shot('12_mock_q1');
const submitMock = async (beforeSubmit) => {
  const m = JP.IV.mock(mid), q = m.qs[m.cur];
  const answer = JP.IV.isWarmup(q) ? '我准备了目标岗位需要的项目经历。' : JP.IV.prepared(m);
  await T.type('#practice-answer', answer);
  if (beforeSubmit) await shot(beforeSubmit);
  await T.click(m.cur === m.qs.length - 1 ? '提交并查看报告' : '提交回答');
};
for (let i = 0; i < 3; i++) await submitMock(i === 2 ? '13_mock_typed' : '');
await T.click('看提示'); await shot('14_mock_hint');
let g = 0; while (!JP.IV.mock(mid).done && g++ < 30) await submitMock();
await shot('15_mock_report');

// 首页的菜单、职位页、入口
await T.go('/s/home'); T.q('.rail .who').click(); await shot('16_account_menu'); JP.closeAll();
await T.go('/s/resume/exp/p1'); await shot('17a_exp_after_evidence');
await T.go('/s/resume/exp/i1'); await T.click('补材料'); await shot('17_evidence_modal'); JP.closeAll();
await T.go('/s/resume/import/b1'); await shot('18_import');
await T.go('/s/iv/formal/a9'); await shot('19_formal_none');

// 企业端
const cid = L.candOfApp('a9').id;
await T.as('hr', '/e/cands/' + cid); await shot('20_hr_cand_me');
T.q('.cbul .ev.ok').click(); await T.sleep(300); await shot('21_hr_cand_src'); JP.closeAll();
await T.click('通过，转给用人经理');
await T.as('mgr', '/e/cands/' + cid); await T.click('安排AI面试'); await shot('22_mgr_ai_modal'); await T.click('安排', T.q('.modal')); await T.sleep(300);
await T.as('itv', '/e/iv/plan/' + cid); await shot('23_itv_plan'); await T.click('确认方案'); await T.sleep(300);
await T.as('hr', '/e/cands/' + cid); await T.click('发面试邀请'); await shot('24_hr_invite_modal'); await T.click('确认发送', T.q('.modal')); await T.sleep(300);
await T.as('seeker', '/s/home'); await shot('25_seeker_home_invite');
await T.go('/s/iv/formal/a9'); await shot('26_formal_gate');
T.q('.chk input').click(); await T.sleep(100); await T.click('开始面试'); await T.sleep(1200);
const fid = location.hash.split('/').pop(); await shot('27_formal_q1');
g = 0; while (!JP.IV.mock(fid).done && g++ < 20) { const m = JP.IV.mock(fid); await T.type('.iv-f textarea', JP.IV.prepared(m)); T.q('.iv-f .send').click(); await T.sleep(1000); }
await T.sleep(500); await shot('28_formal_done');
await T.as('itv', '/e/iv/report/' + cid); await shot('29_itv_report'); await T.click('复核完成');
await T.as('mgr', '/e/cands/' + cid); await shot('30_mgr_decide'); await T.click('进入二面'); await shot('31_mgr_decide_modal'); await T.click('确认', T.q('.modal')); await T.sleep(300);
await T.as('hr', '/e/cands/' + cid); await T.click('发通知并给出可选时间'); await shot('32_hr_notice_modal'); await T.click('确认发送', T.q('.modal')); await T.sleep(300);
await T.as('seeker', '/s/apps/a9/review'); await shot('33_seeker_feedback');
await T.go('/s/apps/a9/prep'); await shot('34_seeker_slots');
await T.as('hr', '/e/home'); await shot('35_hr_home');
await T.as('itv', '/e/home'); await shot('36_itv_home');
await T.go('/e/iv?tab=bank'); await shot('37_bank');
await T.as('hr', '/e/talent'); await T.click('查看', T.qa('article.card')[0]); await shot('38_talent_drawer'); JP.closeAll();
await T.go('/e/jobs/j1'); await shot('39_e_job');
await T.go('/e/set'); await shot('40_e_set');
return out.length + ' shots';
