/* JobPilot 原型 · 求职者端 · 职位：按意向筛选、推荐、职位详情和匹配分析。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState } = JP, L = JP.L, A = JP.A, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Logo, Tabs, Empty, Hd, Note, PageHead, Page, Kv, Sel, Input } = JP.UI;

  const Tri = ({ sum }) => html`<div class="tri"><div class="ok"><b>${sum.ok}</b><small>有材料证明</small></div><div><b>${sum.self}</b><small>仅本人描述</small></div><div class="check"><b>${sum.check}</b><small>待面试核实</small></div>${sum.none ? html`<div><b>${sum.none}</b><small>暂无相关经历</small></div>` : null}</div>`;
  JP.UI.Tri = Tri;
  const FitLine = ({ v }) => html`<div class="fit">${v.sum.ok ? html`<${Ev} s="ok" t=${v.sum.ok + ' 条有材料证明'} />` : null}${v.sum.self ? html`<${Ev} s="self" t=${v.sum.self + ' 条仅本人描述'} />` : null}${v.sum.check ? html`<${Ev} s="check" t=${v.sum.check + ' 条待面试核实'} />` : null}${v.sum.none ? html`<${Ev} s="none" t=${v.sum.none + ' 条暂无相关经历'} />` : null}</div>`;
  const stateOf = v => (v.app ? (v.app.st === 'prep' ? '准备中' : v.app.st === 'end' ? '已结束' : '已投递') : v.closed ? '已截止' : '');
  const JobCard = ({ v }) => { const j = v.job, bad = v.hard.filter(x => !x.pass), st = stateOf(v);
    return html`<article class=${cls('card job', (!v.pass || v.skip) && 'dim')}>
      <${Logo} co=${j.co} />
      <div class="grow" style="min-width:0"><h3><a onClick=${() => JP.go('/s/jobs/' + j.id)}>${v.co.name} · ${j.short || j.title}</a>${v.isNew ? html`<span>新发布</span>` : null}</h3>
        <p class="meta"><span>${j.city}</span><span>${L.payText(j)}</span><span>${j.type}</span><span>${JP.fmt.md(j.dl)}截止</span><span class="mut">${j.srcName}</span>${j.wk !== '双休' ? html`<span class=${j.wk === '大小周' ? 'b' : 'mut'}>${j.wk === '未知' ? '作息未知' : j.wk}</span>` : null}</p>
        ${v.pass ? html`<${FitLine} v=${v} />${v.hits.length || v.unk.length ? html`<p class="sm mut mt8">${v.hits.length ? '对上了：' + v.hits.join('、') : ''}${v.hits.length && v.unk.length ? '　' : ''}${v.unk.length ? '不清楚：' + v.unk.join('、') : ''}</p>` : null}` : html`<p class="sm mt8" style="color:var(--coral-ink)">硬性条件不符：${bad.map(x => x.k + '要求 ' + x.need).join('，')}</p>`}
      </div>
      <div class="side-r">${st ? html`<${Tag} c=${st === '准备中' ? 'lemon' : st === '已投递' ? 'sky' : 'plain'}>${st}<//>` : null}
        <div class="row g6"><button type="button" class="ibtn tip" data-tip=${v.fav ? '取消收藏' : '收藏'} aria-label="收藏" onClick=${() => A.fav(j.id)}><${Ic} n=${v.fav ? 'star-fill' : 'star'} /></button>
          ${!v.app ? html`<button type="button" class="ibtn tip" data-tip=${v.skip ? '恢复' : '不感兴趣'} aria-label="不感兴趣" onClick=${() => A.skip(j.id)}><${Ic} n=${v.skip ? 'arrow-counter-clockwise' : 'eye-slash'} /></button>` : null}
          <${Btn} s="s" on=${() => JP.go(v.app ? '/s/apps/' + v.app.id : '/s/jobs/' + j.id)}>${v.app ? '打开工作区' : '查看'}<//></div></div>
    </article>`; };

  /* 传统视图和执行画布共用同一份求职目标，草稿只在用户确认后写入。 */
  const goalKey = () => 'jobpilot.jobGoals.v1:' + JP.S.profile.name;
  const loadGoals = () => {
    try {
      const v = JSON.parse(localStorage.getItem(goalKey()));
      if (v && Array.isArray(v.goals) && Array.isArray(v.active)) return { ...v, history: Array.isArray(v.history) ? v.history : [] };
    } catch (_) {}
    return { goals: [], active: [], history: [] };
  };
  const notifyGoals = source => window.dispatchEvent(new CustomEvent('jobpilot:goals', { detail: { source } }));
  const writeGoals = (store, source) => {
    store.history = store.history.slice(0, 30);
    try { localStorage.setItem(goalKey(), JSON.stringify(store)); }
    catch (_) { JP.toast('本地保存失败，请检查浏览器存储'); return false; }
    notifyGoals(source);
    return true;
  };
  window.addEventListener('storage', e => {
    if (JP.S && (e.key === goalKey() || e.key === null)) notifyGoals('storage');
  });
  const copy = x => JSON.parse(JSON.stringify(x));
  const tag = (key, label, kind, value, source) => ({ key, label, kind, value, enabled: true, source: source || '你的求职要求' });
  const baseDraft = () => ({ id: '', name: '', tags: [], chat: [], talked: false });
  const growthInfo = () => { const p = L.capProfile(); return { items: p.items, evidence: p.stats.evidence, directions: L.capDirections(), target: JP.S.capTarget && L.job(JP.S.capTarget) }; };
  const parseGoal = (draft, text, useProfile) => {
    const next = {...copy(draft), dirty:true}, w = JP.S.profile.want; next.questions = []; next.notes ||= [];
    const clauses = text.split(/[，。；,;\n]/);
    const strength = re => clauses.some(c=>re.test(c)&&/必须|最低|至少|不能低于|不接受|不考虑|不要/.test(c));
    const remove = key => { next.tags = next.tags.filter(t=>t.key!==key); };
    const cancelled = re => re.test(text) && /不限|不限制|无所谓|取消|删除|移除|去掉|不要求|不强求/.test(text);
    const put = t => { const i = next.tags.findIndex(x => x.key === t.key); if (i < 0) next.tags.push(t); else next.tags[i] = t; };
    if (useProfile) {
      put(tag('direction', w.dir, 'scope', w.dir, '已填写的意向，等待本次确认'));
      put(tag('type', w.type, 'scope', w.type)); put(tag('cities', w.cities.join(' / '), 'hard', w.cities));
      put(tag('eligibility', JP.S.profile.grad + ' 届 · ' + JP.S.profile.deg, 'hard', true, '个人资料：届别与学历'));
      put(tag('pay', '年薪优先 ' + w.pay + ' 万以上', 'soft', { min: w.pay, unit: 'year' }));
      if (w.soft.some(x => /大小周|双休/.test(x.t))) put(tag('weekend', '优先双休', 'soft', true));
    }
    const aliases = [['后端开发',/后端|Java|Go开发|服务端/i],['前端开发',/前端|web开发/i],['数据分析',/数据分析|商业分析|BI分析/i],['数据开发',/数据开发|数据工程|大数据开发/],['算法',/算法|大模型/],['测试开发',/测试|QA/i],['运维开发',/运维|SRE/i],['产品经理',/产品经理|产品岗/],['交互设计',/交互设计|UX设计/i],['视觉设计',/视觉设计|UI设计|平面设计/i],['用户研究',/用户研究|用研/],['产品设计',/产品设计|工业设计/],['运营',/运营/],['市场营销',/市场营销|市场推广/],['人力资源',/人力资源|HR招聘/i],['财务',/财务|会计/]];
    const dirs = [...new Set(Object.values(JP.CATS).map(x=>x.dir).concat(aliases.map(x=>x[0])))];
    const explicit = text.match(/(?:方向[是为：:]|目标[是为：:]|想做|想找|求职(?!目标|意向|条件|要求|偏好|类型)|应聘)\s*([^，。；、!?？\n]{2,30})/);
    const custom = explicit && explicit[1].replace(/上海|杭州|苏州|南京|北京|深圳|广州|成都|武汉|校招|社招|实习|岗位|职位|工作|一份|一个|的/g,'').trim();
    const dir = (aliases.find(x=>x[1].test(text)) || [])[0] || (custom && /^[A-Za-z\u4e00-\u9fa5 ·-]{2,18}$/.test(custom) ? custom : '') || (text.match(/([A-Za-z\u4e00-\u9fa5]{2,12}(?:工程师|设计师|分析师|经理|编辑|策划|教师|律师))/)||[])[1] || '';
    if (dir) put(tag('direction', dir, 'scope', dir));
    const type = /实习/.test(text) ? '实习' : /社招/.test(text) ? '社招' : /校招|应届/.test(text) ? '校招' : '';
    if (type) put(tag('type', type, 'scope', type));
    let cities = Array.from(new Set(text.match(/上海|杭州|苏州|南京|北京|深圳|广州|成都|武汉/g) || []));
    const excluded = (text.match(/(?:不要|不考虑|排除)(?:上海|杭州|苏州|南京|北京|深圳|广州|成都|武汉)(?:[、，/与和](?:上海|杭州|苏州|南京|北京|深圳|广州|成都|武汉))*/g) || []).join('');
    cities = cities.filter(c => !excluded.includes(c));
    if (cities.length) { const previous=next.tags.find(t=>t.key==='cities'); if(/也可以|加上|增加|再加/.test(text)&&previous) cities=Array.from(new Set(previous.value.concat(cities))); put(tag('cities', cities.join(' / '), 'hard', cities)); }
    else if (excluded) { const previous = next.tags.find(t => t.key === 'cities'); if (previous && previous.value.length) { const remaining = previous.value.filter(c => !excluded.includes(c)); if (remaining.length) put(tag('cities', remaining.join(' / '), 'hard', remaining)); else next.tags = next.tags.filter(t => t.key !== 'cities'); } }
    if (/不限城市|城市不限|全国都可以/.test(text)) put(tag('cities', '城市不限', 'hard', []));
    if (!next.tags.some(t => t.key === 'eligibility')) put(tag('eligibility', JP.S.profile.grad + ' 届 · ' + JP.S.profile.deg, 'hard', true, '个人资料：届别与学历'));
    const pay = text.match(/(?:年薪|薪资|至少|最低|希望|优先)?\s*(\d+(?:\.\d+)?)\s*万/), daily = text.match(/(?:日薪|每天)\s*(\d+)\s*元?/);
    if (pay || daily) { const n = +(pay || daily)[1], hard = strength(/万|日薪|薪资/); put(tag('pay', (daily ? '日薪' : '年薪') + (hard ? '至少 ' : '优先 ') + n + (daily ? ' 元' : ' 万'), hard ? 'hard' : 'soft', { min: n, unit: daily ? 'day' : 'year' })); }
    if (/双休|大小周/.test(text) && !cancelled(/双休|作息|大小周/)) put(tag('weekend', strength(/双休|大小周/) ? '必须双休' : '优先双休', strength(/双休|大小周/) ? 'hard' : 'soft', true));
    if (/带教|导师/.test(text)) put(tag('mentor', '希望有带教', 'soft', true));
    if (/不要.*外包|不.*外包|自研产品/.test(text)) put(tag('selfProduct', '优先自研，避免外包', 'soft', true));
    if (/小团队|团队小/.test(text)) put(tag('smallTeam', '优先小团队', 'soft', true));
    if (/支付|交易|金融科技/.test(text)) put(tag('industry', '支付 / 交易方向优先', 'soft', '支付'));
    if (/能力|成长|适合我|匹配我/.test(text)) put(tag('ability', '匹配当前能力与成长方向', 'ability', .5, '成长：专业能力画像与发展规划'));
    if (/\d{4}\s*年\s*\d{1,2}\s*月/.test(text)) put(tag('start', '到岗：' + text.match(/\d{4}\s*年\s*\d{1,2}\s*月/)[0], 'hard', text.match(/\d{4}\s*年\s*\d{1,2}\s*月/)[0]));
    if (pay || daily) delete next.pendingMonthly;
    if(cancelled(/薪资|薪水|年薪|月薪|日薪/)) { remove('pay'); delete next.pendingMonthly; }
    if(cancelled(/双休|作息|大小周/)) remove('weekend');
    if(cancelled(/带教|导师/)) remove('mentor');
    if(cancelled(/能力匹配|能力筛选/)) remove('ability');
    const month=text.match(/(?:月薪|薪资)[^，。；]*?(\d+(?:\.\d+)?)\s*[kK千]/);
    if(month) { next.questions.push('月薪 '+month[1]+'k 已记录。请确认一年发几薪，再换算成年薪参与筛选。'); next.pendingMonthly=+month[1]; remove('pay'); }
    const months=text.match(/(\d{2})\s*薪/);
    if(months && next.pendingMonthly) { put(tag('pay','年薪优先 '+(next.pendingMonthly*+months[1]/10).toFixed(1)+' 万','soft',{min:next.pendingMonthly*+months[1]/10,unit:'year'})); delete next.pendingMonthly; }
    const directions=dirs.filter(d=>text.includes(d));
    if(directions.length>1) next.questions.push('这一句话包含多个方向。请先确认当前这套目标的方向；其他方向建议另存一套，避免条件互相影响。');
    if(/实习/.test(text)&&/校招/.test(text)) next.questions.push('实习和校招的到岗、薪资单位不同，请确认当前目标选哪一种。');
    const payTag=next.tags.find(t=>t.key==='pay'), typeTag=next.tags.find(t=>t.key==='type');
    if(payTag&&typeTag&&typeTag.value==='实习'&&payTag.value.unit==='year') next.questions.push('当前目标是实习，但薪资使用了年薪。请改为日薪，或取消薪资限制。');
    if(!next.tags.some(t=>t.key==='cities') && /不要|不考虑|排除/.test(text)) next.questions.push('排除后没有剩余意向城市，请重新指定城市。');
    const unchanged=JSON.stringify(next.tags)===JSON.stringify(draft.tags);
    const understood=unchanged && /双休|薪|校招|实习|社招|开发|经理|设计|上海|杭州|能力/.test(text) || useProfile || next.tags.some(t=>draft.tags.some(o=>o.key===t.key&&JSON.stringify(o.value)===JSON.stringify(t.value))&&text.includes(t.label.replace(/^优先/,''))) ||  next.tags.some(t=>!draft.tags.some(o=>o.key===t.key&&JSON.stringify(o)===JSON.stringify(t))) || next.tags.length!==draft.tags.length || next.questions.length || months;
    if(!understood) next.questions.push('这句话我还不能可靠转成筛选条件。请分别说明方向、城市、薪资或作息；其他要求会先作为备注保留。');
    if(!understood) next.notes.push(text);
    next.name = [(next.tags.find(t => t.key === 'direction') || {}).value, (next.tags.find(t => t.key === 'type') || {}).value].filter(Boolean).join(' · ') || '新的求职目标';
    const missing = ['direction', 'type', 'cities'].filter(k => !next.tags.some(t => t.key === k));
    const response = next.questions.length ? next.questions.join('\n') : missing.length ? '已整理你提到的条件。还需要确认：' + missing.map(k => ({ direction: '求职方向', type: '实习、校招还是社招', cities: '意向城市（也可以不限）' }[k])).join('、') + '。' : '方向、类型和城市已明确。下方是待确认标签；还可以补充薪资、作息、带教或能力匹配。确认保存后，我会按这套条件筛选。';
    next.chat.push({ who: 'me', text }, { who: 'ai', text: response }); next.talked = true; return next;
  };
  const evaluateGoal = (v, goal, caps) => {
    const j = v.job, ts = goal.tags.filter(t => t.enabled), failure = [], pending = [];
    const text = j.title + ' ' + j.duties.join(' ') + ' ' + j.reqs.map(r => r.text).join(' ') + ' ' + (j.plus || []).join(' ') + ' ' + v.co.facts.map(f => f.v).join(' ');
    const level = new Map(caps.map(c => [c.key, c.level]));
    const ability = j.reqs.length ? j.reqs.reduce((sum, r) => sum + Math.min(1, (Math.max(...L.keysOf(r.key).map(k => level.get(k) || 0))) / 2), 0) / j.reqs.length : 0;
    const check = t => {
      if (t.key === 'direction' && /分析/.test(t.value)) return /分析/.test(j.title);
      if (t.key === 'direction') return (j.dir || (JP.CATS[j.cat] || {}).dir || j.title).includes(t.value) || j.title.includes(t.value);
      if (t.key === 'type') return j.type === t.value;
      if (t.key === 'cities') return !t.value.length || t.value.includes(j.city);
      if (t.key === 'eligibility') return L.hardOf(j, { grad: JP.S.profile.grad, deg: JP.S.profile.deg, cities: [j.city], start: JP.S.profile.want.start, startType: JP.S.profile.want.type }).filter(x => x.k === '届别' || x.k === '学历').every(x => x.pass);
      if (t.key === 'start') { const row = L.hardOf(j, { grad: JP.S.profile.grad, deg: JP.S.profile.deg, cities: [j.city], start: t.value, startType: j.type }).find(x => x.k === '到岗时间'); if (!row || row.ask) return null; return row.pass; }
      if (t.key === 'pay') { if (t.value.unit === 'year') return j.type === '校招' && j.max ? j.min >= t.value.min : null; const m = (j.pay || '').match(/(\d+)(?:\s*[至-]\s*\d+)?\s*元/); return m ? +m[1] >= t.value.min : null; }
      if (t.key === 'weekend') return j.wk === '未知' ? null : j.wk === '双休';
      if (t.key === 'mentor') return /带教|导师|培养/.test(text) ? true : null;
      if (t.key === 'selfProduct') return /外包|驻场/.test(text) ? false : /自研|自有产品/.test(text) ? true : null;
      if (t.key === 'smallTeam') return /小团队|团队规模.*[1-9]人/.test(text) ? true : null;
      if (t.key === 'industry') return /支付|交易|金融科技/.test(text + v.co.ind);
      if(t.key==='focus') return j.reqs.some(r=>L.keysOf(r.key).includes(t.value));
      if (t.key === 'ability') return ability >= t.value;
      return null;
    };
    const hard = ts.filter(t => ['scope', 'hard'].includes(t.kind)).every(t => { const ok = check(t); if (!ok) failure.push(t.label + (ok === null ? '：信息待核实' : '：不符')); return ok === true; });
    const softTags = ts.filter(t => t.kind === 'soft'), softResults = softTags.map(t => { const ok = check(t); if (ok === null) pending.push(t.label); return ok; }), known = softResults.filter(x => x !== null);
    const soft = !known.length || known.filter(Boolean).length / known.length >= .5;
    return { hard, soft, ability: ts.filter(t => t.kind === 'ability').every(t => check(t)), match: Math.round(ability * 100), pending, failure, score: known.filter(Boolean).length * 10 + ability * 60 };
  };
  const newIntent = text => /新建|新增|另一套|新一套|再建|另一个求职目标/.test(text);
  const goalDraft = (text, base) => {
    const raw = String(text || '').trim();
    const prev = !base || newIntent(raw) ? baseDraft() :
      typeof base === 'string' ? loadGoals().goals.find(g => g.id === base) : base;
    if (!prev) return null;
    if (!raw) return copy(prev);
    return parseGoal(prev, raw, /(?:导入|沿用|参考)(?:资料中的|我的|当前)?(?:求职)?意向/.test(raw));
  };
  const missingGoalFields = candidate => ['direction', 'type', 'cities'].filter(k => !candidate.tags.some(t => t.key === k));
  const signature = g => JSON.stringify(g.tags.map(t => [t.key, t.kind, t.enabled, Array.isArray(t.value) ? [...t.value].sort() : t.value]).sort((a,b) => a[0].localeCompare(b[0])));
  const goalIssues = (candidate, store = loadGoals()) => {
    if (!candidate || !Array.isArray(candidate.tags)) return ['请先选择或新建求职目标。'];
    if (candidate.id && !store.goals.some(g => g.id === candidate.id && g.version === candidate.version))
      return ['这套目标已在其他页面更新，请重新打开后再编辑。'];
    const questions = [...(candidate.questions || [])], missing = missingGoalFields(candidate);
    if (missing.length) questions.push('还需要确认：' + missing.map(k => ({direction:'具体岗位方向（如产品设计、数据分析）',type:'实习、校招或社招',cities:'意向城市，也可回复城市不限'}[k])).join('；') + '。');
    if (candidate.pendingMonthly && !questions.some(q => q.includes('几薪'))) questions.push('请确认一年发几薪，或取消月薪限制。');
    if (!candidate.talked && !questions.length) questions.push('请先输入求职目标。');
    return questions;
  };
  const saveGoal = (candidate, source) => {
    const store = loadGoals(), issues = goalIssues(candidate, store);
    if (issues.length) { JP.toast(issues[0]); return null; }
    const duplicate = store.goals.find(g => g.id !== candidate.id && signature(g) === signature(candidate));
    if (duplicate && candidate.id) { JP.toast('已有相同目标，请选择其他条件或直接使用该目标。'); return null; }
    const goal = duplicate || copy(candidate);
    if (!duplicate) {
      goal.id ||= JP.uid('goal');
      const index = store.goals.findIndex(g => g.id === goal.id);
      goal.version = (store.goals[index]?.version || 0) + 1;
      goal.at = JP.stamp();
      goal.dirty = false;
      if (index < 0) store.goals.push(goal); else store.goals[index] = goal;
      store.history.unshift(copy(goal));
    }
    if (!store.active.includes(goal.id)) store.active.push(goal.id);
    if (!writeGoals(store, source)) return null;
    if (source === 'classic') JP.toast(duplicate ? '已有相同目标，已启用' : '已保存为第 ' + goal.version + ' 版筛选条件');
    return goal;
  };
  // 工作台展示每一步的真实筛选数量，与职位页共享同一套判定和排序。
  const stagesFor = (goals, caps) => {
    const raw = goals.length ? L.jobsOpen().map(v => ({
      v, matches: goals.map(goal => ({goal,result:evaluateGoal(v,goal,caps)}))
    })) : [];
    const hard = raw.filter(x=>x.matches.some(m=>m.result.hard));
    const soft = hard.filter(x=>x.matches.some(m=>m.result.hard && m.result.soft));
    const ability = soft.filter(x=>x.matches.some(m=>m.result.hard && m.result.soft && m.result.ability));
    return [raw,hard,soft,ability];
  };
  const bestScore = x => Math.max(...x.matches.map(m=>m.result.score));
  const byScore = (a,b) => bestScore(b)-bestScore(a);
  const funnel = goal => {
    const [raw,hard,soft,ranked]=stagesFor([].concat(goal||[]),growthInfo().items);
    return {raw:raw.length,hard:hard.length,soft:soft.length,ids:ranked.sort(byScore).map(x=>x.v.job.id)};
  };
  JP.Goals = {
    list: () => loadGoals().goals,
    active: () => { const s = loadGoals(); return s.goals.filter(g => s.active.includes(g.id)); },
    draft: goalDraft,
    issues: goal => goalIssues(goal),
    save: goal => saveGoal(goal, 'agent'),
    summary: goal => (goal?.tags || []).filter(t => t.enabled && t.key !== 'eligibility').map(t => t.label).join(' · '),
    funnel,
    results: goal => funnel(goal).ids
  };
  // 两种入口共用目标结构，手动调整时保留对话中已有的其他条件。
  const GoalForm = ({ goal, onSaved }) => {
    const initial = goal || baseDraft(), profile = JP.S.profile;
    const prior = k => initial.tags.find(t => t.key === k);
    const [tags, setTags] = useState(() => {
      const values = Object.fromEntries(initial.tags.map(t => [t.key, t]));
      if (!values.direction) values.direction = tag('direction', profile.want.dir, 'scope', profile.want.dir);
      if (!values.type) values.type = tag('type', profile.want.type, 'scope', profile.want.type);
      if (!values.cities) values.cities = tag('cities', profile.want.cities.join(' / ') || '城市不限', 'hard', profile.want.cities);
      if (!goal) values.eligibility = tag('eligibility', profile.grad + ' 届 · ' + profile.deg, 'hard', true);
      return values;
    });
    const [pay, setPay] = useState(prior('pay')?.value.min || '');
    const [payHard, setPayHard] = useState(prior('pay')?.kind === 'hard');
    const update = t => setTags(prev => ({ ...prev, [t.key]: t }));
    const setScope = (key, val) => {
      if (key === 'type' && (val === '实习') !== (tags.type.value === '实习')) setPay('');
      update(tag(key, val, 'scope', val));
    };
    const setCities = items => update(tag('cities', items.join(' / ') || '城市不限', 'hard', items));
    const cities = tags.cities.value, day = tags.type.value === '实习';
    const cityChoices = Array.from(new Set([...profile.want.cities,...cities,...L.jobsOpen().map(v=>v.job.city)]));
    const dirs = Array.from(new Set([tags.direction.value,...Object.values(JP.CATS).map(c=>c.dir)]));
    const check = t => html`<label class="jg-chip"><input type="checkbox" checked=${!!tags[t.key]?.enabled}
      onChange=${e=>update({...t,enabled:e.target.checked})}/><span>${t.label}</span></label>`;
    const save = () => {
      const values = { ...tags };
      if (+pay > 0) {
        const label = (day ? '日薪' : '年薪') + (payHard ? '至少 ' : '优先 ') + (+pay) + (day ? ' 元' : ' 万');
        values.pay = tag('pay', label, payHard ? 'hard' : 'soft', { min: +pay, unit: day ? 'day' : 'year' });
      } else delete values.pay;
      const next = { ...initial, talked: true, name: values.direction.value + ' · ' + values.type.value,
        tags: Object.values(values).filter(t=>t.enabled || ['direction','type','cities'].includes(t.key)), questions: [] };
      delete next.pendingMonthly;
      const saved = saveGoal(next,'classic');
      if (saved) { JP.close(); onSaved(saved); }
    };
    const opts = items => items.map(t=>[t,t]);
    const flags = [tag('eligibility',profile.grad+' 届 · '+profile.deg,'hard',true),
      tag('weekend','优先双休','soft',true),tag('mentor','希望有带教','soft',true),
      tag('selfProduct','优先自研','soft',true),tag('ability','匹配当前能力','ability',.5)];
    const other = initial.tags.filter(t => !['direction','type','cities','pay',...flags.map(x=>x.key)].includes(t.key));
    return html`<${JP.UI.Modal} title=${goal?.id ? '编辑目标条件' : '手动设置目标'} foot=${html`
      <${Btn} k="p" on=${save} dis=${pay!=='' && !(+pay>0)}>保存目标<//><${Btn} on=${JP.close}>取消<//>`}>
      <div class="jp-goal-fields">
        <label>岗位方向<${Sel} v=${tags.direction.value} set=${v=>setScope('direction',v)} opts=${opts(dirs)} /></label>
        <label>求职类型<${Sel} v=${tags.type.value} set=${v=>setScope('type',v)} opts=${opts(['校招','实习','社招'])} /></label>
        <div class="wide"><b>意向城市</b><div class="chips mt8">
          <button type="button" class=${cls('fchip',!cities.length && 'on')} onClick=${()=>setCities([])}>城市不限</button>
          ${cityChoices.map(c=>html`<button type="button" aria-pressed=${cities.includes(c)}
            class=${cls('fchip',cities.includes(c) && 'on')} onClick=${()=>setCities(cities.includes(c)?cities.filter(x=>x!==c):cities.concat(c))}>${c}</button>`)}
        </div></div>
        <label>${day?'日薪（元）':'年薪（万元）'}<input class="inp" type="number" min="0" step="any" placeholder="不限" value=${pay} onInput=${e=>setPay(e.target.value)} /></label>
        <label>薪资条件<${Sel} v=${payHard?'hard':'soft'} set=${v=>setPayHard(v==='hard')} opts=${[['soft','优先满足'],['hard','必须满足']]} /></label>
        <div class="wide"><b>其他条件</b><div class="chips mt8">${flags.map(t=>check(prior(t.key)||t))}${other.map(check)}</div></div>
      </div>
    <//>`;
  };
  const Browser = ({ tab, edit }) => {
    const [filter,setFilter] = useState({ type:'',city:'',dir:'',kw:'',today:false }), [limit,setLimit] = useState(20);
    const set = key => v => { setFilter(prev=>({...prev,[key]:v})); setLimit(20); };
    const all = L.jobsOpen();
    const groups = {
      all: all.slice().sort((a,b)=>(b.job.posted||'').localeCompare(a.job.posted||'')),
      rec: L.jobsRec(), pass: L.jobsPass().sort((a,b)=>b.score-a.score), fav: L.jobs().filter(v=>v.fav)
    };
    const list = groups[tab].filter(v =>
      (!filter.kw || (v.co.name + v.job.title).toLowerCase().includes(filter.kw.trim().toLowerCase())) &&
      ['type','city','dir'].every(k=>!filter[k] || v.job[k]===filter[k]) && (!filter.today||v.isNew));
    const select = (key, label) => html`<select class="sel" aria-label=${label} value=${filter[key]} onChange=${e=>set(key)(e.target.value)}>
      <option value="">${label}</option>${Array.from(new Set(all.map(v=>v.job[key]).filter(Boolean))).map(v=>html`<option value=${v}>${v}</option>`)}
    </select>`;
    return html`<${Page}>
      <${PageHead} title="浏览职位"><${Btn} on=${()=>JP.go('/s/jobs')}>返回求职目标<//><${Btn} k="p" on=${()=>edit(null)}>手动设置目标<//><//>
      <${Tabs} v=${tab} items=${[['all','全部在招'],['rec','推荐'],['pass','符合硬性条件'],['fav','收藏']].map(([k,t])=>({k,t,n:groups[k].length}))}
        on=${k=>{setLimit(20);JP.go('/s/jobs?tab='+k,true)}} />
      <div class="row wrap mt16 jp-job-filters">
        <div class="grow"><${Input} v=${filter.kw} set=${set('kw')} ph="搜索公司或职位" /></div>
        ${select('type','校招和实习')}${select('city','全部城市')}${select('dir','全部方向')}
        <button class=${cls('fchip',filter.today&&'on')} onClick=${()=>set('today')(!filter.today)}>今天新发布</button>
        <span class="sm mut">${list.length} 个职位</span>
      </div>
      <div class="mt16">${list.slice(0,limit).map(v=>html`<${JobCard} key=${v.job.id} v=${v} />`)}
        ${!list.length && html`<${Empty} ic="magnifying-glass" t="没有符合条件的职位" sub="试试放宽筛选条件。" />`}
        ${list.length>limit&&html`<${Btn} on=${()=>setLimit(limit+20)}>加载更多岗位<//>`}
      </div>
    <//>`;
  };
  const Jobs = ({ q = {} }) => {
    const [store, setStore] = useState(loadGoals), [open, setOpen] = useState(true), [draft, setDraft] = useState(baseDraft), [input, setInput] = useState(''), [stage, setStage] = useState(3), [expanded, setExpanded] = useState(null), [kw, setKw] = useState(''), [limit, setLimit] = useState(12), [growthRead, setGrowthRead] = useState(false), end = JP.useRef();
    const [guide, setGuide] = useState(0);
    const growth = growthInfo(), first = !store.goals.length || location.hash.includes('onboarding=1');
    JP.useEffect(() => { if (end.current) end.current.scrollIntoView({ block: 'nearest' }); }, [draft.chat.length]);
    JP.useEffect(() => {
      const sync = () => {
        const next = loadGoals();
        setStore(next);
        setDraft(prev => prev.id && !prev.dirty ? (next.goals.find(g => g.id === prev.id) || baseDraft()) : prev);
      };
      window.addEventListener('jobpilot:goals', sync);
      return () => window.removeEventListener('jobpilot:goals', sync);
    }, []);
    const persist = fn => {
      const next = loadGoals();
      fn(next);
      writeGoals(next, 'classic');
    };
    const start = goal => { const n = goal ? copy(goal) : baseDraft(); n.talked = !!goal; setDraft(n); setOpen(true); setGrowthRead(!first); };
    const experiences = JP.S.exps.filter(e=>e.claims.some(c=>c.ok));
    const strengths = growth.items.filter(c=>c.level>=2).sort((a,b)=>b.level-a.level);
    const guideSteps = ['梳理经历','核对能力','明确意向','目标岗位','确认条件'];
    const prompts = [
      '我从「我的」读到 '+experiences.length+' 段有已确认描述的经历。想重点展示哪一段？也可以直接描述求职目标。',
      '成长画像中有 '+growth.evidence+' 条证据。希望优先匹配哪些已有能力？',
      '你想在哪里工作？是实习、校招还是社招？可以一起说说薪资和作息。',
      '你希望做什么岗位？可以参考成长页的推荐方向，也可以输入其他方向。',
      '核对下面的筛选条件，继续输入可以调整。'
    ];
    const record = (text, step, focus) => {
      const next={...draft,dirty:true,chat:draft.chat.concat({who:'me',text})};
      if(focus) next.focus=focus;
      setDraft(next); setGuide(step); setInput('');
    };
    const send = (text, existing) => { if (!text.trim()) return; if(first && !existing && guide<2 && /做过|参与过|负责过|擅长|熟悉|掌握/.test(text) && !/想找|应聘|求职|校招|社招/.test(text)){
        const skill=strengths.find(c=>text.includes(c.name));
        if(guide===1 && skill){
          setDraft({...draft,dirty:true,tags:draft.tags.filter(t=>t.key!=='focus').concat(tag('focus','优先 '+skill.name,'soft',skill.key,'成长画像 L'+skill.level)),chat:draft.chat.concat({who:'me',text})});setInput('');setGuide(2);
        } else record(text,guide+1,experiences.find(e=>text.includes(e.name))?.id||draft.focus);
        return;
      }
      if(first && !existing && guide<2 && !/校招|社招|实习|求职|想找|城市|招聘|开发|经理|设计|分析|算法|测试|后端|前端/.test(text) && !draft.tags.length){
        record(text,guide+1); return;
      }
      const next = existing ? parseGoal(draft, text, true) : goalDraft(text, draft); if(first){
        const has=k=>next.tags.some(t=>t.key===k);
        setGuide(!has('cities')||!has('type')?2:!has('direction')?3:4);
      }
      if (growthRead && /能力|成长|适合我|匹配我/.test(text)) next.chat.push({ who: 'ai', text: '已读取成长分析：' + growth.evidence + ' 条能力证据；当前推荐方向为' + growth.directions.map(x => x.t).join('、') + '。能力标签会按岗位要求逐项对照，确认后才纳入筛选。' }); setDraft(next); setInput(''); };
    const save = () => {
      const candidate = input.trim() ? goalDraft(input, draft) : draft;
      if(input.trim()) { setDraft(candidate); setInput(''); }
      if (missingGoalFields(candidate).length) {
        const message = goalIssues(candidate).join(' ') + '请在下方补充，我会接着整理这套目标。';
        setDraft({...candidate, chat:candidate.chat.concat({who:'ai',text:message})}); return;
      }
      const next = saveGoal(candidate, 'classic');
      if (next) { setDraft(next); setKw(''); setStage(3); setLimit(12); if (q.onboarding) JP.go('/s/jobs',true); }
    };
    const edit = goal => JP.modal(GoalForm, { goal, onSaved: saved => {
      setDraft(saved); setInput(''); setKw(''); setStage(3); setExpanded(null); setLimit(12);
      if (q.tab || q.onboarding) JP.go('/s/jobs',true);
    }});
    if (['all','rec','pass','fav'].includes(q.tab)) return html`<${Browser} tab=${q.tab} edit=${edit} />`;
    const active = store.goals.filter(g => store.active.includes(g.id));
    const steps = stagesFor(active, growth.items);
    const selected = steps[stage], list = selected.filter(x => !kw || (x.v.co.name + x.v.job.title).includes(kw)).sort(byScore);
    const toggleTag = (id, key) => persist(s => { const g = s.goals.find(x => x.id === id); const t = g.tags.find(x => x.key === key); t.enabled = !t.enabled; g.version++; g.at = JP.stamp(); s.history.unshift(copy(g)); s.history = s.history.slice(0, 30); });
    const labels = ['已收录原始岗位', '符合硬性条件', '符合软偏好推荐', '匹配个人能力目标'];
    const rules = [active.map(g => g.tags.filter(t => t.enabled && ['hard', 'scope'].includes(t.kind)).map(t => t.label).join('、')).join('；或 '), '按已知软偏好匹配至少一半；未知信息保留并标注', '读取成长画像，逐项取关联能力最高等级，L0 计 0 分、L1 计半分、L2 及以上计 1 分，平均达到 50%；未勾选能力标签的目标不额外限制'];
    const visit = v => { const id = v.app ? v.app.id : A.startApp(v.job.id); JP.go('/s/apps/' + id); };
    return html`<div class="jg-shell"><header class="jg-header"><div class="row">${!open && !first ? html`<${Btn} ic="sparkle" on=${() => draft.talked || draft.dirty ? setOpen(true) : start(active[0] || store.goals[0])}>编辑求职目标<//>` : null}<div><p>岗位检索 / 按你的目标持续筛选</p><h1>让合适的机会，找到你</h1></div></div><div class="row wrap">
      <${Btn} on=${()=>JP.go('/s/jobs?tab=all')}>浏览职位<//>
      <${Btn} on=${()=>JP.go('/s/jobs?tab=fav')}>收藏<//>
      <${Btn} k="p" on=${()=>edit(draft.dirty || draft.id ? draft : null)}>手动设置目标<//>
    </div></header><div class=${first?"jg-body jg-first":"jg-body"}>
      ${open || first ? html`<aside class="jg-agent"><header><span class="jg-agent-icon"><${Ic} n="sparkle" /></span><div><b>求职目标 Agent</b><small>${first ? '首次使用 · 先完成目标设置' : '对话更新目标，保留每次设置'}</small></div>${!first ? html`<button aria-label="收起目标 Agent" class="ibtn" onClick=${() => setOpen(false)}><${Ic} n="sidebar-simple" /></button>` : null}</header>${!first ? html`<div class="jg-agent-targets"><select aria-label="切换对话目标" value=${draft.id || ''} onChange=${e => start(store.goals.find(g => g.id === e.target.value))}><option value="">新建一套目标</option>${store.goals.map(g => html`<option value=${g.id}>${g.name} · v${g.version}</option>`)}</select><button class="lnk" onClick=${() => start(null)}>新增目标</button></div>` : null} ${first ? html`<div class="jg-guide">${guideSteps.map((t,i)=>html`<button class=${guide===i?'current':''} onClick=${()=>setGuide(i)}>${i+1}　${t}</button>`)}</div>` : null}
      <div class="jg-chat"><div class="jg-ai">${first ? '我会结合「我的」和「成长」里的资料，帮你整理第一套求职目标。' : '可以修改已有目标，也可以新增另一套。多套目标可同时启用，符合任意一套的岗位都会留下。'}</div>${growthRead ? html`<div class="jg-growth"><b>已读取成长分析</b><p>${growth.evidence} 条能力证据 · ${growth.directions.map(r => r.t).join(' / ')}</p><button onClick=${() => send('希望推荐匹配我当前能力和成长目标的岗位')}>加入能力匹配条件</button></div>` : null}${draft.chat.map(m => html`<div class=${m.who === 'me' ? 'jg-user' : 'jg-ai'}>${m.text}</div>`)} ${first ? html`<div class="jg-ai">${prompts[guide]}</div><div class="chips">
      ${guide===0?experiences.slice(0,4).map(e=>html`<button class="jg-suggestion" onClick=${()=>record('重点展示'+e.name,1,e.id)}>${e.name}</button>`):null}
      ${guide===1?strengths.filter(c=>!draft.focus||experiences.find(e=>e.id===draft.focus)?.claims.some(x=>x.ok&&x.tags.includes(c.key))).map(c=>html`<button class="jg-suggestion" onClick=${()=>{
        const next={...draft,dirty:true,tags:draft.tags.filter(t=>t.key!=='focus').concat(tag('focus','优先 '+c.name,'soft',c.key,'成长画像 L'+c.level)),chat:draft.chat.concat({who:'me',text:'优先 '+c.name})};setDraft(next);setGuide(2);
      }}>${c.name} · L${c.level}</button>`):null}
      ${guide===2?html`<span class="sm mut">${JP.S.profile.want.cities.join(' / ') || '城市不限'} · ${JP.S.profile.want.type}</span><button class="jg-suggestion" onClick=${()=>send((JP.S.profile.want.cities.join('、') || '城市不限')+' '+JP.S.profile.want.type)}>沿用城市和求职类型</button>`:null}
      ${guide===3?growth.directions.slice(0,3).map(d=>html`<button class="jg-suggestion" onClick=${()=>send(d.t)}>${d.t}</button>`):null}
      ${guide<2?html`<button class="lnk" onClick=${()=>record('暂时跳过',guide+1)}>暂时跳过</button>`:null}</div>`:null}
      ${!draft.chat.length ? html`<button class="jg-suggestion" onClick=${() => send('沿用资料中的意向：' + JP.S.profile.want.dir + '、' + JP.S.profile.want.type + '，城市为' + JP.S.profile.want.cities.join('、'), true)}>导入求职意向</button>` : null}${draft.tags.length && draft.dirty && (!first || guide>=2) ? html`<section class="jg-draft"><b>待确认的条件</b>${draft.questions && draft.questions.length ? html`<p class="sm" style="color:var(--coral-ink)">${draft.questions.join(' ')}</p>` : null}${draft.notes && draft.notes.length ? html`<p class="sm mut">未参与自动筛选的备注：${draft.notes.join('；')}</p>` : null}${['scope', 'hard', 'soft', 'ability'].filter(k=>draft.tags.some(t=>t.kind===k)).map(k => html`<div class="mt8"><small>${{ scope: '搜索范围', hard: '硬性条件', soft: '软性偏好', ability: '个人能力' }[k]}</small><div class="chips mt4">${draft.tags.filter(t => t.kind === k).map(t => html`<span class="tag plain">${t.label}<button aria-label=${'删除条件 '+t.label} onClick=${()=>setDraft({...draft,dirty:true,tags:draft.tags.filter(x=>x.key!==t.key),questions:[]})}>×</button></span>`)}</div></div>`)}<${Btn} k="p" on=${save}>保存目标<//></section>` : null}${draft.id && !draft.dirty ? html`<div class="jg-growth">已保存 · ${draft.name}　继续输入可修改条件。</div>` : null}<div ref=${end}></div></div><form class="jg-compose" onSubmit=${e => { e.preventDefault(); send(input); }}><textarea aria-label="求职目标对话" placeholder="输入岗位方向、求职类型、意向城市或其他偏好…" rows="3" value=${input} onInput=${e => setInput(e.target.value)}></textarea><div><small>保存后生效</small><button type="submit" disabled=${!input.trim()} aria-label="发送目标要求"><${Ic} n="arrow-up" /></button></div></form></aside>` : null}
      ${!first ? html`<main class="jg-results"><section class="jg-filter"><div class="row"><div><h2>我的岗位筛选条件</h2><p>多套目标取并集，每套内部逐层核对；取消标签即可暂时放宽条件。</p></div><span class="sp"></span><${Btn} s="s" on=${() => start(null)}>新增目标<//></div>${store.goals.map(g => html`<div class=${'jg-goal ' + (!store.active.includes(g.id) ? 'off' : '')}><div class="jg-goal-title"><label><input type="checkbox" checked=${store.active.includes(g.id)} onChange=${e => persist(s => { s.active = e.target.checked ? s.active.concat(g.id) : s.active.filter(id => id !== g.id); })} /><b>${g.name}</b></label><small>v${g.version} · ${JP.fmt.ago(g.at)}</small><button onClick=${()=>edit(g)}>编辑条件</button><button onClick=${() => start(g)}>对话修改</button></div><div class="jg-tags">${g.tags.map(t => html`<label class=${'jg-chip ' + t.kind} title=${t.source}><input type="checkbox" checked=${t.enabled} disabled=${!store.active.includes(g.id)} onChange=${() => toggleTag(g.id, t.key)} /><span>${t.label}</span><small>${{ scope: '范围', hard: '硬性', soft: '偏好', ability: '成长' }[t.kind]}</small></label><button class="lnk" aria-label=${'移除筛选条件 '+t.label} onClick=${()=>persist(s=>{const target=s.goals.find(x=>x.id===g.id);target.tags=target.tags.filter(x=>x.key!==t.key);target.version++;})}>×</button>`)}</div></div>`)}<div class="jg-pipeline">${steps.map((xs, i) => html`${i ? html`<button class="jg-edge" onClick=${()=>{setStage(i);setExpanded(expanded===i?null:i);setLimit(12);}}><small>${['核对范围与资格', '按偏好筛选', '对照成长画像'][i - 1]}</small><${Ic} n="arrow-right" /></button>` : null}<button class=${'jg-step ' + (stage === i ? 'on' : '')} onClick=${() => { setStage(i); setExpanded(expanded === i ? null : i); setLimit(12); }}><span>${labels[i]}</span><b>${xs.length}</b><small>${expanded === i ? '收起依据' : '展开依据'}</small></button>`)}</div>${expanded !== null ? html`<div class="jg-explanation"><b>${labels[expanded]} · ${steps[expanded].length} 个</b><p>${expanded === 0 ? '包含所有仍在招聘且未过截止日期的岗位。' : rules[expanded - 1]}</p>
      ${expanded>0?active.map(g=>{
        const tags=g.tags.filter(t=>[['scope','hard'],['soft'],['ability']][expanded-1].includes(t.kind));
        const rows=steps[expanded-1].filter(x=>x.matches.some(m=>m.goal.id===g.id&&(expanded===1||m.result.hard&&(expanded===2||m.result.soft))));
        const kept=rows.filter(x=>x.matches.find(m=>m.goal.id===g.id).result[['hard','soft','ability'][expanded-1]]);
        return html`<section class="jg-reason"><b>${g.name} · ${rows.length} → ${kept.length}</b>
        <div class="chips mt8">${tags.map(t=>html`<label class="tag plain"><input type="checkbox" checked=${t.enabled} onChange=${()=>toggleTag(g.id,t.key)}/>${t.label} · ${t.source}</label>`)}
        ${!tags.length&&expanded===3?html`<span class="sm mut">当前能力画像仅参与排序。启用后，这套目标将保留画像匹配度达到 50% 的岗位。</span><button class="jg-suggestion" onClick=${()=>persist(s=>{const goal=s.goals.find(o=>o.id===g.id);goal.tags.push(tag('ability','画像匹配 ≥ 50%','ability',.5,'成长 · 专业能力画像'));goal.version++; goal.at=JP.stamp();s.history.unshift(copy(goal));})}>启用画像筛选</button>`:null}
        ${!tags.length&&expanded!==3?'未设置，全部保留':''}</div>
        ${expanded===3?html`<p>成长 · 专业能力画像　${growth.evidence} 条证据　推荐方向 · ${growth.directions.map(d=>d.t).join(' / ')}</p>
        ${rows.map(x=>html`<details><summary>${x.v.co.name} · ${x.v.job.title}　${x.matches.find(m=>m.goal.id===g.id).result.match}% · ${kept.includes(x)?'保留':'未通过'}</summary>
        ${x.v.job.reqs.map(r=>html`<p>${r.text} → ${L.keysOf(r.key).map(k=>{const c=growth.items.find(o=>o.key===k);return c?c.name+' L'+c.level+'（'+c.evidence.length+' 条证据）':'暂无证据'}).join(' / ')}</p>`)}</details>`)}
        `:null}</section>`;
      }):null}
      ${expanded === 1 ? html`<p>未知的硬性条件暂不视为符合；没有勾选的标签不参与本轮判断。</p>` : expanded === 2 ? html`<p>带教、薪资或作息未披露时标为待核实，不把未知当作不符。</p>` : null}</div>` : null}</section><section class="jg-list"><div class="jg-listhead"><div><h2>${labels[stage]}</h2><p>${active.length ? active.length + ' 套目标已启用，共 ' + selected.length + ' 个岗位' : '请至少勾选一套目标'}</p></div><div style="width:220px"><${Input} v=${kw} set=${v => { setKw(v); setLimit(12); }} ph="搜索公司或岗位名称" /></div></div>${list.slice(0, limit).map(({ v, matches }) => { const valid = matches.filter(m => stage === 0 || m.result.hard && (stage < 2 || m.result.soft) && (stage < 3 || m.result.ability)), names = valid.map(m => m.goal.name), pending = Array.from(new Set(valid.flatMap(m => m.result.pending))); return html`<article class="jg-job"><div class="row top"><${Logo} co=${v.job.co} /><div class="grow"><button class="jg-jobname" onClick=${() => JP.go('/s/jobs/' + v.job.id)}>${v.co.name} · ${v.job.short || v.job.title}</button><p class="sm mut">${v.job.city} · ${L.payText(v.job)} · ${v.job.type} · ${v.job.srcName}</p></div><button class="ibtn" aria-label="收藏岗位" onClick=${() => A.fav(v.job.id)}><${Ic} n=${v.fav ? 'star-fill' : 'star'} /></button></div><div class="jg-jd"><b>JD 要求</b><ul>${v.job.reqs.slice(0, 3).map(r => html`<li>${r.text}</li>`)}</ul></div><div class="chips"><span class="tag mint">${stage === 0 ? '原始岗位 · 尚未核对条件' : '符合：' + (names.join(' / ') || '当前浏览范围')}</span>${pending.length ? html`<span class="tag dash">待核实：${pending.join('、')}</span>` : null}</div><div class="jg-jobfooter"><span>${v.sum.ok} 条要求有材料证明 · ${JP.fmt.md(v.job.dl)} 截止</span><div class="row"><${Btn} s="s" on=${() => JP.go('/s/jobs/' + v.job.id)}>完整 JD<//><${Btn} s="s" k="p" dis=${!v.app && !v.pass} title=${!v.app && !v.pass ? '硬性条件不符，请查看完整 JD' : ''} on=${() => visit(v)}>${v.app ? '打开投递工作区' : '进入投递准备'}<//></div></div></article>`; })}${!list.length ? html`<${Empty} ic="magnifying-glass" t=${active.length ? '这一层暂时没有符合条件的岗位' : '尚未启用目标'} sub="可切换上游阶段查看，或取消部分条件后重新筛选。" />` : null}${list.length > limit ? html`<${Btn} on=${() => setLimit(limit + 12)}>加载更多岗位<//>` : null}</section></main>`:null}</div></div>`;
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
      ${st === '已投递' || st === '准备中' ? html`<div class="banner sky"><${Ic} n="info" />这个职位你${st === '准备中' ? '正在准备' : '已经投了'}，现在是「${L.appInfo(v.app).label}」。<${Btn} s="s" on=${() => JP.go('/s/apps/' + v.app.id)}>查看投递<//></div>` : null}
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
            <ol class="mt12">${v.rows.map((r, i) => html`<li class="mrow"><span class="mono mut">${i + 1}</span><div class="grow"><p>${r.req.text}</p>${r.hit[0] ? html`<p class="sm mut">${r.hit[0].expName}：${JP.cut(r.hit[0].text, 34)}${r.hit[0].src ? html` <a class="srcl" onClick=${() => JP.showSrc(r.hit[0].id)}>查看材料</a>` : null}</p>` : html`<p class="sm mut">没有找到相关经历</p>`}</div><${Ev} s=${r.st} /></li>`)}</ol></div>
          <div class="card pad"><h3 class="b" style="font-size:15px">硬性条件</h3><${JP.UI.HardList} rows=${v.hard} you=${true} /></div>
          ${v.hits.length || v.gaps.length || v.unk.length || mine.length ? html`<div class="card pad"><h3 class="b" style="font-size:15px">和你的要求比</h3><${Kv} rows=${[v.hits.length ? ['对上了', v.hits.join('、')] : null, v.gaps.length ? ['没对上', v.gaps.join('、')] : null, v.unk.length ? ['不清楚', v.unk.join('、')] : null, mine.length ? ['自己对照', mine.map(p => p.t).join('、')] : null]} /></div>` : null}
        </aside>
      </div>
    <//>`;
  };

  JP.page('s/jobs/:id', JobDetail, { ctx: p => { const j = L.job(p.id); return { key: 'job:' + p.id, jobId: p.id, label: j ? L.jobName(j) : '', sug: ['这个职位适合我吗', '这家公司加班多吗', '开始准备投递'] }; } });
  JP.page('s/jobs', Jobs, { ctx: () => ({ key: 'jobs', label: '', sug: ['设置作息偏好', '设置意向城市', '有没有新职位'], hello: '说说你想找什么样的职位' }) });

  /* 这一页的助手技能 */
  JP.skill({ id: 'job.prefGuide', side: 's', when: c => c.key === 'jobs', m: /^(设置意向城市|设置作息偏好)$/, run: (ctx, text) => ({
    steps: [], done: () => ({ text: text === '设置意向城市'
      ? '你想在哪些城市工作？输入「只看」加上城市名，可填写多个城市。'
      : '你对工作时间有什么要求？例如，输入「不考虑大小周」后，标注大小周的职位会排在后面。' })
  }) });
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
