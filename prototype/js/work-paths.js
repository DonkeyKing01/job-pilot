/* 新对话只绘制当前身份的流程。执行节点和关联资料来自 WorkLog。 */
(function(){
  'use strict';
  const entries=[
    ['我的','经历与素材','folders',0,0],
    ['我的','资料与意向','user',0,2],
    ['成长','专业能力画像','chart-bar',1,0,[0]],
    ['职位','求职目标','flag',1,2,[1]],
    ['职位','岗位筛选','funnel',2,1,[2,3]],
    ['投递','读取与匹配 JD','scales',3,1,[4]],
    ['投递','生成定制简历','file-text',4,0,[5]],
    ['投递','核对与投递','paper-plane-tilt',5,0,[6]],
    ['投递','投递记录','list-checks',6,0,[7]],
    ['投递','面试准备','clipboard-text',4,2,[5]],
    ['面试','模拟面试','microphone',5,2,[9]],
    ['面试','练习报告','file-text',6,2,[10]]
  ];
  const keys=['exp','profile','ability','goal','filter','match','resume','submit','record','prep','mock','report'];
  // 同一列的上下分支分别表示可并行的输入和后续产物。
  const hiring=[
    ['职位','职位要求','briefcase',0,0],
    ['人才','人才库','binoculars',0,2],
    ['候选人','简历初筛','funnel',1,1,[0,1]],
    ['候选人','业务复筛','users-three',2,0,[2]],
    ['面试','题库与评分','list-checks',2,2],
    ['面试','面试方案','clipboard-text',3,1,[3,4]],
    ['面试','报告复核','file-text',4,1,[5]],
    ['面试','面试评价','chats-circle',5,1,[6]],
    ['候选人','录用与通知','envelope-simple',6,0,[7]],
    ['数据','招聘复盘','chart-bar',6,2,[7]]
  ];
  const hiringKeys=['e_jd','e_talent','e_screen','e_mgr','e_bank','e_plan','e_report','e_eval','e_offer','e_review'];
  const JP=window.JP;
  JP.stepInfo=k=>{
    const row=hiring[hiringKeys.indexOf(k)];
    return row?[row[1],row[2]]:JP.Work.stepInfo(k);
  };
  function build(entries,keys){
    const width=148, stride=width+34;
    const nodes=entries.map(([text,title,icon,col,row,parents=[]],index)=>({
      id:keys[index],k:'idle',title,text,icon,x:col*stride,y:row*49,w:width,parents,index
    }));
    const wires=[];
    for(const node of nodes){
      for(const i of node.parents){
        const p=nodes[i],x=p.x+width,y=p.y+31,tx=node.x,ty=node.y+31,h=(tx-x)*.53;
        p.hasNext=true;
        wires.push({from:p.id,to:node.id,d:`M${x} ${y} C ${x+h} ${y} ${tx-h} ${ty} ${tx} ${ty}`});
      }
    }
    return {nodes,wires,width:Math.max(...nodes.map(n=>n.x+n.w)),height:160};
  }
  const seeker=build(entries,keys), employer=build(hiring,hiringKeys);
  Object.defineProperty(JP,'idleMap',{get:()=>JP.me.side==='e'?employer:seeker});
})();
