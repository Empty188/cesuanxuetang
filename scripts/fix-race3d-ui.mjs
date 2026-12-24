import { readFileSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const path = join(dirname(fileURLToPath(import.meta.url)), '../src/components/simulation/RaceSimulator3D.vue')
let s = readFileSync(path, 'utf8')

const block = `      <aside v-if="visible && tianjiLineup.length" class="race3d-side-board side-tianji">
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
            <motion class="side-item-right">
              <strong class="side-power">{{ power }}</strong>
              <span v-if="roundOutcome(i)" class="side-outcome" :class="roundOutcome(i).side">
                {{ roundOutcome(i).label }}
              </span>
            </motion>
          </li>
        </ul>
      </aside>`

// fix motion in block
const blockFixed = block.replace(/<\/?motion/g, (m) => m.replace('motion', 'div'))

const start = s.indexOf('<aside v-if="visible && tianjiLineup.length"')
const end = s.indexOf('</aside>', s.indexOf('<aside v-if="visible && qiLineup.length"')) + '</aside>'.length
if (start < 0) throw new Error('aside block not found')
s = s.slice(0, start) + blockFixed + s.slice(end)

// script fixes
s = s.replace("strategyLabel: { type: String, default: '????' }", "strategyLabel: { type: String, default: '贪心算法' }")
s = s.replace(
  /minimalChrome: \{ type: Boolean, default: false \},\n\}\)/,
  `minimalChrome: { type: Boolean, default: false },
  roundOutcomes: { type: Array, default: () => [] },
})`,
)

if (!s.includes('function roundLabel')) {
  s = s.replace(
    'const compareRows = computed(() => {',
    `const ROUND_NAMES = ['第一轮', '第二轮', '第三轮', '第四轮', '第五轮']

function roundLabel(index) {
  return ROUND_NAMES[index] ?? \`第\${index + 1}轮\`
}

function roundOutcome(index) {
  const item = props.roundOutcomes?.[index]
  return item && item.label ? item : null
}

const compareRows = computed(() => {`,
  )
}

s = s.replace(
  `const powerT = computed(() => props.currentRoundData?.studentT ?? props.currentRoundData?.t ?? '?')`,
  `const powerT = computed(() => props.currentRoundData?.studentT ?? props.currentRoundData?.t ?? '—')`,
)
s = s.replace(
  `const powerQ = computed(() => props.currentRoundData?.q ?? '?')`,
  `const powerQ = computed(() => props.currentRoundData?.q ?? '—')`,
)
s = s.replace(
  `if (d == null) return '???'`,
  `if (d == null) return '待开战'`,
)
s = s.replace('if (d > 0) return `??? +${d}`', 'if (d > 0) return `田忌胜 +${d}`')
s = s.replace('if (d < 0) return `??? ${d}`', 'if (d < 0) return `齐王胜 ${d}`')
s = s.replace("return '?? 0'", "return '平局 0'")
s = s.replace(
  "tag: t === q ? '??' : t > q ? '???' : '???',",
  "tag: t === q ? '持平' : t > q ? '田忌↑' : '齐王↑',",
)

if (!s.includes('.side-item-right')) {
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

writeFileSync(path, s, 'utf8')
console.log('fixed ui')
