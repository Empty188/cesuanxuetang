<script setup>
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import CourseScheduleExamInstruction from './CourseScheduleExamInstruction.vue'
import CourseScheduleOffice3D from './CourseScheduleOffice3D.vue'
import CourseScheduleHall3D from './CourseScheduleHall3D.vue'
import {
  ALL_TEACHERS,
  COURSE_DEFS,
  DEFAULT_SCHEDULE_CONFIG,
  TEACHER_COUNT_OPTIONS,
  buildRooms,
  buildTimeSlots,
  flattenClassRequirements,
  getActiveClasses,
  getActiveTeachers,
  normalizeScheduleConfig,
} from '../../data/courseScheduleData.js'
import {
  EXAM_PARAMS,
  HALL_ENTER_INTRO,
  OFFICE_DIALOGUE_STEPS,
  REFERENCE_NOTE,
  buildExamInstruction,
  formatTeacherCardLabel,
} from '../../data/courseScheduleCopy.js'
import {
  GREEDY_HINT_STEPS,
  cellKey,
  conflictLabel,
  getCellConflicts,
  getPresetReferenceLabel,
  getReferenceMeta,
  validateSchedule,
} from '../../utils/courseScheduleEngine.js'

const scene = ref('office')
const showExamModal = ref(false)
const showHallEnter = ref(false)
const showGreedyModal = ref(false)
const referenceNotice = ref('')
const transitioning = ref(false)
const selectedCellKey = ref('')

const DIALOGUE_STEPS = OFFICE_DIALOGUE_STEPS

const dialogueIndex = ref(0)
const currentDialogue = computed(() => DIALOGUE_STEPS[dialogueIndex.value])
const isLastDialogue = computed(() => dialogueIndex.value === DIALOGUE_STEPS.length - 1)

function nextDialogue() {
  if (dialogueIndex.value < DIALOGUE_STEPS.length - 1) dialogueIndex.value++
}

const pendingConfig = ref(normalizeScheduleConfig(DEFAULT_SCHEDULE_CONFIG))
const activeConfig = ref(normalizeScheduleConfig(DEFAULT_SCHEDULE_CONFIG))
const cells = ref({})
const dragPayload = ref(null)
const dragHoverKey = ref('')
const dragSessionActive = ref(false)
const validation = shallowRef(null)
const selectedResource = ref(null)

const timeSlots = computed(() => buildTimeSlots(activeConfig.value.days, activeConfig.value.periodsPerDay))
const rooms = computed(() => buildRooms(activeConfig.value.roomCount))
const classes = computed(() => getActiveClasses(activeConfig.value))
const teachers = computed(() => getActiveTeachers(activeConfig.value))
const totalRequired = computed(() => flattenClassRequirements(classes.value).length)

const conflictKeySet = computed(() => {
  const keys = new Set()
  for (const key of Object.keys(cells.value)) {
    if (getCellConflicts(cells.value, key, activeConfig.value).length) keys.add(key)
  }
  return keys
})

const filledCount = computed(() =>
  Object.values(cells.value).filter((c) => c?.classId && c?.courseId && c?.teacherId).length,
)

const referenceMeta = computed(() => getReferenceMeta(activeConfig.value))

const presetLabel = computed(() => getPresetReferenceLabel(activeConfig.value))

const examInstruction = computed(() => buildExamInstruction())

const boardStatusLine = computed(() => {
  const progress = `已排 ${filledCount.value}/${totalRequired.value} 节`
  const cell = selectedCellKey.value ? selectedCellLabel.value : '未选中格子'
  if (conflictKeySet.value.size > 0) {
    return `${progress} · ${cell} · 存在冲突，请调整`
  }
  if (dragPayload.value) {
    const typeLabel = dragPayload.value.type === 'class' ? '班级' : dragPayload.value.type === 'course' ? '课程' : '教师'
    return `${progress} · 正在拖${typeLabel}到课表`
  }
  if (validation.value?.ok) {
    return `${progress} · 排课完成，可提交校验`
  }
  if (selectedCellKey.value) {
    const c = cells.value[selectedCellKey.value] ?? {}
    const parts = []
    if (!c.classId) parts.push('班级')
    if (!c.courseId) parts.push('课程')
    if (!c.teacherId) parts.push('教师')
    const need = parts.length ? `还需 ${parts.join('、')}` : '本格已齐'
    return `${progress} · ${cell} · ${need}`
  }
  if (filledCount.value === 0) {
    return `${progress} · 从左侧拖卡片到课表`
  }
  const remain = totalRequired.value - filledCount.value
  return remain > 0 ? `${progress} · 还差 ${remain} 节` : `${progress} · 继续微调`
})

const boardStatusWarn = computed(() => conflictKeySet.value.size > 0)

const selectedCellLabel = computed(() => {
  if (!selectedCellKey.value) return '未选中格子'
  const [slotId, roomId] = selectedCellKey.value.split('|')
  const slot = timeSlots.value.find((s) => s.id === slotId)
  const room = rooms.value.find((r) => r.id === roomId)
  return `${slot?.label ?? slotId} · ${room?.name ?? roomId}`
})

function applySettings() {
  const next = normalizeScheduleConfig(pendingConfig.value)
  pendingConfig.value = { ...next }
  activeConfig.value = { ...next }
  cells.value = {}
  validation.value = null
  selectedCellKey.value = ''
  referenceNotice.value = ''
}

function resetDefaults() {
  const next = normalizeScheduleConfig(DEFAULT_SCHEDULE_CONFIG)
  pendingConfig.value = { ...next }
  activeConfig.value = { ...next }
  cells.value = {}
  validation.value = null
  selectedCellKey.value = ''
  referenceNotice.value = ''
}

function applyGreedyReference() {
  const meta = referenceMeta.value
  cells.value = { ...meta.cells }
  validation.value = null
  selectedCellKey.value = ''
  referenceNotice.value = '已载入参考答案。'
}

function resetSchedule() {
  cells.value = {}
  validation.value = null
  selectedCellKey.value = ''
}

function goToHall() {
  transitioning.value = true
  setTimeout(() => {
    scene.value = 'hall'
    transitioning.value = false
    showHallEnter.value = true
  }, 380)
}

function goToOffice() {
  transitioning.value = true
  setTimeout(() => {
    scene.value = 'office'
    dialogueIndex.value = 0
    transitioning.value = false
  }, 380)
}

function getClassName(id) {
  return classes.value.find((c) => c.id === id)?.name ?? id
}

function getTeacherName(id) {
  return teachers.value.find((t) => t.id === id)?.name ?? ALL_TEACHERS.find((t) => t.id === id)?.name ?? id
}

function getCourseName(id) {
  return COURSE_DEFS[id]?.name ?? id
}

const DRAG_THRESHOLD_PX = 6
let pointerSession = null

function findScheduleCellFromPoint(x, y) {
  const el = document.elementFromPoint(x, y)
  const cell = el?.closest?.('[data-schedule-cell]')
  if (!cell) return null
  const slotId = cell.getAttribute('data-slot-id')
  const roomId = cell.getAttribute('data-room-id')
  if (!slotId || !roomId) return null
  return { slotId, roomId, key: cellKey(slotId, roomId) }
}

function clearPointerListeners() {
  document.removeEventListener('pointermove', onDocPointerMove)
  document.removeEventListener('pointerup', onDocPointerUp)
  document.removeEventListener('pointercancel', onDocPointerUp)
  document.body.classList.remove('cs-pointer-dragging')
}

function onDocPointerMove(e) {
  if (!pointerSession) return
  if (!pointerSession.dragging) {
    const dx = e.clientX - pointerSession.x
    const dy = e.clientY - pointerSession.y
    if (dx * dx + dy * dy < DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX) return
    pointerSession.dragging = true
    dragPayload.value = { type: pointerSession.type, id: pointerSession.id }
    dragSessionActive.value = true
    document.body.classList.add('cs-pointer-dragging')
  }
  const hit = findScheduleCellFromPoint(e.clientX, e.clientY)
  dragHoverKey.value = hit?.key ?? ''
}

function onDocPointerUp(e) {
  if (!pointerSession) return
  if (pointerSession.dragging) {
    const hit = findScheduleCellFromPoint(e.clientX, e.clientY)
    if (hit && dragPayload.value) {
      applyToCell(hit.slotId, hit.roomId, dragPayload.value)
      selectedCellKey.value = hit.key
    }
  } else {
    onResourceClick(pointerSession.type, pointerSession.id, pointerSession.detail)
  }
  pointerSession = null
  dragPayload.value = null
  dragHoverKey.value = ''
  dragSessionActive.value = false
  clearPointerListeners()
}

function onCardPointerDown(e, type, id, detail = null) {
  if (e.button !== 0) return
  e.preventDefault()
  pointerSession = {
    x: e.clientX,
    y: e.clientY,
    type,
    id,
    detail,
    dragging: false,
  }
  document.addEventListener('pointermove', onDocPointerMove)
  document.addEventListener('pointerup', onDocPointerUp)
  document.addEventListener('pointercancel', onDocPointerUp)
}

onBeforeUnmount(() => {
  pointerSession = null
  clearPointerListeners()
})

function dragPayloadLabel(payload) {
  if (!payload) return ''
  if (payload.type === 'class') return getClassName(payload.id)
  if (payload.type === 'course') return getCourseName(payload.id)
  if (payload.type === 'teacher') return getTeacherName(payload.id)
  return ''
}

const draggingLabel = computed(() => {
  if (!dragPayload.value) return ''
  const name = dragPayloadLabel(dragPayload.value)
  const typeLabel = dragPayload.value.type === 'class' ? '班级' : dragPayload.value.type === 'course' ? '课程' : '教师'
  return `正在拖拽：${typeLabel}「${name}」→ 放到中间课表`
})

const dragPreview = computed(() => {
  if (!dragPayload.value || !dragHoverKey.value) return null
  return {
    cellKey: dragHoverKey.value,
    payload: {
      type: dragPayload.value.type,
      label: dragPayloadLabel(dragPayload.value),
    },
  }
})

function onDragHoverCell(key) {
  dragHoverKey.value = key || ''
}

function applyToCell(slotId, roomId, payload) {
  if (!payload) return
  const key = cellKey(slotId, roomId)
  const cur = { ...(cells.value[key] ?? {}) }
  if (payload.type === 'class') cur.classId = payload.id
  else if (payload.type === 'course') cur.courseId = payload.id
  else if (payload.type === 'teacher') cur.teacherId = payload.id
  cells.value = { ...cells.value, [key]: cur }
  validation.value = null
}

function dropOnCell(slotId, roomId) {
  applyToCell(slotId, roomId, dragPayload.value)
  selectedCellKey.value = cellKey(slotId, roomId)
  dragPayload.value = null
}

function onSelectCell({ slotId, roomId }) {
  selectedCellKey.value = cellKey(slotId, roomId)
}

function onDropOnCell({ slotId, roomId, payload }) {
  const p = payload ?? dragPayload.value
  if (!p?.type || !p?.id) return
  applyToCell(slotId, roomId, p)
  selectedCellKey.value = cellKey(slotId, roomId)
  dragPayload.value = null
}

function applyResourceClick(type, id) {
  if (!selectedCellKey.value) return
  const [slotId, roomId] = selectedCellKey.value.split('|')
  applyToCell(slotId, roomId, { type, id })
}

function onResourceClick(type, id, detailTarget) {
  if (selectedCellKey.value) {
    applyResourceClick(type, id)
    return
  }
  if (type === 'class' && detailTarget) showClassDetail(detailTarget)
  if (type === 'teacher' && detailTarget) showTeacherDetail(detailTarget)
}

function clearCell(key) {
  const next = { ...cells.value }
  delete next[key]
  cells.value = next
  validation.value = null
  if (selectedCellKey.value === key) selectedCellKey.value = ''
}

function removePart(key, part) {
  const cur = { ...(cells.value[key] ?? {}) }
  delete cur[part]
  if (!cur.classId && !cur.courseId && !cur.teacherId) {
    clearCell(key)
  } else {
    cells.value = { ...cells.value, [key]: cur }
  }
  validation.value = null
}

function submitValidate() {
  validation.value = validateSchedule(cells.value, activeConfig.value)
}

function cellConflicts(key) {
  return getCellConflicts(cells.value, key, activeConfig.value)
}

function showClassDetail(cls) {
  selectedResource.value = {
    type: 'class',
    title: cls.name,
    lines: cls.courses.map((c) => `${COURSE_DEFS[c.courseId]?.name ?? c.courseId} × ${c.count} 节`),
  }
}

function showTeacherDetail(t) {
  selectedResource.value = {
    type: 'teacher',
    title: formatTeacherCardLabel(t),
    lines: t.subjects.map((s) => `可授：${COURSE_DEFS[s]?.name ?? s}`),
  }
}

const activeHintIndex = computed(() => {
  if (!validation.value || !validation.value.conflicts.length) return -1
  const types = validation.value.conflicts.flatMap((c) => c.types)
  if (types.includes('teacher')) return 1
  if (types.includes('room')) return 2
  if (types.includes('class')) return 0
  if (types.includes('pe_time')) return 3
  if (types.includes('main_consecutive')) return 4
  return -1
})
</script>

<template>
  <Transition name="cs-fade">
    <div v-if="transitioning" class="cs-transition-overlay" />
  </Transition>

  <div class="cs-sim" :class="scene === 'office' ? 'cs-sim--office' : 'cs-sim--hall'">
    <!-- 场景一：学工办 -->
    <template v-if="scene === 'office'">
      <header class="cs-header cs-header--office cs-header--compact">
        <div class="cs-header-text">
          <h2 class="cs-title">教务智能排课 · 三维虚拟仿真实验</h2>
          <p class="cs-sub">场景一：学工办 · 与老师对话</p>
        </div>
        <button type="button" class="cs-btn ghost" @click="showExamModal = true">题目说明</button>
      </header>

      <div class="cs-office-wrap">
        <CourseScheduleOffice3D
          :show-bulletin="showExamModal"
          :active-speaker="currentDialogue.speaker"
          :active-dialogue-text="currentDialogue.text"
        />

        <div class="cs-dialogue">
          <div class="cs-dialogue-speaker" :class="{ 'cs-dialogue-speaker--student': currentDialogue.isStudent }">
            <span class="cs-speaker-dot" :style="{ background: currentDialogue.color }" />
            <span class="cs-speaker-name">{{ currentDialogue.speaker }}</span>
            <span v-if="currentDialogue.isStudent" class="cs-speaker-badge">你</span>
          </div>
          <p class="cs-dialogue-text">{{ currentDialogue.text }}</p>
          <div class="cs-dialogue-dots">
            <span
              v-for="(_, i) in DIALOGUE_STEPS"
              :key="i"
              class="cs-dot"
              :class="{ 'cs-dot--active': i === dialogueIndex }"
            />
          </div>
          <div class="cs-dialogue-actions">
            <template v-if="!isLastDialogue">
              <button type="button" class="cs-btn ghost" @click="showExamModal = true">题目说明</button>
              <button type="button" class="cs-btn primary" @click="nextDialogue">继续 →</button>
            </template>
            <template v-else>
              <button type="button" class="cs-btn secondary" @click="showExamModal = true">题目说明</button>
              <button type="button" class="cs-btn primary" @click="goToHall">前往排课室 →</button>
            </template>
          </div>
        </div>
      </div>
    </template>

    <!-- 场景二：排课室 -->
    <template v-else>
      <header class="cs-header cs-header--compact">
        <div class="cs-header-text">
          <h2 class="cs-title">教务智能排课 · 三维虚拟仿真实验</h2>
          <p class="cs-sub">场景二：拖拽排课</p>
        </div>
        <div class="cs-header-actions">
          <button type="button" class="cs-btn ghost" @click="goToOffice">返回学工办</button>
          <button type="button" class="cs-btn ghost" @click="showExamModal = true">题目说明</button>
          <button type="button" class="cs-btn ghost" @click="showGreedyModal = true">算法提示</button>
          <button type="button" class="cs-btn ghost" @click="resetSchedule">重置排课</button>
          <button type="button" class="cs-btn primary" @click="submitValidate">提交校验</button>
        </div>
      </header>

      <div class="cs-main cs-main--hall">
        <!-- 左列：3D 资源区 -->
        <aside class="cs-col cs-col--resources">
          <div class="cs-col-inner">
            <h3 class="cs-col-title">排课资源</h3>
            <div v-if="draggingLabel" class="cs-drag-bar cs-drag-bar--compact">{{ draggingLabel }}</div>

            <div class="cs-resource-block">
              <h4 class="cs-resource-label cs-resource-label--class">班级</h4>
              <div class="cs-resource-list">
                <div
                  v-for="cls in classes"
                  :key="cls.id"
                  class="cs-card cs-card--class"
                  :class="{ 'cs-card--dragging': dragPayload?.type === 'class' && dragPayload?.id === cls.id }"
                  @pointerdown="onCardPointerDown($event, 'class', cls.id, cls)"
                >
                  <strong>{{ cls.name }}</strong>
                  <span>拖到课表 · 点击查看课单</span>
                </div>
              </div>
            </div>

            <div class="cs-resource-block">
              <h4 class="cs-resource-label cs-resource-label--course">课程</h4>
              <div class="cs-resource-list">
                <div
                  v-for="(course, cid) in COURSE_DEFS"
                  :key="cid"
                  class="cs-card cs-card--course"
                  :class="{ 'cs-card--dragging': dragPayload?.type === 'course' && dragPayload?.id === cid }"
                  @pointerdown="onCardPointerDown($event, 'course', cid)"
                >
                  <strong>{{ course.name }}</strong>
                  <span>拖到课表</span>
                </div>
              </div>
            </div>

            <div class="cs-resource-block">
              <h4 class="cs-resource-label cs-resource-label--teacher">教师</h4>
              <div class="cs-resource-list">
                <div
                  v-for="t in teachers"
                  :key="t.id"
                  class="cs-card cs-card--teacher"
                  :class="{ 'cs-card--dragging': dragPayload?.type === 'teacher' && dragPayload?.id === t.id }"
                  @pointerdown="onCardPointerDown($event, 'teacher', t.id, t)"
                >
                  <strong>{{ formatTeacherCardLabel(t) }}</strong>
                  <span>拖到课表 · 点击查看详情</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <!-- 中列：三维排课操作台 -->
        <section class="cs-col cs-col--board" aria-label="三维排课操作台">
          <div class="cs-board-head">
            <h3 class="cs-col-title">三维排课操作台</h3>
            <p class="cs-board-desc">将班级、课程、教师拖入课表格子，同一格三者齐全算一节课。</p>
            <p class="cs-board-status" :class="{ 'cs-board-status--warn': boardStatusWarn }">
              {{ boardStatusLine }}
            </p>
          </div>
          <CourseScheduleHall3D
            :time-slots="timeSlots"
            :rooms="rooms"
            :cells="cells"
            :conflict-keys="[...conflictKeySet]"
            :selected-cell-key="selectedCellKey"
            :drag-preview="dragPreview"
            :active-drag="dragPayload"
            :get-class-name="getClassName"
            :get-course-name="getCourseName"
            :get-teacher-name="getTeacherName"
            @select-cell="onSelectCell"
            @drop-on-cell="onDropOnCell"
            @drag-hover-cell="onDragHoverCell"
          />
        </section>

        <!-- 右列：实验参数设置 -->
        <aside class="cs-col cs-col--settings">
          <div class="cs-col-inner">
            <section class="cs-settings-block">
              <h3 class="cs-col-title">题目说明</h3>
              <CourseScheduleExamInstruction :instruction="examInstruction" />
            </section>

            <section class="cs-params-block">
              <h3 class="cs-col-title">可调参数</h3>
              <p class="cs-exam-note">{{ EXAM_PARAMS.paramsIntro }}</p>
              <fieldset class="cs-fieldset">
                <legend class="cs-field-legend">教师人数</legend>
                <label v-for="n in TEACHER_COUNT_OPTIONS" :key="n" class="cs-radio">
                  <input v-model.number="pendingConfig.teacherCount" type="radio" :value="n" />
                  {{ n }} 人{{ n === 5 ? '（紧张）' : '（标准）' }}
                </label>
              </fieldset>
              <p v-if="pendingConfig.teacherCount === 5" class="cs-exam-note">{{ EXAM_PARAMS.teacherNote }}</p>
              <label class="cs-check">
                <input v-model="pendingConfig.peOnlyAfternoon" type="checkbox" />
                体育课仅限下午
              </label>
              <div class="cs-panel-actions">
                <button type="button" class="cs-btn primary" @click="applySettings">应用参数</button>
                <button type="button" class="cs-btn ghost" @click="resetDefaults">恢复默认</button>
              </div>
            </section>

            <section class="cs-greedy-block">
              <h3 class="cs-col-title">贪心思路</h3>
              <ol class="cs-hint-list cs-hint-list--numbered">
                <li
                  v-for="(step, i) in GREEDY_HINT_STEPS"
                  :key="i"
                  :class="{ 'cs-hint--active': i === activeHintIndex }"
                >
                  {{ step }}
                </li>
              </ol>
            </section>

            <section class="cs-ref-section">
              <h3 class="cs-col-title">参考答案</h3>
              <p class="cs-ref-meta">
                当前：<strong>{{ presetLabel || '—' }}</strong>
              </p>
              <p class="cs-ref-desc">{{ REFERENCE_NOTE }}</p>
              <button type="button" class="cs-btn secondary cs-btn--block" @click="applyGreedyReference">
                载入参考答案
              </button>
              <p v-if="referenceNotice" class="cs-status-ref">{{ referenceNotice }}</p>
              <p v-if="validation && validation.conflicts.length" class="cs-conflict-tip">
                ⚠ {{ validation.conflicts[0]?.labels?.join('、') }}
              </p>
            </section>
          </div>
        </aside>
      </div>

      <footer v-if="validation" class="cs-footer" :class="validation.ok ? 'cs-footer--ok' : 'cs-footer--fail'">
        <p class="cs-result-main">
          <template v-if="validation.ok">✅ 排课完成：21 节课已全部安排，无冲突。</template>
          <template v-else>❌ 排课未完成或存在冲突，请继续调整。</template>
        </p>
        <p class="cs-result-detail">
          已安排 {{ validation.matched }} / {{ validation.total }} 节
          <span v-if="validation.conflicts.length"> · 冲突 {{ validation.conflicts.length }} 处</span>
        </p>
        <div class="cs-footer-actions">
          <button type="button" class="cs-btn ghost" @click="validation = null">继续微调</button>
          <button type="button" class="cs-btn secondary" @click="resetSchedule">重新实验</button>
        </div>
      </footer>
    </template>

    <!-- 弹窗 -->
    <div v-if="showExamModal" class="cs-mask" @click.self="showExamModal = false">
      <div class="cs-modal cs-modal--wide cs-modal--scroll">
        <h3>题目说明</h3>
        <CourseScheduleExamInstruction :instruction="examInstruction" compact />
        <button type="button" class="cs-btn primary" @click="showExamModal = false">知道了</button>
      </div>
    </div>

    <div v-if="showHallEnter" class="cs-mask" @click.self="showHallEnter = false">
      <div class="cs-modal">
        <h3>{{ HALL_ENTER_INTRO.title }}</h3>
        <ul class="cs-modal-list">
          <li v-for="(line, i) in HALL_ENTER_INTRO.lines" :key="i">{{ line }}</li>
        </ul>
        <button type="button" class="cs-btn primary" @click="showHallEnter = false">知道了</button>
      </div>
    </div>

    <div v-if="showGreedyModal" class="cs-mask" @click.self="showGreedyModal = false">
      <div class="cs-modal">
        <h3>贪心思路</h3>
        <ul class="cs-modal-list">
          <li v-for="(s, i) in GREEDY_HINT_STEPS" :key="i">{{ s }}</li>
        </ul>
        <button type="button" class="cs-btn secondary" @click="applyGreedyReference">载入参考答案</button>
        <button type="button" class="cs-btn primary" @click="showGreedyModal = false">关闭</button>
      </div>
    </div>


    <div v-if="selectedResource" class="cs-mask" @click.self="selectedResource = null">
      <div class="cs-modal">
        <h3>{{ selectedResource.title }}</h3>
        <ul>
          <li v-for="(line, i) in selectedResource.lines" :key="i">{{ line }}</li>
        </ul>
        <button type="button" class="cs-btn primary" @click="selectedResource = null">关闭</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cs-sim {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: -8px -4px 0;
  min-height: calc(100vh - 76px);
  height: calc(100vh - 76px);
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-x: hidden;
  box-sizing: border-box;
}

.cs-sim--office .cs-office-wrap {
  flex: 1;
  min-height: 0;
}

.cs-sim--hall .cs-main.cs-main--hall {
  flex: 1;
  min-height: 0;
}

.cs-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: linear-gradient(135deg, #eef4ff, #fff);
  flex-shrink: 0;
}

.cs-header--compact {
  padding: 10px 14px;
}

.cs-header--compact .cs-title {
  font-size: 15px;
  margin-bottom: 2px;
}

.cs-header--compact .cs-sub {
  font-size: 12px;
}

.cs-header--office {
  background: linear-gradient(135deg, #ffe8c8, #fff);
}

.cs-title {
  margin: 0 0 6px;
  font-size: 17px;
  font-weight: 800;
  color: var(--text-h);
}

.cs-sub {
  margin: 0;
  font-size: 13px;
  color: var(--text-muted, var(--text));
  line-height: 1.6;
}

.cs-header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: flex-start;
  min-width: 0;
}

.cs-header-text {
  min-width: 0;
  flex: 1 1 200px;
}

.cs-office-wrap {
  position: relative;
  min-height: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  overflow: hidden;
  flex: 1;
}

.cs-office-wrap :deep(.cs3d-mount) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.cs-dialogue {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  width: min(480px, 94%);
  padding: 12px 14px;
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, 0.96);
  box-shadow: var(--shadow-md);
  border: 1px solid var(--border);
  z-index: 5;
}

.cs-dialogue-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

/* 三栏：左老师交代+资源 · 中课表 · 右题目（左窄右宽） */
.cs-main.cs-main--hall {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 2.15fr) minmax(0, 1.45fr);
  grid-template-rows: 1fr;
  gap: clamp(10px, 1.2vw, 16px);
  align-items: stretch;
  min-height: 0;
  min-width: 0;
  width: 100%;
  max-width: 100%;
}

.cs-col--resources,
.cs-col--settings {
  min-width: 0;
}

.cs-col {
  border: 1px solid var(--border);
  border-radius: 14px;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 2px 14px rgba(15, 23, 42, 0.06);
}

.cs-col-inner {
  padding: 14px 16px;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
}

.cs-col--settings {
  background: linear-gradient(180deg, #fffbf5, #fff);
  border-color: #ffe0b2;
}

.cs-col--board {
  padding: 0;
  background: #fff;
  border-color: #ffcc80;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.cs-col--resources {
  background: linear-gradient(180deg, #f5f9ff, #fff);
  border-color: #bbdefb;
}

.cs-col-title {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 800;
  color: #263238;
  letter-spacing: 0.02em;
}

.cs-col-title--sub {
  margin-top: 14px;
  font-size: 14px;
}

.cs-briefing-block {
  margin-bottom: 10px;
  padding-bottom: 12px;
  border-bottom: 1px dashed #cfd8dc;
}

.cs-briefing-bg {
  margin: 0 0 8px;
  font-size: 11px;
  line-height: 1.55;
  color: #546e7a;
}

.cs-briefing-table {
  width: 100%;
  border-collapse: collapse;
  margin: 0 0 8px;
  font-size: 10px;
}

.cs-briefing-table th,
.cs-briefing-table td {
  border: 1px solid #eceff1;
  padding: 4px 5px;
  text-align: left;
  vertical-align: top;
}

.cs-briefing-table thead th {
  background: #e3f2fd;
  font-weight: 800;
}

.cs-briefing-list {
  margin: 0 0 6px;
  padding-left: 16px;
  font-size: 10px;
  line-height: 1.5;
  color: #455a64;
}

.cs-briefing-meta {
  margin: 0;
  font-size: 10px;
  color: #78909c;
}

.cs-col--resources .cs-resource-block {
  margin-bottom: 6px;
}

.cs-col--resources .cs-card {
  padding: 8px 10px;
}

.cs-col--resources .cs-card strong {
  font-size: 13px;
}

.cs-col--resources .cs-card span {
  font-size: 10px;
}

.cs-settings-block {
  margin-bottom: 14px;
  padding-bottom: 14px;
  border-bottom: 1px dashed #ffe0b2;
}

.cs-params-block {
  margin-bottom: 14px;
  padding-bottom: 14px;
  border-bottom: 1px dashed #ffe0b2;
}

.cs-greedy-block {
  padding: 12px 14px;
  border-radius: 12px;
  background: linear-gradient(180deg, #fff8e1, #fffdf5);
  border: 1px solid #ffe082;
}

.cs-greedy-block .cs-col-title {
  margin-bottom: 10px;
  font-size: 14px;
}

.cs-ref-box {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed #ffcc80;
}

.cs-input {
  width: 100%;
  padding: 6px 8px;
  border: 1px solid #cfd8dc;
  border-radius: 8px;
  font-size: 12px;
  background: #fff;
}

.cs-board-head {
  padding: 14px 16px 12px;
  flex-shrink: 0;
  border-bottom: 1px solid #eceff1;
  background: #fff;
}

.cs-board-head .cs-col-title {
  margin-bottom: 8px;
}

.cs-board-desc {
  margin: 0 0 8px;
  font-size: 13px;
  line-height: 1.6;
  color: #455a64;
}

.cs-board-status {
  margin: 0;
  padding: 7px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: #546e7a;
  background: #f5f7fa;
  border-radius: 8px;
  border: 1px solid #eceff1;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-word;
}

.cs-board-status--warn {
  color: #c62828;
  background: #ffebee;
  border-color: #ef9a9a;
}

.cs-col--board :deep(.cs3d-hall-mount) {
  flex: 1;
  min-height: 0;
  min-width: 0;
  max-width: 100%;
  border-radius: 0;
  background: #fafafa;
}

.cs-col--board :deep(.cs3d-hall-canvas) {
  opacity: 0.15;
}

.cs-col--board :deep(.cs-hall-board-wrap) {
  padding: 10px 12px 12px;
}

.cs-col--board :deep(.cs-hall-tip) {
  display: none;
}

.cs-col--board :deep(.cs-hall-board) {
  border-width: 2px;
  border-color: #ff9800;
  box-shadow: 0 4px 16px rgba(255, 152, 0, 0.12);
}

.cs-field-val {
  font-size: 11px;
  color: #546e7a;
  font-weight: 600;
}

.cs-config-hint {
  margin: 0 0 6px;
  font-size: 11px;
  line-height: 1.5;
  color: #37474f;
}

.cs-fixed-list {
  margin: 0 0 12px;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.65;
  color: #455a64;
}

.cs-exam-goal {
  margin: 0 0 10px;
  font-size: 12px;
  line-height: 1.65;
  color: #37474f;
}

.cs-exam-sub {
  margin: 10px 0 6px;
  font-size: 12px;
  font-weight: 800;
  color: #263238;
}

.cs-exam-note {
  margin: 0 0 8px;
  font-size: 11px;
  line-height: 1.55;
  color: #546e7a;
}

.cs-ref-section {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #f5f9ff;
  border: 1px solid #bbdefb;
}

.cs-modal-list {
  margin: 0 0 12px;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.65;
}

.cs-bulletin-bg {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.65;
  color: #37474f;
}

.cs-bulletin-table {
  width: 100%;
  border-collapse: collapse;
  margin: 0 0 14px;
  font-size: 12px;
}

.cs-bulletin-table th,
.cs-bulletin-table td {
  border: 1px solid var(--border);
  padding: 6px 8px;
  text-align: left;
}

.cs-bulletin-table thead th {
  background: #fff3e0;
  font-weight: 800;
}

.cs-bulletin-total td {
  font-weight: 800;
  background: #fafafa;
}

.cs-param-title {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 800;
  color: #e65100;
}

.cs-fieldset {
  margin: 0 0 10px;
  padding: 8px 10px;
  border: 1px solid #ffe0b2;
  border-radius: 8px;
  background: #fffdf8;
}

.cs-field-legend {
  padding: 0 4px;
  font-size: 11px;
  font-weight: 700;
  color: #546e7a;
}

.cs-radio {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 6px;
  cursor: pointer;
}

.cs-radio:last-child {
  margin-bottom: 0;
}

.cs-config-hint--sub {
  margin-top: 8px;
  margin-bottom: 0;
  color: #e65100;
  font-weight: 600;
}

.cs-status-ref {
  margin: 6px 0 0;
  font-size: 11px;
  color: #2e7d32;
  font-weight: 600;
}

.cs-ref-meta {
  margin: 0 0 4px;
  font-size: 11px;
  color: #546e7a;
}

.cs-ref-meta strong {
  color: #1565c0;
}

.cs-ref-desc {
  margin: 0 0 8px;
  font-size: 11px;
  line-height: 1.55;
  color: #37474f;
}

.cs-status-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.cs-status-top--inline {
  margin-bottom: 4px;
}

.cs-status-count {
  font-size: 13px;
  font-weight: 800;
  color: var(--text-h);
}

.cs-progress-track {
  height: 8px;
  border-radius: 999px;
  background: #eceff1;
  overflow: hidden;
  margin-bottom: 8px;
}

.cs-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #ff9800, #ffb74d);
  transition: width 0.25s ease;
}

.cs-status-current {
  margin: 0 0 4px;
  font-size: 12px;
  color: var(--text-h);
}

.cs-status-current strong {
  color: #1565c0;
}

.cs-status-current--muted {
  color: var(--text-muted, #888);
  font-size: 11px;
}

.cs-resource-label {
  margin: 0 0 6px;
  font-size: 11px;
  font-weight: 800;
  padding-left: 8px;
  border-left: 3px solid #ccc;
}

.cs-resource-label--class { border-left-color: #2196f3; color: #1565c0; }
.cs-resource-label--course { border-left-color: #ff9800; color: #e65100; }
.cs-resource-label--teacher { border-left-color: #4caf50; color: #2e7d32; }

.cs-panel-mini-hint {
  margin: -4px 0 10px;
  font-size: 11px;
  color: var(--text-muted, #666);
  line-height: 1.5;
}

.cs-hint-list--numbered {
  margin: 0 0 12px;
  padding-left: 20px;
  font-size: 11px;
  line-height: 1.65;
}

.cs-hint-list--numbered li {
  margin-bottom: 4px;
}

.cs-panel-details--inline {
  margin-top: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.cs-panel-details--inline .cs-grid-scroll {
  padding: 0 10px 10px;
  margin-top: 0;
}

.cs-panel-summary {
  list-style: none;
  cursor: pointer;
  padding: 10px 12px;
  font-size: 12px;
  font-weight: 800;
  color: var(--text-h);
  display: flex;
  justify-content: space-between;
  align-items: center;
  user-select: none;
}

.cs-panel-summary::-webkit-details-marker {
  display: none;
}

.cs-panel-summary-icon {
  font-size: 10px;
  color: var(--text-muted, #888);
}

.cs-drag-bar--compact {
  margin-bottom: 10px;
  padding: 6px 10px;
  font-size: 11px;
}

.cs-field--compact {
  margin-bottom: 8px;
  font-size: 11px;
}

.cs-scene {
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: #b8d4f0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.cs-scene :deep(.cs3d-hall-mount) {
  flex: 1;
  border-radius: 0;
}

.cs-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  height: 100%;
  overflow-y: auto;
}

.cs-panel-block {
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--bg-elevated);
  padding: 12px 14px;
}

.cs-panel-block--hint {
  background: linear-gradient(135deg, #fffbf0, var(--bg-elevated));
}

.cs-panel-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 800;
  color: var(--text-h);
}

.cs-panel-hint {
  margin: 0 0 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted, var(--text));
}

.cs-selected-cell {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--brand, #4a6fa5);
}

.cs-panel-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 4px;
}

.cs-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 10px;
  font-size: 12px;
}

.cs-field input[type='range'],
.cs-field select {
  width: 100%;
}

.cs-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 8px;
}

.cs-resource-block {
  margin-bottom: 8px;
}

.cs-resource-block h4 {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 800;
}

.cs-resource-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cs-resource-list--grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.cs-card {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid transparent;
  cursor: grab;
  font-size: 12px;
  line-height: 1.45;
  transition: transform 0.15s, box-shadow 0.15s;
  touch-action: none;
}

.cs-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.cs-card strong {
  display: block;
  margin-bottom: 4px;
  font-size: 14px;
  font-weight: 800;
  color: #37474f;
}

.cs-card span {
  display: block;
  color: #90a4ae;
  font-size: 11px;
  line-height: 1.45;
}

.cs-card--class { background: #e3f2fd; border-color: #90caf9; }
.cs-card--course { background: #fff3e0; border-color: #ffcc80; }
.cs-card--teacher { background: #e8f5e9; border-color: #a5d6a7; }

.cs-card--dragging {
  opacity: 0.55;
  outline: 2px dashed var(--brand, #4a6fa5);
  transform: scale(0.98);
}

.cs-drag-bar {
  padding: 8px 12px;
  border-radius: var(--radius-md);
  background: linear-gradient(90deg, #fff3e0, #e3f2fd);
  border: 1px solid #ffb74d;
  font-size: 12px;
  font-weight: 700;
  color: #e65100;
  flex-shrink: 0;
}

.cs-hint-list {
  margin: 0 0 10px;
  padding-left: 16px;
  font-size: 11px;
  line-height: 1.65;
}

.cs-hint--active {
  background: linear-gradient(90deg, rgba(245, 166, 35, 0.15), transparent);
  color: #b45309;
  font-weight: 700;
  border-radius: 4px;
  padding-left: 4px;
}

.cs-conflict-tip {
  margin: 8px 0 0;
  font-size: 11px;
  color: #c62828;
}

.cs-grid-scroll {
  margin-top: 10px;
  overflow: auto;
  max-height: 280px;
}

.cs-grid {
  width: 100%;
  border-collapse: collapse;
  font-size: 10px;
}

.cs-grid th,
.cs-grid td {
  border: 1px solid var(--border);
  padding: 5px;
  text-align: center;
  vertical-align: top;
}

.cs-grid thead th {
  background: #e3f2fd;
  font-weight: 800;
}

.cs-grid tbody th {
  background: #f5f5f5;
  white-space: nowrap;
}

.cs-cell {
  min-width: 72px;
  min-height: 56px;
  background: #fafafa;
  cursor: pointer;
}

.cs-cell--conflict { background: #ffebee; }
.cs-cell--filled { background: #e8f5e9; }
.cs-cell--selected { outline: 2px solid #ff9800; outline-offset: -2px; }

.cs-cell-empty {
  color: #aaa;
  font-size: 9px;
}

.cs-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2px;
  margin-bottom: 3px;
  padding: 2px 4px;
  border-radius: 4px;
  font-size: 9px;
  font-weight: 700;
}

.cs-chip button {
  border: none;
  background: transparent;
  cursor: pointer;
}

.cs-chip--class { background: #bbdefb; }
.cs-chip--course { background: #ffe0b2; }
.cs-chip--teacher { background: #c8e6c9; }

.cs-cell-warn {
  color: #c62828;
  font-size: 8px;
}

.cs-cell-clear {
  margin-top: 3px;
  font-size: 8px;
  padding: 1px 4px;
  border: 1px solid #ccc;
  border-radius: 4px;
  background: #fff;
  cursor: pointer;
}

.cs-btn--block { width: 100%; }

.cs-footer {
  padding: 14px 16px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  line-height: 1.7;
}

.cs-footer--ok { background: #e8f5e9; border-color: #81c784; }
.cs-footer--fail { background: #ffebee; border-color: #e57373; }

.cs-result-main {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 800;
}

.cs-result-detail,
.cs-result-knowledge {
  margin: 0 0 4px;
  font-size: 12px;
}

.cs-footer-actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.cs-btn {
  padding: 7px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  background: var(--bg-elevated);
}

.cs-btn.primary {
  background: linear-gradient(135deg, var(--brand-deep), var(--brand-soft));
  color: #fff;
  border-color: transparent;
}

.cs-btn.secondary {
  background: var(--brand-bg-subtle);
  color: var(--brand);
}

.cs-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.45);
  display: grid;
  place-items: center;
  padding: 20px;
}

.cs-modal {
  width: min(440px, 100%);
  padding: 20px;
  border-radius: var(--radius-lg);
  background: #fff;
  box-shadow: var(--shadow-md);
}

.cs-modal--wide { width: min(560px, 100%); }

.cs-modal--scroll {
  max-height: min(88vh, 720px);
  overflow-y: auto;
}

.cs-modal h3 { margin: 0 0 12px; }

.cs-modal ul {
  margin: 0 0 14px;
  padding-left: 18px;
  line-height: 1.7;
  font-size: 13px;
}

.cs-bulletin {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.7;
}

.cs-bulletin dt { font-weight: 800; margin-top: 8px; }
.cs-bulletin dd { margin: 4px 0 0; }

.cs-transition-overlay {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: rgba(0, 0, 0, 0.55);
  pointer-events: none;
}

.cs-fade-enter-active,
.cs-fade-leave-active { transition: opacity 0.38s ease; }

.cs-fade-enter-from,
.cs-fade-leave-to { opacity: 0; }

.cs-dialogue-speaker {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.cs-speaker-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.cs-speaker-name {
  font-size: 13px;
  font-weight: 800;
  color: var(--text-h);
}

.cs-speaker-badge {
  font-size: 10px;
  font-weight: 700;
  background: #ff8844;
  color: #fff;
  border-radius: 999px;
  padding: 1px 7px;
}

.cs-dialogue-speaker--student .cs-speaker-name { color: #ff8844; }

.cs-dialogue-text {
  margin: 0 0 10px !important;
  line-height: 1.7;
  font-size: 14px;
  color: var(--text-h);
}

.cs-dialogue-dots {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}

.cs-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--border-strong, #ccc);
  transition: background 0.2s, transform 0.2s;
}

.cs-dot--active {
  background: var(--brand, #4a6fa5);
  transform: scale(1.35);
}

@media (max-width: 1100px) {
  .cs-sim {
    height: auto;
    min-height: 0;
    margin: 0;
    padding: 0;
  }

  .cs-header--compact {
    flex-direction: column;
    align-items: stretch;
  }

  .cs-header-actions {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
    width: 100%;
  }

  .cs-header-actions .cs-btn {
    justify-content: center;
    text-align: center;
  }

  .cs-main.cs-main--hall {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto auto;
    gap: 12px;
  }

  .cs-col--board {
    order: 1;
    min-height: min(56vh, 520px);
  }

  .cs-col--resources {
    order: 2;
    max-height: none;
  }

  .cs-col--settings {
    order: 3;
    max-height: none;
  }

  .cs-col--resources .cs-col-inner,
  .cs-col--settings .cs-col-inner {
    max-height: none;
  }
}

@media (max-width: 640px) {
  .cs-header-actions {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .cs-col-title {
    font-size: 14px;
  }

  .cs-board-desc {
    font-size: 12px;
  }

  .cs-col-inner {
    padding: 12px;
  }
}
</style>

<style>
body.cs-pointer-dragging {
  user-select: none;
  cursor: grabbing !important;
}

body.cs-pointer-dragging .cs-card {
  cursor: grabbing !important;
}
</style>
