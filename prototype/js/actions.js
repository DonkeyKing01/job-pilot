/* JobPilot 原型 · 写数据的操作。每个操作只做一件事；两端之间的交接都在这里，标了「交接」的就是。 */
(function () {
  'use strict';
  const JP = window.JP, L = JP.L;
  const A = (JP.A = {});
  const S = () => JP.S;
  const F7 = (JP.F7 = ['已投递', '简历筛选', '笔试', '一面', '二面', 'HR 面', 'Offer']);
  const F6 = (JP.F6 = ['已投递', '简历筛选', 'AI 面试', '二面', 'HR 面', 'Offer']);
  const CO = '澄明支付';

  /* 写进记录的文字都过一遍 JP.sp，拼接处的中英文之间补上空格 */
  const log = (t, o) => { S().log.unshift(Object.assign({ at: JP.stamp(), t: JP.sp(t) }, o || {})); };
  const msg = o => { S().msgs.unshift(Object.assign({ id: JP.uid('n'), at: JP.stamp(), read: false, src: 'sync' }, o, { t: JP.sp(o.t) })); };
  const tl = (a, t, src) => { a.tl.push({ at: JP.stamp(), t: JP.sp(t), src: src || 'sys' }); a.upd = JP.stamp(); };
  const emsg = o => { S().ent.msgs.unshift(Object.assign({ id: JP.uid('em'), at: JP.stamp() }, o, { t: JP.sp(o.t) })); };
  const chist = (c, t) => { (c.acts = c.acts || []).push({ at: JP.stamp(), by: JP.me.id, t: JP.sp(t) }); };
  const later = (n, k, o) => { S().queue.push(Object.assign({ at: (S().clock || 0) + n, k }, o || {})); };
  const fill = (t, o) => JP.sp(t.replace(/\{(\w+)\}/g, (_, k) => (o[k] === undefined ? '' : o[k])));
  A.fill = fill;
  const act = (n, fn) => JP.set(s => { JP.tick(n); fn(s); });

  /* ── 项目经历 ───────────────────────────────────────── */
  const TAGS = [[/\bGo\b|Golang|Java|Spring/i, 'go'], [/Redis|缓存/, 'cache'], [/分布式|幂等|一致|Raft|限流/, 'dist'], [/性能|延迟|QPS|耗时|毫秒|P9\d|压测|吞吐/, 'perf'], [/MySQL|索引|慢查询|SQL|数据库|表结构/i, 'sql'], [/设计|方案|架构/, 'design'], [/团队|协调|对齐|推动|沟通|协作/, 'collab'], [/测试|覆盖率/, 'test'], [/Python/i, 'py'], [/模型|问答|检索/, 'llm'], [/支付|对账|订单|交易/, 'pay'], [/Kafka|消息队列|RocketMQ/i, 'mq'], [/部署|Docker|容器/i, 'ops'], [/监控|告警|排查|线上问题/, 'obs'], [/前端|React|Vue|页面/i, 'fe']];
  A.guessTags = t => TAGS.filter(x => x[0].test(t)).map(x => x[1]);
  A.claimOk = (id, yes) => act(1, () => {
    const x = L.claim(id); if (!x) return;
    if (yes) { x.c.ok = true; delete x.c.guess; delete x.c.note; } else x.e.claims = x.e.claims.filter(c => c.id !== id);
  });
  A.claimsOkAll = expId => act(1, () => { const e = L.exp(expId); let n = 0; e.claims.forEach(c => { if (!c.ok && !c.guess) { c.ok = true; n++; } }); if (n) log('你确认了「' + e.name + '」的 ' + n + ' 条经历描述。'); });
  A.claimEdit = (id, text) => act(1, () => { const x = L.claim(id); if (!x || !text.trim()) return; x.c.text = text.trim(); x.c.tags = x.c.tags.length ? x.c.tags : A.guessTags(text); delete x.c.fix; });
  A.claimDel = id => act(1, s => { const x = L.claim(id); if (!x) return; x.e.claims = x.e.claims.filter(c => c.id !== id); s.resumes.forEach(r => { if (!r.locked) r.items.forEach(it => { it.bullets.forEach(b => { if (b.c === id) { b.t = b.t || x.c.text; b.c = null; } }); }); }); });
  A.claimAdd = (expId, text) => { const id = JP.uid('c'); act(1, () => { L.exp(expId).claims.push({ id, text: text.trim(), ev: 'self', ok: true, tags: A.guessTags(text), from: '你自己填写的' }); }); return id; };
  A.expAdd = o => { const id = JP.uid('p'); act(1, s => { s.exps.push(Object.assign({ id, kind: 'proj', type: '个人项目', name: '新的项目经历', role: '', time: '', sum: '', files: [], claims: [] }, o || {})); }); return id; };
  /* 添加一个项目文件夹：只记下文件名、类型和大小，不读文件内容 */
  A.projAdd = o => {
    const id = JP.uid('p');
    act(2, s => {
      const files = (o.files || []).map(f => ({ id: JP.uid('f'), name: f.name, type: extOf(f.name), from: '文件夹', size: A.sizeT(f.size || 0), dir: f.dir || '', meta: true, secs: [] }));
      s.exps.unshift({ id, kind: 'proj', type: o.type, name: o.name, role: '', time: '', sum: '', files, claims: [], folder: { name: o.folder || o.name } });
      log('你添加了项目文件夹「' + o.name + '」，记下 ' + files.length + ' 个文件的名称和类型。', { go: '/s/resume/exp/' + id });
    });
    return id;
  };
  A.expSet = (id, patch) => act(0, () => { Object.assign(L.exp(id), patch); });
  A.expDel = id => act(1, s => { s.exps = s.exps.filter(e => e.id !== id); s.resumes.forEach(r => { if (!r.locked) r.items = r.items.filter(it => it.exp !== id); }); });

  /* 给一条经历补上材料之后：改状态、关掉相关的提升计划、记下哪些已经投出去的岗位可以补发 */
  const afterEvidence = (s, x, fname) => {
    s.tasks.forEach(k => { if (k.claim === x.c.id && k.kind === 'evidence' && !k.done) { k.done = true; k.doneAt = JP.stamp(); } });
    s.apps.forEach(a => {
      if (a.at < 0 || a.st === 'end' || L.job(a.jobId).site !== 'in') return;
      const r = L.resume(a.resume); if (!r || !r.items.some(it => it.bullets.some(b => b.c === x.c.id))) return;
      (a.supp = a.supp || []).push({ id: JP.uid('sp'), claim: x.c.id, name: fname, at: JP.stamp(), sent: '' });
    });
    log('「' + x.e.name + '」里有 1 条经历描述补上了材料：' + fname + '。');
  };
  A.evidenceFromRepo = (claimId, fileId) => act(3, s => {
    const x = L.claim(claimId), e = x?.e, f = JP.by(e?.repo?.more || [], fileId);
    if (!f || x.c.ev !== 'self') return;
    const lines = f.secs.flatMap(sec => sec.p.map(q => ({ f: f.id, loc: sec.h, q })));
    const results = lines.filter(l => /P99\s*\d+(?:\.\d+)?\s*ms/i.test(l.q));
    const range = /(从\s*)(\d+(?:\.\d+)?)(\s*毫秒降到\s*)(\d+(?:\.\d+)?)(\s*毫秒)/;
    const before = results.find(l => /优化前/.test(l.q)), after = results.find(l => /优化后/.test(l.q));
    let source = lines.find(l => l.q.trim().includes(x.c.text.trim().replace(/[。.]$/, '')));
    if (before && after && /P99/i.test(x.c.text) && range.test(x.c.text)) {
      const [a, b] = [before, after].map(l => Number(l.q.match(/P99\s*(\d+(?:\.\d+)?)/i)[1]));
      source = after;
      const text = x.c.text.replace(range, (_, from, oldA, to, oldB, unit) => from + Math.round(a) + to + Math.round(b) + unit);
      if (text !== x.c.text) x.c.fix = { text, why: `材料中的 P99 延迟从 ${a} 毫秒降到 ${b} 毫秒，建议按实测值取整。` };
    }
    if (!source) return;
    e.repo.more = e.repo.more.filter(y => y.id !== fileId); e.files.push(f);
    x.c.ev = 'ok'; x.c.src = source; delete x.c.from;
    afterEvidence(s, x, f.name);
  });
  A.claimFix = (id, yes) => act(1, () => { const x = L.claim(id); if (!x || !x.c.fix) return; if (yes) x.c.text = x.c.fix.text; delete x.c.fix; });
  const extOf = n => { const m = /\.([a-z0-9]+)$/i.exec(n); const e = m ? m[1].toLowerCase() : '';
    return /^(md|markdown)$/.test(e) ? 'md'
      : /^(txt|log|out|csv|tex)$/.test(e) ? 'txt'
      : /^(pdf)$/.test(e) ? 'pdf'
      : /^(ppt|pptx|key|odp)$/.test(e) ? 'ppt'
      : /^(doc|docx|odt|pages|rtf|xls|xlsx|ods|numbers)$/.test(e) ? 'doc'
      : /^(png|jpg|jpeg|gif|webp|bmp|svg|heic)$/.test(e) ? 'img'
      : /^(mp4|mov|avi|mkv|wmv|m4v|webm)$/.test(e) ? 'video'
      : /^(zip|rar|7z|gz|tar|tgz|bz2)$/.test(e) ? 'zip'
      : /^(go|java|py|js|mjs|cjs|ts|tsx|jsx|c|h|cpp|cc|hpp|rs|rb|php|swift|kt|cs|sql|sh|bash|lua|html|htm|css|scss|less|json|yml|yaml|xml|toml|ini|conf|cfg|gradle|m|r|scala|pl|vue|svelte|proto)$/.test(e) ? 'code'
      : 'file'; };
  A.extOf = extOf;
  A.sizeT = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  const toSecs = text => { const lines = String(text || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean).slice(0, 60); return lines.length ? [{ h: '', p: lines }] : []; };
  /* 用户自己上传一份材料给某条经历。读得出文字的，找和这句话对得上的那一行；读不出的，按用户指定的算。 */
  A.evidenceUpload = (claimId, meta) => act(2, s => {
    const x = L.claim(claimId); if (!x) return;
    const type = extOf(meta.name), f = { id: JP.uid('f'), name: meta.name, type, from: '你上传的', size: A.sizeT(meta.size || 0), secs: toSecs(meta.text) };
    x.e.files.push(f);
    const nums = (x.c.text.match(/\d+(\.\d+)?/g) || []);
    const line = f.secs.length ? f.secs[0].p.find(p => nums.some(n => p.includes(n))) : '';
    if (f.secs.length && !line && nums.length) { x.c.attach = f.id; log('「' + x.e.name + '」新增了材料 ' + f.name + '，但里面没找到和这句话对得上的内容，这条仍然是仅本人描述。'); return; }
    x.c.ev = 'ok'; x.c.src = { f: f.id, loc: line ? '匹配到的一行' : '整份文件', q: line || '', byUser: !line }; delete x.c.from;
    if (!f.secs.length) f.secs = [{ h: '说明', p: ['这类文件还不能读出文字，按你指定的作为这条经历的材料。'] }];
    afterEvidence(s, x, f.name);
  });

  /* 按用户确认的分组整理已上传的材料，经历描述先标成待确认 */
  // 在局部草稿中调整分组。演示批次中只有部分文件附带文字证据，其余也保留文件名和大小。
  A.importDraft = bid => {
    const b = JP.by(S().inbox, bid), plan = S().inboxPlan[bid];
    if (!b || !plan?.length) return [];
    return JP.clone(plan).map(p => {
      const remaining = p.files.slice();
      const files = b.files.filter(f => f.g === p.g).map(f => {
        const i = remaining.findIndex(x => x.name === f.name || f.name.endsWith('/' + x.name));
        return i >= 0 ? remaining.splice(i, 1)[0] : { id: JP.uid('f'), name: f.name, type: f.type,
          size: f.size, from: '你上传的', secs: [] };
      });
      return { ...p, files: files.concat(remaining) };
    });
  };
  A.organize = (bid, draft) => act(4, s => {
    const b = JP.by(s.inbox, bid);
    if (!b || b.st !== 'new' || !Array.isArray(draft) || !draft.length) return;
    if (draft.some(p => !p.name.trim() || !p.files.length)) return;
    const made = JP.clone(draft).map(e => {
      delete e.g;
      e.name = e.name.trim();
      e.claims.forEach(c => { c.at = JP.stamp(); });
      return e;
    });
    made.forEach(e => s.exps.push(e));
    b.st = 'done'; b.into = made.map(e => e.id); b.doneAt = JP.stamp();
    log('把「' + b.name + '」的 ' + b.files.length + ' 个文件整理成了 ' + made.length + ' 段项目经历，共 ' + JP.sum(made, e => e.claims.length) + ' 条经历描述，等你确认。', { k: 'you', go: '/s/resume/exp/' + made[0].id });
  });
  const pickLines = text => { const seen = {}, out = []; String(text || '').split(/[\r\n。；;]+/).map(x => x.replace(/^[\s#>*\-\d.、]+/, '').trim()).forEach(x => { if (x.length < 10 || x.length > 70 || seen[x]) return; if (/\d/.test(x) || /^(实现|设计|负责|优化|搭建|完成|重构|主导|参与|支持|基于|使用|通过)/.test(x)) { seen[x] = 1; out.push(x); } }); return out.slice(0, 6); };
  A.upload = (name, metas) => { const bid = JP.uid('b'); act(2, s => {
    const files = metas.map(m => ({ name: m.name, type: extOf(m.name), size: A.sizeT(m.size || 0), g: 'a' }));
    const fobjs = metas.map(m => ({ id: JP.uid('f'), name: m.name, type: extOf(m.name), from: '你上传的', size: A.sizeT(m.size || 0), secs: toSecs(m.text) }));
    const claims = [];
    metas.forEach((m, i) => pickLines(m.text).forEach(t => { if (claims.length < 8) claims.push({ id: JP.uid('c'), text: /[。.]$/.test(t) ? t : t + '。', ev: 'ok', ok: false, tags: A.guessTags(t), src: { f: fobjs[i].id, loc: '原文', q: t } }); }));
    s.inbox.unshift({ id: bid, name, at: JP.stamp(), st: 'new', files, own: true, unread: metas.filter(m => !m.text).length });
    s.inboxPlan[bid] = [{ g: 'a', id: JP.uid('p'), kind: 'proj', type: '个人项目', name, role: '', time: '', sum: '', files: fobjs, claims }];
    log('收到你上传的「' + name + '」，' + files.length + ' 个文件。', { go: '/s/resume/import/' + bid });
  }); return bid; };

  /* ── 偏好、职位 ─────────────────────────────────────── */
  A.prefSet = (id, st) => act(1, s => { const p = JP.by(s.prefs, id); if (!p) return; if (st === 'del') s.prefs = s.prefs.filter(x => x.id !== id); else p.st = st; if (st === 'on') log('记住了：' + p.t + '。之后这类职位会排到后面，不会藏起来。'); });
  A.prefAdd = (t, key) => act(1, s => { s.prefs.push({ id: JP.uid('pf'), t, from: '你在职位页说的', at: JP.stamp(), st: 'on', key: key || '' }); });
  A.fav = id => act(0, s => { s.fav = s.fav.includes(id) ? s.fav.filter(x => x !== id) : s.fav.concat(id); });
  A.skip = id => act(0, s => { s.skip = s.skip.includes(id) ? s.skip.filter(x => x !== id) : s.skip.concat(id); });
  A.wantSet = patch => act(0, s => { Object.assign(s.profile.want, patch); if (patch.dir) { const k = L.catOfDir(patch.dir); if (k) s.capRole = k; } });
  A.profileSet = patch => act(0, s => { Object.assign(s.profile, patch); });

  /* 软条件：一句话 → 标签 + 权重。认不出关键词就按通用偏好记，权重 1 */
  const SOFT_RULES = [
    ['大小周', ['双休', '不加班'], 3], ['加班', ['不加班'], 2], ['996', ['不加班'], 3],
    ['带教', ['带教', '团队小'], 2], ['导师', ['带教'], 2], ['外包', ['自研产品'], 2],
    ['远程', ['远程'], 2], ['大厂', ['大厂', '流程规范'], 2], ['稳定', ['大厂'], 1],
    ['成长', ['成长空间'], 2], ['转正', ['转正机会'], 2], ['薪资', ['薪资兑现'], 2]
  ];
  const softOf = t => {
    const hit = SOFT_RULES.filter(r => t.includes(r[0]));
    return { tags: hit.length ? Array.from(new Set([].concat.apply([], hit.map(r => r[1])))) : ['偏好'], w: hit.length ? Math.max.apply(null, hit.map(r => r[2])) : 1 };
  };
  A.wantSoftAdd = t => act(1, s => {
    const x = softOf(t);
    (s.profile.want.soft = s.profile.want.soft || []).push({ id: JP.uid('sf'), t: t.trim(), tags: x.tags, w: x.w, from: '你自己说的', at: JP.stamp(), st: 'on' });
  });
  A.wantSoftDel = id => act(1, s => { s.profile.want.soft = (s.profile.want.soft || []).filter(x => x.id !== id); });
  A.wantSoftOn = (id, st) => act(0, s => { const x = JP.by(s.profile.want.soft || [], id); if (x) x.st = st ? 'on' : 'off'; });

  /* 按任职要求从经历里挑内容，排出一版简历 */
  const tailor = job => {
    const ks = [].concat.apply([], job.reqs.map(r => L.keysOf(r.key)));
    const rel = c => (c.tags.some(t => ks.includes(t)) ? 2 : 0) + (c.ev === 'ok' ? 1 : 0);
    const items = S().exps.map(e => {
      const cs = e.claims.filter(c => c.ok).sort((a, b) => rel(b) - rel(a));
      const hit = cs.filter(c => rel(c) >= 2);
      const use = (hit.length ? hit.concat(cs.filter(c => rel(c) < 2).slice(0, 1)) : cs.slice(0, 2)).slice(0, 4);
      return { exp: e.id, kind: e.kind, score: hit.length, bullets: use.map(c => ({ id: JP.uid('b'), c: c.id, t: '' })) };
    }).filter(it => it.bullets.length);
    const interns = items.filter(i => i.kind === 'intern').sort((a, b) => b.score - a.score);
    const projs = items.filter(i => i.kind !== 'intern').sort((a, b) => b.score - a.score).filter((it, i) => it.score > 0 || i < 2).slice(0, 4);
    return interns.concat(projs).map(it => ({ exp: it.exp, bullets: it.bullets }));
  };
  A.tailor = tailor;
  A.startApp = jobId => { let id = ''; act(3, s => {
    const had = L.appOfJob(jobId); if (had) { id = had.id; return; }
    const job = L.job(jobId), name = L.co(job.co).name + ' · ' + (job.short || job.title);
    id = JP.uid('a'); const rid = JP.uid('r');
    s.resumes.push({ id: rid, base: 'r_' + id, appId: id, name, n: 1, locked: false, at: JP.stamp(), skills: s.profile.skills, pending: [], items: tailor(job), log: '助手按任职要求从你的经历里挑选' });
    s.apps.push({ id, jobId, co: job.co, flow: job.co === 'cm' ? F6 : F7, at: -1, st: 'prep', src: job.site === 'in' ? 'sync' : 'hand', resume: rid, note: '', upd: JP.stamp(), dl: { at: job.dl, t: '网申截止' },
      tl: [{ at: JP.stamp(), t: '开始准备，助手做了匹配分析，生成定制简历第 1 版', src: 'sys' }], ws: { sig: L.sigOf(job, L.myClaims()), matchAt: JP.stamp() } });
    log('开始准备「' + name + '」：做了匹配分析，生成了定制简历第 1 版。', { go: '/s/apps/' + id });
  }); return id; };
  A.wsRefresh = appId => act(1, () => { const a = L.app(appId); a.ws.sig = L.sigOf(L.job(a.jobId), L.myClaims()); a.ws.matchAt = JP.stamp(); tl(a, '刷新了匹配分析'); });
  A.appDrop = appId => act(1, s => { const a = L.app(appId); if (a.at < 0) { s.apps = s.apps.filter(x => x.id !== appId); s.resumes = s.resumes.filter(r => r.appId !== appId); } else { a.st = 'end'; a.note = '你已撤回投递'; a.endAt = JP.stamp(); delete a.invite; delete a.ev; tl(a, '你撤回了投递', 'hand'); const c = L.candOfApp(appId); if (c) { c.stage = 'quit'; c.sub = ''; c.pending = null; chist(c, '候选人撤回了投递'); emsg({ from: c.name, t: '撤回了投递', cand: c.id }); } } });
  /* 手动添加一条在别处投的记录 */
  A.extAdd = o => { const id = JP.uid('a'); act(1, s => {
    const cid = JP.uid('x'), jid = JP.uid('xj');
    (s.xcos = s.xcos || {})[cid] = { id: cid, name: o.co, ch: o.co[0], size: '', ind: '', city: o.city || '', intro: '', facts: [] };
    const base = JP.JOBS[0];
    (s.xjobs = s.xjobs || []).push({ id: jid, co: cid, title: o.title, type: '校招', cat: 'be', dir: '后端开发', city: o.city || '上海', pay: '未填写', min: 0, max: 0, dl: JP.stamp(), posted: '', site: 'out', srcName: '手动添加', wk: '未知', plus: [], duties: [], reqs: JP.clone(base.reqs).map((r, i) => Object.assign(r, { id: jid + 'r' + i })), hard: { grad: 2027, deg: '本科', start: '', city: o.city || '上海' }, st: 'open' });
    const r0 = L.versOf('r0')[0];
    s.apps.push({ id, jobId: jid, co: cid, flow: F7, at: o.at || 0, st: o.at ? 'go' : 'wait', src: 'hand', resume: r0.id, note: '', since: JP.stamp().slice(0, 10), upd: JP.stamp(), tl: [{ at: JP.stamp(), t: '手动添加，当前在「' + F7[o.at || 0] + '」', src: 'hand' }], ws: {} });
  }); return id; };
  A.appSet = (appId, o) => act(1, () => {
    const a = L.app(appId);
    if (o.at !== undefined) a.at = o.at;
    if (o.st) a.st = o.st;
    if (o.st === 'wait') a.since = JP.stamp().slice(0, 10);
    if (o.st === 'end') { a.endAt = JP.stamp(); a.note = a.flow[a.at] + '未通过'; delete a.ev; }
    if (o.ev) a.ev = o.ev; else if (o.st && o.st !== 'go') delete a.ev;
    if (o.st === 'go' && !a.ev) a.note = '';
    a.src = 'hand'; tl(a, '你把进度改成了「' + L.appInfo(a).label + '」', 'hand');
  });

  /* ── 简历 ───────────────────────────────────────────── */
  const touch = r => { r.at = JP.stamp(); };
  const applyChange = (r, p, newId = () => JP.uid('b')) => {
    const find = bid => { for (const it of r.items) { const i = it.bullets.findIndex(b => b.id === bid); if (i >= 0) return { it, i }; } return null; };
    if (p.kind === 'edit') { const f = find(p.bid); if (f) { const b = f.it.bullets[f.i]; if (p.c && L.claim(p.c)) { b.c = p.c; b.t = ''; } else b.t = p.after; } }
    if (p.kind === 'add') { const it = r.items.find(x => x.exp === p.exp); if (it) it.bullets.push({ id: newId(), c: p.c || null, t: p.c ? '' : p.after }); }
    if (p.kind === 'del') { const f = find(p.bid); if (f) f.it.bullets.splice(f.i, 1); }
    if (p.kind === 'move') { const i = r.items.findIndex(x => x.exp === p.exp); if (i >= 0) { const it = r.items.splice(i, 1)[0]; r.items.splice(Math.min(p.to, r.items.length), 0, it); } }
    if (p.kind === 'drop') r.items = r.items.filter(x => x.exp !== p.exp);
    if (p.kind === 'addItem') r.items.push({ exp: p.exp, bullets: p.bullets.map(c => ({ id: newId(), c, t: '' })) });
  };
  // 在副本上按最终采纳顺序预览，编辑过的来源、删减和排序也与定稿一致。
  A.resumePreview = r => {
    if (!r || r.locked || !r.pending.length) return r;
    const copy = JP.clone(r);
    let n = 0;
    copy.pending.forEach(p => applyChange(copy, p, () => 'preview-' + (++n)));
    return copy;
  };
  // 备份只含编辑内容，绝不复制授权、投递状态或之前的备份。
  const draftData = r => JP.clone({ skills: r.skills, items: r.items, pending: r.pending });
  const backup = (r, data, label) => {
    const history = r.backups ||= [];
    data.items.forEach(it => it.bullets.forEach(b => { b.t = L.bullet(r, b).text; }));
    if (history.length && JSON.stringify(history[0].data) === JSON.stringify(data)) return history[0].id;
    const id = JP.uid('backup');
    history.unshift({ id, at: JP.stamp(), label, data });
    if (history.length > 15) history.length = 15;
    return id;
  };
  const editResume = (rid, minutes, label, fn) => {
    const r = L.resume(rid);
    if (!r || r.locked) return;
    act(minutes, () => {
      const before = draftData(r);
      fn();
      if (JSON.stringify(before) !== JSON.stringify(draftData(r))) backup(r, before, label);
    });
  };
  JP.ResumeHistory = {
    save(rid, label = '修改') {
      const r = L.resume(rid);
      if (!r) return '';
      let id;
      JP.set(() => { id = backup(r, draftData(r), label); });
      return id;
    },
    list(rid) {
      return JP.clone(L.resume(rid)?.backups || []);
    },
    restore(rid, snapshotId) {
      const original = L.resume(rid), old = original?.backups?.find(x => x.id === snapshotId);
      if (!old) return '';
      if (old.data.items.some(x => !L.exp(x.exp))) {
        JP.toast('备份中的项目已删除，请先补回这段经历');
        return '';
      }
      // 已定稿的文本及已投递的引用保持不变。恢复旧稿时另存一版。
      const id = original.locked ? A.rNew(rid) : rid;
      act(1, () => {
        const target = L.resume(id);
        backup(target, draftData(target), '恢复备份');
        Object.assign(target, JP.clone(old.data));
        target.log = '恢复第 ' + original.n + ' 版的备份';
        touch(target);
      });
      return id;
    }
  };
  A.rAccept = (rid, pid) => editResume(rid, 1, '采纳建议', () => { const r = L.resume(rid), p = JP.by(r.pending, pid); if (!p) return; applyChange(r, p); r.pending = r.pending.filter(x => x.id !== pid); touch(r); });
  A.rReject = (rid, pid) => editResume(rid, 0, '跳过建议', () => { const r = L.resume(rid); r.pending = r.pending.filter(x => x.id !== pid); touch(r); });
  A.rAcceptAll = rid => editResume(rid, 1, '批量采纳', () => { const r = L.resume(rid); r.pending.forEach(p => applyChange(r, p)); r.pending = []; touch(r); });
  A.rPropose = (rid, list) => editResume(rid, 2, '助手改写', () => { const r = L.resume(rid); list.forEach(p => r.pending.push(Object.assign({ id: JP.uid('pd') }, p))); touch(r); });
  A.rBullet = (rid, bid, text) => editResume(rid, 0, '编辑描述', () => { const r = L.resume(rid); r.items.forEach(it => it.bullets.forEach(b => { if (b.id !== bid) return; const x = b.c ? L.claim(b.c) : null; b.t = x && x.c.text === text.trim() ? '' : text.trim(); })); r.pending = r.pending.filter(p => p.bid !== bid); touch(r); });
  A.rBulletDel = (rid, bid) => editResume(rid, 0, '删除描述', () => { const r = L.resume(rid); r.items.forEach(it => { it.bullets = it.bullets.filter(b => b.id !== bid); }); r.pending = r.pending.filter(p => p.bid !== bid); touch(r); });
  A.rBulletAdd = (rid, expId, claimId, text) => { const id = JP.uid('b'); editResume(rid, 0, '新增描述', () => { const r = L.resume(rid), it = r.items.find(x => x.exp === expId); if (it) it.bullets.push({ id, c: claimId || null, t: claimId ? '' : (text || '') }); touch(r); }); return id; };
  A.rMove = (rid, expId, to) => editResume(rid, 0, '调整顺序', () => { const r = L.resume(rid), i = r.items.findIndex(x => x.exp === expId); if (i < 0 || to < 0 || to >= r.items.length) return; const it = r.items.splice(i, 1)[0]; r.items.splice(to, 0, it); r.pending = r.pending.filter(p => !(p.kind === 'move' && p.exp === expId)); touch(r); });
  A.rItemDel = (rid, expId) => editResume(rid, 0, '移除经历', () => { const r = L.resume(rid); r.items = r.items.filter(x => x.exp !== expId); r.pending = r.pending.filter(p => p.exp !== expId); touch(r); });
  A.rItemAdd = (rid, expId) => editResume(rid, 0, '添加经历', () => { const r = L.resume(rid), e = L.exp(expId); if (!e || r.items.some(x => x.exp === expId)) return; const cs = e.claims.filter(c => c.ok).sort((a, b) => (a.ev === 'ok' ? 0 : 1) - (b.ev === 'ok' ? 0 : 1)).slice(0, 3); const it = { exp: expId, bullets: cs.map(c => ({ id: JP.uid('b'), c: c.id, t: '' })) }; const at = e.kind === 'intern' ? r.items.filter(x => (L.exp(x.exp) || {}).kind === 'intern').length : r.items.length; r.items.splice(at, 0, it); touch(r); });
  A.rSkills = (rid, t) => editResume(rid, 0, '编辑技能', () => { const r = L.resume(rid); r.skills = t; touch(r); });
  /* 定稿：这一版不能再改，文字固定下来 */
  A.rLock = rid => act(2, () => {
    const r = L.resume(rid); if (r.locked) return;
    if (r.pending.length) backup(r, draftData(r), '定稿');
    r.items.forEach(it => it.bullets.forEach(b => { b.t = L.bullet(r, b).text; }));
    r.pending = []; r.locked = true; touch(r);
    const a = r.appId && L.app(r.appId); if (a) { tl(a, '定制简历第 ' + r.n + ' 版定稿'); a.ws.rsig = a.ws.sig; }
    log(L.resumeLabel(r) + '已定稿。', a ? { go: '/s/apps/' + a.id + '/submit' } : {});
  });
  A.rNew = rid => { const id = JP.uid('r'); act(1, s => {
    const r = L.resume(rid), top = L.versOf(r.base)[0], n = JP.clone(r);
    delete n.backups;
    n.id = id; n.n = top.n + 1; n.locked = false; n.at = JP.stamp(); n.pending = []; n.log = '从第 ' + r.n + ' 版复制';
    n.items.forEach(it => it.bullets.forEach(b => { b.id = JP.uid('b'); if (b.c) { const x = L.claim(b.c); if (x && x.c.text === b.t) b.t = ''; } }));
    s.resumes.push(n);
    const a = r.appId && L.app(r.appId); if (a && a.at < 0) a.resume = id;
  }); return id; };

  /* ── 投递【交接：简历和项目材料 → 企业端「候选人」】 ───────────────────── */
  const snap = (a, job, r, share) => {
    const p = S().profile;
    return { id: 'cL' + a.id, me: true, appId: a.id, jobId: job.id, name: p.name, sch: p.edu[0].school, tier: p.edu[0].tier, deg: p.deg, grad: p.grad, major: p.edu[0].major, edu: JP.clone(p.edu), skills: r.skills, phone: p.phone, mail: p.mail, start: p.want.start,
      src: a.fromInvite ? '邀请投递' : '主动投递', stage: 'screen', sub: '', at: JP.stamp(), hist: [{ s: 'screen', at: JP.stamp(), by: 'sys' }], notes: [], acts: [], decisions: [], resumeN: r.n, resumeName: '定制简历第 ' + r.n + ' 版', supp: [], seenBy: {},
      hard: L.hardOf(job, L.mePerson()),
      exps: r.items.map(it => { const e = L.exp(it.exp), full = share.full.includes(it.exp); return { id: e.id, kind: e.kind, name: e.name, role: e.role, time: e.time, full,
        bullets: it.bullets.map(b => { const v = L.bullet(r, b), c = v.claim, f = c && c.src ? L.file(e, c.src.f) : null; return { t: v.text, ev: v.ev, key: v.tags[0] || '', tags: v.tags.slice(), cid: b.c || '', srcName: f ? f.name : '', src: f && full ? { file: JP.clone(f), loc: c.src.loc, q: c.src.q } : null }; }) }; }) };
  };
  A.submit = (appId, share) => act(3, s => {
    const a = L.app(appId), job = L.job(a.jobId), r = L.resume(a.resume); if (!r || !r.locked || a.at >= 0) return;
    a.at = 0; a.st = 'wait'; a.since = JP.stamp().slice(0, 10); a.sentAt = JP.stamp(); a.share = share; a.note = '';
    tl(a, '投递，用的是定制简历第 ' + r.n + ' 版' + (share.full.length ? '，附了 ' + share.full.length + ' 段经历的材料' : ''), job.site === 'in' ? 'sync' : 'hand');
    if (job.co === 'cm') { s.ent.cands = s.ent.cands.filter(c => c.appId !== appId); const c = snap(a, job, r, share); s.ent.cands.unshift(c); emsg({ from: c.name, t: '投递了「' + (job.short || job.title) + '」', cand: c.id }); }
    log('已向' + L.co(job.co).name + '投递「' + (job.short || job.title) + '」。', { go: '/s/apps/' + appId });
  });
  /* 【交接：投递后补充的材料 → 企业端候选人详情】 */
  A.suppSend = (appId, yes) => act(2, s => {
    const a = L.app(appId), c = L.candOfApp(appId);
    (a.supp || []).forEach(sp => {
      if (sp.sent || sp.skip) return;
      if (!yes) { sp.skip = true; return; }
      sp.sent = JP.stamp();
      const x = L.claim(sp.claim); if (!c || !x) return;
      c.exps.forEach(e => e.bullets.forEach(b => { if (b.cid !== sp.claim) return; const f = x.c.src ? L.file(x.e, x.c.src.f) : null; b.ev = x.c.ev; b.t = x.c.text; b.srcName = f ? f.name : sp.name; b.late = JP.stamp(); if (f && e.full) b.src = { file: JP.clone(f), loc: x.c.src.loc, q: x.c.src.q }; }));
      c.supp.push({ at: JP.stamp(), name: sp.name, text: x.c.text });
      emsg({ from: c.name, t: '补充了 1 份材料：' + sp.name, cand: c.id });
    });
    if (yes) { tl(a, '把新补的材料同步给了' + L.co(a.co).name, 'sync'); log('新材料已同步给' + L.co(a.co).name + '。'); }
  });

  /* ── 面试邀请、选时间 ───────────────────────────────── */
  A.slotPick = (appId, slot) => act(2, () => {
    const a = L.app(appId), inv = a.invite; if (!inv) return;
    inv.st = 'done'; inv.picked = slot;
    a.ev = { at: slot, dur: 45, t: inv.round, where: inv.where || '线上' }; a.st = 'go';
    tl(a, inv.round + '定在 ' + JP.fmt.mdw(slot) + ' ' + JP.fmt.hm(slot), a.src);
    const c = L.candOfApp(appId);
    if (c) { const iv = c.stage === 'hr' ? c.hrIv : c.r2; if (iv) iv.at = slot; c.sub = ''; emsg({ from: c.name, t: '选了' + inv.round + '时间：' + JP.fmt.mdw(slot) + ' ' + JP.fmt.hm(slot), cand: c.id }); }
    else log('已回复' + L.co(a.co).name + '，' + inv.round + '定在 ' + JP.fmt.dt(slot) + '。');
  });
  A.msgRead = id => act(0, s => { if (id) { const m = JP.by(s.msgs, id); if (m) m.read = true; } else s.msgs.forEach(m => { m.read = true; }); });
  A.snooze = (key, on) => act(0, s => { if (on) s.snooze[key] = 1; else delete s.snooze[key]; });

  /* ── 日程冲突、结果核实、Offer ─────────────────────────── */
  A.clashSend = (appId, text) => act(2, () => {
    const a = L.app(appId); a.ev.moving = true; a.ev.asked = { at: JP.stamp(), text };
    tl(a, '给' + (a.contact || 'HR') + '发了改期邮件', 'hand'); log('改期邮件已发给' + L.co(a.co).name + '的' + (a.contact || 'HR') + '，收到回复会告诉你。');
    later(6, 'resched', { appId });
  });
  A.clashKeep = key => A.snooze(key, true);
  A.verifyMail = (appId, isResult) => act(1, () => {
    const a = L.app(appId);
    if (isResult) { a.st = 'end'; a.note = a.flow[a.at] + '未通过'; a.endAt = JP.stamp(); tl(a, '你核实了邮件：' + a.flow[a.at] + '未通过', 'hand'); }
    else { a.st = 'wait'; a.since = a.tl[a.tl.length - 2] ? a.tl[a.tl.length - 2].at.slice(0, 10) : JP.stamp().slice(0, 10); a.note = ''; tl(a, '你核实了邮件：不是结果通知', 'hand'); }
    a.mail.checked = true;
  });
  A.offerAsk = (appId, kind, text) => act(2, () => { const a = L.app(appId); a.offer.asked = { kind, at: JP.stamp(), text }; tl(a, kind === 'delay' ? '发邮件申请延期答复' : '发邮件询问书面 Offer 和未确认的条款', 'hand'); log((kind === 'delay' ? '延期答复的邮件' : '询问书面 Offer 的邮件') + '已发给' + L.co(a.co).name + '。'); });
  A.offerAns = (appId, yes) => act(2, () => {
    const a = L.app(appId); a.offer.ans = yes ? 'yes' : 'no'; a.offer.ansAt = JP.stamp();
    if (yes) { a.note = '已接受 Offer'; tl(a, '你接受了 Offer', 'hand'); } else { a.st = 'end'; a.note = '你放弃了 Offer'; a.endAt = JP.stamp(); tl(a, '你放弃了 Offer', 'hand'); }
    /* 【交接：Offer 的答复 → 企业端候选人】只有在这里投的职位，对方才会同步收到 */
    const c = L.candOfApp(appId); if (c) { c.stage = yes ? 'hired' : 'quit'; c.sub = ''; c.offer.st = yes ? 'yes' : 'no'; chist(c, yes ? '候选人接受了 Offer' : '候选人放弃了 Offer'); emsg({ from: c.name, t: yes ? '接受了 Offer' : '放弃了 Offer', cand: c.id }); }
  });

  /* ── 公开设置、查看申请 ─────────────────────────────── */
  A.visSet = patch => act(0, s => { Object.assign(s.vis, patch); });
  A.visHide = expId => act(0, s => { s.vis.hide = s.vis.hide.includes(expId) ? s.vis.hide.filter(x => x !== expId) : s.vis.hide.concat(expId); });
  /* 【交接：查看申请的答复 → 企业端「人才库」】 */
  A.accessReply = (id, yes) => act(1, s => {
    const q = JP.by(s.vis.reqs, id); if (!q) return;
    q.st = yes ? 'ok' : 'no'; q.ansAt = JP.stamp(); if (yes) q.until = JP.iso(new Date(JP.now().getTime() + q.days * 86400000));
    s.vis.log.unshift({ at: JP.stamp(), co: q.co, what: yes ? '你同意了查看申请，' + q.days + ' 天内有效' : '你拒绝了查看申请' });
    if (q.tq) { const t = JP.by(s.ent.treqs, q.tq); if (t) { t.st = yes ? 'ok' : 'no'; t.okAt = JP.stamp(); } }
  });
  A.accessRevoke = id => act(1, s => { const q = JP.by(s.vis.reqs, id); if (!q) return; q.st = 'off'; s.vis.log.unshift({ at: JP.stamp(), co: q.co, what: '你收回了查看权限' }); if (q.tq) { const t = JP.by(s.ent.treqs, q.tq); if (t) t.st = 'off'; } });
  A.tinviteReply = (id, yes) => { let appId = ''; act(1, s => { const q = JP.by(s.vis.invites, id); if (!q) return; q.st = yes ? 'ok' : 'no'; const t = JP.by(s.ent.tinv, q.ti); if (t) t.st = yes ? 'seen' : 'no'; }); if (yes) { const q = JP.by(S().vis.invites, id); appId = A.startApp(q.jobId); act(0, () => { L.app(appId).fromInvite = true; }); } return appId; };

  /* ── 提升计划、复盘 ─────────────────────────────────── */
  A.taskAdd = o => { const id = JP.uid('k'); act(0, s => { s.tasks.unshift(Object.assign({ id, at: JP.stamp(), done: false }, o)); }); return id; };
  A.taskDone = (id, done) => act(0, s => { const k = JP.by(s.tasks, id); if (k) { k.done = done; k.doneAt = done ? JP.stamp() : ''; } });
  A.taskDel = id => act(0, s => { s.tasks = s.tasks.filter(k => k.id !== id); });
  /* 把面试后随手记的几句话整理成：答得好的、没答好的、下次怎么改 */
  A.sortNotes = notes => {
    const good = [], bad = [];
    String(notes).split(/[。！？\n；;]+/).map(x => x.trim()).filter(x => x.length > 3).forEach(x => { (/没|不|忘|卡|慢|错|只|漏/.test(x) ? bad : good).push(x); });
    return { good, bad, next: bad.map(x => '针对「' + JP.cut(x, 22) + '」准备一个更完整的回答') };
  };
  A.reviewSave = (appId, rv) => act(1, () => { const a = L.app(appId); a.ws.reviews = a.ws.reviews || []; const i = a.ws.reviews.findIndex(x => x.id === rv.id); if (i >= 0) a.ws.reviews[i] = rv; else a.ws.reviews.push(Object.assign({ id: JP.uid('rv') }, rv)); tl(a, '写了' + rv.round + '的复盘', 'hand'); });
  A.feedbackRead = appId => act(0, () => { (L.app(appId).ws.feedback || []).forEach(f => { f.read = true; }); });
  /* 【交接：面试体验反馈 → 企业端「数据」里的候选人反馈】 */
  A.voice = (appId, text) => act(1, s => { const a = L.app(appId); a.ws.voice = { at: JP.stamp(), t: text }; if (a.co === 'cm') (s.ent.voice = s.ent.voice || []).unshift({ t: text, at: JP.stamp(), job: a.jobId }); });

  /* ── 企业端：职位 ───────────────────────────────────── */
  /* 工作台与传统视图共用的写入校验。历史按钮重新打开时也要核对当前身份和步骤。 */
  const hiring = (role, minutes, fn) => {
    if (JP.me.side !== 'e' || (role && JP.me.id !== role)) return;
    act(minutes, fn);
  };
  const jhist = (j, t) => { j.hist.push({ at: JP.stamp(), by: JP.me.id, t }); };
  A.jobNew = () => { if (JP.me.id !== 'hr') return; const id = JP.uid('j'); act(1, s => { s.ent.jobs.push({ id, co: 'cm', title: '', short: '', type: '校招', cat: 'be', dir: '后端开发', city: '上海', area: '浦东 · 张江', pay: '', min: 0, max: 0, hc: 1, st: 'draft', site: 'in', srcName: '企业发布', wk: '双休', dl: JP.iso(new Date(JP.now().getTime() + 30 * 86400000)), posted: '', ver: 0, team: '', owner: 'hr', mgr: 'mgr',
    cond: { grad: '2027 届', deg: '本科及以上', start: '', days: '', len: '' }, hard: { grad: 2027, deg: '本科', start: '', city: '上海' }, tasks: [], duties: [], reqs: [], plus: [], jd: null, okHr: false, okMgr: false, hist: [{ at: JP.stamp(), by: JP.me.id, t: JP.me.name + '新建职位' }] }); }); return id; };
  A.jobSet = (id, fn) => hiring(null, 0, () => {
    const j = L.job(id);
    if (j?.st !== 'draft') return;
    const editingTasks = JP.me.id === 'mgr';
    const fields = editingTasks ? ['tasks'] : ['title', 'type', 'hc', 'pay', 'area', 'team', 'cond'];
    const draft = { ...j, cond: { ...j.cond }, tasks: j.tasks.slice() };
    fn(draft);
    for (const key of fields) j[key] = draft[key];
    j.short = j.title;
    j.duties = j.tasks;
    if (editingTasks) { j.okMgr = false; j.jd = null; }
  });
  const TASK_KEYS = [[/接口|开发|服务/, 'go'], [/查询|对账|数据库|表/, 'sql'], [/测试|压测/, 'test'], [/性能|稳定|限流|降级/, 'perf'], [/幂等|分布式|一致/, 'dist'], [/值班|工单|线上|监控|告警|排查/, 'obs'], [/方案|设计/, 'design'], [/团队|口径|需求|沟通|协作|一起/, 'collab'], [/数据|报表|分析|看板/, 'data'], [/规则|模型/, 'py']];
  /* 助手按工作内容起草任职要求，每条写明是从哪条工作内容来的 */
  A.jobDraftReqs = id => hiring('mgr', 3, () => {
    const j = L.job(id), had = {}; if (j?.st !== 'draft') return; j.reqs.forEach(r => { had[r.key] = 1; });
    j.tasks.forEach((t, i) => TASK_KEYS.forEach(k => { if (!k[0].test(t) || had[k[1]]) return; had[k[1]] = 1; const tx = (JP.REQ_T[k[1]] || [''])[0]; if (!tx) return; j.reqs.push({ id: JP.uid('q'), key: k[1], text: tx, w: j.reqs.length < 2 ? 3 : 2, vf: k[1] === 'collab' || k[1] === 'obs' ? 'iv' : 'doc', ok: false, by: 'ai', from: '对应工作内容第 ' + (i + 1) + ' 条' }); }));
    j.okMgr = false; j.jd = null; jhist(j, '助手按工作内容起草了任职要求');
  });
  A.reqOk = (jobId, rid, yes) => hiring('mgr', 0, () => { const j = L.job(jobId), r = JP.by(j.reqs, rid); if (j.st !== 'draft' || !r) return; if (yes) { r.ok = true; r.okBy = JP.me.id; } else j.reqs = j.reqs.filter(x => x.id !== rid); j.okMgr = false; });
  A.reqSet = (jobId, rid, patch) => hiring('mgr', 0, () => { const j = L.job(jobId), r = JP.by(j.reqs, rid); if (j.st !== 'draft' || !r) return; Object.assign(r, patch, patch.text ? { by: JP.me.id } : {}); j.okMgr = false; j.jd = null; });
  A.reqAdd = (jobId, text, key) => hiring('mgr', 0, () => { const j = L.job(jobId); if (j?.st !== 'draft') return; j.reqs.push({ id: JP.uid('q'), key: key || A.guessTags(text)[0] || 'go', text, w: 2, vf: 'doc', ok: JP.me.id === 'mgr', by: JP.me.id, from: JP.me.name + '添加' }); j.okMgr = false; });
  A.jobJD = j => ({ title: j.title, meta: [j.type, j.area || j.city, j.pay, '招 ' + j.hc + ' 人'].filter(Boolean), duties: j.tasks, reqs: j.reqs.map(r => r.text), cond: [j.cond.grad, j.cond.deg, j.cond.days, j.cond.len, j.cond.start && (/到岗/.test(j.cond.start) ? j.cond.start : j.cond.start + '到岗')].filter(Boolean), plus: j.plus });
  A.jobConfirm = id => hiring('mgr', 2, () => { const j = L.job(id); if (L.jobTurn(j)?.step !== 'confirm') return; j.okMgr = true; j.jd = { at: JP.stamp() }; jhist(j, JP.me.name + '确认了 ' + j.reqs.length + ' 条任职要求，助手生成 JD'); });
  /* 【交接：发布的职位 → 求职者端「职位」】 */
  A.jobPublish = id => hiring('hr', 2, () => {
    const j = L.job(id); if (L.jobTurn(j)?.step !== 'publish') return; j.st = 'open'; j.posted = JP.stamp().slice(0, 10); j.ver = (j.ver || 0) + 1; j.okHr = true; j.duties = j.tasks; j.short = j.short || j.title;
    j.hard = { grad: /2028/.test(j.cond.grad) ? 2028 : /2026/.test(j.cond.grad) ? 2026 : 2027, deg: /硕士/.test(j.cond.deg) ? '硕士' : '本科', start: j.cond.start, city: j.city };
    /* 校招职位按填的薪资算出年薪范围：「22k 至 28k · 15 薪」或「30 万至 38 万」 */
    const mk = /(\d+)\s*k\D+?(\d+)\s*k/i.exec(j.pay || ''), mn = /(\d+)\s*薪/.exec(j.pay || ''), mw = /(\d+)\s*万\D+?(\d+)\s*万/.exec(j.pay || '');
    if (j.type === '校招' && mw) { j.min = +mw[1]; j.max = +mw[2]; } else if (j.type === '校招' && mk) { const n = mn ? +mn[1] : 12; j.min = Math.round(+mk[1] * n / 10); j.max = Math.round(+mk[2] * n / 10); }
    jhist(j, JP.me.name + '发布职位');
  });
  A.jobClose = id => hiring('hr', 1, () => { const j = L.job(id); j.st = 'closed'; jhist(j, JP.me.name + '关闭职位'); });

  /* ── 企业端：候选人流转 ─────────────────────────────── */
  /* 给候选人的三个可选时间：三天后起的两个工作日，第一天上午下午各一个，第二天上午一个 */
  const slots3 = () => { const n = JP.now(), days = []; for (let d = 3; days.length < 2; d++) { const t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + d); if (t.getDay() % 6) days.push(t); } const at = (t, h) => JP.iso(new Date(t.getFullYear(), t.getMonth(), t.getDate(), h, 0)); return [at(days[0], 10), at(days[0], 15), at(days[1], 10)]; };
  A.slots3 = slots3;
  const meApp = c => (c.me ? L.app(c.appId) : null);
  const seeIdx = (a, stage) => Math.max(0, a.flow.indexOf(JP.STG[stage].see));
  /* 企业第一次打开小刘的材料时，记到他的查看记录里 */
  A.candSeen = id => { const c = L.cand(id), who = JP.me; if (!c || !c.me || (c.seenBy || {})[who.id]) return; act(0, s => { c.seenBy = c.seenBy || {}; c.seenBy[who.id] = JP.stamp(); s.vis.log.unshift({ at: JP.stamp(), co: CO, what: L.roleName(who) + '查看了你的投递材料' }); const a = meApp(c); if (a && a.at === 0) { a.at = 1; a.st = 'wait'; a.since = JP.stamp().slice(0, 10); tl(a, '企业已查看你的简历', 'sync'); } }); };
  A.candNote = (id, t) => hiring(null, 0, () => { const c = L.cand(id); c.notes.push({ by: JP.me.id, at: JP.stamp(), t }); });
  A.candPass = id => hiring('hr', 2, () => { const c = L.cand(id); if (c.stage !== 'screen') return; c.stage = 'mgr'; c.sub = ''; c.hist.push({ s: 'mgr', at: JP.stamp(), by: JP.me.id }); chist(c, '通过简历初筛，进入业务复筛'); const a = meApp(c); if (a && a.at < 1) { a.at = 1; a.st = 'wait'; tl(a, '进入简历筛选', 'sync'); } });
  /* 起草淘汰通知。小刘的会带上按面试记录整理的反馈。 */
  /* 随通知一起发给候选人的反馈，按刚结束的那一轮整理：AI 面试看面试官复核后的分数，二面和 HR 面看面试评价里的打分。4 分以上算讲得清楚。 */
  const stageOf = c => (c.stage === 'out' ? c.out.stage : (c.pending && c.pending.from) || { r2: 'ai', hr: 'r2', offer: 'hr' }[c.stage] || c.stage);
  const fbOf = c => {
    const from = stageOf(c), job = L.job(c.jobId), good = [], more = [], need = [];
    const put = (key, n) => { if (!JP.SK[key] || !n) return; (n >= 4 ? good : more).push(JP.SK[key] + (n >= 4 ? '：讲得清楚' : '：还不够具体')); };
    if (from === 'ai' && c.iv && c.iv.report) c.iv.report.items.forEach(it => put(it.key, it.score || it.ai));
    const ev = from === 'r2' ? c.r2 && c.r2.eval : from === 'hr' ? c.hrIv && c.hrIv.eval : null;
    if (ev) Object.keys(ev.scores || {}).forEach(k => put(k, ev.scores[k]));
    /* 还在流程里的，提醒哪些经历可以补材料；已经淘汰的不提 */
    if (c.stage !== 'out') L.candMatch(c).forEach(r => { if (r.st === 'self') need.push('「' + JP.SK[r.req.key] + '」目前只有本人描述，有材料的话可以补上'); });
    return { from, good, more, need, any: !!(good.length || more.length || need.length), job: job.short || job.title };
  };
  A.fbOf = fbOf;
  /* 淘汰通知的草稿：没进面试的用「投递结果」那份模板，面试之后的用「面试结果」那份 */
  const early = st => st === 'screen' || st === 'mgr';
  const outDraft = (c, from) => { const j = L.job(c.jobId), t = S().ent.tmpl; return fill(early(from) ? t.outScreen || t.out : t.out, { name: c.name, job: j.short || j.title, round: JP.STG[from].see }); };
  A.candOut = (id, reason) => hiring(null, 2, () => {
    const c = L.cand(id), from = c.stage; if (!early(from) || JP.STG_WHO[from] !== JP.me.id) return;
    c.out = { stage: from, at: JP.stamp(), by: JP.me.id, reason, notice: { draft: outDraft(c, from), sent: '' } };
    c.stage = 'out'; c.sub = ''; c.pending = null; chist(c, '淘汰：' + reason);
  });
  A.candBack = id => hiring(null, 1, () => { const c = L.cand(id); if (c.stage !== 'out' || c.out.by !== JP.me.id || (c.out.notice && c.out.notice.sent)) return; c.stage = c.out.stage; c.sub = early(c.stage) ? '' : 'decide'; delete c.out; chist(c, '撤销淘汰'); });
  /* 用人负责人选要核实的任职要求，助手从题库起草面试方案 */
  A.planDraft = (c, keys, bankItems) => {
    const bank = bankItems || S().ent.bank.items, claims = L.candClaims(c);
    /* 只对还没有材料证明的那句话点名提问 */
    return keys.map(k => { const src = (bank[k] && bank[k][0]) || (JP.QB[k] || JP.QB.go)[0], cl = claims.find(x => x.ev !== 'ok' && (x.tags || []).some(t => L.keysOf(k).includes(t)));
      return { id: JP.uid('pq'), key: k, cid: (cl && cl.b && cl.b.cid) || '', q: (cl ? '简历上写了「' + cl.text.replace(/。$/, '') + '」。' : '') + src.q, f: (src.f || []).slice(0, 2), from: bank[k] && bank[k][0] ? '题库' : '助手起草' }; });
  };
  A.candToAi = (id, keys) => hiring('mgr', 2, () => { const c = L.cand(id); if (c.stage !== 'mgr' || !keys?.length) return; c.stage = 'ai'; c.sub = 'plan'; c.hist.push({ s: 'ai', at: JP.stamp(), by: JP.me.id }); c.iv = { keys, plan: { qs: A.planDraft(c, keys), ok: false, at: JP.stamp() }, invite: null, done: null, report: null }; chist(c, '安排 AI 面试，重点核实：' + keys.map(k => JP.SK[k]).join('、')); });
  A.planSet = (id, fn) => hiring('mgr', 0, () => { const c = L.cand(id); if (c?.stage !== 'ai' || c.sub !== 'plan' || c.iv.plan?.ok) return; if (!c.iv.plan) c.iv.plan = { qs: A.planDraft(c, c.iv.keys), ok: false, at: JP.stamp() }; fn(c.iv.plan); });
  A.planOk = id => hiring('mgr', 2, () => { const c = L.cand(id), j = L.job(c.jobId); if (c.stage !== 'ai' || c.sub !== 'plan' || c.iv.plan?.ok || c.iv.plan?.qs?.length === 0) return; if (!c.iv.plan) c.iv.plan = { qs: A.planDraft(c, c.iv.keys), ok: false }; c.iv.plan.ok = true; c.iv.plan.by = JP.me.id; c.iv.plan.at = JP.stamp(); c.sub = 'invite';
    c.pending = { kind: 'invite', dl: JP.iso(new Date(JP.now().getFullYear(), JP.now().getMonth(), JP.now().getDate() + 3, 23, 59)), draft: '' }; c.pending.draft = fill(S().ent.tmpl.invite, { name: c.name, job: j.short || j.title, min: Math.max(10, c.iv.plan.qs.length * 7), dl: JP.fmt.mdw(c.pending.dl) + ' ' + JP.fmt.hm(c.pending.dl) });
    chist(c, '确认面试方案，共 ' + c.iv.plan.qs.length + ' 道题'); });
  /* 【交接：面试邀请 → 求职者端待办、消息、日程】 */
  A.inviteSend = (id, text, dl) => hiring('hr', 2, () => {
    const c = L.cand(id); if (c?.stage !== 'ai' || c.sub !== 'invite' || !c.iv.plan?.ok) return; c.iv.invite = { at: JP.stamp(), dl, text, by: JP.me.id }; c.sub = 'invited'; c.pending = null; chist(c, '发出 AI 面试邀请');
    const a = meApp(c);
    if (a) { a.at = seeIdx(a, 'ai'); a.st = 'go'; a.note = ''; a.invite = { kind: 'ai', round: 'AI 面试', at: JP.stamp(), dl, text, st: 'open', n: c.iv.plan.qs.length, min: Math.max(10, c.iv.plan.qs.length * 7) }; tl(a, '收到 AI 面试邀请，' + JP.fmt.md(dl) + '前完成', 'sync'); msg({ from: CO, kind: 'iv', t: 'AI 面试邀请', body: text, appId: a.id }); }
    else later(5, 'aiDone', { cid: c.id });
  });
  A.reportReview = (id, scores, note) => hiring('mgr', 2, () => { const c = L.cand(id), r = c?.iv?.report; if (c?.stage !== 'ai' || c.sub !== 'report' || !r || r.reviewed) return; r.items.forEach(it => { it.score = scores[it.key] || it.ai; }); r.note = note || ''; r.reviewed = { by: JP.me.id, at: JP.stamp() }; c.sub = 'decide'; chist(c, '复核了 AI 面试报告'); });
  const NEXT = { ai: 'r2', r2: 'hr', hr: 'offer' };
  const NEXT_T = { r2: '二面，由用人负责人主持，约 45 分钟', hr: 'HR 面，聊一聊意向和入职安排，约 30 分钟' };
  A.decide = (id, pass, note) => hiring('mgr', 2, () => {
    const c = L.cand(id), from = c.stage, j = L.job(c.jobId);
    if (!NEXT[from] || c.sub !== 'decide') return;
    (c.decisions = c.decisions || []).push({ stage: from, by: JP.me.id, at: JP.stamp(), pass, note: note || '' });
    if (!pass) { c.out = { stage: from, at: JP.stamp(), by: JP.me.id, reason: note || JP.STG[from].t + '后综合评估未通过', notice: { draft: outDraft(c, from), sent: '' } }; c.stage = 'out'; c.sub = ''; c.pending = null; chist(c, JP.STG[from].t + '后决定：不进入下一轮'); return; }
    const to = NEXT[from]; c.stage = to; c.hist.push({ s: to, at: JP.stamp(), by: JP.me.id }); chist(c, JP.STG[from].t + '后决定：进入' + JP.STG[to].t);
    if (to === 'offer') { c.sub = 'draft'; c.pending = null; const ks = (j.pay.match(/\d+(?=k)/g) || []).map(Number); c.offer = { st: 'draft', month: ks.length ? Math.round(JP.sum(ks) / ks.length) + 'k' : '24k', n: /15/.test(j.pay) ? 15 : 14, sign: '', fund: '12%', reply: JP.iso(new Date(JP.now().getTime() + 7 * 86400000)).slice(0, 10) + 'T18:00' }; return; }
    c.sub = 'notify';
    const iv = { by: JP.STG[to].who, where: '线上', at: '' }; if (to === 'hr') c.hrIv = iv; else c.r2 = iv;
    c.pending = { kind: 'pass', from, round: JP.STG[from].see, next: JP.STG[to].t, slots: slots3(), draft: fill(S().ent.tmpl.pass, { name: c.name, job: j.short || j.title, round: JP.STG[from].see, next: NEXT_T[to] }) };
  });
  /* 【交接：结果通知和反馈 → 求职者端投递进度、消息、复盘】 */
  A.noticeSend = (id, text, slots) => hiring('hr', 2, s => {
    const c = L.cand(id);
    if (c?.stage === 'out' ? !c.out.notice || c.out.notice.sent : c?.sub !== 'notify' || !slots?.length) return;
    const a = meApp(c), fb = fbOf(c);
    if (c.stage === 'out') {
      const st = c.out.stage, see = JP.STG[st].see;
      c.out.notice.sent = JP.stamp(); c.out.notice.text = text; chist(c, '发出结果通知');
      if (a) { a.st = 'end'; a.note = see + '未通过'; a.endAt = JP.stamp(); delete a.invite; delete a.ev; tl(a, '收到结果：' + a.note, 'sync'); msg({ from: CO, kind: 'res', t: early(st) ? '投递结果' : '面试结果', body: text, appId: a.id });
        if (fb.any) (a.ws.feedback = a.ws.feedback || []).push({ id: JP.uid('fb'), round: see, at: JP.stamp(), pass: false, good: fb.good, more: fb.more, need: fb.need, next: '这个职位的流程到此结束。', read: false }); }
      return;
    }
    const p = c.pending; if (!p) return;
    const iv = c.stage === 'hr' ? c.hrIv : c.r2; iv.slots = slots; c.sub = 'slot'; c.pending = null; chist(c, '发出' + p.round + '通过通知，给了 ' + slots.length + ' 个可选时间');
    if (a) { a.at = seeIdx(a, c.stage); a.st = 'go'; a.note = ''; delete a.ev; a.invite = { kind: 'slots', round: p.next, slots, where: iv.where, st: 'open', at: JP.stamp(), text }; tl(a, p.round + '通过，进入' + p.next, 'sync'); msg({ from: CO, kind: 'iv', t: p.round + '通过，请选' + p.next + '时间', body: text, appId: a.id });
      if (fb.any) (a.ws.feedback = a.ws.feedback || []).push({ id: JP.uid('fb'), round: p.round, at: JP.stamp(), pass: true, good: fb.good, more: fb.more, need: fb.need, next: p.next + '：请在给出的时间里选一个。', read: false }); }
    else later(4, 'slot', { cid: c.id });
  });
  A.evalSubmit = (id, o) => hiring(null, 2, () => {
    const c = L.cand(id), iv = c.stage === 'hr' ? c.hrIv : c.r2; if (!iv || iv.by !== JP.me.id || iv.eval || !iv.at || !['', 'eval'].includes(c.sub) || !['hr', 'r2'].includes(c.stage)) return;
    iv.eval = { scores: o.scores, note: o.note, pass: o.pass, at: JP.stamp(), by: JP.me.id }; iv.done = true; c.sub = 'decide'; chist(c, '提交了' + JP.STG[c.stage].t + '评价：' + (o.pass ? '建议通过' : '建议不通过'));
    const a = meApp(c); if (a && a.ev) { a.ev.done = true; a.st = 'wait'; a.since = JP.stamp().slice(0, 10); }
  });
  /* 【交接：Offer → 求职者端投递进度和 Offer 对比】 */
  A.offerSend = (id, o) => hiring('hr', 2, () => {
    const c = L.cand(id), j = L.job(c.jobId); if (c.stage !== 'offer' || c.sub !== 'draft') return; Object.assign(c.offer, o, { st: 'sent', at: JP.stamp() }); c.sub = 'sent'; chist(c, '发出 Offer');
    const a = meApp(c); if (!a) return;
    const m = parseFloat(o.month) || 0;
    a.at = a.flow.length - 1; a.st = 'offer'; a.note = JP.fmt.md(o.reply) + '前答复'; delete a.invite; delete a.ev; a.dl = { at: o.reply, t: 'Offer 答复截止' };
    a.offer = { form: '书面 Offer', got: JP.stamp().slice(0, 10), reply: o.reply, month: o.month, n: o.n, year: Math.round(m * o.n) / 10, sign: o.sign || '无', fund: o.fund, city: j.city + ' · ' + (j.area || '').split(' · ').pop(), wk: j.wk + '，早 10 晚 7', team: j.team + '，做支付主链路', hukou: '协助办理上海落户', trial: '3 个月', unknown: [] };
    tl(a, '收到书面 Offer，' + JP.fmt.md(o.reply) + '前答复', 'sync'); msg({ from: CO, kind: 'offer', t: '录用通知', body: '月薪 ' + o.month + '，' + o.n + ' 薪。请在 ' + JP.fmt.md(o.reply) + '前答复。', appId: a.id });
  });

  /* ── 企业端：人才库、复盘、题库、设置 ─────────────────────── */
  /* 【交接：查看申请 → 求职者端待办】 */
  A.tReq = (tid, jobId, why) => hiring('hr', 1, s => {
    const id = JP.uid('tq'), j = L.job(jobId); s.ent.treqs.unshift({ id, tid, jobId, why, at: JP.stamp(), st: 'wait', days: 7 });
    if (tid === 'me') { s.vis.reqs.unshift({ id: JP.uid('vr'), co: CO, who: L.roleName(JP.me), job: j.short || j.title, exp: '', days: 7, why, at: JP.stamp(), st: 'open', tq: id }); msg({ from: CO, kind: 'acc', t: '申请查看你的项目材料', body: why, go: '/s/resume?tab=open' }); }
    else later(6, 'treq', { id });
  });
  /* 【交接：投递邀请 → 求职者端待办和消息】 */
  A.tInvite = (tid, jobId) => hiring('hr', 1, s => {
    const id = JP.uid('ti'), j = L.job(jobId); s.ent.tinv.unshift({ id, tid, jobId, at: JP.stamp(), st: 'sent' });
    if (tid === 'me') { s.vis.invites.unshift({ id: JP.uid('vi'), co: CO, job: j.short || j.title, jobId, at: JP.stamp(), st: 'open', ti: id }); msg({ from: CO, kind: 'iv', t: '邀请你投递「' + (j.short || j.title) + '」', body: '我们看到了你公开的简历，觉得和这个职位比较合适，欢迎投递。', go: '/s/jobs/' + jobId }); }
  });
  A.tSave = (tid, on) => hiring(null, 0, s => { s.ent.pool = on ? s.ent.pool.filter(p => p.tid !== tid).concat({ tid, at: JP.stamp(), tags: [], note: '' }) : s.ent.pool.filter(p => p.tid !== tid); });
  A.tTag = (tid, tags, note) => hiring(null, 0, s => { const p = s.ent.pool.find(x => x.tid === tid); if (p) { p.tags = tags; if (note !== undefined) p.note = note; } });
  A.tSeen = () => hiring('hr', 0, s => { s.ent.treqs.forEach(q => { if (q.st === 'ok') q.seen = true; }); });
  A.reviewFix = (fid, yes) => hiring('mgr', 2, s => {
    const e = s.ent, f = JP.by(e.review.finds, fid); if (!f || f.st !== 'open') return; f.st = yes ? 'ok' : 'no'; f.by = JP.me.id; f.at = JP.stamp();
    if (!yes) return;
    if (f.add) { e.bank.items[f.add.key] = (e.bank.items[f.add.key] || []).concat(f.add.qs.map(q => ({ id: JP.uid('q'), q, f: [], by: 'ai', at: JP.stamp().slice(0, 10), isNew: true }))); e.bank.ver++; e.bank.at = JP.stamp(); }
    if (f.swap) { const arr = e.bank.items[f.swap.key] || (e.bank.items[f.swap.key] = []); arr.unshift({ id: JP.uid('q'), q: f.swap.q, f: [], by: 'ai', at: JP.stamp().slice(0, 10), isNew: true }); e.bank.ver++; e.bank.at = JP.stamp(); }
    if (f.sla) e.sla.evalRemind = true;
  });
  A.bankAdd = (key, q) => hiring(null, 0, s => { const e = s.ent.bank; (e.items[key] = e.items[key] || []).push({ id: JP.uid('q'), q, f: [], by: JP.me.id, at: JP.stamp().slice(0, 10) }); e.ver++; e.at = JP.stamp(); });
  A.bankSet = (key, id, patch) => hiring(null, 0, s => { const q = JP.by(s.ent.bank.items[key], id); if (q) Object.assign(q, patch); });
  A.bankDel = (key, id) => hiring(null, 0, s => { const e = s.ent.bank; e.items[key] = e.items[key].filter(q => q.id !== id); e.ver++; e.at = JP.stamp(); });
  A.entSet = fn => hiring(null, 0, s => fn(s.ent));
  /* 提醒同事处理：对方的首页待办和这位候选人的页面上都会标出来 */
  A.remind = id => hiring(null, 0, () => { const c = L.cand(id), t = L.candTurn(c); if (t.who === JP.me.id || JP.ROLES[t.who]?.side !== 'e') return; c.remind = { by: JP.me.id, to: t.who, at: JP.stamp(), t: t.t }; chist(c, '提醒' + L.who(t.who) + '处理'); });

  /* ── 后台事件：到点自动发生的事（邮箱识别到新邮件、对方回复等） ───────────── */
  const QUEUE = {
    zw_pass: s => { const a = L.app('a7'); if (!a || a.at !== 0) return; a.at = 1; a.since = JP.stamp().slice(0, 10); tl(a, '进入简历筛选', 'sync'); log('知微数据把你的投递推进到了简历筛选。', { go: '/s/apps/a7' }); return '知微数据的进度更新了：进入简历筛选'; },
    ba_invite: s => { const a = L.app('a5'); if (!a || a.st !== 'wait') return; const sl = slots3(); a.at = 3; a.st = 'go'; a.note = ''; a.invite = { kind: 'slots', round: '一面', slots: sl, where: '线上', st: 'open', at: JP.stamp(), text: '刘一航同学：恭喜通过笔试。一面为线上技术面，约 45 分钟，请在以下时间中选择一个并回复本邮件。' }; tl(a, '笔试通过，收到一面邀请，有 3 个时间可选', 'mail'); msg({ from: '北岸数科', kind: 'iv', src: 'mail', t: '一面邀请', body: a.invite.text, appId: 'a5' }); log('邮箱里识别到北岸数科的一面邀请，有 3 个时间可选，等你定。', { k: 'you', go: '/s/apps/a5/prep' }); return '识别到 1 封面试邀请：北岸数科一面'; },
    resched: (s, q) => { const a = L.app(q.appId); if (!a || !a.ev || !a.ev.moving) return; const n = JP.now(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + ((8 - n.getDay()) % 7 || 7), 10, 0); a.ev = { at: JP.iso(t), dur: a.ev.dur, t: a.ev.t, where: a.ev.where }; tl(a, (a.contact || 'HR') + '回复：改到 ' + JP.fmt.mdw(a.ev.at) + ' ' + JP.fmt.hm(a.ev.at), 'mail'); msg({ from: L.co(a.co).name, kind: 'iv', src: 'mail', t: '面试改期', body: '可以的，改到' + JP.fmt.mdw(a.ev.at) + ' ' + JP.fmt.hm(a.ev.at) + '，地点不变。', appId: a.id }); log(L.co(a.co).name + '同意改期，' + a.ev.t + '改到 ' + JP.fmt.dt(a.ev.at) + '，日程已更新。', { go: '/s/iv' }); return L.co(a.co).name + '同意改期'; },
    slot: (s, q) => { const c = L.cand(q.cid); if (!c || c.sub !== 'slot') return; const iv = c.stage === 'hr' ? c.hrIv : c.r2; iv.at = iv.slots[0]; c.sub = ''; emsg({ from: c.name, t: '选了' + JP.STG[c.stage].t + '时间：' + JP.fmt.mdw(iv.at) + ' ' + JP.fmt.hm(iv.at), cand: c.id }); },
    aiDone: (s, q) => { const c = L.cand(q.cid); if (!c || c.sub !== 'invited') return; c.iv.done = { at: JP.stamp() }; c.iv.report = { at: JP.stamp(), items: c.iv.plan.qs.map((x, i) => { const g = i % 2 ? 'weak' : 'good'; return { key: x.key, q: x.q, quotes: [(JP.QUOTES[x.key] || JP.QUOTES.go)[g === 'good' ? 0 : 1]], g, ai: g === 'good' ? 4 : 2, score: null, note: '' }; }) }; c.sub = 'report'; emsg({ from: c.name, t: '完成了 AI 面试', cand: c.id }); },
    treq: (s, q) => { const t = JP.by(s.ent.treqs, q.id); if (t && t.st === 'wait') { t.st = 'ok'; t.okAt = JP.stamp(); } }
  };
  let running = false;
  JP.sub(() => {
    const s = S(); if (running || !s || !s.queue || !s.queue.some(q => (s.clock || 0) >= q.at) || s.auto.paused) return;
    running = true;
    setTimeout(() => { JP.set(st => { const due = st.queue.filter(q => (st.clock || 0) >= q.at); st.queue = st.queue.filter(q => (st.clock || 0) < q.at); due.forEach(q => { const t = QUEUE[q.k] && QUEUE[q.k](st, q); if (t && JP.me.side === 's') setTimeout(() => JP.toast(t), 60); }); }); running = false; }, 900);
  });
})();
