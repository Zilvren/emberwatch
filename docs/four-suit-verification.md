# The end · 四面骰重做版验证记录

## 2027-01-02 · 轮转切斩的四灯高亮与第二击

《The end》魔术师，已修复并在 Web Desktop 验证。09 轮转切斩的普通版和升级版在四种花色全亮、骰子可以前进且手牌可以打出时显示金色边框。这个条件和黑桃是否当令分开判断。开始新一轮后，其余轮转切斩随灯位更新，金边熄灭。

原先预览已能算出两击，但没有给手牌提供条件状态。`assets/game/core/queries/SuitQueries.ts` 现在用同一条件决定高亮和预览段数，`assets/game/core/systems/suits/SuitEffects.ts` 在实际前进并完成满轮后追加攻击。未改伤害、费用、卡文或攻击间隔。

在隔离存档中用 1 点体力对阵无护甲、当前生命 37 的石轨兽。四灯全亮、红桃当令时，普通版将生命从 37 打至 30 再至 23，升级版从 37 打至 27 再至 17。两版都完成一次满轮，回复 1 点体力并抽 1 张牌。三灯、黑桃当令时，普通版没有金边，只造成一次 7 点伤害。修复前在相同的四灯场景也记录到两次扣血和两次飘字，未复现漏掉第二击。

[四灯手牌](../output/playwright/wheel-cut-20270102/after/09-4-hand.png) · [普通版两击](../output/playwright/wheel-cut-20270102/after/09-4-strikes.png) · [升级版记录](../output/playwright/wheel-cut-20270102/after/09_plus-4.json) · [三灯对照](../output/playwright/wheel-cut-20270102/after/09-3.json)

`tests/suit-combat.test.cjs` 与 `tests/suit-face.test.cjs` 共 131 项通过，覆盖三灯转四灯、骰面锁定、复制结算和满轮后熄灭。工坊校验通过。扩展测试 `npm run test:suits` 共 332 项，306 项通过。在原有的遭遇和遗物用例中，使用修改前的两份规则文件复核得到同样的 26 项失败。

项目默认导出脚本遇到旧引擎与 PinK 的模块版本冲突。首次切换工具链导出后，战斗预制体加载失败。最终验收使用工作区更新并通过构建状态核对的 Web Desktop 导出，按真实鼠标输入出牌，核对了伤害事件、血条、斩击及飘字。

## 2026-12-30 · 天然同色与临时改色享受同样的加成

**《The end》 · 用户确认保留改花色，取消独立的染色状态，已接入。** 21 定盘盾当令时获得额外格挡。12 当令齐射与 16 当令绝杀分别读取本回合和本场战斗中此前主动打出的当令牌次数。31 当令固守与 50 当令追击按打出时的当令状态结算，自动打出、复制和重放不会增加次数。染流、墨染、变色戏法、晕染和清一色继续改变花色，回合结束恢复。费用和数值未改。牌面与悬停不再把改变花色当成获取加成的额外条件。

**数据与存档。** 正式牌表见 `assets/config/gameplay/four-suit-cards.json`，规则与计数见 `SuitQueries.ts`、`SuitCombat.ts`、`SuitState.ts`。工坊旧草稿只更新已知旧版的默认文案和牌名，见 `tools/card-editor/auto-links.mjs`。旧战斗没有足够信息还原此前的当令次数，`RunSaveCodec.ts` 对缺少新计数的战斗牌效状态按配置变化处理。没有删除玩家存档或更改营地进度。

**静态核对。** 牌面、词条、固定条件、存档字段与工坊草稿 20 项通过。覆盖 152 个印刷牌面。固定输入核对定盘盾在原生当令、改花色后当令、68 视为当令、骰面转走时的结果，并检查 12 与 16 的计数来源。另在独立工坊副本核对 16 个牌种、32 个牌面和保存回读。四份原画的文件名与清单已同步，内容校验值不变。构建期间有其他悬停布局更新，最终复核 Web Desktop 成品的代码、牌表、词条与构建清单均为当前版本。没有运行战斗、模拟对局或包含实战的完整工坊套件。战斗回归用例只更新源码并检查语法。

[工坊普通版](../output/playwright/magician-onsuit-20261230/on-suit.png) · [工坊升级版](../output/playwright/magician-onsuit-20261230/on-suit-plus.png) · [工坊读数](../output/playwright/magician-onsuit-20261230/workshop.json) · [卡牌条件与草稿](../output/verification/magician-onsuit-20261230/drafts-conditions.log) · [印刷卡面](../output/verification/magician-onsuit-20261230/faces.log) · [成品检查](../output/verification/magician-onsuit-20261230/bundle.log)。

## 2026-12-30 · 魔术师开局与花色条件

**《The end》 · 机制与说明已接入。** 孤注一掷保留按净赚对全体造成伤害且不扣筹码的效果。04、26、45 的牌名统一用「同色」，12、16、31、50 统一用「染色」，54 明确主动出牌。对比 `assets/config/gameplay/four-suit-cards.json`，只有七张牌的名称与说明以及 54 的说明变化。插画源文件跟随牌名调整，核对七份原画内容与原清单一致。起手罗盘仅在抽牌堆缺少同色牌时优先抽起手拨骰。规则见 `SuitQueries.ts`、`SuitCombat.ts` 与 `SuitRuntime.ts`，词条见 `SuitFace.ts` 和 `BattleRelicBar.ts`。

**已核对。** 类型、架构、内容、资源与工坊校验通过，工坊读取 33 个文件和 31 张表。开局候选与工坊草稿检查 9 项，静态卡面检查 7 项，覆盖全部 152 个牌面。固定牌列验证同色优先、两版起手拨骰、没有起手拨骰时的牌堆顶、空牌堆和自定义花色。工坊副本核对 13 种牌两版的文字、词条、插画、编辑、保存回读及罗盘引用的牌名。正式 Web Desktop 成品核对时，构建清单与当前配置和引擎一致，产物中可查罗盘选择分支、七个新牌名及净赚说明。构筑表 76 种牌无遗漏或重复。

**范围。** 只核对牌列、牌面、配置、构建产物与工坊，未启动战斗、模拟对局或执行含实战的完整工坊套件。没有调整数值，也没有进行平衡评估。

[普通版](../output/playwright/magician-terms-opening-20261230/suits.png) · [升级版](../output/playwright/magician-terms-opening-20261230/suits-plus.png) · [罗盘文案](../output/playwright/magician-terms-opening-20261230/compass.png) · [工坊读数](../output/playwright/magician-terms-opening-20261230/workshop.json) · [候选与草稿](../output/verification/magician-terms-opening-20261230/drafts-opening.log) · [静态牌面](../output/verification/magician-terms-opening-20261230/faces.log) · [成品一致性](../output/verification/magician-terms-opening-20261230/bundle.log)。

## 2026-12-30 · 仅改孤注一掷

**《The end》 · 用户已确认并接入。** 在 `assets/config/gameplay/four-suit-cards.json` 中只调整 53 的两版描述并移除返还加成字段。下次实际开奖押中时，每个敌人受到等同于本单净赚筹码数的直接伤害。筹码全部到账，不触发兑现。落空或改运只退本金时效果也结束。见 `assets/game/core/systems/suits/SuitEffects.ts`、`SuitWagers.ts` 和 `assets/game/core/state/SuitState.ts`。

**验证范围。** Web Desktop 构建、类型检查、工坊数据校验、静态卡面与状态说明、工坊草稿检查通过。在独立工坊副本核对普通版和升级版的显示、费用、消耗、词条、字段与保存回读。工坊草稿处理见 `tools/card-editor/auto-links.mjs`。按用户要求没有启动战斗、模拟对局或运行含实战的完整工坊套件。涉及战斗的用例只更新预期并检查语法。

[工坊两版牌面](../output/playwright/magician-profit-hit-20261230/profit-hit.png) · [工坊静态读数](../output/playwright/magician-profit-hit-20261230/workshop.json) · [构建日志](../output/verification/magician-profit-hit-20261230/build.log)。

## 2026-12-30 · 染流、提前开奖、节拍器和飞轮

**《The end》 · 机制已确认并接入，数值暂定。** 用户要求只讨论机制与构筑，不做实战测试。正式表见 `assets/config/gameplay/four-suit-cards.json`。牌效和预览见 `SuitEffects.ts`、`SuitQueries.ts`、`SuitRuntime.ts` 与 `SuitWagers.ts`。染流只给本次抽到的牌染色。提前开奖先格挡再掷骰。节拍器只调整部署费用。飞轮额外给手牌与可用筹码。其他卡牌没有改动。

**验证范围。** Web Desktop 构建、类型检查、内容及资源校验通过。工坊校验读取 33 个文件、31 张表。使用独立工坊副本核对四张牌的普通和升级显示、字段、插画、词条与保存回读。旧导出参数迁移见 `tools/card-editor/auto-links.mjs`。未启动战斗、自动对局、数值模拟或包含实战的完整工坊套件。相关战斗用例的预期已更新，仅做源码和语法检查。本记录不作为实战验收或平衡结论。

[四张牌工坊对照](../output/playwright/magician-four-build-20261230/four-cards.png) · [工坊静态读数](../output/playwright/magician-four-build-20261230/workshop.json) · [构建日志](../output/verification/magician-four-build-20261230/build.log)。

## 2026-12-30 · 清一色不再锁定骰面

**《The end》 · 用户已确认，已实装。** 本轮正式牌效只改 71 的锁骰。普通和升级仍分别消耗 2 点、1 点体力。保留手牌染色、本回合每张少花 1 点体力和消耗。改动见 `assets/game/core/systems/suits/SuitEffects.ts` 与 `assets/config/gameplay/four-suit-cards.json`。不改职业、插画、字号、手牌布局、普通押注、其他牌效或存档格式。

- **规则回归。** `tests/suit-combat.test.cjs` 与 `tests/suit-face.test.cjs` 覆盖普通、升级、消耗、旧手牌与新抽牌、同一实体洗回、满轮、轮盘、回拨、提前开奖和四色同花自动打出骤转。189 项相关回归通过。工坊校验 33 个文件、31 张表、9,408 字段，0 项失败。`npm run build:web`、`npm run check:workshop` 和 `npm run test:workshop` 均通过。工坊用独立副本检查了草稿、保存、回读与原生加载。
- **受控战斗。** 在 Web Desktop 预览关闭存档，起手使用红桃骰面，先主动押两枚，再依次打出失控轮盘、清一色、回拨护身、骤转、提前开奖＋。两个版本都在清一色后由轮盘转向黑桃，手里的打击仍为红桃。回拨后，已降为 0 费的骤转可以正常出牌并触发满轮。提前开奖立即掷骰，押中返 4 枚，原赌单清除。下回合检查临时折扣已清空。两版均不显示锁定词条。实战与工坊正文、费用、字号一致，消耗单独一行金色居中。未做真机验收。

[普通版](../output/playwright/magician-unlock-20261230/71.png) · [升级版](../output/playwright/magician-unlock-20261230/71-up.png) · [工坊对照](../output/playwright/magician-unlock-20261230/workshop-71.png) · [实战核对记录](../output/playwright/magician-unlock-20261230/result.json)。本轮其他卡牌的重新设计与试算仅在隔离进程中进行。

## 2026-12-30 · A2 顺势流染接入复核

**已在魔术师正式战斗验证。** 使用 `tests/card-dye.test.cjs`、`tests/suit-hand-choice.test.cjs`、`tools/qa/magician-choices.cjs` 与 `tools/qa/workshop-world.cjs` 检查。Web Desktop 经过 15 个桌面场景、4 个横屏触控模拟场景和手柄模拟，覆盖花色选择、回拨、保留、指定或自动染色。单张、同名双张、抽到后染色和当令整手按实际变色实例各播放一次。中途出牌、结束回合、切换减少动态效果和读档后未见残留或重播。方片更新为 B 暖橙，未改卡牌数值。复现与[正式录像](designs/ui/dye-effects/README.md)已归档，未做全流程通关或移动设备真机测试。

**前进与染色撤回。** `tests/suit-play-cancel.test.cjs` 比对整张牌撤回前后状态，覆盖 8 种出牌、同名双染、洗牌重打、读档撤回和确认后禁止撤回。Web Desktop 的 `tools/qa/magician-choices.cjs --cancel` 检查 8 个桌面场景，另用 `--touch` 检查 3 个横屏触控场景。手柄返回及悬停详情单独复核。`pendingSuitPlay` 是向后兼容的可选记录，旧存档不具备历史记录时保留原操作。详情见[手持花色牌](designs/ui/suit-picker/README.md)。

## 2026-12-30 · 固定魔术师手牌正文、换防和失控轮盘

**《The end》 · 玩家确认，已接入并验证。** 此记录覆盖 12 月 29 日评审建议中的动态合计显示。普通和升级分别使用原始规则，触发前后不改正文。普通换防即使自己不当令，只要本回合打过其他花色的当令牌，就亮起并按 5 加 8 结算。升级版按 7 加 10 结算。失控轮盘普通 1 费、升级 0 费，仍消耗且只响应本回合后续主动打出的当令牌。45、53 沿用原版。

[实战对照](../output/playwright/magician-live-totals-20261230/index.html) · [换防与轮盘截图](../output/playwright/magician-live-totals-20261230/cards-22-54.png) · [工坊换防](../output/playwright/magician-live-totals-20261230/workshop-22.png) · [工坊轮盘](../output/playwright/magician-live-totals-20261230/workshop-54.png)。本轮用本地 Web Desktop 的手牌组件注入受控状态进行核对，未做真机验收。

- **数据与表现。** 牌表 `assets/config/gameplay/four-suit-cards.json` 仅改 22 的规则句和 54 的费用。规则与条件提示见 `SuitQueries.ts`、`SuitState.ts`、`CombatRules.ts`。卡面见 `SuitFace.ts`、`SuitCardContext.ts`、`CardViewModel.ts`。工坊仍共用同一份卡表与排版代码。战士、选择框、保存格式、全局字号和其他牌效保持原状。
- **逐牌核对。** 76 种普通与升级共 152 个牌面。每个版本分别用静态、战斗状态配置实战手牌，一共 304 次。逐行正文一致，实际字号与工坊 152 个预览全部一致。另测两个目标、四种花色、锁定、弱化、易伤、筹码、染色、累计满轮、当令折扣与自建牌。费用、花色、亮牌状态和实际结算仍各自生效。工坊普通与升级对照、22 的格挡和加成字段、54 的费用字段均核对通过。
- **工程验证。** `npm run build:web`、`npm run check:workshop`、`npm run test:workshop` 均通过，含独立副本里的草稿、保存、回读及原生加载。工坊 33 个文件、31 张表、9,407 个字段，校验 0 项失败。80 项手牌与战斗回归通过。扩展检查 207 项中 205 项通过，`tests/four-suit-relic-chest.test.cjs` 中四宝箱路线和胜利遗物奖励两项失败。用改动前的牌表和相关源码单独重跑该文件，得到相同的两项失败，未更改遗物或路线。
- **证据。** 工作区 `output/verification/magician-live-totals-20261230/` 内的 `static-build.log`、`static-rules.log`、`printed.log`、`live.json`、`studio-parity.json`、`native-workshop.log`、`verified-tests.log` 和 `preexisting.log` 是固定正文版本的验证依据。

## 2026-12-29 · 主动押注后的 76 种战斗牌复评

**《The end》 · 评审验证已完成，改牌建议未实装。** 逐张结论、组合归类和七种隔离改法见[卡池评审第 31 节](designs/four-suit-die-class-review.md#review-20261229)。[交互报告](../output/designs/ui/magician-full-review-20261229/index.html)内嵌普通版和升级版的 152 个牌面、26 组动态显示样例，支持筛选与离线导出。对应的[逐卡评语表](../output/designs/ui/magician-full-review-20261229/76-cards.csv)有 76 条，[五组数据表](../output/designs/ui/magician-full-review-20261229/paired-results.csv)有 380 条。

**当前来源。** `assets/config/gameplay/four-suit-cards.json`、`suit-enemies.json`、`suit-expedition.json` 和 `rewards.json`。战斗使用 `assets/game/core/SurvivalGame.ts`、`queries/SuitQueries.ts`、`systems/SuitBattleFlow.ts`、`systems/SuitCombat.ts`、`systems/suits/` 与 `systems/RewardRules.ts`。显示使用 `assets/game/presentation/cards/SuitCardContext.ts` 和 `SuitFace.ts`。本轮只更新评审资料。脚本、输入清单、按种子保存的主测、统计摘要和截图在 `output/verification/magician-full-review-20261229/`，供当前工作区复核。

- **同种子战斗。** 主测 312,120 场，另换种子加重防守权重 78,030 场。每次使用标准入场、64 生命、通常 3 点体力，无额外遗物与跨战损耗。每组 17 种遭遇，主测每种 24 个种子，复核每种 6 个。每一组每个种子含跳过、76 张普通、76 张升级共 153 个版本。奖励牌加一张，基础牌只升级原来的一张。普通起始牌与跳过版的生命、胜负和回合逐场相同。两轮均未触发模拟器单回合 45 次的保护上限。主测和复核运行期间规则文件摘要未变。后来新增的染色事件经文件差分确认只增加通知，按五组所有遭遇和版本重放每组第一个种子，13,005 场的 23 项指标逐项一致。
- **牌组与对手。** 起手组用 12 张起手，对 15 种普通单敌和 2 种双敌。其余四组均在起手上加 8 张未升级牌，对 10 种精英、5 种首领和同两种双敌。b10、b12 使用第二层。通用加 02、06、07、19、32、41、55、63。轮转加 05、37、38、43、30、49、42、57。染色加 04、21、40、56、58、66、12、31。筹码加 01、03、20、23、39、59、10、46。组内已有同名牌时测再拿一张。组间遭遇或基础牌不同，不比较流派绝对胜率。
- **读数。** 输掉按余血 0，余血差用同敌同种子配对。升级收益是升级版减普通版。回合差只测共同胜场。表内区间为配对差均值上下 1.96 个标准误，表示这些样本内的波动，未做多重检验校正。进手率和主动打出次数不计自动出牌与重放。卡牌的可选步骤包括本次引出的后续选择，不含主动点筹码。依当前可见信息选牌，不读取下一次骰点或牌堆顺序。会主动押注，保留能立刻解决斩杀与大额防御的筹码。策略会低估某些铺场、保留和抽牌效果，不能视作真人通关率。
- **针对性复核。** 37,536 场调整目标牌的出牌时机，另有 1,564 场原策略回放。例子包括把留一手延后、优先为换防拨骰、主动部署高费用能力。26,112 场单项改法对照为 16 个牌组与牌种组合，各比较普通和升级的现行与改后，使用同批种子。只在进程内替换一个被测机制，未把改法写入项目数据。各项试算重用部分场景和对照，不能加总当成独立样本。
- **主动押注。** 14,688 场覆盖六套牌、四种策略，每套每种 612 场。混合筹码组留着兑现、看牌押、优先双色和优先单色的平均余血分别为 35.94、37.92、33.64 和 32.27。带两张赌刃与彩头的组分别为 33.10、36.84、36.56 和 32.76。直接兑现组分别为 39.04、38.78、26.54 和 26.54。后两种策略有意抢在兑现之前押掉余额，代表极端选择。只比较这几套牌和这些决策，不把结果推广为固定押法。
- **组合与结算。** 低危和高危各 40,000 组连续 8 次普通三选一，以可匹配到不同奖励轮次的牌计算组合机会。无首领保底和定向合成加权。另核对 27 项定点场景，涵盖实际格挡、加伤、两张反扑、补掷取回本金、返还叠加与取整、锁定、自动出牌、满轮和重放。计算返还时用 `wagerQuote` 与 `winningWagerReturn`，再用命令校验四枚单押和双押的叠加命中。
- **视觉和回归。** 使用现有 Web Desktop 原生导出的手牌组件，152 个静态牌面和 70 个受控动态状态均与对应模型一致。受控状态用于核对文字，不代表实际整局可同时达到所有注入条件。观察到 21、22、32 等牌把已含加成的数字和“额外获得”并列，属于文案歧义。交互报告在 1440、1024、390、360 像素宽度检查了筛选、跳转、弹窗和页面溢出，1440 与 390 宽度遍历了所有普通与升级图和两份导出内容。没有真实手机验收。在染色事件变更前后各跑一次工坊和相关回归。末次工坊校验 33 个文件、31 张表、9,407 个字段，0 项失败。两次规则、职业、工坊、读数和数据边界回归均为 165 项通过。

## 2026-12-29 · 筹码牌与自动补掷

**The end / Loop Maze · 玩家确认，已实装。** 本节更新下方历史记录中的独立押注、高倍率选色、确认入局和手动补掷。卡表见 `assets/config/gameplay/four-suit-cards.json`，战斗见 `SuitEffects.ts`、`SuitWagers.ts`、`SuitRuntime.ts` 与 `SuitQueries.ts`，状态见 `SuitState.ts`。预览由 `SuitPickerModel.ts`、`BattleVitalModel.ts` 和工坊共用的 `SuitFace.ts` 提供。

- 「改运」抽牌和格挡立即生效。下一次开奖没押中时，按剩余次数自动补掷，补中即停。普通开奖、提前开奖、补中、全部落空、第一次就押中均检查了事件顺序和独立随机序列。没有选择弹窗，不影响当令、亮灯和满轮。实测押黑桃、方片共 4 枚，正式掷出梅花后自动掷出黑桃，只退 4 枚，当令仍为梅花。[实战录像](../output/playwright/magician-next-roll-20261229/auto-rescue.webm) · [逐帧检查](../output/playwright/magician-next-roll-20261229/auto-video.json) · [退本记录](../output/playwright/magician-next-roll-20261229/refund.json)。
- 「赌刃」出牌时立即造成 7（10）点单体伤害，等待下次真正押中时对每个敌人再造成 8（12）点伤害。亏损和补中退本都不触发或清除追击。未开奖时取消选色和读档，已经准备好的效果仍保留。
- 「高额赌局」和「孤注一掷」在选色前或押注后使用，手牌、费用和抽牌按原数值变化，不再扣筹码。升级「高额赌局」和「孤注一掷」合计增加 175%。实测双押 4 枚，显示 5.5 倍，押中返还 22 枚。两种先后顺序均触发「赌刃」一次，敌人生命从 54 降到 47 再到 39。见[先出牌](../output/playwright/magician-next-roll-20261229/before.json)、[先押注](../output/playwright/magician-next-roll-20261229/after.json)、[选色预览](../output/playwright/magician-next-roll-20261229/before-picker.png)和[生效中的赌单](../output/playwright/magician-next-roll-20261229/before-ticket.png)。
- 「收骰入局」「鸿运连庄」直接生效，未弹确认。实测两张牌打完时已有 4 枚筹码，下一回合变为 8 枚，骰面与灯位正常推进。净利润翻倍、自动出牌和复制有单独回归。「下注」保留卡名与现有效果。[能力记录](../output/playwright/magician-next-roll-20261229/powers.json) · [17 种筹码牌初版和现版](../output/playwright/magician-next-roll-20261229/index.html)。
- 工坊读取并保存普通、升级两档返还加成，测试副本把「高额赌局」升级版改为 85%，确认预览和回读一致。正式卡表仍为 50% 和 75%。原生与工坊验证记录在 `output/verification/magician-next-roll-20261229/` 和 `output/playwright/magician-next-roll-20261229/`。全量测试首次复核 613 项中 587 项通过，其余 26 项与改动前同名。见[改前](../output/verification/magician-next-roll-20261229/before.log)与[改后](../output/verification/magician-next-roll-20261229/after.log)。

## 2026-12-29 · 押注与前进共用手牌

B「翻卷纸片」最终实机使用 `HandPresentation` 的普通槽位和 `CardPresentation` 原生模板，覆盖早期选色面板。`tools/qa/suit-picker.cjs` 检查同张数的四角坐标、重叠点击、押注取消和提交、保留赌单、空手与满手。检查 `tests/suit-picker.test.cjs` 的组合与数据隔离断言。操作、结果与证据见[选牌验收](designs/ui/suit-picker/README.md)。

## 2026-12-29 · 逐牌描述字号与状态栏主动押注

**The end / Loop Maze · 当前实现已验证。** 本节更新下方同日早期记录中的统一字号和普通下注选择。正式卡表保留全部 156 种牌的既有默认字号，以下单牌改值仅用于隔离的工坊副本。

- 打开本机工坊的 156 种牌，全部可以编辑描述字号。76 种编号牌可分别设置普通版与升级版。升级版能跟随普通版，选「自动」移除单牌设置。实测[卡牌库入口](../output/playwright/per-card-reading-20261229/editor-live.png)、[逐牌设置](../output/playwright/per-card-reading-20261229/numbers.png)、[同手对照](../output/playwright/per-card-reading-20261229/live.png)。临时把「失控轮盘」普通版、升级版分别设成 10.5 号和 11.5 号，未保存试打、保存回读和「全部配置」检索通过。正文和金色「消耗」同字号，战斗中的其他牌保持默认。战士牌和物资牌分别验证了独立字号与卡槽复用。
- 152 个魔术师牌面各检查自动档和 16 个自选档，合计 2,584 次原生手牌渲染。实际行字号与排版结果一致，未发生引擎只收小某一行的问题。长文超过卡面空间时整段缩小，工坊显示适配后的字号。字号设定不参与存档指纹。见[原生测量](../output/playwright/per-card-reading-20261229/limits.json)、[工坊与试打对照](../output/playwright/per-card-reading-20261229/comparison.json)。代码涉及 `SuitFace.ts`、`CardPresentation.ts`、`SupplyCardFace.ts`、`RunSaveCodec.ts` 和 `tools/card-editor/`。修复长期运行的工坊服务滞留旧字段校验的问题，回读本机配置无报错。
- 01「小注突袭」和 59「下注」只增加可用筹码并保留原伤害或格挡。实测已有 5 枚，打出 01 后余额 7 枚。[点击筹码](../output/playwright/magician-active-wager-20261229/hint.png)可选 4 种单色或 6 种双色。选色前可取消和读档，体力、出牌次数和余额不变。选择黑桃与方片后[押上 7 枚](../output/playwright/magician-active-wager-20261229/seven.png)。再打 59，1 枚新筹码先留在余额，点击即[跟押到 8 枚](../output/playwright/magician-active-wager-20261229/follow.png)。没有筹码时点击无效。普通押注按 4 倍或 2 倍返还，本次早期检查时 53、60 仍使用各自倍率，现已由上方的返还加成规则替代。见 `SuitWagers.ts`、`SuitQueries.ts`、`BattleVitals.ts`、`SuitConsole.ts` 和[操作记录](../output/playwright/magician-active-wager-20261229/manual.json)。
- 鼠标、手柄和模拟触屏均通过。模拟触屏覆盖 1440 × 900、1024 × 768、1920 × 1080、[844 × 390](../output/playwright/magician-active-wager-20261229/mobile-844x390-choice.png) 和 [390 × 844](../output/playwright/magician-active-wager-20261229/mobile-390x844-choice.png)，包括三位数余额和多状态换行。未在实体手机验收。
- `npm run build:web`、`npm run check:workshop`、`npm run test:workshop`、`npm run test:suits:web` 和手柄回归通过。相关测试 149 项通过。全量 601 项中 575 项通过，26 项失败均见于本轮之前的基线，主要涉及遭遇、路线与遗物。见[全量日志](../output/verification/magician-hand-reading-20261229/final-test-result.log)和[改动前日志](../output/verification/magician-card-copy-20261229/center-full.log)。

2026-12-20（北京时间） · Pink/Cocos Web Desktop · `codex/four-suit-rebuild` · V2.15 无花色奖励与自身当令发光已实装并经原生 Web 验证。以下保留旧版验证作为对照。归档于 `viking://~/resources/projects/the-end/docs/four-suit-verification.md`。

## 2026-12-29 · 魔术师牌面、骰子与筹码

**The end / Loop Maze · 已按用户确认的规则和排版接入。** Pink/Cocos Web Desktop 和工坊检查通过。尚未在实体手机上验收，玩家对成品的视觉认可另记。下方 V2.15 及更早的测试均为历史记录。

### 牌面与悬停

- 逐一比较 `assets/config/gameplay/four-suit-cards.json`、`SuitCards.ts`、`SuitFace.ts`、`CardPresentation.ts` 与工坊 `faces.js`、`four-suit.js`。魔术师专属 74 种全部重写，共用「打击」和「防御」保留简明句子。普通和升级版合计 152 个牌面，工坊与原生印刷效果及词条一致。所有行左右居中，整段上下居中。在 174 × 258 手牌上实测正文均为 10 个设计单位。12 种消耗牌共 24 个牌面，金色「消耗」最后单独一行，与正文同字号。切回普通牌不残留。
- [全部卡面对照](../output/playwright/magician-card-copy-20261229/cards/index.html) · [工坊核查](../output/playwright/magician-card-copy-20261229/cards/report.json) · [原生测量](../output/playwright/magician-card-copy-20261229/observe-faces.json)。筛选中的「条件较多」仅标出后续评审对象。
- 悬停「打击」不弹重复说明。[顺风一击](../output/playwright/magician-card-copy-20261229/hover-on-suit.png)只解释当令，[破局](../output/playwright/magician-card-copy-20261229/hover-vulnerable.png)只解释易伤。[失控轮盘](../output/playwright/magician-card-copy-20261229/wheel-ready.png)解释当令、骰子前进与消耗。图例和选色弹窗共用 `assets/config/text/texts.json` 的 `SuitCombat` 词条。未全亮时只能选择尚未亮起的花色，四种全亮时显示满轮奖励。两种状态均验证了选择和赌单保留。[普通前进](../output/playwright/magician-card-copy-20261229/advance-choice.png) · [新一轮](../output/playwright/magician-card-copy-20261229/advance-new-round.png)。
- 文案与排版参考《杀戮尖塔 2》的[完美打击](https://sts2.wanyoupu.com/catalog/card/perfected_strike)、[拆卸](https://sts2.wanyoupu.com/catalog/card/dismantle)和[中文卡面示例](https://gl.ali213.net/html/2026-3/1758113.html)。区分提高单次伤害和增加攻击次数。

### 规则和进度

- 05 实测在方片当令时先打定盘盾，黑桃杂色突袭仍未当令，伤害由 14 升至 20。升级版 18 升至 26，22 保留自身当令要求。11 本回合输 5 枚后，连续使用两张普通反扑，敌人生命依次为 54、37、20，中途重读进度后筹码仍为 7。54 在满轮次数为 0 时已可触发，原生实测从黑桃前进至方片。满轮只给常规奖励。见[出牌记录](../output/playwright/magician-card-copy-20261229/hover.json)、[选色记录](../output/playwright/magician-card-copy-20261229/advance.json)。
- [筹码飞射](../output/playwright/magician-card-copy-20261229/cash-attack.png)保留 7 枚时攻击 6 点。[兑盾](../output/playwright/magician-card-copy-20261229/cash-block.png)全部兑现 7 枚获得 18 点格挡。原生试打 01 先得 2 枚并选择不用，60 直接押上 2 枚，59 再得 1 枚后全部加注，赌单分两笔，分别为 2 和 1。另测 59+ 由 8 枚增加至 10 枚，全押后余额为 0，改运补中退回 10 枚。旧自选金额命令无效。见[筹码交互](../output/playwright/magician-card-copy-20261229/chips.json)和[手柄选色](../output/playwright/magician-card-copy-20261229/gamepad/colors.png)。
- 按用户要求，`FourSuitSaves.ts` 正常启动时删除 5 个旧进度槽及 5 份对应备份。用隔离浏览器存储验证清除旧键，当前 v5 槽、无关标记均保留。工坊试牌不使用正式存储。没有操作其他浏览器或设备上的真实档案。

### 验证范围

`npm run build:web`、两类 TypeScript 检查、`npm run check:workshop`、`npm run test:workshop`、`npm run test:suits:web` 与 `node tools/qa/gamepad-web.cjs` 均通过。工坊检查 16 个页面和 179 次分页切换，四面骰浏览器回归 154 次输入、39 张截图，手柄 175 次输入。回归路线改用当前平衡下能通关的种子 2。职业掉落检查按实际搜刮概率验证，再从真实战斗奖励取得职业牌。

卡牌、职业、进度、工坊与文案定向测试 118 项通过。全量测试 586 项，559 项通过，27 项失败。逐项与修改前的 28 个失败名称比较，无新增失败，旧文案导入检查恢复。剩余失败为回溯 1 项、旧遭遇行为与配置 23 项、遗物宝箱路线 3 项。日志见 `output/verification/magician-card-copy-20261229/` 的 `baseline-tests.log`、`center-full.log` 和 `release-targeted.log`。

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

用户确认用完整 V2.13 卡池替换旧对子流。正式数据文件 `assets/config/gameplay/four-suit-cards.json` 的 72 张奖励中，普通和升级牌面共 144 项与设计稿逐项一致。奖励类型为 22 攻击、34 技能、15 能力和 1 Joker，稀有度 24 白、32 蓝、16 金。基础起手仍有 12 张。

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
