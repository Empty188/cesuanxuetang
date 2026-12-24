<script setup>
import { computed, ref } from 'vue'
import ShopChangeSimulator3D from './ShopChangeSimulator3D.vue'
import {
  ALL_DENOMINATIONS,
  DEFAULT_SHOP_CONFIG,
  canAddBill,
  formatBillSelection,
  generateCustomer,
  greedyChange,
  validateSelection,
  validateShopConfig,
} from '../../utils/shopChangeEngine.js'

// ─── 本地存储 ──────────────────────────────────────────────
const SAVE_KEY = 'shopChange_history'
function loadHistory() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) ?? '[]') } catch { return [] }
}
function saveSession(session) {
  const all = loadHistory()
  all.unshift(session)
  localStorage.setItem(SAVE_KEY, JSON.stringify(all.slice(0, 20)))
}

// ─── 配置 ─────────────────────────────────────────────────
const config = ref({ ...DEFAULT_SHOP_CONFIG, denominations: [...DEFAULT_SHOP_CONFIG.denominations] })
const configValidation = computed(() => validateShopConfig(config.value))

function toggleDenomination(d) {
  const list = config.value.denominations
  const idx = list.indexOf(d)
  if (idx >= 0) { if (list.length > 1) list.splice(idx, 1) }
  else { list.push(d); list.sort((a, b) => b - a) }
}

// ─── 实验状态 ──────────────────────────────────────────────
// phase: idle | playing | reviewing | finished
const phase        = ref('idle')
const round        = ref(0)          // 当前第几题（1-based）
const customer     = ref(null)       // 当前顾客
const selectedBills= ref([])
const lastResult   = ref(null)
const records      = ref([])         // 本局所有题的记录
const showHelp     = ref(false)
const showHistory  = ref(false)
const savedHistory = ref(loadHistory())

const canSelect    = computed(() => phase.value === 'playing' && canAddBill(selectedBills.value, config.value.maxBills))
const selectedSum  = computed(() => selectedBills.value.reduce((a, b) => a + b, 0))
const greedyHint   = computed(() => customer.value ? greedyChange(customer.value.changeAmount, config.value.denominations) : null)

const correctCount  = computed(() => records.value.filter(r => r.ok).length)
const optimalCount  = computed(() => records.value.filter(r => r.isOptimalCount).length)

// 顾客列表（只保留当前一位，3D组件需要数组）
const customers    = computed(() => customer.value ? [customer.value] : [])
const activeId     = computed(() => customer.value?.id ?? '')

// ─── 流程控制 ─────────────────────────────────────────────
function startExperiment() {
  if (!configValidation.value.ok) return
  // 锁定配置，生成第一位顾客
  round.value = 0
  records.value = []
  lastResult.value = null
  selectedBills.value = []
  nextCustomer()
}

function nextCustomer() {
  round.value++
  selectedBills.value = []
  lastResult.value = null
  const c = generateCustomer(config.value)
  if (!c) { phase.value = 'idle'; return }
  customer.value = c
  phase.value = 'playing'
}

function addBill(value) {
  if (!canSelect.value) return
  selectedBills.value.push(value)
  lastResult.value = null
}
function removeLast() {
  selectedBills.value.pop()
  lastResult.value = null
}
function clearSelection() {
  selectedBills.value = []
  lastResult.value = null
}

function submit() {
  if (!customer.value || phase.value !== 'playing') return
  const result = validateSelection(
    selectedBills.value,
    customer.value.changeAmount,
    config.value.maxBills,
    config.value.denominations,
  )
  lastResult.value = { ...result, customer: { ...customer.value } }
  records.value.push(lastResult.value)
  phase.value = 'reviewing'
}

// 点「下一位」：先让顾客离场
function startExit() {
  phase.value = 'exiting'
  customer.value = null  // 3D 组件检测到 activeCustomerId 为空，触发走出动画
}

// 顾客走出到达出口后的回调
function onCustomerExited() {
  if (round.value >= config.value.totalCustomers) {
    phase.value = 'finished'
    saveSession({
      date: new Date().toLocaleDateString('zh-CN'),
      config: {
        denominations: [...config.value.denominations],
        maxBills: config.value.maxBills,
        totalCustomers: config.value.totalCustomers,
      },
      correct: correctCount.value,
      optimal: optimalCount.value,
      total: config.value.totalCustomers,
      records: records.value.map(r => ({
        changeAmount: r.targetChange,
        selectionStr: r.selectionStr,
        greedyStr: r.greedyStr,
        ok: r.ok,
        isOptimalCount: r.isOptimalCount,
      })),
    })
    savedHistory.value = loadHistory()
  } else {
    nextCustomer()
  }
}

function resetExperiment() {
  phase.value = 'idle'
  round.value = 0
  customer.value = null
  selectedBills.value = []
  lastResult.value = null
  records.value = []
}
</script>

<template>
  <div class="ss-wrap">

    <!-- ══ 顶部标题栏 ══════════════════════════════════════ -->
    <header class="ss-header">
      <div>
        <h2 class="ss-title">小卖部找零三维虚拟仿真实验</h2>
        <p class="ss-sub">扮演收银员，在限定张数内用贪心策略完成找零</p>
      </div>
      <div class="ss-header-right">
        <!-- 进度 + 得分（实验中显示） -->
        <template v-if="phase !== 'idle'">
          <div class="ss-progress">
            <span class="ss-prog-text">第 <strong>{{ round }}</strong> / {{ config.totalCustomers }} 位顾客</span>
            <div class="ss-prog-bar">
              <div class="ss-prog-fill" :style="{ width: `${(round / config.totalCustomers) * 100}%` }" />
            </div>
          </div>
          <div class="ss-scores">
            <span class="ss-score ss-score--ok">✓ {{ correctCount }}</span>
            <span class="ss-score ss-score--star">★ {{ optimalCount }}</span>
          </div>
        </template>
        <div class="ss-header-btns">
          <button class="ss-btn ghost" @click="showHistory = true">历史成绩</button>
          <button class="ss-btn ghost" @click="showHelp = true">实验说明</button>
          <button v-if="phase !== 'idle'" class="ss-btn ghost" @click="resetExperiment">重置</button>
        </div>
      </div>
    </header>

    <!-- ══ 3D 场景 ══════════════════════════════════════════ -->
    <section class="ss-scene" :class="{ 'ss-scene--active': phase === 'playing' || phase === 'reviewing' }">
      <ShopChangeSimulator3D
        :customers="customers"
        :active-customer-id="activeId"
        :active-customer="customer"
        :selected-bills="selectedBills"
        :enabled-denominations="config.denominations"
        :max-bills="config.maxBills"
        :limit-display="config.maxBills"
        :playing="phase === 'playing'"
        :can-select="canSelect"
        :last-result="lastResult"
        :phase="phase"
        @pick-bill="addBill"
        @submit="submit"
        @clear="clearSelection"
        @customer-exited="onCustomerExited"
      />

      <!-- 右下角确认找零按钮 -->
      <div v-if="phase === 'playing'" class="ss-submit-corner">
        <div class="ss-submit-tray">
          <span v-for="(b, i) in selectedBills" :key="i" class="ss-submit-chip">¥{{ b }}</span>
          <span v-if="!selectedBills.length" class="ss-submit-empty">未选纸币</span>
        </div>
        <div class="ss-submit-row">
          <span class="ss-submit-sum" :class="{ match: selectedSum === customer?.changeAmount }">
            合计 ¥{{ selectedSum }} / 找零 ¥{{ customer?.changeAmount }}
          </span>
          <button class="ss-submit-undo" :disabled="!selectedBills.length" @click="removeLast">撤回</button>
          <button class="ss-submit-btn" :disabled="!selectedBills.length" @click="submit">确认找零 ✓</button>
        </div>
      </div>

      <!-- 空闲时的配置覆层 -->
      <Transition name="ss-fade">
        <div v-if="phase === 'idle'" class="ss-overlay">
          <div class="ss-config-card">
            <h3 class="ss-cfg-title">实验参数配置</h3>

            <div class="ss-cfg-row">
              <span class="ss-cfg-label">可用面额</span>
              <div class="ss-cfg-denoms">
                <label v-for="d in ALL_DENOMINATIONS" :key="d" class="ss-denom-chip">
                  <input type="checkbox" :checked="config.denominations.includes(d)" @change="toggleDenomination(d)" />
                  <span :class="{ active: config.denominations.includes(d) }">¥{{ d }}</span>
                </label>
              </div>
            </div>

            <div class="ss-cfg-row">
              <span class="ss-cfg-label">每题限用张数</span>
              <div class="ss-cfg-slider-wrap">
                <input v-model.number="config.maxBills" type="range" min="1" max="10" class="ss-slider" />
                <strong class="ss-cfg-val">{{ config.maxBills }} 张</strong>
              </div>
            </div>

            <div class="ss-cfg-row">
              <span class="ss-cfg-label">找零范围</span>
              <div class="ss-cfg-slider-wrap">
                <input v-model.number="config.changeMin" type="range" min="1" max="80" class="ss-slider ss-slider--sm" />
                <span class="ss-cfg-val">{{ config.changeMin }}</span>
                <span class="ss-cfg-sep">—</span>
                <input v-model.number="config.changeMax" type="range" min="10" max="99" class="ss-slider ss-slider--sm" />
                <strong class="ss-cfg-val">{{ config.changeMax }} 元</strong>
              </div>
            </div>

            <div class="ss-cfg-row">
              <span class="ss-cfg-label">顾客总数</span>
              <div class="ss-cfg-slider-wrap">
                <input v-model.number="config.totalCustomers" type="range" min="1" max="10" class="ss-slider ss-slider--sm" />
                <strong class="ss-cfg-val">{{ config.totalCustomers }} 位</strong>
              </div>
            </div>

            <p v-if="!configValidation.ok" class="ss-cfg-err">{{ configValidation.message }}</p>
            <p v-else class="ss-cfg-ok">可生成 {{ configValidation.validAmounts.length }} 种合法找零金额 ✓</p>

            <button class="ss-btn primary ss-btn--lg" :disabled="!configValidation.ok" @click="startExperiment">
              开始实验
            </button>
          </div>
        </div>
      </Transition>
    </section>

    <!-- ══ 只读参数栏（实验中） ══════════════════════════════ -->
    <div v-if="phase !== 'idle'" class="ss-cfg-bar">
      <span class="ss-cfg-bar-tag">当前配置</span>
      <span class="ss-cfg-bar-item">
        面额：<strong>{{ config.denominations.map(d => '¥' + d).join(' ') }}</strong>
      </span>
      <span class="ss-cfg-bar-divider" />
      <span class="ss-cfg-bar-item">
        限用张数：<strong>{{ config.maxBills }} 张</strong>
      </span>
      <span class="ss-cfg-bar-divider" />
      <span class="ss-cfg-bar-item">
        找零范围：<strong>{{ config.changeMin }}–{{ config.changeMax }} 元</strong>
      </span>
      <span class="ss-cfg-bar-divider" />
      <span class="ss-cfg-bar-item">
        顾客总数：<strong>{{ config.totalCustomers }} 位</strong>
      </span>
    </div>

    <!-- ══ 操作区（实验中） ════════════════════════════════ -->
    <div v-if="phase === 'playing' || phase === 'reviewing' || phase === 'exiting'" class="ss-panel">

      <!-- 顾客信息 -->
      <div v-if="customer" class="ss-customer-info">
        <div class="ss-info-item">
          <span class="ss-info-label">商品价格</span>
          <strong class="ss-info-val">¥{{ customer.itemPrice }}</strong>
        </div>
        <div class="ss-info-item">
          <span class="ss-info-label">顾客实付</span>
          <strong class="ss-info-val">¥{{ customer.payment }}</strong>
        </div>
        <div class="ss-info-item ss-info-item--highlight">
          <span class="ss-info-label">需找零</span>
          <strong class="ss-info-val ss-change-val">¥{{ customer.changeAmount }}</strong>
        </div>
        <div class="ss-info-item">
          <span class="ss-info-label">限用张数</span>
          <strong class="ss-info-val">{{ config.maxBills }} 张</strong>
        </div>
      </div>

      <!-- 选币区 -->
      <div v-if="phase === 'playing'" class="ss-bill-area">
        <div class="ss-bill-denoms">
          <button
            v-for="d in config.denominations"
            :key="d"
            class="ss-denom-btn"
            :disabled="!canSelect"
            @click="addBill(d)"
          >
            ¥{{ d }}
          </button>
        </div>
        <div class="ss-tray">
          <span class="ss-tray-label">找零托盘</span>
          <div class="ss-tray-bills">
            <span v-for="(b, i) in selectedBills" :key="i" class="ss-bill-chip">{{ b }}元</span>
            <span v-if="!selectedBills.length" class="ss-tray-empty">点击上方面额添加</span>
          </div>
          <div class="ss-tray-sum" :class="{ match: selectedSum === customer?.changeAmount }">
            已选 {{ selectedBills.length }}/{{ config.maxBills }} 张 · 合计 ¥{{ selectedSum }}
          </div>
        </div>
        <div class="ss-bill-actions">
          <button class="ss-btn ghost" :disabled="!selectedBills.length" @click="removeLast">撤回一张</button>
          <button class="ss-btn ghost" :disabled="!selectedBills.length" @click="clearSelection">清空</button>
          <button class="ss-btn primary" :disabled="!selectedBills.length" @click="submit">确认找零</button>
        </div>
      </div>

      <!-- 结果区 -->
      <div v-if="(phase === 'reviewing' || phase === 'exiting') && lastResult" class="ss-result" :class="`ss-result--${lastResult.ok ? 'ok' : 'fail'}`">
        <div class="ss-result-icon">{{ lastResult.ok ? '✅' : '❌' }}</div>
        <div class="ss-result-body">
          <p class="ss-result-main">
            <template v-if="lastResult.ok">
              找零正确！{{ lastResult.isOptimalCount ? '而且张数最优 ★' : `（贪心最优仅需 ${lastResult.greedyCount} 张）` }}
            </template>
            <template v-else-if="lastResult.status === 'fail_amount'">
              金额不对：你选了 ¥{{ lastResult.sum }}，应为 ¥{{ lastResult.targetChange }}
            </template>
            <template v-else-if="lastResult.status === 'fail_count'">
              超出张数：选了 {{ lastResult.count }} 张，最多 {{ config.maxBills }} 张
            </template>
            <template v-else>找零有误，请注意面额选择</template>
          </p>
          <p class="ss-result-detail">
            你的选择：<strong>{{ lastResult.selectionStr || '（无）' }}</strong>
            &nbsp;·&nbsp; 贪心最优：<strong>{{ lastResult.greedyStr }}</strong>（{{ lastResult.greedyCount }} 张）
          </p>
        </div>
        <button class="ss-btn primary ss-btn--next" :disabled="phase === 'exiting'" @click="startExit">
          {{ phase === 'exiting' ? '顾客离场中…' : round >= config.totalCustomers ? '查看成绩' : '下一位顾客 →' }}
        </button>
      </div>
    </div>

    <!-- ══ 实验结束弹窗 ════════════════════════════════════ -->
    <Transition name="ss-fade">
      <div v-if="phase === 'finished'" class="ss-mask" @click.self="resetExperiment">
        <div class="ss-finish">
          <h3 class="ss-finish-title">实验完成！</h3>
          <div class="ss-finish-scores">
            <div class="ss-fscore">
              <span class="ss-fscore-num">{{ correctCount }}<small>/{{ config.totalCustomers }}</small></span>
              <span class="ss-fscore-label">答题正确</span>
            </div>
            <div class="ss-fscore ss-fscore--star">
              <span class="ss-fscore-num">{{ optimalCount }}<small>/{{ config.totalCustomers }}</small></span>
              <span class="ss-fscore-label">张数最优</span>
            </div>
          </div>

          <table class="ss-finish-table">
            <thead>
              <tr><th>题</th><th>找零</th><th>你的选择</th><th>贪心最优</th><th>结果</th></tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in records" :key="i">
                <td>{{ i + 1 }}</td>
                <td>¥{{ r.targetChange }}</td>
                <td>{{ r.selectionStr }}</td>
                <td>{{ r.greedyStr }}</td>
                <td :class="r.ok ? 'td-ok' : 'td-fail'">{{ r.ok ? (r.isOptimalCount ? '✓★' : '✓') : '✗' }}</td>
              </tr>
            </tbody>
          </table>

          <p class="ss-finish-saved">成绩已自动保存到本地浏览器</p>
          <button class="ss-btn primary ss-btn--lg" @click="resetExperiment">再来一局</button>
        </div>
      </div>
    </Transition>

    <!-- ══ 历史成绩弹窗 ════════════════════════════════════ -->
    <div v-if="showHistory" class="ss-mask" @click.self="showHistory = false">
      <div class="ss-history">
        <h3>历史成绩</h3>
        <p v-if="!savedHistory.length" class="ss-hist-empty">暂无历史记录</p>
        <div v-for="(s, i) in savedHistory" :key="i" class="ss-hist-row">
          <span class="ss-hist-date">{{ s.date }}</span>
          <span class="ss-hist-score">正确 {{ s.correct }}/{{ s.total }}，最优 {{ s.optimal }}/{{ s.total }}</span>
          <span class="ss-hist-cfg">限{{ s.config.maxBills }}张</span>
        </div>
        <button class="ss-btn ghost" style="margin-top:12px" @click="showHistory = false">关闭</button>
      </div>
    </div>

    <!-- ══ 实验说明弹窗 ════════════════════════════════════ -->
    <div v-if="showHelp" class="ss-mask" @click.self="showHelp = false">
      <div class="ss-help">
        <h3>实验说明</h3>
        <ul>
          <li>在实验开始前，配置可用面额、每题限用张数、找零范围和顾客总数，点击「开始实验」。</li>
          <li>每位顾客进店时，气泡显示商品价格、实付金额和需找零金额。</li>
          <li>点击面额按钮将纸币加入找零托盘，在限定张数内凑出正确金额后点击「确认找零」。</li>
          <li>答题后会显示你的选择与贪心最优方案的对比。</li>
          <li><strong>贪心策略</strong>：每次优先选当前最大面额，可用最少张数完成找零。</li>
          <li>所有顾客服务完毕后显示成绩，并自动保存到浏览器本地。</li>
        </ul>
        <button class="ss-btn primary" @click="showHelp = false">知道了</button>
      </div>
    </div>

  </div>
</template>

<style scoped>
.ss-wrap {
  display: flex; flex-direction: column; gap: 0;
}

/* ─── 顶部标题栏 ──────────────────────────────────────── */
.ss-header {
  display: flex; align-items: center; justify-content: space-between;
  flex-wrap: wrap; gap: 10px;
  padding: 12px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  background: linear-gradient(135deg, #fff9ee, #fff);
}
.ss-title { margin: 0 0 3px; font-size: 16px; font-weight: 800; color: var(--text-h); }
.ss-sub   { margin: 0; font-size: 12px; color: var(--text-muted, #888); }
.ss-header-right { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.ss-header-btns  { display: flex; gap: 6px; }

.ss-progress { display: flex; flex-direction: column; gap: 3px; min-width: 140px; }
.ss-prog-text { font-size: 12px; color: var(--text-muted, #888); }
.ss-prog-text strong { color: var(--text-h); }
.ss-prog-bar  { height: 5px; border-radius: 999px; background: rgba(0,0,0,0.08); overflow: hidden; }
.ss-prog-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #f5a623, #e04828); transition: width 0.4s; }

.ss-scores { display: flex; gap: 8px; }
.ss-score  { padding: 3px 10px; border-radius: 20px; font-size: 13px; font-weight: 800; }
.ss-score--ok   { background: #e8f5e9; color: #2e7d32; }
.ss-score--star { background: #fff8e1; color: #e65100; }

/* ─── 3D 场景 ─────────────────────────────────────────── */
.ss-scene {
  position: relative;
  height: 480px;
  border-left: 1px solid var(--border);
  border-right: 1px solid var(--border);
  overflow: hidden; background: #fff8f0;
}

/* 右下角确认按钮 */
.ss-submit-corner {
  position: absolute; bottom: 14px; right: 14px; z-index: 15;
  display: flex; flex-direction: column; align-items: flex-end; gap: 6px;
  pointer-events: auto;
}
.ss-submit-tray {
  display: flex; flex-wrap: wrap; gap: 4px; justify-content: flex-end;
  max-width: 260px;
}
.ss-submit-chip {
  padding: 3px 8px; border-radius: 5px;
  background: rgba(255,255,255,0.92); border: 1px solid #ffc107;
  font-size: 12px; font-weight: 700; color: #5a3a00;
}
.ss-submit-empty { font-size: 11px; color: rgba(255,255,255,0.7); }
.ss-submit-row { display: flex; align-items: center; gap: 6px; }
.ss-submit-sum {
  font-size: 12px; font-weight: 700; color: rgba(255,255,255,0.85);
  background: rgba(0,0,0,0.35); padding: 4px 10px; border-radius: 6px;
}
.ss-submit-sum.match { color: #a5d6a7; }
.ss-submit-undo {
  padding: 6px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.4);
  background: rgba(255,255,255,0.15); color: #fff;
  font-size: 12px; font-weight: 700; cursor: pointer; backdrop-filter: blur(4px);
}
.ss-submit-undo:hover:not(:disabled) { background: rgba(255,255,255,0.28); }
.ss-submit-undo:disabled { opacity: 0.35; cursor: not-allowed; }
.ss-submit-btn {
  padding: 8px 18px; border-radius: 8px; border: none;
  background: linear-gradient(135deg, #e04828, #f5a623);
  color: #fff; font-size: 14px; font-weight: 800;
  cursor: pointer; box-shadow: 0 3px 12px rgba(224,72,40,0.45);
  transition: all 0.15s;
}
.ss-submit-btn:hover:not(:disabled) { filter: brightness(1.1); transform: translateY(-1px); }
.ss-submit-btn:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; }

/* 配置覆层 */
.ss-overlay {
  position: absolute; inset: 0; z-index: 20;
  display: flex; align-items: center; justify-content: center;
  background: rgba(0,0,0,0.45); backdrop-filter: blur(4px);
}
.ss-config-card {
  background: #fff; border-radius: 16px; padding: 24px 28px;
  width: 480px; max-width: calc(100vw - 32px);
  box-shadow: 0 12px 40px rgba(0,0,0,0.25);
  display: flex; flex-direction: column; gap: 14px;
}
.ss-cfg-title { margin: 0; font-size: 16px; font-weight: 800; color: var(--text-h); }
.ss-cfg-row   { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.ss-cfg-label { font-size: 12px; font-weight: 700; color: #666; min-width: 72px; }
.ss-cfg-denoms { display: flex; flex-wrap: wrap; gap: 6px; }
.ss-denom-chip { cursor: pointer; }
.ss-denom-chip input { display: none; }
.ss-denom-chip span {
  display: inline-block; padding: 4px 10px; border-radius: 6px;
  border: 1.5px solid var(--border); font-size: 12px; font-weight: 700;
  color: #888; background: #f8f8f8; transition: all 0.15s; cursor: pointer;
}
.ss-denom-chip span.active { background: #fff3cd; border-color: #ffc107; color: #5a3a00; }

.ss-cfg-slider-wrap { display: flex; align-items: center; gap: 6px; flex: 1; }
.ss-slider { accent-color: #f5a623; height: 4px; width: 100px; }
.ss-slider--sm { width: 70px; }
.ss-cfg-val  { font-size: 12px; font-weight: 700; color: var(--text-h); white-space: nowrap; }
.ss-cfg-sep  { color: #bbb; font-size: 12px; }
.ss-cfg-err  { margin: 0; font-size: 12px; color: #c62828; background: #ffebee; padding: 6px 10px; border-radius: 6px; }
.ss-cfg-ok   { margin: 0; font-size: 12px; color: #2e7d32; }

/* ─── 只读参数栏 ──────────────────────────────────────── */
.ss-cfg-bar {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px;
  padding: 6px 14px;
  border-left: 1px solid var(--border); border-right: 1px solid var(--border);
  background: #fafaf8;
  font-size: 11.5px; color: #888;
}
.ss-cfg-bar-tag {
  font-size: 10px; font-weight: 800; color: #b07030;
  background: #fff3cd; border: 1px solid #ffc107;
  padding: 2px 7px; border-radius: 4px; white-space: nowrap;
}
.ss-cfg-bar-item strong { color: var(--text-h); }
.ss-cfg-bar-divider { width: 1px; height: 12px; background: var(--border, #e8e8e8); }

/* ─── 操作面板 ────────────────────────────────────────── */
.ss-panel {
  display: flex; flex-wrap: wrap; gap: 0;
  border: 1px solid var(--border); border-top: none;
  border-radius: 0 0 var(--radius-lg) var(--radius-lg);
  background: var(--bg-elevated); overflow: hidden;
}

/* 顾客信息条 */
.ss-customer-info {
  display: flex; flex-wrap: wrap; gap: 0;
  width: 100%;
  border-bottom: 1px solid var(--border);
  background: linear-gradient(135deg, #fff9ee, #fffdf8);
}
.ss-info-item {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 8px 20px; flex: 1; min-width: 80px;
  border-right: 1px solid var(--border);
}
.ss-info-item:last-child { border-right: none; }
.ss-info-item--highlight { background: #fff3e0; }
.ss-info-label { font-size: 10px; color: #888; font-weight: 700; margin-bottom: 2px; }
.ss-info-val   { font-size: 18px; font-weight: 800; color: var(--text-h); }
.ss-change-val { color: #e04828; font-size: 22px; }

/* 选币区 */
.ss-bill-area {
  width: 100%; display: flex; flex-wrap: wrap; align-items: center;
  gap: 10px; padding: 10px 14px;
}
.ss-bill-denoms { display: flex; flex-wrap: wrap; gap: 6px; }
.ss-denom-btn {
  padding: 6px 13px; border-radius: 8px;
  border: 1.5px solid #c8a96e;
  background: linear-gradient(135deg, #fff9ee, #fdefc5);
  color: #5a3a00; font-size: 14px; font-weight: 800;
  cursor: pointer; transition: all 0.14s;
}
.ss-denom-btn:hover:not(:disabled) { background: #ffd966; transform: translateY(-1px); }
.ss-denom-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.ss-tray {
  flex: 1; min-width: 180px;
  border: 1.5px dashed #d4a84b; border-radius: 8px;
  padding: 6px 10px; background: rgba(255,248,230,0.6);
}
.ss-tray-label { font-size: 10px; font-weight: 700; color: #b07030; display: block; margin-bottom: 4px; }
.ss-tray-bills { display: flex; flex-wrap: wrap; gap: 4px; min-height: 24px; }
.ss-bill-chip  {
  display: inline-block; padding: 2px 8px; border-radius: 5px;
  background: #fff3cd; border: 1px solid #ffc107;
  font-size: 12px; font-weight: 700; color: #5a3a00;
}
.ss-tray-empty { font-size: 11px; color: #bbb; align-self: center; }
.ss-tray-sum   { font-size: 11px; color: #888; margin-top: 4px; }
.ss-tray-sum.match { color: #2e7d32; font-weight: 700; }

.ss-bill-actions { display: flex; gap: 6px; align-items: center; }

/* 结果区 */
.ss-result {
  width: 100%; display: flex; flex-wrap: wrap; align-items: center;
  gap: 10px 14px; padding: 12px 16px;
  border-top: 3px solid transparent;
}
.ss-result--ok   { border-color: #4caf50; background: #f1f8f2; }
.ss-result--fail { border-color: #ef5350; background: #fdf2f2; }
.ss-result-icon  { font-size: 28px; }
.ss-result-body  { flex: 1; min-width: 0; }
.ss-result-main  { margin: 0 0 3px; font-size: 14px; font-weight: 700; }
.ss-result--ok   .ss-result-main { color: #2e7d32; }
.ss-result--fail .ss-result-main { color: #c62828; }
.ss-result-detail { margin: 0; font-size: 12px; color: #555; }
.ss-result-detail strong { color: var(--text-h); }
.ss-btn--next { white-space: nowrap; }

/* ─── 通用按钮 ────────────────────────────────────────── */
.ss-btn {
  padding: 6px 14px; border-radius: var(--radius-md);
  border: 1px solid var(--border); font-size: 12px; font-weight: 700;
  cursor: pointer; background: var(--bg-elevated);
  transition: background 0.14s; white-space: nowrap;
}
.ss-btn.primary {
  background: linear-gradient(135deg, #e04828, #f5a623);
  color: #fff; border-color: transparent;
}
.ss-btn.primary:hover { filter: brightness(1.08); }
.ss-btn.ghost:hover   { background: var(--brand-bg-subtle, #fff9ee); }
.ss-btn:disabled      { opacity: 0.4; cursor: not-allowed; }
.ss-btn--lg { padding: 10px 28px; font-size: 14px; align-self: center; }

/* ─── 弹窗遮罩 ────────────────────────────────────────── */
.ss-mask {
  position: fixed; inset: 0; z-index: 200;
  background: rgba(0,0,0,0.5); backdrop-filter: blur(3px);
  display: flex; align-items: center; justify-content: center; padding: 20px;
}

/* 实验结束弹窗 */
.ss-finish {
  background: #fff; border-radius: 16px; padding: 28px;
  max-width: 520px; width: 100%; max-height: 90vh; overflow-y: auto;
  box-shadow: 0 16px 48px rgba(0,0,0,0.28);
  display: flex; flex-direction: column; align-items: center; gap: 16px;
}
.ss-finish-title { margin: 0; font-size: 20px; font-weight: 800; color: var(--text-h); }
.ss-finish-scores { display: flex; gap: 24px; }
.ss-fscore { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.ss-fscore-num { font-size: 36px; font-weight: 800; color: #2e7d32; }
.ss-fscore-num small { font-size: 16px; color: #888; }
.ss-fscore--star .ss-fscore-num { color: #e65100; }
.ss-fscore-label { font-size: 12px; color: #888; font-weight: 700; }

.ss-finish-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ss-finish-table th, .ss-finish-table td {
  padding: 6px 8px; border: 1px solid var(--border, #eee); text-align: center;
}
.ss-finish-table th { background: #f8f8f8; font-weight: 700; }
.td-ok   { color: #2e7d32; font-weight: 700; }
.td-fail { color: #c62828; font-weight: 700; }
.ss-finish-saved { margin: 0; font-size: 11px; color: #888; }

/* 历史成绩弹窗 */
.ss-history {
  background: #fff; border-radius: 14px; padding: 22px;
  max-width: 400px; width: 100%; max-height: 80vh; overflow-y: auto;
  box-shadow: 0 12px 40px rgba(0,0,0,0.25);
}
.ss-history h3 { margin: 0 0 12px; font-size: 16px; font-weight: 800; }
.ss-hist-empty { color: #aaa; font-size: 13px; }
.ss-hist-row {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 0; border-bottom: 1px solid var(--border, #eee); font-size: 12px;
}
.ss-hist-date  { color: #888; min-width: 76px; }
.ss-hist-score { flex: 1; font-weight: 700; color: var(--text-h); }
.ss-hist-cfg   { color: #aaa; }

/* 实验说明弹窗 */
.ss-help {
  background: #fff; border-radius: 14px; padding: 22px;
  max-width: 440px; width: 100%;
  box-shadow: 0 12px 40px rgba(0,0,0,0.25);
}
.ss-help h3 { margin: 0 0 12px; }
.ss-help ul { margin: 0 0 16px; padding-left: 18px; line-height: 1.8; font-size: 13px; }

/* 过渡动画 */
.ss-fade-enter-active, .ss-fade-leave-active { transition: opacity 0.25s; }
.ss-fade-enter-from, .ss-fade-leave-to { opacity: 0; }
</style>
