# 奇境王冠 — 项目工作规则

开始修改前先读本文件和 `TASK_STATE.md`（当前任务进度与断线恢复点）。

## 1. 项目简介

- 单机、三路、固定八卡的即时对抗小游戏，玩法参考轻量化《皇室战争》：消耗持续增长的金币部署八种动物，单位沿三路自动前进交战，摧毁对方城门或倒计时结束比较城门生命。
- 技术栈：原生 HTML/CSS/JavaScript、Canvas 2D、HTMLAudioElement、Web Audio API；无框架、无包管理器、无构建步骤，源码即运行产物。
- 主要平台：Windows 桌面现代浏览器（重点 1920×1080），兼顾手机横屏。

## 2. 运行与测试

- 一键启动：根目录「一键启动.cmd」，由 tools/launch_game.py 从当前目录启动本地服务。
- 开发启动：项目根目录执行 `python -m http.server 8765 --bind 127.0.0.1`，打开 `http://127.0.0.1:8765/index.html?test=1`。
- 测试：`python tests/verify_game.py`（静态契约、资源和 JS 语法），必须全部 PASS。修改数值时加 `--require-balance-table` 校验本地最新属性表。
- 浏览器回归命令：`python tests/playtest_game.py`（需开发环境 Python Playwright；不属于游戏运行依赖）。截图/报告位于 `output/playwright/`。
- 三路测试回归：`python tests/playtest_three_lane.py`，覆盖双阵营出牌、技能、王冠开关、结算重开和手机横屏触屏。
- 浏览器检查：用 Playwright 自带 headless Chromium，不要用本机 Edge/Chrome（会触发 IDM 弹窗）。检查 console、`window.__QJWG_TEST__.snapshot()` 和关键交互。
- 手机专项：`python tests/playtest_mobile.py`（开发环境 Playwright Chromium/WebKit + Pillow）；检查实际战场像素、触屏/DPR、旋转与全屏暂态尺寸、旧 Canvas 接口以及离屏画布释放。只缩窗口尺寸不够。
- 属性表实际战斗回归：`python tests/playtest_balance.py`；边界回归：`python tests/playtest_rules.py`；缓存回归：`python tests/playtest_cache.py`；启动器回归：`python tests/playtest_launcher.py`；普通困难 AI：`python tests/playtest_ai.py`（包含旧 AI 对照实战）。
- 测试探针 `window.__QJWG_TEST__` 与隐藏的 `#qjwgTestProbe` 只在 localhost 且 URL 含 `test` 时启用。

## 3. 目录结构

```text
奇境王冠/
├─ index.html                 # 正式入口：页面结构 + 战斗/音频/交互 JavaScript
├─ css/style.css              # 一套 rem 尺度的正式 HUD/弹窗样式
├─ js/ordinary-ai.js          # 普通模式困难指挥策略，仅使用正常出兵/药水/炮阵
├─ js/candy-field.js           # 预览/正式共用的 2.5D 几何、投影、地面、宫殿、糖果炮
├─ assets/
│  ├─ images/                 # 中毒状态图标（地面/建筑使用程序绘制）
│  ├─ audio/                  # BGM.ogg、cannon1.mp3（单发）、explosions.mp3（连发）
│  └─ data/resource-manifest.json
├─ tests/verify_game.py        # 静态/语法/属性表/资源契约
├─ tests/playtest_game.py      # Playwright 实测；启动临时服务器并保存截图
├─ 单位属性表/                 # 按日期命名的 xlsx，最新一份是数值来源，只读
├─ TASK_STATE.md              # 当前任务阶段与下一步
└─ LOVABLE_DEPLOY.md          # 静态站点部署说明
```

## 4. index.html 模块位置

- 常量与数值：`UNIT_DATA`、`BUFFS`、`POTION`、`BURST`、`GUARD_CANNON`、`FX_TIMING`、`FIELD`、`CASTLE_GEOMETRY`（游戏数值在 assets/data/game-rules.json 维护，修改后运行 python tools/sync_offline_rules.py）。
- 地图与路径：`Path` 类、`Game.buildPaths()`、`CandyField.buildGeometry()`；“交汇战线”用于正式对局，“三路测试”使用平行路线，由玩家操控双方。
- 普通 AI：`OrdinaryCommander`（js/ordinary-ai.js），策略与验证见 ORDINARY_AI.md。
- 战斗：`Game` 类（部署、单位更新、攻击、城墙、炮台、AI、渲染）。
- 卡牌与拖拽：`.card` DOM、`queueDrag()`、`beginDrag()`、`finishDrag()`。
- 技能：魔力药水（拖到卡牌，强化下一只）、爆裂炮阵（选一路连续 10 炮）。
- 音频：`AudioManager`。

### 绘制与坐标约定（2026-10-07）

- 正式战场填满视口；`W/H` 取实际容器尺寸，`CandyField.buildGeometry()` 推导三路/门口/平台/炮台位置。
- 战斗保留地面坐标；绘制用 `CandyField.project()`，点击和拖拽用 `unproject()`。上路深度 0.8，下路 1.0。立体物件按脚底位置缩放。
- 单位基础数值只按最新单位属性表更新；移速/射程按各路线 `length/1070` 换算。窗口缩放保留 t/血量/冷却，并同步炮弹位置/拖尾/速度。
- 守门炮的射程与优先级以基地地面中心计算，绘制炮台坐在中路塔顶；两个位置分别使用，不能让塔顶高度影响上下路防守范围。
- `CandyField.muzzle()` 是唯一可见炮口计算，Game 转为地面坐标用于炮弹/FX；含转向、0.55 纵向压扁和后坐。不要在发射/绘制中各写一套偏移。
- 背景（包括模糊道路蒙版）只在尺寸/模式变化时缓存；宫殿按血量百分位在包围区域内缓存，炮台/Emoji/特效实时绘制。同尺寸/地图/DPR 重开复用背景与完好宫殿。手机 DPR ≤2.5，同时按 220 万像素预算限制；道路/草地缓存与主画布保持同一 DPR，投影逐物理像素行绘制。
- 战斗按 1/60 秒固定小步累计推进；竖屏、页面隐藏和手动暂停分别记录原因。炮阵延迟伤害在 battleEvents 中，不能被视觉特效裁剪。
- HUD 统一 rem 基准；原版饱和渐变卡牌外观保留。系统按钮在菜单内，版本仅首页。发布静态文件须同时保留 `index.html`、`css/`、`js/`、`assets/`。

## 5. UI 长期设计要求

- 风格：简约、儿童向、可爱、童话感；不写实、不做复杂中世纪风、不用强 3D 透视；柔和色块与轻渐变，少用强阴影和厚纹理。
- 战场与单位识别优先，装饰不能干扰玩法。左侧蓝方、右侧红方。
- 三条道路清楚，与草地边界分明。
- 城堡覆盖三路，每路一个水平正对道路的门（左门朝右、右门朝左），门前有出生平台；每侧只有一门主炮。
- 单位及界面 Emoji 固定使用手机 Noto Color Emoji 2.051 导出的随包图集（用户于 2026-10-25 明确要求替换原 Microsoft Segoe UI Emoji）；战场与 DOM 共用 `assets/emoji/mobile-emoji-atlas.png`，不依赖系统 Emoji 字体，不生成动物立绘。来源、许可与再生成说明见 `assets/emoji/` 和 `tools/build_mobile_emoji.py`。
- HUD、卡牌、技能做成可随屏幕比例缩放的独立 DOM 组件，不用固定贴图。

## 6. 开发限制

- 不推翻重写，优先在现有结构上小步修改；不擅自更换技术栈或添加依赖。
- 不删除已正常工作的功能：双地图、拖拽、药水、炮阵、AI、音频、暂停、首页、全屏、数值报告。
- 改单位数值前先确认 `单位属性表/` 里最新的文件，并同步 `tests/verify_game.py` 的文件名与 SHA256。
- 每次修改后必须跑 `python tests/verify_game.py`；修改 UI 后必须在 1920×1080 截图检查，并至少抽查一个小尺寸。
- 避免继续追加覆盖旧规则的新一套 CSS。
- `UI` 是唯一主分支。直接在项目根目录修改和提交，不创建新分支或附加工作树。
- GitHub 只提交游戏源码、运行资源、构建及测试脚本和维护文档。单位属性表、签名文件、个人配置、运行日志和生成目录只保存在本地。
- 大任务分阶段：每完成一个阶段更新 `TASK_STATE.md` 并 git commit。未经用户明确要求不要推送到远程仓库。获授权推送后，检查 GitHub Pages 部署，并确认 Lovable 入口加载当前游戏，流程见 `LOVABLE_DEPLOY.md`。
