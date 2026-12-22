/* Hire · 同一会话中的多岗位投递。岗位、简历与申请共用投递工作区的数据。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useEffect, A, L } = JP;
  const { Btn, Ic, Tag, Logo, Drawer, Chk, HardList } = JP.UI;

  // 固定这次委托中的岗位。完成投递后，推荐列表会变，委托里的五家公司保持原样。
  const ids = () => ['j1', 'g81', 'g12', 'g57', 'g67'];
  const sent = id => L.appOfJob(id)?.at >= 0;
  const closed = job => !job || job.st !== 'open' || JP.D(job.dl) < JP.now();
  const status = id => {
    const a = L.appOfJob(id);
    if (sent(id)) return L.appInfo(a).label;
    if (closed(L.job(id))) return '已截止';
    const r = a && L.resume(a.resume);
    return !r ? '待准备' : r.locked ? '待投递' : '待定稿';
  };
  const prepare = (targets = ids()) => {
    if (JP.me.side !== 's') return [];
    const made = [];
    for (const id of new Set(targets)) {
      if (!L.appOfJob(id) && !closed(L.job(id))) made.push(A.startApp(id));
    }
    return made;
  };
  JP.HireJobs = { ids, status, sent, prepare };

  const Editor = ({ appId }) => {
    const a = L.app(appId), [rid, pick] = useState(a?.resume);
    if (!a || !L.resume(rid)) return null;
    return html`<${Drawer} w="hja-editor" title=${L.jobName(L.job(a.jobId))}>
      <${JP.UI.ResumeEditor} key=${rid} rid=${rid} appId=${appId} pick=${pick} onLocked=${JP.close} />
    <//>`;
  };
  const Review = ({ r, job }) => {
    const rows = L.resumeCover(r, job), gaps = rows.filter(x => !x.hit.length);
    return html`<details class="hja-check">
      <summary>岗位要求覆盖 ${rows.length - gaps.length} / ${rows.length}
        ${gaps.length > 0 && html`<span>待补充 · ${gaps.map(x => JP.SK[x.req.key] || x.req.text).join('、')}</span>`}
      </summary>
      ${rows.map(x => html`<div key=${x.req.id}><b>${x.req.text}</b><p>${x.hit[0]?.text || '当前简历里还没有相关描述'}</p></div>`)}
    </details>`;
  };
  const Receipt = ({ a, r }) => {
    const info = L.appInfo(a), full = a.share?.full || [];
    return html`<div class="hja-detail">
      <div class="row wrap"><b>${info.label}</b><span class="mut sm">${info.note}</span><span class="sp"></span>
        ${r && html`<${Btn} s="xs" on=${() => JP.drawer(Editor, { appId: a.id })}>查看已投简历 · 第 ${r.n} 版<//>`}
      </div>
      ${a.share && html`<p class="sm ink2">${full.length ? '随附材料 · ' + full.map(id => L.exp(id)?.name).join('、') : '仅投递简历'}</p>`}
      <ul class="tl">${a.tl.slice().reverse().map(x => html`<li class="d"><time>${JP.fmt.dt(x.at)}</time>${x.t}</li>`)}</ul>
    </div>`;
  };
  const sources = r => r.items.filter(it => it.bullets.some(b => {
    const src = L.bullet(r, b).claim?.src;
    return src && L.file(L.exp(it.exp), src.f);
  })).map(it => it.exp);

  // 确认框打开时固定申请和版本。跨窗口更新后，旧确认不能用来发送新版本。
  const confirmSend = (job, a, r, full) => {
    const internal = job.site === 'in', label = L.jobName(job);
    const attachments = full.length ? '附上' + full.map(id => '「' + L.exp(id).name + '」').join('、') + '的来源材料' : '仅提交简历';
    JP.confirm({ title: internal ? '确认投递' : '确认官网投递记录', out: internal,
      body: label + '\n定制简历第 ' + r.n + ' 版 · ' + (internal ? attachments : '已在公司官网完成提交？'),
      ok: internal ? '确认投递' : '确认已在官网投递',
      on: () => {
        const latest = L.appOfJob(job.id), current = L.job(job.id), version = L.resume(r.id);
        if (JP.me.side !== 's' || latest?.id !== a.id || latest.resume !== r.id || sent(job.id) ||
            closed(current) || current.ver !== job.ver || !version?.locked || version.at !== r.at ||
            !L.hardOf(current, L.mePerson()).every(x => x.pass) || full.some(id => !sources(version).includes(id))) {
          JP.toast('申请信息已更新，请重新核对'); return;
        }
        A.submit(a.id, { full });
        if (sent(job.id)) JP.toast(label + (internal ? '已投递' : '已记入投递记录'));
      }
    });
  };

  const Draft = ({ job, a, r }) => {
    const [selected, setSelected] = useState([]);
    const preview = A.resumePreview(r), pending = r.pending.length;
    const hard = L.hardOf(job, L.mePerson()), pass = hard.every(x => x.pass);
    const internal = job.site === 'in', available = internal && r.locked ? sources(r) : [];
    const full = available.filter(id => selected.includes(id));
    const edit = () => {
      if (r.locked) A.rNew(r.id);
      JP.drawer(Editor, { appId: a.id });
    };
    const lock = () => {
      if (sent(job.id) || a.resume !== r.id || r.locked) return;
      if (pending) A.rAcceptAll(r.id);
      A.rLock(r.id);
      JP.toast(L.co(job.co).name + '的第 ' + r.n + ' 版简历已定稿');
    };
    return html`<div class="hja-detail">
      ${JP.UI.HireVersions && html`<${JP.UI.HireVersions} rid=${r.id} />`}
      ${(!pass || hard.some(x => x.ask)) && html`<${HardList} rows=${hard} you=${true} />`}
      <${Review} r=${preview} job=${job} />
      ${pending > 0 && html`<div class="hja-suggestions">
        <b>建议修改 ${pending} 处</b>
        ${r.pending.map(p => html`<div class="row top" key=${p.id}>
          <span class="grow">${p.kind === 'move' ? '将「' + L.exp(p.exp)?.name + '」移到第 ' + (p.to+1) + ' 段' : p.after || p.why}
            ${p.before && html`<del>${p.before}</del>`}</span>
          <${Btn} s="xs" on=${() => A.rReject(r.id, p.id)}>保留原文<//>
        </div>`)}
      </div>`}
      <details class="hja-preview"><summary>${pending ? '预览建议稿' : '预览简历'} · ${preview.items.length} 段经历</summary>
        <b>${JP.S.profile.name}</b>　${JP.S.profile.phone}　${JP.S.profile.mail}
        ${JP.S.profile.edu.map(e => html`<p>${e.school} · ${e.major} · ${e.deg}</p>`)}
        ${preview.items.map(it => html`<div><b>${L.exp(it.exp)?.name}</b><p>${L.exp(it.exp)?.role} · ${L.exp(it.exp)?.time}</p>
          <ul>${it.bullets.map(b => html`<li>${L.bullet(preview,b).text}</li>`)}</ul></div>`)}
        <div><b>专业技能</b><p>${preview.skills}</p></div>
      </details>
      ${available.length > 0 && html`<details><summary>附上来源材料 · ${full.length ? '已选 ' + full.length + ' 段经历' : '当前仅发简历'}</summary>
        <div class="col g6">${available.map(id => html`<${Chk} key=${id} on=${full.includes(id)}
          set=${on => setSelected(on ? full.concat(id) : full.filter(x => x !== id))}>${L.exp(id).name}<//>`)}</div></details>`}
      <div class="row wrap">
        <${Btn} s="s" on=${edit}>${r.locked ? '另存并编辑' : '编辑简历'}<//>
        ${r.locked && !internal && html`<${Btn} s="s" on=${() => JP.printResume(r.id)}>导出 PDF<//>`}
        <span class="sp"></span>
        ${r.locked ? html`<${Btn} k="p" s="s" dis=${!pass || closed(job)} on=${() => confirmSend(job, a, r, full)}>${internal ? '投递简历' : '标记官网已投'}<//>`
          : html`<${Btn} k="p" s="s" dis=${!L.resumeCount(preview)} on=${lock}>${pending ? '采纳并定稿' : '确认定稿'}<//>`}
      </div>
    </div>`;
  };
  const Item = ({ id, active, toggle }) => {
    const job = L.job(id), a = L.appOfJob(id), r = a && L.resume(a.resume), done = sent(id);
    const blocked = !done && closed(job), company = L.co(job.co).name;
    const action = done ? '查看进度' : blocked ? '已截止' : !r ? '准备简历' : r.locked ? '核对投递' : '检查简历';
    const select = () => { if (!a) prepare([id]); toggle(); };
    return html`<div class=${JP.cls('hja-item', active && 'active')}>
      <button type="button" class="hja-line" aria-expanded=${active} disabled=${blocked && !a} onClick=${select}>
        <${Logo} co=${job.co} s="s" />
        <span class="grow"><b>${company}</b>${id === 'j1' && html`<em>主投</em>`}
          <small>${job.short || job.title} · ${job.city}</small></span>
        <${Tag} c=${done ? 'mint' : blocked ? 'coral' : !r ? 'plain' : r.locked ? 'lemon' : 'sky'}>${status(id)}<//>
        <span class="hja-toggle">${active ? '收起' : action}<${Ic} n="caret-down" c="s" /></span>
      </button>
      ${active && a && (done ? html`<${Receipt} a=${a} r=${r} />` : r && html`<${Draft} key=${r.id} job=${job} a=${a} r=${r} />`)}
    </div>`;
  };
  JP.UI.HireApplications = ({ ids: targets, jobId }) => {
    const jobs = [...new Set(targets?.length ? targets : jobId ? [jobId] : ids())].filter(L.job);
    const [focus, setFocus] = useState(jobId);
    useEffect(() => setFocus(jobId), [jobId]);
    if (!jobs.length) return null;
    const todo = jobs.filter(id => !L.appOfJob(id) && !closed(L.job(id)));
    return html`<section class="hja" aria-label="岗位投递">
      <div class="hja-summary row wrap">
        <b>投递进度</b><span class="sm mut" aria-live="polite">已投 ${jobs.filter(sent).length} / ${jobs.length}</span>
        <span class="sp"></span>
        ${todo.length > 0 && html`<${Btn} s="s" on=${() => { prepare(todo); setFocus(jobs.find(id => !sent(id))); }}>准备 ${todo.length} 份简历<//>`}
      </div>
      ${jobs.map(id => html`<${Item} key=${id} id=${id} active=${focus === id && !!L.appOfJob(id)}
          toggle=${() => setFocus(focus === id && !todo.includes(id) ? '' : id)} />`)}
    </section>`;
  };
})();
