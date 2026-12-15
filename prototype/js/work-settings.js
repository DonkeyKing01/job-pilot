/* 工作台偏好随视图保存。数据源和自动处理与传统设置共用业务状态。 */
(function () {
  'use strict';
  const JP = window.JP, {html, useState, useRef, useLayoutEffect, UI} = JP;
  const {Ic, Sw} = UI;
  const personalSections = [
    ['常规', 'gear-six'], ['数据源', 'link'], ['执行与授权', 'lock-key'], ['快捷键', null]
  ];
  const sources = [
    ['mail', 'envelope-simple', '仅读取招聘相关邮件，识别面试邀请和结果通知，并标明邮件来源。'],
    ['cal', 'calendar-dots', '把面试写入日历，检查面试时间与个人安排是否冲突。'],
    ['repo', 'git-branch', '读取设计文档、提交记录和测试结果，作为项目经历的材料。']
  ];
  const rules = [
    ['refresh', '刷新投递进度', '定时查看企业同步的状态和邮箱里的通知。'],
    ['mail', '识别邮件里的面试邀请和结果', '把识别到的通知放入待办，等你确认。'],
    ['search', '搜索新职位', '每天按求职意向搜索，核对硬性条件后更新推荐。']
  ];
  const approvals = [
    '投递和撤回投递', '发邮件、回复企业', '确认面试时间、申请改期',
    '同意或拒绝企业查看你的项目材料', '接受或放弃 Offer', '把新整理出的内容写进项目经历', '给简历定稿'
  ];
  const Row = ({title, detail, ic, children}) => html`
    <div class="wset-row">
      ${ic && html`<${Ic} n=${ic} c="m" />`}
      <div class="wset-copy"><b>${title}</b>${detail && html`<p>${detail}</p>`}</div>
      ${children}
    </div>`;

  UI.WorkSettings = function WorkSettings({prefs = {}, onChange, go, onClose}) {
    const [tab, select] = useState(0), back = useRef(null);
    const employer=JP.me.side==='e';
    const sections=employer?[personalSections[0],['招聘资料','folders'],['成员与权限','lock-key'],personalSections[3]]:personalSections;
    const {conns, auto} = JP.S, enterSend = prefs.enterSend !== false;
    const keys = [
      ['新对话', ['Ctrl', 'Shift', 'O']], ['展开或折叠侧边栏', ['Ctrl', 'B']],
      ['发送消息', enterSend ? ['Enter'] : ['Ctrl', 'Enter']],
      ['输入框换行', enterSend ? ['Shift', 'Enter'] : ['Enter']], ['关闭面板', ['Esc']]
    ];
    useLayoutEffect(() => {
      const previous = document.activeElement;
      back.current?.focus({preventScroll:true});
      return () => { if (previous?.isConnected) previous.focus({preventScroll:true}); };
    }, []);
    useLayoutEffect(() => {
      const close = e => {
        if (e.key !== 'Escape' || e.isComposing || JP.U.modal || JP.U.drawer) return;
        e.stopPropagation();
        onClose();
      };
      window.addEventListener('keydown', close, true);
      return () => window.removeEventListener('keydown', close, true);
    }, [onClose]);
    return html`<section class="wset-panel" aria-label="工作台设置">
      <aside class="wset-side">
        <button type="button" class="wset-back" ref=${back} onClick=${onClose}>
          <${Ic} n="arrow-left" c="m" />返回工作台
        </button>
        <nav class="wset-nav" aria-label="设置分类">
          ${sections.map(([label,ic],i) => html`
            <button type="button" key=${label} aria-current=${i===tab?'page':null} onClick=${()=>select(i)}>
              ${ic ? html`<${Ic} n=${ic} c="m" />` : html`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round">
                <rect x="2" y="5" width="20" height="14" rx="3"/>
                <path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8"/>
              </svg>`}
              ${label}
            </button>`)}
        </nav>
      </aside>
      <div class="wset-scroll" key=${tab}>
        <div class="wset-content">
          <h2>${sections[tab][0]}</h2>
          ${tab===0 && html`
            <${Row} title="按 Enter 发送" detail=${enterSend?'按 Shift + Enter 换行。':'按 Enter 换行，按 Ctrl + Enter 发送。'}>
              <${Sw} label="按 Enter 发送" on=${enterSend} set=${v=>onChange({enterSend:v})} />
            <//>
            <${Row} title="默认展开画布" detail="打开工作台时显示任务的执行流程。">
              <${Sw} label="默认展开画布" on=${prefs.showMap!==false} set=${v=>onChange({showMap:v})} />
            <//>`}
          ${employer&&tab===1&&html`
            <${Row} title="职位与候选人" detail="读取招聘团队维护的职位要求、投递简历和候选人授权的材料。"/>
            <${Row} title="面试方案与报告" detail="用人负责人确认面试题、复核报告并决定是否进入下一轮。"/>
            <${Row} title="人才库" detail="按求职者的公开范围展示资料。完整材料需经本人同意后查看。"/>`}
          ${employer&&tab===2&&html`
            ${JP.hiringMembers().map(r=>html`<${Row} title=${r.name+' · '+r.role+(r.id===JP.me.id?'（我）':'')} detail=${r.scope}/>`)}
            <${Row} title="AI 助手" detail="可整理招聘资料、核对依据、起草内容。发布职位、录用决定和对外发送均由对应负责人确认。"/>
            <${Row} title="对话记录" detail="成员分别保存自己的工作台对话，职位、候选人进度和面试记录由团队共享。"/>
            <button type="button" class="lnk mt16" onClick=${()=>go('/e/set')}>企业设置</button>`}
          ${!employer&&tab===1 && sources.map(([k,ic,detail])=>{
            const c=conns[k];
            return html`<${Row} key=${k} ic=${ic} title=${html`${c.name}<small>${c.on?'已连接 · '+c.acc:'未连接'}</small>`} detail=${detail}>
              <${Sw} label=${c.name} on=${c.on} set=${v=>JP.set(s=>{s.conns[k].on=v;})} />
            <//>`;
          })}
          ${!employer&&tab===2 && html`
            <div class="wset-subhead">
              <h3>自动处理</h3>
              <button type="button" onClick=${()=>JP.set(s=>{s.auto.paused=!s.auto.paused;})}>
                <${Ic} n=${auto.paused?'play':'pause'} c="s" />${auto.paused?'恢复自动处理':'全部暂停'}
              </button>
            </div>
            ${rules.map(([k,title,detail])=>html`<${Row} key=${k} title=${title} detail=${k==='mail'&&!conns.mail.on?'请先在「数据源」连接学校邮箱。':detail}>
              <${Sw} label=${title} on=${auto[k]&&!auto.paused} set=${v=>JP.set(s=>{s.auto[k]=v;if(v)s.auto.paused=false;})} />
            <//>`)}
            <div class="wset-subhead">
              <h3>始终需要你确认</h3>
              ${go && html`<button type="button" onClick=${()=>go('/s/resume?tab=ver')}>管理公开设置<${Ic} n="arrow-right" c="s" /></button>`}
            </div>
            <ul class="wset-approvals">${approvals.map(label=>html`<li key=${label}>${label}</li>`)}</ul>`}
          ${tab===3 && keys.map(([label,chord])=>html`<${Row} key=${label} title=${label}>
            <span class="wset-keys">${chord.map(k=>html`<kbd key=${k}>${k}</kbd>`)}</span>
          <//>`)}
        </div>
      </div>
    </section>`;
  };
})();
