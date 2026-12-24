<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChildrenDayScene3D from './ChildrenDayScene3D.vue'
import {
  CHILDREN_DAY_ACTIVITIES,
  CHILDREN_DAY_SLOTS,
  canAttendBothInSlot,
  formatEventClock,
  slotQueueTotal,
} from '../../data/childrenDayActivities.js'
import {
  compareWithGreedy,
  getAllOptimalPaths,
} from '../../utils/childrenDayEngine.js'

const route    = useRoute()
const router   = useRouter()
const courseId = computed(() => String(route.params.id ?? ''))

// ─── 状态 ─────────────────────────────────────────────────
const introStep   = ref(0)           // 0/1/2 开始卡片三步
const phase       = ref('idle')      // idle | selecting | reviewing
const viewMode    = ref('self')      // self | demo
const currentSlotIndex = ref(0)
const selectedIds = ref([])
const compareResult   = ref(null)
const showHelp        = ref(false)
const showConfirm     = ref(false)
const showAnswersPanel = ref(false)   // 「查看所有答案」面板
const sceneRef = ref(null)
const config      = ref({ walkSpeed: 6, stayScale: 1, totalDuration: 210 })

// 演示模式
const demoPathIndex  = ref(0)
const demoStepIndex  = ref(-1)
const demoActivityId = ref(null)
const demoExplain    = ref('')
const demoDone       = ref(false)
let demoTimer = null

// ─── 全部最优路线 ─────────────────────────────────────────
const allPaths = computed(() => getAllOptimalPaths(config.value))
const currentDemoPath = computed(() => allPaths.value[demoPathIndex.value] ?? null)

// ─── 选择阶段计算属性 ─────────────────────────────────────
const currentSlot = computed(() =>
  phase.value === 'selecting' ? CHILDREN_DAY_SLOTS[currentSlotIndex.value] : null,
)
const currentSlotId = computed(() => currentSlot.value?.id ?? null)
const currentSlotActivities = computed(() =>
  currentSlot.value
    ? CHILDREN_DAY_ACTIVITIES.filter((a) => a.slot === currentSlot.value.id)
    : [],
)
const currentSlotQueueTotal = computed(() => slotQueueTotal(currentSlotActivities.value))
const currentSlotCanBoth    = computed(() => canAttendBothInSlot(currentSlotActivities.value))
const currentSlotSelected   = computed(() =>
  selectedIds.value.filter((id) =>
    currentSlotActivities.value.some((a) => a.id === id),
  ),
)
const selectedBySlot = computed(() => {
  const map = {}
  for (const slot of CHILDREN_DAY_SLOTS) {
    map[slot.id] = selectedIds.value.filter((id) =>
      CHILDREN_DAY_ACTIVITIES.find((a) => a.id === id && a.slot === slot.id),
    )
  }
  return map
})

// 演示模式下传给 Scene3D 的高亮 ids
const sceneSelectedIds = computed(() => {
  if (viewMode.value !== 'demo' || !currentDemoPath.value) return selectedIds.value
  const path = currentDemoPath.value
  const sortedActs = path.ids
    .map((id) => CHILDREN_DAY_ACTIVITIES.find((a) => a.id === id))
    .filter(Boolean)
    .sort((a, b) => a.start - b.start)
  return sortedActs.slice(0, demoStepIndex.value + 1).map((a) => a.id)
})

// ─── 工具 ─────────────────────────────────────────────────
function actName(id) {
  return CHILDREN_DAY_ACTIVITIES.find((a) => a.id === id)?.name ?? id
}
function actColor(id) {
  const c = CHILDREN_DAY_ACTIVITIES.find((a) => a.id === id)?.color ?? 0x888888
  return `#${c.toString(16).padStart(6, '0')}`
}
function actQueue(id) {
  return CHILDREN_DAY_ACTIVITIES.find((a) => a.id === id)?.queueMinutes ?? 0
}

// ─── 开始 / 重置 ──────────────────────────────────────────
function startSelection() {
  stopDemo()
  viewMode.value = 'self'
  phase.value = 'selecting'
  currentSlotIndex.value = 0
  sceneRef.value?.resetAvatar()
}

function resetExperiment() {
  stopDemo()
  selectedIds.value = []
  compareResult.value = null
  showConfirm.value = false
  showAnswersPanel.value = false
  viewMode.value = 'self'
  currentSlotIndex.value = 0
  phase.value = 'selecting'
  sceneRef.value?.resetAvatar()   // 人物回到入口初始位置
}

function endSimulation() {
  resetExperiment()
  router.push(`/course/${courseId.value}/simulation`)
}

// ─── 演示模式 ─────────────────────────────────────────────
// 从引导卡片入口：只演示贪心最优方案（方案A）
function startDemo() {
  showAnswersPanel.value = false
  stopDemo()
  viewMode.value = 'demo'
  phase.value = 'selecting'
  demoPathIndex.value = 0          // 始终方案 A（贪心最优）
  demoStepIndex.value = -1
  demoDone.value = false
  demoActivityId.value = null
  demoExplain.value = ''
  runDemoStep(0)
}

// 从「查看所有答案」面板入口：演示指定方案
function startDemoPath(idx) {
  showAnswersPanel.value = false
  stopDemo()
  viewMode.value = 'demo'
  phase.value = 'selecting'
  demoPathIndex.value = idx
  demoStepIndex.value = -1
  demoDone.value = false
  demoActivityId.value = null
  demoExplain.value = ''
  runDemoStep(0)
}

function stopDemo() {
  if (demoTimer) { clearTimeout(demoTimer); demoTimer = null }
  demoActivityId.value = null
  demoExplain.value = ''
  demoDone.value = false
}

function switchDemoPath(idx) {
  stopDemo()
  demoPathIndex.value = idx
  demoStepIndex.value = -1
  runDemoStep(0)
}

function runDemoStep(stepIdx) {
  const path = currentDemoPath.value
  if (!path) return
  const sortedActs = path.ids
    .map((id) => CHILDREN_DAY_ACTIVITIES.find((a) => a.id === id))
    .filter(Boolean)
    .sort((a, b) => a.start - b.start)

  if (stepIdx >= sortedActs.length) {
    demoDone.value = true
    demoActivityId.value = null
    return
  }

  demoStepIndex.value = stepIdx
  const act = sortedActs[stepIdx]
  demoActivityId.value = act.id

  // 同步时段 HUD
  const slotIdx = CHILDREN_DAY_SLOTS.findIndex((s) => s.id === act.slot)
  if (slotIdx >= 0) currentSlotIndex.value = slotIdx

  // 说明文案（贪心方案 vs 其他方案区分）
  const inSlot = CHILDREN_DAY_ACTIVITIES.filter((a) => a.slot === act.slot)
  const others = inSlot.filter((a) => a.id !== act.id)
  const vs = others.map((a) => `${a.name}(${a.queueMinutes}分)`).join('、')
  if (path.isGreedy) {
    demoExplain.value = `✅ 贪心最优：选「${act.name}」\n排队 ${act.queueMinutes} 分，短于 ${vs}\n→ 节省时间，能赶上更多活动！`
  } else {
    demoExplain.value = `方案${path.label}：选「${act.name}」\n排队 ${act.queueMinutes} 分（放弃 ${vs}）\n→ 同样可参加 ${path.plan.attendedCount} 项活动`
  }

  demoTimer = setTimeout(() => runDemoStep(stepIdx + 1), 5000)
}

// ─── 自主选择 ─────────────────────────────────────────────
function onSelectActivity(actId) {
  if (viewMode.value === 'demo') return
  const act = CHILDREN_DAY_ACTIVITIES.find((a) => a.id === actId)
  if (!act) return
  if (!currentSlotCanBoth.value) {
    const sameSlot = currentSlotActivities.value.map((a) => a.id)
    selectedIds.value = selectedIds.value.filter((id) => !sameSlot.includes(id))
  }
  if (selectedIds.value.includes(actId)) {
    selectedIds.value = selectedIds.value.filter((id) => id !== actId)
  } else {
    selectedIds.value = [...selectedIds.value, actId]
  }
}

function deselectActivity(actId) {
  selectedIds.value = selectedIds.value.filter((id) => id !== actId)
}

function nextSlot() {
  if (currentSlotIndex.value < CHILDREN_DAY_SLOTS.length - 1) currentSlotIndex.value += 1
}
function prevSlot() {
  if (currentSlotIndex.value > 0) currentSlotIndex.value -= 1
}

function tryFinish() {
  if (selectedIds.value.length === 0) { showConfirm.value = true } else { finishSelection() }
}
function finishSelection() {
  showConfirm.value = false
  compareResult.value = compareWithGreedy(selectedIds.value, config.value)
  phase.value = 'reviewing'
}

// ─── 结果页数据 ───────────────────────────────────────────
const slotComparison = computed(() => {
  if (!compareResult.value) return []
  const { student, greedy } = compareResult.value
  return CHILDREN_DAY_SLOTS.map((slot) => {
    const sActs = (student.attended ?? []).filter((a) => a.slot === slot.id)
    const gActs = (greedy.attended ?? []).filter((a) => a.slot === slot.id)
    const match = JSON.stringify(sActs.map((a) => a.id).sort()) ===
                  JSON.stringify(gActs.map((a) => a.id).sort())
    const qDiff = sActs.reduce((s, a) => s + (a.queueMinutes ?? 0), 0) -
                  gActs.reduce((s, a) => s + (a.queueMinutes ?? 0), 0)
    return { slot, sActs, gActs, match, qDiff }
  })
})

const greedyTimeline = computed(() => {
  if (!compareResult.value) return []
  const attended = compareResult.value.greedy.attended ?? []
  const rows = []
  rows.push({ time: '14:00', text: '从活动入口出发', kind: 'start', icon: '🚶' })
  for (const a of attended) {
    if (Math.round(a.travel) > 0)
      rows.push({ time: `${formatEventClock(a.arrive - a.queue - a.travel)} → ${formatEventClock(a.arrive - a.queue)}`, text: `赶路至「${a.name}」`, detail: `步行 ${Math.round(a.travel)} 分`, kind: 'travel', icon: '🚶' })
    if (Math.round(a.queue) > 0)
      rows.push({ time: `${formatEventClock(a.arrive)} → ${formatEventClock(a.begin)}`, text: `「${a.name}」排队`, detail: `等 ${Math.round(a.queue)} 分`, kind: 'queue', icon: '⏳' })
    rows.push({ time: `${formatEventClock(a.begin)} → ${formatEventClock(a.leave)}`, text: `参加「${a.name}」`, detail: `活动 ${Math.round(a.leave - a.begin)} 分`, kind: 'act', icon: '🎉' })
  }
  const last = attended[attended.length - 1]
  if (last) rows.push({ time: formatEventClock(last.leave), text: `行程结束，共参加 ${attended.length} 项`, kind: 'end', icon: '🏁' })
  return rows
})

onBeforeUnmount(() => stopDemo())
</script>

<template>
  <div class="cd-sim">
    <!-- 顶部标题栏 -->
    <header class="cd-topbar">
      <div class="cd-topbar-left">
        <h2 class="cd-topbar-title">六一儿童节活动选择 · 虚拟仿真实验</h2>
        <p class="cd-topbar-sub">运用贪心算法，在三个时段里尽量多地参加活动</p>
      </div>
      <div class="cd-topbar-right">
        <button type="button" class="cd-btn ghost sm" @click="showHelp = true">帮助</button>
        <button type="button" class="cd-btn ghost sm" @click="endSimulation">返回</button>
      </div>
    </header>

    <!-- 全屏 3D 场景 + HUD -->
    <div class="cd-scene-wrap">
      <ChildrenDayScene3D ref="sceneRef"
        :selected-ids="sceneSelectedIds"
        :current-slot-id="currentSlotId"
        :phase="phase"
        :walk-speed="config.walkSpeed"
        :stay-scale="config.stayScale"
        :demo-activity-id="demoActivityId"
        @select-activity="onSelectActivity"
      />

      <!-- ══ IDLE：三步引导卡片 ═══════════════════════════ -->
      <Transition name="cd-ov">
        <div v-if="phase === 'idle'" class="cd-overlay">
          <div class="cd-card">

            <!-- 步骤 0：情境 -->
            <template v-if="introStep === 0">
              <div class="cd-card-icon">🎪</div>
              <h3 class="cd-card-title">今天是六一儿童节！</h3>
              <p class="cd-card-body">
                学校操场举办活动嘉年华，共有 <strong>6 项有趣活动</strong>，
                分三个时段（14:00、15:00、17:00）依次开放。
              </p>
              <p class="cd-card-body">
                你从 14:00 开始游玩，最晚 18:00 离开。
                每项活动都需要排队——<strong>怎样安排才能参加尽量多的活动？</strong>
              </p>
              <div class="cd-card-footer">
                <button type="button" class="cd-btn primary" @click="introStep = 1">下一步：了解贪心算法 →</button>
              </div>
            </template>

            <!-- 步骤 1：贪心算法 -->
            <template v-else-if="introStep === 1">
              <div class="cd-card-icon">💡</div>
              <h3 class="cd-card-title">这是一道贪心算法问题</h3>
              <div class="cd-greedy-block">
                <div class="cd-greedy-def">
                  <strong>贪心算法：</strong>每一步都选当前代价最小的选项，不回头、不后悔，逐步达到全局最优。
                </div>
                <div class="cd-greedy-row"><span class="cd-gk">代价</span><span class="cd-geq">=</span><span class="cd-gv">排队时间（分钟）</span></div>
                <div class="cd-greedy-row"><span class="cd-gk">贪心选法</span><span class="cd-geq">=</span><span class="cd-gv">每个时段优先选排队时间最短的活动</span></div>
                <div class="cd-greedy-row"><span class="cd-gk">效果</span><span class="cd-geq">=</span><span class="cd-gv">排队越短 → 消耗时间越少 → 能参加活动越多</span></div>
              </div>
              <div class="cd-card-footer">
                <button type="button" class="cd-btn ghost" @click="introStep = 0">← 上一步</button>
                <button type="button" class="cd-btn primary" @click="introStep = 2">看个例子 →</button>
              </div>
            </template>

            <!-- 步骤 2：举例 + 所有最优方案 + 入口 -->
            <template v-else>
              <div class="cd-card-icon">📌</div>
              <h3 class="cd-card-title">举个例子</h3>
              <p class="cd-card-body-sm">时段一（14:00–15:00）有两项活动：</p>
              <div class="cd-example">
                <div class="cd-ex-row">
                  <span class="cd-ex-dot" style="background:#ff9966"/>
                  <span class="cd-ex-name">手工区</span>
                  <span class="cd-ex-q">排队 <strong>18</strong> 分钟</span>
                  <span class="cd-ex-tag bad">❌ 直觉选法</span>
                </div>
                <div class="cd-ex-row winner">
                  <span class="cd-ex-dot" style="background:#ff77aa"/>
                  <span class="cd-ex-name">积木乐园</span>
                  <span class="cd-ex-q">排队 <strong>12</strong> 分钟</span>
                  <span class="cd-ex-tag good">✅ 贪心选法</span>
                </div>
              </div>
              <p class="cd-ex-tip">贪心选积木乐园，节省 <strong>6 分钟</strong>排队——这 6 分钟可能就是能否赶上下一项活动的关键！</p>

              <div class="cd-card-footer cd-card-footer--2btn">
                <button type="button" class="cd-btn ghost" @click="introStep = 1">← 上一步</button>
                <div class="cd-entry-btns">
                  <button type="button" class="cd-btn primary" @click="startSelection">🎯 我来自主选择</button>
                  <button type="button" class="cd-btn secondary" @click="startDemo">👀 观看贪心演示</button>
                </div>
              </div>
            </template>

          </div>
        </div>
      </Transition>

      <!-- ══ SELECTING HUD ═════════════════════════════════ -->
      <template v-if="phase === 'selecting'">

        <!-- 左上：时段信息 -->
        <div class="cd-hud cd-hud--tl">
          <div class="cd-hud-slot-header">
            <span class="cd-hud-badge">时段 {{ currentSlotIndex + 1 }}/{{ CHILDREN_DAY_SLOTS.length }}</span>
            <span class="cd-hud-slot-time">{{ currentSlot?.label }}</span>
          </div>
          <div class="cd-hud-acts">
            <div
              v-for="act in currentSlotActivities"
              :key="act.id"
              class="cd-hud-act-row"
              :class="{
                selected: sceneSelectedIds.includes(act.id),
                demo: viewMode === 'demo' && demoActivityId === act.id,
              }"
            >
              <span class="cd-hud-act-dot" :style="{ background: actColor(act.id) }" />
              <span class="cd-hud-act-name">{{ act.name }}</span>
              <span class="cd-hud-act-meta">排队{{ act.queueMinutes }}分 · 人气{{ act.popularity }}</span>
            </div>
          </div>
          <div class="cd-hud-slot-rule" :class="currentSlotCanBoth ? 'ok' : 'warn'">
            <template v-if="currentSlotCanBoth">✅ 合计 {{ currentSlotQueueTotal }} 分 ≤60，可选两项</template>
            <template v-else>⚠️ 合计 {{ currentSlotQueueTotal }} 分 &gt;60，只能选一项</template>
          </div>
        </div>

        <!-- 右上：演示方案切换 / 自主已选 -->
        <div class="cd-hud cd-hud--tr">
          <template v-if="viewMode === 'demo'">
            <div class="cd-hud-title">贪心演示</div>
            <div class="cd-demo-path-tabs">
              <button
                v-for="(p, idx) in allPaths"
                :key="p.label"
                type="button"
                class="cd-demo-tab"
                :class="{ active: demoPathIndex === idx, greedy: p.isGreedy }"
                @click="switchDemoPath(idx)"
              >方案{{ p.label }}<template v-if="p.isGreedy"> ★</template></button>
            </div>
            <div class="cd-demo-path-info">
              <div
                v-for="id in currentDemoPath?.ids ?? []"
                :key="id"
                class="cd-demo-path-act"
                :class="{ current: demoActivityId === id, done: sceneSelectedIds.includes(id) && demoActivityId !== id }"
              >
                <span class="cd-demo-act-dot" :style="{ background: actColor(id) }" />
                {{ actName(id) }}<em>排队{{ actQueue(id) }}分</em>
              </div>
            </div>
            <div class="cd-demo-total">总排队 {{ currentDemoPath?.totalQueue ?? 0 }} 分钟</div>
          </template>

          <template v-else>
            <div class="cd-hud-title">我的选择</div>
            <div v-for="slot in CHILDREN_DAY_SLOTS" :key="slot.id" class="cd-hud-sel-slot">
              <span class="cd-hud-sel-label">{{ slot.label }}</span>
              <div class="cd-hud-sel-acts">
                <span v-if="selectedBySlot[slot.id]?.length">
                  <span v-for="id in selectedBySlot[slot.id]" :key="id" class="cd-hud-sel-tag">
                    {{ actName(id) }}
                    <button type="button" class="cd-hud-sel-rm" @click="deselectActivity(id)">×</button>
                  </span>
                </span>
                <span v-else class="cd-hud-sel-empty">未选</span>
              </div>
            </div>
          </template>
        </div>

        <!-- 演示说明气泡 -->
        <Transition name="cd-ov">
          <div v-if="viewMode === 'demo' && demoExplain && !demoDone" class="cd-demo-bubble">
            <pre class="cd-demo-text">{{ demoExplain }}</pre>
          </div>
        </Transition>

        <!-- 演示完成提示 -->
        <Transition name="cd-ov">
          <div v-if="viewMode === 'demo' && demoDone" class="cd-overlay cd-overlay--thin">
            <div class="cd-card cd-card--sm">
              <div class="cd-card-icon">🎯</div>
              <h3 class="cd-card-title">方案{{ currentDemoPath?.label }} 演示完毕！</h3>
              <p class="cd-card-body-sm">
                参加了 <strong>{{ currentDemoPath?.plan.attendedCount }}</strong> 项活动，
                总排队 <strong>{{ currentDemoPath?.totalQueue }}</strong> 分钟。
              </p>
              <p v-if="allPaths.length > 1" class="cd-card-body-sm">
                还有 <strong>{{ allPaths.length - 1 }}</strong> 种最优方案，可点右上角 Tab 切换继续观看。
              </p>
              <div class="cd-card-footer">
                <button type="button" class="cd-btn primary" @click="startSelection">🎯 我来自主选择</button>
                <button type="button" class="cd-btn ghost" @click="resetExperiment">返回介绍</button>
              </div>
            </div>
          </div>
        </Transition>

        <!-- 底部导航（自主模式） -->
        <div v-if="viewMode === 'self'" class="cd-hud cd-hud--bottom">
          <label class="cd-hud-param">
            行走速度 <strong>{{ config.walkSpeed }}</strong>
            <input v-model.number="config.walkSpeed" type="range" min="2" max="10" step="1" class="cd-hud-range" />
          </label>
          <div class="cd-hud-nav">
            <button v-if="currentSlotIndex > 0" type="button" class="cd-btn ghost sm" @click="prevSlot">← 上一时段</button>
            <span class="cd-hud-nav-hint" :class="{ ok: currentSlotSelected.length > 0 }">
              <template v-if="currentSlotSelected.length">已选：{{ currentSlotSelected.map(actName).join('、') }}</template>
              <template v-else>请点击发光摊位</template>
            </span>
            <button v-if="currentSlotIndex < CHILDREN_DAY_SLOTS.length - 1" type="button" class="cd-btn primary sm" @click="nextSlot">下一时段 →</button>
            <button v-else type="button" class="cd-btn primary sm" @click="tryFinish">完成选择 ✓</button>
          </div>
          <button type="button" class="cd-btn secondary sm" @click="showAnswersPanel = true">📋 查看所有答案</button>
          <button type="button" class="cd-btn ghost sm" @click="resetExperiment">重置</button>
        </div>
      </template>

      <!-- ══ 结果对比 ════════════════════════════════════════ -->
      <Transition name="cd-ov">
        <div v-if="phase === 'reviewing'" class="cd-overlay cd-overlay--result">
          <div class="cd-result-card">

            <!-- 标题横跨两列 -->
            <h3 class="cd-result-title">选择结果对比</h3>

            <!-- 左列：总结 + 对比表 -->
            <div class="cd-result-left">
              <div class="cd-result-nums">
                <div class="cd-rn-col" :class="{ winner: compareResult?.isOptimal }">
                  <div class="cd-rn-label">你的方案</div>
                  <div class="cd-rn-count">{{ compareResult?.student.attendedCount ?? 0 }}<span class="cd-rn-unit">项</span></div>
                </div>
                <div class="cd-rn-vs">VS</div>
                <div class="cd-rn-col" :class="{ winner: !compareResult?.isOptimal }">
                  <div class="cd-rn-label">贪心最优</div>
                  <div class="cd-rn-count">{{ compareResult?.greedy.attendedCount ?? 0 }}<span class="cd-rn-unit">项</span></div>
                </div>
              </div>

              <div class="cd-result-conclusion" :class="compareResult?.isOptimal ? 'ok' : 'diff'">
                <template v-if="compareResult?.isOptimal">🎉 你的选择和贪心算法一样优秀！</template>
                <template v-else>💡 {{ compareResult?.explanation }}</template>
              </div>

              <div class="cd-cmp-table">
                <div class="cd-cmp-head"><span>时段</span><span>你的选择</span><span>贪心选择</span><span>对比</span></div>
                <div v-for="row in slotComparison" :key="row.slot.id" class="cd-cmp-row" :class="{ match: row.match }">
                  <span class="cd-cmp-slot">{{ row.slot.label }}</span>
                  <span class="cd-cmp-picks">
                    <span v-if="row.sActs.length">
                      <span v-for="a in row.sActs" :key="a.id" class="cd-pick-tag">{{ a.name }}<em>（{{ a.queueMinutes }}分）</em></span>
                    </span>
                    <span v-else class="cd-cmp-empty">未选</span>
                  </span>
                  <span class="cd-cmp-picks">
                    <span v-for="a in row.gActs" :key="a.id" class="cd-pick-tag greedy">{{ a.name }}<em>（{{ a.queueMinutes }}分）</em></span>
                  </span>
                  <span class="cd-cmp-result">
                    <span v-if="row.match" class="cd-cmp-ok">✅ 一致</span>
                    <span v-else-if="row.qDiff > 0" class="cd-cmp-bad">❌ 多排{{ row.qDiff }}分</span>
                    <span v-else class="cd-cmp-bad">❌ 不一致</span>
                  </span>
                </div>
              </div>

              <div class="cd-result-actions">
                <button type="button" class="cd-btn primary" @click="resetExperiment">重新选择</button>
                <button type="button" class="cd-btn ghost" @click="endSimulation">返回列表</button>
              </div>
            </div>

            <!-- 右列：时间轴 + 原理 -->
            <div class="cd-result-right">
              <div class="cd-tl-title">📅 贪心方案时间轴</div>
              <div class="cd-timeline">
                <div v-for="(row, i) in greedyTimeline" :key="i" class="cd-tl-row" :class="`tl-${row.kind}`">
                  <div class="cd-tl-left">
                    <div class="cd-tl-dot">{{ row.icon }}</div>
                    <div v-if="i < greedyTimeline.length - 1" class="cd-tl-line" />
                  </div>
                  <div class="cd-tl-right">
                    <div class="cd-tl-time">{{ row.time }}</div>
                    <div class="cd-tl-text">{{ row.text }}</div>
                    <div v-if="row.detail" class="cd-tl-detail">{{ row.detail }}</div>
                  </div>
                </div>
              </div>

              <div class="cd-result-principle">
                <strong>贪心原理：</strong>每时段优先选排队最短的活动——排队短 = 消耗时间少 = 总参与活动多。
                当同档排队合计 ≤60 分钟时，两项全选，一个不放过！
              </div>
            </div>

          </div>
        </div>
      </Transition>

      <!-- ══ 查看所有答案面板 ══════════════════════════════ -->
      <Transition name="cd-ov">
        <div v-if="showAnswersPanel" class="cd-overlay cd-overlay--confirm" @click.self="showAnswersPanel = false">
          <div class="cd-answers-panel">
            <div class="cd-answers-header">
              <div>
                <h4 class="cd-answers-title">📋 全部最优方案</h4>
                <p class="cd-answers-sub">本题共 <strong>{{ allPaths.length }}</strong> 种最优路线，均可参加 <strong>{{ allPaths[0]?.plan.attendedCount ?? 0 }}</strong> 项活动</p>
              </div>
              <button type="button" class="cd-answers-close" @click="showAnswersPanel = false">✕</button>
            </div>
            <div class="cd-answers-list">
              <div
                v-for="(p, idx) in allPaths"
                :key="p.label"
                class="cd-answers-row"
                :class="{ greedy: p.isGreedy }"
              >
                <div class="cd-answers-row-left">
                  <span class="cd-answers-label">方案{{ p.label }}</span>
                  <div class="cd-answers-acts">
                    <span v-for="id in p.ids" :key="id" class="cd-answers-act">
                      <span class="cd-answers-act-dot" :style="{ background: actColor(id) }" />
                      {{ actName(id) }}<em>{{ actQueue(id) }}分</em>
                    </span>
                  </div>
                  <span class="cd-answers-queue">总排队 {{ p.totalQueue }} 分</span>
                  <span v-if="p.isGreedy" class="cd-answers-badge">贪心最优 ★</span>
                </div>
                <button type="button" class="cd-btn primary sm" @click="startDemoPath(idx)">
                  ▶ 演示
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>

      <!-- 0 个活动确认框 -->
      <Transition name="cd-ov">
        <div v-if="showConfirm" class="cd-overlay cd-overlay--confirm" @click.self="showConfirm = false">
          <div class="cd-confirm-card">
            <div class="cd-confirm-icon">⚠️</div>
            <h4 class="cd-confirm-title">你还没有选择任何活动</h4>
            <p class="cd-confirm-body">确定提交空选择并查看对比吗？</p>
            <div class="cd-confirm-btns">
              <button type="button" class="cd-btn ghost" @click="showConfirm = false">返回选择</button>
              <button type="button" class="cd-btn primary" @click="finishSelection">确定提交</button>
            </div>
          </div>
        </div>
      </Transition>
    </div>

    <!-- 帮助弹窗 -->
    <div v-if="showHelp" class="cd-help-mask" @click.self="showHelp = false">
      <div class="cd-help">
        <h3 class="cd-help-title">实验帮助</h3>
        <ul class="cd-help-list">
          <li>场景共有 6 项活动，分三个时段（14:00、15:00、17:00）。</li>
          <li>点击场景里<strong>发光的摊位</strong>选择活动，<strong>再次点击取消</strong>。</li>
          <li>同档排队合计 ≤60 分钟可选两项；>60 分钟只能选一项（选第二个自动替换）。</li>
          <li>三个时段选完后点「完成选择」，系统与贪心最优方案对比。</li>
          <li>「观看贪心演示」展示全部 {{ allPaths.length }} 种最优路线，可切换 Tab 观看每种方案。</li>
          <li><strong>贪心策略：</strong>每时段优先选排队时间最短的活动。</li>
        </ul>
        <button type="button" class="cd-btn primary" @click="showHelp = false">知道了</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cd-sim { display: flex; flex-direction: column; height: 100%; min-height: 700px; }

.cd-topbar {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 10px 16px; flex-shrink: 0;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
  background: var(--bg-elevated); border: 1px solid var(--border); border-bottom: none;
}
.cd-topbar-title { margin: 0 0 2px; font-size: clamp(14px,2vw,18px); font-weight: 800; color: var(--text-h); }
.cd-topbar-sub   { margin: 0; font-size: 12px; color: var(--text-muted,#666); }
.cd-topbar-right { display: flex; gap: 8px; flex-shrink: 0; }

.cd-scene-wrap {
  position: relative; flex: 1; min-height: 620px;
  border-radius: 0 0 var(--radius-md) var(--radius-md);
  overflow: hidden; border: 1px solid var(--border);
}
.cd-scene-wrap > :deep(.cd3d-wrap) { border-radius: 0; border: none; }

.cd-hud {
  position: absolute; z-index: 10; pointer-events: auto;
  backdrop-filter: blur(10px); background: rgba(255,255,255,0.92);
  border: 1px solid rgba(26,47,90,0.1); border-radius: 14px;
  box-shadow: 0 4px 20px rgba(26,47,90,0.12);
}
.cd-hud--tl { top: 14px; left: 14px; width: 224px; padding: 12px; }
.cd-hud--tr { top: 14px; right: 14px; width: 216px; padding: 12px; }
.cd-hud--bottom {
  bottom: 14px; left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: 12px; padding: 10px 16px; white-space: nowrap;
}

.cd-hud-slot-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.cd-hud-badge { font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 999px; background: var(--brand,#1a2f5a); color: #fff; }
.cd-hud-slot-time { font-size: 12px; font-weight: 700; color: var(--text-h); }
.cd-hud-acts { display: flex; flex-direction: column; gap: 5px; margin-bottom: 8px; }
.cd-hud-act-row {
  display: flex; align-items: center; gap: 6px; padding: 5px 7px;
  border-radius: 8px; background: rgba(26,47,90,0.04); border: 1px solid rgba(26,47,90,0.06); transition: background 0.2s;
}
.cd-hud-act-row.selected { background: rgba(245,166,35,0.12); border-color: rgba(245,166,35,0.4); }
.cd-hud-act-row.demo { background: rgba(68,170,255,0.12); border-color: rgba(68,170,255,0.5); }
.cd-hud-act-dot  { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.cd-hud-act-name { font-size: 12px; font-weight: 700; color: var(--text-h); flex: 1; }
.cd-hud-act-meta { font-size: 10px; color: var(--text-muted,#666); white-space: nowrap; }
.cd-hud-slot-rule { font-size: 11px; font-weight: 700; padding: 5px 8px; border-radius: 7px; line-height: 1.4; }
.cd-hud-slot-rule.ok   { background: rgba(56,160,90,0.1); color: #1e7a3c; }
.cd-hud-slot-rule.warn { background: rgba(220,80,60,0.1); color: #b03030; }

.cd-hud-title { font-size: 12px; font-weight: 800; color: var(--text-h); margin-bottom: 8px; }
.cd-demo-path-tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
.cd-demo-tab {
  font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 6px; border: none; cursor: pointer;
  background: rgba(26,47,90,0.08); color: var(--text-h); transition: background 0.15s;
}
.cd-demo-tab.active { background: var(--brand,#1a2f5a); color: #fff; }
.cd-demo-tab.greedy.active { background: #f5a623; color: #1a2f5a; }
.cd-demo-path-info { display: flex; flex-direction: column; gap: 4px; margin-bottom: 6px; }
.cd-demo-path-act { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--text-muted,#555); font-weight: 700; padding: 2px 4px; border-radius: 5px; }
.cd-demo-path-act.current { color: #1a5090; background: rgba(68,170,255,0.12); }
.cd-demo-path-act.done    { color: #1e7a3c; }
.cd-demo-path-act em { font-style: normal; color: var(--text-muted,#888); margin-left: auto; font-weight: 600; font-size: 10px; }
.cd-demo-act-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.cd-demo-total { font-size: 11px; color: var(--text-muted,#888); }

.cd-hud-sel-slot { margin-bottom: 7px; }
.cd-hud-sel-label { display: block; font-size: 10px; font-weight: 700; color: var(--text-muted,#888); margin-bottom: 3px; }
.cd-hud-sel-acts { display: flex; flex-wrap: wrap; gap: 4px; }
.cd-hud-sel-tag { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; background: rgba(245,166,35,0.18); color: #7a5200; font-size: 11px; font-weight: 700; }
.cd-hud-sel-rm { all: unset; cursor: pointer; font-size: 12px; color: #b07000; opacity: 0.7; }
.cd-hud-sel-rm:hover { opacity: 1; }
.cd-hud-sel-empty { font-size: 11px; color: var(--text-muted,#aaa); font-style: italic; }

.cd-demo-bubble {
  position: absolute; bottom: 80px; left: 50%; transform: translateX(-50%);
  z-index: 15; pointer-events: none;
  background: rgba(26,47,90,0.88); color: #fff; border-radius: 12px; padding: 10px 16px; max-width: 380px;
}
.cd-demo-text { margin: 0; font-size: 13px; font-weight: 700; line-height: 1.65; white-space: pre-wrap; font-family: inherit; }

.cd-hud-param { font-size: 11px; font-weight: 700; color: var(--text-h); display: flex; align-items: center; gap: 6px; }
.cd-hud-range { width: 72px; }
.cd-hud-nav   { display: flex; align-items: center; gap: 10px; }
.cd-hud-nav-hint { font-size: 12px; font-weight: 700; color: var(--text-muted,#888); }
.cd-hud-nav-hint.ok { color: #1e7a3c; }

.cd-overlay {
  position: absolute; inset: 0; z-index: 20;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255,232,200,0.55); backdrop-filter: blur(6px); padding: 20px;
}
.cd-overlay--result  { padding: 14px 16px; align-items: stretch; }
.cd-overlay--thin    { background: rgba(0,0,0,0.45); backdrop-filter: blur(4px); }
.cd-overlay--confirm { background: rgba(0,0,0,0.4); backdrop-filter: blur(4px); }

.cd-card {
  background: #fff; border-radius: 20px; padding: 28px 32px;
  box-shadow: 0 8px 40px rgba(26,47,90,0.18); max-width: 500px; width: 92%;
  border: 1px solid rgba(26,47,90,0.08);
}
.cd-card--sm { padding: 22px 26px; max-width: 380px; }
.cd-card-icon  { font-size: 42px; margin-bottom: 6px; text-align: center; }
.cd-card-title { margin: 0 0 12px; font-size: 19px; font-weight: 800; color: var(--text-h); text-align: center; }
.cd-card-body  { margin: 0 0 10px; font-size: 13.5px; line-height: 1.72; color: var(--text-muted,#555); }
.cd-card-body-sm { margin: 0 0 8px; font-size: 12.5px; color: var(--text-muted,#555); }
.cd-card-footer { display: flex; gap: 10px; justify-content: center; margin-top: 18px; }
.cd-card-footer--2btn { flex-direction: column; align-items: center; gap: 10px; }
.cd-entry-btns { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }

.cd-greedy-block { display: flex; flex-direction: column; gap: 6px; margin: 8px 0; }
.cd-greedy-def { font-size: 13px; line-height: 1.65; color: var(--text-h); padding: 9px 12px; border-radius: 9px; background: rgba(245,166,35,0.08); }
.cd-greedy-row { display: flex; align-items: baseline; gap: 8px; font-size: 12.5px; }
.cd-gk  { font-weight: 800; color: var(--text-h); white-space: nowrap; min-width: 62px; }
.cd-geq { color: #bbb; }
.cd-gv  { color: var(--text-muted,#555); }

.cd-example { display: flex; flex-direction: column; gap: 6px; margin-bottom: 8px; }
.cd-ex-row { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 9px; background: rgba(26,47,90,0.04); border: 1px solid rgba(26,47,90,0.07); flex-wrap: wrap; }
.cd-ex-row.winner { background: rgba(56,160,90,0.07); border-color: rgba(56,160,90,0.3); }
.cd-ex-dot  { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
.cd-ex-name { font-size: 13px; font-weight: 800; color: var(--text-h); min-width: 64px; }
.cd-ex-q    { font-size: 12px; color: var(--text-muted,#666); flex: 1; }
.cd-ex-tag  { font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
.cd-ex-tag.bad  { background: rgba(220,80,60,0.1); color: #b03030; }
.cd-ex-tag.good { background: rgba(56,160,90,0.12); color: #1e7a3c; }
.cd-ex-tip { font-size: 12.5px; line-height: 1.6; padding: 7px 12px; border-radius: 8px; background: rgba(245,166,35,0.08); border-left: 3px solid #f5a623; margin-bottom: 12px; }

.cd-paths-preview { border: 1px solid rgba(26,47,90,0.09); border-radius: 12px; overflow: hidden; margin-bottom: 4px; }
.cd-paths-title { padding: 8px 12px; font-size: 12px; color: var(--text-h); background: rgba(26,47,90,0.04); border-bottom: 1px solid rgba(26,47,90,0.07); }
.cd-paths-list { display: flex; flex-direction: column; }
.cd-path-row { display: flex; align-items: center; gap: 8px; padding: 7px 12px; border-top: 1px solid rgba(26,47,90,0.06); font-size: 11.5px; }
.cd-path-row.greedy { background: rgba(245,166,35,0.06); }
.cd-path-label { font-weight: 800; color: var(--text-h); min-width: 38px; }
.cd-path-acts  { flex: 1; color: var(--text-muted,#555); display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.cd-path-act-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.cd-path-queue { color: var(--text-muted,#888); white-space: nowrap; font-size: 11px; }
.cd-path-badge { font-size: 10px; font-weight: 800; padding: 1px 7px; border-radius: 999px; background: rgba(245,166,35,0.25); color: #7a5200; white-space: nowrap; }

/* ── 结果页：左右两列，撑满 overlay，无滚动 ── */
.cd-result-card {
  background: #fff; border-radius: 16px; width: 100%; height: 100%;
  box-shadow: 0 8px 40px rgba(26,47,90,0.18); border: 1px solid rgba(26,47,90,0.08);
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: auto 1fr;
  overflow: hidden;
}
.cd-result-title {
  grid-column: 1 / -1;
  margin: 0; padding: 14px 24px 10px;
  font-size: 17px; font-weight: 800; color: var(--text-h);
  border-bottom: 1px solid rgba(26,47,90,0.08);
}
.cd-result-left {
  padding: 14px 16px 14px 20px;
  border-right: 1px solid rgba(26,47,90,0.08);
  display: flex; flex-direction: column; gap: 10px;
  overflow: hidden;
}
.cd-result-right {
  padding: 14px 20px 14px 16px;
  display: flex; flex-direction: column; gap: 8px;
  overflow: hidden;
}
.cd-result-nums { display: grid; grid-template-columns: 1fr auto 1fr; gap: 8px; align-items: center; }
.cd-rn-col { text-align: center; padding: 10px 8px; border-radius: 11px; border: 2px solid rgba(26,47,90,0.1); background: rgba(26,47,90,0.03); }
.cd-rn-col.winner { border-color: rgba(245,166,35,0.6); background: rgba(245,166,35,0.07); }
.cd-rn-label { font-size: 10px; font-weight: 800; color: var(--text-muted,#888); text-transform: uppercase; margin-bottom: 3px; }
.cd-rn-count { font-size: 30px; font-weight: 900; color: var(--text-h); line-height: 1; }
.cd-rn-unit  { font-size: 13px; font-weight: 700; color: var(--text-muted,#888); }
.cd-rn-vs    { font-size: 13px; font-weight: 900; color: #ccc; text-align: center; }
.cd-result-conclusion { font-size: 12.5px; font-weight: 700; padding: 7px 11px; border-radius: 8px; }
.cd-result-conclusion.ok   { background: rgba(56,160,90,0.1); color: #1e7a3c; }
.cd-result-conclusion.diff { background: rgba(245,166,35,0.1); color: #7a5200; }

.cd-cmp-table { border: 1px solid rgba(26,47,90,0.09); border-radius: 10px; overflow: hidden; flex-shrink: 0; }
.cd-cmp-head { display: grid; grid-template-columns: 100px 1fr 1fr 70px; padding: 6px 10px; background: rgba(26,47,90,0.05); font-size: 10px; font-weight: 800; color: var(--text-muted,#888); text-transform: uppercase; }
.cd-cmp-row  { display: grid; grid-template-columns: 100px 1fr 1fr 70px; padding: 7px 10px; border-top: 1px solid rgba(26,47,90,0.07); align-items: start; }
.cd-cmp-row.match { background: rgba(56,160,90,0.04); }
.cd-cmp-slot  { font-size: 10px; font-weight: 800; color: var(--text-muted,#888); padding-top: 1px; }
.cd-cmp-picks { display: flex; flex-direction: column; gap: 2px; }
.cd-pick-tag  { font-size: 11px; font-weight: 700; color: var(--text-h); }
.cd-pick-tag em { font-style: normal; font-size: 10px; color: var(--text-muted,#888); }
.cd-pick-tag.greedy { color: #1a5090; }
.cd-cmp-empty { font-size: 11px; color: var(--text-muted,#aaa); font-style: italic; }
.cd-cmp-ok  { font-size: 11px; font-weight: 800; color: #1e7a3c; }
.cd-cmp-bad { font-size: 11px; font-weight: 800; color: #b03030; }

.cd-tl-title { font-size: 12px; font-weight: 800; color: var(--text-h); flex-shrink: 0; }
.cd-timeline { display: flex; flex-direction: column; flex: 1; overflow: hidden; }
.cd-tl-row   { display: flex; gap: 8px; }
.cd-tl-left  { display: flex; flex-direction: column; align-items: center; width: 22px; flex-shrink: 0; }
.cd-tl-dot   { width: 22px; height: 22px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; background: #f0f4ff; border: 2px solid rgba(26,47,90,0.12); flex-shrink: 0; }
.cd-tl-line  { width: 2px; flex: 1; min-height: 4px; background: rgba(26,47,90,0.1); margin: 2px 0; }
.cd-tl-right { padding-bottom: 6px; flex: 1; min-width: 0; }
.cd-tl-time  { font-size: 10px; font-weight: 800; color: var(--brand,#1a2f5a); margin-bottom: 0; }
.cd-tl-text  { font-size: 11.5px; font-weight: 700; color: var(--text-h); }
.cd-tl-detail { font-size: 10px; color: var(--text-muted,#888); }
.tl-travel .cd-tl-dot { background: #e8f0ff; }
.tl-queue  .cd-tl-dot { background: #fff5e0; }
.tl-act    .cd-tl-dot { background: #e8fae8; }
.tl-end    .cd-tl-dot { background: #f0f0f0; }

.cd-result-principle { font-size: 11px; line-height: 1.65; color: var(--text-muted,#666); padding: 8px 11px; border-radius: 8px; background: rgba(26,47,90,0.04); flex-shrink: 0; }
.cd-result-actions { display: flex; gap: 10px; justify-content: flex-start; flex-shrink: 0; margin-top: auto; }

.cd-confirm-card { background: #fff; border-radius: 15px; padding: 26px 30px; max-width: 340px; width: 90%; text-align: center; box-shadow: 0 8px 40px rgba(0,0,0,0.2); }
.cd-confirm-icon  { font-size: 34px; margin-bottom: 8px; }
.cd-confirm-title { margin: 0 0 8px; font-size: 16px; font-weight: 800; color: var(--text-h); }
.cd-confirm-body  { margin: 0 0 16px; font-size: 13px; color: var(--text-muted,#666); line-height: 1.6; }
.cd-confirm-btns  { display: flex; gap: 10px; justify-content: center; }

.cd-ov-enter-active, .cd-ov-leave-active { transition: opacity 0.3s ease; }
.cd-ov-enter-from, .cd-ov-leave-to { opacity: 0; }

.cd-help-mask { position: fixed; inset: 0; z-index: 100; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; padding: 20px; }
.cd-help      { background: #fff; border-radius: 15px; padding: 26px 30px; max-width: 430px; width: 100%; box-shadow: 0 8px 40px rgba(0,0,0,0.2); }
.cd-help-title { margin: 0 0 12px; font-size: 17px; font-weight: 800; color: var(--text-h); }
.cd-help-list  { margin: 0 0 18px; padding-left: 18px; display: flex; flex-direction: column; gap: 7px; }
.cd-help-list li { font-size: 13px; line-height: 1.65; color: var(--text-h); }

.cd-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  padding: 9px 18px; border-radius: 10px; font-size: 14px; font-weight: 700;
  border: none; cursor: pointer; transition: background 0.15s, transform 0.1s;
  font-family: inherit; white-space: nowrap;
}
.cd-btn:active { transform: scale(0.97); }
.cd-btn.sm { padding: 6px 12px; font-size: 12px; border-radius: 8px; }
.cd-btn.primary   { background: var(--brand,#1a2f5a); color: #fff; }
.cd-btn.primary:hover { background: #223672; }
.cd-btn.secondary { background: rgba(245,166,35,0.15); color: #7a5200; border: 1px solid rgba(245,166,35,0.4); }
.cd-btn.secondary:hover { background: rgba(245,166,35,0.25); }
.cd-btn.ghost { background: rgba(26,47,90,0.07); color: var(--text-h); border: 1px solid rgba(26,47,90,0.1); }
.cd-btn.ghost:hover { background: rgba(26,47,90,0.12); }

/* ── 答案面板 ─────────────────────────────── */
.cd-answers-panel {
  background: #fff; border-radius: 18px; padding: 0;
  box-shadow: 0 8px 40px rgba(26,47,90,0.2); max-width: 560px; width: 95%;
  max-height: 80vh; display: flex; flex-direction: column; overflow: hidden;
}
.cd-answers-header {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding: 20px 22px 14px; border-bottom: 1px solid rgba(26,47,90,0.08); flex-shrink: 0;
}
.cd-answers-title { margin: 0 0 4px; font-size: 17px; font-weight: 800; color: var(--text-h); }
.cd-answers-sub   { margin: 0; font-size: 12px; color: var(--text-muted,#666); }
.cd-answers-close {
  all: unset; cursor: pointer; font-size: 18px; color: var(--text-muted,#aaa);
  line-height: 1; flex-shrink: 0; padding: 2px 4px;
}
.cd-answers-close:hover { color: var(--text-h); }
.cd-answers-list {
  overflow-y: auto; flex: 1;
}
.cd-answers-row {
  display: flex; align-items: center; gap: 12px; padding: 11px 22px;
  border-bottom: 1px solid rgba(26,47,90,0.06); transition: background 0.15s;
}
.cd-answers-row:hover { background: rgba(26,47,90,0.02); }
.cd-answers-row.greedy { background: rgba(245,166,35,0.05); }
.cd-answers-row-left  { flex: 1; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.cd-answers-label { font-size: 12px; font-weight: 800; color: var(--text-h); white-space: nowrap; min-width: 42px; }
.cd-answers-acts  { display: flex; flex-wrap: wrap; gap: 6px; flex: 1; }
.cd-answers-act   { display: flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 700; color: var(--text-h); }
.cd-answers-act em { font-style: normal; font-size: 10px; color: var(--text-muted,#888); margin-left: 1px; }
.cd-answers-act-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.cd-answers-queue { font-size: 11px; color: var(--text-muted,#888); white-space: nowrap; }
.cd-answers-badge {
  font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 999px;
  background: rgba(245,166,35,0.22); color: #7a5200; white-space: nowrap;
}
</style>
