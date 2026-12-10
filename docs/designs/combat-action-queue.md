# 战斗动作队列与结算卡牌居中展示设计

- 项目：The end
- 日期：2026-12-09（Asia/Shanghai）
- 状态：已确认并实装（参考《杀戮尖塔》`GameActionManager` 动作队列模式）
- OpenViking：`viking://~/resources/projects/the-end/designs/combat-action-queue.md`
- 相关代码：
  - `assets/game/core/systems/CombatActionQueue.ts`
  - `assets/game/core/systems/DamagePipeline.ts`
  - `assets/game/core/systems/CombatRules.ts`
  - `assets/game/core/SurvivalGame.ts`
  - `assets/game/core/GameReadModel.ts`
  - `assets/game/presentation/cards/CardResolveShowcase.ts`
  - `assets/game/presentation/cards/HandPresentation.ts`
  - `assets/game/presentation/GameDirector.ts`
  - `tests/combat-action-queue.test.cjs`

## 1. 设计目标与背景

1. 将卡牌效果与回合战斗结算从过程式 `if/else` 块重构为类似《杀戮尖塔》的**显式原子动作队列（Action Queue）**：
   - 保持零引擎依赖（不引入 `cc`）、100% 确定性，天然适配当前单机与未来同构服务端/确定性复盘。
   - 统一伤害计算为严格分阶段管线，确保卡面预期伤害预览与实际队列扣血计算同源、永不漂移。
   - 每次结算输出结构化 `CombatEvent[]` 事件流，供表现层精确驱动受击/治疗/抽牌/退场反馈与自动化测试验证。
2. 表现层同步补齐《杀戮尖塔》式**当前结算卡牌居中展示**：
   - 出牌时卡牌不再原地 0.09 秒渐隐消失，而是平滑飞至屏幕正中央扶正放大展示，随动作队列生效触发克制的古铜/沉灯金脉冲，再按真实结算去向（弃牌堆 / 武器槽 / 化烬消耗）收拢退场，并安全归还手牌对象池。

## 2. 领域层架构

### 2.1 显式动作队列（`CombatActionQueue.ts`）

- **入队原语**：
  - `addToBottom(action)` / `addAllToBottom(actions)`：按卡牌文案阅读顺序 FIFO 排队执行基础效果。
  - `addToTop(action)` / `addAllToTop(actions)`：在动作执行期间触发即时衍生效果时压入队首（例如冷静满层延缓触发 `drawOnDefer` 抽牌、盾矛满怒 `copyDefenseTimes` 复制上次防御牌子动作、`enemy-attack` 触发拳流派/回流盾反击伤害 `counter-damage`）。
- **短路与防死循环**：
  - `ctx.stop()`：在敌方全灭、玩家战败或双敌编队中间检查点（`pause-enemy-phase`）立即终止后续队列动作。
  - `MAX_COMBAT_QUEUE_STEPS = 256`：防止未来遗物/词条递归入队造成死循环。
- **结构化事件流（`CombatEvent[]`）**：
  - 覆盖 `card-play-start`、`equip-weapon`、`consume-rage`、`damage-enemy`、`gain-block`、`heal-player`、`gain-strength`、`draw-cards`、`apply-labyrinth`、`fist-support`、`fist-combo`、`card-disposed`（`discard | equipped | exhausted`）、`enemy-defeated`、`battle-won`、`battle-lost`、`end-turn-discard`、`enemy-attack`、`counter-damage`、`turn-started`、`card-choice-opened`。
  - 通过只读属性 `SurvivalGame.lastCombatEvents` / `GameReadModel.lastCombatEvents` 暴露给表现层，**不写入存档 JSON**（`schemaVersion = 5` 零变更）。

### 2.2 分阶段伤害管线（`DamagePipeline.ts`）

`calculateAttackDamage` 严格按 5 个阶段计算并返回 `DamageBreakdown`：
1. **Base & 条件加成**：满怒覆盖基础值，或卡牌基础值 + `after-attack` / `behind-cover` 条件加成；
2. **Additive 加减修正**：力量 + 拳流派 `damageBonus`；
3. **Hits 多段倍率**：乘以 `effect.hits`；
4. **Labyrinth / Calm 修正**：`deferred-damage` 加成与 `calibrated` 冷静层数乘算；
5. **Post-Extra 附加伤害**：满怒最大生命百分比（向上取整）+ 敌方蚀血伤害（`playedCard === true`）。

### 2.3 `CombatRules` 队列化范围

- `startBattle`：`begin-player-turn` → `apply-opening-bonuses`（遗物与营地技能开局护盾/抽牌通过 `addAllToTop` 结算）。
- `commitPlay`：扣费离手后按顺序排队 `equip-weapon` / `consume-rage` / `damage-enemy` / `gain-block` / `copy-last-defense` / `heal-player` / `gain-strength` / `draw-cards` / `apply-labyrinth` / `record-defense-card` / `fist-support` / `fist-after-play` / `dispose-played-card` / `check-battle-resolution`。
- `endTurn`：按顺序排队 `end-turn-discard` → 逐存活敌人的 `enemy-attack`（反击经 `addToTop` 优先结算）与 `advance-enemy-intent`（或双敌编队 `pause-enemy-phase`）→ `advance-turn` → `begin-player-turn` → `draw-cards`。

## 3. 表现层居中结算展示与异步连打（`CardResolveShowcase.ts`）

- 挂载于 `dragLayer`（位于战场、敌人与手牌之上），内嵌零 earcut 暗烟灰流光束层（`CardLightBeamLayer`）并与 `HandPresentation.beginResolving(id) / endResolving(id)`（多卡并发集合 `resolvingIds`）配合：
  1. **异步出牌不锁手牌**：常规出牌瞬间立即经 `CombatActionQueue` 权威结算体力、伤害、条件就绪、衍生抽牌并即时刷新手牌与状态栏（**不设置 `ui.busy = true`**），仅在战斗胜负结算敌方阵亡过渡或选牌弹窗期间短暂保护；若上一张牌仍在屏幕正中央展示时玩家立即打出下一张牌，上一张牌立刻顺滑切入并发退场队列化作灰光束飞向弃牌堆，新牌无缝接管中央展示，并自动 `flushPendingPlayImpact()` 确保前一张牌的伤害飘字不丢失。
  2. **入场与居中结算（`0.13s` 入场 + `0.28s` 居中脉动）**：出牌瞬间从当前屏幕位置平滑飞至屏幕正中央 `(0, 46)`、回正角度 `0°`、放大至 `1.14x`（`Motion.UIOpacity = 255`），牌背点亮暗古铜/沉灯金外框柔晕并轻脉动（`1.14 → 1.20 → 1.14`）；其余手牌立即平滑重排。
  3. **按队列去向并发退场（进弃牌堆变暗烟灰流光束）**：
     - `discard`（`0.38s`）：与回合末弃牌 1:1 统一——卡牌向右下 `discardPile` 弧线扫出，牌头左斜至 `+34°`，在弧线中点附近缩隐至不可见（`cardMidpointVisibility('discard', eased)`）并无缝化作**暗烟灰流光束**汇入 `discardPile`，落堆触发牌堆 `pulse('discard')`；点击「结束回合」时也会主动调用 `flushActiveToExit()` 让最后一张中央牌同步汇入弃牌堆。
     - `equipped`（`0.22s`）：向左上 `WeaponSlot` 缩隐飞入；
     - `exhausted`（`0.20s` / 胜负切屏 `0.12s`）：轻浮化烬消散。
  4. **多卡并发归池零泄漏**：每张退场牌结束时独立触发 `hand.endResolving(id)`，立即执行 `recycleCard()` + `resetMotion()` 完整复位并归还 `cardPool`；减动效模式（`reduced`）下直接跳过飞行即时结算。

## 4. 2026-12-09 验证记录（技术 / 视觉 / 认可分列）

- **技术通过**：`npm run typecheck` 通过；`npm test` 239/239 全部通过（含 `architecture.test.cjs` 无循环依赖门禁、`domain-contexts.types.ts` 只读契约检验、全部既有迷宫/拳流派/多敌/存档测试，以及 `combat-action-queue.test.cjs` 4 项队列 FIFO/`addToTop`/防循环/伤害管线/冷静延缓衍生抽牌单测）；`npm run build:web` 构建成功（0 错误）。
- **视觉观察**：本次在用户接管实机预览页后按用户要求直接完成重构与构建上线，待用户强刷新试玩核查屏幕正中央结算卡牌的大小、停留节奏与退场手感。
- **用户最终认可**：动作队列与结算卡牌屏幕正中央展示均已按要求落地，最终停留时长与光晕强度待用户实机确认。
