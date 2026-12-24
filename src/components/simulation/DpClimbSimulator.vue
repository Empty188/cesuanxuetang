<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  course: { type: Object, required: true },
})

const sim = computed(() => props.course?.simulation ?? {})
const targetWeight = ref(Number(sim.value.defaultTarget ?? 12))
const minTarget = computed(() => Number(sim.value.minTarget ?? 8))
const maxTarget = computed(() => Number(sim.value.maxTarget ?? 20))
const stones = ref([...(sim.value.defaultStones ?? [2, 3, 5])])
const stoneInput = ref(stones.value.join(' '))
const activeStoneIndex = ref(-1)
const predictionWeight = ref('')
const checked = ref(false)

function parseStones() {
  const parsed = stoneInput.value
    .split(/[\s,，]+/)
    .map((x) => Number(x))
    .filter((x) => Number.isInteger(x) && x > 0 && x <= maxTarget.value)
  stones.value = parsed.length ? Array.from(new Set(parsed)).slice(0, 6) : [2, 3, 5]
  stoneInput.value = stones.value.join(' ')
  activeStoneIndex.value = -1
  checked.value = false
}

function buildRows() {
  const rows = []
  let prev = Array.from({ length: targetWeight.value + 1 }, (_, w) => w === 0)
  rows.push({ label: '空船', stone: 0, reachable: prev })
  stones.value.forEach((stone, idx) => {
    const next = [...prev]
    for (let w = stone; w <= targetWeight.value; w++) {
      if (prev[w - stone]) next[w] = true
    }
    rows.push({ label: `加入石块 ${stone}`, stone, reachable: next, idx })
    prev = next
  })
  return rows
}

const rows = computed(buildRows)
const activeRowIndex = computed(() => {
  if (activeStoneIndex.value < 0) return rows.value.length - 1
  return Math.min(activeStoneIndex.value + 1, rows.value.length - 1)
})
const activeRow = computed(() => rows.value[activeRowIndex.value])
const finalReachable = computed(() => rows.value.at(-1)?.reachable ?? [])
const targetReachable = computed(() => Boolean(finalReachable.value[targetWeight.value]))
const reachableWeights = computed(() =>
  finalReachable.value.map((ok, w) => (ok ? w : null)).filter((w) => w != null),
)
const predictionNumber = computed(() => Number(predictionWeight.value))
const predictionCorrect = computed(
  () => checked.value && Number.isInteger(predictionNumber.value) && finalReachable.value[predictionNumber.value] === true,
)
const activePrompt = computed(() => {
  const prompts = sim.value.questionPrompts ?? []
  if (activeStoneIndex.value < 0) return prompts[0] ?? '先定义状态：dp[w] 表示重量 w 是否能被当前石块组合出来。'
  if (activeStoneIndex.value < stones.value.length - 1) return prompts[1] ?? '加入一块新石头时，想想它会让哪些旧重量变成新重量。'
  return prompts[2] ?? '复盘：如果目标重量可达，说明石块组合可以等价替换大象重量。'
})

function revealNextStone() {
  if (activeStoneIndex.value < stones.value.length - 1) {
    activeStoneIndex.value += 1
    checked.value = false
  }
}

function revealAll() {
  activeStoneIndex.value = stones.value.length - 1
  checked.value = false
}

function reset() {
  activeStoneIndex.value = -1
  predictionWeight.value = ''
  checked.value = false
}

function checkPrediction() {
  checked.value = true
}

watch(targetWeight, () => {
  targetWeight.value = Math.min(maxTarget.value, Math.max(minTarget.value, Number(targetWeight.value) || minTarget.value))
  reset()
})
</script>

<template>
  <div class="dp-lab">
    <section class="lab-hero">
      <div>
        <div class="eyebrow">动态规划虚拟仿真实验</div>
        <h3>曹冲称象：用状态表找出可达重量</h3>
        <p>
          把“大象重量”转化成“石块能否组合出同样重量”的问题。每一格
          <strong>dp[w]</strong> 表示当前石块集合能否凑出重量 w。
        </p>
      </div>
      <div class="control-card">
        <label for="target">目标重量</label>
        <div class="step-control">
          <input id="target" v-model.number="targetWeight" type="range" :min="minTarget" :max="maxTarget" />
          <strong>{{ targetWeight }}</strong>
        </div>
        <label for="stones">石块重量</label>
        <div class="stone-edit">
          <input id="stones" v-model="stoneInput" @change="parseStones" />
          <button type="button" class="btn ghost" @click="parseStones">应用</button>
        </div>
      </div>
    </section>

    <section class="guide">
      <div class="guide-title">引导思考</div>
      <p>{{ activePrompt }}</p>
    </section>

    <section class="grid">
      <div class="panel table-panel">
        <div class="panel-head">
          <div>
            <h4>DP 可达性表</h4>
            <p>逐块加入石头，观察哪些重量从“不可达”变成“可达”。</p>
          </div>
          <div class="actions">
            <button type="button" class="btn" @click="revealNextStone">加入下一块</button>
            <button type="button" class="btn primary" @click="revealAll">显示完整表</button>
            <button type="button" class="btn ghost" @click="reset">重置</button>
          </div>
        </div>

        <div class="dp-table" :style="{ gridTemplateColumns: `140px repeat(${targetWeight + 1}, minmax(42px, 1fr))` }">
          <div class="cell head sticky">阶段</div>
          <div v-for="w in targetWeight + 1" :key="'h-' + w" class="cell head">w={{ w - 1 }}</div>

          <template v-for="(row, rIdx) in rows" :key="row.label">
            <div class="cell row-label" :class="{ active: rIdx === activeRowIndex }">{{ row.label }}</div>
            <div
              v-for="w in targetWeight + 1"
              :key="row.label + '-' + w"
              class="cell value"
              :class="{
                yes: row.reachable[w - 1],
                active: rIdx === activeRowIndex,
                target: w - 1 === targetWeight,
              }"
            >
              {{ row.reachable[w - 1] ? '可达' : '-' }}
            </div>
          </template>
        </div>

        <div class="predict">
          <div>
            <strong>轮到你：</strong>
            预测一个可以被石块组合出的重量，再用表格验证。
          </div>
          <input v-model="predictionWeight" type="number" min="0" :max="targetWeight" placeholder="填写重量" />
          <button type="button" class="btn" @click="checkPrediction">检查</button>
        </div>

        <p v-if="checked" class="feedback" :class="{ good: predictionCorrect, bad: !predictionCorrect }">
          <template v-if="predictionCorrect">预测正确，这个重量可以由当前石块组合出来。</template>
          <template v-else>暂时不可达。试着找一个“旧重量 + 新石块”的组合路径。</template>
        </p>
      </div>

      <div class="panel">
        <h4>称象问题如何变成 DP？</h4>
        <div class="story-steps">
          <div>
            <strong>1. 等价转换</strong>
            <p>船下沉刻度固定后，大象重量可以用石块总重量替代。</p>
          </div>
          <div>
            <strong>2. 状态定义</strong>
            <p>dp[w] 表示“能否用已加入的石块凑出重量 w”。</p>
          </div>
          <div>
            <strong>3. 状态转移</strong>
            <p>加入重量 s 的石块后，如果 dp[w-s] 可达，那么 dp[w] 也可达。</p>
          </div>
        </div>

        <div class="result-card" :class="{ ok: targetReachable }">
          <span>目标 {{ targetWeight }}</span>
          <strong>{{ targetReachable ? '可以称出' : '暂时称不出' }}</strong>
        </div>

        <div class="reachable">
          <div class="guide-title">最终可达重量</div>
          <div class="chips">
            <span v-for="w in reachableWeights" :key="w" class="chip" :class="{ target: w === targetWeight }">{{ w }}</span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dp-lab {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.lab-hero,
.panel,
.guide {
  border: 1px solid var(--border);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.45);
  padding: 16px;
}
:global(.dark) .lab-hero,
:global(.dark) .panel,
:global(.dark) .guide {
  background: rgba(22, 23, 29, 0.58);
}
.lab-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 290px;
  gap: 16px;
}
.eyebrow,
.guide-title {
  font-size: 12px;
  font-weight: 900;
  color: var(--brand-soft);
  letter-spacing: 0.04em;
}
h3,
h4,
p {
  margin-top: 0;
}
h3,
h4 {
  color: var(--text-h);
}
.control-card {
  border-radius: 14px;
  border: 1px solid var(--border);
  padding: 12px;
  background: var(--bg-elevated);
}
.control-card label {
  display: block;
  font-weight: 900;
  color: var(--text-h);
  margin: 8px 0;
}
.step-control,
.stone-edit {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  align-items: center;
}
.stone-edit input {
  height: 38px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  color: var(--text-h);
  padding: 0 10px;
}
.guide {
  border-color: rgba(245, 166, 35, 0.36);
  background: rgba(245, 166, 35, 0.1);
}
.grid {
  display: grid;
  grid-template-columns: 1.25fr 0.75fr;
  gap: 14px;
}
.panel-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 12px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}
.dp-table {
  display: grid;
  gap: 6px;
  overflow-x: auto;
}
.cell {
  min-height: 42px;
  border-radius: 12px;
  border: 1px solid var(--border);
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 900;
}
.cell.head,
.cell.row-label {
  background: rgba(26, 47, 90, 0.08);
  color: var(--text-h);
}
.cell.value {
  background: var(--bg-elevated);
  color: var(--text-muted);
}
.cell.value.yes {
  border-color: rgba(21, 128, 61, 0.45);
  background: rgba(21, 128, 61, 0.12);
  color: var(--text-h);
}
.cell.active {
  box-shadow: 0 0 0 2px rgba(245, 166, 35, 0.2);
}
.cell.target {
  border-color: rgba(245, 166, 35, 0.7);
}
.predict {
  margin-top: 12px;
  display: grid;
  grid-template-columns: 1fr 130px auto;
  gap: 10px;
  align-items: center;
}
.predict input {
  height: 38px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  color: var(--text-h);
  padding: 0 10px;
}
.btn {
  border-radius: 12px;
  border: 1px solid var(--accent-border);
  background: var(--accent-bg);
  color: var(--text-h);
  font-weight: 900;
  padding: 8px 12px;
  cursor: pointer;
}
.btn.ghost {
  background: transparent;
}
.btn.primary {
  background: linear-gradient(135deg, rgba(245, 166, 35, 0.35), rgba(26, 47, 90, 0.12));
}
.feedback {
  margin: 10px 0 0;
  font-weight: 800;
}
.feedback.good {
  color: #15803d;
}
.feedback.bad {
  color: #b45309;
}
.story-steps {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.story-steps > div,
.result-card {
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--bg-elevated);
  padding: 12px;
}
.story-steps strong {
  color: var(--text-h);
}
.story-steps p {
  margin: 6px 0 0;
  color: var(--text);
  line-height: 1.65;
}
.result-card {
  margin-top: 12px;
  display: flex;
  justify-content: space-between;
  gap: 10px;
}
.result-card.ok {
  border-color: rgba(21, 128, 61, 0.45);
  background: rgba(21, 128, 61, 0.1);
}
.reachable {
  margin-top: 12px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.chip {
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  padding: 4px 10px;
  font-weight: 900;
}
.chip.target {
  border-color: rgba(245, 166, 35, 0.7);
  background: rgba(245, 166, 35, 0.15);
}
@media (max-width: 920px) {
  .lab-hero,
  .grid,
  .predict {
    grid-template-columns: 1fr;
  }
}
</style>
