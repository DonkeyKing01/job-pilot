/* JobPilot 原型 · 基础层：状态、路由、时间、小工具
   全局命名空间 JP。状态 JP.S 存在 localStorage，两端读写同一份；身份存在 sessionStorage，所以可以开两个窗口各看一端。 */
(function () {
  'use strict';
  const P = window.htmPreact;
  const JP = (window.JP = {
    html: P.html, h: P.h, render: P.render,
    useState: P.useState, useEffect: P.useEffect, useLayoutEffect: P.useLayoutEffect,
    useRef: P.useRef, useMemo: P.useMemo, useCallback: P.useCallback,
    pages: {}, skills: []
  });

  /* ── 状态 ───────────────────────────────────────────── */
  const KEY = 'jobpilot.state';
  let S = null;
  let saveT = 0;
  const subs = new Set();
  const emit = () => subs.forEach(f => f());
  Object.defineProperty(JP, 'S', { get: () => S });
  JP.sub = f => { subs.add(f); return () => subs.delete(f); };
  const save = () => {
    clearTimeout(saveT);
    saveT = 0;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 存不下就只留在内存里 */ }
  };
  // 刚确认任务就刷新或关闭时，提交尚在等待合并的本地改动。
  window.addEventListener('pagehide', () => { if (saveT) save(); });
  /* 生成一份初始数据。seedAfter 里是要用到统计结果的那几处（收藏、今天新增的职位数等），等数据就位后再补上。 */
  const fresh = () => { S = JP.seed(); JP.rev++; if (JP.seedAfter) { JP.seedAfter(S); JP.rev++; } };
  // 短期预览版多存了招聘侧字段，保留已编辑的求职者记录。
  const loadRecord = raw => {
    const data = JSON.parse(raw);
    if (JP.SEED_V === 9 && data?.v === 12 && data.ent?.company?.roleTrial) {
      data.v = JP.SEED_V;
      delete data.ent.company;
    }
    if (data?.v === JP.SEED_V && data.ent) migrateHiring(data);
    return data;
  };
  /* 原面试官的在途分派、待办和同一页面的对话交给用人负责人。历史签名保持原样。 */
  const migrateHiring = ({ ent, threads }) => {
    if (ent.members?.some(m => m.id === 'itv' || m.role === '用人经理')) {
      ent.members = JP.hiringMembers();
      for (const row of ent.review?.time || []) if (row[0] === '用人经理筛选') row[0] = '业务复筛';
    }
    for (const c of ent.cands || []) {
      if (c.r2?.by === 'itv' && !c.r2.eval) c.r2.by = 'mgr';
      if (c.remind) {
        c.remind.to = currentRole(c.remind.to);
        if (c.remind.t === '待用人经理筛选') c.remind.t = '待业务复筛';
        if (currentRole(c.remind.by) === c.remind.to) delete c.remind;
      }
      if (c.seenBy?.itv) {
        c.seenBy.mgr ||= c.seenBy.itv;
        delete c.seenBy.itv;
      }
    }
    for (const key of Object.keys(threads || {})) {
      if (!key.startsWith('itv|')) continue;
      const dest = 'mgr' + key.slice(3);
      threads[dest] = [...(threads[dest] || []), ...threads[key]].sort((a, b) => (a.at || '').localeCompare(b.at || ''));
      delete threads[key];
    }
  };
  JP.boot = () => {
    let o = null;
    try { o = loadRecord(localStorage.getItem(KEY) || 'null'); } catch (e) { o = null; }
    if (o && o.v === JP.SEED_V) S = o; else fresh();
  };
  /* 所有改动都走这里：JP.set(s => { 按 id 找到对象再改 })。rev 每次加一，读数据的缓存靠它失效。 */
  JP.rev = 1;
  JP.set = fn => { if (fn) fn(S); JP.rev++; emit(); clearTimeout(saveT); saveT = setTimeout(save, 120); };
  JP.reset = () => { fresh(); JP.U = freshU(); save(); emit(); };
  window.addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue) return;
    try { const o = loadRecord(e.newValue); if (o && o.v === JP.SEED_V) { S = o; JP.rev++; emit(); } } catch (err) { /* 忽略 */ }
  });

  /* 临时界面状态：浮层、提示、助手栏开合 */
  function freshU() { return { modal: null, drawer: null, menu: null, toasts: [], busy: 0, print: null }; }
  JP.U = freshU();
  JP.ui = fn => { if (fn) fn(JP.U); emit(); };
  JP.modal = (c, p) => JP.ui(u => { u.modal = { c, p: p || {} }; u.menu = null; });
  JP.drawer = (c, p) => JP.ui(u => { u.drawer = { c, p: p || {} }; u.menu = null; });
  JP.close = () => JP.ui(u => { if (u.modal) u.modal = null; else u.drawer = null; });
  JP.closeAll = () => JP.ui(u => { u.modal = null; u.drawer = null; u.menu = null; });
  JP.menu = (ev, c, p) => {
    const r = ev.currentTarget.getBoundingClientRect();
    ev.stopPropagation();
    JP.ui(u => { u.menu = { c, p: p || {}, r: { l: r.left, t: r.top, r: r.right, b: r.bottom } }; });
  };
  let toastN = 0;
  JP.toast = (text, act) => {
    const id = ++toastN;
    JP.ui(u => { u.toasts.push({ id, text: JP.sp(text), act }); if (u.toasts.length > 3) u.toasts.shift(); });
    setTimeout(() => JP.ui(u => { u.toasts = u.toasts.filter(t => t.id !== id); }), act ? 5200 : 2800);
  };

  /* ── 视图模式：agent（AI 工作台）或 classic（传统视图），每个窗口各自记 ── */
  const VIEW_KEY = 'jobpilot.view';
  let view = 'agent';
  try { view = sessionStorage.getItem(VIEW_KEY) || 'agent'; } catch (e) { view = 'agent'; }
  if (view !== 'agent' && view !== 'classic') view = 'agent';
  Object.defineProperty(JP, 'view', { get: () => view });
  const selectView = v => {
    view = v;
    try { sessionStorage.setItem(VIEW_KEY, v); } catch (e) { /* 忽略 */ }
    JP.U.menu = null; JP.U.modal = null; JP.U.drawer = null;
  };
  JP.setView = (v, path) => {
    if (v !== 'agent' && v !== 'classic') return;
    selectView(v);
    if (path && path !== curFull) JP.go(path); else emit();
  };

  /* ── 身份：每个窗口各自记 ─────────────────────────────── */
  const ME_KEY = 'jobpilot.me';
  JP.ROLES = {
    seeker: { id: 'seeker', name: '刘一航', short: '小刘', role: '求职者', side: 's', ch: '刘' },
    hr: { id: 'hr', name: '周岚', short: '周岚', role: 'HR', side: 'e', ch: '周' },
    mgr: { id: 'mgr', name: '陈屹', short: '陈屹', role: '用人负责人', side: 'e', ch: '陈' }
  };
  JP.hiringMembers = () => [
    { ...JP.ROLES.hr, scope: '职位发布、简历初筛、HR 面、通知与 Offer', dept: '人力资源部' },
    { ...JP.ROLES.mgr, scope: '任职要求、业务复筛、面试与录用决策', dept: '支付核心组' }
  ];
  const currentRole = id => id === 'itv' ? 'mgr' : id;
  let me = 'seeker';
  try { me = sessionStorage.getItem(ME_KEY) || 'seeker'; } catch (e) { me = 'seeker'; }
  if (me !== currentRole(me)) {
    me = currentRole(me);
    try { sessionStorage.setItem(ME_KEY, me); } catch (e) { /* 仅在当前页生效 */ }
  }
  if (!JP.ROLES[me]) me = 'seeker';
  Object.defineProperty(JP, 'me', { get: () => JP.ROLES[me] });
  const hist = [];
  let curFull = '', backing = false;
  const fullOf = r => r.path + (Object.keys(r.q).length ? '?' + new URLSearchParams(r.q).toString() : '');
  JP._hist = hist;
  JP.clearHist = () => { hist.length = 0; };
  JP.back = (fallback, skipPrefix) => {
    while (hist.length) {
      const last = hist.pop(), lp = last.split('?')[0];
      if (lp === JP.route.path) continue;
      if (JP.view === 'agent' && (lp === '/s/home' || lp === '/e/home')) continue;
      if (skipPrefix && (lp === skipPrefix || lp.startsWith(skipPrefix + '/'))) continue;
      backing = true;
      JP.go(last);
      return;
    }
    JP.go(fallback || ('/' + JP.me.side + '/home'));
  };

  const selectRole = id => {
    if (me !== id) {
      delete JP.U.workPage;
      delete JP.U.resumeDesk;
      JP.U.busy = 0;
      JP.WorkLog?.stopAll();
    }
    me = id;
    try { sessionStorage.setItem(ME_KEY, id); } catch (e) { /* 忽略 */ }
    JP.clearHist();
    JP.U.menu = null; JP.U.modal = null; JP.U.drawer = null;
  };
  JP.setMe = (id, path) => {
    id = currentRole(id);
    if (!JP.ROLES[id]) return;
    selectRole(id);
    const to = path || (JP.ROLES[id].side === 's' ? '/s/home' : '/e/home');
    if (to !== curFull) JP.go(to); else emit();
  };

  /* ── 路由：#/s/... 求职者端，#/e/... 企业端 ─────────────── */
  const parse = () => {
    const raw = location.hash.replace(/^#\/?/, '');
    const i = raw.indexOf('?');
    const p = i < 0 ? raw : raw.slice(0, i);
    const seg = p.split('/').filter(Boolean).map(decodeURIComponent);
    const q = {};
    if (i >= 0) new URLSearchParams(raw.slice(i + 1)).forEach((v, k) => { q[k] = v; });
    return { seg, path: '/' + seg.join('/'), q };
  };
  // 先统一目标身份和视图，再渲染页面，避免跳转中间出现空帧。
  const readRoute = () => {
    const route = parse(), {seg, q} = route;
    const role = seg[0] === 'e' && ['hr','mgr'].includes(q.role) ? q.role : null;
    const target = role || (seg[0] === 's' ? 'seeker' : seg[0] === 'e' && JP.me.side !== 'e' ? 'hr' : me);
    const mode = ['agent','classic'].includes(q.view) ? q.view : null;
    if (target !== me) selectRole(target);
    if (mode && mode !== view) selectView(mode);
    if (role) delete q.role;
    if (mode) delete q.view;
    JP.route = route;
    curFull = fullOf(route);
    if (role || mode) history.replaceState(history.state, '', '#' + curFull);
  };
  readRoute();
  JP.go = (path, replace) => { if (replace) location.replace('#' + path); else location.hash = path; };
  window.addEventListener('hashchange', () => {
    const prev = JP.route.path, prevFull = curFull;
    readRoute();
    if (backing) { backing = false; }
    else if (prev && prev !== '/' && JP.route.path !== prev) {
      if (hist[hist.length - 1] !== prevFull) { hist.push(prevFull); if (hist.length > 30) hist.shift(); }
    }
    if (JP.route.path !== prev) { JP.U.modal = null; JP.U.drawer = null; }
    JP.U.menu = null;
    emit();
  });

  /* ── 时间：产品里的「现在」固定在 2026 年 12 月 2 日周三 21:40，之后每做一件事往前走几分钟 ── */
  const BASE = new Date(2026, 11, 2, 21, 40).getTime();
  const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const pad = n => (n < 10 ? '0' : '') + n;
  JP.now = () => new Date(BASE + ((S && S.clock) || 0) * 60000);
  JP.D = v => (v instanceof Date ? v : new Date(String(v).length === 10 ? v + 'T00:00' : v));
  JP.iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  JP.stamp = () => JP.iso(JP.now());
  JP.tick = n => { S.clock = (S.clock || 0) + (n || 2); return JP.stamp(); };
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const monday = d => { const t = new Date(day0(d)); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t.getTime(); };
  JP.dayDiff = (v, from) => Math.round((day0(JP.D(v)) - day0(from ? JP.D(from) : JP.now())) / 86400000);
  JP.fmt = {
    md: v => { const d = JP.D(v); return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'; },
    mdw: v => { const d = JP.D(v); return JP.fmt.md(d) + ' ' + WD[d.getDay()]; },
    wd: v => WD[JP.D(v).getDay()],
    hm: v => { const d = JP.D(v); return pad(d.getHours()) + ':' + pad(d.getMinutes()); },
    /* 今天、明天、周五、下周三、12 月 20 日 */
    day: v => {
      const d = JP.D(v), n = JP.dayDiff(d);
      if (n === 0) return '今天';
      if (n === 1) return '明天';
      if (n === 2) return '后天';
      if (n === -1) return '昨天';
      if (n === -2) return '前天';
      const w = Math.round((monday(d) - monday(JP.now())) / 604800000);
      if (w === 0 && n > 0) return WD[d.getDay()];
      if (w === 1) return '下' + WD[d.getDay()];
      return JP.fmt.md(d);
    },
    dt: v => JP.fmt.day(v) + ' ' + JP.fmt.hm(v),
    /* 刚刚、12 分钟前、今天 20:47、昨天、11 月 28 日 */
    ago: v => {
      const d = JP.D(v), m = Math.round((JP.now().getTime() - d.getTime()) / 60000), n = JP.dayDiff(d);
      if (m >= 0 && m < 2) return '刚刚';
      if (m >= 0 && m < 60) return m + ' 分钟前';
      if (n === 0) return '今天 ' + JP.fmt.hm(d);
      if (n === -1) return '昨天 ' + JP.fmt.hm(d);
      return JP.fmt.md(d);
    },
    /* 后面紧跟文字时用：以时刻结尾的补一个空格，「今天 16:30 发出」「11 月 26 日发出」 */
    agoX: v => { const t = JP.fmt.ago(v); return /\d$/.test(t) ? t + ' ' : t; },
    /* 还剩 7 天、明天截止、今天截止、已截止 */
    left: v => {
      const n = JP.dayDiff(v);
      if (n < 0) return '已截止';
      if (n === 0) return '今天截止';
      if (n === 1) return '明天截止';
      return '还剩 ' + n + ' 天';
    },
    since: v => { const n = -JP.dayDiff(v); return n <= 0 ? '今天' : '第 ' + (n + 1) + ' 天'; },
    /* 只有日期、没有时刻的写法：11 月 18 日；不在今年的带上年份；只到月份的写成 2026 年 11 月 */
    ymd: v => {
      const m = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/.exec(String(v || ''));
      if (!m) return v || '';
      if (!m[3]) return m[1] + ' 年 ' + (+m[2]) + ' 月';
      return (+m[1] === JP.now().getFullYear() ? '' : m[1] + ' 年 ') + (+m[2]) + ' 月 ' + (+m[3]) + ' 日';
    }
  };

  /* ── 小工具 ─────────────────────────────────────────── */
  let uidN = 0;
  JP.uid = p => (p || 'x') + Date.now().toString(36).slice(-5) + (++uidN).toString(36);
  JP.cls = (...a) => a.filter(Boolean).join(' ');
  JP.by = (arr, id) => (arr || []).find(x => x.id === id);
  JP.clone = o => JSON.parse(JSON.stringify(o));
  JP.sum = (arr, f) => arr.reduce((n, x) => n + (f ? f(x) : x), 0);
  JP.count = (arr, f) => arr.filter(f).length;
  /* 拼接几段文字，中文和英文数字相邻时补一个空格：cj('澄明', 'AI 面试') → '澄明 AI 面试' */
  JP.cj = (...a) => a.filter(x => x !== '' && x !== null && x !== undefined).map(String).reduce((s, x) => s + ((/[A-Za-z0-9]$/.test(s) && /^[\u4e00-\u9fff]/.test(x)) || (/[\u4e00-\u9fff]$/.test(s) && /^[A-Za-z0-9]/.test(x)) ? ' ' : '') + x, '');
  /* 一整句话里，中文和英文数字挨着的地方补一个空格：sp('收到HR面邀请') → '收到 HR 面邀请' */
  JP.sp = t => String(t === null || t === undefined ? '' : t).replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2').replace(/([A-Za-z0-9%])([\u4e00-\u9fff])/g, '$1 $2');
  JP.cut = (t, n) => (t.length > n ? t.slice(0, n) + '…' : t);
  /* 中文数量：3 条、2 位 */
  JP.n = (n, unit) => n + ' ' + unit;
  JP.stop = e => { e.stopPropagation(); };
})();
