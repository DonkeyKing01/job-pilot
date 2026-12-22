/* Pilo 的偏好、任务规则与运行环境。数据均按当前身份读取。 */
(function () {
  'use strict';
  const JP = window.JP, {html, UI, useState} = JP;
  const modes = {
    auto: ['直接执行', 'Pilo 可以直接开始这项任务。'],
    request: ['明确要求后执行', '只有你明确提出这项任务时，Pilo 才会开始。'],
    ask: ['执行前询问', 'Pilo 先说明要做的事，等你同意后开始。'],
    manual: ['交给本人', '这项任务由你手动操作。']
  };
  const confirmText = () => JP.me.side === 's'
    ? '正式投递、外发材料和接受 Offer 仍需你确认。'
    : '发布职位、转交候选人、外发通知和录用决定仍需本人确认。';
  const Row = props => html`<${UI.SettingsRow} ...${props}/>`;
  const Head = ({title,children}) => html`<div class="wset-subhead"><h3>${title}</h3>${children}</div>`;
  const Personalize = ({prefs,onChange}) => {
    const H = JP.Hire, saved = H.data().instructions || '', [text,setText] = useState(saved);
    const personal = JP.me.side === 's', memory = personal && H.pref();
    const changed = saved !== text.trim();
    return html`
      <${Head} title="Pilo 自定义偏好"/>
      <textarea class="pilo-instructions" aria-label="Pilo 自定义偏好" rows="4" maxLength="400" value=${text}
        onInput=${e => setText(e.target.value)}
        placeholder=${personal ? '例如，修改简历时把项目成果放在前面，保留技术细节。' : '例如，先列出候选人的项目证据，再列出面试要核实的问题。'}></textarea>
      <div class="pilo-setting-actions">
        <span class="pilo-setting-note">原型仅保存偏好文字</span>
        ${changed && html`<button type="button" onClick=${()=>setText(saved)}>取消</button>`}
        <button type="button" class="pilo-save" disabled=${!changed} onClick=${()=>{H.instruct(text.trim());setText(text.trim());}}>
          ${changed ? '保存偏好' : saved ? '已保存' : '保存偏好'}
        </button>
      </div>
      ${personal && html`<${Head} title="长期记忆"/>
        <${Row} title="循迹小车项目" detail="下次更新机器人研发岗简历时，优先展示这项经历。">
          <div class="pilo-setting-actions">
            <select aria-label="循迹小车的简历重点" value=${memory || ''} onChange=${e=>H.saveMemory(e.target.value||null)}>
              <option value="">每次询问</option><option value="建模">建模</option><option value="调试">调试</option>
            </select>
            ${memory && html`<button type="button" onClick=${()=>H.saveMemory(null)}>清除</button>`}
          </div>
        <//>`}
      <${Head} title="对话"/>
      <${Row} title="示例输入" detail="在 Pilo 主对话中显示常用任务。">
        <${UI.Sw} label="示例输入" on=${prefs.showExamples!==false} set=${showExamples=>onChange({showExamples})}/>
      <//>`;
  };

  // 在设置页内编辑，避免工作台的设置层覆盖确认弹窗。
  const RuleForm = ({choices,initial,mode,onCancel}) => {
    const [title,setTitle] = useState(initial), [value,setValue] = useState(mode||'ask');
    const editing = !!mode;
    return html`<form class="pilo-rule-form" aria-label=${editing?'编辑规则':'添加规则'}
        onSubmit=${e=>{e.preventDefault();JP.Hire.setRule(title,value);onCancel();}}>
      <label>当 Pilo 要执行
        <select value=${title} disabled=${editing} onChange=${e=>setTitle(e.target.value)}>
          ${choices.map(t=>html`<option key=${t} value=${t}>${t}</option>`)}
        </select>
      </label>
      <label>处理方式
        <select value=${value} onChange=${e=>setValue(e.target.value)}>
          ${Object.entries(modes).map(([id,[name]])=>html`<option key=${id} value=${id}>${name}</option>`)}
        </select>
      </label>
      <p class="pilo-setting-note">${modes[value][1]}</p>
      <div class="pilo-setting-actions">
        ${editing && html`<button type="button" class="pilo-delete" onClick=${()=>{JP.Hire.setRule(title,null);onCancel();}}>删除规则</button>`}
        <button type="button" onClick=${onCancel}>取消</button>
        <button class="pilo-save" type="submit">保存规则</button>
      </div>
    </form>`;
  };
  const Rules = () => {
    const H = JP.Hire, rules = H.rules(), [selected,edit] = useState('');
    const titles = Array.from(new Set(H.examples().map(x=>x[1])));
    const active = titles.filter(t=>modes[rules[t]]), unused = titles.filter(t=>!modes[rules[t]]);
    return html`
      <${Head} title="任务规则">
        ${unused.length>0 && !selected && html`<button type="button" onClick=${()=>edit(unused[0])}>添加规则</button>`}
      <//>
      ${selected && html`<${RuleForm} key=${selected} choices=${rules[selected]?[selected]:unused}
        initial=${selected} mode=${rules[selected]} onCancel=${()=>edit('')}/>`}
      ${active.concat(unused).map(title=>{
        const mode = modes[rules[title]];
        return html`<${Row} key=${title} title=${title}>
          <div class="pilo-setting-actions">
            <span class=${mode?'':'pilo-setting-note'}>${mode ? mode[0] : '未设置'}</span>
            <button type="button" aria-label=${(mode?'编辑规则，':'设置规则，')+title}
              onClick=${()=>edit(title)}>${mode?'编辑':'设置'}</button>
          </div>
        <//>`;
      })}
      <${Row} title="本人确认" detail=${confirmText()}/>
    `;
  };

  const Sandbox = ({onClose,onPilo}) => {
    const H = JP.Hire, d = H.data(), personal = JP.me.side==='s';
    const records = d.tasks.map(t=>({at:t.start,title:t.title}))
      .concat((JP.WorkLog?.list()||[]).filter(s=>s.hirePlan&&!s.archived).map(s=>({at:s.updated,title:s.title})))
      .sort((a,b)=>b.at-a.at);
    return html`
      <${Head} title="运行环境"/>
      <${Row} title="Managed Agent" detail="当前在本机演示任务调度与进度恢复。">
        <span class="pilo-setting-note">本地演示</span>
      <//>
      <${Row} title="后台运行" detail=${d.since ? '已暂停。恢复后从上次进度继续。' : '离开工作台后，已委托的任务继续运行。'}>
        <${UI.Sw} label="后台运行" on=${!d.since} set=${H.pause}/>
      <//>
      <${Head} title="访问范围"/>
      <${Row} title=${'当前身份 · '+JP.me.role} detail=${personal ? '按任务读取个人经历、简历、职位和面试记录。' : '按角色权限读取职位、候选人和面试记录。'}/>
      <${Row} title="任务隔离" detail=${personal?'按会话保留任务进度，简历改写保留原版。':'每项委托单独记录进度，按当前身份查看。'}/>
      <${Row} title="跨工作区访问前询问" detail="开启后，每次新委托都要单独授权。">
        <${UI.Sw} label="跨工作区访问前询问" on=${!!d.ask} set=${H.setAsk}/>
      <//>
      <${Head} title="运行记录"/>
      <${Row} title=${records.length ? records[0].title : '暂无委托'} detail=${records.length ? '最近任务 · 共 '+records.length+' 项委托' : ''}>
        ${records.length>0 && html`<div class="pilo-setting-actions"><button type="button"
          onClick=${()=>{if(onPilo)onPilo();else {onClose();H.open();}}}>查看最近任务</button></div>`}
      <//>`;
  };
  UI.PiloSettings = ({tab,prefs={},onChange,onClose,onPilo}) => {
    const Panel = {personalize:Personalize,rules:Rules,sandbox:Sandbox}[tab];
    return Panel && html`<div class="pilo-settings"><${Panel} key=${JP.me.id+tab} prefs=${prefs}
      onChange=${onChange} onClose=${onClose} onPilo=${onPilo}/></div>`;
  };
})();
