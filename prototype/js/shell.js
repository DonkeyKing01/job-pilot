/* JobPilot 原型 · 外壳：入口、顶部导航、路由、账号切换。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useLayoutEffect } = JP, L = JP.L, cls = JP.cls;
  const { Ic, Btn, Tag, Ava, Layers, Asst } = JP.UI;

  /* ── 路由表：JP.page('s/apps/:id/:step?', 组件, {asst, ctx}) ───────────── */
  const routes = [];
  JP.page = (pat, C, opts) => routes.push({ pat, segs: pat.split('/'), C, opts: opts || {} });
  const match = seg => {
    for (const r of routes) {
      const p = {}; let ok = true;
      if (seg.length > r.segs.length) continue;
      for (let i = 0; i < r.segs.length; i++) {
        const x = r.segs[i];
        if (x[0] === ':') { const opt = x.slice(-1) === '?', k = x.slice(1, opt ? -1 : undefined); if (seg[i] === undefined) { if (!opt) { ok = false; break; } } else p[k] = seg[i]; }
        else if (x !== seg[i]) { ok = false; break; }
      }
      if (ok) return { r, p };
    }
    return null;
  };

  /* icons: house briefcase paper-plane-tilt chats-circle identification-card plant users-three binoculars chart-bar bell gear-six */
  const NAV = {
    s: [['home', '首页', 'house'], ['jobs', '职位', 'briefcase'], ['apps', '投递', 'paper-plane-tilt'], ['iv', '面试', 'chats-circle'], ['resume', '我的', 'identification-card'], ['grow', '成长', 'plant']],
    e: [['home', '首页', 'house'], ['jobs', '职位', 'briefcase'], ['cands', '候选人', 'users-three'], ['iv', '面试', 'chats-circle'], ['talent', '人才', 'binoculars'], ['data', '数据', 'chart-bar']]
  };
  const AccountMenu = () => html`<h6>切换账号</h6>
    ${Object.values(JP.ROLES).map(r => { const n = r.side === 's' ? L.todosOpen().length : L.eTodoCount(r.id); return html`<button type="button" class=${JP.me.id === r.id ? 'on' : ''} onClick=${() => JP.setMe(r.id)}><${Ava} ch=${r.ch} s="s" c=${r.side === 's' ? '' : 'c4'} /><span class="grow">${r.name}<small>${r.side === 's' ? '求职者 · 临江大学 2027 届' : '澄明支付 · ' + r.role}</small></span>${n ? html`<span class="tag lemon">${n} 件待办</span>` : null}</button>`; })}
    <hr /><button type="button" onClick=${() => JP.go('/')}><${Ic} n="sign-out" c="m" /><span class="grow">退出登录</span></button>`;
  JP.UI.AccountMenu = AccountMenu;
  // 职位、投递自带对话区。切换到全局工作台时，记下原来正在看的职位或申请。
  const localDesk = () => JP.me.side === 's' && ['jobs', 'apps'].includes(JP.route.seg[1]);
  const TopBar = ({ side, cur, onBrand, onSwitch, onMsg, onSet, classic, open, toggle }) => {
    const employer = side === 'e';
    const unread = employer ? 0 : JP.S.msgs.filter(m => !m.read).length;
    const nav = key => {
      delete JP.U.resumeDesk;
      JP.setView('classic', '/' + side + '/' + key);
    };
    const changeMode = () => {
      if (employer) {
        const page=JP.PageChat.visible||JP.ctx;
        if (classic && (JP.PageChat.visible||page?.candId||page?.jobId||page?.tid)) return JP.PageChat.open(page);
        return onSwitch(classic ? 'agent' : 'classic');
      }
      if (classic) {
        if (JP.PageChat.visible) return JP.PageChat.open(JP.PageChat.visible);
        if (localDesk()) {
          JP.U.resumeDesk = location.hash.slice(1);
          JP.setView('agent', '/s/home');
        } else {
          delete JP.U.resumeDesk;
          onSwitch('agent');
        }
      } else {
        const previous = JP.U.resumeDesk;
        delete JP.U.resumeDesk;
        if (previous && JP.route.path === '/s/home') JP.setView('classic', previous);
        else onSwitch('classic');
      }
    };
    return html`<header class="jp-bar seeker-bar">
      <button type="button" class="jp-bar-l jp-brand-link" onClick=${onBrand} aria-label=${classic ? 'JobPilot 首页' : 'JobPilot 新对话'}>
        <span class="rail-logo jp-logo"><${Ic} n="paper-plane-tilt" /></span><b class="dsp jp-brand">JobPilot</b>
      </button>
      <nav class="seeker-nav" aria-label="主导航">
        ${NAV[side].map(([key, label]) => {
          const active = classic && cur === key;
          return html`<button type="button" key=${key} class=${cls('nav', active && 'on')} aria-current=${active ? 'page' : undefined}
            onClick=${() => nav(key)}>${label}</button>`;
        })}
      </nav>
      <div class="jp-bar-r">
        <button type="button" class="seeker-mode" onClick=${changeMode}><${Ic} n=${classic ? 'sparkle' : 'house'} />${classic ? 'AI 工作台' : '传统视图'}</button>
        ${classic && !localDesk() && html`<button type="button" class=${cls('jp-util tip tb', open && 'on')} aria-label="本页助手" aria-pressed=${!!open}
          data-tip=${open ? '收起本页助手' : '打开本页助手（Ctrl K）'} onClick=${toggle}><${Ic} n=${JP.U.busy ? 'circle-notch' : 'chats-circle'} /></button>`}
        <button type="button" class=${cls('jp-util tip tb', cur === 'msg' && 'on')} data-tip="消息" aria-label="消息" onClick=${onMsg || (() => JP.go('/' + side + '/msg'))}><${Ic} n="bell" />${unread ? html`<em>${unread}</em>` : null}</button>
        <button type="button" class=${cls('jp-util tip tb', cur === 'set' && 'on')} data-tip="设置" aria-label="设置" onClick=${onSet || (() => JP.go('/' + side + '/set'))}><${Ic} n="gear-six" /></button>
        ${employer && html`<span class="employer-role">${JP.me.role}</span>`}
        <button type="button" class="who hn-who tip tb" data-tip=${JP.me.name + ' · 切换账号'} aria-label="切换账号" onClick=${e => JP.menu(e, AccountMenu, {side:'bottom'})}>${JP.me.ch}</button>
      </div>
    </header>`;
  };
  JP.UI.TopBar = TopBar;

  /* 入口：选一个账号进去。两端读写同一份数据。 */
  const Entry = () => {
    const enter = id => JP.setMe(id);
    const who = (id, sub) => { const r = JP.ROLES[id], n = r.side === 's' ? L.todosOpen().length : L.eTodoCount(id); return html`<button type="button" class="entry-who" onClick=${() => enter(id)}><${Ava} ch=${r.ch} c=${r.side === 's' ? '' : 'c4'} /><span class="grow"><b>${r.name}</b><small>${sub}</small></span>${n ? html`<span class="tag lemon">${n} 件待办</span>` : null}<${Ic} n="arrow-right" c="m" /></button>`; };
    return html`<div class="entry"><div class="entry-in">
      <header><span class="rail-logo"><${Ic} n="paper-plane-tilt" /></span><h1 class="dsp">JobPilot</h1></header>
      <p class="entry-sub">实习和校招的求职、招聘平台</p>
      <div class="entry-g">
        <section class="card pad"><h2 class="dsp">求职者</h2><p class="mut sm">找职位、做简历、练面试、跟进投递</p><div class="col g8 mt16">${who('seeker', '临江大学 · 2027 届硕士')}</div></section>
        <section class="card pad ent"><h2 class="dsp">企业</h2><p class="mut sm">澄明支付 · 发职位、筛简历、安排面试</p><div class="col g8 mt16">${who('hr', 'HR · 招聘与沟通')}${who('mgr', '用人负责人 · 面试与录用')}</div></section>
      </div>
      <p class="entry-foot"><button type="button" class="lnk" onClick=${() => JP.confirm({ title: '重置数据', body: '求职者和企业两边的操作记录都会清空。', ok: '重置', k: 'd', on: () => { JP.reset(); JP.toast('已重置'); } })}>重置数据</button></p>
    </div></div>`;
  };

  class Guard extends window.htmPreact.Component {
    componentDidCatch(e) { console.error(e); this.setState({ e }); }
    render(p, s) { return s.e ? html`<div class="err">这个页面出错了：${String((s.e && s.e.message) || s.e)}</div>` : p.children; }
  }
  const NotFound = () => html`<div class="page"><div class="page-in"><div class="empty"><i><${Ic} n="compass" c="l" /></i><b>没有这个页面</b><${Btn} on=${() => JP.go('/' + JP.me.side + '/home')}>回首页<//></div></div></div>`;

  const App = () => {
    const [, up] = useState(0);
    useLayoutEffect(() => JP.sub(() => up(n => n + 1)), []);
    const seg = JP.route.seg;
    if (!seg.length) { JP.route.pat = ''; return html`<${Entry} /><${Layers} />`; }
    const side = seg[0] === 'e' ? 'e' : 's';
    const requestedRole = side === 'e' && ['hr','mgr'].includes(JP.route.q.role) && JP.route.q.role;
    if (requestedRole && requestedRole !== JP.me.id) {
      const current = location.hash.slice(1);
      setTimeout(() => JP.setMe(requestedRole, current), 0);
      return null;
    }
    if ((JP.me.side === 's') !== (side === 's')) { setTimeout(() => JP.setMe(side === 's' ? 'seeker' : 'hr', location.hash.slice(1)), 0); return null; }
    if (requestedRole || JP.route.q.view === 'classic' || JP.route.q.view === 'agent') {
      const targetV = JP.route.q.view;
      const qClean = Object.assign({}, JP.route.q); delete qClean.view; delete qClean.role;
      const qsClean = Object.keys(qClean).length ? '?' + new URLSearchParams(qClean).toString() : '';
      const cleanPath = JP.route.path + qsClean;
      setTimeout(() => { JP.go(cleanPath, true); if (targetV && JP.view !== targetV) JP.setView(targetV); }, 0);
    }
    const m = match(seg), o = m ? m.r.opts : {}, pat = m ? m.r.pat : '';
    JP.route.pat = pat;
    JP.matchRoute = pathStr => {
      const clean = String(pathStr || '').replace(/^#?\/?/, '');
      const qi = clean.indexOf('?');
      const pStr = qi < 0 ? clean : clean.slice(0, qi);
      const qObj = {};
      if (qi >= 0) new URLSearchParams(clean.slice(qi + 1)).forEach((v, k) => { qObj[k] = v; });
      const segs = pStr.split('/').filter(Boolean).map(decodeURIComponent);
      const hit = match(segs);
      return hit ? { m: hit, q: qObj, path: '/' + segs.join('/') } : null;
    };
    const ctx = Object.assign({ key: side + ':all', label: '' }, o.ctx ? o.ctx(m.p, JP.route.q) : {});
    JP.ctx = ctx;
    if (JP.view === 'agent' && !JP.route.path.startsWith('/s/jobs') && !JP.route.path.startsWith('/s/apps') && JP.UI.HarnessShell) {
      return html`<div class=${cls('shell agent-shell', side === 'e' && 'ent')}>
        <${Guard} key=${'hn:' + JP.me.id + side}><${JP.UI.HarnessShell} side=${side} m=${m} pat=${pat} path=${JP.route.path} q=${JP.route.q} ctx=${ctx} NotFound=${NotFound} /><//>
      </div><${Layers} />${JP.U.print && JP.UI.CleanPaper ? html`<div class="print-only"><${JP.UI.CleanPaper} rid=${JP.U.print} /></div>` : null}`;
    }
    const asst = JP.U.asst || (JP.U.asst = {}), open = pat in asst ? asst[pat] : !!o.asst;
    const toggle = () => JP.ui(u => { u.asst[pat] = !open; });
    const curFull = JP.route.path + (Object.keys(JP.route.q).length ? '?' + new URLSearchParams(JP.route.q).toString() : '');
    const switchView = v => {
      if (v === JP.view) return;
      if (v === 'agent') JP.setView('agent', curFull);
      else JP.setView('classic', curFull);
    };
    return html`<div class=${cls('shell shell-col', side === 'e' && 'ent')}>
      <${TopBar} side=${side} cur=${seg[1]} classic=${true} open=${open} toggle=${toggle} onBrand=${() => side === 's' ? JP.setView('classic','/s/home') : JP.go('/e/home')} onSwitch=${switchView} />
      <div class="shell-body">
        ${open && !JP.route.path.startsWith('/s/apps') && !JP.route.path.startsWith('/s/jobs') ? html`<${Asst} key=${JP.me.id + ctx.key} ctx=${ctx} onHide=${toggle} />` : null}
        <main class="main" data-page=${pat}><${Guard} key=${JP.route.path + JP.me.id}>${m ? html`<${m.r.C} ...${m.p} q=${JP.route.q} ctx=${ctx} />` : html`<${NotFound} />`}<//></main>
      </div>
    </div><${Layers} />${JP.U.print && JP.UI.CleanPaper ? html`<div class="print-only"><${JP.UI.CleanPaper} rid=${JP.U.print} /></div>` : null}`;
  };
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!JP.route.seg.length) return; if (JP.view === 'agent') { JP.focusAsk && JP.focusAsk(); return; } JP.ui(u => { (u.asst = u.asst || {})[JP.route.pat] = true; }); setTimeout(() => JP.focusAsk && JP.focusAsk(), 60); }
  });
  JP.openAsst = () => { if (JP.view === 'agent') { JP.focusAsk && JP.focusAsk(); return; } JP.ui(u => { (u.asst = u.asst || {})[JP.route.pat] = true; }); setTimeout(() => JP.focusAsk && JP.focusAsk(), 60); };

  JP.start = () => {
    if (window.JP_SPRITE) document.body.insertAdjacentHTML('afterbegin', window.JP_SPRITE);
    JP.boot(); JP.fixThreads();
    if (JP.route.q.view) JP.setView(JP.route.q.view);
    JP.render(html`<${App} />`, document.getElementById('app'));
  };
})();
