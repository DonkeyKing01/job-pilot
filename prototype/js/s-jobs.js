/* JobPilot 原型 · 求职者端 · 职位：按意向筛选、推荐、职位详情和匹配分析。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Logo, Tabs, Empty, Hd, Note, PageHead, Page, Kv, Sel, Input, Drawer } = JP.UI;

  const Tri = ({ sum }) => html`<div class="tri"><div class="ok"><b>${sum.ok}</b><small>有材料证明</small></div><div><b>${sum.self}</b><small>仅本人描述</small></div><div class="check"><b>${sum.check}</b><small>待面试核实</small></div>${sum.none ? html`<div><b>${sum.none}</b><small>暂无相关经历</small></div>` : null}</div>`;
  JP.UI.Tri = Tri;
  const FitLine = ({ v }) => html`<div class="fit">${v.sum.ok ? html`<${Ev} s="ok" t=${v.sum.ok + ' 条有材料证明'} />` : null}${v.sum.self ? html`<${Ev} s="self" t=${v.sum.self + ' 条仅本人描述'} />` : null}${v.sum.check ? html`<${Ev} s="check" t=${v.sum.check + ' 条待面试核实'} />` : null}${v.sum.none ? html`<${Ev} s="none" t=${v.sum.none + ' 条暂无相关经历'} />` : null}</div>`;
  const stateOf = v => (v.app ? (v.app.st === 'prep' ? '准备中' : v.app.st === 'end' ? '已结束' : '已投递') : v.closed ? '已截止' : '');
  const JobQuickDrawer = ({ id }) => {
    const job = L.job(id); if (!job) return null;
    const v = L.jobView(job), co = v.co;
    const start = () => { const aid = A.startApp(job.id); JP.close(); JP.go('/s/apps/' + aid); JP.toast('已生成匹配分析和第一版定制简历'); };
    return html`<${Drawer} w="w" title=${co.name + ' · ' + (job.short || job.title)} sub=${[job.area || job.city, L.payText(job, true), job.type, JP.fmt.md(job.dl) + ' 截止'].join(' · ')} foot=${html`${v.app ? html`<${Btn} k="p" on=${() => { JP.close(); JP.go('/s/apps/' + v.app.id); }}>打开工作区<//>` : !v.closed ? html`<${Btn} k="p" ic="paper-plane-tilt" dis=${!v.pass} on=${start}>准备投递<//>` : null}<${Btn} on=${() => { JP.close(); JP.go('/s/jobs/' + job.id); }}>完整详情页<//><span class="sp"></span><${Btn} k="f" on=${JP.close}>关闭<//>`}>
      <${Tri} sum=${v.sum} />
      <h4 class="sech">硬性条件</h4><${JP.UI.HardList} rows=${v.hard} you=${true} />
      <h4 class="sech">任职要求逐条对照</h4>
      <ol class="mt8">${v.rows.map((r, i) => html`<li class="mrow"><span class="mono mut">${i + 1}</span><div class="grow"><p>${r.req.text}</p>${r.hit[0] ? html`<p class="sm mut">${r.hit[0].expName}：${JP.cut(r.hit[0].text, 34)}</p>` : html`<p class="sm mut">暂无相关经历</p>`}</div><${Ev} s=${r.st} /></li>`)}</ol>
      <h4 class="sech">工作内容</h4><ul class="plain mt8">${job.duties.map(d => html`<li>${d}</li>`)}</ul>
      ${co.facts.length ? html`<h4 class="sech">公司信息</h4><div class="col g6 mt8">${co.facts.map(f => html`<div class="box sm"><b>${f.k}：</b>${f.v} <span class="mut">(${f.src || '无来源'})</span></div>`)}</div>` : null}
    <//>`;
  };
  const JobCard = ({ v }) => { const j = v.job, bad = v.hard.filter(x => !x.pass), st = stateOf(v);
    return html`<article class=${cls('card job', (!v.pass || v.skip) && 'dim')}>
      <${Logo} co=${j.co} />
      <div class="grow" style="min-width:0"><h3><a onClick=${() => JP.drawer(JobQuickDrawer, { id: j.id })}>${v.co.name} · ${j.short || j.title}</a>${v.isNew ? html`<span>新发布</span>` : null}</h3>
        <p class="meta"><span>${j.city}</span><span>${L.payText(j)}</span><span>${j.type}</span><span>${JP.fmt.md(j.dl)}截止</span><span class="mut">${j.srcName}</span>${j.wk !== '双休' ? html`<span class=${j.wk === '大小周' ? 'b' : 'mut'}>${j.wk === '未知' ? '作息未知' : j.wk}</span>` : null}</p>
        ${v.pass ? html`<${FitLine} v=${v} />${v.hits.length || v.unk.length ? html`<p class="sm mut mt8">${v.hits.length ? '对上了：' + v.hits.join('、') : ''}${v.hits.length && v.unk.length ? '　' : ''}${v.unk.length ? '不清楚：' + v.unk.join('、') : ''}</p>` : null}` : html`<p class="sm mt8" style="color:var(--coral-ink)">硬性条件不符：${bad.map(x => x.k + '要求 ' + x.need).join('，')}</p>`}
      </div>
      <div class="side-r">${st ? html`<${Tag} c=${st === '准备中' ? 'lemon' : st === '已投递' ? 'sky' : 'plain'}>${st}<//>` : null}
        <div class="row g6"><button type="button" class="ibtn tip" data-tip=${v.fav ? '取消收藏' : '收藏'} aria-label="收藏" onClick=${() => A.fav(j.id)}><${Ic} n=${v.fav ? 'star-fill' : 'star'} /></button>
          ${!v.app ? html`<button type="button" class="ibtn tip" data-tip=${v.skip ? '恢复' : '不感兴趣'} aria-label="不感兴趣" onClick=${() => A.skip(j.id)}><${Ic} n=${v.skip ? 'arrow-counter-clockwise' : 'eye-slash'} /></button>` : null}
          <${Btn} s="s" on=${() => (v.app ? JP.go('/s/apps/' + v.app.id) : JP.drawer(JobQuickDrawer, { id: j.id }))}>${v.app ? '打开工作区' : '快览'}<//></div></div>
    </article>`; };

  const Jobs = ({ q, ctx }) => {
    const s = JP.S, all = L.jobsOpen(), pass = L.jobsPass(), rec = L.jobsRec(), fav = L.jobs().filter(v => v.fav);
    const capMap = L.capProfile ? new Map(L.capProfile().items.map(x => [x.key, x.level])) : null;
    const capHit = rec.filter(v => {
      if (!capMap || !v.job.reqs || !v.job.reqs.length) return true;
      const ratio = v.job.reqs.reduce((acc, r) => acc + Math.min(1, Math.max.apply(null, L.keysOf(r.key).map(k => capMap.get(k) || 0)) / 2), 0) / v.job.reqs.length;
      return ratio >= 0.5;
    });
    const tab = q.tab || 'rec', [kw, setKw] = useState(''), [type, setType] = useState(''), [city, setCity] = useState(''), [dir, setDir] = useState(''), [onlyNew, setNew] = useState(false), [n, setN] = useState(20), [ask, setAsk] = useState(''), [explain, setExplain] = useState('');
    let list = tab === 'cap' ? capHit : tab === 'rec' ? rec : tab === 'pass' ? pass.slice().sort((a, b) => b.score - a.score) : tab === 'fav' ? fav : all.slice().sort((a, b) => (b.job.posted || '').localeCompare(a.job.posted || '') || b.score - a.score);
    list = list.filter(v => (!kw || (v.co.name + v.job.title).includes(kw)) && (!type || v.job.type === type) && (!city || v.job.city === city) && (!dir || v.job.dir === dir) && (!onlyNew || v.isNew));
    const cities = Array.from(new Set(all.map(v => v.job.city))), dirs = Array.from(new Set(all.map(v => v.job.dir)));
    const prefs = s.prefs.filter(p => p.st === 'on');
    const send = () => { const x = ask.trim(); if (!x) return; setAsk(''); JP.openAsst(); JP.ask(ctx, x); };
    const layers = [
      { k: 'all', t: '全部在招', n: all.length, edge: '', rule: '收录全部在招且未截止岗位，按发布时间与证据匹配度排序。' },
      { k: 'pass', t: '符合硬性条件', n: pass.length, edge: '核对资格', rule: '按你的届别（' + s.profile.grad + ' 届）、学历（' + s.profile.deg + '）、意向城市（' + s.profile.want.cities.join('、') + '）与到岗时间逐项核对。' },
      { k: 'rec', t: '软偏好推荐', n: rec.length, edge: '按偏好筛', rule: '结合期望年薪（' + s.profile.want.pay + ' 万+）及已记住的偏好（' + (prefs.map(p => p.t).join('、') || '暂无额外偏好') + '）排序，未知项保留并标注。' },
      { k: 'cap', t: '匹配能力画像', n: capHit.length, edge: '对照画像', rule: '联动「成长 · 专业能力画像」，筛出至少一半任职要求已达到 L2（有材料支撑）以上的稳妥岗位。' }
    ];
    const expObj = layers.find(x => x.k === explain);
    return html`<${Page}>
      <${PageHead} title="职位" sub=${'在招 ' + all.length + ' 个，经硬条件、软偏好与能力画像逐层筛选，' + capHit.length + ' 个与当前能力画像高度匹配。'} />
      <div class="card pad-s"><div class="row wrap"><span class="sm b nw">你的要求</span>
        <${Tag} c="plain">${s.profile.want.dir}<//><${Tag} c="plain">${s.profile.want.type} · ${s.profile.grad} 届<//>
        ${prefs.map(p => html`<span class="tag">${p.t}<button type="button" class="tip" data-tip=${'来自：' + p.from + '。点击删除'} aria-label="删除这条要求" onClick=${() => A.prefSet(p.id, 'del')} style="margin:0 -4px 0 2px;display:grid"><${Ic} n="x" c="s" /></button></span>`)}
        <form class="ask grow" style="min-width:260px;border-width:1.5px;border-radius:999px;padding:2px 4px 2px 12px;align-items:center" onSubmit=${e => { e.preventDefault(); send(); }}><input type="text" style="padding:3px 0;font-size:13px" aria-label="再加一条要求" placeholder="再加一条要求，比如：不要大小周、只看上海" value=${ask} onInput=${e => setAsk(e.target.value)} /><button type="submit" class="send" style="width:26px;height:26px;border-radius:50%;box-shadow:none" aria-label="添加" disabled=${!ask.trim()}><${Ic} n="plus" c="s" /></button></form></div>
        <div class="jf-pipe mt12">${layers.reduce((acc, st, i) => {
          if (i) acc.push(html`<div key=${'e' + st.k} class="jf-edge"><small>${st.edge}</small><${Ic} n="arrow-right" c="s" /></div>`);
          const on = tab === st.k;
          acc.push(html`<button type="button" key=${st.k} class=${cls('jf-step', on && 'on')} onClick=${() => { setN(20); setExplain(explain === st.k && on ? '' : st.k); JP.go('/s/jobs?tab=' + st.k, true); }}><span>${st.t}</span><b>${st.n}</b><small>${explain === st.k ? '收起依据' : '查看依据'}</small></button>`);
          return acc;
        }, [])}</div>
        ${expObj ? html`<div class="jf-exp mt8"><b>${expObj.t}（${expObj.n} 个）</b><p class="sm ink2 mt4">${expObj.rule}</p></div>` : null}
      </div>
      <div class="row mt16 wrap"><${Tabs} v=${tab} on=${k => { setN(20); JP.go('/s/jobs?tab=' + k, true); }} items=${[{ k: 'rec', t: '推荐', n: rec.length }, { k: 'cap', t: '能力匹配', n: capHit.length, q: 1 }, { k: 'pass', t: '符合硬性条件', n: pass.length, q: 1 }, { k: 'all', t: '全部在招', n: all.length, q: 1 }, { k: 'fav', t: '收藏', n: fav.length, q: 1 }]} />
        <span class="sp"></span><div class="search" style="flex:0 0 190px;max-width:190px"><${Ic} n="magnifying-glass" c="m" /><${Input} v=${kw} set=${setKw} ph="搜公司或职位" /></div>
        <div style="width:132px"><${Sel} v=${type} set=${setType} opts=${[['', '校招和实习'], ['校招', '校招'], ['实习', '实习']]} /></div>
        <div style="width:112px"><${Sel} v=${city} set=${setCity} opts=${[['', '全部城市']].concat(cities.map(c => [c, c]))} /></div>
        <div style="width:124px"><${Sel} v=${dir} set=${setDir} opts=${[['', '全部方向']].concat(dirs.map(c => [c, c]))} /></div>
        <button type="button" class=${cls('fchip', onlyNew && 'on')} onClick=${() => setNew(!onlyNew)}>今天新发布</button></div>
      <div class="mt16">${list.length ? list.slice(0, n).map(v => html`<${JobCard} key=${v.job.id} v=${v} />`) : html`<div class="card"><${Empty} ic="magnifying-glass" t="没有符合条件的职位" sub="换个筛选条件试试。" /></div>`}
        ${list.length > n ? html`<p class="mt16" style="text-align:center"><${Btn} on=${() => setN(n + 20)}>再看 20 个，还有 ${list.length - n} 个<//></p>` : null}</div>
    <//>`;
  };

  const JobDetail = ({ id }) => {
    const job = L.job(id); if (!job) return html`<${Page}><${Empty} t="没有这个职位" /><//>`;
    const v = L.jobView(job), co = v.co, notes = JP.NOTES.filter(n => n.co === job.co), st = stateOf(v), mine = JP.S.prefs.filter(p => p.st === 'on' && p.key === '');
    const start = () => { const aid = A.startApp(job.id); JP.go('/s/apps/' + aid); JP.toast('已开始准备，助手做了匹配分析和第一版定制简历'); };
    return html`<${Page}>
      <${PageHead} crumb=${[['职位', '/s/jobs'], [co.name]]} title=${co.name + ' · ' + (job.short || job.title)} sub=${[job.area || job.city, L.payText(job, true), job.type, JP.fmt.md(job.dl) + ' ' + JP.fmt.hm(job.dl) + ' 截止', job.srcName].join('　')}>
        <button type="button" class="ibtn bd tip" data-tip=${v.fav ? '取消收藏' : '收藏'} aria-label="收藏" onClick=${() => A.fav(job.id)}><${Ic} n=${v.fav ? 'star-fill' : 'star'} /></button>
        ${v.app ? html`<${Btn} k="p" on=${() => JP.go('/s/apps/' + v.app.id)}>打开岗位工作区<//>` : v.closed ? html`<${Tag} c="plain" lg=${true}>已截止<//>` : html`<${Btn} k="p" ic="paper-plane-tilt" dis=${!v.pass} title=${v.pass ? '' : '硬性条件不符'} on=${start}>准备投递<//>`}
      <//>
      ${st === '已投递' || st === '准备中' ? html`<div class="banner sky"><${Ic} n="info" />这个职位你${st === '准备中' ? '正在准备' : '已经投了'}，现在是「${L.appInfo(v.app).label}」。<${Btn} s="s" on=${() => JP.go('/s/apps/' + v.app.id)}>去看<//></div>` : null}
      <div class="cols mt16">
        <div>
          <div class="card pad"><h3 class="b" style="font-size:15px">工作内容</h3><ul class="plain mt8">${job.duties.map(d => html`<li>${d}</li>`)}</ul>
            <h3 class="b mt20" style="font-size:15px">任职要求</h3><ol class="plain dec mt8">${job.reqs.map(r => html`<li>${r.text}${r.w === 3 ? html`<${Tag} c="plain" sq=${true}>重点<//>` : null}</li>`)}</ol>
            ${job.plus && job.plus.length ? html`<h3 class="b mt20" style="font-size:15px">加分项</h3><ul class="plain mt8">${job.plus.map(d => html`<li>${d}</li>`)}</ul>` : null}
            <hr class="hr" /><${Kv} rows=${[['届别', (job.cond && job.cond.grad) || job.hard.grad + ' 届'], ['学历', job.hard.deg + '及以上'], ['到岗时间', job.hard.start], ['工作时间', job.wk === '未知' ? '职位信息里没写' : job.wk], job.hc ? ['招聘人数', job.hc + ' 人'] : null, job.team ? ['所在团队', job.team] : null]} /></div>
          <${Hd} t="公司信息" sub="每条都写了来源，非官方的请自己判断" />
          <div class="card pad"><div class="row"><${Logo} co=${job.co} /><div><b>${co.name}</b><p class="sm mut">${[co.size, co.ind, co.city].filter(Boolean).join(' · ')}</p></div></div>${co.intro ? html`<p class="ink2 mt12">${co.intro}</p>` : null}
            ${co.facts.length ? html`<table class="tbl mt12"><tbody>${co.facts.map(f => html`<tr><td class="b nw" style="width:92px;vertical-align:top">${f.k}</td><td>${f.v}<small>${f.src ? f.src + (f.at ? ' · ' + JP.fmt.ymd(f.at) : '') : '没有来源'}</small></td><td style="width:74px;vertical-align:top">${f.src ? html`<${Tag} c=${f.off ? 'mint' : 'dash'}>${f.off ? '官方' : '非官方'}<//>` : html`<${Tag} c="plain">未知<//>`}</td></tr>`)}</tbody></table>` : html`<p class="sm mut mt12">除了职位信息，没有查到更多带来源的内容。</p>`}</div>
          ${notes.length ? html`<${Hd} t="面经" sub=${notes.length + ' 条，都是非官方信息'} /><div class="card pad">${notes.map((n, i) => html`${i ? html`<hr class="hr" />` : null}<div class="row"><b>${n.round}</b><span class="sm mut">${n.src} · ${JP.fmt.ymd(n.at)}</span><span class="sp"></span><${Tag} c="dash">非官方<//></div><ul class="plain mt8">${n.pts.map(p => html`<li>${p}</li>`)}</ul>`)}</div>` : null}
        </div>
        <aside>
          <div class="card pad"><div class="row"><h3 class="b" style="font-size:15px">匹配分析</h3><span class="sp"></span><span class="sm mut">任职要求逐条对照你的经历</span></div><div class="mt12"><${Tri} sum=${v.sum} /></div>
            <ol class="mt12">${v.rows.map((r, i) => html`<li class="mrow"><span class="mono mut">${i + 1}</span><div class="grow"><p>${r.req.text}</p>${r.hit[0] ? html`<p class="sm mut">${r.hit[0].expName}：${JP.cut(r.hit[0].text, 34)}${r.hit[0].src ? html` <a class="srcl" onClick=${() => JP.showSrc(r.hit[0].id)}>看材料</a>` : null}</p>` : html`<p class="sm mut">没有找到相关经历</p>`}</div><${Ev} s=${r.st} /></li>`)}</ol></div>
          <div class="card pad"><h3 class="b" style="font-size:15px">硬性条件</h3><${JP.UI.HardList} rows=${v.hard} you=${true} /></div>
          ${v.hits.length || v.gaps.length || v.unk.length || mine.length ? html`<div class="card pad"><h3 class="b" style="font-size:15px">和你的要求比</h3><${Kv} rows=${[v.hits.length ? ['对上了', v.hits.join('、')] : null, v.gaps.length ? ['没对上', v.gaps.join('、')] : null, v.unk.length ? ['不清楚', v.unk.join('、')] : null, mine.length ? ['自己对照', mine.map(p => p.t).join('、')] : null]} /></div>` : null}
        </aside>
      </div>
    <//>`;
  };

  JP.page('s/jobs/:id', JobDetail, { ctx: p => { const j = L.job(p.id); return { key: 'job:' + p.id, jobId: p.id, label: j ? L.jobName(j) : '', sug: ['这个职位适合我吗', '这家公司加班多吗', '开始准备投递'] }; } });
  JP.page('s/jobs', Jobs, { ctx: () => ({ key: 'jobs', label: '', sug: ['不要大小周', '只看上海的', '有没有新职位'], hello: '说说你想找什么样的职位' }) });

  /* 这一页的助手技能 */
  JP.skill({ id: 'job.pref', side: 's', when: c => c.key === 'jobs' || c.key === 'home', m: /大小周|只看|不要|不考虑|优先|以上/, run: (ctx, text) => {
    const city = (text.match(/上海|杭州|苏州|南京|北京|深圳|广州|成都|武汉/g) || []);
    return { steps: ['理解这条要求', '重新排一遍职位'], done: () => {
      const before = L.jobsRec().map(v => v.job.id);
      if (/大小周/.test(text)) { const p = JP.S.prefs.find(x => x.key === 'wk'); if (p) A.prefSet(p.id, 'on'); else A.prefAdd('不考虑大小周', 'wk'); }
      else if (/只看/.test(text) && city.length) { A.wantSet({ cities: city }); A.prefAdd('只看' + city.join('、'), 'city'); }
      else { A.prefAdd(text.replace(/[。.]$/, ''), ''); return { text: '记下了。这条没法直接用来筛选，我把它放进了每个职位详情的「和你的要求比」里，方便你自己对照。' }; }
      const after = L.jobsRec(), out = before.filter(id => !after.some(v => v.job.id === id)).length;
      return { text: '记住了，已经重新排过。' + (out ? '推荐里换掉了 ' + out + ' 个职位。' : '推荐的职位没有变化。') + (/大小周/.test(text) ? '标注大小周的职位排到了后面，没有藏起来，在「全部在招」里还能看到。' : '符合硬性条件的现在有 ' + L.jobsPass().length + ' 个。'), acts: [{ t: '看推荐', go: '/s/jobs?tab=rec', pri: true }] };
    } };
  } });
  JP.skill({ id: 'job.fit', side: 's', when: c => !!c.jobId && !c.appId, m: /适合|匹配|怎么样|能投吗/, run: ctx => ({ steps: ['核对硬性条件', '任职要求逐条对照你的经历'], done: () => {
    const v = L.jobView(L.job(ctx.jobId)), weak = v.rows.filter(r => r.st !== 'ok');
    return { text: (v.pass ? '硬性条件都符合。' : '硬性条件有不符合的：' + v.hard.filter(x => !x.pass).map(x => x.k).join('、') + '。') + v.sum.n + ' 条任职要求里，' + L.sumText(v.sum) + '。' + (weak.length ? '需要留意的：' : '材料都对得上，可以直接准备。'),
      card: weak.length ? { items: weak.map(r => ({ t: JP.SK[r.req.key] + '：' + JP.EV[r.st].t + (r.hit[0] ? '，现在能用的是「' + JP.cut(r.hit[0].text, 22) + '」' : '') })) } : null, acts: v.pass && !v.app && !v.closed ? [{ t: '开始准备投递', run: 'startApp', arg: ctx.jobId, pri: true }] : [] };
  } }) });
  JP.RUN.startApp = jobId => { const id = A.startApp(jobId); JP.go('/s/apps/' + id); };
  JP.skill({ id: 'job.start', side: 's', when: c => !!c.jobId && !c.appId, m: /准备投递|开始准备|投这个|投递/, run: ctx => ({ steps: ['核对硬性条件', '做匹配分析', '从你的经历里挑内容，排出第一版定制简历'], done: () => { const v = L.jobView(L.job(ctx.jobId)); if (!v.pass) return { text: '这个职位的硬性条件你不符合（' + v.hard.filter(x => !x.pass).map(x => x.k).join('、') + '），没有开始准备。' }; const id = A.startApp(ctx.jobId); return { text: '准备好了。匹配分析和第一版定制简历都在岗位工作区里，简历还没定稿，你看一下再改。', go: '/s/apps/' + id }; } }) });
  JP.skill({ id: 'job.ot', side: 's', when: c => !!c.jobId, m: /加班|作息|大小周|工作时间/, run: ctx => ({ steps: ['读取职位信息里的工作时间', '查找带来源的说法'], done: () => {
    const j = L.job(ctx.jobId), co = L.co(j.co), fs = co.facts.filter(f => /工作时间|加班/.test(f.k));
    return { text: '职位信息里写的是：' + (j.wk === '未知' ? '没有写工作时间' : j.wk) + '。' + (fs.length ? '另外查到 ' + fs.length + ' 条：' : '没有查到其他带来源的说法。'), card: fs.length ? { items: fs.map(f => ({ k: f.off ? '官方' : '非官方', t: f.v + '（' + f.src + '）' })) } : null };
  } }) });
})();
