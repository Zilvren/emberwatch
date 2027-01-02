# The end 美术验收手册

<a id="title-desk-20270102"></a>
## 2027-01-02 · 行者桌案与本地存档

**星夜雾谷。** The end / Loop Maze，2027-01-02。用户要求窗外雾缓慢流动，并让星星动起来。Pink 编辑器预览与 2560 × 1440 Web 实机观察到星光错开闪烁、雾带浓淡沿谷地移动。Web 验收在 `tools/qa/title-screen.cjs` 中固定视角、月光与室内光尘，分别推进雾和星光的时间。中央与近处雾带有变化，同一组帧中存在同时增亮和变暗的星点像素。山脊、前景松树、右侧石墙与窗台抽样区未随对应效果变化。减少动态、返回标题、存档与横屏模拟触控通过。工坊复用 `assets/resources/art/title-window.effect` 的窗景计算，测试独立修改和回读雾速与星光强度。默认节奏为试配，视觉效果待用户验收，未做真机测试。

[固定窗景特写](../../output/verification/title-night-20270102/星夜雾谷-窗景特写.mp4) · [完整 2K 录屏](../../output/verification/title-night-20270102/行者桌案-星夜雾谷2K.mp4) · [通道独立检查](../../output/verification/title-night-20270102/flow.log)

**光束里的原画亮点。** The end / Loop Maze，2027-01-02。用户指出上一版的额外光尘在动，画里的亮点留在原地。上一版的区域帧差只能说明局部在变化。现按原画取样，取消额外发射。以固定机位在 2560 × 1440 画布检查原画、表面和动态三种显示。取约 2.86 秒的一帧，58 处原位的绿色通道局部峰值均下降，58 个移动目标附近均能测得亮点相对表面的逐像素增量。可见光点强度及轨迹待用户确认。

Pink 编辑器和 Web Desktop 已检查实景显示。Web 端通过 `tools/qa/title-screen.cjs` 核对光尘数量与取样一一对应、两束光各自变化、菜单稳定、减少动态、返回标题和模拟触控。工坊可播放、切换静态对照、按光束调节漂移范围并保存回读。未做真机验收。

[固定镜头特写](../../output/verification/title-light-dust-20270102/光尘-固定镜头特写.mp4) · [完整 2K 实机画面](../../output/verification/title-light-dust-20270102/行者桌案-光尘2K.mp4) · [逐点测量](../../output/verification/title-light-dust-20270102/registration.json) · [Web 逐帧检查](../../output/verification/title-screen-20270102/web-motion.json)

The end / Loop Maze。用户选择物件 C 与菜单 B。下列记录为技术核对和视觉观察，分区重绘稿、字标与实际游戏效果待用户验收。入口见 `assets/TheEnd.scene`、`assets/prefabs/ui/TitleScreen.prefab` 和 `assets/game/presentation/ui/TitleScreen.ts`。

- 原底图 1344 × 756，测绘包参考稿和第一张重绘整图均为 1672 × 941。第一次仅放大整幅图，未增加可见细节。第二次使用内置 ImageGen 分别重绘地图与测绘包、窗外林海、日志与罗盘，保留左侧暗部，按原位置合成为 2560 × 1440 无字底图。可见高台排线、针叶林轮廓和罗盘刻度发生变化。运行时另叠字标、暗角和菜单。
- Pink 编辑器及 Web Desktop 导出均用隔离的浏览器资料验证。无存档首屏、键盘设置、创建初始营地、战士出发、地图存盘返标题、单档继续、取消覆盖、第二档独立开局和多档选回第一档通过。844 × 390 使用模拟触控。普通启动地址以 2560 × 1440 渲染，标题停留时没有创建游戏会话。载入种子 17 的双敌战斗样例，恢复的游戏状态与保存前逐项一致。未做真机、原生退出与手柄验收。
- 工坊检查共 32 张表，11,261 个字段。标题使用工坊同一份文案，底图和回环字标来自原生资源。测试见 `tools/qa/title-screen.cjs`、`tests/title-saves.test.cjs`、`tools/qa/workshop-world.cjs`。扩大回归 127 项，125 项通过，遗物箱路线两项在未改动的 b7d4d19 也以相同断言失败。旧版 Pink 脚本的原生模块与当前运行时不匹配，本次由配套 CLI 0.2.0-beta.5、SDK 4.0.0-beta.5 和 Node 22 在独立副本构建。已核对副本资源与源目录、同步 Web 导出并回读工坊构建状态。

[2K 底图](../../output/designs/ui/title-desk-20270102/行者桌案.png) · [局部细节对照](../../output/designs/ui/title-desk-20270102/局部对照.jpg) · [生成提示词](../../output/designs/ui/title-desk-20270102/prompt.txt) · [实机标题](../../output/verification/title-screen-20270102/title-2k.jpg) · [选档](../../output/verification/title-screen-20270102/choose.jpg) · [战斗恢复](../../output/verification/title-screen-20270102/battle-2k.json)

<a id="terrace-direct-unlock"></a>
## 2027-01-02 · 原地开锁

The end · 已确认并接入，取代此前的门锁确认页。种子 17 的 Web Desktop 测试进度中，鼠标悬停、手柄聚焦和拖动均不改变开锁次数。单击、横屏轻触或按一次手柄确认后，开锁次数从零变为一，玩家停在 b0-n6，刷新后保持已揭示区域且不重播。触屏和手柄使用浏览器模拟。入口见 `ExtractionMapViewModel.ts`、`GamepadNavigation.ts`。

[单次开锁录像](../../output/verification/direct-unlock/direct.mp4) · [悬停说明](../../output/verification/direct-unlock/hover.png) · [横屏](../../output/verification/direct-unlock/touch.png) · [手柄焦点](../../output/verification/direct-unlock/pad-focus.png)

<a id="terrace-journey"></a>
## 2027-01-02 · 星辉高台行路与随身图鉴

The end · 用户选择 BC 行路引导和折角图鉴，已接入。图例纸面调到 89%，图标尺寸在桌面和横屏分别为 26 和 38 设计单位，地图地标不随图例缩小。[实机地图](../../output/verification/terrace-journey/journey/live-desktop-map.png) · [折角图鉴](../../output/verification/terrace-journey/journey/live-desktop-legend.png) · [横屏模拟](../../output/verification/terrace-journey/journey/live-phone-legend.png) · [窄窗口](../../output/verification/terrace-journey/journey/live-narrow-legend.png) · [纸面亮度](../../output/verification/terrace-journey/journey/paper-proof.png) · [剑脊轴线](../../output/verification/terrace-journey/journey/blade-compare.png) · [行路对照](../../output/verification/terrace-journey/journey/directions.png)

采用 Web Desktop 的临时进度和原生地图控件。种子 2 的分岔口复测悬停、切换、移开、重复点击、青旗与小叠牌回领、离开后失效。种子 17 检查开锁取消、确认、原地揭示及重读存档。100% 与全图拖动均未触发进入，松开后仍可点击。动效录像用原生渲染时钟逐帧采集。[悬停](../../output/verification/terrace-journey/journey/hover.mp4) · [旗布](../../output/verification/terrace-journey/journey/flag.mp4) · [行进](../../output/verification/terrace-journey/journey/move.mp4) · [待领战利品](../../output/verification/terrace-journey/journey/parked-tip.png) · [开锁与散雾](../../output/verification/terrace-journey/journey/unseal.mp4)

桌面 1440 × 900、横屏 844 × 390 和窄窗口 896 × 1202 均核对 18 条图例、全图、定位、背包、牌组和设置，横屏用浏览器触控模拟。工坊检查上述地图参数的检索、编辑、保存与回读。见[操作检查](../../output/verification/terrace-journey/journey/qa.json)及[资源记录](../../output/verification/terrace-journey/journey/asset-manifest.json)。

本轮 38 项地图、奖励、工坊和资源回归通过。另在 `tests/extraction-onion-map.test.cjs` 复现 4 项宝箱数量预期不符，`34bf2d9` 的独立基线结果相同。普通浏览器下，减少动态效果的截图偶有少量像素相差一级，旧导出也观察到同量级差异。使用固定渲染参数，等待实际天气时钟及旗帜切换后，	ools/qa/terrace-motion.cjs 的逐像素比对、树冠动效、视口切换与战斗只读地图均通过。

<a id="terrace-index"></a>
## 2027-01-02 · 地图顶栏与索引页

The end · 用户选定 A 图例，已接入。[实机地图](../../output/verification/terrace-map-controls/legend-index/desktop-map.png) · [图例展开](../../output/verification/terrace-map-controls/legend-index/desktop-legend.png) · [手机横屏模拟](../../output/verification/terrace-map-controls/legend-index/phone-map.png) · [窄窗口](../../output/verification/terrace-map-controls/legend-index/narrow-map.png) · [图例小尺寸对照](../../output/verification/terrace-map-controls/legend-index/legend-scale.png)

用种子 17 在 Web Desktop 检查 1440 × 900、844 × 390 触屏模拟和 896 × 1202 窄窗口。地图顶栏只创建生命、物资和牌组三个读数。已点按全图、定位、图例、背包、牌组与设置，核对触点边界和覆盖层，关闭后导出进度保持一致。战斗只读地图仍不能选路。

全图和战斗导航共享同一张卷轴源图。按名称比较图集，移除楼层并替换全图、图例，其他 21 枚图标与底板像素保持一致。工坊能读取新图标位置。见[资源清单](../../output/verification/terrace-map-controls/legend-index/asset-manifest.json)和[操作检查](../../output/verification/terrace-map-controls/legend-index/qa.json)。

<a id="terrace-sword-grass"></a>
## 2027-01-02 · 星辉高台普通战斗斜剑

The end · 已按指定姿势接入，视觉验收待确认。[三种战斗节点](../../output/verification/terrace-sword-grass/lineup.png) · [初始视野](../../output/verification/terrace-sword-grass/route.png) · [全图](../../output/verification/terrace-sword-grass/all.png) · [图例](../../output/verification/terrace-sword-grass/key.png) · [横屏模拟](../../output/verification/terrace-sword-grass/phone.png)

用种子 17 检查 Web Desktop 的初始视野、全图、近景和图例。剑柄在右上，剑尖落向左下。近景能分辨落点两侧的草叶，全图下草叶较细。只改了 `terrace-icons.png` 的普通战斗格，其余像素逐一比对一致。两份测试进度在切换视图前后均未改变。

项目默认脚本调用的旧引擎与本机更新后的 PinK 不兼容。本轮在隔离目录用 Node 22.17.0 和 PinK 随附的 CLI 导出 Cocos 4.0.0-beta.5，套用仓库的 `build-templates/web-desktop/index.ejs`，通过 `postbuild:web` 后在 `build/web-desktop` 复测。

<a id="terrace-rail"></a>
## 2027-01-01 · 星辉高台 A 版与窄窗口

The end · 用户已选 A，已接入 Web Desktop。[横屏](../../output/verification/map-interface/native/field.png) · [896 × 1202](../../output/verification/map-interface/native/narrow.png) · [窄窗全图](../../output/verification/map-interface/native/narrow-overview.png) · [横屏模拟](../../output/verification/map-interface/native/phone.png) · [图例](../../output/verification/map-interface/native/legend.png)

正式导出使用原生组件。种子 17 在 896 × 1202、390 × 844、844 × 390、1440 × 900、1920 × 1080 及宽高相等前后均使用 M3。窄屏全图居中，上下用压暗的场景补边。核对同局 70 个节点、73 条连线、缩放切换、存档不变及战斗只读地图。鼠标与触屏模拟分别完成 18 次控件操作，在窄窗选中第一处问号。未用实体手机。[分辨率](../../output/verification/map-interface/native/sizes.json) · [鼠标](../../output/verification/map-interface/native/controls.json) · [触控](../../output/verification/map-interface/native/touch.json) · [环境动画](../../output/verification/map-interface/native/report.json)

构建、工坊配置检查、工坊回读、27 项定向测试及 `tools/qa/terrace-motion.cjs` 通过。第一轮记录中的 4 项宝箱投放旧断言不在这组定向测试中，未调整宝箱数量或投放规则。

<a id="terrace-hillside"></a>
## 2027-01-01 · 星辉高台林缘坡面衔接

**The end · 已接入。用户于 2027-01-01 确认采用对比图右侧的林缘坡面。** [同机位对比](../../output/designs/ui/terrace-hillside-20270101/hillside.png) · [分层对照页](../../output/designs/ui/terrace-hillside-20270101/index.html) · [松林近景](../../output/designs/ui/terrace-hillside-20270101/pine.mp4) · [实机探索](../../output/designs/ui/terrace-hillside-20270101/play.mp4) · [全景](../../output/designs/ui/terrace-hillside-20270101/highland.mp4) · [隐藏树林](../../output/designs/ui/terrace-hillside-20270101/bare.png) · [显示树林](../../output/designs/ui/terrace-hillside-20270101/all.png)

**改动。** 旧版出发坡的草纹带入另一处地形的亮边和暗沟，相同草纹还在南湖和东崖出现。五片林下地形已按各自坡向重绘。`tools/pack-terrace-forest.cjs` 移除草纹移植，合成边界沿地形走向设置。树层、风动、迷雾、路线、节点与控件保持原样。下方草丛取样记录为历史版本。

**核验。** 1920 × 1080 的 Web Desktop，种子 17，按相同机位、缩放和风动时刻对比。上排隐藏树林，下排显示树林。中央高台与石壁抽查区像素相同，两处湖面和花带抽查区最大通道差 4/255。保留 317 棵树和 1096 组侧枝。缩放、横竖屏切换、战斗只读地图、减少动态效果复测、工坊校验与回归、36 项定向测试通过。手机尺寸使用浏览器模拟。记录位于 `output/verification/terrace-hillside-20270101/`。

<a id="terrace-grass"></a>
## 2027-01-01 · 星辉高台林下草甸

**The end · 已接入，画面待用户复核。** [前后对比](../../output/designs/ui/terrace-grass-20270101/grass.png) · [分层查看](../../output/designs/ui/terrace-grass-20270101/index.html) · [出发坡](../../output/designs/ui/terrace-grass-20270101/pine.mp4) · [北湖](../../output/designs/ui/terrace-grass-20270101/crowns.mp4) · [开局探索](../../output/designs/ui/terrace-grass-20270101/play.mp4) · [全景](../../output/designs/ui/terrace-grass-20270101/highland.mp4)

**范围。** 补画的密集弯纹与原画的成簇草叶存在差异。`tools/pack-terrace-forest.cjs` 在原有五处林带遮罩内铺设近坡和远坡草纹，林缘局部取用原画相邻草丛，保持笔触尺度。保留完整的树木分层、风场和现有界面。对比图取自同一机位、同一风动时刻。下排临时隐藏树层。

**验证。** 种子 17，Web Desktop 1920 × 1080。对照 4K 贴图，出发坡三处取样与其原画来源的绿色通道边缘相关系数均高于 0.98，仅用于核对取样位置和笔触尺度。抽查中央高台、北湖水面和石壁，前后像素相同，花带最大通道差 1。探索、全图、放大、战斗只读地图、横竖切换与减少动态效果通过。工坊检查和全套回归、36 项定向测试通过。手机尺寸为浏览器模拟。记录见 `output/verification/terrace-grass-20270101/`。

<a id="terrace-forest"></a>
## 2027-01-01 · 星辉高台独立树林和林缘清晰度

**The end · 分层方式已确认，实机视觉待审。** [分层对照页](../../output/designs/ui/terrace-forest-20270101/index.html) · [清晰度对照](../../output/designs/ui/terrace-forest-20270101/clarity.png) · [逐层显示](../../output/designs/ui/terrace-forest-20270101/layers.mp4) · [探索实机](../../output/designs/ui/terrace-forest-20270101/play.mp4) · [近景](../../output/designs/ui/terrace-forest-20270101/pine.mp4) · [全景](../../output/designs/ui/terrace-forest-20270101/highland.mp4) · [北湖](../../output/designs/ui/terrace-forest-20270101/crowns.mp4)

**现有实现。** `TerraceForest.ts` 在地图相机下管理 317 棵树，远、中、近景各 105、119、93 棵。树干与接地影固定，317 个树冠和 1096 组侧枝独立旋转。与原画相比，部分树形和林带疏密有变化。下方两次在地图底画上驱动树木的记录为历史对照。保留原始 4K 画稿和地图交互。分层片开头手动切换树层，正常进场直接显示完整树林。

**林缘。** 首次分层把 1672 × 941 的无树补画放大后覆盖大片林地，造成树旁草叶发糊。终版重新按五个林区补绘，缩小合成范围，保留原来露出的花丛、岩石和草叶。用相同相机、相同风动时刻对照原始像素。地形对照见[关闭全部树林](../../output/designs/ui/terrace-forest-20270101/bare.png)和[显示树林](../../output/designs/ui/terrace-forest-20270101/all.png)。

**验证。** Web Desktop，种子 17，1920 × 1080。独立开启树风，第 1 秒和第 3.5 秒全景中有 68,452 个像素的绿色通道差值大于 3，主干位置与角度相同，隐藏树林后同一阈值下地形变化为零。缩放、横竖屏、只读地图、减少动态效果、工坊编辑检索、原生草稿试放、存取与旧草稿导入通过。工坊检查和全套工坊回归通过，36 项定向测试通过。手机尺寸为浏览器模拟。证据在 `output/verification/terrace-forest-20270101/`。

<a id="terrace-branches"></a>
## 2027-01-01 · 星辉高台松枝与战斗场景对照

**The end · 已接入，观感待用户复核。** [同步对照](../../output/designs/ui/terrace-breeze-20270101/side-by-side.mp4) · [林间战斗](../../output/designs/ui/terrace-breeze-20270101/battle.mp4) · [开局探索](../../output/designs/ui/terrace-breeze-20270101/play.mp4) · [地图松林](../../output/designs/ui/terrace-breeze-20270101/pine.mp4)

**观察。** 林间空地左上角的粗枝静止，长短松针分别绕枝根抬起、回落。上版地图的树尖左右移动更明显。当前地图从 `BranchWind.ts` 取同一阵风下不同相位的角度，沿原画分配枝端摆幅，树心与地形保持稳定。地图不增加松针图层。对照视频按同一引擎时间裁取两处林缘，暂隐遮挡树木的操作层。完整战斗和探索画面另存，均按 1920 × 1080、30 帧每秒取样 12 秒。

**验证。** Web Desktop 林间空地改前改后各采 14 个时刻，每次 16 组松针，224 组对应角度以 0.001° 精度比较均相同。独立启用树风，南湖侧枝有变化，树干中段、树脚、两处湖面和石台对照区没有超过 3 级的绿色通道变化。地图原有 48 秒环境循环边界前后，松枝运动连续。探索、战斗只读地图、缩放和减少动态效果通过。35 项定向测试与工坊检查通过。首次工坊回归遇到 Web 导出目录被替换，使用更新完成的固定副本重跑，全套通过。见 `output/verification/terrace-breeze-20270101/`。

<a id="terrace-trees"></a>
## 2027-01-01 · 星辉高台树冠摇曳

**The end · 横屏地图已接入，摆幅待用户验收。** [动静对照页](../../output/designs/ui/terrace-trees-20270101/index.html) · [出发点松林](../../output/designs/ui/terrace-trees-20270101/pine.mp4) · [探索实机](../../output/designs/ui/terrace-trees-20270101/play.mp4) · [北湖](../../output/designs/ui/terrace-trees-20270101/crowns.mp4) · [南湖](../../output/designs/ui/terrace-trees-20270101/ridge.mp4) · [全景循环](../../output/designs/ui/terrace-trees-20270101/highland-cycle.mp4)

**范围。** 首轮底画风效只改变草坡明暗，树木静止。本次在 `TerraceCanopy.ts` 标记针叶树和阔叶树冠，`terrace-detail.effect` 按高度和枝端位置分配摆幅。沿用原地形、迷雾、路线、节点和操作栏。近景与全景隐藏操作层，探索镜头显示开局界面。Web Desktop 种子 17，1920 × 1080，按引擎时钟采样。近景与探索各 12 秒，全景为 48 秒完整周期。

**验证。** 在 `tools/qa/terrace-motion.cjs` 中单独开启树风，对照第 0 和第 3 秒，南湖松梢的取样区有 506 个像素的绿色通道变化超过 3 级，树根与湖面取样区均为 0。另取八个时刻，开局松林和远处林带均有变化，两片湖、石台、岩块和草地的对照区保持稳定。循环首尾一致。探索与战斗只读地图、缩放、横竖切换、减少动态效果、工坊试放与旧草稿导入通过。工坊检查、工坊回归及 34 项定向测试通过。手机尺寸用浏览器模拟。证据见 `output/verification/terrace-trees-20270101/`。

<a id="terrace-ambience"></a>
## 2027-01-01 · 星辉高台底画动效

**The end · 横屏探索与只读地图已接入，动效强度待用户审阅。** [动静对照页](../../output/designs/ui/terrace-motion-20270101/index.html) · [完整循环](../../output/designs/ui/terrace-motion-20270101/highland-cycle.mp4) · [探索实机](../../output/designs/ui/terrace-motion-20270101/play.mp4) · [湖面](../../output/designs/ui/terrace-motion-20270101/lake.mp4) · [草坡](../../output/designs/ui/terrace-motion-20270101/wind.mp4)

**画面。** 沿用 M3 原画。草坡的风痕随地形色块移动，流萤短暂亮起，两片湖的波速与涟漪错开，薄雾沿湖谷缓慢变化。原画轮廓与地标不随风变形。全景和局部录屏在独立预览里暂时隐藏操作层，探索录屏保留真实迷雾和界面。各片均为 1920 × 1080，按引擎动效时钟逐帧采样，30 帧每秒。录屏帧率不代表设备性能。

**验证。** Web Desktop 种子 17 检查全图、100%、180%、只读地图、横竖切换和系统减少动态效果。关闭动效后与原版对比，开局、全图、图例及三种窗口尺寸的最大像素通道差为 1，地图与交互数据相同。单独打开水波，变化局限于两处湖面。0 秒与 48 秒循环点一致。工坊草稿、试放、存取与旧配置导入通过。地图回归改用当前仍有战斗的湖岸和花坡节点，保留九景覆盖断言。33 项定向测试通过，手机为浏览器模拟。详见 `output/verification/terrace-motion-20270101/`。

<a id="magician-scene-light-live"></a>
## 2026-12-31 · 魔术师单图分场景受光

**The end · 用户已确认方案，实机效果待审。** [九处战场](../../output/designs/ui/magician-light-20261231/九处战场.png) · [原色与受光](../../output/designs/ui/magician-light-20261231/受光前后.png) · [逐景对照页](../../output/designs/ui/magician-light-20261231/index.html) · [工坊](../../output/playwright/magician-light-20261231/workshop-world/magician-light.png)

魔术师沿用当前搭胯、白面黑眼的 `assets/resources/art/shoulder/hero.png`。原型 `portrait-light.effect` 与九套数值已接入 `ShoulderLighting.ts` 和 `shoulder-lighting.json`。林间保持原色，花坡肩背较明，台顶发梢偏冷，石滩的下方反光偏蓝。选人页、角色取景和战斗界面未调整。

**运行核对。** Pink Web Desktop 关闭存档，[林间空地](../../output/verification/magician-light-20261231/after/fullhd-pine.png)、[风过花坡](../../output/verification/magician-light-20261231/after/fullhd-field.png)、[星辉台顶](../../output/verification/magician-light-20261231/after/fullhd-summit.png)共 18 组与接入前的角色、对手、界面位置和尺寸相同。另用 `node tools/qa/portrait-lighting.cjs` 在同场双怪战中切换实际地图节点的背景，1920 × 1080 和 844 × 390 两种浏览器画幅各检查九处预设。确认同一人物帧、材质参数、战士与地下切换及恢复。横屏手机为模拟。未验证新动作或手机真机。

**工坊与回归。** 在临时工坊验证未保存的光向与地面反光分量传入游戏、保存回读、旧草稿导入、检索和只读路径。工坊检查、工坊浏览器回归与 69 项定向测试通过。核心测试与接入前同为 358 项通过、28 项既有失败。日志位于 `output/verification/magician-light-20261231/`。

<a id="die-steady"></a>
## 2026-12-31 · 战斗骰停稳后的闪动

The end · Web Desktop 已修复，视觉感受待玩家复核。[正常掷骰](../../output/verification/die-flash/landing-comparison.mp4) · [异色补掷](../../output/verification/die-flash/rescue-comparison.mp4) · [逐帧数据](../../output/verification/die-flash/landing.json) · [前后对照](../../output/verification/die-flash/comparison.json)。视频左旧右新，按游戏时间原速播放后再以六分之一速回放。

在 1440 × 900 下用独立测试存档运行 `tools/qa/battle-die-landing.cjs`。以每秒 40 帧的固定步长推进原生组件，从第 46 帧到第 55 帧逐一核对。原先骰子已经停下，侧面的实心刻印和亮面仍在变化。修复后，停稳起使用同一个常态节点。固定取样的 3124 个骰面像素在这段首末帧的平均绝对亮度差从 19.92 降到 0（满量程 255），随后恢复呼吸。

补掷红桃后返回梅花，原先一帧转过 120°，现在分八步完成，最后交接帧变化为 0°。另行核对同色连出、补掷结果相同、第四花点亮和下一轮重置。投掷时长、点亮规则和展开造型保持原样。代码见 `assets/game/presentation/ui/` 下的 `BattleDiePose.ts`、`MagicianReadoutModel.ts` 与 `MagicianReadout.ts`。

<a id="die-l2"></a>
## 2026-12-31 · L2 暖浅金与掷骰落定

[站位](../../output/designs/ui/magician-readout/material/native/L2-rest.png) · [展开](../../output/designs/ui/magician-readout/material/native/L2-open.png) · [四花齐亮](../../output/designs/ui/magician-readout/material/native/L2-full.png) · [原速与四分之一速](../../output/designs/ui/magician-readout/material/native/landing.mp4) · [小屏横屏模拟](../../output/verification/die-l2/small-open.png)

用户已选 L2，已接入 Web Desktop。四张贴图与试配 L2 一致，导出后的像素比对通过。战斗图集只改 56 个骰子格，其他图块与透明轮廓不变。使用临时存档验证四种花色、问号、就绪发光、染色后共享图块、拖动、展开、横屏缩放、收拢后原地抛骰，以及四花齐亮与封盘。检查 1440 × 900 和 844 × 390 窗口，未使用实体手机。

早期 L2 版本在 1.35 秒投掷的最后 0.216 秒仍在换面，以下资料保留作修复前对照。[分帧记录](../../output/verification/die-l2/landing.json) · [图集与构建对照](../../output/verification/die-l2/pixels.json)


<a id="interface-text-20270102"></a>
## 2027-01-02 · 全游戏界面文字清晰度

**The end / Loop Maze · 已接入，最终观感待用户验收。** 用户将优化范围扩大到全游戏。沿用手牌的四点采样着色器，按实际渲染分辨率提高普通界面文字的绘制精度，保留字体、排版、交互区和图案。原有手牌走独立路径，已有高密度的牌面、地图计数、标题菜单和提示不再重复放大。固定框的大标题先按实际像素绘制，再按原来的尺寸摆放。长文字按纹理尺寸和面积限制新增的采样量，最高加密至 4 倍、单边 2048、面积 1048576 像素，不主动降低引擎原有精度。

- 入口为 `assets/TheEnd.scene`、`assets/game/presentation/GameDirector.ts`、`platform/InterfaceTextRenderer.ts` 和 `platform/InterfaceTextScale.ts`。只在游戏场景内扩展 Pink 4 的系统文字绘制，退出时还原。复用 `assets/resources/art/hand-text.effect`，没有增加可编辑配置。WebGL 1、GLES 2、位图字体、字符图集、专用材质以及不支持该扩展的绘制器沿用原路径。升级引擎时复核文字组装器的 `updateProcessingData` 和 `generateVertexData` 接口。
- Web Desktop 在 2560 × 1440 下检查了营地、设置、手册、日志、技能、商店、仓库、选人、出发准备、地图、牌组、战斗、悬停提示与抽牌堆，共 316 条可见标签记录，跨页面重复项计入。七组相同状态下的 157 条前后记录中，文字和设定字号相同，显示框差异均未超过 1 像素。标题菜单和存档返回单独通过 `tools/qa/title-screen.cjs`。
- 62 项相关测试、10 档分辨率的 32 项浏览器检查、WebGL 1 回退、工坊检查及工坊浏览器回归通过。修正测试对标题页、渲染区域和仓库长度的旧假设。牌组与 73 项物资仓库的滚动到底、末项阅读已检查。编辑器与 Web 观察不代替原生端真机和显存验收。

[2K 原尺寸前后对照](../../output/playwright/interface-type-20270102/全游戏文字-实机对照.png) · [选人](../../output/playwright/interface-type-20270102/actual-class.jpg) · [日志](../../output/playwright/interface-type-20270102/actual-journal.jpg) · [牌组](../../output/playwright/interface-type-20270102/actual-bag.jpg) · [战斗](../../output/playwright/interface-type-20270102/actual-battle.jpg) · [标签统计](../../output/playwright/interface-type-20270102/actual-report.json) · [分辨率检查](../../output/playwright/interface-type-20270102/resolution-settings/report.json)

<a id="hand-text-20270102"></a>
## 2027-01-02 · 战斗手牌文字清晰度

**The end · 已接入，观感待用户确认。** 用户指出 2560 × 1440 下的牌名、费用与效果文字偏软。以种子 17 的六张手牌复现，画布与 WebGL 绘图缓冲均为 2560 × 1440。首张牌名纹理为 467 × 75，显示宽度约 221 像素。直接停用 Mipmap 后斜线出现锯齿。保留原双倍文字纹理、字体、描边、阴影与各档实际输出尺寸，用沿屏幕像素方向的四次采样保留细笔画，按透明度合并颜色。只应用于战斗手牌组件生成的卡，包括复用的手牌与物资牌。WebGL 1 和 GLES 2 保留引擎原有渲染。

- 原生绑定见 `assets/prefabs/screens/BattleScreen.prefab`、`assets/resources/art/hand-text.effect`、`assets/game/presentation/cards/HandPresentation.ts` 和 `CardPresentation.ts`。只共享一个文字材质，无新增工坊配置。原有手牌模板、单牌字号、布局和插画不变。
- 同一手牌常态和悬停分别核对 25 个可见文字标签，内容、字号、行距、纹理尺寸、手牌位置和角度均相同。手牌中的「防御」「打击」笔画、费用轮廓和伤害行边缘更分明。另检查十张混排，原有扇形造成的底部裁切保持原状。
- `node tools/qa/card-rendering.cjs --quick --2k` 检查 WebGL 2 实际材质、Mipmap、连续 120 帧悬停与 381 帧出牌、抽牌。悬停期间不含提示框的手牌文字重绘为零，出牌抽牌期间有 3 帧间隔超过 34 毫秒，单轮观察不足以判断性能变化。1080p 和 WebGL 1 回退也已核对。工坊检查和浏览器整套测试通过。93 项相关回归中 92 项通过，旧提示框「投石」标题断言在改动前的 2d895b4 也同样失败。未验收原生客户端或手机真机。

[原尺寸对照](../../output/playwright/hand-clarity-20270102/手牌文字-原尺寸.png) · [放大对照](../../output/playwright/hand-clarity-20270102/手牌文字-放大.png) · [六张手牌](../../output/playwright/hand-clarity-20270102/hand-after.png) · [悬停](../../output/playwright/hand-clarity-20270102/hand-hover-after.png) · [十张混排](../../output/playwright/hand-clarity-20270102/hand-ten.png) · [2K 渲染检查](../../output/playwright/hand-clarity-20270102/after/report.json) · [兼容检查](../../output/playwright/hand-clarity-20270102/fallback/report.json)

<a id="hand-size-20261231"></a>
## 2026-12-31 · 战斗手牌整体放大

**The end · 已接入，具体幅度待玩家确认。** 在 1440 × 900 下，[五张手牌](../../output/playwright/hand-size-20261231/hand-spread/compare-5.png)每张宽度由 161.3 增至 169.4 像素，[十张手牌](../../output/playwright/hand-size-20261231/hand-spread/compare-10.png)由 132.7 增至 140.8 像素。保留原扇形、贴底位置和随张数收拢的节奏。390 × 844 竖屏在九、十张时仍按可用宽度限制牌面大小。

`assets/config/presentation/motion.json` 中单张、满手和悬停的倍率各增加 0.05，手牌区高度调至 308。悬停底部留白调至 14，瞄准额外上移调至 13，使瞄准牌顶维持在原来的高度，避开敌方血条。同步 `assets/prefabs/screens/BattleScreen.prefab` 的手牌组件默认值。工坊与游戏共用这份配置。

Web Desktop 检查了四种窗口下各一至十张的[布局](../../output/playwright/hand-size-20261231/hand-spread/after/measurements.json)、逐张悬停、[连续抽牌](../../output/playwright/hand-size-20261231/hand-spread/after/reflow.json)和读档。另用[魔术师](../../output/playwright/hand-size-20261231/magician-1440-aim.png)检查鼠标瞄准和取消，用[战士](../../output/playwright/hand-size-20261231/warrior-844.png)检查横屏模拟触控。两个职业均可拖回取消和拖出打牌。手机真机未验收。

<a id="draw-sword-intent"></a>
## 2026-12-31 · 抽牌堆同款攻击意图与 D1 交锋

**用户已选同款双剑，已接入。** [战场全景](../../output/designs/ui/enemy-turn-intent/live/idle.png) · [常态特写](../../output/designs/ui/enemy-turn-intent/live/rest.png) · [四分之一速交锋](../../output/designs/ui/enemy-turn-intent/live/clash.gif) · [正常速度](../../output/designs/ui/enemy-turn-intent/live/battle.mp4) · [工坊预览](../../output/designs/ui/enemy-turn-intent/live/intent-contact.png)。

在 Web Desktop 核对静态双剑与两把活动剑的原生图集引用。D1 双怪片段与原先的 157 帧记录逐帧对照，两次命中保持第 64、83 帧，角度、透明度与数字位置未变。另检查普通攻击、连击、重击、完全格挡、浏览器横屏模拟及减少动态效果。此次只替换战斗图集的 swords 和 sword 区域。[复核结果](../../output/designs/ui/enemy-turn-intent/live/checks.json) · [图集像素检查](../../output/designs/ui/enemy-turn-intent/live/pixels.json)。

<a id="stone-rail"></a>
## 2026-12-31 · 地表战斗 B2 青石顶板

[风过花坡](../../output/designs/ui/battle-rail/native/trail.png) · [林间空地](../../output/designs/ui/battle-rail/native/forest.png) · [战士](../../output/designs/ui/battle-rail/native/warrior-top.png) · [遗物说明](../../output/designs/ui/battle-rail/native/forest-hover.png) · [844 × 390 模拟](../../output/designs/ui/battle-rail/native/small.png) · [实机记录](../../output/designs/ui/battle-rail/native/checks.json)

用户选定 B2，已接入地表战斗。Web Desktop 以独立内存存档核对，未注入试配脚本。顶板精灵 alpha 为 153/255，导航图标为 255/255。检查魔术师和战士、单件与五件遗物、窗口缩放后恢复、遗物说明避开生命条以及牌组、背包、地图、设置入口。对不同窗口下的长遗物排进行几何测试并预留配方书位置。工坊验证资源加载、透明度调节、保存和回读。手机横屏为浏览器模拟，未做手机真机验收。

<a id="battle-navigation"></a>
## 2026-12-31 · E3 手绘牌组

[战斗顶栏](../../output/designs/ui/top-icons/native/rail.png) · [地图顶栏](../../output/designs/ui/top-icons/native/map-rail.png) · [战利品](../../output/designs/ui/top-icons/native/rewards-rail.png) · [正式包记录](../../output/designs/ui/top-icons/native/live.json)

用户已选 E3。正式 Web Desktop 中逐个悬停和点击四个入口。第一次悬停前和移开后的顶栏截图相同。两张图集只改各自的牌组格，其他区域逐像素相同。内容工坊校验、交互回归和相关布局检查通过。小屏使用浏览器横屏模拟，未做手机真机验收。

<a id="battle-navigation-tall"></a>
## 2026-12-31 · T2 战斗导航与张数

[正式战斗](../../output/verification/navigation-e3/previous/native/battle.png) · [战斗顶栏](../../output/verification/navigation-e3/previous/native/rail.png) · [地图](../../output/verification/navigation-e3/previous/native/map-rail.png) · [战利品](../../output/verification/navigation-e3/previous/native/rewards-rail.png)

T2 已接入。现有渐隐底板保留。三个物件的图高相对原比例增加 40%，设置沿用无金边的哑光圆齿轮。战斗和地图共享透明母稿。两张图集逐像素对比只改四格和三格，其他区域无变化。见[制作说明](ui/top-icons/README.md)。

先后用临时读数 3、12、88、100、138、888 核对[修复前](../../output/verification/navigation-t2/previous/qty-888.png)和[修复后](../../output/verification/navigation-t2/qty-888.png)的三位数间距。图标与文字的布局范围互不重叠。正式 Web Desktop 构建、类型检查、工坊校验和交互回归通过。四个入口均已通过真实指针悬停和点击。横屏使用浏览器模拟，未做手机真机验收。

<a id="battle-navigation-previous"></a>
## 2026-12-30 · 手绘顶栏

**选稿已确认，已接入。** [正式战斗](../../output/verification/navigation-t2/previous/native/battle.png)按原位显示[剑牌叠、卷毯背包、卷轴地图、双滑杆](../../output/verification/navigation-t2/previous/native/rail.png)。逐个悬停并点击，核对牌组数量、物资背包、地图和设置四个入口。比对[地图顶栏](../../output/verification/navigation-t2/previous/native/map-rail.png)和[战利品顶栏](../../output/verification/navigation-t2/previous/native/rewards-rail.png)的共享图形与各自读数。两张正式图集仅替换四格和三格，逐像素检查其余区域未变。Web Desktop 构建、工坊校验和交互回归通过。横屏小窗口为浏览器试配，未做手机真机验收。顶栏与战利品测试均通过。地图测试有两项既有失败，分别涉及固定节点是否为普通战斗和单层是否覆盖全部地形。在未改动的 b3ee7d8 副本复现，未修改地图分布或放宽测试。[复现与制作](ui/top-icons/README.md)。

<a id="card-hover-notes"></a>
## 2026-12-30 · 卡牌悬停说明 A

**选稿已确认，正式游戏已接入。** 查看[前后对照](../../output/verification/tooltip-review/compare.png)和[复核步骤](ui/tooltip-review/README.md)。单条、双条和四条分别检查底板数量、状态归属、文字边界与相邻留白。十张手牌时，两端的说明都应向内展开。按 `motion.cards.tooltipDelay` 检查等待时间。换牌重新计时，移开后立即收起。2026-12-30 采用 0.3 秒后，8 组 Web Desktop 检查的引擎计时为 0.303 至 0.309 秒，均在达到阈值后开始淡入。快速划过四张牌时不弹框。查看[停留与换牌记录](../../output/verification/tooltip-review/hover-quick.json)。查看[四条同显](../../output/verification/tooltip-review/long.png)、[窄横屏](../../output/verification/tooltip-review/landscape.png)、[牌组](../../output/verification/tooltip-review/deck.png)、[抽牌堆](../../output/verification/tooltip-review/draw.png)和[职业遗物](../../output/verification/tooltip-review/relic.png)。

本次复核使用 Pink Web Desktop 正式导出，在 Chrome 中以 1440 × 900、1920 × 1080、1920 × 1200 和 844 × 390 横屏窗口操作。正文按双倍精度绘制，移除字影与入场缩放。工坊用临时表检查两职业说明、调整字号、换色与保存回读。已通过 `check:workshop`、`test:workshop` 和 68 项定向测试。未做手机真机和整局通关测试。

## 2026-12-30 · 状态栏筹码逐枚落下

**正式战斗已接入，按用户要求在血条前景显示。** 通过 [2、4、8 枚同速实机对照](../../output/designs/ui/magician-readout/chip-gain/native/count.mp4) 核对直落高度、图标回弹与数字减速分离。查看[穿过血条的绘制帧](../../output/designs/ui/magician-readout/chip-gain/native/cross-11.png)，筹码边缘须完整。另检查获得 20 枚时逐枚可见、余额从 6 到 26，实机只需复用同时在场的图块。`native.cjs`、`verify.cjs`、`count.cjs` 记录真实输入和引擎绘制帧。覆盖从零获得、两排状态、三位数、退本、押中、减少动态效果和计数中打开押注。复现步骤见[魔术师状态栏](ui/magician-readout/README.md)。

## 2026-12-29 · 手持花色牌

**2026-12-30 · A2 实机复核。** 在[魔术师手牌染色](ui/dye-effects/README.md)的样例中依次检查《变色戏法》、两张同名《防御》、《染流》和当令《墨染》。再用同一张无花色《防御》依次染成黑桃、方片、梅花、红桃，检查墨色和落印后的花色对应，左上费用和帘布保持原色。墨迹限定在实际变色的牌上，落印前保留旧骰印，弹起时牌名可读。新抽的牌飞入手中后才流染。第二张可直接点，出牌、结束回合或切换减少动态效果后无残留。刷新与读档只还原最终花色。

**前进与染色撤回（此前版本）。** 在《起手拨骰》造成伤害后、《染流》完成抽牌后及《变色戏法+》选中第一张后分别取消。比对恢复的体力、生命、手牌顺序、牌堆、花色、赌单、状态和敌人意图。确保能再悬停阅读、改打另一张，且伤害数字与墨迹已清除。查看[操作与兼容范围](ui/suit-picker/README.md)。

2026-12-30 调整《染流》后，只自动染色新抽的牌，不再点选旧手牌。后续要核对抽牌后撤回，可改用当令的《快拨+》选花色步骤。本次只做工坊静态核对，未进行实战验证。

**2026-12-30 · 撤回回手连续性。** 在同一组 Web Desktop 样例逐帧核对，选花色时取消会从六张一起展开，原有五个显示对象保持不变。解除锁定时已有牌的最大单帧位移由 90 个设计单位变为 0。选目标时取消，原牌从对应槽位下方进入。1440 × 900 窗口各测一次，第六张牌首次回到手牌的帧间隔分别由 59.5、60.4 毫秒变为 24.0、22.1 毫秒，仅代表本机该次观察。`tools/qa/magician-choices.cjs --cancel` 覆盖 8 组桌面场景，加 `--touch` 覆盖 3 组横屏减少动态效果场景。另核对 6 次快速撤回、切换减少动态效果及改打其他牌。[原速和半速对照](../../output/verification/magician-choice/return-motion/compare.mp4) 与帧记录归档于 `viking://~/resources/projects/the-end/designs/ui/suit-picker/withdraw/return/`。

B「翻卷纸片」已选定并接入正式 Web Desktop。见[同牌数手牌对齐及实机验收](ui/suit-picker/README.md)。用 `node tools/qa/suit-picker.cjs` 检查两张、三张、四张的边角位置，再交换黑桃与方片的点选顺序，点击同一重叠处。只有上面的牌收回。检查原手牌收拢和复位，临时牌无能量、帘布及帘影。普通牌和花色牌使用同一预制体。

2026-12-22 · 供新稿、返修和接入复核。画法以[现行美术规范](art-bible.md)为准，配置见[生产规格](production-asset-spec.md)，旧方案查[决策记录](art-decision-log.md)。

<a id="arsenal-heart"></a>
## 2026-12-30 · 百兵之心与打击

The end · 已按用户选稿接入战士固有遗物与共用牌 B1 校直稿。Pink/Cocos Web Desktop 已复核，未在实体手机验证，最终观感待用户验收。

- **资源。** `StartingRelicArt.ts` 与 `CardPresentation.ts` 共用同一张百兵之心。对比图集像素，`hand-dividers.png` 只新增第 12 格空拱线，`foundation.png` 只改变 B1 所在格。魔术师骰面和其他卡画未变。
- **画面。** [出发准备](../../output/playwright/professions/warrior-prepare.png)、[战斗手牌与遗物栏](../../output/playwright/professions/warrior-battle.png)、[战士抽牌堆](../../output/playwright/professions/warrior-draw-pile.png)及[模拟横屏 896 × 414](../../output/playwright/professions/warrior-draw-pile-896.png)均可辨认斜剑铜心，分隔线下方牌名无遮挡。[营火普通与升级对照](../../output/playwright/professions/warrior-upgrade.png)使用同一幅直剑插画；[魔术师](../../output/playwright/professions/magician-draw-pile.png)保留问号骰。
- **复核入口。** `node tools/qa/professions-web.cjs` 覆盖两职业与换职读档。`npm run test:workshop` 检查[工坊共用牌](../../output/playwright/workshop/warrior-strike.png)、普通与升级、模板与物资隔离、遗物图标和尺寸草稿的保存回读。

## 2026-12-30 · 物资卡 A1、B2 与 F1

The end · Pink/Cocos Web Desktop 已实机核对。版式和反光已接入，插画仍为「测试」占位图，正式原画及最终观感待用户验收。规则见[物资卡品质与闪卡](card-rarity.md)，实现见 `assets/game/presentation/cards/SupplyCardFace.ts`、`assets/ashen-labyrinth/interface/supply-foil.effect` 和 `tools/card-editor/supply-foil.js`。

- 本轮默认概率，战士新局种子 `59157`，从起点进入 `b0-n17` 未知地点。[三选一](../../output/playwright/supply-foil/reward.png)依次为白闪湖岸青芦、普通油纸包干饼、红闪晨昏冠冕。对比[另一帧](../../output/playwright/supply-foil/moved.png)，两张闪版的画窗、文字区和底边都有像素变化，普通卡三个区域均未变。已查看 [896 × 414 横屏视口](../../output/playwright/supply-foil/mobile.png)，未测试实体手机性能。
- [切换到战斗卡](../../output/playwright/supply-foil/switch.png)未残留闪效。切回并刷新续玩后仍是原候选，选择第三张[带入背包](../../output/playwright/supply-foil/bag.png)。[仓库示例](../../output/playwright/supply-foil/detail.png)用隔离存档展示普通和红闪「门中人」；选中闪版时卡外显示两行见闻，单卖闪版并重载后普通版还在。
- [工坊预览](../../output/playwright/supply-foil/studio.png)切换闪版不修改物品。`tools/qa/card-ownership-web.cjs` 在隔离草稿将低危红卡率、红色出闪率调至 100%，由游戏运行时抽出[同组三红闪](../../output/playwright/card-ownership/draft-triple-red-foil.png)，正式表仍为首测配置。

## 2026-12-29 · 赌单落空退场

**The end · 03 撕开已接入。** [实机录屏](../../output/playwright/wager-tear/ticket-loss.mp4)和[局部慢放](../../output/playwright/wager-tear/ticket-slow.gif)来自正式 Web Desktop 的独立测试存档。用 `node tools/qa/wager-tear.cjs` 检查双押直接落空、第二排单押落空、主动认亏、补掷失败、补中退本、直接押中与减少动态效果。前四项只撕开一次。未决定是否改运时保留牌面和金额，底池不重复扣除。加 `direct --detail` 采集局部画面。

触发条件见 `BattleVitalModel.ts`、`StatusStrip.ts`，动作见 `WagerTear.ts`、`StatusMotion.ts`。合成使用 `tools/author-magician-readout.cjs` 和 `docs/designs/ui/magician-readout/status-badges.js`，单押与双押各自使用匹配的斜切图形。

## 2026-12-29 · 魔术师浅金四面骰

**手牌 B 档实机检查（2026-12-29）。** `node tools/qa/hand-typography.cjs` 分批抽取 152 个普通与升级牌面的引擎实绘字号。实际范围 11 至 14 号，同一牌内字号一致，未发生单行额外缩小。检查六张、十张和 844 × 390 浏览器横屏模拟。扇形边缘仍可能裁掉底部文字，保留原悬停抬牌。动态伤害行宽和消耗行见 `tests/suit-face.test.cjs`，工坊保存和回读见 `tools/qa/workshop-world.cjs`。

**01 柔亮与《封盘》已接入。** `node tools/qa/closing-bell.cjs --capture` 使用独立测试存档。起手方片当令、亮三花时《封盘》未就绪。用《起手拨骰》补齐红桃后，战斗骰整体呼吸，《封盘》就绪。单击展开四面同时发光。打出后保留四花，格挡两击，第三击实际应扣的 1 点生命由免伤抵挡。下一回合不选花，恢复单面呼吸。已核对 01 图集与选稿一致。

**02 中亮与共用图块已接入。** Web Desktop 下以 `node tools/qa/shared-die.cjs` 检查四个当令花色、触发态、问号牌、染色后同花色的图块引用，以及展开、合拢时的帧索引。展开用 02 档的 12 格与选稿逐像素一致。卡牌与遗物按各自尺寸绘制，已核对工坊选花和草稿回读。[方片同屏](../../output/verification/die-approved-mid/diamond.png) · [手牌染色前后](../../output/verification/die-approved-mid/hands.png)。

**The end · 已接入。** [实机录屏](../../output/verification/magician-light-gold/local-toss/battle.mp4)和[横屏触控模拟](../../output/verification/magician-light-gold/local-toss/mobile-open.png)。验证了单击沿折痕展开、拖动不误触、查看不改当令、当令呼吸、四花渐亮、减少动态、十张手牌、入局和战士隐藏。连续两回合方片也会合拢、原地抛起、落稳并保持收拢。逐帧核对模型横向偏移为零。Web Desktop 复核入口为 `node tools/qa/magician-readout.cjs` 与 `--capture`。未测手机真机。

## 2026-12-29 · 魔术师双排状态与手牌花色灯（历史验证）

**The end · 已接入。** [实机录屏](../../output/playwright/approved-states/approved.mp4)和[金额对照](../../output/playwright/approved-states/amounts.png)展示 B 筹码与 A 象牙扑克牌。实测六个状态按 4＋2 排列，下注 5 时显示可用 8，开奖后余额 12，赌单退场，剩余状态回到首排。[十张手牌悬停](../../output/playwright/approved-states/hud/hand-hover.png)时牌顶仍与花色灯保持间距，[横屏](../../output/playwright/approved-states/hud/landscape.png)保留原本的能量与牌堆位置。切换战士后不显示魔术师读数。当次验证沿用旧双剑，后续已切换到[抽牌堆同款双剑](#draw-sword-intent)。

图集制作见 `tools/author-magician-readout.cjs`，复核入口为 `tools/qa/magician-readout.cjs` 和 `--entry`。状态排列、图标和金额见 `BattleVitalModel.ts`、`BattleVitals.ts` 和 `MagicianReadoutModel.ts`，花色灯挂点由 `HandPresentation.ts` 与 `MagicianReadout.ts` 提供。

## 2026-12-29 · 魔术师读数与四灯呼吸（历史验证）

**The end · 03 已接入，实机效果待用户验收。** `tools/qa/magician-readout.cjs` 通过独立存档进入 Web Desktop，`--capture` 使用《起手拨骰》从三灯进入四灯。[实机录屏](../../output/playwright/lamp-ready/lighting-up.mp4)和[四灯截图](../../output/playwright/lamp-ready/four-in-game.png)来自游戏运行时。检查了[多遗物](../../output/playwright/lamp-ready/peak.png)、[横屏](../../output/playwright/lamp-ready/landscape.png)、[普通下注](../../output/playwright/lamp-ready/three.png)、[赌局模式](../../output/playwright/lamp-ready/gamble.png)、[战士](../../output/playwright/lamp-ready/warrior.png)和系统减少动态效果。早期隐藏灯排的实现已撤回。2026-12-29 按用户要求，在同一笔赌单下打出《收骰入局》后保留三灯，再打《起手拨骰》点亮第四盏，确认四灯同步呼吸。[入局保留花色的实机录屏](../../output/playwright/gamble-suits/gamble-and-suits.mp4)由 `tools/qa/magician-readout.cjs --entry` 验证。

运行时读数来自 `assets/game/presentation/ui/MagicianReadoutModel.ts`，展示见 `MagicianReadout.ts`。图集由 `tools/author-magician-readout.cjs` 显式制作。模型回归见 `tests/magician-readout.test.cjs`。

## 2026-12-26 · 共用牌与职业模板

The end · Pink/Cocos Web Desktop 已实机核对，战士白模为临时占位，正式造型和最终观感待确认。用户确定的模板分工见[美术规范](art-bible.md)，数据关系见[职业系统](professions.md)。

- 选角展示[战士重甲白模](../../output/playwright/professions-20261226/professions/warrior-pick.png)和[魔术师](../../output/playwright/professions-20261226/professions/magician-pick.png)。两者都不展示起手牌。战士不显示魔术师固有遗物，仍有随行遗物槽。
- 同一张「打击」在[魔术师模板](../../output/playwright/professions-20261226/B1-magician.png)和[战士模板](../../output/playwright/professions-20261226/B1-warrior.png)中沿用相同剑刃插画、名称、费用与伤害。「防御」也可对照[魔术师](../../output/playwright/professions-20261226/B2-magician.png)和[战士](../../output/playwright/professions-20261226/B2-warrior.png)。魔术师正面有问号骰，战士为无骰分隔线。
- 已查看[战士战斗](../../output/playwright/professions-20261226/professions/warrior-battle.png)、[旧卡奖励](../../output/playwright/professions-20261226/professions/warrior-reward.png)和[营火升级](../../output/playwright/professions-20261226/professions/warrior-upgrade.png)。同一张打击在营火升级前后均无职业骰。对照[魔术师战斗](../../output/playwright/professions-20261226/professions/magician-battle.png)，四面骰和卡上骰面保留。
- 实现入口为 `CampClassSelection.ts`、`CardViewModel.ts`、`CardPresentation.ts`、`tools/card-editor/faces.js` 和 `theme.json`。对应测试为 `tools/qa/professions-web.cjs`。本轮未评审战士最终美术或实体手机性能。

[灰度与同帧对照](ui/art-validation/index.html) · [灰度示例](../../output/designs/ui/art-validation/comparison.jpg) · [四图速查](ui/art-direction/overview.jpg) · [原始量产前评审](ui/battle-star-terrace/production-review.md)

## 1. 怎样记录结论

方向已选、成品认可和技术接入分别填写。图集编译成功只说明技术步骤，不能代替玩家对画面的认可。每个样本标明实机、隔离试配或概念稿。涉及玩法时只复核已有规则。

| 字段 | 填写内容 |
| --- | --- |
| 任务 | 日期、对象、原稿、变化项、要支持的玩家判断、对应代码或配置 |
| 证据 | 截图或录像、机型与分辨率、场景、种子、手牌张数和状态、复现步骤 |
| 结果 | 技术状态、观察到的偏差及位置、用户已选内容、尚未批准的部分 |
| 处理 | 保留、返修或待验证。记录复核范围、负责人及下次看什么 |

<a id="light"></a>
## 2. 主体与背景的明度检查

在相同角色、视角、站位和游戏状态下只切换背景。先看正常画面，再看去色小图，最后回到实际尺寸。用明暗、轮廓与接地关系共同判断，允许以深色剪影站在亮地面上。不要把整张图的平均亮度当作通过条件。

| 检查位置 | 看什么 | 需要返修的表现 |
| --- | --- | --- |
| 行动主体 | 遮住名称仍能认出头部、朝向、持牌手、武器和动作方向 | 同色衣物及岩壁连成一片，手指或剑尖在关键姿势消失 |
| 地面 | 看脚底、投影与地形边界，辨认接地或悬浮 | 草甸亮斑吞掉脚，岩缝穿过触点，悬浮物像粘在地上 |
| 远景 | 看头部与意图后的石棱、雾带和林线 | 轮廓与场景亮边相切，地标被主体长期遮断或抢过行动 |
| UI | 看数字与紧邻底面，核对可用、锁定、已触发和危险 | 去色后只能靠猜，伤害数字叠在高光上，读数与对象错配 |

**调整次序**。先调整主体后方的小片环境和光照，再用局部着色线、接触阴影或受光边分离；避免整圈白光和全场提亮。优先复查最弱的一处轮廓和最难读的帧，不用中位数掩盖局部失败。

**正式上色前**。用同一块中暗布料、金属扣或盾牌在暗墙、亮草和雾带上试配，检查外缘是否连得起来。现有英雄与怪物只做白模遮挡对照。旧蓝灰披风与烟紫长衣没有被指定为新角色配色。

**获得角色制作授权后**。用同一主角与一只单怪，在相同 04A 界面下分别交付暗墙、亮草、雾带三组图。每组包含原色、灰度、实际小尺寸和起手、接触、恢复关键帧。记录能读清与读不清的边界样本，再按对象和观看尺度校准明度范围与线宽。正式上色定标图目前留空，白模数据不能替代。

<a id="region"></a>
## 3. 区域样板 · 星辉高台

新区域按下表交付一组对应画面。星辉高台采用 M3 俯视地图和 [A01 林间空地](#pine-hollow)战场画风，按节点地形选取[同层九处战场](#highland-battles)。

| 项目 | M3 示例 | 验收动作 |
| --- | --- | --- |
| 位置与地貌 | [俯视原画](ui/map-redesign/fine-v1/m3-clean.jpg)与[林下战场](../../assets/resources/art/shoulder/surface.png) | 收起界面后，能凭林线、岩坡、草甸受光和蓝雾辨认同一区域 |
| 光色与空气 | 灰绿草甸、青灰断岩、蓝灰湖雾，中心草地受光、外围林线收暗 | 指出光向，检查阴影和接地。保持远近层次，避免 EF3 火盆反光进入草地 |
| 取景 | [双怪](../../output/playwright/pine-hollow/duo.png) / [首领](../../output/playwright/pine-hollow/boss.png) / [手机横屏](../../output/playwright/pine-hollow/phone.png) | 检查松枝与攻击意图、月光与血条的交界，检查目标区和抬起的手牌是否相互遮挡 |
| 同区扩展 | 事件、休息点与道具沿用同一地标、材料、光向和环境色 | 并排看地图、战斗及内页，确认切换后仍像同一区域。没有确认的地点不写成已建关卡 |

### 地图 UI 的验收场景

- 在[带节点全图](../../output/designs/ui/map-redesign/fine-v1/m3-overview.png)和[局部](../../output/designs/ui/map-redesign/fine-v1/m3-local.png)分别指认自己、下一步、已走段、出口、威胁来源。在全局和近看两档辨认短划虚线，检查锁门两侧和迷雾中的线段。观察路线是否误穿水面、压住图标或连接错误节点。
- 同一节点放到亮草、暗林和岩壁交界。先试无框和短投影，记录仍需暗托的位置。全图、局部和手机横屏都检查图形与实际触点是否对齐。静图只够判断视觉，触点须待可操作版本复核。
- 分别检查可进高危、锁定低危、已揭示但不可达、未揭示区和只读查图。遮掉颜色后仍须分清锁与风险；不得用迷雾改变规则已经公开的信息。核对不同缩放、平移、返回和恢复存档时状态是否一致。

<a id="cards"></a>
## 4. 卡内插画量产前的样板

**2026-12-22 · 已选第二轮 00 原稿，沿用打击 B、防御 C、墨染 B 的构图、色彩和材质；同日已完成三张正式图集接入与实机多入口技术复核（见第 9 节），35 号接入见第 13、15 节，第二批其余五张见第 17 节。第三批 A 组见第 21 节。余下 61 张按[插画设计总表](card-illustration-plan.md)分批制作，最终手感与体验待玩家实机确认。** [已选整卡](ui/card-polish/filtered/卡面原稿对照.png) · [十张手牌](../../output/designs/ui/card-polish/filtered/00-full.jpg) · [正式接入实机十手](../../output/designs/ui/card-wire-v1/wire-battle-10-hand.png) · [首轮对照](ui/card-pilot/index.html)

打击保留窄红弧，连排时仍能逐张识别剑刃。防御以盾缘偏转点交代受力。墨染用一道紫墨连接两张纸，花色与触发由骰面和模板表达。

[第二轮对照与自由搭配](ui/card-polish/index.html) · [原画](../../output/designs/ui/card-polish/artwork.jpg) · [局部](../../output/designs/ui/card-polish/detail.jpg) · [整卡](../../output/designs/ui/card-polish/filtered/overview.jpg) · [十张手牌](../../output/designs/ui/card-polish/filtered/hands.jpg)

第二轮 00 专指首轮 B / C / B 原图。01 统一靛蓝环境光，02 进一步区分钢刃、银圈、釉面与墨水的反射，03 加强倒影与细部高光。三档均为独立重绘，局部形状和亮度会有轻微差异。先对照十张手牌识别动作，再放大看质感。

| 样板 | 单独判断 | 重复或缩小时的失败信号 |
| --- | --- | --- |
| B1 打击 | 能否一眼看出挥击方向和刃口 | 只看见火花；连续四张把战斗下沿染成一条亮红带 |
| B2 防御 | 能否一眼识别挡面、受力方向和金属转折 | 反光盖过盾形，或与进攻武器混淆 |
| 56 墨染 | 能否用一个清楚的墨迹动作表达效果，同时读到玩法文字 | 墨迹像伤害爆炸，或遮住前置、花色与类型 |

每张提供灰度构图、完整原画、带[真实模板](ui/hand-template-final.png)的单卡、四张重复、满手和[04A 战斗界面](../../output/designs/ui/battle-04a/pair.png)中的小图。检查正常、受限、可打出、悬停和触发状态。把插画、模板和状态光分别关掉，定位误读来源。只复用原有费用、帘布、四面骰和读数。旧图只能校验版式。三张样板完成视觉复核后再决定是否批量制作。

## 5. 动态与设备

| 场景 | 验收动作 |
| --- | --- |
| [静态骰面与抽牌](#static-die) | 开战、换回合和读档时核对遗物图标与当前花色。连续同花色不闪烁，发牌和抽弃音效正常，操作不等待骰子演出 |
| 战斗 | 录起手、命中、恢复、死亡和下一次可操作的过渡。双怪分别选敌，意图、目标框、受击和掉血对应同一只。攻击特效及时收束 |
| 手牌与 HUD | 抬牌、拖动、取消、连续抽弃、多张同时就绪、耗尽与补充能量。确认无闪烁、意外重播、叠光吞字或误触。检查禁用、悬停、键盘焦点和按压 |
| 尺寸 | 先看 1440 × 900，再看 1024 × 768、实际手机横屏和超宽裁切。对比常规与减少动态、静音与有声。记录尚未覆盖的设备 |

## 6. 验证记录 · 2026-12-22

[EF3 双怪](ui/battle-cel/pair.png)、[04A 出牌后](ui/battle-04a/spent.png)、[03B 窄屏](../../output/designs/ui/battle-03b/phone.png)是已有实机证据。M3 战场取景使用独立试配会话。历史构建、测试和种子记录查[决策记录](art-decision-log.md)。本次复核了文档和现有截图，检查了验收页的五种视图、三种显示模式、放大与窄屏布局。页面灰度只用于目检，脚本读取彩色原图计算 L*。未进行新的整局游戏验收。

下表是同一双怪阵容的轮廓内外明度差中位数，单位为 CIE L*。数值越大，表示这批采样中轮廓与紧邻背景之间的明暗分离越明显。

| 战斗截图 | 主角上半身可见外缘 | 薄壳螺 | 探路犬 |
| --- | ---: | ---: | ---: |
| [EF3 对照](../../output/designs/ui/battle-star-terrace/EF3-battle.png) | 45.2 | 29.9 | 34.4 |
| [M3A 近岩草甸](../../output/designs/ui/battle-star-terrace/M3A-battle.png) | 34.4 | 23.9 | 26.7 |
| [M3B 星河谷口](../../output/designs/ui/battle-star-terrace/M3B-battle.png) | 28.5 | 21.4 | 33.2 |
| [M3C 环台湖岸](../../output/designs/ui/battle-star-terrace/M3C-battle.png) | 21.3 | 20.0 | 36.2 |
| [M3D 高台远眺](../../output/designs/ui/battle-star-terrace/M3D-battle.png) | 23.5 | 24.0 | 30.3 |

M3C 的探路犬最醒目，同帧的主角与薄壳螺却最接近背景。M3D 保留了地图地标，并改善了薄壳螺周围的明暗分离。需进一步看持牌手与草甸交界处，当时还观察了竖屏裁切，现按手机横屏验收。不能据这组数值判定正式上色后必然糊成一片，也不能据此淘汰某个方案。

**复核方法**。项目根目录运行 `node docs/designs/ui/battle-star-terrace/readability.cjs`。使用 1440 × 900、种子 17、同一开局的五张截图，根据 `ShoulderComposition.ts` 的位置和源贴图透明通道确定每行最外轮廓，分别向内外水平取 4 像素。跳过半透明采样和下缘接地部分，主角取屏内上半身右缘。主角、薄壳螺、探路犬分别为 275、356、285 对有效采样。按 sRGB 逆传递函数求相对亮度，换算为 L*，取对应位置的绝对差。该抽查不覆盖内部细节、颜色对比、运动、全部手机尺寸或所有姿势。数据依赖拍摄时的贴图和布局。

位置来源为 [ShoulderComposition.ts](../../assets/game/presentation/actors/ShoulderComposition.ts)，画面和测量口径详见[原报告](ui/battle-star-terrace/production-review.md)。重拍后先校准站位和图集。以上为白模基线，不设统一通过分数。

## 7. 卡内插画试配记录 · 2026-12-22

在项目根目录已有 Web Desktop 构建时运行 `node docs/designs/ui/card-pilot/capture.cjs`。脚本仅在隔离页面替换插画与手牌样本，使用 [HandPresentation.ts](../../assets/game/presentation/cards/HandPresentation.ts) 和 [CardPresentation.ts](../../assets/game/presentation/cards/CardPresentation.ts) 的原有排版、材质与提示。三张整卡移至独立深底放大。战斗帧保留 EF3、白模和 04A 界面。

检查常态、墨染当令、体力不足、六张、三组四张重复、十张与悬停。各版本同一状态的名称、类型、效果与条件文字一致，导出的对局状态未变。灰度只供目检。手牌、体力限制与当令为试配条件，不能据此验证实际发牌、伤害或触发逻辑。十张时边牌下沿仍有裁切，未调整手牌布局。原画为扁平 PNG，未生成正式图集，也未做全流程或真机验收。

## 8. 色彩与材质复核 · 2026-12-22

在同一构建下运行 `node docs/designs/ui/card-polish/capture.cjs`，复用第 7 节的渲染脚本。00 的三张原画与首轮 B / C / B 文件内容一致，常态整卡与首轮组合图一致。比较 00 至 03 的常态、墨染当令和体力不足，另看六张、三组四连、十张和悬停。左右切换时注意盾缘受力点与金属反光是否混淆，确认墨迹缩小后仍能从暗底分离。

最终选择 00。01、02、03 和混合组合仅留作比较。评审页默认显示 00。原画与首轮文件逐份核对一致。原始截图保留在 view 目录，新截图在 filtered 目录。

**缩小采样复核**。1440 × 900 的十张手牌中，中央盾牌插画包围盒约 132 × 137 像素。原评审脚本对 1254 × 1254 原画使用单层线性采样，亮边出现断点。用同一组 02 / 02 / 03 固定手牌输出无损对照，启用 11 层 Mipmap 与线性层间过滤后，盾缘与斩弧的断点减少，细纹略柔。第二轮各档已统一重拍。该结果仅验证评审页临时纹理，不推断正式图集的过滤方式，也未改动游戏渲染。

## 9. 首批三张卡内插画正式接入复核 · 2026-12-22

- **任务**：将用户已确认的 00 原稿 `B1 打击`、`B2 防御`、`56 墨染`（`1254 × 1254` 无损 PNG）归档至 `art-source/ashen-labyrinth/suit-paintings/`，通过离线烘焙工具 `python tools/author-suit-paintings.py` 升级烘焙至正式运行时图集 `assets/resources/art/suit-paintings/foundation.png`（`2048 × 2048` POT，单格 `1024`，有效区 `1014 × 1014`＋5 像素边缘延展防串色）与 `alchemy.png`（`2046 × 2046`，单格 `682`，有效区 `672 × 672`＋5 像素边缘延展防串色），原位保留 `.meta` UUID 与线性 Mipmap 配置；保持现有卡牌数值、模板、帘布、音效、规则与白模不变。
- **技术校验**：
  - `node --test tests/shoulder-suit-art.test.cjs`：2/2 通过（76 槽位全覆盖、无相邻切缝串色、升级复用校验通过）。
  - `npm run check:content`、`npm run check:assets`（816 份 `.meta` / 1607 个 UUID，0 失败）、`npm run check:architecture`、`npm run typecheck`、`npm run test:suits`（114/114 通过）全部通过。
  - `npm run build:web` 正式构建通过，未在构建链中调用离线烘焙脚本。
  - `npm run test:suits:web`（`tools/qa/four-suit-web.cjs`）端到端实机回归通过：71 次真实交互、38 张截图、0 报错。
  - WebGL 实机采样核验：`foundation.png` 实测 `2048 × 2048` / **12 层线性 Mipmap**，`alchemy.png` 实测 `2046 × 2046` / **11 层线性 Mipmap**；`suit_b1` 与 `suit_b1_plus`、`suit_b2` 与 `suit_b2_plus`、`suit_56` 与 `suit_56_plus` 严格共用同一 `SpriteFrame` 实例，且经 `56 墨染` 局内染为 `♥` 后基础插画不变。
- **实机证据**（`build/web-desktop`，零临时贴图替换，1440 × 900 与 390 × 844）：
  - [六张手牌与升级变体（染前）](../../output/designs/ui/card-wire-v1/wire-battle-6-before-dye.png) · [悬停放大 56 墨染](../../output/designs/ui/card-wire-v1/wire-battle-hover-56.png) · [打出墨染后整手染 ♥](../../output/designs/ui/card-wire-v1/wire-battle-6-after-dye.png)
  - [十张密集手牌扇面（含旧版 B3/B4 同屏对照）](../../output/designs/ui/card-wire-v1/wire-battle-10-hand.png) · [历史竖屏 390 × 844，非验收目标](../../output/designs/ui/card-wire-v1/wire-battle-mobile-390.png)
  - [本局战斗牌 / 背包弹窗](../../output/designs/ui/card-wire-v1/wire-deck-pile.png) · [三选一奖励页（56 墨染实机）](../../output/designs/ui/card-wire-v1/wire-reward-screen.png) · [营火升级对比（打击 → 打击+）](../../output/designs/ui/card-wire-v1/wire-campfire-upgrade.png)
- **视觉观察与待确认项**：
  - 倾斜手牌中的盾缘与红刃弧过渡顺滑，无阶梯锯齿与邻格串色；升级版与染色后均正确复用高清基础画；奖励三选一页与背包大图下清晰度与卡片模板贴合良好。
  - 营火截图记录了修复前的 `当前 · null 打击 · 1 费`。2026-12-22 已在 [CampfireMenuModel.ts](../../assets/game/presentation/ui/CampfireMenuModel.ts) 统一卡名格式，[CampfirePanel.ts](../../assets/game/presentation/ui/CampfirePanel.ts) 的选牌、升级前后和移除标题均复用它。有花色保留标识，无花色直接显示牌名。`node --test tests/encounter-campfire-menu.test.cjs` 七项通过，`npm run typecheck` 通过。未重建营火截图。
  - **状态区分**：技术接入与多入口目检已通过；玩家实机体验终审待确认；第二批试绘结果见第 10 节。选型参见[全 76 张插画设计总表](card-illustration-plan.md)第二批 6 张代表样板（`02 / 16 / 59 / B4 / 48 / 35`）试绘。

## 10. 第二批六张插画试绘 · 2026-12-22

[交互评审](ui/card-wave2/index.html) · [A / B 原画对照](../../output/designs/ui/card-wave2/artwork.jpg) · [推荐组合](../../output/designs/ui/card-wave2/recommended.jpg) · [九张混排](../../output/designs/ui/card-wave2/view/mix-nine.jpg) · [十张](../../output/designs/ui/card-wave2/view/mix-full.jpg) · [四张同花绝杀](../../output/designs/ui/card-wave2/view/mix-repeat.jpg) · [横屏满手](../../output/designs/ui/card-wave2/landscape/mix-full.jpg) · [横屏抬牌](../../output/designs/ui/card-wave2/landscape/mix-focus.jpg)

**状态**。六张各试绘两版，均待选。00 使用本轮开始时游戏图集，前三张参照已按首轮 B / C / B 正式接入。旧插画仅用于版式比较。评审页自由搭配只切换整卡，战斗帧为固定组合。样板通过隔离页面加载，未登记进正式原画清单，未改游戏数据。

| 编号 | 重点观察 | 试配建议与局限 |
| --- | --- | --- |
| 02 | 群攻是否向外扩散 | B 的扇形轨迹比 A 更容易区分抽牌。左侧最小纸片被帘布部分遮挡，主体仍向右展开 |
| 16 | 连击能否集中在一个落点 | B 两道主斩同向汇合，淡影表示可追加。左端染墨纸局部在帘下，不能依赖这部分读出机制 |
| 59 | 格挡与下注选择能否共存 | B 用冷蓝护沿和两条金槽分开表达。保留筹码的实际选择仍需文字说明 |
| B4 | 先攻击再拨骰 | A 保留刃尖接触点，去掉 B 的箭头，插画内小骰与下方职业骰分离 |
| 48 | 满轮引发抽牌 | B 的回转线带出纸张。中央提帘靠近左轮缘，出牌口在右下可见 |
| 35 | 是否看清两个选择 | A 中线与红蓝分面清楚。B 的双箭头容易让人理解为反复切换 |

**复核**。项目根目录已有 Web Desktop 构建后运行 `node docs/designs/ui/card-wave2/capture.cjs`。复用第 7 节脚本与原生卡牌组件，仅替换候选插画。四组各有七张桌面截图与两张手机横屏模拟图。相同场景的牌名、类型、效果文字、条件状态未因替图改变，导出的对局状态未变。手机采用 844 × 390 触屏视口，抬牌通过界面指针接口模拟。十张时两端下沿仍有裁切，未验证真机触控、自动横屏或整局流程。读牌验收以横屏为准。

**工具复核**。在首批三张已接入的工作区，制作表校验覆盖 76 个不同编号。离线烘焙隔离测试三项、图集切片测试两项通过。原画丢失、内容不符、未登记图片均被拒绝。两次离线产物一致，foundation 与 alchemy 的 PNG 与当前游戏文件逐字节相同。

## 11. 35 双面王牌 · 宫廷弄臣试绘 · 2026-12-22

[四版原画](../../output/designs/ui/joker-study/artwork.jpg) · [原卡模板](../../output/designs/ui/joker-study/cards.jpg) · [横屏对照](../../output/designs/ui/joker-study/phone.jpg) · [切换视图](ui/joker-study/index.html)

A 上下共用褶领，两张脸在牌内均可见，下方帽尖落入暗部。B 摘面时两张脸挨得很近，缩小仍能看清笑容与素面，手指下端靠近分隔件。D 纸张破口和手套放大后清楚，小图里撕开的动作更难读。E 第一眼为长鼻笑脸，左侧阴影里有一张侧脸，横屏满手时主要读到外轮廓。四稿待选，沿用原有提案字母。旧稿留在[历史记录](art-decision-log.md)。

在已有 Web Desktop 构建上运行 `node docs/designs/ui/joker-study/capture.cjs`，隔离替换 35 号插画。桌面每版检查常态、体力不足、十张满手和抬牌。844 × 390 触屏视口模拟满手与抬牌。各版本同场景名称、类型、规则文字和条件一致，导出的对局状态不变。页面还可切换灰度。未接入正式图集，未验证真机触控。

## 12. 35 双面王牌 · 揭面与错视 · 2026-12-22

[交互对照](ui/joker-be/index.html) · [两张参照](../../output/designs/ui/joker-be/originals.jpg) · [三稿与 B](../../output/designs/ui/joker-be/artwork.jpg) · [面具局部](../../output/designs/ui/joker-be/detail.jpg) · [整卡](../../output/designs/ui/joker-be/cards.jpg) · [手机横屏](../../output/designs/ui/joker-be/phone.jpg)

保留 B 揭面姿态与 E 的侧影错视。让手持面具的左边沿兼作暗色侧脸的额头、鼻尖与下颌，依次比较暗部的宽度与眼口的对比。01 需要放大才能看清眉眼，02 先读到揭面，细看侧脸也在笑，03 眉眼与笑口最突出，手持面具右侧也最靠近卡框。本轮试绘时未替换正式图集，后续选择与接入见第 13 节。

在已有 Web Desktop 构建下运行 `node docs/designs/ui/joker-be/capture.cjs`。B、E 及三张候选分别检查桌面原卡、体力不足、十张手牌、抬牌和 844 × 390 触屏视口模拟的满手与抬牌。固定牌序和状态，卡名、类型、效果与条件文字不变。横屏常态下主要辨认出两张象牙面具，第三张脸在放大时更明显。未做实体手机操作验收。

## 13. 35 双面王牌 · 02 正式接入复核 · 2026-12-22

[正式图集整卡](../../output/designs/ui/joker-35-live/35-sheet.png) · [十张手牌](../../output/designs/ui/joker-35-live/35-full.jpg) · [横屏抬牌模拟](../../output/designs/ui/joker-35-live/phone-focus.jpg)

已接入 [02 原稿](../../output/designs/ui/joker-be/art/35-02.png)，原画与交付文件内容一致。使用 `python tools/author-suit-paintings.py oath` 烘焙，落在第三行第二列。oath 原图由 1254 扩至 2046，八张邻图按原位置重采样，九格分别与对应来源比对，资源和子资源 UUID 保持。制作表校验与图集两项专项测试通过。Web 构建首次因引擎缓存目录权限退出，重试通过。运行 `node docs/designs/ui/joker-35-live/capture.cjs` 使用固定手牌和正式纹理。整卡能看到第三张脸的眼口，844 × 390 触屏视口抬牌时更容易辨认两张象牙面具，暗部细节较小。未做真机和整局测试。

## 14. 35 双面王牌 · 黑白与暗红试色 · 2026-12-22

[评审页](ui/joker-noir/index.html) · [原画](../../output/designs/ui/joker-noir/artwork.jpg) · [整卡](../../output/designs/ui/joker-noir/cards.jpg) · [局部](../../output/designs/ui/joker-noir/detail.jpg) · [十张手牌](../../output/designs/ui/joker-noir/hands.jpg) · [手机横屏](../../output/designs/ui/joker-noir/phone.jpg)

00 为试色时已接入的紫色「浮现」。当时新试色均为候选，保留揭面动作与面具之间的负形侧脸。01 仅泪滴带红，02 加帽沿红线，03 增加右上帽褶与肩侧细线。三稿为独立调色试绘，局部明暗略有差别。整卡里 02 的细边能勾出额头弧线。横屏满手时 01 和 02 的红色较难辨认，03 仍能看到红色帽褶。三稿缩小后都以白面具最醒目，第三张脸更适合放大看。

在项目根目录使用已有 Web Desktop 构建，运行 `node docs/designs/ui/joker-noir/capture.cjs`。初次试配时 00 直接读取游戏图集，其余各版在隔离页面临时替换 35 的插画。固定手牌，对照桌面常态、体力不足、满手、抬牌和 844 × 390 横屏模拟满手与抬牌，共 24 张。各版相同场景的文字与条件状态一致，未改正式图集，未做真机触控或整局测试。

## 15. 35 双面王牌 · 03 暗红帽褶 · 2026-12-22

[正式整卡](../../output/designs/ui/joker-noir-live/35-sheet.png) · [十张手牌](../../output/designs/ui/joker-noir-live/35-full.jpg) · [桌面抬牌](../../output/designs/ui/joker-noir-live/35-focus.jpg) · [横屏满手](../../output/designs/ui/joker-noir-live/phone-full.jpg) · [横屏抬牌](../../output/designs/ui/joker-noir-live/phone-focus.jpg)

已将 [03 原画](ui/joker-noir/art/双面王牌-黑白暗红.png)原样登记为 35 号正式图，单独烘焙 oath。与替换前逐格比较，仅第三行第二列的像素不同，图集配置未变。制作表校验、图集两项专项测试和 Web 构建通过。复用第 13 节的固定手牌和正式图集采样，截图另存至 joker-noir-live。整卡可见第三张脸的侧影与银灰笑口，手机横屏抬牌下仍能认出暗红帽褶。844 × 390 为模拟视口，未做真机及整局测试。试色页重拍时 03 读取正式图集，00 改用已留存的紫色原稿。

<a id="illusion-review"></a>
## 16. 第二批余下五张 · 魔术师的戏法 · 2026-12-22

[交互对照](ui/card-illusion/index.html) · [原画](../../output/designs/ui/card-illusion/artwork.jpg) · [整卡](../../output/designs/ui/card-illusion/sheets.jpg) · [保留的两组](../../output/designs/ui/card-illusion/basic.jpg) · [组合与正式王牌](../../output/designs/ui/card-illusion/recommended.jpg) · [九张混排](../../output/designs/ui/card-illusion/view/D-nine.jpg) · [十张](../../output/designs/ui/card-illusion/view/D-full.jpg) · [四张同花绝杀](../../output/designs/ui/card-illusion/view/D-repeat.jpg) · [横屏](../../output/designs/ui/card-illusion/landscape/D-full.jpg)

**范围**。试绘时五张均待选，正式接入见第 17 节。飞轮、下注、同花绝杀各四张新稿，00 沿用各自上轮 B。散牌飞掷与起手拨骰保留原两版。打击、防御、墨染、双面王牌直接读正式图集。评审页点击整卡可查看三牌同框，五张自由搭配不改变战斗选项。

| 牌 | 试配建议 | 小图观察 |
| --- | --- | --- |
| 飞轮 | [D](../../output/designs/ui/card-illusion/art/48-D.png) | A 的环被中央提帘截断。D 收窄立起后环身完整，右上揭起的牌靠近卡框。表现为扭转纸环，不要求严格的数学曲面 |
| 下注 | [D](../../output/designs/ui/card-illusion/art/59-D.png) | 由平面桌线变成立体砖缝。B 的两枚筹码缩小时偏小，D 拉近后轮廓更清楚。箭头和布边需要放大看 |
| 同花绝杀 | [D](../../output/designs/ui/card-illusion/art/16-D.png) | C 的起手纸片压在帘布下。D 两张纸移向中间，墨刃仍汇于同一处，满手时石柱切口不如抬牌清晰 |
| 散牌飞掷 | [B](../../output/designs/ui/card-illusion/art/02-B.png) | 扇面轨迹与集中连击相反，最小的纸片局部在帘下 |
| 起手拨骰 | [A](../../output/designs/ui/card-illusion/art/B4-A.png) | 刃尖接触点和小骰可见，没有 B 版的箭头 |

**复核方法**。根目录已有 Web Desktop 构建时运行 `node docs/designs/ui/card-illusion/capture.cjs`，牌序与候选见同目录 `capture.cjs` 和 `sets.js`。共七组，桌面每组八帧，844 × 390 横屏模拟每组四帧。九张混排、满手、抬牌及重复牌均由游戏卡牌组件渲染，手牌和可用状态为临时样本。相同场景的名称、类型、效果、条件文字一致，对局导出状态未变。横屏用指针接口模拟抬牌，未进行真机触控或整局测试。未替换正式资源。

## 17. 第二批五张正式接入 · 2026-12-22

[散牌飞掷、起手拨骰与王牌](ui/card-illusion-live/live-base.png) · [飞轮、下注与同花绝杀](ui/card-illusion-live/live-trio.png) · [九张混排](ui/card-illusion-live/live-nine.jpg) · [十张满手](../../output/designs/ui/card-illusion-live/live-full.jpg) · [同牌连排](../../output/designs/ui/card-illusion-live/live-repeat.jpg) · [手机横屏](../../output/designs/ui/card-illusion-live/phone-full.jpg)

[飞轮抬牌](../../output/designs/ui/card-illusion-live/phone-wheel.jpg) · [下注抬牌](../../output/designs/ui/card-illusion-live/phone-bet.jpg) · [同花绝杀抬牌](../../output/designs/ui/card-illusion-live/phone-cut.jpg)

五张已选原画与正式目录逐字节一致。只烘焙 foundation、edge、reckoning、alchemy、clockwork。对照接入前的九张图集，47 个未改尺寸的邻格像素一致，24 个随图集扩容的邻格在原位置以 120 × 120 网格对照旧插画。五张新画也按此方式与独立原画对照。图集和子资源 UUID 均保留。76 张制作表校验、两项图集专项测试及 Web Desktop 构建通过。

运行 `node docs/designs/ui/card-illusion-live/capture.cjs`，只设置复核手牌和展示状态，全部插画读取正式图集。九张混排中，纸环、墙前筹码与两片染墨纸都能看清。手机横屏满手时石柱切口和箭头较小，两侧牌下沿仍有裁切。手机采用 844 × 390 视口模拟，未验证实体手机、整局流程或本批奖励与背包入口。

<a id="wave3a-review"></a>
## 18. 第三批 A 组候选试绘（B3 / 01 / 03 / 04）· 2026-12-22

[交互评审页](ui/card-wave3a/index.html) · [A 组整卡](../../output/designs/ui/card-wave3a/view/A-atk1.png) · [B 组整卡](../../output/designs/ui/card-wave3a/view/B-atk1.png) · [04-A 与参照](../../output/designs/ui/card-wave3a/view/A-atk2.png) · [04-B 与参照](../../output/designs/ui/card-wave3a/view/B-atk2.png) · [推荐九张混排](../../output/designs/ui/card-wave3a/view/rec-mixed.jpg) · [十张满手](../../output/designs/ui/card-wave3a/view/rec-full.jpg) · [手机横屏](../../output/designs/ui/card-wave3a/landscape/rec-full.jpg)

**范围与状态**。本批计划六张（`B3 / 01 / 03 / 04 / 05 / 19`），已完成前四张共 8 张 `1024 × 1024` 独立无损候选（`docs/designs/ui/card-wave3a/art/`），均**待用户选稿**；绘制 `05-A` 时绘图模型触发配额上限（HTTP 429），`05 杂色突袭` 与 `19 稳守` 待配额恢复后补齐。本轮仅在隔离页面试配，未写入 `approved.json`，未修改正式运行时图集或游戏数据。

| 编号 | 推荐候选 | 实机观察与已知问题 |
| --- | --- | --- |
| `B3 顺风一击` | `A`（水平细剑穿风） | `A` 纯水平细剑与 `B1` 斜斩、`B4` 弯刃完全区隔；攻击帘尾端轻擦剑柄，但护手、剑身与顺风气流完整清晰。`B`（折纸化钢穿环）魔术感强，但左侧纸翼有约 20% 落入帘布下，若选 `B` 建议微调右移 15%。 |
| `01 小注突袭` | `B`（筹码倒影化匕破桌） | `B` 零帘布遮挡，筹码与 `59` 材质完全统一，倒影翘起成真实钢匕在 `844 × 390` 横屏仍清晰可读；`A`（抛筹引诱＋暗处短匕）同样清晰无遮挡，偏直接写实动作。 |
| `03 筹码飞射` | `A`（透视旋筹急射） | `A` 零帘布遮挡，大透视旋筹＋无定数尾流在 10 张满手与四连重复中辨识度极高；`B`（叠塔甩弧裂石柱）戏法荒诞感很强，但在四连重复与小尺寸手牌里密集叠筹略偏管状。 |
| `04 同频刺击` | `A`（叠影卷聚成矛） | `A` 冷靛银白彻底跳出紫底（与 `02 / 16 / 56` 分色），多张叠牌卷聚成单尖银矛在横屏满手一目了然；`B`（银针穿排牌）魔术巧思很好，但小图里五张白牌占面积大、右侧银针偏细，初看略接近抽牌感。 |

**复核方法**。在已有 `build/web-desktop` 上运行 `node docs/designs/ui/card-wave3a/capture.cjs`，复用 `card-pilot/capture.cjs`、真实 Pink/Cocos 卡牌组件与线性 Mipmap 采样，输出 `00 / A / B / rec` 四组桌面 `1440 × 900`（整卡、9 张混排、10 张满手、4 处抬牌、4 连 `03` 重复）与手机横屏 `844 × 390` 截图。同场景牌名、类型、效果与条件状态一致，对局导出状态未变，0 控制台报错。

<a id="stage-review"></a>
## 19. 第三批 A 组六张重新试绘 · 2026-12-23

[交互评审](ui/card-wave3a-stage/index.html) · [六张整卡](../../output/designs/ui/card-wave3a-stage/recommended.jpg) · [小注突袭新旧对照](../../output/designs/ui/card-wave3a-stage/shadow.jpg) · [同牌序对照](../../output/designs/ui/card-wave3a-stage/hands.jpg) · [构思表](card-illustration-plan.md#stage-review)

**状态**。17 张 1254 × 1254 新原画与前一轮八张候选分开编号。前一轮未完成的 05、19 在 GA、GB 和旧推荐中使用正式图集现有画面。本轮只改评审素材，未更新正式资源。以下为试配建议，均待用户选择。

| 样板 | 建议 | 观察 |
| --- | --- | --- |
| B3 | [B](../../output/designs/ui/card-wave3a-stage/art/B3-B.png) | 绿幕与横向裂口在手牌内更醒目。末端纸镖靠近右缘，满手时容易先读到风线 |
| 01 | [C](../../output/designs/ui/card-wave3a-stage/art/01-C.png) | 把筹码的投影和刺纸处连成一个轮廓，B 的切口贴近邻牌，C 留出余量 |
| 03 | [C](../../output/designs/ui/card-wave3a-stage/art/03-C.png) | 深蓝底和右上方的手套能与 01 红绒布区分。左侧筹码仍有一小部分在帘下 |
| 04 | [C](../../output/designs/ui/card-wave3a-stage/art/04-C.png) | 三道纸影共用一个尖点，落点比 B 高。手机上地砖的细裂缝不显眼，主要靠投影轮廓传达 |
| 05 | [B](../../output/designs/ui/card-wave3a-stage/art/05-B.png) | 双绸在同一点凝成锋刃。A 接缝像一道闪电，容易被理解为雷击 |
| 19 | [C](../../output/designs/ui/card-wave3a-stage/art/19-C.png) | 与 A 相比，盾脚和地面更完整，侧边断矛细节适合放大观察。B 的薄纸更有反差，但稳固感较弱 |

[九张混排](../../output/designs/ui/card-wave3a-stage/view/rec-nine.jpg) · [十张满手](../../output/designs/ui/card-wave3a-stage/view/rec-full.jpg) · [攻击方向](../../output/designs/ui/card-wave3a-stage/view/rec-contrast.jpg) · [筹码四连](../../output/designs/ui/card-wave3a-stage/view/rec-repeat.jpg) · [手机横屏](../../output/designs/ui/card-wave3a-stage/landscape/rec-full.jpg)

复用现有 Web Desktop 构建和卡牌组件，在项目根目录运行 `node docs/designs/ui/card-wave3a-stage/capture.cjs`。固定手牌样本、候选与版本由同目录脚本和 sets.js 管理。桌面 1440 × 900，横屏 844 × 390 触屏视口模拟。用相同牌序观察重叠与不同构图的区分度，抬牌由指针接口触发。已检查评审页的各视图、选项、灰度和放大切换。未做实体手机、正式烘焙或整局测试。

<a id="stage-de"></a>
## 20. 第三批 A 组 D / E 调整 · 2026-12-23

[原稿与 D 整卡](../../output/designs/ui/card-wave3a-d/cards.jpg) · [D 与 E](../../output/designs/ui/card-wave3a-d/extra.jpg) · [组合](../../output/designs/ui/card-wave3a-d/recommended.jpg) · [手牌对照](../../output/designs/ui/card-wave3a-d/hands.jpg) · [九张混排](../../output/designs/ui/card-wave3a-d/view/mix-nine.jpg) · [手机横屏](../../output/designs/ui/card-wave3a-d/landscape/mix-full.jpg)

候选共六张 D、两张 E。00 指第 19 节建议稿。B3 D 折纸主体更大，01 D 裂开的纸和影刃接触更清楚。03 D 的绸带断口靠近帘尾，E 移到中间，白手套在小尺寸下仍是次要线索。04 D 的纸面更易读，E 压低亮面后影尖更清楚，但纸牌在小图中较暗。05 D 石台更完整，原 B 的绸带扭转更容易看清。19 D 盾面更饱满，弧形边沿与断矛更容易辨认。试配顺序为 D、D、E、E、原 B、D，用户已确认该组合。

在已有 Web Desktop 构建上运行 `node docs/designs/ui/card-wave3a-d/capture.cjs`。按 sets.js 固定四组组合，E 组沿用其余四张 D。分别对照 1440 × 900 桌面与 844 × 390 横屏模拟。评审页可临时切换整卡，战斗页使用预渲染固定手牌。已检查各视图、灰度和放大切换，未接入正式图集，未做实体手机触控或整局验证。

<a id="stage-live"></a>
## 21. 第三批 A 组六张正式接入 · 2026-12-23

[顺风一击、小注突袭、筹码飞射](ui/card-wave3a-live/view/live-first.png) · [同频刺击、杂色突袭、稳守](ui/card-wave3a-live/view/live-second.png) · [九张混排](../../output/designs/ui/card-wave3a-live/view/live-nine.jpg) · [十张满手](../../output/designs/ui/card-wave3a-live/view/live-full.jpg) · [筹码四连](../../output/designs/ui/card-wave3a-live/view/live-repeat.jpg) · [横屏满手](../../output/designs/ui/card-wave3a-live/landscape/live-full.jpg) · [同频刺击抬牌](../../output/designs/ui/card-wave3a-live/landscape/live-echo.jpg)

B3 D、01 D、03 E、04 E、05 原 B、19 D 已接入。05-00 与上轮 05-B 原画相同。六张正式原画与所选文件逐字节一致。只烘焙 foundation、edge、bastion。原图集的 62 个未变尺寸旧格逐像素一致，bastion 扩容后 8 个旧格在原位置以 120 × 120 网格抽样比对。图集和子资源 UUID 保留。

Web Desktop 构建后运行 `node docs/designs/ui/card-wave3a-live/capture.cjs`。固定复核手牌及可用状态，全部插画从正式图集读取。桌面 1440 × 900，手机横屏 844 × 390 触屏视口模拟。满手时 04 的蓝色纸面较暗，03 的白手套为次要线索。未进行实体手机、奖励与背包入口或整局验收。

<a id="battle-target"></a>
## 22. 战斗全景定标 · 2026-12-23 · 候选

[拖动对照与灰度](ui/battle-target/index.html) · [四版并排](../../output/designs/ui/battle-target/poses.jpg) · [三档顶栏](../../output/designs/ui/battle-target/rails.jpg) · [现版白模](../../output/designs/ui/battle-target/view/00-bar-rest.jpg) · [静候](../../output/designs/ui/battle-target/view/02-fade-rest.jpg) · [准备出手](../../output/designs/ui/battle-target/view/04-fade-rest.jpg) · [横屏](../../output/designs/ui/battle-target/view/mobile-aim-fade-full.jpg)

**看什么。** 以 03B 越肩机位和 EF3 地表迷宫为底，观察白模上色后的头、手、敌人朝向与脚部接触。保留正式插画与原有战斗组件。00 为现版白模。01 靛蓝、02 酒红折面、03 大面积酒红比较近景权重。04 在 02 基础上试探出手姿势、较弱的壁灯和犬爪后的冷光。姿势与照明同时变化，不能单独归因。画稿局部比例有细微差异。人物与敌人造型均未获最终确认。

**观察。** 01 肩背与暗墙近色。02 用一处酒红折面分离肩部，保留手套与敌人的对比。03 酒红披风面积更大，左下能量图标和披风抢占同一区域。04 从白手套到薄壳螺的方向最明确。探路犬后足仍偏暗，正式拆层时复核远侧腿和地面。建议比较 02 静候与 04 出手，不能把静态试稿当成已完成的动画。顶栏 A 沿用正式底板，B 沿上边缘渐隐，C 只保留右侧短底。B 露出的星空最多，亮背景下需再次验证右侧图标。

**复现与限制。** 已有 Web Desktop 构建时运行 `node docs/designs/ui/battle-target/capture.cjs`。00 直接用游戏场景，其他版本仅在隔离页面用整张静态概念图替代 World 画面。横屏按原机位独立试绘，未从桌面裁切。顶栏试验只在页面内改变装饰层，参照 [StatusBarBattle.ts](../../assets/game/presentation/ui/StatusBarBattle.ts)。全部手牌、状态与控件仍由现有引擎组件绘制，未绘制新卡面。实际起手使用游戏发牌，九张、十张、抬牌为固定可用样本。对照同场景的牌名、类型和文案，确认对局导出状态未变。桌面 1440 × 900 和横屏模拟 844 × 390 共 96 帧。已检查评审页图片加载、视图切换、灰度、拖动和键盘操作。未做真机、动画、全流程或正式资源接入。

## 23. 战斗顶栏 B 与二维动作对照 · 2026-12-23

[桌面](ui/battle-2d-review/desktop-full.jpg) · [横屏模拟](../../output/designs/ui/battle-2d-review/phone-full.jpg) · [动作对照](ui/battle-2d-review/index.html) · [离手附近](../../output/designs/ui/battle-2d-review/release.jpg)

**接入。** 顶栏 B 已选。战斗场景由 `assets/game/presentation/ui/StatusBarBattle.ts` 读取 `assets/config/presentation/battle-hud.json` 的 `topFade`，原有图标和热区不动。Web Desktop 构建、资源检查、类型检查与战斗窗口和越肩布局的 15 项测试通过。构建后从根目录运行 `node docs/designs/ui/battle-2d-review/capture.cjs`，固定十张样牌，保留真实场景和原白模。1440 × 900 和 844 × 390 下星空延伸至上缘，右上图标可辨。仅检查该夜景，未做手机真机、明亮场景或全流程测试。

**历史资料。** 已移除旧求生者的三维整身 Blender 源文件和 GLB 及其元数据，清除 `assets/SurvivorToonReview.scene` 的模型绑定并停用预览组件。头部研究、深度参考、工具和二维资料保留。主战斗沿用 `WhiteboxActor.ts` 的二维精灵。

**动作观察，待选。** 对照页从仓库 `art-source/ashen-labyrinth/battle-survivor/` 读取两段既有 Cocos 录像，左为 frames/preview/survivor-frames.webm，右为 spine/preview/survivor-motion.webm。出牌附近按原片时间近似对齐。已复核暂停、变速、循环和离手定位。左侧右手弹牌时手与袖口轮廓明确，右侧左臂伸展更连续，松手略显递牌。两次表演的手势、取景有别，不能由此断定技术优劣。建议越肩主角试用二维骨骼带动躯干与肩肘，翻腕和松指补画手型。尚未制作或接入新角色动画。

## 24. 营地、选人和出发准备 · 2026-12-23

[白天营地](ui/camp-entry-live/desk-camp.jpg) · [职业画册](ui/camp-entry-live/desk-class.jpg) · [出发准备](ui/camp-entry-live/desk-entry.jpg) · [夜间横屏](ui/camp-entry-live/phone-camp.jpg) · [携带遗物](../../output/designs/ui/camp-entry-live/phone-carried.jpg) · [满库存布局样例](../../output/designs/ui/camp-entry-live/phone-full-fixture.jpg)

**已接入。** 主场景 `assets/TheEnd.scene` 的四面骰入口使用圆拱营地、C3-01 和出发准备。旧版存档对应的 classic 场景仍直接选档。确认前可返回，界面不额外保存临时选择。魔术师是当前唯一可用职业，另三个头像位不可选，角色剪影和中性底色仍是临时资源。日间默认和出发布局是本轮实施选择，视觉待审。

**检查。** Web Desktop 构建、资源检查、类型检查通过。构建后运行 `node tools/qa/camp-entry.cjs`，在新的浏览器上下文分别使用 1440 × 900 鼠标和 844 × 390 模拟触控。覆盖四个营地子页、设置、遗物说明、选档后取消及重新出发、入图刷新恢复。标准档扣 8，首次入场任务奖励 3。横屏经商店购买勘测底图，低投入携带入图。满库存图另用隔离场景布置三种遗物，验证右列与付款区间距。未做真机或完整通关回归。

## 25. 星辉高台地图 · 2026-12-23

[默认视野](../../output/designs/ui/terrace-live/initial.jpg) · [全局](../../output/designs/ui/terrace-live/overview.jpg) · [图例](../../output/designs/ui/terrace-live/legend.jpg) · [触控横屏](../../output/designs/ui/terrace-live/phonefocus.jpg) · [测试全揭示](../../output/designs/ui/terrace-live/all.jpg) · [石门测试](../../output/designs/ui/terrace-live/gate.jpg)

四面骰横屏已接入，界面待视觉验收。Web Desktop 构建、内容、资源与类型检查通过。1440 × 900 鼠标及 844 × 390 横屏模拟触控均从营地进入地图，点选图例、全局、定位、牌组、背包、设置和可走节点。顶部读数仅包含数字、间隔与斜线。桌面另检查滚轮、拖动与石门取消和开启。完整揭示、石门与首领位置另用关闭存档的临时状态观察，未修改玩家存档。13 项地图相关测试通过，包括 80 个种子的分区归属和水面避让范围。未做手机真机或完整游戏测试。

## 26. 星辉高台连续迷雾与放大采样 · 2026-12-23

[全局](../../output/designs/ui/terrace-mist/continuous/overview.jpg) · [默认视野](../../output/designs/ui/terrace-mist/continuous/initial.jpg) · [图例](../../output/designs/ui/terrace-mist/continuous/legend.jpg) · [横屏模拟](../../output/designs/ui/terrace-mist/continuous/phonefocus.jpg) · [180% 对照](ui/terrace-mist/index.html)

已移除线框、分块和金色宝石。普通蓝灰雾与高价值区淡红雾自然过渡，雾中仍可看见连线。横屏桌面与模拟触控核对缩放、平移、导航和点选，隔离状态下核对[开门散雾](../../output/designs/ui/terrace-mist/continuous/opened.jpg)。15 项地图测试通过，覆盖 80 个种子的雾色归属、已揭示区域可见性、湖面避让和未探索区雾层连续性。通过 Web Desktop 构建及类型检查，未做手机真机与全流程回归。

在 1440 × 900 下固定种子 17、倍率 180% 和相机位置，分别截图同一帧构图下的两种底图采样方式。使用相同雾层与图标，局部草纹和林缘对比增强。图像源仍为 1344 × 756，未增加原始绘画细节。

## 27. 星辉高台 4K 底图 · 2026-12-23

**The end · 已接入，重绘细节待用户验收。** [无损底图](../../art-source/ashen-labyrinth/route-map/terrace-m3-4k.png)沿用 M3 的两处湖岸与中央岩台构图，局部草叶、树冠和岩层经过补画。见[生产规格](production-asset-spec.md)、[加载逻辑](../../assets/game/presentation/map/TerraceArt.ts)和[资源配置](../../assets/config/presentation/terrace.json)。原始 M3 与上一次采样优化的截图均保留。

[180% 同位置对照](ui/terrace-4k/index.html) · [连续迷雾](ui/terrace-4k/overview.jpg) · [全开雾检查](../../output/designs/ui/terrace-4k/revealed.jpg) · [模拟手机横屏](../../output/designs/ui/terrace-4k/phone.jpg)

**观察。** 在种子 17、1440 × 900、180% 的相同镜头下，比较已启用原放大优化的 1344 × 756 版本与新图。左侧林缘、营火旁岩脊和草坡的细节可辨，路线与节点未移位。全揭示为隔离状态，首领在中央台地，两处湖面没有被路线穿过。高价值区保留淡红雾。

**技术检查。** Web Desktop 构建、类型与资源检查及 15 项地图测试通过。导出包 JPG 与运行资源逐字节一致，Chrome 读到 3840 × 2160 的 GPU 纹理与 12 级 mipmap。核对营地出发、缩放、拖动、开门、地图点选和 844 × 390 模拟触控。模拟纹理上限 2048 时地图仅请求原图并载入 1344 × 756。相同模拟下既有技能树全景图宽 2172，触发独立的尺寸超限报错。未做手机真机或全流程回归。

## 28. 手牌斜放文字采样 · 2026-12-23

**The end · 已接入，视觉待用户验收。** 在 1440 × 900 的固定战斗中确认 4 倍 MSAA 已启用，卡面装饰图集已有线性 Mipmap，独立文字纹理原先只有一级且在常态缩小到约 45% 时产生笔画毛刺。[CardFaceAssets](../../assets/game/presentation/cards/CardFaceAssets.ts) 与 [CardPresentation](../../assets/game/presentation/cards/CardPresentation.ts) 为活动卡面文字配置线性 Mipmap，并对类型和正文增加 0.25 设计像素的同色笔画补偿。实际标题纹理从一级变为九级，字号、卡牌角度、布局、玩法数值不变。

[修改前](../../output/playwright/hand-aa/before-hand.png) · [修改后](../../output/playwright/hand-aa/after-hand.png) · [十张手牌](../../output/playwright/hand-aa/ten-hand.png) · [模拟横屏](../../output/playwright/hand-aa/phone.png)。Web Desktop 构建与类型、资源检查通过。固定对局核对六张常态和十张混排文字纹理，隔离展示未改变对局状态。844 × 390、DPR 2 的模拟横屏渲染正常，禁用 WebGL 2 时保留单级线性采样。未执行整局回归与手机真机测试。局部补偿使正文略厚，视觉效果由用户确认。

## 29. 桌面 1920 档超采样 · 2026-12-23

**The end · 用户确认画质优先，已接入。** 同一 1920 × 1080 窗口、同一六张手牌、相同缩放与角度下比较原生 1920、1.5 倍及 2 倍内部渲染。字号和手牌区域不变。2 倍版本的细金线、画面边缘和文字笔画更清晰，用户确认桌面 1920 档默认采用两倍宽高内部渲染。实现见 [DisplayResolution](../../assets/game/presentation/platform/DisplayResolution.ts) 与 [WebViewport](../../assets/game/presentation/platform/WebViewport.ts)。

[原 1920 实机](../../output/playwright/hand-sharpness/1920x1080-hand.png) · [1.5 倍试配](../../output/playwright/hand-sharpness/2880x1620-hand.png) · [新版 1920 实机](../../output/playwright/hand-sharpness/final-1920x1080-hand.png) · [1920 × 1200 实机](../../output/playwright/hand-sharpness/final-1920x1200-hand.png) · [设置页](../../output/playwright/hand-sharpness/settings-1920.png)。

**技术验证。** Web Desktop 构建、类型和资源检查、三项分辨率逻辑测试通过。浏览器确认 1920 × 1080 显示对应实际 GPU 帧缓冲 3840 × 2160，1920 × 1200 对应 3840 × 2400。核对 1440 档切换回来和 1280 档保持原尺寸，手牌悬停命中目标、设置切换和返回战斗均正常，对局状态一致。两倍宽高意味着四倍渲染像素，用户选择优先画质。手机默认渲染策略保留；未做长期性能基准、整局或手机真机回归。

## 2027-01-02 · 移除自动分辨率档位

**The end · 用户确认只保留固定档，已接入。** 覆盖下方记录中的自动档规则。实现见 [设置面板](ui/panel-component.md)、[分辨率读取](../../assets/game/presentation/platform/DisplayResolution.ts)和 [WebViewport](../../assets/game/presentation/platform/WebViewport.ts)。首次启动与旧自动档的默认值由本次实现选为 1920 × 1080。

**技术核对。** [Web Desktop 的 32 项设置检查](../../output/playwright/fixed-resolution-20270102/resolution-settings/report.json)逐次确认只有十个固定选项，勾选项、渲染窗口、画布和 GPU 绘图缓冲一致。核对首次打开、全部档位、固定偏好重载、旧自动值及异常值迁移、键盘切换、横竖屏、高像素比、营地、地图和战斗。另在 [Pink 预览](../../output/playwright/fixed-resolution-20270102/pink.json)的战斗中切至 1440 × 900，调整窗口后该档位与像素尺寸保持不变。46 项相关测试和类型、架构、资源、内容与工坊配置检查通过。未进行 Windows 独立包或手机真机验收。

**视觉核对。** [营地设置](../../output/playwright/fixed-resolution-20270102/resolution-settings/default.png)的两列各五档，标题、底部分隔线和操作按钮随面板缩短重新对齐，无空白选项。玩家最终观感待确认。

## 2027-01-02 · 按游戏设置渲染（历史记录）

**The end · 用户确认规则，技术验证通过。** 本条取代第 29、30 节的桌面双倍超采样策略。固定档使用档位本身的像素尺寸，自动档使用引擎报告的实际窗口像素，只有设备纹理尺寸不足时才等比缩小。详见 [DisplayResolution.ts](../../assets/game/presentation/platform/DisplayResolution.ts) 与 [WebViewport.ts](../../assets/game/presentation/platform/WebViewport.ts)。UI 设计坐标、等比居中、指针映射和偏好存储均保留。

**验证。** Web Desktop 的 [30 项设置检查](../../output/playwright/resolution-match-20270102/resolution-settings/report.json)覆盖全部十档、自动跟随、调整窗口、存储恢复、键盘选择、营地、地图和战斗。设置文字、画布、WebGL 绘图缓冲和引擎渲染窗口的尺寸一致。设备像素比为 2 时，1150 × 688 的窗口在自动档绘制 2300 × 1376，固定 1920 × 1080 时仍绘制 1920 × 1080。[Pink 预览](../../output/playwright/resolution-match-20270102/pink.json)在独立战斗中核对自动档及 720p、1080p、1440p、2160p，切换前后游戏状态一致。WebGL 2 实测保留 4 倍多重采样和双倍精度卡面文字。32 项相关单测、类型、架构、资源及工坊配置检查通过。未做手机真机和 Windows 独立包验证。

**视觉观察。** [小窗口下的 1080p 设置](../../output/playwright/resolution-match-20270102/resolution-settings/small-1080p.png)选中项与实际渲染尺寸相符，画面等比居中，留边和按钮显示正常。最终画质及手感待玩家体验。

## 30. 统一桌面超采样（历史方案） · 2026-12-23

**The end · 用户确认，已接入。** 将上述 1920 特例收口到全部桌面显示选项，统一尽量采用两倍宽高超采样，并按显示比例限制内部渲染尺寸为不超过 3840 × 2400。自动模式同样适用，移动端维持原策略。实现与上限集中在 [DisplayResolution](../../assets/game/presentation/platform/DisplayResolution.ts)。

**技术验证。** 在 1440 × 900 浏览器窗口的隔离战斗中依次真实点选十个分辨率档位与自动模式，以实际 GPU 绘图缓冲、原生渲染窗口、Canvas 和设置页渲染尺寸交叉核对，全部通过。设置切换和返回战斗均正常，对局状态一致，未记录页面异常。[档位核对结果](../../output/playwright/desktop-render-quality/result.json) · [1280 档](../../output/playwright/desktop-render-quality/settings-1280x720.png) · [1440 档](../../output/playwright/desktop-render-quality/settings-1440x900.png)。Web Desktop 构建、类型、资源检查及三项分辨率逻辑测试通过；未做整局测试及长期性能基准。

## 31. 星辉高台 · 湖岸与岩阶战场取景 · 2026-12-23

**The end · 取景候选，已独立试配，待选。** [同帧对照页](ui/terrace-battleground/index.html)可切换[双怪](../../output/designs/ui/terrace-battleground/lineup-duo.jpg)、[首领](../../output/designs/ui/terrace-battleground/lineup-boss.jpg)、[模拟手机横屏](../../output/designs/ui/terrace-battleground/lineup-phone.jpg)和[纯背景](../../output/designs/ui/terrace-battleground/lineup-art.jpg)。从 [M3 地图](ui/map-redesign/fine-v1/m3-clean.jpg) 与 M3D 高台远眺出发，比较 A 岩阶下、B 隔湖望台、B+ 湾口草甸和 C 云海上沿。D 为取景旧稿，E 为游戏当前的 EF3。四幅候选原画各 1672 × 941。已发布场景与奖励页仍使用原资源，主角和怪物均沿用现有白模。

**观察。** B 的水平湖岸穿过薄壳螺的头部。B+ 将水面收到左侧，右侧林线和草坡承担白模的背景，持牌手也落在较暗的草地上。C 的景深更大，雾带与触角靠得较近。沿用第 3 节白模局部明度抽查，在 1440 × 900 双怪图上测得 B 与 B+ 的薄壳螺轮廓明度差中位数分别为 16.0、24.0，探路犬分别为 26.8、34.8。白模数据只用于本次取景，正式上色另验。

**复核。** [本地试玩入口脚本](ui/terrace-battleground/preview.cjs)加载现有 Pink Web Desktop 导出，使用种子 17 与关闭存档的战斗预览。运行 `node docs/designs/ui/terrace-battleground/preview.cjs` 后打开 `http://127.0.0.1:7462/play.html`，按 H 收放对照栏。运行同一命令附加 `--capture` 可重新出图。试配只替换战斗底图，关闭自然场景上的外墙浮雕与火盆材质。共核对 18 个画面，固定同组角色、意图、血条、点击区和手牌位置，切图前后对局状态一致。B+ 下用鼠标[拖牌瞄准](../../output/designs/ui/terrace-battleground/aim.png)、打出「打击」、结束回合和切换首领通过。手机使用 844 × 390 模拟横屏，未做手机真机和整局回归。

评审原画位于 `output/designs/ui/terrace-battleground/`，文件名依次为 `ledge.png`、`lakeshore.png`、`cove.png`、`highpass.png` 和 `overlook.png`。需要恢复媒体时，从 `viking://~/resources/projects/the-end/designs/ui/terrace-battleground/` 取回同名文件。

## 32. 星辉高台 · 从林间到崖岸 · 2026-12-23

**The end · 取景和画法试稿，尚待选定。** [交互对照页](ui/terrace-close/index.html)将上一轮的 B+ 湾口草甸作为基线。第一组从地图的林地、断崖、湖岸各取一处，分别检查[双怪](../../output/designs/ui/terrace-close/view-duo.jpg)、[首领](../../output/designs/ui/terrace-close/view-boss.jpg)与[手机横屏](../../output/designs/ui/terrace-close/view-phone.jpg)。第二组在林地构图下比较[手绘、着色线、重墨和月隙修订](../../output/designs/ui/terrace-close/style-duo.jpg)。六张新背景原图均为 1672 × 941。保留现有角色、战斗界面与正式场景配置。

**选稿建议。** 林间松枝从上方围住战场，纵深来自树干和岩坡之间的蓝雾。A01 的草纹清楚，A02 的大色面比较安静，A03 的重墨和亮草在缩小后容易吸引目光。A+ 月隙保留近景着色线，恢复部分草纹，把月光收向左边，为敌人脚下与血条留出暗部。其双怪同帧的薄壳螺与探路犬轮廓明度差中位数为 25.9、37.5，上轮 B+ 为 24.0、34.8，方法沿用第 3 节。A+ 上方树枝靠近悬盘圣像的意图数字，B 断崖草甸的天空在首领战中更适合承托冠轮、天平和意图图标。C 星辉湖岸从林下看向远处的环台，横屏实机上部分湖光会被主角挡住。以上只作为白模构图观察。

**实机检查。** [试玩入口](ui/terrace-battleground/preview.cjs)增加 `--close` 参数。运行 `node docs/designs/ui/terrace-battleground/preview.cjs --close`，访问 `http://127.0.0.1:7463/play.html`。附加 `--capture` 可重拍。沿用项目当前 Web Desktop 导出和种子 17，关闭存档。三组共 21 帧，桌面双怪和首领分别使用 1440 × 900，手机横屏用 844 × 390 模拟。切换背景后对局、角色、意图、血条、点击区及手牌位置一致。实际在 A+ [拖牌瞄准](../../output/designs/ui/terrace-close/aim.png)并出牌，结束回合后切换 B 首领战通过。未验证手机真机与完整游戏流程。

试稿随 `output/designs/ui/terrace-close/` 保存，归档在 `viking://~/resources/projects/the-end/designs/ui/terrace-close/`。原稿沿用上一轮 `terrace-battleground/cove.png`。场景清单见 [shots.json](ui/terrace-close/shots.json)。

<a id="pine-hollow"></a>
## 33. A01 林间空地 · 2026-12-23

**The end · 用户已选原画，地表已接入。** [地表资源](../../assets/resources/art/shoulder/surface.png)与 A01 原图、Web Desktop 包内 PNG 逐字节一致。沿用原有导入尺寸和 UUID。[ShoulderBattle](../../assets/game/presentation/actors/ShoulderBattle.ts) 保留 03B 构图、白模受光和投影，底图使用原画月光。地表普通战、精英、首领及奖励页共用同一资源。地下石廊在隔离的层级切换检查中单独核对。

[双怪](../../output/playwright/pine-hollow/duo.png) · [精英](../../output/playwright/pine-hollow/elite.png) · [首领](../../output/playwright/pine-hollow/boss.png) · [模拟手机横屏](../../output/playwright/pine-hollow/phone.png) · [瞄准](../../output/playwright/pine-hollow/aim.png) · [战后奖励](../../output/playwright/pine-hollow/victory.png)

**核对结果。** 从普通 Web Desktop 入口以种子 17 启动无存档战斗。与选稿同帧对比，首领截图逐像素相同。双怪和 844 × 390 模拟横屏分别有 172、239 个像素不同，RGB 单通道最大差值均为 1。已验证拖牌、换回合、单怪胜利及奖励页。构建、资源与类型检查和 15 项布局测试通过。尚未验证手机真机或整局流程。

<a id="terrace-terrain"></a>
## 34. 星辉高台按地形选景 · 2026-12-24

**The end · 分配规则已确认，三张原画已接入。** 断崖和岩坡用 [B 断崖草甸](../../assets/resources/art/shoulder/slate-shelf.png)，西北湖与东南湖附近用 [C 星辉湖岸](../../assets/resources/art/shoulder/reed-bank.png)，其余地表节点（含中央首领）用 A01。战斗与奖励页共用当前节点的取景。 [取景分布图](../../output/playwright/terrace-terrain/locations.jpg)为种子 2 的验收标记，游戏地图沿用原节点图标。数据来源为 [terrace.json](../../assets/config/presentation/terrace.json) 与 [IllustrationCatalog](../../assets/game/presentation/IllustrationCatalog.ts)。

**核对结果。** 在隔离存档里从相邻节点进入战斗。种子 17 的 [b2-n12 断崖](../../output/playwright/terrace-terrain/cliff-battle.png) 与 [b3-n9 西北湖岸](../../output/playwright/terrace-terrain/north-lake-battle.png) 均在战斗中重新载入并打到奖励，再次载入仍用同一张图。[b0-n6 林间](../../output/playwright/terrace-terrain/forest-battle.png) 和种子 2 的 [b1-n11 东南湖岸](../../output/playwright/terrace-terrain/south-lake-battle.png) 分别检查了进场及加载对应奖励存档，后者用 844 × 390 模拟横屏触控。Web Desktop 构建、原生资源与类型检查、24 项专项测试通过。另跑架构检查，当前分支与 HEAD 均报告 EntrySelection 和 DepartureFolio 的既有源文件循环依赖。未做手机真机与整局回归。

<a id="battle-actions"></a>
## 35. 战斗操作区手绘试配 · 2026-12-24

**The end · 候选，未接入正式包。** [评审说明](ui/battle-actions/README.md) · [带手牌对照](../../output/designs/ui/battle-actions/with-hand.png) · [控件放大](../../output/designs/ui/battle-actions/comparison.png) · [B 用尽体力](../../output/designs/ui/battle-actions/threshold-empty.png) · [模拟横屏](../../output/designs/ui/battle-actions/threshold-phone.png)。

[隔离预览](ui/battle-actions/preview.cjs)在现有 Web Desktop 战斗里给 BattleControls 和 DeckStackGraphic 挂载候选图，数字、文字、牌堆动效和输入沿用游戏组件。以同一局比较现行版、石阶、林门、湖月。三组共用位置、尺寸和字级，空堆保留较暗的牌背，体力用完时火焰褪成灰色。

**专项核对。** 1440 × 900 桌面下依次检查开局、出一张牌、用完三点体力和换回合，另查 844 × 390 模拟横屏开局。[20 组记录](../../output/designs/ui/battle-actions/checks.json)核对图集、读数、牌叠层数、点击范围和切换前后的游戏状态。B 另查两堆开关、按住移出取消、换回合与模拟横屏触控。未在真机上验证，未做整局回归。

<a id="pine-wind"></a>
## 36. A01 林间空地动态评审 · 2026-12-24

**The end · 独立图层三档候选，隔离 Pink/Cocos 包，尚未定稿。** [制作与复现](ui/pine-wind/README.md) · [同时间点对照](ui/pine-wind/index.html) · [原图](../../output/designs/ui/pine-wind/still.png) · [分层静帧](../../output/designs/ui/pine-layers/林间空地.png) · [24 秒实机](../../output/designs/ui/pine-wind/breeze.mp4) · [核对记录](../../output/designs/ui/pine-wind/review.json)

**独立绘制。** 先前的区域偏移会扭曲树隙天空，按原图颜色提取枝叶也受遮挡限制。当前候选重绘五个环境平面与六种松枝，十六簇松枝单独挂接。桌面 PSD 回读得到 1672 × 941、21 个图层。冻结光影和粒子，在初始角度两侧分别偏转 3.1°，三个取样区（天空、远树、主干）RGB 变化像素为零，两侧松枝都有变化。[枝梢特写](../../output/designs/ui/pine-wind/tips.mp4) · [前后对照](ui/pine-wind/tips.html)。

**连续性。** 旧对照页会自动重播十秒录像，合辑每十秒切换版本。已关闭对照页自动回跳。B 档以种子 17 录制 720 帧，实机跨过第 10 秒与第 20 秒时环境时间连续，场景未切换。逐帧核对 24 秒视频未见切镜。A 与 C 各 300 帧，全部为 1440 × 900、30 帧每秒的无声画布录制。C 段用打击触发一次受击，体力从 3 变为 2。系统减少动态时还原 A01 原图。[844 × 390 模拟横屏](../../output/designs/ui/pine-wind/landscape.png)已检查触控切换和收起。未做手机真机性能验收或整局回归。

<a id="terrace-breeze"></a>
## 37. 断崖草甸与星辉湖岸 · 2026-12-24

**The end · 微风强度已选，两张新动效在独立评审包内待审。** [制作说明](ui/terrace-breeze/README.md) · [对照页](ui/terrace-breeze/index.html) · [断崖草甸](../../output/designs/ui/terrace-breeze/cliff.mp4) · [星辉湖岸](../../output/designs/ui/terrace-breeze/lake.mp4) · [检查记录](../../output/designs/ui/terrace-breeze/checks.json)。

两张各录 24 秒战斗和 12 秒空场，均为 1440 × 900、30 帧每秒。实机跨过第 10、20 秒时无计时回退或场景重建，对照页播完停住。冻结光影后分别检查岩壁、山脊、天空，以及湖岸、松果、天空，三处固定区域各为零变化像素。动叶区域有变化。另在同一场战斗切换两地并各出一张打击，体力依次为 3、2、1。系统减少动态时回退原画。已测 844 × 390 模拟横屏切换，未做真机性能测试与整局回归。

断崖和湖岸的 PSD 分别回读到 24、19 个图层，包含固定底图和可独立移动的植物。湖面、雾、风与草叶明暗由游戏运行时渲染。

<a id="camp-breeze"></a>
## 38. 门外营地主界面微风 · 2026-12-24

**The end · 已接入横屏主界面，视觉待审。** [实现与复现](ui/camp-breeze/README.md) · [昼夜对照](ui/camp-breeze/index.html) · [白天](../../output/designs/ui/camp-breeze/day.mp4) · [夜晚](../../output/designs/ui/camp-breeze/night.mp4) · [检查数据](../../output/designs/ui/camp-breeze/checks.json)。

保留现行昼夜原图、标签和点击范围。白天加入云影与远鸟，夜晚保留星空。两版都有风动草叶、谷雾、湖面反光、方尖碑刻纹和门内雾气。工程构建、类型、数据和原生资源检查通过。1440 × 900 两段实机各 720 帧，经过第 10、20 秒，无环境时间回退或底图重载。对照页播完停住。

两种光照均逐个悬停五个入口。桌面和 [844 × 390 模拟横屏](../../output/designs/ui/camp-breeze/landscape.png)分别打开并退出技能树、日志、遗物商店、仓库、选人界面与设置。验证系统减少动态效果、入口范围和进度一致性。未做手机真机性能测试或整局回归。

<a id="style-review"></a>
## 39. 横屏实机审美一致性评审 · 2026-12-24

**The end · 观察与建议，未定稿。** [主流程对照](../../output/designs/ui/style-review/overview.jpg) · [三处断点](../../output/designs/ui/style-review/issues.jpg) · [24 张实机截图](../../output/designs/ui/style-review/index.html)。当前 Web Desktop 构建，1440 × 900。营地、选人、地图和地表取自隔离浏览器，种子 17。第二层取自种子 1 的首领出口测试存档。对照页包括预览遭遇和常规节点。未将独立动效试配当成主游戏实装，也未评定白模的最终上色。

地表地图、林间战斗和奖励页的地形、光色与卡牌模板衔接良好。白天营地和月夜高台的明暗变化能区分整备与探索。选人、出发准备两页构图一致，职业剪影、灰色临时背景与环境绘制完成度不同，见 `assets/config/presentation/camp-presentation.json`。战斗白模同属临时资产。

- 营地称「遗物商店」，店内为「守门人商店」。白天圆拱门与商店背后的星夜平顶门冲突，日志素描另有尖拱和城垛。建议先统一入口名称、建筑轮廓和窗外时段，保留店内绒布、灯光与日志纸面。参见 `tools/author-gate-camp.cjs`。
- 第二层地图继续使用星辉高台草甸，进入房间后切到石廊。建议在第二层俯视图中引入石廊地标，保留节点与连线规则。参见 `assets/game/presentation/map/ExtractionMapViewModel.ts` 和 `assets/game/presentation/IllustrationCatalog.ts`。
- 抽牌堆与休息点撤离共用向光阶梯图。建议保留现有卡背，给撤离独立轮廓。参见 `tools/battle-hud-art.cjs` 和 `tools/author-rest-site.cjs`。地图与战斗的牌组、背包图标也应共用同一轮廓。
- 现行美术规范第 1 节认可日间湖景、林线和草坡，第 5 节仍有旧的星空、禁树描述。复核采用最新营地主画面，建议单独清理旧条款。

<a id="battle-breeze"></a>
## 40. 主游戏地表战斗微风 · 2026-12-25

**The end · 三处地表已接入，替代第 36、37 节仅供独立评审的状态。** [林间空地](../../output/playwright/battle-breeze/forest.mp4) · [断崖草甸](../../output/playwright/battle-breeze/cliff.mp4) · [星辉湖岸](../../output/playwright/battle-breeze/lake.mp4) · [手机横屏模拟](../../output/playwright/battle-breeze/south-lake-phone.png)。

使用普通 Web Desktop 入口。新局从营地出发，经过发现和林间战斗。另用隔离的相邻节点测试存档，实际点击地图节点进入战斗。种子 17 的 b0-n6、b2-n12、b3-n9 分别加载 16、23、18 簇植物。三段主游戏录屏均为 1440 × 900、30 帧每秒、24 秒无声画面，包含实际出牌、换回合和战斗奖励。动效时间经过第 10、20 秒未回退，战斗与奖励页沿用同一组图层，领奖后回地图释放。林间与湖岸检查战斗读档，湖岸另查奖励读档和减少动态效果。

种子 2 的 b1-n11 检查东南湖岸，844 × 390 模拟横屏触控打开抽牌堆、关闭、换回合，调整窗口后动效层继续对齐原画。第二层石廊确认沿用静态图。构建、类型、原生资源检查与 16 项动效、地图、布局测试通过。未做手机真机性能测试或全游戏回归。

<a id="breeze-lifecycle"></a>
## 41. 地表战斗动效的交接与回退 · 2026-12-25

**The end · 主游戏专项修订。** [战斗至领奖实机](../../output/playwright/breeze-lifecycle/battle-to-reward.mp4) · [交接测量](../../output/playwright/breeze-lifecycle/transition.json) · [读档与释放](../../output/playwright/breeze-lifecycle/roundtrip.json) · [缺图回退](../../output/playwright/breeze-lifecycle/failure-fallback.png) · [缺图检查记录](../../output/playwright/breeze-lifecycle/failure.json)。

修正前，1440 × 900 窗口下林地战斗背景为 1620.47 × 912，奖励页为 1599.15 × 900。修正后两页都是 1620.47 × 912，中心相同。实机从相邻地图节点进入 b0-n6，出牌、换回合并进入奖励页，24 秒内同一个动效实例未重建、计时未回退。另在隔离页面模拟松枝图集缺失，保留静态底图并正常换回合，未逐帧重试。

断崖 b2-n12、西北湖岸 b3-n9、东南湖岸 b1-n11 分别用 1440 × 900、1920 × 1080 和 844 × 390 的浏览器窗口检查。战斗与奖励旧存档均按当前节点恢复取景。系统减少动态效果开启后为原画，关闭后同场计时延续。领奖回地图后，各例跟踪的材质资源、底图图层和植被图集均归还引用。静态后备图仍按原方案预载。

主游戏 Web Desktop 构建、类型、内容与资源检查通过。动效、布局、地形共 20 项专项测试通过。延迟回调和构建图层、挂载、绘制失败由自动化测试注入。未做全游戏回归或手机真机测试。

<a id="camp-meridian"></a>
## 42. 门外营地 B 月轮 · 2026-12-25

**The end · 用户最终选定 B，已接入主游戏横屏。** [日景实机](../../output/designs/ui/camp-meridian/day.mp4) · [夜景实机](../../output/designs/ui/camp-meridian/night.mp4) · [横屏模拟](../../output/designs/ui/camp-meridian/landscape.png) · [检查记录](../../output/designs/ui/camp-meridian/checks.json) · [选稿对照](ui/camp-renewal/index.html)。

正式 Web Desktop 构建从普通游戏入口录制。昼夜各 24 秒，1440 × 900、每秒 30 帧，画面未循环。逐项验证五个入口的悬停、打开、返回，确认天平、笔、锁芯和天体转轴响应，减少动态效果时物件保持静止。另以 844 × 390 模拟横屏触控。桌面标准出发与触控低投入出发均检查选人、返回、进入地图及读档。未做移动真机性能验收或整局回归。

<a id="wave3b-review"></a>
## 43. 第三批 B 组试绘起步（20-A 隔离试配，余 11 稿待额度） · 2026-12-25

**The end · 待选稿，仅隔离试配，未改正式资源。** [交互评审页](ui/card-wave3b/index.html) · [20-A 整卡对比](../../output/designs/ui/card-wave3b/view/A-first.png) · [防御家族对照](../../output/designs/ui/card-wave3b/view/A-defense.jpg) · [九张混排](../../output/designs/ui/card-wave3b/view/A-nine.jpg) · [十张满手](../../output/designs/ui/card-wave3b/view/A-full.jpg) · [守本四连](../../output/designs/ui/card-wave3b/view/A-repeat.jpg) · [横屏满手](../../output/designs/ui/card-wave3b/landscape/A-full.jpg) · [横屏抬牌](../../output/designs/ui/card-wave3b/landscape/A-keep.jpg) · [构思表](card-illustration-plan.md#wave3b-review)

**状态与阻断。** 本批计划六张共 12 稿（`20 / 21 / 37 / 38 / 40 / 41` 各 A/B 两版）。已完成 `20-A`（`1024 × 1024` 无损 PNG，`output/designs/ui/card-wave3b/art/20-A.png`）并接入完整评审脚本 `docs/designs/ui/card-wave3b/`；绘制 `20-B` 时内置绘图能力触发 `HTTP 429 ResourceExhausted`（配额预计约 41.5 小时后重置），未用几何或矢量图替代，其余 11 稿待额度恢复或补齐 PNG 后即刻一键重跑渲染。本轮未修改 `approved.json`、`art-source/` 或运行时图集。

**20-A 实机观察（真实 Pink/Cocos 模板）。**
- **画风与安全区**：`20-A` 的干净赛璐璐切面、暗靛底色与金边哑光筹码已与已定稿的 `19 稳守`、`59 下注` 高度统一，明显脱离旧版 `00` 写实斑驳画风；左上无帘布遮挡，底缘筹码未与无花色问号骰冲突。
- **发现的两处风险**：（1）在[防御对照](../../output/designs/ui/card-wave3b/view/A-defense.jpg)中，`B2 防御`、`19 稳守` 与 `20-A 守本` 连续出现三面蓝系实体盾，且 `20-A` 与 `19` 均为右上方向来箭/来矛撞击，轮廓与动作略有撞车；（2）在[十张满手](../../output/designs/ui/card-wave3b/view/A-full.jpg)与[横屏满手](../../output/designs/ui/card-wave3b/landscape/A-full.jpg)的静息叠牌状态下，右侧邻牌（`定盘盾`）会压盖 `20-A` 最右侧约 25% 画面，使跌落筹码仅剩 2～3 道金边外露，抬牌后（[横屏抬牌](../../output/designs/ui/card-wave3b/landscape/A-keep.jpg)）才完整可读。
- **对后续 11 稿的直接修正**：`20-B`（幔卷接锋，弃盾用深蓝绒幔卸锋落筹）与 `21-B`（染纸化盾）将主动打破三盾连排，且后续全部 11 稿把核心叙事物件收敛至 `x = 32%–78%`（同时避开左侧帘布与右侧叠牌压盖）。

**复核方法。** 在已有 Web Desktop 构建上运行 `node docs/designs/ui/card-wave3b/capture.cjs 00 A`，通过 `tools/stage-art-review.cjs` 自动同步至 `output/designs/ui/card-wave3b/` 运行，复用 `card-pilot/capture.cjs` 与线性 Mipmap 采样渲染 `1440 × 900` 桌面 12 场景与 `844 × 390` 横屏模拟 2 场景。同场景牌名、类型、效果与条件状态一致，对局导出状态未变，0 控制台报错。未做实体手机、正式图集烘焙或整局回归。

<a id="terrace-atlas"></a>
## 44. 星辉高台六组地图与战场 · 2026-12-26

**The end · 候选，未接入正式游戏，待用户选稿。** [六组对照](../../output/designs/ui/terrace-atlas/overview.jpg) · [点选地图与战场](../../output/designs/ui/terrace-atlas/index.html) · [设计与复现](ui/terrace-atlas/README.md)。保留 M3 和现有三张战场，新增花坡、隘口、西北雾湖、东南石滩、环台脚和台顶的俯视原画及地面取景。

**观察。** [台顶初稿](../../output/designs/ui/terrace-atlas/first-phone.jpg)的后排脚下露出远山，[修订稿](../../output/designs/ui/terrace-atlas/summit-phone.jpg)抬高草地后缘，探路犬的脚和投影落回草地。孤松月湾以水中斜松和青石滩呼应[战场](../../output/designs/ui/terrace-atlas/preview.jpg)。台顶投影更紧，评审可放大查看，正式触控间距待核。

**技术核对。** [路线记录](../../output/designs/ui/terrace-atlas/checks.json)按种子 1 至 80 逐图检查 60 节点和 59 条边。两处新湖岸以手工界线检查，台顶按草冠多边形采样检查，未发现落水或出界。其余山岩分区仅作取景参考。[截图记录](../../output/designs/ui/terrace-atlas/shots.json)覆盖九张战场的 1440 × 900 双怪及首领、844 × 390 模拟横屏双怪。通过现有 Web Desktop 引擎临时换景，对局状态、手牌与角色锚点一致。[评审页检查](../../output/designs/ui/terrace-atlas/review.json)覆盖桌面与模拟触控、种子 2、17、42。未做新图运行时接入、真机或整局回归。

<a id="steady-guard"></a>
## 45. 《稳守》与《防御》的手牌辨识 · 2026-12-26

**后续接入。** 2026-12-26 用户选择 C「三折纸壁」。已将选稿原文件写入 [稳守.png](../../art-source/ashen-labyrinth/suit-paintings/稳守.png)，更新同目录 `approved.json`，仅重烘焙 `bastion`。改动像素严格位于 19 的 682 × 682 格内，含四边各 5 像素的延展区，另八格与原生元数据一致。制作表检查、Web Desktop 构建与类型检查通过。新构建以正式图集和隔离手牌验证[整卡](../../output/designs/ui/steady-guard/release/view/live-trio.png)、[横屏满手](../../output/designs/ui/steady-guard/release/landscape/live-full.jpg)、[抬牌](../../output/designs/ui/steady-guard/release/landscape/live-focus.jpg)及[交替排牌](../../output/designs/ui/steady-guard/release/landscape/live-repeat.jpg)。选稿确认及技术接入完成，实体手机未验收。下文为选稿前的比较记录。

**The end · 返修试配，待选稿。** 用户指出两张牌的卡面太像。保留《防御》与当前《稳守》作为对照。两张原画都有正面钴蓝盾、银边和四角盾心，缩成手牌时不容易凭轮廓分辨。只试换《稳守》插画。《守本》固定展示 20-A 试稿，便于检查相邻盾牌。现行图集、模板与玩法未改。

[选稿页](../../output/designs/ui/steady-guard/index.html) · [满手对照](../../output/designs/ui/steady-guard/compare.png) · [灰度](../../output/designs/ui/steady-guard/gray.png) · [钢壁](../../output/designs/ui/steady-guard/steel.png) · [生成记录](../../output/designs/ui/steady-guard/prompts.md)

**视觉观察。** 本页 00 为当前已接入的弧盾断矛。A 侧撑铁盾的背撑像支架。B 单折纸牌轮廓简洁，容易看成桌牌。C 三折纸壁与 D 三折钢壁保留相近的三峰外形与矛尖落点。C 在十张满手中仍能看到暖纸亮面和折痕，D 的脊线与矛尖接触明确，部分暗面和背景接近。编号仅用于本轮，未认定新稿。

**技术检查。** 使用已有 Pink/Cocos Web Desktop 构建，执行 `node docs/designs/ui/steady-guard/capture.cjs`。经 `tools/stage-art-review.cjs` 在输出目录运行，需备齐 `steady-guard/art/19-{A,B,C,D}.png` 和 `card-wave3b/art/20-A.png`。种子 17，五个版本各检查桌面 1440 × 900 的三张整卡、十张满手、六张交替和抬牌，横屏 844 × 390 模拟后三种。35 张截图中同场景牌名、费用位置、效果和条件表现一致，手牌渲染未改变导出状态。评审页检查 60 种切换组合及灰度显示。未做实体手机测试或正式图集替换。

## 46. 魔术师选人立绘 · 2026-12-26

**The end · 历史试稿，已撤下。** 2026-12-26 按用户要求清理本轮生成的立绘及其评审副本。旧版执灯人源文件保留。

**本轮要求与观察。** 以旧版[执灯人站姿原稿](../../art-source/ashen-labyrinth/lantern-keeper/standing-reference.png)为底，按用户要求保留整体配色与颊灯面具，重画动作和身材比例。01 交步弹牌让双手之间的牌列穿过胸前，02 展扇藏牌用前手引导视线、另一手藏牌，03 踏步飞牌强调出手方向。面具采用原有窄眼缝、琥珀颊灯和金线，重绘后眼缝角度、灯纹和明暗有细微差别。横屏下 02 的暗手较小，03 前靴下方仅余约 2 像素透明边。三稿均未定稿。

**隔离检查。** 使用现有 Pink/Cocos Web Desktop 构建，按 `assets/config/presentation/camp-presentation.json` 的临时剪影资源在独立浏览器中替换贴图。沿用 `CampClassSelection.ts` 的头像裁切和 `DepartureFolio.ts` 的出发页布局。01 与 02 收窄披风，03 改用朝前迈步，修正早期试配的表格边缘重叠和脚下悬空。原稿与三张 1024 × 1536 透明 PNG（R、L1B、L2B、L3B）在 1440 × 900 桌面和 844 × 390 触控模拟中各检查选人、出发、取消与返回，导出状态一致，未见控制台报错。未做手机真机测试，未替换游戏资源、战斗白模或动作。

## 47. 魔术师全身立绘重设计 · 2026-12-26

**The end · 历史试稿，已撤下。** 本节只记录当时的比较。人物方向以[现行美术规范](art-bible.md#magician)为准。

**本轮评审范围。** 用户后续明确只保留旧稿的整体配色，面具也要重新设计。立绘避免诙谐感，不需要表现戏法。第 46 节只作历史对照。提线和纸鸽两张试画已撤出候选。四稿独立起稿，保留灰蓝、烟紫、棕褐和少量旧铜，用人物自身的体态、面具与服装区分，不沿用颊灯纹和旧立绘轮廓。适用范围为选人与出发准备页，职业设定及玩法没有变动。

**观察。** A 瓷面斜缝、束发和长褶，姿态收敛。B 深兜帽下用三道竖槽，双手收入宽袖，轮廓最厚。C 侧轴叠片、短装和回身，手机头像里暗部层次较弱。D 深色面具一侧露出弧形铜边，抬手扣领、迎风迈步，侧辫和衣摆呼应。铜边与 A 的斜缝在缩小后都容易辨认。以上为观察，未确定正式造型。

**隔离试配。** 通过 `assets/config/presentation/camp-presentation.json` 中的临时剪影资源，按 `CampClassSelection.ts` 和 `DepartureFolio.ts` 现有布局在 Pink/Cocos Web Desktop 构建中隔离替换。四张透明 PNG 均为 1024 × 1536。1440 × 900 桌面与 844 × 390 模拟触控各检查四版的选人、头像、出发准备与取消返回。16 张界面截图中立绘均未盖住两边的文字，返回后游戏导出状态一致，未见控制台报错。未在实体手机验证，未替换运行时资源、旧立绘、白模或战斗动画。

<a id="highland-battles"></a>
## 48. 星辉高台同层六处战场 · 2026-12-26

**The end · 主游戏已接入，最终观感待验收。** [动效与截图](../../output/designs/ui/highland-battles/index.html) · [36 秒实机合辑](../../output/playwright/highland/星辉高台-六处战场.mp4) · [桌面](../../output/playwright/highland/overview-combat.jpg) · [横屏触控](../../output/playwright/highland/overview-phone.jpg) · [战后奖励](../../output/playwright/highland/overview-rewards.jpg)。第 44 节中的俯视候选留档。地表仍用 M3，战场从三处扩至九处，第二层仍用石廊。

| 种子 2 的第一层节点 | 战场实机 | 看点 |
| --- | --- | --- |
| b0-n5 | [风过花坡](../../output/playwright/highland/field.mp4) | 白花随草浪起伏，远处的平顶保持稳定 |
| b2-n1 | [夹岩隘口](../../output/playwright/highland/pass.mp4) | 谷口雾气从两壁间穿过，岩石边缘固定 |
| b3-n9 | [雾松北湖](../../output/playwright/highland/north.mp4) | 对岸雾带低而慢，松林倒影间有细波 |
| b1-n11 | [月白石滩](../../output/playwright/highland/beach.mp4) | 碎光落在水中，角色脚下保留干燥石滩 |
| b0-n0 | [环台石阶](../../output/playwright/highland/steps.mp4) | 垂蕨从岩檐生出，次级花枝收暗 |
| core-boss | [星辉台顶](../../output/playwright/highland/summit.mp4) | 草冠和远湖分开受风，星光避开意图读数 |

**核对。** [实机记录](../../output/playwright/highland/verification.json)在隔离存档中预先揭示区域并站到各目标相邻节点，实际点击进场。首领在到达台顶后主动挑战。桌面逐场出牌、换回合，检查战斗及领奖读档、减少动态与恢复、同一动效实例跨页、地点名和回图释放。844 × 390 模拟触控逐场进战斗。每段录像为原生画布固定步进 360 帧，1440 × 900、30 帧每秒，无声。合辑按上表顺序每处截取前六秒。录制步进不代表实机帧率。

**兼容性。** [12 份既有测试存档](../../output/playwright/highland/legacy.json)均能读回、再存和再次读回。原节点坐标决定当前战场。林间、断崖、草岸保留，西北湖和东南石岸改用对应取景。第一层种子 2 可命中全部九景，另核对 1 至 200 的战斗分布。Web Desktop 构建、类型、资源与项目自动化测试通过。未测实体手机、整趟通关或设备性能。

**复核命令。** 在当前 Web Desktop 构建下运行 `node tools/qa/highland-battles.cjs --resume --win field pass north beach steps summit`，改用 `--phone` 检查横屏，`--record` 录制单段，FFmpeg 位置可通过 `FFMPEG_PATH` 指定。合辑和核对记录放入 `output/playwright/highland/` 后运行 `node docs/designs/ui/highland-battles/review.cjs`。

<a id="terrace-landmarks"></a>
## 49. 星辉高台 · 虚线和节点试配 · 2026-12-26

**The end · 短划虚线已接入，图标候选待选。** [切换方案与镜头](../../output/designs/ui/terrace-landmarks/index.html) · [开局对比](../../output/designs/ui/terrace-landmarks/near-grid.png) · [首领对比](../../output/designs/ui/terrace-landmarks/summit-grid.png) · [全图示例](../../output/designs/ui/terrace-landmarks/landmarks-clear.png) · [检查记录](../../output/designs/ui/terrace-landmarks/checks.json)

[TerraceBoard](../../assets/game/presentation/map/TerraceBoard.ts) 读取 [terrace.json](../../assets/config/presentation/terrace.json) 的 routes 配置，按可走、已知、走过和雾中区分色调、线宽和节距。锁门两侧分段，末段与同一路上的其他线段等长。[视图模型](../../assets/game/presentation/map/ExtractionMapViewModel.ts) 为公开地标留出端点空间，未揭示的普通节点统一留隙。

**对照方法。** 同一 Web Desktop 构建，种子 17。00 为原图标和新虚线，A 用银色简线，B 用独立手绘物件，C 把交叉剑、战旗、石碑和城门放入地形，C+ 只比较 C 的路线笔画与间距。试配在隔离的 Cocos 实例中替换绘制层，未改变底图、连通关系、迷雾、相机和存档。每版包含开局默认、180% 近看、有雾全局、全揭示全局、全揭示台顶和 844 × 390 模拟横屏。全揭示用专门的测试存档。C 在地面上的接触关系最明显，C+ 在浅色草地上辨线较吃力。图例仍沿用原图标，候选未进入游戏资源。

**复核。** 构建、类型检查、星辉高台与竖屏地图专项测试通过。未做手机真机或整局回归。将归档中的 painted.png 与 landmarks.png 放入 output/designs/ui/terrace-landmarks/，运行 `node docs/designs/ui/terrace-landmarks/capture.cjs` 和 `node docs/designs/ui/terrace-landmarks/review.cjs` 可重新生成对照。

<a id="terrace-landmarks-live"></a>
## 50. 星辉高台 C 山野地标接入 · 2026-12-26

**The end · 选稿确认，已接入横屏地图和图例。** [开局](../../output/designs/ui/terrace-waymarks/field.png) · [近看](../../output/designs/ui/terrace-waymarks/near.png) · [有雾全局](../../output/designs/ui/terrace-waymarks/wide.png) · [全揭示](../../output/designs/ui/terrace-waymarks/clear.png) · [台顶](../../output/designs/ui/terrace-waymarks/summit.png) · [图例](../../output/designs/ui/terrace-waymarks/legend.png) · [模拟触屏](../../output/designs/ui/terrace-waymarks/phone.png) · [横屏图例](../../output/designs/ui/terrace-waymarks/phone-legend.png) · [检查记录](../../output/designs/ui/terrace-waymarks/checks.json)

**接入核对。** [TerraceBoard](../../assets/game/presentation/map/TerraceBoard.ts) 采用 C 版九个手绘地标与标准虚线。[TerraceControls](../../assets/game/presentation/map/TerraceControls.ts) 复用地图图块。正式 Web Desktop 构建和类型检查通过。种子 17 的开局和全揭示测试存档均保留 60 个节点与 59 条连接，核对了节点角色与雾中匿名标记。桌面及 844 × 390 模拟横屏均打开、核对、关闭图例，查看和缩放没有修改对局数据。全揭示仅用于检查图标密度。未做手机真机测试或整局回归。

<a id="suit-completion"></a>
## 51. 四面骰后续 61 张插画 · 2026-12-26

**The end · 124 张候选，待选稿。** [选稿册](../../output/designs/ui/suit-completion/index.html) · [全册速览](../../output/designs/ui/suit-completion/album.jpg) · [同类手牌](../../output/designs/ui/suit-completion/families.jpg) · [灰度](../../output/designs/ui/suit-completion/families-gray.jpg) · [原画清单](../../output/designs/ui/suit-completion/candidates.json) · [复现说明](ui/suit-completion/README.md)。

**范围。** 第 3 批 B 组和第 4 至 10 批共 61 张，每张各有 A、B 两稿，14 与 43 另有局部修订稿 C。20-A 沿用 Gemini 试绘，其余 123 张用内置 ImageGen 按[逐牌提示](ui/suit-completion/paintings.json)制作。候选仅存于输出目录。15 张正式原画中，本次仅更换第 45 节所述《稳守》。其余 61 张沿用项目现有图集，选稿册的默认组合是评审建议。

**观察。** 先排同类牌，再看实际战斗尺寸。圆盾、三折纸壁、绒幔接锋和染纸化盾的主要轮廓在叠牌时仍能区分。08-B 把三灯移至中央，右邻牌不遮最后一盏。25-B 选择护甲包住火光，43-B 用连续两段翻转，54-B 用滚珠脱轨，避开 09-A 的闭合刃环。14-B 的金丝在小尺寸下偏细，43-B 的第一道残影被帘布遮住。保留两张 B，另绘 [14-C 金线成针与 43-C 两跃入牌](../../output/designs/ui/suit-completion/touchups.jpg)。14-C 的金丝由筹码边缘向外逐渐收尖，43-C 将两段位移收进帘布与相邻牌之间。两套建议均待用户选定。

**检查。** 复用 `docs/designs/ui/card-pilot/capture.cjs`，在现有 Web Desktop 构建用种子 17、薄壳螺与探路犬抓取隔离手牌。整卡与速览使用牌面基础值，战斗页保留目标减伤与当令预览。桌面 1440 × 900、横屏 844 × 390，分批检查 00、A、B 整卡与九张混排、十张满手、重复、抬牌，加上第 5、7 批在相同位置的 C 版试配，共 283 帧。另用八组十张手牌覆盖 76 个编号。同场景的牌名、类型、效果及条件状态一致，导出状态未改变。[选稿页检查](../../output/designs/ui/suit-completion/review-check.json)覆盖版本与视图切换、灰度、搜索、勾选、刷新保留和四种视口宽度。124 个候选及 15 个已登记的源文件指纹各不相同。制作表检查、资源检查、Web 构建、类型检查和 442 项自动测试通过。尚未进行实体手机验收。

<a id="terrace-tokens"></a>
## 52. 星辉高台 B 手绘信物接入 · 2026-12-26

**The end · 用户改选 B，已接入横屏地图与图例。** [开局](../../output/designs/ui/terrace-tokens/field.png) · [180% 近看](../../output/designs/ui/terrace-tokens/near.png) · [有雾全局](../../output/designs/ui/terrace-tokens/wide.png) · [全揭示](../../output/designs/ui/terrace-tokens/clear.png) · [台顶](../../output/designs/ui/terrace-tokens/summit.png) · [图例](../../output/designs/ui/terrace-tokens/legend.png) · [模拟横屏](../../output/designs/ui/terrace-tokens/phone.png) · [触屏图例](../../output/designs/ui/terrace-tokens/phone-legend.png) · [核对记录](../../output/designs/ui/terrace-tokens/checks.json)

**接入核对。** 九类图标使用 B 评审原画、切片与显示尺寸，冷色调取自同一稿。[生产图集](../../assets/resources/art/onion-map/terrace-icons.png)与上版逐块比对，仅前九格改变。[地图配置](../../assets/config/presentation/terrace.json)保留标准短划虚线与连续雾。Web Desktop 构建和类型检查通过。种子 17 的正常开局与全揭示测试存档均为 60 个节点、59 条连接。桌面和 844 × 390 模拟横屏均核对图例开关与 11 个图块，缩放与查阅未修改对局数据。没有进行手机真机或整局回归。

## 53. 魔术师选人立绘 · 六张面孔 · 2026-12-26

**The end · 未选用，已撤下。** 2026-12-26 用户要求删除本次立绘，改为交付[青年赌徒文字设计稿](magician-character-brief.md)。本节保留试配经过。临时图片、对照页、打包副本及 OpenViking 中的候选图片均已清理，没有替换正式资源。

**评审记录。** 旧版的肩甲礼服仅取一手抚胸、另一手背后的动作。用户要求去掉笑容和面具，增加奇幻感，同时保留真实的人体。把拱门、海水、城镇直接替换衣物的试验过度，已撤出候选。改为先画六张不同面孔，分别建立下颌、颧骨、眉眼、鼻梁和发型，再绘制全身。01 长襟、02 卷发、03 铜扣的笔触较密、站姿较直。04 束发、05 翘发、06 圆镜的身体前倾较明显。六位均为同一角色的候选，不代表新增职业或人物设定。

**隔离试配。** 两张 1536 × 1024 透明图集，按 当时记录的分区 独立取全身与头像。已有 Pink/Cocos Web Desktop 构建中按 `assets/game/presentation/ui/CampClassSelection.ts`、`assets/game/presentation/ui/DepartureFolio.ts` 的原布局检查桌面 1440 × 900 和 844 × 390 触控模拟。共 24 张选人和出发准备截图。六稿显示比例正确，未遮盖两侧文字，取消返回后导出状态一致，未见控制台报错。评审页三种宽度、七个视图、并排与六个单人模式合计 147 种组合已检查。没有替换正式资源或战斗白模，本批未做手机真机或战斗动作验收。

<a id="suit-release"></a>
## 54. 四面骰插画全套接入 · 2026-12-26

**The end · 选稿确认，技术接入完成。** [用户选择](art-bible.md#suit-release) · [76 张整卡](../../output/designs/ui/suit-release/index.html) · [总览](../../output/designs/ui/suit-release/all.jpg) · [同类横屏](../../output/designs/ui/suit-release/families.jpg) · [灰度](../../output/designs/ui/suit-release/families-gray.jpg) · [逐格记录](../../output/designs/ui/suit-release/verification.json) · [正式构建核对](../../output/designs/ui/suit-release/release-check.json)。

**正式资产。** 本轮 61 张由用户逐牌选定，32 张 A、29 张 B。使用 `art-source/ashen-labyrinth/suit-paintings/approved.json` 关联牌名文件与指纹，保留此前 15 张。八张 3 × 3 图集重新烘焙，基础牌表不变。按实际布局逐像素比对 76 格及四边延展区，恰好 61 格变化。九张图集的 UUID 和子资源 UUID 保持不变。Web Desktop 构建的原生文件、library 缓存及源文件逐张核对一致。

**导入与回归。** 第一次构建日志显示 alchemy 导入时读到不完整的 PNG。烘焙改为在资源目录外编码并校验，再替换完成的文件。重新导入和构建后无该错误。四项隔离烘焙测试覆盖中断、缺失、内容篡改与重复生成，九张图集重复生成的字节一致。制作表、内容、资源、类型检查和 442 项自动测试通过。四面骰 Web 流程使用 73 次输入，留存 [39 张截图及记录](../../output/playwright/suit-release-20261226/four-suit/web-check.json)，含[奖励](../../output/playwright/suit-release-20261226/four-suit/reward-0.png)、[背包](../../output/playwright/suit-release-20261226/four-suit/run-deck.png)、[营火升级](../../output/playwright/suit-release-20261226/four-suit/campfire-upgrade.png)，无控制台错误。

**显示观察。** 桌面 1440 × 900 和横屏 844 × 390 隔离手牌通过原生加载路径取图，未覆盖贴图。逐牌检查图集对象、区域和 Mipmap。三折纸壁与基础蓝盾的轮廓已分开。20-A 靠近右侧的筹码和 43-B 左端的暗影在十张叠牌下仍会部分遮挡，按用户选择原样保留。整卡呈现基础效果，实际手牌含当前战斗修正。实体手机与最终观感另验。

<a id="chips-20270101"></a>
### 54.1 换牌戏法与手气正旺 · 2027-01-01

**《The end》 · [用户已选定](art-bible.md#chips-20270101)，Web Desktop 已接入。** [换牌戏法 C「筹码内收」](../../output/designs/ui/chip-exchange-20270101/art-comparison.png)与[手气正旺 A「流火」](../../output/designs/ui/hot-streak-20270101/art-comparison.png)分别使用 `exchange` 和 `streak` 的单格图集。两张选稿、同名源文件、原生 PNG 和导出包中的图片均与 `art-source/ashen-labyrinth/suit-paintings/approved.json` 对应校验值一致。原有 76 张插画格位未动。

**[工坊整卡](../../output/designs/ui/hot-streak-20270101/card-prints.png)。** 两枚筹码与纸尖、流火的接触点在帘布外。普通版与升级版手气正旺均显示 1 费，筹码分别为 2、4 枚。工坊浏览器回归覆盖 231 条记录、11 套图集与 78 个编号格位。技术证据见[回归目录](../../output/verification/hot-streak-20270101/)。未做手机实机验收。

## 55. 魔术师选人立绘 · 门前致意 · 2026-12-26

**The end · 新试稿，待选。** [交互对照](../../output/designs/ui/gambler-new-20261226/index.html) · [全身](../../output/designs/ui/gambler-new-20261226/立绘并排.png) · [面孔](../../output/designs/ui/gambler-new-20261226/面孔并排.png) · [夜景试配](../../output/designs/ui/gambler-new-20261226/夜景并排.png)

**内容。** 依照[主角方向](art-bible.md#magician)与[文字稿](magician-character-brief.md)，用内置 ImageGen 分别从文字起稿，没有恢复之前撤下的候选。01 断环用大幅弧形衣摆，02 折袖用单侧大袖，03 旧约用缝补过的围巾。名称仅用来区分选项。保持青年、无面具、抚胸致意和隐藏疯狂的初见状态。01 的嘴角有轻微弧度，02 的米色袖口在小图中显眼，03 的眼神更沉静。均为视觉观察，用户尚未确认人物方案。

**复核。** 使用现有 Pink/Cocos Web Desktop，按 `CampClassSelection.ts` 和 `DepartureFolio.ts` 检查选人及出发准备。独立浏览器内加载三张 1024 × 1536 透明 PNG，按 `drafts.json` 试配方形头像与水平位置，保留原始比例。另用 `assets/resources/art/shoulder/星辉台顶.png` 加两侧遮暗和脚底阴影，仅检查人物与游戏环境关系。1440 × 900 和模拟触控 844 × 390 下三张稿均能进入、取消和返回，导出状态不变，未见控制台报错。共 18 张界面截图。评审页在桌面、横屏、窄屏共 123 次视图检查通过。02、03 个别鞋底像素碰到原图下边缘，正式排图集前需核对外沿留量。未改游戏资源或存档，未做真机与战斗动画验收。

<a id="card-backs"></a>
## 56. 通用卡背小尺寸试配 · 2026-12-26

**The end · 候选，暂不定稿。** [评审说明](ui/card-backs/README.md) · [原尺寸与整卡](../../output/designs/ui/card-backs/readability.png) · [简化前后](../../output/designs/ui/card-backs/paired.png) · [与手牌并排](../../output/designs/ui/card-backs/sizes.png) · [状态核对](../../output/designs/ui/card-backs/checks.json)

**观察。** 主纹在 844 × 390 模拟横屏中可用的宽度约 23 个 CSS 像素。按用户要求减少装饰，A3 用宽面织带，B3 用断环和月牙，C3 去除星轨。D2 改用同一原画的中央局部，D 与 D2 的大卡输出一致。C3 在小尺寸下轮廓清楚，B3 更容易联系到营地月轮，金色也更突出。

**复核。** [试配](ui/card-backs/live.js)仅在独立的 Pink/Cocos Web Desktop 预览中切换图片。共用当前手牌边框、读数、按钮及叠牌状态。对照原版与 11 个候选状态，开局、出牌及下一回合共 5 个桌面与横屏场景，未改变对局数据和按钮位置。检查双牌堆打开与关闭。评审页在四档窗口核对原尺寸截取，未测手机真机或完整通关。

## 57. 魔术师选人立绘 · 断环和旧约卡通化 · 2026-12-26

**The end · 试稿，未定稿。** 用户认为第 55 节的 01 和 03 可以继续打磨，随后指出卡通感不足。本轮保留两个人的抚胸致意、无面具、无笑容和配色方向，02 不再扩展。[原稿与新稿切换](../../output/designs/ui/gambler-polish-20261226/index.html) · [两档并排](../../output/designs/ui/gambler-polish-20261226/卡通并排.png) · [01 原稿和两档](../../output/designs/ui/gambler-polish-20261226/断环三版.png) · [03 原稿和两档](../../output/designs/ui/gambler-polish-20261226/旧约三版.png) · [神态](../../output/designs/ui/gambler-polish-20261226/神态并排.png) · [越肩试配](../../output/designs/ui/gambler-polish-20261226/战斗对照.png)

**画面观察。** 前期 A、B、C 处理视线、手势与衣褶。原比例仍偏写实，改用 E 修长版和 F 夸张版比较。E 约五头身，F 约四头身，头高含头发。两档都有较大的眼白、简化鼻口、粗细变化的深墨线和局部受光笔触。01 的卷发与衣摆形成两道弧，03 的围巾缝线与手套互相呼应。03 修长版目光偏高，夸张版眼神较平。对比例的观察与本轮推荐都不能代替选稿。

**隔离复核。** 在现有 Pink/Cocos Web Desktop 中使用 `CampClassSelection.ts` 与 `DepartureFolio.ts` 布局，核对原稿、修形和卡通稿共 12 张 1024 × 1536 图。按透明度 128 取可见边界，01 的 E、F 距下边缘 17、18 像素，03 的 E、F 距下边缘 6、15 像素。1440 × 900 桌面与 844 × 390 触控模拟各核对选人原底、临时星辉台顶与出发页，取消返回后游戏导出状态一致，未见控制台报错。夜景的遮暗、脚底阴影、立绘位置和头像均为临时试配。战斗按 `ShoulderComposition.ts` 原机位，在种子 17 双怪遭遇中暂停演出，单独替换 `World/ShoulderStage/hero/Clay` 的贴图并停用白模受光。01 收短顶部卷发，前景贴图使用边缘钳制清除接缝。保留正常手牌和敌人白模，只比较静态构图。未做动画、真机或全流程验收，未更换正式资源。

## 58. 断环与旧约 · 赛璐璐试配 · 2026-12-26

**The end · 画法依用户要求调整，人物及比例待选。** [对照页](../../output/designs/ui/gambler-cel-paint-20261226/index.html) · [全身](../../output/designs/ui/gambler-cel-paint-20261226/赛璐璐全身.png) · [面部新旧对比](../../output/designs/ui/gambler-cel-paint-20261226/夸张版神态前后.png) · [越肩同场](../../output/designs/ui/gambler-cel-paint-20261226/越肩对照.png)

**观察。** 沿用第 57 节的两人及两种比例，以内置 ImageGen 重绘 4 张全身和 2 张战斗越肩。发束反光、围巾和衣摆均改用连贯色块，保留一手抚胸的选人姿态。新稿的阴影较原稿简化，局部轮廓和视线有细微变化。03 修长版的目光仍略偏上。两种比例及星辉台顶背景仅供试配。

**技术检查。** 四张全身透明 PNG 均为 1024 × 1536，按透明度 128 检查四边没有人物像素，鞋底下方留量为 8 至 18 像素。用 `CampClassSelection.ts`、`DepartureFolio.ts` 与 `ShoulderComposition.ts` 所在的 Pink/Cocos Web Desktop 构建独立试配。1440 × 900 桌面和 844 × 390 触控模拟分别检查灰底选人、临时夜景、出发和取消返回，存档状态一致。越肩试配使用双怪静态帧，保留白模对照。评审页含前后切换、局部与灰度，三种宽度合计 347 项视图检查通过。未替换游戏正式资源，未测实体手机或出牌动画。

<a id="card-backs-curtain-archive"></a>
## 59. 共用卡背 · 关闭整面窗帘试配 · 2026-12-26

**The end · 旧稿归档。** 用户确认所有职业共用卡背，随后明确不希望卡背是一幅窗帘。整面布料的构图已淘汰。原版与旧稿均不作为新稿的美术结论。[历史正反面对照](../../output/designs/ui/card-backs/curtains/depth.png) · [小尺寸核对](../../output/designs/ui/card-backs/curtains/finish.png) · [实机记录](../../output/designs/ui/card-backs/curtains/checks.json)

这次试配通过 `docs/designs/ui/card-backs/preview.cjs --curtains` 在隔离的 Web Desktop 实例切换原版、C3、E0 及六个闭帘版本。检查开局、出牌、换回合、两个牌堆的查看与返回。原尺寸样例在四种窗口宽度下核对。评审页翻面只用于查看正反图，未改变正式卡背、原生动画、职业能力或存档。

<a id="camp-entry-restored"></a>
## 60. 营地常规入口回归 · 2026-12-26

**The end · 已按用户要求撤销独立选场和临时试打。** 恢复 [营地预制体](../../assets/prefabs/screens/GateCampScreen.prefab) 与原有会话路径。玩家从「进入迷宫」选职业、确认出发，战斗和领奖按实际节点选取[同层九处战场](#highland-battles)。战场动效、地图生成和存档规则不变。

**复核。** Web Desktop 重新构建后，在 7457 预览检查 [1440 × 900 桌面](../../output/playwright/highland-camp-restore/mouse-home.jpg) 与 [844 × 390 模拟触控](../../output/playwright/highland-camp-restore/touch-home.jpg)。两者均确认营地只有原五处场景入口，无独立选场热区，能从圆拱进入 60 个节点的地图。分别从相邻节点进入断崖草甸和风过花坡，验证动效正常且无退出试打控件。442 项测试通过。未做实体手机验证。

<a id="card-backs-imprints"></a>
## 61. 通用卡背 · 双头对称与正负形构图 · 2026-12-26

**The end · 仅构图方向已确认。** [三张构图草图](../../output/designs/ui/card-backs/imprints/sheet.png) · [负形演示](../../output/designs/ui/card-backs/imprints/layers.png) · [数字位置对照](../../output/designs/ui/card-backs/imprints/sizes.png) · [实机记录](../../output/designs/ui/card-backs/imprints/checks.json)

01 藏牌、02 翼间星、03 回廊已全部淘汰。03 曾用于说明竖版图案在牌堆内的裁切，不能作选稿依据。牌堆内嵌数字与内侧角标仅作观察，正式包仍用原卡背、石阶图和内嵌数字。旧稿留档。见[第二轮无提示对照](ui/card-backs/README.md#counterforms)。

[制图代码](ui/card-backs/plates.cjs)将同一组图形旋转 180° 成对放置，纸色留出第二个轮廓。[对称核对](../../output/designs/ui/card-backs/imprints/registration.json)只针对背纹，不包含外框和角标。用独立 Web Desktop 预览检查开局、出牌、换回合、两堆查阅和模拟横屏。可在构建完成后依次运行 `node docs/designs/ui/card-backs/imprints.cjs` 和 `node docs/designs/ui/card-backs/preview.cjs --imprints`。未做整局或真机测试。

<a id="guest-back-battle"></a>
## 62. 归客 · 战斗背影三稿 · 2026-12-26

**The end · 试配，未选稿。** 本轮只画背面，以[《口袋传奇》的战斗画面](https://store.steampowered.com/app/3129790/Pocket_Legend/?l=schinese)参考头身比例、赛璐璐明暗与手绘线条。保留归客的墨黑翘发、半披靛衣和红绳铜钱。三稿均收起手中的牌。

[同机位三稿](../../output/designs/ui/guest-battle-20261226/归客-背面三稿.png) · [场景与抬牌切换](../../output/designs/ui/guest-battle-20261226/背面实战.html) · [抢步桌面](../../output/designs/ui/guest-battle-20261226/step/桌面-双怪-归客.png) · [抢步横屏](../../output/designs/ui/guest-battle-20261226/step/横屏-首领-抬牌.png)

**画面观察。** A 静候时手腕低，桌面第一张牌遮到铜钱。B 探身把手臂横收到背后，抬牌时仍能看到腕绳和铜钱。C 抢步把重心压向右前方，衣摆向左扬，桌面抬牌会遮到部分前臂。

**复核范围。** 用 Pink/Cocos Web Desktop 在 `assets/game/presentation/actors/ShoulderComposition.ts` 原机位暂停并临时替换 `World/ShoulderStage/hero/Clay` 的贴图，停用白模材质。三张 1024 × 1536 透明 PNG 分别检查风过花坡双怪（种子 17）与星辉台顶首领（种子 3），覆盖 1440 × 900 桌面及 844 × 390 模拟横屏的起手与抬牌。替换前后节点尺寸、位置、手牌顺序和游戏导出状态一致。未验证动画或实体手机，正式资源仍为白模。

<a id="static-die"></a>
## 63. 四面骰静态结果 · 2026-12-26

**The end · 已按要求撤下旧动画，未加入替代演出。** 在 Web Desktop 普通动效设置下检查[桌面第二回合](../../output/playwright/die-static/desktop-turn-2.jpg)、[横屏第四回合](../../output/playwright/die-static/touch-turn-4.jpg)和[战斗读档](../../output/playwright/die-static/restore-battle.jpg)。[逐帧检查记录](../../output/playwright/die-static/checks.json)。

1440 × 900 鼠标以种子 1 连续观察黑桃、梅花、黑桃，打开抽牌堆后出牌。844 × 390 模拟触控以种子 2 连续观察黑桃、黑桃、方块、红桃。回合开始发牌时，左上遗物图标和规则结果已一致，未出现中央骰子或额外的等待。用既有战斗存档读回后再刷新，花色、点灯和战斗状态未变。未做实体手机测试。

相关实现为 `assets/game/presentation/ui/StartingRelicArt.ts`、`BattleRelicBar.ts`、`GameRenderer.ts` 与 `GameDirector.ts`。旧投骰的专用图集和落地录音均从运行目录移除，原手牌动画与抽弃音效保留。

<a id="guest-front-detail"></a>
## 64. 归客 · 正面立绘与小尺寸简化 · 2026-12-26

**The end · 候选，未定稿。** 00 为原稿，A 在保持青年身形的前提下放大头部和眼睛，A2 在 A 的脸型与身形基础上合并发束、衣褶和腰封的细线，B 进一步加粗轮廓、缩短下颌。A 与 A2 用于观察同一人物调节细节密度的效果。

[切换全身、头像与完整选人页](../../output/designs/ui/guest-full-20261226/review/index.html) · [模拟横屏四稿](../../output/designs/ui/guest-full-20261226/review/横屏-全身对照.png) · [桌面 A 与 A2](../../output/designs/ui/guest-full-20261226/review/桌面-同造型.png) · [头像取景](../../output/designs/ui/guest-full-20261226/review/头像取景对照.png)

**观察与限制。** 844 × 390 模拟横屏里，全身画框约高 335 像素。A 和 A2 的眼神、单侧卷袖、肩上三道补线与红绳铜钱都可辨认。B 的线条更醒目，年龄感偏小。建议选人页按 A 的精度制作，越肩背影保留同样的头身与发型轮廓，试用 A2 的简化程度。该建议只据正面比较，未验证背影和动态表现。

**检查。** 仅在独立 Pink/Cocos Web Desktop 预览中临时替换 `assets/game/presentation/ui/CampClassSelection.ts` 对应的全身图和头像。1440 × 900 桌面与 844 × 390 模拟横屏沿用同一布局。四图均为 1024 × 1536 透明 PNG，按透明度 128 检查全身未触边。头像按现有规则从左上 (266, 20) 取 492 像素见方，顶端翘发略有裁切，眉眼和下颌完整。返回营地前后导出状态一致。未做实体手机测试，正式资源未替换。

<a id="single-mark"></a>
## 65. 通用卡背 · 单一剪影 · 2026-12-26

**The end · 简洁度讨论，造型与配色未定。** [单张草图](../../output/designs/ui/card-backs/single/proof.png) · [54 与 23 像素缩略图](../../output/designs/ui/card-backs/single/sizes.png) · [完整尺寸](../../output/designs/ui/card-backs/single/keystone.png)

[评审脚本](ui/card-backs/single-mark.cjs)以一个封闭路径生成单色纵向剪影，两侧留出方向相反的小切口。沿用 `card-rarity.png` 的卡框。去掉外框后，印面旋转 180° 逐像素一致。23 像素下整体仍可辨认，缺口仅隐约可见。这是独立背面试稿，未接入战斗，未改动牌堆计数、功能或动画。

<a id="battle-card-drag"></a>
## 66. 战斗拖牌与取消归位 · 2026-12-26

**The end · 指向牌固定，非指向牌急停轻摆。交互方向已确认，具体参数待玩家试玩。** [「防御」新旧实机录像与急停特写](../../output/playwright/drag-swing/compare.html) · [当前版录像](../../output/playwright/drag-swing/after.webm) · [指向牌换目标](../../output/playwright/drag-swing/desktop-rear.jpg)

**画面观察。** 「打击」抬起后留在原牌位上方。从薄壳螺切到探路犬时，牌心、角度、缩放与箭尾保持不变，箭头和伤害预览切换到新目标。体力耗尽时不显示瞄准箭头。「防御」跟手移动，横向急停时先越过正中轻摆一次，随后收稳。上下拖动也有少量惯性。取消后从当前姿态滑回手牌。减少动态时跳过惯性、倾斜和回程动画。

**实测。** [改前逐帧位置与角度](../../output/playwright/drag-swing/before-frames.json)和[改后逐帧位置与角度](../../output/playwright/drag-swing/after-frames.json)按时间、横坐标、纵坐标、角度记录。相同路线两次独立录制。向右急停时，上一版从 −7.71° 直接收至 0°，本次从 −10.41° 摆至 +1.45°，约 0.3 秒后剩余摆幅低于 0.5°。向左急停的反向摆幅约 1.32°。这些是该次录像中的采样值，实际幅度随拖动速度变化。

**实现与调节。** `assets/game/presentation/cards/HandPresentation.ts` 根据出牌预览判断是否需要目标。`CardInteraction.ts` 只在自由拖动时启用 `CardMotionCurves.ts` 的阻尼弹簧，逻辑位置和松手判定仍使用指针。工坊「动效 → 手牌与悬停 → 非指向牌拖动」通过 `tools/card-editor/visuals.js` 复用相同曲线。本次在 `assets/config/presentation/motion.json` 的 `cards` 设置惯性偏移上限 8 像素、急停回摆系数 23%，倾角上限仍为 11°，取消归位仍为 0.19 秒。

**验证。** Pink/Cocos Web Desktop，种子 17，关闭存档。[1440 × 900 鼠标](../../output/playwright/drag-swing/desktop-verification.json)、[844 × 390 模拟触控](../../output/playwright/drag-swing/touch-verification.json)和[减少动态](../../output/playwright/drag-swing/reduced-verification.json)均复核换目标、急停、取消、实际出牌与体力不足。后排 28 → 22，前排维持 26，防御后格挡 0 → 5，各耗 1 体力。80 项相关回归、原生手牌回归及工坊参数的检索、预览、草稿恢复、保存和回读通过。未做实体手机测试。

**并行修改期间的复查。** [最新导出拖牌复测](../../output/playwright/drag-swing/live-check-verification.json)通过。拖牌参数已完成单独回归。随后重跑全项目检查时，工作区仍在改动手柄输入相关代码。[类型检查](../../output/playwright/drag-swing/last-typecheck.log)与[工坊检查](../../output/playwright/drag-swing/last-workshop-check.log)当次未通过，工坊整套浏览器复测在读取手柄文案时中断。本次未修改手柄功能。

<a id="single-motifs"></a>
## 67. 通用卡背 · 单色主形选择 · 2026-12-26

**The end · 简洁程度已认可，具体图案待选。** [三款同尺寸对照](../../output/designs/ui/card-backs/single-motifs/comparison.png)。A 双头方尖碑复用第 65 节原稿，以营地石碑为造型参照，省去技能树枝纹。B 双向门取自迷宫圆拱，C 裂晶取自折光裂隙。小图下 B 容易读成字母 S，C 容易联想到闪电。建议保留 A，未定稿。

[评审脚本](ui/card-backs/single-motifs.cjs)沿用同一牌框、纸底、墨色和中心线。A 对照与前一版文件一致。54 与 23 像素图仅检查轮廓。未修改正式牌背、界面、工坊数据或战斗规则。

<a id="obelisk-live"></a>
## 68. 通用卡背 A 双头方尖碑 · 2026-12-26

**The end · 当前选用 A，已接入主游戏。** [开局](../../output/designs/ui/card-backs/obelisk-live/start.png) · [打出三张](../../output/designs/ui/card-backs/obelisk-live/spent-3.png) · [第二回合](../../output/designs/ui/card-backs/obelisk-live/next.png) · [模拟横屏](../../output/designs/ui/card-backs/obelisk-live/phone-next.png) · [检查记录](../../output/designs/ui/card-backs/obelisk-live/checks.json)

**核对。** [整张卡背](../../assets/ashen-labyrinth/interface/card-back.png)与第 67 节三款对照的 A 文件逐字节一致。牌堆顶图复用同一母版，适配数字上方的插图位。保留内嵌张数、叠层、空堆压暗和原点击位置。营火撤离继续使用原石阶。

**验证。** 运行 `node tools/author-card-back.cjs --check` 和 `node tools/qa/obelisk-back.cjs`。构建期间其他源文件有改动，改用[清单与工作区一致的最新导出](../../output/designs/ui/card-backs/obelisk-live/source-check.json)复核。桌面依次检查弃牌堆 0 至 3 张，换回合后抽牌堆 1 张、弃牌堆 6 张。桌面与模拟横屏均可打开和关闭两个牌堆。工坊提供的 PNG 与游戏资源一致。工坊校验、工坊交互测试、33 项卡牌专项测试通过。未做实体手机测试或整局回归。

<a id="pile-swords"></a>
## 69. 战斗牌堆 · 直剑与断剑 · 2026-12-26

**The end · 用户指定断剑构图，当前配色已试装，待视觉确认。** [用户草图与贴图](../../output/designs/ui/sword-piles/sketch.png) · [空堆与有牌局部](../../output/designs/ui/sword-piles/detail.png) · [同布局配色对照](../../output/designs/ui/sword-piles/palette.png) · [开局](../../output/designs/ui/sword-piles/live/start.png) · [打出三张](../../output/designs/ui/sword-piles/live/spent-3.png) · [第二回合](../../output/designs/ui/sword-piles/live/next.png) · [模拟横屏](../../output/designs/ui/sword-piles/live/phone-next.png)

**构图。** 左边抽牌堆用完整直剑，右边弃牌堆按草图左右展开。两截剑身相差 90°，剑尖略高于柄尾，两片碎钢在断口上方，左高右低。[透明贴图轮廓检查](../../output/designs/ui/sword-piles/geometry.json)分别识别出一块和四块独立轮廓。小尺寸主要看两截的剪影，手机横屏下碎片细节较弱。当前游戏使用浅金护手，冷银仅供配色比较。两侧后层继续共用 A 卡背。

**核对范围。** 通过 `node tools/author-card-back.cjs --check`、Web Desktop 构建和 `node tools/qa/battle-piles.cjs`。[导出清单](../../output/designs/ui/sword-piles/live/source-check.json)与项目一致。开局 6 / 0，连续出牌至 6 / 3，换回合 1 / 6。检查了空堆压暗、数字与层数、两端的贴图引用、鼠标和触控打开与关闭、工坊返回文件与项目资源一致性。见[实机记录](../../output/designs/ui/sword-piles/live/checks.json)。本轮工坊校验、工坊交互测试及 35 项卡牌专项测试通过。未做整局回归或实体手机验证。

<a id="pile-bluestone"></a>
## 70. 战斗牌堆 · 青石底与剑形占比 · 2026-12-26

**The end · 用户选定 3「青石」，已接入。** [占比试配](../../output/designs/ui/pile-coverage/comparison.png) · [三种底色](../../output/designs/ui/pile-coverage/background.png) · [实机局部](../../output/designs/ui/pile-coverage/detail.png) · [开局](../../output/designs/ui/pile-coverage/live/start.png) · [打出三张](../../output/designs/ui/pile-coverage/live/spent-3.png) · [第二回合](../../output/designs/ui/pile-coverage/live/next.png) · [模拟横屏](../../output/designs/ui/pile-coverage/live/phone-next.png)

图案沿用底色对照第 3 款的构图。以计数线上方区域为分母，按剑形贴图中 Alpha 不低于 127 的像素和原生挂点尺寸估算，直剑覆盖约 12.8% → 24.1%，断剑约 8.2% → 20.7%。[测量记录](../../output/designs/ui/pile-coverage/coverage.json)不计卡框、底纹和数字。断刃两截与两粒碎钢分别可辨。青石底延伸至计数区，空堆仍保留蓝绿色调。后层卡背与第 68 节的 A 原件一致。

检查了 [Web Desktop 导出与四张贴图](../../output/designs/ui/pile-coverage/live/source-check.json)和[牌堆交互](../../output/designs/ui/pile-coverage/live/checks.json)。桌面实测张数从 6 / 0 到 6 / 3，换回合为 1 / 6。桌面与横屏触控模拟均可打开、关闭两个牌堆，图案未越过计数线。工坊校验与交互测试、35 项卡牌专项测试通过。未做实体手机或整局测试。

<a id="stamina-seal"></a>
## 71. 体力与牌角费用 · 01 青蓝圆槽 · 2026-12-26

**The end · 用户选定 01，已接入。** [正式状态对照](../../output/designs/ui/battle-hud/energy/selected/stamina.png) · [满体力](../../output/designs/ui/battle-hud/energy/selected/states/desktop-3.png) · [支出一点](../../output/designs/ui/battle-hud/energy/selected/states/desktop-2.png) · [耗尽](../../output/designs/ui/battle-hud/energy/selected/states/desktop-0.png) · [下一回合](../../output/designs/ui/battle-hud/energy/selected/states/desktop-next.png) · [模拟横屏](../../output/designs/ui/battle-hud/energy/selected/states/landscape-1.png)

**观察与验收。** [正式构建记录](../../output/designs/ui/battle-hud/energy/selected/states/checks.json)覆盖桌面与横屏模拟。在同场战斗依次打出三张《打击》，确认数字 3、2、1、0，回合补充后为 3。检查了剩余比例、牌角与主读数共用贴图、各档出牌后的费用显示。[交付校验](../../output/designs/ui/battle-hud/energy/selected/native.json)确认 01 裁片的像素与选稿一致，项目、导出和本地试玩页使用同一份贴图。未做整局回归或实体手机验证。

**工坊与回归。** [魔术师](../../output/designs/ui/battle-hud/energy/selected/magician-cards.png)和[战士](../../output/designs/ui/battle-hud/energy/selected/warrior-cards.png)各验九张费用牌及三张物资牌。[独立副本](../../output/designs/ui/battle-hud/energy/selected/templates.json)调整战士圆槽宽度和偏移，保存并重载，魔术师模板未受影响。构建、工坊校验与交互测试及 62 项相关测试通过。正式复核入口为 [capture.cjs](ui/battle-hud/energy/capture.cjs)。

**选稿留档。** [三种读数](../../output/designs/ui/battle-hud/energy/in-battle.png) · [原版与候选四档](../../output/designs/ui/battle-hud/energy/readouts.png) · [图集](../../output/designs/ui/battle-hud/energy/energy-bases.png) · [绘制提示](../../output/designs/ui/battle-hud/energy/selected/art-prompt.md)。01 取单个大数字和牌角同形的思路，参考[《怪物火车 2》](https://store.steampowered.com/app/2742830/Monster_Train_2/)。02 参考[《杀戮尖塔 2》](https://store.steampowered.com/app/2868840/Slay_the_Spire_2/)的当前值与上限并列，03 参考[《口袋传奇》](https://store.steampowered.com/app/3129790/)的读数靠近手牌。候选只用于选稿。

<a id="guest-world-fit"></a>
## 72. 归客 · 营地环境、受光与服装 · 2026-12-27

**The end · 隔离试配，未选稿。** 用户认为上一轮立绘与游戏有些违和，尚未确认原因。以[第 64 节](#guest-front-detail)的 A 稿为对照，L 沿用交领与方孔钱，改用月光。M 和 D 试穿断环肩扣、单侧外衣和皮靴，分别采用月光和日光。各稿独立绘制，眉眼、手指及褶面有微小差异。

[同机位夜景](../../output/designs/ui/guest-world-20261227/桌面-夜景三稿.png) · [日光换装](../../output/designs/ui/guest-world-20261227/桌面-日光换装.png) · [横屏对照](../../output/designs/ui/guest-world-20261227/横屏-夜景三稿.png) · [交互对照](../../output/designs/ui/guest-world-20261227/index.html)

**画面观察。** 在营地夜景里，A 的白袖受暖光，L 的袖口与发梢转为石阶同向的冷光，脸也略暗。L 和 M 的主要区别落在领口与下摆。M 的肩扣呼应门楣断环，绑腿换成皮靴。模拟横屏仍能认出肩扣，腕坠花色太小。灰度对照发现拱门与头发靠得太近，试配时调整背景取景，保留人物位置。以上仅供判断造型与环境的关系。

**复核范围。** 在 Pink/Cocos Web Desktop 选人页沿用 `assets/game/presentation/ui/CampClassSelection.ts` 的全身和头像尺寸、职业文字及战士入口。四稿均为 1024 × 1536 透明图，按透明度 128 检查四边无裁切。以原中性底、营地日景、营地夜景与星辉台顶检查 1440 × 900 桌面、844 × 390 模拟横屏，共 32 个画面。场景取景、文字区压暗和脚底阴影仅用于预览。返回营地后导出状态与进入前一致。未做实体手机测试或战斗动作评审。正式游戏仍用 `assets/config/presentation/camp-presentation.json` 指定的魔术师占位图与中性底。

<a id="turn-review"></a>
## 73. 结束回合按钮 · 全职业共用试配 · 2026-12-27

**The end · 三款候选，未定稿，未替换正式界面。** [战斗对比](../../output/designs/ui/end-turn/battle.png) · [原版与五种状态](../../output/designs/ui/end-turn/states.png) · [横屏模拟](../../output/designs/ui/end-turn/landscape.png) · [试用说明](ui/end-turn/README.md)

**设计观察。** 00 为原版。01 单向切角用右缘表达推进，02 弧形金托强化按压感，03 双线横牌沿用手牌细边。三版共用石墨灰、旧金属和暖象牙字，不跟随能量球颜色。沿用「结束回合」这一动作。现有界面在特定结算条件下可切换文案，输入仍对应同一个 `end-turn`。没有增加第二个动作或修改战斗规则。

**复核范围。** [同帧捕获和输入](../../output/designs/ui/end-turn/checks.json) · [切换记录](../../output/designs/ui/end-turn/switching.json)。原版与候选的原生按钮位置、点击范围一致。鼠标进入、按下、移出取消、桌面点击与横屏模拟轻触通过，切换外观不改变战斗数据。焦点由控件接口触发，禁用为控件预览态。未做实体手柄或手机测试。按钮、战斗布局与手柄相关的 17 项测试通过。

<a id="turn-arc"></a>
## 74. 结束回合 · 02 弧形金托 · 2026-12-27

**The end · 用户最终选定，已接入。** [正式桌面](../../output/designs/ui/end-turn/arc/frames/desktop-02.png) · [五种状态](../../output/designs/ui/end-turn/arc/states.png) · [横屏模拟](../../output/designs/ui/end-turn/arc/frames/phone-02.png) · [工坊预览](../../output/designs/ui/end-turn/arc/workshop.png) · [生产规格](production-asset-spec.md#turn-arc)

**原生复核。** 以关闭存档的双怪遭遇进行 [桌面与横屏检查](../../output/designs/ui/end-turn/arc/checks.json)。无美术覆盖脚本。四字标题居中，按下后移出取消，鼠标点击和模拟触屏均推进至第 2 回合。焦点使用原生焦点接口，禁用使用控件预览态。未做实体手柄、实体手机或整局回归。

**资源与工坊。** [交付核对](../../output/designs/ui/end-turn/arc/delivery.json)确认母版来自首轮图集的第二行，战斗图集在原按钮区域之外的像素不变。工坊按密度取图和校验裁区，14 项颜色参数在[临时副本](../../output/designs/ui/end-turn/arc/editor-check.json)核对，修改文字色后保存、重载并回读。Web Desktop 构建、工坊校验与交互测试、21 项相关回归通过。

<a id="relic-chest"></a>
## 75. 星辉高台 · 遗物与内圈通路 · 2026-12-27

**The end · 方向已确认，已接入 Web Desktop，成品观感待用户验收。** [地图图例](../../output/playwright/relic-chest/desktop-legend.png)中的古石匣和遗物宝箱有相近的弧顶、包边和投影，金色小锁与蓝色晶石可区分用途。[开门前](../../output/playwright/relic-chest/desktop-route.png)看不到雾内宝箱类型。[开门后](../../output/playwright/relic-chest/desktop-map.png)可沿内圈通路到达。领完离开后显示[压暗的开箱](../../output/playwright/relic-chest/desktop-opened.png)。

**物件显示。** [商店](../../output/playwright/relic-chest/shop.png)、[仓库](../../output/playwright/relic-chest/warehouse.png)、[三选一](../../output/playwright/relic-chest/desktop-selected.png)和[战斗栏](../../output/playwright/relic-chest/desktop-battle.png)复用原生图集。三选一的触发时机与效果分行，数字与单位在当前文案下同排。只有出现可叠加候选时才标注[新遗物与件数变化](../../output/playwright/relic-chest/stacked-selected.png)。[模拟横屏触控](../../output/playwright/relic-chest/phone-selected.png)、[竖屏兼容](../../output/playwright/relic-chest/portrait-selected.png)和[模拟手柄](../../output/playwright/relic-chest/pad-selected.png)均完成选取。未使用实体手机或实体手柄。

**验证。** `tools/qa/relic-chest.cjs` 在隔离存档中定位到内圈门前，随后使用 Cocos 实际输入，检查读档、折返、两职业随行怀表与盾徽同时生效。见[原生流程](../../output/playwright/relic-chest/report.json)。[生成检查](../../output/playwright/relic-chest/stress.json)覆盖 7,500 张地图、26,246 条内圈通路。按星辉高台预设横屏半径折算，最短新通路约 101 个地图单位。另用 12 份第 2 版地图、战斗和奖励存档复核[原路线与有效进度](../../output/playwright/relic-chest/legacy.json)。旧侵蚀机制的两个空字段沿用原有读取逻辑清除。

Web Desktop 构建、类型、架构、资源和工坊检查通过。全量测试通过 483 项。工坊交互回归由 `npm run test:workshop` 执行，含 `tools/qa/workshop-world.cjs` 对可见节点、插画、投放池、效果预览和宝箱切片的核对，测试修改只写入临时副本。

<a id="plateau-70"></a>
## 76. 星辉高台 · 70 格密度试配 · 2026-12-27

**The end · 已按用户要求将新地图设为 70 格，密度观感待确认。** 本轮调整 `assets/config/gameplay/extraction.json` 的 `config.totalNodes`，沿用同一张 M3 底图、图标尺寸和镜头范围。种子 17 的[60 格](../../output/playwright/floor70/60-17-full.png)和[70 格](../../output/playwright/floor70/70-17-full.png)各有四分支，战斗节点由 36 增至 40。种子 35 的[60 格](../../output/playwright/floor70/60-35-full.png)和[70 格](../../output/playwright/floor70/70-35-full.png)各有三分支，战斗节点由 35 增至 41。相同种子改变节点总数后会重新生成分支内位置，不能把画面差异解读为仅在原图插入 10 个标记。

**实机观察。** 对照使用 Pink/Cocos Web Desktop 游戏。为比较间距，独立测试存档揭示所有区域。[正常开局](../../output/playwright/floor70/70-17-opening.png)和[带迷雾的全图](../../output/playwright/floor70/70-17-fog.png)仍按可见性规则展示。桌面全图的外围支路更密，节点图标保持分离。[模拟手机横屏](../../output/playwright/floor70/phone-70-17-full.png)能辨认走向，两种箱子的锁扣在近景更容易区分。未做实体手机测试。见[并排对照](../../output/playwright/floor70/index-both.png)。

**规则与交互。** 抽样首层种子 1～10,000，全部保留 4 个古石匣、4 个遗物宝箱、4 处营火与 3 处裂隙。按 1440 × 900 横屏地图坐标和地标标称尺寸，未发现两枚节点图标相撞。该检查不含所有缩放下的文字或点击范围。见[统计](../../output/playwright/floor70/stats.json)和[实机记录](../../output/playwright/floor70/comparison.json)。`tools/qa/relic-chest.cjs` 从种子 197 的正常路线完成四次选取，读档、折返均未重复发奖。`tools/qa/workshop-world.cjs` 验证 70 → 60 → 70 切换和分类合计。490 项测试、工坊校验及工坊交互回归通过。

<a id="intent-readability"></a>
## 77. 怪物的攻击意图与能力 · 2026-12-27

**The end · 交互方向已确认，Web Desktop 已接入，画面待用户验收。** [常态与查看对照](../../output/designs/ui/intent-readability/hover.png)采用原生 Cocos 战场。移到怪物或攻击标记上时显示行动、能力名称、触发条件与进度。离开收起。魔术师、战士共用读法。探路犬只在单独遭遇中刷新，旧版已进入的双怪战斗保留原来进度。

**实机观察。** [常态](../../output/designs/ui/intent-readability/frames/desktop-scout-open-idle.png)的探路犬头顶只显示双剑和 4。[试胆将触发](../../output/designs/ui/intent-readability/frames/desktop-scout-open-inspect.png)时说明两次攻击的总伤害。[打出防御](../../output/designs/ui/intent-readability/frames/desktop-scout-guard-inspect.png)后头顶变为 3，试胆已阻止。相同格挡下，[脊骨蛙](../../output/designs/ui/intent-readability/frames/desktop-repeat-guard-inspect.png)的 3×2 仍会造成 1 点生命损失。[双怪](../../output/designs/ui/intent-readability/frames/desktop-pair-open-inspect-1.png)显示当前目标名称。[巨钟铸师](../../output/designs/ui/intent-readability/frames/phone-boss-open-inspect.png)用模拟横屏触控检查较长说明，未使用实体手机。

**验证。** [交互记录](../../output/designs/ui/intent-readability/checks.json)覆盖桌面与横屏触控各四种场景。合计 40 次查看与收起，查看前后的游戏状态相同，10 次结束回合的生命值均与独立副本结算一致。[编组与旧档](../../output/designs/ui/intent-readability/roster-checks.json)覆盖两职业、探路犬放在两个位置的 120 次无效组合和 4 份旧战斗状态。[工坊](../../output/designs/ui/intent-readability/solo-editor.png)与[可选编组](../../output/designs/ui/intent-readability/pairs-editor.png)使用正式数据的隔离副本。Web Desktop 构建、类型检查、工坊校验、保存回读、牌堆实机与 70 项相关回归通过。复核入口见[操作说明](ui/intent-readability/README.md)。

<a id="gambler-lineup-ink"></a>
## 78. 青年赌徒 · 黑白造型草图 · 2026-12-27

**The end · 第一轮候选，未选稿。** 依据[魔术师的第一印象](art-bible.md#magician)探索六位青年男性。统一用卷袖白衬衫、长裤和空手的站姿，先比较脸部与全身轮廓。服装细节、笔触、分色和专属背景仍待选人后研究。

[选稿页](../../output/designs/ui/gambler-lineup-20261227/index.html) · [全身](../../output/designs/ui/gambler-lineup-20261227/六人-全身.png) · [脸部](../../output/designs/ui/gambler-lineup-20261227/六人-面孔.png) · [横屏大小](../../output/designs/ui/gambler-lineup-20261227/六人-横屏大小.png)

**观察与限制。** 01 的颈部偏长，02 抱臂较直。04 有一条额外的鼻贴。04 至 06 轮廓线比前三张更重，在小图中更醒目。脸部近景直接取自同一张全身稿。两张三人原图各为 1536 × 1024，按人物可见高度排齐。依据 `assets/game/presentation/ui/CampClassSelection.ts` 的立绘布局，模拟 844 × 390 窗口时全身约高 335 像素。选稿页离线检查六种视口的全身、脸部与横屏大小，独立选择和取消正常。仅为图稿对照，未导入游戏或替换正式资源。

<a id="gambler-gestures"></a>
## 79. 青年赌徒 · 01 脸与六个新动作 · 2026-12-27

**The end · 面部方向已选，动作待选。** 用户明确保留[首轮 01](#gambler-lineup-ink) 的脸，替换全部六个动作。A 回身、B 挽袖、C 搭衣、D 拉椅、E 靠坐、F 起身均为黑白动作草图。外套与木椅用于交代动作和重心，服装及背景另审。

[选稿页](../../output/designs/ui/gambler-gestures-20261227/index.html) · [六种动作](../../output/designs/ui/gambler-gestures-20261227/动作-两排.png) · [上半身](../../output/designs/ui/gambler-gestures-20261227/动作-上半身.png) · [首轮与新稿脸部](../../output/designs/ui/gambler-gestures-20261227/动作-脸型.png) · [横屏大小](../../output/designs/ui/gambler-gestures-20261227/动作-横屏大小.png)

**观察与检查。** 近景直接取自对应的全身原稿。A 的转头与 F 的俯身使眼睑和下颌轮廓略有变化。参照 `assets/game/presentation/ui/CampClassSelection.ts` 选人立绘高度，以同一比例展示站姿和坐姿，横屏大小视图中站姿约高 335 像素。离线核对七种视口的全身、上半身、脸型与横屏大小，检查选择、取消和跨视图保留。未上色、未试配背景，未修改正式游戏和工坊。

**颈肩修订 · 2026-12-27。** 用户指出初稿颈部过长、第一次修正又太短。最新稿以两版为参照，尽量保持发型、眉眼、手的着力点和脚底位置，调整 A 至 E 的头部高度及肩线。F 保留俯身时的自然遮挡。各版为独立绘制，局部有细微变化。页面默认显示最新稿，支持逐动作切换三档。已离线验证七种窗口下切换、点选和保留选择。比例与动作均待用户确认。

[修订后的全身](../../output/designs/ui/gambler-gestures-20261227/修订-两排.png) · [脸型核对](../../output/designs/ui/gambler-gestures-20261227/修订-脸型.png) · [B 挽袖](../../output/designs/ui/gambler-gestures-20261227/颈肩对照-B.png) · [E 靠坐](../../output/designs/ui/gambler-gestures-20261227/颈肩对照-E.png)

<a id="battle-vitals-c2"></a>
## 80. 生命条与状态图标 · C2 · 2026-12-27

**The end · 已选用并接入 Web Desktop。** [原生双怪战斗](../../output/playwright/battle-vitals/desk-wounded.png)显示主角格挡和减伤，偷灰鸦带护甲、虚弱和易伤，埋砂蜥只有虚弱。与[初轮](../../output/designs/ui/battle-vitals/comparison.png)和[C 的细调](../../output/designs/ui/battle-vitals/refined.png)分开留档。正式战斗读数来自游戏，未加载试配控件。

**显示与交互。** [无状态](../../output/playwright/battle-vitals/desk-opening.png)时收起状态行。[打出防御](../../output/playwright/battle-vitals/desk-block.png)后格挡从 4 增至 9。[下一回合](../../output/playwright/battle-vitals/desk-next.png)格挡、护甲、虚弱和本回合减伤消失，易伤还剩 1 层。[模拟触屏](../../output/playwright/battle-vitals/phone-tooltip.png)按住查看、松手收起。[低生命](../../output/playwright/battle-vitals/phone-boss.png)时保留 2/64 红线和 5 点格挡。手机为浏览器横屏模拟，未使用实体手机或实体手柄验收。

**验证。** `tools/qa/battle-vitals.cjs` 在关闭存档的独立对局中借助临时测试牌复现状态，检查战斗节点、图集、状态开合、出牌和回合结算。见[原生记录](../../output/playwright/battle-vitals/native.json)与[操作说明](ui/battle-vitals/README.md)。[内容工坊](../../output/playwright/vitals-shipped/workshop-world/battle-vitals.png)使用临时副本验证图集、数字、校验与保存回读。Web Desktop 构建、类型与架构检查、工坊交互和 57 项相关自动化回归均通过。

<a id="lost-chips-20270101"></a>
### 80.1 魔术师亏损筹码 · 2027-01-01

**《The end》 · [选稿记录](art-bible.md#lost-chips-20270101) · Web Desktop 已接入。** [三版对照](../../output/designs/ui/lost-chip-guard-20270101/loss-designs.png)保留独立试配。正式图集逐像素对比仅第 88 号格发生变化。[桌面 1440 × 900](../../output/playwright/lost-chip-status/desktop-details.png)中可用 3 枚、已押 8 枚、亏损 19 枚分列显示。[横屏触摸模拟 844 × 390](../../output/playwright/lost-chip-status/touch-details.png)中可用余额归零，亏损仍可查看。悬停和按住均能显示详情，点击不押注。未在实体手机上验收。

**结算核对 · 2027-01-01 · 止损保险改为新增亏损触发后已复测。** `tools/qa/lost-chip-status.cjs` 使用独立的测试对局。提前开奖提供 6 点格挡。押输 19 枚时升级保险立即给 8 点，合计 14 点，保险进度为 3／4。随后普通守本消耗 16 枚，获得 13 点格挡，合计 27 点。剩余亏损 3 枚，保险进度、可用余额和赌单均不变。[出牌后](../../output/playwright/lost-chip-status/desktop-spent.png) · [节点和读数](../../output/playwright/lost-chip-status/report.json) · [保险工坊牌面](../../output/designs/ui/loss-insurance-20270101/card-prints.png)

**《The end》 · 2027-01-02 · 已验证初始牌组的亏损显示。** `tools/qa/lost-chip-status.cjs` 保留默认牌组，在独立测试局中押输 1 枚，可用筹码为 0。主角血条下单独显示红色散筹和数字 1。[桌面悬停](../../output/playwright/lost-chip-status/starter-desktop-details.png)和[横屏模拟按住](../../output/playwright/lost-chip-status/starter-touch-details.png)都只显示枚数和基础说明，查看前后对局状态一致。带相关牌时仍可查看收益和保险进度，守本将 19 枚扣至 3 枚后图标保留。`tests/magician-readout.test.cjs` 验证亏损用尽时图标隐藏。未在实体手机上测试。

<a id="gambler-wardrobe"></a>
## 81. 青年赌徒 · 穿着与随身特征 · 2026-12-27

**The end · 黑白选稿，未定案。** 本轮沿用[首轮 01](#gambler-lineup-ink) 的脸，暂时用同一正面站姿比较轮廓，最终动作后定。用户允许打破规整的穿着，加入服装以外的元素。以下旧物、肢体与奇幻现象均为造型提案，尚未确定角色经历和玩法。

[选稿页](../../output/designs/ui/gambler-wardrobe-20261227/index.html) · [九套全身](../../output/designs/ui/gambler-wardrobe-20261227/九套-全身.png) · [上半身](../../output/designs/ui/gambler-wardrobe-20261227/九套-近景.png) · [横屏大小](../../output/designs/ui/gambler-wardrobe-20261227/九套-横屏.png) · [六套剪裁](../../output/designs/ui/gambler-wardrobe-20261227/六套-剪裁.png) · [离线包](../../output/designs/ui/gambler-wardrobe-20261227/青年赌徒-造型选稿.zip)

**造型观察。** A 把旧桌毡披上肩，B 露出瓷指关节，C 背负账册。D 的一只袖子为容纳四面骰的瓷臂让开，E 把骰子移到心口，F 的影子在身后支起半件外衣。G 的墨痕沿手臂向上延伸，H 用镂空义足改变小腿轮廓，I 在披布外露出锁骨缝线和裂领。缩小时 F 和 G 的黑色轮廓仍然清晰，B 的材质及 I 的缝线主要在近景可见。S1 至 S6 保留作衣长、袖形与披挂方式对照。独立绘制的各张稿件在颈肩比例和笔触上略有差别。

**检查范围。** 近景取自全身线稿。按 `assets/game/presentation/ui/CampClassSelection.ts` 在 844 × 390 横屏选人页的立绘高度估算，画面中人物约高 335 像素。离线浏览器在七种窗口尺寸下检查两组稿件的全身、上半身和横屏大小，共 42 组布局，另验证放大、切换和跨组选择。对照页可分别选整套与单个细节，选择仅用于并排查看。未上色、未设定最终动作或背景，未改动游戏资源、运行配置和内容工坊。

<a id="gambler-human-wardrobe"></a>
## 82. 青年赌徒 · 穿着与随身物 · 2026-12-27

**The end · J 至 O 六套黑白候选。** 沿用[首轮 01](#gambler-lineup-ink) 的面部方向和临时对照站姿。[上轮](#gambler-wardrobe) 的机械化造型不再沿用。本轮保持自然人体，前三套试穿衣习惯，后三套试随身物件。首轮展示时尚未选定服装与随身物，后续选择见[散局组合](#gambler-afterhours)。未修改游戏、内容工坊、剧情或玩法。

[选稿页](../../output/designs/ui/gambler-human-20261227/index.html) · [六套全身](../../output/designs/ui/gambler-human-20261227/六套-全身.png) · [上半身](../../output/designs/ui/gambler-human-20261227/六套-近景.png) · [横屏大小](../../output/designs/ui/gambler-human-20261227/六套-横屏.png) · [离线包](../../output/designs/ui/gambler-human-20261227/青年赌徒-穿着与随身物.zip)

**观察。** J 把礼服系在腰间，K 让外套从一肩滑下、另一侧仍别着白花，L 用三枚旧钱压住披巾。M 的喜鹊衔着筹码，N 的挎包夹着欠据，O 腰侧带着骰盅和四面骰。N 初稿中挎包遮住手臂，修订稿把包移向身前，两只手都能看清。选稿页以修订稿展示 M 至 O，原稿单独保留。候选各自重绘，面部与衣褶略有出入。

**验证。** 参照 `assets/game/presentation/ui/CampClassSelection.ts` 的横屏高度比例，按 844 × 390 估算，六人均约高 335 像素。K 的滑肩和 M 的鸟在此尺寸仍可辨认，O 的四面骰在近景更清楚。离线浏览器检查七种窗口下的全身、上半身、横屏大小和多选对照。未在引擎中替换立绘。

<a id="gambler-afterhours"></a>
### 散局 · 穿着组合 · 2026-12-27

**用户已选服装构成。** 保留整套 J「散局」，特别是系在腰间的礼服。加入 L 坠着钱币的披巾和 O 腰间的骰盅。角色的脸、自然人体及暂用站姿沿用前稿。具体披巾长度、骰盅挂点、动作、上色、背景和正式接入另审。

[选稿页](../../output/designs/ui/gambler-afterhours-20261227/index.html) · [J 与 J4](../../output/designs/ui/gambler-afterhours-20261227/散局-原稿和组合.png) · [横屏大小](../../output/designs/ui/gambler-afterhours-20261227/散局-横屏大小.png) · [三档长度](../../output/designs/ui/gambler-afterhours-20261227/散局-披巾长度.png) · [单人黑白稿](../../output/designs/ui/gambler-afterhours-20261227/散局-完整组合.png) · [离线包](../../output/designs/ui/gambler-afterhours-20261227/散局-JLO-服装组合.zip)

**试稿观察。** J1、J2、J3 的钱币依次落在肘边、手边和小腿旁。J4 单人稿采用与 L 接近的长披巾，露出衬衫领口，骰盅向外侧提起。与 J 原稿等高对照时，礼服下摆和披巾分列身体两侧。黑白稿分别绘制，发梢和衣褶有细微变化。选稿页在七种窗口尺寸下检查了两组对照、三种观看尺寸和放大选择，横屏模拟人物约高 335 像素。

<a id="vital-motion"></a>
## 83. C 冲击与残影、手牌指向 · 2026-12-27

<a id="impact-numbers"></a>
### 伤害数字 B 错位停留 · 2026-12-27

**The end · 已采用，已接入 Web Desktop。** 以下旧版录像保留血条 C 的原选稿。伤害数字以新版[六场景实机](../../output/designs/ui/impact-numbers/current/approved.mp4)和[连击慢放](../../output/designs/ui/impact-numbers/current/numbers.gif)为准。B 的选择仅涉及浮字。血条保留 C2 和冲击与残影 C。

**验证。** [同帧对照](../../output/designs/ui/impact-numbers/current/compare.mp4)包含 A、B、C。正式版移除试配层后重录普通攻击、两次命中、快速追击、群攻、完全格挡和部分格挡。六段 858 帧逐帧核对，B 的数字内容、位置、缩放、透明度及生命和防御变化与选稿一致。普通攻击只生成数字，未生成 PressureImpact。护甲碎裂时保留盾形反馈，实际扣血显示 −4、−6，不再附加文字。减少动态时合并同一目标的扣血并关闭位移和回弹。核对了桌面与浏览器模拟横屏，未用实体手机。

**编辑与回归。** [工坊预览](../../output/playwright/impact-numbers/approved-studio/workshop-world/damage-numbers.png)与正式战斗共享位移曲线，临时副本已检查调参、预览、保存与回读。构建、类型和架构校验、工坊检查与 58 项相关回归通过。详见[复核方法](ui/impact-numbers/README.md)。

**The end · 已选用并接入 Web Desktop。** [正式录像](../../output/designs/ui/vital-motion/official.mp4)取自无选稿覆盖层的游戏。以《破局》攻击拥有 17 点生命、2 点护甲的偷灰鸦，逐击显示 13、7 点生命。[四版对照](../../output/designs/ui/vital-motion/compare.mp4)和[局部慢放](../../output/designs/ui/vital-motion/detail.mp4)使用同一测试遭遇，核对过出牌前后游戏状态。录像为静音的 60 帧采样。测试按需要临时配牌，不改初始牌组。

**瞄准。** [手牌对照](../../output/designs/ui/vital-motion/aim.png)中，待机、指向空处、指向普通怪、取消瞄准时三张《打击》均显示 6。指向易伤目标时只有当前牌显示 9。点击确认后，生命从 29 降至 20。鼠标拖动和[模拟横屏触控](../../output/playwright/vital-motion/aim-phone-easy.png)均核对过，未使用实体手机或实体手柄。

**验证。** [实机记录](../../output/playwright/vital-motion/report.json)覆盖单怪、双怪、连打、群伤、护甲、部分格挡、击杀、奖励转场和减少动态。[工坊](../../output/playwright/vital-motion-editor/workshop-world/vital-impact.png)核对了动效参数、节奏示意和临时副本的保存回读。构建、类型、架构、内容校验、147 项相关回归与工坊测试通过。未运行完整游戏通关测试。详见[操作说明](ui/vital-motion/README.md)。

<a id="status-motion"></a>
### 状态变化 · 2026-12-27 · B 与 C 已接入

[正式战斗](../../output/designs/ui/status-motion/approved.mp4)与[局部慢放](../../output/designs/ui/status-motion/close.mp4)展示易伤与虚弱、战士力量、《破局》双击。三组共 970 帧。按相同出牌与遭遇比对选稿，逐帧战斗数值和起止状态相同。入场、换位、叠加、减层和退场沿用 B 的曲线。两次命中之间施加的易伤只响应第二击。实际触发时用 C 的断剑摆动、裂盾张合与力量上提。此前的 [四版对照](../../output/designs/ui/status-motion/compare.mp4)仅作留档。

[工坊状态页](../../output/playwright/status-motion-studio/workshop-world/status-motion.png)共用游戏的状态图集和曲线。检查了临时副本调参、预览、保存与回读。正式导出通过 164 项相关测试、工坊测试、状态提示和快速连打复核。浏览器独立存档下，桌面和模拟横屏读档不重播入场。打击命中已有易伤的目标后，裂盾张开 17 帧，另一只怪保持静止。减少动态时分片为 0。未在实体手机验证。详见[复核方法](ui/status-motion/README.md)。

<a id="healing-fx"></a>
### 战斗生命回复 · 2026-12-28 · A 血色回流＋C 轻脉动已接入

[正式构建原速](../../output/designs/ui/healing-fx/live.mp4)　·　[局部半速](../../output/designs/ui/healing-fx/live.gif)　·　[原始 A / 正式版 / 原始 C](../../output/designs/ui/healing-fx/release-compare.mp4)　·　[工坊编辑](../../output/designs/ui/healing-fx/authoring.png)　·　[复核方法](ui/healing-fx/README.md)

- 战士对巨钟铸师，试打样本关闭存档并临时设置伤势、发入两张已有牌。《急救》和《龙血》按游戏规则结算，生命依次为 43、46、56，上限 64。188 帧实测保留 A 的填充进度及数字放大，C 的纵向增幅由 57% 降至 19%。人物十字与回复浮字已退出正式战斗。
- 用独立存档从正式游戏入口验证普通回复、接近满血、间隔 8 帧连续出牌和减少动态。62 点生命时《龙血》实际只回 2 点。每组最终存档均与独立运行战斗规则的结果一致，结束后无残留。覆盖桌面与浏览器模拟手机横屏，未测试实体手机。工坊已通过参数编辑、预览、保存与回读。

<a id="guard-fx"></a>
### 玩家格挡 · 2026-12-28 · B 锻成已选，已接入

[当前构建实机](../../output/designs/ui/guard-fx/live.mp4)　·　[半速局部](../../output/designs/ui/guard-fx/guard.gif)　·　[四分之一速](../../output/designs/ui/guard-fx/guard-slow.mp4)　·　[选稿同屏](../../output/designs/ui/guard-fx/compare.mp4)　·　[复核方法](ui/guard-fx/README.md)

- 同一场战斗的 A 聚合、B 锻成、C 掠光均以用户提供的玩家盾形为准。选中 B。盾片取自当前 HUD 的 `guard` 帧，合拢后直接显示原盾。叠加保持完整轮廓，检查两位数仍在最上层。原位碎裂只在格挡被击尽时出现，回合自然清空不碎裂。
- 首轮选稿与同基线接入版的 424 帧逐帧比较，命中、储存状态、格挡变化与人物动作一致。当前分支已重新导出，采用当前巨钟铸师数值，第一回合格挡 0 → 5 → 10 → 8，回合交替清空。第二回合格挡 5 → 1 → 0，生命 64 → 61。
- 两个职业的快速连出、带格挡读档和减少动态经原生浏览器导出复核，结算结果与独立执行规则一致。工坊「动效与交互 → 格挡锻成」已验证调整、预览、保存及回读。覆盖桌面和浏览器模拟手机横屏，未在实体手机上验收。

<a id="defeat-results"></a>
### 战败与返营 · 2026-12-28 · B 已接入

[满载实机录像](../../output/designs/ui/defeat-results/native/stack-and-inspect.mp4) · [叠放](../../output/designs/ui/defeat-results/native/full-piles.jpg) · [展开](../../output/designs/ui/defeat-results/native/full-lost.jpg) · [读档恢复](../../output/designs/ui/defeat-results/native/full-restored.jpg) · [查看操作](../../output/designs/ui/defeat-results/native/checks.json)

用每张负重为 1 的物资填满两个区域，核对带回 10 张、遗失 30 张。桌面与横屏触控模拟从第一张滚到第 30 张，打开大图再返回时保留滚动位置。检查单侧、空背包和小数量。通过隔离浏览器存档核对重载及返营后仓库数量。实体手机未验收。

<a id="card-browser-page"></a>
### 全屏看牌 · 2026-12-28 · 正式游戏已接入

[开局牌组](../../output/playwright/card-scroll/deck.jpg) · [地图入口](../../output/playwright/card-scroll/map-start.jpg) · [横屏模拟](../../output/playwright/card-scroll/touch-deck.jpg) · [牌组详情](../../output/playwright/card-scroll/deck-reader.jpg) · [营火](../../output/playwright/card-scroll/fire-start.jpg) · [仓库](../../output/playwright/card-scroll/warehouse-start.jpg) · [物资卡](../../output/playwright/card-scroll/deck-supplies.jpg)

牌组、牌堆、战败物资、营火升级、仓库物资和战斗内选牌均由 `CardBrowserPage` 创建页面。复核标题、张数和返回键的锚点，检查筛选和排序，验证滚动至末张并返回后位置不变。战斗内选牌预留确认位置。回归入口为 `tools/qa/card-scroll.cjs`、`tests/panel-layout.test.cjs` 和 `docs/designs/ui/defeat-results/native.cjs`。

[抽牌堆](../../output/playwright/card-scroll/draw-start.jpg) · [弃牌堆](../../output/playwright/card-scroll/discard-start.jpg) · [单牌](../../output/playwright/card-scroll/draw-read.jpg) · [关闭后恢复战斗](../../output/playwright/card-scroll/draw-closed.jpg)。以前三个页面只共享网格，抽弃牌堆还受旧石板尺寸限制。现在 `CardBrowserPage.ts` 统一处理战场遮罩、标题与张数、返回按钮、网格和大图。按 1440 × 900 的参照检查五列卡面、左上返回、右上张数及滚动条。核对长列表读牌返回、再次打开、空牌堆、关闭后战场复原和横屏触控模拟。

[共用看牌复核](../../output/playwright/card-scroll/report.json) · [牌组](../../output/playwright/card-scroll/deck-start.jpg) · [抽牌堆](../../output/playwright/card-scroll/draw-bottom.jpg) · [弃牌堆](../../output/playwright/card-scroll/discard-bottom.jpg) · [战斗选牌](../../output/playwright/card-scroll/choice-selected.jpg) · [营火](../../output/playwright/card-scroll/fire-bottom.jpg) · [营地仓库](../../output/playwright/card-scroll/warehouse-start.jpg)。脚本 `tools/qa/card-scroll.cjs` 使用隔离样例和真实滚轮，分别验证到底、选择和返回。

#### 三版试稿留档

The end · [同步回放](../../output/designs/ui/defeat-results/comparison.mp4) · [同帧对照](../../output/designs/ui/defeat-results/board.jpg) · [复核记录](../../output/designs/ui/defeat-results/checks.json) · [运行方法](ui/defeat-results/README.md)。A 居中显示件数，指向一行可读物资名。B 保留入库物资牌，让遗失的牌下沉。C 在左侧列明细，右侧保留战场与敌人。以相同回合、相同物资和致命攻击比较，原版与三版返营后的存档状态一致。鼠标和横屏触控模拟均可返营，另查空背包与减少动态。随后选定 B，原版和 A、C 只保留作比较。

<a id="victory-claim"></a>
### 战利品领取栏和 A5 选牌 · 2026-12-28

The end · 已选并接入 A 细线清单和 A5 暗幕柔焦。[正式实机录像](../../output/designs/ui/victory-rewards/claim/live/loot.mp4) · [领取栏悬停](../../output/designs/ui/victory-rewards/claim/live/A-list-hover.jpg) · [领取后](../../output/designs/ui/victory-rewards/claim/live/A-remaining.jpg) · [横屏模拟](../../output/designs/ui/victory-rewards/claim/live/At-initial.jpg) · [正式版复核](../../output/designs/ui/victory-rewards/claim/live/checks.json)

选稿留档[三版局部](../../output/designs/ui/victory-rewards/claim/choices.jpg) · [同步回放](../../output/designs/ui/victory-rewards/claim/comparison.mp4) · [悬停](../../output/designs/ui/victory-rewards/claim/A-hover.jpg) · [交互记录](../../output/designs/ui/victory-rewards/claim/checks.json) · [复核方法](ui/victory-rewards/README.md)

对照林间空地最后一击到领取第一项后，每版 377 帧。检查战场时钟连续、无标题矩形光斑、无物资入账浮字、悬停与选择分开，收起只隐藏奖励，离开释放背景模糊。鼠标和浏览器横屏触控模拟分别核对三版，旧版确认弹窗已撤除。复核「继续」或「略过」直接回地图，再点当前节点领取剩余项。存档按两种领取顺序分别回读，已领取项目不会重发。相关代码见 `VictoryScreen.ts`、`RewardFocus.ts` 和 `tests/victory-rewards.test.cjs`。正式版由 `VictoryControls.ts` 绘制分隔线与行内反馈，`VictoryMotion.ts` 向工坊和游戏提供同一套布局。复核单行时上下两线收拢、鼠标悬停时行宽不变、选牌后返回及收起再展开。实体手机未验收。

<a id="victory-rewards-contrast"></a>
### 奖励选牌压暗与悬停 · 2026-12-28 · 三版隔离试稿

[三版回放](../../output/designs/ui/victory-rewards/contrast/comparison.mp4) · [A5 鼠标悬停](../../output/designs/ui/victory-rewards/contrast/A5-mouse-hover.jpg) · [复核步骤](ui/victory-rewards/README.md)

The end · 星辉高台林间空地。原 A 与 A4、A5、A6 各 388 帧，核对同一场战斗、相同奖励及结算、微风连续播放。三版共用一套悬停反馈，逐张聚焦及移开后检查牌的尺寸、位置和不透明度，确认悬停不改变所选牌或牌组。触控使用浏览器模拟，未作实体设备性能验收。

<a id="victory-rewards-focus"></a>
### 战斗奖励背景模糊 · 2026-12-28 · A 版独立试稿

[三档同步回放](../../output/designs/ui/victory-rewards/focus/comparison.mp4) · [选牌画面](../../output/designs/ui/victory-rewards/focus/A2-selected.jpg) · [收起奖励](../../output/designs/ui/victory-rewards/focus/A2-mouse-closed.jpg) · [复核方法](ui/victory-rewards/README.md)

The end · 林间空地。A1、A2、A3 只改变背景模糊程度。未增加选中聚光、标题提亮或地面反光。原 A 和三档录屏各 250 帧，确认奖励、操作与结算时序一致，原微风实例和时间连续。A2 用桌面鼠标和模拟横屏触控核对收起、返回、查看牌组、查看背包以及领取或略过后回到地图。未验收实体设备性能。

<a id="victory-rewards"></a>
### 战斗胜利和战后奖励 · 2026-12-28 · A 版精简试稿

[A 金线落定](../../output/designs/ui/victory-rewards/A.mp4)保留两侧细金线和三张牌并排陈列。标题两端和按钮去掉装饰菱形，隐藏物资袋和增加数量，保留顶部牌组与背包入口。A 版不创建入场金屑和物资提示节点，选牌标记只留细金线。

[三版同步录像](../../output/designs/ui/victory-rewards/comparison.mp4) · [复核步骤](ui/victory-rewards/README.md) · [收起奖励](../../output/designs/ui/victory-rewards/B-mouse-closed.jpg) · [查看牌组](../../output/designs/ui/victory-rewards/B-mouse-deck.jpg) · [查看背包](../../output/designs/ui/victory-rewards/B-mouse-inventory.jpg)

The end · Pink/Cocos Web Desktop 隔离试打。林间空地，种子 2。每版 250 帧，60 Hz。原版和三版的战斗结果、奖励顺序和选择时刻一致，战场微风实例未切换，时钟持续推进。三版均已用鼠标和浏览器模拟横屏触控核对收起、返回、保留选择、牌组和背包、领取或略过战斗牌、领取物资卡及回地图。未改正式游戏。

<a id="turn-banner-live"></a>
### 回合交替 · 2026-12-28 · B 细线题签已确认并接入

玩家和敌方题签均已移除两侧菱形。正式版与工坊共用渐细线形，188 帧交接时序保持一致。

[正式版录像](../../output/designs/ui/turn-banner/live/battle.mp4) · [题签动图](../../output/designs/ui/turn-banner/live/banner.gif) · [帧对照](../../output/designs/ui/turn-banner/live/capture.json) · [读档及操作核对](../../output/designs/ui/turn-banner/live/native-checks.json)

- The end · 正式 Web Desktop 导出，未加载试稿脚本。种子 17 的双怪战斗中，188 帧逐帧比较了 B 稿与正式版的提示阶段、位置、可见透明度、回合文案、敌人动作、双剑交锋、手牌状态及结束回合按钮。第 20 帧敌方提示与弃牌同时开始，第 56 帧收起，第 98 帧出现玩家提示并解锁操作，第 144 帧题签收起。战斗首末状态一致。
- 桌面鼠标和 844 × 390 模拟横屏触控各连续交替两次。另在隔离存档核对第 2 回合读档、连续打出两张防御和减少动态。工坊参数保存、预览与回读通过。尚未验证实体手机以及中央掷骰演出与题签同时播放的效果。

<a id="turn-banner"></a>
### 回合交替 · 2026-12-28 · 首轮选稿记录

[00 与 A、B、C 同屏](../../output/designs/ui/turn-banner/comparison.mp4) · [完整战场示例](../../output/designs/ui/turn-banner/full.jpg) · [核对方法](ui/turn-banner/README.md)

- The end · Pink/Cocos Web Desktop，种子 17，偷灰鸦、埋砂蜥。比较无提示、纯文字、细线题签和帷幕暗影。候选仅在独立评审页面运行，未更改正式战斗。
- 四版各 188 帧，按 60 Hz 采样。逐帧比对生命、行动顺序、D1 剑角、手牌状态和按钮是否可用。第 20 帧弃牌并提示敌方，第 56 帧已收起，第 60 帧首只起手。第 87 帧第二击命中，第 98 帧解锁操作并抽牌，玩家提示同步出现。第 145 帧抽牌结束，提示已收起。
- 桌面与浏览器模拟横屏切换、逐帧定位和 B 版连续两回合试打通过。未验证实体手机和屏幕中央掷骰演出同时播放的情况。

<a id="intent-clash-live"></a>
### 双剑交锋 D1 轻碰 · 2026-12-28 · 已确认并接入

[正式战斗](../../output/designs/ui/enemy-turn-intent/live/battle.mp4) · [四分之一速](../../output/designs/ui/enemy-turn-intent/live/slow.mp4) · [刃口特写](../../output/designs/ui/enemy-turn-intent/live/clash.gif) · [验证记录](../../output/designs/ui/enemy-turn-intent/live/checks.json)

- The end · Pink/Cocos Web Desktop 正式导出。普通攻击、重击、连击统一用 D1。偷灰鸦和埋砂蜥分别在第 64、83 帧命中。157 帧核对了已选试稿和正式版的可见剑角、透明度、伤害数字位置及尺寸、敌人位移、生命和回合时序。旧意图收起后不会闪出上一只敌人的临时零值。
- 巨钟铸师连续三轮显示 2、4×2、21，每次行动各交锋一次。完全格挡时生命未减少。桌面和模拟横屏下核对复位，减少动态时跳过双剑动作，实际伤害不变。工坊验证了图集、动效预览和参数保存回读。未在实体手机上验收。复核入口见[说明](ui/enemy-turn-intent/README.md)。

<a id="enemy-blade-clash"></a>
### 攻击意图双剑交锋 · 2026-12-28 · 试稿，未定版

[原版与三档交锋特写](../../output/designs/ui/enemy-turn-intent/clash/close.gif) · [原速战场](../../output/designs/ui/enemy-turn-intent/clash/comparison.mp4) · [重录方法](ui/enemy-turn-intent/README.md)

- The end · 04A 原有双剑分开运动，D1、D2、D3 逐档增加开合角、回弹幅度与碰撞亮点。每次挥剑的前一帧两刃尚未相交，交锋帧与两次扣血分别对齐在第 64、83 帧。图标的活动范围保持在伤害数字左侧，数字的位置与尺寸不随双剑变化。
- 原版与三个版本的首末状态、行动次序和逐帧生命值一致。浏览器桌面与模拟横屏触控使用 D2 连过两轮，确认操作恢复且下一轮意图大小正常。正式游戏未改动，未测试实体手机。

<a id="enemy-turn-intent"></a>
### 双怪行动意图 · 2026-12-28 · 三版隔离试配，未接入正式游戏

[原版与 A、B、C 同屏](../../output/designs/ui/enemy-turn-intent/comparison.mp4) · [四分之一速](../../output/designs/ui/enemy-turn-intent/slow.mp4) · [复核方法](ui/enemy-turn-intent/README.md)

- The end · Pink/Cocos Web Desktop。种子 17，偷灰鸦、埋砂蜥。原版在第 75 至 93 帧显示上一只的临时零值。三个候选都在命中后收起已用意图，分别比较原位提亮、随出手落下、压暗另一只。正式选择待定。
- 四次录制各 157 帧，按 60 Hz 推进。两次命中同在第 64、83 帧，生命 64 → 61 → 59。逐帧核对敌人位移、输入锁定和真实意图值，比较首末游戏状态及新回合数字、阴影的实际变换。桌面和浏览器模拟手机横屏均核对暂停切换、逐帧查看与 B 版连续两回合。未测实体手机。

<a id="untargeted-drag"></a>
### 非指向牌上拖与松手 · 2026-12-28 · 已接入，手感待玩家确认

[《防御》同轨迹实机对照](../../output/designs/ui/untargeted-drag/drag-comparison.mp4) · [鼠标](../../output/designs/ui/untargeted-drag/desktop.json) · [横屏模拟触控](../../output/designs/ui/untargeted-drag/touch.json) · [模拟手柄](../../output/designs/ui/untargeted-drag/pad.json)

- The end · Pink/Cocos Web Desktop，种子 17，巨钟铸师，关闭存档。左右各为一次游戏录制，指针位置和操作提示仅叠加在对照视频中。按 60 Hz 推进，30 fps 采样。向右急停时最大倾角由 11° 降至约 4.53°，反向摆幅由 1.63° 降至 0.31°。两版拖回起点均取消。
- 1440 × 900 下，从距底部 100 像素上拖 90 像素，松手时牌顶已过战场下沿。旧版退回，新版扣 1 体力、获得 5 格挡。单击、连续轻点、横划、拖回及松在操作按钮上均未消耗卡牌。另查低位起拖、体力不足、点选和拖动瞄准、手柄确认、减少动态。触控为 844 × 390 横屏模拟，未测实体手机。
- 出牌用松手时相对按下点的净上移量和直立牌顶判断。指针仍在战场下方时，横向位移超过上移量的两倍即取消。参数来自 `assets/config/presentation/motion.json`，输入、判定与控件避让分别见 `CardInteraction.ts`、`CardMotionCurves.ts`、`TideBattleLayout.ts`。复核入口为 `tools/qa/battle-hand.cjs` 和 `tools/qa/battle-vitals.cjs`。后者单独设置护甲和濒危生命测试条件，仅验证界面显示与操作。

<a id="multi-strike"></a>
### 玩家主动攻击与 X 段斩击 · 2026-12-28 · 已接入，等速快切待视觉确认

[3、5、8 段原速同屏](../../output/designs/ui/multi-strike/grid.mp4)　·　[半速](../../output/designs/ui/multi-strike/series.gif)　·　[调整前后](../../output/designs/ui/multi-strike/pace.mp4)　·　[完整战场](../../output/designs/ui/multi-strike/compare.mp4)　·　[复核方法](ui/multi-strike/README.md)

- 试演使用战士和魔术师各自的攻击牌。战斗关闭存档，临时加入已有卡牌。魔术师用《满轮清算》对巨钟铸师，预设此前满轮次数，由原生规则生成段数，未增加新的 X 费规则。
- 首稿第二刀开始沿用双斩的留锋与末击延时，用户指出只有第一刀快。修订后 3、5、8 段录制均以 5 帧为间隔。8 段样本在第 30、35、40、45、50、55、60、65 帧命中，八刀展开用时相同。12 段按连击总时长上限压缩。战士《三连拳》使用三道刀光，沿用一次总伤害结算。
- 桌面与浏览器模拟手机横屏验证了九个完整战场片段、滑杆和实机出牌。试打台支持选择 1～26 段。26 段样本结束时余 2 点生命，同时可见刀光峰值为 2。减少动态时未出现刀光，伤害仍按规则结算。未测试实体手机。

<a id="breakthrough-fx"></a>
### 《破局》双斩 · 2026-12-28 · B 轻重关系＋C 部分交叉已接入

[原速实机](../../output/designs/ui/breakthrough-fx/live.mp4)　·　[局部半速](../../output/designs/ui/breakthrough-fx/live.gif)　·　[四分之一速](../../output/designs/ui/breakthrough-fx/live-slow.mp4)　·　[B / 合并版 / C](../../output/designs/ui/breakthrough-fx/bc-compare.mp4)　·　[复核方法](ui/breakthrough-fx/README.md)

- 两次接触的设计间隔为 160 毫秒。在每秒 60 帧的两份录像中，首击与次击相隔 10 帧，实际可见刃线相交 3 帧。以首击落点为共同参考，刀刃中心各自在受击点的小圆内变化。两次数字可辨，次击先于飞牌经过刀尾。
- 巨钟铸师的生命从 158 到 152 再到 146。薄壳螺样本先使用《打击》，留下 2 点护甲，《破局》分别扣去 4 和 6 点生命。首击显示易伤，次击触发图标。两场的生命、体力、手牌与出牌前后状态均对照现行选稿基线。
- 原生入口通过普通版、升级版双目标、首击被完全吸收、首击致命、减少动态和快速接《打击》六组隔离存档检查，结果与独立战斗规则一致。工坊预览及编辑回读已复核。覆盖桌面和浏览器模拟手机横屏，未测试实体手机。

<a id="strike-fx"></a>
### 《打击》象牙刀光 · 2026-12-27 · 01B 疾切已接入，圆内落点待视觉确认

[六刀原速](../../output/designs/ui/strike-fx/series-live.mp4)　·　[四分之一速](../../output/designs/ui/strike-fx/details.mp4)　·　[同帧六刀](../../output/designs/ui/strike-fx/series.jpg)　·　[完整战场](../../output/designs/ui/strike-fx/approved.mp4)　·　[复核方法](ui/strike-fx/README.md)

- 观察刀刃完全展开时的中点。以怪物受击点为圆心，中心在小圆内变化。圆的半径设为目标基准尺寸的 6%，这是本次实装值，可在工坊调整。巨钟铸师的连续六刀跨两个回合，中点距受击点约 5.77～13.92 个设计像素，均在半径 13.92 的圆内。刀尖和尾锋可以伸出圆外，画面不绘制定位圆。
- 使用 Web Desktop 真实出牌录像。六刀演示仅在关闭存档的样本内补入两张临时《打击》。偷灰鸦、埋砂蜥及快速连续两刀沿用原手牌，逐帧核对 268 帧的角色姿态、选敌区域、血条、浮字和输入状态，与选定的试演一致。快速出牌时旧牌仍会经过目标，刀光位于飞牌上方。
- 独立读档核对魔术师、战士、升级牌、其他攻击及减少动态。命中时刻与刀光出现时刻一致，收尾无残留，三组最终存档与纯规则执行一致。桌面及浏览器模拟手机横屏已检查，未在实体手机验收。本次没有改动伤害、音效或怪物受击动作。

<a id="gambler-humanoid-ink"></a>
## 84. 魔术师 · 类人赌徒线稿 · 2026-12-27

**The end · 造型方向已更新，三套线稿待选。** 用户认为[人类赌徒的组合稿](#gambler-afterhours)和游戏仍有违和感，提出试面具或头套，最后指定类人身架并先看线稿。A 偏面把四面骰斜放在一只眼睛上方，保留腰间礼服和骰盅。B 盅客以倒扣的骰盅遮脸，身体重心低，手托四面骰。C 长耳用头套的两道折角拉开轮廓，披巾下坠三枚钱币。三者均为原创的双足类人候选，职业和规则不变。

[三套线稿](../../output/designs/ui/gambler-fit-20261227/赌徒-三套类人线稿.png) · [黑白选稿页](../../output/designs/ui/gambler-fit-20261227/index.html) · [头部对照](../../output/designs/ui/gambler-fit-20261227/线稿-头部对照.png) · [离线包](../../output/designs/ui/gambler-fit-20261227/魔术师-三套类人线稿.zip)

**线稿检查。** 全身、头部和缩小对照来自同一张 1536 × 1024 白底黑线图。绘制范围没有触及画布边缘。离线选稿页在七种窗口尺寸下检查了三种视图、头身分选、切换与取消。线稿重绘了眼部与手指，和此前的试色有局部差别。

**前一阶段的试放。** 在用户要求先看线稿前，曾在关闭存档的 Web Desktop 导出中，进入 `assets/game/presentation/ui/CampClassSelection.ts` 对应选人页，临时试配三种造型的初次试色、头像和独立的星辉高台牌桌夜景，另留中性底色对照。1440 × 900 桌面与 844 × 390 横屏模拟均已返回营地并核对状态。候选选色、场景、动作和角色均未定稿，未改动运行资源或内容工坊。

<a id="gambler-inspiration"></a>
## 85. 蒙面赌徒 · 原画与实物参考 · 2026-12-27

**The end · 灵感研究，未选稿。** 延续[前三套线稿](#gambler-humanoid-ink)的类人身架。这次把问题放在「对手能看见什么，玩家还能看见什么」。[Mega Crit 的美术手记](https://www.megacrit.com/news/2024-10-02-neowsletter-issue-2/)提到小尺寸下的站姿、动作和表情容易被误读。[静默猎手早期探索](https://www.megacrit.com/images/the_silent_concepts_cropped.png)和[铁甲战士草稿](https://www.megacrit.com/images/ironclad_evolution.jpg)用于观察头部遮挡、衣物体量和重心。人物设计独立绘制，未将外部游戏原画导入项目。

选稿材料包括[新旧线稿与参考页](../../output/designs/ui/gambler-inspiration-20261227/index.html)、[全身](../../output/designs/ui/gambler-inspiration-20261227/新稿-全身.png)、[手势](../../output/designs/ui/gambler-inspiration-20261227/新稿-手势.png)和[白底原图](../../output/designs/ui/gambler-inspiration-20261227/赌徒-三个秘密-黑白研究.png)。

- **D 藏筹。** 看[拉图尔画中左下方的手](https://collections.louvre.fr/ark:/53355/cl010066276)。角色回头望向对方，筹码却藏在腰后。缩小时指尖和筹码仍需拉开。
- **E 空衣。** [隆吉的威尼斯赌厅](https://www.fondazionezani.com/en/house-museum/works/venetian-ridotto/)里有戴面具的赌客，[梅森瓷塑](https://www.metmuseum.org/art/collection/search/203075)以宽袍遮住身体。试稿用斜披巾遮去一侧轮廓，手搭在骰盅上，领子里露出两道眼神。
- **F 露隙。** 参考[能面表演中的俯仰](https://www.the-noh.com/en/world/mask.html)与[Kawai 等人的面具投影对照](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0071389)。试稿让他用手指压住面具的开口，从缝隙里露出一只眼睛。赌注越高越难掩饰情绪是表演设想，未确定任何触发或玩法。

**检查范围。** 前后两组线稿共六个候选。七种窗口下验证全身、头部、手势、缩小视图与跨组选择。线稿和交互可离线使用，外部参考需联网，保留原站链接。未改变正式服装、角色配置或 `assets/game/presentation/ui/CampClassSelection.ts`。

<a id="gambler-d-f"></a>
## 86. 蒙面赌徒 · 藏筹与双片面具 · 2026-12-27

**The end · 身形和面具组合已选，眼位待看。** 用户选择[第二轮线稿](#gambler-inspiration)中 D「藏筹」的身形与气质，搭配 F「露隙」的双片面具。此轮以 D 的站姿比较，保留侧身回望、细长四肢和腰后藏筹的手，面具只露一只眼睛。具体动作、神情、开合和配色均未定稿。

[眼位对照](../../output/designs/ui/gambler-df-20261227/眼位前后.png) · [前移版](../../output/designs/ui/gambler-df-20261227/藏筹-眼位前移.png) · [D、F 与组合](../../output/designs/ui/gambler-df-20261227/组合对照.png) · [选稿页](../../output/designs/ui/gambler-df-20261227/index.html) · [离线包](../../output/designs/ui/gambler-df-20261227/藏筹-面具与眼位对照.zip)

**眼位调整。** 结合用户当时正在看的面具近景，将「研究可以再往前面放一点」暂按眼睛沿斜缝向前移处理。对比两张 1024 × 1536 全身图，以眼白像素重心估算，眼睛向画面左侧移动约 20 像素、向下约 16 像素。局部眼缝略宽，衣褶有少量变化。眼位近景直接放大全身原图。另绘的开合探索仅比较表情，其眼位有偏差，未用于此处对照。

**检查。** 六种窗口下核对头部、全身、缩小和 D 与 F 原稿对照的显示范围，验证放大切换和选稿操作。未修改 `assets/game/presentation/ui/CampClassSelection.ts`、游戏素材或工坊配置。

<a id="gambler-mask-study"></a>
## 87. 蒙面赌徒 · 三种面具轮廓 · 2026-12-27

**The end · 试画，未选稿。** 用户提出重新设计面具。保留 D「藏筹」的身形、回望与腰后筹码，以 [F 双片面具](#gambler-d-f)作为对照。新稿放开面部覆盖范围、分片和眼睛数量。旧稿尚未撤下。当前绘制要求见[文字稿](magician-character-brief.md)。

[选稿页](../../output/designs/ui/gambler-mask-20261227/index.html) · [面具与旧稿](../../output/designs/ui/gambler-mask-20261227/面具-含原稿.png) · [全身与旧稿](../../output/designs/ui/gambler-mask-20261227/全身-含原稿.png) · [小尺寸对比](../../output/designs/ui/gambler-mask-20261227/横屏-含原稿.png) · [Gemini 资料包](../../output/designs/ui/gambler-mask-20261227/Gemini-面具重设计资料.zip) · [含提示词的线稿包](../../output/designs/ui/gambler-mask-20261227/藏筹-面具线稿及选稿页.zip)

**造型观察。** M1「缺月」从白瓷边缘挖去一大段圆弧，缩小时缺口仍然醒目。M2「错面」用两张错开的假面把表情分成两层，前面眼缝收窄，后面的一只眼在观察对手。M3「悬面」用兜帽里的黑影托住横向半面具，侧边垂一枚小钱，缩小时钱饰较弱。三款均为造型提案，不增加剧情或玩法。

**检查范围。** 头肩和全身分别绘制，线条和细部略有区别。按 `assets/game/presentation/ui/CampClassSelection.ts` 的比例估算，844 × 390 窗口中立绘框高约 335 像素，去白边后的人物约高 318 至 319 像素。离线检查七种窗口、三种视图和是否并排显示原稿共 42 种布局，以及多选、取消和复制选择。未替换游戏和工坊中的资源。

<a id="gambler-split-hair"></a>
## 88. 蒙面赌徒 · 黑白分脸与发量 · 2026-12-29

**The end · 试稿，未定案。** 本轮依据用户新发的三人线稿，目标为右侧黑白分脸款。保留两眼的反色关系、纵向面具边界、回望姿态与翻领。短侧分贴近头型，蓬松卷发在头顶和两侧形成弧线。用户接着要求增加发量，丰发版加高发顶，增加额发、鬓角和后颈的卷曲层次，保留黑发与黑色面具之间的白线。

[发量前后](../../output/designs/ui/gambler-split-hair-20261227/发量前后.png) · [丰发原图](../../output/designs/ui/gambler-split-hair-20261227/黑白分脸-丰发.png) · [选稿页](../../output/designs/ui/gambler-split-hair-20261227/index.html) · [线稿与绘制提示词](../../output/designs/ui/gambler-split-hair-20261227/黑白分脸-发量试稿.zip)

**检查范围。** 每版均为独立绘制，前两款的轮廓和衣褶有细微差异。对照页只展示第三款，五种窗口下检查加厚前后、三种发量及原稿对照。未替换 `assets/game/presentation/ui/CampClassSelection.ts`、游戏或工坊资源。

**发型对照 · 2026-12-29。** 用户希望在黑白分脸款上换发型。A 高束碎尾、B 斜分直发、C 乱短发保留相同面具分界和回望方向。另把 C 放回三人图右侧试配，保留上一轮蓬松卷发供对照。头肩线稿独立绘制，眼角和翻领线条略有差别。用户认可 C 乱短发，黑白分脸面具和全身造型仍待评审。见[对照页](../../output/designs/ui/gambler-split-hair-20261227/发型对照.html)、[三款与卷发](../../output/designs/ui/gambler-split-hair-20261227/卷发与三款新发型.png)、[原构图试配](../../output/designs/ui/gambler-split-hair-20261227/黑白分脸-乱短发.png)和[线稿与提示词](../../output/designs/ui/gambler-split-hair-20261227/黑白分脸-新发型线稿.zip)。

<a id="gambler-combined-c-d"></a>
## 89. 蒙面赌徒 · 乱短发与藏筹的全身试配 · 2026-12-29

**The end · 黑白线稿，组合待评审。** 将[头肩稿 C 乱短发](#gambler-split-hair)和试选的黑白分脸面具放回 [D 藏筹](#gambler-d-f)的回望姿态。01 的下巴紧贴翻领，02 稍微抬起下巴、放低领口，留出一小段颈部。两张独立绘制，轮廓和衣褶有少量差别。只比较整身造型，没有上色、试配背景或改动游戏与工坊资源。

[01 贴领](../../output/designs/ui/gambler-combination-20261229/藏筹-乱短发与黑白面具.png) · [02 颈肩留白](../../output/designs/ui/gambler-combination-20261229/藏筹-颈肩留白.png) · [综合预览](../../output/designs/ui/gambler-combination-20261229/藏筹-02综合预览.png) · [对照页](../../output/designs/ui/gambler-combination-20261229/index.html) · [全身与原稿](../../output/designs/ui/gambler-combination-20261229/全身-含原稿.png) · [离线包](../../output/designs/ui/gambler-combination-20261229/藏筹-乱短发全身线稿.zip)

**尺寸与观察。** 按 `assets/game/presentation/ui/CampClassSelection.ts` 和 `assets/prefabs/screens/CampClassScreen.prefab` 在 844 × 390 横屏下的布局，白底线稿的立绘框约高 335 像素，实际人物约高 319 像素，方形头像约 49 像素。02 能分清下巴与肩线。当前头像裁切框在 1024 × 1536 原图中为 (266, 20, 492, 492)，最高的发梢距上边仅约 1 个原图像素。另试 (303, 0, 352, 352)，让脸在头像里占更大面积并留出发顶空隙。试裁仅供比较。

**核对。** 七种窗口尺寸下检查全身、颈肩和选人尺寸三种视图及原稿切换，共 42 种布局。另查 02 预览中的两种裁切。尺寸模拟使用原线稿，未作为引擎实装或用户认可的证据。

<a id="gambler-proportions"></a>
## 90. 蒙面赌徒 · 头身比例与黑白分布 · 2026-12-29

**The end · E 版头身比例已选。** 用户认为[上轮 02](#gambler-combined-c-d)头偏大，与身体不太搭配。在本轮比较中，用户认为 E 版最符合预期。沿用 C 乱短发、试配的黑白分脸面具以及藏筹回望姿势。A 单独收小头部。B 缩头幅度较小，同时放宽肩背。C 在 B 的领带、腰部、内衬和鞋面加黑。D 和 E 延续 C 的衣装，再比较不同头部大小。以上字母仅对应这一轮的稿件。

[改前改后](../../output/designs/ui/gambler-proportions-20261229/全身-改前改后.png) · [三档比例](../../output/designs/ui/gambler-proportions-20261229/全身-三档比例.png) · [黑白对照](../../output/designs/ui/gambler-proportions-20261229/全身-黑白对照.png) · [E 综合预览](../../output/designs/ui/gambler-proportions-20261229/藏筹-E综合预览.png) · [选稿页](../../output/designs/ui/gambler-proportions-20261229/index.html) · [线稿与提示词](../../output/designs/ui/gambler-proportions-20261229/藏筹-头身比例与黑白线稿.zip)

**观察和测量。** 均以 1024 × 1536 原画布为准，头发外缘最宽处在原稿、C、E、D 中分别约为 280、256、220、190 像素。E 比原稿窄约 21%，肩线稍宽，领带与内衬的黑色在视觉上呼应面具。各版单独绘制，衣纹、颈肩与手指轮廓略有不同。全身对照等比例显示，鞋底高度在原图中相差不超过 1 像素。

**预览检查。** 选稿页按 `assets/game/presentation/ui/CampClassSelection.ts` 和 `assets/prefabs/screens/CampClassScreen.prefab` 估算 844 × 390 下的显示尺寸，立绘框高约 335 像素，原稿与 E 版人物分别约高 319 和 306 像素。E 版头像另试了更紧的取景。离线核对七种窗口、四组对照、三种尺寸和选稿操作。未确定最终造型和配色，未替换游戏或工坊资源。

**衣摆试配 · 2026-12-29。** E 版比例确定后，保留 E 原稿作对照，试画 E1 窄翻边和 E2 宽翻面。两稿让衣摆黑色内衬的折角呼应面具分界。三张 1024 × 1536 原图的含发宽度均约 220 像素，鞋底对齐。原稿与试稿均以相同尺寸展示。七种窗口下核对全身、局部、横屏缩放和对照切换。试稿单独绘制，轮廓有细微差别。用户选定 E1 窄翻边，未改变正式资源。

[全身对照](../../output/designs/ui/gambler-lining-20261229/全身-含原稿.png) · [衣摆局部](../../output/designs/ui/gambler-lining-20261229/衣摆-含原稿.png) · [选人尺寸](../../output/designs/ui/gambler-lining-20261229/选人尺寸-含原稿.png) · [选稿页](../../output/designs/ui/gambler-lining-20261229/index.html) · [线稿与提示词](../../output/designs/ui/gambler-lining-20261229/藏筹-E版与衣摆试稿.zip)

<a id="gambler-stakes"></a>
## 91. 蒙面赌徒 · 藏筹的职业细节 · 2026-12-29

**The end · 在 [E1 窄翻边](#gambler-proportions)上选定职业细节。** 用户选定[01 切边筹码](ui/class-select/魔术师-藏筹-职业细节.png)、腰侧不加挂件、袖口保留原卷袖。这一组合与 01 全身原图一致。 保持回望、腰后藏筹、乱短发、黑白分脸和 E 版身形，分别观察手中筹码、腰侧佩物、领口与袖口。所有版本都是白底黑线稿。

[选稿页](../../output/designs/ui/gambler-stakes-20261229/index.html) · [整套](../../output/designs/ui/gambler-stakes-20261229/整套-细节.png) · [筹码特写](../../output/designs/ui/gambler-stakes-20261229/筹码-细节.png) · [腰侧对照](../../output/designs/ui/gambler-stakes-20261229/腰侧-细节.png) · [袖口对照](../../output/designs/ui/gambler-stakes-20261229/袖口-细节.png) · [横屏尺寸](../../output/designs/ui/gambler-stakes-20261229/整套-横屏尺寸.png) · [含提示词的离线包](../../output/designs/ui/gambler-stakes-20261229/藏筹-E1职业细节线稿包.zip)

**筹码。** 对照 E1 的空白圆片，01 用黑白切边，02 在圆筹中心留出与四面骰相似的圆角三角孔，03 取手牌分隔线上的四芒星作为印记。轮廓从原图约 47 像素增至约 60 像素，缩小后约为 13 像素。01 最容易读成筹码，02 的黑块最明显，03 更像一枚钱币。

**随身物与着装。** 04 至 08 都用 01 的筹码。04 把骰盅挂在另一侧腰间。05 把三枚旧钱收成短串，避开腿部轮廓，长坠带初稿停用。06 把职业四面骰做成腰坠。07 一边束袖，另一边松开，翻领一侧露出深色。08 将 07 的束袖圆扣换成四面骰扣，腰侧不加挂件。四面骰纹样参照 `assets/resources/art/starting-die-relic.png`。这些均属造型提案，不影响遗物、卡牌或战斗规则。

**检查。** 九张对照用图均为 1024 × 1536，含发宽度 220 至 221 像素，鞋底对齐。独立绘制的局部线条略有差异。根据 `assets/game/presentation/ui/CampClassSelection.ts` 的布局，模拟 844 × 390 下约 335 像素高的立绘框，实际线稿约高 306 像素。离线核对八种窗口、四个分组、三种观看尺寸以及选择和复制。选稿页跨组选择只生成文字，未合成未绘制的搭配。未更改游戏资源或工坊配置。

<a id="gambler-palette"></a>
## 92. 蒙面赌徒 · 藏筹的三版试色 · 2026-12-29

**The end · 配色草案，待选。** 沿用[01 切边筹码](#gambler-stakes)、空腰侧、原卷袖、E1 窄翻边和黑白分面面具。以 [01 线稿](ui/class-select/魔术师-藏筹-职业细节.png)为造型依据。三版只比较人物配色，暂用现有选人页中性底。未确定专属背景，未更换游戏或工坊的资源。

[离线选色页](../../output/designs/ui/gambler-palette-20261229/index.html) · [完整试色包](../../output/designs/ui/gambler-palette-20261229/藏筹-三版试色与选人页.zip) · [线稿与配色](../../output/designs/ui/gambler-palette-20261229/线稿与配色.png) · [浅底](../../output/designs/ui/gambler-palette-20261229/三版-浅底.png) · [深底](../../output/designs/ui/gambler-palette-20261229/三版-深底.png) · [上半身](../../output/designs/ui/gambler-palette-20261229/三版-近景.png) · [手与筹码](../../output/designs/ui/gambler-palette-20261229/三版-筹码.png) · [横屏并排](../../output/designs/ui/gambler-palette-20261229/选人页三版-phone.png) · [桌面并排](../../output/designs/ui/gambler-palette-20261229/选人页三版-desk.png)

| 试色透明稿 | 画面观察 | 选人页临时试放 |
| --- | --- | --- |
| [A 靛蓝与烟紫](../../output/designs/ui/gambler-palette-20261229/A-靛蓝烟紫.png) | 蓝紫色相接近，面具和筹码在冷色衣服上比较突出。 | [横屏](../../output/designs/ui/gambler-palette-20261229/views/phone-A-aligned.png) · [桌面](../../output/designs/ui/gambler-palette-20261229/views/desk-A-aligned.png) |
| [B 酒红与墨黑](../../output/designs/ui/gambler-palette-20261229/B-酒红墨黑.png) | 酒红衬衫与暗底反差明显，衣摆内衬呼应肩背。缩小后红色最抢眼。 | [横屏](../../output/designs/ui/gambler-palette-20261229/views/phone-B-aligned.png) · [桌面](../../output/designs/ui/gambler-palette-20261229/views/desk-B-aligned.png) |
| [C 象牙与旧金](../../output/designs/ui/gambler-palette-20261229/C-象牙旧金.png) | 象牙色衬衫和深蓝礼服分开上下身，旧金窄边呼应职业遗物。 | [横屏](../../output/designs/ui/gambler-palette-20261229/views/phone-C-aligned.png) · [桌面](../../output/designs/ui/gambler-palette-20261229/views/desk-C-aligned.png) |

**试放方法。** 三张透明稿均为 1024 × 1536，含发宽度 222 至 225 像素，鞋底同高。各版独立绘制，发梢、手指和褶线有细微差异。以 `assets/game/presentation/ui/CampClassSelection.ts` 为依据，在现有 `build/web-desktop` 的选人页里临时更换立绘及头像。头像取左上角 (266, 20) 起的 492 × 492 区域。844 × 390 为浏览器横屏模拟，1440 × 900 为桌面窗口。对照[横屏原位](../../output/designs/ui/gambler-palette-20261229/views/phone-C-neutral.png)及[桌面原位](../../output/designs/ui/gambler-palette-20261229/views/desk-C-neutral.png)，仅在试放时将整个人物向下移动约 6 和 15 像素，使前脚鞋底落在椭圆影子中心。未改变正式布局。

**检查结果。** 两种窗口均可返回营地，试放结束还原原图和头像，存档状态与进入前一致。离线选色页检查七种窗口，核对四种查看方式、原稿对照、深浅底切换、三版同看、原位与对齐切换、原图链接及复制选择。

<a id="gambler-ink-color"></a>
## 93. 蒙面赌徒 · 从线稿到上色 · 2026-12-29

**The end · 试稿，待评审。** 用户反馈「线稿还行，一上色就怪了」。[上一轮试色](#gambler-palette)把腰间礼服大面积压暗，偏离了 E1 的浅色衣摆和窄深翻边。深色前臂接浅色手套也让手腕显得断开。这两点是本轮排查的可能原因。保留[01 线稿](#gambler-stakes)的造型和切边筹码，恢复浅衣摆及窄深边，前臂与手接近同色，比较阴影面积。没有新选定的成品或配色。

[离线对照](../../output/designs/ui/gambler-ink-color-20261229/index.html) · [试稿及绘制提示词](../../output/designs/ui/gambler-ink-color-20261229/藏筹-从线稿到上色.zip) · [线稿、上轮 C 与 III](../../output/designs/ui/gambler-ink-color-20261229/线稿-C-III.png) · [分步上色](../../output/designs/ui/gambler-ink-color-20261229/上色拆解.png) · [深底](../../output/designs/ui/gambler-ink-color-20261229/深底对照.png) · [肩背](../../output/designs/ui/gambler-ink-color-20261229/肩背近景.png) · [筹码](../../output/designs/ui/gambler-ink-color-20261229/筹码近景.png) · [横屏试放](../../output/designs/ui/gambler-ink-color-20261229/选人页三版-phone.png) · [桌面试放](../../output/designs/ui/gambler-ink-color-20261229/选人页三版-desk.png)

| 透明试稿 | 画面观察 | 选人页 |
| --- | --- | --- |
| [I 薄色平涂](../../output/designs/ui/gambler-ink-color-20261229/I-薄色平涂.png) | 暖白衬衫、浅灰蓝礼服与灰白长裤，大部分体积靠原线条表现。 | [横屏](../../output/designs/ui/gambler-ink-color-20261229/views/phone-I-aligned.png) · [桌面](../../output/designs/ui/gambler-ink-color-20261229/views/desk-I-aligned.png) |
| [II 一层投影](../../output/designs/ui/gambler-ink-color-20261229/II-一层投影.png) | 卷袖下、腰结和后腿留局部冷影。衣摆内卷与小腿的空隙比原线稿小。 | [横屏](../../output/designs/ui/gambler-ink-color-20261229/views/phone-II-aligned.png) · [桌面](../../output/designs/ui/gambler-ink-color-20261229/views/desk-II-aligned.png) |
| [III 整块明暗](../../output/designs/ui/gambler-ink-color-20261229/III-整块明暗.png) | 侧背至腰间用连贯的蓝紫阴影，顺着前臂和裤腿转面。衣摆内侧留出空隙。 | [横屏](../../output/designs/ui/gambler-ink-color-20261229/views/phone-III-aligned.png) · [桌面](../../output/designs/ui/gambler-ink-color-20261229/views/desk-III-aligned.png) |

**核对范围。** 内置 ImageGen 分步绘制，三稿均为 1024 × 1536 透明 PNG，含发宽 220 至 223 像素，鞋底高度相差至多 2 像素。独立生成使部分笔线、颜色和小范围遮挡略有差异。依照 `assets/game/presentation/ui/CampClassSelection.ts` 在现有 Cocos 网页版临时更换立绘及头像，核对 844 × 390 横屏模拟和 1440 × 900 桌面下的原位及鞋底对齐效果。试放后恢复原资源、返回营地并核对存档一致。离线页在七种窗口核对线稿与上轮 C 切换、局部与深浅底、选人页和复制选择。未修改游戏内容、正式资源、布局或工坊配置。

<a id="gambler-original-pose"></a>
## 94. 蒙面赌徒 · 原姿与肩背剪裁 · 2026-12-29

**The end · 站姿已指定，外观和牌室仍为试稿。** [上轮 III](#gambler-ink-color)用于试画灰蓝布色和月光收笔。用户反馈人物偏女性化，并明确沿用原姿。保留越肩回望、左侧垂手、身后藏筹、交叠步，以及 [01](#gambler-stakes) 的切边筹码、空腰侧和原卷袖。双脚分站和插袋动作不再继续。姿势依据见[美术规范](art-bible.md#magician)。

[原姿对照页](../../output/designs/ui/gambler-original-pose-20261229/index.html) · [离线包及提示词](../../output/designs/ui/gambler-original-pose-20261229/藏筹-原姿精修与牌室试放.zip) · [牌室并排](../../output/designs/ui/gambler-original-pose-20261229/牌室并排.png) · [全身对照](../../output/designs/ui/gambler-original-pose-20261229/精修对照.png) · [C 与 E](../../output/designs/ui/gambler-original-pose-20261229/C和E.png) · [肩背和腰结](../../output/designs/ui/gambler-original-pose-20261229/肩背和腰结.png) · [发束和面具](../../output/designs/ui/gambler-original-pose-20261229/发束和面具.png) · [筹码和手指](../../output/designs/ui/gambler-original-pose-20261229/筹码和手指.png)

| 透明试稿 | 同一站姿下的区别 | 选人页临时试放 |
| --- | --- | --- |
| [C 原姿参照](../../output/designs/ui/gambler-original-pose-20261229/C-月光收笔.png) | 浅灰蓝衣摆、米白卷袖、收腰衬衫和尖头便鞋。 | [横屏](../../output/designs/ui/gambler-original-pose-20261229/views/phone-C-review.png) · [桌面](../../output/designs/ui/gambler-original-pose-20261229/views/desk-C-review.png) |
| [D 男装剪裁](../../output/designs/ui/gambler-original-pose-20261229/D-原姿剪裁.png) | 衬衫后腰留出余量，裤腿压出折线，裤脚盖住系带鞋。 | [横屏](../../output/designs/ui/gambler-original-pose-20261229/views/phone-D-review.png) · [桌面](../../output/designs/ui/gambler-original-pose-20261229/views/desk-D-review.png) |
| [E 加宽肩背](../../output/designs/ui/gambler-original-pose-20261229/E-原姿肩背修订.png) | 在 D 的剪裁上略加宽肩背和前臂，减弱肩角，恢复持筹手套边。 | [横屏](../../output/designs/ui/gambler-original-pose-20261229/views/phone-E-review.png) · [桌面](../../output/designs/ui/gambler-original-pose-20261229/views/desk-E-review.png) · [无界面](../../output/designs/ui/gambler-original-pose-20261229/views/desk-E-portrait.png) |

**背景单独试配。** [散局后的牌室](../../output/designs/ui/gambler-original-pose-20261229/散局后的牌室-留白.png)以左侧窗光、桌上筹码和拉开的椅子交代地点。试放后将桌面下调、椅子放远，让出人物信息和遗物说明。立绘和背景分开存放。使用 `assets/game/presentation/ui/CampClassSelection.ts` 对应的 Cocos 网页版选人页临时预览，沿用头像裁切和人物框，取景偏移、鞋底对齐及接触阴影仅在预览进程内生效，未改运行时、工坊或正式图片。

**检查。** C、D、E 分别用内置 ImageGen 绘制，均为 1024 × 1536 透明 PNG。画面自上而下第 345 像素附近横切的肩部外宽分别约为 269、276、295 像素，含发宽度约为 222、229、229 像素。手指最低点相差 1 像素，膝部保持重叠，鞋头位置一致。独立绘制导致发梢、衣褶和鞋底有细微差别。三版均核对 1440 × 900 桌面和 844 × 390 横屏模拟，E 另看 [16∶9](../../output/designs/ui/gambler-original-pose-20261229/views/wide-E-review.png) 和 [4∶3](../../output/designs/ui/gambler-original-pose-20261229/views/tablet-E-review.png)。退出时恢复资源，返回营地后存档状态一致。离线页检查七种窗口及十八种试放组合。

<a id="gambler-battle-back"></a>
## 95. 蒙面赌徒 · 越肩战斗背影 · 2026-12-29

**The end · 战斗专用试稿，动作和取景待选。** [选人原姿](#gambler-original-pose)用于越肩回望。最初将选人稿直接试入战斗，即便水平镜像，头部仍朝向玩家。依据用户反馈，单独绘制两张面向敌人的战斗背影。使用内置 ImageGen，以现有越肩白模确定画面范围，以 E 版辨认发束、服装和筹码。两张均为 1024 × 1536 透明 PNG，左边和底边按前景构图裁切。

[静帧对照页](../../output/designs/ui/gambler-battle-back-20261229/index.html) · [含透明图、提示词和截图的离线包](../../output/designs/ui/gambler-battle-back-20261229/藏筹-战斗背影与实战试放.zip) · [双怪局部并排](../../output/designs/ui/gambler-battle-back-20261229/field-两稿对照.png) · [01 扣筹待发](../../output/designs/ui/gambler-battle-back-20261229/01-扣筹待发.png) · [02 压肩迎敌](../../output/designs/ui/gambler-battle-back-20261229/02-压肩迎敌.png)

| 战斗预览 | 01 举筹，手肘靠近身体 | 02 肩背前压，筹码朝向敌人 |
| --- | --- | --- |
| 林间空地 · 单怪 | [桌面](../../output/designs/ui/gambler-battle-back-20261229/views/desk-pine-01-fit.png) · [横屏](../../output/designs/ui/gambler-battle-back-20261229/views/phone-pine-01-fit.png) | [桌面](../../output/designs/ui/gambler-battle-back-20261229/views/desk-pine-02-fit.png) · [横屏](../../output/designs/ui/gambler-battle-back-20261229/views/phone-pine-02-fit.png) |
| 风过花坡 · 双怪 | [桌面](../../output/designs/ui/gambler-battle-back-20261229/views/desk-field-01-fit.png) · [横屏](../../output/designs/ui/gambler-battle-back-20261229/views/phone-field-01-fit.png) | [桌面](../../output/designs/ui/gambler-battle-back-20261229/views/desk-field-02-fit.png) · [横屏](../../output/designs/ui/gambler-battle-back-20261229/views/phone-field-02-fit.png) |
| 星辉台顶 · 首领 | [桌面](../../output/designs/ui/gambler-battle-back-20261229/views/desk-summit-01-fit.png) · [横屏](../../output/designs/ui/gambler-battle-back-20261229/views/phone-summit-01-fit.png) | [桌面](../../output/designs/ui/gambler-battle-back-20261229/views/desk-summit-02-fit.png) · [横屏](../../output/designs/ui/gambler-battle-back-20261229/views/phone-summit-02-fit.png) |

**试放方法。** 使用现有 Cocos Web Desktop 导出和隔离的 `GameSession.startPreviewEncounter` 测试遭遇，林间、花坡、台顶分别用种子 46、17、1。按 `assets/game/presentation/actors/ShoulderBattle.ts` 及 `ShoulderComposition.ts` 的越肩布局，只临时替换 `ShoulderStage/hero/Clay` 的显示帧和取景，关闭主角白模的灰度着色，敌人、战场、手牌及界面保持原样。以逻辑高 900 为基准，标准取景下 01 和 02 的图框宽分别为 413 和 465，近景为 456 和 505。两稿的留白和重心不同。各组在同一场战斗中暂停场景更新后比较，保留[现用白模](../../output/designs/ui/gambler-battle-back-20261229/views/desk-field-00-base.png)为对照。

**核对。** 1440 × 900 桌面和 844 × 390 浏览器横屏模拟各看三场战斗，共 30 张截图。两版在标准构图中均能看见筹码。桌面下手牌挡住少量前臂，能量和抽牌控件叠在肩背一侧，敌人意图与数值仍可见。试放结束还原主角帧、材质与尺寸，战斗状态前后相同。离线页另检查七种窗口及原图链接。只核对静帧，未制作动作动画，未替换游戏或工坊资源。

<a id="gambler-battle-acting"></a>
## 96. 蒙面赌徒 · 战斗动作与身形对照 · 2026-12-29

**The end · 视觉试稿，动作待选。** 用户认可[战斗背影首轮](#gambler-battle-back)的画风，要求保留选人稿中的人物，重做战斗背影造型、姿势和构图，并指出新画的身材与立绘不符。按[选人稿 E](#gambler-original-pose)复核体型。首轮 01、02 的构图停用。此次保留原卷袖、分色面具、乱短发与腰间礼服，持物随动作试画。

[离线对照页](../../output/designs/ui/gambler-battle-acting-20261229/index.html) · [原图、提示词及截图](../../output/designs/ui/gambler-battle-acting-20261229/藏筹-战斗动作与身形对照.zip) · [同头高身形对照](../../output/designs/ui/gambler-battle-acting-20261229/选人稿与战斗身形.png) · [抽牌修订前后](../../output/designs/ui/gambler-battle-acting-20261229/选人稿与抽牌.png) · [林间单怪](../../output/designs/ui/gambler-battle-acting-20261229/pine-动作对照.png) · [花坡双怪](../../output/designs/ui/gambler-battle-acting-20261229/field-动作对照.png) · [台顶首领](../../output/designs/ui/gambler-battle-acting-20261229/summit-动作对照.png)

**比例复核。** 对齐发顶和面具下缘，红线指示腰间礼服上缘。B 初稿把礼服搭在肩上，因此红线只能标在衬衫下摆，衣服外形也变宽了。按图上发顶到下巴的高度估算，B 的下摆在发顶下方约 3.2 个头高，E、A2 和 B2 的腰间礼服上缘都在约 2.6 个头高处。这是画面中服装位置的对照，转身和取景差异仍会改变投影宽度。C 的躯干明显前倾，单看动作和遮挡。

| 试稿 | 画面观察 | 取景对照 |
| --- | --- | --- |
| [A2 临阵束袖](../../output/designs/ui/gambler-battle-acting-20261229/A2-临阵束袖.png) | 侧后方看他收紧卷袖，拉高腰结，收薄上臂。手势适合开战前。 | [桌面](../../output/designs/ui/gambler-battle-acting-20261229/views/desk-field-A2-fit.png) · [横屏](../../output/designs/ui/gambler-battle-acting-20261229/views/phone-field-A2-fit.png) |
| [B2 腰间抽牌](../../output/designs/ui/gambler-battle-acting-20261229/B2-腰间抽牌.png) | 礼服重新系回腰间，两只手在身前抽牌，视线朝前。 | [桌面](../../output/designs/ui/gambler-battle-acting-20261229/views/desk-field-B2-fit.png) · [横屏](../../output/designs/ui/gambler-battle-acting-20261229/views/phone-field-B2-fit.png) |
| [C 侧身待掷](../../output/designs/ui/gambler-battle-acting-20261229/C-侧身待掷.png) | 肩背扭转，前手伸出保持平衡。另一手把单牌收在腰后，适合出手前一刻。 | [桌面](../../output/designs/ui/gambler-battle-acting-20261229/views/desk-field-C-fit.png) · [横屏](../../output/designs/ui/gambler-battle-acting-20261229/views/phone-field-C-fit.png) |

**验证范围。** 内置 ImageGen 绘制三张 1024 × 1536 透明试稿。通过 `assets/game/presentation/actors/ShoulderBattle.ts` 对应的现有 Cocos Web Desktop 导出，用隔离测试存档进入林间空地、风过花坡和星辉台顶。临时替换主角显示帧，关闭主角白模灰度着色，各自试两档取景，保留原白模。每组在同一场战斗暂停更新后拍摄。1440 × 900 桌面和 844 × 390 横屏模拟共 42 张截图，试完还原主角资源并核对战斗状态相同。七种窗口校验离线预览与图片链接，解压后复查通过。仅供静帧评审，未改选人图、游戏或工坊资源，未制作动画。

<a id="gambler-battle-empty"></a>
## 97. 蒙面赌徒 · 空手战斗背影 · 2026-12-29

**The end · 空手试稿，动作待选。** 用户提出战斗人物不需要纸牌意象。[上轮试放](#gambler-battle-acting)中的 A2 束袖留作对照，B2 和 C 的抽牌、掷牌动作撤下。两张新稿均空手。选人画面、战斗手牌栏和既有玩法保持原样。

[试放页](../../output/designs/ui/gambler-battle-empty-20261229/index.html) · [含透明原图、提示词与截图的离线包](../../output/designs/ui/gambler-battle-empty-20261229/魔术师-空手战斗背影与实战试放.zip) · [原画](../../output/designs/ui/gambler-battle-empty-20261229/空手原画-浅底.png) · [深色底](../../output/designs/ui/gambler-battle-empty-20261229/空手原画-深底.png) · [林间空地](../../output/designs/ui/gambler-battle-empty-20261229/pine-动作对照.png) · [风过花坡](../../output/designs/ui/gambler-battle-empty-20261229/field-动作对照.png) · [星辉台顶](../../output/designs/ui/gambler-battle-empty-20261229/summit-动作对照.png)

| 透明原稿 | 画面观察 | 双怪战截图 |
| --- | --- | --- |
| [A2 临阵束袖](../../output/designs/ui/gambler-battle-empty-20261229/A2-临阵束袖.png) | 一手提起另一侧袖口，适合入场。 | [桌面](../../output/designs/ui/gambler-battle-empty-20261229/battle/desk-field-A2-fit.png) · [横屏](../../output/designs/ui/gambler-battle-empty-20261229/battle/phone-field-A2-fit.png) |
| [B3 负手静候](../../output/designs/ui/gambler-battle-empty-20261229/B3-负手修订.png) | 双手放在腰后，一手轻扣另一侧手腕，抬头观察敌人。适合待机。 | [桌面](../../output/designs/ui/gambler-battle-empty-20261229/battle/desk-field-B3-fit.png) · [横屏](../../output/designs/ui/gambler-battle-empty-20261229/battle/phone-field-B3-fit.png) |
| [C2 侧身避让](../../output/designs/ui/gambler-battle-empty-20261229/C2-侧身修订.png) | 扭身压低手腕，双臂一前一后平衡重心，适合闪避。 | [桌面](../../output/designs/ui/gambler-battle-empty-20261229/battle/desk-field-C2-fit.png) · [横屏](../../output/designs/ui/gambler-battle-empty-20261229/battle/phone-field-C2-fit.png) |

**复核。** 内置 ImageGen 单独绘制 B3 和 C2，均为 1024 × 1536 透明 PNG。B3 第二稿收短躯干、抬高手肘与腰结。以发顶至下巴计，B3 和选人参照 E 从发顶至腰间礼服上缘均约 2.6 个头高。C2 第二稿收低前手，并把取景向画面中间移开，让后手避开能量圈。各姿态分别取景，斜身的 C2 不按竖直头高判断。

**验证范围。** 通过现有 Cocos Web Desktop 导出、隔离测试存档和 `assets/game/presentation/actors/ShoulderBattle.ts` 对应的战场节点，临时替换主角显示图、灰度材质与取景。三处战场各看两种取景，分别拍摄 1440 × 900 桌面和 844 × 390 浏览器横屏模拟，共 36 张静帧。每组检查角色帧与材质还原、战斗状态不变。离线页检查七种窗口及图片链接，解压复查通过。未改游戏和工坊资源，未制作动画。

<a id="gambler-head-turn"></a>
## 98. 蒙面赌徒 · 选人立绘 E 的回望角度 · 2026-12-29

**The end · 用户选定 01「轻转回望」。** 用户指定调整[选人立绘 E](#gambler-original-pose)的脸部朝向。原稿背向镜头，两只眼孔仍完整可见，下巴又贴近衣领，回头幅度显得偏大。三稿逐步向画面左侧转头，保留分面面具、越肩回望、垂手、腰后藏筹及交叠步。战斗背影不变。

[离线对照页](../../output/designs/ui/gambler-head-turn-20261229/index.html) · [透明原图、提示词和截图包](../../output/designs/ui/gambler-head-turn-20261229/藏筹-选人立绘回望角度.zip) · [面具与肩线](../../output/designs/ui/gambler-head-turn-20261229/面具与肩线.png) · [浅底](../../output/designs/ui/gambler-head-turn-20261229/面具与肩线-浅底.png) · [上半身](../../output/designs/ui/gambler-head-turn-20261229/四版上身.png) · [全身](../../output/designs/ui/gambler-head-turn-20261229/四版全身.png) · [牌室并排](../../output/designs/ui/gambler-head-turn-20261229/牌室并排.png) · [头像原尺寸](../../output/designs/ui/gambler-head-turn-20261229/头像原尺寸.png)

| 全身透明稿 | 近景差异 | 选人页临时试放 |
| --- | --- | --- |
| [E 原稿](../../output/designs/ui/gambler-head-turn-20261229/E-原姿肩背修订.png) | 黑白两面与眼孔都清楚，面具较朝向观者。 | [桌面](../../output/designs/ui/gambler-head-turn-20261229/views/desk-E-review.png) · [横屏](../../output/designs/ui/gambler-head-turn-20261229/views/phone-E-review.png) |
| [01 轻转回望](../../output/designs/ui/gambler-head-turn-20261229/01-轻转回望.png) | 远侧眼孔收窄，保留较多白面。 | [桌面](../../output/designs/ui/gambler-head-turn-20261229/views/desk-01-review.png) · [横屏](../../output/designs/ui/gambler-head-turn-20261229/views/phone-01-review.png) |
| [02 侧转回望](../../output/designs/ui/gambler-head-turn-20261229/02-侧转回望.png) | 下颌与肩线之间出现空隙，远侧眼孔只露尖角。 | [桌面](../../output/designs/ui/gambler-head-turn-20261229/views/desk-02-review.png) · [横屏](../../output/designs/ui/gambler-head-turn-20261229/views/phone-02-review.png) |
| [03 侧脸平视](../../output/designs/ui/gambler-head-turn-20261229/03-侧脸平视.png) | 视线趋于水平，正侧轮廓最明显。缩小后白面几乎只剩一条边。 | [桌面](../../output/designs/ui/gambler-head-turn-20261229/views/desk-03-review.png) · [横屏](../../output/designs/ui/gambler-head-turn-20261229/views/phone-03-review.png) |

**核对范围。** 内置 ImageGen 独立绘制三张 1024 × 1536 透明试稿。含发外宽 E 为 229 像素，01、02、03 分别为 238、237、241 像素。四稿最低点均在 y=1489。按透明度至少 128 的像素计算，y≥300 的外轮廓交并比均超过 99%，不表示内部笔线完全相同。按 `assets/game/presentation/ui/CampClassSelection.ts` 在既有 Cocos 网页版临时试放，在四种窗口下核对牌室立绘与选人页，桌面和横屏另试中性底。头像沿用 (266,20) 起的 492 × 492 裁切。返回营地前恢复角色帧和头像，存档状态前后一致。离线页解压复核七种窗口和 40 张游戏截图。正式游戏资源和工坊配置未改。

<a id="gambler-shoes"></a>
## 99. 蒙面赌徒 · 选人立绘换鞋 · 2026-12-29

**The end · 01 轻转回望已选，新鞋型待选。** 用户要求换掉原稿棕色系带皮鞋。保留[回望角度](#gambler-head-turn)、交叠步、面具、腰结与藏筹的手势，比较低帮、过踝和小腿中段三种鞋型。A 初稿发顶有半透明灰雾，对照页和离线包均使用重新绘制、已在深底复核的修订稿。

[换鞋对照页](../../output/designs/ui/gambler-shoes-20261229/index.html) · [离线包与提示词](../../output/designs/ui/gambler-shoes-20261229/藏筹-01换鞋与选人页.zip) · [鞋型近景](../../output/designs/ui/gambler-shoes-20261229/鞋型近景.png) · [裤脚与衣摆](../../output/designs/ui/gambler-shoes-20261229/裤脚与衣摆.png) · [牌室全身](../../output/designs/ui/gambler-shoes-20261229/牌室并排.png) · [游戏内局部](../../output/designs/ui/gambler-shoes-20261229/鞋型原尺寸.png)

| 透明试稿 | 画面观察 | 选人页 |
| --- | --- | --- |
| [A 斜口布鞋](../../output/designs/ui/gambler-shoes-20261229/A-斜口布鞋修订.png) | 布面低帮，保留原裤脚长度。 | [桌面](../../output/designs/ui/gambler-shoes-20261229/views/desk-A-review.png) · [横屏](../../output/designs/ui/gambler-shoes-20261229/views/phone-A-review.png) |
| [B 缠带短靴](../../output/designs/ui/gambler-shoes-20261229/B-缠带短靴.png) | 交叉布带绕过脚踝，裤脚略收。 | [桌面](../../output/designs/ui/gambler-shoes-20261229/views/desk-B-review.png) · [横屏](../../output/designs/ui/gambler-shoes-20261229/views/phone-B-review.png) |
| [C 翻口中靴](../../output/designs/ui/gambler-shoes-20261229/C-翻口中靴.png) | 灰蓝斜翻边呼应衣摆，遮住一段小腿。 | [桌面](../../output/designs/ui/gambler-shoes-20261229/views/desk-C-review.png) · [横屏](../../output/designs/ui/gambler-shoes-20261229/views/phone-C-review.png) |

<a id="gambler-hand-ink"></a>
## 100. 蒙面赌徒 · 选人立绘手绘笔触 · 2026-12-29

**The end · 手绘程度待评审。** 用户要求再加一点手绘感。在同一张 [B 缠带短靴](../../output/designs/ui/gambler-shoes-20261229/B-缠带短靴.png)上试画两档，便于分辨线条和色块的变化。B 是此次试画选用的底稿，用户尚未指定最终鞋型。保持 01 的面具朝向和赛璐璐明暗分区。

[手绘对照页](../../output/designs/ui/gambler-hand-ink-20261229/index.html) · [离线包与提示词](../../output/designs/ui/gambler-hand-ink-20261229/藏筹-01手绘笔触与选人页.zip) · [发束与卷袖](../../output/designs/ui/gambler-hand-ink-20261229/手绘近景.png) · [腰结](../../output/designs/ui/gambler-hand-ink-20261229/腰结笔触.png) · [缠带与鞋面](../../output/designs/ui/gambler-hand-ink-20261229/缠带与鞋面.png) · [牌室并排](../../output/designs/ui/gambler-hand-ink-20261229/牌室并排.png)

| 透明试稿 | 画面观察 | 选人页 |
| --- | --- | --- |
| [B1 手绘收线](../../output/designs/ui/gambler-hand-ink-20261229/B1-手绘收线.png) | 发梢、袖口和裤褶有细线和少量不均匀的收笔，发束外缘稍宽。 | [桌面](../../output/designs/ui/gambler-hand-ink-20261229/views/desk-B1-review.png) · [横屏](../../output/designs/ui/gambler-hand-ink-20261229/views/phone-B1-review.png) |
| [B2 叠色笔触](../../output/designs/ui/gambler-hand-ink-20261229/B2-叠色笔触.png) | 发丝加冷灰高光，卷袖和腰结叠加象牙与灰蓝短笔，保留整块背影与面具轮廓。 | [桌面](../../output/designs/ui/gambler-hand-ink-20261229/views/desk-B2-review.png) · [横屏](../../output/designs/ui/gambler-hand-ink-20261229/views/phone-B2-review.png) |

**两轮复核。** 内置 ImageGen 独立绘制的 1024 × 1536 透明稿，发梢、衣褶及足部接触点略有差异。含发宽度 B、B1、B2 分别约 238、256、242 像素。通过 `assets/game/presentation/ui/CampClassSelection.ts` 对应的 Cocos 网页版，临时按鞋底对齐试放，头像沿用当前 492 × 492 裁切。四种屏幕尺寸看牌室及选人页，另有桌面及横屏中性底。两轮合计 70 张试放截图。恢复角色和头像后返回营地，存档状态一致。未改变正式游戏、战斗背影和工坊配置。

<a id="gambler-brush"></a>
## 101. 蒙面赌徒 · 保留 B3 并对照手绘程度 · 2026-12-29

**The end · 待评审。** 用户要求在[上轮 B2](#gambler-hand-ink)之上再加一点手绘感。新稿 B3 的笔触更明显，用户要求原样保留以便比较。另画 B2.5 作为中间档。三稿沿用已选的 01 轻转回望，缠带短靴仍是试配。手绘程度未定稿。

[离线对照页](../../output/designs/ui/gambler-brush-20261229/index.html) · [原图、提示词和截图包](../../output/designs/ui/gambler-brush-20261229/藏筹-B2至B3手绘对照.zip) · [B2 与 B3 全身](../../output/designs/ui/gambler-brush-20261229/B2与B3-全身.png) · [近景](../../output/designs/ui/gambler-brush-20261229/B2与B3-近景.png) · [衣摆](../../output/designs/ui/gambler-brush-20261229/B2与B3-衣摆.png) · [三档近景](../../output/designs/ui/gambler-brush-20261229/手绘近景.png) · [三档牌室对照](../../output/designs/ui/gambler-brush-20261229/牌室并排.png)

| 全身透明稿 | 画面观察 | 临时试放 |
| --- | --- | --- |
| [B2 上一版](../../output/designs/ui/gambler-brush-20261229/B2-叠色笔触.png) | 保留原文件，肩背明暗分区清楚，衣褶有短笔。 | [桌面](../../output/designs/ui/gambler-brush-20261229/views/desk-B2-review.png) · [横屏](../../output/designs/ui/gambler-brush-20261229/views/phone-B2-review.png) |
| [B2.5 局部叠色](../../output/designs/ui/gambler-brush-20261229/B2.5-局部叠色.png) | 以 B2 与 B3 为双参照，保留发丝与卷袖的笔触，收回肩背和衣摆的亮色。 | [桌面](../../output/designs/ui/gambler-brush-20261229/views/desk-B2.5-review.png) · [横屏](../../output/designs/ui/gambler-brush-20261229/views/phone-B2.5-review.png) |
| [B3 保留稿](../../output/designs/ui/gambler-brush-20261229/B3-布面叠笔.png) | 以 B2 为底，肩背加入大笔冷暖转折，衣摆有一道弧形亮笔，保留首次生成的文件。 | [桌面](../../output/designs/ui/gambler-brush-20261229/views/desk-B3-review.png) · [横屏](../../output/designs/ui/gambler-brush-20261229/views/phone-B3-review.png) |

**检查。** 两张新稿由内置 ImageGen 独立绘制，均为 1024 × 1536 透明 PNG。B2、B2.5、B3 含发宽度约为 242、244、244 像素，鞋底高度相差 1 像素，笔线略有差异。通过 `assets/game/presentation/ui/CampClassSelection.ts` 对应的 Cocos 网页版临时试放，查看四种画幅和两种尺寸的中性底共 30 张截图。退出时还原立绘与头像并核对存档，离线包解压后复查七种窗口。正式资源与战斗背影未变。

<a id="magician-b25-live"></a>
## 102. 魔术师「藏筹」· B2.5 局部叠色与回身角度 · 2026-12-30

**The end · 已实装，视觉待审。** 用户指定 B2.5 进入选人页，随后要求上身略向镜头转动，取 01 与 02 的中间值。当前用 01.5「半回身」。保留 01「轻转回望」的面具朝向、背后持筹、交叠步与缠带短靴。近肩收进一些，前领只露出一角。战斗背影未变。

[同景三档](../../output/verification/magician-turn-20261230/compare.png) · [透明立绘](../../output/designs/ui/gambler-turn-20261230/01.5-半回身.png) · [桌面选人](../../output/verification/magician-turn-20261230/desk-magician.png) · [横屏选人](../../output/verification/magician-turn-20261230/phone-magician.png) · [横屏出发准备](../../output/verification/magician-turn-20261230/phone-prepare.png) · [战士对照](../../output/verification/magician-turn-20261230/desk-warrior.png)

**接入。** `assets/config/presentation/camp-presentation.json` 和 `CampClassScreen.prefab` 引用 `魔术师-藏筹.png` 与 `散局后的牌室.png`。选人和准备页沿用同一角色节点。头像取自立绘，脚下投影跟随前脚。切换战士时隐藏牌室和投影。准备页局部压暗桌面，避免筹码和牌面干扰剩余物资一行。01 在导出副本临时替图对照，02 和 01.5 分别由对应的原生 Web 构建截取。

**验证。** 在 Web Desktop 的 1440 × 900、1280 × 720、1024 × 768 和 844 × 390 视口检查头像、背景覆盖、鞋底、切换职业、查看遗物、返回、再次出发至地图。取消时局内数据不变。魔术师和战士均通过 `tools/qa/professions-web.cjs`。工坊检查和浏览器回归通过，`tools/qa/workshop-world.cjs` 核对两处缩略图与原配置的关联。手机画幅使用浏览器触控模拟，未在安卓设备验收。

<a id="magician-idle-015"></a>
## 103. 魔术师「静观」· 战斗背影和站位 · 2026-12-30

**The end · 临时试放，位置待审。** 依据选人稿 [01.5「半回身」](#magician-b25-live)重新绘制越肩视角，人物背向玩家，视线朝右侧敌人。用户选 A「静观」试放，要求人物略小、向敌人靠近，髋部落在抽牌堆和第一张手牌之间，能量球完整可见。本轮只用用户回传的 1024 × 1536 透明图，姿势不变。未新增动作，未替换正式游戏或工坊资源。

[站位对照](../../output/designs/ui/gambler-battle-turn-20261230/静观-站位/站位对比.png) · [原图](../../output/designs/ui/gambler-battle-turn-20261230/静观-站位/静观.png) · [林间单怪](../../output/designs/ui/gambler-battle-turn-20261230/静观-站位/desk-pine-apart.png) · [花坡双怪](../../output/designs/ui/gambler-battle-turn-20261230/静观-站位/desk-field-apart.png) · [台顶首领](../../output/designs/ui/gambler-battle-turn-20261230/静观-站位/desk-summit-apart.png) · [手机横屏](../../output/designs/ui/gambler-battle-turn-20261230/静观-站位/phone-field-apart.png)

**试放结果。** 下列数值按逻辑高 900 计。人物图框宽从 489 调至 438，缩小约 10%。[首次前移](../../output/designs/ui/gambler-battle-turn-20261230/静观-站位/desk-field-before.png)时手牌挡住髋部。桌面试放将画布左上角调到 (−3, 245)，能量球从 (78, 678) 暂移至 (49, 720)，球径、抽牌堆和手牌保持原样。[原球位对照](../../output/designs/ui/gambler-battle-turn-20261230/静观-站位/desk-field-fixed.png)中髋部更居中，但球边压住少量左臂。844 × 390 下空间更宽，人物画布起点为 (118, 295)，球保持原位。

**核对。** 按 `ShoulderBattle.ts`、`ShoulderComposition.ts` 和 `TideBattleLayout.ts` 的节点在独立 Cocos Web Desktop 副本中试放，关闭存档。对三场遭遇、两种布局及 1440 × 900、1280 × 720、844 × 390 三种画幅共检查 18 次。以能量球中心为圆心、半径 42，按立绘透明通道不小于 24 的像素估算，默认布局最小净距约 8.5 个逻辑单位。横屏为浏览器模拟。

<a id="magician-idle-moonlight"></a>
## 104. 魔术师「静观」· 战斗受光对照 · 2026-12-30

**The end · 同姿势试色，待用户审阅。** 以[用户指定的静态背影](#magician-idle-015)为原稿，保留动作、取景、能量球与牌堆位置。内置 ImageGen 参考 `assets/resources/art/shoulder/surface.png` 的环境色重绘。01 收细深色轮廓，归并发束高光，保留暖色肩头。02 加深蓝灰阴影，银发和肩部转向冷色。01.5 保留 02 的冷色背部，在手臂、面具与右肩补回暖色。预览默认 01.5，三版均为 1024 × 1536 透明静帧，边缘和笔触略有差异。

[林间空地](../../output/designs/ui/gambler-moonlight-20261230/pine-四档.png) · [风过花坡](../../output/designs/ui/gambler-moonlight-20261230/field-四档.png) · [星辉台顶](../../output/designs/ui/gambler-moonlight-20261230/summit-四档.png) · [桌面试放](../../output/designs/ui/gambler-moonlight-20261230/desk-pine-15.png) · [横屏试放](../../output/designs/ui/gambler-moonlight-20261230/phone-pine-15.png) · [01.5 透明稿](../../output/designs/ui/gambler-moonlight-20261230/01.5-月下留暖.png)

**核对。** 独立 Cocos Web Desktop 通过 `ShoulderStage/hero/Clay` 切换静帧。原 `surface-light.effect` 的角色分支会按亮度重建白模颜色，此处直接使用试色稿的明暗，不叠加白模材质。四版、三处战场、三种浏览器画幅共 36 张同场景截图。取景参数和战斗状态在切换前后一致，能量球与人物最小估算净距为 7.7 个逻辑单位。检查按住对照、切换战场与两种画幅，关闭存档。手机为浏览器模拟。正式游戏和工坊资源不变，未新增动作。

<a id="magician-local-light"></a>
## 105. 魔术师「静观」· 九处地表战场受光 · 2026-12-30

**The end · 林间基准已确认，其余战场为试放。** 用户认可 02 在林间空地的效果。所有场景使用同一份[02 透明图](art-validation.md#magician-idle-moonlight)，林间空地直接显示原色。其余八景共用一个 Cocos 材质，按战场名读取预设，分别控制天空补光、衣料亮面、地面反光和轮廓光。花坡增加开阔天光和少量草色，台顶的湖光偏左，石滩的下方反光偏蓝。场景滑动或切换时无需更换人物图。不会自动推断新增背景的光源。

[地表九景](../../output/designs/ui/gambler-scene-light-20261230/地表九景.png) · [原图与受光](../../output/designs/ui/gambler-scene-light-20261230/受光前后.png) · [实机预览](../../output/designs/ui/gambler-scene-light-20261230/预览.png) · [花坡横屏](../../output/designs/ui/gambler-scene-light-20261230/phone-1-scene.png)

**复核。** 通过 Pink 自带编译器处理 `portrait-light.effect`。独立 Web Desktop 试放以 `ShoulderBattle.ts` 的越肩节点为基础，同一场双怪战内切换地表背景并同步 `BattleBreeze`，便于隔离受光差异。固定 02 与场景受光在 1440 × 900、844 × 390 各检查九景，1280 × 720 复查森林、花坡和台顶，共 42 帧。检查人物站位、能量球、战斗数据、关闭存档及按住对照。手机画幅为浏览器模拟。

**动作适用范围。** 对同一个静态姿势，先使用独立贴图，再切换到同一图集的 (32, 24) 和 (1120, 224) 两个等大未旋转区域。材质按每帧的矩形和原画布计算受光位置，换区前后人物上身截图每通道最大相差 1 级（0 至 255）。这一项验证的是图集采样。未制作新动作，未验证真实逐帧动作或骨骼动画。分件骨骼动画可先将完整人物绘入一张带透明通道的纹理，再统一应用材质。大幅转身改变的衣褶和自遮挡仍需画在动作里。正式游戏和工坊资源不变。

<a id="magician-fantasy-forms"></a>
## 106. 魔术师 · 逆坠、替影与偷夜 · 2026-12-30

**The end · 造型试稿，待用户选择。** 用户希望角色少些板正感，增强奇幻气质，暂缓骨骼动画。以内置 ImageGen 在「静观」02 的林间色和「藏筹」01.5 选人姿势上分别重绘服装。六张候选稿均为 1024 × 1536 透明图。保留分色面具、乱短发、修长身形、卷袖及腰间礼服，选人展示背后持筹，战斗空手。各稿之间的手指、衣褶和轮廓有轻微差异。

[选人全身](../../output/designs/ui/gambler-silhouette-20261230/选人全身对照.png) · [林间空地](../../output/designs/ui/gambler-silhouette-20261230/林间空地-角色对照.png) · [风过花坡](../../output/designs/ui/gambler-silhouette-20261230/风过花坡-角色对照.png) · [星辉台顶](../../output/designs/ui/gambler-silhouette-20261230/星辉台顶-角色对照.png)

| 候选 | 选人立绘 | 战斗背影 | 画面观察 |
| --- | --- | --- | --- |
| A 逆坠 | [全身](../../output/designs/ui/gambler-silhouette-20261230/folio-A.png) | [战斗](../../output/designs/ui/gambler-silhouette-20261230/A-逆坠.png) | 酒红披巾上的旧币逆向坠落，颜色在远处容易辨认。 |
| B 替影 | [全身](../../output/designs/ui/gambler-silhouette-20261230/folio-B.png) | [战斗](../../output/designs/ui/gambler-silhouette-20261230/B-替影.png) | 领带化作狐影，战斗时朝向角色身后。深色树林里轮廓偏暗。 |
| C 偷夜 | [全身](../../output/designs/ui/gambler-silhouette-20261230/folio-C.png) | [战斗](../../output/designs/ui/gambler-silhouette-20261230/C-偷夜.png) | 衬衫斜开，金线缝住一片夜空，背部的月牙在小画面下仍可辨认。 |

**试放。** 独立 Cocos Web Desktop 预览临时切换 `CampClassSelection` 的立绘和同源头像、`ShoulderStage/hero/Clay` 的显示帧，沿用上一轮的人物站位和场景受光。原稿和三款候选在桌面九景、宽屏三景及浏览器模拟手机三景检查了 60 张战场截图，另取 12 张选人截图。复核切换造型前后的战斗状态、当前选择、头像取景和能量球间隙。切换选人和战斗视图时重新载入预览，保留所选造型。未覆盖正式游戏和内容工坊资源，未制作动作。

<a id="magician-recast"></a>
## 107. 魔术师 · 缺门、押命、饲运 · 2026-12-30

**The end · 用户偏好 02，未定稿。** 参考用户提供的对照板所展示的设计幅度，重新设计角色的头部、体态、服装结构和姿势。内置 ImageGen 独立制作三张新全身稿。原稿只在对照页中参照。角色名和赌注含义是试稿用的创意说明，未写入玩法。

[三个方向](../../output/designs/ui/gambler-recast-20261230/三位赌徒.png) · [首轮含原稿](../../output/designs/ui/gambler-recast-20261230/全身对照.png) · [纯黑剪影](../../output/designs/ui/gambler-recast-20261230/剪影终版对照.png) · [选人页对比](../../output/designs/ui/gambler-recast-20261230/选人同场对照.png) · [02 选人与战斗](../../output/designs/ui/gambler-recast-20261230/押命-选人与战斗.png)

| 方案 | 轮廓与辨识点 |
| --- | --- |
| [01 缺门](../../output/designs/ui/gambler-recast-20261230/01-缺门.png) | 倾斜的残缺赌轮替代帽檐，手指抬檐。白发、高翻领和单侧红衣摆组成斜线。 |
| [02 押命](../../output/designs/ui/gambler-recast-20261230/02-押命-修订.png) | 金缮瓷身和墨发，背部圆缺有实际透明通道。手中筹码与缺口的形状相呼应。[保留初稿](../../output/designs/ui/gambler-recast-20261230/02-押命.png)，试放默认改过低跟靴和腰身的第二版。 |
| [03 饲运](../../output/designs/ui/gambler-recast-20261230/03-饲运.png) | 红发青年正面行来，衔币的白色异兽盘在肩上，尾部构成弯曲的外轮廓。 |

**02 战斗试放。** 另画[越肩静态背影](../../output/designs/ui/gambler-recast-20261230/back-02.png)，沿用前一轮的场景受光。圆缺中央保持透明，可看到[林间](../../output/designs/ui/gambler-recast-20261230/desk-0-02.png)、[草坡](../../output/designs/ui/gambler-recast-20261230/desk-1-02.png)或[台顶](../../output/designs/ui/gambler-recast-20261230/desk-2-02.png)。选人稿在左手持筹，战斗稿换到画面右侧以露出筹码。战斗中的持筹手、手指细节和裂纹走向待后续统一。

**验证。** 独立 Web Desktop 副本中以 `CampClassSelection` 切换原稿及三种立绘，按实际鞋底和头部重新定位阴影与头像。战斗沿用 `ShoulderStage/hero/Clay`，只试放旧背影和新 02。以 1440 × 900、1280 × 720 和浏览器横屏模拟 844 × 390 检查 12 张选人截图。桌面九景和横屏三景共取 24 张战斗截图。切换时复核战局与存档、能量球位置及造型切换。正式资源和工坊均未改动，未制作动画。

<a id="magician-porcelain"></a>
## 108. 魔术师 · 押命实心圆与藏筹画风对照 · 2026-12-30

**The end · 用户确认中间圆环不再镂空。** 选人和战斗均以「押命」为基础，保留金圈，以白瓷覆盖圆心，金缮裂纹延续到圆内。实心要求已明确，材质、细节与最终画法待审。早期透空稿仅保留作历史参照。

[选人稿](../../output/designs/ui/gambler-pledge-20261230/02-瓷心.png) · [战斗稿](../../output/designs/ui/gambler-pledge-20261230/02-瓷心-战斗.png) · [同一牌室](../../output/designs/ui/gambler-pledge-20261230/选人比较.png) · [同一林间战场](../../output/designs/ui/gambler-pledge-20261230/战斗比较.png)

**核对。** 内置 ImageGen 重绘静态试稿。圆心区域采样的最低不透明度为 252/255。通过独立 Cocos Web Desktop 的 `CampClassSelection` 与 `ShoulderStage/hero/Clay` 对照「藏筹」和「押命」，观察线条、明暗分区、笔触与环境色。人物构造和局部纹理同时存在差异。关闭存档，正式游戏及工坊未变。
