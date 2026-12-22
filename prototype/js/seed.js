/* JobPilot 原型 · 初始数据。两端共用这一份：求职者小刘、企业澄明支付。
   「现在」是 2026 年 12 月 2 日周三 21:40。D(-1, '20:30') 表示昨天 20:30。 */
(function () {
  'use strict';
  const JP = window.JP;
  JP.SEED_V = 9;
  const D = (off, hm) => JP.iso(new Date(2026, 11, 2 + off, +hm.slice(0, 2), +hm.slice(3)));
  JP.D0 = D;
  const NOW0 = new Date(2026, 11, 2, 21, 40);

  JP.seed = () => {
    const s = { v: JP.SEED_V, clock: 0 };

    /* ── 求职者：刘一航 ───────────────────────────────── */
    s.profile = {
      name: '刘一航', phone: '138****2718', mail: 'liuyihang@linjiang.edu.cn', city: '上海', grad: 2027, deg: '硕士',
      edu: [
        { school: '临江大学', tier: '985', deg: '硕士', major: '计算机科学与技术', time: '2024.09 至 2027.06', note: '专业排名前 15%' },
        { school: '申城理工大学', tier: '211', deg: '本科', major: '软件工程', time: '2020.09 至 2024.06', note: '专业排名前 10%，校级优秀毕业生' }
      ],
      want: {
        dir: '后端开发', cities: ['上海', '杭州', '苏州', '南京'], pay: 30, start: '2027 年 7 月', type: '校招', size: '50 人以上',
        /* 软条件：说三句话，系统转成标签和权重。不是硬过滤，只影响排序和推荐理由 */
        soft: [
          { id: 'sf1', t: '不想大小周', tags: ['双休', '不加班'], w: 3, from: '你自己说的', at: '2026-09-20', st: 'on' },
          { id: 'sf2', t: '希望有带教', tags: ['带教', '团队小'], w: 2, from: '你自己说的', at: '2026-09-20', st: 'on' },
          { id: 'sf3', t: '别做纯外包', tags: ['自研产品'], w: 2, from: '你自己说的', at: '2026-10-08', st: 'on' }
        ]
      },
      skills: 'Go、Java、Python；MySQL、Redis、Kafka；Linux、Docker、Git'
    };
    /* pf3、pf4 的来源说明要数收藏和不感兴趣的职位，在 seedAfter 里补上 */
    s.prefs = [
      { id: 'pf1', t: '优先长三角：上海、杭州、苏州、南京', from: '你填的求职意向', at: '2026-09-20', st: 'on' },
      { id: 'pf2', t: '校招年薪 30 万以上', from: '你填的求职意向', at: '2026-09-20', st: 'on' },
      { id: 'pf3', t: '支付、交易方向优先', from: '你收藏的职位里多数是这个方向', at: '2026-11-02', st: 'on', key: 'pay' },
      { id: 'pf4', t: '不考虑大小周', from: '你对几个标注大小周的职位点了不感兴趣', at: D(0, '21:10'), st: 'ask', key: 'wk' }
    ];
    s.conns = { mail: { on: true, name: '学校邮箱', acc: 'liuyihang@linjiang.edu.cn' }, cal: { on: true, name: '日历', acc: '手机日历' }, repo: { on: true, name: '代码仓库', acc: 'liuyihang' } };
    s.auto = { paused: false, refresh: true, mail: true, search: true };

    const sec = (h, ...p) => ({ h, p });
    s.exps = [
      { id: 'p1', kind: 'proj', type: '开源项目', name: '轻量限流网关', role: '个人主导', time: '2025.09 至 2026.01',
        sum: '一个可以直接嵌进 Go 服务的限流中间件，支持单机和分布式两种模式。',
        repo: { name: 'liuyihang/ratelimit-gateway', more: [
          { id: 'f17', name: 'bench/2025-12-18-wrk.txt', type: 'txt', from: '代码仓库', size: '1 KB', secs: [
            sec('压测命令', 'wrk -t8 -c256 -d60s http://127.0.0.1:8080/api/order'),
            sec('结果', '优化前（提交 3f2a91c）　P50 38.4ms　P99 212.7ms　QPS 21,480', '优化后（提交 a41c9e2）　P50 24.1ms　P99 131.2ms　QPS 33,905'),
            sec('改动', '下游调用改用 keep-alive 连接池；访问日志由同步写改为批量写')] }
        ] },
        files: [
          { id: 'f11', name: 'README.md', type: 'md', from: '代码仓库', size: '6 KB', secs: [
            sec('ratelimit-gateway', '一个可以直接嵌进 Go 服务的限流中间件。'),
            sec('功能', '基于令牌桶的限流，支持按接口、按用户两级配置', '单机模式（内存）和分布式模式（Redis + Lua）可以切换', '限流算法通过 Limiter 接口扩展'),
            sec('性能', '单机模式下单核 QPS 约 4.8 万，压测输出见 bench 目录。')] },
          { id: 'f12', name: 'docs/design.md', type: 'md', from: '代码仓库', size: '11 KB', secs: [
            sec('3 限流算法选型', '滑动窗口在突发流量下计数精确，但每个 key 要保存窗口内的全部时间戳。令牌桶只需保存剩余令牌数与上次填充时间，两个字段即可支持突发，因此选定令牌桶，并通过 Limiter 接口做成可插拔的中间件。'),
            sec('4 分布式模式', '多实例部署时，计数放在 Redis。用一段 Lua 脚本完成「读取、计算、写回」，保证这三步是原子的，多个实例同时请求时计数不会出错。')] },
          { id: 'f13', name: 'src/limiter/redis.lua', type: 'code', from: '代码仓库', size: '2 KB', secs: [sec('', 'local tokens = tonumber(redis.call("HGET", KEYS[1], "tokens"))', 'local last = tonumber(redis.call("HGET", KEYS[1], "last"))', 'local filled = math.min(capacity, tokens + (now - last) * rate)', 'if filled < 1 then return 0 end', 'redis.call("HSET", KEYS[1], "tokens", filled - 1, "last", now)', 'return 1')] },
          { id: 'f14', name: '合并记录', type: 'log', from: '代码仓库', size: '47 条', secs: [
            sec('#41 滑动窗口算法插件', '贡献者 hexo-lin。由 liuyihang 评审并合并，评审意见 14 条。'),
            sec('#47 漏桶算法插件', '贡献者 qinyu。由 liuyihang 评审并合并，评审意见 9 条。')] },
          { id: 'f15', name: 'coverage.txt', type: 'txt', from: '代码仓库', size: '3 KB', secs: [sec('测试汇总', '共 86 个测试，全部通过', 'limiter 包 91.3%', 'middleware 包 84.0%')] },
          { id: 'f16', name: '仓库主页截图.png', type: 'img', from: '你上传的', size: '312 KB', secs: [sec('截图内容', 'liuyihang / ratelimit-gateway', 'Star 1.2k　Fork 96', 'Used by 3 个仓库')] }
        ],
        claims: [
          { id: 'c11', text: '独立设计并实现基于令牌桶的限流中间件，支持按接口、按用户两级配置。', ev: 'ok', ok: true, tags: ['go', 'design'], src: { f: 'f11', loc: '「功能」一节', q: '基于令牌桶的限流，支持按接口、按用户两级配置' } },
          { id: 'c15', text: '用 Redis 和 Lua 脚本实现分布式限流，保证多实例下计数一致。', ev: 'ok', ok: true, tags: ['dist', 'cache'], src: { f: 'f12', loc: '第 4 节 分布式模式', q: '用一段 Lua 脚本完成「读取、计算、写回」，保证这三步是原子的' } },
          { id: 'c13', text: '通过连接复用和批量写日志，把下单接口的 P99 延迟从 210 毫秒降到 130 毫秒。', ev: 'self', ok: true, tags: ['perf'], from: '你自己填写的' },
          { id: 'c16', text: '项目在 GitHub 获得 1.2k star，被 3 个开源项目引用。', ev: 'ok', ok: true, tags: ['oss'], src: { f: 'f16', loc: '仓库主页', q: 'Star 1.2k　Fork 96' } },
          { id: 'c12', text: '对比令牌桶与滑动窗口后选定令牌桶，并做成可插拔的中间件。', ev: 'ok', ok: false, at: D(0, '19:40'), tags: ['design'], src: { f: 'f12', loc: '第 3 节 限流算法选型', q: '令牌桶只需保存剩余令牌数与上次填充时间，两个字段即可支持突发，因此选定令牌桶' } },
          { id: 'c17', text: '为核心模块编写 86 个单元测试，覆盖率 91%。', ev: 'ok', ok: false, at: D(0, '19:40'), tags: ['test', 'go'], src: { f: 'f15', loc: '测试汇总', q: 'limiter 包 91.3%' } },
          { id: 'c14', text: '推动两位外部贡献者合入限流算法插件。', ev: 'ok', ok: false, guess: true, at: D(0, '19:40'), tags: ['collab', 'oss'], src: { f: 'f14', loc: '#41、#47', q: '由 liuyihang 评审并合并' }, note: '这句是从合并记录推断的。是不是你推动的，要你来确认。' }
        ] },
      { id: 'p2', kind: 'proj', type: '竞赛项目', name: '校园智能问答助手', role: '后端负责人（团队 4 人）', time: '2025.03 至 2025.07',
        sum: '回答学生关于选课、奖学金、办事流程的问题，获省级科创赛一等奖。',
        files: [
          { id: 'f21', name: '系统设计文档.pdf', type: 'pdf', from: '你上传的', size: '1.4 MB', secs: [sec('第 2 章 问答流程', '问答流程分为检索、重排、生成三段。检索从校内文档库召回 20 条候选，重排保留 5 条，再交给模型生成回答并附上出处。'), sec('第 5 章 分工', '后端与检索：刘一航；前端：周同学；模型与评测：何同学；项目管理：钱同学。')] },
          { id: 'f22', name: '答辩幻灯片.pptx', type: 'ppt', from: '你上传的', size: '8.2 MB', secs: [sec('第 14 页 效果', '校内 500 题测试集', '准确率 71% → 86%', '平均响应时间 2.4 秒')] },
          { id: 'f23', name: '获奖证书.jpg', type: 'img', from: '你上传的', size: '640 KB', secs: [sec('证书内容', '2025 年省大学生科技创新大赛', '一等奖', '作品：校园智能问答助手　团队成员：刘一航 等 4 人')] }
        ],
        claims: [
          { id: 'c21', text: '负责检索与问答后端，设计「检索、重排、生成」三段流程。', ev: 'ok', ok: true, tags: ['py', 'llm', 'design'], src: { f: 'f21', loc: '第 2 章 问答流程', q: '问答流程分为检索、重排、生成三段' } },
          { id: 'c22', text: '在校内 500 题测试集上，把问答准确率从 71% 提升到 86%。', ev: 'ok', ok: true, tags: ['llm'], src: { f: 'f22', loc: '第 14 页', q: '准确率 71% → 86%' } },
          { id: 'c23', text: '获 2025 年省大学生科技创新大赛一等奖（团队 4 人，本人负责后端）。', ev: 'ok', ok: true, tags: [], src: { f: 'f23', loc: '证书正文', q: '一等奖' } },
          { id: 'c24', text: '协调前端和算法两位同学的接口约定，按周同步进度。', ev: 'self', ok: true, tags: ['collab'] }
        ] },
      { id: 'p3', kind: 'proj', type: '课程项目', name: '校园二手交易平台', role: '订单与支付模块（小组 3 人）', time: '2024.03 至 2024.06',
        sum: '本科软件工程课程的大作业，一个校内二手物品交易网站。',
        files: [
          { id: 'f31', name: '课程报告.pdf', type: 'pdf', from: '你上传的', size: '2.1 MB', secs: [sec('4.2 订单模块', '订单状态用状态机管理：待支付、已支付、已发货、已完成、已取消。每次状态变化都校验前置状态，非法流转直接拒绝。本模块由刘一航负责。'), sec('4.3 支付回调', '支付渠道可能对同一笔订单重复回调。回调进来先写支付流水，写入成功才更新订单状态。')] },
          { id: 'f32', name: 'schema.sql', type: 'code', from: '你上传的', size: '4 KB', secs: [sec('pay_flow 表', 'CREATE TABLE pay_flow (', '  id BIGINT PRIMARY KEY AUTO_INCREMENT,', '  order_id BIGINT NOT NULL,', '  channel_txn_no VARCHAR(64) NOT NULL,', '  UNIQUE KEY uk_channel_txn (channel_txn_no)', ');')] },
          { id: 'f33', name: '成绩单截图.png', type: 'img', from: '你上传的', size: '208 KB', secs: [sec('截图内容', '软件工程综合实践　95 分', '班级排名 2 / 61')] }
        ],
        claims: [
          { id: 'c31', text: '负责订单与支付模块，用状态机管理订单状态流转。', ev: 'ok', ok: true, tags: ['java', 'design'], src: { f: 'f31', loc: '4.2 订单模块', q: '订单状态用状态机管理' } },
          { id: 'c32', text: '在支付流水表上用唯一索引做幂等，重复回调不会重复入账。', ev: 'ok', ok: true, tags: ['dist', 'pay'], src: { f: 'f32', loc: 'pay_flow 表', q: '  UNIQUE KEY uk_channel_txn (channel_txn_no)' } },
          { id: 'c33', text: '课程项目成绩 95 分，全班第 2。', ev: 'ok', ok: true, tags: [], src: { f: 'f33', loc: '成绩单', q: '班级排名 2 / 61' } }
        ] },
      { id: 'p5', kind: 'proj', type: '黑客松', name: '会议纪要助手', role: '后端与部署（团队 3 人）', time: '2025.11',
        sum: '把会议录音转成文字，再整理成带待办事项的纪要。',
        files: [
          { id: 'f51', name: '项目录屏.mp4', type: 'video', from: '你上传的', size: '46 MB', secs: [sec('00:42 起', '上传一段 30 分钟的录音，约 2 分钟后得到分段纪要和 6 条待办。'), sec('片尾', '后端与部署：刘一航')] },
          { id: 'f52', name: '获奖证书.jpg', type: 'img', from: '你上传的', size: '590 KB', secs: [sec('证书内容', '2025 临江黑客松', '最佳创意奖')] }
        ],
        claims: [
          { id: 'c51', text: '48 小时内完成从录音转写到纪要生成的完整流程，负责后端和部署。', ev: 'ok', ok: true, tags: ['py', 'llm', 'ops'], src: { f: 'f51', loc: '00:42 起', q: '上传一段 30 分钟的录音，约 2 分钟后得到分段纪要和 6 条待办。' } },
          { id: 'c52', text: '获 2025 临江黑客松最佳创意奖。', ev: 'ok', ok: true, tags: [], src: { f: 'f52', loc: '证书正文', q: '最佳创意奖' } }
        ] },
      { id: 'i1', kind: 'intern', type: '实习', name: '云岫科技', role: '后端开发实习生 · 支付结算部', time: '2026.03 至 2026.08',
        sum: '参与支付对账服务的重构。',
        files: [
          { id: 'fi11', name: '实习证明.pdf', type: 'pdf', from: '你上传的', size: '180 KB', secs: [sec('正文', '兹证明刘一航于 2026 年 3 月 2 日至 2026 年 8 月 28 日在我司支付结算部实习，岗位为后端开发实习生。')] },
          { id: 'fi12', name: '实习总结（已脱敏）.docx', type: 'doc', from: '你上传的', size: '96 KB', secs: [sec('2 主要工作', '参与对账服务重构。本人负责差错处理模块的开发，包括差错分类、自动冲正和人工复核入口。'), sec('3 收获', '第一次完整经历从方案评审到上线的过程。')] }
        ],
        claims: [
          { id: 'ci11', text: '参与支付对账服务重构，负责差错处理模块。', ev: 'ok', ok: true, tags: ['java', 'pay'], src: { f: 'fi12', loc: '第 2 节 主要工作', q: '本人负责差错处理模块的开发' } },
          { id: 'ci12', text: '把对账任务从单线程改为分片并行，耗时从 47 分钟降到 9 分钟。', ev: 'self', ok: true, tags: ['perf'], from: '你自己填写的', why: '公司内部数据，不能带出' },
          { id: 'ci13', text: '定位并优化 3 条慢查询，最慢的一条从 2.3 秒降到 180 毫秒。', ev: 'self', ok: true, tags: ['sql'], from: '你自己填写的', why: '公司内部数据，不能带出' },
          { id: 'ci14', text: '和风控、财务两个团队对齐对账口径，梳理出 12 类差错场景。', ev: 'self', ok: true, tags: ['collab', 'pay'], from: '你自己填写的' }
        ] },
      { id: 'i2', kind: 'intern', type: '实习', name: '禾川科技', role: '全栈开发实习生', time: '2025.06 至 2025.09',
        sum: '参与客服问答机器人的开发。',
        files: [{ id: 'fi21', name: '实习证明.pdf', type: 'pdf', from: '你上传的', size: '172 KB', secs: [sec('正文', '兹证明刘一航于 2025 年 6 月 23 日至 2025 年 9 月 12 日在我司实习，岗位为全栈开发实习生，参与客服问答机器人的后端接口与知识库管理后台开发。')] }],
        claims: [
          { id: 'ci21', text: '负责客服问答机器人的后端接口和知识库管理后台。', ev: 'ok', ok: true, tags: ['py', 'fe'], src: { f: 'fi21', loc: '正文', q: '参与客服问答机器人的后端接口与知识库管理后台开发' } },
          { id: 'ci22', text: '接入 3 条业务线的知识库，日均调用量约 2 万次。', ev: 'self', ok: true, tags: ['llm'], from: '你自己填写的' }
        ] }
    ];
    /* 已上传、还没整理的材料 */
    s.inbox = [{ id: 'b1', name: '研一课程材料', at: D(0, '20:58'), st: 'new', files: [
      { name: '分布式系统/lab3-raft/raft.go', type: 'code', size: '38 KB', g: 'a' },
      { name: '分布式系统/lab3-raft/实验报告.pdf', type: 'pdf', size: '1.1 MB', g: 'a' },
      { name: '分布式系统/lab3-raft/test-output.txt', type: 'txt', size: '4 KB', g: 'a' },
      { name: '分布式系统/lab4-kv/server.go', type: 'code', size: '21 KB', g: 'a' },
      { name: '分布式系统/lab4-kv/设计说明.md', type: 'md', size: '5 KB', g: 'a' },
      { name: '编译原理/课程设计报告.pdf', type: 'pdf', size: '2.6 MB', g: 'b' },
      { name: '编译原理/src/parser.c', type: 'code', size: '29 KB', g: 'b' },
      { name: '编译原理/src/codegen.c', type: 'code', size: '33 KB', g: 'b' },
      { name: '编译原理/测试用例.zip', type: 'zip', size: '212 KB', g: 'b' }
    ] }];
    /* 上面这批材料整理出来的结果，整理时写进 exps */
    s.inboxPlan = { b1: [
      { g: 'a', id: 'p4', kind: 'proj', type: '课程实验', name: '分布式键值存储', role: '独立完成', time: '2024.10 至 2025.01', sum: '研一分布式系统课程的实验：先实现 Raft，再在上面做一个键值服务。',
        files: [
          { id: 'f41', name: 'lab3-raft/test-output.txt', type: 'txt', from: '你上传的', size: '4 KB', secs: [sec('测试输出', 'Test (3A): 选主 ... Passed', 'Test (3B): 日志复制 ... Passed', 'Test (3C): 持久化 ... Passed', 'Test (3D): 快照 ... Passed', 'PASS　ok　raft　214.6s')] },
          { id: 'f42', name: 'lab4-kv/设计说明.md', type: 'md', from: '你上传的', size: '5 KB', secs: [sec('读请求', '读请求也走一次日志提交，等这条日志被应用后再返回，保证读到的一定是最新的值（线性一致）。')] },
          { id: 'f43', name: 'lab3-raft/实验报告.pdf', type: 'pdf', from: '你上传的', size: '1.1 MB', secs: [sec('评分', '实验三：A　实验四：A')] }
        ],
        claims: [
          { id: 'c41', text: '用 Go 实现 Raft 的选主、日志复制和快照，通过课程全部 4 组测试。', ev: 'ok', ok: false, tags: ['go', 'dist'], src: { f: 'f41', loc: '测试输出', q: 'PASS　ok　raft　214.6s' } },
          { id: 'c42', text: '在 Raft 之上实现支持线性一致读的键值服务。', ev: 'ok', ok: false, tags: ['dist'], src: { f: 'f42', loc: '读请求', q: '保证读到的一定是最新的值（线性一致）' } },
          { id: 'c43', text: '两次实验评分均为 A。', ev: 'ok', ok: false, tags: [], src: { f: 'f43', loc: '评分', q: '实验三：A　实验四：A' } }
        ] },
      { g: 'b', id: 'p6', kind: 'proj', type: '课程设计', name: '简易 C 语言编译器', role: '独立完成', time: '2025.03 至 2025.06', sum: '研一编译原理课程设计：把 C 语言的一个子集编译成 x86 汇编。',
        files: [
          { id: 'f61', name: '课程设计报告.pdf', type: 'pdf', from: '你上传的', size: '2.6 MB', secs: [sec('2 总体设计', '编译器分为词法分析、递归下降语法分析、语义检查和 x86 代码生成四个阶段，支持函数、循环和一维数组。'), sec('5 测试', '62 个测试用例全部通过。')] }
        ],
        claims: [
          { id: 'c61', text: '实现词法分析、递归下降语法分析和 x86 代码生成，支持函数、循环和数组。', ev: 'ok', ok: false, tags: ['algo'], src: { f: 'f61', loc: '第 2 节 总体设计', q: '编译器分为词法分析、递归下降语法分析、语义检查和 x86 代码生成四个阶段' } },
          { id: 'c62', text: '通过全部 62 个测试用例。', ev: 'ok', ok: false, tags: ['test'], src: { f: 'f61', loc: '第 5 节 测试', q: '62 个测试用例全部通过。' } }
        ] }
    ] };

    /* ── 简历：通用版和各岗位的定制版，每一版是一条记录 ─────────── */
    const B = (id, c, t) => ({ id, c, t: t || '' });
    const itemsBase = () => [
      { exp: 'i1', bullets: [B('b1', 'ci11'), B('b2', 'ci12'), B('b3', 'ci13')] },
      { exp: 'i2', bullets: [B('b4', 'ci21'), B('b5', 'ci22')] },
      { exp: 'p1', bullets: [B('b6', 'c11'), B('b7', 'c15'), B('b8', null, '优化了接口性能。'), B('b9', 'c16')] },
      { exp: 'p2', bullets: [B('b10', 'c21'), B('b11', 'c22'), B('b12', 'c23')] },
      { exp: 'p3', bullets: [B('b13', 'c31'), B('b14', 'c32')] }
    ];
    const items9 = () => [
      { exp: 'i1', bullets: [B('b1', 'ci11'), B('b2', 'ci12'), B('b3', 'ci13'), B('b15', 'ci14')] },
      { exp: 'p1', bullets: [B('b6', 'c11'), B('b7', 'c15'), B('b8', null, '优化了接口性能。')] },
      { exp: 'p2', bullets: [B('b10', 'c21'), B('b11', 'c22')] },
      { exp: 'p3', bullets: [B('b13', 'c31'), B('b14', 'c32')] }
    ];
    s.resumes = [
      { id: 'r0v1', base: 'r0', name: '通用版', n: 1, locked: true, at: '2026-09-22T21:05', skills: s.profile.skills, pending: [], items: [{ exp: 'i2', bullets: [B('b4', 'ci21')] }, { exp: 'p2', bullets: [B('b10', 'c21'), B('b12', 'c23')] }, { exp: 'p3', bullets: [B('b13', 'c31')] }], log: '第一次整理' },
      { id: 'r0v2', base: 'r0', name: '通用版', n: 2, locked: true, at: '2026-10-16T23:12', skills: s.profile.skills, pending: [], items: itemsBase().map(it => (it.exp === 'p1' ? { exp: 'p1', bullets: [B('b6', 'c11'), B('b8', null, '优化了接口性能。')] } : it)), log: '加上了云岫科技的实习和限流网关' },
      { id: 'r0v3', base: 'r0', name: '通用版', n: 3, locked: true, at: '2026-11-02T22:40', skills: s.profile.skills, pending: [], items: itemsBase(), log: '补了分布式限流和开源数据' },
      { id: 'r9v1', base: 'r9', appId: 'a9', name: '澄明支付 · 支付核心后端', n: 1, locked: true, at: D(-1, '21:20'), skills: s.profile.skills, pending: [], items: items9(), log: '助手按任职要求从通用版调整：去掉禾川科技的实习，补上跨团队对齐口径这条' },
      { id: 'r9v2', base: 'r9', appId: 'a9', name: '澄明支付 · 支付核心后端', n: 2, locked: false, at: D(0, '20:47'), skills: s.profile.skills, items: items9(), log: '',
        pending: [
          { id: 'pd1', kind: 'edit', bid: 'b8', c: 'c13', before: '优化了接口性能。', after: '通过连接复用和批量写日志，把下单接口的 P99 延迟从 210 毫秒降到 130 毫秒。', why: '任职要求第 3 条要「能说清优化前后的数据和做法」，这句换成了项目经历里有具体数据的那条。' },
          { id: 'pd2', kind: 'move', exp: 'p3', to: 2, why: '「校园二手交易平台」里的支付回调幂等和这个职位的业务最相关，建议排到「校园智能问答助手」前面。' }
        ] }
    ];

    /* ── 投递：11 条。企业那边的动作都落在工作日；用哪版简历和时间线上写的一致 ─────────── */
    const F7 = ['已投递', '简历筛选', '笔试', '一面', '二面', 'HR 面', 'Offer'];
    const F6 = ['已投递', '简历筛选', 'AI 面试', '二面', 'HR 面', 'Offer'];
    const app = o => Object.assign({ flow: F7, st: 'go', src: 'mail', resume: 'r0v3', tl: [], ws: {} }, o);
    s.apps = [
      app({ id: 'a1', jobId: 'j_ly', co: 'ly', at: 5, resume: 'r0v2', note: '周五 16:30 · 张江，线下', upd: D(0, '21:32'), contact: '王老师',
        ev: { at: D(2, '16:30'), dur: 40, t: 'HR 面', where: '张江，线下' },
        tl: [['2026-11-02T20:10', '投递，用的是通用版第 2 版', 'hand'], ['2026-11-06T10:22', '简历通过', 'mail'], ['2026-11-10T19:00', '完成笔试', 'mail'], ['2026-11-13T15:00', '一面', 'mail'], ['2026-11-20T10:30', '二面', 'mail'], [D(0, '21:32'), '收到 HR 面邀请：周五 16:30，张江，线下', 'mail']] }),
      app({ id: 'a2', jobId: 'j_hm', co: 'hm', at: 4, src: 'sync', note: '周五 14:50 · 线上', upd: D(-1, '11:05'),
        ev: { at: D(2, '14:50'), dur: 60, t: '二面', where: '线上' },
        tl: [['2026-11-08T21:40', '投递，用的是通用版第 3 版', 'sync'], ['2026-11-12T16:02', '简历通过', 'sync'], ['2026-11-16T20:00', '完成笔试', 'sync'], ['2026-11-25T14:00', '一面', 'sync'], [D(-1, '11:05'), '一面通过，二面定在周五 14:50', 'sync']] }),
      app({ id: 'a3', jobId: 'j_ys', co: 'ys', at: 3, src: 'sync', note: '明天 14:00 · 线上', upd: D(-2, '17:20'),
        ev: { at: D(1, '14:00'), dur: 45, t: '一面', where: '线上' },
        tl: [['2026-11-15T22:05', '投递，用的是通用版第 3 版', 'sync'], ['2026-11-19T11:30', '简历通过', 'sync'], ['2026-11-24T20:00', '完成笔试', 'sync'], [D(-2, '17:20'), '笔试通过，一面定在周四 14:00', 'sync']] }),
      app({ id: 'a4', jobId: 'j_yz', co: 'yz', at: 2, note: '周六 20:00 前完成', upd: D(-2, '09:14'), warn: '官网需要验证码，助手没查到笔试安排有没有变化',
        dl: { at: D(3, '20:00'), t: '笔试截止', more: '在线笔试，120 分钟' },
        tl: [['2026-11-20T23:10', '投递，用的是通用版第 3 版', 'hand'], ['2026-11-27T10:05', '简历通过', 'mail'], [D(-2, '09:14'), '收到笔试通知：12 月 5 日 20:00 前完成', 'mail']] }),
      app({ id: 'a5', jobId: 'j_ba', co: 'ba', at: 2, st: 'wait', note: '笔试后第 15 天', upd: '2026-11-18T21:00', since: '2026-11-18',
        tip: '3 篇面经提到这家公司笔试后要等两到三周，现在还在正常范围内。',
        tl: [['2026-11-05T20:30', '投递，用的是通用版第 3 版', 'hand'], ['2026-11-11T14:12', '简历通过', 'mail'], ['2026-11-18T21:00', '完成笔试', 'mail']] }),
      app({ id: 'a6', jobId: 'j_tp', co: 'tp', at: 3, st: 'check', note: '有一封像是结果通知的邮件', upd: D(0, '21:32'),
        mail: { from: 'campus-notice@tuopu-hr.cn', usual: 'hr@tuopu.com', at: D(0, '18:47'), sub: '关于您应聘职位的进展通知', body: '刘一航同学：感谢您参加我司基础平台开发工程师岗位的面试。经综合评估，本次暂不安排后续环节，您的简历已进入人才库。祝求职顺利。' },
        tl: [['2026-11-03T19:45', '投递，用的是通用版第 3 版', 'hand'], ['2026-11-06T09:50', '简历通过', 'mail'], ['2026-11-13T20:00', '完成笔试', 'mail'], ['2026-11-26T10:00', '一面', 'mail'], [D(0, '21:32'), '识别到一封像是结果通知的邮件，发件地址和之前不一样，待核实', 'mail']] }),
      app({ id: 'a7', jobId: 'j_zw', co: 'zw', at: 0, st: 'wait', src: 'sync', note: '投递第 2 天', upd: D(-1, '22:15'), since: D(-1, '22:15').slice(0, 10),
        tl: [[D(-1, '22:15'), '投递，用的是通用版第 3 版', 'sync']] }),
      app({ id: 'a8', jobId: 'j_yzh', co: 'yzh', at: 3, st: 'end', resume: 'r0v2', note: '一面未通过', upd: '2026-11-24T16:40', endAt: '2026-11-24',
        tl: [['2026-11-01T21:00', '投递，用的是通用版第 2 版', 'hand'], ['2026-11-05T10:10', '简历通过', 'mail'], ['2026-11-09T20:00', '完成笔试', 'mail'], ['2026-11-19T15:30', '一面', 'mail'], ['2026-11-24T16:40', '收到结果：一面未通过', 'mail']],
        ws: { reviews: [{ id: 'rv1', round: '一面', at: '2026-11-19T21:05', notes: '问了订单超卖怎么处理，我只说了加锁，没说库存扣减的几种做法。问项目里的数字是怎么来的，对账那段没讲清楚。最后的算法题写出来了。', good: ['算法题按时写完，思路讲得清楚'], bad: ['库存超卖只答了加锁，没有比较乐观锁、扣减队列等做法', '被问到「47 分钟降到 9 分钟」怎么测的，没有讲清'], next: ['把「对账任务改为分片并行」练到 2 分钟内讲清', '补一补库存扣减的几种做法：加锁、乐观锁、扣减队列'] }] } }),
      app({ id: 'a9', jobId: 'j1', co: 'cm', flow: F6, at: -1, st: 'prep', src: 'sync', resume: 'r9v2', note: '12 月 9 日 23:59 截止', upd: D(0, '20:47'),
        dl: { at: '2026-12-09T23:59', t: '网申截止' },
        tl: [[D(-1, '21:05'), '开始准备，助手做了匹配分析', 'sys'], [D(-1, '21:20'), '助手生成定制简历第 1 版', 'sys'], [D(0, '20:47'), '定制简历第 2 版改了 2 处，等你确认', 'sys']] }),
      app({ id: 'a10', jobId: 'j_ls', co: 'ls', at: 6, st: 'offer', resume: 'r0v1', note: '12 月 10 日前答复', upd: '2026-11-27T10:12',
        dl: { at: '2026-12-10T18:00', t: 'Offer 答复截止' },
        offer: { form: '书面 Offer（邮件附件）', got: '2026-11-27', reply: '2026-12-10', month: '21k', n: 15, year: 31.5, sign: '2 万', fund: '12%', city: '苏州工业园区', wk: '双休，早 9 晚 6', team: '交易中台，做订单和结算', hukou: '可落户苏州', trial: '3 个月', unknown: [] },
        tl: [['2026-10-12T20:00', '投递，用的是通用版第 1 版', 'hand'], ['2026-10-20T10:00', '完成笔试', 'mail'], ['2026-10-29T14:00', '一面', 'mail'], ['2026-11-06T15:00', '二面', 'mail'], ['2026-11-17T11:00', 'HR 面', 'mail'], ['2026-11-27T10:12', '收到书面 Offer，12 月 10 日前答复', 'mail']] }),
      app({ id: 'a11', jobId: 'j_xz', co: 'xz', at: 6, st: 'offer', src: 'hand', resume: 'r0v2', note: '口头 Offer，书面还没到', upd: D(-1, '16:30'), contact: '孟老师',
        offer: { form: 'HR 电话口头告知', got: D(-1, '16:30').slice(0, 10), reply: '', month: '约 24k', n: 14, year: 33.6, sign: '', fund: '', city: '上海 · 徐汇', wk: '', team: '持续集成平台', hukou: '', trial: '', unknown: ['sign', 'fund', 'wk', 'reply', 'trial'], oral: true },
        tl: [['2026-10-18T21:10', '投递，用的是通用版第 2 版', 'hand'], ['2026-10-27T19:00', '完成笔试', 'mail'], ['2026-11-05T10:00', '一面', 'mail'], ['2026-11-13T16:00', '二面', 'mail'], ['2026-11-24T14:00', 'HR 面', 'mail'], [D(-1, '16:30'), 'HR 来电：口头 Offer，说书面的本周内发出', 'hand']] })
    ];
    s.apps.forEach(a => { a.tl = a.tl.map(x => ({ at: x[0], t: x[1], src: x[2] })); });

    s.cal = [{ id: 'e1', at: D(1, '09:30'), dur: 90, t: '组会', kind: 'cal' }, { id: 'e2', at: D(5, '19:00'), dur: 60, t: '开题讨论', kind: 'cal' }];
    /* 收藏和不感兴趣的职位在 seedAfter 里按条件挑 */
    s.fav = ['j1'];
    s.skip = [];
    s.snooze = {};
    s.seenJobs = {};

    /* 模拟面试记录。建议和提升计划一一对应：建议加进计划后，task 指向那条计划 */
    const T = (q, a, g, why) => ({ q, a, g, why: why || [] });
    s.mocks = [
      { id: 'm0', appId: 'a8', kind: 'mock', round: '一面', at: '2026-11-18T19:40', done: true, dur: 19, qs: [
        { key: 'perf', claim: 'ci12', turns: [T('讲一次你做的性能优化：优化前后的数据是多少，具体改了什么？', '实习的时候把对账任务改快了，从四十多分钟降到了十分钟以内。', 'weak', ['没有说清具体改了什么']), T('这个数字是怎么测出来的？', '就是看任务跑完的时间。', 'weak', ['回答太短，没有展开'])] },
        { key: 'collab', turns: [T('讲一次你和其他团队或同学意见不一致的经历：分歧是什么，最后怎么定的？', '好像没有特别大的分歧，一般都是商量着来。', 'miss', ['没有讲具体的事'])] },
        { key: 'sql', claim: 'ci13', turns: [T('讲一次你定位慢查询的过程：怎么发现的，怎么确认原因，最后怎么改的？', '有几条查询很慢，我加了索引就好了。', 'weak', ['没有说清怎么确认原因'])] },
        { key: 'go', claim: 'c11', turns: [T('讲一个你用 Go 或 Java 独立完成的模块，接口是怎么设计的？', JP.ANS.go.strong[0], 'good', ['讲清了接口设计和测试情况'])] }
      ], tips: [
        { id: 'tp01', kind: 'practice', t: '把「对账任务改为分片并行」练到 2 分钟内讲清', why: '只说了结果，没有说清具体改了什么、数字是怎么测的。', claim: 'ci12', key: 'perf', task: 'k2' },
        { id: 'tp02', kind: 'practice', t: '准备一个跨团队协作的例子，说清分歧和你做了什么', why: '这道题没有讲出具体的事。', key: 'collab', task: 'k3' },
        { id: 'tp03', kind: 'practice', t: '把定位慢查询的过程讲完整：怎么发现、怎么确认原因、怎么改', why: '只说了加索引，没有说清怎么确认原因。', claim: 'ci13', key: 'sql', task: 'k5' }
      ] },
      { id: 'm1', appId: 'a3', kind: 'mock', round: '一面', at: D(-1, '20:30'), done: true, dur: 23, qs: [
        { key: 'cache', turns: [T('缓存和数据库不一致的时候，你会怎么处理？', '我一般是先更新数据库再删缓存，删除失败的话放到消息队列里重试。读多写少的数据会再加一个过期时间兜底。', 'good', ['讲了具体做法和兜底办法'])] },
        { key: 'perf', claim: 'c13', turns: [T('讲一次你做的性能优化：优化前后的数据是多少，具体改了什么？', JP.ANS.perf.weak[0], 'good', ['有前后数据，也说了自己做的两处改动']), T('这个数字是怎么测出来的？用的什么工具和数据，测了几次？', JP.ANS.perf.weak[1], 'weak', ['有「记不太清」「应该是」这类说法', '没有给出具体数字'])] },
        { key: 'sql', claim: 'ci13', turns: [T('讲一次你定位慢查询的过程：怎么发现的，怎么确认原因，最后怎么改的？', JP.ANS.sql.strong[0], 'good', ['发现、原因、改法都讲到了'])] },
        { key: 'collab', turns: [T('讲一次你和其他团队或同学意见不一致的经历：分歧是什么，最后怎么定的？', JP.ANS.collab.weak[0], 'weak', ['没有说清分歧是什么', '看不出你本人做了什么']), T('这件事里哪一步是你推动的？', JP.ANS.collab.weak[1], 'weak', ['回答太短，没有展开'])] },
        { key: 'go', claim: 'c11', turns: [T('讲一个你用 Go 或 Java 独立完成的模块，接口是怎么设计的？', JP.ANS.go.strong[0], 'good', ['讲清了接口设计和测试情况'])] }
      ], tips: [
        { id: 'tp1', kind: 'evidence', t: '给「轻量限流网关」补一份压测记录', why: '被追问压测参数时没讲清，这条经历目前只有本人描述。', claim: 'c13', key: 'perf', task: 'k1' },
        { id: 'tp3', kind: 'practice', t: '准备一个跨团队协作的例子，说清分歧和你做了什么', why: '两次模拟面试这道题都没答好。', key: 'collab', task: 'k3' }
      ] }
    ];
    s.tasks = [
      { id: 'k1', t: '给「轻量限流网关」补一份压测记录', why: '被追问压测参数时没讲清，这条经历目前只有本人描述。', kind: 'evidence', claim: 'c13', from: 'm1', at: D(-1, '20:55'), due: D(4, '23:59'), done: false },
      { id: 'k2', t: '把「对账任务改为分片并行」练到 2 分钟内讲清', why: '只说了结果，没有说清具体改了什么、数字是怎么测的。', kind: 'practice', key: 'perf', claim: 'ci12', from: 'm0', at: '2026-11-18T20:02', done: false },
      { id: 'k3', t: '准备一个跨团队协作的例子，说清分歧和你做了什么', why: '两次模拟面试这道题都没答好。', kind: 'practice', key: 'collab', from: 'm0', at: '2026-11-18T20:02', done: false },
      { id: 'k5', t: '把定位慢查询的过程讲完整：怎么发现、怎么确认原因、怎么改', why: '只说了加索引，没有说清怎么确认原因。', kind: 'practice', key: 'sql', claim: 'ci13', from: 'm0', at: '2026-11-18T20:02', done: true, doneAt: D(-1, '20:55') },
      { id: 'k4', t: '补一补库存扣减的几种做法：加锁、乐观锁、扣减队列', why: '远舟科技一面被问到超卖，只答了加锁。', kind: 'practice', from: 'rv1', at: '2026-11-19T21:05', done: true, doneAt: '2026-11-27T22:10' }
    ];

    /* 助手动态。lg_refresh、lg_jobs 两条里的数字在 seedAfter 里按数据算 */
    s.log = [
      { id: 'lg_refresh', at: D(0, '21:32'), t: '刷新了投递进度，2 处有变化：朗域信息发来 HR 面邀请；拓扑互联有一封像是结果通知的邮件，发件地址和之前不一样，先标成待核实。' },
      { id: 'lg_jobs', at: D(0, '21:10'), t: '搜了一轮职位。', go: '/s/jobs' },
      { at: D(0, '20:58'), t: '收到你上传的「研一课程材料」，9 个文件，有空时可以整理成项目经历。', go: '/s/resume/import/b1' },
      { at: D(0, '20:47'), t: '澄明支付的定制简历改了 2 处，等你确认。', k: 'you', go: '/s/apps/a9/resume' },
      { at: D(0, '20:15'), t: '云栈科技官网要验证码，笔试安排有没有变化没查到，需要你自己看一眼。', k: 'halt', go: '/s/apps/a4' },
      { at: D(0, '19:40'), t: '读了一遍限流网关的代码仓库，新整理出 3 条经历描述，等你确认。', k: 'you', go: '/s/resume/exp/p1' },
      { at: D(-1, '21:20'), t: '开始准备「澄明支付 · 支付核心后端（校招）」：做了匹配分析，生成了定制简历第 1 版。', go: '/s/apps/a9' },
      { at: D(-1, '20:55'), t: '模拟面试的报告整理好了，有 2 条建议。', go: '/s/iv/report/m1' }
    ];
    s.msgs = [
      { id: 'n1', at: D(0, '21:32'), from: '朗域信息', kind: 'iv', src: 'mail', t: 'HR 面邀请', body: '周五 16:30，张江园区 B 座 3 楼，线下。联系人王老师。', appId: 'a1', read: false },
      { id: 'n5', at: D(0, '18:47'), from: '拓扑互联', kind: 'res', src: 'mail', t: '关于您应聘职位的进展通知', body: '发件地址和之前不一样，助手标成了待核实。', appId: 'a6', read: false },
      { id: 'n2', at: D(0, '18:05'), from: '栖云科技', kind: 'acc', src: 'sync', t: '申请查看你的项目材料', body: '想看「校园智能问答助手」的经历详情和来源材料，用于后端开发工程师（校招）的简历初筛。', read: false, go: '/s/resume?tab=open' },
      { id: 'n3', at: D(-1, '16:30'), from: '星栈软件', kind: 'offer', src: 'hand', t: '口头 Offer', body: 'HR 孟老师来电，月薪约 24k，14 薪。书面 Offer 说本周内发出。', appId: 'a11', read: true },
      { id: 'n4', at: D(-1, '11:05'), from: '禾木智能', kind: 'iv', src: 'sync', t: '二面安排', body: '一面通过。二面定在周五 14:50，线上，约 1 小时。', appId: 'a2', read: true },
      { id: 'n6', at: D(-2, '09:14'), from: '云栈科技', kind: 'iv', src: 'mail', t: '笔试通知', body: '请在 12 月 5 日 20:00 前完成在线笔试，时长 120 分钟。', appId: 'a4', read: true },
      { id: 'n7', at: '2026-11-27T10:12', from: '砺石科技', kind: 'offer', src: 'mail', t: '录用通知', body: '书面 Offer 见附件，请在 12 月 10 日前答复。', appId: 'a10', read: true },
      { id: 'n8', at: '2026-11-24T16:40', from: '远舟科技', kind: 'res', src: 'mail', t: '面试结果', body: '很遗憾，本次一面未通过。', appId: 'a8', read: true }
    ];

    /* 公开设置：简历要不要让企业搜到，公开到什么程度 */
    s.vis = { on: true, level: 2, hide: [],
      reqs: [{ id: 'vr1', co: '栖云科技', who: 'HR 李沐', job: '后端开发工程师（校招）', exp: 'p2', days: 7, why: '用于后端开发工程师（校招）的简历初筛', at: D(0, '18:05'), st: 'open' }],
      invites: [],
      log: [{ at: D(0, '16:20'), co: '栖云科技', what: '查看了你的简历摘要' }, { at: D(-2, '10:41'), co: '知微数据', what: '查看了你的简历摘要' }, { at: '2026-11-20T15:12', co: '禾木智能', what: '查看了你的简历摘要' }] };
    s.threads = { 'seeker|app:a9': [
      { id: 'ms1', who: 'me', at: D(0, '20:44'), text: '限流网关这段改一下，突出性能优化' },
      { id: 'ms2', who: 'ai', at: D(0, '20:45'), n: 3, steps: ['读取项目经历「轻量限流网关」', '对照任职要求第 3 条：有性能优化经验，能说清优化前后的数据和做法', '改写 1 处，调整 1 处顺序'], text: '改好了，简历上标出了 2 处修改，你确认一下。' },
      { id: 'ms3', who: 'ai', at: D(0, '20:47'), n: 0, steps: [], text: '另外，「把下单接口的 P99 延迟从 210 毫秒降到 130 毫秒」这句没找到对应的材料，现在标的是仅本人描述。要我去你的代码仓库里找找吗？', acts: [{ t: '查找材料', run: 'send', arg: '帮我找这句话的材料', pri: true, once: true }, { t: '暂不处理', run: 'noop', once: true }] }
    ], 'mgr|job:j2': [
      { id: 'ms4', who: 'ai', at: D(0, '15:21'), n: 0, steps: [], text: '按你写的 3 条工作内容起草了 5 条任职要求，每条后面写了是从哪来的。第 5 条来自上一轮实习招聘的复盘。你逐条看一下，可以直接改。' }
    ] };
    s.queue = [{ at: 8, k: 'zw_pass' }, { at: 20, k: 'ba_invite' }];

    /* ── 企业：澄明支付 ──────────────────────────────── */
    const j1 = {
      id: 'j1', co: 'cm', title: '支付核心后端开发工程师（校招）', short: '支付核心后端（校招）', type: '校招', cat: 'be', dir: '后端开发', city: '上海', area: '浦东 · 张江',
      pay: '22k 至 28k · 15 薪', min: 33, max: 42, hc: 4, st: 'open', site: 'in', srcName: '企业发布', wk: '双休', dl: '2026-12-09T23:59', posted: '2026-11-18', ver: 1, team: '支付核心组', owner: 'hr', mgr: 'mgr',
      cond: { grad: '2027 届', deg: '本科及以上', start: '2027 年 7 月前', days: '', len: '' },
      hard: { grad: 2027, deg: '本科', start: '2027 年 7 月前', city: '上海' },
      tasks: ['参与支付主链路（下单、支付、退款、对账）的开发和维护', '负责接口的性能和稳定性，包括限流、降级、幂等这些机制', '定位线上问题，补充监控和告警', '和产品、风控、财务等团队一起梳理需求和口径'],
      reqs: [
        { id: 'j1r1', key: 'go', text: '熟练使用 Go 或 Java，代码规范，有完整的项目经历', w: 3, vf: 'doc', ok: true, from: '对应工作内容第 1 条' },
        { id: 'j1r2', key: 'dist', text: '理解分布式系统的基本原理，做过限流、幂等、一致性相关的项目', w: 3, vf: 'doc', ok: true, from: '对应工作内容第 2 条' },
        { id: 'j1r3', key: 'perf', text: '有性能优化经验，能说清优化前后的数据和做法', w: 2, vf: 'both', ok: true, from: '对应工作内容第 2 条' },
        { id: 'j1r4', key: 'sql', text: '熟悉 MySQL，有慢查询定位和索引优化经验', w: 2, vf: 'both', ok: true, from: '对应工作内容第 3 条' },
        { id: 'j1r5', key: 'design', text: '能独立完成模块级的技术方案设计，说清方案取舍', w: 3, vf: 'doc', ok: true, from: '参考同类职位：14 个里有 11 个提到' },
        { id: 'j1r6', key: 'collab', text: '有跨团队协作的经历，能把事情推进到落地', w: 2, vf: 'iv', ok: true, from: '对应工作内容第 4 条' }
      ],
      plus: ['有支付、交易或金融相关的实习经历', '有开源项目或技术博客'], hist: [{ at: '2026-11-16T14:20', by: 'hr', t: '周岚新建职位，填写招聘条件' }, { at: '2026-11-17T10:05', by: 'mgr', t: '陈屹填写工作内容，确认 6 条任职要求' }, { at: '2026-11-18T09:30', by: 'hr', t: '周岚发布职位' }]
    };
    j1.duties = j1.tasks;
    const j2 = {
      id: 'j2', co: 'cm', title: '后端开发实习生', short: '后端开发实习生', type: '实习', cat: 'be', dir: '后端开发', city: '上海', area: '浦东 · 张江',
      pay: '250 元 / 天', min: 0, max: 0, hc: 2, st: 'draft', site: 'in', srcName: '企业发布', wk: '双休', dl: '2026-12-31T23:59', posted: '', ver: 0, team: '支付核心组', owner: 'hr', mgr: 'mgr',
      cond: { grad: '2028 届优先，2027 届也可以', deg: '本科及以上', start: '2027 年 1 月', days: '每周至少 4 天', len: '至少 6 个月' },
      hard: { grad: 2028, deg: '本科', start: '2027 年 1 月', city: '上海' },
      tasks: ['协助开发商户对账查询接口', '给支付回调链路补单元测试和压测脚本', '参与值班，处理简单的线上工单'],
      reqs: [
        { id: 'j2r1', key: 'go', text: '熟悉 Go 或 Java 中的一种，写过完整的课程项目或个人项目', w: 3, vf: 'doc', ok: false, by: 'ai', from: '参考「支付核心后端（校招）」第 1 条，按实习生放宽了要求' },
        { id: 'j2r2', key: 'sql', text: '了解 MySQL 的基本使用，会写常见查询', w: 2, vf: 'doc', ok: false, by: 'ai', from: '对应工作内容第 1 条：对账查询接口' },
        { id: 'j2r3', key: 'test', text: '写过单元测试，了解压测的基本做法', w: 2, vf: 'doc', ok: false, by: 'ai', from: '对应工作内容第 2 条：补单元测试和压测脚本' },
        { id: 'j2r4', key: 'obs', text: '遇到问题能自己查日志、查文档，说得清排查过程', w: 2, vf: 'iv', ok: false, by: 'ai', from: '对应工作内容第 3 条：值班处理工单' },
        { id: 'j2r5', key: 'collab', text: '沟通清楚，能按时同步进展', w: 2, vf: 'iv', ok: false, by: 'ai', from: '上一轮实习招聘复盘：这一条没有对应的面试题，建议这次写进要求并配上题目' }
      ],
      plus: ['有支付或电商相关的项目经历'], jd: null, okHr: true, okMgr: false,
      hist: [{ at: D(-1, '16:40'), by: 'hr', t: '周岚新建职位，填写招聘条件' }, { at: D(0, '15:20'), by: 'mgr', t: '陈屹填写工作内容 3 条' }, { at: D(0, '15:21'), by: 'ai', t: '助手按工作内容起草了 5 条任职要求，等陈屹确认' }]
    };
    j2.duties = j2.tasks;
    const j3 = {
      id: 'j3', co: 'cm', title: '风控数据分析实习生', short: '风控数据分析实习生', type: '实习', cat: 'data', dir: '数据分析', city: '上海', area: '浦东 · 张江',
      pay: '220 元 / 天', min: 0, max: 0, hc: 1, st: 'open', site: 'in', srcName: '企业发布', wk: '双休', dl: '2026-12-20T23:59', posted: '2026-11-20', ver: 1, team: '风控组', owner: 'hr', mgr: 'mgr',
      cond: { grad: '2028 届', deg: '本科及以上', start: '尽快到岗', days: '每周至少 3 天', len: '至少 4 个月' },
      hard: { grad: 2028, deg: '本科', start: '尽快到岗', city: '上海' },
      tasks: ['整理交易风控规则的命中数据，做日报和周报', '协助分析误拦截的交易，给出规则调整建议', '维护风控指标的数据看板'],
      reqs: [
        { id: 'j3r1', key: 'data', text: '熟悉 SQL，能独立完成取数和基本分析', w: 3, vf: 'doc', ok: true, from: '对应工作内容第 1 条' },
        { id: 'j3r2', key: 'py', text: '会用 Python 做数据处理', w: 2, vf: 'doc', ok: true, from: '对应工作内容第 2 条' },
        { id: 'j3r3', key: 'collab', text: '表达清楚，能把分析结论讲给业务同事听', w: 2, vf: 'iv', ok: true, from: '对应工作内容第 2 条' }
      ],
      plus: ['学过统计学或机器学习课程'], hist: [{ at: '2026-11-19T15:10', by: 'hr', t: '周岚新建职位，填写招聘条件' }, { at: '2026-11-20T10:20', by: 'mgr', t: '陈屹填写工作内容，确认 3 条任职要求' }, { at: '2026-11-20T11:00', by: 'hr', t: '周岚发布职位' }]
    };
    j3.duties = j3.tasks;
    const j4 = {
      id: 'j4', co: 'cm', title: '风控数据分析师（校招）', short: '风控数据分析师（校招）', type: '校招', cat: 'data', dir: '数据分析', city: '上海', area: '浦东 · 张江',
      pay: '18k 至 24k · 14 薪', min: 0, max: 0, hc: 1, st: 'draft', site: 'in', srcName: '企业发布', wk: '双休', dl: '2026-12-31T23:59', posted: '', ver: 0, team: '风控组', owner: 'hr', mgr: 'mgr',
      cond: { grad: '2027 届', deg: '本科及以上', start: '2027 年 7 月' },
      hard: { grad: 2027, deg: '本科', start: '2027 年 7 月', city: '上海' },
      tasks: ['分析支付渠道的误拦截率，排查异常波动', '用历史交易回测新规则，评估上线影响', '和产品、风控团队评审规则阈值，跟踪上线效果'],
      reqs: [
        { id: 'j4r1', key: 'data', text: '能用 SQL 分渠道计算误拦截率，解释指标口径', w: 3, vf: 'doc', ok: false, by: 'ai', from: '对应工作内容第 1 条' },
        { id: 'j4r2', key: 'py', text: '能用 Python 处理交易明细，对比规则调整前后的命中结果', w: 3, vf: 'doc', ok: false, by: 'ai', from: '对应工作内容第 2 条' },
        { id: 'j4r3', key: 'collab', text: '能向业务团队解释风险损失与用户体验之间的取舍', w: 2, vf: 'iv', ok: false, by: 'ai', from: '对应工作内容第 3 条' }
      ],
      plus: ['有支付风控或异常检测项目经历'], jd: null, okHr: true, okMgr: false,
      hist: [{ at: D(-1, '15:10'), by: 'hr', t: '周岚新建职位，填写招聘条件' }, { at: D(0, '10:20'), by: 'mgr', t: '陈屹填写工作内容 3 条' }, { at: D(0, '10:23'), by: 'ai', t: '助手起草了 3 条任职要求，等陈屹确认' }]
    };
    j4.duties = j4.tasks;

    /* 通知模板和题库先建好：生成候选人时，面试方案、邀请和结果通知都从这里取 */
    const tmpl = {
      invite: '{name}同学：\n你投递的「{job}」已通过简历筛选，邀请你参加一轮 AI 面试，约 {min} 分钟，{dl}前完成即可。面试围绕你简历上的项目，作答记录和报告会给到这个职位的招聘团队。\n澄明支付 招聘组',
      pass: '{name}同学：\n你已通过「{job}」的{round}，接下来是{next}。请在下面选一个你方便的时间。\n澄明支付 招聘组',
      outScreen: '{name}同学：\n感谢你投递澄明支付「{job}」。我们认真看了你的简历，综合评估后，这次没有进入面试环节。祝求职顺利。\n澄明支付 招聘组',
      out: '{name}同学：\n感谢你参加澄明支付「{job}」的{round}。综合评估后，本次暂不进入下一轮。感谢你付出的时间，祝求职顺利。\n澄明支付 招聘组'
    };
    const bankItems = {};
    ['go', 'dist', 'perf', 'sql', 'design', 'collab'].forEach(k => { bankItems[k] = (JP.QB[k] || []).map((q, i) => ({ id: 'q_' + k + (i + 1), q: q.q, f: q.f.slice(), by: 'mgr', at: '2026-11-17' })); });
    /* 上一轮复盘指出「沟通协作」没有固定的题，所以这一项现在是空的 */
    bankItems.collab = [];

    /* 候选人：按环节批量生成。简历内容由经历模板拼出，匹配结果和求职者端用同一套算法 */
    const L = JP.L, A = JP.A, r = JP.rng(1202);
    const used = {};
    const mkName = () => { for (;;) { const n = JP.pick(r, JP.NAMES.sur) + JP.pick(r, JP.NAMES.given); if (!used[n] && n !== '刘一航') { used[n] = 1; return n; } } };
    const p2 = n => (n < 10 ? '0' : '') + n;
    /* 候选人的简历按水平分三档：2 经历扎实、多数有材料；1 一般；0 经历少、材料少 */
    const mkExps = (job, lv) => {
      const need = job.reqs.map(q => q.key), fit = t => t.b.filter(x => need.includes(x[0])).length;
      const projs = JP.shuffle(r, JP.PROJ_T.filter(t => fit(t) >= (lv ? 2 : 1))), interns = JP.INTERN_T.filter(t => fit(t) >= 2);
      const mk = (t, n, p) => JP.shuffle(r, t.b.filter(x => need.includes(x[0]))).slice(0, n).map(x => { const ok = !!x[2] && r() < p; return { t: x[1] + '。', key: x[0], ev: ok ? 'ok' : 'self', srcName: ok ? x[2] : '' }; });
      const out = [], m1 = 3 + Math.floor(r() * 4);
      if (interns.length && r() < [0.15, 0.6, 0.9][lv]) { const t = JP.pick(r, interns); out.push({ kind: 'intern', name: JP.pick(r, JP.INTERN_COS), role: t.role, time: '2026.' + p2(m1) + ' 至 2026.' + p2(Math.min(9, m1 + 3)), bullets: mk(t, lv === 2 ? 3 : 2, 0) }); }
      projs.slice(0, [1, 2, 2][lv]).forEach((t, i) => { const y = 2025 - i, m0 = 3 + Math.floor(r() * 4), len = 2 + Math.floor(r() * 4); out.push({ kind: 'proj', name: t.name, role: t.role, time: y + '.' + p2(m0) + ' 至 ' + y + '.' + p2(m0 + len - 1), bullets: mk(t, [2, 3, 4][lv], [0.3, 0.65, 0.95][lv]) }); });
      return out;
    };
    let cn = 0;
    const mkCand = (job, stage, lv) => {
      const sc = JP.pick(r, lv ? JP.SCHOOLS.slice(0, 8) : JP.SCHOOLS.slice(5));
      return { id: 'c' + (++cn), jobId: job.id, name: mkName(), sch: sc[0], tier: sc[1], deg: r() < 0.45 ? '硕士' : '本科', grad: job.hard.grad, major: JP.pick(r, JP.MAJORS),
        start: job.type === '实习' ? JP.pick(r, ['随时可以到岗', '一周内到岗', '两周内到岗']) : job.hard.grad + ' 年 7 月',
        src: r() < 0.82 ? '主动投递' : '内推', stage, sub: '', notes: [], acts: [], decisions: [], resumeN: 1 + Math.floor(r() * 3), exps: mkExps(job, lv) };
    };

    /* 每位候选人的时间线，从「最近发生的一步」往回排。
       企业这边的操作落在工作日 9:30 到 18:30；面试排在工作日的整点或半点；候选人自己的操作（投递、作答）不限工作日。 */
    const HOUR = 3600000;
    const dayAt = (d, off, h, m) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + off, h, m);
    const isWork = d => d.getDay() % 6 !== 0;
    const mins = d => d.getHours() * 60 + d.getMinutes();
    const workBefore = (t, lo, hi) => {
      let d = new Date(JP.D(t).getTime() - (lo + r() * (hi - lo)) * HOUR);
      for (;;) {
        if (!isWork(d) || mins(d) < 570) d = dayAt(d, -1, 16 + Math.floor(r() * 2), Math.floor(r() * 60));
        else if (mins(d) > 1110) d = dayAt(d, 0, 16 + Math.floor(r() * 2), Math.floor(r() * 60));
        else return d;
      }
    };
    const ownBefore = (t, lo, hi) => { const d = new Date(JP.D(t).getTime() - (lo + r() * (hi - lo)) * HOUR); return d.getHours() < 8 ? dayAt(d, -1, 20 + Math.floor(r() * 3), Math.floor(r() * 60)) : d; };
    const SLOTS = [[10, 0], [10, 30], [14, 0], [15, 0], [16, 0], [16, 30]];
    const slotBefore = (t, gap) => {
      const lim = new Date(JP.D(t).getTime() - gap * HOUR);
      for (let off = 0; off < 9; off++) {
        const day = dayAt(lim, -off, 0, 0); if (!isWork(day)) continue;
        const ok = SLOTS.map(x => dayAt(day, 0, x[0], x[1])).filter(x => x <= lim);
        if (ok.length) return ok[ok.length - 1 - Math.floor(r() * Math.min(2, ok.length))];
      }
      return lim;
    };
    /* 一位候选人从投递到发 Offer 依次经过的每一步 */
    const STEPS = ['apply', 'toMgr', 'toAi', 'planOk', 'invite', 'aiDone', 'review', 'toR2', 'r2Note', 'r2', 'r2Eval', 'toHr', 'hrNote', 'hrIv', 'toOffer', 'offer'];
    const STG_OF = { apply: 'screen', toMgr: 'mgr', toAi: 'ai', planOk: 'ai', invite: 'ai', aiDone: 'ai', review: 'ai', toR2: 'r2', r2Note: 'r2', r2: 'r2', r2Eval: 'r2', toHr: 'hr', hrNote: 'hr', hrIv: 'hr', toOffer: 'offer', offer: 'offer' };
    /* pace 小于 1 表示这位的流程走得快 */
    const back = (last, at, pace) => {
      const tm = {}, p = pace || 1; let t = JP.D(at); tm[last] = t;
      for (let i = STEPS.indexOf(last) - 1; i >= 0; i--) {
        const k = STEPS[i];
        t = k === 'apply' ? ownBefore(t, 5 * p, 28 * p) : k === 'aiDone' ? ownBefore(t, 2, 16 * p) : k === 'invite' ? workBefore(t, 5, 40 * p)
          : k === 'r2' || k === 'hrIv' ? slotBefore(t, 1.2) : k === 'r2Note' || k === 'hrNote' ? workBefore(t, 40 * p, 68 * p) : k === 'toMgr' ? workBefore(t, 2, 22 * p) : workBefore(t, 0.6, 6 * p);
        tm[k] = t;
      }
      return tm;
    };
    const cands = [], feed = [];
    const jn = j => j.short || j.title;
    const joinT = a => (a.length > 1 ? a.slice(0, -1).join('、') + '和' + a[a.length - 1] : a[0] || '');
    const R2_NOTES = ['方案讲得清楚，对异常情况考虑比较全。', '对自己项目里的取舍讲得明白，追问幂等时答得有条理。', '代码题写得干净，边界情况主动提到了。'];
    const HR_NOTES = ['意向明确，到岗时间没问题。', '对团队做的事了解得比较清楚，期望薪资在范围内。'];
    /* o.last 是最近发生的一步，o.at 是它的时间。已淘汰的给 o.from（在哪个环节被淘汰）和 o.sent（通知发出的时间，还没发就给 o.decided）。 */
    const add = (job, lv, o) => {
      const stage = o.from ? 'out' : STG_OF[o.last], c = mkCand(job, stage, lv), name = jn(job);
      if (o.hardFail) { c.grad = job.hard.grad - 1; c.start = '随时可以到岗'; }
      const rows = L.matchOf(job, L.candClaims(c)), sum = L.matchSum(rows);
      let outAt = null, last = o.last, at = o.at;
      if (o.from) {
        outAt = o.sent ? workBefore(o.sent, 0.5, 5) : JP.D(o.decided);
        last = { screen: 'apply', mgr: 'toMgr', ai: 'review', r2: 'r2Eval' }[o.from];
        at = last === 'apply' ? ownBefore(outAt, 5, 26) : workBefore(outAt, 0.6, last === 'toMgr' ? 22 : 6);
      }
      const tm = back(last, at, o.pace), has = k => !!tm[k], iso = k => JP.iso(tm[k]);
      const act = (when, by, t) => c.acts.push({ at: JP.iso(JP.D(when)), by, t: JP.sp(t) });
      const decide = (from, when, pass, note) => c.decisions.push({ stage: from, by: 'mgr', at: JP.iso(JP.D(when)), pass, note: note || '' });
      /* 候选人收到通知后选了面试时间 */
      const picked = (noteAt, ivAt, round) => { const when = new Date(Math.min(noteAt.getTime() + (1 + r() * 5) * HOUR, NOW0.getTime() - 25 * 60000)); feed.push({ at: JP.iso(when), from: c.name, t: JP.sp('选了' + round + '时间：' + JP.fmt.mdw(ivAt) + ' ' + JP.fmt.hm(ivAt)), cand: c.id }); };
      c.at = iso('apply'); c.hist = [{ s: 'screen', at: c.at, by: 'sys' }];
      feed.push({ at: c.at, from: c.name, t: '投递了「' + name + '」', cand: c.id });
      if (has('toMgr')) { c.hist.push({ s: 'mgr', at: iso('toMgr'), by: 'hr' }); act(tm.toMgr, 'hr', '通过简历初筛，进入业务复筛'); }
      if (has('toAi')) {
        const gaps = rows.filter(x => x.st !== 'ok').map(x => x.req.key), rest = job.reqs.map(q => q.key).filter(k => !gaps.includes(k) && k !== 'go');
        const keys = gaps.concat(rest).slice(0, Math.min(4, Math.max(2, gaps.length)));
        c.hist.push({ s: 'ai', at: iso('toAi'), by: 'mgr' });
        act(tm.toAi, 'mgr', '安排 AI 面试，重点核实：' + keys.map(k => JP.SK[k]).join('、'));
        c.iv = { keys, plan: { qs: A.planDraft(c, keys, bankItems), ok: false, at: iso('toAi') }, invite: null, done: null, report: null };
        c.sub = 'plan';
      }
      if (has('planOk')) { Object.assign(c.iv.plan, { ok: true, by: 'mgr', at: iso('planOk') }); act(tm.planOk, 'mgr', '确认面试方案，共 ' + c.iv.plan.qs.length + ' 道题'); c.sub = 'invite'; }
      if (last === 'planOk') {
        const dl = JP.iso(dayAt(tm.planOk, 3, 23, 59));
        c.pending = { kind: 'invite', dl, draft: A.fill(tmpl.invite, {
          name: c.name, job: name, min: Math.max(10, c.iv.plan.qs.length * 7), dl: JP.fmt.mdw(dl) + ' ' + JP.fmt.hm(dl)
        }) };
      }
      if (has('invite')) {
        const dl = JP.iso(dayAt(tm.invite, 3, 23, 59));
        c.iv.invite = { at: iso('invite'), dl, by: 'hr', text: A.fill(tmpl.invite, { name: c.name, job: name, min: Math.max(10, c.iv.plan.qs.length * 7), dl: JP.fmt.mdw(dl) + ' ' + JP.fmt.hm(dl) }) };
        act(tm.invite, 'hr', '发出 AI 面试邀请'); c.sub = 'invited';
      }
      if (has('aiDone')) {
        const bad = o.from === 'ai';
        c.iv.done = { at: iso('aiDone') };
        c.iv.report = { at: iso('aiDone'), items: c.iv.plan.qs.map((x, i) => {
          const g = bad ? (i < 2 || r() < 0.6 ? 'weak' : 'good') : (i === 0 || r() < 0.72 ? 'good' : 'weak');
          return { key: x.key, q: x.q, quotes: [(JP.QUOTES[x.key] || JP.QUOTES.go)[g === 'good' ? 0 : 1]], g, ai: g === 'good' ? (r() < 0.3 ? 5 : 4) : (r() < 0.4 ? 3 : 2), score: null, note: '' };
        }) };
        feed.push({ at: iso('aiDone'), from: c.name, t: '完成了 AI 面试', cand: c.id });
        c.sub = 'report';
      }
      if (has('review')) {
        const rep = c.iv.report;
        rep.items.forEach(it => { it.score = Math.max(1, it.ai - (r() < 0.25 ? 1 : 0)); });
        const gd = rep.items.filter(it => it.score >= 4).map(it => JP.SK[it.key]), wk = rep.items.filter(it => it.score < 4).map(it => JP.SK[it.key]);
        rep.reviewed = { by: 'mgr', at: iso('review') };
        rep.note = JP.sp((gd.length ? joinT(gd) + '讲得清楚。' : '') + (wk.length ? joinT(wk) + '还不够具体，' + (o.from === 'ai' ? '追问之后也没有讲出本人做了什么。' : '下一轮建议再问。') : ''));
        act(tm.review, 'mgr', '复核了 AI 面试报告'); c.sub = 'decide';
      }
      if (has('toR2')) { c.hist.push({ s: 'r2', at: iso('toR2'), by: 'mgr' }); decide('ai', tm.toR2, true); act(tm.toR2, 'mgr', 'AI 面试后决定：进入二面'); c.r2 = { by: 'mgr', where: '线上', at: '' }; c.sub = 'notify'; }
      if (has('r2Note')) { act(tm.r2Note, 'hr', '发出 AI 面试通过通知，给了 3 个可选时间'); c.sub = 'slot'; }
      if (has('r2Note') && (has('r2') || o.r2At)) { c.r2.at = has('r2') ? iso('r2') : o.r2At; picked(tm.r2Note, c.r2.at, '二面'); c.sub = has('r2') ? 'eval' : ''; }
      if (has('r2Eval')) {
        /* 二面主要看写代码、分布式和方案设计；没通过的那位低分落在方案设计上，和评价、淘汰原因是同一件事 */
        const fail = o.from === 'r2', pick3 = ['go', 'dist', 'design'].filter(k => job.reqs.some(q => q.key === k)), ks = pick3.length === 3 ? pick3 : job.reqs.slice(0, 3).map(q => q.key), sc = {};
        ks.forEach((k, i) => { sc[k] = fail ? [4, 3, 2][i] : 4 + (r() < 0.4 ? 1 : 0); });
        c.r2.eval = { scores: sc, note: fail ? '方案设计题只讲了最后的做法，问到为什么不用另一种时答不上来。代码基础不错。' : JP.pick(r, R2_NOTES), pass: !fail, at: iso('r2Eval'), by: 'mgr' };
        c.r2.done = true; act(tm.r2Eval, 'mgr', '提交了二面评价：' + (fail ? '建议不通过' : '建议通过')); c.sub = 'decide';
      }
      if (has('toHr')) { c.hist.push({ s: 'hr', at: iso('toHr'), by: 'mgr' }); decide('r2', tm.toHr, true); act(tm.toHr, 'mgr', '二面后决定：进入 HR 面'); c.hrIv = { by: 'hr', where: '线上', at: '' }; c.sub = 'notify'; }
      if (has('hrNote')) { act(tm.hrNote, 'hr', '发出二面通过通知，给了 3 个可选时间'); c.sub = 'slot'; }
      if (has('hrNote') && (has('hrIv') || o.hrAt)) { c.hrIv.at = has('hrIv') ? iso('hrIv') : o.hrAt; picked(tm.hrNote, c.hrIv.at, 'HR 面'); c.sub = has('hrIv') ? 'eval' : ''; }
      if (has('toOffer')) {
        const evAt = new Date(Math.min(tm.hrIv.getTime() + (50 + r() * 20) * 60000, tm.toOffer.getTime() - 6 * 60000));
        c.hrIv.eval = { scores: {}, note: JP.pick(r, HR_NOTES), pass: true, at: JP.iso(evAt), by: 'hr' }; c.hrIv.done = true;
        act(evAt, 'hr', '提交了 HR 面评价：建议通过');
        c.hist.push({ s: 'offer', at: iso('toOffer'), by: 'mgr' }); decide('hr', tm.toOffer, true); act(tm.toOffer, 'mgr', 'HR 面后决定：进入 Offer');
        c.offer = { st: 'draft', month: '24k', n: 15, sign: '', fund: '12%', reply: '' }; c.sub = 'draft';
      }
      if (has('offer')) { Object.assign(c.offer, { st: 'sent', at: iso('offer'), reply: JP.iso(dayAt(tm.offer, 7, 18, 0)) }); act(tm.offer, 'hr', '发出 Offer'); c.sub = 'sent'; }
      if (o.from) {
        const from = o.from, wk = from === 'ai' ? c.iv.report.items.filter(it => it.score < 4).map(it => JP.SK[it.key]) : [];
        const reason = o.hardFail ? '硬性条件不符：届别'
          : from === 'screen' ? (sum.none * 2 >= rows.length ? '任职要求里多数没有相关经历' : '同批候选人里匹配度靠后')
          : from === 'mgr' ? (sum.none >= 2 ? '项目经历和岗位方向差得比较远' : '同批候选人里匹配度靠后')
          : from === 'ai' ? JP.sp('AI 面试里' + joinT(wk) + '没有讲清') : '二面的方案设计题没有讲清取舍';
        const by = from === 'screen' ? 'hr' : 'mgr';
        const text = A.fill(from === 'screen' || from === 'mgr' ? tmpl.outScreen : tmpl.out, { name: c.name, job: name, round: JP.STG[from].see });
        c.out = { stage: from, at: JP.iso(outAt), by, reason, notice: o.sent ? { sent: o.sent, text } : { sent: '', draft: text } };
        if (from === 'ai' || from === 'r2') { decide(from, outAt, false, reason); act(outAt, 'mgr', JP.STG[from].t + '后决定：不进入下一轮'); } else act(outAt, by, '淘汰：' + reason);
        if (o.sent) act(o.sent, 'hr', '发出结果通知');
        c.sub = '';
      }
      c.hard = L.hardOf(job, { grad: c.grad, deg: c.deg, city: job.city, start: c.start });
      cands.push(c);
      return c;
    };
    /* 「支付核心后端（校招）」11 月 18 日发布：初筛 3 人、业务复筛 2 人、AI 面试 3 人、二面 2 人、HR 面 1 人、Offer 1 人、已淘汰 6 人 */
    add(j1, 2, { last: 'apply', at: D(-1, '20:14') }); add(j1, 1, { last: 'apply', at: D(-1, '23:02') }); add(j1, 0, { last: 'apply', at: D(0, '11:26') });
    add(j1, 2, { last: 'toMgr', at: D(0, '10:25') }); add(j1, 1, { last: 'toMgr', at: D(-1, '15:40') });
    add(j1, 2, { last: 'toAi', at: D(0, '14:35') }); add(j1, 1, { last: 'invite', at: D(-1, '11:20') }); add(j1, 2, { last: 'aiDone', at: D(0, '19:26') });
    add(j1, 2, { last: 'r2Note', at: D(-1, '14:10'), r2At: D(1, '15:00') }); add(j1, 2, { last: 'r2', at: D(-1, '16:00') });
    add(j1, 2, { last: 'hrNote', at: D(0, '11:05'), hrAt: D(2, '10:30'), pace: 0.6 });
    add(j1, 2, { last: 'offer', at: D(-1, '17:10'), pace: 0.5 });
    add(j1, 1, { from: 'screen', sent: D(-5, '10:00'), hardFail: true });
    add(j1, 0, { from: 'screen', sent: D(-6, '15:30') });
    add(j1, 1, { from: 'mgr', sent: D(-6, '11:20') });
    add(j1, 1, { from: 'mgr', sent: D(-7, '17:05') });
    add(j1, 1, { from: 'ai', decided: D(0, '17:20') });
    add(j1, 2, { from: 'r2', sent: D(-2, '14:40'), pace: 0.6 });
    /* 「风控数据分析实习生」11 月 20 日发布 */
    add(j3, 1, { last: 'apply', at: D(-1, '19:37') }); add(j3, 2, { last: 'apply', at: D(0, '13:18') }); add(j3, 2, { last: 'toMgr', at: D(0, '11:40') }); add(j3, 2, { last: 'invite', at: D(0, '15:10') });
    add(j3, 0, { from: 'screen', sent: D(-5, '09:30') }); add(j3, 2, { last: 'r2Note', at: D(0, '10:15'), r2At: D(2, '14:00'), pace: 0.6 });
    /* 保留已有候选人的编号，补一份已确认方案、待 HR 发出的邀请。 */
    add(j1, 2, { last: 'planOk', at: D(0, '16:15') });
    /* 候选人动态：最近三天里候选人自己做的事 */
    const since = dayAt(NOW0, -2, 0, 0);
    const emsgs = feed.filter(x => JP.D(x.at) >= since).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 12).map((x, i) => Object.assign({ id: 'em' + (i + 1) }, x));

    s.ent = {
      co: 'cm', jobs: [j1, j2, j3, j4], cands,
      members: JP.hiringMembers(),
      bank: { ver: 4, at: '2026-11-17T10:30', items: bankItems },
      sla: { evalRemind: false, hours: 24 },
      tmpl,
      pool: [], treqs: [], tinv: [],
      review: {
        job: '后端开发实习生（2026 暑期）', closed: '2026-06-12', hc: 4,
        funnel: [['投递', 212], ['通过简历初筛', 64], ['完成 AI 面试', 41], ['进入二面', 17], ['发出 Offer', 6], ['入职', 4]],
        time: [['简历初筛', 1.8], ['业务复筛', 2.4], ['AI 面试', 3.9], ['二面', 5.2], ['发出结果', 4.6]],
        finds: [
          { id: 'fd1', t: '「沟通协作」这条要求没有对应的面试题', d: '进入二面的 17 人里，15 人这一项直到发 Offer 都没有面试记录，只能凭印象判断。', fix: '给题库加 2 道沟通协作的题，并在面试方案里默认带上', add: { key: 'collab', qs: ['讲一次你和同学或同事意见不一致的经历：分歧是什么，最后怎么定的？', '讲一次你需要别人配合才能完成的事：你是怎么推进的？'] }, st: 'open' },
          { id: 'fd2', t: '结果通知发得晚', d: '面试结束到发出结果平均 4.6 天，其中 3.1 天是在等面试评价。有 11 位候选人在等待期间接了别家的 Offer。', fix: '面试结束 24 小时内没有填评价，自动提醒面试官', sla: true, st: 'open' },
          { id: 'fd3', t: '「熟悉 MySQL」这道题分不出高低', d: '41 人里 38 人拿到 4 分以上，这道题基本是在背概念。', fix: '换成一道定位慢查询的情景题', swap: { key: 'sql', q: '给你一条执行了 3 秒的查询和它的执行计划，讲讲你会怎么一步步定位原因。' }, st: 'open' }
        ],
        voice: [{ t: '面完一周没消息，后来才知道过了。', at: '2026-05-21' }, { t: 'AI 面试追问得很细，但不知道自己答得怎么样。', at: '2026-05-18' }, { t: '问题都是围绕我的项目问的，感觉比较公平。', at: '2026-05-15' }]
      },
      msgs: emsgs
    };
    /* 人才搜索里已有的往来。对象从生成的人才里按条件挑：申请过、邀请过的是 2027 届做后端的；存进企业人才库的两位各有原因 */
    const tal = L.genTalents(), be = g => tal.filter(t => t.grad === g && t.dir === '后端开发' && t.level >= 2), b27 = be(2027), b28 = be(2028);
    const tA = (b27[0] || tal[0]).id, tB = (b27[1] || tal[1]).id, tC = (b27[2] || tal[2]).id, tD = (b28[0] || tal[3]).id;
    s.ent.treqs = [{ id: 'tq2', tid: tB, jobId: 'j1', why: '用于「支付核心后端（校招）」的简历初筛', at: D(-1, '14:05'), st: 'wait', days: 7 }, { id: 'tq1', tid: tA, jobId: 'j1', why: '用于「支付核心后端（校招）」的简历初筛', at: D(-2, '10:30'), st: 'ok', days: 7, okAt: D(-2, '19:12') }];
    s.ent.tinv = [{ id: 'ti1', tid: tA, jobId: 'j1', at: D(-1, '09:40'), st: 'sent' }];
    s.ent.pool = [{ tid: tD, at: D(-5, '16:20'), tags: ['实习'], note: '项目做得扎实。2028 届，校招职位投不了，有实习职位时再联系' }, { tid: tC, at: D(-6, '11:00'), tags: ['春招'], note: '这一轮名额不多，春招有补录再联系' }];
    const myC = [];
    s.exps.forEach(e => e.claims.forEach(c => { if (c.ok) myC.push({ id: c.id, text: c.text, ev: c.ev, tags: c.tags, exp: e.id, expName: e.name }); }));
    s.apps.forEach(a => { const job = a.jobId === 'j1' ? j1 : JP.JOBMAP[a.jobId]; a.ws.sig = L.sigOf(job, myC); a.ws.matchAt = a.tl[0].at; });
    return s;
  };

  /* 要先有全部数据才算得出来的几处：收藏和不感兴趣的职位、偏好的来源说明、助手动态里的数字 */
  JP.seedAfter = s => {
    const L = JP.L, byScore = (a, b) => b.score - a.score;
    const open = L.jobsPass().filter(v => !v.app && v.job.cat === 'be' && v.job.type === '校招'), isPay = v => v.hits.includes('支付、交易方向');
    const pay = open.filter(v => isPay(v) && v.job.wk !== '大小周').sort(byScore).slice(0, 2), other = open.filter(v => !isPay(v) && v.job.wk === '双休').sort(byScore).slice(0, 1);
    s.fav = ['j1'].concat(pay.map(v => v.job.id), other.map(v => v.job.id));
    s.skip = open.filter(v => v.job.wk === '大小周' && !s.fav.includes(v.job.id)).sort(byScore).slice(0, 3).map(v => v.job.id);
    const pf3 = JP.by(s.prefs, 'pf3'), pf4 = JP.by(s.prefs, 'pf4');
    pf3.from = '你收藏的 ' + s.fav.length + ' 个职位里，' + (1 + pay.length) + ' 个是这个方向';
    if (s.skip.length >= 2) pf4.from = '你对 ' + s.skip.length + ' 个标注大小周的职位点了不感兴趣'; else s.prefs = s.prefs.filter(p => p.id !== 'pf4');
    JP.rev++;
    const fresh = L.jobsOpen().filter(v => v.isNew).length, inRec = L.jobsRec().filter(v => v.isNew).length;
    JP.by(s.log, 'lg_jobs').t = fresh ? '搜了一轮职位，今天新增 ' + fresh + ' 个' + (inRec ? '，其中 ' + inRec + ' 个排进了推荐。' : '，都没有排进推荐。') : '搜了一轮职位，今天没有新增。';
    JP.by(s.log, 'lg_refresh').t = '刷新了 ' + L.appSets().live.length + ' 条投递的进度，2 处有变化：朗域信息发来 HR 面邀请；拓扑互联有一封像是结果通知的邮件，发件地址和之前不一样，先标成待核实。';
  };
})();
