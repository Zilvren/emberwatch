# The end · 四面骰重做版验证记录

2026-12-20（北京时间） · Pink/Cocos Web Desktop · `codex/four-suit-rebuild` · V2.15 无花色奖励与自身当令发光已实装并经原生 Web 验证。以下保留旧版验证作为对照。归档于 `viking://~/resources/projects/the-end/docs/four-suit-verification.md`。

## V2.15 花色与构筑验证

- 用户确认去掉 17 张底池押注、16 张通用奖励的原生花色，保留 39 张有色奖励和 72 张奖励总数。V2.14 和 V2.15 的费用、伤害、筹码、赔率等数据逐项比对一致。
- 原生牌面验证仅属于牌自身当令分支的效果激活发光。红桃时墨染发光，无花色打击、防御、稳守显示普通卡面。墨染结算后，打击、防御、稳守和满轮清算均标为当令，仍使用普通边框，顺风一击因增伤效果激活而发光。中间选择与染色存档重载通过。
- `npm test` 全量 404 项通过，覆盖 33 张准确名单、染色恢复、无色赌注不消耗当令复制与减费、72 候选过滤、05 和 22 真实异色条件、锁骰时 42 的光效及原有 500 次循环。核心与原生类型检查、内容与资产检查、架构检查及 Pink/Cocos Web Desktop 构建通过。
- `npm run test:suits:web` 通过。71 次实际控件操作、38 张画面、8 次重新载入，0 错误、0 警告。
- 交互评审页核对全部 76 个词条的花色和无色牌标识，33 张本次奖励默认显示。无花色筛选包含基础牌时显示 35 个词条，1440 与 390 像素宽度下均无横向溢出。
- 实际规则复核包括 19,008 场正常遭遇、10,752 次八回合固定压力、4,096 次准备后的单回合爆发压力，以及 12,000 次目标抓牌抽样。三条专属构筑前后相近，轮转押注厚牌连打减少。染牌押注仍可借染色混搭。短战通用与稳定直兑的相对优势需要真人试玩观察。详见[完整评审](designs/four-suit-die-class-review.md#30-v215-同种子实战与构筑压力复核)。
- 存档为 `ashen-labyrinth@5`、`the-end.run.four-suit.v4`。旧规则最近一次的已返营或失败档可继承营地进度，旧进行中探索保留在旧槽。

[实机染色前](../output/verification/four-suit-v215/neutral-starter-hand.png) · [实机染色后](../output/verification/four-suit-v215/dyed-starter-hand.png) · [浏览器验收](../output/verification/four-suit-v215/web-check.json) · [实战复核脚本](../output/verification/four-suit-v215/study.cjs)。

OpenViking 归档 `viking://~/resources/projects/the-end/docs/four-suit-v215-balance-20261220.json` 与 `viking://~/resources/projects/the-end/docs/four-suit-v215-web-20261220.json`。

## V2.14 无花色基础牌验证

- 五张基础打击与五张基础防御采用无花色定义，顺风一击和起手拨骰各一张。普通、升级共 152 个卡牌定义，奖励数量仍为 72 张。基础牌卡面在未染色时隐藏花色标记和当令光效，临时染色后显示取得的花色及当令状态。
- 未染色的基础牌跳过 04、26、45 的同色手牌计数、68 的额外当令机会、49 减费、70 额外结算、18 历史及 72 候选等花色收益。染色后按当前有效花色判断，轮末恢复无花色。
- `npm test` 全量 402 项通过，`npm run typecheck:core`、`npm run typecheck`、`npm run check:architecture`、`npm run check:content`、`npm run check:assets` 和 `npm run build:web` 均通过。
- `npm run test:suits:web` 通过。71 次实际控件操作、38 张画面、8 次重新载入，0 错误、0 警告。覆盖首次进入新旅程的牌组数量、真实手牌的无花色及染色显示、染色后读档，并回归探索、返营、失败、营火、赌单和补掷。
- 卡池评审页默认显示本次调整的三个词条，并在 1440 与 390 像素宽度下验证无花色筛选只显示打击、防御两个词条。全池可切回 76 个词条，页面无横向溢出。
- 存档为 `ashen-labyrinth@4`、独立键 `the-end.run.four-suit.v3`。V2.13 与 V2.6 的已返营、失败进度可迁移，旧进行中探索原字节保留在对应的旧槽。既有纸面平衡数据沿用其原起手分布的历史口径，V2.14 的构筑战损与抓牌率待真人试玩。

[浏览器验收报告](../output/verification/four-suit-v214/web-check.json) · [无花色手牌](../output/verification/four-suit-v214/neutral-starter-hand.png) · [临时染色后手牌](../output/verification/four-suit-v214/dyed-starter-hand.png)。

OpenViking 浏览器证据 `viking://~/resources/projects/the-end/docs/four-suit-v214-web-20261220.json`。

## V2.13 新职业实装验证

用户确认用完整 V2.13 卡池替换旧对子流。正式数据文件 `assets/game/core/content/four-suit-cards.json` 的 72 张奖励中，普通和升级牌面共 144 项与设计稿逐项一致。奖励类型为 22 攻击、34 技能、15 能力和 1 Joker，稀有度 24 白、32 蓝、16 金。基础起手仍有 12 张。

- `npm test` 全量 **399 项通过**。新增或更新回归覆盖每张普通及升级牌的无副作用预览和可完成的任务栈、四色掷骰重复、46 点火与锁骰、54 实际满轮奖励、共同赌单及收窄赔率、任意合法下注金额、兑现金额的历史重放、改运和命中追击、多份实际复制、21、08、跨回合保留与体力债务、以及存档中的中间选择。
- `npm run typecheck:core`、`npm run typecheck`、`npm run check:architecture` 与 `npm run check:content` 通过。架构核查 201 个模块，7 个规则模块之间直接导入 0。 `npm run build:web` 原生 Pink/Cocos 生成 Web Desktop，postbuild 视口调整与类型检查成功。初次构建资源生成完成但引擎在工作区外缓存清理时报权限错误，授权重跑后完整完成。
- `npm run test:suits:web` 通过。真实控件记录 69 次操作、36 个画面、7 次重新载入，0 错误、0 警告。包括出发、战斗、花色选择、返营、失败、营火、双敌和首领、深入下一层，以及 V2.13 真实金额 3 枚的自定义下注选择、39 改运、10 群伤追击与补掷退款。金额选择和落空待补掷均实际刷新恢复。测试使用隔离浏览器存储。
- 真实引擎构筑冒烟用 13 个牌组、11 种遭遇、2 个种子，每组通过原生游戏命令解算合计 286 场。小样本用于检查可运行性，不换算为真人胜率。[构筑冒烟结果](../output/verification/four-suit-v213/suit-builds-live-2.json)
- 存档版本为 `ashen-labyrinth@3`、正式四面骰槽 `the-end.run.four-suit.v2`。旧四面骰已返营或失败状态兼容迁移，旧职业进行中的探索留在旧槽。验证覆盖同一笔59到账前后、正式掷骰结果已保存后和补掷完成的恢复。

当前原生构建位于 `build/web-desktop`，可用 `npm run preview` 启动。实机验收时由本地服务 `http://127.0.0.1:7484/` 提供本次构建。

[浏览器验收报告](../output/verification/four-suit-v213/web-check.json) · [V2.13 手牌](../output/verification/four-suit-v213/v213-wager-hand.png) · [自定义下注金额](../output/verification/four-suit-v213/v213-wager-amount.png) · [待开奖赌单](../output/verification/four-suit-v213/v213-ticket-ready.png) · [改运决策](../output/verification/four-suit-v213/v213-rescue.png) · [退款恢复后的战斗](../output/verification/four-suit-v213/v213-refund.png)。

OpenViking 验证归档 `viking://~/resources/projects/the-end/docs/four-suit-v213-implementation-20261220.json` 和 `viking://~/resources/projects/the-end/docs/four-suit-v213-web-20261220.json`。

## V2.6 历史验证（旧对子职业）

以下原始读数对应 `2d53cea` 的 V2.6 旧机制。当时的牌组、包文件和自然未亮骰规则均为历史对照。

[玩法和正式数据表](designs/four-suit-rebuild.md) · [触控预览](../output/four-suit-evidence/mobile.png) · [数值工坊](../output/four-suit-evidence/workshop.png) · [解压包实机](../output/four-suit-evidence/packaged.png)

![星空营地、地图、双目标和首领战的原生导出截图](../output/four-suit-evidence/live.png)

## 这版为何采用 64 血

以标准档 3 体力、12 张原始牌开局。希望玩家首趟能安全带出物资，打首领时需要考虑攻防顺序，战后低血要有折返的余地。主角 64 血，营火恢复 22。前五种普通怪生命 26–30，其他普通 37–46，精英 52–64。首层三个首领按机制分别为 104、98、104，深层两个为 86、92。深层保留上一层战损和构筑。

### 同样的 256 个地图种子

使用种子 1 到 256，按实际命令选路、出牌、选奖励和撤离。首层首领组统计从开局到击败首领并完成目标的趟数。不同策略各自重跑相同地图。裂隙组单独运行。[入场、单怪与首领明细](four-suit-evidence/entry.json)

| 策略 | 入场与目标 | 完成 / 开局 | 比例 |
| --- | --- | ---: | ---: |
| 进取 | 标准，首领 | 103 / 256 | 40.2% |
| 均衡 | 标准，首领 | 210 / 256 | 82.0% |
| 谨慎 | 标准，首领 | 229 / 256 | 89.5% |
| 优先格挡 | 标准，首领 | 248 / 256 | 96.9% |
| 均衡 | 低投入，首领 | 121 / 256 | 47.3% |
| 均衡 | 高投入，首领 | 256 / 256 | 100% |
| 均衡 | 标准，裂隙 | 256 / 256 | 100% |
| 均衡 | 紧急，裂隙 | 213 / 256 | 83.2% |

新局有 10 点物资，高投入组预置了足够支付 14 点的余额。高投入的 4 体力对这一组首领很有利。优先格挡也有明显优势。真人试玩应单独观察这两种选择是否长期挤压其他策略。紧急入场仍可零成本再出发。

### 同 229 趟成功击败首层首领的旅程

谨慎直达的首领战前血量中位数为 51，打完剩 20。219 趟能沿已揭晓且无需再战的路径用到一处营火，这些实际折返路线往返中位数为 4 步。先用一处营火的整组入层血量中位数为 42。比较下表后两行，唯一改变的是在第一层战后争取使用一处营火。[两层对照、计划与参数](four-suit-evidence/depths.json)

| 首领战后 | 二层策略 | 完成二层首领并返营 / 深入 |
| --- | --- | ---: |
| 直接下层 | 谨慎直达 | 21 / 229 |
| 直接下层 | 绕路找营火并应对首领机制 | 147 / 229 |
| 有安全路径时先用一处营火 | 绕路找营火并应对首领机制 | 193 / 229 |

保留战后折返和带伤深入的选择。地图只提示已经发现、安全可达的营火及往返步数。脚本知道地图连线，读得懂意图，也会稳定执行策略。以上数据用于比较方案，不能换算成真人胜率。

## 同一批敌人下的构筑差异

[固定构筑与读数](four-suit-evidence/builds.json)来自 64 个种子、共 19,648 场独立战斗，包含不同敌人、替换单卡和出牌策略。表内只取根据可见动作做一步预判的策略，每行各有 5 位首领 × 64 场。每场满血、标准档、无永久技能、遗物和升级，死亡按 64 点战损封顶。战损越低，能留给下一场的血越多。

| 构筑 | 张数 | 首领战平均损血 |
| --- | ---: | ---: |
| 原始牌组 | 12 | 43.05 |
| 染牌 | 18 | 38.94 |
| 轮转 | 18 | 41.41 |
| 对子 | 18 | 33.52 |
| 混搭 | 18 | 38.34 |

四套 18 张牌组各加 4 白 2 蓝，按 2 攻击、3 技能、1 能力对照。对子能直接利用初始同名牌，已回调双锋、同谋、左右护持、并肩。轮转换成 30 与 49 的组合时降到 35.01。原始牌组是参照组。固定牌表不能反映实际拿齐这些牌的概率，也无法证明所有流派已经等强。

## 工程和实机

- `npm run typecheck`、`npm run typecheck:core`、`npm run check:assets`、`npm run check:content`、`npm run check:architecture` 通过。7 个受检规则模块之间直接导入为 0。四面骰的 4 张基础牌、72 张奖励、30 种怪物与旧版表单独校验。
- 选取四面骰规则、怪物、交互、存档、地图、营火、工坊和兼容性等共 309 项测试，全部通过。运行新章节核心子集可用 `npm run test:suits`。此次未执行所有历史游戏用例。
- `npm run build:web` 从 `assets/TheEnd.scene` 导出。`npm run test:suits:web` 经 [four-suit-web.cjs](../tools/qa/four-suit-web.cjs) 在隔离的 Chrome 会话记录 62 次操作、6 次刷新、32 个画面，未记录错误和警告。[输入与截图清单](four-suit-evidence/web-check.json)
- 实机覆盖四处营地入口、帮助、出发、开图、拾取、指定目标出牌、花色选择、双怪、升级、移除预览、撤离、再出发和正常动作速度下失败返营。首领后的分叉用规则脚本真实打出的存档，在界面分别操作深入、读档与通关返营。直达遭遇预览使用独立场景参数。
- 另用浏览器模拟 390 × 844 触控与横竖屏切换，观察入场、地图、双目标和奖励。尚未用真机检验性能与触控手感。战斗角色是二维无色白模，营地和卡内画为本轮实装视觉，仍待玩家审美确认。
- [工坊](http://127.0.0.1:7460/four-suit)通过 `npm run cards` 启动。临时试打和正式存档隔离。保存改动后需要重新构建才能进入正式导出。旧版进行中的旅程请在原地址使用 `?campaign=classic`。新旧存档分键，浏览器端口不同也不会共用进度。

## 重现和交付

```sh
node tools/balance/four-suit.cjs 256
node tools/balance/suit-builds.cjs 64 --live
node tools/balance/suit-depths.cjs 256
```

第一条将对照结果写到标准输出。后两条的逐场数据在 `output/verification/four-suit-rebuild`。本目录的 JSON 是固定读数摘录，供核对，不随构建改动。原始记录使用本项目规则，未改写玩家存档。

Windows 下用 Node 24 和 PowerShell 7，完成 Web 导出后执行 `npm run package:web`。产物为 `output/releases/The-end-four-suit-web.zip`，本地包大小为 146,227,520 字节。解压后在安装 Node 的 Windows 上运行 `Play.cmd`，默认地址为 `http://127.0.0.1:7480/`。复核时使用独立端口运行解压包的 `node play.cjs --no-browser`，核对包内文件并打开正常入口。游戏不需要 Pink 编辑器即可运行。打包脚本见 [package-web.ps1](../tools/package-web.ps1)。

本次试玩包 SHA-256 为 `361af1b3c6ed7f185f64c05252f512a5d1e392c39fd01b90abcf429537419a0b`。该值仅对应本次本地导出。截图和测量摘录归档于 `viking://~/resources/projects/the-end/docs/four-suit-evidence/`。
