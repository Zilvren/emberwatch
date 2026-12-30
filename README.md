# The end

## 当前游戏

2026-12-30 · 营地可选择[魔术师或战士](docs/designs/professions.md)，两者进入同一个 Pink/Cocos 游戏，共用地图和 30 种怪物。「打击」「防御」各有一份定义，卡面随职业切换。[魔术师](docs/designs/four-suit-rebuild.md)持有四面骰，战士使用无骰模板和战士奖励池。

- `npm run build:web` 导出当前游戏，再用 `npm run preview` 进入[营地](http://127.0.0.1:7457/)。
- `npm run cards` 启动[内容工坊](http://127.0.0.1:7460/)。`npm run check:workshop` 核对配置覆盖，`npm run test:workshop` 验证编辑和游戏加载。
- 2026-12-30 已确认新版从新档开始。正式游戏使用 `the-end.run.four-suit.v6`，启动时清理旧版进度和旧备份，之后正常续玩。工坊试牌不读写玩家进度。存档、备份和本地存储数据库由 `.gitignore` 排除。详见[存档边界](docs/architecture.md#存档边界)。

## 项目基础

Pink/Cocos 回合制探索卡牌游戏。当前新局从焦土迷宫门前营地出发，进入 60 个节点的树状地图。玩家可以搜刮、作战、清理路径后折返，或通过裂隙撤离。抵达中央后可直接穿过，也可主动挑战首领。

适用项目为 The end。2026-12-26 更新，状态为本地开发与验证入口。OpenViking 归档于 `viking://~/resources/projects/the-end/docs/README.md`。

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

[正常入口](http://127.0.0.1:7457/) 使用玩家进度。[固定种子调试](http://127.0.0.1:7457/?seed=17&save=off) 固定种子且不保存。[直接进入遭遇](http://127.0.0.1:7457/?seed=17&save=off&preview=encounter) 使用相同的场景和游戏命令。

- 地图支持滚轮缩放、拖拽平移、预览石门和取消。确认开门不强制移动。
- 可点击选牌再点目标，或拖向有效区域。长按手牌可读详情，战斗中可查看牌堆。
- 营地“日志”记录任务。首次成功出发自动完成入场任务。正式探索结束过一天，取消出发不扣费，没有每日物资扣除。
- 当前保存 v6，兼容已登记章节的 v5。遇到不支持的版本请保留原档。重开需要确认。

## 内容编辑

```powershell
npm run cards
```

[本地内容工坊](http://127.0.0.1:7460/)首页默认列出全部卡牌。选牌后在右侧「所属职业」设置魔术师、战士或全职业共用。点「新建卡牌」时也能指定职业和是否入池。「共用」可对照同一张牌的两个职业模板。职业页签同时列出共用牌和专属牌。按 Ctrl+K 查找卡牌、怪物、房间、文案与配置路径。「运行游戏」载入整份草稿，隔离玩家存档。普通游戏读取导出时的配置。

修改游戏内容时同步更新工坊，确保从同一份数据编辑、校验、保存和运行。Ctrl+S 仅写有变化的表，备份在 `temp/card-editor-backups/`。详见[使用手册](docs/card-editor-usage.md)、[接入设计](docs/card-editor-design.md)与[验证记录](docs/card-editor-verification.md)。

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
