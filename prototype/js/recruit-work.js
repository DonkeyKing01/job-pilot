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
