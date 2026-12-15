/* JobPilot 原型 · 求职者端 · 成长、消息、设置。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, UI = JP.UI, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Stamp, Tabs, Empty, Hd, Note, PageHead, Page, Sw, Chk, Input } = UI;
  const RANK = { good: 2, weak: 1, miss: 0 };

  /* icons: file-code git-merge chart-bar briefcase users-three buildings lightbulb caret-right check-circle circle-notch sparkle */
  /* ── 成长 ───────────────────────────────────────────── */
  const gapText = (o, total) => { const last = o.turns.length ? o.turns.slice().sort((a, b) => (a.at < b.at ? 1 : -1))[0] : null;
    return total + ' 个意向职位里有 ' + o.need + ' 个要求它。' + (o.ok ? '你有 ' + o.ok + ' 条相关经历有材料证明' : o.self ? '你有 ' + o.self + ' 条相关经历，' + (o.self > 1 ? '都' : '') + '只有本人描述' : '项目经历里还没有相关内容') + (last ? '；最近一次' + (last.formal ? '企业 AI 面试' : '模拟面试') + '这方面' + JP.GRADE[last.g].t + '。' : '；还没在模拟面试里练过。'); };
  /* ── 专业能力画像：成长模块里的看板 ─────────────────
     四列按证据充分程度排：尚未验证 → 仅本人自述 → 有材料支持 → 经过评价验证。
     点一张卡片打开详情，能看到每条证据的出处和历次评价。 */
  const CapLv = ({ n }) => html`<span class="lv" title=${'掌握程度：' + JP.CAP_LV[n]}>${[1, 2, 3, 4].map(i => html`<i class=${i <= n ? 'f' : ''}></i>`)}</span>`;
  const CapCard = ({ o, on }) => html`<button type="button" class=${cls('capcard', 'st-' + o.state)} onClick=${on}>
    <span class="row"><b class="grow">${o.name}</b><${CapLv} n=${o.level} /></span>
    <span class="capcard-lv">${JP.CAP_LV[o.level]}${o.need ? ' · ' + o.need + ' 个意向职位要求' : ''}</span>
    <span class="capsub">${['知识', '技能', '实践'].map((t, i) => o.sub[i] ? html`<span class="capsub-li"><em>${t}</em><span>${o.sub[i]}</span></span>` : null)}</span>
    <span class="row capfoot"><span class=${cls('tag', o.evidence.length ? '' : 'plain')}>${o.evidence.length} 条证据</span><span class="sp"></span><span class="sm mut">${o.last ? JP.fmt.md(o.last) : '还没有时间'}</span></span>
  </button>`;

  const EvRow = ({ x }) => { const note = [x.sub, x.at ? JP.fmt.md(x.at) : ''].filter(Boolean).join(' · ');
    return html`<a class=${cls('capev', x.go && 'link')} onClick=${x.go ? () => JP.go(x.go) : null}>
      <span class="evkind">${x.kind}</span>
      <span class="grow"><b class="sm">${x.t}</b><small>${note}</small></span>
      ${x.g ? html`<${Tag} c=${JP.GRADE[x.g].c}>${JP.GRADE[x.g].t}<//>` : null}
      ${x.go ? html`<${Ic} n="caret-right" c="s" />` : null}
    </a>`; };

  /* 一项能力的详情：细分能力、证据出处、历次评价、开放范围 */
  const CapDetail = ({ k }) => {
    const o = L.capOf(k); if (!o) return null;
    const s = JP.S, LV = ['', '基本资料和技能标签', '简历摘要和每段经历的一句话', '完整的项目材料和来源'];
    const subOk = i => o.level >= [1, 2, 3][i];
    const pick = o.turns.filter(t => t.g === 'good').slice(-1)[0] || o.evidence[0];
    const FROM = { '项目成果': '项目经历里的材料', '本人描述': '项目经历里你自己写的描述，还没有材料', '模拟面试': '模拟面试的评价', '企业 AI 面试': '企业 AI 面试的评价', '企业笔试': '企业笔试的记录' };
    return html`<${UI.Drawer} title=${o.name} sub=${o.dim.t + ' · ' + JP.CAP_LV[o.level] + ' · ' + JP.CAP_ST[o.state].t}>
      <div class="row wrap g6"><${Tag} c=${JP.CAP_ST[o.state].c}>${JP.CAP_ST[o.state].t}<//><${Tag} c="plain">${o.evidence.length} 条证据<//>${o.need ? html`<${Tag} c="plain">${o.need} 个意向职位要求<//>` : null}</div>
      <div class="card pad-s mt16"><div class="row"><b class="grow">掌握程度</b><${CapLv} n=${o.level} /><span class="sm mut" style="margin-left:6px">${JP.CAP_LV[o.level]}</span></div>
        <p class="sm mut mt4">${JP.CAP_ST[o.state].d}。${o.level >= 3 ? '面试里讲得清，可以直接拿去应对追问。' : o.level === 2 ? '有材料能支撑，还缺一次被评价的经历。' : o.level === 1 ? '目前只有你自己的描述，补一份材料就能升级。' : '还没有相关经历，可以先从项目或课程作业开始。'}</p>
        <p class="mt8"><button type="button" class="srcl" onClick=${() => { JP.close(); JP.go('/s/grow?tab=trend&dim=' + o.dim.k + '&cap=' + o.key); }}>查看成长趋势 →</button></p></div>
      <div class="card pad-s mt16"><h4 class="cap-h">细分能力</h4>
        ${['知识', '技能', '实践'].map((t, i) => html`<div class="caprow"><em>${t}</em><span class="grow">${o.sub[i]}</span><span class=${subOk(i) ? 'capok' : 'capno'}><${Ic} n=${subOk(i) ? 'check-circle' : 'circle-notch'} /></span></div>`)}</div>
      <div class="mt20"><div class="row"><b>能力证据</b><span class="sm mut">${o.evidence.length} 条，都能点回去看原文</span></div>
        ${o.evidence.length ? html`<div class="capevs mt8">${o.evidence.map(x => html`<${EvRow} x=${x} />`)}</div>` : html`<p class="sm mut mt8">还没有证据。补一段经历，或者在模拟面试里练一次，这里就会自己长出来。</p>`}</div>
      <div class="mt20"><div class="row"><b>历史评价</b><span class="sm mut">${o.turns.length} 次</span></div>
        ${o.turns.length ? html`<ul class="tl mt8">${o.turns.map(t => html`<li class="d"><time>${JP.fmt.md(t.at)}</time>${t.formal ? '企业 AI 面试' : '模拟面试'}　<${Tag} c=${JP.GRADE[t.g].c}>${JP.GRADE[t.g].t}<//>　<a class="srcl" onClick=${() => JP.go('/s/iv/report/' + t.mid)}>查看报告</a></li>`)}</ul>` : html`<p class="sm mut mt8">还没被评价过。模拟面试里的回答会给这项能力打等级，评完自动记在这里。</p>`}</div>
      <div class="note plain mt20"><b>这条评价怎么来的</b><p class="sm ink2 mt4">${pick ? '来自：' + (FROM[pick.kind] || '上述证据') + '。' : '还没有可以追溯的来源。'}你在简历里改一句、补一份材料，或者再练一次，这里的等级和证据都会跟着变；每次变化都留一条记录，供成长趋势使用。</p></div>
      <div class="card pad-s mt16"><div class="row"><div class="grow"><b>对企业的开放范围</b><p class="sm mut mt4">和「我的 · 对外展示」是同一个开关。你主动投递的职位不受影响。</p></div><${Sw} on=${s.vis.on} set=${v => A.visSet({ on: v })} label="让企业看到能力画像" /></div>
        <p class="sm mt8">现在：${s.vis.on ? 'L' + s.vis.level + ' · ' + LV[s.vis.level] : '不对企业开放，企业搜不到你'}</p>
        <p class="mt8"><${Btn} s="s" on=${() => { JP.close(); JP.go('/s/resume?tab=open'); }}>修改开放范围<//></p></div>
    <//>`;
  };

  /* 设置岗位：换一个岗位类型，市场模型就按这一类 JD 重算 */
  const CapRoleModal = () => {
    const list = L.capRoles(), cur = L.catOfDir(JP.S.profile.want.dir) || JP.S.capRole || 'be';
    const pick = k => { JP.set(st => { st.capRole = k; st.profile.want.dir = JP.CATS[k].dir; }); JP.close(); JP.toast('已按新的岗位类型重算，求职意向同步'); };
    return html`<${UI.Modal} title="设置岗位" w="w" foot=${html`<${Btn} on=${JP.close}>取消<//>`}>
      <p class="sm mut">选一个岗位类型，市场模型只统计这一类在招校招 JD：要求等级和权重都按这批 JD 重新算，下面也会列出参与统计的公司。</p>
      <div class="cap-targets mt12">${list.map(x => { const on = x.k === cur;
        return html`<button type="button" class=${cls('cap-target', on && 'on')} onClick=${() => pick(x.k)}>
          <span class="ct-logo">${x.t.slice(0, 1)}</span>
          <span class="grow"><b>${x.t}</b><small>${x.n} 个在招校招 JD · ${x.cos} 家公司</small></span>
          ${on ? html`<${Tag} c="mint">当前<//>` : html`<${Ic} n="caret-right" c="s" />`}
        </button>`; })}</div>
    <//>`;
  };

  /* 设置目标企业：换一家，企业模型就按这家的 JD 重算 */
  const CapTargetModal = () => {
    const list = L.capTargets(), cur = JP.S.capTarget || 'j1';
    const pick = id => { JP.set(st => { st.capTarget = id; }); JP.close(); JP.toast('企业模型已按新的目标重算'); };
    return html`<${UI.Modal} title="设置目标企业" w="w" foot=${html`<${Btn} on=${JP.close}>取消<//>`}>
      <p class="sm mut">选一家，企业模型就按这家职位的 JD 重新算要求等级和权重。企业自己发布的职位有结构化要求，官网收录的按 JD 里的技能要求整理。</p>
      <div class="cap-targets mt12">${list.map(x => { const j = x.job, on = j.id === cur, n = (j.reqs && j.reqs.length) || (j.keys || []).length;
        return html`<button type="button" class=${cls('cap-target', on && 'on')} onClick=${() => pick(j.id)}>
          <span class="ct-logo">${L.co(j.co).ch}</span>
          <span class="grow"><b>${L.co(j.co).name} · ${j.short || j.title}</b><small>${[j.type, j.city, n + ' 条要求', x.why].filter(Boolean).join(' · ')}</small></span>
          ${on ? html`<${Tag} c="mint">当前<//>` : html`<${Ic} n="caret-right" c="s" />`}
        </button>`; })}</div>
    <//>`;
  };

  /* 两套模型对照：同一套维度，要求等级、权重、评价标准分开算 */
  const CapModels = () => {
    const M = L.capModels(), P = JP.MODEL, pm = v => Math.round(v * 100) + '%';
    const rows = M.market.rows.map((x, i) => Object.assign({}, x, { ent: M.ent.rows[i], mine: M.mine[x.k] }));
    const gapOf = x => { const a = Math.max(0, x.need - x.mine), b = Math.max(0, x.ent.need - x.mine);
      return a || b ? [a ? '市场差 ' + a + ' 级' : '', b ? '企业差 ' + b + ' 级' : ''].filter(Boolean).join('　') : '都达到'; };
    const rows2 = rows.slice().sort((a, b) => (b.ent.need - b.mine) - (a.ent.need - a.mine) || (b.need - b.mine) - (a.need - a.mine));
    const worst = rows2.find(x => x.ent.need > x.mine || x.need > x.mine);
    const job = M.ent.job || {};
    const topReqs = (job.reqs && job.reqs.length ? job.reqs.slice().sort((a, b) => b.w - a.w).map(r => r.text) : M.ent.rows.reduce((a, r) => a.concat(r.texts || []), [])).slice(0, 2);
    return html`
      <${Hd} t="能力对标：市场模型与企业模型" sub="同一套五个维度，要求、权重和评价标准各不相同" />
      <div class="cols even models">
        <div class="card pad model">
          <div class="row"><b style="font-size:15.5px">${P.market.t}</b><${Tag} c="plain">${M.market.role.t}<//><span class="sp"></span><span class="model-num"><b class="dsp model-score">${pm(M.market.score)}</b><small>加权达成</small></span></div>
          <div class="row mt8"><span class="grow"><b>${M.market.role.t} · 校招</b><br /><span class="sm mut">${M.market.total} 个在招 JD · ${M.market.cos.length} 家公司</span></span><${Btn} s="xs" ic="briefcase" on=${() => JP.modal(CapRoleModal)}>设置岗位<//></div>
          <div class="cap-cos mt8">${M.market.cos.slice(0, 6).map(c => html`<button type="button" class="cap-co" title=${'看 ' + c.name + ' 的 JD'} onClick=${() => JP.go('/s/jobs/' + c.jobId)}>
            <span class="ct-logo sm">${c.ch}</span><span class="grow"><b>${c.name}</b><small>${c.n} 个职位</small></span><${Ic} n="caret-right" c="s" />
          </button>`)}</div>
          <div class="model-std"><span>评价标准</span>${P.market.std}</div>
        </div>
        <div class="card pad model">
          <div class="row"><b style="font-size:15.5px">${P.ent.t}</b><${Tag} c="plain">目标企业<//><span class="sp"></span><span class="model-num"><b class="dsp model-score">${pm(M.ent.score)}</b><small>加权达成</small></span></div>
          <div class="row mt8"><span class="grow"><b>${job.title ? L.co(job.co).name + ' · ' + (job.short || job.title) : '还没有目标企业'}</b><br /><span class="sm mut">${job.title ? (M.ent.structured ? '企业发布 · ' + M.ent.total + ' 条任职要求' : '官网收录 · 按 JD 的 ' + M.ent.total + ' 项技能要求整理') + (job.city ? ' · ' + job.city : '') : ''}</span></span><${Btn} s="xs" ic="buildings" on=${() => JP.modal(CapTargetModal)}>设置目标企业<//></div>
          <div class="model-req mt8"><span>这份 JD 最看重</span>${topReqs.map(t => html`<p>· ${t}</p>`)}</div>
          <div class="model-std"><span>评价标准</span>${P.ent.std}</div>
        </div>
      </div>
      <div class="card tblw mt16">
        <table class="tbl"><thead><tr><th>维度</th><th>市场模型：要求 / 权重</th><th>企业模型：要求 / 权重</th><th>我现在（画像）</th><th>缺口</th></tr></thead>
          <tbody>${rows2.map(x => html`<tr>
            <td class="b">${x.t}</td>
            <td>${x.need ? html`<span class="row g6"><${CapLv} n=${x.need} /><span class="sm mut">权重 ${pm(x.weight)}<br />${pm(x.cover)} 的 JD 提到</span></span>` : html`<span class="mut sm">不作为要求</span>`}</td>
            <td>${x.ent.need ? html`<span class="row g6"><${CapLv} n=${x.ent.need} /><span class="sm mut">权重 ${pm(x.ent.weight)}<br />${x.ent.reqs.length} 条任职要求</span></span>` : html`<span class="mut sm">没有要求</span>`}</td>
            <td><span class="row g6"><${CapLv} n=${x.mine} /><span class="sm mut">${JP.CAP_LV[x.mine]}</span></span></td>
            <td class=${x.need <= x.mine && x.ent.need <= x.mine ? 'mut' : ''}>${gapOf(x)}</td>
          </tr>`)}</tbody></table>
      </div>
      <p class="sm mut mt12">${worst ? '两个模型里都还不够的是「' + worst.t + '」。' : ''}「我现在」来自上面的画像；两列要求分别来自市场 JD 和这家企业的 JD。</p>`;
  };

  const CapBoard = () => {
    const p = L.capProfile(), s = JP.S, [dim, setDim] = useState('all'), [more, setMore] = useState({});
    const list = dim === 'all' ? p.items : p.items.filter(o => o.dim.k === dim);
    const worst = p.dims.slice().sort((a, b) => a.level - b.level)[0];
    const K = [['覆盖能力', p.items.length, '项，' + p.dims.length + ' 个维度'], ['能力证据', p.stats.evidence, '条，来自项目、笔试、面试'],
      ['经过评价', p.stats.verified, '项，另 ' + p.stats.ev + ' 项有材料'], ['最近更新', p.stats.last ? JP.fmt.md(p.stats.last) : '暂无', '有新证据就自动更新']];
    return html`
      <div class="cap-sum mt16">${K.map(x => html`<div class="card cap-k"><small>${x[0]}</small><b class=${cls('dsp', typeof x[1] === 'string' && 'cap-k-date')}>${x[1]}</b><span>${x[2]}</span></div>`)}</div>
      <div class="card pad mt16">
        <div class="row"><h3 class="b" style="font-size:15.5px">能力分布</h3><span class="sp"></span>
          <span class="sm mut nw">${dim === 'all' ? '全部 ' + p.items.length + ' 项' : '只看 ' + p.dims.find(d => d.k === dim).t + ' · ' + list.length + ' 项'}</span></div>
        ${p.dims.map(d => html`<button type="button" class=${cls('dimrow', dim === d.k && 'on')} onClick=${() => setDim(dim === d.k ? 'all' : d.k)}>
          <span class="dimic"><${Ic} n=${d.ic} /></span>
          <span class="grow"><b>${d.t}</b><small>${d.covered}/${d.items.length} 项有证据 · ${d.evidence} 条证据</small></span>
          <span class="dimbars">${[1, 2, 3, 4].map(i => html`<i class=${i <= d.level ? 'f' : ''}></i>`)}</span>
          <span class="mono sm nw">L${d.level}</span>
        </button>`)}</div>
      <div class="capboard mt16">
        ${JP.CAP_ST_ORDER.map(st => { const col = list.filter(o => o.state === st), shown = more[st] ? col : col.slice(0, 3);
          return html`<section class=${cls('capcol', 'st-' + st)}>
            <header class="capcol-h"><b>${JP.CAP_ST[st].t}</b><em>${col.length}</em></header>
            <div class="capcol-b">${col.length ? shown.map(o => html`<${CapCard} key=${o.key} o=${o} on=${() => JP.drawer(CapDetail, { k: o.key })} />`) : html`<p class="capempty">这一列是空的</p>`}
              ${col.length > 3 ? html`<button type="button" class="capmore" onClick=${() => setMore(Object.assign({}, more, { [st]: !more[st] }))}>${more[st] ? '收起' : '展开全部'}</button>` : null}</div>
          </section>`; })}</div>
      <${CapModels} />
      <div class="card pad mt24"><h3 class="b" style="font-size:15.5px">这份画像还会用在哪</h3>
        <div class="g2 mt12">
          ${[['岗位差距分析', '对照意向职位的要求算短板，都在「发展规划」这一页。', '/s/grow?tab=dev'],
            ['提升计划', '缺口会自动变成计划里的一件事，补完证据后自动打勾。', '/s/grow?tab=dev'],
            ['企业人才库', '企业按能力和证据状态筛人，受下面这个开关控制。', '/s/resume?tab=open'],
            ['企业培养', '入职后沿用同一套维度看成长，不用重新填一遍。', null]].map(x => html`<a class="capuse" onClick=${x[2] ? () => JP.go(x[2]) : null}><span class="grow"><b>${x[0]}</b><small>${x[1]}</small></span>${x[2] ? html`<${Ic} n="caret-right" c="s" />` : html`<${Tag} c="plain">规划中<//>`}</a>`)}
        </div>
        <div class="row capauth"><div class="grow"><p class="sm b">企业对这份画像的可见范围</p><p class="sm mut">${s.vis.on ? 'L' + s.vis.level + ' · 企业能看到' + ['', '基本资料和技能标签', '简历摘要和能力证据状态', '完整材料'][s.vis.level] : '现在不对企业开放'}</p></div><${Sw} on=${s.vis.on} set=${v => A.visSet({ on: v })} label="让企业看到能力画像" /></div>
      </div>`;
  };

  const Grow = ({ q }) => {
    const tab = (q.tab === 'dev' || q.tab === 'plan') ? 'dev' : q.tab === 'trend' ? 'trend' : 'cap';
    const SUB = {
      cap: '一份基于真实证据、持续更新的专业能力档案：你会什么、到哪一步、凭什么这么说。',
      trend: '同一套标准下的历次评价。',
      dev: '选目标岗位，看能力差距，按阶段补足并跟进度。'
    };
    return html`<${Page}>
      <${PageHead} title="成长" sub=${SUB[tab]} />
      <${Tabs} v=${tab} on=${k => JP.go('/s/grow' + (k === 'cap' ? '' : '?tab=' + k), true)} items=${[{ k: 'cap', t: '专业能力画像' }, { k: 'dev', t: '发展规划' }, { k: 'trend', t: '成长趋势' }]} />
      ${tab === 'cap' ? html`<${CapBoard} />` : tab === 'trend' ? html`<${Trend} key=${(q.dim || '') + '|' + (q.cap || '')} q=${q} />` : html`<${Dev} />`}
    <//>`;
  };

  /* ── 成长趋势：折线 + 对比 + 事件 + 阶段报告 ─────────────── */
  const TrendChart = ({ T, list, single }) => {
    const W = 1000, H = 250, P = { l: 40, r: 14, t: 16, b: 26 };
    const x = i => P.l + i * (W - P.l - P.r) / Math.max(1, T.months.length - 1);
    const y = v => P.t + (4 - v) * (H - P.t - P.b) / 4;
    const pts = s => s.levels.map((v, i) => x(i) + ',' + y(v)).join(' ');
    return html`<svg class="trend" viewBox=${'0 0 ' + W + ' ' + H} role="img" aria-label="能力成长折线图">
      ${[0, 1, 2, 3, 4].map(v => html`<g><line class="trend-grid" x1=${P.l} x2=${W - P.r} y1=${y(v)} y2=${y(v)} /><text class="trend-axis" x=${P.l - 8} y=${y(v) + 4} text-anchor="end">L${v}</text></g>`)}
      ${T.months.map((m, i) => html`<text class="trend-axis" x=${x(i)} y=${H - 6} text-anchor="middle">${m.label}</text>`)}
      ${list.map(s => html`<polyline class="trend-line" points=${pts(s)} stroke=${s.col} style=${'stroke-width:' + (single ? 3 : 2)} />`)}
      ${list.map(s => s.levels.map((v, i) => html`<circle cx=${x(i)} cy=${y(v)} r=${single ? 4.4 : 3.2} fill=${s.col}><title>${s.t + ' · ' + T.months[i].label + '：L' + v.toFixed(1)}</title></circle>`))}
    </svg>`;
  };

  const ST = { up: ['提升明显', 'mint'], flat: ['进步有限', 'lemon'], quiet: ['暂无新证据', 'plain'] };
  const clip = (t, n) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > (n || 44) ? x.slice(0, n || 44) + '…' : x; };

  const Trend = ({ q }) => {
    const [range, setRange] = useState(6), [dim, setDim] = useState(q.dim || 'all'), [cap, setCap] = useState(q.cap || ''), [showEv, setShowEv] = useState(false);
    const T = L.capTrend(range), M = L.capModels(), s = JP.S;
    const dimRows = T.series.map(sr => {
      const its = T.items.filter(x => x.dimK === sr.k);
      const first = sr.levels[0], last = sr.levels[sr.levels.length - 1];
      const hasNew = its.some(x => x.evals || x.materials);
      const state = last - first >= 0.5 ? 'up' : last - first > 0.01 ? 'flat' : hasNew ? 'flat' : 'quiet';
      return Object.assign({}, sr, { first, last, delta: +(last - first).toFixed(2), state, n: its.length });
    });
    const up = T.items.filter(x => x.state === 'up'), flat = T.items.filter(x => x.state === 'flat'), quiet = T.items.filter(x => x.state === 'quiet');
    const fastest = T.items.slice().sort((a, b) => b.delta - a.delta)[0];
    const gap = M.ent.rows.slice().sort((a, b) => (b.need - M.mine[b.k]) - (a.need - M.mine[a.k]))[0];
    const thin = T.items.filter(x => x.state !== 'quiet').sort((a, b) => a.end - b.end)[0];
    const activeApp = (s.apps.find(a => a.ev && JP.D(a.ev.at) > JP.now()) || s.apps.find(a => a.st !== 'end') || {}).id;
    const fmtDelta = d => d > 0 ? '+' + d : String(d);
    const lastLabel = T.months.length ? T.months[T.months.length - 1].label : '';
    const capItem = cap ? T.items.find(x => x.key === cap) : null;
    const capDim = capItem ? T.series.find(sr => sr.k === capItem.dimK) : null;
    const chartList = capItem ? [{ k: capItem.key, t: capItem.t, col: capDim ? capDim.col : '#16201B', levels: capItem.levels }] : dim === 'all' ? T.series : T.series.filter(sr => sr.k === dim);
    const single = dim !== 'all';
    return html`
      <div class="card pad mt16">
        <div class="row top wrap"><div class="grow"><h3 class="b" style="font-size:15.5px">成长曲线</h3>
          </div>
          <div class="row g6">${[3, 6, 12].map(n => html`<button type="button" class=${cls('fchip', range === n && 'on')} onClick=${() => setRange(n)}>近 ${n} 个月</button>`)}</div></div>
        <div class="row wrap g6 mt12"><button type="button" class=${cls('fchip', dim === 'all' && 'on')} onClick=${() => { setDim('all'); setCap(''); }}>全部维度</button>
          ${T.series.map(sr => html`<button type="button" class=${cls('fchip', dim === sr.k && 'on')} onClick=${() => { setDim(sr.k); setCap(''); }}><i class="cdot" style=${'background:' + sr.col}></i>${sr.t}</button>`)}</div>
        ${dim === 'all' ? null : html`<div class="row wrap g6 mt8"><span class="sm mut">能力</span><button type="button" class=${cls('fchip', !cap && 'on')} onClick=${() => setCap('')}>维度平均</button>
          ${T.items.filter(x => x.dimK === dim).map(x => html`<button type="button" class=${cls('fchip', cap === x.key && 'on')} onClick=${() => setCap(x.key)}>${x.t}</button>`)}</div>`}
        <${TrendChart} T=${T} list=${chartList} single=${single} />
        <div class="row wrap g16 trend-legend">${chartList.map(sr => html`<span class="row g6"><i class="cdot" style=${'background:' + sr.col}></i><span class="sm">${sr.t}</span><b class="mono sm">L${sr.levels[sr.levels.length - 1].toFixed(1)}</b></span>`)}</div>
      </div>

      <div class="cols mt16">
        <div class="card tblw"><div class="card-h"><h3>各项能力变化</h3><span>${T.months[0].label} → ${lastLabel}</span></div>
          <table class="tbl"><thead><tr><th>维度</th><th>期初</th><th>现在</th><th>提升</th><th>速度</th><th>状态</th></tr></thead>
            <tbody>${dimRows.map(r => html`<tr class="click" onClick=${() => { setDim(r.k); setCap(''); }}>
              <td class="b nw"><i class="cdot" style=${'background:' + r.col}></i>${r.t}</td>
              <td class="mono nw">L${r.first.toFixed(1)}</td>
              <td class="mono nw">L${r.last.toFixed(1)}</td>
              <td class=${cls('nw', r.delta > 0 ? 'b' : 'mut')}>${r.delta > 0 ? '+' : ''}${r.delta.toFixed(1)} 级</td>
              <td class="mono sm nw">${(r.delta / T.N).toFixed(2)} 级/月</td>
              <td><${Tag} c=${ST[r.state][1]}>${ST[r.state][0]}<//></td></tr>`)}</tbody></table>
          </div>
        <div class="card pad"><div class="card-h"><h3>成长分析</h3><span>${T.items.length} 项能力</span></div>
          <div class="trend-an">
            ${[['up', up], ['flat', flat], ['quiet', quiet]].map(x => html`<div class="ta-group">
              <div class="row"><${Tag} c=${ST[x[0]][1]}>${ST[x[0]][0]}<//><b class="sm">${x[1].length} 项</b><span class="sp"></span></div>
              <div class="chips mt8">${x[1].slice(0, 6).map(o => html`<span class="tag plain">${o.t}</span>`)}${x[1].length > 6 ? html`<span class="tag plain">等 ${x[1].length} 项</span>` : null}${x[1].length ? null : html`<span class="sm mut">没有</span>`}</div>
            </div>`)}
          </div></div>
      </div>

      <div class="cols mt16">
        <div class="card"><button type="button" class="card-h acc-h" aria-expanded=${showEv} onClick=${() => setShowEv(!showEv)}>
            <h3>成长事件</h3><span>${T.events.length} 条，按时间倒序</span><span class="sp"></span><span class="sm mut">${showEv ? '收起' : '展开'}</span><${Ic} n=${showEv ? 'caret-down' : 'caret-right'} c="s" /></button>
          ${showEv ? html`<div class="card-b trend-evwrap scroll">${T.events.length ? T.events.map(e => html`<div class="trend-ev">
            <time class="mono sm">${JP.fmt.md(e.at)}</time>
            <i class="cdot" style=${'background:' + e.col}></i>
            <div class="grow"><div class="row wrap g6"><b class="sm">${e.t}</b><span class="sm mut">${e.kind}</span>${e.g ? html`<${Tag} c=${JP.GRADE[e.g].c}>${JP.GRADE[e.g].t}<//>` : null}</div>
              <p class="sm ink2">${clip(e.text)}</p>
              ${e.go ? html`<a class="srcl" onClick=${() => JP.go(e.go)}>查看原文<//>` : null}</div></div>`) : html`<p class="sm mut">这段时间还没有事件。</p>`}</div>` : null}</div>
        <div class="col">
          <div class="card pad"><div class="row"><b style="font-size:15.5px">AI 阶段性成长报告</b><${Tag} c="plain">近 ${range} 个月<//><span class="sp"></span></div>
            <p class="mt8 ink2" style="font-size:13.5px">${T.events.length} 条新证据：${up.length} 项上升，${flat.length} 项持平，${quiet.length} 项无新证据。${fastest && fastest.delta > 0 ? '进步最快「' + fastest.t + '」L' + fastest.start + '→L' + fastest.end + '。' : ''}</p>
            <p class="sm mut mt8">目标岗位缺口：「${gap.t}」要求 L${gap.need}，现在 L${M.mine[gap.k]}。</p>
            <p class="b sm mt12">下一阶段建议</p>
            <div class="col g8 mt8">
              <div class="row top g6" style="font-size:13px"><${Ic} n="lightbulb" c="m" /><span class="grow ink2"><b>学习</b>：围绕「${gap.t}」梳理做法、代价和一次真实结果。</span></div>
              <div class="row top g6" style="font-size:13px"><${Ic} n="file-code" c="m" /><span class="grow ink2"><b>项目</b>：${thin ? '给「' + thin.t + '」补一份材料，L' + thin.end + ' → L' + Math.min(4, thin.end + 1) + '。' : '补一段有产出的项目。'}</span></div>
              <div class="row top g6" style="font-size:13px"><${Ic} n="chats-circle" c="m" /><span class="grow ink2"><b>面试</b>：练一次「${gap.t}」，评完直接进曲线。</span></div>
            </div>
            <div class="row g6 mt12"><${Btn} s="s" on=${() => JP.go('/s/grow?tab=dev', true)}>查看发展规划<//><${Btn} s="s" on=${() => activeApp && JP.RUN.mockStart(activeApp)}>模拟面试<//></div>
          </div>
          <div class="card pad mt16"><div class="row"><div class="grow"><b>企业能看到什么</b><p class="sm mut mt4">和「我的 · 对外展示」同一个开关。</p></div><${Sw} on=${s.vis.on} set=${v => A.visSet({ on: v })} label="允许企业看到成长趋势" /></div>
            <p class="sm mt8">现在：${s.vis.on ? '企业端目前只显示简历摘要和能力证据状态，看不到这条曲线' : '不对企业开放，企业搜不到你'}</p></div>
        </div>
      </div>`;
  };

  /* ── 发展规划：目标 → 能力评估 → 短板 → 行动计划 / 记录 ── */
  const Dev = () => {
    const s = JP.S, M = L.capModels(), plan = L.capDevPlan(), recs = L.capDirections();
    const p = L.capProfile(), sk = L.skills();
    const list = p.items.filter(o => o.need || o.ok || o.self);
    const worst = o => (o.turns.length ? o.turns.slice().sort((a, b) => (a.at < b.at ? 1 : -1))[0].g : '');
    const allGaps = list.filter(o => o.need >= 2 && (!o.ok || worst(o) === 'weak' || worst(o) === 'miss')).sort((a, b) => b.need - a.need || a.level - b.level);
    const tasks = s.tasks || [], dev = s.dev || null;
    const [t, setT] = useState(''), [showDone, setShowDone] = useState(false), [showAll, setShowAll] = useState(false), [showRec, setShowRec] = useState(false), [showHist, setShowHist] = useState(false);
    const taskOf = a => tasks.find(k => k.id === a.id);
    const ready = !!dev && dev.sig === plan.sig && plan.actions.every(a => taskOf(a));
    const seen = a => { const tsk = taskOf(a); return !!(tsk && tsk.t === a.t && tsk.done); };
    const oldMine = (dev && dev.snapshot && dev.snapshot.mine) || {};
    const rose = plan.gaps.filter(g => M.mine[g.k] > (oldMine[g.k] || 0));
    const reasons = [];
    if (dev && dev.snapshot) {
      if (dev.snapshot.jobId !== plan.jobId) reasons.push('目标岗位换了');
      const ev = L.capProfile().stats.evidence;
      if (dev.snapshot.ev && ev > dev.snapshot.ev) reasons.push('新增 ' + (ev - dev.snapshot.ev) + ' 条证据');
      rose.forEach(g => reasons.push('「' + g.t + '」升到 L' + M.mine[g.k]));
    }
    const activeApp = (s.apps.find(a => a.ev && JP.D(a.ev.at) > JP.now()) || s.apps.find(a => a.st !== 'end') || {}).id;
    const total = plan.actions.length, nDone = plan.actions.filter(seen).length;
    const others = tasks.filter(k => !/^dev\d+$/.test(k.id));
    const openOthers = others.filter(k => !k.done), doneOthers = others.filter(k => k.done);
    const mocks = s.mocks.filter(m => m.done && m.kind === 'mock');
    const practice = k => {
      const m = JP.by(mocks, k.from);
      const tip = m?.tips?.find(t => t.task === k.id);
      const q = tip && m.qs.find(x => x.key === tip.key && x.claim === tip.claim);
      if (q) JP.RUN.mockStart(m.appId, { retry: q });
      else {
        const appId = L.app(k.from)?.id || activeApp;
        if (appId) JP.RUN.mockStart(appId);
        else JP.toast('请先选择面试岗位');
      }
    };
    const fromT = k => { const m = JP.by(s.mocks, k.from); return k.from === 'dev' ? '发展规划' : m ? JP.fmt.md(m.at) + '的模拟面试' : k.from && L.app(k.from) ? L.co(L.app(k.from).co).name + '的复盘' : k.from === 'rv1' ? '远舟科技的复盘' : '自己加的'; };
    const hist = mocks.map(m => ({ at: m.at, t: '模拟面试：' + L.co(L.app(m.appId).co).name + ' ' + m.round + '，' + JP.WS.mockLine(m), go: '/s/iv/report/' + m.id })).concat(tasks.filter(k => k.done && k.doneAt).map(k => ({ at: k.doneAt, t: '做完了：' + k.t }))).sort((a, b) => (a.at < b.at ? 1 : -1));
    /* 生成 / 确认：动作写进 s.tasks（id 固定 dev1..dev6），首页、复盘、工作台共用同一份 */
    const confirm = () => JP.set(st => {
      const old = st.tasks || [];
      const kept = old.filter(k => !/^dev\d+$/.test(k.id));
      const add = plan.actions.map(a => {
        const prev = old.find(k => k.id === a.id), keep = !!(prev && prev.done && prev.t === a.t);
        return { id: a.id, at: JP.stamp(), t: a.t, why: a.kind + '：' + a.verify, kind: 'dev', key: a.key, from: 'dev', done: keep, doneAt: keep ? prev.doneAt : '' };
      });
      st.tasks = add.concat(kept);
      st.dev = { sig: plan.sig, at: JP.stamp(), snapshot: { jobId: plan.jobId, mine: Object.assign({}, M.mine), ev: L.capProfile().stats.evidence } };
    });
    const toggle = a => { if (taskOf(a)) A.taskDone(a.id, !seen(a)); };
    const pick = r => { JP.set(st => { st.capRole = r.k; st.capTarget = r.jobId; st.profile.want.dir = r.t; }); JP.toast('目标已设为 ' + r.t + '，求职意向同步'); };
    const act = a => { if (a.kind === '项目') JP.go('/s/resume?tab=exp'); else if (a.kind === '面试') { if (activeApp) JP.RUN.mockStart(activeApp); } else JP.go('/s/jobs/' + plan.jobId); };
    const actT = a => a.kind === '项目' ? '补充材料' : a.kind === '面试' ? '模拟面试' : '查看职位详情';
    const job = plan.job, co = L.co(job.co);
    const rows = showAll ? list : allGaps;
    const cnt = { ok: list.filter(o => o.ok).length, self: list.filter(o => !o.ok && o.self).length, none: list.filter(o => !o.ok && !o.self).length };
    const otherUI = html`<div class="plan-other">
        <div class="row"><b class="sm">其他任务</b><span class="sm mut">来自复盘或自己加的，${openOthers.length} 件没做</span><span class="sp"></span></div>
        ${openOthers.length ? openOthers.map(k => html`<div class="todo-li"><${Chk} on=${false} set=${() => { A.taskDone(k.id, true); JP.toast('任务已完成'); }} /><div class="grow"><p>${k.t}</p><small>${k.why}</small><small>${'来自' + (/^\d/.test(fromT(k)) ? ' ' : '') + fromT(k)}${k.due ? ' · ' + JP.fmt.day(k.due) + '前' : ''}</small>
          <p class="row g6 mt8">${k.kind === 'evidence' && k.claim && L.claim(k.claim) ? html`<${Btn} s="xs" k="p" on=${() => UI.addEvidence(k.claim)}>补充材料<//>` : k.kind === 'practice' ? html`<${Btn} s="xs" on=${() => practice(k)}>模拟面试<//>` : null}<${Lnk} on=${() => A.taskDel(k.id)}>删除任务<//></p></div></div>`) : html`<p class="sm mut mt8">没有其他任务。</p>`}
        <div class="row mt12"><${Input} v=${t} set=${setT} s=${true} ph="输入任务内容" onEnter=${v => { if (v.trim()) { A.taskAdd({ t: v.trim(), why: '', kind: 'self' }); setT(''); } }} /><${Btn} s="s" dis=${!t.trim()} on=${() => { A.taskAdd({ t: t.trim(), why: '', kind: 'self' }); setT(''); }}>添加<//></div>
        ${doneOthers.length ? html`<p class="mt12"><${Lnk} on=${() => setShowDone(!showDone)}>${showDone ? '收起' : '查看已完成任务'}<//></p>${showDone ? doneOthers.map(k => html`<div class="todo-li done"><${Chk} on=${true} set=${() => A.taskDone(k.id, false)} /><div class="grow"><p>${k.t}</p></div></div>`) : null}` : null}
      </div>`;
    return html`
      <div class="card pad mt16">
        <div class="row top"><div class="grow"><h3 class="b" style="font-size:15.5px">目标岗位</h3>
          <p class="mt4"><b>${co.name} · ${job.short || job.title}</b>${job.city ? html`<span class="sm mut">　${job.city}</span>` : null}</p></div>
          <${Btn} s="xs" ic="buildings" on=${() => JP.modal(CapTargetModal)}>更换目标企业<//></div>
        <div class="row wrap g6 capauth" style="margin-top:12px;padding-top:12px">
          <span class="sm mut">推荐方向</span>
          ${recs.map(r => html`<span class=${cls('tag', r.want ? 'lemon' : 'plain')}>${r.t} ${Math.round(r.match * 100)}%</span>`)}
          <span class="sp"></span><${Lnk} on=${() => setShowRec(!showRec)}>${showRec ? '收起' : '展开推荐方向'}<//>
        </div>
        <div class="row wrap g6 mt12">${ready ? html`<${Tag} c="mint">计划已按当前情况生成<//>` : dev ? html`<${Tag} c="lemon">有变化，待确认<//>` : html`<${Tag} c="plain">还没生成<//>`}
          ${dev ? html`<span class="sm mut">上次生成 ${JP.fmt.ago(dev.at)}</span>` : null}</div>
        ${dev && !ready ? html`<div class="note mt12"><b>建议更新计划</b><p class="sm ink2 mt4">${reasons.length ? reasons.join('；') : '目标或能力有变化'}。</p>
          <p class="mt8"><${Btn} s="s" on=${confirm}>确认更新<//></p></div>` : null}
      </div>

      ${showRec ? html`<div class="g3 mt12">${recs.map(r => html`<div class=${cls('card pad', dev && dev.snapshot && plan.jobId === r.jobId && 'model')}>
        <div class="row"><b style="font-size:15.5px">${r.t}</b>${r.want ? html`<${Tag} c="lemon">与意向一致<//>` : null}<span class="sp"></span><b class="dsp" style="font-size:24px">${Math.round(r.match * 100)}%</b></div>
        <p class="sm mut mt4">${r.n} 个在招校招 JD · 平均 ${r.pay} 万${r.payOk ? '，达到期望' : '，低于期望 ' + (s.profile.want.pay || 0) + ' 万'}</p>
        <div class="row mt8"><span class="sm">主要差距</span>${r.gap ? html`<${Tag} c="coral">${r.gap.t} L${r.gap.mine} / 要求 L${r.gap.need}<//>` : html`<${Tag} c="mint">没有明显差距<//>`}</div>
        <p class="sm mut mt8">代表职位：${r.jobName}</p>
        <div class="row mt12"><${Btn} s="s" on=${() => pick(r)}>设为目标<//><${Btn} s="s" on=${() => JP.go('/s/jobs/' + r.jobId)}>查看职位详情<//></div>
      </div>`)}</div>` : null}

      <${Hd} t="能力评估" sub=${'对照 ' + sk.total + ' 个意向职位的任职要求'} />
      <div class="card tblw">
        <div class="row wrap" style="padding:12px 18px">
          <span class="sm mut">${list.length} 项能力：有材料 ${cnt.ok} · 仅自述 ${cnt.self} · 还没有材料 ${cnt.none}</span>
          <span class="sp"></span>
          <div class="row g6"><button type="button" class=${cls('fchip', !showAll && 'on')} onClick=${() => setShowAll(false)}>只看缺口 ${allGaps.length}</button>
            <button type="button" class=${cls('fchip', showAll && 'on')} onClick=${() => setShowAll(true)}>全部 ${list.length}</button></div>
        </div>
        <table class="tbl"><thead><tr><th>能力</th><th>项目材料</th><th>面试评价</th><th>意向职位里要求它的</th><th>结论</th></tr></thead>
          <tbody>${rows.length ? rows.map(o => { const isG = allGaps.indexOf(o) >= 0; return html`<tr>
            <td class="b nw">${JP.SK[o.key]}</td>
            <td><${Ev} s=${L.skillState(o)} t=${o.ok ? o.ok + ' 条有材料证明' : o.self ? o.self + ' 条仅本人描述' : '暂无相关经历'} />${o.ok && o.self ? html`<small>另有 ${o.self} 条仅本人描述</small>` : null}</td>
            <td>${o.turns.length ? html`<span class="beads">${o.turns.slice().sort((a, b) => (a.at < b.at ? -1 : 1)).slice(-6).map(x => html`<i class="tip" data-tip=${JP.fmt.md(x.at) + ' ' + JP.GRADE[x.g].t} style=${'background:var(--' + (x.g === 'good' ? 'mint' : x.g === 'weak' ? 'lemon' : 'coral') + ')'}></i>`)}</span><small>最近：${JP.GRADE[worst(o)].t}</small>` : html`<span class="mut sm">没练过</span>`}</td>
            <td>${o.need ? html`<div class="row"><div class="track" style="flex:1;height:10px;border-radius:5px;background:var(--panel);overflow:hidden"><div style=${'height:100%;border-radius:5px;background:var(--ink);width:' + Math.round(o.need / sk.total * 100) + '%'}></div></div><span class="mono sm">${o.need} / ${sk.total}</span></div>` : html`<span class="mut sm">没有职位要求</span>`}</td>
            <td>${!o.need ? html`<${Tag} c="plain">未要求<//>` : isG ? html`<${Tag} c="coral">缺口<//>` : html`<${Tag} c="mint">达标<//>`}</td></tr>`; })
            : html`<tr><td colspan="5"><span class="sm mut">没有缺口，当前要求都达标了。</span></td></tr>`}</tbody></table>
      </div>

      <${Hd} t="短板" sub=${allGaps.length ? allGaps.length + ' 项没达到目标要求' + (allGaps.length > 3 ? '，这里是前 3 项' : '') : '对照目标岗位没有明显短板'} />
      <div class="card">
        ${allGaps.length ? allGaps.slice(0, 3).map(o => { const c = L.myClaims().find(x => x.tags.includes(o.key) && x.ev === 'self'); return html`<div class="gap-li">
          <div class="row wrap g6"><b>${JP.SK[o.key]}</b><${Ev} s=${L.skillState(o)} />${worst(o) ? html`<${Tag} c=${JP.GRADE[worst(o)].c}>面试：${JP.GRADE[worst(o)].t}<//>` : null}<span class="sm mut">L${o.level} · ${o.need} 个意向职位要求</span><span class="sp"></span>
            ${c ? html`<${Btn} s="xs" k="p" on=${() => UI.addEvidence(c.id)}>补充经历材料<//>` : null}<${Btn} s="xs" dis=${!activeApp} on=${() => JP.RUN.mockStart(activeApp)}>模拟面试<//>${s.tasks.some(k => k.key === o.key && !k.done) ? html`<${Tag} c="plain">已在计划里<//>` : html`<${Btn} s="xs" on=${() => { A.taskAdd({ t: '把「' + JP.SK[o.key] + '」练到能讲清一件具体的事', why: gapText(o, sk.total), kind: 'practice', key: o.key }); JP.toast('已加入提升计划'); }}>加入计划<//>`}</div>
          <p class="sm ink2 mt4">${gapText(o, sk.total)}</p>
        </div>`; }) : html`<div class="gap-li"><span class="sm mut">这一轮不需要补短板，可以去做面试准备或看新职位。</span></div>`}
        ${allGaps.length > 3 ? html`<p class="sm mut" style="padding:8px 18px 12px">还有 ${allGaps.length - 3} 项，见上面评估表的「只看缺口」。</p>` : null}
      </div>

      <${Hd} t="行动计划" sub=${dev ? (ready ? '按目标岗位的缺口排的优先级' : '确认更新后按新情况重排') : ''} />
      <div class="card pad">
        ${dev ? html`<div class="row"><b class="sm">已完成 ${nDone} / ${total}</b><span class="sp"></span><span class="sm mut">打勾只代表做完，能力变化看画像和成长趋势</span></div>
        <div class="pbar mt8"><i style=${'width:' + Math.round(nDone / total * 100) + '%'}></i></div>
        <div class="plan-phases mt16">${plan.phases.map(ph => html`<div class="plan-phase">
          <div class="row top"><span class="plan-span">${ph.span}</span><div class="grow"><b class="sm">${ph.t}</b><span class="sm mut"> · ${ph.goal}</span></div></div>
          ${ph.acts.map(a => { const tsk = taskOf(a), stale = !tsk || tsk.t !== a.t, dd = seen(a);
            return html`<div class="devact"><${Chk} on=${dd} dis=${stale} set=${() => toggle(a)} /><span class=${cls('grow', dd && 'done')}><b class="sm">${a.kind}</b> ${a.t} <button type="button" class="srcl" onClick=${() => act(a)}>${actT(a)}</button><small class="mut"> · ${a.verify}</small></span></div>`; })}
        </div>`)}</div>` : html`<div class="row"><span class="sm mut grow">按目标岗位的能力缺口排优先级，一次生成三阶段计划。</span><${Btn} k="p" ic="sparkle" on=${confirm}>生成发展规划<//></div>`}
        ${otherUI}
      </div>

      <${Hd} t="成长记录" sub=${mocks.length + ' 次模拟面试 · ' + tasks.filter(k => k.done).length + ' 件做完'}>
        <${Lnk} on=${() => setShowHist(!showHist)}>${showHist ? '收起' : '展开'}<//></${Hd}>
      ${showHist ? html`<div class="card pad-s">${hist.length ? html`<ul class="tl">${hist.slice(0, 8).map(x => html`<li class="d"><time>${JP.fmt.md(x.at)}</time>${x.go ? html`<a class="srcl" onClick=${() => JP.go(x.go)}>${x.t}</a>` : x.t}</li>`)}</ul>` : html`<p class="sm mut">还没有记录。</p>`}</div>` : null}`;
  };

  /* ── 消息 ───────────────────────────────────────────── */
  /* icons: chats-circle flag eye seal-check bell envelope-simple calendar-dots git-branch */
  const KIND = { iv: ['面试', 'chats-circle'], res: ['结果', 'flag'], acc: ['查看申请', 'eye'], offer: ['Offer', 'seal-check'], sys: ['提醒', 'bell'] };
  const Msgs = ({ q }) => { const s = JP.S, k = q.k || '', list = s.msgs.filter(m => !k || m.kind === k), unread = s.msgs.filter(m => !m.read).length;
    const open = m => { A.msgRead(m.id); JP.go(m.go || (m.appId ? '/s/apps/' + m.appId : '/s/home')); };
    return html`<${Page} narrow=${true}>
      <${PageHead} title="消息" sub="企业发来的通知，和从邮箱里识别出的招聘邮件。">${unread ? html`<${Btn} on=${() => A.msgRead()}>全部标为已读<//>` : null}<//>
      <div class="row wrap g6">${[['', '全部']].concat(Object.keys(KIND).filter(x => s.msgs.some(m => m.kind === x)).map(x => [x, KIND[x][0]])).map(x => html`<button type="button" class=${cls('fchip', k === x[0] && 'on')} onClick=${() => JP.go('/s/msg' + (x[0] ? '?k=' + x[0] : ''), true)}>${x[1]}</button>`)}</div>
      <div class="card mt16">${list.length ? list.map((m, i) => html`<a class="msgrow" style=${i ? '' : 'border-top:0'} onClick=${() => open(m)}><span class=${cls('pulse-dot', m.read && 'off')}></span><${Ic} n=${(KIND[m.kind] || KIND.sys)[1]} /><div class="grow"><p><b>${m.from}</b>　${m.t}</p><p class="sm ink2">${m.body}</p></div><div style="text-align:right"><p class="sm mut nw">${JP.fmt.ago(m.at)}</p><span class="seen"><${Ic} n=${m.src === 'mail' ? 'envelope-simple' : m.src === 'hand' ? 'pencil-simple' : 'arrows-clockwise'} c="s" />${JP.SRC[m.src] || '企业同步'}</span></div></a>`) : html`<${Empty} ic="bell" t="没有消息" />`}</div>
    <//>`; };

  /* ── 设置 ───────────────────────────────────────────── */
  const CONN = { mail: ['envelope-simple', '识别面试邀请和结果通知。只读取招聘相关的邮件，识别到的内容会标明来自邮箱。'], cal: ['calendar-dots', '把面试写进日历，并且发现面试和你自己的安排有没有冲突。'], repo: ['git-branch', '读取设计文档、提交记录和测试结果，作为项目经历的材料。'] };
  const AUTO = [['refresh', '刷新投递进度', '定时查看企业同步过来的状态和邮箱里的通知'], ['mail', '识别邮件里的面试邀请和结果', '识别到之后放进待办，由你确认'], ['search', '搜索新职位', '每天按你的求职意向搜一轮，核对硬性条件后排进推荐']];
  const ASK = ['投递和撤回投递', '发邮件、回复企业', '确认面试时间、申请改期', '同意或拒绝企业查看你的项目材料', '接受或放弃 Offer', '把新整理出的内容写进项目经历', '给简历定稿'];
  const Settings = () => { const s = JP.S, p = s.profile;
    return html`<${Page} narrow=${true}>
      <${PageHead} title="设置" />
      <div class="card pad"><h3 class="b" style="font-size:15px">账号</h3><div class="row mt12"><${UI.Ava} ch=${p.name[0]} s="l" /><div class="grow"><b style="font-size:16px">${p.name}</b><p class="sm mut">${p.edu[0].school} · ${p.edu[0].major} · ${p.grad} 届${p.deg}</p><p class="sm mut">${p.mail}　${p.phone}</p></div><${Btn} s="s" on=${() => JP.go('/s/resume?tab=me')}>编辑个人资料<//></div></div>
      <div class="card pad"><h3 class="b" style="font-size:15px">外部连接</h3>${Object.keys(s.conns).map(k => { const c = s.conns[k]; return html`<div class="todo-li"><${Ic} n=${CONN[k][0]} c="l" /><div class="grow"><p class="b">${c.name}<span class="sm mut" style="font-weight:400;margin-left:8px">${c.on ? '已连接 ' + c.acc : '未连接'}</span></p><small>${CONN[k][1]}</small></div><${Sw} on=${c.on} set=${v => JP.set(st => { st.conns[k].on = v; })} label=${c.name} /></div>`; })}</div>
      <div class="card pad"><div class="row"><div class="grow"><h3 class="b" style="font-size:15px">助手可以自己做的事</h3><p class="sm mut">这些事不会对外发出任何东西，做完会记在首页的「助手今天做了什么」里。</p></div><${Btn} s="s" k=${s.auto.paused ? 'p' : ''} ic=${s.auto.paused ? 'play' : 'pause'} on=${() => JP.set(st => { st.auto.paused = !st.auto.paused; })}>${s.auto.paused ? '恢复自动处理' : '全部暂停'}<//></div>
        ${AUTO.map(x => html`<div class="todo-li"><div class="grow"><p class="b">${x[1]}</p><small>${x[2]}</small></div><${Sw} on=${s.auto[x[0]] && !s.auto.paused} set=${v => JP.set(st => { st.auto[x[0]] = v; if (v) st.auto.paused = false; })} label=${x[1]} /></div>`)}
        <hr class="hr" /><p class="b">这些事一定会先问你</p><div class="chips mt8">${ASK.map(x => html`<${Tag} c="plain">${x}<//>`)}</div></div>
      <div class="card pad"><h3 class="b" style="font-size:15px">助手记住的偏好</h3><p class="sm mut mt4">会影响职位怎么排。每条都写了是从哪来的，不对就删掉。</p>${s.prefs.map(x => html`<div class="todo-li"><div class="grow"><p>${x.t}${x.st === 'ask' ? html`<${Tag} c="lemon">等你确认<//>` : null}</p><small>来自：${x.from}</small></div>${x.st === 'ask' ? html`<${Btn} s="xs" k="p" on=${() => A.prefSet(x.id, 'on')}>保存偏好<//>` : null}<${Lnk} on=${() => A.prefSet(x.id, 'del')}>删除<//></div>`)}</div>
    <//>`; };

  UI.GrowBody = Dev;
  JP.page('s/grow', Grow, { ctx: () => ({ key: 'grow', label: '', sug: ['我的短板是什么', '这周有什么安排'] }) });
  JP.page('s/msg', Msgs, { ctx: () => ({ key: 'home', label: '', sug: ['哪些需要我处理'] }) });
  JP.page('s/set', Settings, { ctx: () => ({ key: 'home', label: '', sug: ['暂停自动处理'] }) });
  JP.skill({ id: 'g.gap', side: 's', when: c => c.key === 'grow', m: /短板|弱|提升|补什么/, run: () => ({ steps: ['读取能力画像里的等级和证据', '找还没有材料或被评价为不够具体的项', '按意向职位的要求排优先级'], done: () => {
    const p = L.capProfile(), total = L.skills().total;
    const worst = o => (o.turns.length ? o.turns.slice().sort((a, b) => (a.at < b.at ? 1 : -1))[0].g : '');
    const list = p.items.filter(o => o.need >= 2 && (!o.ok || worst(o) === 'weak' || worst(o) === 'miss')).sort((a, b) => b.need - a.need || a.level - b.level).slice(0, 3);
    return { text: list.length ? '对照 ' + total + ' 个意向职位，最该补的是这几项：' : '意向职位要求得多的几项能力，你都有材料证明。', card: list.length ? { items: list.map(o => ({ k: JP.SK[o.key], t: gapText(o, total) })) } : null }; } }) });
})();
