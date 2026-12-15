# JobPilot

《产品设计 4》课程项目 · AI 原生系统创新

JobPilot 是面向实习和校招的求职与招聘交互原型。学生可以把课设、代码和实习材料整理成有依据的简历，企业可以对照岗位要求查看候选人的经历、安排面试并反馈结果。双方通过同一条投递记录跟进进度。

[MCode 在线预览](https://i8wussbe7ejwp.space.mcode.cn/) · [最新集成版](https://github.com/DonkeyKing01/job-pilot/tree/beta) · [协作规范](AGENTS.md)

## 选择版本

| 分支 | 用途 | 交互与角色 |
| --- | --- | --- |
| [`main`](https://github.com/DonkeyKing01/job-pilot/tree/main) | 课程阶段定稿 | 页面导航和本页助手。企业端分为 HR、用人经理、面试官。 |
| [`beta`](https://github.com/DonkeyKing01/job-pilot/tree/beta) | 团队日常集成与联调 | AI 工作台与传统视图共享业务数据。企业端由 HR 和用人负责人协作。 |

MCode 单独部署。要体验最新工作台，请使用 `beta` 分支的本地版本。

## 本地运行

下载对应分支并解压，双击 [`prototype/index.html`](prototype/index.html) 即可选择身份。页面依赖已随仓库提供，直接预览无需安装 npm 包。

要同时查看求职者和企业的操作，在仓库根目录运行以下命令。

```bash
python -m http.server 8000 --bind 127.0.0.1 --directory prototype
```

在同一浏览器的两个标签页中打开 [本地入口](http://127.0.0.1:8000/)，分别选择求职者 **刘一航** 和 HR **周岚**。对比两个分支时请使用不同端口，让各版本的本地数据相互独立。

## 走一遍「澄明支付 · 支付核心后端」的投递

1. **刘一航准备简历**。在「投递」中打开澄明支付的定制简历，核对修改建议和证明材料，预览企业能看到的内容，确认投递。
2. **周岚处理初筛**。在企业端打开「候选人」，查看刘一航刚提交的简历。通过初筛后，切换到陈屹的账号安排面试。
3. **双方跟进面试**。企业确认面试方案并发出邀请。回到求职者标签页查看邀请、参加面试，之后可以在投递记录里跟进结果和 Offer。

### 在 beta 里用 AI 工作台

| 从哪里开始 | 可以试什么 | 去哪里核对结果 |
| --- | --- | --- |
| 求职者 → 求职准备 | 选择「检查定制简历」，对照岗位要求查找缺少证明的描述 | 点开执行画布中的简历节点，再到传统视图「投递」核对同一份简历 |
| HR → 招聘待办 | 选择「简历初筛」，查看候选人和相关材料 | 点开初筛节点查看依据，再到「候选人」处理具体记录 |

执行时，画布保留灰色的未执行节点。选择已运行的节点可以回看该步结果，历史对话保留每轮任务记录。

## 数据与重置

AI 回复、面试和通知由浏览器中的预设数据与规则模拟。投递和邀约只在原型内流转。请使用虚构或脱敏材料。

- 同一来源的标签页通过 `localStorage` 中的 `jobpilot.state` 共享记录，各标签页用 `sessionStorage` 中的 `jobpilot.me` 保存当前身份。
- 在身份选择页点击「重置数据」会同时清空求职者和企业的操作记录，恢复 [初始数据](prototype/js/seed.js)。

## 开发与验证

页面逻辑位于 [`prototype/js/`](prototype/js/)，样式、图标和字体位于 [`prototype/assets/`](prototype/assets/)。以下命令均在仓库根目录执行。

| 任务 | 命令 |
| --- | --- |
| 增删脚本、使用新图标或合并分支后重新构建 | `python tools/build.py` |
| 更新文案后为发布裁剪字体并重建 | 首次运行 `python -m pip install fonttools brotli`，之后执行 `python tools/fonts.py` |
| 验证从投递到接受 Offer 的跨端流程 | `node tools/test.mjs --script=tools/flows/main.js` |

构建脚本会生成 `prototype/index.html` 和 `prototype/assets/icons.js`。请修改源文件后重新生成。流程测试需要 Node.js 22 或更高版本，以及 Chrome 或 Edge。更多检查见 [流程脚本](tools/flows/)。

日常开发使用个人分支，通过 PR 合入 `beta`。阶段定稿由组长审核并通过 PR 合入 `main`。
