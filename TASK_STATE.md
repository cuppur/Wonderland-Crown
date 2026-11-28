# 当前任务状态（2026-11-28）

- 正式游戏在根目录唯一主分支 `UI`。普通动物版、双地图、离线 Emoji 图集和 Android 构建保留。
- Windows 入口统一为 `一键启动.cmd`。启动器从当前目录运行，支持源码 ZIP。
- 单位属性表保留在本地忽略目录，修改单位数值时用 `--require-balance-table` 校验。
- GitHub Pages 由 UI 推送触发，Lovable 门户读取 Pages 上的游戏。发布及公网验证见 `LOVABLE_DEPLOY.md`。
- 已验证源码 ZIP 启动、旧启动缓存、Lovable 跨站全屏和旧地址跳转。公网桌面及 Android 触屏和 WebKit 触屏的双地图均通过，14 个公开游戏文件与 UI 的 Git 内容逐字节一致。
