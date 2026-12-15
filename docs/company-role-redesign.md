# 企业端三角色版本交接

本说明覆盖原企业端通用导航和首页设计，以本次用户确认的三角色版本为准。

## 入口与角色

打开 prototype/index.html 或本地 HTTP 入口，选择：

- HR 周岚：招聘岗位、AI 排期、整体面试安排、候选人消息。
- 用人负责人陈屹：招聘需求、候选审核、我的面试、培养计划。
- 管理者许知远：流程设计、需求审核、招聘反馈、培养进展。

面试官旧账号仍保留在底层以兼容原型数据，但新版入口不展示。管理者为独立的 admin 身份，未复用用人负责人 mgr。

## 统一首页

左侧为岗位工作流程画布，支持拖动、平移、缩放和个人坐标保存；右侧常驻全局对话助理。HR 蓝色、负责人绿色、管理者紫色；红点提示本人的待办环节。顶部按岗位切换，管理者配置的流程在三个角色间共享。

## 功能路径

| 路径 | 角色与用途 |
| --- | --- |
| #/e/home | 各角色首页 |
| #/e/needs | 用人负责人：需求对话、总结卡片、提交审核 |
| #/e/approval | 管理者：通过或退回招聘需求 |
| #/e/flow | 管理者：对话生成、画布预览、阶段编辑与应用 |
| #/e/positions | HR／负责人：按岗位筛选候选人和人才储备 |
| #/e/schedule | HR：AI 排期条件、候选时间与本地邀请 |
| #/e/interviews | HR 整体安排／负责人的相关面试 |
| #/e/room/:候选人ID | 面试演示、资料与记录 |
| #/e/conversations | HR：按岗位与候选人组织会话 |
| #/e/msg | HR 消息入口，复用同一会话页面 |
| #/e/cultivate | 负责人制定培养计划／管理者查看 |
| #/e/overview | 管理者：招聘数据反馈 |

角色不需要的页面从导航移除，直接访问亦有页面级限制。旧版知识库、SOP、流程助手源码保留，但不列入本版三角色的默认导航；其角色入口需后续按新架构继续整合。

## 已串联交互

1. 负责人对话整理招聘需求，核对卡片并提交。
2. 管理者审批，HR 发布岗位。
3. 管理者对话生成并调整流程，应用后各角色首页同步显示。
4. HR 在岗位内筛选人员、查看资料、通过初筛交接。
5. HR 生成排期建议，确认后写入本地面试安排与候选人会话。
6. 岗位人员、面试安排、面试间和消息页共用同一候选人会话。
7. 负责人保存面试记录与培养计划，管理者可查看培养安排。

## 数据与限制

新增状态保存在 ent.company.roleTrial。seed 升至 12，旧版本浏览器演示数据按现有机制重建。

Agent 使用本地规则，不连接真实模型。排期提供固定演示时间范围并排除当前岗位的已知冲突，未连接个人或企业外部日历。聊天不发送到外部；面试间不连接真实音视频。角色限制为前端原型，正式授权仍需服务端实现。

原有企业端测试脚本针对上一版通用导航，部分入口在新版被有意限制。本版以 tools/flows/roles.js 和三角色页面检查为验收基准；不要把旧测试未经运行视为新版已通过。

## 检查命令

```powershell
node tools/test.mjs --role=hr --routes=/e/home --script=tools/flows/roles.js
node tools/test.mjs --role=hr --routes=/e/home,/e/positions,/e/interviews,/e/schedule,/e/conversations
node tools/test.mjs --role=mgr --routes=/e/home,/e/needs,/e/positions,/e/interviews,/e/cultivate
node tools/test.mjs --role=admin --routes=/e/home,/e/flow,/e/approval,/e/overview,/e/cultivate
```

## 预览

![HR 首页](company-preview/role-hr-home.png)

![负责人需求 Agent](company-preview/role-manager-needs.png)

![管理者流程设计](company-preview/role-admin-flow.png)
