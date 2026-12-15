/* 工作台中的原位编辑。业务数据和传统视图共用，节点只持有对象的类型与 ID。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useLayoutEffect, useRef, A, L, UI } = JP;
  const { Btn, Field, Sel, Tag } = UI;
  const Text = ({ name, label, value, onChange, rows, placeholder, hint }) => {
    const props = { name, 'aria-label': label, value: value || '', placeholder,
      onInput: e => onChange(e.currentTarget.value) };
    return html`<${Field} label=${label} hint=${hint}>${rows
      ? html`<textarea class="ta" ...${props} rows=${rows}></textarea>`
      : html`<input class="inp" ...${props} />`}<//>`;
  };
  const Head = ({ title, sub, children }) => html`<div class="we-head">
    <div class="grow"><h3>${title}</h3>${sub && html`<p>${sub}</p>`}</div>${children}</div>`;
  const Missing = ({ onClose }) => html`<p class="we-msg">这条记录已移除。${onClose && html`<button class="lnk" onClick=${onClose}>返回</button>`}</p>`;

  // 未输入时直接读取最新值。有本地草稿时，外部修改需要重新核对。
  const useDraft = (source, prefilled = false) => {
    const [state, set] = useState(null);
    const current = JSON.stringify(source);
    const value = state ? state.value : source;
    const conflict = state && current !== state.base;
    const dirty = !!state && JSON.stringify(value) !== state.base;
    const change = patch => {
      const next = { base: state?.base ?? current, value: { ...value, ...patch } };
      set(JSON.stringify(next.value) === next.base ? null : next);
    };
    const reset = () => set(null);
    const field = (name, label, rows, placeholder, hint) => html`<${Text} name=${name} label=${label} rows=${rows}
      value=${value[name]} onChange=${v => change({ [name]: v })} placeholder=${placeholder} hint=${hint} />`;
    const controls = (save, valid, label = '保存') => html`<div class="we-controls">
      ${conflict ? html`<span role="status" class="we-warning">记录有更新，请重新载入。</span>
        <${Btn} s="s" on=${reset}>重新载入<//>` : html`
        ${dirty && html`<${Btn} s="s" k="f" on=${reset}>重置<//>`}
        <${Btn} s="s" k="p" dis=${!valid || (!dirty && !prefilled)} on=${() => { save(); reset(); }}>${label}<//>`}
    </div>`;
    return { value, dirty, change, field, controls };
  };
  const replace = (list, i, current) => list.map((it, n) => i === n ? current : it);
  const Lines = ({ lines, onChange, label, locked }) => {
    const plus = () => onChange([...lines, { id: '', text: '' }]);
    return html`<div class="we-lines">
      ${lines.map((b, i) => html`<div key=${b.id || 'new' + i} class="we-line">
        ${locked ? html`<p>${b.text}</p>` : html`
          <textarea name="description" aria-label=${label + '描述 ' + (i + 1)} class="ta" rows="2"
            placeholder="填写具体工作与成果" value=${b.text}
            onInput=${e => onChange(replace(lines, i, { ...b, text: e.currentTarget.value }))}></textarea>
          ${b.ok === false && html`<label class="chk sm"><input type="checkbox" checked=${!!b.confirm}
            onChange=${e => onChange(replace(lines, i, { ...b, confirm: e.currentTarget.checked }))} />确认描述</label>`}
          ${!b.id && html`<button type="button" class="lnk sm" onClick=${() => onChange(lines.filter((_, n) => n !== i))}>移除</button>`}
        `}
      </div>`)}
      ${!locked && html`<button type="button" class="lnk sm" onClick=${plus}>添加描述</button>`}
    </div>`;
  };
  const Experience = ({ id, draft, onSelect, onOpen, onClose }) => {
    const e = id ? L.exp(id) : {
      name: draft?.name || '', kind: draft?.kind === 'intern' ? 'intern' : 'proj',
      role: draft?.role || '', time: draft?.time || '', sum: draft?.sum || '',
      claims: (draft?.claims || []).map(c => ({ id: '', text: typeof c === 'string' ? c : c.text || '' }))
    };
    if (!e) return html`<${Missing} onClose=${onClose} />`;
    const d = useDraft({ name: e.name, kind: e.kind, role: e.role, time: e.time, sum: e.sum,
      lines: e.claims.map(c => ({ id: c.id, text: c.text, ok: c.ok })) }, !id && !!draft);
    const v = d.value;
    const save = () => {
      const fields = { name: v.name.trim(), role: v.role?.trim() || '', time: v.time?.trim() || '', sum: v.sum?.trim() || '' };
      const type = (draft?.kind === v.kind && draft?.type) || (v.kind === 'intern' ? '实习' : '个人项目');
      const eid = id || A.expAdd({ ...fields, kind: v.kind, type });
      if (id && Object.keys(fields).some(k => e[k] !== fields[k])) A.expSet(id, fields);
      v.lines.forEach(line => {
        if (!line.id) { if (line.text.trim()) A.claimAdd(eid, line.text); return; }
        if (line.text.trim() !== L.claim(line.id).c.text) A.claimEdit(line.id, line.text);
        if (line.confirm) A.claimOk(line.id, true);
      });
      onSelect({ kind: 'exp', id: eid });
      JP.toast('经历已保存');
    };
    return html`<${Head} title=${id ? '编辑经历' : '新建经历'} sub=${id ? e.type : ''}>
      ${d.controls(save, v.name.trim() && v.lines.every(l => !l.id || l.text.trim()))}<//>
      ${d.field('name', '经历名称', 0, '项目或实习单位名称')}
      ${!id && html`<${Field} label="经历类型"><${Sel} v=${v.kind} opts=${[['proj','项目'],['intern','实习']]} set=${kind => d.change({kind})} /><//>`}
      <div class="we-pair">${d.field('role', '角色')}${d.field('time', '起止时间')}</div>
      ${d.field('sum', '简介', 2)}
      <section><h4>经历描述</h4><${Lines} lines=${v.lines} onChange=${lines => d.change({lines})} label="经历" /></section>
      `;
  };
  const Resume = ({ id, onSelect, onClose, onOpen }) => {
    const r = id ? L.resume(id) : L.versOf('r0')[0];
    if (!r) return html`<${Missing} onClose=${onClose} />`;
    const copy = () => { const rid = A.rNew(r.id); onSelect({ kind: 'resume', id: rid }); JP.toast('已创建新版本'); };
    const d = useDraft({ skills: r.skills, locked: r.locked, pending: r.pending.map(p => p.id),
      items: r.items.map(it => ({ exp: it.exp, lines: it.bullets.map(b => ({ id: b.id, text: L.bullet(r, b).text })) })) });
    const v = d.value, locked = r.locked || !id;
    const save = () => {
      if (r.locked || !id) return;
      if (v.skills !== r.skills) A.rSkills(id, v.skills);
      v.items.forEach((it, index) => it.lines.forEach((line, n) => {
        const t = line.text.trim();
        if (!line.id) { if (t) A.rBulletAdd(id, it.exp, null, t); return; }
        if (t !== L.bullet(r, r.items[index].bullets[n]).text) A.rBullet(id, line.id, t);
      }));
      onSelect({ kind: 'resume', id });
      JP.toast('简历已保存');
    };
    return html`<${Head} title=${r.name} sub=${'第 ' + r.n + ' 版 · ' + (r.locked ? '已定稿' : '草稿')}>
      ${locked ? html`<${Btn} s="s" k="p" on=${copy}>创建新版本<//>`
        : d.controls(save, v.items.every(it => it.lines.every(l => !l.id || l.text.trim())))}<//>
      ${!locked && r.pending.length > 0 && html`<div class="we-msg">${r.pending.length} 处修改建议待处理，当前展示原稿。手动编辑会替换该句的建议。
        <${Btn} s="xs" dis=${d.dirty} on=${() => onOpen('/s/resume/ver/' + r.id)}>查看建议<//></div>`}
      ${locked ? html`<p class="we-msg">${r.skills}</p>` : d.field('skills','专业技能',2)}
      ${v.items.map((it, i) => {
        const name = L.exp(it.exp)?.name || '已移除的经历';
        return html`<section key=${it.exp}><h4>${name}</h4>
          <${Lines} label=${name} locked=${locked} lines=${it.lines}
            onChange=${lines => d.change({ items: replace(v.items, i, { ...it, lines }) })} /></section>`;
      })}
      `;
  };
  const AddApplication = ({ onSelect }) => {
    const d = useDraft({ co: '', title: '', city: '', at: '0' });
    const v = d.value;
    const save = () => {
      const id = A.extAdd({ co: v.co.trim(), title: v.title.trim(), city: v.city.trim(), at: +v.at });
      onSelect({ kind: 'app', id });
      JP.toast('已添加投递记录');
    };
    return html`<${Head} title="添加投递记录" sub="记录在其他平台的投递进度">
      ${d.controls(save, v.co.trim() && v.title.trim() && v.city.trim())}<//>
      ${d.field('co', '公司')}${d.field('title', '职位')}${d.field('city', '工作城市')}
      <${Field} label="当前环节"><${Sel} v=${v.at} set=${at => d.change({at})}
        opts=${JP.F7.map((x,i) => [String(i), x])} /><//>`;
  };
  const Application = props => {
    const { id, onOpen, onSelect, onClose } = props;
    if (!id) return html`<${AddApplication} onSelect=${onSelect} />`;
    const a = L.app(id);
    if (!a) return html`<${Missing} onClose=${onClose} />`;
    const info = L.appInfo(a), job = L.job(a.jobId);
    const canEdit = a.src !== 'sync' && a.at >= 0 && !['end', 'offer'].includes(a.st);
    return html`<${Head} title=${L.jobName(job)} sub=${info.note}>
        <${Tag} c="mint">${info.label}<//><//>
      <div class="we-actions">
        ${canEdit && html`<${Btn} s="s" k="p" on=${() => JP.modal(UI.StageModal, {id})}>更新进度<//>`}
        ${a.resume && L.resume(a.resume) && html`<${Btn} s="s" on=${() => onSelect({kind:'resume', id:a.resume})}>查看简历<//>`}

      </div>
      ${a.tl?.length > 0 && html`<section><h4>进度记录</h4>
        ${a.tl.slice().reverse().map(t => html`<p class="we-entry"><small>${JP.fmt.dt(t.at)}</small>${t.t}</p>`)}
      </section>`}`;
  };
  const Job = ({ id, onOpen, onSelect, onClose }) => {
    const job = id && L.job(id);
    if (!job) return html`<${Missing} onClose=${onClose} />`;
    const v = L.jobView(job);
    const prepare = () => {
      const aid = A.startApp(id);
      onSelect({ kind: 'app', id: aid });
      JP.toast('已建立投递记录并生成定制简历');
    };
    return html`<${Head} title=${L.jobName(job)}
      sub=${[job.city, job.type, L.payText(job), job.dl && JP.fmt.md(job.dl) + '截止'].filter(Boolean).join(' · ')} />
      <div class="we-actions">
        ${v.app ? html`<${Btn} s="s" k="p" on=${() => onSelect({kind:'app',id:v.app.id})}>查看投递记录<//>`
          : html`<${Btn} s="s" k="p" dis=${v.closed || !v.pass} on=${prepare}>准备投递<//>`}
        <${Btn} s="s" on=${() => A.fav(id)}>${v.fav ? '取消收藏' : '收藏'}<//>

      </div>
      ${!v.app && (v.closed || !v.pass) && html`<p class="we-msg">${v.closed ? '此职位已截止' : '有硬性条件未满足，请在职位详情中核对。'}</p>`}
      ${job.duties?.length > 0 && html`<section><h4>岗位职责</h4>${job.duties.map(t => html`<p class="we-entry">${t}</p>`)}</section>`}
      <section><h4>任职要求</h4>${job.reqs.map(r => html`<p class="we-entry">${r.text}</p>`)}</section>`;
  };
  const Profile = ({ id, onSelect }) => {
    const w = JP.S.profile.want;
    const d = useDraft({ dir: w.dir, cities: w.cities.join('、'), start: w.start, pay: String(w.pay) });
    const v = d.value;
    const save = () => {
      const cities = [...new Set(v.cities.split(/[、，,\s]+/).filter(Boolean))];
      A.wantSet({ dir: v.dir.trim(), start: v.start.trim(), pay: Number(v.pay), cities });
      onSelect({ kind: 'profile', id });
      JP.toast('已更新求职意向');
    };
    return html`<${Head} title="求职意向" sub=${w.type}>
      ${d.controls(save, v.dir.trim() && v.start.trim() && v.pay.trim() && Number.isFinite(+v.pay) && +v.pay >= 0)}<//>
      ${d.field('dir', '求职方向')}${d.field('cities', '意向城市', 0, '城市不限', '多个城市用顿号分隔')}
      <div class="we-pair">${d.field('pay', '期望年薪（万元）')}${d.field('start', '到岗时间')}</div>`;
  };

  const editors = { exp: Experience, resume: Resume, app: Application, job: Job, profile: Profile };
  const EditorPane = ({ refData, onSelect, onOpen, onClose }) => {
    const [local, setLocal] = useState(refData);
    const { kind, id, draft } = onSelect ? refData : local;
    const Editor = editors[kind] || Missing;
    const box = useRef(null);
    useLayoutEffect(() => { if (box.current) box.current.scrollTop = 0; }, [kind, id]);
    return html`<div ref=${box} class="work-editor" data-kind=${kind} data-id=${id || ''}>
      <${Editor} key=${kind + ':' + id} id=${id} draft=${draft} onSelect=${onSelect || setLocal}
        onOpen=${onOpen || JP.go} onClose=${onClose} />
    </div>`;
  };
  UI.WorkEditor = props => {
    const ref = props.refData;
    if (!ref) return null;
    const key = ref.kind + ':' + (ref.id || JSON.stringify(ref.draft || {}));
    return html`<${EditorPane} key=${key} ...${props} />`;
  };
})();
