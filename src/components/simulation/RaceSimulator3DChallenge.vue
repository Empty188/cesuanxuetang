<script setup>
import { computed } from 'vue'
import RaceSimulator3D from './RaceSimulator3D.vue'

const props = defineProps({
  sim3dPhase: { type: String, default: 'dispatch' },
  horseCount: { type: Number, default: 3 },
  maxHorses: { type: Number, default: 5 },
  horsesDeployed: { type: Boolean, default: false },
  tianjiLineup: { type: Array, default: () => [] },
  qiLineup: { type: Array, default: () => [] },
  challengePhase: { type: String, default: 'setup' },
  activeRoundIndex: { type: Number, default: -1 },
  currentRoundData: { type: Object, default: null },
  displayRound: { type: Number, default: 0 },
  roundTotal: { type: Number, default: 0 },
  displayMoney: { type: Number, default: 0 },
  challengeSummary: { type: Object, default: null },
  lastDelta: { type: Number, default: null },
  roundOutcomes: { type: Array, default: () => [] },
  trackRounds: { type: Array, default: () => [] },
  currentRoundIndex: { type: Number, default: 0 },
})

const emit = defineEmits([
  'close',
  'update:horseCount',
  'deploy-horses',
  'enter-track',
  'next-round',
  'reorder',
  'back-dispatch',
  'restart',
])

const venue = computed(() => (props.sim3dPhase === 'track' ? 'track' : 'dispatch'))
const sceneActive = computed(() => {
  if (props.sim3dPhase === 'track') return true
  if (props.sim3dPhase === 'dispatch') {
    return props.tianjiLineup.length > 0 && props.qiLineup.length > 0
  }
  return false
})
const enableDrag = computed(() => props.sim3dPhase === 'dispatch' && props.challengePhase === 'setup')

const phaseTitle = computed(() => {
  if (props.sim3dPhase === 'dispatch') return '派兵室 · 排兵布阵'
  if (props.sim3dPhase === 'track') return '古代赛马场 · 驰道对战'
  return '战果结算'
})

const horseRoundCount = computed(() =>
  Math.max(props.tianjiLineup.length, props.qiLineup.length, props.horseCount, 1),
)

const canBattle = computed(
  () =>
    props.sim3dPhase === 'dispatch' &&
    props.challengePhase === 'setup' &&
    props.tianjiLineup.length > 0 &&
    props.tianjiLineup.length === props.qiLineup.length,
)

const ROUND_LABELS = ['第一轮', '第二轮', '第三轮', '第四轮', '第五轮']

function roundTitle(i) {
  return ROUND_LABELS[i] ?? `第${i + 1}轮`
}

function isRoundRevealed(i) {
  return props.challengePhase === 'done' || i <= props.currentRoundIndex
}
</script>

<template>
  <div class="sim3d-experience" role="dialog" aria-modal="true" aria-label="三维虚拟仿真实验">
    <header class="sim3d-topbar">
      <div>
        <p class="sim3d-kicker">三维虚拟仿真实验</p>
        <h2 class="sim3d-heading">{{ phaseTitle }}</h2>
      </div>
      <button type="button" class="btn ghost" @click="emit('close')">结束实验</button>
    </header>

    <aside v-if="sim3dPhase === 'dispatch'" class="sim3d-sidebar">
      <section class="sim3d-panel">
        <h3>排兵布阵</h3>
        <p class="muted small">
          根据上一页设置的战力，左右各 <strong>{{ horseRoundCount }} 匹</strong> 战马已列阵。在马舍拴马区<strong>拖动</strong>马匹调整第
          1～{{ horseRoundCount }} 场出战顺序。
        </p>
        <ul class="sim3d-tips muted small">
          <li><strong>左侧 · 田忌</strong>（你的马）：拖拽调整出场顺序。</li>
          <li><strong>右侧 · 齐王</strong>（对手的马）：可拖拽调整齐王出战顺序。</li>
        </ul>
        <div class="sim3d-order-preview">
          <div class="order-col">
            <span class="lbl">田忌（左）</span>
            <span v-for="(p, i) in tianjiLineup" :key="`t-${i}`" class="mono chip tj">第{{ i + 1 }}场 · {{ p }}</span>
          </div>
          <div class="order-col">
            <span class="lbl">齐王（右）</span>
            <span v-for="(p, i) in qiLineup" :key="`q-${i}`" class="mono chip qi">第{{ i + 1 }}场 · {{ p }}</span>
          </div>
        </div>
      </section>
    </aside>

    <aside v-else-if="sim3dPhase === 'track'" class="sim3d-sidebar">
      <section class="sim3d-panel sim3d-panel-track">
        <h3>{{ horseRoundCount }} 场对战</h3>
        <p class="mono sim3d-silver">累计银币：{{ displayMoney >= 0 ? '+' : '' }}{{ displayMoney }}</p>
        <ul class="track-rounds-list">
          <li
            v-for="(row, i) in trackRounds"
            :key="`tr-${i}-${row.round}`"
            class="track-round-item"
            :class="{
              active: i === currentRoundIndex && challengePhase === 'playing',
              done: isRoundRevealed(i),
              pending: !isRoundRevealed(i),
            }"
          >
            <span class="track-round-label">{{ roundTitle(i) }}</span>
            <template v-if="isRoundRevealed(i)">
              <span class="track-round-match muted small">
                田忌 {{ row.studentT ?? row.t }} vs 齐王 {{ row.q }}
              </span>
              <span
                class="track-round-delta"
                :class="{ win: row.delta > 0, lose: row.delta < 0, draw: row.delta === 0 }"
              >
                {{ row.delta > 0 ? '+' : '' }}{{ row.delta }}
              </span>
            </template>
            <span v-else class="track-round-pending muted small">待出战</span>
          </li>
        </ul>
        <button type="button" class="btn btn-next-round" @click="emit('next-round')">
          {{ displayRound >= roundTotal ? '查看战果' : '下一场' }}
        </button>
      </section>
    </aside>

    <aside v-else class="sim3d-sidebar sim3d-sidebar-result">
      <section class="sim3d-panel sim3d-panel-result">
        <h3 class="result-subtitle">虚拟仿真结束</h3>
        <div class="result-hero">
          <p v-if="challengeSummary" class="result-banner" :class="challengeSummary.tianjiOutcome">
            <template v-if="challengeSummary.tianjiOutcome === 'win'">田忌方胜利</template>
            <template v-else-if="challengeSummary.tianjiOutcome === 'lose'">田忌方失利</template>
            <template v-else>双方持平</template>
          </p>
        </div>
        <div class="btn-row">
          <button type="button" class="btn" @click="emit('back-dispatch')">返回派兵室</button>
          <button type="button" class="btn secondary" @click="emit('restart')">再玩一次</button>
          <button type="button" class="btn ghost" @click="emit('close')">结束实验</button>
        </div>
      </section>
    </aside>

    <div class="sim3d-stage">
      <div v-if="sim3dPhase === 'dispatch'" class="dispatch-camp-labels" aria-hidden="true">
        <span class="camp-pill camp-tj">田忌 · 左列</span>
        <span class="camp-pill camp-qi">齐王 · 右列</span>
      </div>
      <RaceSimulator3D
        :scene-active="sceneActive"
        mode="challenge"
        :venue="venue"
        :tianji-lineup="tianjiLineup"
        :qi-lineup="qiLineup"
        :total-rounds="horseRoundCount"
        :active-round-index="activeRoundIndex"
        :current-round-data="currentRoundData"
        :challenge-phase="challengePhase"
        strategy-label="挑战模式 · 三维仿真"
        :enable-drag-reorder="enableDrag"
        :round-outcomes="roundOutcomes"
        minimal-chrome
        @reorder="emit('reorder', $event)"
      />
    </div>

    <footer v-if="sim3dPhase === 'dispatch'" class="sim3d-footer">
      <p class="muted small footer-hint">排阵完成后点击下方按钮进入古代赛马场驰道对战</p>
      <button type="button" class="btn btn-battle" :disabled="!canBattle" @click="emit('enter-track')">
        出战
      </button>
    </footer>
  </div>
</template>

<style scoped>
.sim3d-experience {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  grid-template-columns: minmax(240px, 300px) 1fr;
  grid-template-rows: auto 1fr auto;
  background: var(--bg);
}

.sim3d-topbar {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-elevated);
}

.sim3d-kicker {
  margin: 0;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--brand-soft);
}

.sim3d-heading {
  margin: 2px 0 0;
  font-size: 18px;
  color: var(--text-h);
}

.sim3d-sidebar {
  grid-row: 2;
  padding: 14px;
  overflow-y: auto;
  border-right: 1px solid var(--border);
  background: var(--bg-elevated);
}

.sim3d-panel h3 {
  margin: 0 0 8px;
  font-size: 15px;
  color: var(--text-h);
}

.sim3d-tips {
  margin: 10px 0;
  padding-left: 18px;
  line-height: 1.65;
}

.sim3d-order-preview {
  display: grid;
  gap: 12px;
  margin-top: 12px;
}

.order-col {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.order-col .lbl {
  width: 100%;
  font-size: 11px;
  font-weight: 800;
  color: var(--text-muted);
}

.chip {
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 700;
}

.chip.qi {
  background: rgba(155, 45, 45, 0.12);
  color: #9b2d2d;
}

.chip.tj {
  background: rgba(46, 107, 138, 0.12);
  color: #2e6b8a;
}

.sim3d-silver {
  font-size: 18px;
  font-weight: 900;
  margin: 8px 0;
}

.win {
  color: #1a7a3a;
  font-weight: 800;
}

.lose {
  color: #9b2d2d;
  font-weight: 800;
}

.sim3d-stage {
  grid-row: 2;
  position: relative;
  min-height: 0;
  padding: 10px;
  display: flex;
  flex-direction: column;
}

.dispatch-camp-labels {
  position: absolute;
  inset: 16px 12px auto;
  z-index: 8;
  display: flex;
  justify-content: space-between;
  pointer-events: none;
}

.camp-pill {
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.06em;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
}

.camp-tj {
  background: rgba(46, 107, 138, 0.92);
  color: #fff;
}

.camp-qi {
  background: rgba(155, 45, 45, 0.92);
  color: #fff;
}

.sim3d-stage :deep(.race3d-wrap) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.sim3d-stage :deep(.race3d-canvas-wrap) {
  flex: 1;
  height: 100%;
  min-height: 280px;
}

.sim3d-footer {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px 16px 18px;
  border-top: 1px solid var(--border);
  background: var(--bg-elevated);
}

.footer-hint {
  margin: 0;
}

.btn-battle {
  min-width: 200px;
  padding: 12px 48px;
  font-size: 17px;
  font-weight: 900;
  letter-spacing: 0.12em;
}

.btn-battle:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.sim3d-panel-track .track-rounds-list {
  list-style: none;
  margin: 10px 0 14px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.track-round-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--bg);
}

.track-round-item.active {
  border-color: var(--brand);
  box-shadow: 0 0 0 1px rgba(201, 162, 39, 0.35);
}

.track-round-item.pending {
  opacity: 0.72;
}

.track-round-label {
  font-size: 13px;
  font-weight: 900;
  color: var(--text-h);
}

.track-round-match {
  line-height: 1.35;
}

.track-round-delta {
  font-size: 15px;
  font-weight: 900;
  font-family: var(--font-mono, ui-monospace, monospace);
}

.track-round-delta.win {
  color: #1a7a3a;
}

.track-round-delta.lose {
  color: #9b2d2d;
}

.track-round-delta.draw {
  color: #6b5a10;
}

.btn-next-round {
  margin-top: 4px;
  width: 100%;
  min-height: 52px;
  padding: 14px 20px;
  font-size: 18px;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.sim3d-sidebar-result {
  display: flex;
  flex-direction: column;
}

.sim3d-panel-result {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.sim3d-panel-result .result-subtitle {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--text-muted, #666);
  text-align: center;
}

.result-hero {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px 8px;
  min-height: 140px;
}

.sim3d-panel-result .result-banner {
  width: 100%;
  margin: 0;
  padding: 28px 20px;
  border-radius: 14px;
  font-size: 26px;
  font-weight: 900;
  line-height: 1.35;
  text-align: center;
  letter-spacing: 0.06em;
}

.sim3d-panel-result .result-banner.win {
  background: rgba(26, 122, 58, 0.12);
  color: #1a7a3a;
}

.sim3d-panel-result .result-banner.lose {
  background: rgba(155, 45, 45, 0.12);
  color: #9b2d2d;
}

.sim3d-panel-result .result-banner.draw {
  background: rgba(120, 100, 20, 0.1);
  color: #6b5a10;
}

.btn-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.btn-row .btn {
  width: 100%;
}

.sim3d-panel .btn {
  margin-top: 12px;
  width: 100%;
}

@media (max-width: 900px) {
  .sim3d-experience {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto 1fr auto;
  }

  .sim3d-sidebar {
    grid-row: 2;
    border-right: none;
    border-bottom: 1px solid var(--border);
    max-height: 32vh;
  }

  .sim3d-stage {
    grid-row: 3;
  }
}
</style>
