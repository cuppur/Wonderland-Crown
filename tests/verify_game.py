from __future__ import annotations

import argparse
import hashlib
import math
import shutil
import struct
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "index.html"
STYLE = ROOT / "css" / "style.css"
TABLE_DIR = ROOT / "单位属性表"
EXPECTED_TABLE = "20261209.xlsx"
EXPECTED_TABLE_SHA256 = {
    "4AAED902E6B422EFA42D0740CB23D474BA638218403CD79B971B5C27F24B7533",
}


def fail(message: str) -> None:
    print(f"[FAIL] {message}")
    raise SystemExit(1)


def require(source: str, token: str, label: str) -> None:
    if token not in source:
        fail(f"缺少 {label}: {token}")


def forbid(source: str, token: str, label: str) -> None:
    if token in source:
        fail(f"发现不应存在的 {label}: {token}")


if not HTML.is_file():
    fail(f"找不到游戏文件：{HTML}")
if not STYLE.is_file():
    fail(f"找不到外部样式文件：{STYLE}")

parser = argparse.ArgumentParser(description="验证游戏源码和运行资源")
parser.add_argument("--require-balance-table", action="store_true", help="修改单位数值时要求同时检查本地属性表")
args = parser.parse_args()
if args.require_balance_table:
    tables = [p for p in TABLE_DIR.glob("*.xlsx") if p.stem.isdigit()]
    if not tables:
        fail("单位属性表目录中没有按日期命名的 xlsx")
    latest = max(tables, key=lambda p: int(p.stem))
    if latest.name != EXPECTED_TABLE:
        fail(f"发现更新的属性表 {latest.name}；请先重新同步游戏数值")
    table_hash = hashlib.sha256(latest.read_bytes()).hexdigest().upper()
    if table_hash not in EXPECTED_TABLE_SHA256:
        fail(f"{latest.name} 内容已变化；请重新读取并同步属性")
    print(f"[PASS] 本地属性表 {latest.name} 日期与哈希一致")

html_source = HTML.read_text(encoding="utf-8")
source = html_source + "\n" + STYLE.read_text(encoding="utf-8") + "\n" + (ROOT / "js/candy-field.js").read_text(encoding="utf-8") + "\n" + (ROOT / "js/ordinary-ai.js").read_text(encoding="utf-8") + "\n" + (ROOT / "js/crown.js").read_text(encoding="utf-8")

import json
rules = json.loads((ROOT / "assets/data/game-rules.json").read_text(encoding="utf-8"))
offline = (ROOT / "js/offline-rules.js").read_text(encoding="utf-8").split("window.offlineGameRules = ")[1]
assert rules == json.loads(offline.strip().removesuffix(";")), "Run python tools/sync_offline_rules.py"
assert rules["wall"] == 15000 and rules["units"]["deer"]["range"] == 130 and rules["skills"]["deer"]["heal"] == 30
assert rules["buffs"]["deer"]["healRate"] == 1.5 and rules["blessing"]["undyingDrain"] == 0.5
assert rules["units"]["gorilla"]["speed"] == 40 and rules["units"]["gorilla"]["interval"] == 0.6
assert rules["buffs"]["deer"]["groupHeal"] and rules["guard"]["damage"] == 200
assert "广场花砖" not in (ROOT / "js/candy-field.js").read_text(encoding="utf-8")
assert "count" not in rules["buffs"]["fox"] and rules["buffs"]["fox"]["firstHit"] == 6
assert rules["units"]["ant"]["name"] == "噬甲蚁群"
assert rules["skills"]["fox"]["searchRange"] == 200 and rules["skills"]["fox"]["firstHit"] == 3 and rules["crown"]["rate"] == 2 and rules["crown"]["cooldown"] == 20 and rules["crown"]["duration"] == 20
assert rules["crown"]["renew"] == 3 and rules["crown"]["command"] == 1.3 and rules["crown"]["frost"] == 0.7 and rules["crown"]["lightning"] == 0.2
assert rules["crown"]["effects"] == ["永冬降临", "生命复苏", "王者号令", "时空裂隙", "雷霆裁决", "全线炮火"]
assert rules["blessing"]["mirrorHpRatio"] == 0.3
assert rules["blessing"]["starfall"] == {"period": 10, "targetMaxHpRatio": 0.3}
require(source, "crownBarrage(side){", "王冠全线炮火三路齐射")
require(source, "const CROWN_INSTANT=new Set([4,5]);", "王冠瞬发效果集合")
require(source, "copy.maxHp*=rules.blessing.mirrorHpRatio", "镜像军团复制体生命比例")
require(source, "u.maxHp*e.maxHpRatio", "星陨按最大生命百分比结算")
assert len(rules["units"]) == 8 and rules["units"].keys() == rules["buffs"].keys()
assert 'data-mode="straight"' not in html_source and 'data-mode="cross"' in html_source
assert [d["regen"] for d in rules["units"].values()] == [10,20,30,20,10,20,10,15]
required = {
    "噩梦 AI 模块": './js/nightmare-ai.js?',
    "噩梦黑雾模块": './js/night-mist.js?',
    "噩梦仅限人机": "this.nightmare=!this.isTestMatch&&difficulty==='nightmare'",
    "黑雾只绘制敌方": "const mist=this.nightmare&&u.side==='enemy'",
    "程序背景缓存": "this.staticBg=CandyField.background(this.field,renderDpr())",
    "轻度透视": ".8+.2*(y-F.ys[0])/(F.ys[2]-F.ys[0])",
    "输入反投影": "return CandyField.unproject(game.field",
    "共享糖果炮口": "CandyField.muzzle(this.field,t.side,t.angle,recoil)",
    "按路径换算移速": "u.speed*this.laneScale(u.lane)",
    "按路径换算射程": "u.range*this.laneScale(u.lane)",
    "平行地图": "mode === 'straight' ? ys.map",
    "侧向城门": "g.transform(.48,-.16,0,1,0,0)",
    "系统菜单入口": 'id="menuBtn"',
    "统一 HUD 尺度": "document.documentElement.style.fontSize=f.u+'px'",
    "两地图缩略图": 'class="map-thumb"',
    "游戏标题": "<title>奇境王冠</title>",
    "外部样式入口": '<link rel="stylesheet" href="./css/style.css?v=nightmare-1" />',
    '固定手机 Emoji 绘制': 'MobileEmoji.draw(ctx,UNIT_ICONS[u.type],0,0)',
    '固定手机 Emoji 图集': '../assets/emoji/mobile-emoji-atlas.png?v=20261128-phone2',
    "报告移除建议费用": "<th>每金币价值</th></tr>",
    "蛇中毒": "const pd=rules.skills.snake.damage*(u.buffed?(u.buff.poisonDamage||1):1),dur=rules.skills.snake.duration*(u.buffed?(u.buff.poisonDuration||1):1)",
    "狮击杀回血": "const h=rules.skills.lion.heal*(lion.buffed?(lion.buff.killHeal||1):1)",
    "狮击杀回血特效事件": "this.fx.push({kind:'lionHeal',x:lion.x,y:lion.y,t:.75,max:.75})",
    "狮击杀回血特效绘制": "else if(f.kind==='lionHeal')",
    "AI药水预留出兵费用": "coins>=game.potionCost(this.side)+10",
    "AI开局三秒禁出兵": "game.elapsed<3||game.elapsed-this.lastDeploy<2",
    "AI出兵至少间隔两秒": "this.aiLastDeployAt=this.aiCommander.lastDeploy",
    "AI出兵时间测试记录": "at:this.elapsed",
    "首页时长滑块": 'type="range" min="1" max="11" step="1" value="5"',
    "无限制时长选项": "durationRange.value===durationRange.max?Infinity",
    "无限制计时显示": "else $('#timer').textContent='∞'",
    "无限制不触发时间结束": "if(Number.isFinite(this.duration))this.timeLeft=Math.max(0,this.timeLeft-dt)",
    "无限制仍记录经过时间": "this.elapsed+=dt",
    "单位对拼剑击事件": "kind:'clash'",
    "单位对拼剑击动效": "else if(f.kind==='clash')",
    "象三秒重击": "if(u.type==='elephant'&&u.charge>=rules.skills.elephant.period)u.heavyReady=true",
    "象三倍伤害": "mult=rules.skills.elephant.multiplier*(u.buffed?(u.buff.heavyDamage||1):1)",
    "龙燃烧": "v.burnDps=rules.skills.dragon.damage*(u.buffed?(u.buff.burnDamage||1):1);v.burn=rules.skills.dragon.duration*(u.buffed?(u.buff.burnDuration||1):1)",
    "药水属性": "const POTION=rules.potion;",
    "爆裂炮属性": "const BURST=rules.burst;",
    "守门炮属性": "const GUARD_CANNON=rules.guard;",
    "炮台最短角度差": "const shortestAngleDelta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));",
    "炮台回中不绕远路": "t.angle+=shortestAngleDelta(t.angle,rest)*clamp(dt*2.4,0,1)",
    "交汇战线精简说明": "<b>交汇战线</b><span>越过中线积攒能量，争夺中央王冠</span>",
    '模式标题居中': '.mode-option b{display:block;text-align:center',
    '计时器固定手机樱桃': '#centerHud::before{content:"";--emoji-x:2;--emoji-y:2;',
    "城门血量": "kind:'tower',side,hp:rules.wall,maxHp:rules.wall",
    "金币增长": "this.coins[side]+=this.income(side)*dt",
    "初始金币": "this.coins={player:rules.coins,enemy:rules.coins}",
    '正式道路范围': 'roadStart:f.rs,roadEnd:f.re',
    '按单位尺寸计算出生距离': 'const distance=(UNIT_DATA[type].size*UNIT_BASE_VISUAL_SCALE+CASTLE_GEOMETRY.spawnGap)*this.unitScale()',
    "双方镜像出生参数": "return side==='player'?distance/path.length:1-distance/path.length;",
    '童话基地几何': 'const CASTLE_GEOMETRY={spawnGap:18}',
    '城墙中部炮台几何': 'CandyField.drawCannon(ctx,this.field',
    "共享炮口计算": "const muzzle=this.cannonMuzzle(t)",
    "炮口闪光绘制": "else if(f.kind==='muzzle')",
    "炮口烟雾绘制": "else if(f.kind==='smoke')",
    '炮弹短拖尾': 'ctx.moveTo(q.x-dx/d*18*scale,q.y-dy/d*18*scale)',
    "透明中毒图标": "./assets/images/poison-status-icon-v1.png",
    '底部卡牌与金币': '#bottomDock{position:absolute;z-index:8;left:50%;bottom:max(.9rem,env(safe-area-inset-bottom))',
    '左下战术键': '#tactical{display:flex;gap:.62rem',
    '精简药水按钮': '<strong>魔力药水</strong>',
    '精简炮阵按钮': '<strong>爆裂炮阵</strong>',
    "返回首页按钮": 'id="homeBtn"',
    "暂停按钮": 'id="pauseBtn"',
    "BGM 文件": "./assets/audio/BGM.ogg",
    "首页交互不播放BGM": "else audio.ensureContext();",
    "移动端仅在对局中播放BGM": "if(game.state==='playing'&&!audio.muted&&audio.bgm.paused)audio.playBgm(false)",
    "单发音效": "./assets/audio/cannon1.mp3",
    "连发音效": "./assets/audio/explosions.mp3",
    "单炮出膛计数": "this.cannonLaunches++;this.cannonLaunchesBySide[side]++",
    "单炮出膛触发一次音效": "audio.playCannon(flight+FX_TIMING.cannonExplosion)",
    "单发音频限时": "this.playTimed(voice,clipped,false)",
    "十连发动画时长": "const BURST_VISUAL_DURATION=FX_TIMING.burstLead+(BURST.shots-1)*FX_TIMING.burstStep+FX_TIMING.burstExplosion;",
    "十连发音频拟合": "this.playTimed(this.burstVoice,visualDuration,true)",
    "基础棋子视觉缩小30%": "const UNIT_BASE_VISUAL_SCALE=.7;",
    "药水攻击距离同步放大": "u.range*=POTION.scale",
    "药水相对基础体型放大": "u.visualScale=UNIT_BASE_VISUAL_SCALE*POTION.scale",
    "重击状态图标": "if(u.heavyReady)MobileEmoji.draw(ctx,'💢'",
    "药水王冠状态": "if(u.buffed)MobileEmoji.draw(ctx,'👑'",
    "中毒绿色视觉": "ctx.fillStyle='rgba(80,190,82,.24)'",
    "图片中毒标识": "ctx.drawImage(poisonStatusIcon,-size/2,-size/2,size,size)",
    "中毒图标缩小至60%": "size=s*1.35",
    '中毒图标移到棋子外侧': 'this.drawPoisonMark(r*1.1,-r*1.8,16)',
    "中毒标识呼吸动画": "const phase=performance.now()/900*TAU,pulse=1+Math.sin(phase)*.08",
    "燃烧单位火焰": "if(u.burn>0){const flicker=",
    "双倍龙火焰弹": "ctx.arc(0,0,18,0,TAU)",
    "音频逐帧截止": "audio.updateClips();game.update(dt)",
    "全场部署参数": "deploy(side,type,lane,spawnT=null)",
    "点击部署仅选择道路": "if(target.d>DEPLOY_SNAP_RADIUS){this.hint('请点击道路范围内');return;}if(this.deploy(s.side,s.type,target.i))",
    "拖拽部署仅选择道路": "if(target.d>DEPLOY_SNAP_RADIUS)game.hint('请拖到道路范围内');else if(!game.deploy(d.side,d.type,target.i))",
    "炮阵点击仅允许道路": "if(target.d>DEPLOY_SNAP_RADIUS){this.hint('请点击道路范围内');return;}if(this.useBurst(s.side,target.i))",
    "炮阵拖离道路自动取消": "if(target.d>DEPLOY_SNAP_RADIUS)game.hint('已取消爆裂炮阵');else if(!game.useBurst(d.side,target.i))",
    "单位淡蓝色道路引导": "'rgba(133,218,255,.95)'",
    '道路吸附半径': 'DEPLOY_SNAP_RADIUS=f.road*.7',
    "按可见门口端点攻击城墙": "gate=this.paths[u.lane].at(u.side==='player'?1:0),td=Math.hypot(gate.x-u.x,gate.y-u.y);",
    "连发元数据竞态兜底": "this.burstVoice.fallbackDuration=11.740862",
    "移动端禁止缩放 viewport": "maximum-scale=1, user-scalable=no, viewport-fit=cover",
    "移动端性能模式": "const mobilePerformanceMode=",
    "移动端横屏锁定": "screen.orientation?.lock",
    "移动端全屏请求": "document.documentElement.requestFullscreen",
    "触摸开始支持": "addEventListener('touchstart'",
    "触摸拖动支持": "addEventListener('touchmove'",
    "触摸结束支持": "addEventListener('touchend'",
    "首次触摸自动进入横屏全屏": "document.addEventListener('pointerdown',e=>{if(mobilePerformanceMode&&!e.target.closest('#settingsBtn,#settings,[data-difficulty]'))enterMobileMode()",
    "报告固定底部返回区": "class=\"report-footer\"",
    "报告移动端公式折叠": "$('#reportFormula').open=!mobilePerformanceMode",
    "报告触摸滚动区": "html.mobile-device .report-content",
    "报告打开时解除战场触摸拦截": "#game-shell.report-open{touch-action:pan-x pan-y}",
}
for label, token in required.items():
    require(source, token, label)


def shortest_angle_delta(current: float, target: float) -> float:
    return math.atan2(math.sin(target - current), math.cos(target - current))


if abs(math.degrees(shortest_angle_delta(math.radians(-170), math.radians(180)))) > 11:
    fail("炮台跨越 -π/π 时没有选择最短转向")

forbidden = {
    "首页副标题": "童话战场 · 固定四卡 · 单机对抗",
    "旧道路深绿硬边": "ctx.strokeStyle='#599c50'",
    "六块灰色门前平台": "CASTLE_GEOMETRY.platformHalfWidth",
    "对局版本文字": 'id="versionTag"',
    "药水详细描述": "拖到卡牌：下一只强化 · ${POTION.cooldown}秒",
    "炮阵详细描述": "一路${BURST.shots}炮 · ${BURST.cooldown}秒 · 每炮${BURST.damage}",
    "旧吸血逻辑": "lifesteal",
    "旧城墙 5000 魔数": "maxHp===5000",
    "旧圆形交汇函数": "drawCrossHub",
    "药水放大判定体积": "u.size*=1.3",
    "旧药水紫色光圈": "ctx.strokeStyle='rgba(214,154,255,.82)'",
    "旧重击黄色准备光圈": "if(u.type==='elephant'&&u.heavyReady){ctx.strokeStyle='#ffd45d'",
    "临时 UI 原型": "layoutPrototype",
    "临时原型切换器": "layoutPrototypeSwitcher",
    "旧己方半场提示": "只能在己方半场部署",
    "旧己方半场点击限制": "p.x>FIELD.centerX",
    "旧己方半场寻路限制": "nearestLane(p,true)",
    "卡牌属性描述节点": "<div class=\"card-stats\">",
    "报告模型建议费用": "模型建议费用",
    "报告模型结论": "模型结论",
}
for label, token in forbidden.items():
    forbid(source, token, label)

assets = [
    ROOT / "assets" / "audio" / "BGM.ogg",
    ROOT / "assets" / "audio" / "cannon1.mp3",
    ROOT / "assets" / "audio" / "explosions.mp3",
]
for asset in assets:
    if not asset.is_file() or asset.stat().st_size <= 0:
        fail(f"音频资源无效：{asset}")

png_assets = {
    ROOT / "assets" / "images" / "poison-status-icon-v1.png": (512, 512, True),
    ROOT / "assets" / "emoji" / "mobile-emoji-atlas.png": (1280, 1024, True),
}
for asset, (min_w, min_h, needs_alpha) in png_assets.items():
    if not asset.is_file() or asset.stat().st_size <= 0:
        fail(f"图片资源无效：{asset}")
    head = asset.read_bytes()[:26]
    if len(head) < 26 or head[:8] != b"\x89PNG\r\n\x1a\n" or head[12:16] != b"IHDR":
        fail(f"图片不是有效 PNG：{asset}")
    width, height = struct.unpack(">II", head[16:24])
    color_type = head[25]
    if width < min_w or height < min_h:
        fail(f"图片分辨率过低：{asset} ({width}x{height})")
    if needs_alpha and color_type not in (4, 6):
        fail(f"图片缺少透明通道：{asset}")

node = shutil.which("node")
if not node:
    fail("未找到 Node.js，无法执行 JavaScript 语法检查")
syntax_check = (
    "const fs=require('fs');"
    "const s=fs.readFileSync(process.argv[1],'utf8');"
    "const blocks=[...s.matchAll(/<script(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script>/gi)];"
    "for(const b of blocks)new Function(b[1]);"
    "console.log(blocks.length);"
)
result = subprocess.run(
    [node, "-e", syntax_check, str(HTML)],
    text=True,
    capture_output=True,
    check=False,
)
if result.returncode != 0:
    fail(f"JavaScript 语法错误：{result.stderr.strip()}")

for script in (ROOT / "js").glob("*.js"):
    checked = subprocess.run([node, "--check", str(script)], text=True, capture_output=True)
    if checked.returncode:
        fail(f"外部 JavaScript 语法错误：{script.name} {checked.stderr}")

# Missing local image/script paths must fail here, before a browser 404.
import re
import json
for relative in set(re.findall(r'(?:src|href)="(\./(?:assets|js|css)/[^"?]+)"', html_source)):
    if not (ROOT / relative).is_file():
        fail(f"正式入口引用不存在的文件：{relative}")
manifest = json.loads((ROOT / "assets/data/resource-manifest.json").read_text(encoding="utf-8"))
for resource in manifest["resources"]:
    if not (ROOT / resource["publicPath"]).is_file():
        fail(f"manifest 引用不存在的文件：{resource['publicPath']}")

print("[PASS] 八单位、药水、城门、金币、爆裂炮和守门炮静态配置已同步")
print("[PASS] 一体托盘、八卡、交汇地图与收纳系统菜单契约存在")
print("[PASS] BGM、单发炮、连发炮资源存在，音画限时逻辑存在")
print("[PASS] 中毒图标 PNG 有效，背景/宫殿/糖果炮使用缓存程序绘制")
print("[PASS] 点击与拖拽均允许在整条道路任意位置部署")
print("[PASS] HTML 内联 JavaScript 语法检查通过")

assert "menu-version" not in HTML.read_text(encoding="utf-8")
