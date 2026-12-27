# The end 全游戏界面评审

2026-12-27 · 评审建议，待选择。适用于 Pink / Cocos 的当前正式游戏，魔术师与战士。本次没有调整游戏界面、数值、存档或正式美术资产。

**建议先解决触屏读牌的误操作。** 原地按住「防御」能看说明，松手却损失 1 体力并打出该牌。奖励和牌堆则缺少可用的触屏详情。先统一查看、选择和确认这三种动作，保留天光营地、手绘地图、手牌模板与 C2 战斗读数。

[逐项看实机图](../../../../output/designs/ui/taste-audit/report/index.html)　·　[27 页 PDF](../../../../output/designs/ui/taste-audit/report/The-End-UI-Review.pdf)　·　[当前美术规范](../../art-bible.md)　·　[职业设计](../../professions.md)　·　[既有验收记录](../../art-validation.md)

本地预览和截图按项目约定置于忽略目录。OpenViking 评审目录为 `viking://~/resources/projects/the-end/designs/ui/taste-audit/`。PDF 导入后，解析文本与配图保存在 `edition/The-End-UI-Review/`，原版排版以本地 PDF 为准。下文每项附有该目录中的实机截图文件名，未保留本地预览时可按文件名取回。

## 视觉总评

营地靠物件与光线引路，星辉高台把玩家的选择落在地形上，战场让视线在意图、血线和手牌之间移动。进入需要比较或确认的内页后，部分画面把真正重要的信息放到了小字、远处的按钮或短暂提示里。最值得统一的是这些位置关系。

依据美术规范第 2、4、5、6 节与 Taste Skill 的评审方法，先检查第一眼的行动、同一对象的状态变化、信息与行动的距离，再检查小屏原比例、输入设备、取消和返回。职业画册的剪影、角色白模与最终受光另行验收。

| 维度 | 判断与建议 | 对照项 |
|---|---|---|
| 空间与视线 | 营地由书与箱包沿石阶把视线引向右上门洞，战场由左侧肩背带向右侧目标。选角的中央立像同样成立。内页优先给大图和正文各自留位置，别把主要操作挤在暗幕下沿。 | 09 / 15 |
| 色温与受光 | 白昼营地、冷青高台、暖褐营火能说明地点变化。以大块明暗维持连续感。职业画册的灰色背光仍属临时呈现，角色背景另审时先看光向和轮廓，不把全部场景染成蓝色。 | 13 / 22 |
| 材质与边线 | 手牌暗石与金属细边有明确结构。日志适合暖纸，技能树适合黑板，商店适合铺布。普通弹层只需一块稳定阅读面。弱化技能详情的亮刷痕，避免给每个控件加框。 | 08 / 16 |
| 字形与读数 | 象牙宋体适合标题，条件、数值和单位先保字腔与对齐。小屏的手牌和重开警告被等比压小。优先重排阅读区域，把长规则从卡牌缩略图中释放出来。 | 05 / 06 |
| 图标与选择 | M3 手绘信物用轮廓分类型，04A 顶栏用细线定位，C2 状态图直接落在对象旁。金色不应同时承担稀有、选中和危险。奖励选中借用宝箱勾记，不恢复状态圆底。 | 03 / 18 / 21 |
| 动效与静帧 | 命中时更新红线，残影短暂收拢，动作有明确终点。领奖、购买和移入安全箱也需要留下能复核的结果。关掉动态和声音时仍应读得懂，上一条消息不能压住下一次决定。 | 10 / 12 / 21 |

## 实机与边界

- 核对 Web Desktop 导出与运行配置，构建时间为 2026-12-27 07:04:56 UTC。两职业、固定遭遇、实际流程与隔离存档并用，避免覆盖玩家存档。主流程记录 72 次输入、8 次读档，另有 176 次模拟手柄操作。重要交互使用模拟触控和鼠标作对照。
- 主样本为 1440 × 900 桌面与 844 × 390 模拟横屏。1920 × 1080、667 × 375 复核重点页面。手机模拟设备像素比为 2。下表是引擎 Label 字号或登记热区折算到屏幕上的 CSS 像素，未测系统触控补偿。
- 检查了营地、日志、技能、兑换、仓库、选角、出发、地图、开门、宝箱、战斗、职业选择、奖励、背包、营火、首领、深入、撤离、通关、失败、再出发、设置与帮助。重开存档检查至取消返回。旧模式、编辑器后台、竖屏、实际手机与实体手柄未做视觉签收，没有穷举全部卡牌与随机遭遇。
- 实机采样使用项目已有 QA 入口与本轮隔离浏览器记录。模拟手柄和部分后期存档用来覆盖难以连续到达的画面。瞄准与残影引用同一构建已存记录。视觉判断与技术验证分开。

| 窗口 | 手牌效果字 | 奖励条件字 | 结束回合高度 | 深入按钮高度 |
|---|---:|---:|---:|---:|
| 1920 × 1080 | 18.4 | 22.4 | 64.5 | 56.0 |
| 1440 × 900 | 13.0 | 15.7 | 53.8 | 46.7 |
| 844 × 390 | 5.7 | 6.8 | 23.3 | 20.2 |
| 667 × 375 | 5.4 | 6.5 | 22.4 | 19.4 |

手牌测「获得 5 格挡」，奖励测「异色当令连打 +8」。仅按本次六张牌的画面比较。提高渲染精度能改善边缘质量，仍需要另外检查显示大小。

## 处理顺序

6 项先修涉及误操作、读牌、奖励内容与风险提示。11 项再改涉及跨页信息与选择。3 项打磨可在前两组稳定后处理。2 项保留作为后续评审范本。这是建议顺序，不代替用户定稿。

| 序号 | 优先级 | 场景 | 要点 |
|---|---|---|---|
| 01 | 先修 | 战斗 | [按住读牌，松手却打出了「防御」](#issue-01) |
| 02 | 先修 | 读牌 | [触屏看不到奖励牌和牌堆的完整说明](#issue-02) |
| 03 | 先修 | 奖励 | [领取哪张、略过哪组，都应在操作前看清](#issue-03) |
| 04 | 先修 | 奖励 | [「新物资卡」进入了正式领奖流程](#issue-04) |
| 05 | 先修 | 读牌 | [小屏先保证读懂效果，再看材质](#issue-05) |
| 06 | 先修 | 系统 | [「重开存档」需要说清会失去什么](#issue-06) |
| 07 | 再改 | 地图 | [首领后的两条路，后果要跟着按钮](#issue-07) |
| 08 | 再改 | 读牌 | [牌组、读牌、返回要层层对应](#issue-08) |
| 09 | 再改 | 营地 | [同一个入口，换页后别换名字](#issue-09) |
| 10 | 再改 | 营地 | [标出库存，成交结果留在物件附近](#issue-10) |
| 11 | 再改 | 整备 | [出发后的余额，缺了一步解释](#issue-11) |
| 12 | 再改 | 整备 | [让安全箱和永久丢弃各说一件事](#issue-12) |
| 13 | 再改 | 营火 | [营火的限制，进到操作里才最清楚](#issue-13) |
| 14 | 再改 | 营地 | [返营时，玩家首先要知道保住了什么](#issue-14) |
| 15 | 再改 | 整备 | [选职业时，两侧信息需要同样有用](#issue-15) |
| 16 | 再改 | 营地 | [日志和技能树都适合手绘，笔触要分工](#issue-16) |
| 17 | 再改 | 系统 | [帮助应该先回答当前这一局的问题](#issue-17) |
| 18 | 打磨 | 地图 | [给可走路线更多明暗差，保留完整雾面](#issue-18) |
| 19 | 打磨 | 战斗 | [职业信息可以按需看，关键数字别藏太深](#issue-19) |
| 20 | 打磨 | 系统 | [让同一个设置按钮有稳定的触控范围](#issue-20) |
| 21 | 保留 | 战斗 | [战斗读数是其他界面最好的范本](#issue-21) |
| 22 | 保留 | 地图 | [同一地点换视角，场景仍然连得上](#issue-22) |

<a id="issue-01"></a>

### 01　按住读牌，松手却打出了「防御」

战斗中的怪物说明能按住查看、松手收起。手牌也会抬起并显示说明，但在原位松手会继续发出选牌指令。

模拟触屏按住最左侧「防御」2.4 秒。读牌时有 3 体力、6 张手牌、0 格挡。原地松手后变成 2 体力、5 张手牌、5 格挡，与短按完全相同。按住「打击」后松手则进入瞄准。

**建议**　触屏在原处停留并展开详情后，松手只收起详情。保留短按出牌和主动拖出瞄准。鼠标悬停与手柄焦点不受影响。

**复核**　防御、目标牌、无目标牌分别重试。读完松手不耗体力、不减手牌、不保留瞄准。短按和明确拖出仍可操作。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#01>)　`e-phone-guard-normal-reading.png`、`e-phone-guard-normal-hold-end.png`

核对位置见 [CardInteraction.ts · 346-364](../../../../assets/game/presentation/cards/CardInteraction.ts#L346)、[HandPresentation.ts](../../../../assets/game/presentation/cards/HandPresentation.ts)、[EnemyIntent.ts · 276](../../../../assets/game/presentation/ui/EnemyIntent.ts#L276)。

<a id="issue-02"></a>

### 02　触屏看不到奖励牌和牌堆的完整说明

同一张「换防」在桌面能展开规则和当令解释。奖励与牌堆都把鼠标悬停写进了提示，触屏却没有等价的查看方式。

横屏按住奖励第一张超过两秒，画面没有出现详情，松开仅选中。抽牌堆同样未展开。战斗中的怪物和手牌在同一设备模拟下可以显示详情。

**建议**　奖励页点选时在牌旁列出完整效果与关键词，确认仍沿用原按钮。牌堆点牌展开同一份说明，再点空处返回。按当前输入方式显示提示。

**复核**　鼠标、触摸、手柄都能先读再选。换防、起手拨骰及长描述牌不必领取或出牌就能看全规则。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#02>)　`e-phone-prize-hold.png`、`e-desk-prize-hold.png`

核对位置见 [SelectableCard.ts · 11-39](../../../../assets/game/presentation/cards/SelectableCard.ts#L11)、[BattlePilePanel.ts](../../../../assets/game/presentation/cards/BattlePilePanel.ts)、[RewardSelection.ts · 80-119](../../../../assets/game/presentation/cards/RewardSelection.ts#L80)、[texts.json · 325-326,496](../../../../assets/config/text/texts.json#L325)。

<a id="issue-03"></a>

### 03　领取哪张、略过哪组，都应在操作前看清

奖励页继承了战场，压暗后完整卡面成为主角。选中主要靠下方按钮换字，三张牌自身的差异很弱。

选第三张后，按钮变成「拿取 · 袖中底牌」。点击「略过发现」只略过战斗牌，随后还有物资卡。同一流程的遗物宝箱已经会在选中物上做记号。

**建议**　沿用宝箱的就地标记和带名字的确认按钮。在牌下留一枚短刻或轻抬牌面，去色后也可辨认。按当前组写「略过本组战斗牌」或「略过这张物资卡」。

**复核**　遮住下方按钮也能认出当前选择。选择从第三张切到第一张时，标记只留一处。略过前能说清是否还有下一组。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#03>)　`e-phone-reward-third.png`、`r-phone-selected.png`

核对位置见 [RewardSelection.ts](../../../../assets/game/presentation/cards/RewardSelection.ts)、[CardPresentation.ts · 1356](../../../../assets/game/presentation/cards/CardPresentation.ts#L1356)、[UiActionRouter.ts · 198-207](../../../../assets/game/presentation/ui/UiActionRouter.ts#L198)、[RelicChestPanel.ts](../../../../assets/game/presentation/ui/RelicChestPanel.ts)。

<a id="issue-04"></a>

### 04　「新物资卡」进入了正式领奖流程

这张牌在奖励、背包和营地仓库都有正常卡框、插画和价格。玩家很难判断自己拿到的是哪种物资。

数据中 supply_1 名为「新物资卡」，说明为空，启用了奖励投放。牌面能显示价值 5 物资点，名称仍是新建时的占位词。

**建议**　先确认这张物资的正式身份，再补名称和必要说明。工坊在启用投放时提示默认名和缺少内容的记录，不影响正常草稿。

**复核**　用同一物资走完领取、装入背包、带回、查看与出售。四处名称及价值一致。已有存档继续识别同一编号。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#04>)　`e-phone-after-skip.png`、`e-phone-warehouse-sell.png`

核对位置见 [cards.json · 1248-1262](../../../../assets/resources/data/cards.json#L1248)、[SupplyCardFace.ts](../../../../assets/game/presentation/cards/SupplyCardFace.ts)、[CampWarehouse.ts](../../../../assets/game/presentation/ui/CampWarehouse.ts)、[registry.cjs](../../../../tools/card-editor/registry.cjs)。

<a id="issue-05"></a>

### 05　小屏先保证读懂效果，再看材质

桌面大卡能看出暗石、帘布、牌名和正文层级。模拟横屏仍按桌面比例缩小，扇形两端的说明还碰到画面下缘。

六张牌静置时，效果字折算约为 18.4、13.0、5.7、5.4 CSS 像素，依次对应 1920、1440、844、667 四档窗口宽度。844 横屏的战斗牌奖励效果字约 6.8。

**建议**　保留定稿模板和扇形。先将手牌整体放进底部安全范围，使用固定露出高度。读牌时把效果与数字放大到手指上方，利用横向余地，字数不改变牌位。

**复核**　以两端手牌、首行和末行、长条件、费用与类型做检查。手机原比例能读出数值和对象。战士共用牌不出现魔术师骰子。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#05>)　`e-phone-fight.png`、`e-wide-fight.png`

核对位置见 [HandPresentation.ts](../../../../assets/game/presentation/cards/HandPresentation.ts)、[CardPresentation.ts](../../../../assets/game/presentation/cards/CardPresentation.ts)、[CardReader.ts](../../../../assets/game/presentation/cards/CardReader.ts)、[BattleWindowLayout.ts](../../../../assets/game/presentation/ui/BattleWindowLayout.ts)。

<a id="issue-06"></a>

### 06　「重开存档」需要说清会失去什么

设置里十个分辨率选项占据大部分面积，底部的声音、手册与重开存档视觉相近。重开已有二次确认和红色动作。

确认标题是「重新开始第 1 天？」。会清空仓库、遗物与探索进度的后果放在小字里。844 横屏的说明与红色按钮文字均约 7.8 CSS 像素。

**建议**　把「清空当前存档并重新开始？」放在首行。明确列出会失去的内容，取消设为安全焦点，确认写「清空并重开」。收起低频分辨率列表，为阅读让位。

**复核**　不执行清空也能明白后果。关闭或取消后回到设置，焦点恢复，保存内容不变。用独立测试存档再测提交分支。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#06>)　`e-phone-restart.png`、`e-phone-settings.png`

核对位置见 [PopupPresenter.ts](../../../../assets/game/presentation/ui/PopupPresenter.ts)、[PageSettings.ts](../../../../assets/game/presentation/ui/PageSettings.ts)、[ResolutionPicker.ts](../../../../assets/game/presentation/ui/ResolutionPicker.ts)、[texts.json · 849-857](../../../../assets/config/text/texts.json#L849)。

<a id="issue-07"></a>

### 07　首领后的两条路，后果要跟着按钮

星辉高台的全图很好地保留了空间，但首领后的整局选择只占画面底部一小块。金色的深入按钮比安全返营更醒目。

样本剩 12 点生命。返营计通关、深入保留 12 血、营火安全往返 10 步集中写在地表上，两个按钮的登记高度在手机上仅约 20 CSS 像素。

**建议**　保留地图，局部压暗脚下地表。把「返营 · 本层通关」「深入 · 保留 12 生命」分列，数字读取当前状态。共同条件另起一行，两个入口同权。

**复核**　低血量时，一眼说清哪条能通关、哪条保留现有生命。点开图例再返回仍看得清。读档出现的临时提示不遮选择。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#07>)　`e-phone-boss-clear.png`、`e-wide-boss-clear.png`

核对位置见 [ParchmentOnionMap.ts · 1330-1346](../../../../assets/game/presentation/map/ParchmentOnionMap.ts#L1330)、[UiActionRouter.ts · 274-282](../../../../assets/game/presentation/ui/UiActionRouter.ts#L274)。

<a id="issue-08"></a>

### 08　牌组、读牌、返回要层层对应

五列缩略图适合扫视重复牌。手机打开详情后，大片区域被压暗，实际说明依旧偏小。牌组和手册都在同一层给出上下两个叉号。

实测牌组的两个叉号都会回地图。详情的箭头只回牌组。844 横屏的「全部」筛选按钮登记高度约 16.5 CSS 像素，右上关闭约 19.1 CSS 像素。

**建议**　保留五列总览。详情用左牌右文，先放大效果和条件。顶层只保留一处明确的关闭动作，子层用「返回牌组」。触控可扩大热区，不用画大按钮。

**复核**　读牌返回后保留筛选、排序和滚动位置。鼠标、返回键、手柄都只退一层。空筛选说明缺的是哪一组。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#08>)　`e-phone-deck.png`、`e-phone-reader-held.png`

核对位置见 [InventoryGrid.ts](../../../../assets/game/presentation/cards/InventoryGrid.ts)、[CardReader.ts](../../../../assets/game/presentation/cards/CardReader.ts)、[ModalPanel.ts](../../../../assets/game/presentation/ui/ModalPanel.ts)、[PopupPresenter.ts](../../../../assets/game/presentation/ui/PopupPresenter.ts)。

<a id="issue-09"></a>

### 09　同一个入口，换页后别换名字

石门、方尖碑、翻开的书、天平与箱包各自承担一种功能。门洞深色衬住主操作，左侧物件标签则要穿过明亮湖景与石地。

主页「遗物商店」进页叫「守门人商店」。「仓库」打开是「物资仓库」，里面还存遗物。书内用「合上」，其他内页多用「返回营地」。

**建议**　沿用物件与短引线，局部处理字后亮斑。商店标题用「遗物商店」，守门人留给交谈。总仓叫「仓库」，用页签分物资卡与遗物。

**复核**　从主页到内页，名称、图标和返回目的保持对应。昼景亮部仍能读清短标签。保留开场无数值栏、无商品价签的构图。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#09>)　`e-desk-home.png`、`e-desk-shop.png`

核对位置见 [GateCampLayout.ts](../../../../assets/game/presentation/ui/GateCampLayout.ts)、[CampRelicShop.ts](../../../../assets/game/presentation/ui/CampRelicShop.ts)、[CampWarehouse.ts](../../../../assets/game/presentation/ui/CampWarehouse.ts)、[texts.json · 804-824](../../../../assets/config/text/texts.json#L804)。

<a id="issue-10"></a>

### 10　标出库存，成交结果留在物件附近

商店和仓库都用具体物件承接行动，价格已跟着按钮。两页同时使用乘号表示不同含义，购买或出售的反馈退到屏幕上方。

勘测底图标着「6 物资点 · ×3」，购买一件后剩 ×2，余额从 10 到 4。出发页同名遗物 ×1 表示持有数量。出售旧麻绳后有简短入账提示。

**建议**　货架显示「6 物资点 · 库存 3」。仓库用「持有 1」。成交后在原位更新库存与余额，留下短暂差额。沿用现有「还差」反馈。

**复核**　先看价格、一次所得、剩余库存，再看是否够买。无库存、余额不足、购买成功、出售最后一件分别能靠静帧辨别。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#10>)　`e-phone-shop.png`、`e-phone-shop-purchase.png`

核对位置见 [CampRelicShop.ts](../../../../assets/game/presentation/ui/CampRelicShop.ts)、[CampWarehouse.ts](../../../../assets/game/presentation/ui/CampWarehouse.ts)、[DepartureFolio.ts](../../../../assets/game/presentation/ui/DepartureFolio.ts)。

<a id="issue-11"></a>

### 11　出发后的余额，缺了一步解释

出发准备把档位、费用、每回合体力和余额放在同一张表，足够清楚。选择遗物后还能看到用途和消耗条件。断点发生在进地图时。

初次出发，营地 10、标准支付 8，预计剩 2。地图顶栏稳定后是 5。日志显示首次进入迷宫已获 3 物资点，数值本身对得上。

**建议**　保留出发表和无文字顶栏。首次领取时，在物资图标旁短暂显示「任务 +3」，日志中保留可回查的同名来源。相同资源跨页统一「物资」与「物资点」的用法。

**复核**　新档能解释 10 − 8 ＋ 3 ＝ 5。下一次出发与读档不重复呈现首次奖励。换成战士仍能辨清支付与随行条件。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#11>)　`e-phone-entry.png`、`e-phone-map-clear.png`

核对位置见 [DepartureFolio.ts](../../../../assets/game/presentation/ui/DepartureFolio.ts)、[CampTaskJournal.ts](../../../../assets/game/presentation/ui/CampTaskJournal.ts)、[ExpeditionBar.ts](../../../../assets/game/presentation/ui/ExpeditionBar.ts)、[EntrySelection.ts](../../../../assets/game/presentation/ui/EntrySelection.ts)。

<a id="issue-12"></a>

### 12　让安全箱和永久丢弃各说一件事

普通背包和安全箱分列、重量分开，已能说明物资的去向。选中物品后，移动与丢弃并排，确认框又换成一个箭头与动作。

把旧麻绳放入安全箱后立即点丢弃。确认层说明此物会永久移除，上一次「已放入安全箱，失败也能带回」仍短暂留在顶部。

**建议**　打开丢弃确认时收起旧提示，明确「从安全箱永久丢弃旧麻绳」。移入时在目标栏预览改变后的负重，不能移入时就地说明原因。

**复核**　快速连续操作时只看到当前决定的后果。取消后物品位置和负重不变。装满、交换和移动后仍能看出失败时保留哪一件。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#12>)　`e-phone-safe-box.png`、`e-phone-discard-ask.png`

核对位置见 [SupplyBagPanel.ts](../../../../assets/game/presentation/cards/SupplyBagPanel.ts)、[SupplyBagLayout.ts](../../../../assets/game/presentation/cards/SupplyBagLayout.ts)、[PopupPresenter.ts](../../../../assets/game/presentation/ui/PopupPresenter.ts)。

<a id="issue-13"></a>

### 13　营火的限制，进到操作里才最清楚

壁炉、书卷和行囊让玩家在地图之后感到停顿。四个物件同排，恢复、整理、离开看起来都像同级行动。

标题写「恢复、升级、移除三选一」，下方是恢复、整理牌组、整理背包、撤离，另有继续探索。恢复确认写了 61 → 64，升级和移除也有清楚的前后对照。

**建议**　把「本处只能选一次」贴在恢复和整理牌组之间。背包维持自由操作。撤离与继续靠近，分别写清带回和保留的内容。保留升级双牌对照。

**复核**　第一次到达就能回答整理背包会不会耗掉机会。用完后，仍能辨认哪些操作可用。移除前看清同名牌和全牌组张数。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#13>)　`e-phone-fire-clear.png`、`e-phone-fire-healed.png`

核对位置见 [CampfireMenu.ts](../../../../assets/game/presentation/ui/CampfireMenu.ts)、[CampfirePanel.ts](../../../../assets/game/presentation/ui/CampfirePanel.ts)、[RestSiteLayout.ts](../../../../assets/game/presentation/ui/RestSiteLayout.ts)。

<a id="issue-14"></a>

### 14　返营时，玩家首先要知道保住了什么

样本中三种结果都回到熟悉的白天营地，符合安全感。主要差别集中在天空上方的一行字，物品和任务变化离它们的入口有些远。

样本中安全撤离带回 2 张物资卡，通关返营带回 6 张。战败也直接回同一画面。通关与撤离的句尾用相近篇幅提醒战斗牌重置。

**建议**　标题先写结果，再写本次入库与损失。仓库旁短时标出入库数量，任务变化落在书旁。详细结果可复查，保持营地默认画面清爽。

**复核**　关掉声音、减少动态、快速切走再回来，仍能核对本次结果。只读取真实结算值，无损失就不显示损失项。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#14>)　`e-phone-settle-later.png`、`e-phone-win-later.png`

核对位置见 [GateCampLayout.ts · 54-70](../../../../assets/game/presentation/ui/GateCampLayout.ts#L54)、[CampViewModel.ts](../../../../assets/game/presentation/ui/CampViewModel.ts)、[CampWarehouse.ts](../../../../assets/game/presentation/ui/CampWarehouse.ts)、[CampTaskJournal.ts](../../../../assets/game/presentation/ui/CampTaskJournal.ts)。

<a id="issue-15"></a>

### 15　选职业时，两侧信息需要同样有用

C3 横排头像和中间大轮廓让选择很直接。魔术师的四面骰解释玩法，战士右侧没有对应信息。实机两位角色后还有两个空头像框。

两位职业都写着生命 64、每回合抽 5 张。战士的个性主要来自一行故事和造型。实际可操作的职业入口只有两个。

**建议**　保留左下横排选择。只展示实际可选职业。战士可用一句经过确认的打法说明平衡右侧，或收回空栏。主按钮改为「下一步 · 出发准备」。不补起手牌。

**复核**　切换后能说清两位职业的不同决策和下一步。职业背景和最终上色另审。魔术师剪影与战士白模的完成度不计入本次结论。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#15>)　`e-desk-class.png`、`e-desk-warrior.png`

核对位置见 [CampClassSelection.ts](../../../../assets/game/presentation/ui/CampClassSelection.ts)、[DepartureFolio.ts](../../../../assets/game/presentation/ui/DepartureFolio.ts)、[professions.md](../../../../docs/designs/professions.md)。

<a id="issue-16"></a>

### 16　日志和技能树都适合手绘，笔触要分工

日志的摊开书页清楚交代了记录属性。技能树的黑板、粉笔和三条简洁图形也有功能依据。选中节点后，题签、按钮和插画形成第三种强对比。

技能详情中浅色刷痕比耗费和效果更早引人注意。未选中时，节点偏左，右侧等待内容。已学会还要对照右侧文字和顶部提示。

**建议**　保留书页、黑板与粉笔。手写痕迹只用在节点和批注。效果、耗费沿用手牌的正文与数字层级。把已学会的形状变化留在节点上，首次打开可预览当前可学项。

**复核**　缩小后仍能区分可学、依赖未满足、已学会。日志先读到目标和奖励。技能详情先读到效果、费用和学习状态。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#16>)　`e-desk-journal.png`、`e-desk-skill.png`

核对位置见 [CampSkillTree.ts](../../../../assets/game/presentation/ui/CampSkillTree.ts)、[CampTaskJournal.ts](../../../../assets/game/presentation/ui/CampTaskJournal.ts)、[CampStationPanel.ts](../../../../assets/game/presentation/ui/CampStationPanel.ts)。

<a id="issue-17"></a>

### 17　帮助应该先回答当前这一局的问题

手册会随职业切换，方向正确。魔术师说明提到「墨圈」和「罗盘」，实机主要看到手绘地形、短划线，以及战斗左上角的四面骰。

战士手册说明镇静和额外回合，魔术师手册说明花色和四灯。两边都是长段落，同一个位置没有稳定的操作小标题。

**建议**　把两份手册都按「怎么看路、怎么出牌、怎么带回物资」组织。职业规则放在对应段落。名称以玩家实际看到的图标为准，附当前已有小图，不增常驻 面板。

**复核**　首次玩家只看手册，就能在当前画面指出当前位置、职业信息、回营条件。手柄与触屏使用对应操作词，普通界面仍保持简洁。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#17>)　`e-phone-help.png`、`e-phone-warrior-help.png`

核对位置见 [PopupPresenter.ts · 78](../../../../assets/game/presentation/ui/PopupPresenter.ts#L78)、[texts.json · 707-708](../../../../assets/config/text/texts.json#L707)、[BattleRelicBar.ts · 146-177](../../../../assets/game/presentation/ui/BattleRelicBar.ts#L146)。

<a id="issue-18"></a>

### 18　给可走路线更多明暗差，保留完整雾面

M3 的岩台、湖雾和青绿地形是全游戏最有辨识度的环境。短划虚线保留了路线信息，铜锁和高低危标识分开传达门与风险。

在小比例地图中，已探索的地表、浅色草地和金色指路段靠得很近。已知与未知的区别比「现在能点哪个」更显眼。

**建议**　只在可达段下压一小条地表明度，保留末端金环和短指针。在图例中示范可达与受阻两种连接。保留连续淡红雾、匿名节点与无字顶栏。

**复核**　在全局和放大两档遮掉颜色，仍能指出自己、下一步和锁门。高危可入与低危未开分得清，地图不多出框线或白色珠点。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#18>)　`e-phone-map-clear.png`、`r-desktop-route.png`

核对位置见 [ParchmentOnionMap.ts](../../../../assets/game/presentation/map/ParchmentOnionMap.ts)、[MapPointPresentation.ts](../../../../assets/game/presentation/map/MapPointPresentation.ts)、[ExpeditionBar.ts](../../../../assets/game/presentation/ui/ExpeditionBar.ts)。

<a id="issue-19"></a>

### 19　职业信息可以按需看，关键数字别藏太深

战斗右上角的细线图标、左下体力圆槽与弧形金托都已形成稳定位置。魔术师左上角的骰子可以展开，平时很安静。

点四面骰能读当前骰面。赌注、花色和补掷选择另用横向深底列表。说明较长时，选项的动作名与代价容易混在同一行。

**建议**　保持常态简洁。把当前条件汇总进已有遗物说明，临时选择按「动作、即时变化、代价」对齐。战士不继承骰面，职业色只留给体力。

**复核**　关闭选择后能重新查到当前生效的职业条件。快速切换焦点不改数值。禁用和已选状态去色后也有区别。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#19>)　`e-phone-battle-die.png`、`q-v213-wager-amount.png`

核对位置见 [BattleRelicBar.ts](../../../../assets/game/presentation/ui/BattleRelicBar.ts)、[SuitConsole.ts](../../../../assets/game/presentation/ui/SuitConsole.ts)、[GamepadNavigation.ts](../../../../assets/game/presentation/ui/GamepadNavigation.ts)、[BattleHudArt.ts](../../../../assets/game/presentation/ui/BattleHudArt.ts)。

<a id="issue-20"></a>

### 20　让同一个设置按钮有稳定的触控范围

营地只保留声音与设置，地图用数字导航，战斗用向下渐隐的细线顶栏。这些差异符合场景用途。相同符号的可操作范围却在切换中明显变化。

844 横屏登记的设置热区约为营地 42 × 42、地图 33 × 24、战斗 23 × 20。结束回合约 69 × 23。单位为 CSS 像素，未计系统触摸补偿。

**建议**　保持图标光学尺寸，向空白处扩展可点击范围。让常用图标靠同一角落排列。手柄焦点沿现有轮廓走，键盘返回始终只退当前层。

**复核**　用拇指逐个操作相邻的地图、背包和设置，检查热区不重叠。手柄打开详情再返回时仍落回原对象。需真机再验。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#20>)　`e-phone-home.png`、`e-phone-facing.png`

核对位置见 [StatusBarLayout.ts](../../../../assets/game/presentation/ui/StatusBarLayout.ts)、[ExpeditionBar.ts](../../../../assets/game/presentation/ui/ExpeditionBar.ts)、[GamepadFocus.ts](../../../../assets/game/presentation/ui/GamepadFocus.ts)、[ButtonPresentation.ts](../../../../assets/game/presentation/ui/ButtonPresentation.ts)。

<a id="issue-21"></a>

### 21　战斗读数是其他界面最好的范本

意图在头顶，名字、生命值、细红线落在脚下。状态没有额外框圈。按住偷灰鸦显示当次攻击和能力，松手后清空，目标和手牌都在视野里。

同构建的目标切换记录里，三张打击初始均为 6。指向易伤敌人时只有当前牌变 9，换到普通敌人或移出即回到 6。

**沿用**　将这条原则用到奖励、购买与升级。状态贴在受影响的对象上，结束后明确收起。保留伤害瞬间更新和短残影，避免常驻大面板。

**复核**　近战、远景、单怪、双怪及低生命时数字仍清晰。减少动态时不依赖残影读数。拖牌瞄准时说明避让箭头。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#21>)　`e-phone-monster-ability.png`、`e-phone-monster-released.png`

核对位置见 [EnemyIntent.ts](../../../../assets/game/presentation/ui/EnemyIntent.ts)、[BattleVitals.ts](../../../../assets/game/presentation/ui/BattleVitals.ts)、[VitalImpact.ts](../../../../assets/game/presentation/effects/VitalImpact.ts)、[SuitCardContext.ts](../../../../assets/game/presentation/cards/SuitCardContext.ts)。

<a id="issue-22"></a>

### 22　同一地点换视角，场景仍然连得上

地图用鸟瞰地形组织路线，战斗把镜头落到地面，领奖时背景继续留在原处。冷色远景让暖色文字、血线和卡牌插画成为视觉落点。

同一局的战场与奖励页可以对上风过花坡的草坡和地势。营火用暖色建立休息感，进入营地后换成安静日光，场所用途容易分辨。

**沿用**　把这种做法留给其他内页。先用光照和一块连续阅读面托住文字，只有物件承重或结构转折才用金属线。保留上色前的角色复核，不提前判定完成。

**复核**　相邻页面可凭地形辨认地点，静止时读数清楚。正式上色后另测冷色角色、草坡和暗林，确认轮廓在背景中仍可分辨。

[实机对照](<../../../../output/designs/ui/taste-audit/report/index.html#22>)　`q-fight.png`、`q-reward-0.png`

核对位置见 [WindScene.ts](../../../../assets/game/presentation/effects/WindScene.ts)、[BattleBreeze.ts](../../../../assets/game/presentation/effects/BattleBreeze.ts)、[RewardScreenPresenter.ts](../../../../assets/game/presentation/cards/RewardScreenPresenter.ts)、[CampfireMenu.ts](../../../../assets/game/presentation/ui/CampfireMenu.ts)。

## 补充验证与参照

- 普通动效下，两档模拟横屏固定同一遭遇，长按左一防御 2.4 秒后原地松开，与短按同一位置结果相同。844 × 390 下减少动态也复现。读牌时 3 体力、6 张、0 格挡，松手后 2 体力、5 张、5 格挡。
- 844 × 390 横屏下，按住奖励与抽牌堆首张超过两秒，和按住前相比仅 4 与 57 个像素发生最小色阶变化，无详情。第三张奖励牌选中后，牌区 692 / 21960、确认区 3594 / 3608 个像素有任一 RGB 通道变化至少 12。这个阈值只用于定位视觉反馈，非通用合格线。
- 可复核入口包括 [主流程](../../../../tools/qa/four-suit-web.cjs)、[职业](../../../../tools/qa/professions-web.cjs)、[遗物宝箱](../../../../tools/qa/relic-chest.cjs)和[手柄](../../../../tools/qa/gamepad-web.cjs)。排除首轮脚本尝试在读牌子层点击下层关闭控件的无效步骤，改用详情返回，再单独实测两个关闭入口。

下列资料只用来对照操作关系。项目实机和现行规范仍是本次结论的依据。

- [《杀戮尖塔 2》选牌与略过](https://casualgameguides.com/walkthroughs/slay-the-spire-2/consistent-deck-and-skip-cards)。略过也是构筑决定。把放弃的范围写清楚，让玩家知道下一步。
- [《口袋传奇》背包放置](https://ponponlin.com/games/pocket-legend/)。放置中就给出能否容纳的反馈。本作可在安全箱目标栏就地预览负重。
- [《雪居之地》属性位置](https://wildfrostwiki.com/Stats)。同一种读数有固定位置。保留生命、护盾和状态与持有者的空间关系。
