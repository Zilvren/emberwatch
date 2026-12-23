# The end 美术验收手册

2026-12-22 · 供新稿、返修和接入复核。画法以[现行美术规范](art-bible.md)为准，配置见[生产规格](production-asset-spec.md)，旧方案查[决策记录](art-decision-log.md)。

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

新区域按下表交付一组对应画面。星辉高台的自然环境画法已确认，横屏地图已接入，战场取景单独评审。

| 项目 | M3 示例 | 验收动作 |
| --- | --- | --- |
| 位置与地貌 | [俯视原画](ui/map-redesign/fine-v1/m3-clean.jpg)与[越肩试配](../../output/designs/ui/battle-star-terrace/map-to-battle.jpg) | 收起界面后，能以环台、岩壁、林线或湖口辨认同一地点。尺度随镜头改变 |
| 光色与空气 | 灰绿草甸、青灰断岩、蓝灰湖雾，中心草地受光、外围林线收暗 | 指出光向，检查阴影和接地。保持远近层次，避免 EF3 火盆反光进入草地 |
| 取景 | [四版纯背景](../../output/designs/ui/battle-star-terrace/overview-art.jpg) / [双怪](../../output/designs/ui/battle-star-terrace/overview-battle.jpg) / [首领](../../output/designs/ui/battle-star-terrace/overview-boss.jpg) / [旧竖屏记录](../../output/designs/ui/battle-star-terrace/overview-phone.jpg) | 排查门框、岩台亮边和攻击提示重合，目标区和手牌不相互遮挡。失去识别地标时另审裁切 |
| 同区扩展 | 事件、休息点与道具沿用同一地标、材料、光向和环境色 | 并排看地图、战斗及内页，确认切换后仍像同一区域。没有确认的地点不写成已建关卡 |

### 地图 UI 的验收场景

- 在[带节点全图](../../output/designs/ui/map-redesign/fine-v1/m3-overview.png)和[局部](../../output/designs/ui/map-redesign/fine-v1/m3-local.png)分别指认自己、下一步、已走段、出口、威胁来源。用相同路径对照直线分段与珠点。观察路线是否误穿水面、压住图标或连接错误节点。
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
| [投骰与抽牌](../../output/designs/ui/starting-relic/turn-die.mp4) | 同一回合开场同时投骰与发牌，声音随接触和飞行，黑色花色居中揭晓。连续相同花色仍有一次投骰。同回合刷新、读档不重复，减少动态后恢复音乐与输入 |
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

**接入。** 顶栏 B 已选。战斗场景由 `assets/game/presentation/ui/StatusBarBattle.ts` 读取 `assets/game/core/content/battle-hud.json` 的 `topFade`，原有图标和热区不动。Web Desktop 构建、资源检查、类型检查与战斗窗口和越肩布局的 15 项测试通过。构建后从根目录运行 `node docs/designs/ui/battle-2d-review/capture.cjs`，固定十张样牌，保留真实场景和原白模。1440 × 900 和 844 × 390 下星空延伸至上缘，右上图标可辨。仅检查该夜景，未做手机真机、明亮场景或全流程测试。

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

**The end · 已接入，重绘细节待用户验收。** [无损底图](../../art-source/ashen-labyrinth/route-map/terrace-m3-4k.png)沿用 M3 的两处湖岸与中央岩台构图，局部草叶、树冠和岩层经过补画。见[生产规格](production-asset-spec.md)、[加载逻辑](../../assets/game/presentation/map/TerraceArt.ts)和[资源配置](../../assets/game/core/content/terrace.json)。原始 M3 与上一次采样优化的截图均保留。

[180% 同位置对照](ui/terrace-4k/index.html) · [连续迷雾](ui/terrace-4k/overview.jpg) · [全开雾检查](../../output/designs/ui/terrace-4k/revealed.jpg) · [模拟手机横屏](../../output/designs/ui/terrace-4k/phone.jpg)

**观察。** 在种子 17、1440 × 900、180% 的相同镜头下，比较已启用原放大优化的 1344 × 756 版本与新图。左侧林缘、营火旁岩脊和草坡的细节可辨，路线与节点未移位。全揭示为隔离状态，首领在中央台地，两处湖面没有被路线穿过。高价值区保留淡红雾。

**技术检查。** Web Desktop 构建、类型与资源检查及 15 项地图测试通过。导出包 JPG 与运行资源逐字节一致，Chrome 读到 3840 × 2160 的 GPU 纹理与 12 级 mipmap。核对营地出发、缩放、拖动、开门、地图点选和 844 × 390 模拟触控。模拟纹理上限 2048 时地图仅请求原图并载入 1344 × 756。相同模拟下既有技能树全景图宽 2172，触发独立的尺寸超限报错。未做手机真机或全流程回归。
