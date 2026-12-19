# 白模怪物原型：当回合即时回响（回响体 · 白模）

适用项目：The end（Pink/Cocos 4.0.0-beta.1）。日期：2026-12-18。状态：原型草案（工程实现与实机观察完成，机制手感与后续扩展待用户试玩确认）。归档于 `viking://~/resources/projects/the-end/designs/whitebox-echo-monster.md`。

## 1. 设计目标与定位

- 脱离既有 21 只希腊神话迷宫敌人，先通过独立白模验证新怪物机制方向，不修改既有正式怪池与原生 `.scene` 绑定。
- 以轻量化、单眼可读为前提，组合四项核心机制支柱：**护甲（敌方护甲）**、**多段攻击**、**攻击成长** 与差异化核心机制 **「当回合即时回响（Same-Turn Live Echo）」**。

## 2. 白模数值与规则（`echo-whitebox`）

- 名称：`回响体 · 白模`（独立原型注册表 `WHITEBOX_ENEMIES`，不进入 `encounters.json` / `LABYRINTH_ENEMIES`）。
- 基础面板：生命 `36`，基础攻击 `3 × 2`（多段 2 次，合计 6 点），回响护甲 `+6`，回响成长每段攻击永久 `+1`（`4×2`、`5×2`……），击败奖励物资 `2` / 选牌 `3`。
- **当回合即时回响（`echo: 'finale-guard'`）**：
  - 每回合开始默认意图为 **多段攻击（当前攻击 × 2）**。
  - 玩家打出**伤害牌**（`effect.type === 'damage'`）时，本回合意图保持/切回 **多段攻击**。
  - 玩家打出**任意非伤害牌**（格挡/技能/装备/治疗/抽牌/能力等）时，**当回合意图立即翻转**为 **回响守势：不攻击，获得 6 护甲且每段攻击永久 +1**。
  - 玩家可以通过决定本回合“最后一张牌出攻牌还是非攻牌”来即时改写敌人本回合的出手结果，在“立刻吃多段伤害”与“本回合免伤但放任敌人叠甲+永久成长”之间做实时博弈。
- **敌方护甲结算**：
  - 敌人在敌方回合获得的护甲会保留到下一个玩家回合结束，优先于生命值吸收玩家攻击与反击伤害。
  - 下次轮到敌人行动时先清空上一回合残留护甲，再结算本回合攻击或新护甲。

## 3. 相关代码与入口

- 预览直达入口：`http://127.0.0.1:7459/?preview=whitebox`（强制关闭存档，按标准档 3 体力直接进入与 `echo-whitebox` 的单人白模遭遇）。
- 核心规则：
  - `assets/game/core/content/LabyrinthEnemies.ts`（`WHITEBOX_ECHO_ID`、`WHITEBOX_ENEMIES`、`ENEMY_ECHO_CONFIGS`、`resolveEnemySpec`）
  - `assets/game/core/state/EnemyState.ts`（`armor`、`hits`、`intentArmor`、`intentGrowth`、`echo`）
  - `assets/game/core/queries/BattleQueries.ts`（`intentPerHitDamage`、`intentDamage`）
  - `assets/game/core/systems/EnemyTurn.ts`（`spawnFormation`、`resetEnemyEchoIntent`、`applyEnemySameTurnEcho`、`advanceEnemyIntent`）
  - `assets/game/core/systems/CombatRules.ts`、`assets/game/core/systems/CombatActionQueue.ts`、`assets/game/core/state/CombatEvents.ts`
  - `assets/game/core/state/BattleSaveValidation.ts`、`assets/game/core/state/MapSaveValidation.ts`
  - `assets/game/core/systems/ExplorationRules.ts`、`assets/game/core/SurvivalGame.ts`、`assets/game/application/GameSession.ts`
- 白模表现与界面：
  - `assets/game/presentation/actors/WhiteboxActor.ts`（程序化几何灰白模主体、双态回响光环、护甲六边形护盾与胸口甲值徽标、头顶即时状态条与规则提示、攻击/受击/蓄势/退场补间动画）
  - `assets/game/presentation/actors/ActorPresentation.ts`、`assets/game/presentation/GameRenderer.ts`
  - `assets/game/presentation/ui/EnemyIntent.ts`、`assets/game/presentation/ui/TideBattleLayout.ts`、`assets/game/presentation/cards/RewardScreenPresenter.ts`
  - `assets/game/presentation/dev/EncounterPreview.ts`、`assets/game/presentation/dev/SessionDiagnostics.ts`、`assets/game/presentation/GameDirector.ts`
- 单元测试：`tests/echo-whitebox.test.cjs`

## 4. 验收记录

- **技术通过**：
  - `npm run typecheck`、`npm run check:architecture`、`npm run check:content`、`npm run check:assets` 均零错误通过。
  - `npm test` 全部 `296/296` 通过（含新增 3 项 `echo-whitebox` 规则与存档往返测试，既有 293 项零回归）。
  - `npm run build:web` 构建成功。
- **视觉观察（1440×900 实机 Chrome 截图）**：
  - 第 1 回合开场：白模显示暖橙红双环与菱形核心，意图为 `3×2`，状态条 `即时回响 · 多段 3×2`，右侧血条 `36/36`，规则提示位于状态条上方且完全避开手牌区。
  - 打出非攻击牌（`护住要害`）：当回合立即切换为冷青色双六边形光环与核心，意图切为 `甲6`，状态条更新为 `即时回响 · 护甲 +6 / 攻 +1`，触发 `回响：护甲+6` 飘字。
  - 结束回合进入第 2 回合：玩家无伤（`50/50`），白模挂起青色六边形护盾与 `护甲 6` 胸牌，血条显示 `36/36 · 甲6`，意图成长为 `4×2`；控制台与页面零报错。
- **用户最终认可**：待用户亲自试玩 `http://127.0.0.1:7459/?preview=whitebox` 后确认手感、数值节奏及后续怪物家族扩展方向。
