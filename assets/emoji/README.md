# 固定手机版 Emoji

`mobile-emoji-atlas.png` 来自用户手机实际使用的 `/system/fonts/NotoColorEmoji.ttf`，版本 Noto Color Emoji 2.051（源提交 `e92753bfa55fd449e427d4d325f9c8c40408c74e`）。它不是重新绘制的动物素材。完整版本与 SHA256 记录在 `source.json`；字体版权 Google，许可 SIL Open Font License 1.1，许可原文见 `OFL.txt`（来自 Google 官方仓库 `2D/fonts/LICENSE`）。

用户于 2026-10-25 要求电脑与手机保持同一套 Emoji。彩色字体在部分 WebKit 环境中会加载成功但不绘制，因此统一导出为透明 PNG 图集，Canvas 单位/特效与 DOM 卡牌/技能/拖拽/菜单共享，完全离线，不依赖本机 Emoji 字体。保留原始 Unicode 文本，便于辅助技术、自动化检查和检索。

图集 5 列 × 4 行，每格 256×256，在格中心按 192px 字号、center/middle 对齐绘制。顺序由 `js/mobile-emoji.js` 的 `SYMBOLS` 定义；DOM 背景和 Canvas 使用同样的格子。更新图集时同步资源清单和资源 URL 版本。

开发者可从相同手机字体重新生成（fontTools、Playwright 为现有开发工具，不是游戏运行依赖）：

```powershell
python tools/build_mobile_emoji.py --source output/emoji-source/phone-NotoColorEmoji.ttf
```

正式发布必须保留 `assets/emoji/` 与 `js/mobile-emoji.js`。无需安装字体、访问在线字体服务或修改操作系统。
