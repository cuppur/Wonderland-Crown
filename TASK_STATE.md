# 固定手机 Emoji 样式完成（2026-10-25）

- 用户明确要求把 Emoji 固定为手机上的样式，电脑也使用同一套；覆盖 AGENTS 中此前优先使用 Microsoft Segoe UI Emoji 的要求，已同步项目规则。
- 从已连接手机确认并提取 Google Noto Color Emoji 2.051，源字体 SHA256 `469e3b92d63cfc203789f8742f1835b8672c7b5995ab4a832f1699b712a5afcc`。保留来源/版权/官方 OFL 许可，完整字体与兼容性实验仅存在忽略的 output/emoji-source/。
- 手机字体为 COLRv1，部分 WebKit 会加载但不显示，因此把游戏实际使用的 20 个 Emoji 原样导出为 5×4 透明图集，338721 字节；不依赖系统或在线字体，不生成动物立绘。新增 js/mobile-emoji.js，战场动物、皇冠/重击/火焰/剑击、卡牌/技能/拖拽/动态菜单与装饰共用图集。数值、道路和战斗逻辑不变，保留蛇头左右朝向修复。
- 新增 tools/build_mobile_emoji.py，固定源字体哈希并用现有开发工具再生成；正式运行仍是原生 HTML/CSS/JS。随包说明与 source.json 位于 assets/emoji/，更新资源清单及发布说明。
- 验证：静态七组、普通交互 16 项、手机专项 10 场景全部 PASS。新增 tests/playtest_emoji.py：Chromium/WebKit × 桌面/触屏 × 双地图共 8 场景，20 个符号像素轮廓一致，实际战斗无原生 Emoji 文本绘制、双方朝向正确、动态音量/暂停按钮仍用图集；Chromium 完全离线 file 入口也通过。各场景无脚本/console/HTTP 错误。
- 已检查 1920×1080、844×390 及常规 1024×768 画面；修正小屏金币图标留白，数字不越出资源框。最新截图与报告在 output/playwright/emoji/，desktop-cards.png 为电脑卡牌预览。
- 重新构建本地 APK 并通过签名校验，全部 14 个随包文件与主线逐字节一致，新 APK SHA256 `0ebb4177def40e7b19d6bb53119e1236842338844ea4642aa7270b3c93ab0829`。本轮未再次安装手机，前一阶段已装的两个应用保持原样。
- 普通本地入口已刷新并核对实际返回的页面/图集：http://127.0.0.1:8765/index.html?mode=ui&launch=41127ceb2e0b4031c265 。本轮仅本地提交，没有推送、更新 GitHub Release 或发布公网网站。

---

# Android 更新与两个应用改名安装完成（2026-10-25）

- 用户要求：将修复后的游戏安装到 USB 连接手机，新游戏显示为“奇境王冠”，原先旧游戏显示为“奇境王冠旧版”。按显示名称处理，内部包 ID 各自沿用原值，保留并装和应用数据。
- UI 主线 Android manifest 的应用名称去掉“·新版”；默认版本更新为 2026.10.25 / 20261025，构建输出改为 `output/android/WonderlandCrown.apk`。APK 内九个运行文件与主线逐字节一致，包含蛇头朝向修复；沿用原 mobile 签名，APK 校验通过。
- 设备 `479901bd` 上原旧游戏为 `com.qijingwangguan.game` 1.0.0，原新游戏为 `com.qijingwangguan.mobile` 2026.10.17。先提取两个已安装 APK 备份到 `output/android/installed-backup-20261025/`。
- 旧包仅修改二进制 manifest 中的应用名称，保留 1.0.0 / versionCode 1、全部程序/游戏/资源文件及内部包 ID，使用匹配的原 Android debug 签名重新签名。最终旧包的 manifest 树除 label 外完全一致，其余 19 个非签名条目逐字节相同。
- 两个 APK 均通过 `adb install -r` 成功更新，没有卸载或清除数据。两包首次安装时间分别仍为 2026-07-26、2026-10-17。两个 Activity 启动均返回 ok；手机实际截图检查新游戏首页、横屏战斗及蛇出兵通过。
- 安装后重新从设备提取两包，SHA256 与交付 APK 完全相同。新包 `e298d83cdbcbde2fff8c7d096df6b2b139541e59916637a8475833e5b63fddef`，旧包 `64c0e9ebcb30b4f30b9c1e5c33d100560f3d88d7e6daeab97e5af69f6087095e`。
- APK、签名/内容核验报告、改名脚本与手机截图保存在忽略目录 `output/android/`。静态七组全部 PASS；前一阶段浏览器 16 项和多尺寸截图已通过，游戏源码未再修改。本轮只本地提交，未推送或发布网站/GitHub Release。

---

# 蛇头朝向修复完成（2026-10-25）

- 本轮用户要求：修复蛇行走时头朝向错误，并提供 UI、玩法等后续开发建议。
- 修改普通动物版 UI 主线 `index.html`：将 snake 加入默认朝左的 Emoji 镜像名单，沿用现有 facing 计算。蓝方向右行走时蛇头朝右，红方向左行走时蛇头朝左；目标转向共用同一绘制规则。
- 验证：`python -X utf8 tests/verify_game.py` 七组全部 PASS；`python -X utf8 tests/playtest_game.py` 16 项全部 PASS，console/pageerror/HTTP 404 为 0。双地图 1920×1080、844×390、1024×768 常规回归通过。
- 浏览器临时响应内插桩检查双地图、三路、双方、多路径位置与目标朝向，共 152 个绘制场景，修复前 152 个反向、修复后 0 个反向；桌面与触屏/DPR3 截图已肉眼检查。检查脚本与前后报告保存在忽略目录 `output/playwright/`，正式代码没有新增测试接口。
- 仅修改普通 UI 主线并本地提交；未推送、未发布网站、未重打包 APK。后续建议在本轮回复中给出，尚未实施。

---

# 普通游戏主线与安卓发布（2026-10-24）

- 当前公开仓库只保留默认主分支UI，启动器只提供普通动物游戏。公开文档与Release仅介绍普通版及安卓安装，不包含实验模式或个人配置。
- 最新原表20261010.xlsx，SHA256 EB69ACA1D6C4A185D1634150104BD79E2A24C7B88690D6A9D7D0E9BCA4B10C6D；蛇/狮/象/龙射程40/50/60/80，狮攻击25，其他数值按表不变。
- 普通入口按Git定位UI工作区，首页/样式/脚本带构建指纹，服务禁止缓存；实际cmd与旧浏览器缓存回归均验证正确。
- 保留双地图、拖拽、药水、炮阵、内置困难AI、音频、暂停、首页、全屏与数值报告。
- 安卓2026.10.24、versionCode20261024，包名com.qijingwangguan.mobile，沿用原签名。Release准备附APK及SHA256SUMS.txt。
- 当前：普通主线整理与回归完成，已推送GitHub；安卓Release正式发布。本轮无网站部署或关机任务。

验证结果：静态七组、普通16项、规则12项、战斗属性6组、手机10场景、启动器5组与真实缓存回归通过；普通AI九组含64场对照60胜4负。APK签名通过且九个游戏文件与当前主线一致；SHA256 e48b66918e5d64783c7eb09cef29cd68ceb45bb02dd63bc8302f0278fb46f40d。远端已核对仅有UI主分支。下一步完成主线推送及安卓Release最终发布核验。

## 发布完成

- GitHub远端分支列表核验仅有UI，默认分支UI。公开文档、代码、测试和Release只保留普通游戏内容，文本扫描通过。
- Release：https://github.com/cuppur/Wonderland-Crown/releases/tag/v2026.10.24 ，已公开并标记Latest，目标普通主线运行提交0256296。
- 安装附件WonderlandCrown-Android-v2026.10.24.apk，3409953字节，SHA256 e48b66918e5d64783c7eb09cef29cd68ceb45bb02dd63bc8302f0278fb46f40d；另附SHA256SUMS.txt。
- 两个上传附件均已从GitHub重新下载，逐字节哈希与本地一致。最终APK提取内容在完全断网Chromium触屏环境双地图渲染/计时/出兵通过，无pageerror；签名沿用原证书。本轮未重新安装实体手机。
- 后续修改从UI主线继续；发布APK从该主线构建。当前任务完成。
