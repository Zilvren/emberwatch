# The end 项目工具与历史技能记录

**2026-12-17 · 已移除仓库维护的六套技能及其安装入口。** 项目继续使用原生资源与既有设计文档。资源盘点和网页试玩可独立运行，命令见下文。以[开发流程](production-workflow.md)为准。

## 2026-11-15 · 历史记录

- 项目：The end，Pink/Cocos 4.0.0-beta.1，Windows。
- 日期：2026-11-15，Asia/Shanghai。
- 状态：适配版已安装，首次应用和验证见 `docs/game-studios-evidence.json`；视觉定稿不是本次安装的完成条件。
- 来源：Donchitos/Claude-Code-Game-Studios，固定提交 `abc0de79d6ceb0b5d7aa693945849b3937afbe6a`，MIT。
- 归档：viking://~/resources/projects/the-end/docs/game-studios-skills.md。

## 安装内容

`art-bible`、`asset-spec`、`ux-design`、`ux-review`、`vertical-slice`、`test-evidence-review` 已通过官方 skill-installer 下载固定版本，再按 skill-creator 的格式要求编写为独立的 Codex/Pink 适配包。原版下载留在临时目录；没有安装原版的全套 studio、agents、hooks、CLAUDE.md 或 project.yaml。

当时由仓库维护六套适配包，安装记录及来源仅用于追溯。

## 适配内容

| 原有假设 | 本项目适配 |
| --- | --- |
| Claude Agent/Task/AskUserQuestion、模型与团队编排 | 使用当前 Codex 会话可用工具；不要求另开代理团队或逐节确认 |
| Bash 配置注入、CLAUDE_SKILL_DIR、project.yaml | 自包含指引与 `tools/game-studios/pink-cocos.project.json`，通过 Node 读取当前项目事实 |
| Godot/Unity/Unreal/普通 Web 项目 | `.pink/settings.json` 选择实际 SDK，原生 Scene/Prefab/Animation/.meta，沿用当前构建命令 |
| 通用素材路径和产出目录 | `assets/game` 分层、`assets/resources`、原生资源、现有 docs 路径及 OpenViking URI |
| 文档写完或截图存在即结束 | 实机输入、原生构建、状态断言、视觉观察和用户认可分别记录 |
| 新建一个 HTML 原型 | 在现有 Cocos 可玩片段上工作；浏览器仅承载引擎导出与 QA |

08 人物造型/比例、每日消耗最后执行、修复风险仍可确认等事实放在项目适配配置与相关设计中，不强加给其他 Pink 游戏。

## 首次应用产出

| 技能 | 已落到项目的用途 |
| --- | --- |
| art-bible | `docs/designs/art-bible.md`：统一人物、背景、材质、轮廓、光照、物品和 HUD 的制作依据 |
| asset-spec | `docs/designs/production-asset-spec.md`：真实素材尺寸、序列帧注册、原生导入顺序、当前与待制作资源边界 |
| ux-design | 更新既有 `docs/designs/ui/wasteland-page-redesign.md`：八个页面的信息层级与交互验收，不另立相反布局 |
| ux-review | `docs/designs/ui/ux-review.md`：本轮完整流程与实际截图检查、待项和复测边界 |
| vertical-slice | `docs/vertical-slice.md`：当前可玩循环、品质门槛和不能越过的正式版/视觉验收边界 |
| test-evidence-review | `docs/game-studios-evidence.json`：技能安装、技术检查、真实操作、资源保护、视觉认可的逐项证据 |

## 可复用命令

```powershell
npm run skills:inspect -- --out temp/game-studios-inspection.json
npm test
npm run typecheck
npm run build:web
npm run preview
npm run skills:playtest
```

`skills:inspect` 只读盘点与哈希；报告仅允许输出到 temp 或 output/playwright。`typecheck` 使用已安装 Pink SDK 的 TypeScript，不要求另装不同版本的编译器。

2026-12-17 更新，适用于 The end。`skills:playtest` 现在使用 `tools/test-production-web.cjs`，在随机本机端口读取 Web Desktop 构建。测试使用临时工坊副本和隔离的浏览器上下文，无需提前启动预览，也不会清空玩家存档。Playwright 与 TypeScript 版本由项目锁文件记录。旧教学路线记录保留作历史参考。日常和完整流程见[开发流程](production-workflow.md)。

在受限 Windows 沙箱中，Pink 构建可能需要写 SDK 的 AppData 缓存，Chromium 也可能无法启动。本轮均通过工具的单次提升权限运行已授权命令，没有删除锁、改 ACL 或关闭用户进程。记录最终运行结果，不把首次环境失败写成产品通过。

## 历史交付记录

技能负责生产与验收方法，安装不会自动重画素材或让人物动作变流畅。本次已实际用于规格整理和原生流程检查，画面像素与运行规则保持。后续改进依据这些规范逐项实施，最终视觉认可继续明确保留。

2026-11-15 后续实作：已用六技能完成 v2 背景、原生接触阴影和材质统一，当前验证见 docs/coherence-verification.json。`skills:playtest` 新增材质接入场景，现有 9 组流程加 1 组材质检查；支持 PLAYWRIGHT_SESSION 与 PLAYWRIGHT_EVIDENCE_DIR，后者限定在 output/playwright 下，以保留不同工作的证据。上文 9 组与运行资源不变描述安装阶段的历史首次应用。

最新实作包括整卡网格、奖励比较确认、营地编组、滚动地图、体力，以及手牌/结算和五项质量修复。测试器现在包含 14 类场景，PLAYWRIGHT_TASKS 可选择受影响项；旧流程明确选择 tutorial-v1，stamina-system、hand-shelter、quality-fixes 使用新开局规则。体力阶段 104 项测试见 docs/stamina-verification.json，手牌阶段 107 项见 docs/hand-shelter-verification.json；当前 113 项、14 类原生检查及正常/半速动作复核见 docs/quality-fixes-verification.json。不将历史安装阶段“资源哈希不变”的描述延伸到后续实现。
