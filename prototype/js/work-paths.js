/* 新对话只绘制一张未开始的求职路径。执行节点和关联资料来自 WorkLog。 */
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
  window.JP.idleMap={nodes,wires,width:Math.max(...nodes.map(n=>n.x+n.w)),height:160};
})();
