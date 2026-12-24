<script setup>
import { outcomeLabel } from './race3dText.js'
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import courses from '../../data/courses.json'

const RaceSimulator3DChallenge = defineAsyncComponent(() => import('./RaceSimulator3DChallenge.vue'))

const route = useRoute()
const courseId = computed(() => String(route.params.id ?? ''))
const course = computed(() => courses.find((c) => c.id === courseId.value) ?? courses[0])
const sim = computed(() => course.value?.simulation ?? {})

const n = ref(sim.value.defaultHorses ?? 3)
const tianji = ref([...(sim.value.classicTianji ?? [90, 85, 70])])
const qi = ref([...(sim.value.classicQi ?? [95, 88, 75])])
const strategy = ref('greedy') // greedy | random | custom
const speedMs = ref(900)

const customOrder = ref([])
const dragIndex = ref(-1)

const battleRounds = ref([])
const currentRound = ref(0)
const battleStarted = ref(false)
/** 为 true 时才显示逐场进度、对阵、结果动画与汇总（开始对战后先只露出挑战卡片） */
const battleDemoVisible = ref(false)
const isAuto = ref(false)
let autoTimer = null

const compareMoney = ref({ greedy: null, random: null, custom: null })
const compareLabel = {
  greedy: '贪心算法',
  random: '随机匹配',
  custom: '自定义排列',
}

/** 挑战形式：二维卡片 | 三维虚拟仿真 */
const challengeFormat = ref(null) // null | '2d' | '3d'
const sim3dPhase = ref('dispatch-setup') // dispatch-setup | dispatch | track | result
const sim3dHorsesDeployed = ref(false)

/** 挑战模式：先看双方数值 → 思考能否取胜 → 拖拽排齐王固定顺序下的田忌出场 → 逐场点「下一场」看结果 */
const challengeActive = ref(false)
const challengePhase = ref('idle') // idle | setup | playing | done
const challengeGreedyRounds = ref([])
/** 排阵阶段：田忌马匹卡片（可拖拽），顺序即第 1～n 场出战 */
const challengeOrderList = ref([])
/** 挑战排阵：齐王出战顺序（可拖拽，与田忌卡片交互一致） */
const challengeQiOrderList = ref([])
const challengeDisplayRound = ref(0)
const challengeStudentMoney = ref(0)
/** 锁定顺序后每场对阵与累计银币（与最优参考逐场对齐） */
const challengeStudentRounds = ref([])
const challengeLastDelta = ref(null)
/** 排阵阶段：查看提示面板 */
const challengeSetupHintOpen = ref(false)
/** 想一想：田忌是否有可能取胜（无对错门槛，仅引导思考） */
const challengeWinGuess = ref(null) // null | 'yes' | 'no' | 'unsure'
/** 挑战开始时战力快照（排阵区展示） */
const challengeHorseSnapshotT = ref([])
const challengeHorseSnapshotQ = ref([])
const dragChallengeIndex = ref(-1)
const dragChallengeSide = ref(null) // 'tianji' | 'qi'
const dragChallengeOverIndex = ref(-1)

/** 挑战开局时各策略「每轮结束累计银币」序列（与当前战力/自定义顺序一致，供结算对比） */
const challengeSilverGreedySeries = ref([])
const challengeSilverRandomSeries = ref([])
const challengeSilverCustomSeries = ref([])

/** 挑战进行中且非结算页时，锁定战力/策略等输入；结算后允许改数据再「再玩一次」 */
const challengeLocksDataControls = computed(
  () => challengeActive.value && challengePhase.value !== 'done',
)

watch(
  () => sim.value,
  (s) => {
    const max = s.maxHorses ?? 5
    if (n.value > max) n.value = max
  },
  { deep: true },
)

watch(n, (raw) => {
  const max = sim.value.maxHorses ?? 5
  let len = Math.min(Math.max(1, Number(raw) || 1), max)
  if (len !== n.value) {
    n.value = len
    return
  }
  while (tianji.value.length < len) tianji.value.push(70)
  while (qi.value.length < len) qi.value.push(75)
  if (tianji.value.length > len) tianji.value = tianji.value.slice(0, len)
  if (qi.value.length > len) qi.value = qi.value.slice(0, len)
  syncCustomOrder()
  resetBattle()
})

watch([tianji, qi, strategy], () => {
  syncCustomOrder()
  resetBattle()
})

onBeforeUnmount(() => {
  stopAuto()
})

function sortAsc(arr) {
  return [...arr].sort((a, b) => a - b)
}

function scoreDelta(tVal, qVal) {
  if (tVal > qVal) return 200
  if (tVal < qVal) return -200
  return 0
}

function resultText(delta) {
  if (delta > 0) return '胜'
  if (delta < 0) return '负'
  return '平'
}

function parseNums(s) {
  return String(s)
    .trim()
    .split(/[\s,，]+/)
    .filter(Boolean)
    .map(Number)
    .filter((x) => !Number.isNaN(x))
}

const tianjiInput = ref(tianji.value.join(' '))
const qiInput = ref(qi.value.join(' '))

watch(tianji, (v) => (tianjiInput.value = v.join(' ')), { deep: true })
watch(qi, (v) => (qiInput.value = v.join(' ')), { deep: true })

function applyInputs() {
  const ta = parseNums(tianjiInput.value)
  const qa = parseNums(qiInput.value)
  const max = sim.value.maxHorses ?? 10
  if (ta.length === 0 || ta.length !== qa.length) return
  if (ta.length > max) {
    tianji.value = ta.slice(0, max)
    qi.value = qa.slice(0, max)
    n.value = max
  } else {
    tianji.value = ta
    qi.value = qa
    n.value = ta.length
  }
}

function loadClassic() {
  const c = sim.value.classicN ?? 3
  n.value = c
  tianji.value = [...(sim.value.classicTianji ?? [])].slice(0, c)
  qi.value = [...(sim.value.classicQi ?? [])].slice(0, c)
}

function randInt(min, max) {
  return Math.floor(min + Math.random() * (max - min + 1))
}

function randomPowers() {
  // n=1/2 在「每档齐王>田忌且总战力田忌<齐王」下，难以出现经典贪心净胜；演示以 3 匹及以上为宜
  if (n.value < 3) n.value = 3
  const len = n.value
  if (len <= 0) return

  const maxTry = 450
  for (let attempt = 0; attempt < maxTry; attempt++) {
    // 分档生成：齐王降序、田忌同档更弱；全局 max∈齐王、min∈田忌、sum(田忌)<sum(齐王)
    const q = new Array(len)
    q[0] = randInt(92, 108)
    for (let i = 1; i < len; i++) {
      const down = randInt(4, 12)
      q[i] = Math.max(40, q[i - 1] - down)
    }

    const t = q.map((qv, i) => {
      const gap = randInt(5, 16) + Math.floor(i / 2)
      return Math.max(20, qv - gap)
    })

    for (let i = 1; i < len; i++) {
      if (t[i] >= t[i - 1]) t[i] = Math.max(20, t[i - 1] - randInt(1, 4))
      if (t[i] >= q[i]) t[i] = Math.max(20, q[i] - randInt(3, 8))
    }
    if (t[0] >= q[0]) t[0] = Math.max(20, q[0] - randInt(6, 12))

    t[len - 1] = Math.min(t[len - 1], q[len - 1] - randInt(3, 7))

    for (let i = 0; i < len; i++) {
      if (t[i] >= q[i]) t[i] = Math.max(20, q[i] - randInt(1, 3))
    }

    const sumT = t.reduce((a, b) => a + b, 0)
    const sumQ = q.reduce((a, b) => a + b, 0)
    if (sumT >= sumQ) continue

    const globalMin = Math.min(...t, ...q)
    const globalMax = Math.max(...t, ...q)
    if (!(t.includes(globalMin) && q.includes(globalMax))) continue

    const { money, hasWeakVsStrong } = evalGreedyMeta(t, q)
    // 整场净银币为正（田忌最终胜利）；且贪心路径中需出现「最弱对最强」弃子局（该场多为战力上的负场）
    if (money <= 0) continue
    if (len >= 2 && !hasWeakVsStrong) continue

    qi.value = q
    tianji.value = t
    return
  }

  loadClassic()
}

function evalGreedyMeta(tArr, qArr) {
  const rounds = enrichRounds(greedyPlan(tArr, qArr))
  const money = rounds.length ? rounds[rounds.length - 1].moneyAfter : 0
  const hasWeakVsStrong = rounds.some((r) => /最弱对最强/.test(String(r.pick ?? '')))
  return { money, hasWeakVsStrong, rounds }
}

function syncCustomOrder() {
  customOrder.value = tianji.value.map((v, idx) => ({ id: `${idx}-${v}`, power: v }))
}

function moveCustom(idx, step) {
  const j = idx + step
  if (j < 0 || j >= customOrder.value.length) return
  ;[customOrder.value[idx], customOrder.value[j]] = [customOrder.value[j], customOrder.value[idx]]
}

function onDragStart(i) {
  if (challengeLocksDataControls.value) return
  dragIndex.value = i
}

function onDrop(i) {
  const from = dragIndex.value
  dragIndex.value = -1
  if (from < 0 || from === i) return
  const arr = [...customOrder.value]
  const [item] = arr.splice(from, 1)
  arr.splice(i, 0, item)
  customOrder.value = arr
}

function greedyPlan(tArr, qArr) {
  const t = sortAsc(tArr.map(Number))
  const q = sortAsc(qArr.map(Number))
  let i = 0
  let j = t.length - 1
  let k = 0
  let l = q.length - 1
  const rounds = []
  for (let round = 0; round < t.length; round++) {
    const tStrong = t[j]
    const tWeak = t[i]
    const qStrong = q[l]
    const qWeak = q[k]
    if (tStrong > qStrong) {
      rounds.push({
        round: round + 1,
        t: tStrong,
        q: qStrong,
        pick: '最强对最强，确保拿下这一分',
      })
      j--
      l--
    } else if (tWeak > qWeak) {
      rounds.push({
        round: round + 1,
        t: tWeak,
        q: qWeak,
        pick: '最弱对最弱，用最小代价取胜',
      })
      i++
      k++
    } else {
      rounds.push({
        round: round + 1,
        t: tWeak,
        q: qStrong,
        pick: '无必胜局：最弱对最强，保留强马争后续胜场',
      })
      i++
      l--
    }
  }
  return rounds
}

function randomPlan(tArr, qArr) {
  const t = [...tArr]
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[t[i], t[j]] = [t[j], t[i]]
  }
  // 按需求：仅打乱田忌顺序，齐王顺序保持输入不变，便于对比策略差异
  const q = [...qArr]
  return t.map((tv, i) => ({ round: i + 1, t: tv, q: q[i], pick: '随机匹配' }))
}

function customPlan(tArr, qArr) {
  const t = customOrder.value.map((x) => x.power)
  // 自定义策略同样只调整田忌出场顺序，齐王保持输入顺序
  const q = [...qArr]
  return t.map((tv, i) => ({ round: i + 1, t: tv, q: q[i], pick: '用户自定义出场顺序' }))
}

function enrichRounds(rounds) {
  let money = 0
  let win = 0
  let lose = 0
  let draw = 0
  return rounds.map((r) => {
    const delta = scoreDelta(r.t, r.q)
    if (delta > 0) win++
    else if (delta < 0) lose++
    else draw++
    money += delta
    return {
      ...r,
      delta,
      result: resultText(delta),
      moneyAfter: money,
      winAfter: win,
      loseAfter: lose,
      drawAfter: draw,
    }
  })
}

/** 枚举 [0..n-1] 的全排列，回调每次得到 assign[slot] = 原马匹下标 */
function forEachPermutationIndices(n, cb) {
  const p = Array.from({ length: n }, (_, i) => i)
  function gen(first) {
    if (first === n) {
      cb(p.slice())
      return
    }
    for (let i = first; i < n; i++) {
      ;[p[first], p[i]] = [p[i], p[first]]
      gen(first + 1)
      ;[p[first], p[i]] = [p[i], p[first]]
    }
  }
  gen(0)
}

/**
 * 齐王按输入顺序依次出战（第 i 场为 qArr[i]），枚举田忌马匹的全排列，取累计银币最优的一种（用于挑战参考与自动排序）。
 * n 较大时不枚举，退化为当前数组顺序。
 */
function optimalFixedQiOrderRounds(tArr, qArr) {
  const n = tArr.length
  if (!n || n !== qArr.length) return []
  const powers = tArr.map(Number)
  const q = qArr.map(Number)
  if (n > 8) {
    return enrichRounds(
      powers.map((t, i) => ({
        round: i + 1,
        t,
        q: q[i],
        pick: '参考排阵（马匹较多时未枚举全局最优）',
      })),
    )
  }
  let best = null
  let bestMoney = -Infinity
  forEachPermutationIndices(n, (assign) => {
    const rounds = assign.map((horseIdx, slot) => ({
      round: slot + 1,
      t: powers[horseIdx],
      q: q[slot],
      pick: '最优排阵（齐王按输入顺序 · 枚举田忌出场顺序）',
    }))
    const en = enrichRounds(rounds)
    const total = en[n - 1].moneyAfter
    if (total > bestMoney) {
      bestMoney = total
      best = en
    }
  })
  return best ?? []
}

function buildRoundsByStrategy(key) {
  const ta = [...tianji.value]
  const qa = [...qi.value]
  if (!ta.length || ta.length !== qa.length) return []
  if (key === 'greedy') return enrichRounds(greedyPlan(ta, qa))
  if (key === 'random') return enrichRounds(randomPlan(ta, qa))
  return enrichRounds(customPlan(ta, qa))
}

const stepsForGreedy = computed(() => buildRoundsByStrategy('greedy'))

/** 代码理解引导：分步骤把贪心核心代码与自然语言解释对齐 */
const codeGuideSteps = [
  {
    id: 'sort',
    title: 'Step A：先排序，再准备双指针',
    explain:
      '把田忌和齐王战力都升序排序，便于用“最强/最弱”做全局决策；四个指针分别指向双方两端。',
    code: `const t = sortAsc(tArr.map(Number))
const q = sortAsc(qArr.map(Number))
let i = 0, j = t.length - 1
let k = 0, l = q.length - 1`,
  },
  {
    id: 'win-strong',
    title: 'Step B：能赢最强就先赢',
    explain:
      '若田忌最强马能赢齐王最强马，立刻拿下这一分，同时双方最强指针都收缩。',
    code: `if (tStrong > qStrong) {
  rounds.push({ t: tStrong, q: qStrong, pick: '最强对最强，确保拿下这一分' })
  j--
  l--
}`,
  },
  {
    id: 'win-weak',
    title: 'Step C：不能赢最强，就看最弱能否拿分',
    explain:
      '若最强打不赢，再看田忌最弱是否能赢齐王最弱；若能赢，用最小代价拿分。',
    code: `else if (tWeak > qWeak) {
  rounds.push({ t: tWeak, q: qWeak, pick: '最弱对最弱，用最小代价取胜' })
  i++
  k++
}`,
  },
  {
    id: 'sacrifice',
    title: 'Step D：都难赢时，最弱对最强“弃子”',
    explain:
      '当本轮没有必胜局，选择“最弱对最强”，把损失控制在当前局，把强马留给后续更有价值的场次。',
    code: `else {
  rounds.push({ t: tWeak, q: qStrong, pick: '无必胜局：最弱对最强，保留强马争后续胜场' })
  i++
  l--
}`,
  },
]
const codeGuideStepId = ref(codeGuideSteps[0].id)
const activeCodeGuide = computed(
  () => codeGuideSteps.find((s) => s.id === codeGuideStepId.value) ?? codeGuideSteps[0],
)

const currentRoundData = computed(() => {
  if (!battleRounds.value.length) return null
  return battleRounds.value[currentRound.value - 1] ?? null
})

const progressPercent = computed(() => {
  if (!battleRounds.value.length) return 0
  return Math.round((currentRound.value / battleRounds.value.length) * 100)
})

const currentMoney = computed(() => currentRoundData.value?.moneyAfter ?? 0)
const currentWin = computed(() => currentRoundData.value?.winAfter ?? 0)
const currentLose = computed(() => currentRoundData.value?.loseAfter ?? 0)
const currentDraw = computed(() => currentRoundData.value?.drawAfter ?? 0)

/** 本局对阵结果短片（public/videos） */
const OUTCOME_CLIP = {
  draw: '/videos/Draw.mp4',
  qiWin: '/videos/QiWins.mp4',
  tianjiWin: '/videos/TianjiWins.mp4',
}

const roundOutcomeClipSrc = computed(() => {
  const d = currentRoundData.value?.delta
  if (d === undefined || currentRoundData.value == null) return ''
  if (d > 0) return OUTCOME_CLIP.tianjiWin
  if (d < 0) return OUTCOME_CLIP.qiWin
  return OUTCOME_CLIP.draw
})

const roundOutcomeClipKey = computed(() => {
  if (!battleStarted.value || !currentRoundData.value) return 'idle'
  return `r${currentRound.value}-d${currentRoundData.value.delta}`
})

const finishedCurrent = computed(() => battleRounds.value.length > 0 && currentRound.value === battleRounds.value.length)

/** 本次策略结果 / 多策略对比 / 贪心步骤回放：仅在本轮对战演示走完后显示 */
const postBattlePanelsVisible = ref(false)

watch(
  () => finishedCurrent.value,
  (done) => {
    if (done) postBattlePanelsVisible.value = true
  },
)

const challengeGreedyFinalMoney = computed(() => {
  const arr = challengeGreedyRounds.value
  return arr.length ? arr[arr.length - 1].moneyAfter : 0
})

const challengeSummary = computed(() => {
  if (challengePhase.value !== 'done') return null
  const studentM = challengeStudentMoney.value
  const greedyM = challengeGreedyFinalMoney.value
  const gap = studentM - greedyM
  const rSer = challengeSilverRandomSeries.value
  const cSer = challengeSilverCustomSeries.value
  const randomM = rSer.length ? rSer[rSer.length - 1] : greedyM
  const customM = cSer.length ? cSer[cSer.length - 1] : greedyM
  /** 整场累计银币：正为田忌方净胜，负为净负，零为持平 */
  const tianjiOutcome = studentM > 0 ? 'win' : studentM < 0 ? 'lose' : 'draw'
  const base = {
    studentM,
    greedyM,
    randomM,
    customM,
    gap,
    tianjiOutcome,
  }
  if (gap >= 0) {
    return {
      ...base,
      label: '完美策略！与最优参考一致或更优',
      icon: '🏆',
    }
  }
  if (gap >= -400) {
    return {
      ...base,
      label: '不错，接近最优',
      icon: '⭐',
    }
  }
  return {
    ...base,
    label: '继续努力，对照最优排阵理解差异',
    icon: '💡',
  }
})

const challengeRoundTotal = computed(() => challengeStudentRounds.value.length || challengeGreedyRounds.value.length)

const show3dChallenge = computed(() => challengeActive.value && challengeFormat.value === '3d')

/** 三维赛道：已揭晓的各场胜负（派兵阶段不显示） */
const race3dRoundOutcomes = computed(() => {
  const n = Math.max(race3dTianjiLineup.value.length, race3dQiLineup.value.length, 0)
  if (challengeFormat.value !== '3d' || challengePhase.value === 'setup') {
    return Array.from({ length: n }, () => null)
  }
  return Array.from({ length: n }, (_, i) => {
    const r = challengeStudentRounds.value[i]
    const revealed =
      challengePhase.value === 'done' || challengeDisplayRound.value >= i
    if (!revealed || !r || r.delta == null) return null
    const d = r.delta
    return {
      label: outcomeLabel(d),
      side: d > 0 ? 'tianji' : d < 0 ? 'qi' : 'draw',
    }
  })
})
const race3dTianjiLineup = computed(() => {
  if (challengeActive.value) return challengeOrderList.value.map((x) => x.power)
  return [...tianji.value]
})
const race3dQiLineup = computed(() => {
  if (challengeActive.value) {
    return challengeQiOrderList.value.length
      ? challengeQiOrderList.value.map((x) => x.power)
      : [...challengeHorseSnapshotQ.value]
  }
  return [...qi.value]
})
const race3dTotalRounds = computed(() => {
  if (challengeActive.value) {
    return Math.max(race3dTianjiLineup.value.length, race3dQiLineup.value.length)
  }
  return battleRounds.value.length
})
const race3dActiveRoundIndex = computed(() => {
  if (challengeActive.value && challengePhase.value === 'playing') return challengeDisplayRound.value
  if (battleStarted.value && battleDemoVisible.value && currentRound.value > 0) {
    return currentRound.value - 1
  }
  return -1
})
const race3dRoundData = computed(() => {
  if (challengeActive.value && challengePhase.value === 'playing') {
    return challengeCurrentStudentRow.value
  }
  return currentRoundData.value
})
const race3dMode = computed(() => (challengeActive.value ? 'challenge' : 'battle'))
const race3dStrategyLabel = computed(() =>
  challengeActive.value ? '挑战模式' : compareLabel[strategy.value],
)

const challengeCurrentStudentRow = computed(() => {
  if (challengePhase.value !== 'playing') return null
  return challengeStudentRounds.value[challengeDisplayRound.value] ?? null
})

const challengeDisplayMoneyAfter = computed(() => challengeCurrentStudentRow.value?.moneyAfter ?? 0)

/** 排阵阶段：在齐王按输入顺序固定时，最优排阵的最终累计银币（用于提示） */
const challengeOptimalFinalMoney = computed(() => {
  const arr = challengeGreedyRounds.value
  return arr.length ? arr[arr.length - 1].moneyAfter : 0
})

/** 逐场查看时对比本轮「你的排阵 vs 最优参考」 */
const challengeRevealVerdict = computed(() => {
  if (challengePhase.value !== 'playing') return null
  const last = challengeCurrentStudentRow.value
  if (!last) return null
  const gr = challengeGreedyRounds.value[challengeDisplayRound.value]
  const greedyDelta = gr?.delta ?? scoreDelta(last.greedyT, last.q)
  const studentDelta = last.delta
  const studentT = last.studentT
  const greedyT = last.greedyT
  const fmt = (d) => (d > 0 ? `+${d}` : String(d))
  if (last.sameAsGreedy) {
    return {
      ok: true,
      title: '与最优一致',
      studentT,
      greedyT,
      studentDelta,
      greedyDelta,
      body: '本场你的出战与「齐王按输入顺序」下的最优排阵一致，说明你在该齐王战力下抓住了关键对阵。',
    }
  }
  let body = ''
  if (greedyDelta > studentDelta) {
    body = `最优参考本场派出战力 ${greedyT}，获得 ${fmt(greedyDelta)} 银币；你派出 ${studentT}，获得 ${fmt(studentDelta)} 银币。在齐王本场固定为 ${last.q} 的前提下，参考排阵在本场银币更优。`
  } else if (greedyDelta < studentDelta) {
    body = `本场你的银币（${fmt(studentDelta)}）高于参考（${fmt(greedyDelta)}）；最优排阵可能在其他场次「弃子换大局」，请继续点「下一场」看完全场后再看累计总银币。`
  } else {
    body = `本场你与参考获得的银币相同（均为 ${fmt(studentDelta)}），但出战马匹可能不同；请结合下方说明理解整场统筹。`
  }
  return {
    ok: false,
    title: '与最优参考不同',
    studentT,
    greedyT,
    studentDelta,
    greedyDelta,
    body,
    pickLine: gr?.pick ?? last.pick,
  }
})

const challengeCurrentQ = computed(() => challengeCurrentStudentRow.value?.q ?? null)

const challengeCurrentGreedyPick = computed(() => {
  const gr = challengeGreedyRounds.value[challengeDisplayRound.value]
  return gr?.pick ?? ''
})

const challengeClipSrc = computed(() => {
  const d = challengeLastDelta.value
  if (d === null || d === undefined) return ''
  if (d > 0) return OUTCOME_CLIP.tianjiWin
  if (d < 0) return OUTCOME_CLIP.qiWin
  return OUTCOME_CLIP.draw
})

const challengeClipKey = computed(() => {
  if (challengePhase.value !== 'playing' || challengeLastDelta.value == null) return 'c-idle'
  return `c${challengeDisplayRound.value}-${challengeLastDelta.value}`
})

const compareRows = computed(() => {
  const entries = Object.keys(compareMoney.value)
    .filter((k) => compareMoney.value[k] != null)
    .map((k) => ({ key: k, label: compareLabel[k], money: compareMoney.value[k] }))
  if (!entries.length) return []
  const min = Math.min(...entries.map((x) => x.money))
  const max = Math.max(...entries.map((x) => x.money))
  const span = Math.max(1, max - min)
  return entries.map((e) => ({
    ...e,
    bar: Math.round(((e.money - min) / span) * 100),
  }))
})

function clearChallengeState() {
  challengeActive.value = false
  challengePhase.value = 'idle'
  challengeGreedyRounds.value = []
  challengeOrderList.value = []
  challengeQiOrderList.value = []
  challengeDisplayRound.value = 0
  challengeStudentMoney.value = 0
  challengeStudentRounds.value = []
  challengeSetupHintOpen.value = false
  challengeWinGuess.value = null
  challengeLastDelta.value = null
  challengeHorseSnapshotT.value = []
  challengeHorseSnapshotQ.value = []
  dragChallengeIndex.value = -1
  dragChallengeSide.value = null
  dragChallengeOverIndex.value = -1
  challengeSilverGreedySeries.value = []
  challengeSilverRandomSeries.value = []
  challengeSilverCustomSeries.value = []
  challengeFormat.value = null
  sim3dPhase.value = 'dispatch-setup'
  sim3dHorsesDeployed.value = false
}

function startChallenge(format = '2d') {
  const ta = [...tianji.value]
  const qa = [...qi.value]
  if (!ta.length || ta.length !== qa.length) return
  stopAuto()
  syncCustomOrder()
  challengeFormat.value = format
  if (format === '3d') {
    sim3dPhase.value = 'dispatch'
    sim3dHorsesDeployed.value = true
  }
  // 勿将 battleStarted 置 false：挑战区外层是 v-if="battleStarted"，否则会卸载整块挑战 UI，
  // 但 challengeActive 仍为 true，全页控件会被禁用且无法点「退出挑战」。
  challengeHorseSnapshotT.value = [...ta]
  challengeHorseSnapshotQ.value = [...qa]
  challengeOrderList.value = ta.map((power, i) => ({
    id: `ch-${i}-${power}-${Math.random().toString(36).slice(2, 9)}`,
    power,
  }))
  challengeQiOrderList.value = qa.map((power, i) => ({
    id: `cq-${i}-${power}-${Math.random().toString(36).slice(2, 9)}`,
    power,
  }))
  const gRounds = optimalFixedQiOrderRounds(ta, qa)
  challengeGreedyRounds.value = gRounds
  challengeSilverGreedySeries.value = gRounds.map((r) => r.moneyAfter)
  challengeSilverRandomSeries.value = enrichRounds(randomPlan(ta, qa)).map((r) => r.moneyAfter)
  challengeSilverCustomSeries.value = []
  challengeStudentRounds.value = []
  challengeDisplayRound.value = 0
  challengeStudentMoney.value = 0
  challengeSetupHintOpen.value = false
  challengeWinGuess.value = null
  challengeLastDelta.value = null
  challengeActive.value = true
  challengePhase.value = 'setup'
}

function challengeListBySide(side) {
  return side === 'qi' ? challengeQiOrderList : challengeOrderList
}

function onChallengeDragStart(side, i, ev) {
  if (challengePhase.value !== 'setup') return
  dragChallengeSide.value = side
  dragChallengeIndex.value = i
  dragChallengeOverIndex.value = i
  if (ev?.dataTransfer) {
    ev.dataTransfer.effectAllowed = 'move'
    ev.dataTransfer.setData('text/plain', `${side}:${i}`)
  }
}

function onChallengeDragOver(side, i) {
  if (challengePhase.value !== 'setup' || dragChallengeSide.value !== side) return
  dragChallengeOverIndex.value = i
}

function onChallengeDragLeave() {
  dragChallengeOverIndex.value = -1
}

function onChallengeDragEnd() {
  dragChallengeIndex.value = -1
  dragChallengeSide.value = null
  dragChallengeOverIndex.value = -1
}

function onChallengeDrop(side, i) {
  if (challengePhase.value !== 'setup' || dragChallengeSide.value !== side) return
  const from = dragChallengeIndex.value
  onChallengeDragEnd()
  if (from < 0 || from === i) return
  const arr = [...challengeListBySide(side).value]
  const [item] = arr.splice(from, 1)
  arr.splice(i, 0, item)
  challengeListBySide(side).value = arr
}

function moveChallengeHorse(idx, step) {
  if (challengePhase.value !== 'setup') return
  const j = idx + step
  if (j < 0 || j >= challengeOrderList.value.length) return
  const arr = [...challengeOrderList.value]
  ;[arr[idx], arr[j]] = [arr[j], arr[idx]]
  challengeOrderList.value = arr
}

function autoSortChallengeOrder() {
  if (challengePhase.value !== 'setup') return
  const ta = challengeOrderList.value.map((x) => x.power)
  const qa = challengeQiOrderList.value.map((x) => x.power)
  const opt = optimalFixedQiOrderRounds(ta, qa)
  if (!opt.length) return
  const ordered = opt.map((r) => r.t)
  challengeOrderList.value = ordered.map((power, i) => ({
    id: `ch-a-${i}-${power}-${Math.random().toString(36).slice(2, 7)}`,
    power,
  }))
}

function commitChallengeAndStartMatch() {
  if (!challengeActive.value || challengePhase.value !== 'setup') return
  const ta = challengeOrderList.value.map((x) => x.power)
  const qa = challengeQiOrderList.value.map((x) => x.power)
  challengeHorseSnapshotQ.value = [...qa]
  if (ta.length !== qa.length) return
  const greedyRounds = optimalFixedQiOrderRounds(ta, qa)
  challengeGreedyRounds.value = greedyRounds
  challengeSilverGreedySeries.value = greedyRounds.map((r) => r.moneyAfter)
  challengeSilverRandomSeries.value = enrichRounds(randomPlan(ta, qa)).map((r) => r.moneyAfter)
  challengeSilverCustomSeries.value = enrichRounds(
    ta.map((t, i) => ({ round: i + 1, t, q: qa[i], pick: '你锁定的顺序' })),
  ).map((r) => r.moneyAfter)
  const studentRaw = ta.map((t, i) => ({
    round: i + 1,
    t,
    q: qa[i],
    pick: '你的排阵',
  }))
  const studentEnriched = enrichRounds(studentRaw)
  challengeStudentRounds.value = studentEnriched.map((r, i) => ({
    ...r,
    studentT: r.t,
    greedyT: greedyRounds[i].t,
    greedyQ: greedyRounds[i].q,
    pick: greedyRounds[i].pick,
    sameAsGreedy: r.t === greedyRounds[i].t,
  }))
  challengeStudentMoney.value = studentEnriched[studentEnriched.length - 1]?.moneyAfter ?? 0
  challengePhase.value = 'playing'
  challengeDisplayRound.value = 0
  challengeLastDelta.value = studentEnriched[0]?.delta ?? null
}

function nextChallengeRound() {
  if (challengePhase.value !== 'playing') return
  const n = challengeStudentRounds.value.length
  if (challengeDisplayRound.value < n - 1) {
    challengeDisplayRound.value++
    challengeLastDelta.value = challengeStudentRounds.value[challengeDisplayRound.value]?.delta ?? null
  } else {
    finishChallengeMatch()
  }
}

function finishChallengeMatch() {
  challengePhase.value = 'done'
  if (challengeFormat.value === '3d') {
    sim3dPhase.value = 'result'
  }
}

function restartChallenge() {
  const fmt = challengeFormat.value || '2d'
  startChallenge(fmt)
  if (fmt === '3d') {
    sim3dHorsesDeployed.value = true
    sim3dPhase.value = 'dispatch'
  }
}

function startChallenge2d() {
  startChallenge('2d')
}

function startChallenge3d() {
  startChallenge('3d')
  deploy3dHorses()
}

function deploy3dHorses() {
  const ta = [...tianji.value]
  const qa = [...qi.value]
  challengeOrderList.value = ta.map((power, i) => ({
    id: `ch-${i}-${power}-${Math.random().toString(36).slice(2, 9)}`,
    power,
  }))
  challengeQiOrderList.value = qa.map((power, i) => ({
    id: `cq-${i}-${power}-${Math.random().toString(36).slice(2, 9)}`,
    power,
  }))
  sim3dHorsesDeployed.value = true
  sim3dPhase.value = 'dispatch'
}

function on3dReorder({ side, from, to }) {
  if (challengePhase.value !== 'setup') return
  const arr = [...challengeListBySide(side).value]
  if (from < 0 || to < 0 || from >= arr.length || to >= arr.length || from === to) return
  const [item] = arr.splice(from, 1)
  arr.splice(to, 0, item)
  challengeListBySide(side).value = arr
}

function enterTrack3d() {
  commitChallengeAndStartMatch()
  sim3dPhase.value = 'track'
}

function backToDispatch3d() {
  challengePhase.value = 'setup'
  challengeStudentRounds.value = []
  challengeDisplayRound.value = 0
  challengeStudentMoney.value = 0
  challengeLastDelta.value = null
  sim3dPhase.value = 'dispatch'
}

function exitChallenge() {
  clearChallengeState()
}

watch(challengePhase, (ph) => {
  if (challengeFormat.value === '3d' && ph === 'done') sim3dPhase.value = 'result'
})

function startBattle() {
  stopAuto()
  clearChallengeState()
  postBattlePanelsVisible.value = false
  battleRounds.value = buildRoundsByStrategy(strategy.value)
  battleStarted.value = true
  battleDemoVisible.value = false
  currentRound.value = battleRounds.value.length ? 1 : 0
  updateCompareScoreIfFinished()
}

function revealBattleDemo() {
  battleDemoVisible.value = true
}

function replayBattle() {
  startBattle()
}

function nextRound() {
  if (!battleRounds.value.length) return
  if (currentRound.value < battleRounds.value.length) currentRound.value++
  updateCompareScoreIfFinished()
}

function prevRound() {
  if (!battleRounds.value.length) return
  if (currentRound.value > 1) currentRound.value--
}

function toggleAuto() {
  if (isAuto.value) {
    stopAuto()
    return
  }
  if (!battleRounds.value.length) startBattle()
  isAuto.value = true
  autoTimer = window.setInterval(() => {
    if (currentRound.value >= battleRounds.value.length) {
      stopAuto()
      return
    }
    nextRound()
  }, speedMs.value)
}

function stopAuto() {
  isAuto.value = false
  if (autoTimer) {
    window.clearInterval(autoTimer)
    autoTimer = null
  }
}

function updateCompareScoreIfFinished() {
  if (!finishedCurrent.value) return
  compareMoney.value = {
    ...compareMoney.value,
    [strategy.value]: currentMoney.value,
  }
}

function resetBattle() {
  stopAuto()
  clearChallengeState()
  battleStarted.value = false
  battleDemoVisible.value = false
  postBattlePanelsVisible.value = false
  battleRounds.value = []
  currentRound.value = 0
}
</script>

<template>
  <div class="sim">
    <p class="lead">
      胜一场 <strong>+200</strong> 银币，负一场 <strong>-200</strong>，平局 <strong>0</strong>。贪心策略下常会出现「田忌最弱马对齐王最强马」的弃子局（该场按战力多为负），但总战力仍可有「田忌 &lt; 齐王」，且整场净银币为正——即田忌最终在赛制上取胜。「随机生成」会自动满足上述教学设定（n≥3）。
    </p>

    <div class="controls">
      <label class="field">
        <span class="lbl">马匹数量 n（1–{{ sim.maxHorses ?? 5 }}）</span>
        <input v-model.number="n" type="range" :min="1" :max="sim.maxHorses ?? 5" :disabled="challengeLocksDataControls" />
        <span class="mono">{{ n }}</span>
      </label>

      <div class="btn-row">
        <button type="button" class="btn" :disabled="challengeLocksDataControls" @click="loadClassic">使用经典数据</button>
        <button type="button" class="btn secondary" :disabled="challengeLocksDataControls" @click="randomPowers">随机生成</button>
      </div>
    </div>

    <div class="powers-strategy-stack">
      <div class="powers-pair-row">
        <div class="strategy-block power-panel">
          <label class="field block power-field">
            <span class="lbl">田忌战力（空格或逗号分隔）</span>
            <textarea
              v-model="tianjiInput"
              class="nums nums-compact"
              rows="1"
              :disabled="challengeLocksDataControls"
              @blur="applyInputs"
            />
          </label>
        </div>
        <div class="strategy-block power-panel">
          <label class="field block power-field">
            <span class="lbl">齐王战力</span>
            <textarea v-model="qiInput" class="nums nums-compact" rows="1" :disabled="challengeLocksDataControls" @blur="applyInputs" />
          </label>
        </div>
      </div>

      <div class="strategy-block strategy-below" :class="{ dim: challengeLocksDataControls }">
        <div class="lbl">策略选择区</div>
        <div v-if="challengeLocksDataControls" class="muted small">挑战进行中，自由对战策略区已暂停；请先结束或退出挑战。</div>
        <div class="strategy-row">
          <label class="radio"
            ><input v-model="strategy" type="radio" value="greedy" :disabled="challengeLocksDataControls" /> 贪心算法（最优）</label
          >
          <label class="radio"
            ><input v-model="strategy" type="radio" value="random" :disabled="challengeLocksDataControls" /> 随机匹配</label
          >
          <label class="radio"
            ><input v-model="strategy" type="radio" value="custom" :disabled="challengeLocksDataControls" /> 自定义排列</label
          >
        </div>
        <div v-if="strategy === 'custom'" class="custom-order">
          <div class="muted">拖拽或上下移动调整田忌出场顺序</div>
          <div class="order-list">
            <div
              v-for="(item, idx) in customOrder"
              :key="item.id"
              class="order-item"
              :class="{ disabled: challengeLocksDataControls }"
              :draggable="!challengeLocksDataControls"
              @dragstart="onDragStart(idx)"
              @dragover.prevent
              @drop="onDrop(idx)"
            >
              <span class="mono">#{{ idx + 1 }} · {{ item.power }}</span>
              <span>
                <button type="button" class="mini-btn" :disabled="challengeLocksDataControls" @click="moveCustom(idx, -1)">↑</button>
                <button type="button" class="mini-btn" :disabled="challengeLocksDataControls" @click="moveCustom(idx, 1)">↓</button>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="strategy-block battle-controls-card">
      <div class="lbl">对战演示</div>
      <div class="battle-controls">
        <button type="button" class="btn" :disabled="challengeActive" @click="startBattle">开始对战</button>
        <button
          type="button"
          class="btn ghost"
          :disabled="!battleStarted || challengeActive || !battleDemoVisible"
          @click="prevRound"
        >
          上一场
        </button>
        <button
          type="button"
          class="btn ghost"
          :disabled="!battleStarted || challengeActive || !battleDemoVisible"
          @click="nextRound"
        >
          下一场
        </button>
        <button
          type="button"
          class="btn ghost"
          :disabled="!battleStarted || challengeActive || !battleDemoVisible"
          @click="toggleAuto"
        >
          {{ isAuto ? '停止自动播放' : '自动播放' }}
        </button>
        <button type="button" class="btn ghost" :disabled="!battleStarted || challengeActive" @click="replayBattle">重播</button>
        <label class="speed">
          速度
          <select v-model.number="speedMs" :disabled="battleStarted && !battleDemoVisible">
            <option :value="1200">慢</option>
            <option :value="900">中</option>
            <option :value="600">快</option>
          </select>
        </label>
      </div>
      <p v-if="!battleStarted" class="muted small battle-hint">请先点击「开始对战」；随后选择二维卡片闯关、三维虚拟仿真，或观看二维对战演示。</p>
    </div>

    <div
      v-if="battleStarted"
      class="strategy-block challenge-block"
      :class="{ 'challenge-first': !battleDemoVisible && !challengeActive }"
    >
      <div class="lbl">挑战模式（排阵闯关）</div>
      <p v-if="!challengeActive" class="muted challenge-intro">
        先看清<strong>双方全部马匹战力</strong>，想一想田忌是否仍有机会取胜；再<strong>拖拽</strong>调整田忌的整场出场顺序（齐王按上方输入框<strong>从左到右</strong>依次出战）。点「开始比赛」后，用<strong>下一场</strong>逐场查看战果与短片，直至全场结束。
      </p>
      <div v-if="!challengeActive" class="btn-row challenge-entry-actions">
        <button type="button" class="btn" @click="startChallenge2d">二维卡片排阵闯关</button>
        <button type="button" class="btn secondary" @click="startChallenge3d">三维虚拟仿真实验</button>
        <button type="button" class="btn ghost" @click="revealBattleDemo">观看对战演示（二维）</button>
      </div>
      <p v-if="!challengeActive && !battleDemoVisible" class="muted small">
        胜负统计、对阵区与结果短片在「观看对战演示」之后才会显示；也可先进行挑战排阵。
      </p>
      <div v-if="challengeActive && challengeFormat === '2d'" class="challenge-body">
        <div v-if="challengePhase === 'setup'" class="challenge-round challenge-panel-doc">
          <div class="challenge-step-h">闯关排阵</div>
          <p class="muted small setup-lead">
            双方马匹卡片均可拖拽排序：从左到右对应第 1～{{ challengeRoundTotal }} 场出战。
          </p>

          <div class="lbl setup-sub">想一想</div>
          <p class="muted small">在当前双方数值下，你认为田忌<strong>是否有可能</strong>在正确排阵下取得整场净胜（累计银币为正）？</p>
          <div class="guess-chips" role="radiogroup" aria-label="田忌是否可能取胜">
            <label class="guess-chip" :class="{ on: challengeWinGuess === 'yes' }">
              <input v-model="challengeWinGuess" type="radio" class="sr-only" value="yes" />
              有可能
            </label>
            <label class="guess-chip" :class="{ on: challengeWinGuess === 'unsure' }">
              <input v-model="challengeWinGuess" type="radio" class="sr-only" value="unsure" />
              暂时不确定
            </label>
            <label class="guess-chip" :class="{ on: challengeWinGuess === 'no' }">
              <input v-model="challengeWinGuess" type="radio" class="sr-only" value="no" />
              看起来很难
            </label>
          </div>
          <p v-if="challengeWinGuess" class="muted small guess-feedback">
            <template v-if="challengeOptimalFinalMoney > 0">
              提示：在齐王按当前顺序出战时，存在某种田忌排阵可使累计银币为正，因此仍有机会取胜——具体取决于你如何排阵。
            </template>
            <template v-else>
              提示：在当前数据下，即使枚举田忌所有出场顺序，累计银币仍无法为正；可返回修改双方战力或点「随机生成」后再试。
            </template>
          </p>

          <div class="horse-deck">
            <div class="deck-block">
              <div class="deck-title">对手马匹（齐王）· 拖拽排序</div>
              <div class="horse-card-row qi-row">
                <div
                  v-for="(item, idx) in challengeQiOrderList"
                  :key="item.id"
                  class="horse-tile qi-tile"
                  :class="{
                    'is-dragging': dragChallengeSide === 'qi' && dragChallengeIndex === idx,
                    'is-drop-target': dragChallengeSide === 'qi' && dragChallengeOverIndex === idx,
                  }"
                  draggable="true"
                  @dragstart="onChallengeDragStart('qi', idx, $event)"
                  @dragover.prevent="onChallengeDragOver('qi', idx)"
                  @dragleave="onChallengeDragLeave"
                  @dragend="onChallengeDragEnd"
                  @drop.prevent="onChallengeDrop('qi', idx)"
                >
                  <span class="horse-ico" aria-hidden="true">🐴</span>
                  <span class="horse-pow mono">{{ item.power }}</span>
                  <span class="horse-sub muted small">第 {{ idx + 1 }} 场</span>
                  <span class="drag-hint muted small">按住拖动</span>
                </div>
              </div>
            </div>
            <div class="deck-block">
              <div class="deck-title">你的马匹（田忌）· 拖拽排序</div>
              <div class="horse-card-row tj-row">
                <div
                  v-for="(item, idx) in challengeOrderList"
                  :key="item.id"
                  class="horse-tile tj-tile"
                  :class="{
                    'is-dragging': dragChallengeSide === 'tianji' && dragChallengeIndex === idx,
                    'is-drop-target': dragChallengeSide === 'tianji' && dragChallengeOverIndex === idx,
                  }"
                  draggable="true"
                  @dragstart="onChallengeDragStart('tianji', idx, $event)"
                  @dragover.prevent="onChallengeDragOver('tianji', idx)"
                  @dragleave="onChallengeDragLeave"
                  @dragend="onChallengeDragEnd"
                  @drop.prevent="onChallengeDrop('tianji', idx)"
                >
                  <span class="horse-ico" aria-hidden="true">🐴</span>
                  <span class="horse-pow mono">{{ item.power }}</span>
                  <span class="horse-sub muted small">第 {{ idx + 1 }} 场</span>
                  <span class="drag-hint muted small">按住拖动</span>
                  <span class="tile-move">
                    <button type="button" class="mini-btn" @mousedown.stop @click="moveChallengeHorse(idx, -1)">↑</button>
                    <button type="button" class="mini-btn" @mousedown.stop @click="moveChallengeHorse(idx, 1)">↓</button>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div class="setup-actions btn-row">
            <button type="button" class="btn ghost hint-tile" @click="challengeSetupHintOpen = !challengeSetupHintOpen">
              💡 {{ challengeSetupHintOpen ? '收起提示' : '查看提示' }}
            </button>
            <button type="button" class="btn secondary" @click="autoSortChallengeOrder">自动排序</button>
            <button type="button" class="btn" @click="commitChallengeAndStartMatch">▶ 开始比赛</button>
          </div>
          <div v-if="challengeSetupHintOpen" class="greedy-pick-preview-box setup-hint-box">
            <strong>规则回顾：</strong>胜 +200、负 −200、平 0。齐王每场战力已标在卡片上。<br />
            <strong>自动排序：</strong>按「齐王固定输入顺序」下枚举得到的<strong>最优累计银币</strong>排好田忌顺序，便于对照学习。<br />
            <strong>自由对战里的「贪心算法」</strong>与这里「最优排阵」在<strong>齐王是否排序</strong>上可能不同；本挑战的参考线以<strong>输入框顺序</strong>为准。
          </div>
          <div class="btn-row challenge-pick-actions">
            <button type="button" class="btn ghost" @click="exitChallenge">退出挑战</button>
          </div>
        </div>

        <div v-else-if="challengePhase === 'playing'" class="challenge-round challenge-panel-doc">
          <div class="challenge-topline">
            <span class="mono">第 {{ challengeDisplayRound + 1 }} 场 / 共 {{ challengeRoundTotal }} 场</span>
            <span class="mono challenge-silver">累计银币：{{ challengeDisplayMoneyAfter >= 0 ? '+' : '' }}{{ challengeDisplayMoneyAfter }}</span>
          </div>
          <div class="qi-line-doc muted">
            本场齐王出战：<span class="mono qi-num">{{ challengeCurrentStudentRow?.q }}</span>
          </div>
          <div class="reveal-grid">
            <div class="horse-card tianji">
              <div class="horse-title">田忌（你的排阵）</div>
              <div class="horse-power mono">{{ challengeCurrentStudentRow?.studentT }}</div>
            </div>
            <div class="vs">VS</div>
            <div class="horse-card qi">
              <div class="horse-title">齐王</div>
              <div class="horse-power mono">{{ challengeCurrentStudentRow?.q }}</div>
            </div>
            <div
              class="battle-result"
              :class="{
                win: challengeLastDelta > 0,
                lose: challengeLastDelta < 0,
              }"
            >
              {{ challengeCurrentStudentRow?.result }} ·
              {{ challengeLastDelta > 0 ? '+' : '' }}{{ challengeLastDelta }}
            </div>
          </div>

          <div v-if="challengeRevealVerdict" class="challenge-step3">
            <div class="challenge-step-h">本场对照</div>
            <div
              class="challenge-verdict-card"
              :class="challengeRevealVerdict.ok ? 'challenge-verdict-ok' : 'challenge-verdict-bad'"
            >
              <div class="challenge-verdict-title">{{ challengeRevealVerdict.title }}</div>
              <div class="challenge-compare-rows mono">
                <div>
                  你的排阵：田忌 <strong>{{ challengeRevealVerdict.studentT }}</strong> · 本场银币
                  <strong>{{ challengeRevealVerdict.studentDelta > 0 ? '+' : '' }}{{ challengeRevealVerdict.studentDelta }}</strong>
                </div>
                <div>
                  最优参考：田忌 <strong>{{ challengeRevealVerdict.greedyT }}</strong> · 本场银币
                  <strong>{{ challengeRevealVerdict.greedyDelta > 0 ? '+' : '' }}{{ challengeRevealVerdict.greedyDelta }}</strong>
                </div>
              </div>
              <p class="challenge-verdict-body">{{ challengeRevealVerdict.body }}</p>
              <p v-if="!challengeRevealVerdict.ok && challengeRevealVerdict.pickLine" class="challenge-verdict-pick muted small">
                参考说明：{{ challengeRevealVerdict.pickLine }}
              </p>
            </div>
          </div>

          <div v-if="challengeClipSrc" class="round-outcome-clip challenge-clip">
            <div class="lbl">对局结果动画（胜 / 负 / 平）</div>
            <video
              :key="challengeClipKey"
              class="round-clip-video"
              :src="challengeClipSrc"
              playsinline
              muted
              autoplay
              controls
              preload="auto"
            />
          </div>

          <div class="btn-row challenge-actions">
            <button type="button" class="btn" @click="nextChallengeRound">
              {{ challengeDisplayRound + 1 >= challengeRoundTotal ? '查看对战结果' : '下一场' }}
            </button>
            <button type="button" class="btn ghost" @click="exitChallenge">退出挑战</button>
          </div>

          <div class="greedy-hint-section">
            <div class="lbl greedy-hint-heading">最优参考（本场）</div>
            <div class="greedy-hint-box greedy-hint-box-static">
              <div class="greedy-hint-box-title">参考出战配对</div>
              <div class="mono">
                田忌 {{ challengeGreedyRounds[challengeDisplayRound]?.t }} vs 齐王
                {{ challengeGreedyRounds[challengeDisplayRound]?.q }}
              </div>
              <div class="greedy-hint-strategy">{{ challengeCurrentGreedyPick }}</div>
            </div>
          </div>
        </div>

        <div
          v-else-if="challengePhase === 'done'"
          class="challenge-done challenge-panel-doc"
          :class="{
            'challenge-done-win': challengeSummary?.tianjiOutcome === 'win',
            'challenge-done-lose': challengeSummary?.tianjiOutcome === 'lose',
            'challenge-done-draw': challengeSummary?.tianjiOutcome === 'draw',
          }"
        >
          <div class="challenge-step-h">Step 4 · 反思总结</div>
          <div
            v-if="challengeSummary"
            class="challenge-outcome-banner"
            :class="{
              'challenge-outcome-win': challengeSummary.tianjiOutcome === 'win',
              'challenge-outcome-lose': challengeSummary.tianjiOutcome === 'lose',
              'challenge-outcome-draw': challengeSummary.tianjiOutcome === 'draw',
            }"
          >
            <template v-if="challengeSummary.tianjiOutcome === 'win'">
              最终战果：田忌方胜利 — 你的策略累计银币为正（净胜齐王方）。
            </template>
            <template v-else-if="challengeSummary.tianjiOutcome === 'lose'">
              最终战果：田忌方失利 — 你的策略累计银币为负（净负于齐王方）。
            </template>
            <template v-else>最终战果：累计银币持平（未净胜也未净负）。</template>
          </div>
          <div class="lbl">挑战结算 · 四种策略最终银币对比</div>
          <p class="muted small challenge-step4-intro">
            最优参考 / 随机 / 自定义为按当前战力与齐王输入顺序预演；「你」为本次锁定排阵的累计结果。随机每次开局重新抽样。
          </p>
          <div v-if="challengeSummary" class="done-grid challenge-done-four">
            <div class="mono">最优参考（固定齐王顺序）：{{ challengeSummary.greedyM >= 0 ? '+' : '' }}{{ challengeSummary.greedyM }}</div>
            <div class="mono">随机（参考）：{{ challengeSummary.randomM >= 0 ? '+' : '' }}{{ challengeSummary.randomM }}</div>
            <div class="mono">自定义排列（参考）：{{ challengeSummary.customM >= 0 ? '+' : '' }}{{ challengeSummary.customM }}</div>
            <div class="mono done-student-line">你的策略（挑战）：{{ challengeSummary.studentM >= 0 ? '+' : '' }}{{ challengeSummary.studentM }}</div>
            <div class="mono">与最优参考差距：{{ challengeSummary.gap >= 0 ? '+' : '' }}{{ challengeSummary.gap }}</div>
            <div class="rating">
              <span class="rating-icon">{{ challengeSummary.icon }}</span>
              <span>{{ challengeSummary.label }}</span>
            </div>
          </div>
          <div class="challenge-reflect-block">
            <div class="challenge-reflect-q">为什么「最优排阵」往往能带来更高的累计银币？</div>
            <p class="muted small">
              提示：在齐王顺序固定时，是否用弱马消耗对方强马、把强马留在关键局争 +200，会直接影响全场累计。
            </p>
          </div>
          <div class="challenge-conclusion-card">
            <div class="challenge-conclusion-h">核心结论</div>
            <p>
              在齐王按输入顺序依次出战时，枚举可得使累计银币最大的田忌出场顺序。随机排阵缺少针对性；若与最优原则不一致，容易出现局部小赢、全场仍亏。
            </p>
          </div>
          <div class="btn-row">
            <button type="button" class="btn" @click="restartChallenge">再玩一次</button>
            <button type="button" class="btn ghost" @click="exitChallenge">退出挑战</button>
          </div>
        </div>

      </div>
    </div>

    <div v-if="!battleStarted || battleDemoVisible" class="progress-block">
      <div class="mono">第 {{ currentRound || 0 }} 场 / 共 {{ battleRounds.length || 0 }} 场</div>
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: `${progressPercent}%` }"></div>
      </div>
      <div class="score-board">
        <span>胜 {{ currentWin }}</span>
        <span>负 {{ currentLose }}</span>
        <span>平 {{ currentDraw }}</span>
        <span class="mono">银币 {{ currentMoney >= 0 ? '+' : '' }}{{ currentMoney }}</span>
      </div>
    </div>

    <div v-if="!battleStarted || battleDemoVisible" class="battle-stage">
      <template v-if="currentRoundData">
        <div class="horse-card tianji">
          <div class="horse-title">田忌</div>
          <div class="horse-power mono">{{ currentRoundData.t }}</div>
        </div>
        <div class="vs">VS</div>
        <div class="horse-card qi">
          <div class="horse-title">齐王</div>
          <div class="horse-power mono">{{ currentRoundData.q }}</div>
        </div>
        <div class="battle-result" :class="{ win: currentRoundData.delta > 0, lose: currentRoundData.delta < 0 }">
          {{ currentRoundData.result }} · {{ currentRoundData.delta > 0 ? '+' : '' }}{{ currentRoundData.delta }}
        </div>
      </template>
      <div v-else class="muted">点击“开始对战”进入逐场动画演示区</div>
    </div>

    <div v-if="battleStarted && battleDemoVisible && currentRoundData && roundOutcomeClipSrc" class="round-outcome-clip">
      <div class="lbl">
        本局结果动画
        <span class="clip-hint muted">{{
          currentRoundData.delta > 0 ? '（田忌胜）' : currentRoundData.delta < 0 ? '（齐王胜）' : '（平局）'
        }}</span>
      </div>
      <video
        :key="roundOutcomeClipKey"
        class="round-clip-video"
        :src="roundOutcomeClipSrc"
        playsinline
        muted
        autoplay
        controls
        preload="auto"
      />
    </div>

    <RaceSimulator3DChallenge
      v-if="show3dChallenge"
      v-model:horse-count="n"
      :sim3d-phase="sim3dPhase"
      :max-horses="sim.maxHorses ?? 5"
      :horses-deployed="sim3dHorsesDeployed"
      :tianji-lineup="race3dTianjiLineup"
      :qi-lineup="race3dQiLineup"
      :challenge-phase="challengePhase"
      :active-round-index="race3dActiveRoundIndex"
      :current-round-data="race3dRoundData"
      :display-round="challengeDisplayRound + 1"
      :round-total="challengeRoundTotal"
      :display-money="challengeDisplayMoneyAfter"
      :challenge-summary="challengeSummary"
      :last-delta="challengeLastDelta"
      :round-outcomes="race3dRoundOutcomes"
      :track-rounds="challengeStudentRounds"
      :current-round-index="challengeDisplayRound"
      @close="exitChallenge"
      @deploy-horses="deploy3dHorses"
      @enter-track="enterTrack3d"
      @next-round="nextChallengeRound"
      @reorder="on3dReorder"
      @back-dispatch="backToDispatch3d"
      @restart="restartChallenge"
    />

    <div v-if="postBattlePanelsVisible" class="summary-grid">
      <div class="block">
        <div class="lbl">本次策略结果</div>
        <div class="muted">当前策略：{{ compareLabel[strategy] }}</div>
        <div class="mono">胜 {{ currentWin }} / 负 {{ currentLose }} / 平 {{ currentDraw }}</div>
        <div class="mono">总银币：{{ currentMoney >= 0 ? '+' : '' }}{{ currentMoney }}</div>
        <div v-if="strategy === 'greedy'" class="muted">
          最优出场顺序：{{ battleRounds.map((x) => x.t).join(' → ') || '-' }}
        </div>
      </div>

      <div class="block">
        <div class="lbl">多策略对比图（至少跑两种策略）</div>
        <div v-if="compareRows.length >= 2" class="bars">
          <div v-for="row in compareRows" :key="row.key" class="bar-row">
            <span class="bar-name">{{ row.label }}</span>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: `${Math.max(8, row.bar)}%` }"></div>
            </div>
            <span class="mono bar-val">{{ row.money }}</span>
          </div>
        </div>
        <div v-else class="muted">请先跑完至少两种策略。</div>
      </div>
    </div>

    <div v-if="postBattlePanelsVisible" class="block">
      <div class="lbl">算法步骤回放（贪心）</div>
      <div class="steps">
        <div v-for="s in stepsForGreedy" :key="s.round" class="step-line">
          <span class="mono r">第 {{ s.round }} 轮</span>
          <span>{{ s.pick }}</span>
          <span class="mono">（{{ s.t }} vs {{ s.q }}，{{ s.result }} {{ s.delta > 0 ? '+' : '' }}{{ s.delta }}）</span>
        </div>
      </div>
    </div>

    <div class="block code-guide-block">
      <div class="lbl">代码理解引导（贪心核心）</div>
      <p class="muted small code-guide-intro">
        目标：把“策略描述”映射到“代码分支”。先点步骤，再对照右侧代码，最后回到上方仿真观察该步骤在对局中的体现。
      </p>
      <div class="code-guide-grid">
        <div class="code-guide-steps">
          <button
            v-for="step in codeGuideSteps"
            :key="step.id"
            type="button"
            class="code-step-btn"
            :class="{ active: codeGuideStepId === step.id }"
            @click="codeGuideStepId = step.id"
          >
            {{ step.title }}
          </button>
        </div>
        <div class="code-guide-panel">
          <h3 class="code-guide-title">{{ activeCodeGuide.title }}</h3>
          <p class="code-guide-explain">{{ activeCodeGuide.explain }}</p>
          <pre class="code-guide-pre"><code>{{ activeCodeGuide.code }}</code></pre>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sim { display: flex; flex-direction: column; gap: 14px; }
.lead { margin: 0; color: var(--text); line-height: 1.75; }
.lead strong { color: var(--text-h); }
.controls { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field.block { flex: 1; min-width: 200px; }
.lbl { font-weight: 800; font-size: 13px; color: var(--text-h); }
.powers-strategy-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
  align-items: stretch;
  width: 100%;
}
.powers-pair-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  align-items: stretch;
  width: 100%;
  box-sizing: border-box;
}
@media (max-width: 720px) {
  .powers-pair-row {
    grid-template-columns: 1fr;
  }
}
.power-panel {
  min-width: 0;
}
.power-field {
  margin: 0;
  min-width: 0;
}
.power-panel .field.block.power-field {
  flex: 0 1 auto;
  min-width: 0;
}
.nums-compact {
  min-height: 2.5rem;
  max-height: 4.5rem;
  resize: vertical;
  line-height: 1.45;
}
.strategy-below {
  width: 100%;
  box-sizing: border-box;
}
.battle-controls-card .battle-controls { margin-top: 4px; }
.battle-hint { margin: 10px 0 0; }
.nums { font-family: var(--mono); padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-h); resize: vertical; }
.btn-row, .strategy-row, .battle-controls { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.btn { border-radius: 12px; border: 1px solid var(--accent-border); background: var(--accent-bg); color: var(--text-h); font-weight: 900; padding: 8px 14px; cursor: pointer; }
.btn.secondary { background: rgba(26, 47, 90, 0.06); border-color: var(--border-strong); }
.btn.ghost { background: transparent; font-weight: 800; }
.btn:disabled { opacity: 0.45; cursor: not-allowed; }
.strategy-block, .progress-block, .block { padding: 12px; border-radius: 14px; border: 1px solid var(--border); background: rgba(255,255,255,0.35); }
:global(.dark) .strategy-block, :global(.dark) .progress-block, :global(.dark) .block { background: rgba(22,23,29,0.55); }
.radio { font-size: 14px; color: var(--text); display: inline-flex; gap: 6px; align-items: center; }
.custom-order { margin-top: 8px; }
.order-list { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.order-item { display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg-elevated); }
.mini-btn { width: 28px; height: 28px; margin-left: 4px; border-radius: 8px; border: 1px solid var(--border); background: transparent; cursor: pointer; }
.speed { font-size: 13px; display: inline-flex; gap: 6px; align-items: center; }
.speed select { border-radius: 8px; border: 1px solid var(--border); padding: 4px 6px; }
.progress-bar { width: 100%; height: 10px; border-radius: 999px; background: rgba(26,47,90,0.1); margin-top: 8px; overflow: hidden; }
.progress-fill { height: 100%; background: linear-gradient(90deg, #f5a623, #1a2f5a); }
.score-board { margin-top: 8px; display: flex; gap: 12px; flex-wrap: wrap; font-size: 14px; color: var(--text); }
.battle-stage { min-height: 110px; border-radius: 14px; border: 1px dashed var(--border); padding: 12px; display: grid; grid-template-columns: 1fr auto 1fr; gap: 10px; align-items: center; }
.horse-card { border-radius: 12px; border: 1px solid var(--border); padding: 10px; text-align: center; }
.horse-title { font-weight: 800; color: var(--text-h); }
.horse-power { margin-top: 4px; font-size: 22px; font-weight: 900; }
.vs { font-weight: 900; color: var(--text-muted); text-align: center; }
.battle-result { grid-column: 1 / -1; text-align: center; font-weight: 900; color: var(--text-h); }
.battle-result.win { color: #15803d; }
.battle-result.lose { color: #b91c1c; }
.round-outcome-clip {
  padding: 12px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.35);
}
:global(.dark) .round-outcome-clip {
  background: rgba(22, 23, 29, 0.55);
}
.round-outcome-clip .lbl {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 10px;
}
.clip-hint {
  font-weight: 600;
  font-size: 12px;
}
.round-clip-video {
  display: block;
  width: 100%;
  max-height: min(52vw, 320px);
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #000;
  object-fit: contain;
}
.summary-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 820px) { .summary-grid { grid-template-columns: 1fr; } }
.bars { margin-top: 8px; display: flex; flex-direction: column; gap: 8px; }
.bar-row { display: grid; grid-template-columns: 92px 1fr auto; gap: 8px; align-items: center; }
.bar-name { font-size: 12px; color: var(--text-h); }
.bar-track { height: 10px; border-radius: 999px; background: rgba(26,47,90,0.1); overflow: hidden; }
.bar-fill { height: 100%; background: linear-gradient(90deg, rgba(245,166,35,.75), rgba(26,47,90,.75)); }
.bar-val { font-size: 12px; }
.steps { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
.step-line { padding: 10px 12px; border-radius: 14px; border: 1px solid var(--border); background: rgba(255, 255, 255, 0.35); font-size: 14px; }
:global(.dark) .step-line { background: rgba(22, 23, 29, 0.55); }
.mono { font-family: var(--mono); }
.muted { color: var(--text-muted); font-size: 14px; }
.small { font-size: 12px; line-height: 1.5; }
.r { font-weight: 900; margin-right: 8px; }
.strategy-block.dim { opacity: 0.72; pointer-events: none; }
.strategy-block.dim .muted.small { pointer-events: auto; }
.order-item.disabled { opacity: 0.55; cursor: not-allowed; }
.challenge-block { border-style: solid; border-color: rgba(245, 166, 35, 0.45); }
.challenge-first {
  animation: challenge-pop 0.45s ease-out;
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.28);
}
@keyframes challenge-pop {
  from {
    opacity: 0.75;
    transform: translateY(14px) scale(0.99);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.challenge-entry-actions {
  gap: 10px;
  flex-wrap: wrap;
}
.challenge-intro { margin: 0 0 10px; line-height: 1.65; }
.challenge-body { display: flex; flex-direction: column; gap: 12px; }
.challenge-round { display: flex; flex-direction: column; gap: 10px; }
.challenge-panel-doc {
  padding: 14px 16px;
  border-radius: 14px;
  border: 1px solid var(--border-strong);
  background: rgba(255, 255, 255, 0.22);
}
:global(.dark) .challenge-panel-doc {
  background: rgba(22, 23, 29, 0.42);
}
.challenge-topline {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 12px;
  font-weight: 800;
  font-size: 13px;
}
.challenge-silver {
  font-weight: 900;
  color: var(--text-h);
}
.qi-line-doc {
  font-size: 15px;
  color: var(--text-h);
  margin-bottom: 12px;
}
.pick-title {
  font-weight: 800;
  font-size: 14px;
  color: var(--text-h);
  margin-bottom: 8px;
}
.pick-arrow-hint {
  margin-top: 8px;
  margin-bottom: 8px;
}
.greedy-hint-foot {
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px dashed var(--border);
  line-height: 1.55;
}
.greedy-pick-preview-box {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: rgba(26, 47, 90, 0.06);
  font-size: 14px;
  line-height: 1.65;
  color: var(--text-h);
}
:global(.dark) .greedy-pick-preview-box {
  background: rgba(255, 255, 255, 0.05);
}
.hint-bracket {
  color: var(--text-h);
  font-weight: 800;
}
.greedy-hint-section {
  margin-top: 12px;
}
.greedy-hint-heading {
  margin-bottom: 8px;
}
.greedy-hint-box-static {
  border-style: solid;
}
.greedy-hint-strategy {
  margin-top: 10px;
  font-size: 14px;
  line-height: 1.65;
  color: var(--text-h);
  font-weight: 700;
}
.hint-link-btn {
  border: none;
  background: transparent;
  padding: 2px 0;
  margin: 0;
  font: inherit;
  font-weight: 800;
  color: var(--text-h);
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.hint-link-btn:hover {
  opacity: 0.85;
}
.greedy-hint-box-title {
  font-size: 12px;
  font-weight: 800;
  color: var(--text-h);
  margin-bottom: 6px;
}
.challenge-pick-actions {
  margin-top: 12px;
  justify-content: flex-end;
}
.qi-num { font-size: 20px; font-weight: 900; }
.challenge-cards { display: flex; flex-wrap: wrap; gap: 10px; }
.challenge-card {
  min-width: 72px;
  padding: 14px 18px;
  border-radius: 14px;
  border: 2px solid var(--accent-border);
  background: var(--accent-bg);
  color: var(--text-h);
  font-weight: 900;
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}
.challenge-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(26, 47, 90, 0.18);
}
.reveal-grid {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 10px;
  align-items: center;
  padding: 10px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.25);
}
:global(.dark) .reveal-grid { background: rgba(22, 23, 29, 0.45); }
.reveal-grid .battle-result { margin-top: 4px; }
.greedy-hint-box {
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px dashed var(--border-strong);
  background: rgba(26, 47, 90, 0.06);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
:global(.dark) .greedy-hint-box { background: rgba(255, 255, 255, 0.04); }
.good-tag {
  display: inline-block;
  font-size: 12px;
  font-weight: 800;
  color: #15803d;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(21, 128, 61, 0.12);
}
.challenge-actions { justify-content: flex-start; }
.challenge-step-h {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
  margin-bottom: 6px;
}
.challenge-step3 {
  margin-top: 4px;
}
.challenge-verdict-card {
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid var(--border);
  line-height: 1.55;
}
.challenge-verdict-ok {
  background: rgba(21, 128, 61, 0.1);
  border-color: rgba(21, 128, 61, 0.35);
}
.challenge-verdict-bad {
  background: rgba(185, 28, 28, 0.08);
  border-color: rgba(185, 28, 28, 0.35);
}
:global(.dark) .challenge-verdict-ok {
  background: rgba(34, 197, 94, 0.12);
  border-color: rgba(34, 197, 94, 0.35);
}
:global(.dark) .challenge-verdict-bad {
  background: rgba(248, 113, 113, 0.1);
  border-color: rgba(248, 113, 113, 0.35);
}
.challenge-verdict-title {
  font-weight: 800;
  font-size: 15px;
  margin-bottom: 8px;
  color: var(--text-h);
}
.challenge-verdict-ok .challenge-verdict-title {
  color: #15803d;
}
.challenge-verdict-bad .challenge-verdict-title {
  color: #b91c1c;
}
.challenge-compare-rows {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  margin-bottom: 8px;
}
.challenge-verdict-body {
  margin: 0;
  font-size: 14px;
  color: var(--text);
}
.challenge-verdict-pick {
  margin: 10px 0 0;
  line-height: 1.5;
}
.challenge-step4-intro {
  margin: 0 0 10px;
  line-height: 1.55;
}
.challenge-done-win {
  border-color: rgba(21, 128, 61, 0.45);
  box-shadow: 0 0 0 1px rgba(21, 128, 61, 0.12);
}
.challenge-done-lose {
  border-color: rgba(185, 28, 28, 0.45);
  box-shadow: 0 0 0 1px rgba(185, 28, 28, 0.1);
}
.challenge-done-draw {
  border-color: var(--border-strong);
}
.challenge-outcome-banner {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: 12px;
  font-weight: 800;
  font-size: 14px;
  line-height: 1.55;
}
.challenge-outcome-win {
  color: #15803d;
  background: rgba(21, 128, 61, 0.12);
  border: 1px solid rgba(21, 128, 61, 0.4);
}
.challenge-outcome-lose {
  color: #b91c1c;
  background: rgba(185, 28, 28, 0.1);
  border: 1px solid rgba(185, 28, 28, 0.4);
}
.challenge-outcome-draw {
  color: var(--text-h);
  background: rgba(26, 47, 90, 0.06);
  border: 1px solid var(--border);
}
:global(.dark) .challenge-outcome-win {
  color: #4ade80;
  background: rgba(34, 197, 94, 0.14);
  border-color: rgba(34, 197, 94, 0.45);
}
:global(.dark) .challenge-outcome-lose {
  color: #f87171;
  background: rgba(248, 113, 113, 0.12);
  border-color: rgba(248, 113, 113, 0.45);
}
:global(.dark) .challenge-outcome-draw {
  background: rgba(255, 255, 255, 0.05);
}
.challenge-done-four .done-student-line {
  font-weight: 800;
}
.challenge-reflect-block {
  margin: 14px 0 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px dashed var(--border-strong);
  background: rgba(26, 47, 90, 0.05);
}
:global(.dark) .challenge-reflect-block {
  background: rgba(255, 255, 255, 0.04);
}
.challenge-reflect-q {
  font-weight: 800;
  font-size: 15px;
  margin: 0 0 6px;
  color: var(--text-h);
}
.challenge-conclusion-card {
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid rgba(245, 166, 35, 0.45);
  background: rgba(245, 166, 35, 0.1);
  line-height: 1.65;
  font-size: 14px;
}
.challenge-conclusion-card p {
  margin: 0;
}
.challenge-conclusion-h {
  font-weight: 800;
  margin-bottom: 8px;
  color: var(--text-h);
}
:global(.dark) .challenge-conclusion-card {
  background: rgba(245, 166, 35, 0.12);
  border-color: rgba(245, 166, 35, 0.4);
}
.challenge-done .done-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 8px 0 4px;
}
.rating {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
  font-weight: 800;
  font-size: 15px;
  color: var(--text-h);
}
.rating-icon { font-size: 22px; line-height: 1; }
.challenge-clip { margin-top: 4px; }
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.setup-lead {
  margin: 0 0 12px;
  line-height: 1.55;
}
.setup-sub {
  margin-top: 4px;
}
.guess-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0 6px;
}
.guess-chip {
  cursor: pointer;
  padding: 8px 14px;
  border-radius: 999px;
  border: 2px solid var(--border);
  background: var(--bg-elevated);
  font-size: 13px;
  font-weight: 800;
  color: var(--text-h);
  transition: border-color 0.15s ease, background 0.15s ease;
}
.guess-chip.on {
  border-color: var(--accent-border);
  background: rgba(26, 47, 90, 0.08);
}
:global(.dark) .guess-chip.on {
  background: rgba(255, 255, 255, 0.06);
}
.guess-feedback {
  margin: 0 0 14px;
}
.horse-deck {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 12px 0 8px;
}
.deck-block {
  min-width: 0;
}
.deck-title {
  font-weight: 800;
  font-size: 13px;
  color: var(--text-h);
  margin-bottom: 8px;
}
.horse-card-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: stretch;
}
.horse-tile {
  flex: 1 1 88px;
  min-width: 72px;
  max-width: 120px;
  padding: 12px 10px 10px;
  border-radius: 14px;
  border: 2px solid var(--border);
  background: rgba(255, 255, 255, 0.45);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
  box-sizing: border-box;
}
:global(.dark) .horse-tile {
  background: rgba(22, 23, 29, 0.55);
}
.qi-tile {
  border-color: rgba(185, 28, 28, 0.35);
}
.tj-tile,
.qi-tile {
  cursor: grab;
  user-select: none;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease,
    border-color 0.15s ease,
    opacity 0.15s ease;
}
.tj-tile:hover,
.qi-tile:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(26, 47, 90, 0.14);
}
.tj-tile:active,
.qi-tile:active,
.tj-tile.is-dragging,
.qi-tile.is-dragging {
  cursor: grabbing;
}
.tj-tile.is-dragging,
.qi-tile.is-dragging {
  opacity: 0.55;
  transform: scale(0.96);
  box-shadow: none;
}
.tj-tile.is-drop-target,
.qi-tile.is-drop-target {
  border-color: var(--brand, #1a2f5a);
  box-shadow: 0 0 0 2px rgba(26, 47, 90, 0.25);
  transform: translateY(-4px) scale(1.03);
}
.tj-tile {
  border-color: rgba(26, 47, 90, 0.45);
}
.drag-hint {
  font-size: 10px;
  opacity: 0.75;
}
.horse-ico {
  font-size: 22px;
  line-height: 1;
}
.horse-pow {
  font-size: 22px;
  font-weight: 900;
  color: #1a2f5a;
}
:global(.dark) .horse-pow {
  color: #93c5fd;
}
.qi-tile .horse-pow {
  color: #b91c1c;
}
:global(.dark) .qi-tile .horse-pow {
  color: #fca5a5;
}
.horse-sub {
  font-size: 11px;
  line-height: 1.3;
}
.tile-move {
  display: flex;
  gap: 4px;
  margin-top: 4px;
}
.tile-move .mini-btn {
  margin: 0;
}
.setup-actions {
  margin-top: 12px;
  flex-wrap: wrap;
  align-items: center;
}
.hint-tile {
  border: 1px solid var(--border-strong);
}
.setup-hint-box {
  margin-top: 10px;
}
.code-guide-block {
  margin-top: 2px;
}
.code-guide-intro {
  margin: 6px 0 12px;
  line-height: 1.55;
}
.code-guide-grid {
  display: grid;
  grid-template-columns: minmax(230px, 0.9fr) 1.4fr;
  gap: 12px;
}
@media (max-width: 900px) {
  .code-guide-grid {
    grid-template-columns: 1fr;
  }
}
.code-guide-steps {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.code-step-btn {
  text-align: left;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  color: var(--text-h);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.code-step-btn:hover {
  border-color: rgba(245, 166, 35, 0.45);
}
.code-step-btn.active {
  border-color: rgba(245, 166, 35, 0.55);
  background: rgba(245, 166, 35, 0.14);
}
.code-guide-panel {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px;
  background: rgba(26, 47, 90, 0.04);
}
:global(.dark) .code-guide-panel {
  background: rgba(255, 255, 255, 0.03);
}
.code-guide-title {
  margin: 0 0 8px;
  font-size: 15px;
  color: var(--text-h);
}
.code-guide-explain {
  margin: 0 0 10px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text);
}
.code-guide-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text-h);
  font-size: 12px;
  line-height: 1.6;
  overflow-x: auto;
  white-space: pre;
}
</style>
