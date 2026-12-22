/* 招聘资料直接取自职位、候选人和面试数据。对话里的步骤保留执行时的摘要。 */
(function () {
  'use strict';
  const JP=window.JP, {html,UI,L,useState}=JP, {Ic,Btn}=UI;
  const sections=[['job','职位'],['cand','候选人'],['plan','面试方案'],['report','面试报告'],['talent','人才']];
  const list=kind=>{
    if(kind==='job')return JP.S.ent.jobs;
    if(kind==='talent')return L.talents();
    return JP.S.ent.cands.filter(c=>kind==='cand'||c.iv?.[kind]);
  };
  JP.RecruitLibrary={sections,list,describe:r=>JP.RecruitTasks.describe(r)};

  // Hire 的会话和传统候选人页共用同一份名单，按职位分别比较、分别交接。
  const HR = () => JP.me.id === 'hr';
  const jobName = job => job.short || job.title;
  const owner = job => L.who(job.mgr);
  const names = rows => rows.map(c => c.name).join('、');
  const groupJobs = rows => JP.S.ent.jobs.map(job => ({
    job, rows:rows.filter(c => c.jobId === job.id)
  })).filter(g => g.rows.length);
  const detail = id => JP.setView('classic', '/e/cands/' + id);
  const activeTask = id => {
    const task = JP.Hire?.active?.();
    return task?.type === 'hr' && [task.screen,task.groups,task.notice,task.drafts].some(ids=>ids?.includes(id)) ? task : null;
  };
  UI.HireReturn = ({id}) => {
    const task = activeTask(id);
    if (!task) return null;
    const left = task.notice?.includes(id) ? JP.RecruitTasks.state(task.notice, 'notice').waiting.length : 0;
    return html`<${Btn} s="s" ic="arrow-left" on=${() => JP.Hire.back()}>返回招聘任务${left ? ' · ' + left + ' 份通知待发' : ''}<//>`;
  };

  const sendForReview = (job, chosen) => {
    const ids = chosen.map(c => c.id);
    const eligible = () => HR() && ids.length && ids.every(id => {
      const c = L.cand(id);
      return c?.jobId === job.id && c.stage === 'screen' && L.job(c.jobId)?.mgr === job.mgr;
    });
    if (!eligible()) return JP.toast('名单已更新，请重新选择待初筛人选');
    const manager = owner(job);
    JP.confirm({
      title:'转交业务复筛', ok:'确认转交', body:jobName(job) + '\n' + names(chosen) + '\n复筛负责人　' + manager,
      on:() => {
        if (!eligible()) return JP.toast('名单已更新，请重新选择待初筛人选');
        ids.forEach(id => JP.A.candPass(id));
        JP.toast(names(chosen) + ' 已转交' + manager + '复筛');
      }
    });
  };

  const Handoff = ({job,rows}) => {
    const handed = JP.RecruitTasks.state(rows.map(c=>c.id)).handed;
    return handed.length ? html`<div class="hrq-record" role="status">
      <${Ic} n="check-circle" /><div class="grow"><b>已转交复筛</b>　${names(handed)}</div><span>复筛负责人　<b>${owner(job)}</b></span>
    </div>` : null;
  };

  const decision = (c,job) => {
    if (!HR() || c.stage !== 'screen') return html`<span class="hrq-status">${L.candTurn(c).t}</span>`;
    return html`<div class="hrq-actions">
      <${Btn} s="xs" on=${() => sendForReview(job,[c])}>转交复筛<//>
      <${Btn} s="xs" k="f" on=${() => JP.RUN.screenOut(c.id)}>淘汰<//>
    </div>`;
  };

  const CompareJob = ({job,rows,onClose}) => {
    const [ids,pick] = useState([]);
    const section = JP.useRef(null);
    JP.useLayoutEffect(() => {
      section.current?.scrollIntoView({block:'start'});
    }, [job.id]);
    const shortlist = rows.filter(c => c.stage === 'screen' && ids.includes(c.id));
    const matches = rows.map(c => L.candMatch(c));
    const toggle = (id,on) => pick(list => on ? list.concat(id) : list.filter(x=>x!==id));
    return html`<section class="hrq-compare" ref=${section}>
      <div class="hrq-head">
        <div class="grow"><b>${jobName(job)}</b><small>${rows.length} 位候选人 · 复筛负责人 ${owner(job)}</small></div>
        ${onClose && html`<${Btn} k="f" s="s" on=${onClose}>收起对比<//>`}
        ${HR() && rows.some(c => c.stage === 'screen') && html`<${Btn} s="s" k="p" dis=${!shortlist.length} on=${() => sendForReview(job,shortlist)}>转交复筛${shortlist.length ? ' · ' + shortlist.length : ''}<//>`}
      </div>
      <${Handoff} job=${job} rows=${rows} />
      <div class="hrq-scroll" tabindex="0" role="region" aria-label=${jobName(job)+'候选人对比'}>
        <table class="hrq-grid" style=${'min-width:'+(112 + rows.length*178)+'px'}>
          <thead><tr><th scope="col">候选人</th>${rows.map(c => html`<th key=${c.id} scope="col">
            <div class="hrq-name">
              ${HR() && c.stage === 'screen' ? html`<${UI.Chk} on=${ids.includes(c.id)} set=${v=>toggle(c.id,v)}>${c.name}<//>` : c.name}
              <button type="button" class="lnk" onClick=${()=>detail(c.id)}>简历</button>
            </div>
            <small>${c.sch} · ${c.deg}</small>
            ${c.stage !== 'screen' && html`<small>${L.candTurn(c).t}</small>`}
          </th>`)}</tr></thead>
          <tbody>
            <tr><th scope="row">硬性条件</th>${rows.map(c => {
              const check = c.hard.filter(h => !h.pass || h.ask);
              return html`<td>${check.length ? check.map(h=>h.k+(h.ask ? '待核实' : '不符')).join('、') : '符合'}</td>`;
            })}</tr>
            ${job.reqs.map((req,i) => html`<tr key=${req.id}>
              <th scope="row" title=${req.text}>${JP.SK[req.key] || req.text}${req.w===3&&html`<small>重点</small>`}</th>
              ${matches.map((match,k) => {
                const {hit,st} = match[i], h = hit[0];
                return html`<td key=${rows[k].id}><${UI.Ev} s=${st} />
                  ${h && html`<p>${h.text}</p>
                    <button type="button" class="hrq-source" title=${h.srcName || h.expName}
                      onClick=${()=>JP.showCandSrc(rows[k],h.e,h.b)}>${h.srcName || h.expName}</button>`}
                </td>`;
              })}
            </tr>`)}
            ${HR() && html`<tr><th scope="row">初筛决定</th>${rows.map(c=>html`<td>${decision(c,job)}</td>`)}</tr>`}
          </tbody>
        </table>
      </div>
    </section>`;
  };

  UI.HireCompare = ({ids}) => {
    const {all} = JP.RecruitTasks.state(ids);
    const [selected,setJob] = useState('');
    const groups = groupJobs(all), group = groups.find(g=>g.job.id===selected) || groups[0];
    if (!group) return html`<p class="hrq-empty">暂无可对比人选</p>`;
    return html`<div class="hrq">
      ${groups.length>1 && html`<${UI.Tabs} items=${groups.map(({job,rows})=>({k:job.id,t:jobName(job),n:rows.length}))} v=${group.job.id} on=${setJob} />`}
      <${CompareJob} key=${group.job.id} ...${group} />
    </div>`;
  };

  const ScreenGroup = ({job,rows,onCompare}) => {
    const [expanded,expand] = useState(false);
    const ids = rows.map(c=>c.id), waiting = rows.filter(c=>c.stage==='screen');
    if (expanded) return html`<${CompareJob} job=${job} rows=${rows} onClose=${()=>expand(false)} />`;
    return html`<section class="hrq-job">
      <div class="hrq-head"><div class="grow"><b>${jobName(job)}</b><small>${waiting.length} 人待初筛 · 复筛负责人 ${owner(job)}</small></div>
        ${rows.length>1 && html`<${Btn} s="s" on=${() => onCompare ? onCompare(ids) : expand(true)}>并排对比<//>`}
      </div>
        <${Handoff} job=${job} rows=${rows} />
        ${rows.map(c=>{
          const sum = L.matchSum(L.candMatch(c));
          return html`<div class="hrq-line" key=${c.id}>
            <button type="button" class="hrq-person wb-line" onClick=${()=>detail(c.id)}>
              <b>${c.name}</b><small>${c.sch} · ${c.deg}</small>
            </button>
            <span class="hrq-fit">${sum.ok} / ${sum.n} 项有材料</span>
            ${decision(c,job)}
          </div>`;
        })}
    </section>`;
  };

  const noticeTitle = c => c.stage === 'out' ? '结果通知' : c.pending?.next ? c.pending.next + '邀约' : c.sub === 'invite' || c.iv?.invite && !c.r2 ? 'AI 面试邀请' : '通过通知';
  const NoticeQueue = ({ids}) => {
    const {all,waiting,sent} = JP.RecruitTasks.state(ids,'notice');
    return html`<section class="hrq-job">
      <div class="hrq-head" role="status"><b class="grow">跟进通知</b><span>已发送 ${sent.length} / ${all.length}</span></div>
      ${all.map(c=>{
        const queued = waiting.includes(c), next = waiting[0]===c;
        const draft = c.stage==='out' ? c.out?.notice : c.pending;
        return html`<div class=${JP.cls('hrq-line',next&&'hrq-current')} key=${c.id}>
          <button type="button" class="hrq-person" onClick=${()=>detail(c.id)}>
            <b>${c.name} · ${noticeTitle(c)}</b>
            <small>${jobName(L.job(c.jobId))}${draft?.dl ? ' · '+JP.fmt.md(draft.dl)+'前完成' : ''}</small>
          </button>
          ${HR() && queued ? html`<${Btn} s="s" k=${next?'p':''} on=${()=>JP.RUN[c.sub==='invite'?'inviteModal':'noticeModal'](c.id)}>${next && sent.length?'继续核对':'查看草稿'}<//>` :
            html`<span class="hrq-status">${sent.includes(c)?'已发送':L.candTurn(c).t}</span>`}
        </div>`;
      })}
    </section>`;
  };
  UI.HireRecruit = ({ids,kind='screen',onCompare}) => {
    const {all} = JP.RecruitTasks.state(ids,kind);
    if (!all.length) return html`<p class="hrq-empty">${kind==='notice'?'暂无待发通知':'暂无待初筛简历'}</p>`;
    return html`<div class="hrq">
      ${kind==='notice' ? html`<${NoticeQueue} ids=${ids} />` :
        groupJobs(all).map(g=> html`<${ScreenGroup} key=${g.job.id} ...${g} onCompare=${onCompare} />`)}
    </div>`;
  };

  UI.RecruitRecord=({data,select})=>{
    const {kind,id}=data;
    const live=JP.RecruitTasks.describe(data);
    if(!live)return html`<p class="wb-empty">该记录已移除</p>`;
    const c=kind==='job'||kind==='talent'?null:L.cand(id);
    const rows=()=>{
      if(kind==='job')return L.job(id).reqs.map(r=>[JP.SK[r.key]||'任职要求',r.text]);
      if(kind==='cand')return L.candMatch(c).map(r=>[(JP.SK[r.req.key]||'岗位要求')+' · '+JP.EV[r.st].t,r.hit[0]?.text||r.req.text]);
      if(kind==='plan')return c.iv.plan.qs.map(r=>[JP.SK[r.key]||'面试问题',r.q]);
      if(kind==='report')return c.iv.report.items.map((r,i)=>['问题 '+(i+1),r.q]);
      const t=L.talent(id);
      if(L.talentSee(t)<2)return [['意向城市',t.cities.join('、')]];
      return [['意向城市',t.cities.join('、')],['技能',t.sk.map(s=>JP.SK[s.key]||s.key).join('、')]];
    };
    return html`<section class="wb-detail">
      <h3>${live.title}</h3><p class="wb-meta">${live.detail}</p>
      ${c&&html`<div class="wb-details-actions">
        ${kind!=='cand'&&html`<${Btn} s="s" on=${()=>select({kind:'cand',id})}>候选人<//>`}
        <${Btn} s="s" on=${()=>select({kind:'job',id:c.jobId})}>职位要求<//>
        ${['plan','report'].filter(k=>k!==kind&&c.iv?.[k]).map(k=>html`<${Btn} s="s" on=${()=>select({kind:k,id})}>${k==='plan'?'面试方案':'面试报告'}<//>`)}
      </div>`}
      ${rows().map(([label,text])=>html`<div class="mt16"><b class="sm">${label}</b><p class="sm mut mt4">${text}</p></div>`)}
    </section>`;
  };

  UI.RecruitResult=({turn,go,refresh})=>{
    const [expanded,expand]=useState(false),items=turn.items||[];
    if(!items.length)return null;
    if (HR() && (turn.title==='简历初筛' || turn.title==='通知草稿')) {
      const ids = (turn.refs || []).filter(r=>r.kind==='cand').map(r=>r.id);
      if (ids.length) return html`<div class="wb-recruit-list"><${UI.HireRecruit} ids=${ids} kind=${turn.title==='通知草稿'?'notice':'screen'} /></div>`;
    }
    const changed=refresh&&turn.refs.some(r=>r.sig!==JP.RecruitTasks.describe(r)?.sig);
    return html`<div class="wb-recruit-list">
      ${changed&&html`<div class="wb-recruit-update"><span>招聘资料已更新，以下为上次查询结果。</span>
        <button type="button" class="lnk" onClick=${refresh}>重新查询</button>
      </div>`}
      ${(expanded?items:items.slice(0,3)).map(x=>html`<button type="button" class="wb-line" onClick=${()=>go(x.url)}>
        <span class="grow"><b>${x.title}</b><small>${x.detail}</small></span>
        <${Ic} n="caret-right" c="s" />
      </button>`)}
      ${items.length>3&&html`<button class="lnk sm mt8" aria-expanded=${expanded} onClick=${()=>expand(!expanded)}>${expanded?'收起':'展开全部 '+items.length+' 项'}</button>`}
    </div>`;
  };
})();
