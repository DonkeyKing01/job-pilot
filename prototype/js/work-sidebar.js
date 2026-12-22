/* 求职者工作台侧栏。对话保留在 WorkLog，搜索只读取已有记录。 */
(function () {
  'use strict';
  /* icons: plus sidebar-simple magnifying-glass folders tray gear-six user star pencil-simple arrow-counter-clockwise */
  const JP = window.JP, { html, cls, useState, useRef, useLayoutEffect, UI } = JP;
  const { Ic, Btn, Modal } = UI;
  const Rename = ({ session }) => {
    const [value, set] = useState(session.title || '');
    const input = useRef();
    useLayoutEffect(() => { input.current.focus(); input.current.select(); }, []);
    const save = () => {
      if (JP.WorkLog.rename(session.id, value)) JP.close();
    };
    return html`<${Modal} title="重命名对话" foot=${html`<${Btn} k="p" dis=${!value.trim()} on=${save}>保存<//>
      <${Btn} k="f" on=${JP.close}>取消<//>`}>
      <input class="inp" aria-label="对话名称" ref=${input} value=${value} maxlength="80"
        onInput=${e=>set(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter'&&!e.isComposing)save();}} />
    <//>`;
  };
  const match = (s, key) => {
    if (!key) return true;
    const has = text => String(text || '').toLowerCase().includes(key);
    return has(s.title) || s.turns.some(t => has(t.prompt) || has(t.reply) ||
      (t.stepLogs || []).some(l => has(l.title) || has(l.text)));
  };
  const Action = ({icon, label, on, active, extra}) => html`<button type="button"
    class=${cls('wbs-action', extra, active && 'is-on')} onClick=${on} aria-label=${label} title=${label}>
    <${Ic} n=${icon} c="m" /><span>${label}</span>
  </button>`;
  UI.WorkSidebar = ({ collapsed, onToggle, current, choose, onLibrary, onSettings, onProfile, hireOpen, openHire }) => {
    const store = JP.WorkLog;
    const [mode, setMode] = useState('recent'), [term, filter] = useState('');
    const search = useRef(), scroller = useRef();
    const archived = mode === 'archive', searching = mode !== 'recent';
    const active = store.current()?.id || current?.id || current;
    const query=term.trim().toLowerCase();
    const list = store.list().filter(s => !!s.archived === archived && match(s,query));
    if(!archived&&!collapsed){
      for(const {t,r} of JP.Hire.matches(query)){
        list.push({id:t.id+'-'+r.i,title:r.name,updated:t.createdAt||t.start,task:t,child:r});
      }
      list.sort((a,b)=>b.updated-a.updated);
    }
    const change = next => {
      if (collapsed) onToggle();
      setMode(next); filter('');
      if (scroller.current) scroller.current.scrollTop = 0;
    };
    useLayoutEffect(() => { if (searching && !collapsed) search.current?.focus(); }, [mode,collapsed]);
    const pick = id => { filter(''); setMode('recent'); choose(id); };
    const more = (ev, s) => JP.menuList(ev, [
      !s.archived && { ic: 'star', t: s.pinned ? '取消置顶' : '置顶', do: () => store.pin(s.id, !s.pinned) },
      { ic: 'pencil-simple', t: '重命名', do: () => JP.modal(Rename, {session:s}) },
      s.archived ? { ic: 'arrow-counter-clockwise', t: '恢复', do: () => {
        if (store.restore(s.id)) { pick(s.id); JP.toast('对话已恢复'); }
      }} : { ic: 'tray', t: '归档', do: () => {
        if (!store.archive(s.id)) { JP.toast('请等待任务完成后再归档'); return; }
        if (active === s.id) pick(null);
        JP.toast('已移至归档对话');
      }}
    ]);
    const row = s => {
      if(s.child){
        const t=s.task, r=s.child;
        const selected=hireOpen&&t.id===JP.Hire.view().id&&r.i===JP.Hire.view().i;
        return html`<div key=${s.id} class=${cls('wbs-row','wbs-child',selected&&'is-on')}>
          <button type="button" class="wbs-session" title=${r.name+' · '+t.title+' · '+r.summary}
            aria-current=${selected?'true':undefined} onClick=${()=>{filter('');setMode('recent');openHire(t.id,r.i);}}>
            <span>${r.name}</span>
          </button>
        </div>`;
      }
      const busy = s.turns.at(-1)?.busy;
      return html`<div key=${s.id} class=${cls('wbs-row',s.id===active && 'is-on')}>
        <button type="button" class="wbs-session" onClick=${()=>pick(s.id)}
          aria-current=${s.id===active?'true':undefined} title=${s.title}>
          ${busy && html`<i class="wbs-running" title="执行中" aria-label="执行中"><${Ic} n="circle-notch" c="s spin" /></i>`}
          <span>${s.title || '未命名对话'}</span>
        </button>
        <button type="button" class="wbs-more" aria-label=${'管理对话 ' + s.title} title="管理对话" onClick=${e=>more(e,s)}>
          <${Ic} n="dots-three" c="s" />
        </button>
      </div>`;
    };
    const group = (title,rows) => rows.length ? html`<section class="wbs-group"><h3>${title}</h3>${rows.map(row)}</section>` : null;
    return html`<aside class=${cls('wb-sidebar',collapsed && 'is-slim')} aria-label="工作台侧栏">
      <div class="wbs-top">
        <${Action} icon="paper-plane-tilt" label="Pilo" extra="hire-entry" active=${hireOpen&&JP.Hire.view().i==null} on=${()=>{setMode('recent');filter('');openHire();}} />
        <${Action} icon="sidebar-simple" extra="wbs-toggle" label=${collapsed?'展开侧栏':'收起侧栏'} on=${onToggle} />
      </div>
      <${Action} icon="plus" label="新对话" on=${()=>pick(null)} extra="wbs-new" />
      <${Action} icon="folders" label="资料" on=${()=>onLibrary()} />
      ${!collapsed&&html`<div class="wbs-heading">
        <h3>${archived?'归档对话':'最近'}</h3>
        ${!searching&&html`<button type="button" aria-label="搜索会话" title="搜索会话" onClick=${()=>change('history')}>
          <${Ic} n="magnifying-glass" c="m" /></button>`}
      </div>`}
      ${!collapsed && searching && html`<div class="wbs-search">
        <input type="search" aria-label="搜索对话" placeholder="搜索标题或内容" value=${term} ref=${search}
          onInput=${e=>filter(e.target.value)} onKeyDown=${e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();change('recent');}}} />
        <button type="button" aria-label="退出搜索" onClick=${()=>change('recent')}><${Ic} n="x" c="s" /></button>
      </div>`}
      <div class="wbs-scroll" ref=${scroller}>
        ${!collapsed && (list.length ? archived ? list.map(row) : html`
          ${group('置顶',list.filter(s=>s.pinned))}
          ${list.some(s=>s.pinned)?group('其他对话',list.filter(s=>!s.pinned)):list.map(row)}`
          : html`<section class="wbs-group">
            <p>${term.trim()?'没有匹配的对话':archived?'暂无归档对话':'暂无对话'}</p></section>`)}
      </div>
      <div class="wbs-foot">
        <${Action} icon="tray" label="归档对话" active=${archived} on=${()=>change(!collapsed && archived?'recent':'archive')} />
        <${Action} icon="gear-six" label="工作台设置" on=${()=>onSettings()} />
        <${Action} icon="user" label=${JP.me.side==='e'?'企业设置':'个人资料'} on=${()=>onProfile()} />
      </div>
    </aside>`;
  };
})();
