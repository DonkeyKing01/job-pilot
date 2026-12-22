/* JobPilot 原型 · 求职者端 · 简历：个人信息、项目经历、简历版本、作品集、公开设置。 */
(function () {
  'use strict';
  /* icons: caret-down caret-right folders git-branch upload-simple file */
  const JP = window.JP, { html, useState, useEffect, useLayoutEffect, useRef } = JP, L = JP.L, A = JP.A, UI = JP.UI, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Stamp, Lv, Tabs, Empty, Hd, Note, PageHead, Page, Kv, Modal, Drawer, EditLine, Sw, Chk, Input, FileView, Ava } = UI;

  const evCount = e => ({ ok: e.claims.filter(c => c.ok && c.ev === 'ok').length, self: e.claims.filter(c => c.ok && c.ev === 'self').length, todo: e.claims.filter(c => !c.ok).length });

  /* 给一条经历补材料：先看连接的代码仓库，再看这段经历已有的材料，最后才是从电脑上传 */
  const EvidenceModal = ({ id, file }) => { const x = L.claim(id); if (!x) return null; const e = x.e, more = (e.repo?.more || []).filter(f => !file || f.id === file);
    const fixAsk = () => { const c = L.claim(id).c; if (c.fix) JP.confirm({ title: '核对材料数据', body: c.fix.why + '\n\n现在：' + c.text + '\n按材料：' + c.fix.text, ok: '采纳修改', cancel: '保持原样', on: () => { A.claimFix(id, true); JP.toast('已按材料修改'); } }); };
    return html`<${Modal} title="补一份材料" foot=${html`<${Btn} ic="upload-simple" on=${() => UI.pickFiles(false).then(fs => { if (!fs.length) return; JP.close(); A.evidenceUpload(id, fs[0]); const c = L.claim(id).c; JP.toast(c.ev === 'ok' ? '已关联，这句现在是有材料证明' : '材料已保存，但没找到和这句话对得上的内容'); })}>上传文件<//><${Btn} k="f" on=${JP.close}>取消<//>`}>
      <div class="box"><p style="font-size:14.5px;font-weight:500">${x.c.text}</p><p class="sm mut mt4">${e.name}　现在是仅本人描述${x.c.why ? '。' + x.c.why : ''}</p></div>
      ${more.length ? html`<p class="b mt16">代码仓库 ${e.repo.name} 里还有没导入的文件</p>${more.map(f => html`<div class="box row mt8"><${Ic} n=${UI.fileIc(f.type)} /><div class="grow"><b class="mono">${f.name}</b><p class="sm mut">${f.secs[1] ? f.secs[1].p[f.secs[1].p.length - 1] : f.size}</p></div><${Btn} s="s" k="p" on=${() => { JP.close(); A.evidenceFromRepo(id, f.id); if (L.claim(id)?.c.src?.f !== f.id) { JP.toast('未匹配到这条描述，请核对材料'); return; } JP.toast('已关联材料'); setTimeout(fixAsk, 350); }}>关联材料<//></div>`)}` : null}
      <p class="sm mut mt16">上传后助手会在材料里找和这句话对得上的内容。能读出文字的文件（文档、代码、日志）会标出具体是哪一行。</p><//>`; };
  UI.addEvidence = (id, file) => JP.modal(EvidenceModal, { id, file });
  UI.linkRepoFile = (e, f) => {
    const choices = e.claims.filter(x => x.ev === 'self');
    if (!choices.length) { JP.toast('暂无需要补充材料的描述'); return; }
    JP.modal(() => html`<${Modal} title="选择要关联的描述"><div class="col">
      <p class="sm mut">${e.name} · ${f.name}</p>
      ${choices.map(c => html`<button type="button" class="box" onClick=${() => { JP.close(); UI.addEvidence(c.id, f.id); }}>${c.text}</button>`)}
    </div><//>`);
  };

  /* ── 添加项目文件夹（来自 AInative.nianchu）：只读文件名、类型和大小 ──── */
  const PROJ_TYPES = ['课设', '竞赛', '获奖证书', '其它'];
  const dirGroups = files => { const g = {}; files.forEach(f => { const d = f.dir || ''; (g[d] = g[d] || []).push(f); }); return Object.keys(g).sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b, 'zh'))).map(d => ({ dir: d, files: g[d] })); };
  const typeCounts = files => { const m = {}; files.forEach(f => { const k = UI.fileType(A.extOf(f.name)); (m[k] = m[k] || []).push(f); }); return Object.keys(m).map(t => ({ t: t, n: m[t].length })).sort((a, b) => b.n - a.n); };
  const AddProjectModal = () => {
    const [type, setType] = useState('课设'), [custom, setCustom] = useState(''), [name, setName] = useState(''), [folder, setFolder] = useState(null);
    const typeName = type === '其它' ? custom.trim() : type, ok = !!name.trim() && !!folder && folder.files.length > 0 && !!typeName;
    const pick = () => UI.pickFolder().then(fs => { if (!fs.length) { JP.toast('这个文件夹里没有能读取的文件'); return; } setFolder({ root: fs[0].root || '文件夹', files: fs }); });
    const add = () => { if (!ok) return; const id = A.projAdd({ name: name.trim(), type: typeName, folder: folder.root, files: folder.files });
      JP.close(); JP.toast('已添加「' + name.trim() + '」，记下 ' + folder.files.length + ' 个文件', { t: '打开', on: () => JP.go('/s/resume/exp/' + id) }); };
    const groups = folder ? dirGroups(folder.files) : [], total = folder ? JP.sum(folder.files, f => f.size || 0) : 0;
    return html`<${Modal} title="添加项目文件夹" w=${true} foot=${html`<${Btn} k="p" dis=${!ok} on=${add}>添加项目<//><${Btn} k="f" on=${JP.close}>取消<//><span class="sp"></span><span class="sm mut">只读文件名和类型，不上传内容</span>`}>
      <div class="fld"><span>项目类型</span><div class="row wrap g6">${PROJ_TYPES.map(t => html`<button type="button" class=${cls('fchip', type === t && 'on')} onClick=${() => setType(t)}>${t}</button>`)}</div>
        ${type === '其它' ? html`<div class="mt8"><${Input} v=${custom} set=${setCustom} ph="自己写一个类型，比如：科研训练" /></div>` : null}</div>
      <div class="fld mt16"><span>项目名称</span><${Input} v=${name} set=${setName} ph="比如：操作系统课程设计 / 蓝桥杯省赛" onEnter=${add} /></div>
      <div class="fld mt16"><span>文件夹</span>
        ${folder ? html`<div class="box"><div class="row"><${Ic} n="folders" c="l" /><div class="grow"><b>${folder.root}</b><p class="sm mut">${folder.files.length} 个文件　合计 ${A.sizeT(total)}</p></div><${Btn} s="s" on=${pick}>重新选择<//></div>
          <div class="row wrap g6 mt8">${typeCounts(folder.files).map(x => html`<${Tag} c="plain">${x.t} ${x.n}<//>`)}</div></div>
          <div style="margin-top:10px;max-height:240px;overflow:auto;border:1.5px solid var(--hair);border-radius:10px;padding:4px">${groups.map(g => html`<div key=${g.dir}>
            <div class="row g6" style="padding:6px 8px 2px"><${Ic} n="folders" c="s" /><b class="sm">${g.dir || '根目录'}</b><span class="sp"></span><span class="sm mut">${g.files.length} 个</span></div>
            ${g.files.map(f => html`<div class="file" style="cursor:default;padding-left:22px"><${Ic} n=${UI.fileIc(A.extOf(f.name))} c="m" /><span class="mono grow" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${UI.fileName(f.name)}</span><small>${UI.fileType(A.extOf(f.name))} · ${A.sizeT(f.size || 0)}</small></div>`)}</div>`)}</div>`
          : html`<div class="drop" style="padding:22px" onClick=${pick}><${Ic} n="folders" c="l" /><b>选择一个文件夹</b><span>读里面的文件名、类型和大小，不读内容。.git、node_modules 这类系统文件夹会自动跳过。</span></div>`}</div>
    <//>`;
  };
  const addProject = () => JP.modal(AddProjectModal);

  const fileTree = files => { const rootNode = { name: '', path: '', dirs: {}, files: [] };
    files.forEach(f => { let n = rootNode; String(f.name).split('/').slice(0, -1).forEach(p => { const path = n.path ? n.path + '/' + p : p; n = n.dirs[p] = n.dirs[p] || { name: p, path: path, dirs: {}, files: [] }; }); n.files.push(f); });
    return rootNode; };
  const TreeRows = ({ node, root, depth, open, toggle, sel, onPick }) => {
    const isOpen = depth === 0 ? open[''] !== false : !!open[node.path], subs = Object.keys(node.dirs).sort((a, b) => a.localeCompare(b, 'zh')), pad = 10 + depth * 16;
    return html`<div>
      <div class="file" role="button" tabIndex="0" style=${'padding-left:' + pad + 'px'} onClick=${() => toggle(node.path)} onKeyDown=${ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(node.path); } }}>
        <${Ic} n=${isOpen ? 'caret-down' : 'caret-right'} c="s" /><${Ic} n="folders" c="m" /><span class="grow" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${depth === 0 ? root : node.name}</span></div>
      ${isOpen ? html`${subs.map(k => html`<${TreeRows} key=${'d:' + node.dirs[k].path} node=${node.dirs[k]} root=${root} depth=${depth + 1} open=${open} toggle=${toggle} sel=${sel} onPick=${onPick} />`)}
        ${node.files.slice().sort((a, b) => a.name.localeCompare(b.name, 'zh')).map(f => html`<a key=${f.id} class=${cls('file', sel && sel.f === f.id && 'on')} style=${'padding-left:' + (pad + 16) + 'px'} onClick=${() => onPick(f)}><${Ic} n=${UI.fileIc(f.type)} c="m" /><span class="mono grow" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${UI.fileName(f.name)}</span><small>${UI.fileType(f.type)} · ${f.size}</small></a>`)}` : null}
    </div>`;
  };

  /* ── 经历抽屉：原地确认/编辑描述与查看原文材料，省去深层跳页 ───────── */
  // 批量确认只处理有明确归属的描述。更新列表后把焦点留在第一条仍需本人判断的内容上。
  const useBatchReview = (id, setSel) => {
    const list = useRef(), target = useRef('');
    useLayoutEffect(() => {
      if (!target.current || !list.current) return;
      const row = Array.from(list.current.children).find(el => el.dataset.claim === target.current);
      target.current = '';
      if (row) {
        row.focus({ preventScroll: true });
        row.scrollIntoView({ block: 'nearest' });
      }
    });
    const confirm = () => {
      const before = L.exp(id).claims.filter(c=>!c.ok).length;
      A.claimsOkAll(id);
      const pending = L.exp(id).claims.filter(c=>!c.ok), first = pending[0];
      if (first) {
        target.current = first.id;
        setSel({ c:first.id, f:first.src?.f, q:first.src?.q });
      }
      JP.toast('已确认 ' + (before - pending.length) + ' 条' + (first ? '，还有 ' + pending.length + ' 条待核实' : ''));
    };
    return { list, confirm };
  };
  const ExpDrawer = ({ id }) => {
    const e = L.exp(id), [sel, setSel] = useState(null), [add, setAdd] = useState(''), [open, setOpen] = useState({ '': true });
    const review = useBatchReview(id, setSel);
    if (!e) return null;
    const toggle = p => setOpen(o => Object.assign({}, o, { [p]: !o[p] }));
    const n = evCount(e), cur = sel && L.file(e, sel.f), sure = e.claims.filter(c => !c.ok && !c.guess);
    const show = c => { if (c.src) setSel({ f: c.src.f, q: c.src.q, c: c.id }); else JP.showSrc(c.id); };
    return html`<${Drawer} w="w" title=${e.name} sub=${[e.type, e.role, e.time].filter(Boolean).join(' · ')} foot=${html`${sure.length > 1 ? html`<${Btn} k="p" on=${review.confirm}>批量确认<//>` : null}<${Btn} on=${() => { JP.close(); JP.go('/s/resume/exp/' + id); }}>编辑经历<//><span class="sp"></span><${Btn} k="f" on=${JP.close}>关闭<//>`}>
      <p class="sm mut">${n.ok} 条有材料证明${n.self ? '，' + n.self + ' 条仅本人描述' : ''}${n.todo ? '，' + n.todo + ' 条待确认' : ''}${sure.length > 1 && sure.length < n.todo ? '（可批量确认 ' + sure.length + ' 条）' : ''}</p>
      <ol ref=${review.list} class="says mt8">${e.claims.map(c => html`<li key=${c.id} data-claim=${c.id} tabindex="-1" class=${sel && sel.c === c.id ? 'on' : ''}><${Ev} s=${!c.ok ? (c.guess ? 'check' : 'todo') : c.ev} t=${!c.ok && c.guess ? '助手推断' : ''} on=${() => show(c)} />
        <div><p><${EditLine} v=${c.text} area=${true} on=${t => A.claimEdit(c.id, t)} /></p>
          ${c.src ? html`<small><a class="srcl" onClick=${() => show(c)}><${Ic} n=${UI.fileIc((L.file(e, c.src.f) || {}).type)} />${(L.file(e, c.src.f) || {}).name} · ${c.src.loc}</a></small>` : html`<small>${c.from || '你自己填写的'}</small>`}
          ${!c.ok ? html`<p class="row g6 mt6">${c.guess ? html`<${Btn} s="xs" on=${() => A.claimOk(c.id, true)}>确认描述<//><${Btn} s="xs" on=${() => A.claimOk(c.id, false)}>删除描述<//>` : html`<${Btn} s="xs" k="p" on=${() => A.claimOk(c.id, true)}>确认描述<//><${Btn} s="xs" on=${() => A.claimOk(c.id, false)}>删除描述<//>`}</p>` : null}</div>
        ${c.ok && c.ev === 'self' ? html`<${Btn} s="xs" on=${() => UI.addEvidence(c.id)}>补充材料<//>` : null}</li>`)}</ol>
      <div class="row mt12"><${Input} v=${add} set=${setAdd} ph="追加一条经历描述" onEnter=${v => { if (v.trim()) { A.claimAdd(id, v); setAdd(''); } }} /><${Btn} s="s" dis=${!add.trim()} on=${() => { A.claimAdd(id, add); setAdd(''); }}>添加<//></div>
      ${cur ? html`<div class="card mt16"><div class="card-h"><h3 class="mono" style="font-size:13px">${cur.meta ? UI.fileName(cur.name) : cur.name}</h3><span class="r"><button type="button" class="ibtn" onClick=${() => setSel(null)}><${Ic} n="x" c="s" /></button></span></div><div class="card-b">${cur.meta ? html`<div class="box row top"><${Ic} n=${UI.fileIc(cur.type)} c="l" /><div class="grow"><b>${UI.fileType(cur.type)}</b><p class="sm mut">${cur.dir || (e.folder ? e.folder.name : '根目录')}　${cur.size}</p></div></div><p class="sm mut mt8">文件夹导入只记录文件名、类型与大小，不读取文件内容。</p>` : html`<${FileView} file=${cur} q=${sel.q} />`}</div></div>` : null}
      <h4 class="sech">关联材料 (${e.files.length} ${e.folder ? '个文件' : '份'})</h4>
      <div class=${cls('col g6 mt8', e.folder && 'mtree')} style=${e.folder ? 'max-height:260px;overflow-y:auto' : null}>${e.folder ? html`<${TreeRows} node=${fileTree(e.files)} root=${e.folder.name || e.name} depth=${0} open=${open} toggle=${toggle} sel=${sel} onPick=${f => setSel({ f: f.id, q: '' })} />` : e.files.map(f => html`<a class=${cls('file', sel && sel.f === f.id && 'on')} onClick=${() => setSel({ f: f.id, q: '' })}><${Ic} n=${UI.fileIc(f.type)} c="m" /><span class="mono grow">${f.name}</span><small>${f.size}</small></a>`)}</div>
    <//>`;
  };

  /* ── 1 经历与素材（合并原个人经历 + 素材库，点卡片抽屉原地编辑） ───────── */
  const ExpCard = ({ e }) => { const n = evCount(e);
    return html`<a class="card pad-s act" onClick=${() => JP.drawer(ExpDrawer, { id: e.id })}><div class="row"><${Tag} c=${e.kind === 'intern' ? 'sky' : 'plain'}>${e.type}<//><b class="grow" style="font-size:15.5px">${e.name}</b>${n.todo ? html`<${Tag} c="lemon">${n.todo} 条待你确认<//>` : null}</div>
      <p class="sm mut mt4">${[e.role, e.time].filter(Boolean).join('　')}</p><p class="ink2 mt8" style="font-size:13.5px">${e.sum}</p>
      <div class="row wrap g6 mt12">${n.ok ? html`<${Ev} s="ok" t=${n.ok + ' 条有材料证明'} />` : null}${n.self ? html`<${Ev} s="self" t=${n.self + ' 条仅本人描述'} />` : null}<span class="sp"></span><span class="seen"><${Ic} n="paperclip" c="s" />${e.files.length} 份材料</span></div></a>`; };
  const upload = () => UI.pickFiles(true).then(fs => { if (!fs.length) return; const name = fs.length === 1 ? fs[0].name.replace(/\.[^.]+$/, '') : '新上传的材料（' + fs.length + ' 个文件）'; const bid = A.upload(name, fs); JP.go('/s/resume/import/' + bid); });
  const ExpTab = () => { const s = JP.S, news = s.inbox.filter(b => b.st === 'new'), all = L.myClaims(), ok = all.filter(c => c.ev === 'ok').length, repos = s.exps.filter(e => e.repo), links = s.links || [], [t, setT] = useState(''), [u, setU] = useState('');
    const sorted = s.exps.slice().sort((a, b) => evCount(b).todo - evCount(a).todo || (a.kind === 'intern' ? -1 : 1) - (b.kind === 'intern' ? -1 : 1));
    return html`${news.map(b => html`<div class="banner import-banner"><${Ic} n="folders" /><span><b>「${b.name}」</b>${b.files.length} 个文件 · ${JP.fmt.agoX(b.at)}上传 · 待整理</span><${Btn} s="s" k="p" on=${() => JP.go('/s/resume/import/' + b.id)}>编辑分组<//><${Btn} s="s" on=${() => JP.go('/s/resume/import/' + b.id + '?preview=1')}>查看文件<//></div>`)}
      <div class="row wrap g8 mt16"><p class="ink2 grow">${s.exps.length} 段经历，${all.length} 条已确认描述（${ok} 条有材料）。点击卡片直接在右侧抽屉确认或编辑。</p><${Btn} ic="plus" on=${() => { const id = A.expAdd(); JP.drawer(ExpDrawer, { id }); }}>新建经历<//><${Btn} ic="folders" on=${addProject}>导入文件夹<//><${Btn} k="p" ic="upload-simple" on=${upload}>上传材料<//></div>
      <div class="g2 mt16 stack0">${sorted.map(e => html`<${ExpCard} key=${e.id} e=${e} />`)}</div>
      <div class="g2 mt16 stack0">
        <div class="card pad"><h3 class="b" style="font-size:15px">代码仓库</h3>
          ${repos.map(e => html`<div class="box row mt12"><${Ic} n="git-branch" /><div class="grow"><b class="mono">${e.repo.name}</b><p class="sm mut">对应「${e.name}」，已导入 ${e.files.filter(f => f.from === '代码仓库').length} 个文件${e.repo.more.length ? '，还有 ' + e.repo.more.length + ' 个没导入' : ''}</p></div><${Btn} s="xs" on=${() => JP.drawer(ExpDrawer, { id: e.id })}>查看<//></div>`)}
          ${repos.length ? null : html`<p class="sm mut mt8">还没有连接仓库。</p>`}</div>
        <div class="card pad"><h3 class="b" style="font-size:15px">其他链接</h3>
          ${links.map((x, i) => html`<div class="todo-li"><${Ic} n="link" /><div class="grow"><p>${x.t}</p><small class="mono">${x.u}</small></div><${Lnk} on=${() => JP.set(st => { st.links.splice(i, 1); })}>删除<//></div>`)}
          <div class="row g8 mt12"><${Input} v=${t} set=${setT} ph="名称，如技术博客" /><${Input} v=${u} set=${setU} ph="链接" /><${Btn} s="s" dis=${!t.trim() || !u.trim()} on=${() => { JP.set(st => { (st.links = st.links || []).push({ t: t.trim(), u: u.trim() }); }); setT(''); setU(''); }}>添加<//></div></div>
      </div>`; };

  /* ── 一段经历的详情：左边是经历描述，右边是材料 ───────────────── */
  const ExpDetail = ({ id }) => {
    const e = L.exp(id), [sel, setSel] = useState(null), [add, setAdd] = useState(''), [open, setOpen] = useState({ '': true });
    const review = useBatchReview(id, setSel);
    const leftRef = useRef(), [cardH, setCardH] = useState(0);
    useEffect(() => { setSel(null); setOpen({ '': true }); }, [id]);
    useLayoutEffect(() => { const el = leftRef.current; if (!el || el.closest('.cf-dr-body')) return; const h = el.offsetHeight; if (h && h !== cardH) setCardH(h); });
    useEffect(() => { const el = leftRef.current; if (!el || el.closest('.cf-dr-body') || typeof ResizeObserver === 'undefined') return; const ro = new ResizeObserver(() => { const h = el.offsetHeight; if (h) setCardH(h); }); ro.observe(el); return () => ro.disconnect(); }, [id]);
    if (!e) return html`<${Page}><${Empty} ic="folders" t="没有这段经历"><${Btn} on=${() => JP.go('/s/resume?tab=exp')}>回经历与素材<//><//><//>`;
    const n = evCount(e), cur = sel && L.file(e, sel.f), used = JP.S.resumes.filter(r => r.items.some(it => it.exp === id) && L.versOf(r.base)[0].id === r.id), sure = e.claims.filter(c => !c.ok && !c.guess);
    const tree = e.folder ? fileTree(e.files) : null, toggle = p => setOpen(o => Object.assign({}, o, { [p]: !o[p] }));
    const show = c => { if (c.src) setSel({ f: c.src.f, q: c.src.q, c: c.id }); else JP.showSrc(c.id); };
    return html`<${Page}>
      <${PageHead} back=${() => JP.back('/s/resume?tab=exp')} crumb=${[['我的', '/s/resume'], ['经历与素材', '/s/resume?tab=exp'], [e.name]]} title=${html`<${EditLine} v=${e.name} on=${t => A.expSet(id, { name: t })} ph="经历名称" />`}
        sub=${html`<${Tag} c=${e.kind === 'intern' ? 'sky' : 'plain'}>${e.type}<//>　<${EditLine} v=${e.role} on=${t => A.expSet(id, { role: t })} ph="你的角色" />　<${EditLine} v=${e.time} on=${t => A.expSet(id, { time: t })} ph="起止时间" />`}>
        <button type="button" class="ibtn bd" aria-label="更多" onClick=${ev => JP.menuList(ev, [{ ic: 'trash', t: '删除这段经历', sub: '没定稿的简历里也会一起去掉', do: () => JP.confirm({ title: '删除「' + e.name + '」', body: '这段经历的描述和材料都会删掉。已经定稿和投递的简历不受影响。', ok: '删除', k: 'd', on: () => { A.expDel(id); JP.go('/s/resume?tab=exp'); } }) }])}><${Ic} n="dots-three" /></button><//>
      <div class="cols">
        <div><div class="card" ref=${leftRef}><div class="card-h"><h3>经历描述</h3><span>${n.ok} 条有材料证明${n.self ? '，' + n.self + ' 条仅本人描述' : ''}${n.todo ? '，' + n.todo + ' 条待确认' : ''}${sure.length > 1 && sure.length < n.todo ? '（可批量确认 ' + sure.length + ' 条）' : ''}</span>${sure.length > 1 ? html`<span class="r"><${Btn} s="s" k="p" on=${review.confirm}>批量确认<//></span>` : null}</div>
          <div class="card-b">${e.claims.length ? html`<ol ref=${review.list} class="says">${e.claims.map(c => html`<li key=${c.id} data-claim=${c.id} tabindex="-1" class=${sel && sel.c === c.id ? 'on' : ''}><${Ev} s=${!c.ok ? (c.guess ? 'check' : 'todo') : c.ev} t=${!c.ok && c.guess ? '助手推断' : ''} on=${() => show(c)} />
              <div><p><${EditLine} v=${c.text} area=${true} on=${t => A.claimEdit(c.id, t)} /></p>
                ${c.src ? html`<small><a class="srcl" onClick=${() => show(c)}><${Ic} n=${UI.fileIc((L.file(e, c.src.f) || {}).type)} />${(L.file(e, c.src.f) || {}).name}　${c.src.loc}</a></small>` : html`<small>${c.from || '你自己填写的'}${c.why ? '。' + c.why : ''}${c.attach ? '。已有一份材料，但没找到对得上的内容' : ''}</small>`}
                ${c.note ? html`<small>${c.note}</small>` : null}
                ${c.fix ? html`<div class="note mt8"><p>${c.fix.why}</p><p class="mt4">建议改成：${c.fix.text}</p><p class="row g6 mt8"><${Btn} s="xs" k="p" on=${() => A.claimFix(c.id, true)}>采纳修改<//><${Btn} s="xs" on=${() => A.claimFix(c.id, false)}>保持原样<//></p></div>` : null}
                ${!c.ok ? html`<p class="row g6 mt8">${c.guess ? html`<${Btn} s="s" on=${() => A.claimOk(c.id, true)}>确认描述<//><${Btn} s="s" on=${() => A.claimOk(c.id, false)}>删除描述<//>` : html`<${Btn} s="s" k="p" on=${() => A.claimOk(c.id, true)}>确认描述<//><${Btn} s="s" on=${() => A.claimOk(c.id, false)}>删除描述<//>`}</p>` : null}</div>
              <div class="row g6">${c.ok && c.ev === 'self' ? html`<${Btn} s="xs" on=${() => UI.addEvidence(c.id)}>补充材料<//>` : null}<button type="button" class="ibtn tip" data-tip="删除" aria-label="删除这条" onClick=${() => A.claimDel(c.id)}><${Ic} n="trash" c="m" /></button></div></li>`)}</ol>` : html`<${Empty} ic="pencil-simple" t="还没有经历描述" sub="自己写一句，或者上传材料让助手整理。" />`}
            <div class="row mt12"><${Input} v=${add} set=${setAdd} ph="自己写一句，比如：负责订单模块的接口设计和单元测试" onEnter=${v => { if (v.trim()) { A.claimAdd(id, v); setAdd(''); } }} /><${Btn} dis=${!add.trim()} on=${() => { A.claimAdd(id, add); setAdd(''); }}>添加<//></div>
            <p class="sm mut mt8">自己写的会标成仅本人描述。点文字可以直接改；点左边的标记可以看材料。</p></div></div>
          ${used.length ? html`<p class="sm mut mt12">用到这段经历的简历：${used.map(r => L.resumeLabel(r)).join('、')}。这里改了文字，没定稿的简历会跟着变。</p>` : null}</div>
        <aside class="side">
          <div class="card" style=${e.folder ? 'display:flex;flex-direction:column' + (cardH ? ';height:' + cardH + 'px' : '') : null}>
            <div class="card-h" style="flex:none"><h3>材料</h3><span>${e.files.length} ${e.folder ? '个文件' : '份'}</span><span class="r"><${Lnk} on=${() => UI.pickFiles(true).then(fs => { fs.forEach(f => JP.set(() => { L.exp(id).files.push({ id: JP.uid('f'), name: f.name, type: A.extOf(f.name), from: '你上传的', size: A.sizeT(f.size), secs: f.text ? [{ h: '', p: f.text.split(/\r?\n/).map(x => x.trim()).filter(Boolean).slice(0, 60) }] : [{ h: '说明', p: ['这类文件还不能读出文字，作为附件保存。'] }] }); })); if (fs.length) JP.toast('已添加 ' + fs.length + ' 份材料'); })}>添加<//></span></div>
            <div class=${cls('card-b', e.folder && 'mtree')} style=${e.folder ? 'flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-gutter:stable;padding-top:6px' : 'padding-top:6px'}>
              ${e.folder ? html`<${TreeRows} node=${tree} root=${e.folder.name || e.name} depth=${0} open=${open} toggle=${toggle} sel=${sel} onPick=${f => setSel({ f: f.id, q: '' })} />`
                : e.files.map(f => html`<a class=${cls('file', sel && sel.f === f.id && 'on')} onClick=${() => setSel({ f: f.id, q: '' })}><${Ic} n=${UI.fileIc(f.type)} c="m" /><span class="mono grow" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${f.name}</span><small>${f.from === '代码仓库' ? '仓库' : f.size}</small></a>`)}
              ${e.files.length ? null : html`<p class="sm mut">还没有材料。</p>`}
              ${e.repo ? html`<hr class="hr" /><p class="row g6 sm mut"><${Ic} n="git-branch" c="s" />已连接代码仓库<span class="mono">${e.repo.name}</span></p>${e.repo.more.map(f => html`<div class="box row mt8"><div class="grow"><b class="mono sm">${f.name}</b><p class="sm mut">还没导入</p></div><${Btn} s="xs" on=${() => UI.linkRepoFile(e, f)}>关联描述<//></div>`)}` : null}</div></div>
          ${cur ? html`<div class="card"><div class="card-h"><h3 class="mono" style="font-size:13.5px">${cur.meta ? UI.fileName(cur.name) : cur.name}</h3><span class="r"><button type="button" class="ibtn" aria-label="关闭" onClick=${() => setSel(null)}><${Ic} n="x" c="m" /></button></span></div><div class="card-b">${cur.meta ? html`<div class="box row top"><${Ic} n=${UI.fileIc(cur.type)} c="l" /><div class="grow"><b>${UI.fileType(cur.type)}</b><p class="sm mut">${cur.dir || (e.folder ? e.folder.name : '根目录')}　${cur.size}</p></div></div><p class="sm mut mt12">文件夹导入只记下了文件名、类型和大小，没有读取里面的内容。</p>` : html`<${FileView} file=${cur} q=${sel.q} />`}</div></div>` : html`<${Note} c="plain"><p>${e.folder ? '点右侧文件可查看类型与大小，文件夹导入只记名称和类型。' : '点一条经历左边的标记，这里会显示它出自哪份材料的哪一段。'}</p><//>`}
        </aside></div>
    <//>`;
  };

  /* ── 整理新上传的材料 ───────────────────────────────── */
  const Import = ({ id, q = {} }) => {
    const b = JP.by(JP.S.inbox, id);
    const [run, setRun] = useState(0);
    const [draft, setDraft] = useState(() => A.importDraft(id));
    const steps = ['核对文件', '整理分组', '提取经历描述', '关联来源材料'];
    useEffect(() => {
      if (!run) return;
      if (run > steps.length) { A.organize(id, draft); setRun(0); return; }
      const t = setTimeout(() => setRun(run + 1), 420);
      return () => clearTimeout(t);
    }, [run]);
    if (!b) return html`<${Page}><${Empty} ic="folders" t="没有这批材料" /><//>`;
    const done = b.st === 'done', edit = !done && !q.preview && !run;
    const made = (b.into || []).map(x => L.exp(x)).filter(Boolean);
    const groups = done ? made : draft;
    const valid = draft.length && draft.every(p => p.name.trim() && p.files.length);
    const rename = (p, name) => setDraft(draft.map(g => g === p ? { ...p, name } : g));
    const merge = () => setDraft([{ ...draft[0], name: b.name, role: '', time: '', sum: '',
      files: draft.flatMap(p => p.files), claims: draft.flatMap(p => p.claims) }]);
    const move = (from, f, to) => {
      if (from.id === to) return;
      const next = draft.slice();
      if (to === 'new') {
        to = JP.uid('p');
        next.push({ id: to, kind:'proj', type:'个人项目', name:f.name.split('/').pop().replace(/\.[^.]+$/, ''),
          role:'', time:'', sum:'', files:[], claims:[] });
      }
      const linked = from.claims.filter(c => c.src?.f === f.id);
      setDraft(next.map(g => {
        if (g.id === to) return { ...g, files:[...g.files, f], claims:[...g.claims, ...linked] };
        if (g === from) return { ...g, files:g.files.filter(x => x !== f), claims:g.claims.filter(x => !linked.includes(x)) };
        return g;
      }).filter(g => g.files.length));
    };
    return html`<${Page} narrow=${true}>
      <${PageHead} back=${() => JP.back('/s/resume?tab=exp')} crumb=${[['我的', '/s/resume'], ['经历与素材', '/s/resume?tab=exp'], [edit ? '编辑分组' : '材料详情']]} title=${b.name} sub=${b.files.length + ' 个文件 · ' + JP.fmt.agoX(b.at) + '上传'}>
        ${edit && html`<${Btn} s="s" on=${() => setDraft(A.importDraft(id))}>重置分组<//>${draft.length > 1 && html`<${Btn} s="s" on=${merge}>合并分组<//>`}`}
        ${!done && q.preview && html`<${Btn} k="p" on=${() => JP.go('/s/resume/import/' + id, true)}>编辑分组<//>`}
      <//>
      <div class="card pad import-groups">
        ${groups.map(p => html`<section key=${p.id}>
          <div class="row">${edit ? html`<input class="inp grow group-name" aria-label="分组名称" placeholder="输入项目名称" value=${p.name} onInput=${e => rename(p,e.target.value)} />` : html`<b class="grow">${p.name}</b>`}
            <span class="sm mut">${p.files.length} 个文件</span></div>
          ${p.files.map(f => html`<div class="file" key=${f.id} style="cursor:default">
            <${Ic} n=${UI.fileIc(f.type)} c="m" /><span class="mono grow" title=${f.name}>${f.name}</span><small>${f.size}</small>
            ${edit && b.files.length > 1 && html`<select class="sel group-file" aria-label=${'调整分组 ' + f.name} value=${p.id} onChange=${e => move(p,f,e.target.value)}>
              ${draft.map(g => html`<option value=${g.id}>${g.name.trim() || '未命名分组'}</option>`)}
              ${p.files.length > 1 && html`<option value="new">新建分组</option>`}
            </select>`}
          </div>`)}
        </section>`)}
      </div>
      ${done ? html`<div class="card pad"><div class="row"><${Ic} n="check-circle" c="l" /><b style="font-size:16px">整理成了 ${made.length} 段项目经历</b></div>
          <div class="col g8 mt12">${made.map(e => html`<div class="box row"><div class="grow"><b>${e.name}</b><p class="sm mut">${e.claims.length} 条经历描述 · ${e.files.length} 份材料</p></div><${Btn} s="s" k="p" on=${() => JP.go('/s/resume/exp/' + e.id)}>${e.claims.some(c=>!c.ok) ? '确认 ' + e.claims.filter(c=>!c.ok).length + ' 条描述' : '查看经历'}<//></div>`)}</div>
          ${b.unread ? html`<p class="sm mut mt12">${b.unread} 个文件未能读取文字，已作为附件保留。</p>` : null}
          ${made.some(e => !e.claims.length) && html`<p class="sm mut mt12">部分经历还没有描述，可在经历详情中补充。</p>`}</div>`
        : run ? html`<div class="card pad"><ul class="steps" role="status">${steps.slice(0, run).map((s, i) => html`<li><${Ic} n=${i < run - 1 ? 'check' : 'circle-notch'} c=${i < run - 1 ? '' : 'spin'} /><span>${s}</span></li>`)}</ul></div>`
        : edit ? html`<div class="card pad import-confirm"><div class="row"><${Ic} n="sparkle" c="l" /><div class="grow">
          <b>${valid ? '将生成 ' + draft.length + ' 段项目经历' : '请填写分组名称'}</b>
          <p class="ink2 mt4">每组对应一段经历。调整文件分组时，关联的描述会一起移动。</p>
          </div><${Btn} k="p" dis=${!valid} on=${() => setRun(1)}>确认整理<//></div></div>` : null}
    <//>`;
  };

  /* ── 档案完整度：七项，加起来 100 分 ───────────────────── */
  const scoreParts = () => { const s = JP.S, p = s.profile, w = p.want || {};
    const softOn = (w.soft || []).filter(x => x.st === 'on').length;
    const todo = JP.sum(s.exps, e => e.claims.filter(c => !c.ok).length);
    const files = JP.sum(s.exps, e => e.files.length) + JP.sum(s.inbox, b => b.files.length);
    return [
      [!!(p.name && p.mail && p.skills), '基本信息', 15, 'me'],
      [p.edu.length > 0, '教育经历', 10, 'me'],
      [softOn >= 2, '求职意向', 20, 'me'],
      [files > 0, '项目素材', 15, 'exp'],
      [s.exps.length > 0 && todo === 0, '经历描述全部确认', 20, 'exp'],
      [s.resumes.some(r => r.locked), '简历已定稿', 10, 'ver'],
      [s.vis.on, '允许企业搜到', 10, 'ver']
    ];
  };
  const score = () => JP.sum(scoreParts(), x => (x[0] ? x[2] : 0));

  /* ── 1 个人基础资料 ─────────────────────────────────── */
  const ProfileTab = () => { const p = JP.S.profile, me = L.talent('me'), sk = (me && me.sk) || [], ok = sk.filter(x => x.ev === 'ok').length;
    return html`<div class="cols mt16"><div>
      <div class="card pad"><div class="row"><h3 class="b" style="font-size:15px">基本信息</h3><span class="sp"></span><span class="sm mut">手机和邮箱在企业发出面试邀请之后才显示</span></div>
        <div class="mt12"><${Kv} rows=${[['姓名', html`<${EditLine} v=${p.name} on=${t => A.profileSet({ name: t })} />`], ['手机', p.phone], ['邮箱', html`<${EditLine} v=${p.mail} on=${t => A.profileSet({ mail: t })} />`], ['现居城市', html`<${EditLine} v=${p.city} on=${t => A.profileSet({ city: t })} />`], ['届别', p.grad + ' 届 · ' + p.deg]]} /></div></div>
      <div class="card pad mt16"><div class="row"><h3 class="b" style="font-size:15px">教育经历</h3><span class="sp"></span><span class="sm mut">${p.edu.length} 段</span></div>
        ${p.edu.map(e => html`<div class="box mt12"><div class="row"><b>${e.school}</b><${Tag} c="plain">${e.tier}<//><span class="sp"></span><span class="sm mut">${e.time}</span></div><p class="sm ink2 mt4">${e.major} · ${e.deg}　${e.note}</p></div>`)}</div>
      <div class="card pad mt16"><div class="row"><h3 class="b" style="font-size:15px">技能</h3><span class="sp"></span><span class="sm mut">${ok} / ${sk.length} 项有材料</span></div>
        <div class="mt12"><${EditLine} v=${p.skills} area=${true} on=${t => A.profileSet({ skills: t })} /></div>
        <div class="chips mt12">${sk.map(x => html`<${Ev} key=${x.key} s=${x.ev} t=${JP.SK[x.key]} />`)}</div>
        <p class="sm mut mt8">从项目经历提取，无材料的项在简历中标为仅本人描述。</p></div>
    </div><aside>
      <div class="card pad"><div class="row"><h3 class="b" style="font-size:15px">档案完整度</h3><span class="sp"></span><b class="dsp" style="font-size:24px">${score()}%</b></div>
        <div class="pbar mt12"><i style=${'width:' + score() + '%'}></i></div>
        <div class="col g6 mt12">${scoreParts().map(x => html`<div class="row" style=${'font-size:13px' + (!x[0] ? ';cursor:pointer' : '')} onClick=${!x[0] ? () => JP.go('/s/resume?tab=' + x[3], true) : null}><${Ic} n=${x[0] ? 'check-circle' : 'circle-notch'} c=${x[0] ? 'mint' : 'm'} /><span class=${x[0] ? '' : 'mut'}>${x[1]}</span><span class="sp"></span><span class="mut sm">${x[0] ? x[2] : 0} 分</span></div>`)}</div></div>
    </aside></div>`; };

  /* ── 2 求职意向：硬条件 + 软条件 ───────────────────────── */
  const CITY = ['上海', '杭州', '苏州', '南京', '北京', '深圳', '广州', '成都', '武汉'];
  const WantTab = () => { const s = JP.S, p = s.profile, w = p.want, soft = w.soft || [], [t, setT] = useState('');
    const HARD = [['方向', html`<${EditLine} v=${w.dir} on=${x => A.wantSet({ dir: x })} />`], ['类型', w.type + ' · ' + p.grad + ' 届'], ['期望年薪', html`<${EditLine} v=${String(w.pay)} on=${x => A.wantSet({ pay: parseInt(x, 10) || w.pay })} /> 万以上`], ['到岗时间', html`<${EditLine} v=${w.start} on=${x => A.wantSet({ start: x })} />`], ['公司规模', html`<${EditLine} v=${w.size} on=${x => A.wantSet({ size: x })} />`]];
    const openN = L.jobsOpen().length, passN = L.jobsPass().length, recN = L.jobsRec().length;
    return html`<div class="cols mt16"><div>
      <div class="card pad"><div class="row"><h3 class="b" style="font-size:15px">硬条件</h3><span class="sp"></span><span class="sm mut">用于职位初筛</span></div>
        <div class="mt12"><${Kv} rows=${HARD} /></div>
        <p class="b sm mt20">意向城市</p><div class="row wrap g6 mt8">${CITY.map(c => html`<button type="button" class=${cls('fchip', w.cities.includes(c) && 'on')} onClick=${() => A.wantSet({ cities: w.cities.includes(c) ? w.cities.filter(x => x !== c) : w.cities.concat(c) })}>${c}</button>`)}</div></div>
      <div class="card pad mt16"><div class="row"><h3 class="b" style="font-size:15px">软条件</h3><span class="sp"></span><span class="sm mut">用于排序和推荐理由</span></div>
        <div class="mt8">${soft.map(x => html`<div class="soft-li"><div class="grow"><p style="font-size:14.5px;font-weight:500">${x.t}</p><div class="tags">${x.tags.map(g => html`<${Tag} c="plain">${g}<//>`)}<span class="mini">权重 ${x.w}</span><span class="mini">来自：${x.from}</span></div></div><${Sw} on=${x.st === 'on'} set=${v => A.wantSoftOn(x.id, v)} label="启用这条软条件" /><${Lnk} on=${() => A.wantSoftDel(x.id)}>删除<//></div>`)}
          ${soft.length ? null : html`<p class="sm mut">暂无软条件。</p>`}</div>
        <div class="row mt12"><${Input} v=${t} set=${setT} ph="比如：别做纯外包，希望有转正机会" onEnter=${v => { if (v.trim()) { A.wantSoftAdd(v); setT(''); } }} /><${Btn} s="s" dis=${!t.trim()} on=${() => { A.wantSoftAdd(t); setT(''); }}>添加偏好<//></div></div>
    </div><aside>
      <div class="card pad"><h3 class="b" style="font-size:15px">当前筛选结果</h3>
        <div class="g3 mt12" style="gap:8px">${[[openN, '全部在招'], [passN, '符合硬条件'], [recN, '推荐']].map(x => html`<div class="stat s"><small>${x[1]}</small><b>${x[0]}</b></div>`)}</div>
        <p class="mt12"><${Btn} s="s" icr="arrow-right" on=${() => JP.go('/s/jobs')}>查看职位<//></p></div>
      <div class="card pad mt16"><div class="row"><h3 class="b" style="font-size:15px">助手记住的偏好</h3><span class="sp"></span><span class="sm mut">${s.prefs.filter(x => x.st === 'on').length} 条</span></div>
        ${s.prefs.filter(x => x.st === 'on').map(x => html`<div class="todo-li"><div class="grow"><p>${x.t}</p><small>来自：${x.from}</small></div><${Lnk} on=${() => A.prefSet(x.id, 'del')}>删除<//></div>`)}
        <p class="sm mut mt8">在职位页收藏或跳过的职位也会记在这里。</p></div>
    </aside></div>`; };

  /* ── 3 个人项目素材 ─────────────────────────────────── */
  const AssetsTab = () => { const s = JP.S, news = s.inbox.filter(b => b.st === 'new'), links = s.links || [], repos = s.exps.filter(e => e.repo);
    const total = JP.sum(s.exps, e => e.files.length) + JP.sum(news, b => b.files.length);
    const [t, setT] = useState(''), [u, setU] = useState('');
    return html`${news.map(b => html`<div class="banner import-banner"><${Ic} n="folders" /><span><b>「${b.name}」</b>${b.files.length} 个文件 · ${JP.fmt.agoX(b.at)}上传 · 待整理</span><${Btn} s="s" on=${() => JP.go('/s/resume/import/' + b.id)}>编辑分组<//></div>`)}
      <div class="row mt16"><p class="ink2 grow">${total} 份材料，分在 ${s.exps.length} 段经历里。</p><${Btn} ic="upload-simple" on=${upload}>上传材料<//></div>
      <div class="cols mt16"><div>
        <div class="card"><div class="card-h"><h3>按项目分组</h3><span>${s.exps.length} 段经历</span></div>
          <div class="card-b" style="padding-top:6px">${s.exps.map(e => html`<a class="file" style="padding:9px 10px" onClick=${() => JP.go('/s/resume/exp/' + e.id)}><${Ic} n=${e.repo ? 'git-branch' : 'folders'} c="m" /><div class="grow"><b>${e.name}</b><p class="sm mut">${e.files.length} 份材料${e.repo ? '　仓库 ' + e.repo.name : ''}</p></div><${Tag} c=${e.kind === 'intern' ? 'sky' : 'plain'}>${e.type}<//><${Ic} n="caret-right" c="s" /></a>`)}</div></div>
      </div><aside>
        <div class="card pad"><h3 class="b" style="font-size:15px">代码仓库</h3>
          <p class="sm mut mt4">已关联的仓库文件可直接作为经历材料。</p>
          ${repos.map(e => html`<div class="box row mt12"><${Ic} n="git-branch" /><div class="grow"><b class="mono">${e.repo.name}</b><p class="sm mut">对应「${e.name}」，已导入 ${e.files.filter(f => f.from === '代码仓库').length} 个文件${e.repo.more.length ? '，还有 ' + e.repo.more.length + ' 个没导入' : ''}</p></div><${Btn} s="xs" on=${() => JP.go('/s/resume/exp/' + e.id)}>打开<//></div>`)}
          ${repos.length ? null : html`<p class="sm mut mt8">还没有连接仓库。</p>`}</div>
        <div class="card pad mt16"><h3 class="b" style="font-size:15px">其他链接</h3><p class="sm mut mt4">博客、作品网站、项目录屏，添加后会显示在简历抬头。</p>
          ${links.map((x, i) => html`<div class="todo-li"><${Ic} n="link" /><div class="grow"><p>${x.t}</p><small class="mono">${x.u}</small></div><${Lnk} on=${() => JP.set(st => { st.links.splice(i, 1); })}>删除<//></div>`)}
          <div class="col g8 mt12"><${Input} v=${t} set=${setT} ph="名称，比如：技术博客" /><div class="row g8"><${Input} v=${u} set=${setU} ph="链接" /><${Btn} s="s" dis=${!t.trim() || !u.trim()} on=${() => { JP.set(st => { (st.links = st.links || []).push({ t: t.trim(), u: u.trim() }); }); setT(''); setU(''); }}>添加<//></div></div></div>
      </aside></div>`; };

  /* ── 5 简历生成：通用版 + 按职位定制版 ───────────────────── */
  const VerTab = () => { const s = JP.S, bases = Array.from(new Set(s.resumes.map(r => r.base)));
    const rows = bases.map(b => { const vs = L.versOf(b), top = vs[0], app = top.appId && L.app(top.appId); return { b, vs, top, app }; }).sort((x, y) => (x.app ? 1 : 0) - (y.app ? 1 : 0) || (x.top.at < y.top.at ? 1 : -1));
    const usedBy = rid => s.apps.filter(a => a.resume === rid && a.at >= 0).length;
    const base0 = L.versOf('r0')[0];
    const appsOf = vs => vs.map(v => s.apps.filter(a => a.resume === v.id && a.at >= 0)).reduce((p, q) => p.concat(q), []).sort((p, q) => (p.upd < q.upd ? 1 : -1));
    return html`<div class="card pad mt16"><div class="row top"><div class="grow"><b style="font-size:15.5px">按职位生成一版</b><p class="sm mut mt4">从项目经历生成岗位定制版，已投递的版本自动锁定。</p></div><${Btn} k="p" on=${() => JP.go('/s/jobs')}>选择职位<//>${base0 ? html`<${Btn} s="s" on=${() => JP.go('/s/resume/ver/' + base0.id)}>查看通用简历<//>` : null}</div></div>
      <div class="card tblw mt16"><table class="tbl"><thead><tr><th>简历</th><th>最新版本</th><th>状态</th><th>绑定投递</th><th>更新</th><th></th></tr></thead><tbody>${rows.map(x => { const go = x.app ? '/s/apps/' + x.app.id + '/resume?detail=1&v=' + x.top.id : '/s/resume/ver/' + x.top.id, n = JP.sum(x.vs, v => usedBy(v.id)), as = appsOf(x.vs);
      return html`<tr class="click" key=${x.top.id} onClick=${() => JP.go(go)}><td><b>${x.top.name}</b><small>${x.app ? '按这个职位的任职要求定制' : '没有针对具体职位'}</small></td><td>第 ${x.top.n} 版<small>共 ${x.vs.length} 版</small></td><td><${Tag} c=${x.top.locked ? 'mint' : 'lemon'}>${x.top.locked ? '已定稿' : '未定稿'}<//>${x.top.pending.length ? html`<small>${x.top.pending.length} 处修改待确认</small>` : null}</td><td>${as.length ? html`${as.length > 1 ? as.length + ' 家公司 · 最近 ' : ''}${L.co(as[0].co).name} · ${as[0].flow[as[0].at]}<small>${n} 次投递</small>` : html`<span class="mut">还没绑定</span>`}</td><td class="mut nw">${JP.fmt.ago(x.top.at)}</td><td><${Ic} n="caret-right" c="s" /></td></tr>`; })}</tbody></table></div>`; };
  const VerPage = ({ rid }) => { const r = L.resume(rid); if (!r) return html`<${Page}><${Empty} t="没有这版简历" /><//>`;
    return html`<header class="ws-h" style="padding-bottom:12px"><div class="ws-t"><a class="ibtn" aria-label="返回" onClick=${() => JP.back('/s/resume?tab=ver')}><${Ic} n="arrow-left" /></a><h1>${r.name}</h1><span class="sm mut">不针对具体职位。投某个职位时，助手会在它的基础上再调整。</span></div></header>
      <${UI.ResumeEditor} key=${rid} rid=${rid} pick=${v => JP.go('/s/resume/ver/' + v, true)} />`; };

  /* ── 6 对外展示管理：要不要让企业搜到，公开到什么程度，谁看过 ───────── */
  const TalentPreview = ({ level }) => { const p = JP.S.profile, me = L.talent('me');
    return html`<div class="card pad-s ent" style="background:var(--panel)"><div class="row"><${Ava} ch=${p.name[0]} c="c4" /><div class="grow"><b>${level >= 2 ? p.name : p.name[0] + '同学'}</b><p class="sm mut">${level >= 2 ? p.edu[0].school + ' · ' : ''}${p.edu[0].tier} ${p.deg} · ${p.edu[0].major} · ${p.grad} 届</p></div></div>
      <p class="sm ink2 mt8">意向：${p.want.dir} · ${p.want.cities.join('、')} · ${p.want.start}到岗</p>
      <div class="chips mt8">${me ? me.sk.slice(0, 7).map(x => (level >= 2 ? html`<${Ev} s=${x.ev} t=${JP.SK[x.key]} />` : html`<${Tag} c="plain">${JP.SK[x.key]}<//>`)) : null}</div>
      ${level >= 2 && me ? html`<ul class="plain mt8" style="font-size:13px">${me.exps.slice(0, 4).map(x => html`<li>${x.name}：${x.one}</li>`)}</ul>` : html`<p class="sm mut mt8">经历和简历不显示。</p>`}</div>`; };
  const OpenTab = () => { const s = JP.S, v = s.vis, open = v.reqs.filter(q => q.st === 'open'), given = v.reqs.filter(q => q.st === 'ok');
    const LV = [[1, '基本信息', '学校层次、专业、届别、求职意向、技能标签。不显示姓名、学校名称和经历。'], [2, '简历摘要', '再加上姓名、学校、每段经历的一句话摘要，以及每项技能有没有材料证明。']];
    return html`<div class="cols mt16"><div>
        <div class="card pad"><div class="row"><div class="grow"><b style="font-size:15.5px">让企业能搜到我</b><p class="sm mut">关掉之后，企业搜不到你。你主动投递的职位不受影响。</p></div><${Sw} on=${v.on} set=${x => A.visSet({ on: x })} label="让企业能搜到我" /></div>
          ${v.on ? html`<hr class="hr" /><p class="b sm">公开到哪一步</p><div class="col g8 mt8">${LV.map(x => html`<label class=${cls('box row', v.level === x[0] && 'pick')} style="cursor:pointer"><${Chk} radio=${true} on=${v.level === x[0]} set=${() => A.visSet({ level: x[0] })} /><div class="grow"><b>${x[1]}　<${Lv} n=${x[0]} /></b><p class="sm mut">${x[2]}</p></div></label>`)}
              <div class="box row"><${Ic} n="lock-key" /><div class="grow"><b>完整的项目材料　<${Lv} n=${3} /></b><p class="sm mut">经历详情和来源材料不会直接公开。企业要逐次申请，你同意后才能看，默认 7 天有效，可以随时收回。</p></div></div></div>
            <p class="b sm mt20">不想公开的经历</p><div class="row wrap g6 mt8">${s.exps.map(e => html`<button type="button" class=${cls('fchip', v.hide.includes(e.id) && 'on')} onClick=${() => A.visHide(e.id)}>${v.hide.includes(e.id) ? html`<${Ic} n="eye-slash" />` : null}${e.name}</button>`)}</div>` : null}</div>
        <${Hd} t="查看申请" sub=${open.length ? open.length + ' 条等你答复' : ''}><${Stamp} out=${true} /><//>
        <div class="card pad">${open.length || given.length ? html`${open.map(q => { const e = q.exp && L.exp(q.exp); return html`<div class="box"><div class="row"><b>${q.co}</b><span class="sm mut">${q.who} · ${JP.fmt.ago(q.at)}</span></div><p class="ink2 mt4">想看${e ? '「' + e.name + '」' : '你公开的项目经历'}的详情和来源材料，${q.why}。授权有效期为 ${q.days} 天。</p><p class="row g6 mt8"><${Btn} s="s" k="p" on=${() => { A.accessReply(q.id, true); JP.toast('已同意，' + q.days + ' 天内有效'); }}>同意查看<//><${Btn} s="s" on=${() => A.accessReply(q.id, false)}>拒绝<//></p></div>`; })}
            ${given.map(q => html`<div class="box row mt8"><div class="grow"><b>${q.co}</b><p class="sm mut">已同意，${JP.fmt.md(q.until)}到期</p></div><${Btn} s="s" on=${() => { A.accessRevoke(q.id); JP.toast('已收回'); }}>收回授权<//></div>`)}` : html`<p class="sm mut">现在没有企业申请查看你的项目材料。</p>`}</div>
      </div><aside>
        <${Hd} t="企业搜到你时看到的" />${v.on ? html`<${TalentPreview} level=${v.level} />` : html`<div class="card"><${Empty} ic="eye-slash" t="企业现在搜不到你" /></div>`}
        <${Hd} t="谁看过" sub="每次查看都会记在这里" /><div class="card pad-s">${v.log.length ? html`<ul class="tl">${v.log.slice(0, 10).map(x => html`<li class="d"><time>${JP.fmt.ago(x.at)}</time><b>${x.co}</b>　${x.what}</li>`)}</ul>` : html`<p class="sm mut">还没有企业看过。</p>`}</div>
      </aside></div>`; };

  /* ── 合并视图：简历与对外展示、资料与意向（6 个 Tab 拍平为 3 个，全部旧 tab 参数向后兼容） ── */
  const ResumeOpenTab = () => html`<${VerTab} /><div class="mt24"><${OpenTab} /></div>`;
  const ProfileWantTab = () => html`<${ProfileTab} /><div class="mt24"><${WantTab} /></div>`;
  const Resume = ({ q }) => {
    const s = JP.S, raw = q.tab || 'exp', todo = JP.sum(s.exps, e => e.claims.filter(c => !c.ok).length), reqs = s.vis.reqs.filter(x => x.st === 'open').length, bases = Array.from(new Set(s.resumes.map(r => r.base))).length, newInbox = s.inbox.filter(b => b.st === 'new').length, main = L.versOf('r0')[0];
    const tab = (raw === 'ver' || raw === 'open') ? 'ver' : (raw === 'me' || raw === 'want') ? 'me' : 'exp';
    const T = { exp: ExpTab, ver: ResumeOpenTab, me: ProfileWantTab }[tab] || ExpTab;
    return html`<${Page}><${PageHead} title="我的" sub=${s.profile.name + ' · ' + s.profile.edu[0].school + ' ' + s.profile.deg + ' · ' + s.profile.grad + ' 届 · 主简历：' + (main ? main.name + ' 第 ' + main.n + ' 版' : '暂无')} />
      <${Tabs} v=${tab} on=${k => JP.go('/s/resume?tab=' + k, true)} items=${[{ k: 'exp', t: '经历与素材', n: todo + newInbox }, { k: 'ver', t: '简历与公开', n: reqs || bases, q: reqs ? 0 : 1 }, { k: 'me', t: '资料与意向', n: s.prefs.filter(x => x.st === 'ask').length }]} />
      <${T} /><//>`;
  };

  JP.page('s/resume/exp/:id', ExpDetail, { asst: false, ctx: p => { const e = L.exp(p.id); return { key: 'exp:' + p.id, expId: p.id, label: e ? e.name : '', sug: ['帮我找这句话的材料'], hello: '关于这段经历，有什么要我做的' }; } });
  JP.page('s/resume/import/:id', Import, { ctx: () => ({ key: 'resume', label: '' }) });
  JP.page('s/resume/ver/:rid', VerPage, { asst: true, ctx: p => { const r = L.resume(p.rid); return { key: 'ver:' + (r ? r.base : ''), rid: p.rid, label: r ? L.resumeLabel(r) : '', sug: ['检查一下还差什么', '压缩一下篇幅', '帮我找这句话的材料'] }; } });
  JP.page('s/resume', Resume, { ctx: () => ({ key: 'resume', label: '', sug: ['帮我找这句话的材料', '有没有新职位'] }) });
})();
