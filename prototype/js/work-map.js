/* 对话内执行图。只有已经实际返回的步骤与结果会进入历史。 */
(function () {
  'use strict';
  const JP = window.JP, {html, useState, useRef, useLayoutEffect, cls} = JP, {Ic} = JP.UI;
  const WID = 184, H = 72, GAP = 56, ROW = 194;
  function graph(turns, current, all) {
    const nodes=[], wires=[], ends={};
    let width=0, height=0;
    const visible = all ? turns : [current];
    visible.forEach((t, ri) => {
      const groups=[];
      const i = t ? turns.indexOf(t) : 0;
      const entries = [{k:'request',title:'第 '+(i+1)+' 轮 · 目标',text:t.prompt,at:t.at},...t.stepLogs];
      if (t && !t.busy) entries.push({k:'result',title:t.title||'处理结果',text:t.reply,brief:t.brief,refs:t.refs,at:t.ended,failed:t.status==='failed',stopped:t.status==='stopped',waiting:t.waiting});
      entries.forEach((entry,index)=>{
        if (!entry.parallel || !groups.length) groups.push([]);
        groups.at(-1).push({...entry,index,turn:t,id:(t?.id||'ghost')+'-'+index});
      });
      const depth = Math.max(...groups.map(g=>g.length));
      const mid = height + (all?ROW: H+(depth-1)*92)/2;
      let prev=[];
      const stride=WID+GAP;
      groups.forEach((group,col)=>{
        group.forEach((node,j)=>{
          node.x = col*stride+(all?38:0);
          node.y = mid+(j-(group.length-1)/2)*92-H/2;
          nodes.push(node);
          const from = prev.length===group.length?[prev[j]]:prev;
          from.filter(Boolean).forEach(a=>{
            const x=a.x+WID, y=a.y+H/2, xx=node.x, yy=node.y+H/2, dx=(xx-x)*0.55;
            wires.push({d:`M${x} ${y} C ${x+dx} ${y} ${xx-dx} ${yy} ${xx} ${yy}`,on:node.active});
          });
          if (all && col===0 && t?.parent && ends[t.parent]) {
            const p=nodes.find(x=>x.turn?.id===t.parent&&x.index===t.parentStep)||ends[t.parent];
            const y=node.y+H/2, bottom=p.rowTop+ROW+9, x=p.x+WID+15, py=p.y+H/2;
            wires.push({d:`M${p.x+WID} ${py} Q ${x} ${py} ${x} ${py+14} V${bottom-14} Q ${x} ${bottom} ${x-14} ${bottom} H30 Q12 ${bottom} 12 ${bottom+15} V${y-13} Q12 ${y} 26 ${y} H${node.x}`,branch:true});
          }
          node.rowTop=height;
          width=Math.max(width,node.x+WID);
        });
        prev=group;
      });
      if(t) ends[t.id]=prev.at(-1);
      height+=all?ROW+34:H+(depth-1)*92;
    });
    return {nodes,wires,width,height:all?height-34:height};
  }
  const Tool = ({icon, label, on, disabled, lit, children})=>html`<button class=${cls('wm-tool',lit&&'on')} aria-label=${label} title=${label} type="button" disabled=${disabled} onClick=${on}>${icon && html`<${Ic} n=${icon} c="s" />`}${children}</button>`;
  /* icons: minus plus caret-down caret-right arrow-left arrow-right flow-arrow presentation-chart hand */
  // 主流程始终可见。只标出截至当前轮实际读写过的环节，点击后定位对应的执行记录。
  const Journey=({turns,current,chosen,pick})=>{
    const map=JP.idleMap, seen=new Map(), currentKeys=new Set();
    let latest=null, selected=null;
    for(const t of turns){
      t.stepLogs.forEach((n,i)=>{
        const id=JP.me.side==='e'?n.k:JP.Work.locate(t,n,i);
        if(!id)return;
        const hit={n,t,i:i+1,id};
        seen.set(id,hit);
        if(t===current){
          latest=hit;currentKeys.add(id);
          if(chosen===t.id+'-'+(i+1))selected=hit;
        }
      });
      if(t===current)break;
    }
    const focused=current?.busy?latest:(selected||latest);
    const busy=current?.busy && latest?.n.active;
    return html`<div class=${cls('wm-journey',!current&&'wm-wait',current&&'wm-live')} aria-label=${JP.me.side==='e'?'招聘全流程':'求职全流程'}>
      <div class="wm-plane">
        <svg viewBox=${'0 0 '+map.width+' '+map.height} preserveAspectRatio="none" aria-hidden="true">
          ${map.wires.map(w=>html`<path d=${w.d} class=${cls(currentKeys.has(w.from)&&currentKeys.has(w.to)&&'wm-linked',busy&&w.to===latest?.id&&currentKeys.has(w.from)&&'wm-working')} />`)}
        </svg>
        ${map.nodes.map(n=>{
          const here=n.id===focused?.id, hit=here?focused:seen.get(n.id), inRound=currentKeys.has(n.id);
          const sub=hit?(inRound?(JP.me.side==='e'&&hit.n.brief||hit.n.title):'第 '+(turns.indexOf(hit.t)+1)+' 轮'):n.text;
          return html`<button type="button" key=${n.id} data-stage=${n.id} disabled=${!hit} aria-current=${here?'step':undefined}
            class=${cls('wm-stage',!current&&'wm-node',hit&&'seen',inRound&&'in-round',here&&'here',here&&busy&&'doing',!n.parents.length&&'wm-input',!n.hasNext&&'wm-end')}
            title=${hit?n.title+' · '+(hit.n.title||'')+' · '+hit.n.text:n.text+' · '+n.title}
            style=${{left:(n.x*100/map.width)+'%',top:((n.y+31)*100/map.height)+'%',width:(n.w*100/map.width)+'%'}}
            onClick=${()=>hit&&pick(hit.t,hit.i)}>
            <span class="wm-symbol"><${Ic} n=${here&&busy?'circle-notch':n.icon} c=${here&&busy?'m spin':'m'}/></span>
            <span class="wm-name"><b>${n.title}</b><small>${sub===n.title?n.text:sub}</small></span>
          </button>`;
        })}
      </div>
    </div>`;
  };
  const Trace=({current:t,index,pick,chosen})=>{
    const items=[{k:'request',title:'第 '+(index+1)+' 轮',text:t.prompt},...t.stepLogs];
    if(!t.busy)items.push({k:'result',title:t.title||'执行结果',text:t.reply,brief:t.brief,waiting:t.waiting});
    return html`<div class="wm-strip" aria-label="本轮执行记录">
      ${items.map((n,i)=>!n.inGroup&&html`<button type="button" data-step=${n.k} title=${n.text}
        class=${cls('wm-node',n.k==='request'&&'wm-input',n.k==='result'&&'wm-result',n.active&&'wm-running',n.waiting&&'wm-pending',chosen===t.id+'-'+i&&'wm-selected')}
        onClick=${()=>pick(t,i)}>
        <${Ic} n=${n.active?'circle-notch':n.waiting?'hourglass':JP.stepInfo(n.k)[1]} c=${n.active?'m spin':'m'}/>
        <span class="wm-name"><b>${n.groupTitle||n.title||JP.stepInfo(n.k)[0]}</b><small>${n.groupBrief||n.brief||n.text}</small></span>
      </button>`)}
    </div>`;
  };
  JP.UI.WorkMap = ({turns, current, onFocus, onPick, chosen, panel, showMap=true}) => {
    const [closed,hide] = useState(!showMap), [all,overview]=useState(false), [zoom,scale]=useState(1);
    const [pan,offset]=useState({x:0,y:0}), [size,measure]=useState({w:1100,h:200});
    const box=useRef(), drag=useRef();
    const raw = current && all ? graph(turns,current,true):JP.idleMap, index=turns.indexOf(current);
    const pick=(t,i)=>{overview(false);onPick(t,i);};
    useLayoutEffect(()=>{hide(!showMap);},[showMap]);
    const chooseRound = e=>JP.menuList(e,turns.map((t,i)=>({
      t:'第 '+(i+1)+' 轮',sub:JP.cut(t.prompt,28),on:t.id===current.id,do:()=>onFocus(t)
    })));
    const fit = Math.min(1.1, (size.w-56)/raw.width, Math.max(all?.66:.69,(size.h-24)/raw.height));
    const z=zoom*fit;
    const reset=()=>{offset({x:0,y:0});scale(1);};
    useLayoutEffect(()=>{
      const el=box.current;
      if(!el) return;
      const ro=new ResizeObserver(()=>measure({w:el.clientWidth,h:el.clientHeight}));
      ro.observe(el);
      return ()=>ro.disconnect();
    },[closed,all]);
    useLayoutEffect(()=>{reset();},[current?.id,all,closed]);
    useLayoutEffect(()=>{if(panel)overview(false);},[panel]);
    useLayoutEffect(()=>{if(current?.busy){overview(false);if(showMap)hide(false);}},[current?.id]);
    useLayoutEffect(()=>{
      if(!all)return;
      const escape=e=>{if(e.key==='Escape') overview(false);};
      window.addEventListener('keydown',escape);
      return ()=>window.removeEventListener('keydown',escape);
    },[all]);
    const pos = (x,y)=>({x:Math.min((raw.width*z+size.w)/2-82,Math.max(82-(raw.width*z+size.w)/2,x)),
      y:Math.min((size.h+Math.min(size.h,raw.height*z))/2-60,Math.max(60-(size.h+Math.max(size.h,raw.height*z))/2,y))});
    const change = n=>scale(Math.max(.45,Math.min(2,+(zoom+n).toFixed(2))));
    const wheel=e=>{
      if (e.ctrlKey || e.metaKey) return;
      if (raw.height*z>size.h || e.shiftKey) offset(pos(pan.x-(e.shiftKey?e.deltaY:e.deltaX),pan.y-(e.shiftKey?0:e.deltaY)));
    };
    const top = all&&raw.height*z>size.h?14:(size.h-raw.height*z)/2;
    return html`<section class=${cls('wf-board wm-board',current&&'wm-has-task',closed&&'wm-closed',all&&'wm-overview')} aria-label="执行画布">
      <header class="wm-head">
        <span class="wm-title"><${Ic} n="flow-arrow" c="m" />执行画布</span>
        ${current&&turns.length>1&&html`<div class="wm-round">
          <${Tool} icon="arrow-left" label="上一轮" disabled=${index<=0} on=${()=>onFocus(turns[index-1])} />
          <button type="button" class="wm-tool" aria-label="选择执行轮次" aria-haspopup="true" onClick=${chooseRound}>
            第 ${index+1} 轮<${Ic} n="caret-down" c="s" />
          </button>
          <${Tool} icon="arrow-right" label="下一轮" disabled=${index===turns.length-1} on=${()=>onFocus(turns[index+1])} />
        </div>`}
        ${current && html`<span class=${cls('wm-status',current.busy&&'running')}>${JP.WorkLog.partial(current)?'正在回复':current.busy?'执行中':current.status==='stopped'?'已停止':current.status==='failed'?'执行中断':current.stepLogs.length+' 个步骤'}</span>`}
        <span class="sp"></span>
        ${!closed&&current&&html`<div class="wm-tools">
          ${all&&html`<${Tool} icon="minus" label="缩小画布" on=${()=>change(-.15)} disabled=${zoom<=.45} />
          <${Tool} label="复位画布" on=${reset}>${Math.round(z*100)}%<//>
          <${Tool} icon="plus" label="放大画布" on=${()=>change(.15)} disabled=${zoom>=2} />`}
          <${Tool} icon="presentation-chart" label=${all?'返回对话':'查看全部轮次'} lit=${all} on=${()=>overview(!all)}>${all?'返回对话':'全览'}<//>
        </div>`}
        <${Tool} icon=${closed?'caret-down':'minus'} label=${closed?'展开画布':'收起画布'} on=${()=>{overview(false);hide(!closed);}}/>
      </header>
      ${!closed&&html`<${Journey} turns=${turns} current=${current} chosen=${chosen} pick=${pick} />`}
      ${!closed&&current&&!all&&html`<${Trace} current=${current} index=${index} chosen=${chosen} pick=${pick} />`}
      ${!closed&&current&&all&&html`<div class="wm-viewport" ref=${box} onWheel=${wheel}
        onPointerDown=${e=>{if (!current || e.target.closest('button') || e.button!==0) return; drag.current={x:e.clientX-pan.x,y:e.clientY-pan.y};box.current.setPointerCapture(e.pointerId);}}
        onPointerMove=${e=>{if(drag.current) offset(pos(e.clientX-drag.current.x,e.clientY-drag.current.y));}}
        onPointerUp=${()=>drag.current=null} onPointerCancel=${()=>drag.current=null}>
        <div class="wm-world" style=${{width:raw.width+'px',height:raw.height+'px',transform:`translate(${(size.w-raw.width*z)/2+pan.x}px,${top+pan.y}px) scale(${z})`}}>
          <svg width=${raw.width} height=${raw.height} aria-hidden="true">
            ${raw.wires.map(w=>html`<path d=${w.d} class=${cls(w.on&&'wm-working',w.branch&&'wm-branch')} />`)}
          </svg>
          ${raw.nodes.map(n=>{
            const meta=JP.stepInfo(n.k),title=n.title||meta[0],t=n.turn;
            const result=n.k==='result',start=n.k==='request';
            return html`<button key=${n.id} disabled=${!t} type="button" title=${t?n.text:n.text+' · '+n.title} aria-label=${title} data-step=${n.k}
              class=${cls('wm-node',(start||!t&&!n.parents.length)&&'wm-input',(result||!t&&!n.hasNext)&&'wm-result',t&&n.active&&'wm-running',n.waiting&&'wm-pending',n.failed&&'wm-error',n.stopped&&'wm-paused',chosen===n.id&&'wm-selected')}
              style=${{left:n.x+'px',top:n.y+'px',width:n.w?n.w+'px':undefined}} onClick=${()=>{overview(false);onPick(t,n.index);}}>
              <span class="wm-symbol"><${Ic} n=${n.failed?'warning':n.stopped?'pause':n.active?'circle-notch':n.waiting?'hourglass':n.icon||meta[1]} c=${n.active?'m spin':'m'} /></span>
              <span class="wm-name"><b>${title}</b><small>${n.brief||n.text}</small></span>
              ${t&&!start&&!result&&!n.active&&!n.waiting&&html`<i class="wm-check"><${Ic} n="check" c="s" /></i>`}
            </button>`;
          })}
        </div>
      </div>`}
    </section>`;
  };
})();
