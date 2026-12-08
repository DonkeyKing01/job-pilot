/* JobPilot 原型 · 读数据的逻辑：查找、匹配分析、待办、日程、统计。这里只读不写，写操作在 actions.js。 */
(function () {
  'use strict';
  const JP = window.JP;
  const L = (JP.L = {});
  const S = () => JP.S;

  /* 企业端的招聘环节。see 是求职者看到的叫法：初筛和用人经理筛选对外都叫简历筛选。 */
  JP.STG = {
    screen: { t: '简历初筛', who: 'hr', see: '简历筛选' }, mgr: { t: '用人经理筛选', who: 'mgr', see: '简历筛选' },
    ai: { t: 'AI 面试', who: 'itv', see: 'AI 面试' }, r2: { t: '二面', who: 'itv', see: '二面' }, hr: { t: 'HR 面', who: 'hr', see: 'HR 面' },
    offer: { t: 'Offer', who: 'hr', see: 'Offer' }, hired: { t: '已接受 Offer', see: 'Offer' }, out: { t: '已淘汰' }, quit: { t: '候选人已撤回' }
  };
  JP.STG_ORDER = ['screen', 'mgr', 'ai', 'r2', 'hr', 'offer'];
  /* 每个环节的去留由谁定：初筛是 HR，之后每一轮都是用人经理 */
  JP.STG_WHO = { screen: 'hr', mgr: 'mgr', ai: 'mgr', r2: 'mgr', hr: 'mgr', offer: 'hr' };
  JP.EV = {
    ok: { t: '有材料证明', ic: 'check' }, self: { t: '仅本人描述', ic: 'quotes' }, check: { t: '待面试核实', ic: 'question' },
    none: { t: '暂无相关经历', ic: 'minus' }, todo: { t: '待你确认', ic: 'hand-pointing' }
  };
  JP.SRC = { sync: '企业同步', mail: '邮箱识别', hand: '手动填写', sys: '助手', site: '官网查询' };
  JP.VF = { doc: '凭材料核实', both: '材料和面试都看', iv: '面试核实' };
  JP.GRADE = { good: { t: '讲清楚了', c: 'mint' }, weak: { t: '不够具体', c: 'lemon' }, miss: { t: '没答到点上', c: 'coral' } };
  const DEG = { '大专': 0, '本科': 1, '硕士': 2, '博士': 3 };

  /* 每次改数据后清空的缓存 */
  let memo = {}, memoRev = -1;
  L.memo = (k, fn) => { if (memoRev !== JP.rev) { memo = {}; memoRev = JP.rev; } return k in memo ? memo[k] : (memo[k] = fn()); };

  /* ── 查找 ───────────────────────────────────────────── */
  JP.JOBMAP = {};
  JP.JOBS.forEach(j => { JP.JOBMAP[j.id] = j; });
  L.job = id => JP.by(S().ent.jobs, id) || JP.JOBMAP[id] || JP.by(S().xjobs, id);
  L.co = id => JP.COS[id] || (S().xcos || {})[id] || { id, name: id, ch: '?', facts: [] };
  L.jobName = j => (j ? L.co(j.co).name + ' · ' + (j.short || j.title) : '');
  L.exp = id => JP.by(S().exps, id);
  L.claim = id => { for (const e of S().exps) { const c = JP.by(e.claims, id); if (c) return { c, e }; } return null; };
  L.file = (e, fid) => JP.by(e.files, fid) || (e.repo ? JP.by(e.repo.more, fid) : null);
  L.app = id => JP.by(S().apps, id);
  L.appOfJob = jobId => S().apps.find(a => a.jobId === jobId);
  L.cand = id => JP.by(S().ent.cands, id);
  L.candOfApp = appId => S().ent.cands.find(c => c.appId === appId);
  L.resume = id => JP.by(S().resumes, id);
  L.versOf = base => S().resumes.filter(r => r.base === base).sort((a, b) => b.n - a.n);
  L.member = id => JP.by(S().ent.members, id) || JP.ROLES[id];
  /* 「HR 周岚」「用人经理陈屹」：角色名以字母结尾时中间加空格 */
  L.roleName = r => r.role + (/[A-Za-z]$/.test(r.role) ? ' ' : '') + r.name;
  L.who = id => (id === 'ai' ? '助手' : id === 'sys' ? '系统' : (L.member(id) || {}).name || id);

  /* ── 匹配分析：任职要求逐条对照经历。求职者端和企业端都用这一个函数。 ───────────── */
  L.keysOf = key => JP.SK_MAP[key] || [key];
  L.matchOf = (job, claims) => job.reqs.map((req, i) => {
    const ks = L.keysOf(req.key);
    const hit = claims.filter(c => (c.tags || []).some(t => ks.includes(t))).sort((a, b) => (a.ev === 'ok' ? 0 : 1) - (b.ev === 'ok' ? 0 : 1));
    const st = !hit.length ? 'none' : req.vf === 'iv' ? 'check' : hit.some(c => c.ev === 'ok') ? 'ok' : 'self';
    return { req, i, st, hit };
  });
  L.matchSum = rows => { const o = { ok: 0, self: 0, check: 0, none: 0, n: rows.length }; rows.forEach(r => { o[r.st]++; }); return o; };
  L.sumText = s => [s.ok && s.ok + ' 条有材料证明', s.self && s.self + ' 条仅本人描述', s.check && s.check + ' 条待面试核实', s.none && s.none + ' 条暂无相关经历'].filter(Boolean).join('，');
  L.sigOf = (job, claims) => (job.ver || 0) + '|' + L.matchOf(job, claims).map(r => r.req.id + ':' + r.st + ':' + r.hit.map(h => h.id + h.ev).join(',')).join(';');
  /* 小刘已确认的全部经历描述 */
  L.myClaims = () => L.memo('myClaims', () => {
    const out = [];
    S().exps.forEach(e => e.claims.forEach(c => { if (c.ok) out.push({ id: c.id, text: c.text, ev: c.ev, tags: c.tags, exp: e.id, expName: e.name, src: c.src }); }));
    return out;
  });
  L.candClaims = c => { const out = []; c.exps.forEach((e, i) => e.bullets.forEach((b, k) => out.push({ id: b.cid || c.id + '_' + i + '_' + k, text: b.t, ev: b.ev, tags: b.tags || [b.key], expName: e.name, srcName: b.srcName, b, e }))); return out; };
  L.mePerson = () => { const p = S().profile; return { grad: p.grad, deg: p.deg, cities: p.want.cities, start: p.want.start, startType: p.want.type }; };
  const ymOf = t => { const m = /(\d{4}) 年 (\d{1,2}) 月/.exec(t || ''); return m ? +m[1] * 12 + +m[2] : 0; };
  L.hardOf = (job, p) => {
    const cities = p.cities || [p.city];
    const gradOk = p.grad === job.hard.grad || (job.cond && /也可以/.test(job.cond.grad || '') && p.grad === 2027);
    /* 到岗时间：两边都写了年月才比早晚。没填的，或者填的是毕业后入职时间而职位是实习的，标成待确认，不算不符 */
    const need = job.hard.start || '', have = p.start || '', nYm = ymOf(need), hYm = ymOf(have);
    const ask = !!need && (!have || (!!p.startType && p.startType !== job.type) || (!nYm && !!hYm));
    return [
      { k: '届别', need: (job.cond && job.cond.grad) || job.hard.grad + ' 届', have: p.grad + ' 届', pass: !!gradOk },
      { k: '学历', need: job.hard.deg + '及以上', have: p.deg, pass: DEG[p.deg] >= DEG[job.hard.deg] },
      { k: '工作地点', need: job.city, have: cities.length > 1 ? '意向城市含' + job.city : cities[0], pass: cities.includes(job.city) },
      { k: '到岗时间', need: need || '没有要求', have: ask ? '待确认' : have || '', pass: ask || !nYm || !hYm || hYm <= nYm, ask }
    ].map(x => { if (!x.pass && x.k === '工作地点') x.have = '意向城市不含' + job.city; return x; });
  };
  /* 薪资的统一写法：校招写年薪，实习写日薪。full 时把月薪和薪数也带上 */
  L.payText = (j, full) => {
    if (j.type !== '校招' || !j.min || !j.max) return j.pay || '薪资未填';
    const y = j.min + ' 万至 ' + j.max + ' 万 / 年';
    return full && /k/.test(j.pay || '') ? y + '（月薪 ' + j.pay.replace(' · ', '，') + '）' : y;
  };
  L.schLine = c => [c.sch, c.tier, c.deg].filter(Boolean).join(' · ');
  L.tierDeg = c => [c.tier, c.deg].filter(Boolean).join(' ');

  /* ── 职位：给每个职位算好硬性条件、匹配和排序分 ─────────────────────── */
  L.prefOn = key => S().prefs.some(p => p.key === key && p.st === 'on');
  L.jobView = job => {
    const s = S(), co = L.co(job.co), want = s.profile.want;
    const hard = L.hardOf(job, L.mePerson()), pass = hard.every(x => x.pass);
    const rows = L.matchOf(job, L.myClaims()), sum = L.matchSum(rows);
    const tw = JP.sum(job.reqs, r => r.w) || 1;
    const fit = JP.sum(rows, r => r.req.w * ({ ok: 1, self: 0.6, check: 0.5, none: 0 })[r.st]) / tw;
    const hits = [], gaps = [], unk = [];
    const payDir = co.ind === '支付' || co.ind === '金融科技' || job.reqs.some(r => r.key === 'pay');
    let score = fit * 60 + (job.cat === 'be' ? 12 : 0);
    if (payDir) { hits.push('支付、交易方向'); if (L.prefOn('pay')) score += 8; }
    if (want.cities.includes(job.city)) { hits.push(job.city); score += 8; }
    if (job.type === '校招' && job.max) { if (job.min >= want.pay) { hits.push('年薪 ' + want.pay + ' 万以上'); score += 8; } else if (job.max < want.pay) gaps.push('年薪低于 ' + want.pay + ' 万'); else unk.push('年薪下限不到 ' + want.pay + ' 万'); }
    if (job.wk === '大小周') { gaps.push('大小周'); if (L.prefOn('wk')) score -= 40; }
    if (job.wk === '未知') unk.push('作息不清楚');
    const loose = co.facts.find(f => !f.off && /不一|没有官方/.test(f.v));
    if (loose) unk.push(loose.k + (/不一/.test(loose.v) ? '说法不一' : '没有官方说法'));
    rows.forEach(r => { if (r.st === 'none') gaps.push('没有「' + JP.SK[r.req.key] + '」相关经历'); });
    const app = s.apps.find(a => a.jobId === job.id);
    const closed = JP.D(job.dl) < JP.now();
    const isNew = job.posted && JP.dayDiff(job.posted) === 0;
    return { job, co, hard, pass, rows, sum, fit, score, hits, gaps, unk, app, closed, isNew, fav: s.fav.includes(job.id), skip: s.skip.includes(job.id) };
  };
  L.jobs = () => L.memo('jobs', () => S().ent.jobs.filter(j => j.st === 'open').concat(JP.JOBS).map(L.jobView));
  L.jobsPass = () => L.jobs().filter(v => v.pass && !v.closed);
  L.jobsRec = () => L.memo('rec', () => L.jobsPass().filter(v => !v.skip && !(v.app && v.app.at >= 0)).sort((a, b) => b.score - a.score).slice(0, 10));
  L.jobsOpen = () => L.jobs().filter(v => !v.closed);

  /* ── 投递进度 ───────────────────────────────────────── */
  L.offerOpen = a => a.st === 'offer' && a.offer && !a.offer.ans;
  L.needsYou = a => a.st === 'prep' || a.st === 'check' || (a.invite && a.invite.st === 'open') || (L.offerOpen(a) && !!a.offer.reply && !a.offer.asked);
  /* 投递分三拨：准备中（还没投）、流程中（投了、还没结束）、已结束。首页、投递页、助手都按这个算 */
  L.appSets = () => L.memo('appSets', () => { const all = S().apps; return { prep: all.filter(a => a.st === 'prep'), live: all.filter(a => a.st !== 'prep' && a.st !== 'end'), end: all.filter(a => a.st === 'end'), you: all.filter(a => a.st !== 'end' && L.needsYou(a)) }; });
  L.appInfo = a => {
    const label = a.st === 'prep' ? '准备中' : a.st === 'end' ? '已结束' : a.st === 'check' ? '待核实' : a.st === 'offer' ? (a.offer && a.offer.ans === 'yes' ? '已接受' : 'Offer') : a.st === 'wait' && a.at === 0 ? '已投递' : a.st === 'wait' && a.at === 1 ? '简历筛选' : a.st === 'wait' ? '等结果' : a.flow[a.at];
    const beads = a.flow.map((_, i) => (a.st === 'prep' ? '' : i < a.at ? 'd' : i === a.at ? (a.st === 'offer' ? 'd' : a.st === 'wait' || a.st === 'check' ? 'w' : a.st === 'end' ? 'd' : 'c') : ''));
    const cls = a.st === 'end' ? 'end' : L.needsYou(a) ? 'you' : a.st === 'offer' ? 'offer' : '';
    let note = a.note;
    if (a.st === 'wait' && a.since) { const d = -JP.dayDiff(a.since), stg = a.flow[a.at]; note = d <= 0 ? (a.at === 0 ? '今天刚投' : a.at === 1 ? '今天进入简历筛选' : stg + '今天结束，等结果') : a.at === 0 ? '投递第 ' + (d + 1) + ' 天' : a.at === 1 ? '筛选第 ' + (d + 1) + ' 天' : stg + '后第 ' + (d + 1) + ' 天'; }
    if (a.ev && !a.ev.done && JP.D(a.ev.at) > JP.now()) note = JP.fmt.dt(a.ev.at) + ' · ' + a.ev.where;
    if (a.ev && a.ev.moving) note = '已申请改期，等对方回复';
    if (a.st === 'prep' && a.dl) note = JP.fmt.md(a.dl.at) + ' ' + JP.fmt.hm(a.dl.at) + ' 截止';
    if (a.invite && a.invite.st === 'open') note = a.invite.kind === 'ai' ? 'AI 面试待完成' : a.invite.round + '待选时间';
    return { label, beads, cls, note, stage: a.at >= 0 ? a.flow[Math.min(a.at, a.flow.length - 1)] : '' };
  };
  L.appsSorted = () => { const rank = a => (a.st === 'end' ? 9 : L.needsYou(a) ? 0 : a.ev && JP.D(a.ev.at) > JP.now() ? 1 : a.st === 'offer' ? 2 : a.st === 'go' ? 3 : 4); return S().apps.slice().sort((a, b) => rank(a) - rank(b) || (b.at - a.at)); };

  /* ── 日程：面试、截止时间、个人日历 ──────────────────────── */
  L.events = () => L.memo('events', () => {
    const out = [];
    S().apps.forEach(a => {
      const name = L.co(a.co).name;
      if (a.ev && a.st !== 'end') out.push({ id: 'ev_' + a.id, at: a.ev.at, dur: a.ev.dur || 45, t: name + ' ' + a.ev.t, short: a.ev.t, co: name, where: a.ev.where, kind: 'iv', appId: a.id, moving: a.ev.moving });
      if (a.dl && a.st !== 'end' && !(a.st !== 'prep' && a.dl.t === '网申截止') && !(a.offer && a.offer.ans)) out.push({ id: 'dl_' + a.id, at: a.dl.at, t: name + ' ' + a.dl.t, short: a.dl.t, co: name, kind: 'dl', appId: a.id });
      if (a.invite && a.invite.st === 'open' && a.invite.dl) out.push({ id: 'in_' + a.id, at: a.invite.dl, t: name + ' AI 面试截止', short: 'AI 面试截止', co: name, kind: 'dl', appId: a.id });
    });
    S().cal.forEach(e => out.push({ id: e.id, at: e.at, dur: e.dur, t: e.t, short: e.t, kind: 'cal' }));
    return out.sort((a, b) => (a.at < b.at ? -1 : 1));
  });
  /* 同一天两场面试间隔不到一小时算冲突 */
  L.clashes = () => {
    const iv = L.events().filter(e => e.kind === 'iv' && !e.moving && JP.D(e.at) > JP.now()), out = [];
    for (let i = 0; i < iv.length; i++) for (let j = i + 1; j < iv.length; j++) {
      const a = iv[i], b = iv[j];
      if (a.at.slice(0, 10) !== b.at.slice(0, 10)) continue;
      const gap = Math.round((JP.D(b.at) - JP.D(a.at)) / 60000) - a.dur;
      if (gap < 60) out.push({ a, b, gap });
    }
    return out;
  };
  L.week = off => { const n = JP.now(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay() + 6) % 7) + (off || 0) * 7), ds = []; for (let i = 0; i < 7; i++) ds.push(new Date(m.getFullYear(), m.getMonth(), m.getDate() + i)); return ds; };
  L.eventsOn = d => { const k = JP.iso(d).slice(0, 10); return L.events().filter(e => e.at.slice(0, 10) === k); };

  /* ── 简历 ───────────────────────────────────────────── */
  L.bullet = (r, b) => {
    const x = b.c ? L.claim(b.c) : null;
    const text = b.t || (x ? x.c.text : '');
    const ev = b.ev || (x ? x.c.ev : 'self');
    return { text, ev, claim: x ? x.c : null, exp: x ? x.e : null, tags: x ? x.c.tags : [] };
  };
  L.resumeCover = (r, job) => {
    const cl = [];
    /* 出自项目经历的句子用经历上已有的标签；只有手写的句子才按关键词估一个 */
    r.items.forEach(it => it.bullets.forEach(b => { const v = L.bullet(r, b); cl.push({ id: b.id, c: b.c || '', text: v.text, ev: v.ev, tags: v.claim ? v.tags : JP.A.guessTags(v.text) }); }));
    return L.matchOf(job, cl);
  };
  L.resumeCount = r => JP.sum(r.items, it => it.bullets.length);
  L.resumeLabel = r => r.name + ' 第 ' + r.n + ' 版';
  /* 一段经历里还没写进这版简历的描述 */
  L.unusedClaims = (r, expId) => { const e = L.exp(expId); if (!e) return []; const used = {}; r.items.forEach(it => it.bullets.forEach(b => { if (b.c) used[b.c] = 1; })); return e.claims.filter(c => c.ok && !used[c.id]); };
  L.expRel = (e, job) => { const cl = e.claims.filter(c => c.ok).map(c => ({ id: c.id, ev: c.ev, tags: c.tags })); return L.matchOf(job, cl).filter(x => x.st !== 'none').length; };

  /* 这个岗位做完的模拟面试。企业的正式 AI 面试不算在内。 */
  L.mocksOf = appId => S().mocks.filter(m => m.appId === appId && m.done && m.kind === 'mock');
  L.formalOf = appId => S().mocks.find(m => m.appId === appId && m.done && m.kind === 'formal');

  /* ── 岗位工作区：五个步骤各自的状态 ─────────────────────── */
  L.wsStale = a => { const j = L.job(a.jobId); return a.at < 0 && !!a.ws.sig && a.ws.sig !== L.sigOf(j, L.myClaims()); };
  L.wsSteps = a => {
    const job = L.job(a.jobId), r = L.resume(a.resume), sent = a.at >= 0, mocks = L.mocksOf(a.id);
    const sum = L.matchSum(L.matchOf(job, L.myClaims()));
    const out = [];
    out.push({ k: 'match', t: '匹配分析', ic: 'list-checks', st: !a.ws.sig ? 'you' : L.wsStale(a) ? 'warn' : 'done', out: sum.ok + ' 条有材料证明', sub: [sum.self && sum.self + ' 条仅本人描述', sum.check && sum.check + ' 条待面试核实', sum.none && sum.none + ' 条暂无相关经历'].filter(Boolean).join('，'), hint: L.wsStale(a) ? '项目经历更新后，结果变了' : '' });
    const pend = r ? r.pending.length : 0;
    out.push({ k: 'resume', t: '定制简历', ic: 'file-text', st: !r ? 'idle' : sent || r.locked ? 'done' : 'you', out: r ? '第 ' + r.n + ' 版' : '还没有', sub: !r ? '' : sent ? '投的是这一版' : r.locked ? '已定稿' : pend ? pend + ' 处修改等你确认' : '未定稿', hint: '' });
    out.push({ k: 'submit', t: '投递', ic: 'paper-plane-tilt', st: sent ? 'done' : r && r.locked ? 'you' : 'idle', out: sent ? JP.fmt.md(a.sentAt || a.tl[0].at) + '已投递' : '还没投', sub: sent ? (a.share && a.share.full.length ? '附了 ' + a.share.full.length + ' 段经历的材料' : JP.SRC[a.src] + '记录') : r && r.locked ? '简历已定稿，可以投了' : '简历定稿后可以投', hint: '' });
    const next = a.ev && !a.ev.done && JP.D(a.ev.at) > JP.now() ? a.ev : null, inv = a.invite && a.invite.st === 'open' ? a.invite : null;
    /* 笔试这类要在截止前自己完成的环节 */
    const todo = !inv && !next && a.st === 'go' && a.dl && JP.D(a.dl.at) > JP.now() && a.dl.t !== '网申截止' ? a.dl : null;
    const stg = sent ? a.flow[a.at] : '';
    const prepSt = inv || next || todo ? 'you' : a.st === 'end' || a.st === 'offer' ? 'done' : !sent ? (mocks.length ? 'done' : 'idle') : 'wait';
    const prepOut = inv ? (inv.kind === 'ai' ? 'AI 面试待完成' : inv.round + '待选时间') : next ? next.t + ' · ' + JP.fmt.dt(next.at) : todo ? stg + ' · ' + JP.fmt.dt(todo.at) + ' 前完成' : a.st === 'end' ? '流程已结束' : a.st === 'offer' ? '面试已全部结束' : !sent ? '可以先练' : a.st === 'check' ? '结果待核实' : a.st === 'wait' && /面|笔试/.test(stg) ? stg + '已结束，等结果' : a.ev && a.ev.moving ? '已申请改期，等对方回复' : '等企业安排';
    out.push({ k: 'prep', t: '面试准备', ic: 'chats-circle', st: prepSt, out: prepOut, sub: mocks.length ? '练过 ' + mocks.length + ' 次模拟面试' : sent && (a.st === 'end' || a.st === 'offer') ? '' : '还没练过', hint: '' });
    const rv = (a.ws.reviews || []).length, fb = (a.ws.feedback || []).length;
    const pastIv = a.flow.slice(0, Math.max(0, a.st === 'end' || a.st === 'offer' ? a.at + 1 : a.at)).filter(x => /面/.test(x)).length;
    out.push({ k: 'review', t: '复盘', ic: 'arrows-clockwise', st: rv || fb ? (pastIv > rv ? 'you' : 'done') : pastIv ? 'you' : 'idle', out: rv ? rv + ' 场已复盘' : pastIv ? pastIv + ' 场面试还没复盘' : '面试后再来', sub: fb ? '收到 ' + fb + ' 条企业反馈' : '', hint: '' });
    return out;
  };
  /* 这个岗位现在该做哪一步 */
  L.wsNext = a => { const st = L.wsSteps(a); return st.find(x => x.st === 'warn') || st.find(x => x.st === 'you') || null; };
  JP.WS_ST = { done: '已完成', you: '轮到你', wait: '等企业', idle: '未开始', warn: '有变化' };

  /* ── 待办：全部从当前数据推出来，不单独存 ───────────────────── */
  L.todos = () => L.memo('todos', () => {
    const s = S(), out = [];
    const push = o => { o.later = !!s.snooze[o.key]; o.title = JP.sp(o.title); out.push(o); };
    L.clashes().forEach(c => push({ key: 'clash:' + c.a.id + c.b.id, type: 'clash', small: '日程冲突', title: JP.fmt.day(c.a.at) + '两场面试只隔 ' + c.gap + ' 分钟', due: c.a.at, dueT: JP.fmt.day(c.a.at), out: true, c }));
    s.apps.forEach(a => {
      const name = L.jobName(L.job(a.jobId));
      if (a.invite && a.invite.st === 'open') push({ key: 'inv:' + a.id + a.invite.kind, type: 'invite', small: a.invite.kind === 'ai' ? '面试邀请' : '面试安排', title: name, due: a.invite.dl || a.invite.at, dueT: a.invite.dl ? JP.fmt.day(a.invite.dl) + '前完成' : '', hot: true, out: true, a });
      if (a.st === 'prep') {
        const r = L.resume(a.resume), step = L.wsNext(a);
        push({ key: 'prep:' + a.id, type: 'prep', small: !r ? '准备中' : r.pending.length ? '简历待确认' : r.locked ? '投递确认' : '简历待定稿', title: name, due: a.dl && a.dl.at, dueT: a.dl ? JP.fmt.left(a.dl.at) : '', hot: a.dl && JP.dayDiff(a.dl.at) <= 3, out: !!(r && r.locked), a, r, step });
      }
      if (a.st === 'check' && a.mail) push({ key: 'verify:' + a.id, type: 'verify', small: '结果待核实', title: L.co(a.co).name + ' · 有一封像是结果通知的邮件', due: '', a });
      if (L.offerOpen(a) && a.offer.reply) push({ key: 'offer:' + a.id, type: 'offer', small: 'Offer 答复', title: L.co(a.co).name + '的 Offer 要在 ' + JP.fmt.md(a.offer.reply) + '前答复', due: a.offer.reply, dueT: JP.fmt.left(a.offer.reply), out: true, a });
      if (a.supp && a.supp.some(x => !x.sent && !x.skip)) push({ key: 'supp:' + a.id, type: 'supp', small: '补充材料', title: '要把新材料同步给' + L.co(a.co).name + '吗', due: '', out: true, a });
      if (a.ws.feedback && a.ws.feedback.some(f => !f.read)) push({ key: 'fb:' + a.id, type: 'feedback', small: '企业反馈', title: L.co(a.co).name + '发来了面试反馈', due: '', a });
    });
    s.exps.forEach(e => { const cs = e.claims.filter(c => !c.ok); if (cs.length) push({ key: 'claims:' + e.id, type: 'claims', small: '经历确认', title: e.name + ' · 新整理出 ' + cs.length + ' 条经历描述', due: '', e, cs }); });
    s.vis.reqs.filter(q => q.st === 'open').forEach(q => { const e = q.exp && L.exp(q.exp); push({ key: 'acc:' + q.id, type: 'access', small: '查看申请', title: q.co + (e ? '想看「' + e.name + '」的材料' : '想看你的项目材料'), due: '', out: true, q }); });
    s.vis.invites.filter(q => q.st === 'open').forEach(q => push({ key: 'tinv:' + q.id, type: 'tinvite', small: '投递邀请', title: q.co + '邀请你投递「' + q.job + '」', due: '', q }));
    s.prefs.filter(p => p.st === 'ask').forEach(p => push({ key: 'pref:' + p.id, type: 'pref', small: '偏好确认 · 不急', title: '要记住「' + p.t + '」吗', due: '', p }));
    const rank = o => (o.later ? 9e15 : 0) + (o.due ? JP.D(o.due).getTime() : 8e15 + ({ claims: 1, access: 2, verify: 0, supp: 0, feedback: 0, tinvite: 3, pref: 5 })[o.type] || 0);
    return out.sort((a, b) => rank(a) - rank(b));
  });
  L.todosOpen = () => L.todos().filter(t => !t.later);

  /* ── 成长：每项能力的材料情况和面试表现 ───────────────────── */
  L.skills = () => L.memo('skills', () => {
    const s = S(), by = {};
    const get = k => by[k] || (by[k] = { key: k, ok: 0, self: 0, turns: [], need: 0, jobs: [] });
    L.myClaims().forEach(c => c.tags.forEach(t => { if (JP.SK[t]) get(t)[c.ev === 'ok' ? 'ok' : 'self']++; }));
    s.mocks.filter(m => m.done && m.kind === 'mock').forEach(m => m.qs.forEach(q => { if (q.key && JP.SK[q.key]) q.turns.forEach(t => { if (t.g) get(q.key).turns.push({ at: m.at, g: t.g, m: m.id }); }); }));
    /* 意向职位：推荐的和已经在走流程的 */
    const target = L.jobsRec().map(v => v.job).concat(s.apps.filter(a => a.st !== 'end').map(a => L.job(a.jobId)));
    const seen = {};
    target.forEach(j => { if (!j || seen[j.id]) return; seen[j.id] = 1; j.reqs.forEach(r => { const o = get(r.key === 'go' ? 'go' : r.key); o.need++; o.jobs.push(j.id); }); });
    return { list: Object.values(by).filter(o => JP.SK[o.key]).sort((a, b) => b.need - a.need || b.ok - a.ok), total: Object.keys(seen).length };
  });
  L.skillState = o => (o.ok ? 'ok' : o.self ? 'self' : 'none');

  /* ── 专业能力画像：把经历、笔试、面试里的证据按统一维度汇总 ─────────
     只读。看板按证据充分程度分四列，详情页用同一份数据，保证两处说法一致。 */
  L.capProfile = () => L.memo('capProfile', () => {
    const s = S(), claims = L.myClaims(), mocks = s.mocks.filter(m => m.done);
    const need = {};
    L.skills().list.forEach(o => { need[o.key] = o.need; });

    const items = [], byKey = {};
    JP.CAP_DIM.forEach(d => d.keys.forEach(k => {
      if (!JP.SK[k]) return;
      const o = { key: k, name: JP.SK[k], sub: JP.CAP_SUB[k] || ['', '', ''], dim: d, ok: 0, self: 0,
        need: need[k] || 0, evidence: [], turns: [], level: 0, state: 'none', last: '' };
      items.push(o); byKey[k] = o;
    }));

    /* 项目成果：经历描述，ok 是有材料证明 */
    claims.forEach(c => c.tags.forEach(t => {
      const o = byKey[t]; if (!o) return;
      o[c.ev === 'ok' ? 'ok' : 'self']++;
      if (c.ev === 'ok') o.evidence.push({ kind: '项目成果', tag: 'mint', t: c.text, sub: c.expName, src: c.src, at: '', go: '/s/resume/exp/' + c.exp });
      else o.evidence.push({ kind: '本人描述', tag: 'plain', t: c.text, sub: c.expName, src: c.src, at: '', go: '/s/resume/exp/' + c.exp });
    }));
    /* 面试评价：模拟面试和企业 AI 面试都会给每道题打等级 */
    mocks.forEach(m => m.qs.forEach(q => {
      const o = byKey[q.key]; if (!o) return;
      q.turns.forEach(t => {
        if (!t.g) return;
        const formal = m.kind === 'formal';
        o.turns.push({ at: m.at, g: t.g, mid: m.id, formal, q: q.q });
        o.evidence.push({ kind: formal ? '企业 AI 面试' : '模拟面试', tag: 'plain', t: t.a || q.q, sub: JP.GRADE[t.g].t + (formal ? ' · 企业评价' : ' · 只有你自己能看到'), at: m.at, g: t.g, go: '/s/iv/report/' + m.id });
      });
    }));
    /* 企业笔试：一场笔试覆盖这个职位要求的那几项能力 */
    s.apps.forEach(a => {
      const done = (a.tl || []).find(x => /完成笔试/.test(x[1])); if (!done) return;
      const job = L.job(a.jobId); if (!job) return;
      job.reqs.forEach(r => {
        const o = byKey[r.key]; if (!o) return;
        o.evidence.push({ kind: '企业笔试', tag: 'plain', t: L.co(a.co).name + ' · ' + (job.short || job.title), sub: '完成笔试，成绩不对外公开', at: done[0], go: '/s/apps/' + a.id });
      });
    });

    items.forEach(o => {
      const goodMock = o.turns.some(t => !t.formal && t.g === 'good');
      const goodFormal = o.turns.some(t => t.formal && t.g === 'good');
      o.level = Math.max(o.ok ? 2 : o.self ? 1 : 0, goodMock ? 3 : 0, goodFormal ? 4 : 0);
      o.state = goodMock || goodFormal ? 'verified' : o.ok ? 'ev' : o.self ? 'self' : 'none';
      o.evidence.sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0));
      o.turns.sort((x, y) => (x.at < y.at ? -1 : 1));
      o.last = (o.evidence.find(x => x.at) || {}).at || '';
    });

    const dims = JP.CAP_DIM.map(d => {
      const list = items.filter(o => o.dim.k === d.k);
      const sum = list.reduce((n, o) => n + o.level, 0);
      return Object.assign({}, d, {
        items: list,
        level: list.length ? Math.round(sum / list.length) : 0,
        ok: JP.sum(list, o => o.ok), self: JP.sum(list, o => o.self),
        evidence: JP.sum(list, o => o.evidence.length),
        covered: list.filter(o => o.state !== 'none').length,
        verified: list.filter(o => o.state === 'verified').length
      });
    });

    const count = k => items.filter(o => o.state === k).length;
    return {
      items, dims,
      stats: {
        n: items.length, evidence: JP.sum(items, o => o.evidence.length),
        verified: count('verified'), ev: count('ev'), self: count('self'), none: count('none'),
        last: items.map(o => o.last).filter(Boolean).sort().pop() || ''
      }
    };
  });
  L.capOf = key => L.capProfile().items.find(o => o.key === key);

  /* ── 成长趋势：同一套标准下，按月取历史状态 ──────────────────
     证据只有三种带时间：项目经历（按经历结束月份）、各类面试评价、企业笔试。
     没有新证据的月份保持原等级，不判成下滑。 */
  L.capTrend = range => L.memo('capTrend:' + (range || 6), () => {
    const N = range || 6, s = S(), now = JP.now(), sNow = now.getTime();
    const months = [];
    for (let i = N - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nx = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      months.push({ y: d.getFullYear(), m: d.getMonth() + 1, label: (d.getMonth() + 1) + ' 月', start: d.getTime(), end: nx.getTime() - 1 });
    }

    /* 项目经历结束的月份：'2025.09 至 2026.01' 取 2026 年 1 月底 */
    const endOf = t => {
      const m = /(\d{4})\.(\d{1,2})\s*(?:至\s*(\d{4})\.(\d{1,2}))?/.exec(t || '');
      if (!m) return 0;
      const y = +(m[3] || m[1]), mo = +(m[4] || m[2]);
      return new Date(y, mo, 1).getTime() - 1;
    };

    const by = {};
    JP.CAP_DIM.forEach(d => d.keys.forEach(k => { if (JP.SK[k]) by[k] = { key: k, t: JP.SK[k], dim: d, events: [] }; }));

    L.myClaims().forEach(c => {
      const e = L.exp(c.exp), at = endOf(e && e.time);
      const ev = { at: at || 0, kind: c.ev === 'ok' ? '材料' : '自述', text: c.text, go: '/s/resume/exp/' + c.exp, exp: e ? e.name : '' };
      c.tags.forEach(k => { if (by[k]) by[k].events.push(Object.assign({}, ev)); });
    });
    s.mocks.filter(m => m.done).forEach(m => m.qs.forEach(q => {
      const o = by[q.key]; if (!o) return;
      q.turns.forEach(t => { if (t.g) o.events.push({ at: JP.D(m.at).getTime(), kind: m.kind === 'formal' ? '企业 AI 面试' : '模拟面试', g: t.g, text: t.a || q.q, go: '/s/iv/report/' + m.id }); });
    }));
    s.apps.forEach(a => {
      const done = (a.tl || []).find(x => /完成笔试/.test(x[1])); if (!done) return;
      const job = L.job(a.jobId);
      ((job && job.reqs) || []).forEach(r => {
        const o = by[r.key]; if (!o) return;
        o.events.push({ at: JP.D(done[0]).getTime(), kind: '企业笔试', text: L.co(a.co).name + ' · ' + (job.short || job.title), go: '/s/apps/' + a.id });
      });
    });

    const levelAt = (evs, t) => {
      let ok = 0, self = 0, gm = 0, gf = 0;
      for (const e of evs) {
        if (e.at > t) break;
        if (e.kind === '材料') ok++;
        else if (e.kind === '自述') self++;
        else if (e.g === 'good') { if (e.kind === '企业 AI 面试') gf = 1; else gm = 1; }
      }
      return Math.max(ok ? 2 : self ? 1 : 0, gm ? 3 : 0, gf ? 4 : 0);
    };

    const dims = {}, events = [];
    JP.CAP_DIM.forEach(d => { dims[d.k] = { k: d.k, t: d.t, col: d.col, items: [] }; });
    Object.keys(by).forEach(k => {
      const o = by[k]; o.events.sort((a, b) => a.at - b.at);
      const levels = months.map(m => levelAt(o.events, m.end));
      const start = levelAt(o.events, months[0].start - 1), end = levels[levels.length - 1];
      const inRange = o.events.filter(e => e.at >= months[0].start);
      const last = o.events.length ? o.events[o.events.length - 1].at : 0;
      const recent = inRange.filter(e => e.at > sNow - 60 * 86400000);
      const state = !inRange.length ? 'quiet' : end - start >= 1 ? 'up' : recent.length ? 'flat' : 'quiet';
      const row = { key: k, t: o.t, dimK: JP.CAP_DIM_MAP[k], levels, start, end, delta: end - start, last, state,
        months: new Set(inRange.map(e => new Date(e.at).getMonth())).size, evals: inRange.filter(e => e.g).length, materials: inRange.filter(e => e.kind === '材料').length };
      dims[o.dim.k].items.push(row);
      inRange.forEach(e => events.push(Object.assign({}, e, { key: k, t: o.t, dimK: o.dim.k, col: o.dim.col })));
    });
    events.sort((a, b) => b.at - a.at);

    /* 维度取的是这个维度下各能力的平均值，不四舍五入，曲线才看得出小幅变化 */
    const series = JP.CAP_DIM.map(d => ({ k: d.k, t: d.t, col: d.col, levels: months.map((m, i) => {
      const list = dims[d.k].items;
      return list.length ? +(list.reduce((n, x) => n + x.levels[i], 0) / list.length).toFixed(2) : 0;
    }) }));

    const flat = [];
    JP.CAP_DIM.forEach(d => dims[d.k].items.forEach(x => flat.push(x)));
    return { N, months, dims, series, events, items: flat, now: sNow };
  });

  /* ── 岗位能力模型：市场模型和企业模型 ─────────────────────
     两套模型用同一套五个维度，但要求等级、权重、评价标准分开算：
     市场模型从同类在招 JD 聚合（这个维度被多少份 JD 提到），
     企业模型用具体职位的任职要求（w 是重要程度，重点要求算两倍）。 */
  /* 可以设为市场模型的岗位类型：按在招校招 JD 的类别统计 */
  /* ── 发展规划：岗位推荐、阶段计划、进度 ───────────────────
     推荐按市场模型的达成度和薪资算；计划按目标岗位的能力缺口排优先级。
     sig 是「计划依据」的指纹：目标、能力等级、证据数一变，就提示需要调整。 */
  L.capDirections = () => L.memo('capDirections', () => {
    const s = S(), mine = {};
    L.capProfile().dims.forEach(d => { mine[d.k] = d.level; });
    const want = s.profile.want;
    return Object.keys(JP.CATS).map(k => {
      const jobs = JP.JOBS.filter(j => (j.cat || 'be') === k && j.type === '校招');
      if (!jobs.length) return null;
      const cnt = {};
      jobs.forEach(j => (j.reqs || []).map(r => r.key).concat(j.keys || []).forEach(x => { const dk = JP.CAP_DIM_MAP[x]; if (dk) cnt[dk] = (cnt[dk] || 0) + 1; }));
      const sum = JP.sum(JP.CAP_DIM, d => cnt[d.k] || 0) || 1;
      const cov = {};
      jobs.forEach(j => { const seen = {}; (j.reqs || []).map(r => r.key).concat(j.keys || []).forEach(x => { const dk = JP.CAP_DIM_MAP[x]; if (dk && !seen[dk]) { seen[dk] = 1; cov[dk] = (cov[dk] || 0) + 1; } }); });
      const rows = JP.CAP_DIM.map(d => {
        const w = (cnt[d.k] || 0) / sum, cv = (cov[d.k] || 0) / jobs.length;
        const need = cv > 0 ? 1 + (cv >= 0.5 ? 1 : 0) + (w >= 0.2 ? 1 : 0) : 0;
        return { k: d.k, t: d.t, need, w, cover: cv, mine: mine[d.k] };
      });
      const got = JP.sum(rows, r => r.w * Math.min(r.mine, r.need)), needS = JP.sum(rows, r => r.w * r.need);
      const gap = rows.filter(r => r.need > r.mine).sort((a, b) => (b.need - b.mine) - (a.need - a.mine))[0];
      const pay = Math.round(jobs.reduce((n, j) => n + (j.min || 0), 0) / jobs.length);
      const job = jobs.find(j => j.site === 'in') || jobs[0];
      return {
        k, t: JP.CATS[k].dir, match: needS ? got / needS : 0, n: jobs.length, pay,
        gap, jobId: job.id, jobName: L.co(job.co).name + ' · ' + (job.short || job.title),
        want: want.dir === JP.CATS[k].dir, payOk: pay >= (want.pay || 0)
      };
    }).filter(Boolean).sort((a, b) => b.match - a.match).slice(0, 3);
  });

  L.capDevPlan = () => L.memo('capDevPlan', () => {
    const s = S(), M = L.capModels(), mine = M.mine;
    const job = L.job(s.capTarget || 'j1') || M.ent.job;
    const gaps = M.ent.rows.filter(r => r.need > mine[r.k])
      .sort((a, b) => (b.need - mine[b.k]) - (a.need - mine[a.k])).slice(0, 2)
      .map(g => Object.assign({}, g, { mine: mine[g.k] }));
    const items = L.capProfile().items.filter(o => gaps.some(g => g.k === o.dim.k))
      .sort((a, b) => (b.need - a.need) || (a.level - b.level)).slice(0, 3);
    const first = gaps[0] || { k: 'eng', t: '编程与工程', need: 3, mine: 2 }, second = gaps[1] || first;
    const cap = i => (items[i] || items[0] || { key: 'eng', name: 'Go / Java' });
    const A = (kind, key, t, out, verify, go) => ({ id: kind[0] + ':' + key, kind, key, t, out, verify, go });
    const actions = [
      A('学习', first.k, '补「' + first.t + '」：把做法、代价和一次真实结果整理成能讲 2 分钟的材料', '能口述一遍，不卡壳', '自己录音复述 2 分钟'),
      A('项目', cap(0).key, '给「' + cap(0).name + '」补一份材料', '画像里这项升到 L' + Math.min(4, cap(0).level + 1), '画像等级升一级'),
      A('面试', second.k, '模拟面试练「' + second.t + '」', '追问两轮内讲清', '模拟面试评级 ≥ 讲得清'),
      A('学习', second.k, '复盘一次被追问回答不清的经历，写清下次怎么说', '能说出改进点', '复盘记录一条'),
      A('项目', cap(1).key, '把「' + cap(1).name + '」的产出整理成可引用的材料', '证据条数 +1', '画像新增一条证据'),
      A('面试', first.k, '用一次正式 AI 面试检验「' + first.t + '」', '企业评价达到能独立做', '企业 AI 面试评级 ≥ 能独立做')
    ];
    const phases = [
      { id: 'p1', span: '第 1–4 周', t: '先补最短的一块', goal: '「' + first.t + '」从 L' + M.mine[first.k] + ' 到 L' + Math.min(4, M.mine[first.k] + 1), acts: [actions[0], actions[1]] },
      { id: 'p2', span: '第 5–8 周', t: '把第二块讲清楚', goal: '「' + second.t + '」能在追问下讲清', acts: [actions[2], actions[3]] },
      { id: 'p3', span: '第 9–12 周', t: '拿去面试里验证', goal: '目标岗位的核心要求都有材料或评价', acts: [actions[4], actions[5]] }
    ];
    const sig = [job.id, JP.CAP_DIM.map(d => d.k + ':' + mine[d.k]).join(','), L.capProfile().stats.evidence].join('|');
    return { sig, jobId: job.id, job, phases, actions, gaps, mine, at: JP.stamp() };
  });

  L.capRoles = () => {
    const by = {};
    JP.JOBS.filter(j => j.type === '校招').forEach(j => {
      const k = j.cat || 'be';
      by[k] = by[k] || { k, t: (JP.CATS[k] && JP.CATS[k].dir) || k, n: 0, cos: {} };
      by[k].n++; by[k].cos[j.co] = 1;
    });
    return Object.values(by).map(x => ({ k: x.k, t: x.t, n: x.n, cos: Object.keys(x.cos).length })).sort((a, b) => b.n - a.n);
  };

  /* 可以设为目标的企业：我在投的、企业发布的、官网收录的在招职位 */
  L.capTargets = () => L.memo('capTargets', () => {
    const s = S(), seen = {}, out = [];
    const push = (job, why) => { if (!job || seen[job.id]) return; seen[job.id] = 1; out.push({ job, why }); };
    s.apps.forEach(a => push(L.job(a.jobId), '投递中'));
    s.ent.jobs.forEach(j => push(j, '企业发布'));
    JP.JOBS.filter(j => j.site === 'in').slice(0, 24).forEach(j => push(j, '企业发布'));
    const cur = s.capTarget || 'j1', rank = x => (x.job.id === cur ? 0 : x.why === '投递中' ? 1 : 2);
    return out.sort((a, b) => rank(a) - rank(b));
  });

  L.capModels = () => L.memo('capModels', () => {
    const p = L.capProfile(), mine = {};
    p.dims.forEach(d => { mine[d.k] = d.level; });

    /* 市场模型：按选定的岗位类型，取这一类在招校招 JD */
    const roleK = S().capRole || 'be';
    const roleT = (JP.CATS[roleK] && JP.CATS[roleK].dir) || roleK;
    const jobs = JP.JOBS.filter(j => (j.cat || 'be') === roleK && j.type === '校招');
    const cover = {};
    JP.CAP_DIM.forEach(d => { cover[d.k] = 0; });
    const keysOf = j => (j.reqs || []).map(r => r.key).concat(j.keys || []);
    jobs.forEach(j => {
      const seen = {};
      keysOf(j).forEach(k => { const dk = JP.CAP_DIM_MAP[k]; if (dk && !seen[dk]) { seen[dk] = 1; cover[dk]++; } });
    });
    const totalM = jobs.length || 1;
    /* 权重用「这个维度的要求条数占全部要求的比例」，要求等级按占比折算；
       cover 是「多少份 JD 提到这个维度」，放在表格里给用户看 */
    const cnt = {};
    JP.CAP_DIM.forEach(d => { cnt[d.k] = 0; });
    jobs.forEach(j => keysOf(j).forEach(k => { const dk = JP.CAP_DIM_MAP[k]; if (dk) cnt[dk]++; }));
    const ksum = JP.sum(JP.CAP_DIM, d => cnt[d.k]) || 1;
    const market = JP.CAP_DIM.map(d => {
      const w = cnt[d.k] / ksum, cv = cover[d.k] / totalM;
      /* 等级 = 出现广度 + 要求强度：一半以上 JD 提到加一档，权重超过 20% 再加一档 */
      return { k: d.k, t: d.t, ic: d.ic, cover: cv, weight: w,
        need: cv > 0 ? 1 + (cv >= 0.5 ? 1 : 0) + (w >= 0.2 ? 1 : 0) : 0 };
    });

    /* 企业模型：按目标企业的 JD 总结。
       企业自己发布的职位有结构化任职要求（带重要程度），官网收录的只有技能标签，
       就用标签反推成要求文本，前两项当重点要求。 */
    const job = L.job(S().capTarget || 'j1') || L.job('j1') || JP.JOBS[0] || { reqs: [] };
    const reqs = (job.reqs && job.reqs.length) ? job.reqs : (job.keys || []).map((k, i) => ({
      key: k, text: (JP.REQ_T[k] || ['满足这一类岗位的通用要求'])[0], w: i < 2 ? 3 : 2, vf: 'both', from: 'JD 第 ' + (i + 1) + ' 条'
    }));
    const ent = JP.CAP_DIM.map(d => {
      const rs = reqs.filter(r => JP.CAP_DIM_MAP[r.key] === d.k);
      const w = JP.sum(rs, r => r.w || 1);
      return { k: d.k, t: d.t, ic: d.ic, reqs: rs, need: rs.length ? Math.max.apply(null, rs.map(r => (r.w >= 3 ? 3 : 2))) : 0, weight: w, vf: rs.length ? rs[0].vf : '', texts: rs.map(r => r.text) };
    });
    const esum = JP.sum(ent, x => x.weight) || 1;
    ent.forEach(x => { x.weight = x.weight / esum; });

    const score = rows => { const got = JP.sum(rows, x => x.weight * Math.min(mine[x.k], x.need)), need = JP.sum(rows, x => x.weight * x.need); return need ? got / need : 0; };
    /* 参与这个模型的公司在卡片里列出来，点进去看的是它的一条 JD */
    const byCo = {};
    jobs.forEach(j => { const o = byCo[j.co] || (byCo[j.co] = { co: j.co, n: 0, jobId: j.id }); o.n++; });
    const cos = Object.values(byCo).map(x => ({ co: x.co, name: L.co(x.co).name, ch: L.co(x.co).ch, n: x.n, jobId: x.jobId })).sort((a, b) => b.n - a.n);

    return { mine, market: { rows: market, score: score(market), total: totalM, job: null, cos, role: { k: roleK, t: roleT } }, ent: { rows: ent, score: score(ent), total: reqs.length, job, structured: !!(job.reqs && job.reqs.length) } };
  });

  /* ── 企业端 ─────────────────────────────────────────── */
  L.candsOf = jobId => S().ent.cands.filter(c => !jobId || c.jobId === jobId);
  L.stageCount = jobId => { const o = { all: 0, live: 0 }; Object.keys(JP.STG).forEach(k => { o[k] = 0; }); L.candsOf(jobId).forEach(c => { o[c.stage]++; o.all++; if (JP.STG_ORDER.includes(c.stage)) o.live++; }); return o; };
  L.candMatch = c => L.matchOf(L.job(c.jobId), L.candClaims(c));
  /* 这位候选人现在等谁做什么 */
  L.candTurn = c => {
    const s = c.stage, sub = c.sub;
    if (s === 'screen') return { who: 'hr', t: '待初筛' };
    if (s === 'mgr') return { who: 'mgr', t: '待用人经理筛选' };
    if (s === 'out') return c.out && c.out.notice && !c.out.notice.sent ? { who: 'hr', t: '淘汰通知待发送' } : { who: '', t: '已淘汰' };
    if (s === 'quit') return { who: '', t: c.offer && c.offer.st === 'no' ? '候选人放弃了 Offer' : '候选人已撤回' };
    if (s === 'hired') return { who: '', t: '已接受 Offer' };
    if (s === 'offer') return sub === 'draft' ? { who: 'hr', t: 'Offer 待发送' } : { who: 'cand', t: 'Offer 已发出，等答复' };
    if (sub === 'plan') return { who: 'itv', t: '面试方案待确认' };
    if (sub === 'invite') return { who: 'hr', t: '面试邀请待发送' };
    if (sub === 'invited') return { who: 'cand', t: '已邀请，等候选人作答' };
    if (sub === 'report') return { who: 'itv', t: 'AI 面试报告待复核' };
    if (sub === 'decide') return { who: 'mgr', t: JP.STG[s].t + '后待决定' };
    if (sub === 'notify') return { who: 'hr', t: JP.STG[s].t + '通知待发送' };
    if (sub === 'slot') return { who: 'cand', t: '等候选人选时间' };
    if (sub === 'eval') return { who: s === 'hr' ? 'hr' : 'itv', t: '面试评价待填写' };
    const iv = s === 'r2' ? c.r2 : s === 'hr' ? c.hrIv : null;
    if (iv && iv.at) return JP.D(iv.at) > JP.now() ? { who: '', t: JP.STG[s].t + '已约 ' + JP.fmt.dt(iv.at) } : { who: s === 'hr' ? 'hr' : 'itv', t: '面试评价待填写' };
    return { who: JP.STG[s].who, t: JP.STG[s].t };
  };
  /* 同事的提醒：只在这位候选人还停在被提醒的那一步时有效 */
  L.remindOf = c => { const r = c.remind; if (!r) return null; const t = L.candTurn(c); return r.t === t.t && r.to === t.who ? r : null; };
  L.remindT = r => L.who(r.by) + '提醒你处理';
  L.eTodos = role => {
    const s = S().ent, out = [], jobs = s.jobs;
    const cnt = (jobId, f) => L.candsOf(jobId).filter(f);
    const add = (t, sub, go, n, ic, c) => { const r = c && L.remindOf(c); out.push({ key: go + t, t: JP.sp(t), sub: r && r.to === role ? [sub, L.remindT(r)].filter(Boolean).join(' · ') : sub, go, n: n || 0, ic: ic || 'user-list', nudge: !!(r && r.to === role) }); };
    jobs.forEach(j => {
      const jn = j.short || j.title;
      if (role === 'hr') {
        if (j.st === 'draft') { const left = j.reqs.filter(r => !r.ok).length; if (!left && j.okMgr) add('「' + jn + '」可以发布了', '任职要求已确认，JD 已生成', '/e/jobs/' + j.id + '/edit', 1, 'megaphone'); }
        const a = cnt(j.id, c => c.stage === 'screen'); if (a.length) add(a.length + ' 份简历待初筛', jn, '/e/cands?job=' + j.id + '&stage=screen', a.length);
        cnt(j.id, c => L.candTurn(c).who === 'hr' && c.stage !== 'screen').forEach(c => add(c.name + ' · ' + L.candTurn(c).t, jn, '/e/cands/' + c.id, 1, c.stage === 'out' ? 'envelope-simple' : 'paper-plane-tilt', c));
      }
      if (role === 'mgr') {
        if (j.st === 'draft') { const left = j.reqs.filter(r => !r.ok).length; if (left) add('「' + jn + '」有 ' + left + ' 条任职要求待确认', '助手按你写的工作内容起草的', '/e/jobs/' + j.id + '/edit', left, 'list-checks'); else if (!j.okMgr) add('「' + jn + '」的 JD 待你确认', '', '/e/jobs/' + j.id + '/edit', 1, 'list-checks'); }
        const a = cnt(j.id, c => c.stage === 'mgr'); if (a.length) add(a.length + ' 位候选人待筛选', jn, '/e/cands?job=' + j.id + '&stage=mgr', a.length);
        cnt(j.id, c => c.sub === 'decide').forEach(c => add(c.name + ' · ' + L.candTurn(c).t, jn, '/e/cands/' + c.id, 1, 'gavel', c));
      }
      if (role === 'itv') {
        cnt(j.id, c => L.candTurn(c).who === 'itv').forEach(c => add(c.name + ' · ' + L.candTurn(c).t, jn, c.sub === 'plan' ? '/e/iv/plan/' + c.id : c.sub === 'report' ? '/e/iv/report/' + c.id : '/e/cands/' + c.id, 1, c.sub === 'plan' ? 'list-checks' : 'clipboard-text', c));
      }
    });
    if (role === 'mgr') { const n = s.review.finds.filter(f => f.st === 'open').length; if (n) add('上一轮复盘有 ' + n + ' 条建议待确认', s.review.job, '/e/data?tab=review', n, 'arrows-clockwise'); }
    if (role === 'hr') { const n = s.treqs.filter(q => q.st === 'ok' && !q.seen).length; if (n) add(n + ' 位人才同意了查看申请', '人才搜索', '/e/talent?tab=req', n, 'users-three'); }
    return out;
  };
  L.eTodoCount = role => L.eTodos(role).length;
  /* 企业端的面试日程 */
  L.eEvents = () => {
    const out = [];
    S().ent.cands.forEach(c => {
      const j = L.job(c.jobId), jn = j.short || j.title;
      if (c.r2 && c.r2.at && JP.STG_ORDER.indexOf(c.stage) >= 3 && c.stage !== 'out') out.push({ id: 'r2' + c.id, at: c.r2.at, t: '二面', c, jn, by: c.r2.by, where: c.r2.where, done: !!c.r2.eval });
      if (c.hrIv && c.hrIv.at) out.push({ id: 'hr' + c.id, at: c.hrIv.at, t: 'HR 面', c, jn, by: 'hr', where: c.hrIv.where, done: !!c.hrIv.done });
      if (c.stage === 'ai' && c.sub === 'invited' && c.iv && c.iv.invite) out.push({ id: 'ai' + c.id, at: c.iv.invite.dl || c.iv.invite.at, t: 'AI 面试截止', c, jn, by: '', where: '线上', ai: true });
    });
    return out.sort((a, b) => (a.at < b.at ? -1 : 1));
  };
  /* 招聘数据：各环节人数、通过率、平均停留天数，都从候选人的记录里算 */
  L.funnel = jobId => {
    const cs = L.candsOf(jobId), rows = [];
    JP.STG_ORDER.forEach((k, i) => {
      const reached = cs.filter(c => c.hist.some(h => h.s === k));
      const passed = cs.filter(c => c.hist.some(h => h.s === JP.STG_ORDER[i + 1]) || (k === 'offer' && c.stage === 'hired'));
      const days = reached.map(c => { const a = c.hist.find(h => h.s === k), b = c.hist.find(h => h.s === JP.STG_ORDER[i + 1]); const end = b ? JP.D(b.at) : c.stage === 'out' && c.out && c.out.stage === k ? JP.D(c.out.at) : c.stage === k ? JP.now() : null; return end ? (end - JP.D(a.at)) / 86400000 : null; }).filter(x => x !== null);
      rows.push({ k, t: JP.STG[k].t, n: reached.length, now: cs.filter(c => c.stage === k).length, pass: passed.length, rate: reached.length ? passed.length / reached.length : 0, days: days.length ? JP.sum(days) / days.length : 0 });
    });
    return rows;
  };
  /* 人才搜索里的求职者：一批固定生成的，加上公开了简历的小刘。生成的这批不随操作变化，只算一次 */
  let TAL = null;
  L.genTalents = () => {
    if (TAL) return TAL;
    const r = JP.rng(4242), out = [], used = {};
    const extra = ['mq', 'cache', 'test', 'llm', 'obs'];
    for (let i = 1; i <= 26; i++) {
      let name; do { name = JP.pick(r, JP.NAMES.sur) + JP.pick(r, JP.NAMES.given); } while (used[name]); used[name] = 1;
      const sc = JP.pick(r, JP.SCHOOLS), level = r() < 0.25 ? 1 : r() < 0.6 ? 2 : 3, grad = r() < 0.7 ? 2027 : 2028, lv = r() < 0.3 ? 0.35 : r() < 0.6 ? 0.65 : 0.9, isData = r() < 0.2;
      const ts = JP.shuffle(r, JP.PROJ_T.filter(t => (t.b[0][0] === 'data') === isData)).slice(0, isData ? 2 : 2 + Math.floor(r() * 2)), skm = {};
      const exps = ts.map(t => { const b = JP.shuffle(r, t.b).slice(0, 3).map(x => ({ key: x[0], ev: x[2] && r() < lv ? 'ok' : 'self', t: x[1] + '。', srcName: x[2] })); b.forEach(x => { skm[x.key] = skm[x.key] === 'ok' || x.ev === 'ok' ? 'ok' : 'self'; }); return { name: t.name, one: b[0].t, key: b[0].key, ev: b.some(x => x.ev === 'ok') ? 'ok' : 'self', srcName: (b.find(x => x.ev === 'ok') || {}).srcName || '' }; });
      JP.shuffle(r, extra).slice(0, Math.floor(r() * 2)).forEach(k => { skm[k] = 'self'; });
      out.push({ id: 'tl' + i, name, sch: sc[0], tier: sc[1], deg: r() < 0.4 ? '硕士' : '本科', grad, major: JP.pick(r, JP.MAJORS), dir: isData ? '数据开发' : r() < 0.85 ? '后端开发' : '测试开发', cities: JP.shuffle(r, ['上海', '杭州', '苏州', '南京', '北京', '深圳']).slice(0, 2), level, sk: Object.keys(skm).map(k => ({ key: k, ev: skm[k] })), exps, active: 1 + Math.floor(r() * 9) });
    }
    return (TAL = out);
  };
  L.talents = () => L.memo('talents', () => {
    const out = L.genTalents().slice();
    const s = S(), p = s.profile;
    if (s.vis.on) {
      const skm = {};
      L.myClaims().forEach(c => { const e = L.exp(c.exp); if (s.vis.hide.includes(e.id)) return; c.tags.forEach(t => { if (JP.SK[t] && t !== 'oss' && t !== 'pay') skm[t] = skm[t] === 'ok' || c.ev === 'ok' ? 'ok' : 'self'; }); });
      out.unshift({ id: 'me', me: true, name: p.name, sch: p.edu[0].school, tier: p.edu[0].tier, deg: p.deg, grad: p.grad, major: p.edu[0].major, dir: p.want.dir, cities: p.want.cities, level: s.vis.level, active: 0,
        sk: Object.keys(skm).map(k => ({ key: k, ev: skm[k] })),
        exps: s.exps.filter(e => !s.vis.hide.includes(e.id) && e.claims.some(c => c.ok)).map(e => { const c = e.claims.filter(x => x.ok).sort((a, b) => (a.ev === 'ok' ? 0 : 1) - (b.ev === 'ok' ? 0 : 1))[0]; return { id: e.id, name: e.name, one: e.sum, key: c.tags[0], ev: e.claims.some(x => x.ok && x.ev === 'ok') ? 'ok' : 'self', srcName: '' }; }) });
    }
    return out;
  });
  L.talent = id => JP.by(L.talents(), id);
  /* 这位人才，企业现在能看到哪一档：1 基本信息，2 简历摘要，3 完整项目材料 */
  L.talentSee = t => { const q = S().ent.treqs.find(x => x.tid === t.id && x.st === 'ok'); return q ? 3 : Math.min(t.level, 2); };
  L.maskName = t => t.name[0] + '同学';
})();
