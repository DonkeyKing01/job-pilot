/* 工作台 · 目标编辑与岗位结果。草稿留在对话，确认后通过 JP.Goals 读写共享目标。 */
(function () {
  'use strict';
  const JP = window.JP, { html, UI, L, Goals: G, useState, useEffect } = JP;
  const { Btn, Ic, Field, Tag } = UI;
  const byId = id => id && G.list().find(g => g.id === id);
  const useGoal = id => {
    const [version, refresh] = useState(0);
    useEffect(() => {
      const changed = () => refresh(n => n + 1);
      window.addEventListener('jobpilot:goals', changed);
      return () => window.removeEventListener('jobpilot:goals', changed);
    }, []);
    return JP.useMemo(() => byId(id), [version, id, JP.S.profile.name]);
  };
  const get = (g, key) => g.tags.find(t => t.key === key);
  const update = (g, key, label, kind, value) => {
    const tags = g.tags.filter(t => t.key !== key);
    if (label) tags.push({ key, label, kind, value, enabled: true, source: '手动设置' });
    if (!tags.some(t => t.key === 'eligibility')) {
      const p = JP.S.profile;
      tags.push({ key:'eligibility', label:p.grad + ' 届 · ' + p.deg, kind:'hard', value:true,
        source:'个人资料：届别与学历', enabled:true });
    }
    const name = ['direction','type'].map(k => tags.find(t => t.key === k)?.value).filter(Boolean).join(' · ');
    const next = { ...g, name, tags, talked: true, dirty: true };
    if (key === 'pay') delete next.pendingMonthly;
    // 手动改动只解开对应的追问，其他待确认条件仍需处理。
    const prompt = { direction:/多个方向/, type:/实习和校招/, cities:/意向城市/, pay:/月薪|薪资/ }[key];
    next.questions = (g.questions || []).filter(q => !(prompt && prompt.test(q)) && !q.includes('备注保留'));
    if (key === 'type' && value !== '实习') next.questions = next.questions.filter(q => !q.includes('当前目标是实习'));
    return next;
  };
  const options = [
    ['weekend', '双休', 'soft', true], ['mentor','有带教','soft',true],
    ['ability','匹配能力画像','ability',.5], ['selfProduct','自研产品','soft',true],
    ['smallTeam','小团队','soft',true]
  ];
  const GoalForm = ({refData, onSelect, onClose, onSave}) => {
    const id = refData.id || refData.draft?.id;
    const current = useGoal(id);
    const [local, setLocal] = useState(refData.draft || null), [input, setInput] = useState('');
    const g = local || current || G.draft('');
    const stale = id && (!current || current.version !== g.version);
    const city = get(g, 'cities'), dir = get(g,'direction'), type = get(g, 'type')?.value || '';
    const daily = type === '实习', pay = get(g,'pay'), amount = pay?.value.min;
    const wrongUnit = pay && (daily !== (pay.value.unit === 'day'));
    const [cityText, setCityText] = useState(null);
    const cityInput = cityText ?? (city?.value.join('、') || '');
    const unlimited = !!city && !city.value.length;
    const saveCities = text => {
      setCityText(text);
      const list = [...new Set(text.split(/[，,、/；;\s]+/).filter(Boolean))];
      setLocal(update(g, 'cities', list.join(' / '), 'hard', list));
    };
    const setPay = (v, kind = pay?.kind || 'soft') => {
      const unit = daily ? 'day' : 'year';
      const label = (daily ? '日薪' : '年薪') + (kind === 'hard' ? '至少 ' : '优先 ') + v + (daily ? ' 元' : ' 万');
      setLocal(update(g, 'pay', v ? label : '', kind, { unit, min: Number(v) }));
    };
    const applyText = () => {
      if (!input.trim()) return;
      const next = G.draft(input, g);
      if (!next || (id && next.id !== id)) return JP.toast('请通过新建目标添加另一套条件');
      setLocal(next); setCityText(null); setInput('');
    };
    const issues = G.issues(g);
    if (pay && (!Number.isFinite(amount) || amount <= 0)) issues.push('请填写大于零的薪资。');
    if (wrongUnit && !issues.some(q=>q.includes('薪资'))) issues.push('请核对薪资单位或移除薪资条件。');
    const valid = !stale && !issues.length;
    const count = JP.useMemo(() => valid ? G.results(g).length : 0, [valid, g, JP.rev]);
    const canSave = valid && !input.trim() && (!current || g.dirty);
    const save = () => {
      if (!canSave) return;
      const saved = G.save(g);
      if (!saved) return;
      setLocal(null); setCityText(null);
      onSave?.(saved);
      onSelect?.({kind:'goal', id:saved.id});
      JP.toast('求职目标已保存');
    };
    const extras = g.tags.filter(t => !['direction','type','cities','eligibility','pay'].includes(t.key));
    const editType = v => setLocal(update(g, 'type', v, 'scope', v));
    return html`<div class="work-editor wg-form" data-kind="goal" data-id=${id || ''}>
      <div class="we-head">
        <div class="grow"><h3>${id ? '编辑求职目标' : '新建求职目标'}</h3>
          <p>${current ? '第 ' + current.version + ' 版 · ' : ''}${valid ? count + ' 个匹配职位' : '待核对条件'}</p>
        </div>
        <div class="we-controls">
          ${onClose && html`<${Btn} s="s" k="f" on=${onClose}>取消<//>`}
          <${Btn} s="s" k="p" on=${save} dis=${!canSave}>保存目标<//>
        </div>
      </div>
      ${stale && html`<div class="we-msg" role="alert">${current ? '这套目标已更新，请重新核对。' : '这套目标已移除。'}
        ${current && html`<${Btn} s="xs" on=${() => { setLocal(null); setCityText(null); }}>载入新版<//>`}</div>`}
      <div class="wg-prompt">
        <textarea class="ta" aria-label="描述求职要求" rows="2" placeholder="描述想找的工作，或直接编辑下方条件" value=${input}
          onInput=${e => setInput(e.currentTarget.value)}
          onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); applyText(); } }}></textarea>
        <div class="wg-line"><small>解析后可继续编辑</small><${Btn} s="xs" ic="sparkle" dis=${!input.trim() || stale} on=${applyText}>解析条件<//></div>
      </div>
      <div class="we-pair">
        <${Field} label="岗位方向"><input class="inp" aria-label="岗位方向" placeholder="输入方向" value=${dir?.label || ''}
          onInput=${e => { const v=e.currentTarget.value.trim(); setLocal(update(g,'direction',v,'scope',v)); }} /><//>
        <${Field} label="求职类型"><select class="sel" aria-label="求职类型" value=${type} onChange=${e=>editType(e.currentTarget.value)}>
          ${['','校招','实习','社招'].map(t => html`<option value=${t} selected=${t===type}>${t || '请选择'}</option>`)}
        </select><//>
      </div>
      <div class="wg-city">
        <div class="wg-line"><label for="wg-cities">意向城市</label>
          <label class="chk sm"><input type="checkbox" checked=${unlimited} onChange=${e=>{
            setCityText(null); setLocal(update(g, 'cities', e.currentTarget.checked ? '城市不限' : '', 'hard', []));
          }} />城市不限</label></div>
        <input class="inp" id="wg-cities" aria-label="意向城市" value=${cityInput} disabled=${unlimited}
          placeholder=${unlimited ? '城市不限' : '多个城市用顿号分隔'} onInput=${e=>saveCities(e.currentTarget.value)} />
      </div>
      <div class="we-pair">
        <${Field} label=${daily ? '日薪（元）' : '年薪（万元）'}>
          <input type="number" min="0" step="any" class="inp" aria-label="期望薪资" placeholder="不限"
            value=${wrongUnit ? '' : (amount ?? '')} onInput=${e=>setPay(e.currentTarget.value)} /><//>
        <${Field} label="薪资要求"><select class="sel" aria-label="薪资要求" disabled=${!pay || wrongUnit}
          onChange=${e=>setPay(String(amount),e.currentTarget.value)}>
          <option value="soft" selected=${pay?.kind!=='hard'}>优先满足</option><option value="hard" selected=${pay?.kind==='hard'}>必须满足</option>
        </select><//>
      </div>
      ${(wrongUnit || g.pendingMonthly) && html`<div class="we-msg">${wrongUnit ? pay.label : '月薪 '+g.pendingMonthly+'k'}
        <button type="button" class="lnk sm" onClick=${()=>setPay('')}>移除薪资条件</button></div>`}
      <div><h4>其他条件</h4>
        <div class="wg-tags">${extras.map(t => html`<span class="wg-chip" key=${t.key}>
          <button type="button" aria-pressed=${String(t.enabled)} onClick=${()=>setLocal({...g,dirty:true,tags:g.tags.map(x=>x===t?{...x,enabled:!x.enabled}:x)})}>
            <${Ic} n=${t.enabled ? 'check' : 'minus'} c="s" />${t.label}</button>
          <button type="button" aria-label=${'移除条件 '+t.label} onClick=${()=>setLocal(update(g,t.key,''))}><${Ic} n="x" c="s" /></button>
        </span>`)}
        ${options.filter(([k])=>!get(g,k)).map(([k,t,kind,value])=>html`<button type="button" class="wg-add" key=${k}
          onClick=${()=>setLocal(update(g,k,t,kind,value))}><${Ic} n="plus" c="s" />${t}</button>`)}</div>
      </div>
      ${!stale && issues.length>0 && g.talked && html`<p class="wg-note" role="status">${issues.join(' ')}</p>`}
    </div>`;
  };
  UI.WorkGoal = props => html`<${GoalForm} key=${JSON.stringify(props.refData)} ...${props} />`;

  UI.GoalResult = ({turn, onSave, onSelect, onPrepare}) => {
    const [localId, setLocalId] = useState(''), [limit, setLimit] = useState(3);
    const id = turn.savedGoal || localId, saved = useGoal(id);
    const group = turn.groupGoals && G.list().filter(g=>turn.groupGoals.includes(g.id));
    const g = group ? group[0] : id ? saved : turn.goalDraft;
    const ids = JP.useMemo(() => group || saved ? G.results(group || saved) : turn.ids || [], [group,saved,turn.ids,JP.rev]);
    if (!g) return html`<div class="cf-card wg-result"><p class="cf-card-b">原目标已移除。</p></div>`;
    const issues = id || group ? [] : turn.issues?.length ? turn.issues : G.issues(g);
    const jobs = issues.length ? [] : ids.map(j=>L.job(j)).filter(Boolean);
    const edit = () => onSelect?.(id ? {kind:'goal', id} : {kind:'goal', id:g.id || '', draft:g});
    const save = () => {
      const result = G.save(g);
      if (result) { setLocalId(result.id); onSave?.(result); }
    };
    return html`<article class="cf-card wg-result">
      ${group ? html`<div class="cf-card-h">
        <${Ic} n="funnel" c="s" /><b class="grow">合并筛选</b>
        <${Btn} s="xs" on=${()=>JP.setView('classic','/s/jobs')}>查看职位<//>
      </div>` : html`<div class="cf-card-h">
        <${Ic} n="funnel" c="s" /><b class="grow">${g.name || '求职目标'}</b>
        <${Tag} c=${id ? 'mint' : 'lemon'}>${id ? '已保存 · v'+saved.version : '草稿'}<//>
        <${Btn} s="xs" on=${edit}>编辑<//>
        ${!id && !issues.length && html`<${Btn} s="xs" k="p" on=${save}>保存目标<//>`}
      </div>`}
      <div class="cf-card-b">
        <div class="wg-tags">${group ? group.map(x=>html`<${Btn} key=${x.id} s="xs" on=${()=>onSelect?.({kind:'goal',id:x.id})}>${G.summary(x)||x.name} · v${x.version}<//>`) : g.tags.filter(t=>t.enabled&&!['direction','type'].includes(t.key)).map(t=>html`<${Tag} c=${t.kind==='hard'?'mint':'plain'} key=${t.key}>${t.label}<//>`)}</div>
        ${issues.length ? html`<p class="wg-note" role="status">${issues.join(' ')}</p>` : html`
          <div class="wg-total">${jobs.length ? '匹配职位 · '+jobs.length : '暂时没有匹配职位，可编辑目标调整条件。'}</div>
          ${jobs.slice(0,limit).map(job => {
            const app = L.appOfJob(job.id);
            return html`<div class="wg-job" key=${job.id}>
              <div class="grow"><b>${L.co(job.co).name} · ${job.short || job.title}</b><p>${[job.city,job.type,L.payText(job)].filter(Boolean).join(' · ')}</p></div>
              <div class="wg-buttons"><${Btn} s="xs" on=${()=>onSelect?.({kind:'job',id:job.id})}>职位详情<//>
              ${app ? html`<${Btn} s="xs" on=${()=>onSelect?.({kind:'app',id:app.id})}>查看投递<//>` :
                html`<${Btn} s="xs" on=${()=>onPrepare?.(job.id)}>准备投递<//>`}</div>
            </div>`;
          })}
          ${jobs.length>3 && html`<button type="button" class="lnk sm" onClick=${()=>setLimit(limit<jobs.length ? limit+8 : 3)}>${limit<jobs.length?'加载更多':'收起'}</button>`}
        `}
      </div>
    </article>`;
  };
})();
