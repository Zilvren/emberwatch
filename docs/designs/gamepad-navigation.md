# The end 手柄操作

2026-12-26 · 适用当前四面骰与战士流程。用户确认支持手柄，画面不显示按键指示。下表为本次实现的默认操作。用户已确认本次 Chrome 实体手柄测试可正常使用，Windows 原生版操作手感待验证。

**2026-12-27 · 营火强制休整已接入。** 踏入营火后可选择恢复、升级卡牌或整理背包。仅恢复和升级会消耗本次机会。B 可以取消预览和返回选牌，不能跳过休整。完成休整后，「继续探索」才加入手柄焦点顺序。选择继续后焦点返回地图。见 `CampfireMenu.ts`、`CampfirePanel.ts` 与 `tools/qa/gamepad-web.cjs`。

## 从营地开始

以 Xbox 布局说明位置。首次用确认键接管时只显示焦点，避免误选。接入或切回游戏时，先前按住的确认键要松开再按。鼠标、触控或键盘接管后隐藏手柄焦点。战斗沿用手牌抬起、详情和瞄准箭头，其他控件以四角标明焦点。没有新增按键提示条或独立玩法入口。

| 操作 | 默认输入 |
| --- | --- |
| 按屏幕位置移动焦点 | 十字键或左摇杆。手牌左右循环，双敌左右选目标 |
| 逐项遍历当前层 | LB、RB，可到达不规则布局中的图标和次要操作 |
| 选择和确认 | A。攻击先选牌再选敌，非指向牌直接使用。石门先预览再开启，奖励先选牌再确认 |
| 取消或返回 | B。战斗选择只在规则提供取消、跳过或零下注选项时响应，不自动代选 |
| 查看地图或长列表 | 右摇杆平移地图或滚动列表。地图缩放、定位、图例仍可选中 |
| 快速查看 | X 在地图打开物资背包，在战斗打开抽牌堆 |
| 营火整理背包 | 对物资按 X 后选格，A 放置或交换，B 放回。沿用原有容量和跨区规则 |
| 结束回合 | Y 将焦点移到结束回合，A 执行，B 返回手牌 |
| 设置 | Menu 打开当前界面已有的设置入口，在设置页再按返回 |

## 输入与运行边界

- Web Desktop 使用浏览器标准布局。Windows 原生由 `native/engine/common/Classes/WindowsGamepad.h` 在引擎帧前读取 XInput，向 Pink 的控制器事件总线发送连接变化和新状态。当前引擎的按键枚举按东、南、北、西排列，桥接层按物理位置转换。未改动本机 SDK。
- `assets/game/presentation/platform/GamepadInput.ts` 分设备采样和跟踪失焦、断连。`PadActions.ts` 区分按下沿、方向连移和右摇杆连续量。确认操作不连发，忙碌期间不预存出牌。
- `assets/game/presentation/ui/GamepadNavigation.ts` 只采集当前层可操作的原生控件，沿用 `ButtonAction`、`UiActionRouter` 和各弹窗自己的确认、返回路径。`GamepadFocus.ts` 绘制焦点。`GameDirector.ts` 绑定生命周期与瞄准。`HandPresentation.ts`、`ParchmentOnionMap.ts` 和 `SupplyBagPanel.ts` 分别提供手牌、地图和格子的操作。
- 焦点、设备和摇杆状态只用于本机交互。未新增内容表、玩家提示文案、存档字段或游戏规则。工坊继续使用现有配置。手柄输入适用于游戏，工坊编辑界面保持原有操作。

## 2026-12-26 验证记录

| 项目 | 结果 |
| --- | --- |
| 实体设备 | Windows 读取到一个在线的 XInput 设备。前台 Chrome 报告标准布局、17 个按键、4 个轴。隔离测试局里观察到营地进入选人、职业切换、出发、地图和奖励、手牌切换、攻击选敌、战斗后奖励及返回地图。用户实测后确认“可以正常用”。 |
| 网页模拟手柄 | `node tools/qa/gamepad-web.cjs` 通过。2026-12-27 复测 173 次按键，11 张截图，无页面报错。包含长按、右摇杆平移、列表滚动、取消开门、开门后原地揭雾、背包放入安全箱、营火升级、继续探索与重载、下注金额与花色、双敌选中及取消、断连重接、切回鼠标。使用 1440 × 900 与 1024 × 768，常规与减少动效均有覆盖。 |
| 画面观察 | 在营地、手牌、物资格、押注选择和双敌瞄准等画面复核无按键条。物资选中框保留透明底，选敌沿用原生箭头和目标框。 |
| 原生构建 | `npm run build:web`、类型检查、`npm run build:windows` 通过。核对 Windows 可执行文件导入 XInputGetState，两个导出都包含手柄输入。实体测试使用前台浏览器，未用 Windows 可执行文件完整跑局。 |
| 回归 | `npm test` 462 项通过，含 `tests/gamepad.test.cjs`。工坊检查、`npm run test:workshop` 和 `npm run test:suits:web` 均通过。原有鼠标和键盘流程覆盖两个职业。 |

本地证据见 [手柄测试报告](../../output/playwright/gamepad/report.json)、[营地](../../output/playwright/gamepad/camp.png)、[手牌](../../output/playwright/gamepad/hand.png)、[双敌瞄准](../../output/playwright/gamepad/target.png)、[物资换位](../../output/playwright/gamepad/move.png)和[原有流程报告](../../output/playwright/gamepad/four-suit/web-check.json)。归档位置为 `viking://~/resources/projects/the-end/designs/gamepad-navigation.md`。
