/* JobPilot 原型 · 面试引擎：出题、追问、评价、生成报告。
   模拟面试（练习，只有自己能看）和企业的 AI 面试（正式，结果对企业可见）用同一套对话逻辑，题目来源不同。 */
(function () {
  'use strict';
  const JP = window.JP, L = JP.L;
  const IV = (JP.IV = {});
  const S = () => JP.S;
  IV.sizes = [['3', '3 道岗位题'], ['5', '5 道岗位题'], ['all', '全部要求']];
  const opening = { key: 'ivIntro', claim: '', q: '你好，先请你用一分钟做个自我介绍。可以说说你最近做过的项目，以及你为什么想做这个岗位。', f: [] };
  const closing = { key: 'ivClose', claim: '', q: '我的问题问完了。你还有什么想了解这个岗位或团队的吗？', f: [] };
  IV.isWarmup = q => q.key === opening.key || q.key === closing.key;
  IV.topic = q => q.key === opening.key ? '自我介绍' : q.key === closing.key ? '自由提问' : JP.SK[q.key];
  IV.answered = q => q.turns.some(t => t.a && t.a.trim());
  const RANK = { miss: 0, weak: 1, good: 2 };
  const VAGUE = /记不清|记不太清|忘了|不太清楚|大概|应该是|可能是|好像|差不多/g;
  const kwOf = key => ((JP.QB[key] || [])[0] || { kw: ['我'] }).kw;

  /* 评价一段回答。依据都是能指给用户看的：长短、有没有数字、有没有说本人做了什么、有没有含糊的说法。 */
  IV.grade = (key, text) => {
    const t = String(text || '').trim(), len = t.replace(/\s/g, '').length;
    if (len < 12) return { g: 'miss', why: [len ? '回答太短，没有展开' : '这道题跳过了'] };
    const hits = kwOf(key).filter(k => t.includes(k)).length, vague = Array.from(new Set(t.match(VAGUE) || []));
    const hasNum = /\d/.test(t), hasI = /我(?!们)/.test(t), needNum = key === 'perf' || key === 'sql';
    const score = (len >= 40 ? 1 : 0) + (hits >= 2 ? 1 : 0) + (hasI ? 1 : 0) + (hasNum ? 1 : 0) - (vague.length ? 2 : 0);
    const g = score >= 3 ? 'good' : score >= 1 || len >= 20 ? 'weak' : 'miss', why = [];
    if (g === 'good') { if (hasNum) why.push('有具体数字'); if (hits >= 2) why.push('讲到了关键做法'); if (hasI) why.push('说清了你本人做的事'); }
    else { if (vague.length) why.push('有「' + vague.slice(0, 2).join('」「') + '」这类说法'); if (!hasNum && needNum) why.push('没有给出具体数字'); if (!hasI) why.push('看不出你本人做了什么'); if (hits < 2) why.push('没有讲到关键的做法'); if (len < 40) why.push('回答偏短，没有展开'); }
    return { g, why: why.slice(0, 3) };
  };
  IV.qGrade = q => (q.turns.length ? q.turns.reduce((m, t) => (RANK[t.g] < RANK[m] ? t.g : m), 'good') : 'miss');
  IV.practiceGrade = q => IV.qGrade({ turns: q.turns.filter(t => t.a && t.a.trim()) });
  IV.sum = m => {
    const o = { good: 0, weak: 0, miss: 0, unanswered: 0 };
    m.qs.forEach(q => {
      if (!IV.isWarmup(q)) o[IV.answered(q) ? IV.practiceGrade(q) : 'unanswered']++;
    });
    return o;
  };

  /* 出题：先问简历里对应任职要求的经历，再从题库补 */
  IV.build = (app, n) => {
    const job = L.job(app.jobId), r = L.resume(app.resume), rows = r ? L.resumeCover(r, job) : L.matchOf(job, L.myClaims());
    const order = rows.slice().sort((a, b) => ({ self: 0, check: 1, none: 2, ok: 3 })[a.st] - ({ self: 0, check: 1, none: 2, ok: 3 })[b.st] || b.req.w - a.req.w);
    const out = [];
    order.forEach(row => {
      if (out.length >= n) return;
      const key = row.req.key, bank = (JP.QB[key] || JP.QB.go)[0], hit = row.hit[0];
      const cid = hit ? (hit.c !== undefined ? hit.c || '' : hit.id) : '';
      const lead = hit && row.st === 'self' ? '简历上写了「' + hit.text.replace(/。$/, '') + '」。' : '';
      out.push({ key, claim: cid, q: lead + bank.q, f: bank.f.slice(0, 2), turns: [] });
    });
    return out;
  };
  IV.start = (appId, o) => {
    const id = JP.uid('m'); o = o || {};
    JP.set(s => {
      JP.tick(1);
      const a = L.app(appId), c = o.formal ? L.candOfApp(appId) : null;
      let qs;
      if (c) {
        qs = c.iv.plan.qs.map(x => ({ key: x.key, claim: x.cid || '', q: x.q, f: (x.f || []).slice(0, 2), turns: [] }));
      } else if (o.retry) {
        qs = [Object.assign({}, o.retry, { turns: [], skipped: false })];
      } else {
        const questions = IV.build(a, o.n === 'all' ? Infinity : Number(o.n) || 5);
        qs = [{ ...opening, turns: [] }, ...questions, { ...closing, turns: [] }];
      }
      s.mocks.push({ id, appId, kind: c ? 'formal' : 'mock', round: c ? 'AI 面试' : (a.at >= 0 && a.st !== 'end' ? L.appInfo(a).stage : '一面'), at: JP.stamp(), done: false, dur: 0, qs, cur: 0, ask: qs[0].q, fo: 0, tips: [] });
    });
    return id;
  };
  IV.mock = id => JP.by(S().mocks, id);
  /* 追问：先看回答本身缺什么，再用题目自带的追问 */
  const follow = (q, text, fo) => {
    const t = text.trim(), len = t.replace(/\s/g, '').length;
    if (fo === 0) {
      if (len < 25) return '能展开讲讲吗？当时的情况、你做了什么、结果怎样。';
      if (/我们/.test(t) && !/我(?!们)/.test(t)) return '这里面哪部分是你本人做的？';
      if ((q.key === 'perf' || q.key === 'sql') && !/\d/.test(t)) return '有具体的数字吗？优化前后分别是多少？';
    }
    return q.f[fo] || '';
  };
  IV.answer = (id, text) => JP.set(s => {
    JP.tick(3);
    const m = IV.mock(id), q = m && m.qs[m.cur]; if (!m || m.done || !q) return;
    const ev = IV.isWarmup(q) ? { g: 'good', why: [] } : IV.grade(q.key, text);
    q.turns.push({ q: m.ask, a: text.trim(), g: ev.g, why: ev.why });
    const next = text.trim() && m.fo < 2 && !IV.isWarmup(q) ? follow(q, text, m.fo) : '';
    if (next) { m.ask = next; m.fo++; return; }
    m.cur++; m.fo = 0; m.ask = m.qs[m.cur] ? m.qs[m.cur].q : '';
    if (!m.ask) finish(s, m);
  });
  IV.finish = id => JP.set(s => { const m = IV.mock(id); if (m && !m.done) { JP.tick(1); finish(s, m); } });
  const finish = (s, m) => {
    m.done = true; m.ask = ''; m.dur = Math.max(4, JP.sum(m.qs, q => q.turns.length) * 3 + 2);
    m.qs.forEach(q => { if (!q.turns.length) q.skipped = true; });
    const a = L.app(m.appId);
    if (m.kind === 'mock') {
      m.tips = tipsOf(m);
      a.tl.push({ at: JP.stamp(), t: '做了一次模拟面试', src: 'sys' });
      s.log.unshift({ at: JP.stamp(), t: '模拟面试的报告整理好了，有 ' + m.tips.length + ' 条建议。', go: '/s/iv/report/' + m.id });
      return;
    }
    /* 【交接：正式 AI 面试的作答记录 → 企业端面试报告】 */
    const c = L.candOfApp(m.appId);
    if (c) {
      c.iv.done = { at: JP.stamp(), sid: m.id };
      c.iv.report = { at: JP.stamp(), sid: m.id, items: m.qs.map(q => { const g = IV.qGrade(q); return { key: q.key, q: q.q, quotes: q.turns.map(t => t.a).filter(Boolean), turns: JP.clone(q.turns), g, ai: g === 'good' ? 4 : g === 'weak' ? (q.turns.some(t => t.g === 'good') ? 3 : 2) : 1, score: null, note: '' }; }) };
      c.sub = 'report';
      s.ent.msgs.unshift({ id: JP.uid('em'), at: JP.stamp(), from: c.name, t: '完成了 AI 面试', cand: c.id });
    }
    if (a.invite) a.invite.st = 'done';
    a.st = 'wait'; a.since = JP.stamp().slice(0, 10); a.note = '';
    a.tl.push({ at: JP.stamp(), t: '完成 AI 面试，作答记录已提交给' + L.co(a.co).name, src: 'sync' }); a.upd = JP.stamp();
  };
  /* 报告里的改进建议：没讲清的题，能补材料的补材料，其余的再练 */
  const tipsOf = m => {
    const out = [], open = S().tasks.filter(k => !k.done);
    m.qs.forEach(q => {
      if (out.length >= 3 || IV.isWarmup(q) || !IV.answered(q) || IV.practiceGrade(q) === 'good') return;
      const x = q.claim ? L.claim(q.claim) : null, why = (q.turns.find(t => t.a && t.g !== 'good') || { why: [] }).why[0] || '这道题没有讲清';
      if (x && x.c.ev === 'self') { if (open.some(k => k.claim === x.c.id && k.kind === 'evidence') || out.some(o => o.claim === x.c.id)) return; out.push({ id: JP.uid('tp'), kind: 'evidence', t: '给「' + x.e.name + '」' + (q.key === 'perf' ? '补一份压测记录' : '这条经历补上材料'), why: why + '，这条经历目前只有本人描述。', claim: x.c.id, key: q.key }); }
      else out.push({ id: JP.uid('tp'), kind: 'practice', t: '把「' + JP.SK[q.key] + '」这道题再练一次', why: why + '。', key: q.key, claim: q.claim || '' });
    });
    return out;
  };
  IV.tipToTask = (mid, tid) => JP.set(s => { const m = IV.mock(mid), t = JP.by(m.tips, tid); if (!t || (t.task && JP.by(s.tasks, t.task))) return; const id = JP.uid('k'); s.tasks.unshift({ id, t: t.t, why: t.why, kind: t.kind, claim: t.claim || '', key: t.key || '', from: mid, at: JP.stamp(), done: false }); t.task = id; });
  /* 上一次同一个岗位的模拟面试，用来做两次对比 */
  IV.prev = m => S().mocks.filter(x => x.done && x.kind === 'mock' && x.appId === m.appId && x.at < m.at).sort((a, b) => b.at.localeCompare(a.at))[0];
  /* 回答框为空时按 Tab 填入的回答 */
  IV.prepared = m => {
    const q = m.qs[m.cur]; if (!q) return '';
    if (q.key === opening.key) {
      const a = L.app(m.appId);
      return a.ws?.intro?.trim() || (L.resume(a.resume) && JP.WS?.genIntro ? JP.WS.genIntro(a) : '面试官好，我是' + S().profile.name + '。我想先分享一段和这个岗位相关的项目经历。');
    }
    if (q.key === closing.key) return '请问加入团队后的前三个月，我会主要参与哪些项目？团队会如何评价这段时间的工作成果？';
    const own = q.claim ? JP.ANS_C[q.claim] : null, set = own || JP.ANS[q.key] || JP.ANS.other, x = q.claim ? L.claim(q.claim) : null, open = S().tasks.filter(k => !k.done);
    /* 正式面试按准备充分的情况答；练习时，没补材料、没练过的地方答得含糊，补了练了就答得清楚 */
    let strong = m.kind === 'formal';
    if (!strong) strong = q.key === 'perf' ? (own ? !open.some(k => k.claim === q.claim) : (x || L.claim('c13') || { c: {} }).c.ev === 'ok') : q.key === 'collab' ? !open.some(k => k.key === 'collab') : true;
    const arr = strong ? set.strong : set.weak;
    return arr[Math.min(q.turns.length, arr.length - 1)];
  };
  /* 面试准备：这个岗位面试时最可能被问到的点 */
  IV.focus = app => {
    const job = L.job(app.jobId), r = L.resume(app.resume), rows = r ? L.resumeCover(r, job) : L.matchOf(job, L.myClaims());
    /* 简历里没写到、但项目经历里其实有的，单独说明 */
    const have = key => L.myClaims().some(c => c.tags.some(t => L.keysOf(key).includes(t)));
    return rows.filter(x => x.st !== 'ok').map(x => ({ key: x.req.key, st: x.st, req: x.req, hit: x.hit[0],
      t: x.st === 'self' ? '简历上有相关的话，但没有材料。很可能被追问数据怎么来的、具体怎么做的。' : x.st === 'check' ? '这条靠面试核实。准备一件具体的事，说清分歧、你做了什么、结果怎样。' : have(x.req.key) ? '这版简历里没写到，但项目经历里有相关内容。被问到时可以讲那一段。' : '简历里没有相关经历。想好被问到时怎么回应，比如讲一段相近的经历。' }));
  };
})();
