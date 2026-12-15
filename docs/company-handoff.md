# 企业端交接说明

日期：2026-12-08  
开发分支：`company`  
目标分支：`main`，由组长审阅并合并。

## 当前交付版本

企业工作台以自由节点画布为最终版本，已替换此前的两列卡片首页。旧设计提交保留在 Git 历史中，分支当前页面直接显示新版，不需要另切分支或手动替换文件。

画布支持直接拖动卡片标题、自动保存独立坐标、实时更新连接线、平移、缩放、整理画布以及隐藏与恢复模块。岗位、待办、日程和协作动态仍使用现有业务数据，按账号保存个人配置。已实际通过鼠标拖动验证。

## 同步与合并

- 已 fetch 最新 `main` 并在 `company` 执行 merge，结果为 Already up to date。
- 本次核验的 main 基线：`9dac79c715a092310adb351d0fb65e9f67430a5b`。
- 自由画布代码提交：`9067443`；其后的文档提交补齐本交接说明和完整目标架构。
- 已重新运行 `python tools/build.py`，产物与源码一致。
- 未直接修改或合并到 main，交由组长处理 PR。

## 页面入口

| 路径 | 内容 |
| --- | --- |
| `#/e/home` | 个人自由画布工作台 |
| `#/e/workspace/j1` | 岗位工作区，招聘列表与 AI 工作流切换 |
| `#/e/workflow/j1` | 岗位流程草稿、阶段编辑与版本确认 |
| `#/e/grow` | 入职培养与阶段成果复核 |
| `#/e/team` | 成员职责和跨部门协作配置 |
| `#/e/jobs/j1` | 原有岗位资料页，增加工作区入口 |
| `#/e/set` | 原有设置页，增加流程与协作入口 |

候选人、面试、人才库继续使用原有页面和动作逻辑。入口选择 HR 周岚、用人负责人陈屹或面试官宋砚，可比较不同角色。

## 本地预览

无需 npm 依赖，打开 `prototype/index.html` 即可，也可在仓库根目录运行：

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory prototype
```

打开 `http://127.0.0.1:8765/#/e/home`。main 的独立副本预览使用 8766 端口，不属于本分支源码。

## 复验命令

```powershell
node tools/test.mjs --role=hr --routes=/e/home --script=tools/flows/company.js
node tools/test.mjs --script=tools/flows/main.js
node tools/test.mjs --role=hr --routes=/e/home,/e/workspace/j1,/e/workflow/j1,/e/grow,/e/team,/e/jobs/j1,/e/set --v
```

交接前复验新增交互脚本、原有投递到录用主流程及企业端页面检查，结果见 PR。

## 数据注意事项

新增配置位于 `ent.company`。seed 版本由 9 升至 10，旧版本浏览器演示数据会按现有机制重建。个人坐标保存于 `prefs[账号].freePositions`，缺省时使用默认布局。状态仍为浏览器本地数据，尚未接入后端。

## 待接入能力

- 流程对话生成目前为明确标注的本地关键词模板演示，尚未调用真实模型。
- 自定义流程版本用于岗位工作区展示，未驱动原有候选人执行引擎；已有候选人不会被自动迁移。
- 入职培养使用明确标注的演示员工，支持人工复核；自动录用转培养、员工成果上传未接入。
- 财务、行政、IT 为协作配置与字段范围展示，尚无真实部门账号和审批接口。
- 当前权限为前端原型规则，正式产品需要服务端统一授权。

## 文档

- [现有实现与数据说明](company-information-architecture.md)
- [完整目标信息架构](company-target-information-architecture.md)：包含计划功能，不能视为已全部实现。
- [企业工作台预览](company-preview/workbench.png)
- [流程配置预览](company-preview/workflow.png)

## 最新补做：流程助手与 SOP

新增入口：岗位工作区 → 流程助手与复盘；左侧 → 知识库。具体交接见 [company-agent-sop.md](company-agent-sop.md)。

本次把 SOP 审核与复用做成了可交互闭环，巡检和对话仍采用本地规则与实时原型数据。seed 升到 11，会重建旧浏览器演示数据。自定义流程仍未接管候选人执行引擎。

新增代码：`prototype/js/e-process.js`；新增回归：`tools/flows/sop.js`。已复验 SOP 6 项、现有企业端交互 8 项、原投递录用主流程 24 项，以及页面与窄桌面布局。代码更新继续通过 company → main 的现有 PR 交接。

## 最新交付：三角色重构

企业端已改为 HR、用人负责人、管理者独立导航与页面，首页左流程右 Agent。当前入口、验证及旧功能衔接状态以 [三角色交接说明](company-role-redesign.md) 为准。seed 当前为 12。
