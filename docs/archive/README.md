# 历史资料归档

本目录保存已被取代、但需要保留决策依据与追溯线索的资料。归档不等于删除：路径变更时同步更新引用它的文档，新文档不得再以这里的内容作为当前实现依据。

- 适用项目：The end
- 建立日期：2026-12-11（Asia/Shanghai）
- 当前实现依据仍以 `docs/architecture.md`、`docs/game-systems.md`、`docs/game-design.md`、`docs/production-direction.md` 为准。

## 已归档

| 文件 | 归档原因 | 当前替代 |
| --- | --- | --- |
| `native-ui-migration.md` | 2026-11-13 原生 Prefab 迁移的一次性过程记录，结论已并入架构文档，不再单独维护。 | `docs/architecture.md` |
| `godot-migration-assessment.md` | 2026-11-24 的 Godot 迁移可行性评估；迁移从未启动，项目继续使用 Pink/Cocos。 | `docs/architecture.md`、`AGENTS.md` |

## 保留在原地、未归档

`docs/designs/character-style-exploration/` 仍留在设计目录。批准的角色母版已迁至 `art-source/spine08/character-style-master.png`，被 `tests/actor-assets.test.cjs`、`tools/build-stable-actor-rigs.py`、`assets/compatibility/actors/sketch08/motion-manifest.json` 直接引用；`spine08-motion.md` 等文件也被 `tools/game-studios/pink-cocos.project.json` 引用。整目录移动会断开代码与测试的真实依赖，因此只在文档层面标注：编号 01–11 的候选图属于风格探索阶段的对照资料，不作为当前画风定义。

## 维护约定

- 归档文件如需被新文档引用，请写明"归档资料"并给出本目录相对路径，避免被当作现行规范。
- 与 OpenViking 的对应关系：归档文件不再新增同步目标；其历史 URI 保留，不重复创建同名版本。
