# JobPilot · 协作规范

这个仓库是 `prototype/` 下的静态原型 + `tools/` 下的构建脚本，没有 npm 依赖，双击 `prototype/index.html` 就能看。

## 一、分支

- `main` 只由组长合并，任何人不在 `main` 上直接提交。
- 每人一条自己的分支，分支名用自己的名字，例如 `AInative.nianchu`。
- 组员的改动通过 Pull Request 合并，组长负责 review 与合并。

## 二、提交（重点）

- **提交前先确认**：AI 助手或任何代为操作的人，在执行 `git commit` 或 `git push` 之前，必须先把「要提交哪些文件、写什么说明」告诉作者本人，得到明确同意后才能提交。作者不同意就不提交。
- **不要频繁提交**：一个完整的功能、一次完整的修改，攒够了一起提交；不要每改几行就提交一次。
- 一次提交只对应一件事。说明里要能写清「这次做了什么」，而不是「改了一下」。
- 提交信息格式：`范围：做了什么`。范围用页面名或模块名（简历 / 职位 / 投递 / 面试 / 企业端 / 工具链）。例如：
  - `简历：按用户侧四功能重排为六段`
  - `字体：提交完整字体和裁剪脚本`
- 只 `git add` 自己改过的文件，不要 `git add -A`。
- 一个提交里不要混进无关的格式化、重命名，或别人正在改的文件。

## 三、构建与产物

- `prototype/index.html` 和 `prototype/assets/icons.js` 是 `python tools/build.py` 生成的，不要手改。
- 只改 `prototype/js/` 里已有文件的内容、本地看效果：不用跑 build。
- 新增或删除 `js/` 下的文件，或者用了新图标名：必须跑 `python tools/build.py`。
- 合并 `main` 之后、开 PR 之前，再跑一次 `python tools/build.py`，避免 `index.html` 和 `icons.js` 冲突。
- 改了文案、准备正式发布：跑 `python tools/fonts.py`（它会先重新裁剪字体，再跑 build）。

## 四、数据

- 演示数据在 `prototype/js/seed.js`。改数据结构时把 `JP.SEED_V` 加一，浏览器才会重建本地数据。
- 状态写进 `localStorage`（`jobpilot.state`），当前身份写进 `sessionStorage`（`jobpilot.me`），所以能开两个窗口分别看求职者端和企业端。
- 产品里的「现在」固定在 2026-12-02 周三 21:40，操作会让时间往前走几分钟。

## 五、概念对齐

用户侧四个功能：**经历整理 / 岗位检索 / 求职进度管理 / 模拟面试**。改页面时对齐这四段的信息层级，不引入第五套概念。
