# 卡牌稀有度

适用项目为《The end》，范围为焦土迷宫的战斗卡和物资卡。更新于 2026-12-05（状态：三档稀有度与哑光竖签实装已通过测试与构建，实机观感待玩家试玩最终确认）。OpenViking URI：`viking://~/resources/projects/the-end/designs/card-rarity.md`。

## 2026-12-05 · 精简为三档稀有度与「沉灯全画 × 哑光竖签」表现

用户确认将稀有度由四档精简为 **三档（低 → 高）**：

| 档位 | 字段名 | 定位与迁移 | 竖签低饱和配色 |
| --- | --- | --- | --- |
| **普通** | `common` | 常规日常可用牌（如旧麻绳、常规基础战斗候选） | 哑光烟灰铁（`#322e39` / 边 `#aea69d`） |
| **稀有** | `rare` | 进阶构筑与中坚装备/物资（原 11 张 `epic` 并入本档，含盾矛、封装电池等） | 哑光氧化雾灰青（`#263e4a` / 边 `#aaccd8` + 内微线） |
| **罕见** | `scarce` | 极低频高价值关键牌（原 3 张 `legendary` 迁入本档：`dragon_blood`、`dragon_slayer`、`ration_voucher`） | 哑光沉灯暗金（`#433423` / 边 `#e5ca96` + 内微线） |

### 视觉识别规则变更（2026-12-05 已确认）

1. **统一外框，不再用大石拱区分稀有度**：全卡共用圆角暖古铜外框 + 45° 内切角内微线与暗灰紫黑曜石底，避免视觉臃肿或撞脸《杀戮尖塔》。
2. **稀有度由低饱和哑光竖签颜色表达**：竖签挂在战斗牌左上沉灯余火下方 / 物资牌右上负重环下方，零星星、零图标；**竖签底部造型 + 竖排思源宋体两字区分类型**（攻击尖尾、技能切角平底、武器/能力双柱拱口、物资内凹票孔），**竖签配色区分普通 / 稀有 / 罕见**。
3. **能量火焰全品级统一色**：战斗牌左上沉灯余火保持统一暖烬色（仅体力不足时熄为冷灰），绝不按稀有度变色，防止浅色误导低费。
4. **投放权重**：`RewardRules.ts` 中 `STANDARD_GRADES = ['common', 'rare']`，第 0～16 层线性插值：`battle: { scarce: [0.014, 0.053], common: [74, 56], rare: [26, 44] }`，`supply: { scarce: [0.016, 0.070], common: [71, 60], rare: [29, 40] }`。

### 当前实现路径与验证

- 规则与数据：`assets/game/core/content/CardCatalog.ts`、`assets/game/core/systems/RewardRules.ts`、`assets/resources/data/cards.json`、`tests/card-rarity.test.cjs`
- 界面与贴图：`assets/game/presentation/cards/CardPresentation.ts`、`assets/game/presentation/cards/SupplyCardFace.ts`、`assets/game/presentation/ui/RecipeCardView.ts`、`assets/ashen-labyrinth/interface/card-rarity.png`（保留 `card-rarity.plist` 原格位，`scarce` 复用 `legendary` 框槽，闲置 `epic` 列打包 12 枚竖签 + 余火 + 负重章 + 分割线）
- 网页工坊：`tools/card-editor/editor.js`、`tools/card-editor/card-component.css`
- 验证状态：2026-12-05 `typecheck`、`check:architecture`、`npm test`（218/218）与 `npm run build:web` 全部通过；实机 `1440×900` 浏览器核查战斗手牌、熄灰态、物资奖励与牌组弹窗正常；最终视觉满意度待用户实机试玩确认。

---

## 历史四档设计与评审归档（2026-11-28 ～ 2026-11-29）

以下保留四档时期的石拱卡框与通用牌底演进记录，作为历史决策参考：

## 已确认的规则（2026-11-29 历史版）

稀有度表示一张卡在对应奖励来源里有多难遇到。当普通战斗卡更适合当前牌组，或普通物资的兑换价值和重量更适合剩余的行囊空间时，玩家有理由选择更常见的卡。

战斗卡和物资卡共用普通、稀有、史诗、传说四档。普通要读作日常可用的卡，稀有的色调偏冷蓝，史诗用低饱和暗紫，传说用明亮的暖金。两类卡都通过框体造型和牌面的同档配色表达稀有度。

探索中能随机获得的卡标稀有度。仅随初始牌组固定发放的牌标「基础」，仅由效果生成的临时牌标「临时」。一张牌如果也能从随机发现中获得，就适用随机卡的档位规则。

## 卡面怎样表现稀有度

2026-11-28 玩家确认，四档完全依靠卡框自身的造型与配色辨认，战斗卡与物资卡共用，画风沿用焦土迷宫。普通卡用近乎平直的暖石顶边和轻微切角。从稀有开始，两肩抬起，形成第一道完整的冷蓝石拱。史诗沿用稀有卡的单拱。按玩家指定的手牌辨识度标准，本轮选用宽阴刻，暗紫拱面上凿出一段折返的迷宫纹，槽底压暗，槽口保留灰紫色的受光边。玩家同意采用更亮、更尖的传说金框。

正式卡面从同一图集取画，覆盖战斗手牌、发现和搜刮奖励，以及牌堆、行囊和仓库的大卡。工坊的「物资卡」和战斗卡奖励设置可编辑稀有度、同档权重，预览使用同一图集。随机牌及物资卡未填档位时按普通处理。仅固定发放的基础牌与临时牌使用现有牌面。首轮把封装电池设为稀有、封章补给券设为罕见，旧麻绳按普通投放。战斗候选中的盾矛为史诗，屠龙宝刀和龙血为传说。四档均可在工坊配置。

在 Pink/Cocos 隔离战斗预览中，将同一张「滑步」放在同一手牌位置，固定暗紫石材、迷宫线宽、雕刻深度和左上方光照，只切换凹凸方向。在 1440×900 和 1024×768 两种窗口里，阴刻槽底的连续暗部都更容易看清转折。浮雕顶面的亮部接近拱面原有的高光。对照图上方是框面细节，下方是 1024×768 窗口的手牌原尺寸截取。卡名、体力、插画与游戏状态已逐项核对。这次试排用于选定雕法，四档并排辨识仍待后续评审。[原尺寸雕法对照](../../output/designs/card-rarity-frames/single-arch-carving/hand-comparison.png) · [战斗手牌全景](../../output/designs/card-rarity-frames/single-arch-carving/battle-hand-1024.png) · [史诗卡透明样框](../../output/designs/card-rarity-frames/single-arch-carving/epic-incised.png)

获准采用的传说方案保留单拱，将拱顶收为浅尖，两肩随拱梁各向外挑出一个短尖。拱顶朝光的切面用浅金黄，长边和底框也有金色受光面，凹槽保留暖褐与灰紫暗部。拱肩的迷宫纹沿两条侧边走到底边，在下框的阶形折返处接成完整图案。[同一张「滑步」的史诗与传说](../../output/designs/card-rarity-frames/gold-gate/combat.png) · [同一张「封章补给券」的两档卡框](../../output/designs/card-rarity-frames/gold-gate/supplies.png)

在 1440×900 和 1024×768 的隔离战斗预览中，固定同一张「滑步」的位置切换两副框，比对名称、体力、插画和效果区域的截图像素，两种窗口均一致。把两副框分别套在相邻的两张「滑步」时，小窗口手牌中仍能看到金框尖顶和外肩。物资预制体另核对了「封章补给券」的居中名称、价值 6 物资点和砝码上的 1。试排前后导出的游戏状态一致。透明样框为 568×952 像素，可叠在 224×340 设计单位的卡面外。[小窗口战斗手牌](../../output/designs/card-rarity-frames/gold-gate/battle-hand-1024.png) · [传说透明样框](../../output/designs/card-rarity-frames/gold-gate/legendary-frame.png) · [轮廓参照](../../output/designs/card-rarity-frames/gold-gate/construction.png) · [原画](../../output/designs/card-rarity-frames/gold-gate/painted-source.png) · [绘制提示](card-rarity-frames/gold-gate/imagegen-prompt.txt)

早期样稿先后尝试了卡名上方的独立小场景和与拱框连成一体的石阶。玩家认为前者突兀，后者的四档仍难以分辨。下表和配图记录已评审的内拱样稿。

| 档位 | 卡框内沿怎样变化 |
| --- | --- |
| 普通 | 暖灰石拱一笔贯通，两肩平顺，卡名上方留空。 |
| 稀有 | 冷蓝左框的倒角折入拱腹，形成一小段阶梯状的承托石，右肩保留素面。 |
| 史诗 | 暗紫拱肩从左右两侧分别伸出石阶，左长右短。中段留一段平顺的拱，阶梯的深度靠明暗两块石面交代。 |
| 传说 | 两肩的石阶接成横跨卡顶的内拱，刻出一长一短两个透空槽。暖金嵌线沿框侧折入、绕过石槽并在另一侧收回，深色牌底透过开口。 |

![卡名上方的内沿，左上普通、右上稀有、左下史诗、右下传说](../../output/designs/card-rarity-frames/stone-arch/headers.png)

石料的灰紫背光、暖杏受光面和哑光笔触取自游戏已经使用的上行石阶牌背、下行拱廊牌背和石廊原画。四档共用向两肩过渡的浅拱、略微内收的长边与收脚。金线沿雕刻的受光面走，静止时也能看清。[与现有抽牌背同场对照](../../output/designs/card-rarity-frames/stone-arch/game-art-comparison.png) · [金框掠光动效](../../output/designs/card-rarity-frames/stone-arch/legendary-sheen.webp)

在隔离的 Pink/Cocos Web 游戏构建中，以同一张「封章补给券」和同一张「逆相探针」比较四档，核对名称、插画、价值与砝码、体力和效果。又在检修暗槽的搜刮界面与实际战斗手牌中试排，检查了 1440×900、1024×768 两种窗口。手牌中的两张「滑步」临时套用史诗和传说框，用于比较相同插画的轮廓。试排只改变本次画面，前后导出的游戏状态一致。[四档物资卡](../../output/designs/card-rarity-frames/stone-arch/supplies.png) · [四档战斗卡](../../output/designs/card-rarity-frames/stone-arch/combat.png) · [搜刮界面](../../output/designs/card-rarity-frames/stone-arch/loot-scene.png) · [战斗手牌](../../output/designs/card-rarity-frames/stone-arch/battle-hand.png) · [小窗口手牌](../../output/designs/card-rarity-frames/stone-arch/battle-hand-small.png)

该轮试排图集按左上、右上、左下、右下排列，每格 568×952 像素，对应 284×476 设计单位。美术参照在 `art-source/ashen-labyrinth/combat-ui/`，场景原画在 `assets/ashen-survivor/light-cut-passage.png`。[透明卡框图集](../../output/designs/card-rarity-frames/stone-arch/frames.png) · [拱肩绘制原图](../../output/designs/card-rarity-frames/stone-arch/painted-lintels.png) · [ImageGen 内置工具绘制提示](card-rarity-frames/stone-arch/imagegen-prompts.txt)

## 金色卡的试玩目标

战斗发现与物资搜刮分别调节出现频率。以十趟完整探索为尺度，初版目标是约三趟在战斗发现时至少见到一张金色候选，约一趟在搜刮时至少见到一张金色物资。两种来源分别统计。候选一旦展示即计入本趟，同类金卡在该趟出现多次也只计一趟。玩家后来如何选牌、是否拿取或成功带回物资，都不影响本次展示的记录。

从第一处能随机发现战斗卡或搜到物资的地点起，就有小概率见到相应的金卡。初配在第 0 至 16 层之间线性插值。战斗候选每处的传说概率从 1.4% 升至 5.3%，搜刮物资从 1.6% 升至 7.0%。按 12,000 张生成地图、每个路口等概率选后续房间并走完全程估算，至少遇到一张传说战斗卡的比例约为 30.5%，至少遇到一张传说物资的比例约为 10.1%。

## 奖励如何抽取

奖励地点先按所属来源和地图深度抽稀有度，再按该档内各张卡的权重抽具体卡。往一个已有金卡的池中添加金卡，会增加该档可遇到的品种。在工坊调卡牌权重可以改变同档内各张卡的相对机会，地点的档位概率单独配置。

一次战斗发现三选一只判定一次出金，最多展示一张传说卡。命中时，传说卡随机占一个候选位置，其余候选从有可用卡的普通、稀有、史诗三档抽取，同一候选只出现一次。该战解锁的拳流派终结技仍占固定名额，若配置为传说，同组已用掉传说名额。之后遇到的发现点会各自判定出金，因此同一趟探索可多次见到传说卡。

每趟探索独立抽取。即使此前连续十趟没见金色物资，下一趟也按玩家走到的地点和深度计算出金机会。首轮试玩接受这种运气差异。

## 现有实现

焦土迷宫在 `assets/game/core/systems/RewardRules.ts` 按层数和来源抽档，再按 `assets/resources/data/cards.json` 的 `rewardWeight` 抽卡。`CardCatalog.ts` 校验四档和可用卡牌身份。`SaveRepository.ts` 兼容旧签名，新增存档允许修改稀有度和焦土迷宫投放权重，重载后已展示的候选 ID 保持原序。原生显示由 `CardPresentation.ts` 叠放纸底和框体。游戏和 Web 工坊的素材坐标见 [原生资源规格](production-asset-spec.md)。

Pink/Cocos Web 正式构建已走通随机搜刮、入袋、返营入库与兑换。实际选到的金框战斗卡也在后续战斗抽到，重载后可继续。旧存档试样可领取保存时已经展示的物资。测试覆盖 1440×900 和 1024×768 两种窗口。[传说候选](../../output/designs/card-rarity-frames/in-game/battle-discovery-1440.png) · [普通、稀有、史诗](../../output/designs/card-rarity-frames/in-game/three-grades-1024.png) · [战斗手牌](../../output/designs/card-rarity-frames/in-game/hand-1024.png) · [已入库的传说物资](../../output/designs/card-rarity-frames/in-game/warehouse-1024.png) · [工坊改档预览](../../output/designs/card-rarity-frames/in-game/editor-epic.png)

## 2026-11-29 · 四档手牌原尺寸对照

《The end》在 `cyb/202611` 的 Pink/Cocos 战斗预览中，使用 `HandPresentation.ts` 创建的原生手牌和 `CardPresentation.ts` 的运行图集。四张均显示「滑步」，牌名、1 体力、原插画和 4 点格挡一致。沿用正常手牌缩放，摆齐卡底并留出间距，依次套普通、稀有、史诗、传说。对照图为真实战斗截图的原尺寸裁切。复核时传说的尖顶最醒目，普通的平顶清楚，稀有与史诗的拱形最接近，主要靠冷蓝、暗紫和拱顶阴刻辨认。区分度待玩家评阅。[1440×900 截取](../../output/designs/card-rarity-frames/hand-scale-comparison/1440x900-cards.png) · [1024×768 截取](../../output/designs/card-rarity-frames/hand-scale-comparison/1024x768-cards.png) · [战斗全景](../../output/designs/card-rarity-frames/hand-scale-comparison/1440x900-battle.png)

## 2026-11-29 · 全卡牌通用牌底

玩家确认由边框承担稀有度识别。普通的暖石平顶、稀有的冷蓝单拱、史诗的暗紫阴刻和传说的金色尖拱形成四档外观。所有卡牌共享一张迷宫拓印底。左侧冷青灰过渡到中部烟紫，右侧接入磨旧的铜红和赭色。选中和悬停使用同一套提亮规则。

底稿从营地铜版迷宫和石廊的冷暖关系取意，保留一段磨损的八角回廊。颜料的变化穿过回廊转折，刻痕和纸纤维落在同一张拓印上。插画四沿渐薄，露出所在位置的色彩和刻痕。手牌标题下有短线，体力写在暖铜圆印里。物资卡在居中名称下显示价值，重量写在砝码上。

参考《杀戮尖塔》的规则区留白和《炉石传说》的冷暖材质交接，焦土迷宫以同一底稿的浅洗版本承接深墨文字。插画底部的铜色和青灰在窄过渡带里接入浅纸。展开说明时浅纸抬到题头下方，物资卡的分界贴合画窗和说明长度。[Mega Crit 官方卡牌画面](https://www.megacrit.com/images/ss26.jpg) · [暴雪官方卡牌 Last Stand](https://hearthstone.blizzard.com/en-us/cards/84292-last-stand/) · [暴雪官方卡牌《巫妖王》](https://hearthstone.blizzard.com/en-us/cards/42818-the-lich-king/)

战斗、奖励、行囊、牌堆和仓库经由 `assets/game/presentation/cards/CardPresentation.ts` 取材质。游戏和工坊共享 `card-vellum.png`，插画四沿的透明度渐变让下方颜料透出。底稿与提示词保存在 `art-source/ashen-labyrinth/combat-ui/`。观感待玩家评阅。[四档实际手牌](../../output/designs/card-rarity-frames/maze-vellum/1440x900-cards.png) · [小窗口](../../output/designs/card-rarity-frames/maze-vellum/1024x768-cards.png) · [物资仓库](../../output/designs/card-rarity-frames/maze-vellum/warehouse.png) · [上轮实机对照](../../output/designs/card-rarity-frames/unified-paper/1440x900-cards.png)
