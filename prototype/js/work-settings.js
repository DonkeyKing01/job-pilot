/* 工作台设置。个人资料和自动处理沿用传统界面的状态，应用偏好按角色保存。 */
(function(){
  'use strict';
  const JP=window.JP, {html, useState, useRef, useLayoutEffect, UI}=JP;
  const {Ic,Sw}=UI;
  const sources=[
    ['mail','envelope-simple','读取求职邮件，识别面试邀请和结果通知。'],
    ['cal','calendar-dots','把面试写入日历，检查时间冲突。'],
    ['repo','git-branch','读取项目文档、提交记录和测试结果。']
  ];
  const rules=[
    ['refresh','刷新投递进度','定期查看企业同步的状态和邮箱里的通知。'],
    ['mail','识别邮件里的面试邀请和结果','把收到的邀请和结果放入待办，等你确认。'],
    ['search','搜索新职位','按求职意向筛选职位，每天更新推荐。']
  ];
  const approvals=[
    '投递或撤回申请', '发送邮件、回复企业', '确认面试时间、申请改期',
    '同意或拒绝企业查看项目材料', '接受或放弃 Offer', '把新内容写入项目经历', '给简历定稿'
  ];

  // 与工作台的角色、数据源和招聘权限共用一份状态。
  const Row=UI.SettingsRow=({title, detail, ic, children})=>html`
    <div class="wset-row">
      ${ic&&html`<${Ic} n=${ic} c="m" />`}
      <div class="wset-copy"><b>${title}</b>${detail&&html`<p>${detail}</p>`}</div>
      ${children}
    </div>`;
  const Group=({title,children})=>html`<div class="wset-subhead"><h3>${title}</h3>${children}</div>`;
  const Link=({on,icon='arrow-up-right',label,children})=>html`
    <button class="wset-link" type="button" aria-label=${label} onClick=${on}>${children}<${Ic} n=${icon} c="s"/></button>`;
  const Value=({title,detail,value,edit})=>html`
    <${Row} title=${title} detail=${detail}>${edit?
      html`<${Link} on=${edit} label=${'编辑'+title+'，'+(value||'未填写')} icon="pencil-simple">${value||'未填写'}<//>`:
      html`<span class="wset-value">${value||'未填写'}</span>`}
    <//>`;

  // 侧栏和搜索共用同一份目录。只索引当前身份可用的设置。
  function catalog(employer) {
    return [
      ['账户',[
        ['account','账户','查看你的账户详情。',employer?'个人资料 姓名 企业 部门 身份 角色 负责范围 企业设置':'个人资料 姓名 身份 角色 电子邮箱 邮件 手机号码 现居城市 学校 专业 学历 教育经历 届别 求职意向'],
        ...(employer?[['team','成员与权限','查看招聘团队的职责分工和操作权限。','人员 职位发布 简历初筛 HR 通知 复筛 面试 负责人 Pilo 录用 企业设置 '+JP.S.ent.members.map(m=>m.name).join(' ')]]:[])
      ]],
      ['应用',[
        ['general','常规',employer?'设置消息的发送方式和工作台布局。':'设置消息的发送方式、工作台布局和自动处理范围。',
          '按 Enter 发送 回车 换行 默认展开画布 执行流程 '+(employer?'':['自动处理 全部暂停 恢复 始终需要你确认 审批 授权 公开设置',...rules.map(r=>r[1]),...approvals].join(' '))],
        ['appearance','外观','调整对话字号和侧边栏的显示方式。','文字 字体 大小 大号 小号 标准 折叠侧边栏 展开侧边栏'],
        ['notifications','通知','选择要在工作台接收的提醒。','任务完成提醒 待确认提醒 '+(employer?'面试评价提醒 面试提醒 通知模板':'')],
        ['keys','键盘快捷键','查看工作台的常用快捷键。','新对话 展开或折叠侧边栏 发送消息 输入框换行 关闭面板 Ctrl Shift Enter Esc']
      ]],
      ['Pilo',[
        ['personalize','个性化','管理 Pilo 的偏好和常用输入。','Pilo自定义偏好 示例输入 '+(employer?'':'长期记忆 循迹小车项目 建模 调试')],
        ['rules','自定义规则','决定 Pilo 在哪些操作前需要征求你的同意。','任务规则 添加规则 授权 投递 外发 直接执行 明确要求后执行 执行前询问 交给本人 本人确认 权限'],
        ['sandbox','云端沙箱','管理任务的后台运行和跨工作区访问。','云端托管 Managed Agent 运行环境 后台运行 访问范围 跨工作区访问前询问 运行记录 查看最近任务 任务隔离 暂停 恢复']
      ]],
      ['数据与隐私',[
        ['archive','已归档的对话','恢复对话后，可以在工作台继续交流。','聊天记录 历史会话 取消归档 恢复对话'],
        ['data','数据管理','查看本机保存的记录，导出当前身份的对话。','本地 存储 数据导出 导出数据 下载 对话记录 备份 导出JSON 隐私 '+(employer?'团队成员':'简历公开范围 公开设置 项目材料')]
      ]],
      ['集成',[
        employer?['sources','资料访问','查看当前角色有权访问的资料。','职位与候选人 招聘 面试方案与报告 简历 人才库']:
          ['sources','数据源','管理 Pilo 可以连接的外部账户。','外部连接 集成 学校邮箱 日历 代码仓库 Git 授权']
      ]]
    ];
  }
  const glyphs={
    account:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15.5 9.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M5.4 19.3a7.2 7.2 0 0 1 13.2 0',
    team:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2.5 20a7.5 7.5 0 0 1 15 0M17 4.5a4 4 0 0 1 0 7M18.4 14a7 7 0 0 1 3.3 6',
    general:'M14 3.8l2.5 1.4 2.5-.4 2 3.5-1.5 2.2v3L21 16l-2 3.4-2.6-.5-2.4 1.4-.7 1.7h-3.2L9 19.9l-2.2-1.3-2.4.5-2-3.4L4 13.5v-3L2.4 8l2-3.4 2.5.5L9 3.8 10 2h3.3zM15.4 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0',
    appearance:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
    notifications:'M18.5 9.5a6.5 6.5 0 0 0-13 0c0 4.5-2 5.6-2 7.5q0 1 1.2 1h14.6q1.2 0 1.2-1c0-1.9-2-3-2-7.5M9.5 20a2.8 2.8 0 0 0 5 0',
    keys:'M4.5 5h15a2.5 2.5 0 0 1 2.5 2.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16.5v-9A2.5 2.5 0 0 1 4.5 5M6 9h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M6 12h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M8 15h8',
    personalize:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M13 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    rules:'M4 4.5h16v15H4zM8 9l2 2 3-3M8 15h8',
    sandbox:'M7 19a5 5 0 0 1-1-9.9 6.3 6.3 0 0 1 12.5 1.3 4.3 4.3 0 0 1-.5 8.6H7Z',
    archive:'M4 8h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM3 4h18v4H3zM10 12h4',
    data:'M12 2L3.5 5.5v5.2c0 5 3.3 9.2 8.5 11.3 5.2-2.1 8.5-6.3 8.5-11.3V5.5z',
    sources:'M9.5 14.5l5-5M8 10l-3.5 3.5a4.2 4.2 0 1 0 6 6L14 16M10 8l3.5-3.5a4.2 4.2 0 0 1 6 6L16 14'
  };
  const Icon=({name})=>html`<svg class="wset-glyph" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d=${glyphs[name]}/></svg>`;

  function exportConversations() {
    const file={role:JP.me.id,exportedAt:new Date().toISOString(),pilo:JP.piloHistory(JP.me.id),sessions:JP.WorkLog.list(),tasks:JP.Hire.data().tasks};
    const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;
    link.download='JobPilot-'+file.role+'-'+file.exportedAt.slice(0,10)+'.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
  const Account=({employer,go,name})=>{
    const {profile,ent}=JP.S;
    const member=employer&&ent.members.find(r=>r.id===JP.me.id);
    const edit=()=>go('/s/resume?tab=me');
    return html`
      <${Group} title="详细信息"/>
      <${Value} title="姓名" detail=${employer?'团队成员看到的名字。':'显示在个人资料和简历中的名字。'} value=${name} edit=${!employer&&edit}/>
      <${Value} title="身份" detail="当前使用工作台的角色。" value=${JP.me.role}/>
      ${employer?html`
        <${Value} title="企业" detail="当前所属的招聘团队。" value=${JP.L.co(ent.co).name}/>
        <${Value} title="部门" value=${member?.dept}/>
        <${Group} title="工作权限"/>
        <${Row} title="负责范围" detail=${member?.scope}>
          <${Link} on=${()=>go('/e/set')}>企业设置<//>
        <//>`:html`
        <${Value} title="电子邮箱" detail="简历中用于联系你的邮箱。" value=${profile.mail} edit=${edit}/>
        <${Value} title="手机号码" detail="个人资料中保留的联系方式。" value=${profile.phone}/>
        <${Value} title="现居城市" value=${profile.city} edit=${edit}/>
        <${Group} title="教育与求职意向">
          <${Link} on=${edit}>编辑资料与意向<//>
        <//>
        <${Value} title="教育经历" detail=${profile.edu[0]?.major} value=${[profile.edu[0]?.school,profile.grad&&profile.grad+' 届',profile.deg].filter(Boolean).join(' · ')}/>
        <${Value} title="求职意向" detail=${profile.want.cities.join('、')} value=${[profile.want.dir,profile.want.type].filter(Boolean).join(' · ')}/>`}`;
  };
  const AutoTasks=({go})=>{
    const {auto,conns}=JP.S;
    return html`
      <${Group} title="自动处理">
        <button type="button" onClick=${()=>JP.set(s=>{s.auto.paused=!s.auto.paused;})}>
          <${Ic} n=${auto.paused?'play':'pause'} c="s"/>${auto.paused?'恢复自动处理':'全部暂停'}
        </button>
      <//>
      ${rules.map(([key,title,detail])=>html`<${Row} key=${key} title=${title} detail=${key==='mail'&&!conns.mail.on?'请先在「数据源」连接学校邮箱。':detail}>
        <${Sw} label=${title} on=${auto[key]&&!auto.paused} set=${v=>JP.set(s=>{s.auto[key]=v;if(v)s.auto.paused=false;})}/>
      <//>`)}
      <${Group} title="始终需要你确认">
        <${Link} on=${()=>go('/s/resume?tab=ver')}>管理公开设置<//>
      <//>
      <ul class="wset-approvals">${approvals.map(label=>html`<li key=${label}>${label}</li>`)}</ul>`;
  };
  const Sources=({employer,go})=>{
    if(employer)return html`<${Group} title="团队资料"/>
      ${[
        ['职位与候选人','查看职位要求、投递简历和候选人授权的材料。','/e/cands'],
        ['面试方案与报告','查看面试安排、问题和有权查阅的报告。','/e/iv'],
        ['人才库','按求职者的公开范围查看简历和项目材料。','/e/talent']
      ].map(([title,detail,url])=>html`<${Row} key=${title} title=${title} detail=${detail}>
        <${Link} label=${'查看'+title} on=${()=>go(url)}>查看<//>
      <//>`)}`;
    return html`<${Group} title="外部连接"/>
      ${sources.map(([key,ic,detail])=>{
        const c=JP.S.conns[key];
        return html`<${Row} key=${key} ic=${ic} title=${html`${c.name}<small>${c.on?c.acc:'未连接'}</small>`} detail=${detail}>
          <${Sw} label=${c.name} on=${c.on} set=${v=>JP.set(s=>{s.conns[key].on=v;})}/>
        <//>`;
      })}`;
  };

  UI.WorkSettings=function WorkSettings({prefs={},onChange,go,onClose,onPilo}) {
    const [tab,select]=useState('account'), [query,search]=useState('');
    const back=useRef(null), input=useRef(null), main=useRef(null), sidebar=useRef(null);
    const employer=JP.me.side==='e', name=employer?JP.me.name:JP.S.profile.name||JP.me.name;
    const enterSend=prefs.enterSend!==false;
    const groups=catalog(employer), all=groups.flatMap(([,items])=>items);
    const [,title,description]=all.find(([id])=>id===tab);
    const sessions=JP.WorkLog.list(), archived=sessions.filter(s=>s.archived);
    const key=query.trim().toLowerCase().replace(/\s+/g,'');
    const matches=text=>text.toLowerCase().replace(/\s+/g,'').includes(key);
    const results=all.filter(([,label,detail,terms])=>matches(label)||matches(detail)||matches(terms));
    const navigate=url=>{onClose();go(url);};
    const open=id=>{
      search('');
      select(id);
      main.current.scrollTop=0;
      main.current.focus({preventScroll:true});
    };
    const switchRow=(k,t,d,enabled=prefs[k]!==false)=>html`<${Row} title=${t} detail=${d}>
      <${Sw} label=${t} on=${enabled} set=${v=>onChange({[k]:v})}/>
    <//>`;
    const nav=([id,label,,terms])=>{
      const hint=key&&!matches(label)&&terms.split(' ').find(matches);
      return html`<button type="button" key=${id} aria-current=${id===tab?'page':null} onClick=${()=>open(id)}>
        <${Icon} name=${id}/><span>${label}${hint&&html`<small>${hint}</small>`}</span>
      </button>`;
    };
    useLayoutEffect(()=>{
      const previous=document.activeElement;
      back.current?.focus({preventScroll:true});
      return ()=>{if(previous?.isConnected)previous.focus({preventScroll:true});};
    },[]);
    useLayoutEffect(()=>{
      const shortcuts=e=>{
        if(e.isComposing||JP.U.modal||JP.U.drawer||JP.U.menu)return;
        if(e.key==='Escape'){
          e.preventDefault();e.stopPropagation();
          if(query){search('');input.current.focus();}
          else onClose();
        }
      };
      window.addEventListener('keydown',shortcuts,true);
      return ()=>window.removeEventListener('keydown',shortcuts,true);
    },[onClose,query]);
    useLayoutEffect(()=>{
      if(!key)sidebar.current?.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    },[tab,key]);

    function content(){
      switch(tab){
        case 'account':return html`<${Account} name=${name} employer=${employer} go=${navigate}/>`;
        case 'team':return html`
          <${Group} title=${JP.L.co(JP.S.ent.co).name}><${Link} on=${()=>navigate('/e/set')}>企业设置<//><//>
          ${JP.S.ent.members.map(r=>html`<${Row} key=${r.id} title=${r.name+(r.id===JP.me.id?'（我）':'')} detail=${r.scope}>
            <span class="wset-value">${r.dept} · ${r.role}</span>
          <//>`)}
          <${Group} title="权限范围"/>
          <${Row} title="Pilo" detail="可整理资料、核对依据和起草内容。职位发布、录用和对外通知由相应负责人确认。"/>
          <${Row} title="对话记录" detail="每位成员单独保存工作台对话。职位、候选人进度和面试记录由团队共享。"/>`;
        case 'general':return html`
          <${Group} title="工作台"/>
          ${switchRow('enterSend','按 Enter 发送',enterSend?'按 Shift + Enter 换行。':'按 Enter 换行，按 Ctrl + Enter 发送。')}
          ${switchRow('showMap','默认展开画布','打开对话时显示任务的执行流程。')}
          ${!employer&&html`<${AutoTasks} go=${navigate}/>`}`;
        case 'appearance':return html`
          <${Group} title="对话与布局"/>
          <${Row} title="对话字号" detail="调整消息正文的文字大小。">
            <label class="wset-select"><select aria-label="对话字号" value=${prefs.fontSize||'normal'} onChange=${e=>onChange({fontSize:e.target.value})}>
              <option value="small">小</option><option value="normal">标准</option><option value="large">大</option>
            </select><${Ic} n="caret-down" c="s"/></label>
          <//>
          ${switchRow('collapsed','折叠侧边栏','只保留导航图标，给对话和画布留出更多空间。',!!prefs.collapsed)}`;
        case 'notifications':return html`
          <${Group} title="工作台提醒"/>
          ${switchRow('notifyDone','任务完成提醒','Pilo 完成任务时显示提醒。')}
          ${switchRow('notifyAction','待确认提醒','任务需要你作出选择或授权时显示提醒。')}
          ${employer&&html`
            <${Group} title="招聘团队"><${Link} on=${()=>navigate('/e/set')}>通知模板<//><//>
            <${Row} title="面试评价提醒" detail=${'面试结束 '+JP.S.ent.sla.hours+' 小时后仍缺评价时，提醒面试官。'}>
              <${Sw} label="面试评价提醒" on=${JP.S.ent.sla.evalRemind} set=${v=>JP.A.entSet(e=>{e.sla.evalRemind=v;})}/>
            <//>`}`;
        case 'keys':return html`
          <${Group} title="工作台"/>
          ${[
            ['新对话',['Ctrl','Shift','O']],['展开或折叠侧边栏',['Ctrl','B']],
            ['发送消息',enterSend?['Enter']:['Ctrl','Enter']],
            ['输入框换行',enterSend?['Shift','Enter']:['Enter']],['关闭面板',['Esc']]
          ].map(([label,chord])=>html`<${Row} key=${label} title=${label}>
            <span class="wset-keys">${chord.map(k=>html`<kbd key=${k}>${k}</kbd>`)}</span>
          <//>`)}`;
        case 'personalize':
        case 'rules':
        case 'sandbox':return html`<${UI.PiloSettings} tab=${tab} prefs=${prefs} onChange=${onChange} onClose=${onClose} onPilo=${onPilo}/>`;
        case 'archive':return html`
          <${Group} title="已归档"><span class="wset-value">${archived.length} 条对话</span><//>
          ${!archived.length&&html`<p class="wset-empty">在侧边栏打开对话菜单，选择「归档」后，对话会保存在这里。</p>`}
          ${archived.map(s=>html`<${Row} key=${s.id} title=${s.title} detail=${s.turns.length+' 条提问'}>
            <button type="button" class="wset-button" aria-label=${'恢复对话 '+s.title} onClick=${()=>{
              if(JP.WorkLog.restore(s.id))JP.toast('对话已恢复');
            }}><${Ic} n="arrow-counter-clockwise" c="s"/>恢复</button>
          <//>`)}`;
        case 'data':return html`
          <${Group} title="对话记录"/>
          <${Row} title="本机对话" detail=${name+' · '+JP.me.role}>
            <span class="wset-value">${sessions.length} 条对话，其中 ${archived.length} 条已归档</span>
          <//>
          <${Row} title="导出数据" detail="下载当前身份的对话、已归档记录和 Pilo 任务，格式为 JSON。">
            <button type="button" class="wset-button" onClick=${exportConversations}><${Ic} n="download-simple" c="s"/>导出 JSON</button>
          <//>
          <${Group} title="资料访问"/>
          ${employer?html`<${Row} title="团队成员" detail="查看成员的操作权限和可访问的资料。">
            <${Link} icon="caret-right" on=${()=>open('team')}>成员与权限<//>
          <//>`:html`<${Row} title="简历公开范围" detail="管理企业可见的简历、经历和材料查看申请。">
            <${Link} on=${()=>navigate('/s/resume?tab=ver')}>管理公开设置<//>
          <//>`}`;
        case 'sources':return html`<${Sources} employer=${employer} go=${navigate}/>`;
      }
    }
    return html`<section class="wset-panel" role="dialog" aria-modal="true" aria-label="工作台设置">
      <aside class="wset-side">
        <div class="wset-tools">
          <button type="button" class="wset-back" ref=${back} onClick=${onClose}><${Ic} n="arrow-left" c="m"/>返回工作台</button>
          <div class="wset-search">
            <${Ic} n="magnifying-glass" c="s"/>
            <input ref=${input} aria-label="搜索设置" placeholder="搜索" value=${query}
              onInput=${e=>search(e.target.value)}
              onKeyDown=${e=>{if(e.key==='Enter'&&!e.isComposing&&key&&results.length)open(results[0][0]);}}/>
            ${query&&html`<button type="button" aria-label="清空搜索" onClick=${()=>{search('');input.current.focus();}}><${Ic} n="x" c="s"/></button>`}
          </div>
        </div>
        <nav ref=${sidebar} class="wset-nav" aria-label="设置分类">
          ${key?html`
            <section class="wset-group"><h3>搜索结果</h3>
              ${results.map(nav)}
              ${!results.length&&html`<p role="status">未找到匹配的设置</p>`}
            </section>`:html`
            <section class="wset-group wset-person">
              <h3>个人资料</h3>
              <button type="button" onClick=${()=>open('account')} aria-label=${'查看账户 '+name}>
                <span class="wset-avatar">${name[0]}</span><span>${name}</span><${Ic} n="arrow-up-right" c="s"/>
              </button>
            </section>
            ${groups.map(([section,items])=>html`<section class="wset-group" key=${section}><h3>${section}</h3>${items.map(nav)}</section>`)}
          `}
        </nav>
      </aside>
      <div class="wset-scroll" tabIndex="-1" ref=${main}>
        <div class="wset-content" key=${tab}>
          <h2>${title}</h2><p class="wset-intro">${description}</p>
          ${content()}
        </div>
      </div>
    </section>`;
  };
})();
