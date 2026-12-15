/* 仅用于新对话的置灰参考。连线表示资料来源或可选的下一步，执行历史由 WorkLog 单独记录。
   节点字段依次为实际页面、操作、图标、列、行、上游。首页汇总业务数据，不产生独立任务。 */
(function(){
  'use strict';
  const JP=window.JP;
  const paths={
    '求职主流程':[
      ['我的','经历与素材','folders',0,0],
      ['我的','资料与意向','user',0,2],
      ['成长','专业能力画像','chart-bar',1,0,[0]],
      ['职位','求职目标','flag',1,2,[1]],
      ['职位','岗位筛选','funnel',2,1,[2,3]],
      ['投递','读取与匹配 JD','scales',3,1,[4]],
      ['投递','生成定制简历','file-text',4,0,[5]],
      ['投递','核对与投递','paper-plane-tilt',5,0,[6]],
      ['首页','投递进度','list-checks',6,0,[7]],
      ['投递','面试准备','clipboard-text',4,2,[5]],
      ['面试','模拟面试','microphone',5,2,[9]],
      ['投递','复盘与成长','plant',6,2,[10]]
    ],
    '经历与公开':[
      ['经历与素材','上传材料','upload-simple',0,0],
      ['材料详情','编辑分组','folders',1,0,[0]],
      ['材料详情','确认整理','check-circle',2,0,[1]],
      ['经历详情','确认描述','clipboard-text',3,0,[2]],
      ['我的','经历与素材','folders',4,0,[3]],
      ['我的','简历与公开','file-text',0,2],
      ['企业可见范围','公开设置','eye',1,2,[5]],
      ['企业发起','查看申请','tray',2,2,[6]],
      ['本人审批','同意查看','seal-check',3,2,[7]],
      ['授权有效期内','收回授权','lock-key',4,2,[8]]
    ],
    '求职目标与筛选':[
      ['可跳过','梳理经历','folders',0,0],
      ['可跳过','核对能力','chart-bar',1,0,[0]],
      ['职位','明确意向','user',2,0,[1]],
      ['职位','目标岗位','briefcase',3,0,[2]],
      ['职位','确认条件','flag',4,0,[3]],
      ['本人确认','保存目标','check',5,0,[4]],
      ['已启用的目标','已收录原始岗位','tray',0,2],
      ['范围与资格','符合硬性条件','funnel',1,2,[6]],
      ['软性条件','符合软偏好推荐','star',2,2,[7]],
      ['默认用于排序','匹配个人能力目标','chart-bar',3,2,[8]],
      ['职位详情','完整 JD','file-text',4,2,[9]],
      ['选择具体职位','进入投递准备','briefcase',5,2,[10]]
    ],
    '投递与日程':[
      ['投递','读取与匹配 JD','scales',0,0],
      ['投递','生成定制简历','file-text',1,0,[0]],
      ['本人确认','确认定稿','lock-key',2,0,[1]],
      ['投递','核对与投递','clipboard-text',3,0,[2]],
      ['站内或官网','投递记录','paper-plane-tilt',4,0,[3]],
      ['面试','日程','calendar-dots',0,2],
      ['存在时间冲突时','日程冲突','warning',1,2,[5]],
      ['改期申请','编辑邮件','pencil-simple',2,2,[6]],
      ['本人确认','确认发送','envelope-simple',3,2,[7]],
      ['等待对方答复','改期申请','clock-countdown',4,2,[8]]
    ],
    '面试与复盘':[
      ['投递','面试准备','clipboard-text',0,0],
      ['面试','模拟面试','microphone',1,0,[0]],
      ['仅本人可见','练习报告','file-text',2,0,[1]],
      ['改进建议','加入计划','plus',3,0,[2]],
      ['投递','我的复盘','pencil-simple',0,2],
      ['复盘与成长','整理复盘','sparkle',1,2,[4]],
      ['本人确认','保存复盘','check',2,2,[5]],
      ['改进建议','加入计划','plus',3,2,[6]],
      ['成长','短板与提升计划','plant',4,1,[3,7]]
    ],
    '成长与规划':[
      ['我的','已确认经历','folders',0,0],
      ['面试','有效作答','microphone',0,2],
      ['成长','专业能力画像','chart-bar',1,1,[0,1]],
      ['成长','目标岗位','flag',2,0],
      ['专业能力画像','能力对标','scales',3,1,[2,3]],
      ['本人确认','发展规划','plant',4,1,[4]]
    ],
    'Offer 对比':[
      ['投递','已收到的 Offer','tray',0,1],
      ['投递','Offer 对比','scales',1,1,[0]],
      ['按需联系企业','询问条款或申请延期','envelope-simple',2,0,[1]],
      ['本人决定','接受或放弃','gavel',2,2,[1]],
      ['本人确认','确认发送','paper-plane-tilt',3,0,[2]],
      ['站内答复或自行记录','确认决定','check-circle',3,2,[3]]
    ]
  };
  JP.WorkPaths={
    labels:Object.keys(paths),
    graph(key){
      const entries=paths[key]||paths['求职主流程'];
      const last=Math.max(...entries.map(r=>r[3])), width=last===6?148:last===5?162:176;
      const stride=width+(last===6?34:55);
      const wires=[],nodes=entries.map(([text,title,icon,col,row,parents=[]],index)=>({
        id:key+index,k:'reference',title,text,icon,x:col*stride,y:row*49,w:width,parents,index
      }));
      for(const node of nodes){
        for(const i of node.parents){
          const p=nodes[i],x=p.x+width,y=p.y+31,tx=node.x,ty=node.y+31,h=(tx-x)*.53;
          p.hasNext=true;
          wires.push({d:`M${x} ${y} C ${x+h} ${y} ${tx-h} ${ty} ${tx} ${ty}`});
        }
      }
      return {nodes,wires,width:last*stride+width,height:160};
    }
  };
})();
