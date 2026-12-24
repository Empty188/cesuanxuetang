import { readFileSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const dir = dirname(fileURLToPath(import.meta.url))
const path = join(dir, '../src/components/simulation/RaceSimulator3D.vue')
let s = readFileSync(path, 'utf8')

const fixes = [
  ["default: '????'", "default: '贪心算法'"],
  ["?? props.currentRoundData?.t ?? '??)", "?? props.currentRoundData?.t ?? '—')"],
  ["?? props.currentRoundData?.q ?? '??)", "?? props.currentRoundData?.q ?? '—')"],
  ["if (d == null) return '????", "if (d == null) return '待开战'"],
  ['if (d > 0) return `????+', 'if (d > 0) return `田忌胜 +'],
  ['if (d < 0) return `????', 'if (d < 0) return `秦王胜 '],
  ["return '?? 0'", "return '平局 0'"],
  ["tag: t === q ? '??' : t > q ? '???? : '????", "tag: t === q ? '持平' : t > q ? '田忌↑' : '秦王↑'"],
  ["ctx.fillText(side === 'tianji' ? '????' : '????',", "ctx.fillText(side === 'tianji' ? '田忌战马' : '秦王战马',"],
  ["bannerEl.textContent = '????", "bannerEl.textContent = '派兵室'"],
  ["buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, '??', '?????)", "buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, '起点', '鸣锣开赛')"],
  ["buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, '??', '????')", "buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, '终点', '夺旗凯旋')"],
  ["tPow === qPow ? '??' : tPow > qPow ? '???? : '????", "tPow === qPow ? '持平' : tPow > qPow ? '田忌↑' : '秦王↑'"],
  ["selectedSide === 'tianji' ? '???? : '????", "selectedSide === 'tianji' ? '田忌马' : '秦王马'"],
  ['race3d-hud-pill">???????/motion>', 'race3d-hud-pill">赛马冲刺中…</div>'],
  ['race3d-hud-pill">???????/motion>', 'race3d-hud-pill">赛马冲刺中…</div>'],
  ['/** ??????????????????????*/', '/** 去除纯色底（黑/深灰），保留扁平风战马主体 */'],
]

for (const [a, b] of fixes) {
  if (s.includes(a)) s = s.replaceAll(a, b)
}

writeFileSync(path, s, 'utf8')
console.log('fixed', path)
