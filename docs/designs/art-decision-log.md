# The end 美术决策与历史记录

## 2026-12-30 · 卡牌悬停说明选稿

原版文字偏小，暗色字影叠在细笔画上。对比 A 独立底板、B 合页和 C 分栏，另试过以物件为轮廓的底图。用户最终选择 A「每条独立，上下分开」。保留原手牌纸面质感与每条状态的归属，物件试稿未进入游戏。查看[四图对照](../../output/verification/tooltip-review/raw.png)与[实机验收](art-validation.md#card-hover-notes)。

## 2026-12-30 · 筹码动效选稿

从单枚轻落、侧入双落和翻叠改为从正上方掉落。用户选定 03 高位直落，随后明确经过血条时必须完整可见，故正式版取消试稿里从血条背后穿过的处理。大额收益曾试配最多两枚和分档最多五枚。用户选择按实得数量逐一落下，数量越多播放越久，仅数字先快后慢。正式版见[实机验收](art-validation.md)。

## 2026-12-29 · 染色选择与顺势流染

用户先保留 A「墨迹浸染」方向，在 A0 原版、A1 纸纹洇染、A2 顺势流染、A3 回墨落印的同牌对照中选定 [A2](ui/dye-effects/README.md) 接入正式战斗。保留插画明暗引导的墨缘、短墨线和回落换印，回弹向上避开牌名。回拨和染色选花色沿用 B 翻卷纸片。选取染色或保留目标在原手牌完成。2026-12-30 用户确认按目标花色染色，保留《墨染》插画的紫墨。原方片与红桃在暗处过于相似，用户从原稿、暖橙、琥珀三档中选定方片 B 暖橙，其余花色和时序不变。确认前进与染色的「取消」撤回整张牌，可改出其他牌。

## 2026-12-29 · 花色牌跟随手牌

保留 B 浅弧稿的单押、双押和反选操作，撤下居中的象牙牌列。玩家要求原手牌先收成一叠，临时换出同模板花色牌，去掉费用与帘布。修正了左侧选中牌被右邻覆盖的问题。大釉面稿存在玻璃感，浅刻稿过于平面。沿用深蓝、酒红绸纹和较小的主图比例，对照 A 侧转筹码、B 翻卷纸片、C 离纸墨迹。玩家选定 B，保留细微卷边、浅色背面与纸纹。见[实机与对照](ui/suit-picker/README.md)。

## 2026-12-29 · 浅金四面骰

**手牌自动字号 B（2026-12-29）。** 用户确认短句放大、长句收小，魔术师手牌的一至四行采用 14、13、12、11 号上限。四行保留原本 11 号的可读性。`SuitFace.ts` 按实际行数和最长行统一计算正文及消耗行字号。

用户确认《封盘》改为四花齐亮时抵挡下一次扣血。为让合拢时也能判断四花进度，选用 01 柔亮。保留 02 展开补光，四花齐亮才启用整骰光晕。01 至 03 的试配差异见 `ui/magician-readout/README.md`。

用户取消骰面锁定的专属标识与解除动画。方案未接入，保留《清一色》的现有规则。战斗骰见 `MagicianReadout.ts`。

同日用户选定 02 中亮。只给展开动作补光，保留合拢、拖动和抛骰的原亮度。已将卡牌中央骰身从分隔图中拆出，同一花色在遗物和手牌共用一个原生图块。亮起时只覆盖刻印。

The end · 用户确认低反光浅金和单击展开。四个三角骰面沿折痕摊成横向平行四边形。掷骰前合拢，原地抛落后保持合拢，取代大型三角网与屏幕中央试掷。当前花色单独呼吸，集齐四花后同步渐亮。实现见 MagicianReadout.ts、BattleDiePose.ts 和 tools/author-magician-readout.cjs。

2026-12-22 整理 · 仅供追溯。执行时查[现行美术规范](art-bible.md)，制作查[生产规格](production-asset-spec.md)，复核查[验收方法与记录](art-validation.md)。

此处按原文保留选择理由、淘汰方案、试配参数和当时的验证结果。下文中的「已选」「待选」「当前」只描述记录当日。原实机链接里的“00”随评审批次变化。部分历史工程路径可能已经撤下，勿用旧文案、测试数字或早期人物覆盖现行决定。

## 变更索引

2026-12-27 · The end 魔术师。用户选定[第二轮](art-validation.md#gambler-inspiration)中 D 的身形和气质与 F 的面具设计。[组合稿](art-validation.md#gambler-d-f)以 D 侧身回望、腰后藏筹作为对照姿态，F 抬手扶面具的动作没有一并采用。面具开合试稿仅供比较。

2026-12-27 · The end 魔术师。用户认为[散局组合](art-validation.md#gambler-afterhours)放进游戏仍有违和感，提出面具或头套，随后明确做类人角色，以《杀戮尖塔》为感觉参照。人类面部 01 和四足试画均停在前一阶段。当前先审[三套线稿](art-validation.md#gambler-humanoid-ink)，此前的临时试色和选人页试放不作为造型确认。

2026-12-27 · The end 青年赌徒。用户从[J 至 O](art-validation.md#gambler-human-wardrobe)中选定 J「散局」整套，单独点名 J 的腰间礼服、L 的钱币披巾和 O 的腰间骰盅。见[合并后的黑白试稿](art-validation.md#gambler-afterhours)。本次确定的是服装构成，单人稿采用的长度与挂点尚未确认。

2026-12-27 · The end 血条受击。原版会先刷新生命，随后合计飘字。用户比较即时扣血、延迟残影、冲击与残影后选择 C。沿用 C2 无框血条，加入逐击变化、短残影、破甲碎片与末击回弹。同时确认手牌只在明确指向敌人时应用该目标的状态修正。见[实机记录](art-validation.md#vital-motion)。

2026-12-27 · The end 青年赌徒。用户澄清参考维克托时不希望主角看起来像机械人。[上一轮](art-validation.md#gambler-wardrobe)中用机械关节改变身体轮廓的思路停用。保留 01 的脸，改从个人穿衣习惯和随身物件探索。见[六套新稿](art-validation.md#gambler-human-wardrobe)，均待选。

2026-12-27 · The end 战斗生命与状态。首轮对照原版、A 精修原版、B 暗石细框和 C 无框悬浮。用户要求去掉虚弱与易伤背后的圆圈，认为边框过多，偏好 C 的布局。第二轮以 C 为参照，比较 C1 去边、C2 收细和 C3 并排。当前先用 C2。保留生命线左侧独立护盾与下方左对齐图标，避免用装饰承载层数。见[选稿与接入](art-validation.md#battle-vitals-c2)。

2026-12-27 · The end 青年赌徒。用户选择[首轮黑白稿](art-validation.md#gambler-lineup-ink)中 01 的脸，同时明确六个动作均不采用。该选择只针对面部。后续动作单独评审，见[新动作对照](art-validation.md#gambler-gestures)。

2026-12-27 · The end 青年赌徒选人立绘。本轮整体未获认可。用户在对照中指出 01「扣袖·昂首」，随后要求专属背景与人物画成一体，并给人物增加少量手绘感。华丽会客厅过于繁复，墙面与桌角过简。木窗牌室稿之后，用户明确指出人物在内的整体画面有「AI 味」，与游戏画风不符。以上人物与场景均不作为后续画风基准。保留[人物气质方向](art-bible.md#magician)，未替换 `assets/game/presentation/ui/CampClassSelection.ts` 使用的正式资源。

2026-12-27 · The end 高原遗物。用户要求重画全部九件，保留高原拾得物题材。旧遗物画法与纹理密集的试稿均已撤下。物件按《防御》《稳守》的大色面和切光绘制。宝箱按用户后续决定回到地图节点画法，钴蓝卡牌式箱体仅作历史对照。运行资源分别见 `relic-objects.plist` 和 `terrace.json`。现行依据见[高原拾得物与遗物宝箱](art-bible.md#plateau-relics)。

2026-12-27 · 结束回合最终改选首轮 02「弧形金托」。01 单向轮廓和 03 双线曾合并为三档，C 短暂选用后被 02 取代。[双线对照](../../output/designs/ui/end-turn/hybrid/comparison.png)仅供追溯。正式按钮保留圆弧下托，和职业能量颜色分开。见[正式复核](art-validation.md#turn-arc)。

2026-12-26 · 用户要求体力去掉火焰意象，选用 [01 青蓝圆槽](art-validation.md#stamina-seal)。先前的火焰徽章、火盆、含火种晶体均淘汰。选稿对照里 02 为切角石牌，03 为手牌签。三款只借鉴其他游戏的信息安排，原画和字形使用本项目资源。01 的主读数保留在左下，牌角同步使用同款小圆槽，物资重量仍用铜环。

2026-12-26 · 用户指出两枚战斗牌堆图标占面过小、黑底显空，随后指定底色对照中的 3「青石」。将剑身加宽，保留草图的左右构图、上方两片碎钢与直角断裂。底纹覆盖计数区，两侧共用。见[青石牌堆实机](art-validation.md#pile-bluestone)。

2026-12-26 · 用户将弃牌堆从盾改为断剑，抽牌堆保留完整剑。最初试画中剑脊与握柄错轴，改用同一份矢量轮廓。用户要求断面张开至少 90°、拉开距离并在中间保留少量碎片，又用草图明确持柄段靠左、断尖向右下斜落，两片碎钢位于两断口上方。早期右上和靠近下缘的试配由这张草图取代。布局依据已明确，当前配色和成品等待实机审看。全职业卡背继续采用 A。见[实机核对](art-validation.md#pile-swords)。

2026-12-26 · 用户指定[单色主形对照](art-validation.md#single-motifs)左侧 A「双头方尖碑」先用于全职业。保留 A 的腰部双切口和原配色。A1、A2、A3 及掀帘火焰重绘均为备选。未采用数字角标，见[实机核对](art-validation.md#obelisk-live)。

2026-12-26 · 用户明确通用卡背只需要一个图案，并以小尺寸下像子弹的简洁轮廓说明复杂度。撤下旋转拼块与满版蔓纹的做法。保留全职业共用、哑光、易辨识和双头对称的方向。单一纵向剪影仅作[简洁度试稿](art-validation.md#single-mark)，未确认图案，未改正式资源。

2026-12-26 · 归客战斗背影仍未定稿。用户认为[试配 C「抢步」](art-validation.md#guest-back-battle)缺乏战斗姿态，也否定了随后左手握拳、右手夹牌的姿势。撤回对 C 的推荐。两次反馈针对动作，未确认其余候选。`assets/game/presentation/actors/ShoulderComposition.ts` 的机位和正式白模未变。

2026-12-26 · 用户要求删除当前骰子滚动动画，准备重新设计。撤下 12 月 22 日的中央翻滚、花色揭晓、四次触地和临时压低配乐，取消动画对输入的等待。遗物栏沿用四面静态图标。此前的投骰动图与录屏作历史留档，当前效果见[实机核对](art-validation.md#static-die)。

2026-12-26 · 通用卡背按 A「双头对称」和 D「正负形错觉」结合的方向讨论。用户明确淘汰 01 藏牌、02 翼间星与 03 回廊，三稿均不沿用。第二轮只比较图形关系，未授权调整牌堆或计数位置，见[无提示对照](ui/card-backs/README.md#counterforms)。

2026-12-26 · 用户确认手牌属于玩家，只有魔术师能够接触玩家手里的牌，所有职业共用同一款卡背。后续用户澄清卡背不应是一幅窗帘，撤下此前将窗帘铺满牌背的画稿。保留定稿的正面帘布。具体背纹尚未选定，见[历史试配](art-validation.md#card-backs-curtain-archive)。

2026-12-26 · 用户提交全部 61 项选择。按[确认清单](art-bible.md#suit-release)替换此前未定稿的卡内画，保留已确认的 15 张。早期选稿页中的速览为建议搭配，补绘的 14-C、43-C 保留作缩放检查，均未选用。按正式图集复核时仍需观察密集手牌中 20-A 的筹码和 43-B 靠近帘布的残影。见[整套接入](art-validation.md#suit-release)。

2026-12-26 · 用户将星辉高台横屏节点由 C「山野地标」改选为 B「手绘信物」，九类图标和图例同步切换，保留标准短划虚线。选稿以[本次接入](art-validation.md#terrace-tokens)为准。保留[初次对照](art-validation.md#terrace-landmarks)与[此前 C 版实机](art-validation.md#terrace-landmarks-live)供追溯。

2026-12-26 · 星辉高台仍为同一层。用户指出六张俯视候选的地形过于相似，随后明确暂停新图，只补现有高原的其他战场。保留 M3 原底图、60 格路线和之前的三处战场。将[先前试配](ui/terrace-atlas/README.md)中的六张地面取景接入对应位置，台顶使用改善后排落脚的修订稿。具体分区和微风强度由本次制作确定，最终观感待验收。见[实机记录](art-validation.md#highland-battles)。

2026-12-26 · 四面骰《稳守》选用新一轮 C「三折纸壁」。原第三批 A 组的 D「弧盾断矛」和《防御》都突出钴蓝盾面、银边与四角盾心，用户反馈手牌过于相似。保留《防御》，让纸张折成的壁面承受长矛。原 D 对应[本轮对照](../../output/designs/ui/steady-guard/compare.png)的 00，另三种候选未采用。见[验收记录](art-validation.md#steady-guard)。

2026-12-25 · 门外营地主界面最终选定 B「月轮」。A「叠门」保留纯石门，C「引路」在地面增加金线和圆盘，均只作[方案对照](../../output/designs/ui/camp-renewal/comparison.jpg)。B 在保持开阔通道的同时，以断环集中视线。横屏昼夜已接入，详见[验证](art-validation.md#camp-meridian)。

2026-12-24 · 用户认为战斗操作区第一轮的星印、星轨、鸦羽三套方案均与画风不符，三套撤出候选。复盘发现粗亮轮廓、多层徽饰和重复的体力刻度抢过了手牌。第二轮保留叠牌、单焰读数和细线暗石按钮，改画石阶、林门、湖月三组。见[战斗操作区试配](art-validation.md#battle-actions)。本轮尚未选稿。

2026-12-24 · 用户确认保留 B 断崖草甸与 C 星辉湖岸，按地形接入。A01 继续作为自然战场画风基准和默认底图，取景跟随节点位置。两处湖岸与断崖岩坡的边界按 M3 底图手工标定。详见[节点取景验证](art-validation.md#terrace-terrain)。

2026-12-23 · 用户选定 [A01 林间空地](../../assets/resources/art/shoulder/surface.png) 为星辉高台地表战场。保留手绘原稿的树冠、草叶和月光。A02、A03、A+、断崖与湖岸作为[取景和画法对照](ui/terrace-close/index.html)留档。EF3 转作建筑参照，详见[接入验证](art-validation.md#pine-hollow)。

2026-12-23 · 第三批 A 组。用户选择[推荐组合](../../output/designs/ui/card-wave3a-d/recommended.jpg)。03、04 采用 E，分别让绸带切点避开帘尾和加强影刃。05 保留原 B 的扭转与裂口，D / E 对照中的 00 对应这张原 B。其余三张选 D。端内画面见[验收手册](art-validation.md#stage-live)。

2026-12-22 · 35 双面王牌。B × E 的 [02「浮现」](../../output/designs/ui/joker-be/art/35-02.png)确定揭面和暗部第三张脸，黑白试色中的 00 对应这张旧紫色原稿。用户随后选定 [03「暗红帽褶」](ui/joker-noir/art/双面王牌-黑白暗红.png)，替换配色并保留构图。

2026-12-22 · 35 双面王牌。先前的[铰接剑盾牌](../../output/designs/ui/card-wave2/art/35-A.png)和剑投盾影构思用于说明攻防选择。用户明确插画无需参考攻防，故停止沿用这两种构图。新一轮围绕小丑双面性试绘，未选定版本。

| 主题 | 后来确定的方向 | 旧记录的使用边界 |
| --- | --- | --- |
| 画风与场景 | A 靛蓝月光、M3 星辉高台、EF3 单门回纹 | 墨线稿、配色试验及早期营地构图仅供比较 |
| 战斗与 HUD | 01B 受光、03B 错层、04A 细线 | 评审时的组合推荐及原位数据不能替代实际选稿 |
| 模板与职业标记 | 帘形定稿、R3 / P5 / 03 深刻实心 | M1 小菱形、空骰面、旧姿势、镂空花色仅用于比较 |
| 主角与怪物 | 保留白模，正式造型另审 | 执灯人旧衣色、旧立绘和骨骼只记录旧版本 |

## 2026-12-22 · 规范整理

撤出原规范中穿插的过程记录和旧版折叠日志，保留同目录相对链接。新增的描边、明度和卡内插画规则供新稿执行；试绘卡未通过验收。M3 的取景与节点方案仍待选择。技术参数由原生配置维护，后续验证写入验收记录。

### 星辉高台取景与试配

- **星辉高台战场 · 2026-12-22 · 取景待选。** [原地图与战场](../../output/designs/ui/battle-star-terrace/map-to-battle.jpg) · [互动评审](ui/battle-star-terrace/index.html) · [四版原画](../../output/designs/ui/battle-star-terrace/overview-art.jpg)。以已确认的 M3 地图为环境基准，从肩高平视草甸。A 近岩草甸突出近处断岩，B 星河谷口把湖口留在中部，C 环台湖岸完整展现地图中心的层叠岩台。D 高台远眺综合 B、C，岩台左移、林线压暗，优先推荐。四张原画均为 1672 × 941 独立无人物、无界面 PNG。
- **战斗试配。** [双怪](../../output/designs/ui/battle-star-terrace/overview-battle.jpg) · [首领](../../output/designs/ui/battle-star-terrace/overview-boss.jpg) · [竖屏](../../output/designs/ui/battle-star-terrace/overview-phone.jpg)。运行 `node docs/designs/ui/battle-star-terrace/capture.cjs` 在独立 Web Desktop 会话暂停相同阵容，按 `ShoulderBattle.ts` 的取景规则只切换背景，移除 EF3 专用墙体与火光材质。保留白模、01B 受光、03B 站位及 04A 界面。C 的高台亮边接近双怪头部，D 在 390 × 844 下裁掉部分左侧岩台。候选图未覆盖 EF3，未修改正式地图、战斗规则或白模。

### 战斗画风、界面与投骰

**2026-12-22 · A 靛蓝月光，画风方向已选，地表环境已接入。** 玩家选定[干净赛璐璐 A](ui/battle-04a/study-a.png)，并要求暂不改白模。保留 EF3 的单门回纹、星河、空气透视、03B 站位、04A 细线和原卡面。地表以靛蓝墙面衬托中景，浅蓝月光在石地形成两层柔边明暗面，暖光集中在火盆和短距离反射。仅调整场景受光。角色与怪物保持白模和 01B 原有受光、接触阴影及动作，概念稿里的人物造型与卡牌简图不作为本次资产变更。

参数位于 `assets/config/presentation/shoulder-lighting.json` 的 `surface.moonlight`，`ShoulderLighting.ts` 仅为 room 传值，由 `assets/resources/art/shoulder/surface-light.effect` 的场景分支使用。Web Desktop 复核单怪、双怪、首领、精英、飞行敌人、掷骰、选敌与竖屏，确认角色与怪物保持 0.73 受光，新增月光通道为零。构建、架构及 43 项定向测试通过。[实机前后对照](ui/battle-cel/index.html) · [双怪](ui/battle-cel/pair.png) · [手机](../../output/designs/ui/battle-cel/phone.png)。

**同期探索，留档。** 玩家喜欢[《口袋传奇》](https://store.steampowered.com/app/3129790/Pocket_Legend/?l=schinese)的整屏明暗分区与配色。[前期 A 与 B](ui/battle-04a/index.html)中已选择 A。另参考[《哈迪斯》美术访谈](https://mcvuk.com/business-news/behind-the-art-of-hades-we-value-artistic-integrity-and-excellence-in-artistic-craft-at-supergiant-however-were-first-and-foremost-a-game-design-lead-team/)的墨线与色彩设计，以项目自有战场绘制[三档墨线研究](ui/battle-ink/index.html)，通过 `docs/designs/ui/battle-ink/capture.cjs` 在独立会话叠加实际界面。H1 至 H3 为未采用的静帧研究，未接入游戏。

**2026-12-22 · 战斗美术第四步，04A 细线已确认并接入。** 六组部件均采用 04A，护盾与血条使用细切边，双剑无硬底板，原火焰加细边，不增加能量刻度，结束回合与顶栏保留细线和暖象牙色。保留 EF3、03B 和定稿手牌。见[实机](../../output/designs/ui/battle-04a/pair.png)、[出牌后](ui/battle-04a/spent.png)、[耗尽能量](../../output/designs/ui/battle-04a/empty.png)、[下一回合](../../output/designs/ui/battle-04a/next.png)、[手机竖屏](../../output/designs/ui/battle-04a/phone.png)及[历史评审](../../output/designs/ui/battle-hud/compare.png)。

显式运行 `node tools/author-battle-hud.cjs` 从 `docs/designs/ui/battle-hud/metal.js` 的 04A 矢量稿烘焙 `assets/resources/art/battle-hud.png`，布局数据保存在 `assets/config/presentation/battle-hud.json`。游戏通过 `BattleHudArt.ts`、`BattleControls.ts`、`UIProgress.ts`、`EnemyIntent.ts` 和 `StatusBarBattle.ts` 显示。Web Desktop 已核对双怪、单怪、首领、禁用与悬停、血量变化、能量耗尽与恢复、窄屏和经典战斗启动。种子 17 连打三次探路犬，血量依次为 28、22、16、10，回合交接后主角 56/64。构建与架构检查通过，43 项定向测试通过。

**2026-12-22 · 战斗美术第三步，03B 已确认并接入。** 玩家选择 03B 错层站位、缩小普通怪物、去掉位置字样。怪物头顶显示意图，脚下居中显示名称和血量，双怪状态提示直接用怪物名。保留原有混合编组、数值和选敌规则。[实机双怪](ui/battle-03b/pair.png) · [中央掷骰](../../output/designs/ui/battle-03b/roll.png) · [单怪](../../output/designs/ui/battle-03b/single.png) · [首领](../../output/designs/ui/battle-03b/boss.png) · [窄屏](../../output/designs/ui/battle-03b/medium.png) · [手机](../../output/designs/ui/battle-03b/phone.png) · [原布局评审](ui/battle-layout/index.html)。

`assets/config/presentation/shoulder-composition.json` 保存 03B 参考锚点和显示比例。`ShoulderComposition.ts` 为抬牌、瞄准和脚下血条留出空间，实际站位会适当上提。普通怪物横屏按适配尺寸的 90% 显示，随竖屏比例逐渐增至 98%，点击区域按缩小前的适配尺寸保留，精英和首领不应用普通怪物缩放。名称与蚀血状态由 `TideBattleLayout.ts` 和 `GameRenderer.ts` 显示。Web Desktop 在 1440 × 900、1024 × 768、390 × 844 下核对显示和选敌框，种子 17 实际选中探路犬后由 28 降至 22，薄壳螺保持 26。布局、投骰、手牌动作与编辑器 35 项检查通过。

**2026-12-22 · 战斗美术第二步，EF3 已确认并接入。** 按玩家最后指定的 EF3 采用单门与连续浅浮雕，保留蓝灰夜色、星带和 01B 受光。地表战斗与地表奖励沿用共享底图 `assets/resources/art/shoulder/surface.png`，素材与[EF3 原画](ui/battle-slate-fusion/room-EF3.png)相同。仅在战斗的 `surface-light.effect` 中按背景贴图坐标将回纹区域局部对比保留至 0.74，远处空气透视强度设为 0.34，集中在消失点和远墙根部。参数由 `shoulder-lighting.json` 和 `ShoulderLighting.ts` 管理。未变更地下场景。Web Desktop 构建及架构检查通过，肩视布局、四面骰与手牌动作 24 项检查通过。[定稿单怪](../../output/designs/ui/battle-layout/00-single.png) · [定稿双怪](../../output/designs/ui/battle-layout/00-pair.png) · [历次组合稿](ui/battle-slate-fusion/index.html)。

**2026-12-22 · 战斗美术第二步，蓝灰石墙与星空，初稿。** 玩家不喜欢斑驳的铜褐色，提供了 Gemini 地图概念图作为审美参考。原 02A 至 02C 的[色彩试稿](ui/battle-paint/index.html)留档。手牌边框沿用现有材质。场景试用大块蓝灰石面、沿门楣与柱头走向的细嵌线、渐隐的墙脚和疏密有别的星空。参考范围限于画风与建筑，未采用地图路线、玩法或地貌。

[同帧对比及纯背景切换](ui/battle-slate/index.html) · [四版总览](../../output/designs/ui/battle-slate/compare.png)。保留 [01B 当前实机](../../output/designs/ui/battle-slate/01B.png)。[02D 回纹](../../output/designs/ui/battle-slate/02D.png)保留原迷宫浮雕，清理石面杂色。[02E 折角](../../output/designs/ui/battle-slate/02E.png)试用参考图的折角门框、柱头嵌线与星带。[02F 远墙](../../output/designs/ui/battle-slate/02F.png)收为单门，以层叠远墙和低雾表现纵深。评审建议优先看 02E，远处可减少重复门洞，借用 02F 的低雾。成稿未定。

三张均为独立重绘，建筑比例、地平线及火盆位置有小幅差异。运行 `node docs/designs/ui/battle-light/capture.cjs --slate`，在 Web Desktop 种子 1 第二回合暂停后的同一帧替换底图。白模、受光强度 0.73、手牌和 HUD 保持一致，切换、拖动与背景单看已核对。正式游戏仍使用 01B。

**2026-12-22 · 战斗美术第一步，01B 已确认并接入地表战斗。** [原受光对照](ui/battle-light/index.html) · [双怪实机](../../output/designs/ui/battle-light/light-pair.png) · [中央掷骰](../../output/designs/ui/battle-light/light-pair-roll.png)。以白模明度和轮廓近似冷暖受光，保留白模贴图。环境光强度为 0.73。地面怪物使用外层软影和贴地窄影，悬空怪物沿用悬空影。地下场景维持原有受光。配置在 `assets/config/presentation/shoulder-lighting.json`，材质为 `assets/resources/art/shoulder/surface-light.effect`。由 `ShoulderBattle.ts`、`ShoulderLighting.ts`、`WhiteboxActor.ts` 装配和复用。

Web Desktop 验证了地表单敌、双敌、首回合投骰及窗口缩放。种子 1 薄壳螺第二回合手牌归位的实机与上轮 01B 对照，单通道差异上限 2/255。另在渲染层模拟切换地表及地下，确认材质撤下和恢复。双敌时中央骰子会短暂覆盖前排怪物面部，下一轮构图评审保留中央落点，检查前排站位。

**2026-12-22 · 回合前投骰。** 四面骰在屏幕正中央短暂蓄力、原地上抛，触地后逐步减速，在 P5 停稳。花色从凹刻位置向屏幕正中放大、转正，以黑色实心图案短暂显现并淡出，切边试用窄幅中性反光。抽牌与投骰同时起动，遗物图标保持原位，停稳后更新花色。四次触地声随回弹逐次减轻，配乐在停稳时短暂淡出，揭晓时恢复。动作与声音已接入，节奏及听感待玩家确认。[有声实机](../../output/designs/ui/starting-relic/turn-die.mp4) · [实机动图](../../output/designs/ui/starting-relic/turn-die.gif) · [四种花色](../../output/designs/ui/starting-relic/turn-suits.png) · [遗物规则与验收](four-suit-starting-relic.md)。

**2026-12-21 · 四面骰职业出生遗物。** 玩家确认将当前带花色的四面骰作为该职业固有遗物。遗物图标直接从 A／R3／P5 实心深刻模型渲染，四个正面花色共用同一三维形体与铜质照明。战斗遗物栏显示当前真实骰面。详见[职业出生遗物](four-suit-starting-relic.md)。

### 手牌、四面骰与全局界面

**2026-12-21 · 卡牌清晰度。** 玩家确认采用第二种文字显示方案。牌面可见文案按 2 倍字号、行高和文字框像素绘制，再以 0.5 倍局部比例显示。牌名、费用、类型、主次效果和物资牌文案维持定稿的实际排版。卡框、插画、帘布和牌底采用线性采样与 Mipmap，随手牌缩放取得连续的纹理细节。抽牌、出牌、悬停期间复用原生纹理，以正常的运动节奏验证流畅度。已接入 Pink/Cocos。

**2026-12-21 · 四面骰亮度、位置及尺寸试配。** P5 角度下用户要求常态和触发使用相同的 00 原稿铜面受光，满足牌自身前置条件且可打出时，暖白光集中于当前正面花色的凹刻区域。试用 02 标准发光宽度。四种花色共用同一光色，无花色采用 00 原稿。骰子底缘在 224 × 340 母版中比原位置下移 4 个像素，沿此挂点等比例放大约 10%。[局部发光对照](../../output/designs/ui/hand-hd/d4/solid/light/glow-only-compare.png) · [位置对照](../../output/designs/ui/hand-hd/d4/solid/light/00-03-position.png) · [尺寸对照](../../output/designs/ui/hand-hd/d4/solid/light/00-03-size.png)。

**2026-12-21 · 四面骰顶光试配。** 用户提出原铜面顶光过亮。以 P5、03 深刻实心为基准，分别将上方主光及对应反射减弱 8%、16%、24%，当前试用中档 02。常态与触发共用该铜面照明，花色发光保持当前参数。[顶光递进对照](../../output/designs/ui/hand-hd/d4/solid/light/top-light-compare.png) · [五种骰面效果](../../output/designs/ui/hand-hd/d4/solid/light/top-light-faces.png)。

**2026-12-21 · 花色实心凹刻已选。** 按用户要求，以 B1 花色轮廓为边界，将整个符号内部凹刻入铜面，使用同一材质的氧化暗色槽底与受光内壁。用户选定 03 深刻实心，P5 的四种花色统一使用该深度。个人前置满足时，正面实心刻面亮起暖白光。[凹刻深度对照](../../output/designs/ui/hand-hd/d4/solid/light/solid-engraving-compare.png) · [四种花色效果](../../output/designs/ui/hand-hd/d4/solid/light/solid-engraving-faces.png)。

**2026-12-21 · 四面刻印已选。** 无花色骰子的四面均刻问号，正面使用正常阅读方向，其余三个面分别倒置并朝向不同顶角。有花色骰子的四面各压印一次黑桃、方片、梅花、红桃，正面对应卡牌当前花色，其他三面按同一四面体转向呈现。按用户要求在 03 原宽刻的基础上加宽，现试用 04 刻纹，扩大凹槽及深色槽底以适配小尺寸手牌。[四面刻印](../../output/designs/ui/hand-hd/d4/solid/light/all-faces.png) · [问号加宽和朝向对照](../../output/designs/ui/hand-hd/d4/solid/light/question-wide-faces.png)。

**2026-12-21 · 四面骰 P5 摆放角度。** 依据用户在旋转预览中给出的红桃截图拟合 R3 模型视角，采用 yaw=-25.77°、pitch=-29.33°、roll=14°。正面舒展，底部露出另一面花色。五种骰面及触发状态统一采用 P5。见[截图复现](../../output/designs/ui/hand-hd/d4/solid/light/pose-p5-match.png)及[P5 各骰面的现行发光对照](../../output/designs/ui/hand-hd/d4/solid/light/glow-only-faces.png)。

**2026-12-21 · 帘布尺寸已选。** 用户选择右侧约缩小 18% 的方案。四种帘布统一采用约 82% 的原尺寸，以费用徽章下方的顶部挂点向上收短尾部，同时等比收窄。沿用定稿帘形、灰布纹理和稀有度表现。[三档对照](../../output/designs/ui/hand-hd/curtain-scale.png) · [实机单卡](../../output/designs/ui/hand-hd/curtain-game-card.png)。

**2026-12-20 · 战斗手牌与职业骰面。** 四面骰职业已选 A 和 R3，花色压入铜制骰面，空骰面表达无花色，自身前置条件满足时提亮。P2 姿势暂用于游戏。按用户给出的参考图露出高度与《杀戮尖塔 2》摆法重构低位圆弧扇面：移除收拢态卡面内部上移压缩，保持定稿模板完整插画、帘布与文字比例，加强中间牌弧度并常驻展示牌名、类型与效果说明，悬停时整牌抬升摆正并向两侧推开邻牌。参见 [R3 模型](ui/hand-hd/d4/solid/README.md) 与 [十张手牌实机](../../output/designs/ui/battle-hand/current/hand-10.png)。

**2026-12-20 · 高清手牌模板评审。** 用户已选 B 档镂空花色（B1）。四种花色共用 15 像素的旧铜轮廓，替换分隔线中央原菱形。无花色且没有前置效果的牌及物资改为贯通铜线，不留空菱形。前置效果按职业定形。四面骰职业用旧铜四面体，有前置时才显示，满足时提亮铜棱。花色保持独立。见[三种挂点](../../output/designs/ui/hand-hd/d4/positions.png)和[满手对照](../../output/designs/ui/hand-hd/d4/fan.png)。保留定稿的四种帘形、费用识别、排版与原有尺寸。高清稿对照[整牌](../../output/designs/ui/hand-hd/compare.png)、[铜线细节](../../output/designs/ui/hand-hd/craft.png)和[交互评审](ui/hand-hd/index.html)。01 平磨细边、02 圆脊旧铜、03 双棱深槽待选。三稿均为评审素材，游戏运行时未更换。

**2026-12-20 · 全游戏 UI 统一对齐定稿手牌风格（已实装，待玩家试玩验收）。** 按用户要求先行统一全界面 UI 美术风格，以[定稿手牌模板](ui/hand-template-final.png)（黑曜暗石底 `#232127` / `#252328`、45° 内切角双层细古铜嵌线 `#A68B65` / `#D9BA82`、思源宋体暖象牙字 `#F4EBD9`）与战斗底栏「结束回合」为唯一基准：移除早期大块土黄平涂黑字按钮、发紫灰底面板、无衬线黑体及旧版浅灰紫石牌贴图（`field-tablet.png`、`turn-plaque.png`）；统一营地首页、地图探索与战斗三处顶栏为黑曜石楣双细铜线样式；统一主界面五处入口铭牌、入场选档、守门人商店、仓库、技能树返回与详情牌、奖励选牌、牌堆查阅、物资行囊、营火休整及设置/手册弹窗。详见[整页记录](ui/wasteland-page-redesign.md)。主界面场景底图配色仍可在此统一 UI 基础上继续挑选。

**2026-12-20 · 主界面整屏配色评审（待选）。** 锁定已确认的 `D1` 外墙、`1＋` 门高构图与整屏明度基准，保留现稿对照，出 `A 玄石旧铜`、`B 烟紫余烬`、`C 雾青星银`、`D 苍苔古碑`、`E 残暮灰金`、`F 墨曜赤铜` 六组整屏配色（含场景、方尖碑受光、顶栏与五个入口标牌常态/悬停色值）。见[配色总览](../../output/designs/ui/camp-palette/sheet.png)、[交互对照页](ui/camp-palette/index.html)与[整页记录](ui/wasteland-page-redesign.md)。尚未替换原生资源。

**2026-12-20 · 四面骰分支实装。** [营地](../../assets/ashen-labyrinth/interface/starlit-camp.png)以 D1 外墙和 1＋ 门高为准，星光外墙保持冷色，方尖碑照亮书、天平与箱包。[冷光对照](../../output/designs/ui/camp-oblique/cool-silver.png)供回看。触屏竖向、近方形及超宽画面分别有独立构图，见 `GateCampLayout` 与 `CampFraming`。战斗采用 C 越肩，主角和 30 种敌人均为原生二维无色白模。手牌模板保留既有帘形和稀有度，原花色、染色、当令和敌方警示分开标记。76 张功能插画与对应升级版共用。所有新画稿仍待玩家视觉验收。见[实装范围](four-suit-rebuild.md)。

### 初版范围和营地选稿

**正式执行 · 第一版 · 2026-12-17**

适用范围包括游戏内全部画面、动画、特效、图标、卡牌、插画，以及对外展示游戏内容的视觉素材。归档于 `viking://~/resources/projects/the-end/designs/art-bible.md`。

**功能决定表现形式。** 先写清玩家此刻要辨认什么、判断什么、执行什么，再决定形状、材质、色彩与运动。[手牌模板定稿](ui/hand-template-final.png)是全项目的首要设计参照。任何新画面都应能解释它从这套模板继承了什么，以及哪些选择由本画面的功能决定。

**2026-12-20 · 营地采用 D1 外墙与 1＋ 门高。** 用户选定[1＋ 白模](../../output/designs/ui/camp-oblique/door/h1b.png)的门洞比例。保留左上星空、简洁石边、门内转角和自发光方尖碑。参见[灰阶星空试光](../../output/designs/ui/camp-oblique/door/n1b.png)。入口比例已确认，试光和后续上色单独评审。战斗使用 C 版越肩构图，主角和怪物采用无色白模。

**2026-12-20 · 营地外墙选定 D1，门洞单独抬高。** 用户选择 [D1 外墙高度](../../output/designs/ui/camp-oblique/height/d1.png)，希望保留左上方的天空表现夜晚星空。外墙沿用这一高度，入口另行提高。维持简化石边、宽阶与发光方尖碑，不加火把。比较[门洞局部](../../output/designs/ui/camp-oblique/door/doors.png)和[星空下的营地](../../output/designs/ui/camp-oblique/door/night.png)时，先看门楣与内梁能否分清，再看日志、天平与箱包能否在夜里一眼找到。具体门高、星带、明暗及配色待选。下方各轮为过程记录。

**2026-12-20 · 营地以 D 石梁深廊为基础，高度待选。** 用户选定[原稿 D](../../output/designs/ui/camp-oblique/d.png)作为修改基础，要求再抬高迷宫、简化入口左墙折线，继续用无色白模比较。本轮保持门楣、门内转角、两段宽阶及发光方尖碑的位置，门左的双层折线试收为一道细石边。通过拉高门后的外墙调整建筑尺度，比较[三档高度](../../output/designs/ui/camp-oblique/height/height.png)及[墙面局部](../../output/designs/ui/camp-oblique/height/left-wall.png)。具体高度、石边和光色仍待选择，未接入游戏。

**2026-12-20 · 营地主界面重新构图，入口造型待选。** 本轮采用[用户提供的斜向布局](../../output/designs/ui/camp-oblique/reference.png)作为位置参考。左侧近景整备，向右上方进入迷宫。去掉火把与支架，让方尖碑本体柔和发光。优先用[四版白模](../../output/designs/ui/camp-oblique/compare.png)比较墙体轮廓、入口厚度和通道转折，暂缓上色。碑面的分枝、亮度和入口建筑仍在试画。先前正面营地的 02 布局、L3 门楣、02 悬牌及 P3＋G2 记录保留在下文，供回看当时的选择。新构图的具体做法见[营地评审](ui/wasteland-page-redesign.md)，暂未接入游戏。

**时间背景与环境设定（2026-12-18）。** 用户确认采用架空时间，迷宫入口外的营地及周边荒芜。门外营地不引入树木、草丛、藤蔓或画外植被投影，也不从荒芜推定沙漠、废土或具体灾变。左侧树形图案仍是技能入口的通用标记。其余世界观、年代与文明来源仍待设计。

**迷宫内部（2026-12-22，用户已确认）。** 迷宫内部是架空世界，环境题材开放。荒芜和植被限制仅适用于门外。[星辉高台节点示意](../../output/designs/ui/map-redesign/fine-v1/m3-overview.png)描绘的是迷宫内部，森林、草原、湖泊和露天高地均符合设定。地图与战斗场景可以按区域选择地貌、生态、光照和色彩。自然环境地图的画风按星辉高台执行，具体楼层、区域顺序与节点布局另定。相关地图表现见 `assets/game/presentation/map/RouteMap.ts`。

[营地 02 白模](ui/camp-whitebox/index.html#02)已确认空间布局。巨墙与近景物件的比例传达尺度，门前宽阶指明入口。后续可用墙体的错位、转折和遮挡表现迷宫的纵深。白模里的拱廊、星仪和工具仅作形体与功能参照，建筑由谁建造、营地为何存在等叙事问题留待设定。

**2026-12-17 · 迷宫外墙评审。** 用户否决 B 的密集折线墙体。后续不把迷宫路线铺满立面，不采用此前以 B 为主体的混合方案。原有 02 两段宽阶和开阔石坪继续作为布局基准。

**素墙试稿，待选。** [A 原稿与三种门洞深度](../../output/designs/ui/camp-facades/compare.png) · [切换白模](ui/camp-facades/index.html#all)。A1 只留一道浅边，A2 把两侧向内收，A3 扩大外口、拉长斜面。保留连续墙面，用入口两侧的明暗差表达厚度。A 系列是试验方向，尚未确定建筑风格或世界观。

**2026-12-18 · 营地的材质边界。** 保留非写实方向。墙面通过大结构、转折面和局部嵌线分区，避免用风化裂纹、雨渍、苔藓或密集颗粒填满。全局画风现以 A「靛蓝月光」为准。优先用无人场景、物件和空白手牌检验材质，人物造型另审。

**2026-12-18 · A2 外墙装饰，待选。** 保持营地 02 和 A2 门洞，用[四版白模](../../output/designs/ui/camp-wall-details/compare.png)比较远看时的结构。01 保留石缝，02 加厚成石肋，03 在石肋间加入浅拱带，04 单独用两幅无字长幔呼应营地棚布。主入口仍是唯一的深色门洞，墙饰不承担点击、指示或品级含义。世界观、配色及最终造型仍待决定。[切换原稿与方案](ui/camp-wall-details/index.html#all)

**2026-12-18 · 石肋与长幔组合，待选。** 按用户要求合并石肋 02 与长幔 04，保持 A2 门洞、营地 02 两段宽阶和前景物件。M1 与 M2 在石肋外、内两侧挂同宽的布，M3 与 M4 用正面横杆比较窄幔和宽幔。横杆、固定点和幔尾均为独立几何。长幔不带图案，未确定色彩、材质与世界观。[四版全景](../../output/designs/ui/camp-stone-drapes/compare.png) · [挂点细节](../../output/designs/ui/camp-stone-drapes/mounts.png) · [与原稿切换](ui/camp-stone-drapes/index.html#all)

**2026-12-18 · 非写实画法试稿，待选。** [切换白模、三种画法与整屏稿](ui/camp-drawing-study/index.html) · [三幅对照](../../output/designs/ui/camp-drawing-study/camp-studies.png) · [平涂修订稿](../../output/designs/ui/camp-drawing-study/camp-flat.png)。本轮用 M4 试画，以轮廓和成组的明暗表达体积。细线手绘为用户偏好的画法，平涂和剪影只供比较。只比较画法，台阶、位置和点击范围以 02 布局为准。M4、平涂、灰度与挂幔受风均未定稿。

**2026-12-18 · 迷宫外的安全感，用户已确认。** 迷宫外阳光有限，四周荒芜。玩家从迷宫回到营地时，应当感到自己已经安全，可以松一口气。这是视觉与情绪目标。具体亮度、光源、时段和配色仍待选，未增加新的安全区规则。

**评审建议。** 从返营的第一眼判断，能否认出熟悉的棚子、日志和仓箱，感觉可以从容地停下来整备。可以试着让近处物件的轮廓稳定清楚，保留远处迷宫的尺度和未知感。整屏过暗和大面积强日照都偏离此前反馈。

**风格参照。** 以手牌模板为准。用户举黄金树的例子说明风格可以有不同的明暗表现。黄金树、金色光束和光点均未列为要求。[晴日四图](ui/camp-lighting/index.html#sun)和[K 系列配色](ui/camp-color/index.html#all)保留作历史对照，不作为制作基准。

**2026-12-18 · 营地光影灰阶试稿，待选。** [同机位六版对照](../../output/designs/ui/camp-lighting/sheet.png)以 [P3＋G2 原稿](../../output/designs/ui/camp-foreground/p3-g2.png)为参照。A 柔和漫射光，B 右上方斜射光，C 门内透光，D 营地明亮而门内暗，E 局部灯光。用户提出可从正上方照射，新增 F 正午顶光。F 用向上的受光面和短投影表现白昼，门楣下沿、檐下和阶梯立面压暗。可在[拖动对照页](ui/camp-lighting/index.html#A-F)观察顶光和漫射光的区别。六版均为试光，未确认时段、配色或动态光照规则。

**2026-12-18 · 营地前景已选 P3＋G2。** [整屏参考](../../output/designs/ui/camp-foreground/p3-g2.png)沿用 L3 门楣、02 两段宽阶和 02 悬牌。P3 日志桌保留散页、羽笔、书签、垂布和桌下书册。拱盖主箱与周转箱、卷毯成组，保留锁孔和箱座垂布。G2 两侧铺石在物件外侧折转，中央石坪保持平整开阔。原生接入与成品验收单独记录。

**2026-12-18 · 营地主页面的内容边界，用户已确认。** 营地首页不展示实际商品、商品图标、价签、具体技能、技能图标或真实的前置关系。两处摊位仅通过自身造型与通用标记表达用途，标记不反映库存、学习状态或条目数量。详情留在各自内页。门楣沿用 L3，布局沿用 02 白模。用户已选[02 悬牌](ui/camp-stations/index.html#study)。左侧直檐下的深色板面用树形表示成长，右侧弧檐下的天平牌由两根吊绳挂在横杆上。[无标记底图](../../output/designs/ui/camp-stations/clean.png)和入口标记保持分层。

**2026-12-18 · 门楣已选 L3 厚重版。** 用户改选[三张试稿中最下方的 L3](ui/camp-lintel/index.html#L3)。保留加厚的中央楔形石、向两侧挑出的石块和较深的下沿投影。收短两端的整屏修订稿单独保留作对照。营地沿用 [02 白模](ui/camp-whitebox/index.html#02)的两段宽阶，各 10 级，中间保留平台。最终画面和游戏接入另行评审。

**2026-12-18 · 墙面设计与画法偏好。** 用户认为墙面不能空着，也不希望用写实纹理填墙。沿用[第一轮最上方的细线稿](ui/camp-line-study/index.html#base)的画法，优先参考[第二轮最上方的 01 短门楣](ui/camp-line-study/index.html#lintel)。门顶用三块楔形石收住门洞，两翼用少量长线和大块明暗分出结构。保持竖向尺度，避免密集的连续折线。01 为当前偏好，单拱和双拱仅供比较。营地 02 布局已选，具体台阶、挂法与最终美术验收分别记录。

![从手牌模板到场景、地图和反馈的视觉速查](ui/project-art-reference.png)

[原尺寸速查板](ui/project-art-reference.png) · [帘布逐档减褶](ui/hand-template.html#folds) · [空白手牌与四种帘形](ui/hand-template.html#selected) · [生产与接入规格](production-asset-spec.md) · [现状复核与待审问题](ui/ux-review.md)

### 早期画法、帘布和入场页

### 无人场景画法对照 · 历史试稿

先看同一本日志放在石台上时，封面、扣件和远处门洞能否分清。固定对象、镜头和光向，按从左到右的顺序比较软边、局部硬边和明显的块面。左图的远景最柔和，中图的铜扣与书脊更易辨认，右图的石阶和封面笔触更明显。三幅图由 ImageGen 按空白手牌模板试绘，局部纹理有细微区别。只比较边缘处理，不据此确定项目色调或替换日志。

[与空白模板并排查看](ui/hand-template.html#journal) · [查看原图](../../output/designs/ui/journal-study.png)

2026-12-17 用户确认 **武器 05 B、物资 02 B**。[首轮挂法](ui/hand-template.html#proposals)按从左到右、从上到下编号。字母指[第一稿逐档减褶对照](ui/hand-template.html#folds)中的布褶方案，与品级无关。两种帘布都收浅副褶。武器保留拱口和主弧，物资保留左侧提点、主斜褶和下摆卷边。新制作沿用这两组形态，先在普通灰和徽章遮挡下检查，再补齐三档品级。

**2026-12-17 · 用户确认卡牌模板定稿。** 以最后展示的[四张整牌](ui/hand-template-final.png)为准，武器和物资沿用暗灰布面与 02 缝边。[交互页](ui/hand-template.html#selected)保留历史对照。后续设计以此为固定参照，卡内插画与整体画风另行评审。当时原生图集尚未替换。2026-12-19 用户确认安装校准后的版本，四种帘形三档品级已通过共享图集接入网页和原生卡牌。挂点、帘形、亮度与独立投影由内容工坊配置，具体接入与验证见[卡牌组件设计](ui/card-component.md)。

**缝边处理。** 防御帘沿两侧与下摆有连续的浅色缝线。武器 05 B 和物资 02 B 的缝边在压暗布面后偏弱。以防御帘为参照，单独提亮缝边，保留内衬阴影、布褶及徽章。武器沿中央拱口收边，物资沿斜垂的卷边收边。缝线不传达稀有度或可用状态。[三档对照](../../output/designs/ui/curtain-hem-review.png) · [历史对照](ui/hand-template.html#hems)

### 示例 · 营地入场页

玩家要比较本次支付与每回合获得的体力。第一眼让四档的代价和收益落在可横向比较的位置，再让玩家确认已选档位和出发操作。可借用手牌的深色阅读底、细铜边和醒目数字。帘布、四面骰和火焰各自已有特定语义，不借来做装饰。验收时让评审者指出所选档、付款、所得体力和取消位置。此例说明审稿方法，入场页改版仍待单独评审。

- 速查板使用现有空白手牌、岔角庭空场、地图和牌堆素材。中间位置与箭头是排版示意。示例只说明层级、轮廓和动线，不确认新插画风格。

### 历史手牌记录的归并说明

迁移时仓库与旧归档对 P2 试用稿的描述略有差异，均归入历史。两边都要求保留低位弧度、类型和效果，允许牌底空白沉出屏幕。正式姿势和刻印见[现行规范](art-bible.md)。

### 旧版手牌生产选型摘录

**选型记录**。`docs/designs/ui/hand-curtain-options.png` 为 1254 × 1254 的透明评审样稿，使用项目原版攻击和防御帘布作图像生成参照，2026-12-17。八款以相同上沿和布质探索不同收帘方式。只用于[对照页](ui/hand-template.html)，不能直接覆盖原生图集。武器 05 取样稿第二排第一幅，中央提起、布边连续，对应图集 Y=512。物资 02 取第一排第二幅，左高右低，对应 Y=768。两类后续各绘三档，共用画布与挂点，保留透明边距、切片位置、`.meta` UUID 与 Prefab 绑定。首稿的褶皱过多，亮部偏强，后续以这两幅原图为基准减褶。

**2026-12-17 布面定稿 · 05 B 与 02 B**。在[原稿与三档减褶](ui/hand-template.html#folds)中，左列取第一张八款样稿的 05 与 02，始终展示原样。`docs/designs/ui/curtain-reduction.png` 是使用原来两幅帘形和用户手牌截图制作的 ImageGen 试稿，2172 × 724。页面用原稿透明轮廓和下摆限定新布面范围。A、B 逐步提高中间组新布面的占比，C 取最后一组。定稿预览的布面亮度为原亮度的 85.5%。成品以定稿视觉效果为准。核对左上数字是否先被看清、中央提起和左侧提起是否仍能区分、卷边是否可读。武器及能力使用 05 B，物资使用 02 B。两者都收浅副褶，评审页将中间组对应布面以 78% 不透明度分别叠回 05 和 02 原稿。三档品级均沿用所选褶皱。

**2026-12-17 · 缝边定稿 · 02**。在[评审页](ui/hand-template.html#hems)中，缝边为布面上方、徽章下方的独立预览层。按 68 × 126 的帘布坐标分别沿 05 的拱口、02 的斜边和两侧走线。对照列保留原稿，01、02、03 仅改变浅色缝边层的不透明度，分别为 13%、24.5%、41%。它们是评审页的模拟参数。02 对应用户确认定稿前最后展示的整牌效果，成品以该效果为准。原生图集和绑定保持现状。

## 既往决策与版本记录

以下保留原始记录以便追溯。旧人物、卡内插画及此前对画风的描述只供追溯。原生资源继续按现状维护，不能据此确认画风。

<details>
<summary>展开 2026 年 11 月至 12 月的美术记录</summary>

## 2026-12-05 · 焦土迷宫「沉灯全画 × 哑光竖签」卡面改版

《The end》已实装新版焦土迷宫卡面并完成 Web 构建，实机最终观感待玩家试玩确认；全新卡背仍待单独重设计。卡面延续本作克制的二维哑光动画插画气质（`illustrations.png` 的灰紫阴影与暖杏受光），彻底放弃厚涂 3D 金属与高魔布幔感。全卡采用暗灰紫黑曜石底、圆角暖古铜外框与 45° 内切角内微线，上半约 66% 全幅原画借明暗透明渐隐融入阅读区。

战斗牌左上角采用用户指定的**沉灯余火**（细长 S 曲线暗烟褐火身、底部暖焰心与锻铁尖峰月牙托座，配经典衬线数字），全品级统一暖烬色、仅体力不足时熄为冷灰；物资牌右上角配哑光双环古铜负重章。徽标正下方悬挂双编码**哑光二维竖签**：靠底部轮廓与竖排思源宋体两字区分类型（攻击尖尾签、技能切角平底签、武器/能力双柱拱口签、物资内凹票孔签），靠三档低饱和配色区分稀有度（普通烟灰铁、稀有氧化雾灰青、罕见沉灯暗金），零星星、零冗余中部类型行。标题与效果正文统一采用思源宋体，中间以极细暖古铜渐变分割线隔开。

原生贴图位于 `assets/ashen-labyrinth/interface/card-rarity.png`、`card-stock.png`、`card-vellum.png`、`weight-mark.png`（保留既有 `.plist` 与 `.meta` UUID，`stamina-seal.png` 保持不变以保护战斗左下体力仪表）；表现逻辑位于 `assets/game/presentation/cards/CardPresentation.ts`、`SupplyCardFace.ts` 与 `assets/ashen-labyrinth/interface/card-illustration.effect`。详细规则与验证记录见 [卡牌组件设计](ui/card-component.md) 与 [卡牌稀有度](card-rarity.md)。

## 2026-11-30 · 迷宫篝火休息点

《The end》已接入游戏，最终观感待玩家试玩。石龛中央的火堆是主光源，左边的铺盖、右边向外的石阶分别呼应休息和撤离。上方保留地点与血量，下方摆放铺盖卷、配方书、背包和出口。宽屏横排，窄屏分成两行。按钮的字牌、仓库卡框和配方工作台沿用迷宫已有材质。

`assets/ashen-labyrinth/interface/rest-alcove.jpg` 与 `rest-bedroll.png` 是本次用 ImageGen 制作的场景与物件。画风分别参照项目自己的 `gate-camp.jpg` 和 `nav-satchel.png`。插画使用灰紫石面、暖火光和柔和边缘。《杀戮尖塔》提供篝火旁用物件选择行动的交互参考。原生装配见 `assets/prefabs/screens/RestScreen.prefab`，工作台使用 `skill-workbench.jpg`。

工作台把本作的灯下皮革桌面、纸页和稀有度卡框放在同一画面里。`craft-items.png` 与同名 plist 收录 16 张独立物件画。石矛头、锻钢刃、绑盾、磨石束带和龙首刀柄使相邻升级可凭轮廓识别。冲阵有向前的火色笔触，护阵有蓝色弧线。锤砧图 `craft-anvil.png` 同样取本作背包作为材质与边缘参考。暗色印章上的勾、叉和数字给出材料状态，卡框与底缘菱形标记表示品级。对应原生界面是 `assets/prefabs/ui/RecipePopup.prefab`。

## 2026-11-30 · 折光石廊与沉灯庭的探索地图

《The end》正式探索与战斗查阅共用一幅石廊。入口沿用门前营地相向的斜墙与宽台阶，中段把折光石廊的灰紫石面排成折返的高墙。斜光只照亮部分墙棱并横穿路面，视线沿着石壁走向沉灯庭的半圆内室和一盏悬灯。路面留出连续的空地，供游戏记录每一次选择。画风以项目中已使用的三个场景为准。门前营地（历史路径已撤下 `../../assets/ashen-labyrinth/interface/gate-camp.jpg`） · [折光石廊](../../assets/ashen-survivor/light-cut-passage.png) · [沉灯庭](../../assets/ashen-labyrinth/sunken-lamp-court.png)

战斗标记取自现有的交叉双刃，首领取自垂幡守像的石面具。搜刮用灰绿色镜片和哑铜镜框，篝火按营地火盆的矮铜身与暖色火苗绘制。候选脚下的一小片投影与地图上的脚印共用石廊的灰紫暗色。玩家当前的位置用短弧和上方的小三角标出，键盘焦点在操作时显现。该版已接入中央选点地图，画风待玩家确认。[素材规格](production-asset-spec.md)

## 2026-11-29 · 卡框与牌底的材质

《The end》在焦土迷宫实装统一的彩绘纸底。冷青和烟紫来自石廊阴影，铜红和赭色来自营地蚀刻版的暖侧。一段残缺八角回廊压进颜料和纸纹，插画四沿透出所在地的底色。下半部用同一底稿的浅洗版本承接深墨文字。题头保留受光较少的深色区域，体力印在小铜盘里。四档仍由外框的暖石、冷蓝、暗紫和亮金色与框形辨认。当前样式待玩家试玩。[运行色板和切图规格](production-asset-spec.md) · [同尺寸实机图](../../output/designs/card-rarity-frames/maze-vellum/1440x900-cards.png)

## 2026-11-28 · 营地陈列与迷宫技能图

《The end》在 `cyb/202611` 使用暖赭色石城、深酒红摊布和包浆木架。守门人退到柜台右侧，近处的小件按剪影辨认。地图的罗盘、磁石两端的绕线和怀表的翻盖来自独立的透明原画。窄木条承住货物，名称和价格落在架边。同一物资卡的名称与总张数写在仓库架签，卡面保留原有稀有度框。

技能图采用深棕底铜版蚀刻。城门向中央庭院收拢，路上嵌入带足迹、盾纹和眼纹的八角印记。底色、细线和刻边用材沿用营地，淡金外圈表示选中，蜡印勾记表示已学会。实装页面见 `assets/prefabs/screens/CampSkillsScreen.prefab`、`CampWarehouseScreen.prefab` 与 `CampRelicShopScreen.prefab`。

## 2026-11-28 · 守门人的遗物柜台初版

《The end》已接入营地商店近景，画面待玩家试玩。左边的灯照进赭紫摊布，图纸的浅纸面、磁石的开口和怀表的圆盖形成三种剪影。每件实物的价签共用游戏已有的刻边石牌，短金线指示当前查看的货品。余额、效果和兑换落在木柜前沿，守门人仍在画面右上方。场景见 `assets/prefabs/screens/CampRelicShopScreen.prefab`。

## 2026-11-28 · 技能工作台、仓库和火边手记

《The end》三处独立页面已接入 `assets/TheEnd.scene`，造型待玩家试玩。技能树的分支沿旧石板展开，灯和护具留在画面边缘。仓库用浅侧光照亮木质柜台，实物卡片使用项目原有物资插画。手记沿书脊翻动，皮封、磨旧书角和书签在放大时仍可辨认。暖纸上用深棕墨色，左页的营地素描给右页的任务留出整块书写空间。书页本身响应营地焦点，火盆只表现缓慢燃烧。页面装配见 `tools/author-gate-camp.cjs`。

## 2026-11-28 · 门前营地的火光与交互

《The end》按玩家意见调整了构图和地点提示，待试玩审阅。正中的门缝留亮，入口四个字分落在两边的石面。工作台木箱和仓库箱盖各留一处略带倾角的暖色粉笔字。阶上的灯照亮守门人的手和脸，赭紫色旧摊布沿桌缘垂下，上面写着他能提供的服务。火边的木墩托住翻开的皮面手记，靠着火盆的一侧纸页更暖。五处字迹采用楷体，字重和明暗依附各自的石、木、布、纸。鼠标悬停、按下或用键盘选中时，相应实物的亮边加强。

玩家确认营地应安静、温暖。火底贴住铁盆，只有上端笔触缓慢偏转，偶尔升起一粒暗火星。桶身和脚边的石缝留着稳定的琥珀色，光只在火盆附近略有变化。原画、材质与光照选区位于 `assets/ashen-labyrinth/interface/gate-camp*`，动态由 `CampAtmosphere.ts` 驱动。已接入主场景，调整后的观感待玩家试玩。

## 2026-11-28 · 怪物头顶意图

《The end》战斗意图沿用石廊与护甲的哑光笔触。交叉短剑用灰蓝后刃托出暖杏色前刃，沙漏用琥珀色沙流勾出细腰，暂缓用两道灰绿石刻，中间留空。三个剪影在缩小时仍可独立识别。场景直接透过图案四周和石刻间隙，右侧紧跟数值。原画见 `art-source/ashen-labyrinth/combat-ui/intent-*.png`，装配见 `assets/prefabs/screens/BattleScreen.prefab`。已实装，造型待玩家试玩审阅。

## 2026-12-20 · 战斗手牌与回合操作

《The end》用户确认牌名始终居于卡牌自身的中线，允许重叠时遮住部分文字。手牌靠下收起，中间高、两侧向外倾，上沿沿牌角自然落下。悬停或选中时，单张扶正并完整露出。费用和剩余能量共用火焰。抽牌、弃牌沿用明暗石拱门的方向区别，牌堆计数与结束回合使用手牌的深色阅读底、古铜细边与浅色字。下方旧版的浅石边已替换。原生资源见 `assets/prefabs/screens/BattleScreen.prefab`、`assets/game/presentation/ui/BattleControls.ts` 和[卡牌组件设计](ui/card-component.md)。已接入，具体倾角、弧度和按钮端饰待用户审阅。

## 2026-11-28 · 战斗牌堆的轮廓

《The end》玩家指定沿用截图中的两张石拱门牌背。抽牌背画的是日光照亮的上行石阶，弃牌背画的是暮色中的拱洞。浅石色边框和牌面下缘的数字槽一起保留。两堆各自朝手牌方向轻倾，后面只露出细窄的纸边。原画见 `art-source/ashen-labyrinth/combat-ui/`，原生摆放见 `assets/prefabs/screens/BattleScreen.prefab`。新摆位已实装，待玩家试玩审阅。

## 2026-11-28 · 七处神话遭遇的场景原画

《The end》的七处遭遇各有一张空场。取景沿用折光回廊与沉灯庭的横向战斗视角，石面的大块明暗、灰紫阴影和局部暖光连接同一座迷宫。岔角庭让两条路绕开中央的巨型墩座，断柱石场用侧倒柱鼓和阶梯采石面交代巨人的尺度。沉水窟以天然岩拱及倒影围住静水，沉潮井用井壁刻痕、弧形阶台和顶光交代水位。合岩隘口的磨蚀岩面一直延伸到画面边缘，中间留有一道曲折天光。

单鸟所在的风蚀栖台朝向露天山脊，双鸟所在的双翼风廊以中央窄柱分隔两个高窗，窗下的暗墙衬托两只鸟的意图和翼尖。七处的前景均留出连续地面，怪物、地面接触阴影、手牌与血条由游戏绘制。七张已接入战斗和战后选牌，具体构图与色彩供试玩审阅。

## 2026-11-28 · 焦土迷宫神话遭遇

《The end》本批以灰灯蛾、叩石螯和垂幡守像的实际拆件与中立姿势为画风依据。上方柔光沿砂岩棱面和覆羽分出大块明暗，关节与石缝用深灰紫，眼光、铜羽和磨亮的角尖承担少量暖色。造型从侧面和三分之四侧面阅读，攻击方向朝向画面左边的执灯人。

玩家选定牛首双足的弥诺陶洛斯、巨石眉骨下只有一处亮眼的独眼石巨人、三颈共身的许德拉和全鸟形的斯廷法洛斯鸟。鸟以双翼、短钩喙和收起的足爪辨认。群体遭遇沿用同一张鸟的原画，前后排以站位和独立的意图区分。四种保留造型按所选稿的原始像素拆件。

另两种从神话场景中的动作取形。卡律布狄斯由涡心、潮唇、泡沫带和被吸起的石屑构成。相撞双岩依靠两侧互补的石壁和中间可见的空隙辨认。两者造型及全部动作的观感供试玩评审。归档图稿和与原有三怪的同尺度对照位于 `art-source/ashen-labyrinth/battle-bestiary/`。

## 2026-11-28 · 战斗界面与石廊的材质

《The end》已确认的方向是让界面服从石廊与沉灯庭原画。石材受光面偏暖杏，背光面偏灰紫。宽色面交代体积，窄亮边落在朝光的斜面。顶栏是一条能透出场景明暗的雕刻石楣，左右两端和「结束回合」石牌采用同一种切角。尖塔的受光面和发亮的门洞帮助辨认城堡。右侧导航采用有体积的牌组、布包、地图和齿轮小像。

抽牌背画向光处上行的冷灰石阶，弃牌背画通向暮色的下行拱廊。灰紫石盘中央留给能量分数，浅青灰盾面留给格挡数字。物资空包采用有软折痕的亚麻。背包、牌堆和设置面板的宽读图区用低对比笔触，只在四角提亮。敌人意图以单个透明底图标配数值。原画在 `art-source/ashen-labyrinth/combat-ui/`，运行 SpriteFrame 在 `assets/ashen-labyrinth/interface/`。已接入主游戏，造型待玩家审阅。

## 2026-11-27 · 焦土迷宫主角「执灯人」

用户确定执灯人穿布披风，成套服装对照求生者原画、灰灯蛾和迷宫石廊的实机画面。当前造型已进主游戏，具体配色与剪裁供试玩审阅。蓝灰披风沿自然肩线垂到小腿，翻边露出灰紫内衬，一枚旧铜扣收住前襟。内搭烟紫长衣、灰褐亚麻领巾与尘棕皮靴。布面用两三道宽褶交代重量，暖光集中在雾蓝面具的颊侧灯纹。摊开的手掌与浅色悬牌之间留出一段能看见背景的空隙。

11 月 28 日用户提供 1024×1536 的站姿图，要求对披风逐像素比对。存档原件为 `art-source/ashen-labyrinth/lantern-keeper/standing-reference.png`。从铜扣经过垂臂外侧，一直到画面左下，灰蓝布面、灰紫翻边和尖端应连成原画中的同一条长摆。不同部位共用原画的画布和脚底坐标。

待机时脚底固定，前襟随胸口起伏，后摆稍后回落。2026-11-29 按玩家要求调整出牌动作。出牌那一刻，悬牌停在左手上方当时的位置与角度。攻击和格挡都让牌面原地裂开，四片纸保留各自那部分花纹，在原处稍稍散开后消失。远侧左手保持原画的张开指形。

披风外层压住肩和近侧右袖根，内衬沿同一道翻边绕到垂臂后面。近侧袖口与手在内衬前，身后露出的布在双腿后。左袖根藏在衣身侧面，左前臂从披肩下伸出，张开的指尖与悬牌之间留有间隙。远侧裤腿在近侧裤腿后，衣摆盖住裤腿上缘。受击时髋向后沉，披风和头部依次回稳。

2026-11-29 根据玩家提出的小幅度和左手放下的要求，执灯人的正式战败动作改为站着失力。悬牌在远侧左手上方淡去，左肘松开，绑带、腕口和手掌顺着前臂垂到大腿旁。拇指轻搭食指，另外四指随手臂下落逐渐松开，指尖朝下。近侧右手自然垂在另一侧。双脚留在原位，膝盖稍松，肩线和视线沉下，衣摆稍晚落稳。失败页保留这个停姿。已接入主游戏，供试玩评审。

站立和低头共用同一张头部原画，保留站姿的发量、发梢轮廓和面具颊灯的琥珀色。前襟、后摆、铜扣、右手和左袖沿用站姿拆件。左手放下时使用同一只手套张开、放松两个角度的画稿，腕口始终接在原来的绑带上。此前的单膝表演作为 `kneel` 保存在 Spine 工程中。

原画和拆件源位于 `art-source/ashen-labyrinth/lantern-keeper/`。战斗使用 `assets/prefabs/actors/PlayerActor.prefab` 内的执灯人 Spine 资源。动作时序与导出入口见本项目《素材生产与原生接入规格》。

## 2026-11-26 · 焦土迷宫羊皮纸路线图

用户确认地图采用素羊皮纸。暖米黄纸面保留纸纹、浅折痕与自然磨边，地点、问号和路线用深色墨线与赭金描边表达。主图与右上角路线图使用同一张纸，纸和路线一起纵向滚动。原生素材见 `assets/ashen-labyrinth/interface/route-parchment.png`。

## 2026-11-22 · 门前营地

用户的第一张参考图确定空间布局，第二张参考图确定背景画法。巨型迷宫石墙以紫灰色大块面建立尺度，侧光沿门缝、台阶和地面向前延伸。中央火盆、左侧工作灯和右侧仓灯各有局部暖光。守门人沿用现有光头、低垂眼睑和宽袍的设定，坐在入口旁的小牌桌前。

画面采用玩家视点。左侧桌上摆着肩甲、工具和牌册，右侧箱柜对应实际物资储备。交互名称收在点开后的详情里。背景原稿为 `art-source/ashen-labyrinth/interface/gate-camp.png`，实机用图为 `assets/ashen-labyrinth/interface/gate-camp.jpg`。

## 2026-11-22 · 焦土迷宫原生游戏界面

用户要求重画界面与牌面。焦土迷宫正式入口使用执灯人与灰灯蛾、叩石螯、垂幡守像的原生 Spine 资源。主角的右掌在战斗待机期间托腮。出牌后的牌背从身前独立飞向目标。探索画面按现有回廊和沉灯庭的紫灰石材配色重做门前营地，冷色地面与色温更暖的照明分开。

| 部位 | 当前视觉决定 |
| --- | --- |
| 战斗与全局 HUD | 半透灰紫石楣托住日期、回合与导航。红条内标生命，青灰盾内标格挡。结束回合以暖色石牌上的文字呈现。 |
| 地图与弹窗 | 横向地图在同一视野显示分岔与合流，途经和可进入的地点用不同边线。黑紫底和浅色地标保证地名可读。 |
| 卡牌 | 23 张焦土迷宫牌使用 23 张单独插画，画面内区分暖黄受力、青灰防御和紫色镇静。费用放在右上角。名字、战斗效果与附加规则从同一份卡数据渲染。 |
| 牌背与编辑器 | 悬牌与原地碎开的纸片复用同一份纸面贴图。战斗牌堆在各自的牌背上叠加方向图标和张数。网页工坊使用原生游戏同一套插画、数据与色板。 |

插画及环境原稿位于 `art-source/ashen-labyrinth/interface/`，运行资源位于 `assets/ashen-labyrinth/interface/`。游戏界面仍在 `assets/TheEnd.scene` 与原生 Prefab 中，地图连线随规则数据生成。当前视觉状态为已接入，待用户试玩确认。

## 2026-11-19 · 焦土迷宫美术需求评审稿

门槛仍是求生者走到守门人牌摊前、比较本趟可带之牌的时刻。用户指定三角色参考图作为人物画风标尺，成图比参考稍降低写实程度。采用克制的二维动画造型，保留成人重心、布料垂坠和护片的厚度，减少衣褶、面部刻画与表面裂纹。第一版的块面高墙与灰坡继续构成背景。卡牌肉鸽的战斗气质通过随身牌匣、护臂、稳固的站姿以及进攻、防御和回击三种牌面表现。人物阵容限于求生者与守门人，交易和出牌分别用自己的界面。

可编辑交付见 `docs/designs/焦土迷宫美术设计需求.docx`，文字源见 `docs/designs/ashen-labyrinth-art-brief.md`。OpenViking 归档为 `viking://~/resources/projects/the-end/designs/ashen-labyrinth-art-brief.md`。

</details>

<a id="assets-history"></a>
## 历史技术附录 · 素材与导入记录

这是拆分前的技术资料快照，仅用于核对旧资源、版权来源、导出命令与兼容版本。旧工程中的「当前」「尚未」「已接入」均指当时的状态。最新绑定与参数入口见[现行规格](production-asset-spec.md)。帘布选型与缝边试配见上方的旧版手牌生产选型摘录。

**2026-12-20 · 四面骰资源更新。** 营地改用 `assets/ashen-labyrinth/interface/starlit-*.png`、`keeper-stars.png` 与 `skill-slate*.png`。旧火光材质、拼接扩边和旧图已从新分支撤下。战场原画及白模在 `assets/resources/art/shoulder/`，卡内画在 `assets/resources/art/suit-paintings/`。使用 Pink 原生 `.meta`、预加载和分帧。见[本版规格](four-suit-rebuild.md)。

## 2026-12-17 · 手牌模板与窗帘交付

适用项目为 The end，现行模板参数取自原生实现，用户确认[手牌模板定稿](ui/hand-template-final.png)。武器 05 B、物资 02 B，暗灰布面与 02 缝边。成品纹理待制作。首要原则见[美术规范](art-bible.md)。插画内容待重做，模板与插画应可独立替换。

| 对象 | 已有规格和约束 |
| --- | --- |
| 整牌与阅读区 | 基准 224 × 340 设计单位。细古铜双边、角部内弧、风化暗石板。保留 M1 双弦微菱拱这一道分界。标准战斗牌上部插画节点 218 × 230，遮住插画仍能读牌 |
| 代价与类型 | 牌心为原点，正 Y 向上。费用火焰中心 (−79, 136)，宽 82。物资用 66 × 66 重量铜环。帘布节点中心 (−79, 58)，大小 68 × 126。上端压在徽章后方，不挂字、不增设第二枚徽章 |
| 原生图集 | `assets/ashen-labyrinth/interface/card-rarity.png` 为 2048 × 1600。帘布单格 160 × 256，左上为原点。列起点 X 为 1024 / 1184 / 1344，行起点 Y 为 0 / 256 / 512 / 768。列对应普通、稀有、罕见，行对应攻击、技能、武器或能力、物资。首两行不改 |
| 字阶与颜色 | 常规战斗牌卡名、类型、效果为 20.5 / 11.4 / 14.5，紧凑为 17.5 / 9.8 / 13.4。宋体优先，徽章单独使用粗数字。标题 `#F4EBD9`，效果 `#E4DCD0`，正文底色参数 `#252328`。类型字三档 `#BCB4AB`、`#96B8CE`、`#D6BA78`，不是帘布纯色填充 |
| 触发状态 | 当前条件满足且可用时，菱形与外框同频呼吸一个周期 1.7 秒。由未满足转入就绪时点亮约 0.28 秒。受限时停止呼吸并降低亮度。减少动态效果时保持静态提示 |

**实现入口**。`assets/game/presentation/cards/CardPresentation.ts`、`CardViewModel.ts`、`SupplyCardFace.ts`，`assets/prefabs/cards/HandCard.prefab` 与 `assets/config/presentation/theme.json`。标准卡与紧凑卡分别按真实尺寸验收，物资牌另核重量铜环和正文。没有批准改动运行资源。

## 2026-11-30 · 休息石龛与合成工作台

《The end》已在 Pink/Cocos 主场景实装，最终美术认可待玩家试玩。四张 ImageGen 源稿保存在 `art-source/ashen-labyrinth/interface/`。石龛参照本作门前营地；装备、铺盖与锤砧参照本作背包的灰紫暗部、旧金属与皮革笔触。

| 用途 | 源稿与游戏资源 | 原生接入与验收 |
| --- | --- | --- |
| 休息点背景 | `rest-alcove.png` 1586×992，游戏用 `rest-alcove.jpg` 1440×900，中央火光和地面留作视觉中心 | `RestScreen.prefab` 全屏裁切，横竖屏都保留火堆 |
| 休息选项 | `rest-bedroll.png` 1254×1254 透明源稿，导出贴图 256×164 | 中央锚点，画面尺寸 130×83，整个选项接收点击 |
| 工作台卡图 | `craft-items.png` 1263×1245 透明源稿，按物件裁切后输出 1024×1024 图集 | `craft-items.plist` 的 16 个帧名对应卡牌 ID。每格 256×256，内图最多 244×244，四边各留至少 6 像素。中心锚点，等比装入对应卡面 |
| 制作锤砧 | `craft-anvil.png` 1254×1254 透明源稿，游戏用 224×224 PNG | 桌面绘制为 97×97，整个 136×112 的锤砧按钮接收点击。材料足够时外边亮起 |

运行资源目录为 `assets/ashen-labyrinth/interface/`。Pink 先导入位图与图集，保留同名 `.meta`；合成图集 UUID 为 `5d16e616-8668-4566-912d-6af7470b288b`。用 `node tools/author-rest-site.cjs` 和 `node tools/build-recipe-ui.cjs --popup-only` 单独装配预制体。工作台同时使用原有 `skill-workbench.jpg`、`journal-leaf.png`、`card-rarity.plist`、`control-icons.plist`。桌面、窄屏、多产物及缺件状态已用主场景实际输入核对，截图见 `output/playwright/rest-site/`。

## 2026-11-29 · 执灯人格挡反馈

《The end》已实装。焦土迷宫里，执灯人通过收掌出牌触发格挡牌效，血条旁的盾形计数显示当前格挡。完全抵消敌方伤害时显示「完全格挡」浮字。旧盾形预制体 `BlockBurst`、主场景引用和获得格挡时的数值浮字已移除，露出角色动作和碎牌。原先共用盾形特效的抽牌、装备与敌方蓄势提示直接显示浮字。实现在 `assets/TheEnd.scene` 和 `assets/game/presentation/GameDirector.ts`。

## 2026-11-30 · 折光石廊地图与四类节点（已接入）

《The end》的纵向石廊原画为 1024×1536，放大镜与营地火盆排在一张 1774×887 的透明原画上。两张都用 ImageGen 参照项目原画重绘，源稿分别为 `art-source/ashen-labyrinth/interface/trail-court.png` 和同目录下的 `trail-waymarks.png`。战斗标记直接取 `art-source/ashen-labyrinth/combat-ui/intent-attack.png`，首领取垂幡守像的 `art-source/ashen-labyrinth/battle-bestiary/veil-idol/parts/mask.png`。

显式执行 `node tools/prepare-trail-art.cjs` 将石廊编码为 JPEG（质量 93，4:4:4），再按各自剪影裁取四个节点、等比缩放并透明补齐到 240×240。导入位置为 `assets/ashen-labyrinth/interface/trail-*`，场景与只读地图通过原有的 SpriteFrame UUID 引用素材。预制件的显式组装入口为 `node tools/build-deck-map-ui.cjs --route-folio`。

每个候选有 144×144 的原生按钮，94×94 的绘画图标从上方受光。当前地点和地标使用 56×56 的绘画，普通历史节点为 40×40。主图与只读图共用素材，石庭原画由视口遮罩裁切并保持宽高比。节点定位和脚印由 `assets/game/presentation/map/RouteMap.ts`、`RoutePoint.ts` 与 `TrailEngraving.ts` 负责。主图的选择从 78% 放大至原尺寸，历时 0.18 秒，系统要求减少动态效果时直接出现。

### 此前的线稿方案

《The end》使用同系列的 Tabler `search` 替换搜刮和补给原先共用的问号。源 PNG 为 240×240，透明轮廓保留，导入时将 RGB 置为白色，由原生 Sprite 指定墨色。新资源为 `assets/resources/ui/map-icons/search.png`，SpriteFrame 为 `bfc05bf4-adf6-417e-9cd3-fe5ab11b5b2c@f9941`，许可证沿用同目录的 MIT 文本。[Tabler 3.53.0 源文件](https://cdn.jsdelivr.net/npm/@tabler/icons-png@3.53.0/icons/outline/search.png)

旧版地图使用这组 62×62 的线稿与右栏图例。非迷宫场景仍可通过 `assets/prefabs/ui/RoutePoint.prefab` 读取原有线稿。

## 2026-11-29 · 共用牌底图集

《The end》游戏和 Web 工坊已实装。源纸纹由 ImageGen 内置工具制作，保存在 `art-source/ashen-labyrinth/combat-ui/card-stock-source.png`，提示词同目录。用 `python tools/author-card-stock.py` 显式打包，输出 1920×600 的 `assets/ashen-labyrinth/interface/card-stock.png` 及原生图集描述 `card-stock.plist`。从左到右是中性、普通、稀有、史诗、传说，单格 384×600。四档沿用边框原图集的内沿遮罩，中性格裁切面板四角。装饰框取既有 `card-rarity.plist`，通过图集原生引用导入。

五格使用同一材质、椭圆形明度渐变与内沿暗边强度，各格按对应框形裁切。牌面净空由左上 (24, 66) 起，名义尺寸 336×510 像素。原生给画布注册 256×400 设计单位，随现有卡面比例缩放并上移 14 个单位，沿用 224×340 卡面基准。`HandCard.prefab`、`RewardCard.prefab` 和 `SelectableCard.prefab` 共用同一遮罩图集和彩绘材质。悬停和选中分别提亮 2.3% 和 4.5%。`card-rarity.png` 提供四档边框，工坊奖励池缩略图使用完整图集单格比例呈现边框。

彩绘源稿 `art-source/ashen-labyrinth/combat-ui/card-vellum-source.png` 为 1024×1536，使用内置 ImageGen 制作，同目录保留生成提示词。`python tools/author-card-stock.py` 配准并输出 768×600 的 `card-vellum.png`。左格为带八角回廊的综合色，右格以公共纸纹和 `card.rules.paper` 调出浅洗，再融入同一张底稿的颜色。每格均为 384×600，两个色格沿用同一套卡面坐标。

`CardPresentation.ts` 通过 `card-paper.effect` 按纸底遮罩剪裁彩绘，用窄渐变混合两个色格。缺省材质取 `theme.json` 的 `card.stock` 和 `card.rules.paper`。正面分界在卡面高度 60%，展开说明时上移到 19%。物资卡按 `CardViewModel.ts` 中共享的版面规则放置分界，跟随画窗底和说明长度。

矩形绘画图集通过 `card-illustration.effect` 的局部坐标做四沿渐融，侧边、顶部和底部的宽度分别为插画的 12.5%、17.5% 和 24.5%。底稿的相应色块从插画边缘透出。透明物品采用图集内原有的透明通道。体力徽章取 `stamina-seal.png`。Web 工坊通过 `card-component.css` 取同一张彩绘和浅纸，奖励池的分界贴合缩略图下缘。普通构建读取已导入素材。[通用规则与实机对照](card-rarity.md)

## 2026-11-28 · 营地陈列与迷宫技能图

《The end》在 `cyb/202611` 已接入原生资源。ImageGen 原稿在 `art-source/ashen-labyrinth/interface/`。空柜台 `keeper-stall.png` 输出为 1440×900 JPEG，绒布裁出 800×190 的托盘内衬。木架边缘从现有仓库绘景裁出，保存在 `camp-shelf-lip.png`。迷宫铜版原稿 `skill-labyrinth.png` 输出为 1350×900 JPEG，以 810×540 的原生图板坐标布置印记与路径。

三种遗物由一张 1774×887 透明原稿 `relic-objects.png` 分件打包。运行图集为 768×256，每格 256×256，物体留有透明护边。SpriteAtlas 帧名直接使用遗物 ID，选择部件与独立详情图复用同一帧。柜台货位的插画上限为 117×117 个布局单位。界面文字、状态与价格由原生 Label 绘制。Pink 导入 SpriteFrame 和 SpriteAtlas 后，使用 `node tools/author-gate-camp.cjs camp-skills camp-warehouse camp-keeper` 单独装配三个场景预制体。

## 2026-11-28 · 守门人商店柜台初版

《The end》在 `cyb/202611` 实装。ImageGen 原稿 `art-source/ashen-labyrinth/interface/keeper-relic-counter.png` 为 1586 × 992 的不透明绘景，工作贴图 `assets/ashen-labyrinth/interface/keeper-relic-counter.jpg` 为 1440 × 900。构图采用安静的暖灯、暗紫摊布与木柜，地图与罗盘、绕铜线的马蹄磁石和半开的黄铜怀表从左至右平放。画面没有烘焙字价，名称、余额和持有状态均取自运行数据。

在 Pink 导入 JPEG 为 SpriteFrame 后，用 `node tools/author-gate-camp.cjs` 装配 `CampRelicShopScreen.prefab`。按绘景上的实物位置绘制点击区域，价签复用 `turn-plaque.png`，物件、热区与价签在宽屏裁切时使用同一坐标系。说明和操作使用独立的安全布局。观察以全屏商店、物资点不足及已持有三种状态为准，画面验收记录在 `docs/designs/ui/ux-review.md`。

## 2026-11-28 · 卡牌稀有度边框

《The end》焦土迷宫已实装。普通暖石平顶、稀有冷蓝单拱、史诗暗紫阴刻、传说明亮的黄金尖拱。运行图集 `assets/ashen-labyrinth/interface/card-rarity.png` 为 2048×1600。上排是四档边框，下排是对应的纯白纸底遮罩，每格 512×800。单格保留透明护边，中心的 448×680 像素为卡面净空。图集原点在左上，卡面净空从 (32, 88) 起。原生显示以 224×340 为排版参照，边框与纸底为 256×400，中心向上偏 14 个设计单位。

`HandCard.prefab`、`SelectableCard.prefab` 和 `RewardCard.prefab` 通过 Pink 导入的 `card-rarity.plist` 绑定同一 SpriteAtlas。卡面内容、纸底状态和边框分层，悬停和选择只染纸底。工坊直接读取同一 PNG。暖石和冷蓝沿用石拱样稿的外圈笔触，史诗使用获选的宽阴刻，传说使用获准的尖角金框。项目构建直接读取已导入的图集。[样稿和规则](card-rarity.md)

## 2026-11-28 · 营地独立页面的近景

《The end》在 `cyb/202611` 使用三个 ImageGen 原稿。原稿位于 `art-source/ashen-labyrinth/interface/`。工作台 `skill-workbench.png` 与仓库 `camp-storehouse.png` 各导出为 1440 × 900 的同名 JPEG，位于 `assets/ashen-labyrinth/interface/`。原生页面按可见视口铺满场景，界面内容单独适配。技能、库存、任务文字均由原生组件绘制。

任务手记 `task-journal.png` 保留透明边缘。裁切外侧空白并缩到 1400 × 845 后沿中央书脊分成 `journal-left.png` 和 `journal-right.png`。另从右页纸张轮廓提取 `journal-leaf.png`，保留与书脊相同的注册位置。翻页时，原生节点依据书脊旋转投影改变纸张宽度、抬起角度和明暗。打开动效约 0.78 秒。减少动态效果时直接显示摊开并写好字的书。主场景使用 `CampSkillsScreen.prefab`、`CampWarehouseScreen.prefab` 和 `CampTaskJournalScreen.prefab`，原生装配见 `tools/author-gate-camp.cjs`。

<details><summary>三件场景素材的生成提示</summary>

工作台原稿

> A 16:10 landscape game environment background, zoomed into the craftsman's training workbench at a quiet dusk medieval gate camp. Warm charcoal plum and muted umber, a soft amber lantern glows only in the upper far left corner, leather wrist guards, punch tools and chalk dust partly visible near outside edges. Camera almost directly over the workbench with a slight rake. A large weathered slate artist's work surface with subtle mottling fills the center of the image edge to edge; uniformly dark and clear throughout the middle 80%, for live skill paths to be drawn by the game. A few faint studies of a clenched hand or footwork only at the far bottom-left border, barely discernible. At the far right edge wooden grain, leather shop apron, folded coarse linen with worn threads. Refined hand-painted gouache environmental illustration, broad angular shapes, warm dusty shadows, still, physical, inviting. Single believable full-bleed scene. No rendered writing, no letters, no cards, no icons, no game HUD, no diagrams or frames.

仓库原稿

> A 16:10 landscape hand-painted medieval supply storehouse interior at dusk for a fantasy camp game, seen straight on standing at a timber counter. Large dark empty space through the center to display collected objects as game cards. A weathered dark wood counter with a sun-worn front edge appears low at 78 percent image height, near eye-level horizontal line. Dim timber shelves in the back receding into purple-brown shadow, rolled canvas and a crate barely visible at the outer edges. A small lantern at far right casts a soft amber pool onto the counter. Quiet matte gouache paint, broad architectural brushwork with softened edges, restrained amber and dusty violet atmosphere, inviting and grounded. No bright central objects, no figures, no labels, no words, no bottles lined up across the middle, no frames or user interface, no books, no cards. Landscape composition emphasizes the long surface and empty middle; leave middle and upper left calm for live game objects and type.

手记原稿

> Game environment prop for a hand-painted dusky amber / dusty plum fantasy camp. Isolated full open field notebook viewed directly from above, spine perfectly vertical at the exact middle, two broad nearly rectangular leaves, wide spread 1.65:1. The thick foxed ochre paper has calm luminous pale oat writing surfaces, dark umber leather binding with frayed corners, short faded russet linen bookmark hanging from the bottom edge. Sparse delicate pencil sketch of a medieval stone gate and a camp lantern only in the lower far left corner of the LEFT leaf and a couple of tiny graphite marks on its outer edge. The upper half of the left leaf and the entire right leaf are clean blank writing space. Soft hand-painted angular gouache edges, fine broken brown linework, gentle lamplit shading at the gutter, mild perspective. A personal traveler's notebook, intimate, tactile, clean at reading scale. No words, letters, symbols, panel frames or type; no table, ground, cast shadow outside its silhouette. All leather edges in view, authentic transparent alpha around whole open spread.

</details>

## 2026-11-28 · 营地火光和燃木声

《The end》已接入主场景。玩家确认当前营地混音，新增场景字迹和构图待试玩。`GateCampScreen.prefab` 的绘景沿用 1440 × 900 的原始 SpriteFrame 和 `gate-camp.mtl`。门缝在原画中的中心取样点为 (777, 450)。宽 1326 设计单位的原生遮罩将这个点、门上字迹和交互区中心一并对准视口的几何中心。绘景、火星、暗角和点击区域共同向左平移 57 单位。窗口缩放保持字迹、受光、火盆和实物的相对位置。火焰取样固定在盆沿上方，火尖的横向与纵向偏移随高度增大。使用独立纹理坐标，原画禁止动态合图。实物受光范围按同一画板描在 `art-source/ashen-labyrinth/interface/gate-camp-light.svg`，以半尺寸导出为 `gate-camp-light.png`。原生组件 `CampAtmosphere.ts` 把五个交互区与局部灯光联系起来。减少动态效果时保留静态受光与选中反馈。

两件营地道具由 ImageGen 绘制，透明原稿位于 `art-source/ashen-labyrinth/interface/camp-journal.png` 和 `camp-countercloth.png`。裁去透明空边并等比缩至 256 像素宽，运行图位于 `assets/ashen-labyrinth/interface/` 同名路径。手记为 256 × 99，SpriteFrame 为 `99c3cd82-c94f-475d-bce7-1b3707a3c252@f9941`。手记翻转后摆在左木墩，页边朝向右方火光。摊布为 256 × 77，SpriteFrame 为 `81a98741-2641-40bc-b2fe-da098ec9c20c@f9941`。两者及五处原生楷体字迹均挂在 `CampPainting/Inscriptions`，对应位置由 `tools/author-gate-camp.cjs` 装配。

<details><summary>两件营地道具的生成提示</summary>

手记原稿

> A single small open traveller’s field journal to sit flat on a low wooden stool just to the right of a quietly burning brazier in a hand-painted dusk camp. Production game environment prop, isolated on a true transparent background, no floor or stool. Near-frontal camera from about 23 degrees above, landscape silhouette roughly 2.5:1, slightly rotated in perspective with the left front corner closer, softly bowed ochre paper, visible centre fold, humble worn dark umber leather cover, a few faint charcoal notes and a tiny sketched route in the left-hand margin, no readable text. Keep most of each leaf quiet. Hand-painted broad angular gouache shapes and softly broken edges as in a muted dusty violet, old-wood and amber fantasy environment painting. Very soft warm firelight from the left on the page edge; shadowed paper is dusty tan, matte, never white. No ornate clasps, props, border, emblem, or ambient glow, no long cast shadow. Whole book visible, clear modest silhouette legible at 80 pixels wide.

摊布原稿

> Single hand-painted game environment prop cutout on genuine transparent alpha. A small, well-used piece of faded aubergine and red-brown canvas folded over the near horizontal rail of a modest trader's table. ONLY the cloth is visible. Viewed almost straight on from slightly above. Wide and low silhouette, roughly three widths to one height. The narrow folded top catches a little warm lamplight at the left. The fabric hangs under its own weight with a softly sagging irregular lower hem, a couple of small nicks and loose short threads, subtle vertical folds at the far edges. The middle of the fabric has gently mottled mid-dark warm umber pigment, kept quiet for later pale handwritten merchant lettering. Brush-painted matte gouache, soft broad planes and dusty violet shadows for a medieval dusk camp painting. Natural subdued values even in the highlights. Asymmetric, handmade cloth, no rod, strings, poles, signboard, hard border, print, lettering, emblem, brass trim, tassels or cast shadow. All edges visible.

</details>

木柴主声来自 AugustSandberg 以 CC0 公开的松木壁炉录音。从高质量预览取 2.0–18.5 秒和 21.25–36.75 秒，交接与循环接缝各做 1 秒等功率交叉淡化，削减 85 Hz 以下的隆隆声和 4.4 kHz 以上的尖响，压软最响的爆裂。处理后的单声道声源保存在 `art-source/ashen-labyrinth/audio/hearth-mono.wav`。[原始录音《Fireplace Burning》](https://freesound.org/people/AugustSandberg/sounds/508844/)

`tools/mix-camp-audio.py` 将炉火放在中央，以循环滤波噪声合成微风和三次轻柔篷布声，环境层的均方根电平比柴火低 17 dB。运行时音轨 `assets/resources/audio/campfire.wav` 为 30 秒、24 kHz、16 位立体声 PCM。`CampfireLoop.ts` 通过 Pink 资源包读取。`GameDirector.onLoad` 在异步加载前注册页面输入监听，进入营地即由 `GameAudio.ts` 请求播放、解码音轨并排入一个循环声源。获准后以 0.021 增益、2 秒淡入播放。各营地面板共用此声源，切换静音、离营和回到页面时按营地状态同步输出。

## 2026-11-28 · 战斗意图的透明插画

《The end》已接入三张独立 SpriteFrame。ImageGen 原稿保存在 `art-source/ashen-labyrinth/combat-ui/`。导出时按透明轮廓裁切，保留抗锯齿边缘，等比居中至 128 × 128。Pink 从 `assets/ashen-labyrinth/interface/intent-attack.png`、`intent-prepare.png` 和 `intent-delay.png` 导入帧，使用线性采样。攻击和蓄势在场景中为 42 × 42 设计单位，暂缓为 38 × 38。双道石刻轮廓较实，略小的显示尺寸使它与前两种图标接近。三个 Sprite 均用白色顶点色还原原画。节点装配在 `tools/battle-hud-art.cjs`，状态绑定在 `assets/game/presentation/ui/EnemyIntent.ts`。

## 2026-11-28 · 两种可变厚度的战斗牌堆

《The end》战斗主场景已接回玩家指定的石拱门原画。抽牌背原画为 300 × 440，弃牌背为 302 × 440，源文件位于 `art-source/ashen-labyrinth/combat-ui/`。运行图 `draw-gate.png` 与 `discard-descent.png` 沿用 240 × 352 的 SpriteFrame 和既有 UUID。两张运行图已与上一版石廊导出的 PNG 逐字节校验。可在 `assets/ashen-labyrinth/interface/` 取图。

`BattleScreen.prefab` 中正面为 62 × 91，朝手牌倾斜 7°。第二、三张分别倾斜 4.5° 和 2°，最多错开 7 个横向设计单位。0 张时牌面略暗，1 张显示正面，2 张露出第二张，3 张及以上露出第三张。数量画在原图底部的数字槽，名称排在牌下。110 × 132 的原生命中区覆盖图像和名称。数量由 `DeckStackGraphic.setCount` 接收，资源装配见 `tools/battle-hud-art.cjs` 和 `tools/author-player-controls.cjs`。

## 2026-11-28 · 神话房间背景的导入与取景

《The end》七张房间原画使用 ImageGen 参照已有的 `light-cut-passage.png` 和 `sunken-lamp-court.png` 绘制。源文件在 `art-source/ashen-labyrinth/battle-bestiary/backgrounds/rooms/`，尺寸为 1585 或 1586 × 992。显式运行 `python tools/author-battle-room-backgrounds.py` 以质量 92、4:4:4 色度采样输出等尺寸 JPEG。Pink 将 `assets/resources/art/battle-rooms/` 的七张运行图导入为 SpriteFrame，图像文件共 1,549,514 字节。

`GameRenderer.ts` 按当前战斗所在地图点解析房间，`RewardScreenPresenter.ts` 按奖励来源解析房间。`SceneAtmosphere.ts` 按需载入对应画作，离开时释放资源引用。读档复用存档里该坐标的房间身份。战斗地面登记在源图高度约 71.55% 处，窗口变化时按实际图像比例覆盖画面。奖励底图、边缘遮罩和选牌遮罩跟随可见窗口尺寸。

原画与实机取景见工作区 `art-source/ashen-labyrinth/battle-bestiary/preview/mythic-rooms/`。原始 PNG 的 OpenViking 目录为 `viking://~/resources/projects/the-end/designs/ashen-labyrinth-battle-bestiary/backgrounds/rooms/`。

## 2026-11-28 · 六种神话战斗演员

《The end》使用 1536 × 1024 的透明原画 `mythic-creatures.png` 和 `mythic-passages.png`。前一张按玩家选定的两次出图逐格保留牛头、独眼、三头蛇和鸟的原始绘画，后一张提供吞潮与合岩两种环境形体。ImageGen 使用项目现有三怪原画作参考。注册脚本从原图分取可见像素，以本部件的邻近颜色补足旋转时会露出的关节。源 PNG 的轻微透明噪声在取样时统一处理。六套部件在注册坐标合成后，与对应的标准化透明原画逐像素相符。

| 原生演员 | 透明拆件 | 作者骨骼 | 攻击接触 | 主要分层 |
| --- | ---: | ---: | ---: | --- |
| 斯廷法洛斯鸟 | 10 | 12 | 0.36 秒 | 两翼、初级飞羽、鸟喙和前后足爪 |
| 独眼石巨人 | 12 | 14 | 0.60 秒 | 单眼头石、肩臂、拳面与腰间垂布 |
| 弥诺陶洛斯 | 14 | 16 | 0.52 秒 | 牛首、两角、双臂、蹄腿与裙幅 |
| 许德拉 | 10 | 12 | 0.64 秒 | 共享盘躯、三条颈链和三个蛇首 |
| 卡律布狄斯 | 11 | 13 | 0.68 秒 | 涡喉、前后潮唇、泡沫带、基座与悬石 |
| 相撞双岩 | 8 | 10 | 0.62 秒 | 两块主岩、磨亮的撞击面、岩足与碎片 |

每种都有可编辑 `.spine`、独立 PNG、轴点登记、Spine 3.8.75 导出数据及 Cocos Prefab。五段动作沿用 `idle / prepare / attack / hurt / death`，待机循环，攻击按唯一的 `impact` 事件结算。卡律布狄斯和相撞双岩原地完成吞吐与闭合动作。所有怪物用自身动作和主角受击显示攻击结果。地面基线为 Spine 的 0，原生点击区域来自中立姿势的可见像素边界。战斗与作者入口分别为 `assets/prefabs/screens/BattleScreen.prefab`、`tools/spine/bestiary-author.cjs` 和 `tools/spine/install-labyrinth-actors.cjs --mythic-bestiary`。

## 2026-11-28 · 战斗 HUD 石材插画

《The end》本轮已接入十五张分离的手绘风格 SpriteFrame。ImageGen 参照石廊与沉灯庭背景生成插画，独立原图保存在 `art-source/ashen-labyrinth/combat-ui/`。运行图位于 `assets/ashen-labyrinth/interface/`，按透明边界居中，采用线性采样。

| 用途 | 资源 | 运行像素 |
| --- | --- | --- |
| 城堡、能量盘、护甲 | `citadel-crest`、`stamina-seal`、`guard-shield` | 前两张 256 × 256，盾牌 160 × 192 |
| 抽牌、弃牌、空背包 | `draw-gate`、`discard-descent`、`supply-satchel` | 牌背 240 × 352，行囊 512 × 512 |
| 导航小像与物资 | `nav-deck`、`nav-satchel`、`nav-map`、`nav-recipes`、`nav-settings`、`nav-stores` | 112 × 112 |
| 顶栏、回合按钮、弹窗 | `nav-lintel`、`turn-plaque`、`field-tablet` | 1152 × 98、448 × 144、480 × 320 |

顶栏和弹窗使用九宫格缩放，固定角点纹样。导航小像保留原画颜色，回合按钮的响应色列在 `assets/config/presentation/theme.json`。生命、格挡、能量、堆数和按键文案使用原生 Label。资源绑定在 `HUD.prefab`、`BattleScreen.prefab`、`SettingsPopup.prefab` 与 `BattlePilePopup.prefab`。

## 2026-11-28 · 旧地图专用素材与启动画面

《The end》已实装。正式新局的地图是焦土迷宫。复用的原生界面预制体采用焦土迷宫的门前营地和石廊背景，卡面使用迷宫插画图集。

`assets/TheEnd.scene` 的日志页和 HUD 初始隐藏。牌库与日志数据就绪后，由 `assets/game/presentation/GameRenderer.ts` 的首次渲染显示当前存档或新局对应的原生界面。首帧约束由 `tests/native-bindings.test.cjs` 检查。

## 2026-11-27 · 焦土迷宫执灯人战斗角色

本版已接入 Pink/Cocos 主场景。11 月 28 日用户提供的 `standing-reference.png` 是战斗站姿的逐像素依据。原始画稿和早期九件拆件保存在 `art-source/ashen-labyrinth/lantern-keeper/`。本版按 `standing-registration.json` 的可见边界从参考图切出独立纹理。1024×1536 画布以像素 (512, 1520) 对准游戏根节点，每个原图像素对应 0.2875 个 Spine 单位。

运行资源位于 `assets/ashen-labyrinth/lantern-keeper/`。2026-11-29 的主游戏使用 Spine 3.8.75、57 根骨骼、23 个插槽和两页部件图集。战败时双腿的双骨 IK 把脚踝留在站姿位置，右手随肩肘自然下垂。两条裤腿与贴膝的内衬、衣摆共用相邻的骨骼权重。远侧左袖沿用站姿原画，手掌共用同一个腕口与形变网格。放松掌面的画稿由内置 ImageGen 根据原左手套生成，源图和生成提示词与角色拆件一并保存。[左手掌面原稿](../../art-source/ashen-labyrinth/lantern-keeper/left-hand-relaxed.png) · [原画提示词](../../art-source/ashen-labyrinth/lantern-keeper/left-hand-relaxed.prompt.txt)

使用 `node tools/spine/build-lantern-keeper.cjs` 生成资源，`npm run build:web` 导出游戏。`tools/spine/capture-lantern-keeper-pixels.cjs` 在主场景读取实际玩家骨架，固定待机零时刻，将游戏额外显示的悬牌移出比对。黑白两次同姿势读回得到颜色和覆盖率，再由 `tools/spine/compare-lantern-keeper-pixels.py` 逐像素计算全图、可见披风、铜扣、袖口和翻边的差异。

| 动作 | 时长 | 表演与事件 |
| --- | --- | --- |
| 待机 | 2.50 秒循环 | 双脚固定，胸口、手腕与披风后摆错开呼吸 |
| 攻击出牌 | 0.66 秒 | 悬牌停在出牌时的位置，0.42 秒原地碎开并结算攻击 |
| 格挡准备 | 0.58 秒 | 左手收回身前，悬牌保持原位，0.28 秒碎开并结算牌效 |
| 受击 | 0.38 秒 | 髋、胸、头依次后撤，再随披肩回稳 |
| 力竭 | 0.78 秒，播放一次 | 双脚贴地，悬牌于 0.22 秒淡尽，髋、肩、头依次下沉。左肘带动前臂下落，左手指在 0.445 秒完成舒展，手腕在 0.62 秒随前臂垂至腿旁。衣摆在 0.69 秒落稳，失败页和失败读档保持终姿 |

站姿力竭由 `tools/spine/lantern-keeper-motion.cjs` 的 `standingDefeat()` 编排。左腕的额外旋转由 37° 收到 5°。手套的两个视图按腕口、指腹、指尖与指缝配准，使用同一张 59 顶点网格。0.25 秒的中间手形沿指节转动，形变轨迹见 `tools/spine/lantern-keeper-hand.cjs` 和 `art-source/ashen-labyrinth/lantern-keeper/left-hand-registration.json`。实机采样的 33 个时刻里，两个视图的对应顶点重合，所有手部三角面都保持原朝向。终姿时，从腕口到中指尖的方向与前臂相差约 2.2°，髋部下沉 7 个 Spine 单位，双靴鞋底采样点保持原位。1440×900 正常战斗触发力竭，1024×768 减少动态效果模式下读档恢复同一终姿。当前状态为已接入、待玩家试玩。左手改前与改后逐帧对照（历史路径已撤下 `../../output/playwright/lantern-keeper-left-hand-20261129/wrist-review.html`）

此前的单膝动作保存在 `kneel`。该动作保留后脚跨步、后膝着地和右手撑地的时序，以及屈膝时裤料的形状修正。动作参考来自玩家提供的终姿与 CMU 真人记录 23_03。[CMU 单膝下跪动作](http://mocap.cs.cmu.edu/search.php?subjectnumber=23&trinum=3) · [Wayne Gilbert 对承重和过渡姿势的讲解](https://www.animationmentor.com/blog/animation-tips-tricks-what-makes-or-breaks-a-good-body-mechanics-shot/)

`tools/spine/lantern-keeper-landing.cjs` 定义足部控制点与单膝动作。`tools/spine/lantern-keeper-reference.py` 登记原画皮面，`art-source/ashen-labyrinth/lantern-keeper/kneel-registration.json` 保存单膝裤腿参考坐标。`art-source/ashen-labyrinth/lantern-keeper/lantern-keeper-spine-3.8.75.zip` 包含可在 Spine Professional 3.8.75 中继续编辑的工程和配套 PNG。此前的单膝修改另存有实机对照。制作参考包括 Brooks Gordon 展示的 PSD 拆件、蒙皮和动画实例，以及 Mega Crit 动画师 Chris 对 Aeonglass 攻击草图和轮廓测试的讲解。单膝动作历史对照（历史路径已撤下 `../../output/playwright/lantern-keeper-fall-review-20261129/frame-review.html`） · [《暗黑地牢》角色拆件](https://brx.artstation.com/projects/VAVxX) · [Mega Crit 制作记录](https://megacrit.com/news/2026-7-17-neowsletter-issue-24/)

`CardHover` 随掌上悬牌浮动。攻击和格挡开始时，`SpineActorRig.ts` 将当前实际显示的位置和角度留在 `CastOrigin`。动作期间，整牌和碎片都由这根骨骼承载。碎裂关键帧沿纸面纹理换成四块相接的碎片，发出一次 `impact`。碎片短距离散开，并在 0.18 秒内消散。回到待机后悬牌重新浮动。牌效仍由 `GameDirector.ts` 提交 `play-card` 命令。状态为已接入主游戏，供试玩。攻击实机预览（历史路径已撤下 `../../output/playwright/lantern-keeper-card-shatter-20261129/attack.webp`） · 格挡实机预览（历史路径已撤下 `../../output/playwright/lantern-keeper-card-shatter-20261129/prepare.webp`）

## 2026-11-26 · 焦土迷宫羊皮纸底图

用户确认素羊皮纸样式。`assets/ashen-labyrinth/interface/route-parchment.png` 是 Codex 内置 ImageGen 产出的 768×2048 原始 PNG，纸色参考 `assets/ashen-labyrinth/paper-back.png`。文件和输出原稿逐字节一致，SHA-256 为 `193d2021f23dd424dc9d8c6211b3354ddc0043f588ee672c5ecf90698adbb228`。

`RouteMapPanel.prefab` 与 `RouteMapPopup.prefab` 绑定同一个 SpriteFrame。`RouteMap.ts` 把底图放在滚动内容根节点上，由原生裁切区域裁切，随内容滚动。`RoutePoint.ts` 在纸面上使用深色文字和图标，状态沿用原生选路模型。验收检查两种桌面尺寸的对比、滚动位移和单击节点。

生成提示词

> Edit the supplied game card paper by transforming its parchment material into a full-bleed 3:8 tall vertical map paper strip. Keep its warm light honey-beige paper tone and restrained natural grain. Remove the card frame and the geometric symbol. The result is an entirely blank flat sheet of clean antique parchment with softly aged edges, very fine vellum fibers, and two or three understated horizontal fold creases. Uniform bright warm beige center for dark game route lines and labels. No map drawings, no contour lines, no objects, no ornaments, no logos, no writing, no numbers, no symbols, no wooden frame, no tabletop, no shadows outside the paper. It is only the paper that a map would be printed on. Entire image covered by parchment with subtle edge aging, suitable for a long vertical game UI scroller.

## 2026-11-26 · 焦土迷宫地图节点图标

The end 用户要求使用现成的节点图标。`assets/resources/ui/map-icons/` 收纳 Tabler Icons v3.53.0 官方 PNG。原图为 240×240 透明底，运行副本仅反转 RGB 将黑线换成白线，保留原图形和 Alpha，进入地图后由 Sprite 按节点状态着色。资源目录保留官方 MIT 许可证。 [Tabler Icons PNG](https://github.com/tabler/tabler-icons/tree/v3.53.0/packages/icons-png) · [MIT 许可证](https://github.com/tabler/tabler-icons/blob/v3.53.0/LICENSE)

| 资源 | 地点类型 | Tabler 原名 |
| --- | --- | --- |
| `battle.png` | 战斗 | `swords` |
| `elite.png` | 强敌 | `skull` |
| `rest.png` | 休整 | `campfire` |
| `unknown.png` | 补给和搜刮 | `question-mark` |
| `home.png` | 营地 | `home-2` |

五张 SpriteFrame 居中注册，由 `assets/prefabs/ui/RoutePoint.prefab` 绑定，用 `assets/game/presentation/map/RoutePoint.ts` 以 62×62 逻辑单位显示。交互与只读视图共用同一图标尺度，主图继续通过原生按钮响应。验收检查 Pink/Cocos 导入、共享问号图标、主图与只读地图滚动、两种窗口尺寸及单次点击结果。

## 2026-11-21 求生者单件制作 · 脸部精修参考

按部件制作，第一件为青年脸部与颈根。脸模校形以精修侧光稿的眼睑、鼻翼、唇缘、耳廓为直接对照，用对应的 16 位正交深度确定距离。人物造型、绑定与三渲二动作分阶段验收。

精修稿及两张 768 × 710 单通道深度裁切保存在 [脸部参考目录](../../art-source/ashen-labyrinth/battle-survivor/model/parts/01-head/references/)。`face-detail-review.png` 并列同一局部的精修侧光稿、原深度再照明及新深度再照明。裁切相对于定稿头部面板的坐标、线性深度编码、源文件哈希与方向光校验见 `reference.json`。这组资料的美术状态为待审阅。

## 2026-11-21 青年求生者正交深度参考

本组资料供 Blender 角色校形使用，状态为待美术审阅。头部取自用户定稿的 `head-turnaround.png`，全身取自腿部加长后的 `turnaround-golden-master.png`。头部原尺寸为 2076 × 758，全身原尺寸为 5539 × 3467。两张整图和正面、朝画面右方的侧面、背面各自的单图位于 [模型深度参考目录](../../art-source/ashen-labyrinth/battle-survivor/model/depth-guides/)。

数据采用 16 位单通道线性 PNG。数值 0 表示背景，32768 表示相机轴的相对原点。其余有效灰度在三个方向和两个尺寸之间共用全身高度的 −0.22 至 +0.22 范围，较亮的位置更靠近对应相机。在 Blender 中按 Non-Color 读取，沿相机轴对照可见表面。裁切、符号、原稿哈希、面部配对点和校验结果见同目录 `guide.json`。

可将 `Survivor-depth-reference.blend` 中的「头部 · 正交深度参考」或「全身 · 正交深度参考」集合作为参考追加到角色工程。六张纹理已打包到该文件并按当前模型的单位对齐。Blender 4.5.15 重读参考库时逐张核对了文件哈希和一个 16 位像素样本。

先以鼻尖、下巴、耳轮及外轮廓核对正交位置，再检查眼睑、围巾与披风的层次。头发下面的头皮、披风里面的肩背和被遮住的远侧肢体仍需推定。预览中的侧光图由深度梯度生成。游戏演员、绑定与动作另行验收。

## 2026-11-20 青年求生者持牌左手

R3 把左手腕、纸牌夹持点登记到同一坐标系，拇指在牌前，食指在牌后，中指有独立屈伸。肘端布褶连续承接前臂，撑地时使用手掌真实轮廓求接触高度。35 张透明图像与 45 根骨骼保存在 `art-source/ashen-labyrinth/battle-survivor/spine/survivor.spine`。以 `spine/preview/left-hand-motion-r3.gif` 与 `spine/preview/left-hand-comparison.png` 核对袖口和手指，验收明细在该目录的 `verification.json`。

## 2026-11-20 青年求生者动作复审

动作修订以黄金腰线版右侧面为造型基准。肘、膝按身体关节重新绑定，衣料跨关节变形。手在匣口取牌，离手继承手腕速度，已经飞出的牌可以独立于受击播放。倒下动作记录了衣摆接地变形和分时落脚。工程保留五段人物主动作和两条持牌辅助轨道。修订记录见 `art-source/ashen-labyrinth/battle-survivor/spine/motion-review.md`，可编辑包为 `art-source/ashen-labyrinth/battle-survivor/survivor-spine-3.8.75-r2.zip`。

## 2026-11-19 焦土迷宫青年求生者骨骼动画

战斗演员以黄金腰线三视图的右侧面拆件。静置时核对头肩与腿部比例，持牌站姿在 `idle` 时间线展开。32 张透明图像对应 37 根骨骼、33 个插槽、3 片加权披布和 2 条腿部 IK。卡牌在 `attack` 第 0.36 秒离手，第 0.58 秒命中。角色工程位于 `art-source/ashen-labyrinth/battle-survivor/spine/survivor.spine`，原生 Prefab 位于 `assets/prefabs/actors/AshenSurvivor.prefab`，独立动作场景为 `assets/SurvivorSpineReview.scene`。同目录 `verification.json` 和 `delivery.json` 分别记录实播与异地解包复核。动作的视觉状态为待评审。

## 2026-11-19 焦土迷宫怪物与战斗背景

本轮造型以用户最后提交的三怪原图为准。灰灯蛾、叩石螯、垂幡守像的可见部位从该图分取。翅根、螯指和披布转动时会揭开遮挡，关节内部用独立补绘纹理补足。脚底基准、插槽顺序、各部件的轮廓来源和旋转中心记录在各自的 `parts-register.json`。

| 怪物 | 透明 PNG（含专用衬层） | 骨骼及控制 | 攻击节奏 |
| --- | ---: | ---: | --- |
| 灰灯蛾 | 16（1 张衬层） | 17 | 收翼后俯冲，0.43 秒接触 |
| 叩石螯 | 14（2 张衬层） | 16 | 抬螯、合指，0.55 秒接触，两条近侧腿使用 IK |
| 垂幡守像 | 18（4 张衬层） | 16 | 石座固定，收袖后原地挥臂。原版攻击全长 1.24 秒，0.68 秒的 impact 结算一次伤害，垂幡随双段加权骨骼摆动。 |

每只怪提供 Spine 3.8.75 编辑工程以及待机、预备、攻击、受击、死亡五段动作。资源包还包含折光回廊与沉灯井庭两张空场背景，构图保留左右站位及手牌区。原生播放记录见 [制作与播放核验](../../art-source/ashen-labyrinth/battle-bestiary/verification.json)，目录和使用方式见 [战斗素材包](../../art-source/ashen-labyrinth/battle-bestiary/README.md)。
