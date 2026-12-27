# The end · 战斗意图与怪物能力

2026-12-27。已确认探路犬独自出现、按需查看能力、去掉异额攻击加法。已接入 Web Desktop。提示框的最终观感待玩家验收。

## 查看

- 平时看双剑和伤害。重复的同一击按每击伤害与次数显示。不同来源的伤害合并显示总数，实际每击独立结算。
- 移到敌人身上或头顶图标时，查看本轮行动和能力。离开收起。横屏触控按住查看，松手收起。选牌瞄准、敌人行动、弹窗与其他锁定期间不打开提示。
- 第一段说明攻击次数和伤害。部分挡下时说明本次预计失去的生命，全部挡下时说明不会扣血。第二段说明能力名、状态和规则。双怪时写明正在查看谁。
- 首轮探路犬单独出场，未获得格挡时总伤害为 4，试胆将触发。打出提供 5 点格挡的防御后，试胆已阻止，总伤害为 3，本次不会扣血。脊骨蛙第二轮显示 3×2，同样的 5 点格挡仍会漏掉 1 点。

## 数据与实现

- `assets/config/gameplay/suit-enemies.json` 的 `soloOnly` 管理普通怪能否组队。`suit-traits.json` 的 `ability` 和 `rule` 分开管理能力名称和描述。描述内的数值读取该能力的参数。内容工坊在怪物页编辑，在全部配置检索。新编组和试打都受同一规则约束，旧存档中的进行中战斗仅在读档处兼容。
- `assets/game/core/queries/EncounterQueries.ts` 读取当前攻击顺序、修正后伤害、格挡与免伤。正式展示不模拟出牌，也不会执行回合结束命令。`assets/game/presentation/ui/EnemyIntent.ts` 使用原生意图节点，`TideBattleLayout.ts` 复用怪物目标区。显示文案在 `assets/config/text/texts.json`。
- 关于攻击次数的读法，参考[《杀戮尖塔 2》攻击意图资料](https://teemo.dev/game-design/slay-the-spire-2/wiki/intents/attack/)。不同来源的追击合计显示、按需说明试胆是本项目的处理。

## 复核

在仓库根目录构建 Web Desktop 后，执行 `node docs/designs/ui/intent-readability/serve.cjs 7481`。打开本地端口，选取探路犬、脊骨蛙、双怪或巨钟铸师。选择器仅用于无存档试打。界面和伤害来自正式 Cocos 构建。

`node docs/designs/ui/intent-readability/capture.cjs` 通过实际鼠标与模拟触控检查显示、收起、切换、出牌和结算。仅验证脚本使用 `reading.js` 在独立副本上执行结束回合，核对真实结算事件。再运行 `node docs/designs/ui/intent-readability/board.cjs` 生成[实机对照](../../../../output/designs/ui/intent-readability/hover.png)。[检查记录](../../../../output/designs/ui/intent-readability/checks.json)包含每次查看的意图数值与实际结算。
