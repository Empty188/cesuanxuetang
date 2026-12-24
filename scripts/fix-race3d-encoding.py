# -*- coding: utf-8 -*-
from pathlib import Path

path = Path(__file__).resolve().parents[1] / "src/components/simulation/RaceSimulator3D.vue"
s = path.read_text(encoding="utf-8", errors="replace")

fixes = [
    ("default: '????'", "default: '贪心算法'"),
    ("?? props.currentRoundData?.t ?? '??)", "?? props.currentRoundData?.t ?? '—')"),
    ("?? props.currentRoundData?.q ?? '??)", "?? props.currentRoundData?.q ?? '—')"),
    ("if (d == null) return '????", "if (d == null) return '待开战'"),
    ("if (d > 0) return `????+", "if (d > 0) return `田忌胜 +"),
    ("if (d < 0) return `????", "if (d < 0) return `秦王胜 "),
    ("return '?? 0'", "return '平局 0'"),
    ("tag: t === q ? '??' : t > q ? '???? : '????", "tag: t === q ? '持平' : t > q ? '田忌↑' : '秦王↑'"),
    ("ctx.fillText(side === 'tianji' ? '????' : '????',", "ctx.fillText(side === 'tianji' ? '田忌战马' : '秦王战马',"),
    ("bannerEl.textContent = '????", "bannerEl.textContent = '派兵室'"),
    ("buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, '??', '?????)", "buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, '起点', '鸣锣开赛')"),
    ("buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, '??', '????')", "buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, '终点', '夺旗凯旋')"),
    ("tPow === qPow ? '??' : tPow > qPow ? '???? : '????", "tPow === qPow ? '持平' : tPow > qPow ? '田忌↑' : '秦王↑'"),
    ("<h3 class=\"race3d-title\">??????", "<h3 class=\"race3d-title\">{{ venue === 'dispatch' ? '派兵室 · 三维排阵' : '三维战场"),
    ("???? 3D ??</h3>", "演示' }}</h3>"),
    ("绿色草幕赛场", "<template v-if=\"venue === 'dispatch'\">拖动 3D 战马调整双方出场顺序，再进入跑道观战。</template><template v-else>跑道赛场"),
    ("体型随战力缩放", "战马沿赛道冲刺演示。</template>"),
    (">全景<", ">全景<"),
    (">赛道特写<", ">赛道特写<"),
    (">决策俯视<", ">决策俯视<"),
    ("进入三维虚拟仿真后，将在此显示派兵室或跑道赛场", "进入三维虚拟仿真后，将在此显示派兵室或跑道赛场。"),
    ("己方战马战力", "己方战马战力"),
    ("对手战马战力", "对手战马战力"),
    ("战力对比（第", "战力对比（第"),
    ("当前策略", "当前策略"),
    ("出战马匹", "出战马匹"),
    ("已选中", "已选中"),
    ("赛马冲刺中", "赛马冲刺中…"),
    ("selectedSide === 'tianji' ? '???? : '????", "selectedSide === 'tianji' ? '田忌马' : '秦王马'"),
    ("race3d-hud-pill\">???????/motion>", "race3d-hud-pill\">赛马冲刺中…</motion>"),
    ("/** ??????????????????????*/", "/** 去除纯色底（黑/深灰），保留扁平风战马主体 */"),
]

for a, b in fixes:
    if a in s:
        s = s.replace(a, b)

# fix broken hud pill closing tag
s = s.replace("赛马冲刺中…</motion>", "赛马冲刺中…</div>")
s = s.replace("???????/motion>", "赛马冲刺中…</div>")
s = s.replace("???????/div>", "赛马冲刺中…</motion>")

path.write_text(s, encoding="utf-8")
print("fixed", path)
