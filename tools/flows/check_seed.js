// 初始数据自查：候选人时间线先后、工作日、和职位发布时间的关系；收藏、偏好、动态里的数字。
const S = JP.S, L = JP.L, out = { bad: [], cands: [], misc: {} };
const NOW = new Date(2026, 11, 2, 21, 40), D = JP.D;
const wd = d => D(d).getDay() % 6 !== 0, mins = d => D(d).getHours() * 60 + D(d).getMinutes();
const workOk = d => wd(d) && mins(d) >= 570 && mins(d) <= 1110;
const posted = { j1: '2026-11-18T09:30', j3: '2026-11-20T11:00' };
S.ent.cands.forEach(c => {
  const bad = m => out.bad.push(c.id + ' ' + c.name + ': ' + m);
  // 时间线：hist 升序，全部不晚于现在
  for (let i = 1; i < c.hist.length; i++) if (c.hist[i].at <= c.hist[i - 1].at) bad('hist 顺序 ' + c.hist[i - 1].s + ' ' + c.hist[i - 1].at + ' >= ' + c.hist[i].s + ' ' + c.hist[i].at);
  c.hist.forEach((h, i) => { if (D(h.at) > NOW) bad('hist 在未来 ' + h.s); if (i && !workOk(h.at)) bad('hist 非上班时间 ' + h.s + ' ' + h.at); });
  if (c.at < posted[c.jobId]) bad('投递早于职位发布 ' + c.at);
  (c.acts || []).forEach(a => { if (D(a.at) > NOW) bad('act 在未来 ' + a.t); if (!workOk(a.at)) bad('act 非上班时间 ' + a.at + ' ' + a.t); });
  const acts = (c.acts || []).slice(); for (let i = 1; i < acts.length; i++) if (acts[i].at < acts[i - 1].at) bad('acts 顺序 ' + acts[i - 1].t + ' ' + acts[i - 1].at + ' > ' + acts[i].t + ' ' + acts[i].at);
  if (c.iv) {
    const iv = c.iv;
    if (iv.plan.ok && iv.plan.at < c.hist.find(h => h.s === 'ai').at) bad('方案确认早于安排');
    if (iv.invite) { if (iv.invite.at < iv.plan.at) bad('邀请早于方案确认'); if (!workOk(iv.invite.at)) bad('邀请非上班时间'); }
    if (iv.done) { if (iv.done.at <= iv.invite.at) bad('作答早于邀请'); if (iv.done.at > iv.invite.dl) bad('作答晚于期限'); if (D(iv.done.at) > NOW) bad('作答在未来'); const h = D(iv.done.at).getHours(); if (h < 8) bad('作答在凌晨 ' + iv.done.at); }
    if (iv.report && iv.report.reviewed) { if (iv.report.reviewed.at <= iv.done.at) bad('复核早于作答'); }
    if (iv.report && iv.report.items.length !== iv.plan.qs.length) bad('报告题数和方案不一致');
  }
  [['r2', '二面'], ['hrIv', 'HR 面']].forEach(x => { const v = c[x[0]]; if (!v || !v.at) return; if (!wd(v.at)) bad(x[1] + '在周末 ' + v.at); if (![0, 30].includes(D(v.at).getMinutes())) bad(x[1] + '不在整点半点 ' + v.at); const hh = D(v.at).getHours(); if (hh < 10 || hh > 17) bad(x[1] + '时间不合理 ' + v.at); if (v.eval && v.eval.at <= v.at) bad(x[1] + '评价早于面试'); if (v.eval && D(v.eval.at) > NOW) bad(x[1] + '评价在未来'); if (!v.eval && D(v.at) < NOW && c.sub !== 'eval') bad(x[1] + '已面完但 sub=' + c.sub); });
  if (c.out) { if (c.out.at <= c.hist[c.hist.length - 1].at) bad('淘汰早于进入该环节'); if (c.out.notice.sent && c.out.notice.sent <= c.out.at) bad('通知早于决定'); if (c.out.notice.sent && !workOk(c.out.notice.sent)) bad('通知非上班时间'); if (c.out.stage === 'r2' && !(c.r2 && c.r2.eval)) bad('二面淘汰没有评价'); if (c.out.stage === 'ai' && !(c.iv && c.iv.report && c.iv.report.reviewed)) bad('AI 面试淘汰没有报告'); }
  if (c.offer && c.offer.st === 'sent' && c.offer.at <= c.hist[c.hist.length - 1].at) bad('Offer 早于决定');
  const t = L.candTurn(c), sum = L.matchSum(L.candMatch(c));
  out.cands.push([c.id, c.name, c.sch + (c.tier ? '/' + c.tier : ''), c.deg, c.grad, c.src, c.stage + (c.sub ? '/' + c.sub : ''), '投 ' + c.at.slice(5), t.who + ':' + t.t, sum.ok + '/' + sum.self + '/' + sum.check + '/' + sum.none, c.out ? c.out.stage + ' ' + c.out.reason + ' 决定 ' + c.out.at.slice(5) + ' 通知 ' + (c.out.notice.sent || '未发').slice(5) : '', c.iv ? 'AI:' + c.iv.keys.join(',') + (c.iv.invite ? ' 邀 ' + c.iv.invite.at.slice(5) : '') + (c.iv.done ? ' 答 ' + c.iv.done.at.slice(5) : '') + (c.iv.report && c.iv.report.reviewed ? ' 核 ' + c.iv.report.reviewed.at.slice(5) + ' [' + c.iv.report.items.map(i => i.key + i.ai + '>' + i.score).join(' ') + ']' : '') : '', c.r2 ? '二面 ' + (c.r2.at || '未定').slice(5) + (c.r2.eval ? ' 评 ' + c.r2.eval.at.slice(5) : '') : '', c.hrIv ? 'HR ' + (c.hrIv.at || '未定').slice(5) : '', c.offer ? 'Offer ' + c.offer.st + ' ' + (c.offer.at || '').slice(5) + ' 答复 ' + (c.offer.reply || '').slice(5) : '', c.hard.map(h => h.k + ':' + h.have + (h.pass ? '' : '✗')).join(' ')].filter(Boolean).join(' | '));
});
out.misc.fav = S.fav.map(id => { const v = L.jobView(L.job(id)); return id + ' ' + L.jobName(v.job) + ' [' + v.co.ind + ' ' + v.job.wk + ' ' + v.job.pay + '] pass=' + v.pass + ' hits=' + v.hits.join('/'); });
out.misc.skip = S.skip.map(id => { const v = L.jobView(L.job(id)); return id + ' ' + L.jobName(v.job) + ' [' + v.job.wk + '] pass=' + v.pass; });
out.misc.prefs = S.prefs.map(p => p.t + ' ← ' + p.from + ' (' + p.st + ')');
out.misc.log = S.log.map(x => x.at.slice(5) + ' ' + x.t);
out.misc.todos = L.todosOpen().map(t => t.small + ' | ' + t.title + ' | ' + (t.dueT || ''));
out.misc.sets = Object.keys(L.appSets()).map(k => k + '=' + L.appSets()[k].length).join(' ');
out.misc.jobs = '在招 ' + L.jobsOpen().length + ' 符合 ' + L.jobsPass().length + ' 推荐 ' + L.jobsRec().length + ' 今天新增 ' + L.jobsOpen().filter(v => v.isNew).length;
out.misc.rec = L.jobsRec().map(v => L.jobName(v.job) + ' [' + v.co.ind + ' ' + v.job.city + ' ' + L.payText(v.job) + ' ' + v.job.wk + '] ' + Math.round(v.score) + ' ' + v.hits.join('/') + ' | gaps ' + v.gaps.join('/') + ' | unk ' + v.unk.join('/'));
out.misc.treqs = S.ent.treqs.map(q => { const t = L.talent(q.tid); return q.id + ' ' + q.tid + ' ' + t.name + ' ' + t.grad + ' ' + t.dir + ' lv' + t.level + ' ' + q.st; });
out.misc.pool = S.ent.pool.map(q => { const t = L.talent(q.tid); return q.tid + ' ' + t.name + ' ' + t.grad + ' ' + t.dir + ' ' + q.tags.join('/') + ' ' + q.note; });
out.misc.tinv = S.ent.tinv.map(q => q.tid);
out.misc.emsgs = S.ent.msgs.map(m => m.at.slice(5) + ' ' + m.from + ' ' + m.t);
out.misc.eTodos = ['hr', 'mgr', 'itv'].map(r => r + ': ' + L.eTodos(r).map(t => t.t + (t.sub ? '（' + t.sub + '）' : '')).join('；'));
out.misc.funnel = ['j1', 'j3'].map(j => j + ': ' + L.funnel(j).map(r => r.t + ' ' + r.n + '/' + r.now + '/' + r.pass + ' ' + r.days.toFixed(1) + '天').join('，'));
out.misc.tail = Object.keys(JP.COS).filter(k => k[0] === 't').map(k => JP.COS[k].name + ':' + JP.COS[k].ind).join(' ');
out.misc.c17 = (() => { const c = S.ent.cands.find(x => x.out && !x.out.notice.sent); return c ? { name: c.name, reason: c.out.reason, draft: c.out.notice.draft, note: c.iv.report.note, fb: JP.A.fbOf(c), acts: c.acts.map(a => a.at.slice(5) + ' ' + L.who(a.by) + ' ' + a.t) } : null; })();
out.misc.c12 = (() => { const c = S.ent.cands.find(x => x.stage === 'offer'); return c ? c.acts.map(a => a.at.slice(5) + ' ' + L.who(a.by) + ' ' + a.t) : null; })();
return out;
