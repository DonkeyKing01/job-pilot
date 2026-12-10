/* JobPilot 原型 · 通用组件。图标用 Phosphor（bold），名字写在 n="..." 或 ic: '...' 里，构建脚本按这两种写法收集。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useEffect, useRef, useLayoutEffect } = JP, cls = JP.cls;
  const UI = (JP.UI = {});

  const Ic = ({ n, c }) => { if (window.JP_ICONS && !window.JP_ICONS[n]) console.error('缺少图标：' + n); return html`<svg class=${cls('ic', c)} aria-hidden="true"><use href=${'#i-' + n} /></svg>`; };
  const Btn = ({ k, s, ic, icr, on, dis, wide, title, cl, children }) => html`<button type="button" class=${cls('btn', k && 'btn-' + k, s && 'btn-' + s, wide && 'wide', cl)} disabled=${!!dis} title=${title} onClick=${on}>${ic && html`<${Ic} n=${ic} />`}${children}${icr && html`<${Ic} n=${icr} />`}</button>`;
  const Lnk = ({ on, go, children, plain }) => html`<button type="button" class=${cls('lnk', plain && 'plain')} onClick=${go ? () => JP.go(go) : on}>${children}</button>`;
  const Tag = ({ c, ic, sq, lg, children, title }) => html`<span class=${cls('tag', c, sq && 'sq', lg && 'lg')} title=${title}>${ic && html`<${Ic} n=${ic} />`}${children}</span>`;
  /* 材料状态：有材料证明、仅本人描述、待面试核实、暂无相关经历、待你确认 */
  const Ev = ({ s, on, t }) => { const e = JP.EV[s] || JP.EV.none; return on ? html`<button type="button" class=${cls('ev', s)} onClick=${on}><${Ic} n=${e.ic} />${t || e.t}</button>` : html`<span class=${cls('ev', s)}><${Ic} n=${e.ic} />${t || e.t}</span>`; };
  const Stamp = ({ out }) => html`<span class=${cls('stamp', !out && 'in')} title=${out ? '确认后会发给对方，或被对方看到' : '只有你自己能看到'}>${out ? '对外' : '仅自己'}</span>`;
  const Ava = ({ ch, c, s }) => html`<span class=${cls('ava', c, s)}>${ch}</span>`;
  const Logo = ({ co, s }) => html`<span class=${cls('logo-sq', s)}>${JP.L.co(co).ch}</span>`;
  const Beads = ({ v }) => html`<span class="beads">${v.map(x => html`<i class=${x}></i>`)}</span>`;
  const Lv = ({ n }) => html`<span class="lv">${[1, 2, 3].map(i => html`<i class=${i <= n ? 'f' : ''}></i>`)}</span>`;
  const Tabs = ({ items, v, on, line }) => html`<div class=${cls('tabs', line && 'line')} role="tablist">${items.map(it => html`<button type="button" role="tab" class=${v === it.k ? 'on' : ''} onClick=${() => on(it.k)}>${it.ic && html`<${Ic} n=${it.ic} c="m" />`}${it.t}${it.n ? html`<em class=${it.q ? 'q' : ''}>${it.n}</em>` : null}</button>`)}</div>`;
  const Empty = ({ ic, t, sub, children }) => html`<div class="empty"><i><${Ic} n=${ic || 'tray'} c="l" /></i><b>${t}</b>${sub && html`<span>${sub}</span>`}${children}</div>`;
  const Sw = ({ on, set, label }) => html`<button type="button" class=${cls('sw', on && 'on')} role="switch" aria-checked=${!!on} aria-label=${label} onClick=${() => set(!on)}></button>`;
  const Chk = ({ on, set, radio, dis, children }) => html`<label class="chk"><input type=${radio ? 'radio' : 'checkbox'} checked=${!!on} disabled=${!!dis} onChange=${e => set && set(e.target.checked)} />${children}</label>`;
  const Sel = ({ v, set, opts, s }) => html`<select class=${cls('sel', s && 'inp s')} value=${v} onChange=${e => set(e.target.value)}>${opts.map(o => html`<option value=${o[0]} selected=${o[0] === v}>${o[1]}</option>`)}</select>`;
  const Field = ({ label, hint, children }) => html`<label class="fld"><span>${label}</span>${children}${hint && html`<small>${hint}</small>`}</label>`;
  const Input = ({ v, set, ph, s, onEnter, auto, type }) => { const ref = useRef(); useEffect(() => { if (auto && ref.current) ref.current.focus(); }, []); return html`<input ref=${ref} class=${cls('inp', s && 's')} type=${type || 'text'} value=${v} placeholder=${ph} onInput=${e => set(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && onEnter) onEnter(e.target.value); }} />`; };
  const Area = ({ v, set, ph, rows, auto }) => { const ref = useRef(); useEffect(() => { if (auto && ref.current) { ref.current.focus(); ref.current.setSelectionRange(9999, 9999); } }, []); return html`<textarea ref=${ref} class="ta" rows=${rows || 3} placeholder=${ph} value=${v} onInput=${e => set(e.target.value)}></textarea>`; };
  const Kv = ({ rows, wide }) => html`<dl class=${cls('kv', wide && 'wide')}>${rows.filter(Boolean).map(r => html`<dt>${r[0]}</dt><dd>${r[1]}</dd>`)}</dl>`;
  /* 硬性条件：符合、不符、待确认三种。you 为真时是求职者自己在看 */
  const HardList = ({ rows, you }) => html`<ul class="hard mt8">${rows.map(x => html`<li class=${x.ask ? 'ask' : x.pass ? '' : 'no'}><i><${Ic} n=${x.ask ? 'question' : x.pass ? 'check' : 'x'} /></i>${x.k}：${x.need}<span>${you && x.pass && !x.ask && x.have ? '你：' + x.have : x.have}</span></li>`)}</ul>`;
  const Hd = ({ t, sub, children }) => html`<div class="h"><h2 class="dsp">${t}</h2>${sub && html`<span>${sub}</span>`}${children && html`<span class="r">${children}</span>`}</div>`;
  const Note = ({ c, title, children }) => html`<div class=${cls('note', c)}>${title && html`<h4>${title}</h4>`}${children}</div>`;
  /* back：传路径字符串或函数，会在标题左侧出现一个返回按钮 */
  const PageHead = ({ crumb, title, sub, back, children }) => html`<header class="ph">${back && html`<a class="ibtn bd back" aria-label="返回上一页" title="返回" onClick=${typeof back === 'function' ? back : () => JP.go(back)}><${Ic} n="arrow-left" /></a>`}<div class="grow">${crumb && html`<nav class="crumb">${crumb.map((c, i) => html`${i > 0 && html`<${Ic} n="caret-right" />`}${c[1] ? html`<a onClick=${() => JP.go(c[1])}>${c[0]}</a>` : html`<span>${c[0]}</span>`}`)}</nav>`}<h1 class="dsp">${title}</h1>${sub && html`<p class="sub">${sub}</p>`}</div>${children && html`<div class="acts">${children}</div>`}</header>`;
  const Page = ({ narrow, children }) => html`<div class="page"><div class=${cls('page-in', narrow && 'narrow')}>${children}</div></div>`;
  /* 点一下进入编辑的一行文字 */
  const EditLine = ({ v, on, ph, area, cl }) => {
    const [ed, setEd] = useState(false), [t, setT] = useState(v);
    useEffect(() => { setT(v); }, [v]);
    const done = ok => { setEd(false); if (ok && t.trim() !== v) on(t.trim()); else setT(v); };
    if (!ed) return html`<span class=${cls('editline', cl)} tabindex="0" onClick=${() => setEd(true)} onKeyDown=${e => { if (e.key === 'Enter') setEd(true); }}>${v || html`<span class="mut">${ph}</span>`}</span>`;
    return area ? html`<textarea class="ta" rows="2" value=${t} ref=${el => el && !el._f && ((el._f = 1), el.focus())} onInput=${e => setT(e.target.value)} onBlur=${() => done(true)} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); done(true); } if (e.key === 'Escape') done(false); }}></textarea>`
      : html`<input class="inp s" value=${t} placeholder=${ph} ref=${el => el && !el._f && ((el._f = 1), el.focus())} onInput=${e => setT(e.target.value)} onBlur=${() => done(true)} onKeyDown=${e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); }} />`;
  };

  /* ── 浮层 ───────────────────────────────────────────── */
  const Modal = ({ title, w, children, foot }) => html`<div class=${cls('modal', w)} role="dialog" aria-modal="true"><div class="modal-h"><h3>${title}</h3><button type="button" class="ibtn" aria-label="关闭" onClick=${JP.close}><${Ic} n="x" /></button></div><div class="modal-b">${children}</div>${foot ? html`<div class="modal-f">${foot}</div>` : html`<div style="height:18px"></div>`}</div>`;
  const Drawer = ({ title, sub, w, children, foot }) => html`<aside class=${cls('drawer', w)} role="dialog"><div class="drawer-h"><h3>${title}${sub && html`<small>${sub}</small>`}</h3><button type="button" class="ibtn" aria-label="关闭" onClick=${JP.close}><${Ic} n="x" /></button></div><div class="drawer-b">${children}</div>${foot && html`<div class="drawer-f">${foot}</div>`}</aside>`;
  const ConfirmBox = ({ title, body, ok, k, on, out, cancel }) => html`<${Modal} title=${title} foot=${html`<${Btn} k=${k || 'p'} on=${() => { JP.close(); on(); }}>${ok || '确认'}<//><${Btn} k="f" on=${JP.close}>${cancel || '取消'}<//><span class="sp"></span>${out !== undefined && html`<${Stamp} out=${out} />`}`}><div class="ink2" style="font-size:14.5px;line-height:1.75;white-space:pre-wrap">${body}</div><//>`;
  JP.confirm = o => JP.modal(ConfirmBox, o);
  const MenuBox = () => {
    const m = JP.U.menu, ref = useRef(), [pos, setPos] = useState(null);
    useLayoutEffect(() => { const el = ref.current; if (!el) return; const w = el.offsetWidth, h = el.offsetHeight, r = m.r; let l = r.l, t = r.b + 6; if (m.p.side === 'right') { l = r.r + 8; t = r.b - h; } if (l + w > innerWidth - 8) l = Math.max(8, r.r - w); if (t + h > innerHeight - 8) t = Math.max(8, r.t - h - 6); setPos({ l, t }); }, [m]);
    useEffect(() => { const f = () => JP.ui(u => { u.menu = null; }); const t = setTimeout(() => document.addEventListener('click', f), 0); return () => { clearTimeout(t); document.removeEventListener('click', f); }; }, [m]);
    return html`<div class="menu" ref=${ref} style=${pos ? 'left:' + pos.l + 'px;top:' + pos.t + 'px' : 'left:-999px;top:0'} onClick=${e => { if (m.p.keep) e.stopPropagation(); }}><${m.c} ...${m.p} /></div>`;
  };
  const Layers = () => {
    const U = JP.U;
    return html`${U.drawer && html`<div class="scrim" onClick=${() => JP.ui(u => { u.drawer = null; })}></div><${U.drawer.c} ...${U.drawer.p} />`}
      ${U.modal && html`<div class="scrim" onClick=${() => JP.ui(u => { u.modal = null; })}></div><${U.modal.c} ...${U.modal.p} />`}
      ${U.menu && html`<${MenuBox} />`}
      <div class="toasts" aria-live="polite">${U.toasts.map(t => html`<div class="toast" key=${t.id}><${Ic} n="check-circle" /><span>${t.text}</span>${t.act && html`<button type="button" onClick=${() => { t.act.on(); JP.ui(u => { u.toasts = u.toasts.filter(x => x.id !== t.id); }); }}>${t.act.t}</button>`}</div>`)}</div>`;
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && (JP.U.menu || JP.U.modal || JP.U.drawer)) { if (JP.U.menu) JP.ui(u => { u.menu = null; }); else JP.close(); } });
  /* 菜单里的一组选项 */
  const MenuList = ({ title, items }) => html`${title && html`<h6>${title}</h6>`}${items.filter(Boolean).map(it => (it === '-' ? html`<hr />` : html`<button type="button" class=${it.on ? 'on' : ''} onClick=${it.do}>${it.ic && html`<${Ic} n=${it.ic} c="m" />`}<span class="grow">${it.t}${it.sub && html`<small>${it.sub}</small>`}</span>${it.r}</button>`))}`;
  JP.menuList = (ev, items, title, p) => JP.menu(ev, MenuList, Object.assign({ items, title }, p || {}));

  /* ── 来源材料：点一条经历，看它出自哪份材料的哪一段 ─────────────────── */
  /* icons: file file-text file-code file-pdf presentation-chart image video file-doc file-zip git-merge tray */
  const FILE_IC = { md: 'file-text', txt: 'file-text', code: 'file-code', pdf: 'file-pdf', ppt: 'presentation-chart', img: 'image', video: 'video', doc: 'file-doc', zip: 'file-zip', log: 'git-merge' };
  UI.fileIc = t => FILE_IC[t] || 'file';
  const hl = (p, q) => { if (!q) return p; const i = p.indexOf(q); if (i < 0) return p; return html`${p.slice(0, i)}<mark>${q}</mark>${p.slice(i + q.length)}`; };
  const FileView = ({ file, q }) => {
    const ref = useRef();
    useEffect(() => { const m = ref.current && ref.current.querySelector('mark'); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'center' }); }, [file && file.id, q]);
    const mono = file.type === 'code' || file.type === 'txt';
    return html`<div class="fileview" ref=${ref}>${file.secs.map(s => html`<section>${s.h && html`<h5>${s.h}</h5>`}${s.p.map(p => html`<p class=${mono ? 'mono' : ''}>${hl(p, q)}</p>`)}</section>`)}</div>`;
  };
  const SrcDrawer = ({ text, ev, file, loc, q, note, expName, byUser, late, foot, mine }) => html`<${Drawer} title="来源材料" sub=${expName} foot=${foot}>
    <div class="box"><div class="row top"><${Ev} s=${ev} /><p class="grow" style="font-size:14.5px;font-weight:500;line-height:1.6">${text}</p></div>${note && html`<p class="sm mut mt8">${note}</p>`}</div>
    ${file ? html`<div class="row mt20"><${Ic} n=${UI.fileIc(file.type)} /><b class="mono">${file.name}</b><span class="sm mut">${file.from}　${file.size}</span></div>
      <p class="sm mut mt4">${loc ? '对应位置：' + loc : ''}${byUser ? '　这份材料是你指定的，助手没有核对里面的内容。' : ''}${late ? '　投递之后补充' : ''}</p>
      <div class="card pad-s mt12"><${FileView} file=${file} q=${q} /></div>`
      : html`<${Empty} ic="file-dashed" t="这条经历没有对应的材料" sub=${mine ? '现在只有你自己的描述。有压测记录、设计文档、截图这类材料的话，可以补上。' : '这句只有候选人本人的描述，面试时可以重点核实。'} />`}
  <//>`;
  /* 求职者自己看：能补材料 */
  JP.showSrc = claimId => {
    const x = JP.L.claim(claimId); if (!x) return;
    const c = x.c, f = c.src ? JP.L.file(x.e, c.src.f) : null;
    JP.drawer(SrcDrawer, { mine: true, text: c.text, ev: c.ok ? c.ev : 'todo', file: f, loc: c.src && c.src.loc, q: c.src && c.src.q, note: c.note || (c.ev === 'self' ? (c.from || '') + (c.why ? '。' + c.why : '') : ''), expName: x.e.name, byUser: c.src && c.src.byUser,
      foot: !f && html`<${Btn} k="p" ic="upload-simple" on=${() => { JP.close(); JP.UI.addEvidence(claimId); }}>补一份材料<//>` });
  };
  /* 企业看候选人的材料：只有候选人投递时附上的才看得到内容 */
  JP.showCandSrc = (c, e, b) => {
    const file = b.src ? b.src.file : null;
    if (c.me && file) JP.A.candSeen(c.id);
    JP.drawer(SrcDrawer, { mine: !!c.preview, text: b.t, ev: b.ev, expName: c.name + ' · ' + e.name, late: b.late,
      file: file || (b.srcName && !c.me ? { id: 'x', name: b.srcName, type: 'pdf', from: '候选人投递时附上', size: '', secs: [{ h: '相关内容', p: [b.t] }] } : null), loc: b.src ? b.src.loc : '', q: b.src ? b.src.q : b.t,
      note: b.ev === 'ok' && !file && c.me ? (c.preview ? '这条经历有材料（' + b.srcName + '），但这次没有选择附上，对方只能看到「有材料证明」的标记。' : '候选人有这条经历的材料（' + b.srcName + '），但投递时没有附上。可以在面试时请对方出示。') : '' });
  };

  /* 文件类型的中文说法，材料列表和文件夹预览里用 */
  UI.fileType = t => ({ md: '文档', txt: '文档', log: '记录', code: '代码', pdf: 'PDF', ppt: '演示文稿', img: '图片', video: '视频', doc: '文档', zip: '压缩包', file: '文件' }[t] || '文件');
  UI.fileName = n => String(n || '').split('/').pop();
  /* 上传文件：返回 [{name, size, text}]，能当文本读的读出前 20KB */
  UI.pickFiles = multiple => new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = !!multiple;
    inp.onchange = () => { const fs = Array.from(inp.files || []); Promise.all(fs.map(f => new Promise(ok => { if (!/\.(md|markdown|txt|log|csv|json|ya?ml|go|java|py|js|ts|c|h|cpp|rs|sql|sh|lua|html|css|out)$/i.test(f.name) || f.size > 2e6) return ok({ name: f.name, size: f.size, text: '' }); const r = new FileReader(); r.onload = () => ok({ name: f.name, size: f.size, text: String(r.result || '').slice(0, 20000) }); r.onerror = () => ok({ name: f.name, size: f.size, text: '' }); r.readAsText(f); }))).then(res); };
    inp.click();
  });

  /* 选一个文件夹：只返回里面的文件名、相对路径和大小，不读文件内容，也不上传。
     .git、node_modules 这类系统和隐藏文件夹跳过，免得项目里的依赖把清单撑满。 */
  UI.pickFolder = () => new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.webkitdirectory = true; inp.multiple = true;
    inp.setAttribute('webkitdirectory', '');
    inp.onchange = () => {
      const all = Array.from(inp.files || []); if (!all.length) return res([]);
      const rootDir = String(all[0].webkitRelativePath || all[0].name).split('/')[0] || '文件夹', out = [];
      all.forEach(f => {
        const seg = String(f.webkitRelativePath || f.name).split('/'), base = seg[seg.length - 1], inner = seg.slice(1, -1);
        const junk = s => s.charAt(0) === '.' || s === 'node_modules' || s === '__pycache__';
        if (inner.some(junk) || base === '.DS_Store' || base === 'Thumbs.db') return;
        out.push({ name: inner.concat(base).join('/'), dir: inner.join('/'), size: f.size, root: rootDir });
      });
      res(out);
    };
    inp.click();
  });

  Object.assign(UI, { Ic, Btn, Lnk, Tag, Ev, Stamp, Ava, Logo, Beads, Lv, Tabs, Empty, Sw, Chk, Sel, Field, Input, Area, Kv, HardList, Hd, Note, PageHead, Page, EditLine, Modal, Drawer, Layers, FileView, SrcDrawer, MenuList });
})();
