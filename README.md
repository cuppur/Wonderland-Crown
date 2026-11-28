# 奇境王冠

在线游玩：[Lovable 入口](https://qijing-wangguan.lovable.app/) · [GitHub Pages](https://cuppur.github.io/Wonderland-Crown/)

安卓版：[下载 2026.10.24 APK](https://github.com/cuppur/Wonderland-Crown/releases/download/v2026.10.24/WonderlandCrown-Android-v2026.10.24.apk) · [Release 与校验文件](https://github.com/cuppur/Wonderland-Crown/releases/tag/v2026.10.24)

安卓为完整离线横屏动物版，安装后显示“奇境王冠·新版”。沿用原签名与包名，可更新旧的同名新版应用。

## Windows 启动

双击根目录 **一键启动.cmd**，自动在浏览器打开游戏。Windows 本地启动需要 Python 3.10+，从 GitHub 下载源码 ZIP 解压后也可以使用。

唯一开发分支是 `UI`。启动器直接读取当前目录的源码，使用带版本标识的地址与本地无缓存服务。

## 游戏与开发

- 正式入口：index.html；发布需保留 css/、js/、assets/。
- 单位：蛇、狮、象、龙、鹿、猩、蚁群、狐，八卡同时可用；交汇战线支持中央王冠争夺、药水、炮阵、暂停、音频及数值报告。
- Emoji：固定使用手机 Noto Color Emoji 2.051 导出的离线图集，电脑与手机共用同一套动物、技能和状态图标；来源及许可见 assets/emoji/。
- 游戏规则配置为 `assets/data/game-rules.json`。更新配置后运行 `python tools/sync_offline_rules.py`，同步离线入口。
- 静态检查：`python tests/verify_game.py`。改动单位数值时，用 `python tests/verify_game.py --require-balance-table` 校验本地只读属性表。
- 浏览器回归：python tests/playtest_game.py。
- 实际战斗属性：python tests/playtest_balance.py。
- 手机专项：python tests/playtest_mobile.py。
- Emoji 专项：python tests/playtest_emoji.py（Chromium/WebKit、桌面/触屏、双方朝向与离线入口）。
- 启动入口与缓存回归：`python tests/playtest_launcher.py`。

测试使用 Playwright 自带 headless 浏览器，不属于游戏运行依赖。

推送 `UI` 后由 GitHub Actions 发布游戏。Lovable 入口加载同一份游戏。见 [发布说明](LOVABLE_DEPLOY.md)。

安卓构建方法见 android-app/README.md；签名文件和个人配置不提交到仓库。
