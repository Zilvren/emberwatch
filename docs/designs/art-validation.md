# The end 美术验收手册

2026-12-22 · 供新稿、返修和接入复核。画法以[现行美术规范](art-bible.md)为准，配置见[生产规格](production-asset-spec.md)，旧方案查[决策记录](art-decision-log.md)。

<a id="arsenal-heart"></a>
## 2026-12-30 · 百兵之心与打击

The end · 已按用户选稿接入战士固有遗物与共用牌 B1 校直稿。Pink/Cocos Web Desktop 已复核，未在实体手机验证，最终观感待用户验收。

- **资源。** `StartingRelicArt.ts` 与 `CardPresentation.ts` 共用同一张百兵之心。对比图集像素，`hand-dividers.png` 只新增第 12 格空拱线，`foundation.png` 只改变 B1 所在格。魔术师骰面和其他卡画未变。
- **画面。** [出发准备](../../output/playwright/professions/warrior-prepare.png)、[战斗手牌与遗物栏](../../output/playwright/professions/warrior-battle.png)、[战士抽牌堆](../../output/playwright/professions/warrior-draw-pile.png)及[模拟横屏 896 × 414](../../output/playwright/professions/warrior-draw-pile-896.png)均可辨认斜剑铜心，分隔线下方牌名无遮挡。[营火普通与升级对照](../../output/playwright/professions/warrior-upgrade.png)使用同一幅直剑插画；[魔术师](../../output/playwright/professions/magician-draw-pile.png)保留问号骰。
- **复核入口。** `node tools/qa/professions-web.cjs` 覆盖两职业与换职读档。`npm run test:workshop` 检查[工坊共用牌](../../output/playwright/workshop/warrior-strike.png)、普通与升级、模板与物资隔离、遗物图标和尺寸草稿的保存回读。

## 2026-12-30 · 物资卡 A1、B2 与 F1

The end · Pink/Cocos Web Desktop 已实机核对。版式和反光已接入，插画仍为「测试」占位图，正式原画及最终观感待用户验收。规则见[物资卡品质与闪卡](card-rarity.md)，实现见 `assets/game/presentation/cards/SupplyCardFace.ts`、`assets/ashen-labyrinth/interface/supply-foil.effect` 和 `tools/card-editor/supply-foil.js`。

- 本轮默认概率，战士新局种子 `59157`，从起点进入 `b0-n17` 未知地点。[三选一](../../output/playwright/supply-foil/reward.png)依次为白闪湖岸青芦、普通油纸包干饼、红闪晨昏冠冕。对比[另一帧](../../output/playwright/supply-foil/moved.png)，两张闪版的画窗、文字区和底边都有像素变化，普通卡三个区域均未变。已查看 [896 × 414 横屏视口](../../output/playwright/supply-foil/mobile.png)，未测试实体手机性能。
- [切换到战斗卡](../../output/playwright/supply-foil/switch.png)未残留闪效。切回并刷新续玩后仍是原候选，选择第三张[带入背包](../../output/playwright/supply-foil/bag.png)。[仓库示例](../../output/playwright/supply-foil/detail.png)用隔离存档展示普通和红闪「门中人」；选中闪版时卡外显示两行见闻，单卖闪版并重载后普通版还在。
- [工坊预览](../../output/playwright/supply-foil/studio.png)切换闪版不修改物品。`tools/qa/card-ownership-web.cjs` 在隔离草稿将低危红卡率、红色出闪率调至 100%，由游戏运行时抽出[同组三红闪](../../output/playwright/card-ownership/draft-triple-red-foil.png)，正式表仍为首测配置。

## 2026-12-26 · 共用牌与职业模板

The end · Pink/Cocos Web Desktop 已实机核对，战士白模为临时占位，正式造型和最终观感待确认。用户确定的模板分工见[美术规范](art-bible.md)，数据关系见[职业系统](professions.md)。

- 选角展示[战士重甲白模](../../output/playwright/professions-20261226/professions/warrior-pick.png)和[魔术师](../../output/playwright/professions-20261226/professions/magician-pick.png)。两者都不展示起手牌。战士不显示魔术师固有遗物，仍有随行遗物槽。
- 同一张「打击」在[魔术师模板](../../output/playwright/professions-20261226/B1-magician.png)和[战士模板](../../output/playwright/professions-20261226/B1-warrior.png)中沿用相同剑刃插画、名称、费用与伤害。「防御」也可对照[魔术师](../../output/playwright/professions-20261226/B2-magician.png)和[战士](../../output/playwright/professions-20261226/B2-warrior.png)。魔术师正面有问号骰，战士为无骰分隔线。
- 已查看[战士战斗](../../output/playwright/professions-20261226/professions/warrior-battle.png)、[旧卡奖励](../../output/playwright/professions-20261226/professions/warrior-reward.png)和[营火升级](../../output/playwright/professions-20261226/professions/warrior-upgrade.png)。同一张打击在营火升级前后均无职业骰。对照[魔术师战斗](../../output/playwright/professions-20261226/professions/magician-battle.png)，四面骰和卡上骰面保留。
- 实现入口为 `CampClassSelection.ts`、`CardViewModel.ts`、`CardPresentation.ts`、`tools/card-editor/faces.js` 和 `theme.json`。对应测试为 `tools/qa/professions-web.cjs`。本轮未评审战士最终美术或实体手机性能。

[灰度与同帧对照](ui/art-validation/index.html) · [灰度示例](../../output/designs/ui/art-validation/comparison.jpg) · [四图速查](ui/art-direction/overview.jpg) · [原始量产前评审](ui/battle-star-terrace/production-review.md)

## 1. 怎样记录结论

方向已选、成品认可和技术接入分别填写。图集编译成功只说明技术步骤，不能代替玩家对画面的认可。每个样本标明实机、隔离试配或概念稿。涉及玩法时只复核已有规则。

| 字段 | 填写内容 |
| --- | --- |
| 任务 | 日期、对象、原稿、变化项、要支持的玩家判断、对应代码或配置 |
| 证据 | 截图或录像、机型与分辨率、场景、种子、手牌张数和状态、复现步骤 |
| 结果 | 技术状态、观察到的偏差及位置、用户已选内容、尚未批准的部分 |
| 处理 | 保留、返修或待验证。记录复核范围、负责人及下次看什么 |

<a id="light"></a>
## 2. 主体与背景的明度检查

在相同角色、视角、站位和游戏状态下只切换背景。先看正常画面，再看去色小图，最后回到实际尺寸。用明暗、轮廓与接地关系共同判断，允许以深色剪影站在亮地面上。不要把整张图的平均亮度当作通过条件。

| 检查位置 | 看什么 | 需要返修的表现 |
| --- | --- | --- |
| 行动主体 | 遮住名称仍能认出头部、朝向、持牌手、武器和动作方向 | 同色衣物及岩壁连成一片，手指或剑尖在关键姿势消失 |
| 地面 | 看脚底、投影与地形边界，辨认接地或悬浮 | 草甸亮斑吞掉脚，岩缝穿过触点，悬浮物像粘在地上 |
| 远景 | 看头部与意图后的石棱、雾带和林线 | 轮廓与场景亮边相切，地标被主体长期遮断或抢过行动 |
| UI | 看数字与紧邻底面，核对可用、锁定、已触发和危险 | 去色后只能靠猜，伤害数字叠在高光上，读数与对象错配 |

**调整次序**。先调整主体后方的小片环境和光照，再用局部着色线、接触阴影或受光边分离；避免整圈白光和全场提亮。优先复查最弱的一处轮廓和最难读的帧，不用中位数掩盖局部失败。

**正式上色前**。用同一块中暗布料、金属扣或盾牌在暗墙、亮草和雾带上试配，检查外缘是否连得起来。现有英雄与怪物只做白模遮挡对照。旧蓝灰披风与烟紫长衣没有被指定为新角色配色。

**获得角色制作授权后**。用同一主角与一只单怪，在相同 04A 界面下分别交付暗墙、亮草、雾带三组图。每组包含原色、灰度、实际小尺寸和起手、接触、恢复关键帧。记录能读清与读不清的边界样本，再按对象和观看尺度校准明度范围与线宽。正式上色定标图目前留空，白模数据不能替代。

<a id="region"></a>
## 3. 区域样板 · 星辉高台

新区域按下表交付一组对应画面。星辉高台采用 M3 俯视地图和 [A01 林间空地](#pine-hollow)战场画风，按节点地形选取[同层九处战场](#highland-battles)。

| 项目 | M3 示例 | 验收动作 |
| --- | --- | --- |
| 位置与地貌 | [俯视原画](ui/map-redesign/fine-v1/m3-clean.jpg)与[林下战场](../../assets/resources/art/shoulder/surface.png) | 收起界面后，能凭林线、岩坡、草甸受光和蓝雾辨认同一区域 |
| 光色与空气 | 灰绿草甸、青灰断岩、蓝灰湖雾，中心草地受光、外围林线收暗 | 指出光向，检查阴影和接地。保持远近层次，避免 EF3 火盆反光进入草地 |
| 取景 | [双怪](../../output/playwright/pine-hollow/duo.png) / [首领](../../output/playwright/pine-hollow/boss.png) / [手机横屏](../../output/playwright/pine-hollow/phone.png) | 检查松枝与攻击意图、月光与血条的交界，检查目标区和抬起的手牌是否相互遮挡 |
| 同区扩展 | 事件、休息点与道具沿用同一地标、材料、光向和环境色 | 并排看地图、战斗及内页，确认切换后仍像同一区域。没有确认的地点不写成已建关卡 |

### 地图 UI 的验收场景

- 在[带节点全图](../../output/designs/ui/map-redesign/fine-v1/m3-overview.png)和[局部](../../output/designs/ui/map-redesign/fine-v1/m3-local.png)分别指认自己、下一步、已走段、出口、威胁来源。在全局和近看两档辨认短划虚线，检查锁门两侧和迷雾中的线段。观察路线是否误穿水面、压住图标或连接错误节点。
- 同一节点放到亮草、暗林和岩壁交界。先试无框和短投影，记录仍需暗托的位置。全图、局部和手机横屏都检查图形与实际触点是否对齐。静图只够判断视觉，触点须待可操作版本复核。
- 分别检查可进高危、锁定低危、已揭示但不可达、未揭示区和只读查图。遮掉颜色后仍须分清锁与风险；不得用迷雾改变规则已经公开的信息。核对不同缩放、平移、返回和恢复存档时状态是否一致。

<a id="cards"></a>
## 4. 卡内插画量产前的样板

**2026-12-22 · 已选第二轮 00 原稿，沿用打击 B、防御 C、墨染 B 的构图、色彩和材质；同日已完成三张正式图集接入与实机多入口技术复核（见第 9 节），35 号接入见第 13、15 节，第二批其余五张见第 17 节。第三批 A 组见第 21 节。余下 61 张按[插画设计总表](card-illustration-plan.md)分批制作，最终手感与体验待玩家实机确认。** [已选整卡](ui/card-polish/filtered/卡面原稿对照.png) · [十张手牌](../../output/designs/ui/card-polish/filtered/00-full.jpg) · [正式接入实机十手](../../output/designs/ui/card-wire-v1/wire-battle-10-hand.png) · [首轮对照](ui/card-pilot/index.html)

打击保留窄红弧，连排时仍能逐张识别剑刃。防御以盾缘偏转点交代受力。墨染用一道紫墨连接两张纸，花色与触发由骰面和模板表达。

[第二轮对照与自由搭配](ui/card-polish/index.html) · [原画](../../output/designs/ui/card-polish/artwork.jpg) · [局部](../../output/designs/ui/card-polish/detail.jpg) · [整卡](../../output/designs/ui/card-polish/filtered/overview.jpg) · [十张手牌](../../output/designs/ui/card-polish/filtered/hands.jpg)

第二轮 00 专指首轮 B / C / B 原图。01 统一靛蓝环境光，02 进一步区分钢刃、银圈、釉面与墨水的反射，03 加强倒影与细部高光。三档均为独立重绘，局部形状和亮度会有轻微差异。先对照十张手牌识别动作，再放大看质感。

| 样板 | 单独判断 | 重复或缩小时的失败信号 |
| --- | --- | --- |
| B1 打击 | 能否一眼看出挥击方向和刃口 | 只看见火花；连续四张把战斗下沿染成一条亮红带 |
| B2 防御 | 能否一眼识别挡面、受力方向和金属转折 | 反光盖过盾形，或与进攻武器混淆 |
| 56 墨染 | 能否用一个清楚的墨迹动作表达效果，同时读到玩法文字 | 墨迹像伤害爆炸，或遮住前置、花色与类型 |

每张提供灰度构图、完整原画、带[真实模板](ui/hand-template-final.png)的单卡、四张重复、满手和[04A 战斗界面](../../output/designs/ui/battle-04a/pair.png)中的小图。检查正常、受限、可打出、悬停和触发状态。把插画、模板和状态光分别关掉，定位误读来源。只复用原有费用、帘布、四面骰和读数。旧图只能校验版式。三张样板完成视觉复核后再决定是否批量制作。

## 5. 动态与设备

| 场景 | 验收动作 |
| --- | --- |
| [静态骰面与抽牌](#static-die) | 开战、换回合和读档时核对遗物图标与当前花色。连续同花色不闪烁，发牌和抽弃音效正常，操作不等待骰子演出 |
| 战斗 | 录起手、命中、恢复、死亡和下一次可操作的过渡。双怪分别选敌，意图、目标框、受击和掉血对应同一只。攻击特效及时收束 |
| 手牌与 HUD | 抬牌、拖动、取消、连续抽弃、多张同时就绪、耗尽与补充能量。确认无闪烁、意外重播、叠光吞字或误触。检查禁用、悬停、键盘焦点和按压 |
| 尺寸 | 先看 1440 × 900，再看 1024 × 768、实际手机横屏和超宽裁切。对比常规与减少动态、静音与有声。记录尚未覆盖的设备 |

## 6. 验证记录 · 2026-12-22

[EF3 双怪](ui/battle-cel/pair.png)、[04A 出牌后](ui/battle-04a/spent.png)、[03B 窄屏](../../output/designs/ui/battle-03b/phone.png)是已有实机证据。M3 战场取景使用独立试配会话。历史构建、测试和种子记录查[决策记录](art-decision-log.md)。本次复核了文档和现有截图，检查了验收页的五种视图、三种显示模式、放大与窄屏布局。页面灰度只用于目检，脚本读取彩色原图计算 L*。未进行新的整局游戏验收。

下表是同一双怪阵容的轮廓内外明度差中位数，单位为 CIE L*。数值越大，表示这批采样中轮廓与紧邻背景之间的明暗分离越明显。

| 战斗截图 | 主角上半身可见外缘 | 薄壳螺 | 探路犬 |
| --- | ---: | ---: | ---: |
| [EF3 对照](../../output/designs/ui/battle-star-terrace/EF3-battle.png) | 45.2 | 29.9 | 34.4 |
| [M3A 近岩草甸](../../output/designs/ui/battle-star-terrace/M3A-battle.png) | 34.4 | 23.9 | 26.7 |
| [M3B 星河谷口](../../output/designs/ui/battle-star-terrace/M3B-battle.png) | 28.5 | 21.4 | 33.2 |
| [M3C 环台湖岸](../../output/designs/ui/battle-star-terrace/M3C-battle.png) | 21.3 | 20.0 | 36.2 |
| [M3D 高台远眺](../../output/designs/ui/battle-star-terrace/M3D-battle.png) | 23.5 | 24.0 | 30.3 |

M3C 的探路犬最醒目，同帧的主角与薄壳螺却最接近背景。M3D 保留了地图地标，并改善了薄壳螺周围的明暗分离。需进一步看持牌手与草甸交界处，当时还观察了竖屏裁切，现按手机横屏验收。不能据这组数值判定正式上色后必然糊成一片，也不能据此淘汰某个方案。

**复核方法**。项目根目录运行 `node docs/designs/ui/battle-star-terrace/readability.cjs`。使用 1440 × 900、种子 17、同一开局的五张截图，根据 `ShoulderComposition.ts` 的位置和源贴图透明通道确定每行最外轮廓，分别向内外水平取 4 像素。跳过半透明采样和下缘接地部分，主角取屏内上半身右缘。主角、薄壳螺、探路犬分别为 275、356、285 对有效采样。按 sRGB 逆传递函数求相对亮度，换算为 L*，取对应位置的绝对差。该抽查不覆盖内部细节、颜色对比、运动、全部手机尺寸或所有姿势。数据依赖拍摄时的贴图和布局。

位置来源为 [ShoulderComposition.ts](../../assets/game/presentation/actors/ShoulderComposition.ts)，画面和测量口径详见[原报告](ui/battle-star-terrace/production-review.md)。重拍后先校准站位和图集。以上为白模基线，不设统一通过分数。

## 7. 卡内插画试配记录 · 2026-12-22

在项目根目录已有 Web Desktop 构建时运行 `node docs/designs/ui/card-pilot/capture.cjs`。脚本仅在隔离页面替换插画与手牌样本，使用 [HandPresentation.ts](../../assets/game/presentation/cards/HandPresentation.ts) 和 [CardPresentation.ts](../../assets/game/presentation/cards/CardPresentation.ts) 的原有排版、材质与提示。三张整卡移至独立深底放大。战斗帧保留 EF3、白模和 04A 界面。

检查常态、墨染当令、体力不足、六张、三组四张重复、十张与悬停。各版本同一状态的名称、类型、效果与条件文字一致，导出的对局状态未变。灰度只供目检。手牌、体力限制与当令为试配条件，不能据此验证实际发牌、伤害或触发逻辑。十张时边牌下沿仍有裁切，未调整手牌布局。原画为扁平 PNG，未生成正式图集，也未做全流程或真机验收。

## 8. 色彩与材质复核 · 2026-12-22

在同一构建下运行 `node docs/designs/ui/card-polish/capture.cjs`，复用第 7 节的渲染脚本。00 的三张原画与首轮 B / C / B 文件内容一致，常态整卡与首轮组合图一致。比较 00 至 03 的常态、墨染当令和体力不足，另看六张、三组四连、十张和悬停。左右切换时注意盾缘受力点与金属反光是否混淆，确认墨迹缩小后仍能从暗底分离。

最终选择 00。01、02、03 和混合组合仅留作比较。评审页默认显示 00。原画与首轮文件逐份核对一致。原始截图保留在 view 目录，新截图在 filtered 目录。

**缩小采样复核**。1440 × 900 的十张手牌中，中央盾牌插画包围盒约 132 × 137 像素。原评审脚本对 1254 × 1254 原画使用单层线性采样，亮边出现断点。用同一组 02 / 02 / 03 固定手牌输出无损对照，启用 11 层 Mipmap 与线性层间过滤后，盾缘与斩弧的断点减少，细纹略柔。第二轮各档已统一重拍。该结果仅验证评审页临时纹理，不推断正式图集的过滤方式，也未改动游戏渲染。

## 9. 首批三张卡内插画正式接入复核 · 2026-12-22

- **任务**：将用户已确认的 00 原稿 `B1 打击`、`B2 防御`、`56 墨染`（`1254 × 1254` 无损 PNG）归档至 `art-source/ashen-labyrinth/suit-paintings/`，通过离线烘焙工具 `python tools/author-suit-paintings.py` 升级烘焙至正式运行时图集 `assets/resources/art/suit-paintings/foundation.png`（`2048 × 2048` POT，单格 `1024`，有效区 `1014 × 1014`＋5 像素边缘延展防串色）与 `alchemy.png`（`2046 × 2046`，单格 `682`，有效区 `672 × 672`＋5 像素边缘延展防串色），原位保留 `.meta` UUID 与线性 Mipmap 配置；保持现有卡牌数值、模板、帘布、音效、规则与白模不变。
- **技术校验**：
  - `node --test tests/shoulder-suit-art.test.cjs`：2/2 通过（76 槽位全覆盖、无相邻切缝串色、升级复用校验通过）。
  - `npm run check:content`、`npm run check:assets`（816 份 `.meta` / 1607 个 UUID，0 失败）、`npm run check:architecture`、`npm run typecheck`、`npm run test:suits`（114/114 通过）全部通过。
  - `npm run build:web` 正式构建通过，未在构建链中调用离线烘焙脚本。
  - `npm run test:suits:web`（`tools/qa/four-suit-web.cjs`）端到端实机回归通过：71 次真实交互、38 张截图、0 报错。
  - WebGL 实机采样核验：`foundation.png` 实测 `2048 × 2048` / **12 层线性 Mipmap**，`alchemy.png` 实测 `2046 × 2046` / **11 层线性 Mipmap**；`suit_b1` 与 `suit_b1_plus`、`suit_b2` 与 `suit_b2_plus`、`suit_56` 与 `suit_56_plus` 严格共用同一 `SpriteFrame` 实例，且经 `56 墨染` 局内染为 `♥` 后基础插画不变。
- **实机证据**（`build/web-desktop`，零临时贴图替换，1440 × 900 与 390 × 844）：
  - [六张手牌与升级变体（染前）](../../output/designs/ui/card-wire-v1/wire-battle-6-before-dye.png) · [悬停放大 56 墨染](../../output/designs/ui/card-wire-v1/wire-battle-hover-56.png) · [打出墨染后整手染 ♥](../../output/designs/ui/card-wire-v1/wire-battle-6-after-dye.png)
  - [十张密集手牌扇面（含旧版 B3/B4 同屏对照）](../../output/designs/ui/card-wire-v1/wire-battle-10-hand.png) · [历史竖屏 390 × 844，非验收目标](../../output/designs/ui/card-wire-v1/wire-battle-mobile-390.png)
  - [本局战斗牌 / 背包弹窗](../../output/designs/ui/card-wire-v1/wire-deck-pile.png) · [三选一奖励页（56 墨染实机）](../../output/designs/ui/card-wire-v1/wire-reward-screen.png) · [营火升级对比（打击 → 打击+）](../../output/designs/ui/card-wire-v1/wire-campfire-upgrade.png)
- **视觉观察与待确认项**：
  - 倾斜手牌中的盾缘与红刃弧过渡顺滑，无阶梯锯齿与邻格串色；升级版与染色后均正确复用高清基础画；奖励三选一页与背包大图下清晰度与卡片模板贴合良好。
  - 营火截图记录了修复前的 `当前 · null 打击 · 1 费`。2026-12-22 已在 [CampfireMenuModel.ts](../../assets/game/presentation/ui/CampfireMenuModel.ts) 统一卡名格式，[CampfirePanel.ts](../../assets/game/presentation/ui/CampfirePanel.ts) 的选牌、升级前后和移除标题均复用它。有花色保留标识，无花色直接显示牌名。`node --test tests/encounter-campfire-menu.test.cjs` 七项通过，`npm run typecheck` 通过。未重建营火截图。
  - **状态区分**：技术接入与多入口目检已通过；玩家实机体验终审待确认；第二批试绘结果见第 10 节。选型参见[全 76 张插画设计总表](card-illustration-plan.md)第二批 6 张代表样板（`02 / 16 / 59 / B4 / 48 / 35`）试绘。

## 10. 第二批六张插画试绘 · 2026-12-22

[交互评审](ui/card-wave2/index.html) · [A / B 原画对照](../../output/designs/ui/card-wave2/artwork.jpg) · [推荐组合](../../output/designs/ui/card-wave2/recommended.jpg) · [九张混排](../../output/designs/ui/card-wave2/view/mix-nine.jpg) · [十张](../../output/designs/ui/card-wave2/view/mix-full.jpg) · [四张同花绝杀](../../output/designs/ui/card-wave2/view/mix-repeat.jpg) · [横屏满手](../../output/designs/ui/card-wave2/landscape/mix-full.jpg) · [横屏抬牌](../../output/designs/ui/card-wave2/landscape/mix-focus.jpg)

**状态**。六张各试绘两版，均待选。00 使用本轮开始时游戏图集，前三张参照已按首轮 B / C / B 正式接入。旧插画仅用于版式比较。评审页自由搭配只切换整卡，战斗帧为固定组合。样板通过隔离页面加载，未登记进正式原画清单，未改游戏数据。

| 编号 | 重点观察 | 试配建议与局限 |
| --- | --- | --- |
| 02 | 群攻是否向外扩散 | B 的扇形轨迹比 A 更容易区分抽牌。左侧最小纸片被帘布部分遮挡，主体仍向右展开 |
| 16 | 连击能否集中在一个落点 | B 两道主斩同向汇合，淡影表示可追加。左端染墨纸局部在帘下，不能依赖这部分读出机制 |
| 59 | 格挡与下注选择能否共存 | B 用冷蓝护沿和两条金槽分开表达。保留筹码的实际选择仍需文字说明 |
| B4 | 先攻击再拨骰 | A 保留刃尖接触点，去掉 B 的箭头，插画内小骰与下方职业骰分离 |
| 48 | 满轮引发抽牌 | B 的回转线带出纸张。中央提帘靠近左轮缘，出牌口在右下可见 |
| 35 | 是否看清两个选择 | A 中线与红蓝分面清楚。B 的双箭头容易让人理解为反复切换 |

**复核**。项目根目录已有 Web Desktop 构建后运行 `node docs/designs/ui/card-wave2/capture.cjs`。复用第 7 节脚本与原生卡牌组件，仅替换候选插画。四组各有七张桌面截图与两张手机横屏模拟图。相同场景的牌名、类型、效果文字、条件状态未因替图改变，导出的对局状态未变。手机采用 844 × 390 触屏视口，抬牌通过界面指针接口模拟。十张时两端下沿仍有裁切，未验证真机触控、自动横屏或整局流程。读牌验收以横屏为准。

**工具复核**。在首批三张已接入的工作区，制作表校验覆盖 76 个不同编号。离线烘焙隔离测试三项、图集切片测试两项通过。原画丢失、内容不符、未登记图片均被拒绝。两次离线产物一致，foundation 与 alchemy 的 PNG 与当前游戏文件逐字节相同。

## 11. 35 双面王牌 · 宫廷弄臣试绘 · 2026-12-22

[四版原画](../../output/designs/ui/joker-study/artwork.jpg) · [原卡模板](../../output/designs/ui/joker-study/cards.jpg) · [横屏对照](../../output/designs/ui/joker-study/phone.jpg) · [切换视图](ui/joker-study/index.html)

A 上下共用褶领，两张脸在牌内均可见，下方帽尖落入暗部。B 摘面时两张脸挨得很近，缩小仍能看清笑容与素面，手指下端靠近分隔件。D 纸张破口和手套放大后清楚，小图里撕开的动作更难读。E 第一眼为长鼻笑脸，左侧阴影里有一张侧脸，横屏满手时主要读到外轮廓。四稿待选，沿用原有提案字母。旧稿留在[历史记录](art-decision-log.md)。

在已有 Web Desktop 构建上运行 `node docs/designs/ui/joker-study/capture.cjs`，隔离替换 35 号插画。桌面每版检查常态、体力不足、十张满手和抬牌。844 × 390 触屏视口模拟满手与抬牌。各版本同场景名称、类型、规则文字和条件一致，导出的对局状态不变。页面还可切换灰度。未接入正式图集，未验证真机触控。

## 12. 35 双面王牌 · 揭面与错视 · 2026-12-22

[交互对照](ui/joker-be/index.html) · [两张参照](../../output/designs/ui/joker-be/originals.jpg) · [三稿与 B](../../output/designs/ui/joker-be/artwork.jpg) · [面具局部](../../output/designs/ui/joker-be/detail.jpg) · [整卡](../../output/designs/ui/joker-be/cards.jpg) · [手机横屏](../../output/designs/ui/joker-be/phone.jpg)

保留 B 揭面姿态与 E 的侧影错视。让手持面具的左边沿兼作暗色侧脸的额头、鼻尖与下颌，依次比较暗部的宽度与眼口的对比。01 需要放大才能看清眉眼，02 先读到揭面，细看侧脸也在笑，03 眉眼与笑口最突出，手持面具右侧也最靠近卡框。本轮试绘时未替换正式图集，后续选择与接入见第 13 节。

在已有 Web Desktop 构建下运行 `node docs/designs/ui/joker-be/capture.cjs`。B、E 及三张候选分别检查桌面原卡、体力不足、十张手牌、抬牌和 844 × 390 触屏视口模拟的满手与抬牌。固定牌序和状态，卡名、类型、效果与条件文字不变。横屏常态下主要辨认出两张象牙面具，第三张脸在放大时更明显。未做实体手机操作验收。

## 13. 35 双面王牌 · 02 正式接入复核 · 2026-12-22

[正式图集整卡](../../output/designs/ui/joker-35-live/35-sheet.png) · [十张手牌](../../output/designs/ui/joker-35-live/35-full.jpg) · [横屏抬牌模拟](../../output/designs/ui/joker-35-live/phone-focus.jpg)

已接入 [02 原稿](../../output/designs/ui/joker-be/art/35-02.png)，原画与交付文件内容一致。使用 `python tools/author-suit-paintings.py oath` 烘焙，落在第三行第二列。oath 原图由 1254 扩至 2046，八张邻图按原位置重采样，九格分别与对应来源比对，资源和子资源 UUID 保持。制作表校验与图集两项专项测试通过。Web 构建首次因引擎缓存目录权限退出，重试通过。运行 `node docs/designs/ui/joker-35-live/capture.cjs` 使用固定手牌和正式纹理。整卡能看到第三张脸的眼口，844 × 390 触屏视口抬牌时更容易辨认两张象牙面具，暗部细节较小。未做真机和整局测试。

## 14. 35 双面王牌 · 黑白与暗红试色 · 2026-12-22

[评审页](ui/joker-noir/index.html) · [原画](../../output/designs/ui/joker-noir/artwork.jpg) · [整卡](../../output/designs/ui/joker-noir/cards.jpg) · [局部](../../output/designs/ui/joker-noir/detail.jpg) · [十张手牌](../../output/designs/ui/joker-noir/hands.jpg) · [手机横屏](../../output/designs/ui/joker-noir/phone.jpg)

00 为试色时已接入的紫色「浮现」。当时新试色均为候选，保留揭面动作与面具之间的负形侧脸。01 仅泪滴带红，02 加帽沿红线，03 增加右上帽褶与肩侧细线。三稿为独立调色试绘，局部明暗略有差别。整卡里 02 的细边能勾出额头弧线。横屏满手时 01 和 02 的红色较难辨认，03 仍能看到红色帽褶。三稿缩小后都以白面具最醒目，第三张脸更适合放大看。

在项目根目录使用已有 Web Desktop 构建，运行 `node docs/designs/ui/joker-noir/capture.cjs`。初次试配时 00 直接读取游戏图集，其余各版在隔离页面临时替换 35 的插画。固定手牌，对照桌面常态、体力不足、满手、抬牌和 844 × 390 横屏模拟满手与抬牌，共 24 张。各版相同场景的文字与条件状态一致，未改正式图集，未做真机触控或整局测试。

## 15. 35 双面王牌 · 03 暗红帽褶 · 2026-12-22

[正式整卡](../../output/designs/ui/joker-noir-live/35-sheet.png) · [十张手牌](../../output/designs/ui/joker-noir-live/35-full.jpg) · [桌面抬牌](../../output/designs/ui/joker-noir-live/35-focus.jpg) · [横屏满手](../../output/designs/ui/joker-noir-live/phone-full.jpg) · [横屏抬牌](../../output/designs/ui/joker-noir-live/phone-focus.jpg)

已将 [03 原画](ui/joker-noir/art/双面王牌-黑白暗红.png)原样登记为 35 号正式图，单独烘焙 oath。与替换前逐格比较，仅第三行第二列的像素不同，图集配置未变。制作表校验、图集两项专项测试和 Web 构建通过。复用第 13 节的固定手牌和正式图集采样，截图另存至 joker-noir-live。整卡可见第三张脸的侧影与银灰笑口，手机横屏抬牌下仍能认出暗红帽褶。844 × 390 为模拟视口，未做真机及整局测试。试色页重拍时 03 读取正式图集，00 改用已留存的紫色原稿。

<a id="illusion-review"></a>
## 16. 第二批余下五张 · 魔术师的戏法 · 2026-12-22

[交互对照](ui/card-illusion/index.html) · [原画](../../output/designs/ui/card-illusion/artwork.jpg) · [整卡](../../output/designs/ui/card-illusion/sheets.jpg) · [保留的两组](../../output/designs/ui/card-illusion/basic.jpg) · [组合与正式王牌](../../output/designs/ui/card-illusion/recommended.jpg) · [九张混排](../../output/designs/ui/card-illusion/view/D-nine.jpg) · [十张](../../output/designs/ui/card-illusion/view/D-full.jpg) · [四张同花绝杀](../../output/designs/ui/card-illusion/view/D-repeat.jpg) · [横屏](../../output/designs/ui/card-illusion/landscape/D-full.jpg)

**范围**。试绘时五张均待选，正式接入见第 17 节。飞轮、下注、同花绝杀各四张新稿，00 沿用各自上轮 B。散牌飞掷与起手拨骰保留原两版。打击、防御、墨染、双面王牌直接读正式图集。评审页点击整卡可查看三牌同框，五张自由搭配不改变战斗选项。

| 牌 | 试配建议 | 小图观察 |
| --- | --- | --- |
| 飞轮 | [D](../../output/designs/ui/card-illusion/art/48-D.png) | A 的环被中央提帘截断。D 收窄立起后环身完整，右上揭起的牌靠近卡框。表现为扭转纸环，不要求严格的数学曲面 |
| 下注 | [D](../../output/designs/ui/card-illusion/art/59-D.png) | 由平面桌线变成立体砖缝。B 的两枚筹码缩小时偏小，D 拉近后轮廓更清楚。箭头和布边需要放大看 |
| 同花绝杀 | [D](../../output/designs/ui/card-illusion/art/16-D.png) | C 的起手纸片压在帘布下。D 两张纸移向中间，墨刃仍汇于同一处，满手时石柱切口不如抬牌清晰 |
| 散牌飞掷 | [B](../../output/designs/ui/card-illusion/art/02-B.png) | 扇面轨迹与集中连击相反，最小的纸片局部在帘下 |
| 起手拨骰 | [A](../../output/designs/ui/card-illusion/art/B4-A.png) | 刃尖接触点和小骰可见，没有 B 版的箭头 |

**复核方法**。根目录已有 Web Desktop 构建时运行 `node docs/designs/ui/card-illusion/capture.cjs`，牌序与候选见同目录 `capture.cjs` 和 `sets.js`。共七组，桌面每组八帧，844 × 390 横屏模拟每组四帧。九张混排、满手、抬牌及重复牌均由游戏卡牌组件渲染，手牌和可用状态为临时样本。相同场景的名称、类型、效果、条件文字一致，对局导出状态未变。横屏用指针接口模拟抬牌，未进行真机触控或整局测试。未替换正式资源。

## 17. 第二批五张正式接入 · 2026-12-22

[散牌飞掷、起手拨骰与王牌](ui/card-illusion-live/live-base.png) · [飞轮、下注与同花绝杀](ui/card-illusion-live/live-trio.png) · [九张混排](ui/card-illusion-live/live-nine.jpg) · [十张满手](../../output/designs/ui/card-illusion-live/live-full.jpg) · [同牌连排](../../output/designs/ui/card-illusion-live/live-repeat.jpg) · [手机横屏](../../output/designs/ui/card-illusion-live/phone-full.jpg)

[飞轮抬牌](../../output/designs/ui/card-illusion-live/phone-wheel.jpg) · [下注抬牌](../../output/designs/ui/card-illusion-live/phone-bet.jpg) · [同花绝杀抬牌](../../output/designs/ui/card-illusion-live/phone-cut.jpg)

五张已选原画与正式目录逐字节一致。只烘焙 foundation、edge、reckoning、alchemy、clockwork。对照接入前的九张图集，47 个未改尺寸的邻格像素一致，24 个随图集扩容的邻格在原位置以 120 × 120 网格对照旧插画。五张新画也按此方式与独立原画对照。图集和子资源 UUID 均保留。76 张制作表校验、两项图集专项测试及 Web Desktop 构建通过。

运行 `node docs/designs/ui/card-illusion-live/capture.cjs`，只设置复核手牌和展示状态，全部插画读取正式图集。九张混排中，纸环、墙前筹码与两片染墨纸都能看清。手机横屏满手时石柱切口和箭头较小，两侧牌下沿仍有裁切。手机采用 844 × 390 视口模拟，未验证实体手机、整局流程或本批奖励与背包入口。

<a id="wave3a-review"></a>
## 18. 第三批 A 组候选试绘（B3 / 01 / 03 / 04）· 2026-12-22

[交互评审页](ui/card-wave3a/index.html) · [A 组整卡](../../output/designs/ui/card-wave3a/view/A-atk1.png) · [B 组整卡](../../output/designs/ui/card-wave3a/view/B-atk1.png) · [04-A 与参照](../../output/designs/ui/card-wave3a/view/A-atk2.png) · [04-B 与参照](../../output/designs/ui/card-wave3a/view/B-atk2.png) · [推荐九张混排](../../output/designs/ui/card-wave3a/view/rec-mixed.jpg) · [十张满手](../../output/designs/ui/card-wave3a/view/rec-full.jpg) · [手机横屏](../../output/designs/ui/card-wave3a/landscape/rec-full.jpg)

**范围与状态**。本批计划六张（`B3 / 01 / 03 / 04 / 05 / 19`），已完成前四张共 8 张 `1024 × 1024` 独立无损候选（`docs/designs/ui/card-wave3a/art/`），均**待用户选稿**；绘制 `05-A` 时绘图模型触发配额上限（HTTP 429），`05 杂色突袭` 与 `19 稳守` 待配额恢复后补齐。本轮仅在隔离页面试配，未写入 `approved.json`，未修改正式运行时图集或游戏数据。

| 编号 | 推荐候选 | 实机观察与已知问题 |
| --- | --- | --- |
| `B3 顺风一击` | `A`（水平细剑穿风） | `A` 纯水平细剑与 `B1` 斜斩、`B4` 弯刃完全区隔；攻击帘尾端轻擦剑柄，但护手、剑身与顺风气流完整清晰。`B`（折纸化钢穿环）魔术感强，但左侧纸翼有约 20% 落入帘布下，若选 `B` 建议微调右移 15%。 |
| `01 小注突袭` | `B`（筹码倒影化匕破桌） | `B` 零帘布遮挡，筹码与 `59` 材质完全统一，倒影翘起成真实钢匕在 `844 × 390` 横屏仍清晰可读；`A`（抛筹引诱＋暗处短匕）同样清晰无遮挡，偏直接写实动作。 |
| `03 筹码飞射` | `A`（透视旋筹急射） | `A` 零帘布遮挡，大透视旋筹＋无定数尾流在 10 张满手与四连重复中辨识度极高；`B`（叠塔甩弧裂石柱）戏法荒诞感很强，但在四连重复与小尺寸手牌里密集叠筹略偏管状。 |
| `04 同频刺击` | `A`（叠影卷聚成矛） | `A` 冷靛银白彻底跳出紫底（与 `02 / 16 / 56` 分色），多张叠牌卷聚成单尖银矛在横屏满手一目了然；`B`（银针穿排牌）魔术巧思很好，但小图里五张白牌占面积大、右侧银针偏细，初看略接近抽牌感。 |

**复核方法**。在已有 `build/web-desktop` 上运行 `node docs/designs/ui/card-wave3a/capture.cjs`，复用 `card-pilot/capture.cjs`、真实 Pink/Cocos 卡牌组件与线性 Mipmap 采样，输出 `00 / A / B / rec` 四组桌面 `1440 × 900`（整卡、9 张混排、10 张满手、4 处抬牌、4 连 `03` 重复）与手机横屏 `844 × 390` 截图。同场景牌名、类型、效果与条件状态一致，对局导出状态未变，0 控制台报错。

<a id="stage-review"></a>
## 19. 第三批 A 组六张重新试绘 · 2026-12-23

[交互评审](ui/card-wave3a-stage/index.html) · [六张整卡](../../output/designs/ui/card-wave3a-stage/recommended.jpg) · [小注突袭新旧对照](../../output/designs/ui/card-wave3a-stage/shadow.jpg) · [同牌序对照](../../output/designs/ui/card-wave3a-stage/hands.jpg) · [构思表](card-illustration-plan.md#stage-review)

**状态**。17 张 1254 × 1254 新原画与前一轮八张候选分开编号。前一轮未完成的 05、19 在 GA、GB 和旧推荐中使用正式图集现有画面。本轮只改评审素材，未更新正式资源。以下为试配建议，均待用户选择。

| 样板 | 建议 | 观察 |
| --- | --- | --- |
| B3 | [B](../../output/designs/ui/card-wave3a-stage/art/B3-B.png) | 绿幕与横向裂口在手牌内更醒目。末端纸镖靠近右缘，满手时容易先读到风线 |
| 01 | [C](../../output/designs/ui/card-wave3a-stage/art/01-C.png) | 把筹码的投影和刺纸处连成一个轮廓，B 的切口贴近邻牌，C 留出余量 |
| 03 | [C](../../output/designs/ui/card-wave3a-stage/art/03-C.png) | 深蓝底和右上方的手套能与 01 红绒布区分。左侧筹码仍有一小部分在帘下 |
| 04 | [C](../../output/designs/ui/card-wave3a-stage/art/04-C.png) | 三道纸影共用一个尖点，落点比 B 高。手机上地砖的细裂缝不显眼，主要靠投影轮廓传达 |
| 05 | [B](../../output/designs/ui/card-wave3a-stage/art/05-B.png) | 双绸在同一点凝成锋刃。A 接缝像一道闪电，容易被理解为雷击 |
| 19 | [C](../../output/designs/ui/card-wave3a-stage/art/19-C.png) | 与 A 相比，盾脚和地面更完整，侧边断矛细节适合放大观察。B 的薄纸更有反差，但稳固感较弱 |

[九张混排](../../output/designs/ui/card-wave3a-stage/view/rec-nine.jpg) · [十张满手](../../output/designs/ui/card-wave3a-stage/view/rec-full.jpg) · [攻击方向](../../output/designs/ui/card-wave3a-stage/view/rec-contrast.jpg) · [筹码四连](../../output/designs/ui/card-wave3a-stage/view/rec-repeat.jpg) · [手机横屏](../../output/designs/ui/card-wave3a-stage/landscape/rec-full.jpg)

复用现有 Web Desktop 构建和卡牌组件，在项目根目录运行 `node docs/designs/ui/card-wave3a-stage/capture.cjs`。固定手牌样本、候选与版本由同目录脚本和 sets.js 管理。桌面 1440 × 900，横屏 844 × 390 触屏视口模拟。用相同牌序观察重叠与不同构图的区分度，抬牌由指针接口触发。已检查评审页的各视图、选项、灰度和放大切换。未做实体手机、正式烘焙或整局测试。

<a id="stage-de"></a>
## 20. 第三批 A 组 D / E 调整 · 2026-12-23

[原稿与 D 整卡](../../output/designs/ui/card-wave3a-d/cards.jpg) · [D 与 E](../../output/designs/ui/card-wave3a-d/extra.jpg) · [组合](../../output/designs/ui/card-wave3a-d/recommended.jpg) · [手牌对照](../../output/designs/ui/card-wave3a-d/hands.jpg) · [九张混排](../../output/designs/ui/card-wave3a-d/view/mix-nine.jpg) · [手机横屏](../../output/designs/ui/card-wave3a-d/landscape/mix-full.jpg)

候选共六张 D、两张 E。00 指第 19 节建议稿。B3 D 折纸主体更大，01 D 裂开的纸和影刃接触更清楚。03 D 的绸带断口靠近帘尾，E 移到中间，白手套在小尺寸下仍是次要线索。04 D 的纸面更易读，E 压低亮面后影尖更清楚，但纸牌在小图中较暗。05 D 石台更完整，原 B 的绸带扭转更容易看清。19 D 盾面更饱满，弧形边沿与断矛更容易辨认。试配顺序为 D、D、E、E、原 B、D，用户已确认该组合。

在已有 Web Desktop 构建上运行 `node docs/designs/ui/card-wave3a-d/capture.cjs`。按 sets.js 固定四组组合，E 组沿用其余四张 D。分别对照 1440 × 900 桌面与 844 × 390 横屏模拟。评审页可临时切换整卡，战斗页使用预渲染固定手牌。已检查各视图、灰度和放大切换，未接入正式图集，未做实体手机触控或整局验证。

<a id="stage-live"></a>
## 21. 第三批 A 组六张正式接入 · 2026-12-23

[顺风一击、小注突袭、筹码飞射](ui/card-wave3a-live/view/live-first.png) · [同频刺击、杂色突袭、稳守](ui/card-wave3a-live/view/live-second.png) · [九张混排](../../output/designs/ui/card-wave3a-live/view/live-nine.jpg) · [十张满手](../../output/designs/ui/card-wave3a-live/view/live-full.jpg) · [筹码四连](../../output/designs/ui/card-wave3a-live/view/live-repeat.jpg) · [横屏满手](../../output/designs/ui/card-wave3a-live/landscape/live-full.jpg) · [同频刺击抬牌](../../output/designs/ui/card-wave3a-live/landscape/live-echo.jpg)

B3 D、01 D、03 E、04 E、05 原 B、19 D 已接入。05-00 与上轮 05-B 原画相同。六张正式原画与所选文件逐字节一致。只烘焙 foundation、edge、bastion。原图集的 62 个未变尺寸旧格逐像素一致，bastion 扩容后 8 个旧格在原位置以 120 × 120 网格抽样比对。图集和子资源 UUID 保留。

Web Desktop 构建后运行 `node docs/designs/ui/card-wave3a-live/capture.cjs`。固定复核手牌及可用状态，全部插画从正式图集读取。桌面 1440 × 900，手机横屏 844 × 390 触屏视口模拟。满手时 04 的蓝色纸面较暗，03 的白手套为次要线索。未进行实体手机、奖励与背包入口或整局验收。

<a id="battle-target"></a>
## 22. 战斗全景定标 · 2026-12-23 · 候选

[拖动对照与灰度](ui/battle-target/index.html) · [四版并排](../../output/designs/ui/battle-target/poses.jpg) · [三档顶栏](../../output/designs/ui/battle-target/rails.jpg) · [现版白模](../../output/designs/ui/battle-target/view/00-bar-rest.jpg) · [静候](../../output/designs/ui/battle-target/view/02-fade-rest.jpg) · [准备出手](../../output/designs/ui/battle-target/view/04-fade-rest.jpg) · [横屏](../../output/designs/ui/battle-target/view/mobile-aim-fade-full.jpg)

**看什么。** 以 03B 越肩机位和 EF3 地表迷宫为底，观察白模上色后的头、手、敌人朝向与脚部接触。保留正式插画与原有战斗组件。00 为现版白模。01 靛蓝、02 酒红折面、03 大面积酒红比较近景权重。04 在 02 基础上试探出手姿势、较弱的壁灯和犬爪后的冷光。姿势与照明同时变化，不能单独归因。画稿局部比例有细微差异。人物与敌人造型均未获最终确认。

**观察。** 01 肩背与暗墙近色。02 用一处酒红折面分离肩部，保留手套与敌人的对比。03 酒红披风面积更大，左下能量图标和披风抢占同一区域。04 从白手套到薄壳螺的方向最明确。探路犬后足仍偏暗，正式拆层时复核远侧腿和地面。建议比较 02 静候与 04 出手，不能把静态试稿当成已完成的动画。顶栏 A 沿用正式底板，B 沿上边缘渐隐，C 只保留右侧短底。B 露出的星空最多，亮背景下需再次验证右侧图标。

**复现与限制。** 已有 Web Desktop 构建时运行 `node docs/designs/ui/battle-target/capture.cjs`。00 直接用游戏场景，其他版本仅在隔离页面用整张静态概念图替代 World 画面。横屏按原机位独立试绘，未从桌面裁切。顶栏试验只在页面内改变装饰层，参照 [StatusBarBattle.ts](../../assets/game/presentation/ui/StatusBarBattle.ts)。全部手牌、状态与控件仍由现有引擎组件绘制，未绘制新卡面。实际起手使用游戏发牌，九张、十张、抬牌为固定可用样本。对照同场景的牌名、类型和文案，确认对局导出状态未变。桌面 1440 × 900 和横屏模拟 844 × 390 共 96 帧。已检查评审页图片加载、视图切换、灰度、拖动和键盘操作。未做真机、动画、全流程或正式资源接入。

## 23. 战斗顶栏 B 与二维动作对照 · 2026-12-23

[桌面](ui/battle-2d-review/desktop-full.jpg) · [横屏模拟](../../output/designs/ui/battle-2d-review/phone-full.jpg) · [动作对照](ui/battle-2d-review/index.html) · [离手附近](../../output/designs/ui/battle-2d-review/release.jpg)

**接入。** 顶栏 B 已选。战斗场景由 `assets/game/presentation/ui/StatusBarBattle.ts` 读取 `assets/config/presentation/battle-hud.json` 的 `topFade`，原有图标和热区不动。Web Desktop 构建、资源检查、类型检查与战斗窗口和越肩布局的 15 项测试通过。构建后从根目录运行 `node docs/designs/ui/battle-2d-review/capture.cjs`，固定十张样牌，保留真实场景和原白模。1440 × 900 和 844 × 390 下星空延伸至上缘，右上图标可辨。仅检查该夜景，未做手机真机、明亮场景或全流程测试。

**历史资料。** 已移除旧求生者的三维整身 Blender 源文件和 GLB 及其元数据，清除 `assets/SurvivorToonReview.scene` 的模型绑定并停用预览组件。头部研究、深度参考、工具和二维资料保留。主战斗沿用 `WhiteboxActor.ts` 的二维精灵。

**动作观察，待选。** 对照页从仓库 `art-source/ashen-labyrinth/battle-survivor/` 读取两段既有 Cocos 录像，左为 frames/preview/survivor-frames.webm，右为 spine/preview/survivor-motion.webm。出牌附近按原片时间近似对齐。已复核暂停、变速、循环和离手定位。左侧右手弹牌时手与袖口轮廓明确，右侧左臂伸展更连续，松手略显递牌。两次表演的手势、取景有别，不能由此断定技术优劣。建议越肩主角试用二维骨骼带动躯干与肩肘，翻腕和松指补画手型。尚未制作或接入新角色动画。

## 24. 营地、选人和出发准备 · 2026-12-23

[白天营地](ui/camp-entry-live/desk-camp.jpg) · [职业画册](ui/camp-entry-live/desk-class.jpg) · [出发准备](ui/camp-entry-live/desk-entry.jpg) · [夜间横屏](ui/camp-entry-live/phone-camp.jpg) · [携带遗物](../../output/designs/ui/camp-entry-live/phone-carried.jpg) · [满库存布局样例](../../output/designs/ui/camp-entry-live/phone-full-fixture.jpg)

**已接入。** 主场景 `assets/TheEnd.scene` 的四面骰入口使用圆拱营地、C3-01 和出发准备。旧版存档对应的 classic 场景仍直接选档。确认前可返回，界面不额外保存临时选择。魔术师是当前唯一可用职业，另三个头像位不可选，角色剪影和中性底色仍是临时资源。日间默认和出发布局是本轮实施选择，视觉待审。

**检查。** Web Desktop 构建、资源检查、类型检查通过。构建后运行 `node tools/qa/camp-entry.cjs`，在新的浏览器上下文分别使用 1440 × 900 鼠标和 844 × 390 模拟触控。覆盖四个营地子页、设置、遗物说明、选档后取消及重新出发、入图刷新恢复。标准档扣 8，首次入场任务奖励 3。横屏经商店购买勘测底图，低投入携带入图。满库存图另用隔离场景布置三种遗物，验证右列与付款区间距。未做真机或完整通关回归。

## 25. 星辉高台地图 · 2026-12-23

[默认视野](../../output/designs/ui/terrace-live/initial.jpg) · [全局](../../output/designs/ui/terrace-live/overview.jpg) · [图例](../../output/designs/ui/terrace-live/legend.jpg) · [触控横屏](../../output/designs/ui/terrace-live/phonefocus.jpg) · [测试全揭示](../../output/designs/ui/terrace-live/all.jpg) · [石门测试](../../output/designs/ui/terrace-live/gate.jpg)

四面骰横屏已接入，界面待视觉验收。Web Desktop 构建、内容、资源与类型检查通过。1440 × 900 鼠标及 844 × 390 横屏模拟触控均从营地进入地图，点选图例、全局、定位、牌组、背包、设置和可走节点。顶部读数仅包含数字、间隔与斜线。桌面另检查滚轮、拖动与石门取消和开启。完整揭示、石门与首领位置另用关闭存档的临时状态观察，未修改玩家存档。13 项地图相关测试通过，包括 80 个种子的分区归属和水面避让范围。未做手机真机或完整游戏测试。

## 26. 星辉高台连续迷雾与放大采样 · 2026-12-23

[全局](../../output/designs/ui/terrace-mist/continuous/overview.jpg) · [默认视野](../../output/designs/ui/terrace-mist/continuous/initial.jpg) · [图例](../../output/designs/ui/terrace-mist/continuous/legend.jpg) · [横屏模拟](../../output/designs/ui/terrace-mist/continuous/phonefocus.jpg) · [180% 对照](ui/terrace-mist/index.html)

已移除线框、分块和金色宝石。普通蓝灰雾与高价值区淡红雾自然过渡，雾中仍可看见连线。横屏桌面与模拟触控核对缩放、平移、导航和点选，隔离状态下核对[开门散雾](../../output/designs/ui/terrace-mist/continuous/opened.jpg)。15 项地图测试通过，覆盖 80 个种子的雾色归属、已揭示区域可见性、湖面避让和未探索区雾层连续性。通过 Web Desktop 构建及类型检查，未做手机真机与全流程回归。

在 1440 × 900 下固定种子 17、倍率 180% 和相机位置，分别截图同一帧构图下的两种底图采样方式。使用相同雾层与图标，局部草纹和林缘对比增强。图像源仍为 1344 × 756，未增加原始绘画细节。

## 27. 星辉高台 4K 底图 · 2026-12-23

**The end · 已接入，重绘细节待用户验收。** [无损底图](../../art-source/ashen-labyrinth/route-map/terrace-m3-4k.png)沿用 M3 的两处湖岸与中央岩台构图，局部草叶、树冠和岩层经过补画。见[生产规格](production-asset-spec.md)、[加载逻辑](../../assets/game/presentation/map/TerraceArt.ts)和[资源配置](../../assets/config/presentation/terrace.json)。原始 M3 与上一次采样优化的截图均保留。

[180% 同位置对照](ui/terrace-4k/index.html) · [连续迷雾](ui/terrace-4k/overview.jpg) · [全开雾检查](../../output/designs/ui/terrace-4k/revealed.jpg) · [模拟手机横屏](../../output/designs/ui/terrace-4k/phone.jpg)

**观察。** 在种子 17、1440 × 900、180% 的相同镜头下，比较已启用原放大优化的 1344 × 756 版本与新图。左侧林缘、营火旁岩脊和草坡的细节可辨，路线与节点未移位。全揭示为隔离状态，首领在中央台地，两处湖面没有被路线穿过。高价值区保留淡红雾。

**技术检查。** Web Desktop 构建、类型与资源检查及 15 项地图测试通过。导出包 JPG 与运行资源逐字节一致，Chrome 读到 3840 × 2160 的 GPU 纹理与 12 级 mipmap。核对营地出发、缩放、拖动、开门、地图点选和 844 × 390 模拟触控。模拟纹理上限 2048 时地图仅请求原图并载入 1344 × 756。相同模拟下既有技能树全景图宽 2172，触发独立的尺寸超限报错。未做手机真机或全流程回归。

## 28. 手牌斜放文字采样 · 2026-12-23

**The end · 已接入，视觉待用户验收。** 在 1440 × 900 的固定战斗中确认 4 倍 MSAA 已启用，卡面装饰图集已有线性 Mipmap，独立文字纹理原先只有一级且在常态缩小到约 45% 时产生笔画毛刺。[CardFaceAssets](../../assets/game/presentation/cards/CardFaceAssets.ts) 与 [CardPresentation](../../assets/game/presentation/cards/CardPresentation.ts) 为活动卡面文字配置线性 Mipmap，并对类型和正文增加 0.25 设计像素的同色笔画补偿。实际标题纹理从一级变为九级，字号、卡牌角度、布局、玩法数值不变。

[修改前](../../output/playwright/hand-aa/before-hand.png) · [修改后](../../output/playwright/hand-aa/after-hand.png) · [十张手牌](../../output/playwright/hand-aa/ten-hand.png) · [模拟横屏](../../output/playwright/hand-aa/phone.png)。Web Desktop 构建与类型、资源检查通过。固定对局核对六张常态和十张混排文字纹理，隔离展示未改变对局状态。844 × 390、DPR 2 的模拟横屏渲染正常，禁用 WebGL 2 时保留单级线性采样。未执行整局回归与手机真机测试。局部补偿使正文略厚，视觉效果由用户确认。

## 29. 桌面 1920 档超采样 · 2026-12-23

**The end · 用户确认画质优先，已接入。** 同一 1920 × 1080 窗口、同一六张手牌、相同缩放与角度下比较原生 1920、1.5 倍及 2 倍内部渲染。字号和手牌区域不变。2 倍版本的细金线、画面边缘和文字笔画更清晰，用户确认桌面 1920 档默认采用两倍宽高内部渲染。实现见 [DisplayResolution](../../assets/game/presentation/platform/DisplayResolution.ts) 与 [WebViewport](../../assets/game/presentation/platform/WebViewport.ts)。

[原 1920 实机](../../output/playwright/hand-sharpness/1920x1080-hand.png) · [1.5 倍试配](../../output/playwright/hand-sharpness/2880x1620-hand.png) · [新版 1920 实机](../../output/playwright/hand-sharpness/final-1920x1080-hand.png) · [1920 × 1200 实机](../../output/playwright/hand-sharpness/final-1920x1200-hand.png) · [设置页](../../output/playwright/hand-sharpness/settings-1920.png)。

**技术验证。** Web Desktop 构建、类型和资源检查、三项分辨率逻辑测试通过。浏览器确认 1920 × 1080 显示对应实际 GPU 帧缓冲 3840 × 2160，1920 × 1200 对应 3840 × 2400。核对 1440 档切换回来和 1280 档保持原尺寸，手牌悬停命中目标、设置切换和返回战斗均正常，对局状态一致。两倍宽高意味着四倍渲染像素，用户选择优先画质。手机默认渲染策略保留；未做长期性能基准、整局或手机真机回归。

## 30. 统一桌面超采样 · 2026-12-23

**The end · 用户确认，已接入。** 将上述 1920 特例收口到全部桌面显示选项，统一尽量采用两倍宽高超采样，并按显示比例限制内部渲染尺寸为不超过 3840 × 2400。自动模式同样适用，移动端维持原策略。实现与上限集中在 [DisplayResolution](../../assets/game/presentation/platform/DisplayResolution.ts)。

**技术验证。** 在 1440 × 900 浏览器窗口的隔离战斗中依次真实点选十个分辨率档位与自动模式，以实际 GPU 绘图缓冲、原生渲染窗口、Canvas 和设置页渲染尺寸交叉核对，全部通过。设置切换和返回战斗均正常，对局状态一致，未记录页面异常。[档位核对结果](../../output/playwright/desktop-render-quality/result.json) · [1280 档](../../output/playwright/desktop-render-quality/settings-1280x720.png) · [1440 档](../../output/playwright/desktop-render-quality/settings-1440x900.png)。Web Desktop 构建、类型、资源检查及三项分辨率逻辑测试通过；未做整局测试及长期性能基准。

## 31. 星辉高台 · 湖岸与岩阶战场取景 · 2026-12-23

**The end · 取景候选，已独立试配，待选。** [同帧对照页](ui/terrace-battleground/index.html)可切换[双怪](../../output/designs/ui/terrace-battleground/lineup-duo.jpg)、[首领](../../output/designs/ui/terrace-battleground/lineup-boss.jpg)、[模拟手机横屏](../../output/designs/ui/terrace-battleground/lineup-phone.jpg)和[纯背景](../../output/designs/ui/terrace-battleground/lineup-art.jpg)。从 [M3 地图](ui/map-redesign/fine-v1/m3-clean.jpg) 与 M3D 高台远眺出发，比较 A 岩阶下、B 隔湖望台、B+ 湾口草甸和 C 云海上沿。D 为取景旧稿，E 为游戏当前的 EF3。四幅候选原画各 1672 × 941。已发布场景与奖励页仍使用原资源，主角和怪物均沿用现有白模。

**观察。** B 的水平湖岸穿过薄壳螺的头部。B+ 将水面收到左侧，右侧林线和草坡承担白模的背景，持牌手也落在较暗的草地上。C 的景深更大，雾带与触角靠得较近。沿用第 3 节白模局部明度抽查，在 1440 × 900 双怪图上测得 B 与 B+ 的薄壳螺轮廓明度差中位数分别为 16.0、24.0，探路犬分别为 26.8、34.8。白模数据只用于本次取景，正式上色另验。

**复核。** [本地试玩入口脚本](ui/terrace-battleground/preview.cjs)加载现有 Pink Web Desktop 导出，使用种子 17 与关闭存档的战斗预览。运行 `node docs/designs/ui/terrace-battleground/preview.cjs` 后打开 `http://127.0.0.1:7462/play.html`，按 H 收放对照栏。运行同一命令附加 `--capture` 可重新出图。试配只替换战斗底图，关闭自然场景上的外墙浮雕与火盆材质。共核对 18 个画面，固定同组角色、意图、血条、点击区和手牌位置，切图前后对局状态一致。B+ 下用鼠标[拖牌瞄准](../../output/designs/ui/terrace-battleground/aim.png)、打出「打击」、结束回合和切换首领通过。手机使用 844 × 390 模拟横屏，未做手机真机和整局回归。

评审原画位于 `output/designs/ui/terrace-battleground/`，文件名依次为 `ledge.png`、`lakeshore.png`、`cove.png`、`highpass.png` 和 `overlook.png`。需要恢复媒体时，从 `viking://~/resources/projects/the-end/designs/ui/terrace-battleground/` 取回同名文件。

## 32. 星辉高台 · 从林间到崖岸 · 2026-12-23

**The end · 取景和画法试稿，尚待选定。** [交互对照页](ui/terrace-close/index.html)将上一轮的 B+ 湾口草甸作为基线。第一组从地图的林地、断崖、湖岸各取一处，分别检查[双怪](../../output/designs/ui/terrace-close/view-duo.jpg)、[首领](../../output/designs/ui/terrace-close/view-boss.jpg)与[手机横屏](../../output/designs/ui/terrace-close/view-phone.jpg)。第二组在林地构图下比较[手绘、着色线、重墨和月隙修订](../../output/designs/ui/terrace-close/style-duo.jpg)。六张新背景原图均为 1672 × 941。保留现有角色、战斗界面与正式场景配置。

**选稿建议。** 林间松枝从上方围住战场，纵深来自树干和岩坡之间的蓝雾。A01 的草纹清楚，A02 的大色面比较安静，A03 的重墨和亮草在缩小后容易吸引目光。A+ 月隙保留近景着色线，恢复部分草纹，把月光收向左边，为敌人脚下与血条留出暗部。其双怪同帧的薄壳螺与探路犬轮廓明度差中位数为 25.9、37.5，上轮 B+ 为 24.0、34.8，方法沿用第 3 节。A+ 上方树枝靠近悬盘圣像的意图数字，B 断崖草甸的天空在首领战中更适合承托冠轮、天平和意图图标。C 星辉湖岸从林下看向远处的环台，横屏实机上部分湖光会被主角挡住。以上只作为白模构图观察。

**实机检查。** [试玩入口](ui/terrace-battleground/preview.cjs)增加 `--close` 参数。运行 `node docs/designs/ui/terrace-battleground/preview.cjs --close`，访问 `http://127.0.0.1:7463/play.html`。附加 `--capture` 可重拍。沿用项目当前 Web Desktop 导出和种子 17，关闭存档。三组共 21 帧，桌面双怪和首领分别使用 1440 × 900，手机横屏用 844 × 390 模拟。切换背景后对局、角色、意图、血条、点击区及手牌位置一致。实际在 A+ [拖牌瞄准](../../output/designs/ui/terrace-close/aim.png)并出牌，结束回合后切换 B 首领战通过。未验证手机真机与完整游戏流程。

试稿随 `output/designs/ui/terrace-close/` 保存，归档在 `viking://~/resources/projects/the-end/designs/ui/terrace-close/`。原稿沿用上一轮 `terrace-battleground/cove.png`。场景清单见 [shots.json](ui/terrace-close/shots.json)。

<a id="pine-hollow"></a>
## 33. A01 林间空地 · 2026-12-23

**The end · 用户已选原画，地表已接入。** [地表资源](../../assets/resources/art/shoulder/surface.png)与 A01 原图、Web Desktop 包内 PNG 逐字节一致。沿用原有导入尺寸和 UUID。[ShoulderBattle](../../assets/game/presentation/actors/ShoulderBattle.ts) 保留 03B 构图、白模受光和投影，底图使用原画月光。地表普通战、精英、首领及奖励页共用同一资源。地下石廊在隔离的层级切换检查中单独核对。

[双怪](../../output/playwright/pine-hollow/duo.png) · [精英](../../output/playwright/pine-hollow/elite.png) · [首领](../../output/playwright/pine-hollow/boss.png) · [模拟手机横屏](../../output/playwright/pine-hollow/phone.png) · [瞄准](../../output/playwright/pine-hollow/aim.png) · [战后奖励](../../output/playwright/pine-hollow/victory.png)

**核对结果。** 从普通 Web Desktop 入口以种子 17 启动无存档战斗。与选稿同帧对比，首领截图逐像素相同。双怪和 844 × 390 模拟横屏分别有 172、239 个像素不同，RGB 单通道最大差值均为 1。已验证拖牌、换回合、单怪胜利及奖励页。构建、资源与类型检查和 15 项布局测试通过。尚未验证手机真机或整局流程。

<a id="terrace-terrain"></a>
## 34. 星辉高台按地形选景 · 2026-12-24

**The end · 分配规则已确认，三张原画已接入。** 断崖和岩坡用 [B 断崖草甸](../../assets/resources/art/shoulder/slate-shelf.png)，西北湖与东南湖附近用 [C 星辉湖岸](../../assets/resources/art/shoulder/reed-bank.png)，其余地表节点（含中央首领）用 A01。战斗与奖励页共用当前节点的取景。 [取景分布图](../../output/playwright/terrace-terrain/locations.jpg)为种子 2 的验收标记，游戏地图沿用原节点图标。数据来源为 [terrace.json](../../assets/config/presentation/terrace.json) 与 [IllustrationCatalog](../../assets/game/presentation/IllustrationCatalog.ts)。

**核对结果。** 在隔离存档里从相邻节点进入战斗。种子 17 的 [b2-n12 断崖](../../output/playwright/terrace-terrain/cliff-battle.png) 与 [b3-n9 西北湖岸](../../output/playwright/terrace-terrain/north-lake-battle.png) 均在战斗中重新载入并打到奖励，再次载入仍用同一张图。[b0-n6 林间](../../output/playwright/terrace-terrain/forest-battle.png) 和种子 2 的 [b1-n11 东南湖岸](../../output/playwright/terrace-terrain/south-lake-battle.png) 分别检查了进场及加载对应奖励存档，后者用 844 × 390 模拟横屏触控。Web Desktop 构建、原生资源与类型检查、24 项专项测试通过。另跑架构检查，当前分支与 HEAD 均报告 EntrySelection 和 DepartureFolio 的既有源文件循环依赖。未做手机真机与整局回归。

<a id="battle-actions"></a>
## 35. 战斗操作区手绘试配 · 2026-12-24

**The end · 候选，未接入正式包。** [评审说明](ui/battle-actions/README.md) · [带手牌对照](../../output/designs/ui/battle-actions/with-hand.png) · [控件放大](../../output/designs/ui/battle-actions/comparison.png) · [B 用尽体力](../../output/designs/ui/battle-actions/threshold-empty.png) · [模拟横屏](../../output/designs/ui/battle-actions/threshold-phone.png)。

[隔离预览](ui/battle-actions/preview.cjs)在现有 Web Desktop 战斗里给 BattleControls 和 DeckStackGraphic 挂载候选图，数字、文字、牌堆动效和输入沿用游戏组件。以同一局比较现行版、石阶、林门、湖月。三组共用位置、尺寸和字级，空堆保留较暗的牌背，体力用完时火焰褪成灰色。

**专项核对。** 1440 × 900 桌面下依次检查开局、出一张牌、用完三点体力和换回合，另查 844 × 390 模拟横屏开局。[20 组记录](../../output/designs/ui/battle-actions/checks.json)核对图集、读数、牌叠层数、点击范围和切换前后的游戏状态。B 另查两堆开关、按住移出取消、换回合与模拟横屏触控。未在真机上验证，未做整局回归。

<a id="pine-wind"></a>
## 36. A01 林间空地动态评审 · 2026-12-24

**The end · 独立图层三档候选，隔离 Pink/Cocos 包，尚未定稿。** [制作与复现](ui/pine-wind/README.md) · [同时间点对照](ui/pine-wind/index.html) · [原图](../../output/designs/ui/pine-wind/still.png) · [分层静帧](../../output/designs/ui/pine-layers/林间空地.png) · [24 秒实机](../../output/designs/ui/pine-wind/breeze.mp4) · [核对记录](../../output/designs/ui/pine-wind/review.json)

**独立绘制。** 先前的区域偏移会扭曲树隙天空，按原图颜色提取枝叶也受遮挡限制。当前候选重绘五个环境平面与六种松枝，十六簇松枝单独挂接。桌面 PSD 回读得到 1672 × 941、21 个图层。冻结光影和粒子，在初始角度两侧分别偏转 3.1°，三个取样区（天空、远树、主干）RGB 变化像素为零，两侧松枝都有变化。[枝梢特写](../../output/designs/ui/pine-wind/tips.mp4) · [前后对照](ui/pine-wind/tips.html)。

**连续性。** 旧对照页会自动重播十秒录像，合辑每十秒切换版本。已关闭对照页自动回跳。B 档以种子 17 录制 720 帧，实机跨过第 10 秒与第 20 秒时环境时间连续，场景未切换。逐帧核对 24 秒视频未见切镜。A 与 C 各 300 帧，全部为 1440 × 900、30 帧每秒的无声画布录制。C 段用打击触发一次受击，体力从 3 变为 2。系统减少动态时还原 A01 原图。[844 × 390 模拟横屏](../../output/designs/ui/pine-wind/landscape.png)已检查触控切换和收起。未做手机真机性能验收或整局回归。

<a id="terrace-breeze"></a>
## 37. 断崖草甸与星辉湖岸 · 2026-12-24

**The end · 微风强度已选，两张新动效在独立评审包内待审。** [制作说明](ui/terrace-breeze/README.md) · [对照页](ui/terrace-breeze/index.html) · [断崖草甸](../../output/designs/ui/terrace-breeze/cliff.mp4) · [星辉湖岸](../../output/designs/ui/terrace-breeze/lake.mp4) · [检查记录](../../output/designs/ui/terrace-breeze/checks.json)。

两张各录 24 秒战斗和 12 秒空场，均为 1440 × 900、30 帧每秒。实机跨过第 10、20 秒时无计时回退或场景重建，对照页播完停住。冻结光影后分别检查岩壁、山脊、天空，以及湖岸、松果、天空，三处固定区域各为零变化像素。动叶区域有变化。另在同一场战斗切换两地并各出一张打击，体力依次为 3、2、1。系统减少动态时回退原画。已测 844 × 390 模拟横屏切换，未做真机性能测试与整局回归。

断崖和湖岸的 PSD 分别回读到 24、19 个图层，包含固定底图和可独立移动的植物。湖面、雾、风与草叶明暗由游戏运行时渲染。

<a id="camp-breeze"></a>
## 38. 门外营地主界面微风 · 2026-12-24

**The end · 已接入横屏主界面，视觉待审。** [实现与复现](ui/camp-breeze/README.md) · [昼夜对照](ui/camp-breeze/index.html) · [白天](../../output/designs/ui/camp-breeze/day.mp4) · [夜晚](../../output/designs/ui/camp-breeze/night.mp4) · [检查数据](../../output/designs/ui/camp-breeze/checks.json)。

保留现行昼夜原图、标签和点击范围。白天加入云影与远鸟，夜晚保留星空。两版都有风动草叶、谷雾、湖面反光、方尖碑刻纹和门内雾气。工程构建、类型、数据和原生资源检查通过。1440 × 900 两段实机各 720 帧，经过第 10、20 秒，无环境时间回退或底图重载。对照页播完停住。

两种光照均逐个悬停五个入口。桌面和 [844 × 390 模拟横屏](../../output/designs/ui/camp-breeze/landscape.png)分别打开并退出技能树、日志、遗物商店、仓库、选人界面与设置。验证系统减少动态效果、入口范围和进度一致性。未做手机真机性能测试或整局回归。

<a id="style-review"></a>
## 39. 横屏实机审美一致性评审 · 2026-12-24

**The end · 观察与建议，未定稿。** [主流程对照](../../output/designs/ui/style-review/overview.jpg) · [三处断点](../../output/designs/ui/style-review/issues.jpg) · [24 张实机截图](../../output/designs/ui/style-review/index.html)。当前 Web Desktop 构建，1440 × 900。营地、选人、地图和地表取自隔离浏览器，种子 17。第二层取自种子 1 的首领出口测试存档。对照页包括预览遭遇和常规节点。未将独立动效试配当成主游戏实装，也未评定白模的最终上色。

地表地图、林间战斗和奖励页的地形、光色与卡牌模板衔接良好。白天营地和月夜高台的明暗变化能区分整备与探索。选人、出发准备两页构图一致，职业剪影、灰色临时背景与环境绘制完成度不同，见 `assets/config/presentation/camp-presentation.json`。战斗白模同属临时资产。

- 营地称「遗物商店」，店内为「守门人商店」。白天圆拱门与商店背后的星夜平顶门冲突，日志素描另有尖拱和城垛。建议先统一入口名称、建筑轮廓和窗外时段，保留店内绒布、灯光与日志纸面。参见 `tools/author-gate-camp.cjs`。
- 第二层地图继续使用星辉高台草甸，进入房间后切到石廊。建议在第二层俯视图中引入石廊地标，保留节点与连线规则。参见 `assets/game/presentation/map/ExtractionMapViewModel.ts` 和 `assets/game/presentation/IllustrationCatalog.ts`。
- 抽牌堆与休息点撤离共用向光阶梯图。建议保留现有卡背，给撤离独立轮廓。参见 `tools/battle-hud-art.cjs` 和 `tools/author-rest-site.cjs`。地图与战斗的牌组、背包图标也应共用同一轮廓。
- 现行美术规范第 1 节认可日间湖景、林线和草坡，第 5 节仍有旧的星空、禁树描述。复核采用最新营地主画面，建议单独清理旧条款。

<a id="battle-breeze"></a>
## 40. 主游戏地表战斗微风 · 2026-12-25

**The end · 三处地表已接入，替代第 36、37 节仅供独立评审的状态。** [林间空地](../../output/playwright/battle-breeze/forest.mp4) · [断崖草甸](../../output/playwright/battle-breeze/cliff.mp4) · [星辉湖岸](../../output/playwright/battle-breeze/lake.mp4) · [手机横屏模拟](../../output/playwright/battle-breeze/south-lake-phone.png)。

使用普通 Web Desktop 入口。新局从营地出发，经过发现和林间战斗。另用隔离的相邻节点测试存档，实际点击地图节点进入战斗。种子 17 的 b0-n6、b2-n12、b3-n9 分别加载 16、23、18 簇植物。三段主游戏录屏均为 1440 × 900、30 帧每秒、24 秒无声画面，包含实际出牌、换回合和战斗奖励。动效时间经过第 10、20 秒未回退，战斗与奖励页沿用同一组图层，领奖后回地图释放。林间与湖岸检查战斗读档，湖岸另查奖励读档和减少动态效果。

种子 2 的 b1-n11 检查东南湖岸，844 × 390 模拟横屏触控打开抽牌堆、关闭、换回合，调整窗口后动效层继续对齐原画。第二层石廊确认沿用静态图。构建、类型、原生资源检查与 16 项动效、地图、布局测试通过。未做手机真机性能测试或全游戏回归。

<a id="breeze-lifecycle"></a>
## 41. 地表战斗动效的交接与回退 · 2026-12-25

**The end · 主游戏专项修订。** [战斗至领奖实机](../../output/playwright/breeze-lifecycle/battle-to-reward.mp4) · [交接测量](../../output/playwright/breeze-lifecycle/transition.json) · [读档与释放](../../output/playwright/breeze-lifecycle/roundtrip.json) · [缺图回退](../../output/playwright/breeze-lifecycle/failure-fallback.png) · [缺图检查记录](../../output/playwright/breeze-lifecycle/failure.json)。

修正前，1440 × 900 窗口下林地战斗背景为 1620.47 × 912，奖励页为 1599.15 × 900。修正后两页都是 1620.47 × 912，中心相同。实机从相邻地图节点进入 b0-n6，出牌、换回合并进入奖励页，24 秒内同一个动效实例未重建、计时未回退。另在隔离页面模拟松枝图集缺失，保留静态底图并正常换回合，未逐帧重试。

断崖 b2-n12、西北湖岸 b3-n9、东南湖岸 b1-n11 分别用 1440 × 900、1920 × 1080 和 844 × 390 的浏览器窗口检查。战斗与奖励旧存档均按当前节点恢复取景。系统减少动态效果开启后为原画，关闭后同场计时延续。领奖回地图后，各例跟踪的材质资源、底图图层和植被图集均归还引用。静态后备图仍按原方案预载。

主游戏 Web Desktop 构建、类型、内容与资源检查通过。动效、布局、地形共 20 项专项测试通过。延迟回调和构建图层、挂载、绘制失败由自动化测试注入。未做全游戏回归或手机真机测试。

<a id="camp-meridian"></a>
## 42. 门外营地 B 月轮 · 2026-12-25

**The end · 用户最终选定 B，已接入主游戏横屏。** [日景实机](../../output/designs/ui/camp-meridian/day.mp4) · [夜景实机](../../output/designs/ui/camp-meridian/night.mp4) · [横屏模拟](../../output/designs/ui/camp-meridian/landscape.png) · [检查记录](../../output/designs/ui/camp-meridian/checks.json) · [选稿对照](ui/camp-renewal/index.html)。

正式 Web Desktop 构建从普通游戏入口录制。昼夜各 24 秒，1440 × 900、每秒 30 帧，画面未循环。逐项验证五个入口的悬停、打开、返回，确认天平、笔、锁芯和天体转轴响应，减少动态效果时物件保持静止。另以 844 × 390 模拟横屏触控。桌面标准出发与触控低投入出发均检查选人、返回、进入地图及读档。未做移动真机性能验收或整局回归。

<a id="wave3b-review"></a>
## 43. 第三批 B 组试绘起步（20-A 隔离试配，余 11 稿待额度） · 2026-12-25

**The end · 待选稿，仅隔离试配，未改正式资源。** [交互评审页](ui/card-wave3b/index.html) · [20-A 整卡对比](../../output/designs/ui/card-wave3b/view/A-first.png) · [防御家族对照](../../output/designs/ui/card-wave3b/view/A-defense.jpg) · [九张混排](../../output/designs/ui/card-wave3b/view/A-nine.jpg) · [十张满手](../../output/designs/ui/card-wave3b/view/A-full.jpg) · [守本四连](../../output/designs/ui/card-wave3b/view/A-repeat.jpg) · [横屏满手](../../output/designs/ui/card-wave3b/landscape/A-full.jpg) · [横屏抬牌](../../output/designs/ui/card-wave3b/landscape/A-keep.jpg) · [构思表](card-illustration-plan.md#wave3b-review)

**状态与阻断。** 本批计划六张共 12 稿（`20 / 21 / 37 / 38 / 40 / 41` 各 A/B 两版）。已完成 `20-A`（`1024 × 1024` 无损 PNG，`output/designs/ui/card-wave3b/art/20-A.png`）并接入完整评审脚本 `docs/designs/ui/card-wave3b/`；绘制 `20-B` 时内置绘图能力触发 `HTTP 429 ResourceExhausted`（配额预计约 41.5 小时后重置），未用几何或矢量图替代，其余 11 稿待额度恢复或补齐 PNG 后即刻一键重跑渲染。本轮未修改 `approved.json`、`art-source/` 或运行时图集。

**20-A 实机观察（真实 Pink/Cocos 模板）。**
- **画风与安全区**：`20-A` 的干净赛璐璐切面、暗靛底色与金边哑光筹码已与已定稿的 `19 稳守`、`59 下注` 高度统一，明显脱离旧版 `00` 写实斑驳画风；左上无帘布遮挡，底缘筹码未与无花色问号骰冲突。
- **发现的两处风险**：（1）在[防御对照](../../output/designs/ui/card-wave3b/view/A-defense.jpg)中，`B2 防御`、`19 稳守` 与 `20-A 守本` 连续出现三面蓝系实体盾，且 `20-A` 与 `19` 均为右上方向来箭/来矛撞击，轮廓与动作略有撞车；（2）在[十张满手](../../output/designs/ui/card-wave3b/view/A-full.jpg)与[横屏满手](../../output/designs/ui/card-wave3b/landscape/A-full.jpg)的静息叠牌状态下，右侧邻牌（`定盘盾`）会压盖 `20-A` 最右侧约 25% 画面，使跌落筹码仅剩 2～3 道金边外露，抬牌后（[横屏抬牌](../../output/designs/ui/card-wave3b/landscape/A-keep.jpg)）才完整可读。
- **对后续 11 稿的直接修正**：`20-B`（幔卷接锋，弃盾用深蓝绒幔卸锋落筹）与 `21-B`（染纸化盾）将主动打破三盾连排，且后续全部 11 稿把核心叙事物件收敛至 `x = 32%–78%`（同时避开左侧帘布与右侧叠牌压盖）。

**复核方法。** 在已有 Web Desktop 构建上运行 `node docs/designs/ui/card-wave3b/capture.cjs 00 A`，通过 `tools/stage-art-review.cjs` 自动同步至 `output/designs/ui/card-wave3b/` 运行，复用 `card-pilot/capture.cjs` 与线性 Mipmap 采样渲染 `1440 × 900` 桌面 12 场景与 `844 × 390` 横屏模拟 2 场景。同场景牌名、类型、效果与条件状态一致，对局导出状态未变，0 控制台报错。未做实体手机、正式图集烘焙或整局回归。

<a id="terrace-atlas"></a>
## 44. 星辉高台六组地图与战场 · 2026-12-26

**The end · 候选，未接入正式游戏，待用户选稿。** [六组对照](../../output/designs/ui/terrace-atlas/overview.jpg) · [点选地图与战场](../../output/designs/ui/terrace-atlas/index.html) · [设计与复现](ui/terrace-atlas/README.md)。保留 M3 和现有三张战场，新增花坡、隘口、西北雾湖、东南石滩、环台脚和台顶的俯视原画及地面取景。

**观察。** [台顶初稿](../../output/designs/ui/terrace-atlas/first-phone.jpg)的后排脚下露出远山，[修订稿](../../output/designs/ui/terrace-atlas/summit-phone.jpg)抬高草地后缘，探路犬的脚和投影落回草地。孤松月湾以水中斜松和青石滩呼应[战场](../../output/designs/ui/terrace-atlas/preview.jpg)。台顶投影更紧，评审可放大查看，正式触控间距待核。

**技术核对。** [路线记录](../../output/designs/ui/terrace-atlas/checks.json)按种子 1 至 80 逐图检查 60 节点和 59 条边。两处新湖岸以手工界线检查，台顶按草冠多边形采样检查，未发现落水或出界。其余山岩分区仅作取景参考。[截图记录](../../output/designs/ui/terrace-atlas/shots.json)覆盖九张战场的 1440 × 900 双怪及首领、844 × 390 模拟横屏双怪。通过现有 Web Desktop 引擎临时换景，对局状态、手牌与角色锚点一致。[评审页检查](../../output/designs/ui/terrace-atlas/review.json)覆盖桌面与模拟触控、种子 2、17、42。未做新图运行时接入、真机或整局回归。

<a id="steady-guard"></a>
## 45. 《稳守》与《防御》的手牌辨识 · 2026-12-26

**后续接入。** 2026-12-26 用户选择 C「三折纸壁」。已将选稿原文件写入 [稳守.png](../../art-source/ashen-labyrinth/suit-paintings/稳守.png)，更新同目录 `approved.json`，仅重烘焙 `bastion`。改动像素严格位于 19 的 682 × 682 格内，含四边各 5 像素的延展区，另八格与原生元数据一致。制作表检查、Web Desktop 构建与类型检查通过。新构建以正式图集和隔离手牌验证[整卡](../../output/designs/ui/steady-guard/release/view/live-trio.png)、[横屏满手](../../output/designs/ui/steady-guard/release/landscape/live-full.jpg)、[抬牌](../../output/designs/ui/steady-guard/release/landscape/live-focus.jpg)及[交替排牌](../../output/designs/ui/steady-guard/release/landscape/live-repeat.jpg)。选稿确认及技术接入完成，实体手机未验收。下文为选稿前的比较记录。

**The end · 返修试配，待选稿。** 用户指出两张牌的卡面太像。保留《防御》与当前《稳守》作为对照。两张原画都有正面钴蓝盾、银边和四角盾心，缩成手牌时不容易凭轮廓分辨。只试换《稳守》插画。《守本》固定展示 20-A 试稿，便于检查相邻盾牌。现行图集、模板与玩法未改。

[选稿页](../../output/designs/ui/steady-guard/index.html) · [满手对照](../../output/designs/ui/steady-guard/compare.png) · [灰度](../../output/designs/ui/steady-guard/gray.png) · [钢壁](../../output/designs/ui/steady-guard/steel.png) · [生成记录](../../output/designs/ui/steady-guard/prompts.md)

**视觉观察。** 本页 00 为当前已接入的弧盾断矛。A 侧撑铁盾的背撑像支架。B 单折纸牌轮廓简洁，容易看成桌牌。C 三折纸壁与 D 三折钢壁保留相近的三峰外形与矛尖落点。C 在十张满手中仍能看到暖纸亮面和折痕，D 的脊线与矛尖接触明确，部分暗面和背景接近。编号仅用于本轮，未认定新稿。

**技术检查。** 使用已有 Pink/Cocos Web Desktop 构建，执行 `node docs/designs/ui/steady-guard/capture.cjs`。经 `tools/stage-art-review.cjs` 在输出目录运行，需备齐 `steady-guard/art/19-{A,B,C,D}.png` 和 `card-wave3b/art/20-A.png`。种子 17，五个版本各检查桌面 1440 × 900 的三张整卡、十张满手、六张交替和抬牌，横屏 844 × 390 模拟后三种。35 张截图中同场景牌名、费用位置、效果和条件表现一致，手牌渲染未改变导出状态。评审页检查 60 种切换组合及灰度显示。未做实体手机测试或正式图集替换。

## 46. 魔术师选人立绘 · 2026-12-26

**The end · 历史试稿，已撤下。** 2026-12-26 按用户要求清理本轮生成的立绘及其评审副本。旧版执灯人源文件保留。

**本轮要求与观察。** 以旧版[执灯人站姿原稿](../../art-source/ashen-labyrinth/lantern-keeper/standing-reference.png)为底，按用户要求保留整体配色与颊灯面具，重画动作和身材比例。01 交步弹牌让双手之间的牌列穿过胸前，02 展扇藏牌用前手引导视线、另一手藏牌，03 踏步飞牌强调出手方向。面具采用原有窄眼缝、琥珀颊灯和金线，重绘后眼缝角度、灯纹和明暗有细微差别。横屏下 02 的暗手较小，03 前靴下方仅余约 2 像素透明边。三稿均未定稿。

**隔离检查。** 使用现有 Pink/Cocos Web Desktop 构建，按 `assets/config/presentation/camp-presentation.json` 的临时剪影资源在独立浏览器中替换贴图。沿用 `CampClassSelection.ts` 的头像裁切和 `DepartureFolio.ts` 的出发页布局。01 与 02 收窄披风，03 改用朝前迈步，修正早期试配的表格边缘重叠和脚下悬空。原稿与三张 1024 × 1536 透明 PNG（R、L1B、L2B、L3B）在 1440 × 900 桌面和 844 × 390 触控模拟中各检查选人、出发、取消与返回，导出状态一致，未见控制台报错。未做手机真机测试，未替换游戏资源、战斗白模或动作。

## 47. 魔术师全身立绘重设计 · 2026-12-26

**The end · 历史试稿，已撤下。** 本节只记录当时的比较。人物方向以[现行美术规范](art-bible.md#magician)为准。

**本轮评审范围。** 用户后续明确只保留旧稿的整体配色，面具也要重新设计。立绘避免诙谐感，不需要表现戏法。第 46 节只作历史对照。提线和纸鸽两张试画已撤出候选。四稿独立起稿，保留灰蓝、烟紫、棕褐和少量旧铜，用人物自身的体态、面具与服装区分，不沿用颊灯纹和旧立绘轮廓。适用范围为选人与出发准备页，职业设定及玩法没有变动。

**观察。** A 瓷面斜缝、束发和长褶，姿态收敛。B 深兜帽下用三道竖槽，双手收入宽袖，轮廓最厚。C 侧轴叠片、短装和回身，手机头像里暗部层次较弱。D 深色面具一侧露出弧形铜边，抬手扣领、迎风迈步，侧辫和衣摆呼应。铜边与 A 的斜缝在缩小后都容易辨认。以上为观察，未确定正式造型。

**隔离试配。** 通过 `assets/config/presentation/camp-presentation.json` 中的临时剪影资源，按 `CampClassSelection.ts` 和 `DepartureFolio.ts` 现有布局在 Pink/Cocos Web Desktop 构建中隔离替换。四张透明 PNG 均为 1024 × 1536。1440 × 900 桌面与 844 × 390 模拟触控各检查四版的选人、头像、出发准备与取消返回。16 张界面截图中立绘均未盖住两边的文字，返回后游戏导出状态一致，未见控制台报错。未在实体手机验证，未替换运行时资源、旧立绘、白模或战斗动画。

<a id="highland-battles"></a>
## 48. 星辉高台同层六处战场 · 2026-12-26

**The end · 主游戏已接入，最终观感待验收。** [动效与截图](../../output/designs/ui/highland-battles/index.html) · [36 秒实机合辑](../../output/playwright/highland/星辉高台-六处战场.mp4) · [桌面](../../output/playwright/highland/overview-combat.jpg) · [横屏触控](../../output/playwright/highland/overview-phone.jpg) · [战后奖励](../../output/playwright/highland/overview-rewards.jpg)。第 44 节中的俯视候选留档。地表仍用 M3，战场从三处扩至九处，第二层仍用石廊。

| 种子 2 的第一层节点 | 战场实机 | 看点 |
| --- | --- | --- |
| b0-n5 | [风过花坡](../../output/playwright/highland/field.mp4) | 白花随草浪起伏，远处的平顶保持稳定 |
| b2-n1 | [夹岩隘口](../../output/playwright/highland/pass.mp4) | 谷口雾气从两壁间穿过，岩石边缘固定 |
| b3-n9 | [雾松北湖](../../output/playwright/highland/north.mp4) | 对岸雾带低而慢，松林倒影间有细波 |
| b1-n11 | [月白石滩](../../output/playwright/highland/beach.mp4) | 碎光落在水中，角色脚下保留干燥石滩 |
| b0-n0 | [环台石阶](../../output/playwright/highland/steps.mp4) | 垂蕨从岩檐生出，次级花枝收暗 |
| core-boss | [星辉台顶](../../output/playwright/highland/summit.mp4) | 草冠和远湖分开受风，星光避开意图读数 |

**核对。** [实机记录](../../output/playwright/highland/verification.json)在隔离存档中预先揭示区域并站到各目标相邻节点，实际点击进场。首领在到达台顶后主动挑战。桌面逐场出牌、换回合，检查战斗及领奖读档、减少动态与恢复、同一动效实例跨页、地点名和回图释放。844 × 390 模拟触控逐场进战斗。每段录像为原生画布固定步进 360 帧，1440 × 900、30 帧每秒，无声。合辑按上表顺序每处截取前六秒。录制步进不代表实机帧率。

**兼容性。** [12 份既有测试存档](../../output/playwright/highland/legacy.json)均能读回、再存和再次读回。原节点坐标决定当前战场。林间、断崖、草岸保留，西北湖和东南石岸改用对应取景。第一层种子 2 可命中全部九景，另核对 1 至 200 的战斗分布。Web Desktop 构建、类型、资源与项目自动化测试通过。未测实体手机、整趟通关或设备性能。

**复核命令。** 在当前 Web Desktop 构建下运行 `node tools/qa/highland-battles.cjs --resume --win field pass north beach steps summit`，改用 `--phone` 检查横屏，`--record` 录制单段，FFmpeg 位置可通过 `FFMPEG_PATH` 指定。合辑和核对记录放入 `output/playwright/highland/` 后运行 `node docs/designs/ui/highland-battles/review.cjs`。

<a id="terrace-landmarks"></a>
## 49. 星辉高台 · 虚线和节点试配 · 2026-12-26

**The end · 短划虚线已接入，图标候选待选。** [切换方案与镜头](../../output/designs/ui/terrace-landmarks/index.html) · [开局对比](../../output/designs/ui/terrace-landmarks/near-grid.png) · [首领对比](../../output/designs/ui/terrace-landmarks/summit-grid.png) · [全图示例](../../output/designs/ui/terrace-landmarks/landmarks-clear.png) · [检查记录](../../output/designs/ui/terrace-landmarks/checks.json)

[TerraceBoard](../../assets/game/presentation/map/TerraceBoard.ts) 读取 [terrace.json](../../assets/config/presentation/terrace.json) 的 routes 配置，按可走、已知、走过和雾中区分色调、线宽和节距。锁门两侧分段，末段与同一路上的其他线段等长。[视图模型](../../assets/game/presentation/map/ExtractionMapViewModel.ts) 为公开地标留出端点空间，未揭示的普通节点统一留隙。

**对照方法。** 同一 Web Desktop 构建，种子 17。00 为原图标和新虚线，A 用银色简线，B 用独立手绘物件，C 把交叉剑、战旗、石碑和城门放入地形，C+ 只比较 C 的路线笔画与间距。试配在隔离的 Cocos 实例中替换绘制层，未改变底图、连通关系、迷雾、相机和存档。每版包含开局默认、180% 近看、有雾全局、全揭示全局、全揭示台顶和 844 × 390 模拟横屏。全揭示用专门的测试存档。C 在地面上的接触关系最明显，C+ 在浅色草地上辨线较吃力。图例仍沿用原图标，候选未进入游戏资源。

**复核。** 构建、类型检查、星辉高台与竖屏地图专项测试通过。未做手机真机或整局回归。将归档中的 painted.png 与 landmarks.png 放入 output/designs/ui/terrace-landmarks/，运行 `node docs/designs/ui/terrace-landmarks/capture.cjs` 和 `node docs/designs/ui/terrace-landmarks/review.cjs` 可重新生成对照。

<a id="terrace-landmarks-live"></a>
## 50. 星辉高台 C 山野地标接入 · 2026-12-26

**The end · 选稿确认，已接入横屏地图和图例。** [开局](../../output/designs/ui/terrace-waymarks/field.png) · [近看](../../output/designs/ui/terrace-waymarks/near.png) · [有雾全局](../../output/designs/ui/terrace-waymarks/wide.png) · [全揭示](../../output/designs/ui/terrace-waymarks/clear.png) · [台顶](../../output/designs/ui/terrace-waymarks/summit.png) · [图例](../../output/designs/ui/terrace-waymarks/legend.png) · [模拟触屏](../../output/designs/ui/terrace-waymarks/phone.png) · [横屏图例](../../output/designs/ui/terrace-waymarks/phone-legend.png) · [检查记录](../../output/designs/ui/terrace-waymarks/checks.json)

**接入核对。** [TerraceBoard](../../assets/game/presentation/map/TerraceBoard.ts) 采用 C 版九个手绘地标与标准虚线。[TerraceControls](../../assets/game/presentation/map/TerraceControls.ts) 复用地图图块。正式 Web Desktop 构建和类型检查通过。种子 17 的开局和全揭示测试存档均保留 60 个节点与 59 条连接，核对了节点角色与雾中匿名标记。桌面及 844 × 390 模拟横屏均打开、核对、关闭图例，查看和缩放没有修改对局数据。全揭示仅用于检查图标密度。未做手机真机测试或整局回归。

<a id="suit-completion"></a>
## 51. 四面骰后续 61 张插画 · 2026-12-26

**The end · 124 张候选，待选稿。** [选稿册](../../output/designs/ui/suit-completion/index.html) · [全册速览](../../output/designs/ui/suit-completion/album.jpg) · [同类手牌](../../output/designs/ui/suit-completion/families.jpg) · [灰度](../../output/designs/ui/suit-completion/families-gray.jpg) · [原画清单](../../output/designs/ui/suit-completion/candidates.json) · [复现说明](ui/suit-completion/README.md)。

**范围。** 第 3 批 B 组和第 4 至 10 批共 61 张，每张各有 A、B 两稿，14 与 43 另有局部修订稿 C。20-A 沿用 Gemini 试绘，其余 123 张用内置 ImageGen 按[逐牌提示](ui/suit-completion/paintings.json)制作。候选仅存于输出目录。15 张正式原画中，本次仅更换第 45 节所述《稳守》。其余 61 张沿用项目现有图集，选稿册的默认组合是评审建议。

**观察。** 先排同类牌，再看实际战斗尺寸。圆盾、三折纸壁、绒幔接锋和染纸化盾的主要轮廓在叠牌时仍能区分。08-B 把三灯移至中央，右邻牌不遮最后一盏。25-B 选择护甲包住火光，43-B 用连续两段翻转，54-B 用滚珠脱轨，避开 09-A 的闭合刃环。14-B 的金丝在小尺寸下偏细，43-B 的第一道残影被帘布遮住。保留两张 B，另绘 [14-C 金线成针与 43-C 两跃入牌](../../output/designs/ui/suit-completion/touchups.jpg)。14-C 的金丝由筹码边缘向外逐渐收尖，43-C 将两段位移收进帘布与相邻牌之间。两套建议均待用户选定。

**检查。** 复用 `docs/designs/ui/card-pilot/capture.cjs`，在现有 Web Desktop 构建用种子 17、薄壳螺与探路犬抓取隔离手牌。整卡与速览使用牌面基础值，战斗页保留目标减伤与当令预览。桌面 1440 × 900、横屏 844 × 390，分批检查 00、A、B 整卡与九张混排、十张满手、重复、抬牌，加上第 5、7 批在相同位置的 C 版试配，共 283 帧。另用八组十张手牌覆盖 76 个编号。同场景的牌名、类型、效果及条件状态一致，导出状态未改变。[选稿页检查](../../output/designs/ui/suit-completion/review-check.json)覆盖版本与视图切换、灰度、搜索、勾选、刷新保留和四种视口宽度。124 个候选及 15 个已登记的源文件指纹各不相同。制作表检查、资源检查、Web 构建、类型检查和 442 项自动测试通过。尚未进行实体手机验收。

<a id="terrace-tokens"></a>
## 52. 星辉高台 B 手绘信物接入 · 2026-12-26

**The end · 用户改选 B，已接入横屏地图与图例。** [开局](../../output/designs/ui/terrace-tokens/field.png) · [180% 近看](../../output/designs/ui/terrace-tokens/near.png) · [有雾全局](../../output/designs/ui/terrace-tokens/wide.png) · [全揭示](../../output/designs/ui/terrace-tokens/clear.png) · [台顶](../../output/designs/ui/terrace-tokens/summit.png) · [图例](../../output/designs/ui/terrace-tokens/legend.png) · [模拟横屏](../../output/designs/ui/terrace-tokens/phone.png) · [触屏图例](../../output/designs/ui/terrace-tokens/phone-legend.png) · [核对记录](../../output/designs/ui/terrace-tokens/checks.json)

**接入核对。** 九类图标使用 B 评审原画、切片与显示尺寸，冷色调取自同一稿。[生产图集](../../assets/resources/art/onion-map/terrace-icons.png)与上版逐块比对，仅前九格改变。[地图配置](../../assets/config/presentation/terrace.json)保留标准短划虚线与连续雾。Web Desktop 构建和类型检查通过。种子 17 的正常开局与全揭示测试存档均为 60 个节点、59 条连接。桌面和 844 × 390 模拟横屏均核对图例开关与 11 个图块，缩放与查阅未修改对局数据。没有进行手机真机或整局回归。

## 53. 魔术师选人立绘 · 六张面孔 · 2026-12-26

**The end · 未选用，已撤下。** 2026-12-26 用户要求删除本次立绘，改为交付[青年赌徒文字设计稿](magician-character-brief.md)。本节保留试配经过。临时图片、对照页、打包副本及 OpenViking 中的候选图片均已清理，没有替换正式资源。

**评审记录。** 旧版的肩甲礼服仅取一手抚胸、另一手背后的动作。用户要求去掉笑容和面具，增加奇幻感，同时保留真实的人体。把拱门、海水、城镇直接替换衣物的试验过度，已撤出候选。改为先画六张不同面孔，分别建立下颌、颧骨、眉眼、鼻梁和发型，再绘制全身。01 长襟、02 卷发、03 铜扣的笔触较密、站姿较直。04 束发、05 翘发、06 圆镜的身体前倾较明显。六位均为同一角色的候选，不代表新增职业或人物设定。

**隔离试配。** 两张 1536 × 1024 透明图集，按 当时记录的分区 独立取全身与头像。已有 Pink/Cocos Web Desktop 构建中按 `assets/game/presentation/ui/CampClassSelection.ts`、`assets/game/presentation/ui/DepartureFolio.ts` 的原布局检查桌面 1440 × 900 和 844 × 390 触控模拟。共 24 张选人和出发准备截图。六稿显示比例正确，未遮盖两侧文字，取消返回后导出状态一致，未见控制台报错。评审页三种宽度、七个视图、并排与六个单人模式合计 147 种组合已检查。没有替换正式资源或战斗白模，本批未做手机真机或战斗动作验收。

<a id="suit-release"></a>
## 54. 四面骰插画全套接入 · 2026-12-26

**The end · 选稿确认，技术接入完成。** [用户选择](art-bible.md#suit-release) · [76 张整卡](../../output/designs/ui/suit-release/index.html) · [总览](../../output/designs/ui/suit-release/all.jpg) · [同类横屏](../../output/designs/ui/suit-release/families.jpg) · [灰度](../../output/designs/ui/suit-release/families-gray.jpg) · [逐格记录](../../output/designs/ui/suit-release/verification.json) · [正式构建核对](../../output/designs/ui/suit-release/release-check.json)。

**正式资产。** 本轮 61 张由用户逐牌选定，32 张 A、29 张 B。使用 `art-source/ashen-labyrinth/suit-paintings/approved.json` 关联牌名文件与指纹，保留此前 15 张。八张 3 × 3 图集重新烘焙，基础牌表不变。按实际布局逐像素比对 76 格及四边延展区，恰好 61 格变化。九张图集的 UUID 和子资源 UUID 保持不变。Web Desktop 构建的原生文件、library 缓存及源文件逐张核对一致。

**导入与回归。** 第一次构建日志显示 alchemy 导入时读到不完整的 PNG。烘焙改为在资源目录外编码并校验，再替换完成的文件。重新导入和构建后无该错误。四项隔离烘焙测试覆盖中断、缺失、内容篡改与重复生成，九张图集重复生成的字节一致。制作表、内容、资源、类型检查和 442 项自动测试通过。四面骰 Web 流程使用 73 次输入，留存 [39 张截图及记录](../../output/playwright/suit-release-20261226/four-suit/web-check.json)，含[奖励](../../output/playwright/suit-release-20261226/four-suit/reward-0.png)、[背包](../../output/playwright/suit-release-20261226/four-suit/run-deck.png)、[营火升级](../../output/playwright/suit-release-20261226/four-suit/campfire-upgrade.png)，无控制台错误。

**显示观察。** 桌面 1440 × 900 和横屏 844 × 390 隔离手牌通过原生加载路径取图，未覆盖贴图。逐牌检查图集对象、区域和 Mipmap。三折纸壁与基础蓝盾的轮廓已分开。20-A 靠近右侧的筹码和 43-B 左端的暗影在十张叠牌下仍会部分遮挡，按用户选择原样保留。整卡呈现基础效果，实际手牌含当前战斗修正。实体手机与最终观感另验。

## 55. 魔术师选人立绘 · 门前致意 · 2026-12-26

**The end · 新试稿，待选。** [交互对照](../../output/designs/ui/gambler-new-20261226/index.html) · [全身](../../output/designs/ui/gambler-new-20261226/立绘并排.png) · [面孔](../../output/designs/ui/gambler-new-20261226/面孔并排.png) · [夜景试配](../../output/designs/ui/gambler-new-20261226/夜景并排.png)

**内容。** 依照[主角方向](art-bible.md#magician)与[文字稿](magician-character-brief.md)，用内置 ImageGen 分别从文字起稿，没有恢复之前撤下的候选。01 断环用大幅弧形衣摆，02 折袖用单侧大袖，03 旧约用缝补过的围巾。名称仅用来区分选项。保持青年、无面具、抚胸致意和隐藏疯狂的初见状态。01 的嘴角有轻微弧度，02 的米色袖口在小图中显眼，03 的眼神更沉静。均为视觉观察，用户尚未确认人物方案。

**复核。** 使用现有 Pink/Cocos Web Desktop，按 `CampClassSelection.ts` 和 `DepartureFolio.ts` 检查选人及出发准备。独立浏览器内加载三张 1024 × 1536 透明 PNG，按 `drafts.json` 试配方形头像与水平位置，保留原始比例。另用 `assets/resources/art/shoulder/星辉台顶.png` 加两侧遮暗和脚底阴影，仅检查人物与游戏环境关系。1440 × 900 和模拟触控 844 × 390 下三张稿均能进入、取消和返回，导出状态不变，未见控制台报错。共 18 张界面截图。评审页在桌面、横屏、窄屏共 123 次视图检查通过。02、03 个别鞋底像素碰到原图下边缘，正式排图集前需核对外沿留量。未改游戏资源或存档，未做真机与战斗动画验收。

<a id="card-backs"></a>
## 56. 通用卡背小尺寸试配 · 2026-12-26

**The end · 候选，暂不定稿。** [评审说明](ui/card-backs/README.md) · [原尺寸与整卡](../../output/designs/ui/card-backs/readability.png) · [简化前后](../../output/designs/ui/card-backs/paired.png) · [与手牌并排](../../output/designs/ui/card-backs/sizes.png) · [状态核对](../../output/designs/ui/card-backs/checks.json)

**观察。** 主纹在 844 × 390 模拟横屏中可用的宽度约 23 个 CSS 像素。按用户要求减少装饰，A3 用宽面织带，B3 用断环和月牙，C3 去除星轨。D2 改用同一原画的中央局部，D 与 D2 的大卡输出一致。C3 在小尺寸下轮廓清楚，B3 更容易联系到营地月轮，金色也更突出。

**复核。** [试配](ui/card-backs/live.js)仅在独立的 Pink/Cocos Web Desktop 预览中切换图片。共用当前手牌边框、读数、按钮及叠牌状态。对照原版与 11 个候选状态，开局、出牌及下一回合共 5 个桌面与横屏场景，未改变对局数据和按钮位置。检查双牌堆打开与关闭。评审页在四档窗口核对原尺寸截取，未测手机真机或完整通关。

## 57. 魔术师选人立绘 · 断环和旧约卡通化 · 2026-12-26

**The end · 试稿，未定稿。** 用户认为第 55 节的 01 和 03 可以继续打磨，随后指出卡通感不足。本轮保留两个人的抚胸致意、无面具、无笑容和配色方向，02 不再扩展。[原稿与新稿切换](../../output/designs/ui/gambler-polish-20261226/index.html) · [两档并排](../../output/designs/ui/gambler-polish-20261226/卡通并排.png) · [01 原稿和两档](../../output/designs/ui/gambler-polish-20261226/断环三版.png) · [03 原稿和两档](../../output/designs/ui/gambler-polish-20261226/旧约三版.png) · [神态](../../output/designs/ui/gambler-polish-20261226/神态并排.png) · [越肩试配](../../output/designs/ui/gambler-polish-20261226/战斗对照.png)

**画面观察。** 前期 A、B、C 处理视线、手势与衣褶。原比例仍偏写实，改用 E 修长版和 F 夸张版比较。E 约五头身，F 约四头身，头高含头发。两档都有较大的眼白、简化鼻口、粗细变化的深墨线和局部受光笔触。01 的卷发与衣摆形成两道弧，03 的围巾缝线与手套互相呼应。03 修长版目光偏高，夸张版眼神较平。对比例的观察与本轮推荐都不能代替选稿。

**隔离复核。** 在现有 Pink/Cocos Web Desktop 中使用 `CampClassSelection.ts` 与 `DepartureFolio.ts` 布局，核对原稿、修形和卡通稿共 12 张 1024 × 1536 图。按透明度 128 取可见边界，01 的 E、F 距下边缘 17、18 像素，03 的 E、F 距下边缘 6、15 像素。1440 × 900 桌面与 844 × 390 触控模拟各核对选人原底、临时星辉台顶与出发页，取消返回后游戏导出状态一致，未见控制台报错。夜景的遮暗、脚底阴影、立绘位置和头像均为临时试配。战斗按 `ShoulderComposition.ts` 原机位，在种子 17 双怪遭遇中暂停演出，单独替换 `World/ShoulderStage/hero/Clay` 的贴图并停用白模受光。01 收短顶部卷发，前景贴图使用边缘钳制清除接缝。保留正常手牌和敌人白模，只比较静态构图。未做动画、真机或全流程验收，未更换正式资源。

## 58. 断环与旧约 · 赛璐璐试配 · 2026-12-26

**The end · 画法依用户要求调整，人物及比例待选。** [对照页](../../output/designs/ui/gambler-cel-paint-20261226/index.html) · [全身](../../output/designs/ui/gambler-cel-paint-20261226/赛璐璐全身.png) · [面部新旧对比](../../output/designs/ui/gambler-cel-paint-20261226/夸张版神态前后.png) · [越肩同场](../../output/designs/ui/gambler-cel-paint-20261226/越肩对照.png)

**观察。** 沿用第 57 节的两人及两种比例，以内置 ImageGen 重绘 4 张全身和 2 张战斗越肩。发束反光、围巾和衣摆均改用连贯色块，保留一手抚胸的选人姿态。新稿的阴影较原稿简化，局部轮廓和视线有细微变化。03 修长版的目光仍略偏上。两种比例及星辉台顶背景仅供试配。

**技术检查。** 四张全身透明 PNG 均为 1024 × 1536，按透明度 128 检查四边没有人物像素，鞋底下方留量为 8 至 18 像素。用 `CampClassSelection.ts`、`DepartureFolio.ts` 与 `ShoulderComposition.ts` 所在的 Pink/Cocos Web Desktop 构建独立试配。1440 × 900 桌面和 844 × 390 触控模拟分别检查灰底选人、临时夜景、出发和取消返回，存档状态一致。越肩试配使用双怪静态帧，保留白模对照。评审页含前后切换、局部与灰度，三种宽度合计 347 项视图检查通过。未替换游戏正式资源，未测实体手机或出牌动画。

<a id="card-backs-curtain-archive"></a>
## 59. 共用卡背 · 关闭整面窗帘试配 · 2026-12-26

**The end · 旧稿归档。** 用户确认所有职业共用卡背，随后明确不希望卡背是一幅窗帘。整面布料的构图已淘汰。原版与旧稿均不作为新稿的美术结论。[历史正反面对照](../../output/designs/ui/card-backs/curtains/depth.png) · [小尺寸核对](../../output/designs/ui/card-backs/curtains/finish.png) · [实机记录](../../output/designs/ui/card-backs/curtains/checks.json)

这次试配通过 `docs/designs/ui/card-backs/preview.cjs --curtains` 在隔离的 Web Desktop 实例切换原版、C3、E0 及六个闭帘版本。检查开局、出牌、换回合、两个牌堆的查看与返回。原尺寸样例在四种窗口宽度下核对。评审页翻面只用于查看正反图，未改变正式卡背、原生动画、职业能力或存档。

<a id="camp-entry-restored"></a>
## 60. 营地常规入口回归 · 2026-12-26

**The end · 已按用户要求撤销独立选场和临时试打。** 恢复 [营地预制体](../../assets/prefabs/screens/GateCampScreen.prefab) 与原有会话路径。玩家从「进入迷宫」选职业、确认出发，战斗和领奖按实际节点选取[同层九处战场](#highland-battles)。战场动效、地图生成和存档规则不变。

**复核。** Web Desktop 重新构建后，在 7457 预览检查 [1440 × 900 桌面](../../output/playwright/highland-camp-restore/mouse-home.jpg) 与 [844 × 390 模拟触控](../../output/playwright/highland-camp-restore/touch-home.jpg)。两者均确认营地只有原五处场景入口，无独立选场热区，能从圆拱进入 60 个节点的地图。分别从相邻节点进入断崖草甸和风过花坡，验证动效正常且无退出试打控件。442 项测试通过。未做实体手机验证。

<a id="card-backs-imprints"></a>
## 61. 通用卡背 · 双头对称与正负形构图 · 2026-12-26

**The end · 仅构图方向已确认。** [三张构图草图](../../output/designs/ui/card-backs/imprints/sheet.png) · [负形演示](../../output/designs/ui/card-backs/imprints/layers.png) · [数字位置对照](../../output/designs/ui/card-backs/imprints/sizes.png) · [实机记录](../../output/designs/ui/card-backs/imprints/checks.json)

01 藏牌、02 翼间星、03 回廊已全部淘汰。03 曾用于说明竖版图案在牌堆内的裁切，不能作选稿依据。牌堆内嵌数字与内侧角标仅作观察，正式包仍用原卡背、石阶图和内嵌数字。旧稿留档。见[第二轮无提示对照](ui/card-backs/README.md#counterforms)。

[制图代码](ui/card-backs/plates.cjs)将同一组图形旋转 180° 成对放置，纸色留出第二个轮廓。[对称核对](../../output/designs/ui/card-backs/imprints/registration.json)只针对背纹，不包含外框和角标。用独立 Web Desktop 预览检查开局、出牌、换回合、两堆查阅和模拟横屏。可在构建完成后依次运行 `node docs/designs/ui/card-backs/imprints.cjs` 和 `node docs/designs/ui/card-backs/preview.cjs --imprints`。未做整局或真机测试。

<a id="guest-back-battle"></a>
## 62. 归客 · 战斗背影三稿 · 2026-12-26

**The end · 试配，未选稿。** 本轮只画背面，以[《口袋传奇》的战斗画面](https://store.steampowered.com/app/3129790/Pocket_Legend/?l=schinese)参考头身比例、赛璐璐明暗与手绘线条。保留归客的墨黑翘发、半披靛衣和红绳铜钱。三稿均收起手中的牌。

[同机位三稿](../../output/designs/ui/guest-battle-20261226/归客-背面三稿.png) · [场景与抬牌切换](../../output/designs/ui/guest-battle-20261226/背面实战.html) · [抢步桌面](../../output/designs/ui/guest-battle-20261226/step/桌面-双怪-归客.png) · [抢步横屏](../../output/designs/ui/guest-battle-20261226/step/横屏-首领-抬牌.png)

**画面观察。** A 静候时手腕低，桌面第一张牌遮到铜钱。B 探身把手臂横收到背后，抬牌时仍能看到腕绳和铜钱。C 抢步把重心压向右前方，衣摆向左扬，桌面抬牌会遮到部分前臂。

**复核范围。** 用 Pink/Cocos Web Desktop 在 `assets/game/presentation/actors/ShoulderComposition.ts` 原机位暂停并临时替换 `World/ShoulderStage/hero/Clay` 的贴图，停用白模材质。三张 1024 × 1536 透明 PNG 分别检查风过花坡双怪（种子 17）与星辉台顶首领（种子 3），覆盖 1440 × 900 桌面及 844 × 390 模拟横屏的起手与抬牌。替换前后节点尺寸、位置、手牌顺序和游戏导出状态一致。未验证动画或实体手机，正式资源仍为白模。

<a id="static-die"></a>
## 63. 四面骰静态结果 · 2026-12-26

**The end · 已按要求撤下旧动画，未加入替代演出。** 在 Web Desktop 普通动效设置下检查[桌面第二回合](../../output/playwright/die-static/desktop-turn-2.jpg)、[横屏第四回合](../../output/playwright/die-static/touch-turn-4.jpg)和[战斗读档](../../output/playwright/die-static/restore-battle.jpg)。[逐帧检查记录](../../output/playwright/die-static/checks.json)。

1440 × 900 鼠标以种子 1 连续观察黑桃、梅花、黑桃，打开抽牌堆后出牌。844 × 390 模拟触控以种子 2 连续观察黑桃、黑桃、方块、红桃。回合开始发牌时，左上遗物图标和规则结果已一致，未出现中央骰子或额外的等待。用既有战斗存档读回后再刷新，花色、点灯和战斗状态未变。未做实体手机测试。

相关实现为 `assets/game/presentation/ui/StartingRelicArt.ts`、`BattleRelicBar.ts`、`GameRenderer.ts` 与 `GameDirector.ts`。旧投骰的专用图集和落地录音均从运行目录移除，原手牌动画与抽弃音效保留。

<a id="guest-front-detail"></a>
## 64. 归客 · 正面立绘与小尺寸简化 · 2026-12-26

**The end · 候选，未定稿。** 00 为原稿，A 在保持青年身形的前提下放大头部和眼睛，A2 在 A 的脸型与身形基础上合并发束、衣褶和腰封的细线，B 进一步加粗轮廓、缩短下颌。A 与 A2 用于观察同一人物调节细节密度的效果。

[切换全身、头像与完整选人页](../../output/designs/ui/guest-full-20261226/review/index.html) · [模拟横屏四稿](../../output/designs/ui/guest-full-20261226/review/横屏-全身对照.png) · [桌面 A 与 A2](../../output/designs/ui/guest-full-20261226/review/桌面-同造型.png) · [头像取景](../../output/designs/ui/guest-full-20261226/review/头像取景对照.png)

**观察与限制。** 844 × 390 模拟横屏里，全身画框约高 335 像素。A 和 A2 的眼神、单侧卷袖、肩上三道补线与红绳铜钱都可辨认。B 的线条更醒目，年龄感偏小。建议选人页按 A 的精度制作，越肩背影保留同样的头身与发型轮廓，试用 A2 的简化程度。该建议只据正面比较，未验证背影和动态表现。

**检查。** 仅在独立 Pink/Cocos Web Desktop 预览中临时替换 `assets/game/presentation/ui/CampClassSelection.ts` 对应的全身图和头像。1440 × 900 桌面与 844 × 390 模拟横屏沿用同一布局。四图均为 1024 × 1536 透明 PNG，按透明度 128 检查全身未触边。头像按现有规则从左上 (266, 20) 取 492 像素见方，顶端翘发略有裁切，眉眼和下颌完整。返回营地前后导出状态一致。未做实体手机测试，正式资源未替换。

<a id="single-mark"></a>
## 65. 通用卡背 · 单一剪影 · 2026-12-26

**The end · 简洁度讨论，造型与配色未定。** [单张草图](../../output/designs/ui/card-backs/single/proof.png) · [54 与 23 像素缩略图](../../output/designs/ui/card-backs/single/sizes.png) · [完整尺寸](../../output/designs/ui/card-backs/single/keystone.png)

[评审脚本](ui/card-backs/single-mark.cjs)以一个封闭路径生成单色纵向剪影，两侧留出方向相反的小切口。沿用 `card-rarity.png` 的卡框。去掉外框后，印面旋转 180° 逐像素一致。23 像素下整体仍可辨认，缺口仅隐约可见。这是独立背面试稿，未接入战斗，未改动牌堆计数、功能或动画。

<a id="battle-card-drag"></a>
## 66. 战斗拖牌与取消归位 · 2026-12-26

**The end · 指向牌固定，非指向牌急停轻摆。交互方向已确认，具体参数待玩家试玩。** [「防御」新旧实机录像与急停特写](../../output/playwright/drag-swing/compare.html) · [当前版录像](../../output/playwright/drag-swing/after.webm) · [指向牌换目标](../../output/playwright/drag-swing/desktop-rear.jpg)

**画面观察。** 「打击」抬起后留在原牌位上方。从薄壳螺切到探路犬时，牌心、角度、缩放与箭尾保持不变，箭头和伤害预览切换到新目标。体力耗尽时不显示瞄准箭头。「防御」跟手移动，横向急停时先越过正中轻摆一次，随后收稳。上下拖动也有少量惯性。取消后从当前姿态滑回手牌。减少动态时跳过惯性、倾斜和回程动画。

**实测。** [改前逐帧位置与角度](../../output/playwright/drag-swing/before-frames.json)和[改后逐帧位置与角度](../../output/playwright/drag-swing/after-frames.json)按时间、横坐标、纵坐标、角度记录。相同路线两次独立录制。向右急停时，上一版从 −7.71° 直接收至 0°，本次从 −10.41° 摆至 +1.45°，约 0.3 秒后剩余摆幅低于 0.5°。向左急停的反向摆幅约 1.32°。这些是该次录像中的采样值，实际幅度随拖动速度变化。

**实现与调节。** `assets/game/presentation/cards/HandPresentation.ts` 根据出牌预览判断是否需要目标。`CardInteraction.ts` 只在自由拖动时启用 `CardMotionCurves.ts` 的阻尼弹簧，逻辑位置和松手判定仍使用指针。工坊「动效 → 手牌与悬停 → 非指向牌拖动」通过 `tools/card-editor/visuals.js` 复用相同曲线。本次在 `assets/config/presentation/motion.json` 的 `cards` 设置惯性偏移上限 8 像素、急停回摆系数 23%，倾角上限仍为 11°，取消归位仍为 0.19 秒。

**验证。** Pink/Cocos Web Desktop，种子 17，关闭存档。[1440 × 900 鼠标](../../output/playwright/drag-swing/desktop-verification.json)、[844 × 390 模拟触控](../../output/playwright/drag-swing/touch-verification.json)和[减少动态](../../output/playwright/drag-swing/reduced-verification.json)均复核换目标、急停、取消、实际出牌与体力不足。后排 28 → 22，前排维持 26，防御后格挡 0 → 5，各耗 1 体力。80 项相关回归、原生手牌回归及工坊参数的检索、预览、草稿恢复、保存和回读通过。未做实体手机测试。

**并行修改期间的复查。** [最新导出拖牌复测](../../output/playwright/drag-swing/live-check-verification.json)通过。拖牌参数已完成单独回归。随后重跑全项目检查时，工作区仍在改动手柄输入相关代码。[类型检查](../../output/playwright/drag-swing/last-typecheck.log)与[工坊检查](../../output/playwright/drag-swing/last-workshop-check.log)当次未通过，工坊整套浏览器复测在读取手柄文案时中断。本次未修改手柄功能。

<a id="single-motifs"></a>
## 67. 通用卡背 · 单色主形选择 · 2026-12-26

**The end · 简洁程度已认可，具体图案待选。** [三款同尺寸对照](../../output/designs/ui/card-backs/single-motifs/comparison.png)。A 双头方尖碑复用第 65 节原稿，以营地石碑为造型参照，省去技能树枝纹。B 双向门取自迷宫圆拱，C 裂晶取自折光裂隙。小图下 B 容易读成字母 S，C 容易联想到闪电。建议保留 A，未定稿。

[评审脚本](ui/card-backs/single-motifs.cjs)沿用同一牌框、纸底、墨色和中心线。A 对照与前一版文件一致。54 与 23 像素图仅检查轮廓。未修改正式牌背、界面、工坊数据或战斗规则。

<a id="obelisk-live"></a>
## 68. 通用卡背 A 双头方尖碑 · 2026-12-26

**The end · 当前选用 A，已接入主游戏。** [开局](../../output/designs/ui/card-backs/obelisk-live/start.png) · [打出三张](../../output/designs/ui/card-backs/obelisk-live/spent-3.png) · [第二回合](../../output/designs/ui/card-backs/obelisk-live/next.png) · [模拟横屏](../../output/designs/ui/card-backs/obelisk-live/phone-next.png) · [检查记录](../../output/designs/ui/card-backs/obelisk-live/checks.json)

**核对。** [整张卡背](../../assets/ashen-labyrinth/interface/card-back.png)与第 67 节三款对照的 A 文件逐字节一致。牌堆顶图复用同一母版，适配数字上方的插图位。保留内嵌张数、叠层、空堆压暗和原点击位置。营火撤离继续使用原石阶。

**验证。** 运行 `node tools/author-card-back.cjs --check` 和 `node tools/qa/obelisk-back.cjs`。构建期间其他源文件有改动，改用[清单与工作区一致的最新导出](../../output/designs/ui/card-backs/obelisk-live/source-check.json)复核。桌面依次检查弃牌堆 0 至 3 张，换回合后抽牌堆 1 张、弃牌堆 6 张。桌面与模拟横屏均可打开和关闭两个牌堆。工坊提供的 PNG 与游戏资源一致。工坊校验、工坊交互测试、33 项卡牌专项测试通过。未做实体手机测试或整局回归。

<a id="pile-swords"></a>
## 69. 战斗牌堆 · 直剑与断剑 · 2026-12-26

**The end · 用户指定断剑构图，当前配色已试装，待视觉确认。** [用户草图与贴图](../../output/designs/ui/sword-piles/sketch.png) · [空堆与有牌局部](../../output/designs/ui/sword-piles/detail.png) · [同布局配色对照](../../output/designs/ui/sword-piles/palette.png) · [开局](../../output/designs/ui/sword-piles/live/start.png) · [打出三张](../../output/designs/ui/sword-piles/live/spent-3.png) · [第二回合](../../output/designs/ui/sword-piles/live/next.png) · [模拟横屏](../../output/designs/ui/sword-piles/live/phone-next.png)

**构图。** 左边抽牌堆用完整直剑，右边弃牌堆按草图左右展开。两截剑身相差 90°，剑尖略高于柄尾，两片碎钢在断口上方，左高右低。[透明贴图轮廓检查](../../output/designs/ui/sword-piles/geometry.json)分别识别出一块和四块独立轮廓。小尺寸主要看两截的剪影，手机横屏下碎片细节较弱。当前游戏使用浅金护手，冷银仅供配色比较。两侧后层继续共用 A 卡背。

**核对范围。** 通过 `node tools/author-card-back.cjs --check`、Web Desktop 构建和 `node tools/qa/battle-piles.cjs`。[导出清单](../../output/designs/ui/sword-piles/live/source-check.json)与项目一致。开局 6 / 0，连续出牌至 6 / 3，换回合 1 / 6。检查了空堆压暗、数字与层数、两端的贴图引用、鼠标和触控打开与关闭、工坊返回文件与项目资源一致性。见[实机记录](../../output/designs/ui/sword-piles/live/checks.json)。本轮工坊校验、工坊交互测试及 35 项卡牌专项测试通过。未做整局回归或实体手机验证。

<a id="pile-bluestone"></a>
## 70. 战斗牌堆 · 青石底与剑形占比 · 2026-12-26

**The end · 用户选定 3「青石」，已接入。** [占比试配](../../output/designs/ui/pile-coverage/comparison.png) · [三种底色](../../output/designs/ui/pile-coverage/background.png) · [实机局部](../../output/designs/ui/pile-coverage/detail.png) · [开局](../../output/designs/ui/pile-coverage/live/start.png) · [打出三张](../../output/designs/ui/pile-coverage/live/spent-3.png) · [第二回合](../../output/designs/ui/pile-coverage/live/next.png) · [模拟横屏](../../output/designs/ui/pile-coverage/live/phone-next.png)

图案沿用底色对照第 3 款的构图。以计数线上方区域为分母，按剑形贴图中 Alpha 不低于 127 的像素和原生挂点尺寸估算，直剑覆盖约 12.8% → 24.1%，断剑约 8.2% → 20.7%。[测量记录](../../output/designs/ui/pile-coverage/coverage.json)不计卡框、底纹和数字。断刃两截与两粒碎钢分别可辨。青石底延伸至计数区，空堆仍保留蓝绿色调。后层卡背与第 68 节的 A 原件一致。

检查了 [Web Desktop 导出与四张贴图](../../output/designs/ui/pile-coverage/live/source-check.json)和[牌堆交互](../../output/designs/ui/pile-coverage/live/checks.json)。桌面实测张数从 6 / 0 到 6 / 3，换回合为 1 / 6。桌面与横屏触控模拟均可打开、关闭两个牌堆，图案未越过计数线。工坊校验与交互测试、35 项卡牌专项测试通过。未做实体手机或整局测试。

<a id="stamina-seal"></a>
## 71. 体力与牌角费用 · 01 青蓝圆槽 · 2026-12-26

**The end · 用户选定 01，已接入。** [正式状态对照](../../output/designs/ui/battle-hud/energy/selected/stamina.png) · [满体力](../../output/designs/ui/battle-hud/energy/selected/states/desktop-3.png) · [支出一点](../../output/designs/ui/battle-hud/energy/selected/states/desktop-2.png) · [耗尽](../../output/designs/ui/battle-hud/energy/selected/states/desktop-0.png) · [下一回合](../../output/designs/ui/battle-hud/energy/selected/states/desktop-next.png) · [模拟横屏](../../output/designs/ui/battle-hud/energy/selected/states/landscape-1.png)

**观察与验收。** [正式构建记录](../../output/designs/ui/battle-hud/energy/selected/states/checks.json)覆盖桌面与横屏模拟。在同场战斗依次打出三张《打击》，确认数字 3、2、1、0，回合补充后为 3。检查了剩余比例、牌角与主读数共用贴图、各档出牌后的费用显示。[交付校验](../../output/designs/ui/battle-hud/energy/selected/native.json)确认 01 裁片的像素与选稿一致，项目、导出和本地试玩页使用同一份贴图。未做整局回归或实体手机验证。

**工坊与回归。** [魔术师](../../output/designs/ui/battle-hud/energy/selected/magician-cards.png)和[战士](../../output/designs/ui/battle-hud/energy/selected/warrior-cards.png)各验九张费用牌及三张物资牌。[独立副本](../../output/designs/ui/battle-hud/energy/selected/templates.json)调整战士圆槽宽度和偏移，保存并重载，魔术师模板未受影响。构建、工坊校验与交互测试及 62 项相关测试通过。正式复核入口为 [capture.cjs](ui/battle-hud/energy/capture.cjs)。

**选稿留档。** [三种读数](../../output/designs/ui/battle-hud/energy/in-battle.png) · [原版与候选四档](../../output/designs/ui/battle-hud/energy/readouts.png) · [图集](../../output/designs/ui/battle-hud/energy/energy-bases.png) · [绘制提示](../../output/designs/ui/battle-hud/energy/selected/art-prompt.md)。01 取单个大数字和牌角同形的思路，参考[《怪物火车 2》](https://store.steampowered.com/app/2742830/Monster_Train_2/)。02 参考[《杀戮尖塔 2》](https://store.steampowered.com/app/2868840/Slay_the_Spire_2/)的当前值与上限并列，03 参考[《口袋传奇》](https://store.steampowered.com/app/3129790/)的读数靠近手牌。候选只用于选稿。

<a id="guest-world-fit"></a>
## 72. 归客 · 营地环境、受光与服装 · 2026-12-27

**The end · 隔离试配，未选稿。** 用户认为上一轮立绘与游戏有些违和，尚未确认原因。以[第 64 节](#guest-front-detail)的 A 稿为对照，L 沿用交领与方孔钱，改用月光。M 和 D 试穿断环肩扣、单侧外衣和皮靴，分别采用月光和日光。各稿独立绘制，眉眼、手指及褶面有微小差异。

[同机位夜景](../../output/designs/ui/guest-world-20261227/桌面-夜景三稿.png) · [日光换装](../../output/designs/ui/guest-world-20261227/桌面-日光换装.png) · [横屏对照](../../output/designs/ui/guest-world-20261227/横屏-夜景三稿.png) · [交互对照](../../output/designs/ui/guest-world-20261227/index.html)

**画面观察。** 在营地夜景里，A 的白袖受暖光，L 的袖口与发梢转为石阶同向的冷光，脸也略暗。L 和 M 的主要区别落在领口与下摆。M 的肩扣呼应门楣断环，绑腿换成皮靴。模拟横屏仍能认出肩扣，腕坠花色太小。灰度对照发现拱门与头发靠得太近，试配时调整背景取景，保留人物位置。以上仅供判断造型与环境的关系。

**复核范围。** 在 Pink/Cocos Web Desktop 选人页沿用 `assets/game/presentation/ui/CampClassSelection.ts` 的全身和头像尺寸、职业文字及战士入口。四稿均为 1024 × 1536 透明图，按透明度 128 检查四边无裁切。以原中性底、营地日景、营地夜景与星辉台顶检查 1440 × 900 桌面、844 × 390 模拟横屏，共 32 个画面。场景取景、文字区压暗和脚底阴影仅用于预览。返回营地后导出状态与进入前一致。未做实体手机测试或战斗动作评审。正式游戏仍用 `assets/config/presentation/camp-presentation.json` 指定的魔术师占位图与中性底。

<a id="turn-review"></a>
## 73. 结束回合按钮 · 全职业共用试配 · 2026-12-27

**The end · 三款候选，未定稿，未替换正式界面。** [战斗对比](../../output/designs/ui/end-turn/battle.png) · [原版与五种状态](../../output/designs/ui/end-turn/states.png) · [横屏模拟](../../output/designs/ui/end-turn/landscape.png) · [试用说明](ui/end-turn/README.md)

**设计观察。** 00 为原版。01 单向切角用右缘表达推进，02 弧形金托强化按压感，03 双线横牌沿用手牌细边。三版共用石墨灰、旧金属和暖象牙字，不跟随能量球颜色。沿用「结束回合」这一动作。现有界面在特定结算条件下可切换文案，输入仍对应同一个 `end-turn`。没有增加第二个动作或修改战斗规则。

**复核范围。** [同帧捕获和输入](../../output/designs/ui/end-turn/checks.json) · [切换记录](../../output/designs/ui/end-turn/switching.json)。原版与候选的原生按钮位置、点击范围一致。鼠标进入、按下、移出取消、桌面点击与横屏模拟轻触通过，切换外观不改变战斗数据。焦点由控件接口触发，禁用为控件预览态。未做实体手柄或手机测试。按钮、战斗布局与手柄相关的 17 项测试通过。

<a id="turn-arc"></a>
## 74. 结束回合 · 02 弧形金托 · 2026-12-27

**The end · 用户最终选定，已接入。** [正式桌面](../../output/designs/ui/end-turn/arc/frames/desktop-02.png) · [五种状态](../../output/designs/ui/end-turn/arc/states.png) · [横屏模拟](../../output/designs/ui/end-turn/arc/frames/phone-02.png) · [工坊预览](../../output/designs/ui/end-turn/arc/workshop.png) · [生产规格](production-asset-spec.md#turn-arc)

**原生复核。** 以关闭存档的双怪遭遇进行 [桌面与横屏检查](../../output/designs/ui/end-turn/arc/checks.json)。无美术覆盖脚本。四字标题居中，按下后移出取消，鼠标点击和模拟触屏均推进至第 2 回合。焦点使用原生焦点接口，禁用使用控件预览态。未做实体手柄、实体手机或整局回归。

**资源与工坊。** [交付核对](../../output/designs/ui/end-turn/arc/delivery.json)确认母版来自首轮图集的第二行，战斗图集在原按钮区域之外的像素不变。工坊按密度取图和校验裁区，14 项颜色参数在[临时副本](../../output/designs/ui/end-turn/arc/editor-check.json)核对，修改文字色后保存、重载并回读。Web Desktop 构建、工坊校验与交互测试、21 项相关回归通过。

<a id="relic-chest"></a>
## 75. 星辉高台 · 遗物与内圈通路 · 2026-12-27

**The end · 方向已确认，已接入 Web Desktop，成品观感待用户验收。** [地图图例](../../output/playwright/relic-chest/desktop-legend.png)中的古石匣和遗物宝箱有相近的弧顶、包边和投影，金色小锁与蓝色晶石可区分用途。[开门前](../../output/playwright/relic-chest/desktop-route.png)看不到雾内宝箱类型。[开门后](../../output/playwright/relic-chest/desktop-map.png)可沿内圈通路到达。领完离开后显示[压暗的开箱](../../output/playwright/relic-chest/desktop-opened.png)。

**物件显示。** [商店](../../output/playwright/relic-chest/shop.png)、[仓库](../../output/playwright/relic-chest/warehouse.png)、[三选一](../../output/playwright/relic-chest/desktop-selected.png)和[战斗栏](../../output/playwright/relic-chest/desktop-battle.png)复用原生图集。三选一的触发时机与效果分行，数字与单位在当前文案下同排。只有出现可叠加候选时才标注[新遗物与件数变化](../../output/playwright/relic-chest/stacked-selected.png)。[模拟横屏触控](../../output/playwright/relic-chest/phone-selected.png)、[竖屏兼容](../../output/playwright/relic-chest/portrait-selected.png)和[模拟手柄](../../output/playwright/relic-chest/pad-selected.png)均完成选取。未使用实体手机或实体手柄。

**验证。** `tools/qa/relic-chest.cjs` 在隔离存档中定位到内圈门前，随后使用 Cocos 实际输入，检查读档、折返、两职业随行怀表与盾徽同时生效。见[原生流程](../../output/playwright/relic-chest/report.json)。[生成检查](../../output/playwright/relic-chest/stress.json)覆盖 7,500 张地图、26,246 条内圈通路。按星辉高台预设横屏半径折算，最短新通路约 101 个地图单位。另用 12 份第 2 版地图、战斗和奖励存档复核[原路线与有效进度](../../output/playwright/relic-chest/legacy.json)。旧侵蚀机制的两个空字段沿用原有读取逻辑清除。

Web Desktop 构建、类型、架构、资源和工坊检查通过。全量测试通过 483 项。工坊交互回归由 `npm run test:workshop` 执行，含 `tools/qa/workshop-world.cjs` 对可见节点、插画、投放池、效果预览和宝箱切片的核对，测试修改只写入临时副本。

<a id="plateau-70"></a>
## 76. 星辉高台 · 70 格密度试配 · 2026-12-27

**The end · 已按用户要求将新地图设为 70 格，密度观感待确认。** 本轮调整 `assets/config/gameplay/extraction.json` 的 `config.totalNodes`，沿用同一张 M3 底图、图标尺寸和镜头范围。种子 17 的[60 格](../../output/playwright/floor70/60-17-full.png)和[70 格](../../output/playwright/floor70/70-17-full.png)各有四分支，战斗节点由 36 增至 40。种子 35 的[60 格](../../output/playwright/floor70/60-35-full.png)和[70 格](../../output/playwright/floor70/70-35-full.png)各有三分支，战斗节点由 35 增至 41。相同种子改变节点总数后会重新生成分支内位置，不能把画面差异解读为仅在原图插入 10 个标记。

**实机观察。** 对照使用 Pink/Cocos Web Desktop 游戏。为比较间距，独立测试存档揭示所有区域。[正常开局](../../output/playwright/floor70/70-17-opening.png)和[带迷雾的全图](../../output/playwright/floor70/70-17-fog.png)仍按可见性规则展示。桌面全图的外围支路更密，节点图标保持分离。[模拟手机横屏](../../output/playwright/floor70/phone-70-17-full.png)能辨认走向，两种箱子的锁扣在近景更容易区分。未做实体手机测试。见[并排对照](../../output/playwright/floor70/index-both.png)。

**规则与交互。** 抽样首层种子 1～10,000，全部保留 4 个古石匣、4 个遗物宝箱、4 处营火与 3 处裂隙。按 1440 × 900 横屏地图坐标和地标标称尺寸，未发现两枚节点图标相撞。该检查不含所有缩放下的文字或点击范围。见[统计](../../output/playwright/floor70/stats.json)和[实机记录](../../output/playwright/floor70/comparison.json)。`tools/qa/relic-chest.cjs` 从种子 197 的正常路线完成四次选取，读档、折返均未重复发奖。`tools/qa/workshop-world.cjs` 验证 70 → 60 → 70 切换和分类合计。490 项测试、工坊校验及工坊交互回归通过。

<a id="intent-readability"></a>
## 77. 怪物的攻击意图与能力 · 2026-12-27

**The end · 交互方向已确认，Web Desktop 已接入，画面待用户验收。** [常态与查看对照](../../output/designs/ui/intent-readability/hover.png)采用原生 Cocos 战场。移到怪物或攻击标记上时显示行动、能力名称、触发条件与进度。离开收起。魔术师、战士共用读法。探路犬只在单独遭遇中刷新，旧版已进入的双怪战斗保留原来进度。

**实机观察。** [常态](../../output/designs/ui/intent-readability/frames/desktop-scout-open-idle.png)的探路犬头顶只显示双剑和 4。[试胆将触发](../../output/designs/ui/intent-readability/frames/desktop-scout-open-inspect.png)时说明两次攻击的总伤害。[打出防御](../../output/designs/ui/intent-readability/frames/desktop-scout-guard-inspect.png)后头顶变为 3，试胆已阻止。相同格挡下，[脊骨蛙](../../output/designs/ui/intent-readability/frames/desktop-repeat-guard-inspect.png)的 3×2 仍会造成 1 点生命损失。[双怪](../../output/designs/ui/intent-readability/frames/desktop-pair-open-inspect-1.png)显示当前目标名称。[巨钟铸师](../../output/designs/ui/intent-readability/frames/phone-boss-open-inspect.png)用模拟横屏触控检查较长说明，未使用实体手机。

**验证。** [交互记录](../../output/designs/ui/intent-readability/checks.json)覆盖桌面与横屏触控各四种场景。合计 40 次查看与收起，查看前后的游戏状态相同，10 次结束回合的生命值均与独立副本结算一致。[编组与旧档](../../output/designs/ui/intent-readability/roster-checks.json)覆盖两职业、探路犬放在两个位置的 120 次无效组合和 4 份旧战斗状态。[工坊](../../output/designs/ui/intent-readability/solo-editor.png)与[可选编组](../../output/designs/ui/intent-readability/pairs-editor.png)使用正式数据的隔离副本。Web Desktop 构建、类型检查、工坊校验、保存回读、牌堆实机与 70 项相关回归通过。复核入口见[操作说明](ui/intent-readability/README.md)。

<a id="gambler-lineup-ink"></a>
## 78. 青年赌徒 · 黑白造型草图 · 2026-12-27

**The end · 第一轮候选，未选稿。** 依据[魔术师的第一印象](art-bible.md#magician)探索六位青年男性。统一用卷袖白衬衫、长裤和空手的站姿，先比较脸部与全身轮廓。服装细节、笔触、分色和专属背景仍待选人后研究。

[选稿页](../../output/designs/ui/gambler-lineup-20261227/index.html) · [全身](../../output/designs/ui/gambler-lineup-20261227/六人-全身.png) · [脸部](../../output/designs/ui/gambler-lineup-20261227/六人-面孔.png) · [横屏大小](../../output/designs/ui/gambler-lineup-20261227/六人-横屏大小.png)

**观察与限制。** 01 的颈部偏长，02 抱臂较直。04 有一条额外的鼻贴。04 至 06 轮廓线比前三张更重，在小图中更醒目。脸部近景直接取自同一张全身稿。两张三人原图各为 1536 × 1024，按人物可见高度排齐。依据 `assets/game/presentation/ui/CampClassSelection.ts` 的立绘布局，模拟 844 × 390 窗口时全身约高 335 像素。选稿页离线检查六种视口的全身、脸部与横屏大小，独立选择和取消正常。仅为图稿对照，未导入游戏或替换正式资源。

<a id="gambler-gestures"></a>
## 79. 青年赌徒 · 01 脸与六个新动作 · 2026-12-27

**The end · 面部方向已选，动作待选。** 用户明确保留[首轮 01](#gambler-lineup-ink) 的脸，替换全部六个动作。A 回身、B 挽袖、C 搭衣、D 拉椅、E 靠坐、F 起身均为黑白动作草图。外套与木椅用于交代动作和重心，服装及背景另审。

[选稿页](../../output/designs/ui/gambler-gestures-20261227/index.html) · [六种动作](../../output/designs/ui/gambler-gestures-20261227/动作-两排.png) · [上半身](../../output/designs/ui/gambler-gestures-20261227/动作-上半身.png) · [首轮与新稿脸部](../../output/designs/ui/gambler-gestures-20261227/动作-脸型.png) · [横屏大小](../../output/designs/ui/gambler-gestures-20261227/动作-横屏大小.png)

**观察与检查。** 近景直接取自对应的全身原稿。A 的转头与 F 的俯身使眼睑和下颌轮廓略有变化。参照 `assets/game/presentation/ui/CampClassSelection.ts` 选人立绘高度，以同一比例展示站姿和坐姿，横屏大小视图中站姿约高 335 像素。离线核对七种视口的全身、上半身、脸型与横屏大小，检查选择、取消和跨视图保留。未上色、未试配背景，未修改正式游戏和工坊。

**颈肩修订 · 2026-12-27。** 用户指出初稿颈部过长、第一次修正又太短。最新稿以两版为参照，尽量保持发型、眉眼、手的着力点和脚底位置，调整 A 至 E 的头部高度及肩线。F 保留俯身时的自然遮挡。各版为独立绘制，局部有细微变化。页面默认显示最新稿，支持逐动作切换三档。已离线验证七种窗口下切换、点选和保留选择。比例与动作均待用户确认。

[修订后的全身](../../output/designs/ui/gambler-gestures-20261227/修订-两排.png) · [脸型核对](../../output/designs/ui/gambler-gestures-20261227/修订-脸型.png) · [B 挽袖](../../output/designs/ui/gambler-gestures-20261227/颈肩对照-B.png) · [E 靠坐](../../output/designs/ui/gambler-gestures-20261227/颈肩对照-E.png)

<a id="battle-vitals-c2"></a>
## 80. 生命条与状态图标 · C2 · 2026-12-27

**The end · 已选用并接入 Web Desktop。** [原生双怪战斗](../../output/playwright/battle-vitals/desk-wounded.png)显示主角格挡和减伤，偷灰鸦带护甲、虚弱和易伤，埋砂蜥只有虚弱。与[初轮](../../output/designs/ui/battle-vitals/comparison.png)和[C 的细调](../../output/designs/ui/battle-vitals/refined.png)分开留档。正式战斗读数来自游戏，未加载试配控件。

**显示与交互。** [无状态](../../output/playwright/battle-vitals/desk-opening.png)时收起状态行。[打出防御](../../output/playwright/battle-vitals/desk-block.png)后格挡从 4 增至 9。[下一回合](../../output/playwright/battle-vitals/desk-next.png)格挡、护甲、虚弱和本回合减伤消失，易伤还剩 1 层。[模拟触屏](../../output/playwright/battle-vitals/phone-tooltip.png)按住查看、松手收起。[低生命](../../output/playwright/battle-vitals/phone-boss.png)时保留 2/64 红线和 5 点格挡。手机为浏览器横屏模拟，未使用实体手机或实体手柄验收。

**验证。** `tools/qa/battle-vitals.cjs` 在关闭存档的独立对局中借助临时测试牌复现状态，检查战斗节点、图集、状态开合、出牌和回合结算。见[原生记录](../../output/playwright/battle-vitals/native.json)与[操作说明](ui/battle-vitals/README.md)。[内容工坊](../../output/playwright/vitals-shipped/workshop-world/battle-vitals.png)使用临时副本验证图集、数字、校验与保存回读。Web Desktop 构建、类型与架构检查、工坊交互和 57 项相关自动化回归均通过。

<a id="gambler-wardrobe"></a>
## 81. 青年赌徒 · 穿着与随身特征 · 2026-12-27

**The end · 黑白选稿，未定案。** 本轮沿用[首轮 01](#gambler-lineup-ink) 的脸，暂时用同一正面站姿比较轮廓，最终动作后定。用户允许打破规整的穿着，加入服装以外的元素。以下旧物、肢体与奇幻现象均为造型提案，尚未确定角色经历和玩法。

[选稿页](../../output/designs/ui/gambler-wardrobe-20261227/index.html) · [九套全身](../../output/designs/ui/gambler-wardrobe-20261227/九套-全身.png) · [上半身](../../output/designs/ui/gambler-wardrobe-20261227/九套-近景.png) · [横屏大小](../../output/designs/ui/gambler-wardrobe-20261227/九套-横屏.png) · [六套剪裁](../../output/designs/ui/gambler-wardrobe-20261227/六套-剪裁.png) · [离线包](../../output/designs/ui/gambler-wardrobe-20261227/青年赌徒-造型选稿.zip)

**造型观察。** A 把旧桌毡披上肩，B 露出瓷指关节，C 背负账册。D 的一只袖子为容纳四面骰的瓷臂让开，E 把骰子移到心口，F 的影子在身后支起半件外衣。G 的墨痕沿手臂向上延伸，H 用镂空义足改变小腿轮廓，I 在披布外露出锁骨缝线和裂领。缩小时 F 和 G 的黑色轮廓仍然清晰，B 的材质及 I 的缝线主要在近景可见。S1 至 S6 保留作衣长、袖形与披挂方式对照。独立绘制的各张稿件在颈肩比例和笔触上略有差别。

**检查范围。** 近景取自全身线稿。按 `assets/game/presentation/ui/CampClassSelection.ts` 在 844 × 390 横屏选人页的立绘高度估算，画面中人物约高 335 像素。离线浏览器在七种窗口尺寸下检查两组稿件的全身、上半身和横屏大小，共 42 组布局，另验证放大、切换和跨组选择。对照页可分别选整套与单个细节，选择仅用于并排查看。未上色、未设定最终动作或背景，未改动游戏资源、运行配置和内容工坊。

<a id="gambler-human-wardrobe"></a>
## 82. 青年赌徒 · 穿着与随身物 · 2026-12-27

**The end · J 至 O 六套黑白候选。** 沿用[首轮 01](#gambler-lineup-ink) 的面部方向和临时对照站姿。[上轮](#gambler-wardrobe) 的机械化造型不再沿用。本轮保持自然人体，前三套试穿衣习惯，后三套试随身物件。首轮展示时尚未选定服装与随身物，后续选择见[散局组合](#gambler-afterhours)。未修改游戏、内容工坊、剧情或玩法。

[选稿页](../../output/designs/ui/gambler-human-20261227/index.html) · [六套全身](../../output/designs/ui/gambler-human-20261227/六套-全身.png) · [上半身](../../output/designs/ui/gambler-human-20261227/六套-近景.png) · [横屏大小](../../output/designs/ui/gambler-human-20261227/六套-横屏.png) · [离线包](../../output/designs/ui/gambler-human-20261227/青年赌徒-穿着与随身物.zip)

**观察。** J 把礼服系在腰间，K 让外套从一肩滑下、另一侧仍别着白花，L 用三枚旧钱压住披巾。M 的喜鹊衔着筹码，N 的挎包夹着欠据，O 腰侧带着骰盅和四面骰。N 初稿中挎包遮住手臂，修订稿把包移向身前，两只手都能看清。选稿页以修订稿展示 M 至 O，原稿单独保留。候选各自重绘，面部与衣褶略有出入。

**验证。** 参照 `assets/game/presentation/ui/CampClassSelection.ts` 的横屏高度比例，按 844 × 390 估算，六人均约高 335 像素。K 的滑肩和 M 的鸟在此尺寸仍可辨认，O 的四面骰在近景更清楚。离线浏览器检查七种窗口下的全身、上半身、横屏大小和多选对照。未在引擎中替换立绘。

<a id="gambler-afterhours"></a>
### 散局 · 穿着组合 · 2026-12-27

**用户已选服装构成。** 保留整套 J「散局」，特别是系在腰间的礼服。加入 L 坠着钱币的披巾和 O 腰间的骰盅。角色的脸、自然人体及暂用站姿沿用前稿。具体披巾长度、骰盅挂点、动作、上色、背景和正式接入另审。

[选稿页](../../output/designs/ui/gambler-afterhours-20261227/index.html) · [J 与 J4](../../output/designs/ui/gambler-afterhours-20261227/散局-原稿和组合.png) · [横屏大小](../../output/designs/ui/gambler-afterhours-20261227/散局-横屏大小.png) · [三档长度](../../output/designs/ui/gambler-afterhours-20261227/散局-披巾长度.png) · [单人黑白稿](../../output/designs/ui/gambler-afterhours-20261227/散局-完整组合.png) · [离线包](../../output/designs/ui/gambler-afterhours-20261227/散局-JLO-服装组合.zip)

**试稿观察。** J1、J2、J3 的钱币依次落在肘边、手边和小腿旁。J4 单人稿采用与 L 接近的长披巾，露出衬衫领口，骰盅向外侧提起。与 J 原稿等高对照时，礼服下摆和披巾分列身体两侧。黑白稿分别绘制，发梢和衣褶有细微变化。选稿页在七种窗口尺寸下检查了两组对照、三种观看尺寸和放大选择，横屏模拟人物约高 335 像素。

<a id="vital-motion"></a>
## 83. C 冲击与残影、手牌指向 · 2026-12-27

<a id="impact-numbers"></a>
### 伤害数字 B 错位停留 · 2026-12-27

**The end · 已采用，已接入 Web Desktop。** 以下旧版录像保留血条 C 的原选稿。伤害数字以新版[六场景实机](../../output/designs/ui/impact-numbers/current/approved.mp4)和[连击慢放](../../output/designs/ui/impact-numbers/current/numbers.gif)为准。B 的选择仅涉及浮字。血条保留 C2 和冲击与残影 C。

**验证。** [同帧对照](../../output/designs/ui/impact-numbers/current/compare.mp4)包含 A、B、C。正式版移除试配层后重录普通攻击、两次命中、快速追击、群攻、完全格挡和部分格挡。六段 858 帧逐帧核对，B 的数字内容、位置、缩放、透明度及生命和防御变化与选稿一致。普通攻击只生成数字，未生成 PressureImpact。护甲碎裂时保留盾形反馈，实际扣血显示 −4、−6，不再附加文字。减少动态时合并同一目标的扣血并关闭位移和回弹。核对了桌面与浏览器模拟横屏，未用实体手机。

**编辑与回归。** [工坊预览](../../output/playwright/impact-numbers/approved-studio/workshop-world/damage-numbers.png)与正式战斗共享位移曲线，临时副本已检查调参、预览、保存与回读。构建、类型和架构校验、工坊检查与 58 项相关回归通过。详见[复核方法](ui/impact-numbers/README.md)。

**The end · 已选用并接入 Web Desktop。** [正式录像](../../output/designs/ui/vital-motion/official.mp4)取自无选稿覆盖层的游戏。以《破局》攻击拥有 17 点生命、2 点护甲的偷灰鸦，逐击显示 13、7 点生命。[四版对照](../../output/designs/ui/vital-motion/compare.mp4)和[局部慢放](../../output/designs/ui/vital-motion/detail.mp4)使用同一测试遭遇，核对过出牌前后游戏状态。录像为静音的 60 帧采样。测试按需要临时配牌，不改初始牌组。

**瞄准。** [手牌对照](../../output/designs/ui/vital-motion/aim.png)中，待机、指向空处、指向普通怪、取消瞄准时三张《打击》均显示 6。指向易伤目标时只有当前牌显示 9。点击确认后，生命从 29 降至 20。鼠标拖动和[模拟横屏触控](../../output/playwright/vital-motion/aim-phone-easy.png)均核对过，未使用实体手机或实体手柄。

**验证。** [实机记录](../../output/playwright/vital-motion/report.json)覆盖单怪、双怪、连打、群伤、护甲、部分格挡、击杀、奖励转场和减少动态。[工坊](../../output/playwright/vital-motion-editor/workshop-world/vital-impact.png)核对了动效参数、节奏示意和临时副本的保存回读。构建、类型、架构、内容校验、147 项相关回归与工坊测试通过。未运行完整游戏通关测试。详见[操作说明](ui/vital-motion/README.md)。

<a id="status-motion"></a>
### 状态变化 · 2026-12-27 · B 与 C 已接入

[正式战斗](../../output/designs/ui/status-motion/approved.mp4)与[局部慢放](../../output/designs/ui/status-motion/close.mp4)展示易伤与虚弱、战士力量、《破局》双击。三组共 970 帧。按相同出牌与遭遇比对选稿，逐帧战斗数值和起止状态相同。入场、换位、叠加、减层和退场沿用 B 的曲线。两次命中之间施加的易伤只响应第二击。实际触发时用 C 的断剑摆动、裂盾张合与力量上提。此前的 [四版对照](../../output/designs/ui/status-motion/compare.mp4)仅作留档。

[工坊状态页](../../output/playwright/status-motion-studio/workshop-world/status-motion.png)共用游戏的状态图集和曲线。检查了临时副本调参、预览、保存与回读。正式导出通过 164 项相关测试、工坊测试、状态提示和快速连打复核。浏览器独立存档下，桌面和模拟横屏读档不重播入场。打击命中已有易伤的目标后，裂盾张开 17 帧，另一只怪保持静止。减少动态时分片为 0。未在实体手机验证。详见[复核方法](ui/status-motion/README.md)。

<a id="strike-fx"></a>
### 《打击》象牙刀光 · 2026-12-27 · 01B 疾切已接入，圆内落点待视觉确认

[六刀原速](../../output/designs/ui/strike-fx/series-live.mp4)　·　[四分之一速](../../output/designs/ui/strike-fx/details.mp4)　·　[同帧六刀](../../output/designs/ui/strike-fx/series.jpg)　·　[完整战场](../../output/designs/ui/strike-fx/approved.mp4)　·　[复核方法](ui/strike-fx/README.md)

- 观察刀刃完全展开时的中点。以怪物受击点为圆心，中心在小圆内变化。圆的半径设为目标基准尺寸的 6%，这是本次实装值，可在工坊调整。巨钟铸师的连续六刀跨两个回合，中点距受击点约 5.77～13.92 个设计像素，均在半径 13.92 的圆内。刀尖和尾锋可以伸出圆外，画面不绘制定位圆。
- 使用 Web Desktop 真实出牌录像。六刀演示仅在关闭存档的样本内补入两张临时《打击》。偷灰鸦、埋砂蜥及快速连续两刀沿用原手牌，逐帧核对 268 帧的角色姿态、选敌区域、血条、浮字和输入状态，与选定的试演一致。快速出牌时旧牌仍会经过目标，刀光位于飞牌上方。
- 独立读档核对魔术师、战士、升级牌、其他攻击及减少动态。命中时刻与刀光出现时刻一致，收尾无残留，三组最终存档与纯规则执行一致。桌面及浏览器模拟手机横屏已检查，未在实体手机验收。本次没有改动伤害、音效或怪物受击动作。

<a id="gambler-humanoid-ink"></a>
## 84. 魔术师 · 类人赌徒线稿 · 2026-12-27

**The end · 造型方向已更新，三套线稿待选。** 用户认为[人类赌徒的组合稿](#gambler-afterhours)和游戏仍有违和感，提出试面具或头套，最后指定类人身架并先看线稿。A 偏面把四面骰斜放在一只眼睛上方，保留腰间礼服和骰盅。B 盅客以倒扣的骰盅遮脸，身体重心低，手托四面骰。C 长耳用头套的两道折角拉开轮廓，披巾下坠三枚钱币。三者均为原创的双足类人候选，职业和规则不变。

[三套线稿](../../output/designs/ui/gambler-fit-20261227/赌徒-三套类人线稿.png) · [黑白选稿页](../../output/designs/ui/gambler-fit-20261227/index.html) · [头部对照](../../output/designs/ui/gambler-fit-20261227/线稿-头部对照.png) · [离线包](../../output/designs/ui/gambler-fit-20261227/魔术师-三套类人线稿.zip)

**线稿检查。** 全身、头部和缩小对照来自同一张 1536 × 1024 白底黑线图。绘制范围没有触及画布边缘。离线选稿页在七种窗口尺寸下检查了三种视图、头身分选、切换与取消。线稿重绘了眼部与手指，和此前的试色有局部差别。

**前一阶段的试放。** 在用户要求先看线稿前，曾在关闭存档的 Web Desktop 导出中，进入 `assets/game/presentation/ui/CampClassSelection.ts` 对应选人页，临时试配三种造型的初次试色、头像和独立的星辉高台牌桌夜景，另留中性底色对照。1440 × 900 桌面与 844 × 390 横屏模拟均已返回营地并核对状态。候选选色、场景、动作和角色均未定稿，未改动运行资源或内容工坊。

<a id="gambler-inspiration"></a>
## 85. 蒙面赌徒 · 原画与实物参考 · 2026-12-27

**The end · 灵感研究，未选稿。** 延续[前三套线稿](#gambler-humanoid-ink)的类人身架。这次把问题放在「对手能看见什么，玩家还能看见什么」。[Mega Crit 的美术手记](https://www.megacrit.com/news/2024-10-02-neowsletter-issue-2/)提到小尺寸下的站姿、动作和表情容易被误读。[静默猎手早期探索](https://www.megacrit.com/images/the_silent_concepts_cropped.png)和[铁甲战士草稿](https://www.megacrit.com/images/ironclad_evolution.jpg)用于观察头部遮挡、衣物体量和重心。人物设计独立绘制，未将外部游戏原画导入项目。

选稿材料包括[新旧线稿与参考页](../../output/designs/ui/gambler-inspiration-20261227/index.html)、[全身](../../output/designs/ui/gambler-inspiration-20261227/新稿-全身.png)、[手势](../../output/designs/ui/gambler-inspiration-20261227/新稿-手势.png)和[白底原图](../../output/designs/ui/gambler-inspiration-20261227/赌徒-三个秘密-黑白研究.png)。

- **D 藏筹。** 看[拉图尔画中左下方的手](https://collections.louvre.fr/ark:/53355/cl010066276)。角色回头望向对方，筹码却藏在腰后。缩小时指尖和筹码仍需拉开。
- **E 空衣。** [隆吉的威尼斯赌厅](https://www.fondazionezani.com/en/house-museum/works/venetian-ridotto/)里有戴面具的赌客，[梅森瓷塑](https://www.metmuseum.org/art/collection/search/203075)以宽袍遮住身体。试稿用斜披巾遮去一侧轮廓，手搭在骰盅上，领子里露出两道眼神。
- **F 露隙。** 参考[能面表演中的俯仰](https://www.the-noh.com/en/world/mask.html)与[Kawai 等人的面具投影对照](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0071389)。试稿让他用手指压住面具的开口，从缝隙里露出一只眼睛。赌注越高越难掩饰情绪是表演设想，未确定任何触发或玩法。

**检查范围。** 前后两组线稿共六个候选。七种窗口下验证全身、头部、手势、缩小视图与跨组选择。线稿和交互可离线使用，外部参考需联网，保留原站链接。未改变正式服装、角色配置或 `assets/game/presentation/ui/CampClassSelection.ts`。

<a id="gambler-d-f"></a>
## 86. 蒙面赌徒 · 藏筹与双片面具 · 2026-12-27

**The end · 身形和面具组合已选，眼位待看。** 用户选择[第二轮线稿](#gambler-inspiration)中 D「藏筹」的身形与气质，搭配 F「露隙」的双片面具。此轮以 D 的站姿比较，保留侧身回望、细长四肢和腰后藏筹的手，面具只露一只眼睛。具体动作、神情、开合和配色均未定稿。

[眼位对照](../../output/designs/ui/gambler-df-20261227/眼位前后.png) · [前移版](../../output/designs/ui/gambler-df-20261227/藏筹-眼位前移.png) · [D、F 与组合](../../output/designs/ui/gambler-df-20261227/组合对照.png) · [选稿页](../../output/designs/ui/gambler-df-20261227/index.html) · [离线包](../../output/designs/ui/gambler-df-20261227/藏筹-面具与眼位对照.zip)

**眼位调整。** 结合用户当时正在看的面具近景，将「研究可以再往前面放一点」暂按眼睛沿斜缝向前移处理。对比两张 1024 × 1536 全身图，以眼白像素重心估算，眼睛向画面左侧移动约 20 像素、向下约 16 像素。局部眼缝略宽，衣褶有少量变化。眼位近景直接放大全身原图。另绘的开合探索仅比较表情，其眼位有偏差，未用于此处对照。

**检查。** 六种窗口下核对头部、全身、缩小和 D 与 F 原稿对照的显示范围，验证放大切换和选稿操作。未修改 `assets/game/presentation/ui/CampClassSelection.ts`、游戏素材或工坊配置。

<a id="gambler-mask-study"></a>
## 87. 蒙面赌徒 · 三种面具轮廓 · 2026-12-27

**The end · 试画，未选稿。** 用户提出重新设计面具。保留 D「藏筹」的身形、回望与腰后筹码，以 [F 双片面具](#gambler-d-f)作为对照。新稿放开面部覆盖范围、分片和眼睛数量。旧稿尚未撤下。当前绘制要求见[文字稿](magician-character-brief.md)。

[选稿页](../../output/designs/ui/gambler-mask-20261227/index.html) · [面具与旧稿](../../output/designs/ui/gambler-mask-20261227/面具-含原稿.png) · [全身与旧稿](../../output/designs/ui/gambler-mask-20261227/全身-含原稿.png) · [小尺寸对比](../../output/designs/ui/gambler-mask-20261227/横屏-含原稿.png) · [Gemini 资料包](../../output/designs/ui/gambler-mask-20261227/Gemini-面具重设计资料.zip) · [含提示词的线稿包](../../output/designs/ui/gambler-mask-20261227/藏筹-面具线稿及选稿页.zip)

**造型观察。** M1「缺月」从白瓷边缘挖去一大段圆弧，缩小时缺口仍然醒目。M2「错面」用两张错开的假面把表情分成两层，前面眼缝收窄，后面的一只眼在观察对手。M3「悬面」用兜帽里的黑影托住横向半面具，侧边垂一枚小钱，缩小时钱饰较弱。三款均为造型提案，不增加剧情或玩法。

**检查范围。** 头肩和全身分别绘制，线条和细部略有区别。按 `assets/game/presentation/ui/CampClassSelection.ts` 的比例估算，844 × 390 窗口中立绘框高约 335 像素，去白边后的人物约高 318 至 319 像素。离线检查七种窗口、三种视图和是否并排显示原稿共 42 种布局，以及多选、取消和复制选择。未替换游戏和工坊中的资源。
