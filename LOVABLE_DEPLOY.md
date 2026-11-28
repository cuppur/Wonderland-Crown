# 奇境王冠发布

唯一分支：UI。在线地址：[Lovable 门户](https://qijing-wangguan.lovable.app/) · [GitHub Pages 游戏](https://cuppur.github.io/Wonderland-Crown/)。

## 更新游戏

1. 在项目根目录的 UI 上修改游戏，运行 `python tests/verify_game.py` 及改动涉及的回归。改单位数值时加 `--require-balance-table`。
2. 推送 UI。GitHub Actions 的 **Publish game to GitHub Pages** 发布该提交中的 `index.html`、`css/`、`js/` 和 `assets/`。部署源为 GitHub Actions。
3. 查看此次 Actions 运行，随后执行 `python tests/playtest_published.py` 和 `python tests/playtest_published_mobile.py`。开发网络需要代理时给命令加 `--proxy`。测试从 Lovable 门户进入游戏，并对照 UI 上的 Git 文件。Pages 有短期缓存，部署成功后若仍读到旧版本，等缓存过期后复验。

Lovable 门户的全屏 iframe 指向固定的 GitHub Pages 游戏地址，推送游戏更新后沿用此入口。旧地址 `/game/index.html` 跳转到同一游戏。改的是 Lovable 门户自身时，在 [Lovable 项目](https://lovable.dev/projects/72e4454c-102f-490a-89bb-af66ac4996be) 发布更新。
