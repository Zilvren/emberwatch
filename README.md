# The end

## 四面骰 · 可玩重做分支

2026-12-20，`codex/four-suit-rebuild`。从主线快照 `5a7e1ea` 建立。默认 Web 入口已经是 64 血四面骰、12 张起手、72 张奖励牌、30 种怪物及越肩白模战斗。查看[玩法与数据表](docs/designs/four-suit-rebuild.md)和[验证范围](docs/four-suit-verification.md)。旧版表、工坊和前代存档继续兼容。

- `npm run build:web` 导出，再用 `npm run preview` 进入[星空营地](http://127.0.0.1:7457/)。
- [直接试打](http://127.0.0.1:7457/?seed=17&save=off&preview=encounter)使用隔离局。可指定 `enemy=b01` 或 `enemy=s01&partner=s02`。旧版保存的旅程使用 [classic 入口](http://127.0.0.1:7457/?campaign=classic)。
- `npm run cards` 启动[四面骰数值工坊](http://127.0.0.1:7460/four-suit)。`npm run test:suits` 跑规则与内容回归，`npm run test:suits:web` 核对最近导出的原生界面。
- 默认存档键 `the-end.run.four-suit.v1` 和原来的 `the-end.run.v1` 分开。需要沿用营地进度时，请在原来的浏览器与地址打开。

## 项目基础与旧版开发入口

Pink/Cocos 回合制探索卡牌游戏。当前新局从焦土迷宫门前营地出发，进入 60 个节点的树状地图。玩家可以搜刮、作战、清理路径后折返，或通过裂隙撤离。抵达中央后可直接穿过，也可主动挑战首领。

适用项目为 The end。2026-12-18 更新，状态为本地开发与验证入口。OpenViking 归档于 `viking://~/resources/projects/the-end/docs/README.md`。

## 开始开发

使用 Node 24 和项目锁文件。规则和数据检查不需要启动 Pink。

```powershell
npm ci
npm run verify:core
```

要运行游戏，用 Pink 打开工程和 `assets/TheEnd.scene`。当前版本取自 `.pink/settings.json`。Windows 默认使用 `C:/software/work/PinK/PinK.exe`，自定义安装位置可设置 `PINK_EXECUTABLE`。

```powershell
npm run build:web
npm run preview
```

[正常入口](http://127.0.0.1:7457/) 使用玩家进度。[独立试玩](http://127.0.0.1:7457/?seed=17&save=off) 固定种子且不保存。[直接进入遭遇](http://127.0.0.1:7457/?seed=17&save=off&preview=encounter) 使用相同的场景和游戏命令。

- 地图支持滚轮缩放、拖拽平移、预览石门和取消。确认开门不强制移动。
- 可点击选牌再点目标，或拖向有效区域。长按手牌可读详情，战斗中可查看牌堆。
- 营地“日志”记录任务。首次成功出发自动完成入场任务。正式探索结束过一天，取消出发不扣费，没有每日物资扣除。
- 当前保存 v6，兼容已登记章节的 v5。遇到不支持的版本请保留原档。重开需要确认。

## 内容编辑

```powershell
npm run cards
```

[本地内容工坊](http://127.0.0.1:7460/)的 16 个页面编辑 13 张表。按 Ctrl+K 切页或查找卡牌、怪物、房间、文案、参数和色值。可直接进入[手牌排版](http://127.0.0.1:7460/theme?tab=layout)、[拳法组合](http://127.0.0.1:7460/limits?tab=combos)或[文案库](http://127.0.0.1:7460/texts)。卡面下方可选对手和搭配牌直接试打，顶部「试玩草稿」可从营地试整局。两者均不写项目或存档。首次试玩和修改游戏脚本后要先构建。

在[翻找行囊](http://127.0.0.1:7460/?card=rummage)中，卡面简述和详情均引用 `{handLimit}`。点来源可前往规则表修改。其他自定义说明通过「＋数值」插入引用，顶部「数值联动」可查找使用位置。

卡牌、物资、配方、起手和奖励池共用 `assets/resources/data/cards.json`。怪物数值在同目录的 `enemies.json`。营地、章节、遭遇、地图、掉落、规则上限、文案、资源映射、声音和动效在 `assets/game/core/content/*.json`。原生主题与卡面排版在 `assets/ashen-labyrinth/interface/theme.json`。Ctrl+S 校验整批后只写有变化的表，备份在 `temp/card-editor-backups/`。独立发行前重新构建。详见[工坊手册](docs/card-editor-usage.md)及[工坊验证](docs/card-editor-verification.md)。

## 原生资源

美术工作从[现行美术规范](docs/designs/art-bible.md)和[视觉速查](docs/designs/ui/art-direction/index.html)开始。按工作范围查[素材生产](docs/designs/production-asset-spec.md)、[验收与灰度对照](docs/designs/art-validation.md)或[历史决策](docs/designs/art-decision-log.md)。手牌模板已定稿，卡内插画另审。

`assets/TheEnd.scene` 的 `Canvas/GameRoot` 由 `GameDirector` 组装。场景中挂载的 `GameView.key`、`UIValue.key` 和 `ButtonAction.actionId` 分别承担界面身份、数值绑定和输入意图。改布局时保留标识、UUID 和 Prefab fileId。

| 需要修改的内容 | 所有者 |
| --- | --- |
| 营地、日志、技能、商店、仓库、地图、战斗、奖励、营火 | `assets/prefabs/screens/` |
| HUD、背包、工坊、牌堆与弹层 | `assets/prefabs/ui/` |
| 手牌与奖励卡面 | `assets/prefabs/cards/`、`assets/game/presentation/cards/` |
| 角色和动作 | `assets/prefabs/actors/`、`assets/ashen-labyrinth/`、`assets/animations/` |
| 羊皮卷、战斗背景和声音 | `assets/resources/art/`、`assets/resources/audio/` |
| 动态插图路径 | `assets/game/presentation/IllustrationCatalog.ts` |

普通构建不重新制作素材和布局。可选的 `npm run mcp` 使用本机 9527 端口，`node tools/mcp.cjs list` 可查看引擎工具。

## 按需验证

- `npm run verify:core` 检查纯规则和表，适合改动过程中频繁运行。
- `npm run verify` 检查所有数据、原生引用、架构、引擎类型和全部自动测试。
- 仅在需要完整试玩时运行 `npm run verify:web`。它在前述检查通过后导出，自动启动隔离的本地服务，用真实鼠标操作并回读存档。无需提前启动预览。
- `npm run test:web` 只对最近一次构建跑浏览器回归。`npm run measure:core` 测量预热后的逻辑会话和内存存档。
- 检查记录见 `output/verification/`，截图、音频事件和浏览器报告见 `output/playwright/`。二者属于可再生本地产物。

[开发流程与来源](docs/production-workflow.md) · [架构与数据所有权](docs/architecture.md) · [系统和待审项](docs/game-systems.md) · [卡牌工坊](docs/card-editor-usage.md) · [正式方向](docs/production-direction.md) · [当前地图](docs/designs/extraction-onion-map.md) · [美术](docs/designs/art-bible.md) · [验收](docs/vertical-slice.md)
