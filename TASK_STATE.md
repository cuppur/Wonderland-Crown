# 交汇战线 · 2026-11-28

- 更新前本地检查点为 1a60804。正式入口只展示交汇地图，八张卡全部可用。
- 维护 assets/data/game-rules.json；编辑后运行 python tools/sync_offline_rules.py 更新离线副本，并运行 python tests/verify_game.py --require-balance-table。工作簿只在本地维护。
- 中央王冠共用带方向的拔河进度，持续效果结束后休眠30秒，瞬时雷霆直接进入休眠。
- 王冠以红蓝冠线分色表现进度，红方独自压境 8 秒为红 70%。夺冠触发同色光束、光粒和扩散光环。
