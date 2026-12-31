# The end · 战斗顶栏图标

2026-12-31。正式 Web Desktop 使用 E3 牌组和 T2 背包、地图、齿轮。读图与操作规则见[美术规范](../../art-bible.md)和[实机验收](../../art-validation.md#battle-navigation)。本次只换导航图标，手牌模板、实际卡背、抽弃牌堆以及营地独立的声音与设置控件保持原状。

| 原生操作 | 选定图形 | 生产母稿 | 战斗图集 | 星辉高台图集 |
| --- | --- | --- | --- | --- |
| 牌组 | E3 手绘宽剑牌叠 | `sword-deck.png` | `cards` | `deck` |
| 物资背包 | T2 卷毯背包 | `traveler-pack.png` | `bag` | `bag` |
| 地图 | T2 卷轴地图 | `parchment-map.png` | `map` | 地图内不再显示进入地图的按钮 |
| 设置 | T2 哑光齿轮 | `settings-gear.png` | `settings` | `settings` |

## E3 牌组与 T2 其余三枚图标

2026-12-31。用户选用海青剑牌、卷毯皮包、路线地图与哑光齿轮。地表战斗使用 [B2 青石顶板](../battle-rail/README.md)，手牌、抽弃牌堆和营地独立设置分别管理。上一轮 A、B、B、A 图标选稿留档。

E3 由 `painted-deck.js` 分别摆放三张手绘牌，前牌使用放大剑，按原比例渲染。背包和地图保留 T2 的 40% 加高，齿轮不拉伸。由 `docs/designs/ui/battle-rail/navigation/rounded.js` 读取用户提供的透明图和新齿轮，`outline.js` 绘制外轮廓。重建母稿时先运行[独立评审](../battle-rail/navigation/README.md)，再执行 `node output/designs/ui/battle-rail/navigation/export.cjs`，输出在 `output/designs/ui/battle-rail/navigation/approved/`。以透明留边补为 210 像素正方形，保留已选物件比例。正式构建只加载原生图集。

`battle-hud.navigation` 控制战斗导航的普通与触控显示尺寸，工坊可在「资源 → 战斗界面 → 战斗导航」编辑。[正式运行记录](../../../../output/designs/ui/top-icons/native/live.json)与[图集像素检查](../../../../output/verification/navigation-e3/pixels.json)独立于试配页。

## 制作和复现

四张透明母稿保存在 `art-source/ashen-labyrinth/interface/navigation/`。保留原画比例和透明边距。`tools/navigation-art.cjs` 将这组母稿交给两套图集生成器。若要重新打包已确认的图标，在项目根目录执行下面两行。正常构建不重新绘制图标。

```powershell
node tools/author-battle-hud.cjs --navigation-only
node tools/author-terrace-icons.cjs --navigation-only
```

战斗与奖励读取 `assets/resources/art/battle-hud.png` 和 `assets/config/presentation/battle-hud.json`。地图读取 `assets/resources/art/onion-map/terrace-icons.png` 和 `assets/config/presentation/terrace.json`。按钮绑定见 `StatusBarBattle.ts`、`VictoryControls.ts` 和 `ExpeditionBar.ts`。战斗中打开牌组的命令为 `bag`，物资背包为 `supply-bag`，按命令名和贴图名分别核对。内容工坊通过「资源 → 战斗界面」和「资源 → 星辉高台」读取同一份图集。

## 正式资源复核

完成 `npm run build:web` 后运行以下命令。验证入口只把存档放在页面内存里，使用游戏实际加载的图集。另开终端运行 `node output/designs/ui/top-icons/verify.cjs`，用鼠标依次检查四个按钮，再查看地图和战利品页。

```powershell
node tools/stage-art-review.cjs
node output/designs/ui/top-icons/native.cjs
```

## 2026-12-30 旧图标选稿记录

[三组原生试配及原版](../../../../output/designs/ui/top-icons/compare.png)用同一局面、挂点和热区对照。混搭顺序为牌组、背包、地图、设置，用户的选择是 `ABBA`。图集原稿通过内置 imagegen 生成，[生成提示词](../../../../output/designs/ui/top-icons/paint/prompts.txt)随试配原稿保留。评审页读取 `output/designs/ui/top-icons/paint/` 下的 `field-kit.png`、`satchel.png`、`album.png`、`original-hud.png`。可从 OpenViking 的 `choices/` 目录取回这四个文件。运行 `serve.cjs` 后分别运行 `capture.cjs` 与 `interaction.cjs` 生成评审对照图并验证混搭。上述脚本从 `output/designs/ui/top-icons/` 运行。

OpenViking 目录为 `viking://~/resources/projects/the-end/designs/ui/top-icons/`。历史方案位于 `choices/`，旧版接入证据位于 `native/`。
