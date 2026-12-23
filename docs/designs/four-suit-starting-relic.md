# The end · 四面骰职业出生遗物

2026-12-21（北京时间） · 玩家明确要求将当前带花色的四面骰制作成遗物，并由该角色出生时自带。

## 规则及所有权

四面骰是四面骰职业的固有遗物。角色创建、返回营地、失败后恢复、继续深入以及载入同职业旧存档时均持有。职业固有遗物由职业定义确定，随行遗物仍通过原有营地购物、仓库及入场携带流程处理。职业遗物本身没有购买价格或仓库数量。

遗物说明沿用职业既有掷骰和当令机制。每回合正式掷骰确定当前花色，与骰面同花色的牌可触发自己的当令效果，四灯齐亮后再正式掷骰或向前结算满轮。原战斗系统负责结算这些规则。

## 数据和界面

- `assets/game/core/content/starting-relics.json` 定义职业出生遗物的稳定 ID、名称和说明。`StartingRelics.ts` 根据职业所属场景返回不可变的遗物定义，`SurvivalGame.startingRelics` 和 `GameReadModel` 暴露只读所有权。存档中的职业场景身份能够恢复固有遗物。战斗组合根通过四面骰遗物的持有状态提供 `usesSuits` 端口，掷骰和当令结算仍由原职业战斗系统执行。
- `EntrySelection.ts` 在出发页展示自带的四面骰和独立的随行遗物槽。`BattleRelicBar.ts` 将职业遗物排在随行遗物之前，四面骰图标随当前真实骰面切换，悬停显示名称、当前花色和机制说明。
- 图标使用用户当前选择的 A、R3、P5、03 深刻实心骰面，与手牌共用材质和照明。`docs/designs/ui/hand-hd/d4/solid/bake-relic.cjs` 从原三维模型生成透明的四面图集，显式运行 `bake.cjs` 时会同步更新手牌和遗物美术。`starting-relic-art.json` 定义图集尺寸、边距和花色顺序，`StartingRelicArt.ts` 负责原生 SpriteFrame 加载。资产为 `assets/resources/art/starting-die-relic.png`。

## 2026-12-22 · 回合前投骰与花色揭晓

玩家确认抽牌和掷骰同时开始。四面骰在屏幕正中央原地向上抛，沿中线翻转、回弹并停稳，再显示黑色花色。手牌从左下角飞入。遗物栏图标全程留在原位。已接入，节奏及听感待玩家确认。

参考两款 2026 年游戏公开预告中约 3～4 秒的投掷片段。[Dice A Million](https://store.steampowered.com/app/3430340/Dice_A_Million/) 的 Release Trailer 展示骰子从手中抛出，落地后沿出手方向继续运动。[Dice With Death](https://store.steampowered.com/app/3435260/Dice_With_Death/) 的 Gameplay Trailer 展示翻滚时的远近变化和停稳后的读数。本项目使用自己的四面骰模型。

- `assets/game/core/content/starting-relic-art.json` 管理图集及节奏。玩家确认增加短蓄力、渐弱的铜骰落地声和揭晓前的留静。骰子在屏幕正中央显现，下沉 8 个设计像素、转动 16°，耗时 0.14 秒，随后原地上抛至中心上方 108 个设计像素。离手 0.375 秒后首次触地，翻滚约 0.83 秒，停稳 0.16 秒。黑色花色用 0.22 秒转正，停留 0.22 秒后用 0.16 秒淡出。演出共约 2.10 秒，完成后开放出牌。
- `RelicDieRoll.ts` 按动画第 15、26、34、39 帧依次调用 `DieRollAudio.ts` 的触地接口。四段原创单声道 PCM 音效位于 `assets/resources/audio/die-*.wav`，结合衰减共振、石面瞬态和短反射。Web 的 `LabyrinthAudio.ts` 和原生端的 `NativeGameAudio.ts` 共用 `sound.json` 的录音和音量，未预热完成时跳过该次碰撞，避免晚到。末次触地后战斗配乐用 0.12 秒淡到零，花色开始显现时用 0.36 秒恢复。音乐时间轴继续播放，保留原有抽弃牌声。录音和配乐淡变时间可在卡牌编辑器的声音页调整。
- [带声音的实机视频](../../output/designs/ui/starting-relic/turn-die.mp4) 录自 Web Desktop 种子 1 第二回合，1440 × 900，60 fps。本次五张牌在蓄力时开始飞入，最后一声抽牌比第一次触地早约 0.22 秒。四次触地各对应一次碰撞声。小窗口静默期间开启减少动态效果，配乐回到原音量。原生端完成类型检查，未实机试听。听感待玩家确认。
- `GameRenderer.ts` 和 `RelicDieRoll.ts` 按战斗画布中心和本回合已结算的骰面播放。相同花色也会投掷。图案用手牌的原始闭合花色路径，正面为黑色，试用 01 窄切边，仅朝向左上方的边缘有中性反光。图案先与骰面凹槽对齐，随后放大转正，避免两个花色错位重叠。[三档切边对照](../../output/designs/ui/starting-relic/stamp-variants.png)。正面停稳时同步遗物栏。存档恢复、回合内转骰和减少动态效果沿用直接显示。
- `GameDirector.ts` 在投骰期间锁定回合输入，`HandPresentation.ts` 在投骰开始时同步接收新牌并按原飞行节奏播放抽牌声，保留牌沿用原来的手牌实例。抽牌堆计数与发牌同时更新。核心战斗仍按原有自然掷骰和抽牌顺序一次结算，演出不消耗随机数。
- `relic-roll.js` 与 `bake-relic.cjs` 从 R3 模型烘焙四组各 48 帧及四个独立花色。原生资源为 `starting-die-roll.png` 和 `starting-die-result.png`。四组动画在共同姿势衔接，`StartingRelicArt.ts` 复用 192 帧组合 16 种 AnimationClip。

Web Desktop 实机核对了首回合、黑桃转梅花、连续两回合黑桃、同回合刷新、读档、减少动态及小窗口中途切换偏好。[回合投骰实机动图](../../output/designs/ui/starting-relic/turn-die.gif) 取自种子 1 的第二回合，按游戏时间逐帧录制，循环首尾额外留帧。逐帧核对了骰子横向位移始终为零，五张牌在揭晓前就位，揭晓后没有重复抽牌声。四个种子的[黑色花色](../../output/designs/ui/starting-relic/turn-suits.png)均在 1440 × 900 下的 (720, 450) 显示。

## 验证与交付

`tests/four-suit-starting-relic.test.cjs` 的六项针对性测试通过，覆盖四次碰撞的衰减及留静、四面图集布局、黑色花色的填充及透明边距、投骰动画边界和交接帧轮廓、职业出生持有、经典职业、存档恢复、重新开始、启用职业战斗以及随行遗物正常结算后仍持有固有遗物。`npm run build:web` 的内容、原生资源、构建和类型检查通过，`npm run check:architecture` 通过。遗物图集重复执行烘焙后哈希一致。

实际 Web Desktop 验收使用隔离临时会话。新角色在营地即拥有四面骰，出发页在 1440 × 900 及 1024 × 768 中显示自带遗物及单独的随行遗物槽。战斗首回合的实际黑桃骰面显示于首个遗物位，结束一轮后自然掷骰变为梅花，图标随之更新。另载入携带止动怀表的独立战斗样本，两个遗物位同时显示四面骰与怀表。悬停可查看职业遗物名称、骰面和规则说明。

[四个遗物骰面](../../output/designs/ui/starting-relic/icons.png) · [出生持有与出发页](../../output/designs/ui/starting-relic/entry-relic.png) · [小窗口出发页](../../output/designs/ui/starting-relic/entry-small.png) · [战斗遗物及说明](../../output/designs/ui/starting-relic/battle-relic.png) · [自然掷骰后花色变化](../../output/designs/ui/starting-relic/battle-die-changed.png) · [同时携带随行遗物](../../output/designs/ui/starting-relic/battle-two-relics.png)。实际界面已核对。

归档位置为 `viking://~/resources/projects/the-end/designs/four-suit-starting-relic.md`。
