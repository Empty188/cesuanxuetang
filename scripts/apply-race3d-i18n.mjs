/**
 * Wire RaceSimulator3D.vue to race3dText.js (encoding-safe Chinese).
 */
import { readFileSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const vuePath = join(dirname(fileURLToPath(import.meta.url)), '../src/components/simulation/RaceSimulator3D.vue')
const simPath = join(dirname(fileURLToPath(import.meta.url)), '../src/components/simulation/RaceSimulator.vue')

let s = readFileSync(vuePath, 'utf8').replace(/\r\n/g, '\n')

if (!s.includes("from './race3dText.js'")) {
  s = s.replace(
    "import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'\n",
    "import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'\nimport {\n  Z,\n  roundName,\n  roundField,\n  compareRoundLabel,\n  decisionTitle,\n  resultDeltaText,\n  powerCompareTag,\n  horseSideLabel,\n  cmpLineTag,\n  horsesCountLine,\n  powerLine,\n} from './race3dText.js'\n",
  )
}

s = s.replace(
  /strategyLabel: \{ type: String, default: '[^']*' \}/,
  'strategyLabel: { type: String, default: Z.greedy }',
)

s = s.replace(
  /const powerT = computed\(\(\) => props\.currentRoundData\?\.studentT \?\? props\.currentRoundData\?\.t \?\? '[^']*'\)/,
  'const powerT = computed(() => props.currentRoundData?.studentT ?? props.currentRoundData?.t ?? Z.emDash)',
)
s = s.replace(
  /const powerQ = computed\(\(\) => props\.currentRoundData\?\.q \?\? '[^']*'\)/,
  'const powerQ = computed(() => props.currentRoundData?.q ?? Z.emDash)',
)

s = s.replace(
  /const resultText = computed\(\(\) => \{[\s\S]*?return '[^']* 0'\n\}\)/,
  `const resultText = computed(() => resultDeltaText(props.currentRoundData?.delta))`,
)

s = s.replace(
  /const ROUND_NAMES = \[[^\]]*\]\n\nfunction roundLabel\(index\) \{\n  return ROUND_NAMES\[index\] \?\? `[^`]*`\n\}/,
  'function roundLabel(index) {\n  return roundName(index)\n}',
)

s = s.replace(
  /tag: t === q \? '[^']*' : t > q \? '[^']*' : '[^']*',/,
  'tag: powerCompareTag(t, q),',
)

s = s.replace(
  /ctx\.fillText\(`[^`]*`, canvas\.width \/ 2, 28\)/,
  'ctx.fillText(roundName(index), canvas.width / 2, 28)',
)

s = s.replace(
  /ctx\.fillText\(side === 'tianji' \? '[^']*' : '[^']*', canvas\.width \/ 2, 92\)/,
  'ctx.fillText(horseSideLabel(side), canvas.width / 2, 92)',
)

s = s.replace(/bannerEl\.textContent = '[^']*'/, 'bannerEl.textContent = Z.dispatchRoom')

s = s.replace(
  /buildFlagMarker\(0, TRACK_START_Z, 0x2e8b57, '[^']*', '[^']*'\)/,
  'buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, Z.startLine, Z.startSub)',
)
s = s.replace(
  /buildFlagMarker\(0, TRACK_FINISH_Z, 0xc9a227, '[^']*', '[^']*'\)/,
  'buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, Z.finishLine, Z.finishSub)',
)

s = s.replace(
  /createCharacterFigure\('[^']*', 0x3d7ea6/,
  "createCharacterFigure(Z.tianji, 0x3d7ea6",
)
s = s.replace(
  /createCharacterFigure\('[^']*', 0x9b2d2d/,
  "createCharacterFigure(Z.qi, 0x9b2d2d",
)

s = s.replace(
  /const tag =\n      tPow === qPow \? '[^']*' : tPow > qPow \? '[^']*' : '[^']*'/,
  'const tag = powerCompareTag(tPow, qPow)',
)

s = s.replace(
  /el\.textContent = `[^`]*`/,
  'el.textContent = cmpLineTag(i, tag)',
)

// bump texture cache
s = s.replace(/-round-v\d+/, '-round-v3')
if (!s.includes('-round-v3')) {
  s = s.replace(
    /const key = `\$\{side\}-\$\{index\}-\$\{power\}[^`]*`/,
    'const key = `${side}-${index}-${power}-round-v3`',
  )
}

// template: title & lead
s = s.replace(
  /\{\{ venue === 'dispatch' \? '[^']*' : '[^']*' \}\}/,
  "{{ venue === 'dispatch' ? Z.dispatchTitle : Z.trackTitle }}",
)

s = s.replace(
  /<template v-if="venue === 'dispatch'">\s*[^\n<]+\s*<\/template>/,
  '<template v-if="venue === \'dispatch\'">{{ Z.dispatchLead }}</template>',
)
s = s.replace(
  /<template v-else>[^<]*<\/template>/,
  "<template v-else>{{ Z.trackLead }}</template>",
)

s = s.replace(
  /@click="setCameraMode\('panorama'\)">[^<]*</,
  '@click="setCameraMode(\'panorama\')">{{ Z.panorama }}<',
)
s = s.replace(
  /@click="setCameraMode\('track'\)">[^<]*</,
  '@click="setCameraMode(\'track\')">{{ Z.trackCam }}<',
)
s = s.replace(
  /@click="setCameraMode\('decision'\)">[^<]*</,
  '@click="setCameraMode(\'decision\')">{{ Z.decisionCam }}<',
)

s = s.replace(
  /<div v-if="!visible && !minimalChrome" class="race3d-placeholder muted">\s*[^<]*\s*<\/motion>/,
  '<div v-if="!visible && !minimalChrome" class="race3d-placeholder muted">{{ Z.placeholder }}</div>',
)
s = s.replace(
  /<div v-if="!visible && !minimalChrome" class="race3d-placeholder muted">\s*[^<]*\s*<\/div>/,
  '<div v-if="!visible && !minimalChrome" class="race3d-placeholder muted">{{ Z.placeholder }}</div>',
)

// side boards
const sideBlock = `      <aside v-if="visible && tianjiLineup.length" class="race3d-side-board side-tianji">
        <header class="side-board-head">{{ Z.tianji }}</header>
        <p class="side-board-sub muted small">{{ Z.tianjiSub }}</p>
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
        <header class="side-board-head">{{ Z.qi }}</header>
        <p class="side-board-sub muted small">{{ Z.qiSub }}</p>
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

const sideStart = s.indexOf('<aside v-if="visible && tianjiLineup.length"')
const sideEnd = s.indexOf('</aside>', s.indexOf('<aside v-if="visible && qiLineup.length"')) + '</aside>'.length
if (sideStart >= 0 && sideEnd > sideStart) {
  s = s.slice(0, sideStart) + sideBlock + s.slice(sideEnd)
}

s = s.replace(
  /<div class="decision-title">[^<]*<\/div>/,
  '<div class="decision-title">{{ decisionTitle(displayRound) }}</motion>',
)

s = s.replace(
  /<span class="mono">\?{{ row\.round }}\?<\/span>/,
  '<span class="mono">{{ compareRoundLabel(row.round) }}</span>',
)

s = s.replace(
  /<span class="race3d-hud-label">[^<]*<\/span><strong>\{\{ strategyLabel \}\}<\/strong>/,
  '<span class="race3d-hud-label">{{ Z.strategy }}</span><strong>{{ strategyLabel }}</strong>',
)

s = s.replace(
  /<span class="race3d-hud-label">[^<]*<\/span><strong>\{\{ horseCount \}\}[^<]*\{\{ totalRounds \|\| horseCount \}\}[^<]*<\/strong>/,
  '<span class="race3d-hud-label">{{ Z.horses }}</span><strong>{{ horsesCountLine(horseCount, totalRounds || horseCount) }}</strong>',
)

s = s.replace(
  /<span class="race3d-hud-label">\? \{\{ displayRound \}\} \?<\/span>/,
  '<span class="race3d-hud-label">{{ Z.roundHud }} {{ displayRound }} {{ Z.roundHudSuffix }}</span>',
)

s = s.replace(
  /<span class="race3d-hud-label">[^<]*<\/span><span class="mono">[^<]*\{\{ powerQ \}\}<\/span>/,
  '<span class="race3d-hud-label">{{ Z.battlePower }}</span><span class="mono">{{ powerLine(powerT, powerQ) }}</span>',
)

s = s.replace(
  /<span class="race3d-hud-label">[^<]*<\/span><span>\{\{ roundHint \}\}<\/span>/,
  '<span class="race3d-hud-label">{{ Z.pickStrategy }}</span><span>{{ roundHint }}</span>',
)

s = s.replace(
  /<span class="race3d-hud-label">[^<]*<\/span><strong>\{\{ selectedSide === 'tianji' \? '[^']*' : '[^']*' \}\}<\/strong>/,
  "<span class=\"race3d-hud-label\">{{ Z.selected }}</span><strong>{{ selectedSide === 'tianji' ? Z.tianji : Z.qi }}</strong>",
)

s = s.replace(
  /<div v-if="animating" class="race3d-hud-pill">[^<]*<\/div>/,
  '<div v-if="animating" class="race3d-hud-pill">{{ Z.animating }}</div>',
)

writeFileSync(vuePath, s.replace(/\n/g, '\r\n'), 'utf8')

// RaceSimulator.vue outcomes
let sim = readFileSync(simPath, 'utf8')
if (!sim.includes("from './race3dText.js'")) {
  sim = sim.replace(
    /<script setup>\n/,
    "<script setup>\nimport { outcomeLabel } from './race3dText.js'\n",
  )
}
sim = sim.replace(
  /label: d > 0 \? '[^']*' : d < 0 \? '[^']*' : '[^']*',/,
  'label: outcomeLabel(d),',
)
writeFileSync(simPath, sim, 'utf8')

console.log('i18n applied', s.includes('Z.tianji'), s.includes("from './race3dText.js'"))
