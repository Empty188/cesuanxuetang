/**
 * Restore all Chinese UI strings in RaceSimulator3D.vue (UTF-8).
 * Run: node scripts/restore-race3d-chinese.mjs
 */
import { readFileSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const path = join(dirname(fileURLToPath(import.meta.url)), '../src/components/simulation/RaceSimulator3D.vue')
const raw = readFileSync(path, 'utf8')
const eol = raw.includes('\r\n') ? '\r\n' : '\n'
let s = raw.replace(/\r\n/g, '\n')

const pairs = [
  ["strategyLabel: { type: String, default: '????' }", "strategyLabel: { type: String, default: '贪心算法' }"],
  [
    '  minimalChrome: { type: Boolean, default: false },\n})',
    '  minimalChrome: { type: Boolean, default: false },\n  roundOutcomes: { type: Array, default: () => [] },\n})',
  ],
  [
    "const powerT = computed(() => props.currentRoundData?.studentT ?? props.currentRoundData?.t ?? '?')",
    "const powerT = computed(() => props.currentRoundData?.studentT ?? props.currentRoundData?.t ?? '—')",
  ],
  [
    "const powerQ = computed(() => props.currentRoundData?.q ?? '?')",
    "const powerQ = computed(() => props.currentRoundData?.q ?? '—')",
  ],
  ["if (d == null) return '???'", "if (d == null) return '待开战'"],
  ['if (d > 0) return `??? +${d}`', 'if (d > 0) return `田忌胜 +${d}`'],
  ['if (d < 0) return `??? ${d}`', 'if (d < 0) return `齐王胜 ${d}`'],
  ["return '?? 0'", "return '平局 0'"],
  [
    "const ROUND_NAMES = ['???', '???', '???', '???', '???']\n\nfunction roundLabel(index) {\n  return ROUND_NAMES[index] ?? `?${index + 1}?`\n}",
    "const ROUND_NAMES = ['第一轮', '第二轮', '第三轮', '第四轮', '第五轮']\n\nfunction roundLabel(index) {\n  return ROUND_NAMES[index] ?? `第${index + 1}轮`\n}",
  ],
  [
    "tag: t === q ? '??' : t > q ? '???' : '???',",
    "tag: t === q ? '持平' : t > q ? '田忌↑' : '齐王↑',",
  ],
  ['ctx.fillText(`?${index}?`, canvas.width / 2, 28)', 'ctx.fillText(`第${index + 1}轮`, canvas.width / 2, 28)'],
  ['ctx.fillText(`?${index + 1}?`, canvas.width / 2, 28)', 'ctx.fillText(`第${index + 1}轮`, canvas.width / 2, 28)'],
  [
    "ctx.fillText(side === 'tianji' ? '????' : '????', canvas.width / 2, 92)",
    "ctx.fillText(side === 'tianji' ? '田忌战马' : '齐王战马', canvas.width / 2, 92)",
  ],
  ["bannerEl.textContent = '???'", "bannerEl.textContent = '派兵室'"],
  ["buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, '??', '????')", "buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, '起点', '起跑线')"],
  ["buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, '??', '???')", "buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, '起点', '起跑线')"],
  ["buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, '??', '????')", "buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, '终点', '决胜线')"],
  ["buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, '??', '???')", "buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, '终点', '决胜线')"],
  ["createCharacterFigure('??', 0x3d7ea6, -8.5, -9.5, Math.PI / 2)", "createCharacterFigure('田忌', 0x3d7ea6, -8.5, -9.5, Math.PI / 2)"],
  ["createCharacterFigure('??', 0x9b2d2d, 8.5, -9.5, -Math.PI / 2)", "createCharacterFigure('齐王', 0x9b2d2d, 8.5, -9.5, -Math.PI / 2)"],
  [
    "    const tag =\n      tPow === qPow ? '??' : tPow > qPow ? '???' : '???'",
    "    const tag =\n      tPow === qPow ? '持平' : tPow > qPow ? '田忌↑' : '齐王↑'",
  ],
  ["el.textContent = `??{i + 1}??${tag}`", "el.textContent = `第${i + 1}场 · ${tag}`"],
  ["{{ venue === 'dispatch' ? '??? ? ????' : '???? ? ????' }}", "{{ venue === 'dispatch' ? '派兵室 · 排兵布阵' : '跑道赛场 · 对战演示' }}"],
  [
    '            ? 3D ??????????? 1?n ?????????????????',
    '            在 3D 马场中拖动战马，调整第 1～n 场出战顺序；点击「出战」进入跑道。',
  ],
  [
    '            ?? 3D ????????????????? 1?n ???????????',
    '            在 3D 马场中拖动战马，调整第 1～n 场出战顺序；点击「出战」进入跑道。',
  ],
  ['<template v-else>????????????????????</template>', '<template v-else>镜头可切换全景、赛道特写与决策对比视图。</template>'],
  ['<template v-else>??????????????????</template>', '<template v-else>镜头可切换全景、赛道特写与决策对比视图。</template>'],
  ["@click=\"setCameraMode('panorama')\">??</button>", "@click=\"setCameraMode('panorama')\">全景</button>"],
  ["@click=\"setCameraMode('track')\">????</button>", "@click=\"setCameraMode('track')\">赛道特写</button>"],
  ["@click=\"setCameraMode('decision')\">????</button>", "@click=\"setCameraMode('decision')\">决策对比</button>"],
  [
    '      ????????????????????????',
    '      进入三维虚拟仿真后，将在此显示派兵室或跑道赛场。',
  ],
  [
    '<motion class="decision-title">?????? ? ? {{ displayRound || \'?\' }} ?</motion>',
    '<div class="decision-title">各场战力对比 · 第 {{ displayRound || \'—\' }} 场</div>',
  ],
  [
    '<div class="decision-title">?????? ? ? {{ displayRound || \'?\' }} ?</div>',
    '<div class="decision-title">各场战力对比 · 第 {{ displayRound || \'—\' }} 场</div>',
  ],
  [
    '<div class="decision-title">?????? {{ displayRound || \'?\' }} ??</div>',
    '<div class="decision-title">各场战力对比 · 第 {{ displayRound || \'—\' }} 场</div>',
  ],
  ['<span class="mono">?{{ row.round }}?</span>', '<span class="mono">第{{ row.round }}场</span>'],
  ['<span class="race3d-hud-label">????</span><strong>{{ strategyLabel }}</strong>', '<span class="race3d-hud-label">策略</span><strong>{{ strategyLabel }}</strong>'],
  ['<span class="race3d-hud-label">??</span><strong>{{ strategyLabel }}</strong>', '<span class="race3d-hud-label">策略</span><strong>{{ strategyLabel }}</strong>'],
  [
    '<span class="race3d-hud-label">????</span><strong>{{ horseCount }} ? ? ? {{ totalRounds || horseCount }} ?</strong>',
    '<span class="race3d-hud-label">马匹</span><strong>{{ horseCount }} 匹 · 共 {{ totalRounds || horseCount }} 场</strong>',
  ],
  [
    '<span class="race3d-hud-label">??</span><strong>{{ horseCount }} ? ? ? {{ totalRounds || horseCount }} ?</strong>',
    '<span class="race3d-hud-label">马匹</span><strong>{{ horseCount }} 匹 · 共 {{ totalRounds || horseCount }} 场</strong>',
  ],
  ['<span class="race3d-hud-label">? {{ displayRound }} ?</span>', '<span class="race3d-hud-label">第 {{ displayRound }} 场</span>'],
  [
    '<span class="race3d-hud-label">????</span><span class="mono">?? {{ powerT }} ? ?? {{ powerQ }}</span>',
    '<span class="race3d-hud-label">本场战力</span><span class="mono">田忌 {{ powerT }} · 齐王 {{ powerQ }}</span>',
  ],
  ['<span class="race3d-hud-label">????</span><span>{{ roundHint }}</span>', '<span class="race3d-hud-label">排兵策略</span><span>{{ roundHint }}</span>'],
  [
    '<span class="race3d-hud-label">??</span><strong>{{ selectedSide === \'tianji\' ? \'??\' : \'??\' }}</strong>',
    '<span class="race3d-hud-label">选中</span><strong>{{ selectedSide === \'tianji\' ? \'田忌\' : \'齐王\' }}</strong>',
  ],
  [
    "<span class=\"race3d-hud-label\">???</span><strong>{{ selectedSide === 'tianji' ? '???' : '???' }}</strong>",
    "<span class=\"race3d-hud-label\">选中</span><strong>{{ selectedSide === 'tianji' ? '田忌' : '齐王' }}</strong>",
  ],
  ['<div v-if="animating" class="race3d-hud-pill">??????</div>', '<div v-if="animating" class="race3d-hud-pill">赛马动画中…</motion>'],
]

let misses = 0
for (const [from, to] of pairs) {
  if (s.includes(from)) {
    s = s.split(from).join(to)
  } else {
    misses++
  }
}

s = s.replace(/<\/?motion/g, (m) => (m.startsWith('</') ? '</div' : '<div'))

const sideBlock = `      <aside v-if="visible && tianjiLineup.length" class="race3d-side-board side-tianji">
        <header class="side-board-head">田忌</header>
        <p class="side-board-sub muted small">己方战马战力</p>
        <ul class="side-board-list">
          <li
            v-for="(power, i) in tianjiLineup"
            :key="\`tj-\${i}-\${power}\`"
            class="side-board-item"
            :class="{ active: activeRoundIndex === i, 'side-win': roundOutcome(i)?.side === 'tianji' }"
          >
            <span class="side-horse-no">{{ roundLabel(i) }}</span>
            <div class="side-item-right">
              <strong class="side-power">{{ power }}</strong>
              <span v-if="roundOutcome(i)" class="side-outcome" :class="roundOutcome(i).side">
                {{ roundOutcome(i).label }}
              </span>
            </div>
          </li>
        </ul>
      </aside>
      <aside v-if="visible && qiLineup.length" class="race3d-side-board side-qin">
        <header class="side-board-head">齐王</header>
        <p class="side-board-sub muted small">对手战马战力</p>
        <ul class="side-board-list">
          <li
            v-for="(power, i) in qiLineup"
            :key="\`qin-\${i}-\${power}\`"
            class="side-board-item"
            :class="{ active: activeRoundIndex === i, 'side-win': roundOutcome(i)?.side === 'qi' }"
          >
            <span class="side-horse-no">{{ roundLabel(i) }}</span>
            <div class="side-item-right">
              <strong class="side-power">{{ power }}</strong>
              <span v-if="roundOutcome(i)" class="side-outcome" :class="roundOutcome(i).side">
                {{ roundOutcome(i).label }}
              </span>
            </div>
          </li>
        </ul>
      </aside>`

const start = s.indexOf('<aside v-if="visible && tianjiLineup.length"')
const end = s.indexOf('</aside>', s.indexOf('<aside v-if="visible && qiLineup.length"')) + '</aside>'.length
if (start >= 0 && end > start) {
  s = s.slice(0, start) + sideBlock + s.slice(end)
}

if (!s.includes('.side-outcome.tianji')) {
  s = s.replace(
    '.side-power {',
    `.side-item-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.side-outcome {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 6px;
  white-space: nowrap;
}

.side-outcome.tianji {
  background: rgba(26, 122, 58, 0.2);
  color: #1a7a3a;
}

.side-outcome.qi {
  background: rgba(155, 45, 45, 0.2);
  color: #9b2d2d;
}

.side-outcome.draw {
  background: rgba(120, 100, 20, 0.15);
  color: #6b5a10;
}

.side-board-item.side-win {
  box-shadow: inset 0 0 0 1px rgba(201, 162, 39, 0.55);
}

.side-power {`,
  )
}

if (!s.includes('-round-v2')) {
  s = s.replace(
    'const key = `${side}-${index}-${power}`',
    'const key = `${side}-${index}-${power}-round-v2`',
  )
  s = s.replace(
    'const key = `${side}-${index}-${power}-round`',
    'const key = `${side}-${index}-${power}-round-v2`',
  )
}

const out = eol === '\r\n' ? s.replace(/\n/g, '\r\n') : s
writeFileSync(path, out, 'utf8')

const bad = /\?\?[^?]|'\?\?\?'/.test(out.replace(/\?\? ''/g, '').replace(/\?\? 0/g, '').replace(/\?\? props/g, '').replace(/\?\? `/g, ''))
console.log(
  out.includes('田忌') && out.includes('第一轮') ? 'restore ok' : 'restore incomplete',
  'misses:',
  misses,
  'maybeBad:',
  bad,
)
